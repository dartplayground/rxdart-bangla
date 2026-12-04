# Subjects: Publish, Behavior, Replay

`Subject` হলো RxDart-এর "সুপার StreamController"। এটা একসাথে:

- **Sink** — `add()` দিয়ে মান পাঠানো যায়
- **Stream** — সরাসরি `listen()` করা যায়
- সবসময় **broadcast** — একাধিক listener চলে

তিনটা প্রধান Subject — পার্থক্য শুধু একটা প্রশ্নে: **"দেরিতে আসা listener কী পাবে?"**

```mermaid
flowchart LR
  Q{"দেরিতে আসা<br/>listener কী পাবে?"}
  Q -->|"কিছুই না, শুধু নতুনগুলো"| P[PublishSubject]
  Q -->|"সর্বশেষ ১টা মান"| B[BehaviorSubject]
  Q -->|"আগের সব / শেষ N টা"| R[ReplaySubject]
```

## PublishSubject — শুধু এখন থেকে

ঠিক broadcast `StreamController`-এর মতো। লাইভ রেডিওর মতো — যখন টিউন করবে তখন থেকে শুনবে।

```pg
publishSubject
```

```dart
final subject = PublishSubject<int>();

subject.listen((x) => print('A: $x'));
subject.add(1);
subject.add(2);

subject.listen((x) => print('B: $x')); // দেরিতে এলো
subject.add(3);

// A: 1, A: 2, A: 3, B: 3  ← B শুধু 3 পেল
await subject.close();
```

**কখন ব্যবহার:** একবারের ইভেন্ট — নেভিগেশন, toast/snackbar দেখানো, "লগআউট হয়েছে"। পুরোনো ইভেন্ট আবার আসা উচিত না এমন ক্ষেত্রে।

## BehaviorSubject — সর্বশেষ মান মনে রাখে ⭐

Flutter-এ সবচেয়ে বেশি ব্যবহৃত। এটা সবসময় **বর্তমান অবস্থা (state)** ধরে রাখে। নতুন listener এসেই সর্বশেষ মান পেয়ে যায়।

```pg
behaviorSubject
```

```dart
final counter = BehaviorSubject<int>.seeded(0); // শুরুর মান 0

counter.listen((x) => print('A: $x')); // A: 0 (সাথে সাথে!)
counter.add(1);
counter.add(2);

counter.listen((x) => print('B: $x')); // B: 2 (সর্বশেষটা সাথে সাথে)

print(counter.value);       // 2 — synchronous ভাবে পড়া যায়!
print(counter.hasValue);    // true
print(counter.valueOrNull); // 2
```

seed ছাড়াও তৈরি করা যায়:

```dart
final user = BehaviorSubject<User>();
print(user.hasValue);    // false
print(user.valueOrNull); // null
// user.value  ← এখানে error দেবে, কারণ এখনো মান নেই
```

**কখন ব্যবহার:** যেকোনো **state** — কাউন্টার, লগইন করা ইউজার, থিম, ফর্মের ফিল্ড, কার্টের আইটেম।

## ReplaySubject — রেকর্ডিং প্লেয়ার

আগের সব (বা শেষ N টা) মান রেকর্ড করে রাখে, নতুন listener এলে **আবার বাজিয়ে শোনায়**।

```pg
replaySubject
```

```dart
final chat = ReplaySubject<String>(maxSize: 3); // শেষ ৩টা মনে রাখবে

chat.add('হাই');
chat.add('কেমন আছ?');
chat.add('ভালো');
chat.add('তুমি?');

chat.listen(print); // কেমন আছ?, ভালো, তুমি?

print(chat.values); // [কেমন আছ?, ভালো, তুমি?]
```

`maxSize` না দিলে **সব** মান মনে রাখবে — সাবধান, memory বাড়তে থাকবে!

**কখন ব্যবহার:** চ্যাট হিস্ট্রি, লগ, সাম্প্রতিক নোটিফিকেশন।

## তুলনা

| | PublishSubject | BehaviorSubject | ReplaySubject |
|---|---|---|---|
| নতুন listener পায় | কিছুই না | সর্বশেষ ১টা | আগের সব / শেষ N টা |
| শুরুর মান | না | `seeded(x)` দিয়ে দেওয়া যায় | না |
| `.value` দিয়ে পড়া | না | ✅ `.value` | ✅ `.values` |
| সাধারণ ব্যবহার | ইভেন্ট | State | হিস্ট্রি |

## Subject-এর দরকারি method

```dart
subject.add(value);          // মান পাঠাও
subject.addError(error);     // error পাঠাও
await subject.addStream(s);  // অন্য stream-এর সব মান পাঠাও
await subject.close();       // বন্ধ করো (খুব জরুরি!)
subject.isClosed;            // বন্ধ কিনা
subject.hasListener;         // কেউ শুনছে কিনা
subject.stream;              // শুধু Stream অংশটা (বাইরে দেখানোর জন্য)
subject.sink;                // শুধু Sink অংশটা
```

> 💡 **ভালো অভ্যাস:** Subject-কে private রাখো, বাইরে শুধু stream দেখাও:
>
> ```dart
> final _counter = BehaviorSubject<int>.seeded(0);
> ValueStream<int> get counter => _counter.stream; // .value-ও পড়া যাবে
> ```

> ⚠️ `close()` করার পরে `add()` করলে error: `Bad state: Cannot add new events after calling close`

```quiz
Flutter-এ লগইন করা ইউজারের তথ্য রাখার জন্য কোন Subject সবচেয়ে উপযুক্ত?
- PublishSubject
+ BehaviorSubject
- ReplaySubject
> State রাখার জন্য BehaviorSubject: নতুন স্ক্রিন listen করলেই বর্তমান ইউজার পাবে, আর `.value` দিয়ে synchronous ভাবেও পড়া যায়।
```

```quiz
"লগইন সফল, হোম স্ক্রিনে যাও" — এই নেভিগেশন ইভেন্টের জন্য কোনটা ভালো?
+ PublishSubject
- BehaviorSubject
- ReplaySubject(maxSize: 10)
> নেভিগেশন একবারের ইভেন্ট। BehaviorSubject ব্যবহার করলে নতুন listener এলে আবার নেভিগেট হয়ে যেতে পারে — বাগ!
```

```quiz
`ReplaySubject<int>(maxSize: 2)`-এ 1, 2, 3, 4 add করার পর নতুন listener কী পাবে?
- 1, 2, 3, 4
- 4
+ 3, 4
```
