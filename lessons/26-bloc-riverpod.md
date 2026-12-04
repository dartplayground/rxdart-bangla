# RxDart + flutter_bloc + Riverpod

বাস্তব প্রজেক্টে প্রায়ই `flutter_bloc` বা `riverpod` থাকে। RxDart এদের **বদলি না, সঙ্গী**। কীভাবে একসাথে চলে দেখি।

## flutter_bloc-এ EventTransformer ⭐

`flutter_bloc`-এর `Bloc`-এ প্রতিটি ইভেন্ট টাইপের জন্য একটা `transformer` দেওয়া যায় — যেটা আসলে stream-এর উপর operator!

```dart
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:rxdart/rxdart.dart';

EventTransformer<E> debounceRestartable<E>(Duration d) =>
    (events, mapper) => events.debounceTime(d).switchMap(mapper);

class SearchBloc extends Bloc<SearchEvent, SearchState> {
  SearchBloc(this._api) : super(SearchInitial()) {
    on<QueryChanged>(
      _onQueryChanged,
      transformer: debounceRestartable(const Duration(milliseconds: 300)),
    );
  }

  final SearchApi _api;

  Future<void> _onQueryChanged(QueryChanged e, Emitter<SearchState> emit) async {
    if (e.query.isEmpty) return emit(SearchInitial());
    emit(SearchLoading());
    try {
      emit(SearchSuccess(await _api.search(e.query)));
    } catch (err) {
      emit(SearchFailure('$err'));
    }
  }
}
```

### bloc_concurrency — চেনা চেনা লাগছে?

`bloc_concurrency` প্যাকেজের চারটা transformer ঠিক আমাদের চার flattening operator:

| bloc_concurrency | RxDart সমতুল্য | মানে |
|---|---|---|
| `concurrent()` | `flatMap` | সব একসাথে (ডিফল্ট) |
| `sequential()` | `concatMap` | একটার পর একটা |
| `restartable()` | `switchMap` | নতুন এলে পুরনো বাতিল |
| `droppable()` | `exhaustMap` | ব্যস্ত থাকলে নতুনটা বাদ |

```dart
on<SubmitPressed>(_onSubmit, transformer: droppable());   // ডাবল সাবমিট নয়
on<SaveDraft>(_onSave, transformer: sequential());        // ক্রম ঠিক রাখো
```

Flattening লেসন ভালো বুঝলে এটা মুখস্থ করতে হয় না!

### Bloc-এ বাইরের stream শোনা — emit.forEach

```dart
on<WatchStarted>((event, emit) => emit.forEach<List<Post>>(
      _repo.watchPosts().debounceTime(const Duration(milliseconds: 100)),
      onData: (posts) => FeedLoaded(posts),
      onError: (e, _) => FeedError('$e'),
    ));
```

`emit.forEach` bloc বন্ধ হলে নিজেই subscription cancel করে — leak নেই।

## Riverpod-এ Stream

> নিচের কোড Riverpod 2.x স্টাইলে। Riverpod 3-এ `StateProvider` legacy import-এ সরে গেছে — সেখানে `Notifier` ব্যবহার করো, stream অংশ একই থাকবে।

```dart
// Repository stream সরাসরি provider
final postsProvider = StreamProvider.autoDispose<List<Post>>((ref) {
  final repo = ref.watch(postRepositoryProvider);
  return repo.watchPosts();
});

// UI
class FeedPage extends ConsumerWidget {
  const FeedPage({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final posts = ref.watch(postsProvider);
    return posts.when(
      data: (list) => PostList(list),
      loading: () => const CircularProgressIndicator(),
      error: (e, _) => Text('সমস্যা: $e'),
    );
  }
}
```

RxDart দিয়ে stream সাজিয়ে Riverpod-কে দাও:

```dart
final searchQueryProvider = StateProvider<String>((ref) => '');

final searchResultsProvider = StreamProvider.autoDispose<List<Item>>((ref) {
  final query$ = BehaviorSubject<String>.seeded(ref.read(searchQueryProvider));
  ref.listen(searchQueryProvider, (_, q) => query$.add(q));
  ref.onDispose(query$.close); // ✅ পরিষ্কার

  return query$
      .debounceTime(const Duration(milliseconds: 300))
      .distinct()
      .switchMap((q) => Rx.fromCallable(() => ref.read(apiProvider).search(q)));
});
```

## কখন কোনটা?

| পরিস্থিতি | সুপারিশ |
|---|---|
| ছোট অ্যাপ, শিখছ | RxDart + StreamBuilder (এই কোর্সের BLoC) |
| দল বড়, স্ট্রাকচার চাই | flutter_bloc + দরকারে RxDart transformer |
| DI, caching, autoDispose চাই | Riverpod + repository-তে RxDart |
| জটিল async ফ্লো (সার্চ, real-time, retry) | যেকোনোটার ভেতরে RxDart operator |

> 💡 মূল কথা: state management লাইব্রেরি state **রাখে**; RxDart async ডেটা-প্রবাহ **সাজায়**। দুইটা আলাদা কাজ।

```quiz
flutter_bloc-এ লগইন বাটনের ইভেন্টে ডাবল সাবমিট আটকাতে কোন transformer?
- concurrent()
- restartable()
+ droppable()
> droppable = exhaustMap: হ্যান্ডলার চলাকালীন নতুন ইভেন্ট বাদ।
```

```quiz
`restartable()` কোন RxDart operator-এর মতো?
+ switchMap
- concatMap
- flatMap
```
