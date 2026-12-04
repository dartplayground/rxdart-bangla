# রূপান্তর: map, scan, expand

Transform operator প্রতিটি মানকে **বদলে** দেয়। এগুলো সবচেয়ে বেশি ব্যবহৃত operator।

## map — প্রতিটি মান বদলাও (Dart বিল্ট-ইন)

```pg
map
```

```dart
Stream.fromIterable([1, 2, 3])
    .map((x) => x * 10)
    .listen(print); // 10, 20, 30

// বাস্তব উদাহরণ: JSON থেকে model
apiStream.map((json) => User.fromJson(json));
```

## mapTo — সব মানকে একই মানে বদলাও (RxDart)

```dart
buttonClicks.mapTo(1); // প্রতিটি ক্লিক → 1
```

## scan — চলমান হিসাব (RxDart) ⭐

`scan` প্রতিটি নতুন মানের সাথে আগের হিসাব (accumulator) মিলিয়ে নতুন ফল দেয়। এটা `reduce`-এর মতো, কিন্তু **প্রতিটি ধাপের** ফল দেখায়।

```pg
scan
```

```dart
Stream.fromIterable([1, 2, 3, 4])
    .scan<int>((acc, value, index) => acc + value, 0)
    .listen(print); // 1, 3, 6, 10
```

`reduce` হলে শুধু শেষ মান `10` (একটা Future) পেতে। `scan` প্রতিটি ধাপ দেয়।

```mermaid
flowchart LR
  s0["seed: 0"] -->|"+1"| s1["1"] -->|"+2"| s2["3"] -->|"+3"| s3["6"] -->|"+4"| s4["10"]
```

বাস্তব ব্যবহার — শপিং কার্ট:

```dart
sealed class CartAction {}
class Add extends CartAction { final Item item; Add(this.item); }
class Remove extends CartAction { final Item item; Remove(this.item); }

final actions = PublishSubject<CartAction>();

final Stream<List<Item>> cart = actions.scan<List<Item>>(
  (items, action, _) => switch (action) {
    Add(:final item) => [...items, item],
    Remove(:final item) => items.where((i) => i != item).toList(),
  },
  const [],
);
```

এটাই Redux/BLoC-এর মূল ধারণা: **state = scan(actions)**।

## expand — একটা থেকে অনেক (Dart বিল্ট-ইন)

```dart
Stream.fromIterable([1, 2, 3])
    .expand((x) => [x, x * 100])
    .listen(print); // 1, 100, 2, 200, 3, 300

// বাস্তব উদাহরণ: পেজ থেকে আইটেম
pagesStream.expand((page) => page.items);
```

## asyncMap — async ফাংশন দিয়ে map (Dart বিল্ট-ইন)

```dart
userIds.asyncMap((id) => api.fetchUser(id)); // Future ফেরত দেওয়া ফাংশন
```

`asyncMap` একটার Future শেষ না হওয়া পর্যন্ত পরেরটা শুরু করে না (ক্রম ঠিক থাকে)। আরও নিয়ন্ত্রণ চাইলে `flatMap`/`switchMap` — সেটা Flattening লেসনে।

## whereType ও cast

```dart
final Stream<Object> mixed = Stream.fromIterable([1, 'a', 2, 'b']);
mixed.whereType<int>().listen(print); // 1, 2 (RxDart)

final Stream<dynamic> d = ...;
final Stream<int> ints = d.cast<int>(); // Dart বিল্ট-ইন
```

## সারসংক্ষেপ

| Operator | কোথা থেকে | কাজ |
|---|---|---|
| `map` | Dart | প্রতিটি মান বদলাও |
| `mapTo` | RxDart | সব মান → একটা নির্দিষ্ট মান |
| `scan` | RxDart | চলমান accumulator |
| `expand` | Dart | এক মান → অনেক মান |
| `asyncMap` | Dart | Future দিয়ে map, ক্রমানুসারে |
| `whereType<T>` | RxDart | নির্দিষ্ট টাইপ রাখো |

```quiz
`[2, 4, 6]` stream-এ `.scan((acc, v, i) => acc + v, 0)` কী দেবে?
- 12
+ 2, 6, 12
- 0, 2, 6, 12
> scan প্রতিটি মান আসার পর accumulator দেয়; seed নিজে emit হয় না।
```
