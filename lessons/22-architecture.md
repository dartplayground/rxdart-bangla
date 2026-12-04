# Reactive আর্কিটেকচার: Repository ও Offline-first

বড় অ্যাপে stream কোথায় থাকবে, কে কাকে ডাকবে — এটা ঠিক না করলে কোড জট পাকিয়ে যায়। প্রো লেভেলের স্ট্যান্ডার্ড লেয়ারিং:

```mermaid
flowchart TB
  UI["🖼 UI<br/>StreamBuilder / BlocBuilder"] -->|"ইভেন্ট"| BL["🧠 BLoC / ViewModel<br/>UI state stream"]
  BL -->|"Stream চায়"| R["📦 Repository<br/>Single source of truth"]
  R -->|"watch()"| DB[("💾 লোকাল DB<br/>drift / isar / hive")]
  R -->|"fetch()"| API["🌐 API"]
  API -->|"save()"| DB
```

মূল নীতি:

1. **UI কখনো সরাসরি API ডাকে না।**
2. **Repository stream দেয়, Future না** (যেখানে ডেটা সময়ের সাথে বদলায়)।
3. **Single source of truth:** UI সবসময় লোকাল DB-র stream দেখে। Network শুধু DB আপডেট করে। DB বদলালে stream নিজে UI আপডেট করে।

## প্যাটার্ন ১: Cache তারপর Network

```pg
cacheNetwork
```

```dart
class PostRepository {
  PostRepository(this._api, this._db);
  final PostApi _api;
  final PostDao _db;

  Stream<List<Post>> posts() => Rx.concat([
        // ১. ক্যাশ থাকলে সাথে সাথে দেখাও
        Stream.fromFuture(_db.getAll()).where((p) => p.isNotEmpty),
        // ২. নেটওয়ার্ক থেকে নতুন এনে সেভ করো
        Rx.fromCallable(() async {
          final fresh = await _api.fetchPosts();
          await _db.saveAll(fresh);
          return fresh;
        }),
      ]);
}
```

## প্যাটার্ন ২: Single source of truth (সবচেয়ে ভালো) ⭐

```dart
class PostRepository {
  // UI সবসময় DB দেখে। drift/isar-এর watch() নিজেই stream দেয়।
  Stream<List<Post>> watchPosts() => _db.watchAll();

  // রিফ্রেশ শুধু DB আপডেট করে — UI নিজে থেকে বদলাবে
  Future<void> refresh() async {
    final fresh = await _api.fetchPosts();
    await _db.saveAll(fresh);
  }
}
```

```dart
class FeedBloc {
  FeedBloc(this._repo) {
    // খোলার সাথে সাথে ব্যাকগ্রাউন্ডে রিফ্রেশ
    _refresh.startWith(null).exhaustMap((_) => Rx.fromCallable(_repo.refresh)
        .doOnError((e, _) => _errors.add('অফলাইন — পুরনো ডেটা দেখাচ্ছি'))
        .onErrorResume((_, __) => const Stream.empty()))
      .listen(null)
      .addTo(_subs);
  }

  final PostRepository _repo;
  final _refresh = PublishSubject<void>();
  final _errors = PublishSubject<String>(); // snackbar-এর জন্য একবারের ইভেন্ট
  final _subs = CompositeSubscription();

  late final ValueStream<List<Post>> posts = _repo.watchPosts().shareValueSeeded(const []);
  Stream<String> get errors => _errors.stream;

  void refresh() => _refresh.add(null);

  void dispose() {
    _subs.dispose();
    _refresh.close();
    _errors.close();
  }
}
```

লক্ষ্য করো:
- **state** (posts) আর **একবারের ইভেন্ট** (errors) আলাদা stream — state BehaviorSubject-ধর্মী, ইভেন্ট PublishSubject।
- নেটওয়ার্ক error-এ UI ভাঙে না — শুধু snackbar।
- `exhaustMap` — রিফ্রেশ চলাকালীন আবার টানলে দ্বিগুণ কল হয় না।

## প্যাটার্ন ৩: মেমরি ক্যাশ (একই ডেটা বারবার না আনা)

```dart
class UserRepository {
  final _cache = <String, BehaviorSubject<User>>{};

  ValueStream<User> user(String id) {
    final cached = _cache[id];
    if (cached != null) return cached.stream;

    final subject = BehaviorSubject<User>();
    _cache[id] = subject;
    _api.getUser(id).then(subject.add, onError: subject.addError);
    return subject.stream;
  }

  void dispose() {
    for (final s in _cache.values) {
      s.close();
    }
  }
}
```

দশটা widget একই ইউজার চাইলে API কল **একবারই**।

## প্যাটার্ন ৪: একাধিক উৎস মিলিয়ে UI state

```dart
Stream<CartView> cartView() => Rx.combineLatest3(
      cartRepo.watchItems(),
      priceRepo.watchPrices(),
      auth.watchUser(),
      (List<Item> items, Map<String, double> prices, User? user) => CartView(
        items: items,
        total: items.fold(0, (sum, i) => sum + prices[i.id]! * i.qty),
        canCheckout: user != null && items.isNotEmpty,
      ),
    ).distinct(); // কিছু না বদলালে rebuild নয় (CartView-এ == লাগবে)
```

এটাই reactive আর্কিটেকচারের সৌন্দর্য: দাম বদলাক, কার্ট বদলাক, ইউজার লগআউট করুক — সব কিছুর জন্য UI নিজে থেকে সঠিক থাকে, কোনো ম্যানুয়াল "refresh UI" নেই।

```quiz
Single source of truth প্যাটার্নে UI কোথা থেকে ডেটা দেখে?
- সরাসরি API থেকে
+ লোকাল DB-র watch stream থেকে; network শুধু DB আপডেট করে
- দুটো থেকে আলাদা আলাদা
```

```quiz
"নেটওয়ার্ক error" snackbar দেখানোর ইভেন্ট কোন ধরনের stream-এ রাখা উচিত?
+ PublishSubject — একবারের ইভেন্ট, নতুন listener পুরনোটা পাবে না
- BehaviorSubject — যাতে সবাই পায়
- ReplaySubject — যাতে কখনো হারায় না
> BehaviorSubject দিলে স্ক্রিন rebuild/নতুন listen হলে পুরনো error snackbar আবার দেখাবে — ক্লাসিক বাগ।
```
