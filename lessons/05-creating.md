# Stream তৈরি করা

Dart-এর বিল্ট-ইন constructor গুলো তো আছেই (আগের লেসনে দেখেছি)। RxDart আরও কিছু কাজের factory যোগ করে, সবই `Rx` ক্লাসে।

## Rx.timer — নির্দিষ্ট সময় পরে একটা মান

```pg
timer
```

```dart
Rx.timer('হ্যালো', const Duration(seconds: 2))
    .listen(print); // ২ সেকেন্ড পরে: হ্যালো, তারপর done
```

Splash screen-এর পরে নেভিগেট করা, delay দিয়ে কিছু দেখানো — এসব কাজে লাগে।

## Rx.range — সংখ্যার ক্রম

```dart
Rx.range(1, 5).listen(print);  // 1 2 3 4 5
Rx.range(5, 1).listen(print);  // 5 4 3 2 1 (উল্টো দিকেও চলে)
```

## Rx.defer — listen করার সময় তৈরি হয়

```dart
final stream = Rx.defer(() => Stream.value(DateTime.now()));

// প্রতিবার listen করলে নতুন করে DateTime.now() চলবে
stream.listen(print);
await Future.delayed(const Duration(seconds: 1));
stream.listen(print); // ভিন্ন সময়!
```

`defer` ছাড়া `Stream.value(DateTime.now())` লিখলে সময়টা **stream তৈরির মুহূর্তেই** ঠিক হয়ে যেত। defer **"অলস" (lazy)** — যতক্ষণ না কেউ listen করে, কিছু চলে না।

> `Rx.defer` ডিফল্টভাবে single-subscription stream দেয়; প্রতিবার নতুন করে listen করতে চাইলে `reusable: true` দাও: `Rx.defer(() => ..., reusable: true)`

## Rx.fromCallable — একটা ফাংশন থেকে

```dart
// ফাংশনটা listen করলে তবেই চলবে; Future ফেরত দিলেও চলে
final stream = Rx.fromCallable(() => api.fetchUser());
```

## Rx.repeat — বারবার

```dart
// factory প্রতিবার নতুন stream দেয়, মোট ৩ বার
Rx.repeat((i) => Stream.value('চেষ্টা #$i'), 3)
    .listen(print); // চেষ্টা #0, চেষ্টা #1, চেষ্টা #2
```

## Rx.never ও Stream.empty

```dart
Rx.never<int>();   // কখনো কিছু দেয় না, কখনো শেষও হয় না
Stream<int>.empty(); // কিছু দেয় না, সাথে সাথে done
```

টেস্টিং আর বিশেষ কিছু ক্ষেত্রে (যেমন `switchMap`-এ "কিছু করো না" বোঝাতে) কাজে লাগে।

## Rx.concatEager, Rx.using ইত্যাদি

```dart
// সবগুলো একসাথে শুরু করে, কিন্তু ক্রম ঠিক রেখে আউটপুট দেয়
Rx.concatEager([streamA, streamB]);

// resource তৈরি করে, stream শেষে নিজে পরিষ্কার করে
Rx.using<String, Database>(
  () => Database.open(),
  (db) => db.watchUsers(),
  (db) => db.close(),
);
```

## সারসংক্ষেপ

| কাজ | কোড |
|---|---|
| একটা মান | `Stream.value(x)` |
| লিস্ট থেকে | `Stream.fromIterable(list)` |
| Future থেকে | `Stream.fromFuture(f)` |
| পর্যায়ক্রমে | `Stream.periodic(d, (i) => i)` |
| delay করে একটা মান | `Rx.timer(x, d)` |
| সংখ্যার পরিসর | `Rx.range(a, b)` |
| lazy তৈরি | `Rx.defer(() => ...)` |
| ফাংশন থেকে | `Rx.fromCallable(fn)` |
| বারবার | `Rx.repeat(factory, n)` |
| কিছুই না | `Stream.empty()` / `Rx.never()` |

```quiz
`Rx.defer`-এর বিশেষত্ব কী?
- এটা stream-কে delay করে
+ factory ফাংশনটা listen করার সময় চলে, stream তৈরির সময় না
- এটা error উপেক্ষা করে
> defer = lazy। প্রতিটি listener-এর জন্য নতুন করে stream বানায়।
```
