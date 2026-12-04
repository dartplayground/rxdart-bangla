# Subscription ম্যানেজমেন্ট ও Memory leak

Stream নিয়ে কাজের সবচেয়ে বড় ফাঁদ: **listen করে cancel করতে ভুলে যাওয়া**।

## Memory leak কীভাবে হয়?

```mermaid
sequenceDiagram
  participant P as ProfilePage
  participant S as userStream (অ্যাপ জুড়ে)
  P->>S: listen()
  S-->>P: data
  Note over P: ইউজার পেজ থেকে বের হলো<br/>(widget dispose)
  S-->>P: data 😱 (এখনো যাচ্ছে!)
  Note over P: setState() called after dispose()<br/>+ widget memory মুক্ত হয় না
```

```dart
class _ProfilePageState extends State<ProfilePage> {
  @override
  void initState() {
    super.initState();
    // ❌ subscription কোথাও রাখা হয়নি, cancel হবে না
    authService.user$.listen((u) => setState(() => user = u));
  }
}
```

ফলাফল: পেজ বন্ধ করলেও listener চলে, `setState() called after dispose()` error, আর বারবার পেজ খুললে listener জমতে থাকে।

## সমাধান ১: StreamSubscription রেখে cancel

```dart
class _ProfilePageState extends State<ProfilePage> {
  StreamSubscription<User>? _sub;

  @override
  void initState() {
    super.initState();
    _sub = authService.user$.listen((u) => setState(() => user = u));
  }

  @override
  void dispose() {
    _sub?.cancel(); // ✅
    super.dispose();
  }
}
```

## সমাধান ২: CompositeSubscription — অনেকগুলো একসাথে (RxDart)

```dart
class _DashboardState extends State<Dashboard> {
  final _subs = CompositeSubscription();

  @override
  void initState() {
    super.initState();
    user$.listen(onUser).addTo(_subs);
    notifications$.listen(onNotification).addTo(_subs);
    connectivity$.listen(onConnectivity).addTo(_subs);
  }

  @override
  void dispose() {
    _subs.dispose(); // ✅ সব একসাথে cancel
    super.dispose();
  }
}
```

`_subs.clear()` সব cancel করে কিন্তু আবার ব্যবহার করা যায়; `dispose()` করার পর আর যায় না।

## সমাধান ৩: takeUntil প্যাটার্ন

```pg
takeUntil
```

```dart
class _ChatState extends State<Chat> {
  final _dispose$ = PublishSubject<void>();

  @override
  void initState() {
    super.initState();
    messages$
        .takeUntil(_dispose$)
        .listen(onMessage);
    typing$
        .debounceTime(const Duration(seconds: 1))
        .takeUntil(_dispose$)
        .listen(onTyping);
  }

  @override
  void dispose() {
    _dispose$.add(null); // সব stream একসাথে শেষ
    _dispose$.close();
    super.dispose();
  }
}
```

> ⚠️ `takeUntil` চেইনের **শেষের দিকে** রাখো। এর পরে `switchMap` থাকলে ভেতরের stream চলতে থাকতে পারে।

## সমাধান ৪: StreamBuilder ব্যবহার করো

সবচেয়ে সহজ — `StreamBuilder` নিজেই listen আর cancel সামলায়। যখন শুধু UI দেখাতে হবে, `listen` না করে `StreamBuilder` ব্যবহার করো।

## Subject/Controller close করো

Subscription cancel করা আর Subject close করা আলাদা জিনিস:

| | কে করে | কী হয় |
|---|---|---|
| `subscription.cancel()` | listener | "আমি আর শুনব না" |
| `subject.close()` | মালিক (BLoC) | "আর কিছু পাঠাব না", সবাইকে done পাঠায় |

যে Subject/Controller তৈরি করেছে, সে-ই `close()` করবে — সাধারণত BLoC-এর `dispose()`-এ।

## চেকলিস্ট ✅

- [ ] প্রতিটি `listen()`-এর subscription রাখা বা `addTo()` করা হয়েছে
- [ ] `dispose()`-এ সব cancel হচ্ছে
- [ ] BLoC-এর সব Subject `close()` হচ্ছে
- [ ] `setState` করার আগে `mounted` চেক (দরকার হলে)
- [ ] UI-র জন্য যতটা সম্ভব `StreamBuilder`
- [ ] `ReplaySubject`-এ `maxSize` দেওয়া আছে

```quiz
একটা widget-এ ৫টা stream listen করছ। সবচেয়ে পরিষ্কার উপায় কোনটা?
- ৫টা আলাদা StreamSubscription ভ্যারিয়েবল
+ CompositeSubscription-এ `.addTo()` করে `dispose()`-এ একবার
- কিছু না করা, Dart garbage collector সামলাবে
> Garbage collector সক্রিয় subscription মুক্ত করে না, কারণ stream এখনো listener-কে রেফারেন্স করে।
```
