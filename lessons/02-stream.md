# Stream কী? Future বনাম Stream

## Stream মানে ধারা

Future যদি হয় **একটা চিঠি**, তাহলে Stream হলো **একটা নিউজপেপারের সাবস্ক্রিপশন** — প্রতিদিন নতুন কাগজ আসতে থাকে, যতদিন না তুমি সাবস্ক্রিপশন বাতিল করো বা পত্রিকা বন্ধ হয়।

```pg
futureVsStream
```

▶ চাপো: উপরের লেনে Future **একবার** মান দিয়েই শেষ (`|` চিহ্ন)। নিচের লেনে Stream সময়ের সাথে **অনেকবার** মান দিচ্ছে।

| | Future | Stream |
|---|---|---|
| মানের সংখ্যা | ১টি | ০, ১ বা অসংখ্য |
| ফল পাওয়ার উপায় | `await` / `.then()` | `await for` / `.listen()` |
| Error | একবার | একাধিকবার হতে পারে |
| শেষ হওয়া | মান পেলেই শেষ | `done` ইভেন্ট দিয়ে (বা কখনোই না) |
| উদাহরণ | API কল, ফাইল পড়া | টাইপিং, GPS, চ্যাট, টাইমার |

## Stream-এর তিন রকম ইভেন্ট

একটা Stream তিন ধরনের জিনিস পাঠাতে পারে:

```mermaid
flowchart LR
  S((Stream)) -->|"data ●"| L[listener]
  S -->|"error ✕"| L
  S -->|"done |"| L
```

1. **data** — আসল মান (playground-এ রঙিন বল ●)
2. **error** — কোনো সমস্যা (লাল ✕)
3. **done** — stream শেষ, আর কিছু আসবে না (খাড়া দাগ `|`)

## Stream তৈরির সহজ উপায়

### ১. `async*` আর `yield` দিয়ে (Generator)

```dart
Stream<int> countDown(int from) async* {
  for (var i = from; i >= 0; i--) {
    await Future.delayed(const Duration(seconds: 1));
    yield i; // একটা মান পাঠাও, কিন্তু ফাংশন শেষ হয় না!
  }
}
```

- `async*` (তারকা খেয়াল করো!) মানে ফাংশনটা একটা `Stream` ফেরত দেবে
- `yield` মানে "এই মানটা stream-এ পাঠাও, তারপর চালিয়ে যাও"
- `return`-এর মতো ফাংশন শেষ হয় না
- অন্য stream-এর সব মান পাঠাতে `yield*` ব্যবহার করো

| | return করে | কীওয়ার্ড | মান দেয় |
|---|---|---|---|
| সাধারণ | `T` | — | `return` |
| async | `Future<T>` | `async` | `return` |
| generator | `Iterable<T>` | `sync*` | `yield` |
| async generator | `Stream<T>` | `async*` | `yield` |

### ২. বিল্ট-ইন constructor দিয়ে

```dart
Stream.value(1);                        // একটা মান, তারপর done
Stream.fromIterable([1, 2, 3]);         // লিস্ট থেকে
Stream.fromFuture(fetchUserName());     // Future থেকে Stream
Stream.periodic(const Duration(seconds: 1), (i) => i); // প্রতি সেকেন্ডে
Stream.error(Exception('উফ'));          // শুধু একটা error
Stream.empty();                         // কিছুই না, সাথে সাথে done
```

```pg
periodic
```

## Stream থেকে মান নেওয়া

### পদ্ধতি ১: `await for`

```dart
Future<void> main() async {
  await for (final n in countDown(3)) {
    print(n); // 3, 2, 1, 0 (প্রতি সেকেন্ডে একটা)
  }
  print('শেষ!');
}
```

`await for` লুপ stream শেষ (done) না হওয়া পর্যন্ত চলবে। সাবধান — অসীম stream-এ এটা কখনো শেষ হবে না!

### পদ্ধতি ২: `listen()`

```dart
final subscription = countDown(3).listen(
  (n) => print('পেলাম: $n'),          // onData
  onError: (e) => print('সমস্যা: $e'), // onError
  onDone: () => print('শেষ!'),         // onDone
  cancelOnError: false,               // error এলে বন্ধ হবে কিনা
);
```

`listen()` সাথে সাথে ফেরত আসে (অপেক্ষা করে না) আর একটা `StreamSubscription` দেয় — যেটা দিয়ে পরে বাতিল করা যায়। Flutter-এ বেশিরভাগ সময় এটাই ব্যবহার হয়।

## Stream-এর বিল্ট-ইন operator

Dart Stream-এ আগে থেকেই অনেক operator আছে, যেগুলো নতুন Stream ফেরত দেয়:

```dart
Stream.fromIterable([1, 2, 3, 4, 5, 6])
    .where((n) => n.isEven)   // 2, 4, 6
    .map((n) => n * 10)       // 20, 40, 60
    .take(2)                  // 20, 40
    .listen(print);

// কিছু operator Future ফেরত দেয়:
final first = await stream.first;
final all = await stream.toList();
final sum = await stream.reduce((a, b) => a + b);
```

এই chaining-এর ধারণাটাই RxDart অনেক বড় পরিসরে নিয়ে যায়।

```quiz
`async*` ফাংশন কী ফেরত দেয়?
- Future
+ Stream
- Iterable
> `async*` + `yield` = Stream। `sync*` + `yield` = Iterable।
```

```quiz
নিচের কোনটা Stream-এর জন্য উপযুক্ত, Future-এর জন্য না?
- একবার লগইন API কল করা
- একটা ফাইল একবার পড়া
+ ইউজারের লোকেশন প্রতি সেকেন্ডে আপডেট পাওয়া
> বারবার আসা মানের জন্য Stream। একবারের কাজের জন্য Future।
```
