# Flutter: StreamBuilder ও BLoC

এখন পর্যন্ত যা শিখলাম, সেটা Flutter অ্যাপে কীভাবে কাজে লাগে দেখি।

## StreamBuilder — Stream থেকে UI

`StreamBuilder` একটা stream listen করে, প্রতিটি নতুন মানে UI আবার বানায়, আর widget চলে গেলে নিজেই subscription cancel করে।

```dart
StreamBuilder<int>(
  stream: counterStream,
  initialData: 0,
  builder: (BuildContext context, AsyncSnapshot<int> snapshot) {
    if (snapshot.hasError) return Text('সমস্যা: ${snapshot.error}');
    if (!snapshot.hasData) return const CircularProgressIndicator();
    return Text('${snapshot.data}', style: const TextStyle(fontSize: 48));
  },
);
```

`snapshot.connectionState` হতে পারে: `none`, `waiting`, `active`, `done`।

> ⚠️ **সাধারণ ভুল:** `build()`-এর ভেতরে stream তৈরি করা:
> ```dart
> StreamBuilder(stream: api.watchUsers(), ...) // ❌ প্রতি rebuild-এ নতুন stream!
> ```
> stream তৈরি করো `initState`-এ বা BLoC-এ, `build`-এ না।

## BLoC প্যাটার্ন

**BLoC = Business Logic Component**। মূল ধারণা: UI শুধু **ইভেন্ট পাঠায়** আর **state দেখায়**। মাঝখানের সব লজিক BLoC-এ, stream দিয়ে।

```mermaid
flowchart LR
  UI["🖼 UI (Widget)"] -- "ইভেন্ট (Sink)<br/>increment()" --> B["🧠 BLoC<br/>scan, combineLatest,<br/>switchMap..."]
  B -- "State (Stream)<br/>count\$" --> UI
  B <--> R[("Repository / API")]
```

### কাউন্টার BLoC — চালিয়ে দেখো

```pg
counter
```

### কোড

```dart
// counter_bloc.dart
import 'package:rxdart/rxdart.dart';

class CounterBloc {
  final _count = BehaviorSubject<int>.seeded(0);

  // বাইরে শুধু পড়ার জন্য
  ValueStream<int> get count => _count.stream;

  // বাইরে থেকে ইভেন্ট
  void increment() => _count.add(_count.value + 1);
  void decrement() => _count.add(_count.value - 1);

  void dispose() => _count.close();
}
```

```dart
// counter_page.dart
class CounterPage extends StatefulWidget {
  const CounterPage({super.key});
  @override
  State<CounterPage> createState() => _CounterPageState();
}

class _CounterPageState extends State<CounterPage> {
  final bloc = CounterBloc();

  @override
  void dispose() {
    bloc.dispose(); // ✅ ভুলো না!
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Counter App')),
      body: Center(
        child: StreamBuilder<int>(
          stream: bloc.count,
          initialData: bloc.count.value,
          builder: (context, snap) => Text(
            '${snap.data}',
            style: Theme.of(context).textTheme.displayLarge,
          ),
        ),
      ),
      floatingActionButton: Row(
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          FloatingActionButton(onPressed: bloc.decrement, child: const Icon(Icons.remove)),
          const SizedBox(width: 12),
          FloatingActionButton(onPressed: bloc.increment, child: const Icon(Icons.add)),
        ],
      ),
    );
  }
}
```

## ইভেন্ট-ভিত্তিক BLoC (আরও reactive)

উপরেরটায় `.value` পড়ে হিসাব করেছি। পুরোপুরি reactive উপায় হলো ইভেন্টগুলোকে stream বানিয়ে `scan` করা:

```dart
class CounterBloc {
  final _increment = PublishSubject<void>();
  final _decrement = PublishSubject<void>();
  late final ValueStream<int> count;

  CounterBloc() {
    count = Rx.merge([
      _increment.mapTo(1),
      _decrement.mapTo(-1),
    ]).scan<int>((acc, delta, _) => acc + delta, 0)
      .shareValueSeeded(0);
  }

  void increment() => _increment.add(null);
  void decrement() => _decrement.add(null);

  void dispose() {
    _increment.close();
    _decrement.close();
  }
}
```

এটাই উপরের playground-এ চলছে: দুটো লেন `merge` → `scan` → `startWith(0)`।

## লগইন ফর্ম BLoC — combineLatest + exhaustMap

```dart
class LoginBloc {
  final _email = BehaviorSubject<String>.seeded('');
  final _password = BehaviorSubject<String>.seeded('');
  final _submit = PublishSubject<void>();

  Function(String) get changeEmail => _email.add;
  Function(String) get changePassword => _password.add;
  void submit() => _submit.add(null);

  Stream<String?> get emailError => _email
      .skip(1) // শুরুর খালি মানে error দেখিও না
      .map((e) => e.contains('@') ? null : 'সঠিক ইমেইল দাও');

  Stream<bool> get canSubmit => Rx.combineLatest2(
        _email, _password,
        (String e, String p) => e.contains('@') && p.length >= 6,
      );

  late final Stream<LoginState> state = _submit
      .withLatestFrom2(_email, _password, (_, String e, String p) => (e, p))
      .exhaustMap((cred) => Rx.fromCallable(() => api.login(cred.$1, cred.$2))
          .map<LoginState>((user) => LoginSuccess(user))
          .startWith(LoginLoading())
          .onErrorReturnWith((e, _) => LoginFailure('$e')))
      .startWith(LoginIdle())
      .shareValue();

  void dispose() {
    _email.close();
    _password.close();
    _submit.close();
  }
}
```

এক জায়গায় আমরা ব্যবহার করলাম: BehaviorSubject, PublishSubject, combineLatest, withLatestFrom, exhaustMap, startWith, onErrorReturnWith, shareValue। 🎉

## BLoC কোথায় রাখব?

ছোট অ্যাপে `StatefulWidget`-এ রাখলেই চলে। বড় অ্যাপে `Provider` দিয়ে widget tree-তে দাও:

```dart
Provider<CounterBloc>(
  create: (_) => CounterBloc(),
  dispose: (_, bloc) => bloc.dispose(),
  child: const CounterPage(),
);

// ভেতরে:
final bloc = context.read<CounterBloc>();
```

> 💡 জনপ্রিয় `flutter_bloc` প্যাকেজও এই ধারণার উপর তৈরি — ভেতরে Stream ব্যবহার করে, আর ইভেন্ট transformer-এ RxDart-এর `debounceTime`, `switchMap` ব্যবহার করা যায়।

```quiz
`StreamBuilder`-এর `stream:` প্যারামিটারে `build()`-এর ভেতরে `api.watch()` কল করলে কী সমস্যা?
- কোনো সমস্যা নেই
+ প্রতিবার rebuild-এ নতুন stream তৈরি হয়, আগের state হারায় ও বারবার API কল হয়
- compile error
```

```quiz
BLoC-এ state রাখার জন্য সাধারণত কোন Subject ব্যবহার হয়?
- PublishSubject
+ BehaviorSubject
- ReplaySubject
```
