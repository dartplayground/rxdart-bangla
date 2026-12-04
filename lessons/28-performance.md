# ডিবাগিং ও পারফরম্যান্স

প্রো ডেভেলপারের কোড শুধু চলে না — **দ্রুত** চলে, আর কিছু ভাঙলে **মিনিটে** কারণ বের করা যায়।

## ১. অপ্রয়োজনীয় rebuild ঠেকাও

`StreamBuilder` প্রতিটি ইভেন্টে rebuild করে — মান একই হলেও! সমাধান: `distinct()`।

```dart
// ❌ পুরো state থেকে শুধু count দেখাচ্ছি, কিন্তু অন্য field বদলালেও rebuild
StreamBuilder(stream: bloc.state, builder: (_, s) => Text('${s.data!.count}'));

// ✅ "select" প্যাটার্ন: যেটুকু দরকার সেটুকু, আর বদলালে তবেই
StreamBuilder(
  stream: bloc.state.map((s) => s.count).distinct(),
  builder: (_, s) => Text('${s.data}'),
);
```

> ⚠️ কিন্তু উপরের ✅ কোডেও একটা বাগ আছে: `bloc.state.map(...)` **build-এর ভেতরে** — প্রতি rebuild-এ নতুন stream! ঠিক উপায়: BLoC-এ আগেই তৈরি করে রাখো:
> ```dart
> late final Stream<int> count = state.map((s) => s.count).distinct();
> ```

### distinct-এর জন্য == লাগবে

ক্লাসে `==` না থাকলে `distinct()` রেফারেন্স তুলনা করে — প্রতিটি নতুন অবজেক্টকে "আলাদা" ভাবে। সমাধান:

```dart
// Dart 3 record — == বিনামূল্যে
Stream<(int, bool)> summary = state.map((s) => (s.count, s.loading)).distinct();

// অথবা equatable / freezed প্যাকেজ
class CartView extends Equatable {
  const CartView(this.items, this.total);
  final List<Item> items;
  final double total;
  @override
  List<Object?> get props => [items, total];
}
```

## ২. Hot path-এ ভারী কাজ নয়

```dart
// ❌ প্রতিটি স্ক্রল ইভেন্টে (সেকেন্ডে ৬০+) ভারী হিসাব
scroll$.map(expensiveLayoutCalc).listen(update);

// ✅ ফ্রেমের হারে সীমিত করো
scroll$.sampleTime(const Duration(milliseconds: 16)).map(expensiveLayoutCalc).listen(update);
```

| উৎস | গতি | ব্যবস্থা |
|---|---|---|
| স্ক্রল/ড্র্যাগ | ৬০-১২০/সেকেন্ড | `sampleTime`, `throttleTime` |
| সেন্সর (accelerometer) | ১০০+/সেকেন্ড | `sampleTime`, `bufferTime` + গড় |
| টাইপিং | ৫-১০/সেকেন্ড | `debounceTime` |
| WebSocket টিক | অনিয়মিত | `bufferTime` + batch UI update |

## ৩. একই কাজ বারবার নয় — share

```dart
// ❌ ৩টা widget = ৩টা socket কানেকশন
Stream<Price> get prices => _connect();

// ✅ একটা কানেকশন, সবাই শেয়ার
late final ValueStream<Price> prices = _connect().shareValue();
```

## ৪. ডিবাগিং টুলবক্স 🔧

### debug operator (Advanced লেসন থেকে)

```dart
extension DebugX<T> on Stream<T> {
  Stream<T> debug(String tag) {
    if (!kDebugMode) return this; // রিলিজে শূন্য খরচ
    final sw = Stopwatch()..start();
    return doOnListen(() => debugPrint('[$tag] 🔌 listen'))
        .doOnData((v) => debugPrint('[$tag] ● $v  (+${sw.elapsedMilliseconds}ms)'))
        .doOnError((e, _) => debugPrint('[$tag] ✕ $e'))
        .doOnDone(() => debugPrint('[$tag] ┃ done'))
        .doOnCancel(() => debugPrint('[$tag] ✂ cancel'));
  }
}

query$.debug('raw')
    .debounceTime(const Duration(milliseconds: 300)).debug('debounced')
    .switchMap(api.search).debug('results')
    .listen(show);
```

চেইনের প্রতিটি ধাপে কী যাচ্ছে টাইমস্ট্যাম্প সহ দেখা যায় — এটা দিয়েই ৯০% বাগ ধরা পড়ে।

### সাধারণ লক্ষণ → কারণ

| লক্ষণ | সম্ভাব্য কারণ |
|---|---|
| কিছুই আসে না | কেউ listen করেনি (stream lazy!), বা `combineLatest`-এর একটা উৎস কখনো emit করেনি |
| প্রথম মান হারায় | broadcast/PublishSubject-এ listen-এর আগে add |
| দুইবার আসে / দুইবার API কল | cold stream দুইবার listen, `share` নেই |
| `Bad state: Stream has already been listened to` | single-subscription দুইবার listen |
| `Cannot add new events after calling close` | dispose-এর পর async কাজ add করছে — `isClosed` চেক বা `takeUntil` |
| `setState() called after dispose()` | subscription cancel হয়নি |
| মেমরি বাড়তেই থাকে | cancel না করা, `ReplaySubject` সীমাহীন, `distinctUnique` অসীম stream-এ |
| পুরনো ফল নতুনটাকে মুছে দেয় | `flatMap`-এর জায়গায় `switchMap` দরকার |

### DevTools

- **Memory** ট্যাব → snapshot নিয়ে `_StreamSubscription` বা তোমার BLoC ক্লাস খোঁজো। স্ক্রিন বন্ধের পরও থাকলে leak।
- **Performance** ট্যাব → jank হলে কোন listener ভারী কাজ করছে দেখো।
- **Rebuild stats** (Flutter Inspector) → কোন widget বেশি rebuild হচ্ছে।

## ৫. টেস্টে leak ধরা

```dart
test('dispose করলে state stream শেষ হয় (leak নেই)', () async {
  final bloc = SearchBloc(FakeApi());
  final finished = bloc.state.drain<void>(); // stream শেষ হলে complete হবে
  bloc.dispose();
  await finished.timeout(const Duration(seconds: 1)); // শেষ না হলে টেস্ট fail
});
```

```quiz
`StreamBuilder` একই মানে বারবার rebuild হচ্ছে। প্রথম কী চেষ্টা করবে?
+ stream-এ `.distinct()` আর state ক্লাসে সঠিক `==` (record/Equatable)
- StreamBuilder বাদ দিয়ে setState
- debounceTime বসানো
```

```quiz
`combineLatest3` থেকে কিছুই আসছে না, কিন্তু কোনো error নেই। সবচেয়ে সম্ভাব্য কারণ?
- combineLatest3 বাগি
+ তিনটা উৎসের কোনো একটা এখনো একবারও emit করেনি
- listen-এ onError নেই
> combineLatest সবার অন্তত একটা মান পাওয়া পর্যন্ত অপেক্ষা করে। সন্দেহজনক উৎসে `startWith` দাও বা BehaviorSubject.seeded ব্যবহার করো।
```
