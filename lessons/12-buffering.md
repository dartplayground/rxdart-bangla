# Buffer ও Window

কখনো একটা একটা মান না নিয়ে **কয়েকটা একসাথে** প্রসেস করা ভালো — যেমন অ্যানালিটিক্স ইভেন্ট ১০টা করে সার্ভারে পাঠানো। এর জন্য buffer operator — এগুলো মানগুলো জমিয়ে একটা `List` হিসেবে দেয়।

## bufferCount — n টা হলে পাঠাও

```pg
bufferCount
```

```dart
Stream.fromIterable([1, 2, 3, 4, 5])
    .bufferCount(2)
    .listen(print); // [1, 2], [3, 4], [5]

// sliding window: প্রতি ১টা পরপর ৩টার গ্রুপ
stream.bufferCount(3, 1); // [1,2,3], [2,3,4], [3,4,5], ...
```

লক্ষ্য করো, stream শেষ হলে বাকি থাকা মানগুলোও (যেমন `[5]`) পাঠিয়ে দেয়।

## bufferTime — নির্দিষ্ট সময় পরপর

```pg
bufferTime
```

```dart
analyticsEvents
    .bufferTime(const Duration(seconds: 2))
    .where((batch) => batch.isNotEmpty)
    .listen((batch) => api.sendBatch(batch));
```

## buffer — অন্য stream বললে পাঠাও

```pg
buffer
```

```dart
// ডাবল-ক্লিক শনাক্ত করা
final clicks = PublishSubject<void>();
clicks
    .buffer(clicks.debounceTime(const Duration(milliseconds: 250)))
    .where((list) => list.length >= 2)
    .listen((_) => print('ডাবল ক্লিক!'));
```

## bufferTest — শর্ত মানলে পাঠাও

```dart
chars.bufferTest((c) => c == '\n'); // লাইন শেষ হলে পুরো লাইন
```

## pairwise — আগেরটা আর এখনেরটা

```pg
pairwise
```

```dart
scrollOffset
    .pairwise()
    .map((pair) => pair[1] > pair[0] ? 'নিচে' : 'উপরে')
    .distinct()
    .listen(print); // স্ক্রল দিক বদলালে
```

## window — buffer-এর মতো, কিন্তু List না দিয়ে Stream দেয়

```dart
stream.windowCount(3);                         // Stream<Stream<T>>
stream.windowTime(const Duration(seconds: 1)); // প্রতি সেকেন্ডের জন্য একটা stream
```

buffer পুরো লিস্ট জমা হওয়া পর্যন্ত অপেক্ষা করে; window সাথে সাথে ভেতরের stream দেয়, তাই মান আসার সাথে সাথে প্রসেস করা যায়। সাধারণত `flatMap`-এর সাথে ব্যবহার হয়।

| Operator | কখন batch পাঠায় |
|---|---|
| `bufferCount(n)` | n টা জমলে |
| `bufferTime(d)` | প্রতি d সময়ে |
| `buffer(s)` | s emit করলে |
| `bufferTest(fn)` | শর্ত সত্য হলে |
| `pairwise()` | প্রতিবার, শেষ দুইটা |

```quiz
`[1,2,3,4,5]` এ `.bufferCount(2)` কী দেবে?
- [1,2], [3,4]
+ [1,2], [3,4], [5]
- [1,2,3,4,5]
> stream শেষ হলে অসম্পূর্ণ buffer-ও পাঠানো হয়।
```
