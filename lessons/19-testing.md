# Stream টেস্ট করা

`package:test` (Flutter-এ `flutter_test`) এ stream টেস্টের জন্য দারুণ কিছু **matcher** আছে।

## emits, emitsInOrder, emitsDone

```dart
import 'package:test/test.dart';
import 'package:rxdart/rxdart.dart';

void main() {
  test('map দশগুণ করে', () {
    final stream = Stream.fromIterable([1, 2, 3]).map((x) => x * 10);

    expect(stream, emitsInOrder([10, 20, 30, emitsDone]));
  });

  test('scan চলমান যোগফল দেয়', () {
    expect(
      Stream.fromIterable([1, 2, 3]).scan<int>((a, x, _) => a + x, 0),
      emitsInOrder([1, 3, 6]),
    );
  });

  test('error টেস্ট', () {
    final stream = Stream<int>.error(Exception('উফ'));
    expect(stream, emitsError(isA<Exception>()));
  });
}
```

| Matcher | অর্থ |
|---|---|
| `emits(x)` | পরের মান x |
| `emitsInOrder([...])` | এই ক্রমে আসবে |
| `emitsDone` | stream শেষ |
| `emitsError(m)` | error আসবে |
| `emitsAnyOf([...])` | এগুলোর যেকোনো একটা |
| `emitsThrough(x)` | x আসা পর্যন্ত বাকিগুলো বাদ |
| `mayEmit(x)` | আসতেও পারে, নাও পারে |
| `neverEmits(x)` | কখনো আসবে না |

> 💡 `expect(stream, ...)` asynchronous। stream-এ ইভেন্ট পরে পাঠালে, আগে `expect` লেখো (বা `expectLater` await করো):
>
> ```dart
> final subject = PublishSubject<int>();
> final future = expectLater(subject, emitsInOrder([1, 2]));
> subject..add(1)..add(2);
> await future;
> ```

## BLoC টেস্ট

```dart
test('increment গুনতি বাড়ায়', () async {
  final bloc = CounterBloc();

  final expectation = expectLater(bloc.count, emitsInOrder([0, 1, 2, 1]));

  bloc.increment();
  bloc.increment();
  bloc.decrement();

  await expectation;
  bloc.dispose();
});
```

## সময়-ভিত্তিক operator টেস্ট — fake_async ⏱

`debounceTime(500ms)` টেস্টে সত্যি সত্যি অপেক্ষা করা ধীর আর অবিশ্বস্ত। `fake_async` দিয়ে সময়কে নিয়ন্ত্রণ করো:

```yaml
dev_dependencies:
  fake_async: ^1.3.1
```

```dart
import 'package:fake_async/fake_async.dart';

test('debounce শুধু শেষ মান দেয়', () {
  fakeAsync((async) {
    final subject = PublishSubject<String>();
    final results = <String>[];
    subject.debounceTime(const Duration(milliseconds: 500)).listen(results.add);

    subject.add('h');
    async.elapse(const Duration(milliseconds: 100));
    subject.add('he');
    async.elapse(const Duration(milliseconds: 100));
    subject.add('hello');

    async.elapse(const Duration(milliseconds: 499));
    expect(results, isEmpty); // এখনো ৫০০ms হয়নি

    async.elapse(const Duration(milliseconds: 1));
    expect(results, ['hello']); // ✅
  });
});
```

`async.elapse()` মুহূর্তেই "সময় পার" করে দেয় — টেস্ট মিলিসেকেন্ডে শেষ।

## সার্চ BLoC টেস্ট (নকল API দিয়ে)

```dart
class FakeApi implements FruitApi {
  @override
  Future<List<String>> search(String q) async => ['$q-ফল'];
}

test('সার্চ লোডিং তারপর ফলাফল দেখায়', () {
  fakeAsync((async) {
    final bloc = SearchBloc(FakeApi());
    final states = <SearchState>[];
    bloc.state.listen(states.add);

    bloc.onQueryChanged('আম');
    async.elapse(const Duration(milliseconds: 600));

    expect(states.map((s) => s.runtimeType), [SearchIdle, SearchLoading, SearchResults]);
  });
});
```

```quiz
`debounceTime` আছে এমন কোড দ্রুত ও নির্ভরযোগ্যভাবে টেস্ট করতে কী ব্যবহার করবে?
- `await Future.delayed(...)` দিয়ে সত্যি অপেক্ষা
+ `fake_async` দিয়ে ভার্চুয়াল সময় এগিয়ে নেওয়া
- টেস্ট না করা
```
