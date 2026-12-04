# প্রো চ্যালেঞ্জ: ইন্টারভিউ প্রশ্ন ও অনুশীলন

তুমি এখন পর্যন্ত যা শিখেছ তা যাচাই করার সময়! এই প্রশ্নগুলো Flutter/Dart ইন্টারভিউতে প্রায়ই আসে। প্রতিটির উত্তর দিয়ে ব্যাখ্যা পড়ো।

## ধারণা

```quiz
Future আর Stream-এর মূল পার্থক্য কী?
- Future দ্রুত, Stream ধীর
+ Future একটাই মান/error দেয়; Stream সময়ের সাথে শূন্য বা অনেক মান দিতে পারে
- Stream শুধু Flutter-এ চলে
```

```quiz
Single-subscription আর broadcast stream-এর পার্থক্য কী?
+ Single একজন listener নেয় ও listener না থাকলে ইভেন্ট buffer করে; broadcast অনেকজন নেয় কিন্তু listener না থাকলে ইভেন্ট হারায়
- Broadcast দ্রুত
- Single stream কখনো শেষ হয় না
```

```quiz
`BehaviorSubject` আর `StreamController.broadcast()`-এর মূল পার্থক্য?
- কোনো পার্থক্য নেই
+ BehaviorSubject সর্বশেষ মান মনে রাখে, নতুন listener সাথে সাথে পায়, আর `.value` দিয়ে synchronous পড়া যায়
- broadcast-এ add করা যায় না
```

```quiz
Cold আর hot stream কী?
+ Cold: প্রতিটি listener-এর জন্য উৎস নতুন করে শুরু হয়; Hot: উৎস একটাই, সবাই শেয়ার করে, দেরিতে এলে আগেরটা মিস
- Cold মানে বন্ধ stream, hot মানে চলমান
- Cold stream-এ error হয় না
```

## Operator বাছাই

```quiz
ইউজার একটা ড্রপডাউন থেকে ক্যাটাগরি বাছলে প্রোডাক্ট লোড হয়। দ্রুত কয়েকবার বদলালে শুধু শেষ ক্যাটাগরির প্রোডাক্ট দেখাতে হবে।
+ switchMap
- flatMap
- concatMap
- exhaustMap
```

```quiz
ফাইল আপলোড কিউ — ক্রম জরুরি না, কিন্তু একসাথে ২টার বেশি আপলোড চলবে না।
- switchMap
- concatMap
+ flatMap(maxConcurrent: 2)
- exhaustMap
```

```quiz
একটা "Save" বাটন: চাপলে ফর্মের সর্বশেষ ডেটা নিয়ে সেভ। কিন্তু ফর্ম বদলালে নিজে থেকে সেভ নয়।
- combineLatest
+ withLatestFrom
- zip
- merge
```

```quiz
জাইরোস্কোপ সেকেন্ডে ২০০ বার ডেটা দেয়, চার্ট সেকেন্ডে ১০ বার আপডেট হলেই যথেষ্ট।
- debounceTime(100ms)
+ sampleTime(100ms)
- take(10)
> debounce একটানা ডেটায় কখনো emit করবে না (ডেটা থামে না)। sampleTime নিয়মিত বিরতিতে সর্বশেষটা দেয়।
```

```quiz
প্রোফাইল স্ক্রিন খুললে ইউজার, পোস্ট আর ফলোয়ার তিনটা API একসাথে কল হবে, সবগুলো এলে একবার স্ক্রিন দেখাবে।
- Rx.combineLatest3
- Rx.merge
+ Rx.forkJoin3 (অথবা Future.wait)
```

## কোড পড়ো — আউটপুট কী?

```dart
final s = BehaviorSubject<int>.seeded(1);
s.add(2);
s.listen(print);
s.add(3);
```

```quiz
উপরের কোডের আউটপুট?
- 1, 2, 3
+ 2, 3
- 3
> BehaviorSubject নতুন listener-কে শুধু সর্বশেষ মান (2) দেয়, তারপর নতুনগুলো।
```

```dart
Stream.fromIterable([1, 2, 3, 4])
    .where((x) => x.isEven)
    .scan<int>((acc, x, _) => acc + x, 10)
    .listen(print);
```

```quiz
উপরের কোডের আউটপুট?
- 10, 12, 16
+ 12, 16
- 16
```

```dart
final a = PublishSubject<String>();
final b = PublishSubject<int>();
Rx.combineLatest2(a, b, (x, y) => '$x$y').listen(print);
a.add('A');
a.add('B');
b.add(1);
a.add('C');
```

```quiz
উপরের কোডের আউটপুট?
- A1, B1, C1
+ B1, C1
- C1
> b প্রথম মান না দেওয়া পর্যন্ত কিছু আসে না। তখন a-এর সর্বশেষ (B) নিয়ে B1। তারপর C1।
```

## বাগ খোঁজো 🐛

```dart
class _PageState extends State<Page> {
  @override
  void initState() {
    super.initState();
    bloc.messages.listen((m) => setState(() => last = m));
  }

  @override
  Widget build(BuildContext context) => StreamBuilder(
        stream: api.watchUser().shareValue(),
        builder: (_, snap) => Text('${snap.data}'),
      );
}
```

```quiz
উপরের কোডে কয়টা গুরুতর সমস্যা আছে?
- কোনো সমস্যা নেই
- ১টা
+ ২টা: listen-এর subscription কখনো cancel হয় না (leak + setState after dispose), আর build-এর ভেতরে stream তৈরি (প্রতি rebuild-এ নতুন stream ও API কল)
```

## হাতে-কলমে অনুশীলন 💪

নিচের প্রজেক্টগুলো নিজে বানাও। আটকে গেলে সংশ্লিষ্ট লেসনে ফিরে যাও।

1. **ডাবল-ট্যাপ ডিটেক্টর** — ৩০০ms-এর মধ্যে দুটো ট্যাপ = ডাবল-ট্যাপ। *(ইঙ্গিত: `buffer` + `debounceTime`, Buffer লেসন)*
2. **Konami code** — নির্দিষ্ট কী-ক্রম চাপলে ইস্টার এগ। *(ইঙ্গিত: `bufferCount(n, 1)` + `listEquals`)*
3. **স্টপওয়াচ** — Start/Pause/Reset বাটন। *(ইঙ্গিত: `switchMap` + `Stream.periodic` + `scan`)*
4. **অটো-সেভ এডিটর** — টাইপ থামার ১ সেকেন্ড পরে সেভ, সেভ চলাকালীন আবার নয়, অফলাইনে কিউ। *(ইঙ্গিত: `debounceTime` + `exhaustMap` + Real-time লেসন)*
5. **লাইভ ক্রিপ্টো টিকার** — WebSocket, reconnect, background-এ বিরতি, প্রতি ২০০ms-এ batch UI আপডেট। *(সব প্রো লেসন একসাথে!)*
6. **নিজের `throttleTime` লেখো** `Stream.multi` দিয়ে, তারপর fake_async দিয়ে টেস্ট করো। *(Internals + Testing লেসন)*

> 🏆 এগুলো পারলে তুমি RxDart-এ সত্যিকারের প্রো। পোর্টফোলিওতে GitHub লিংক দিয়ে রাখো!
