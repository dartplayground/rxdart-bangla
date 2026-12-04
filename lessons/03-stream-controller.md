# StreamController ও Subscription

`async*` দিয়ে stream বানানো সহজ, কিন্তু অনেক সময় আমাদের **বাইরে থেকে** stream-এ মান পাঠাতে হয় — যেমন বাটন ক্লিক হলে। এর জন্য আছে `StreamController`।

## StreamController: stream-এর রিমোট কন্ট্রোল

```mermaid
flowchart LR
  P["তোমার কোড"] -->|"controller.add(x)"| SINK["sink 📥"]
  SINK --> C{{StreamController}}
  C --> ST["stream 📤"]
  ST -->|listen| L1[listener]
```

একটা controller-এর দুইটা দিক:

- **sink** — যেখানে মান **ঢোকাও** (`add`, `addError`, `close`)
- **stream** — যেখান থেকে মান **বের হয়** (`listen`)

```dart
import 'dart:async';

void main() {
  final controller = StreamController<String>();

  controller.stream.listen(
    (fruit) => print('পেলাম: $fruit'),
    onError: (e) => print('Error: $e'),
    onDone: () => print('দোকান বন্ধ'),
  );

  controller.add('🍎');          // অথবা controller.sink.add('🍎')
  controller.add('🍌');
  controller.addError('পচা ফল!');
  controller.add('🍇');
  controller.close();           // done পাঠায়
}
```

নিজে চেষ্টা করো — ফল পাঠাও, error পাঠাও, তারপর close করো:

```pg
listen
```

> ⚠️ **লক্ষ্য করো:** সাধারণ Dart `StreamController`-এ error আসলেও stream বন্ধ হয় না (যদি না `cancelOnError: true` দাও)। তবে এই playground-এ error দিলে লেন বন্ধ হয়ে যায়, কারণ RxDart-এর বেশিরভাগ error-operator error-কে শেষ হিসেবে ধরে। বিস্তারিত Error লেসনে।

## StreamSubscription: listen-এর রসিদ

`listen()` একটা `StreamSubscription` ফেরত দেয়। এটা দিয়ে তুমি:

```dart
final sub = stream.listen(print);

sub.pause();    // সাময়িক থামাও (ইভেন্ট জমা থাকবে)
sub.resume();   // আবার চালু করো
await sub.cancel(); // চিরতরে বন্ধ — আর কিছু আসবে না
```

> 🔥 **খুব গুরুত্বপূর্ণ:** কাজ শেষে `cancel()` না করলে **memory leak** হয়! Flutter-এ `dispose()`-এ সব subscription বাতিল করতে হয়। এ নিয়ে পরে আলাদা লেসন আছে।

## Single-subscription বনাম Broadcast

Dart-এ দুই রকম stream আছে:

| | Single-subscription | Broadcast |
|---|---|---|
| কতজন listen করতে পারে | মাত্র ১ জন | যত খুশি |
| listener না থাকলে ইভেন্ট | জমা থাকে (buffer) | হারিয়ে যায় |
| উদাহরণ | ফাইল পড়া, HTTP response | বাটন ক্লিক, ইভেন্ট বাস |
| তৈরি | `StreamController()` | `StreamController.broadcast()` |

Single-subscription stream-এ দুইবার listen করলে:

```text
Bad state: Stream has already been listened to.
```

সমাধান:

```dart
final controller = StreamController<int>.broadcast();
controller.stream.listen((x) => print('A: $x'));
controller.stream.listen((x) => print('B: $x')); // ✅ কোনো সমস্যা নেই

// অথবা আগের stream-কে broadcast বানাও
final broadcastStream = singleStream.asBroadcastStream();
```

Broadcast-এ দেরিতে আসা listener **আগের ইভেন্ট পায় না**। নিচে listener B-কে মাঝপথে `listen()` করাও:

```pg
broadcast
```

এই "দেরিতে এলে কী পাবে" সমস্যাটার সুন্দর সমাধান দেয় RxDart-এর `BehaviorSubject` আর `ReplaySubject` — শীঘ্রই দেখব!

## StreamController-এর অন্যান্য অপশন

```dart
final controller = StreamController<int>(
  onListen: () => print('কেউ listen শুরু করেছে'),
  onPause: () => print('pause'),
  onResume: () => print('resume'),
  onCancel: () => print('listener চলে গেছে'),
);

// sync: true দিলে add() করার সাথে সাথেই listener-এ যায় (সাবধানে ব্যবহার করো)
final syncController = StreamController<int>(sync: true);

controller.isClosed;   // close হয়েছে কিনা
controller.hasListener; // কেউ শুনছে কিনা
```

## close করতে ভুলো না

```dart
class Counter {
  final _controller = StreamController<int>();
  Stream<int> get stream => _controller.stream; // বাইরে শুধু stream দেখাও

  void increment(int value) => _controller.add(value);

  void dispose() => _controller.close(); // ✅
}
```

> 💡 **ভালো অভ্যাস:** controller-টা private (`_controller`) রাখো, বাইরে শুধু `Stream` দেখাও। তাহলে বাইরের কেউ ভুল করে মান পাঠাতে পারবে না।

```quiz
Single-subscription stream-এ দুইবার `listen()` করলে কী হয়?
- দুজনেই সব ইভেন্ট পায়
+ `Bad state: Stream has already been listened to.` error
- দ্বিতীয় listener শুধু নতুন ইভেন্ট পায়
> একাধিক listener দরকার হলে `StreamController.broadcast()` বা `asBroadcastStream()` ব্যবহার করো।
```

```quiz
`StreamSubscription.cancel()` না করলে কী সমস্যা হতে পারে?
- কোনো সমস্যা নেই
- অ্যাপ compile হবে না
+ Memory leak — widget চলে গেলেও listener চলতে থাকে
> Flutter-এ `dispose()`-এ সব subscription cancel ও controller close করা উচিত।
```
