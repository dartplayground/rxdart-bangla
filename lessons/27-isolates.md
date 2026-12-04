# Isolate ও Stream: ভারী কাজ UI থেকে দূরে

Dart single-threaded — বড় JSON পার্স, ইমেজ প্রসেস, এনক্রিপশন মূল isolate-এ করলে UI আটকে যায় (jank)। সমাধান **Isolate** — আলাদা মেমরি আর থ্রেড সহ আরেকটা Dart "কর্মী"। আর মজার কথা: isolate-এর মধ্যে যোগাযোগ **stream** দিয়েই!

```mermaid
flowchart LR
  subgraph Main["Main isolate (UI)"]
    A["Stream&lt;String&gt; raw"] --> B["asyncMap(Isolate.run)"]
    B --> C["Stream&lt;Model&gt;"] --> UI[UI]
  end
  subgraph W["Worker isolate"]
    P["jsonDecode + parse<br/>(ভারী কাজ)"]
  end
  B -- "ডেটা কপি হয়ে যায়" --> P
  P -- "ফলাফল" --> B
```

## একবারের কাজ: Isolate.run

```dart
// প্রতিটি বড় JSON মেসেজ worker isolate-এ পার্স হবে
final Stream<List<Product>> products = socket.messages
    .asyncMap((raw) => Isolate.run(() => parseProducts(raw)));

List<Product> parseProducts(String raw) =>
    (jsonDecode(raw) as List).map((j) => Product.fromJson(j)).toList();
```

Flutter-এ `compute(parseProducts, raw)` একই কাজ করে (ওয়েবেও চলে)।

> ⚠️ প্রতিটি `Isolate.run` নতুন isolate তৈরি করে (কয়েক মিলিসেকেন্ড খরচ)। ছোট ডেটায় এটা উল্টো ধীর করবে। নিয়ম: ~১৬ms-এর বেশি লাগে এমন কাজেই isolate।

ক্রম জরুরি না হলে আর সমান্তরালে চালাতে চাইলে:

```dart
images.flatMap(
  (img) => Rx.fromCallable(() => Isolate.run(() => resize(img))),
  maxConcurrent: 3, // একসাথে সর্বোচ্চ ৩টা isolate
);
```

## দীর্ঘস্থায়ী worker: ReceivePort একটা Stream!

```dart
import 'dart:isolate';

/// Worker isolate যেটা ক্রমাগত অগ্রগতি পাঠায়
Stream<double> hashLargeFile(String path) async* {
  final receive = ReceivePort();
  await Isolate.spawn(_worker, [receive.sendPort, path]);

  await for (final msg in receive) {      // ReceivePort = Stream<dynamic>
    if (msg is double) yield msg;         // অগ্রগতি 0.0 → 1.0
    if (msg == 'done') break;             // break করলে subscription cancel হয়
  }
  receive.close();
}

void _worker(List<Object> args) {
  final send = args[0] as SendPort;
  final path = args[1] as String;
  // ... ভারী কাজ, মাঝে মাঝে:
  for (var i = 1; i <= 100; i++) {
    // processChunk(i);
    send.send(i / 100);
  }
  send.send('done');
}
```

```dart
// UI-তে প্রগ্রেস বার — প্রতি ফ্রেমে বেশি আপডেট না করতে sampleTime
hashLargeFile(path)
    .sampleTime(const Duration(milliseconds: 100))
    .listen((p) => setState(() => progress = p));
```

## Isolate-এর নিয়ম মনে রাখো

| নিয়ম | কেন |
|---|---|
| ডেটা **কপি** হয়, শেয়ার হয় না | প্রতিটি isolate-এর নিজস্ব মেমরি |
| বড় ডেটা পাঠাতে `TransferableTypedData` | কপি এড়াতে (bytes-এর জন্য) |
| ক্লোজারে UI অবজেক্ট (BuildContext, Socket) ধরো না | পাঠানো যায় না, error |
| Worker-এ Flutter plugin সাধারণত চলে না | দরকারে `BackgroundIsolateBinaryMessenger` |
| ওয়েবে isolate নেই | `compute` ওয়েবে main-এ চলে |

```quiz
Isolate-এর মধ্যে মেসেজ আদান-প্রদানে `ReceivePort` কী হিসেবে কাজ করে?
+ একটা Stream — `listen` বা `await for` দিয়ে মেসেজ পড়া যায়
- একটা Future
- একটা Subject
```

```quiz
প্রতি সেকেন্ডে আসা ছোট (১ KB) JSON মেসেজ `Isolate.run` দিয়ে পার্স করা কি ভালো?
- হ্যাঁ, সবসময় isolate ভালো
+ না, isolate তৈরির খরচ পার্সের চেয়ে বেশি; ছোট কাজ main isolate-এই করো
```
