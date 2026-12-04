# প্রজেক্ট: Infinite scroll ও Pull-to-refresh

প্রায় সব অ্যাপে লাগে — ফিড, প্রোডাক্ট লিস্ট, চ্যাট হিস্ট্রি। শুনতে সহজ, কিন্তু এজ কেস অনেক:

| সমস্যা | Rx সমাধান |
|---|---|
| শেষে পৌঁছালে বারবার স্ক্রল ইভেন্ট → একই পেজ ৫ বার লোড | `exhaustMap` (লোড চলাকালীন নতুন রিকোয়েস্ট বাদ) |
| পেজগুলো জোড়া লাগানো | `scan` |
| রিফ্রেশ করলে শুরু থেকে | action-এ `refresh` আলাদা, scan-এ রিসেট |
| শেষ পেজের পর আর লোড নয় | state-এ `hasMore` |
| error হলে আগের আইটেম না হারানো | error-কে state-এর অংশ বানানো |

## চালিয়ে দেখো

`⬇` (লিস্টের শেষে পৌঁছানো) দ্রুত কয়েকবার চাপো — লোড চলাকালীন চাপগুলো উপেক্ষা হয়। `⟳` চাপলে আবার ১ নম্বর পেজ থেকে।

```pg
pagination
```

## সম্পূর্ণ BLoC

```dart
sealed class FeedAction {}
class LoadMore extends FeedAction {}
class Refresh extends FeedAction {}

class FeedState {
  const FeedState({
    this.items = const [],
    this.page = 0,
    this.hasMore = true,
    this.loading = false,
    this.error,
  });
  final List<Post> items;
  final int page;
  final bool hasMore;
  final bool loading;
  final Object? error;

  FeedState copyWith({List<Post>? items, int? page, bool? hasMore, bool? loading, Object? error}) =>
      FeedState(
        items: items ?? this.items,
        page: page ?? this.page,
        hasMore: hasMore ?? this.hasMore,
        loading: loading ?? this.loading,
        error: error, // null দিলে error মুছে যায়
      );
}

/// একটা action-এর ফলাফল: state-কে কীভাবে বদলাতে হবে
typedef Reducer = FeedState Function(FeedState);

class FeedBloc {
  FeedBloc(this._api) {
    state = _actions
        .startWith(Refresh())
        .exhaustMap(_handle)
        .scan<FeedState>((s, reduce, _) => reduce(s), const FeedState())
        .shareValueSeeded(const FeedState());
  }

  static const _pageSize = 20;
  final PostApi _api;
  final _actions = PublishSubject<FeedAction>();
  late final ValueStream<FeedState> state;

  void loadMore() {
    final s = state.value;
    if (s.hasMore && !s.loading) _actions.add(LoadMore());
  }

  void refresh() => _actions.add(Refresh());

  Stream<Reducer> _handle(FeedAction action) {
    final isRefresh = action is Refresh;
    final nextPage = isRefresh ? 1 : state.value.page + 1;

    return Rx.fromCallable(() => _api.fetchPage(nextPage, _pageSize))
        .map<Reducer>((posts) => (s) => s.copyWith(
              items: isRefresh ? posts : [...s.items, ...posts],
              page: nextPage,
              hasMore: posts.length == _pageSize,
              loading: false,
            ))
        .startWith((s) => s.copyWith(loading: true, error: s.error))
        .onErrorReturnWith((e, _) => (s) => s.copyWith(loading: false, error: e));
  }

  void dispose() => _actions.close();
}
```

এখানে একটা অ্যাডভান্সড কৌশল: stream-এ **মান না পাঠিয়ে reducer ফাংশন** পাঠাচ্ছি (`Stream<Reducer>`), আর `scan` সেগুলো একটার পর একটা প্রয়োগ করছে। এতে loading/success/error সব এক জায়গায়, আর পুরনো আইটেম কখনো হারায় না।

## UI

```dart
StreamBuilder<FeedState>(
  stream: bloc.state,
  initialData: bloc.state.value,
  builder: (context, snap) {
    final s = snap.data!;
    return RefreshIndicator(
      onRefresh: () async {
        bloc.refresh();
        // লোডিং শেষ হওয়া পর্যন্ত spinner রাখো
        await bloc.state.firstWhere((st) => !st.loading);
      },
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (n.metrics.extentAfter < 300) bloc.loadMore(); // শেষের কাছে
          return false;
        },
        child: ListView.builder(
          itemCount: s.items.length + 1,
          itemBuilder: (_, i) {
            if (i < s.items.length) return PostTile(s.items[i]);
            if (s.error != null) return TextButton(onPressed: bloc.loadMore, child: const Text('আবার চেষ্টা'));
            if (s.hasMore) return const Center(child: CircularProgressIndicator());
            return const Center(child: Text('আর কিছু নেই 🎉'));
          },
        ),
      ),
    );
  },
);
```

> 💡 `onNotification` প্রতি পিক্সেল স্ক্রলে কল হয় — কিন্তু `exhaustMap` আর `loading` চেক থাকায় এক পেজ একবারই লোড হয়।

```quiz
পেজিনেশনে `switchMap` ব্যবহার করলে কী সমস্যা?
- কোনো সমস্যা নেই
+ বারবার স্ক্রল ইভেন্টে চলমান পেজ লোড বাতিল হয়ে যায়, পেজ কখনো লোড না-ও হতে পারে
- পেজ দুইবার যুক্ত হয়
> পেজ লোডের জন্য exhaustMap (বা concatMap) ভালো — চলমান কাজটা শেষ হতে দেয়।
```
