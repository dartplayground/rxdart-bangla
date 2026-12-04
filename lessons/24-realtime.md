# Real-time: WebSocket, Polling ও Connectivity

চ্যাট, লাইভ স্কোর, স্টক প্রাইস, রাইড ট্র্যাকিং — real-time ফিচারে stream-ই রাজা। কিন্তু বাস্তব নেটওয়ার্ক অস্থির: কানেকশন কাটে, অ্যাপ background-এ যায়, ইন্টারনেট চলে যায়। প্রো কোড এসব সামলায়।

## WebSocket — অটো reconnect সহ

```pg
reconnect
```

কানেকশন কাটলে অপেক্ষা বাড়তে থাকে: ০.৫s → ১s → ২s (**exponential backoff**), যাতে সার্ভার ডাউন থাকলে হাজার হাজার ক্লায়েন্ট একসাথে আঘাত না করে।

```dart
import 'dart:convert';
import 'dart:math';
import 'package:rxdart/rxdart.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

class LiveScoreService {
  LiveScoreService(this._uri);
  final Uri _uri;

  Stream<Score> scores() {
    var attempt = 0;

    return Rx.retryWhen<Score>(
      () => Rx.defer(() {
        final channel = WebSocketChannel.connect(_uri);
        return Rx.fromCallable(() => channel.ready) // কানেক্ট হওয়া পর্যন্ত অপেক্ষা
            .doOnData((_) => attempt = 0)           // সফল হলে backoff রিসেট
            .switchMap((_) => channel.stream)
            .map((raw) => Score.fromJson(jsonDecode(raw as String)))
            .doOnCancel(() => channel.sink.close());
      }),
      (error, stack) {
        final delay = Duration(milliseconds: min(30000, 500 * (1 << attempt++)));
        return Rx.timer(null, delay); // এই delay পরে আবার চেষ্টা
      },
    ).share(); // একাধিক widget একটাই socket শেয়ার করবে
  }
}
```

> ⚠️ সার্ভার স্বাভাবিকভাবে কানেকশন বন্ধ করলে stream **done** হয়, error না — তখন retryWhen চলবে না। সবসময় reconnect চাইলে `channel.stream`-এর পরে `.concatWith([Stream.error(StateError('closed'))])` যোগ করো।

## Polling — background-এ গেলে থামাও

WebSocket না থাকলে নির্দিষ্ট সময় পরপর API কল (polling)। কিন্তু অ্যাপ background-এ থাকলে poll করা ব্যাটারি আর ডেটার অপচয়।

```pg
polling
```

`paused` চাপলে polling থামে, `resumed` চাপলে আবার শুরু — `switchMap` পুরনো টাইমার বাতিল করে দেয়।

```dart
class OrderStatusBloc {
  OrderStatusBloc(this._api, this.orderId) {
    _lifecycleListener = AppLifecycleListener(onStateChange: _lifecycle.add);

    status = _lifecycle
        .startWith(AppLifecycleState.resumed)
        .map((s) => s == AppLifecycleState.resumed)
        .distinct()
        .switchMap((active) => active
            ? Stream.periodic(const Duration(seconds: 5)).startWith(null)
                .exhaustMap((_) => Rx.fromCallable(() => _api.status(orderId))
                    .onErrorResume((_, __) => const Stream.empty())) // একটা fail-এ polling থামবে না
            : const Stream<OrderStatus>.empty())
        .distinct()                                     // একই status-এ UI rebuild নয়
        .takeWhileInclusive((s) => s != OrderStatus.delivered) // ডেলিভারি হলে থামো
        .shareValue();
  }

  final OrderApi _api;
  final String orderId;
  final _lifecycle = PublishSubject<AppLifecycleState>();
  late final AppLifecycleListener _lifecycleListener;
  late final ValueStream<OrderStatus> status;

  void dispose() {
    _lifecycleListener.dispose();
    _lifecycle.close();
  }
}
```

এক চেইনে: lifecycle সচেতনতা, polling, ধীর রিকোয়েস্টের ওভারল্যাপ ঠেকানো (`exhaustMap`), error সহনশীলতা, ডুপ্লিকেট বাদ, আর শেষ শর্তে থামা।

## Connectivity — অফলাইনে গেলে বিরতি

```dart
// connectivity_plus প্যাকেজ: onConnectivityChanged → Stream<List<ConnectivityResult>>
final online$ = Connectivity()
    .onConnectivityChanged
    .map((r) => !r.contains(ConnectivityResult.none))
    .distinct()
    .shareValueSeeded(true);

// অনলাইন থাকলেই কেবল socket চালাও; অফলাইনে গেলে বন্ধ, ফিরলে নতুন করে
final liveScores$ = online$.switchMap(
  (online) => online ? service.scores() : const Stream<Score>.empty(),
);
```

> 💡 Connectivity "wifi আছে" বললেও ইন্টারনেট নাও থাকতে পারে (captive portal)। তাই connectivity শুধু ইঙ্গিত, আসল সত্য হলো রিকোয়েস্ট সফল হলো কিনা — retry লজিক রাখতেই হবে।

## Typing indicator — চ্যাটের "টাইপ করছে..."

```dart
// প্রথম কী-প্রেসে সাথে সাথে true, টাইপ থামার ২ সেকেন্ড পরে false
final Stream<bool> isTyping = Rx.merge([
  keystrokes.throttleTime(const Duration(seconds: 2)).mapTo(true),
  keystrokes.debounceTime(const Duration(seconds: 2)).mapTo(false),
]).distinct();

isTyping.listen((typing) => socket.send({'typing': typing}));
```

throttle আর debounce একসাথে — দুইটার পার্থক্য ভালো বুঝলে এমন সুন্দর সমাধান আসে।

```quiz
Reconnect-এ সাথে সাথে বারবার চেষ্টা না করে exponential backoff কেন?
- কোড ছোট হয়
+ সার্ভার ডাউন থাকলে সব ক্লায়েন্ট একসাথে বারবার আঘাত করে সার্ভারকে আরও চাপে ফেলে; অপেক্ষা বাড়ালে চাপ কমে
- ব্যাটারি বেশি খরচ হয়
```

```quiz
Polling-এ `Stream.periodic` এর পর `exhaustMap` কেন, `flatMap` কেন না?
+ API ধীর হলে আগের রিকোয়েস্ট শেষ না হওয়া পর্যন্ত নতুন রিকোয়েস্ট জমবে না
- flatMap Stream.periodic-এর সাথে কাজ করে না
- exhaustMap দ্রুত
```
