# ভেতরের রহস্য: Event loop, Zone ও নিজের operator

প্রো হতে হলে জানতে হবে stream **ভেতরে কীভাবে চলে**। এটা জানলে "কেন এই মান আগে এলো?", "কেন ইভেন্ট হারিয়ে গেল?" — এসব রহস্যময় বাগ মিনিটে ধরতে পারবে।

## Dart-এর Event loop

Dart single-threaded (একটা isolate-এ)। সব async কাজ দুইটা লাইনে (queue) দাঁড়ায়:

```mermaid
flowchart LR
  M["main() / sync কোড<br/>আগে পুরোটা চলে"] --> MQ["⚡ Microtask queue<br/>scheduleMicrotask, then(), stream ইভেন্ট"]
  MQ -->|"খালি হলে তবেই"| EQ["📬 Event queue<br/>Timer, I/O, Future(), tap, network"]
  EQ -->|"প্রতিটি event-এর পর<br/>আবার microtask খালি করো"| MQ
```

নিয়ম: **প্রতিটি event-এর আগে পুরো microtask queue খালি করা হয়।**

```dart
import 'dart:async';

void main() {
  print('1');
  Future(() => print('5 — event queue'));
  scheduleMicrotask(() => print('3 — microtask'));
  Future.value().then((_) => print('4 — then (microtask)'));
  print('2');
}
```

```text
1
2
3 — microtask
4 — then (microtask)
5 — event queue
```

> ⚠️ Microtask-এ অসীম লুপ (একটা microtask আরেকটা schedule করে) দিলে event queue কখনো চলবে না — UI freeze! তাই ভারী কাজ microtask-এ নয়।

## StreamController: async বনাম sync

ডিফল্ট `StreamController` **async** — `add()` করলে ইভেন্ট সাথে সাথে listener-এ যায় না, একটা microtask-এ যায়:

```dart
final c = StreamController<int>();
c.stream.listen((x) => print('পেলাম $x'));
c.add(1);
print('add শেষ');
// add শেষ
// পেলাম 1
```

```dart
final c = StreamController<int>(sync: true);
c.stream.listen((x) => print('পেলাম $x'));
c.add(1);
print('add শেষ');
// পেলাম 1
// add শেষ
```

`sync: true` দ্রুত, কিন্তু বিপজ্জনক: listener-এর ভেতর থেকে আবার `add()` করলে **reentrancy** বাগ হয়। নিয়ম: `sync: true` শুধু তখনই যখন `add()` নিজেই অন্য একটা ইভেন্টের ফল হিসেবে কল হচ্ছে (যেমন transformer-এর ভেতরে)।

> 💡 RxDart-এর Subject-গুলো ডিফল্টে **sync: false**। `PublishSubject(sync: true)` দেওয়া যায়।

### ক্লাসিক বাগ: broadcast-এ প্রথম ইভেন্ট হারানো

```dart
final events = StreamController<String>.broadcast();
events.add('init'); // ❌ কেউ শুনছে না — হারিয়ে গেল
events.stream.listen(print);
```

সমাধান: আগে listen করো, অথবা `BehaviorSubject`/`ReplaySubject` নাও।

## Zone — অদৃশ্য প্রেক্ষাপট

প্রতিটি async কলব্যাক তৈরি হওয়ার **zone**-এ চলে। Zone দিয়ে সব uncaught error এক জায়গায় ধরা যায়:

```dart
void main() {
  runZonedGuarded(
    () => runApp(const MyApp()),
    (error, stack) => crashlytics.recordError(error, stack, fatal: true),
  );
}
```

`onError` ছাড়া কোনো stream error দিলে সেটা এই zone handler-এ আসে। Flutter-এ আধুনিক উপায় `PlatformDispatcher.instance.onError`-এর সাথে এটাও প্রায়ই ব্যবহার হয়।

## নিজে debounceTime বানাও 🛠

Operator কীভাবে কাজ করে বুঝতে সবচেয়ে ভালো উপায় — নিজে একটা বানানো:

```dart
extension MyDebounce<T> on Stream<T> {
  Stream<T> myDebounce(Duration wait) {
    return Stream.multi((controller) {
      Timer? timer;
      T? last;
      var hasLast = false;

      final sub = listen(
        (value) {
          last = value;
          hasLast = true;
          timer?.cancel();                    // নতুন এলে আগের টাইমার বাতিল
          timer = Timer(wait, () {
            hasLast = false;
            controller.add(last as T);        // চুপ থাকলে পাঠাও
          });
        },
        onError: controller.addError,
        onDone: () {
          timer?.cancel();
          if (hasLast) controller.add(last as T); // শেষের মান flush
          controller.close();
        },
      );

      // listener pause/cancel করলে উৎসকেও জানাও
      controller
        ..onPause = sub.pause
        ..onResume = sub.resume
        ..onCancel = () {
          timer?.cancel();
          return sub.cancel();
        };
    }, isBroadcast: isBroadcast);
  }
}
```

এখানে যা শিখলে:

1. **Stream.multi** — প্রতিটি listener-এর জন্য আলাদা state (cold)
2. উৎসের **subscription** রেখে pause/resume/cancel ফরোয়ার্ড করা
3. **onDone**-এ resource পরিষ্কার আর বাকি মান flush
4. error সোজা পাস করে দেওয়া

RxDart-এর সব operator মূলত এই প্যাটার্নে লেখা (ওরা `ForwardingSink` নামে একটা helper ব্যবহার করে)।

```quiz
`scheduleMicrotask(A)` আর `Future(B)` একসাথে কল করলে কোনটা আগে চলবে?
+ A, কারণ microtask queue সবসময় event queue-এর আগে খালি হয়
- B, কারণ আগে লেখা হয়েছে
- নিশ্চিত বলা যায় না
```

```quiz
ডিফল্ট `StreamController`-এ `add(1)` করার পরের লাইনে `print('x')`। কোনটা আগে প্রিন্ট হবে?
+ x, কারণ ডিফল্ট controller ইভেন্ট পরের microtask-এ পাঠায়
- listener-এর আউটপুট
```

```quiz
নিজের operator-এ `onCancel`-এ উৎসের subscription cancel না করলে কী হবে?
- কিছু না
+ listener চলে গেলেও উৎস চলতে থাকবে — resource/memory leak
- compile error
```
