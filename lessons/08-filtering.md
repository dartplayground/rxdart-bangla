# ফিল্টারিং: where, distinct, take...

Filtering operator ঠিক করে কোন মান **যাবে** আর কোনটা **আটকাবে**। মান বদলায় না, শুধু বাছাই করে।

## where — শর্ত মানলে যাবে (Dart বিল্ট-ইন)

```pg
where
```

```dart
numbers.where((x) => x.isEven);
```

## distinct — পরপর একই মান বাদ (Dart বিল্ট-ইন)

```pg
distinct
```

```dart
Stream.fromIterable([1, 1, 2, 2, 1, 3])
    .distinct()
    .listen(print); // 1, 2, 1, 3
```

খেয়াল করো, শেষে `1` আবার এসেছে কারণ এর **ঠিক আগেরটা** `2` ছিল। Dart-এর `distinct` শুধু **পরপর** ডুপ্লিকেট বাদ দেয়।

নিজের তুলনা নিয়ম দিতে পারো:

```dart
users.distinct((a, b) => a.id == b.id);
```

## distinctUnique — জীবনে একবারই (RxDart)

```pg
distinctUnique
```

```dart
Stream.fromIterable([1, 1, 2, 2, 1, 3])
    .distinctUnique()
    .listen(print); // 1, 2, 3
```

এটা ভেতরে একটা `Set` রাখে, তাই আগে কখনো এসেছে এমন মান আর যাবে না। সাবধান: অসীম stream-এ memory বাড়তে থাকে।

## take ও skip (Dart বিল্ট-ইন)

```pg
take
```

```pg
skip
```

```dart
stream.take(3);  // প্রথম ৩টা নিয়ে done
stream.skip(2);  // প্রথম ২টা বাদ দাও
stream.first;    // প্রথমটা (Future)
stream.last;     // শেষটা (Future)
```

## takeWhile / skipWhile (Dart বিল্ট-ইন)

```pg
takeWhile
```

```dart
stream.takeWhile((x) => x < 4); // শর্ত ভাঙলেই শেষ — পরে ছোট মান এলেও আর নেবে না
stream.skipWhile((x) => x < 4); // শর্ত ভাঙা পর্যন্ত বাদ, তারপর সব
stream.takeWhileInclusive((x) => x < 4); // RxDart: শর্ত ভাঙা মানটাও নেয়
```

## takeUntil — অন্য stream বললে থামো (RxDart) ⭐

```pg
takeUntil
```

```dart
final dispose$ = PublishSubject<void>();

Stream.periodic(const Duration(seconds: 1), (i) => i)
    .takeUntil(dispose$)
    .listen(print);

// পরে:
dispose$.add(null); // stream সাথে সাথে done
```

Subscription ম্যানেজমেন্টে এটা খুব জনপ্রিয় প্যাটার্ন — Memory লেসনে আবার দেখব।

## skipUntil — অন্য stream বলার আগ পর্যন্ত বাদ (RxDart)

```pg
skipUntil
```

```dart
sensorData.skipUntil(calibrationDone$); // ক্যালিব্রেশনের আগের ডেটা বাদ
```

## আরও কিছু

```dart
stream.where((x) => x != null); // null বাদ
stream.ignoreElements();     // সব data বাদ, শুধু error আর done
stream.elementAt(2);         // ৩য় মান (Future)
stream.takeLast(2);          // শেষ ২টা (stream শেষ হলে)
```

## সারসংক্ষেপ

| Operator | কোথা থেকে | কাজ |
|---|---|---|
| `where` | Dart | শর্ত মানলে |
| `distinct` | Dart | পরপর ডুপ্লিকেট বাদ |
| `distinctUnique` | RxDart | সব ডুপ্লিকেট বাদ |
| `take(n)` / `skip(n)` | Dart | প্রথম n টা নাও / বাদ দাও |
| `takeWhile` / `skipWhile` | Dart | শর্ত পর্যন্ত |
| `takeUntil(s)` | RxDart | s emit করলে থামো |
| `skipUntil(s)` | RxDart | s emit করার পর থেকে নাও |

```quiz
`[3, 3, 5, 3]` stream-এ Dart-এর `.distinct()` কী দেবে?
- 3, 5
+ 3, 5, 3
- 3, 3, 5, 3
> Dart-এর `distinct` শুধু পরপর ডুপ্লিকেট বাদ দেয়। সব ডুপ্লিকেট বাদ দিতে `distinctUnique`।
```

```quiz
`.takeWhile((x) => x < 4)`-এ মান আসে 1, 5, 2। আউটপুট কী?
+ 1, তারপর done
- 1, 2
- 1, 5, 2
> শর্ত প্রথমবার ভাঙার সাথে সাথে stream শেষ। পরের 2 আর আসে না।
```
