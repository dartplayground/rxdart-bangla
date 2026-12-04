# Error হ্যান্ডলিং ও Retry

নেটওয়ার্ক যাবে, সার্ভার ক্র্যাশ করবে, JSON ভুল আসবে। ভালো অ্যাপ এসব সুন্দরভাবে সামলায়।

## Dart Stream-এ error কীভাবে চলে

```mermaid
flowchart LR
  S[Stream] -- "data, data, ✕ error, data..." --> L[listener]
```

Dart-এ একটা গুরুত্বপূর্ণ বিষয়: **error এলেও stream সাধারণত বন্ধ হয় না** (যদি না `cancelOnError: true` দাও বা উৎস নিজে বন্ধ করে)। অন্যান্য Rx লাইব্রেরিতে (RxJS, RxJava) error মানেই শেষ।

```dart
stream.listen(
  print,
  onError: (Object e, StackTrace st) => print('ধরা পড়েছে: $e'),
  cancelOnError: false, // ডিফল্ট
);
```

> ⚠️ `onError` না দিলে error **unhandled** হয়ে অ্যাপ ক্র্যাশ করতে পারে (Flutter-এ লাল স্ক্রিন/zone error)। সবসময় error হ্যান্ডল করো!

## handleError — error ধরে ফেলো (Dart বিল্ট-ইন)

```dart
stream
    .handleError((e) => log('সমস্যা: $e'))  // error গিলে ফেলে, stream চলে
    .listen(print);

// শুধু নির্দিষ্ট ধরনের error
stream.handleError(
  (e) => print('নেটওয়ার্ক সমস্যা'),
  test: (e) => e is SocketException,
);
```

## onErrorReturn — error হলে একটা মান দিয়ে শেষ (RxDart)

```pg
onErrorReturn
```

`1`, `2` পাঠাও, তারপর `✕ error` চাপো:

```dart
api.fetchPrices()
    .onErrorReturn(const [])  // error হলে খালি লিস্ট, তারপর done
    .listen(showPrices);

// error দেখে মান ঠিক করতে:
stream.onErrorReturnWith((error, stackTrace) =>
    error is TimeoutException ? 'টাইমআউট' : 'অজানা সমস্যা');
```

## onErrorResume — error হলে অন্য stream-এ চলে যাও (RxDart)

```pg
onErrorResume
```

```dart
api.liveFeed()
    .onErrorResume((error, st) => cache.loadFeed()) // নেটওয়ার্ক গেলে ক্যাশ
    .listen(showFeed);

// সবসময় একই বিকল্প stream হলে:
stream.onErrorResumeNext(backupStream);
```

## error হ্যান্ডল না করলে

```pg
noHandler
```

error সোজা listener-এ চলে যায়। `onError` না থাকলে অ্যাপ ক্র্যাশ।

## Rx.retry — আবার চেষ্টা করো ⭐

```pg
retry
```

```dart
Rx.retry(
  () => api.fetchData().asStream(), // প্রতিবার নতুন রিকোয়েস্ট
  3,                                // সর্বোচ্চ ৩ বার পুনরায় চেষ্টা
).listen(
  print,
  onError: (e) => print('৩ বার চেষ্টার পরও ব্যর্থ'),
);
```

> খেয়াল করো: retry-তে একটা **factory** ফাংশন দিতে হয়, কারণ প্রতিবার নতুন করে stream তৈরি করতে হবে।

### Exponential backoff — Rx.retryWhen

সাথে সাথে আবার চেষ্টা করলে সার্ভারের উপর চাপ পড়ে। প্রতিবার একটু বেশি অপেক্ষা করা ভালো (1s, 2s, 4s...):

```dart
var attempt = 0;
Rx.retryWhen(
  () => api.fetchData().asStream(),
  (error, stackTrace) {
    attempt++;
    if (attempt > 4 || error is! SocketException) {
      return Stream.error(error, stackTrace); // হাল ছেড়ে দাও
    }
    final wait = Duration(seconds: 1 << (attempt - 1)); // 1, 2, 4, 8
    return Rx.timer(null, wait); // এই stream emit করলে আবার চেষ্টা
  },
);
```

## Error-কে data বানানো — UI state প্যাটার্ন

Flutter-এ সবচেয়ে পরিষ্কার উপায়: error-কে একটা **state** বানাও।

```dart
sealed class UiState<T> {}
class Loading<T> extends UiState<T> {}
class Success<T> extends UiState<T> { final T data; Success(this.data); }
class Failure<T> extends UiState<T> { final Object error; Failure(this.error); }

Stream<UiState<List<User>>> users() => api.fetchUsers()
    .asStream()
    .map<UiState<List<User>>>((u) => Success(u))
    .startWith(Loading())
    .onErrorReturnWith((e, _) => Failure(e));
```

এখন UI-কে শুধু `switch` করতে হবে, `snapshot.hasError` এর ঝামেলা নেই।

## সারসংক্ষেপ

| Operator | কাজ |
|---|---|
| `listen(onError:)` | শেষ জায়গায় error ধরা |
| `handleError` | error গিলে ফেলা, stream চলে |
| `onErrorReturn(x)` | error → একটা মান, তারপর শেষ |
| `onErrorReturnWith(fn)` | error দেখে মান ঠিক করা |
| `onErrorResume(fn)` | error → বিকল্প stream |
| `Rx.retry(f, n)` | n বার পুনরায় চেষ্টা |
| `Rx.retryWhen(f, fn)` | নিজের শর্তে retry (backoff) |

```quiz
`Rx.retry`-এ সরাসরি stream না দিয়ে factory ফাংশন দিতে হয় কেন?
- এটা শুধু syntax-এর ব্যাপার
+ প্রতিবার চেষ্টায় নতুন করে stream (যেমন নতুন HTTP রিকোয়েস্ট) তৈরি করতে হয়
- factory দ্রুত চলে
```

```quiz
নেটওয়ার্ক না থাকলে ক্যাশ থেকে ডেটা দেখাতে কোনটা?
- onErrorReturn
+ onErrorResume
- handleError
> onErrorResume error হলে পুরো একটা বিকল্প stream-এ সুইচ করে।
```
