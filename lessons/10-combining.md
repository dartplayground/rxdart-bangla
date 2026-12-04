# একাধিক Stream মেলানো

বাস্তব অ্যাপে ডেটা আসে অনেক জায়গা থেকে — ইমেইল ফিল্ড, পাসওয়ার্ড ফিল্ড, নেটওয়ার্ক স্ট্যাটাস। এদের মেলানোর জন্য combining operator।

## combineLatest — সবার সর্বশেষ মান ⭐

যেকোনো একটা stream নতুন মান দিলে, **সবার সর্বশেষ মান** মিলিয়ে নতুন ফল দেয়। তবে শুরুতে **সবাই অন্তত একবার** মান দেওয়া পর্যন্ত অপেক্ষা করে।

```pg
combineLatest
```

```dart
final email = BehaviorSubject<String>.seeded('');
final password = BehaviorSubject<String>.seeded('');

final Stream<bool> canSubmit = Rx.combineLatest2(
  email,
  password,
  (String e, String p) => e.contains('@') && p.length >= 6,
);

// Flutter-এ: সাবমিট বাটন enable/disable
StreamBuilder<bool>(
  stream: canSubmit,
  builder: (context, snap) => ElevatedButton(
    onPressed: snap.data == true ? submit : null,
    child: const Text('লগইন'),
  ),
);
```

২ থেকে ৯টা পর্যন্ত: `combineLatest2` ... `combineLatest9`। যেকোনো সংখ্যার জন্য `Rx.combineLatest(list, (values) => ...)` বা `Rx.combineLatestList(list)`।

## zip — জোড়ায় জোড়ায়

প্রতিটি stream থেকে **একটা একটা** নিয়ে জোড়া বাঁধে। প্রথমটার ১ম + দ্বিতীয়টার ১ম, তারপর ২য় + ২য়...

```pg
zip
```

```dart
Rx.zip2(
  Stream.fromIterable(['রহিম', 'করিম']),
  Stream.fromIterable([25, 30]),
  (String name, int age) => '$name ($age)',
).listen(print); // রহিম (25), করিম (30)
```

**combineLatest বনাম zip:** combineLatest সর্বশেষ মান পুনঃব্যবহার করে; zip প্রতিটি মান একবারই ব্যবহার করে আর জোড়া না পাওয়া পর্যন্ত অপেক্ষা করে।

## merge — সব একসাথে মিশিয়ে দাও

```pg
merge
```

```dart
final refresh = Rx.merge([
  pullToRefresh$,
  retryButton$,
  Stream.periodic(const Duration(minutes: 5)),
]);
refresh.listen((_) => loadData()); // যেকোনো কারণে রিফ্রেশ
```

## concat — একটার পর একটা

```pg
concat
```

```dart
Rx.concat([
  cache.load(),     // আগে ক্যাশ থেকে দেখাও
  api.fetchFresh(), // ক্যাশ শেষ হলে নেটওয়ার্ক থেকে
]);
```

> ⚠️ দ্বিতীয় stream-টা প্রথমটা **শেষ (done)** হওয়ার পরেই listen করা হয়। প্রথমটা কখনো শেষ না হলে দ্বিতীয়টা কখনো শুরু হবে না।

## withLatestFrom — "আমি emit করলে, ওর সর্বশেষটা নাও"

combineLatest-এর মতো, কিন্তু শুধু **মূল stream** ট্রিগার করে। অন্যটা শুধু মান সরবরাহ করে।

```pg
withLatestFrom
```

```dart
submitButton$
    .withLatestFrom(formData$, (_, data) => data)
    .listen(api.submit); // শুধু বাটন চাপলে, সর্বশেষ ফর্ম ডেটা নিয়ে
```

## startWith — শুরুতে একটা মান

```pg
startWith
```

```dart
api.fetchUsers()
    .map<UiState>((u) => Loaded(u))
    .startWith(Loading()); // প্রথমেই লোডিং দেখাও

stream.startWithMany([1, 2, 3]); // একাধিক মান দিয়ে শুরু
```

## race — যে আগে আসে

প্রথম যে stream emit করে, শুধু সেটাই চলে; বাকিগুলো বাতিল।

```pg
race
```

```dart
Rx.race([
  serverA.fetch(),
  serverB.fetch(), // যে সার্ভার আগে উত্তর দেবে
]);
```

## forkJoin — সবাই শেষ হলে, সবার শেষ মান

`Future.wait`-এর Stream সংস্করণ।

```pg
forkJoin
```

```dart
Rx.forkJoin2(
  api.fetchProfile(),
  api.fetchSettings(),
  (Profile p, Settings s) => Dashboard(p, s),
).listen(showDashboard);
```

> forkJoin-এর playground-এ `| close` বাটন দুটো লেনেই চাপতে হবে, নাহলে কিছু আসবে না!

## সারসংক্ষেপ

| Operator | কখন emit করে | উদাহরণ |
|---|---|---|
| `combineLatest` | যেকেউ বদলালে (সবার মান থাকলে) | ফর্ম ভ্যালিডেশন |
| `zip` | সবার থেকে নতুন একটা করে পেলে | জোড়া মেলানো |
| `merge` | যেকেউ emit করলে, যেমন আছে | একাধিক ট্রিগার |
| `concat` | একটা শেষ হলে পরেরটা | ক্যাশ → নেটওয়ার্ক |
| `withLatestFrom` | শুধু মূল stream emit করলে | সাবমিট বাটন |
| `startWith` | সবার আগে | লোডিং state |
| `race` | প্রথম জন জিতবে | দ্রুততম সার্ভার |
| `forkJoin` | সবাই শেষ হলে একবার | সমান্তরাল API কল |

```quiz
ইমেইল ও পাসওয়ার্ড দুটোই ভ্যালিড হলে লগইন বাটন enable করতে কোনটা?
+ Rx.combineLatest2
- Rx.zip2
- Rx.concat
> যেকোনো ফিল্ড বদলালেই আবার চেক করতে হবে, দুটোর সর্বশেষ মান নিয়ে — এটাই combineLatest।
```

```quiz
A দেয় 1, 2, 3 আর পরে B দেয় X। `Rx.zip2(A, B, ...)` কী দেবে?
- 1X, 2X, 3X
+ 1X (B থেকে আর কিছু না এলে এটুকুই)
- 3X
> zip প্রতিটি মান একবারই ব্যবহার করে। B-র একটা মান = একটা জোড়া।
```
