# Future ও async/await

Stream বোঝার আগে আমাদের বুঝতে হবে **Future**। কারণ Stream হলো আসলে "অনেকগুলো Future-এর ধারা"।

## Future কী?

ধরো তুমি রেস্টুরেন্টে খাবার অর্ডার দিলে। ওয়েটার তোমাকে একটা **টোকেন** দিল। খাবার এখনো আসেনি, কিন্তু টোকেনটা একটা **প্রতিশ্রুতি** — "ভবিষ্যতে খাবার আসবে"। এই টোকেনটাই `Future`।

একটা Future-এর তিনটা অবস্থা:

```mermaid
stateDiagram-v2
  [*] --> Uncompleted: অর্ডার দিলে
  Uncompleted --> CompletedWithValue: খাবার এসেছে ✅
  Uncompleted --> CompletedWithError: রান্নাঘরে আগুন 🔥
  CompletedWithValue --> [*]
  CompletedWithError --> [*]
```

গুরুত্বপূর্ণ কথা: **Future মাত্র একবার** complete হয় — একটা মান অথবা একটা error দিয়ে। তারপর শেষ।

```pg
future
```

## Future তৈরি ও ব্যবহার

```dart
Future<String> fetchUserName() {
  // ২ সেকেন্ড পরে নাম দেবে (নেটওয়ার্ক কলের মতো)
  return Future.delayed(
    const Duration(seconds: 2),
    () => 'রহিম',
  );
}

void main() {
  print('১. অর্ডার দিলাম');
  fetchUserName().then((name) {
    print('৩. নাম পেলাম: $name');
  });
  print('২. অপেক্ষা করার সময় অন্য কাজ করছি');
}
```

আউটপুট:

```text
১. অর্ডার দিলাম
২. অপেক্ষা করার সময় অন্য কাজ করছি
৩. নাম পেলাম: রহিম
```

লক্ষ্য করো — `২` আগে প্রিন্ট হয়েছে! কারণ Future **ব্লক করে না**। Dart অপেক্ষা না করে পরের লাইনে চলে যায়।

## async / await — সহজ ভাষায় লেখা

`.then()` চেইন লম্বা হলে পড়া কঠিন হয়ে যায়। তাই Dart দিয়েছে `async`/`await`:

```dart
Future<void> main() async {
  print('অর্ডার দিলাম');
  final name = await fetchUserName(); // এখানে "অপেক্ষা" করবে
  print('নাম পেলাম: $name');
}
```

- `async` — ফাংশনটা asynchronous, এটা সবসময় `Future` ফেরত দেয়
- `await` — Future complete না হওয়া পর্যন্ত **এই ফাংশনের** পরের লাইন থামিয়ে রাখে (পুরো অ্যাপ থামে না!)

## Error হ্যান্ডলিং

```pg
futureError
```

```dart
Future<String> fetchData() async {
  await Future.delayed(const Duration(milliseconds: 1500));
  throw Exception('নেটওয়ার্ক নেই');
}

Future<void> main() async {
  // পদ্ধতি ১: try/catch (async/await এর সাথে)
  try {
    final data = await fetchData();
    print(data);
  } catch (e) {
    print('সমস্যা: $e');
  } finally {
    print('যা-ই হোক, এটা চলবে');
  }

  // পদ্ধতি ২: catchError (then চেইনের সাথে)
  fetchData()
      .then(print)
      .catchError((e) => print('সমস্যা: $e'));
}
```

## কাজের কিছু Future টুল

```dart
// একসাথে অনেকগুলো Future চালাও, সবগুলো শেষ হলে ফল পাও
final results = await Future.wait([
  fetchUser(),
  fetchPosts(),
  fetchComments(),
]);

// সাথে সাথে মান দিয়ে Future
final f1 = Future.value(42);

// নির্দিষ্ট সময় পর
final f2 = Future.delayed(const Duration(seconds: 1), () => 'হ্যালো');

// টাইমআউট — ৫ সেকেন্ডে না এলে error
final data = await fetchData().timeout(const Duration(seconds: 5));
```

| টুল | কাজ |
|---|---|
| `Future.value(x)` | সাথে সাথে complete হওয়া Future |
| `Future.error(e)` | সাথে সাথে error দেওয়া Future |
| `Future.delayed(d, fn)` | নির্দিষ্ট সময় পরে চলে |
| `Future.wait([...])` | সব Future একসাথে, সবগুলোর ফল একটা List-এ |
| `Future.any([...])` | যে আগে শেষ হবে তার ফল |
| `.timeout(d)` | সময়সীমা বেঁধে দেওয়া |

## Future-এর সীমাবদ্ধতা

Future **শুধু একটা** মান দিতে পারে। কিন্তু যদি দরকার হয়:

- প্রতি সেকেন্ডে ঘড়ির সময়?
- ইউজারের প্রতিটা টাইপ?
- ডাউনলোডের প্রগ্রেস ১০%, ২০%, ৩০%...?

এখানে Future অচল। দরকার এমন কিছু যা **অনেকগুলো মান** সময়ের সাথে দিতে পারে — সেটাই **Stream**! পরের লেসনে দেখব।

```quiz
একটা Future কতবার মান দিতে পারে?
- যতবার খুশি
+ মাত্র একবার (মান অথবা error)
- কখনোই না, এটা শুধু void
> Future একবার complete হলে আর বদলায় না। অনেক মানের জন্য দরকার Stream।
```

```quiz
`await` ব্যবহার করলে কী হয়?
- পুরো অ্যাপ freeze হয়ে যায়
+ শুধু ওই async ফাংশনের পরের লাইন অপেক্ষা করে, অ্যাপ চলতে থাকে
- Future বাতিল হয়ে যায়
> `await` শুধু বর্তমান async ফাংশনকে pause করে; event loop অন্য কাজ চালাতে থাকে।
```
