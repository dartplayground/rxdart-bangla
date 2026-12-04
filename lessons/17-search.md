# প্রজেক্ট: লাইভ সার্চ 🔍

এখন পর্যন্ত শেখা অনেকগুলো operator একসাথে লাগিয়ে একটা বাস্তব ফিচার বানাই — টাইপ করার সাথে সাথে সার্চ।

## চেষ্টা করো!

নিচের বক্সে ফলের নাম টাইপ করো (যেমন `আ`, `ক`, `ল`, `জা`, `পে`)। দ্রুত টাইপ করো, মুছে আবার লেখো — দেখো কয়টা রিকোয়েস্ট আসলে যায়।

```pg
search
```

## কী হচ্ছে, ধাপে ধাপে

```mermaid
flowchart TB
  A["onChanged: আ, আম, আ, আপ..."] --> B["debounceTime(500ms)<br/>টাইপ থামার অপেক্ষা"]
  B --> C["map(trim) + where(isNotEmpty)<br/>ফাঁকা বাদ"]
  C --> D["distinct()<br/>একই query আবার নয়"]
  D --> E["switchMap(api.search)<br/>পুরনো রিকোয়েস্ট বাতিল"]
  E --> F["🖼 UI তে ফলাফল"]
```

| সমস্যা | সমাধান |
|---|---|
| প্রতিটি অক্ষরে API কল | `debounceTime` |
| ফাঁকা স্ট্রিং/স্পেসে কল | `map(trim)` + `where` |
| "আম" → "আমড়" → "আম" করলে একই কল আবার | `distinct` |
| পুরনো রিকোয়েস্টের দেরিতে আসা ফল নতুনটা মুছে দেয় | `switchMap` |
| লোডিং দেখানো | `startWith(Loading())` |
| নেটওয়ার্ক error | `onErrorReturnWith` |

## সম্পূর্ণ কোড

```dart
// search_bloc.dart
import 'package:rxdart/rxdart.dart';

sealed class SearchState {}
class SearchIdle extends SearchState {}
class SearchLoading extends SearchState {}
class SearchResults extends SearchState {
  final List<String> items;
  SearchResults(this.items);
}
class SearchError extends SearchState {
  final String message;
  SearchError(this.message);
}

class SearchBloc {
  SearchBloc(this._api) {
    state = _query
        .debounceTime(const Duration(milliseconds: 500))
        .map((q) => q.trim())
        .distinct()
        .switchMap<SearchState>((q) {
          if (q.isEmpty) return Stream.value(SearchIdle());
          return Rx.fromCallable(() => _api.search(q))
              .map<SearchState>((items) => SearchResults(items))
              .startWith(SearchLoading())
              .onErrorReturnWith((e, _) => SearchError('খুঁজতে সমস্যা: $e'));
        })
        .shareValueSeeded(SearchIdle());
  }

  final FruitApi _api;
  final _query = PublishSubject<String>();
  late final ValueStream<SearchState> state;

  void onQueryChanged(String q) => _query.add(q);

  void dispose() => _query.close();
}
```

```dart
// search_page.dart
class SearchPage extends StatefulWidget {
  const SearchPage({super.key});
  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends State<SearchPage> {
  late final bloc = SearchBloc(FruitApi());

  @override
  void dispose() {
    bloc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: TextField(
          onChanged: bloc.onQueryChanged,
          decoration: const InputDecoration(hintText: 'ফল খুঁজুন...'),
        ),
      ),
      body: StreamBuilder<SearchState>(
        stream: bloc.state,
        initialData: bloc.state.value,
        builder: (context, snap) => switch (snap.data!) {
          SearchIdle() => const Center(child: Text('কিছু লিখুন')),
          SearchLoading() => const Center(child: CircularProgressIndicator()),
          SearchError(:final message) => Center(child: Text(message)),
          SearchResults(:final items) when items.isEmpty =>
            const Center(child: Text('কিছু পাওয়া যায়নি')),
          SearchResults(:final items) => ListView(
              children: [for (final i in items) ListTile(title: Text(i))],
            ),
        },
      ),
    );
  }
}
```

```dart
// fruit_api.dart — নকল API, পরীক্ষার জন্য
class FruitApi {
  static const _fruits = ['আম', 'আপেল', 'আনারস', 'কলা', 'কমলা', 'কাঁঠাল', 'লিচু', 'লেবু'];

  Future<List<String>> search(String q) async {
    await Future.delayed(const Duration(milliseconds: 600)); // নেটওয়ার্কের মতো
    return _fruits.where((f) => f.startsWith(q)).toList();
  }
}
```

## নিজে চেষ্টা করো 💪

1. ৩ অক্ষরের কম হলে সার্চ না করে "আরও লিখুন" দেখাও। (ইঙ্গিত: `switchMap`-এর ভেতরে শর্ত)
2. নেটওয়ার্ক error হলে ২ বার retry করো। (ইঙ্গিত: `Rx.retry`)
3. শেষ ৫টা সার্চ হিস্ট্রি দেখাও। (ইঙ্গিত: `ReplaySubject(maxSize: 5)` বা `scan`)

```quiz
এই সার্চে `switchMap`-এর বদলে `flatMap` দিলে কী বাগ হতে পারে?
- কোনো পার্থক্য নেই
+ পুরনো query-র দেরিতে আসা ফল নতুন query-র ফলকে মুছে ভুল ফল দেখাতে পারে
- API কখনো কল হবে না
```
