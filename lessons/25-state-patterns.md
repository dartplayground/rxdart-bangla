# অ্যাডভান্সড State প্যাটার্ন: Undo/Redo, Optimistic Update, Form

## Undo / Redo — scan দিয়ে history

```pg
undo
```

```dart
class History<T> {
  const History(this.past, this.present, this.future);
  const History.initial(T value) : this(const [], value, const []);

  final List<T> past;
  final T present;
  final List<T> future;

  bool get canUndo => past.isNotEmpty;
  bool get canRedo => future.isNotEmpty;

  History<T> push(T value) => History([...past, present], value, const []);
  History<T> undo() => canUndo ? History(past.sublist(0, past.length - 1), past.last, [present, ...future]) : this;
  History<T> redo() => canRedo ? History([...past, present], future.first, future.sublist(1)) : this;
}

sealed class EditAction {}
class Change extends EditAction { Change(this.text); final String text; }
class Undo extends EditAction {}
class Redo extends EditAction {}

class EditorBloc {
  final _actions = PublishSubject<EditAction>();

  late final ValueStream<History<String>> history = _actions
      .scan<History<String>>((h, a, _) => switch (a) {
            Change(:final text) => h.push(text),
            Undo() => h.undo(),
            Redo() => h.redo(),
          }, const History.initial(''))
      .shareValueSeeded(const History.initial(''));

  void change(String t) => _actions.add(Change(t));
  void undo() => _actions.add(Undo());
  void redo() => _actions.add(Redo());
  void dispose() => _actions.close();
}
```

> 💡 প্রতিটি অক্ষরে history-তে ঢুকালে undo বিরক্তিকর হবে। টেক্সট এডিটরে `Change` ইভেন্টগুলো `debounceTime(500ms)` দিয়ে নিয়ে তারপর `push` করো — তাহলে প্রতিটি undo একটা "শব্দ বা বাক্য" ফেরত আনবে।

এখানে immutable state + `scan` = বিনামূল্যে time-travel। কারণ প্রতিটি state পুরো কপি, কোনোটা বদলানো হয় না।

## Optimistic update — আগে দেখাও, পরে নিশ্চিত করো

ইউজার ❤ চাপলে সার্ভারের উত্তরের জন্য ১ সেকেন্ড অপেক্ষা করলে অ্যাপ ধীর মনে হয়। প্রো অ্যাপ (Instagram, Twitter) **সাথে সাথে** লাইক দেখায়, সার্ভার fail করলে চুপচাপ ফেরত নেয় (rollback)।

```pg
optimistic
```

এই ডেমোতে প্রতি দ্বিতীয় রিকোয়েস্ট fail হয় (`↩-1` = rollback)।

```dart
class LikeBloc {
  LikeBloc(this._api, this.postId, int initialLikes, bool initiallyLiked) {
    state = _taps
        .exhaustMap((_) {
          final before = state.value;
          final optimistic = before.toggle();
          return Rx.fromCallable(() => _api.setLike(postId, optimistic.liked))
              .map<LikeState>((serverCount) => optimistic.copyWith(count: serverCount)) // সার্ভারের সঠিক সংখ্যা
              .startWith(optimistic)              // ১. সাথে সাথে UI আপডেট
              .onErrorResume((e, _) {
                _errors.add('লাইক করা যায়নি');
                return Stream.value(before);      // ২. fail হলে আগের অবস্থায় ফেরত
              });
        })
        .shareValueSeeded(LikeState(initialLikes, initiallyLiked));
  }

  final LikeApi _api;
  final String postId;
  final _taps = PublishSubject<void>();
  final _errors = PublishSubject<String>();
  late final ValueStream<LikeState> state;

  Stream<String> get errors => _errors.stream;
  void tap() => _taps.add(null);
  void dispose() { _taps.close(); _errors.close(); }
}

class LikeState {
  const LikeState(this.count, this.liked);
  final int count;
  final bool liked;
  LikeState toggle() => LikeState(liked ? count - 1 : count + 1, !liked);
  LikeState copyWith({int? count}) => LikeState(count ?? this.count, liked);
}
```

> 🤔 এখানে `exhaustMap` কেন? দ্রুত ডাবল-ট্যাপে লাইক-আনলাইক রেস কন্ডিশন হবে না। আরও উন্নত উপায়: ট্যাপগুলো `debounceTime` করে শুধু **শেষ অবস্থা** সার্ভারে পাঠানো — UI সাথে সাথে টগল হয়, সার্ভারে যায় একবার।

## অ্যাডভান্সড ফর্ম — async validation

ইউজারনেম "already taken" কিনা সার্ভারে চেক করতে হবে — কিন্তু প্রতিটি অক্ষরে না, আর পুরনো চেকের ফল যেন নতুনটাকে না মুছে দেয়।

```dart
class SignupBloc {
  final _username = BehaviorSubject<String>.seeded('');
  final _password = BehaviorSubject<String>.seeded('');

  late final Stream<String?> usernameError = _username
      .skip(1)
      .debounceTime(const Duration(milliseconds: 400))
      .distinct()
      .switchMap<String?>((name) {
        if (name.length < 3) return Stream.value('কমপক্ষে ৩ অক্ষর');
        return Rx.fromCallable(() => api.isAvailable(name))
            .map((ok) => ok ? null : '"$name" আগেই নেওয়া হয়েছে')
            .startWith('চেক করা হচ্ছে…');
      })
      .shareValueSeeded(null);

  late final Stream<String?> passwordError = _password
      .skip(1)
      .map((p) => p.length >= 8 ? null : 'কমপক্ষে ৮ অক্ষর');

  late final Stream<bool> canSubmit = Rx.combineLatest4(
    _username, _password,
    usernameError.startWith('…'), passwordError.startWith('…'),
    (String u, String p, String? ue, String? pe) => u.isNotEmpty && p.isNotEmpty && ue == null && pe == null,
  ).distinct();

  void Function(String) get setUsername => _username.add;
  void Function(String) get setPassword => _password.add;

  void dispose() { _username.close(); _password.close(); }
}
```

`startWith('চেক করা হচ্ছে…')` থাকায় চেক চলাকালীন সাবমিট বাটন নিজে থেকে disable থাকে।

```quiz
Optimistic update-এ সার্ভার fail করলে কী করা উচিত?
- কিছু না, UI যেমন আছে থাকুক
+ আগের state-এ rollback করো এবং ইউজারকে ছোট করে জানাও
- অ্যাপ রিস্টার্ট
```

```quiz
`scan` দিয়ে undo/redo সহজ কেন?
+ প্রতিটি state immutable কপি, তাই পুরনো state গুলো লিস্টে রেখে যেকোনো সময় ফেরা যায়
- scan নিজে থেকে undo সাপোর্ট করে
- scan সব ইভেন্ট মনে রাখে
```
