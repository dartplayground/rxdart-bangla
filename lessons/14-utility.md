# Side effect ও Utility operator

## doOn... — উঁকি দিয়ে দেখো, কিছু বদলাবে না

এই operator গুলো stream-এর মান **বদলায় না**, শুধু পাশাপাশি কিছু কাজ (side effect) করে — লগিং, অ্যানালিটিক্স, লোডিং দেখানো।

```dart
api.fetchUsers()
    .asStream()
    .doOnListen(() => print('🔌 কেউ listen শুরু করেছে'))
    .doOnData((users) => print('📦 ${users.length} জন ইউজার'))
    .doOnError((e, st) => crashlytics.recordError(e, st))
    .doOnDone(() => print('✅ শেষ'))
    .doOnCancel(() => print('❌ বাতিল'))
    .listen(show);
```

| Operator | কখন চলে |
|---|---|
| `doOnListen` | কেউ listen করলে |
| `doOnData` | প্রতিটি data-তে |
| `doOnError` | error এলে |
| `doOnDone` | stream শেষ হলে |
| `doOnCancel` | subscription বাতিল হলে |
| `doOnEach` | যেকোনো ইভেন্টে (Notification হিসেবে) |
| `doOnPause` / `doOnResume` | pause/resume হলে |

> 💡 ডিবাগ করার সময় মাঝে `.doOnData(print)` বসিয়ে দেখো কোন ধাপে কী মান যাচ্ছে।

## timeInterval ও timestamp

```pg
timeInterval
```

```dart
clicks.timeInterval().listen((t) {
  print('${t.value}, আগেরটা থেকে ${t.interval.inMilliseconds}ms পরে');
});

events.timestamp().listen((t) {
  print('${t.value} এসেছে ${t.timestamp}-এ');
});
```

## materialize / dematerialize

ইভেন্টগুলোকে (data/error/done) `Notification` অবজেক্টে মুড়ে দেয়। Error সহ সবকিছু data হিসেবে পাওয়া যায় — লগিং বা টেস্টে কাজে লাগে।

```dart
Stream.fromIterable([1, 2])
    .concatWith([Stream.error('উফ')])
    .materialize()
    .listen(print);
// ৪টা Notification: data(1), data(2), error(উফ), done
// error-টাও এখন সাধারণ data হিসেবে আসে, stream ভাঙে না

// উল্টো কাজ: Notification থেকে আবার সাধারণ stream
notifications.dematerialize();
```

## খালি stream সামলানো

```dart
// কিছু না এলে একটা ডিফল্ট মান
searchResults.defaultIfEmpty(const []);

// কিছু না এলে অন্য stream
localCache.switchIfEmpty(api.fetch().asStream());
```

## অন্যান্য দরকারি

```dart
stream.ignoreElements();   // শুধু done/error চাই
stream.onErrorReturn(x);   // (Error লেসনে দেখেছি)
stream.max();              // Future: সবচেয়ে বড় মান
stream.min();              // Future: সবচেয়ে ছোট মান
stream.toList();           // Future<List>: সব মান (Dart)
stream.isEmpty;            // Future<bool> (Dart)
stream.contains(5);        // Future<bool> (Dart)
```

```quiz
`doOnData` কী করে?
- প্রতিটি মান বদলে দেয়
+ মান না বদলে প্রতিটি data-তে একটা side effect চালায়
- error ধরে
```
