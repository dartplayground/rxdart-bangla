# RxDart সেটআপ ও Marble Diagram পড়া

## ইনস্টল করা

Flutter প্রজেক্টে:

```bash
flutter pub add rxdart
```

শুধু Dart প্রজেক্টে:

```bash
dart pub add rxdart
```

অথবা `pubspec.yaml`-এ নিজে লেখো:

```yaml
dependencies:
  rxdart: ^0.28.0
```

তারপর ফাইলে import:

```dart
import 'package:rxdart/rxdart.dart';
```

## RxDart-এর তিনটা অংশ

```mermaid
flowchart TB
  R[RxDart] --> A["① Rx ক্লাস<br/>Stream তৈরি ও মেলানো<br/>Rx.combineLatest, Rx.merge, Rx.timer..."]
  R --> B["② Extension methods<br/>যেকোনো Stream-এ নতুন operator<br/>.debounceTime, .switchMap, .scan..."]
  R --> C["③ Subjects<br/>শক্তিশালী StreamController<br/>BehaviorSubject, ReplaySubject, PublishSubject"]
```

### ① `Rx` ক্লাস — static factory

```dart
final s1 = Rx.timer('হ্যালো', const Duration(seconds: 1));
final s2 = Rx.combineLatest2(a, b, (x, y) => x + y);
final s3 = Rx.merge([clicks, taps]);
```

### ② Extension method — যেকোনো Stream-এ কাজ করে

import করলেই সাধারণ Dart Stream-এ নতুন method চলে আসে:

```dart
textStream
    .debounceTime(const Duration(milliseconds: 300)) // RxDart
    .where((t) => t.isNotEmpty)                      // Dart বিল্ট-ইন
    .distinct()                                      // Dart বিল্ট-ইন
    .switchMap((t) => api.search(t))                 // RxDart
    .listen(showResults);
```

দেখো, RxDart আর Dart-এর operator একসাথে মিলেমিশে চলে।

### ③ Subjects

```dart
final subject = BehaviorSubject<int>.seeded(0);
subject.add(1);
print(subject.value); // 1
```

## Marble Diagram পড়তে শেখো 🎯

এই কোর্সের প্রতিটি playground আসলে একটা **marble diagram**। এটা Rx শেখার সবচেয়ে কার্যকর ছবি। কীভাবে পড়তে হয়:

| চিহ্ন | মানে |
|---|---|
| ━━━━▶ একটা লেন | একটা stream, বাম থেকে ডানে সময় চলে |
| রঙিন বল ● | data ইভেন্ট |
| লাল ✕ | error |
| খাড়া দাগ ┃ | done (stream শেষ) |
| ড্যাশ দাগ ┊ | এখানে `listen()` শুরু হয়েছে |
| উজ্জ্বল নীল দাগ | এখনকার সময় |

- **উপরের লেন(গুলো)** — input stream, তুমি বাটন চেপে ইভেন্ট পাঠাও
- **মাঝের বাক্স** — operator (আসল Dart কোড)
- **নিচের লেন** — output stream, operator-এর ফলাফল

চেষ্টা করো: `1`, `2`, `3` বাটন চাপো আর দেখো `map` প্রতিটি মানকে ১০ গুণ করে দিচ্ছে। শেষে `| close` চাপলে output-ও শেষ হয়ে যায়।

```pg
map
```

> 💡 **টিপ:** প্রতিটি playground ১০ সেকেন্ড চলে। ▶ চাপলে একটা সাজানো উদাহরণ নিজে থেকে চলে; ⟲ চাপলে নতুন করে শুরু।

## Playground কীভাবে চলে?

ব্রাউজারে Dart সরাসরি চলে না, তাই এই সাইটের playground গুলো ভেতরে **RxJS** দিয়ে simulate করা — RxDart আর RxJS একই Rx স্পেসিফিকেশন মেনে চলে, তাই আচরণ একই। কিন্তু বাক্সে যে কোড দেখছ সেটা **আসল RxDart কোড**। নিজের মেশিনে চালাতে [DartPad](https://dartpad.dev) বা নিজের প্রজেক্ট ব্যবহার করো।

```quiz
`.debounceTime()` কোথা থেকে আসে?
- Dart-এর বিল্ট-ইন Stream থেকে
+ RxDart-এর extension method থেকে, `package:rxdart/rxdart.dart` import করলে পাওয়া যায়
- Flutter framework থেকে
> RxDart import করলে সাধারণ Stream-এ extension হিসেবে এটা যোগ হয়।
```

```quiz
Marble diagram-এ খাড়া দাগ `|` কী বোঝায়?
- একটা error
+ Stream শেষ (done)
- নতুন listener
```
