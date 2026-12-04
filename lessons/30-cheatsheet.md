# চিট শিট: কোন operator কখন

অভিনন্দন! 🎉 তুমি শূন্য থেকে প্রো লেভেল পর্যন্ত RxDart-এর সব গুরুত্বপূর্ণ বিষয় শেষ করেছ। এই পেজটা বুকমার্ক করে রাখো।

## "আমি চাই..." → operator

| আমি চাই... | ব্যবহার করো |
|---|---|
| প্রতিটি মান বদলাতে | `map` |
| কিছু মান বাদ দিতে | `where`, `whereType` |
| চলমান হিসাব/state | `scan` |
| পরপর ডুপ্লিকেট বাদ | `distinct` |
| সব ডুপ্লিকেট বাদ | `distinctUnique` |
| টাইপ থামলে কাজ | `debounceTime` |
| ডাবল-ক্লিক আটকাতে | `throttleTime`, `exhaustMap` |
| শুধু সর্বশেষ async কাজের ফল | `switchMap` |
| সব async কাজ সমান্তরালে | `flatMap` |
| async কাজ ক্রমানুসারে | `concatMap`, `asyncMap` |
| একাধিক ইনপুট থেকে একটা ফল | `Rx.combineLatest` |
| একাধিক ইভেন্ট উৎস একসাথে | `Rx.merge` |
| ক্লিকের সময় অন্য stream-এর মান | `withLatestFrom` |
| সবাই শেষ হলে একসাথে | `Rx.forkJoin` |
| শুরুতে লোডিং | `startWith` |
| error হলে ডিফল্ট মান | `onErrorReturn`, `onErrorReturnWith` |
| error হলে বিকল্প উৎস | `onErrorResume` |
| ব্যর্থ হলে আবার চেষ্টা | `Rx.retry`, `Rx.retryWhen` |
| widget বন্ধ হলে থামাতে | `takeUntil`, `CompositeSubscription` |
| একাধিক listener, একবার কাজ | `share`, `shareReplay`, `shareValue` |
| ইভেন্ট জমিয়ে batch | `bufferCount`, `bufferTime` |
| আগের আর এখনের মান | `pairwise` |
| ডিবাগ লগ | `doOnData`, `doOnError` |

## প্রো রেসিপি

| সমস্যা | রেসিপি | লেসন |
|---|---|---|
| লাইভ সার্চ | `debounceTime` → `distinct` → `switchMap` | ১৭ |
| Infinite scroll | actions → `exhaustMap` → `scan(reducer)` | ২৩ |
| Offline-first | UI দেখে DB `watch()`, network শুধু DB লেখে | ২২ |
| Cache তারপর network | `Rx.concat([cache, network])` | ২২ |
| WebSocket reconnect | `Rx.retryWhen` + exponential backoff + `share` | ২৪ |
| Lifecycle-সচেতন polling | lifecycle → `switchMap(periodic / empty)` | ২৪ |
| Typing indicator | `merge(throttle→true, debounce→false)` | ২৪ |
| Undo/redo | immutable state + `scan` | ২৫ |
| Optimistic update | `startWith(optimistic)` + `onErrorResume(rollback)` | ২৫ |
| Async form validation | `debounceTime` + `switchMap` + `startWith('checking')` | ২৫ |
| flutter_bloc concurrency | `droppable`=exhaustMap, `restartable`=switchMap | ২৬ |
| ভারী পার্সিং | `asyncMap(Isolate.run)` | ২৭ |
| অপ্রয়োজনীয় rebuild | `map(select).distinct()` + record/Equatable | ২৮ |

## Subject বাছাই

```mermaid
flowchart TB
  Q{"এটা কি state<br/>(বর্তমান মান আছে)?"}
  Q -->|হ্যাঁ| B["BehaviorSubject"]
  Q -->|না| Q2{"নতুন listener-এর কি<br/>আগের ইতিহাস লাগবে?"}
  Q2 -->|হ্যাঁ| R["ReplaySubject(maxSize: n)"]
  Q2 -->|না| P["PublishSubject"]
```

## Flattening বাছাই

```mermaid
flowchart TB
  Q{"নতুন ইভেন্ট এলে চলমান কাজের কী হবে?"}
  Q -->|বাতিল| S[switchMap]
  Q -->|চলুক, নতুনটাও চলুক| F[flatMap]
  Q -->|চলুক, নতুনটা অপেক্ষা করুক| C[concatMap]
  Q -->|চলুক, নতুনটা বাদ| E[exhaustMap]
```

## Dart বিল্ট-ইন বনাম RxDart

| Dart বিল্ট-ইন (import লাগে না) | RxDart (import লাগে) |
|---|---|
| `map`, `where`, `expand`, `asyncMap`, `asyncExpand` | `scan`, `mapTo`, `whereType`, `flatMap`, `switchMap`, `concatMap`, `exhaustMap` |
| `take`, `skip`, `takeWhile`, `skipWhile`, `distinct` | `takeUntil`, `skipUntil`, `distinctUnique`, `takeLast` |
| `handleError`, `timeout` | `onErrorReturn`, `onErrorResume`, `Rx.retry` |
| `first`, `last`, `toList`, `reduce`, `fold` | `max`, `min` |
| `StreamController`, `asBroadcastStream` | `PublishSubject`, `BehaviorSubject`, `ReplaySubject`, `share*` |
| — | `debounceTime`, `throttleTime`, `sampleTime`, `delay`, `interval` |
| — | `combineLatest`, `zip`, `merge`, `concat`, `forkJoin`, `race`, `withLatestFrom`, `startWith` |
| — | `bufferCount`, `bufferTime`, `pairwise`, `window*` |

## পরের ধাপ 🚀

- 📘 [RxDart অফিসিয়াল ডকুমেন্টেশন](https://pub.dev/documentation/rxdart/latest/)
- 📦 [pub.dev/packages/rxdart](https://pub.dev/packages/rxdart)
- 📗 [Dart: Asynchronous programming — Streams](https://dart.dev/libraries/async/using-streams)
- 🎨 [RxMarbles](https://rxmarbles.com) — আরও marble diagram
- 💻 [DartPad](https://dartpad.dev) — ব্রাউজারে Dart চালাও

এই সাইটে কোনো ভুল পেলে বা নতুন টপিক চাইলে [GitHub-এ issue খোলো](https://github.com/dartplayground/rxdart-bangla/issues) বা PR দাও। শুভকামনা! 💙
