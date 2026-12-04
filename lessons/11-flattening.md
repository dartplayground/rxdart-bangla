# flatMap, switchMap, concatMap, exhaustMap

এটা RxDart-এর **সবচেয়ে গুরুত্বপূর্ণ** আর একটু কঠিন টপিক। মন দিয়ে playground গুলো চালাও!

## সমস্যাটা কী?

ধরো প্রতিটি সার্চ টেক্সটের জন্য API কল করবে, যেটা নিজেই একটা Stream (বা Future) ফেরত দেয়:

```dart
final Stream<Stream<List<Result>>> nested =
    queries.map((q) => api.search(q)); // 😱 Stream-এর ভেতরে Stream!
```

আমাদের দরকার `Stream<List<Result>>`, `Stream<Stream<...>>` না। ভেতরের stream-গুলোকে "সমান" করে (flatten) একটা stream বানাতে হবে। কিন্তু প্রশ্ন হলো — **একটা ভেতরের stream চলার সময় নতুন একটা এলে কী করব?** এই প্রশ্নের চারটা উত্তর = চারটা operator।

```mermaid
flowchart TB
  Q{"পুরনো inner চলছে,<br/>নতুন মান এলো। এখন?"}
  Q -->|"দুটোই চলুক"| F["flatMap<br/>(সমান্তরাল)"]
  Q -->|"পুরনোটা বাতিল"| S["switchMap<br/>(সর্বশেষটাই গুরুত্বপূর্ণ)"]
  Q -->|"লাইনে দাঁড়াক"| C["concatMap<br/>(ক্রমানুসারে)"]
  Q -->|"নতুনটা উপেক্ষা"| E["exhaustMap<br/>(ব্যস্ত, পরে এসো)"]
```

নিচের সব playground-এ প্রতিটি source মান `x` একটা inner stream শুরু করে যা ৪০০ms পরপর `xa`, `xb`, `xc` দেয়। ▶ চাপো আর চারটার পার্থক্য দেখো — `1` আর `2` কাছাকাছি সময়ে আসে।

## flatMap (mergeMap) — সবাই একসাথে

```pg
flatMap
```

```dart
userIds.flatMap((id) => api.fetchUser(id).asStream());
```

সব inner stream সমান্তরালে চলে, ফল **যে আগে আসে** সেই ক্রমে। `1a, 2a, 1b, 2b...` মিশে যায়।

**কখন:** স্বাধীন কাজ যেগুলোর ক্রম জরুরি না — যেমন একাধিক ছবি আপলোড, প্রতিটি মেসেজকে "read" মার্ক করা।

```dart
// একসাথে সর্বোচ্চ কয়টা চলবে তা সীমিত করা যায়
uploads.flatMap((file) => upload(file), maxConcurrent: 3);
```

## switchMap — নতুন এলে পুরনো বাতিল ⭐

```pg
switchMap
```

```dart
searchQuery
    .debounceTime(const Duration(milliseconds: 300))
    .switchMap((q) => api.search(q).asStream())
    .listen(showResults);
```

`2` আসার সাথে সাথে `1`-এর inner বাতিল — `1b`, `1c` আর আসে না।

**কখন:** যখন শুধু **সর্বশেষ** রিকোয়েস্টের ফল দরকার। সার্চ, পেজ বদলানো, ফিল্টার বদলানো। এটা একটা বিখ্যাত বাগ আটকায়: "আম" লিখে "আপেল" লিখলে, যদি "আম"-এর রেসপন্স দেরিতে আসে তাহলে ভুল ফল দেখাবে — switchMap পুরনোটা বাতিল করে দেয়।

## concatMap — লাইনে দাঁড়াও

```pg
concatMap
```

```dart
messagesToSend.concatMap((msg) => api.send(msg).asStream());
```

একটা inner শেষ হলে তবেই পরেরটা শুরু। ক্রম ১০০% ঠিক থাকে, কিন্তু ধীর হতে পারে।

**কখন:** ক্রম জরুরি — চ্যাট মেসেজ পাঠানো, ডাটাবেসে পরপর লেখা। (Dart-এর `asyncExpand` আর `asyncMap` আসলে concatMap-এর মতো আচরণ করে।)

## exhaustMap — ব্যস্ত থাকলে নতুনটা উপেক্ষা

```pg
exhaustMap
```

```dart
loginButton$
    .exhaustMap((_) => api.login(email, pass).asStream())
    .listen(onLoginResult);
```

`1` চলাকালীন `2` এলো — **উপেক্ষা**। `1` শেষ হওয়ার পর `3` এলে সেটা চলবে।

**কখন:** লগইন/সাবমিট বাটন — রিকোয়েস্ট চলাকালীন আবার চাপলে নতুন রিকোয়েস্ট যাবে না। Pull-to-refresh।

## তুলনা — মনে রাখার টেবিল

| Operator | নতুন এলে পুরনোটা... | ক্রম | সাধারণ ব্যবহার |
|---|---|---|---|
| `flatMap` | চলতে থাকে (সমান্তরাল) | মিশে যায় | স্বাধীন কাজ |
| `switchMap` | **বাতিল** | সর্বশেষটাই | সার্চ, ফিল্টার |
| `concatMap` | শেষ হওয়া পর্যন্ত নতুনটা অপেক্ষা করে | ঠিক থাকে | ক্রমিক লেখা |
| `exhaustMap` | চলতে থাকে, **নতুনটা বাদ** | — | সাবমিট বাটন |

## Future দিয়ে ব্যবহার

API কল সাধারণত Future ফেরত দেয়। `.asStream()` দিয়ে stream বানাও, অথবা `Rx.fromCallable`:

```dart
queries.switchMap((q) => Rx.fromCallable(() => api.search(q)));
```

## Nested subscribe — এড়িয়ে চলো ❌

```dart
// ❌ খারাপ: listen-এর ভেতরে listen
userIds.listen((id) {
  api.fetchUser(id).asStream().listen((user) { ... }); // কে cancel করবে?
});

// ✅ ভালো
userIds
    .switchMap((id) => api.fetchUser(id).asStream())
    .listen((user) { ... });
```

```quiz
"লগইন" বাটন চাপলে API কল হয়। কল চলাকালীন ইউজার আবার চাপলে নতুন কল যাওয়া উচিত না। কোনটা?
- switchMap
- flatMap
+ exhaustMap
> exhaustMap চলমান কাজ শেষ না হওয়া পর্যন্ত নতুন ইভেন্ট উপেক্ষা করে।
```

```quiz
সার্চে পুরনো রিকোয়েস্টের দেরিতে আসা ফল যেন নতুন ফল মুছে না দেয় — এর জন্য কোনটা?
+ switchMap
- concatMap
- flatMap
> switchMap নতুন query এলে পুরনো রিকোয়েস্টের subscription বাতিল করে।
```

```quiz
চ্যাটের মেসেজ ঠিক যে ক্রমে লেখা হয়েছে সেই ক্রমে সার্ভারে পাঠাতে কোনটা?
- flatMap
+ concatMap
- exhaustMap
```
