# Custom Operator ও Backpressure

## নিজের operator বানাও — Extension method

একই operator চেইন বারবার লিখছ? Extension বানিয়ে ফেলো:

```dart
extension SearchX on Stream<String> {
  /// সার্চ ইনপুটের জন্য স্ট্যান্ডার্ড প্রস্তুতি
  Stream<String> searchQuery({Duration wait = const Duration(milliseconds: 400)}) =>
      debounceTime(wait)
          .map((s) => s.trim())
          .where((s) => s.length >= 2)
          .distinct();
}

// ব্যবহার
textChanges.searchQuery().switchMap(api.searchStream).listen(show);
```

আরেকটা উদাহরণ — লগিং operator:

```dart
extension DebugX<T> on Stream<T> {
  Stream<T> debug(String tag) => doOnListen(() => print('[$tag] listen'))
      .doOnData((v) => print('[$tag] ● $v'))
      .doOnError((e, _) => print('[$tag] ✕ $e'))
      .doOnDone(() => print('[$tag] | done'))
      .doOnCancel(() => print('[$tag] cancel'));
}

stream.debug('search').listen(...);
```

## StreamTransformer — নিচু স্তরের নিয়ন্ত্রণ

একদম নতুন আচরণ চাইলে `StreamTransformer`:

```dart
/// প্রতি n তম মান পাঠায়
StreamTransformer<T, T> everyNth<T>(int n) {
  var i = 0;
  return StreamTransformer.fromHandlers(
    handleData: (data, sink) {
      if (++i % n == 0) sink.add(data);
    },
    handleError: (e, st, sink) => sink.addError(e, st),
    handleDone: (sink) => sink.close(),
  );
}

Stream.fromIterable([1, 2, 3, 4, 5, 6]).transform(everyNth(2)); // 2, 4, 6
```

> ⚠️ উপরের transformer-এ `i` সব listener-এর মধ্যে শেয়ার হয়। প্রতিটি listen-এ আলাদা state চাইলে `StreamTransformer.fromBind` বা `Stream.multi` / `Rx.defer` দিয়ে প্রতি-subscription state রাখো:

```dart
extension EveryNth<T> on Stream<T> {
  Stream<T> everyNth(int n) => Rx.defer(() {
        var i = 0; // প্রতিটি listen-এ নতুন
        return where((_) => ++i % n == 0);
      }, reusable: true);
}
```

## Stream.multi — নিজের মতো stream

```dart
Stream<int> countdown(int from) => Stream.multi((controller) {
  var n = from;
  final timer = Timer.periodic(const Duration(seconds: 1), (t) {
    controller.add(n--);
    if (n < 0) { t.cancel(); controller.close(); }
  });
  controller.onCancel = timer.cancel; // listener চলে গেলে পরিষ্কার
});
```

প্রতিটি listener আলাদা `controller` পায় — নিরাপদ cold stream বানানোর আধুনিক উপায়।

## Backpressure — উৎস খুব দ্রুত হলে

উৎস প্রতি সেকেন্ডে ১০০০ ইভেন্ট দিচ্ছে, কিন্তু তুমি প্রতি সেকেন্ডে ১০টা প্রসেস করতে পারো। এটা **backpressure** সমস্যা। কৌশল:

```mermaid
flowchart TB
  F["🚰 দ্রুত উৎস"] --> Q{"কী করবে?"}
  Q -->|"কিছু বাদ দাও"| D["throttleTime / debounceTime /<br/>sampleTime / exhaustMap"]
  Q -->|"জমিয়ে একসাথে"| B["bufferTime / bufferCount"]
  Q -->|"শুধু সর্বশেষটা"| S["switchMap / sample"]
  Q -->|"একসাথে কয়টা চলবে সীমিত"| M["flatMap(maxConcurrent: n)<br/>concatMap"]
  Q -->|"উৎসকে থামাও"| P["subscription.pause() / resume()"]
```

| কৌশল | Operator | উদাহরণ |
|---|---|---|
| বাদ দেওয়া (drop) | `throttleTime`, `exhaustMap` | স্ক্রল, বাটন |
| শেষটা রাখা (latest) | `sampleTime`, `switchMap`, `debounceTime` | সেন্সর, সার্চ |
| জমানো (batch) | `bufferTime`, `bufferCount` | অ্যানালিটিক্স |
| সীমিত সমান্তরাল | `flatMap(maxConcurrent:)` | ফাইল আপলোড |
| pause | `pause()` / `resume()` | ফাইল পড়া |

Dart-এর single-subscription stream-এ `pause()` করলে `async*` জেনারেটর `yield`-এ সত্যিই থেমে যায় — আসল backpressure। Broadcast stream-এ pause করলে ইভেন্ট শুধু বাফার হয়।

## কিছু অ্যাডভান্সড factory

```dart
// সব শেষ হলে সবার শেষ মান (List)
Rx.forkJoinList([a, b, c]);

// দুটো stream একই মানগুলো একই ক্রমে দেয় কিনা (Future<bool> এর মতো Stream)
Rx.sequenceEqual(a, b);

// পরিবর্তনশীল সংখ্যক stream-এর combineLatest
Rx.combineLatestList(listOfStreams);

// switchMap-এর মতো, কিন্তু stream-এর stream থেকে
Rx.switchLatest(streamOfStreams);
```

## সাধারণ ভুল ও সমাধান

| ভুল | সমাধান |
|---|---|
| listen-এর ভেতরে listen | `switchMap` / `flatMap` |
| cold stream বহুবার listen = বহু API কল | `share()` / `shareReplay()` |
| দেরিতে আসা listener মান পায় না | `BehaviorSubject` / `shareValue()` |
| নেভিগেশনের জন্য BehaviorSubject | `PublishSubject` |
| `build()`-এ stream তৈরি | `initState` / BLoC-এ তৈরি |
| subscription cancel না করা | `CompositeSubscription` / `takeUntil` |
| `ReplaySubject` সীমাহীন | `maxSize` দাও |
| error হ্যান্ডল না করা | `onError`, `onErrorReturnWith`, state প্যাটার্ন |

```quiz
উৎস খুব দ্রুত ইভেন্ট দিচ্ছে আর প্রতিটি ইভেন্টে ভারী API কল হয়। একসাথে সর্বোচ্চ ৩টা কল চালাতে চাও। কোনটা?
- switchMap
+ flatMap(maxConcurrent: 3)
- concatMap
> concatMap একবারে ১টা চালায়; flatMap(maxConcurrent: 3) একবারে ৩টা পর্যন্ত।
```
