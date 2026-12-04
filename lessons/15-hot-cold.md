# Hot বনাম Cold, share, ValueStream

এই ধারণাটা বুঝলে RxDart-এর অনেক "অদ্ভুত" বাগ পরিষ্কার হয়ে যাবে।

## Cold stream — Netflix 🎬

প্রত্যেক দর্শক নিজের মতো **শুরু থেকে** দেখে। প্রতিটি listener-এর জন্য উৎস নতুন করে চালু হয়।

```pg
cold
```

▶ চাপো: listener B ৩ সেকেন্ড পরে এসে **0 থেকে** শুরু পায়। দুইটা আলাদা টাইমার চলছে!

```dart
final cold = Stream.periodic(const Duration(seconds: 1), (i) => i);
// async* ফাংশন, Rx.defer, Stream.fromFuture(ফাংশন কল) — সবই cold
```

> ⚠️ **লুকানো বাগ:** একটা cold HTTP stream দুইবার listen করলে **দুইবার API কল** হবে!

## Hot stream — লাইভ টিভি 📺

উৎস একটাই, সবাই একসাথে দেখে। দেরিতে এলে আগেরটা মিস।

```pg
hot
```

listener B ৩ সেকেন্ড পরে এসে মাঝখান থেকে (3 থেকে) পায় — একই টাইমার শেয়ার হচ্ছে।

```dart
// সব Subject, broadcast StreamController, বাটন ক্লিক — hot
final hot = PublishSubject<int>();
```

## share — cold কে hot বানাও

```dart
final users$ = Rx.fromCallable(() => api.fetchUsers()).share();

users$.listen(updateList);
users$.listen(updateCount); // ✅ API একবারই কল হবে
```

`share()` ভেতরে একটা `PublishSubject` ব্যবহার করে। প্রথম listener এলে উৎস চালু হয়, সবাই চলে গেলে বন্ধ।

## shareReplay — share + শেষ মান মনে রাখো ⭐

```pg
shareReplay
```

listener B এসেই সর্বশেষ মান (2) সাথে সাথে পায়, তারপর বাকিগুলো।

```dart
final ValueStream<User> currentUser$ = authService.userChanges()
    .shareReplay(maxSize: 1);

// যেকোনো স্ক্রিন যখনই listen করুক, বর্তমান ইউজার সাথে সাথে পাবে
```

`shareReplay` একটা `ReplayStream` দেয়; `shareValue()` / `shareValueSeeded(x)` একটা **`ValueStream`** দেয় (BehaviorSubject দিয়ে তৈরি):

```dart
final ValueStream<int> count$ = source.shareValueSeeded(0);
print(count$.value); // synchronous ভাবে বর্তমান মান!
```

## ValueStream — বর্তমান মান সহ stream

`BehaviorSubject.stream` এবং `shareValue()`-এর ফল হলো `ValueStream`। এটা দিয়ে:

```dart
ValueStream<int> s = subject.stream;
s.value;        // বর্তমান মান (না থাকলে error)
s.valueOrNull;  // বর্তমান মান বা null
s.hasValue;     // মান আছে কিনা
s.error;        // সর্বশেষ error (থাকলে)
```

Flutter-এ খুব কাজের: `StreamBuilder(initialData: s.valueOrNull, ...)` দিলে প্রথম frame-এই সঠিক মান দেখা যায়, ফ্লিকার হয় না।

## publish ও connect — কখন শুরু হবে নিজে ঠিক করো

```dart
final connectable = source.publishReplay(maxSize: 1); // এখনো শুরু হয়নি
connectable.listen(a);
connectable.listen(b);
final subscription = connectable.connect(); // এখন শুরু! সবাই একসাথে পাবে

// পরে বন্ধ করতে:
await subscription.cancel();
```

| Method | ফেরত দেয় | ভেতরে |
|---|---|---|
| `share()` | `Stream` | PublishSubject |
| `shareReplay(maxSize:)` | `ReplayStream` | ReplaySubject |
| `shareValue()` | `ValueStream` | BehaviorSubject |
| `shareValueSeeded(x)` | `ValueStream` | BehaviorSubject.seeded |
| `publish()` / `publishReplay()` / `publishValue()` | Connectable | `connect()` করলে শুরু |

```quiz
একটা cold stream (যেটা API কল করে) তিনটা widget listen করলে কয়বার API কল হবে?
- ১ বার
+ ৩ বার
- ০ বার
> cold stream প্রতিটি listener-এর জন্য নতুন করে চলে। `.share()` বা `.shareReplay()` দিলে একবার।
```

```quiz
`.shareValueSeeded(0)` কী ফেরত দেয়?
- একটা Future
+ একটা ValueStream, যার `.value` দিয়ে বর্তমান মান পড়া যায়
- একটা PublishSubject
```
