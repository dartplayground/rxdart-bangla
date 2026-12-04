# সময় নিয়ন্ত্রণ: debounce, throttle, delay

ইউজার খুব দ্রুত টাইপ করে, বারবার বাটন চাপে, সেন্সর প্রতি মিলিসেকেন্ডে ডেটা দেয়। সব ইভেন্ট প্রসেস করলে অ্যাপ ধীর হয়ে যায়, সার্ভারে অপ্রয়োজনীয় রিকোয়েস্ট যায়। সময়-ভিত্তিক operator এই সমস্যার সমাধান।

## debounceTime — "থামলে বলো" ⭐

লিফটের দরজার মতো: কেউ ঢুকলে টাইমার আবার শুরু হয়। শেষ জন ঢোকার পর নির্দিষ্ট সময় কেউ না এলে তবেই দরজা বন্ধ হয়।

```pg
debounceTime
```

▶ চাপো: `h e l l o` দ্রুত টাইপ হচ্ছে, কিন্তু output-এ শুধু শেষ `o` আসে — টাইপ থামার ৮০০ms পরে।

```dart
searchTextStream
    .debounceTime(const Duration(milliseconds: 500))
    .listen((query) => api.search(query));
```

**কখন:** সার্চ বক্স, অটো-সেভ, ফর্ম ভ্যালিডেশন, উইন্ডো resize।

## throttleTime — "নির্দিষ্ট সময়ে একবারই" ⭐

প্রথম ইভেন্ট সাথে সাথে যায়, তারপর নির্দিষ্ট সময় পর্যন্ত বাকি সব উপেক্ষা।

```pg
throttleTime
```

```dart
paymentButtonClicks
    .throttleTime(const Duration(seconds: 1))
    .listen((_) => pay()); // ডাবল-ক্লিকে দুইবার পেমেন্ট হবে না!

// শেষ মানটাও চাইলে:
scrollEvents.throttleTime(
  const Duration(milliseconds: 100),
  trailing: true, // সময় শেষে সর্বশেষটা পাঠাও
);
```

**কখন:** বাটন ডাবল-ক্লিক আটকানো, স্ক্রল ইভেন্ট, লোকেশন আপডেট সীমিত করা।

### debounce বনাম throttle

```mermaid
flowchart TB
  subgraph D["debounceTime"]
    d1["ইভেন্ট আসতে থাকলে অপেক্ষা করো"] --> d2["চুপ হলে শেষটা পাঠাও"]
  end
  subgraph T["throttleTime"]
    t1["প্রথমটা সাথে সাথে পাঠাও"] --> t2["তারপর কিছুক্ষণ সব উপেক্ষা"]
  end
```

| | debounceTime | throttleTime |
|---|---|---|
| কোনটা যায় | চুপ হওয়ার পর **শেষটা** | প্রতি সময়-খণ্ডের **প্রথমটা** |
| একটানা ইভেন্টে | কিছুই যায় না যতক্ষণ না থামে | নিয়মিত বিরতিতে যায় |
| উপযুক্ত | সার্চ, অটো-সেভ | বাটন, স্ক্রল |

## sampleTime — নির্দিষ্ট সময় পরপর ছবি তোলো

প্রতি নির্দিষ্ট সময় পরপর দেখে, শেষ যে মান এসেছিল সেটা পাঠায় (নতুন কিছু না এলে কিছু না)।

```pg
sampleTime
```

```dart
sensorReadings
    .sampleTime(const Duration(seconds: 2))
    .listen(updateChart); // চার্ট প্রতি ২ সেকেন্ডে একবার আপডেট
```

অন্য stream-কে ট্রিগার হিসেবে দিতে চাইলে `.sample(triggerStream)`।

## delay — দেরি করে পাঠাও

```pg
delay
```

```dart
stream.delay(const Duration(seconds: 1)); // প্রতিটি ইভেন্ট ১ সেকেন্ড পিছিয়ে
```

## interval — ইভেন্টের মাঝে ফাঁক রাখো (RxDart)

```dart
Stream.fromIterable([1, 2, 3])
    .interval(const Duration(seconds: 1))
    .listen(print); // 1 ... 2 ... 3 (প্রতিটির মাঝে ১ সেকেন্ড)
```

## timeout — বেশি দেরি হলে error (Dart বিল্ট-ইন)

```dart
api.liveScores()
    .timeout(
      const Duration(seconds: 10),
      onTimeout: (sink) => sink.addError(TimeoutException('সার্ভার চুপ')),
    );
```

দুইটা ইভেন্টের মাঝে ১০ সেকেন্ড পার হলে `onTimeout` চলবে।

```quiz
পেমেন্ট বাটনে ডাবল-ক্লিকে দুইবার পেমেন্ট আটকাতে কোনটা সবচেয়ে ভালো?
- debounceTime
+ throttleTime
- delay
> throttleTime প্রথম ক্লিক সাথে সাথে নেয় (ইউজার দেরি টের পায় না), পরের ক্লিকগুলো উপেক্ষা করে। debounceTime হলে শেষ ক্লিকের পরে অপেক্ষা করতে হতো।
```

```quiz
সার্চ বক্সে প্রতিটি অক্ষরে API কল না করে টাইপ থামলে কল করতে কোনটা?
+ debounceTime
- throttleTime
- sampleTime
```
