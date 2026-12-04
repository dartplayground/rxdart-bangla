// Interactive marble-diagram playground.
// RxDart আর RxJS-এর operator semantics প্রায় এক, তাই ব্রাউজারে simulation চালাতে RxJS ব্যবহার করা হয়েছে।
// প্রতিটি playground-এর জন্য দেখানো label হলো আসল Dart/RxDart কোড।
import * as rx from 'https://cdn.jsdelivr.net/npm/rxjs@7.8.1/+esm';

const {
  Subject, BehaviorSubject, ReplaySubject, timer, interval, of, merge, concat, zip, combineLatest,
  race, forkJoin, defer, throwError, map, filter, scan, mergeMap, switchMap, concatMap, exhaustMap,
  distinctUntilChanged, distinct, take, skip, takeUntil, takeWhile, skipUntil, debounceTime,
  throttleTime, sampleTime, delay, withLatestFrom, startWith, bufferCount, bufferTime, pairwise,
  buffer, catchError, retry, timeInterval, share, shareReplay, EMPTY, NEVER,
} = rx;

const NUMS = { name: 'source', values: [1, 2, 3, 4, 5] };
const LETTERS = { name: 'other', values: ['A', 'B', 'C', 'D'] };
const inner = (x) => interval(400).pipe(take(3), map((i) => `${x}${'abc'[i]}`));
const fruits = ['আম', 'আপেল', 'আনারস', 'কলা', 'কমলা', 'কাঁঠাল', 'লিচু', 'লেবু', 'জাম', 'জামরুল', 'পেয়ারা', 'পেঁপে', 'তরমুজ', 'তাল', 'বেল', 'বরই', 'নারকেল', 'নাশপাতি', 'আঙুর', 'আমড়া'];
const toSubject = (src, subj) => { src.subscribe(subj); return subj; };
const flatAuto = [[500, 0, 1], [1100, 0, 2], [3500, 0, 3], [3700, 0, 4], [6000, 0, 5]];

export const CONFIGS = {
  spreadsheet: {
    title: 'স্প্রেডশিট: C = A + B',
    lanes: [{ name: 'সেল A', values: [1, 2, 5, 10] }, { name: 'সেল B', values: [1, 3, 7, 20] }],
    op: ([a, b]) => combineLatest([a, b]).pipe(map(([x, y]) => x + y)),
    label: 'Rx.combineLatest2(a, b, (x, y) => x + y)',
    ui: (v) => `সেল C = <b>${v}</b>`,
    auto: [[500, 0, 1], [1500, 1, 3], [3000, 0, 5], [5000, 1, 20], [7000, 0, 10]],
  },
  future: {
    title: 'Future: একবারই উত্তর আসে',
    op: () => timer(2000).pipe(map(() => 'ডেটা')),
    label: "Future.delayed(Duration(seconds: 2), () => 'ডেটা')",
    outputs: [{ name: 'await' }],
  },
  futureError: {
    title: 'Future যখন error দেয়',
    op: () => timer(1500).pipe(mergeMap(() => throwError(() => new Error('নেটওয়ার্ক নেই')))),
    label: "Future.delayed(1.5s, () => throw Exception('নেটওয়ার্ক নেই'))",
    outputs: [{ name: 'catchError' }],
  },
  futureVsStream: {
    title: 'Future বনাম Stream',
    op: () => [timer(1500).pipe(map(() => 'ডেটা')), interval(1500).pipe(take(5), map((i) => i + 1))],
    label: 'Future → ১টি মান  |  Stream → অনেক মান',
    outputs: [{ name: 'Future' }, { name: 'Stream' }],
  },
  periodic: {
    title: 'Stream.periodic',
    op: () => interval(1000).pipe(take(5)),
    label: 'Stream.periodic(Duration(seconds: 1), (i) => i).take(5)',
  },
  listen: {
    title: 'StreamController',
    lanes: [{ name: 'controller.add()', values: ['🍎', '🍌', '🍇', '🥭'] }],
    op: ([s]) => s,
    label: 'controller.stream.listen(print)',
    outputs: [{ name: 'listen()' }],
    errors: true,
    auto: [[600, 0, '🍎'], [1800, 0, '🍌'], [3000, 0, '🍇'], [4500, 0, '|']],
  },
  broadcast: {
    title: 'Broadcast stream: একাধিক listener',
    lanes: [{ name: 'controller.add()', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => s,
    label: 'StreamController<int>.broadcast()',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[500, 0, 1], [1500, 0, 2], [2200, 'sub', 1], [3000, 0, 3], [4500, 0, 4]],
  },
  timer: {
    title: 'Rx.timer',
    op: () => timer(2000).pipe(map(() => 'হ্যালো')),
    label: "Rx.timer('হ্যালো', Duration(seconds: 2))",
  },
  map: {
    title: 'map',
    lanes: [NUMS],
    op: ([s]) => s.pipe(map((x) => x * 10)),
    label: '.map((x) => x * 10)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [4000, 0, 4], [5000, 0, '|']],
  },
  scan: {
    title: 'scan (চলমান যোগফল)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(scan((acc, x) => acc + x, 0)),
    label: '.scan((acc, x, i) => acc + x, 0)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [4000, 0, 4], [5000, 0, 5]],
  },
  flatMap: {
    title: 'flatMap (সব inner একসাথে চলে)',
    lanes: [{ name: 'source', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => s.pipe(mergeMap(inner)),
    label: ".flatMap((x) => Stream.periodic(400ms, (i) => '$x${abc[i]}').take(3))",
    auto: flatAuto,
  },
  switchMap: {
    title: 'switchMap (নতুন এলে পুরনো বাতিল)',
    lanes: [{ name: 'source', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => s.pipe(switchMap(inner)),
    label: '.switchMap((x) => innerStream(x))',
    auto: flatAuto,
  },
  concatMap: {
    title: 'concatMap (লাইনে দাঁড়িয়ে একটার পর একটা)',
    lanes: [{ name: 'source', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => s.pipe(concatMap(inner)),
    label: '.concatMap((x) => innerStream(x))',
    auto: flatAuto,
  },
  exhaustMap: {
    title: 'exhaustMap (ব্যস্ত থাকলে নতুনটা উপেক্ষা)',
    lanes: [{ name: 'source', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => s.pipe(exhaustMap(inner)),
    label: '.exhaustMap((x) => innerStream(x))',
    auto: flatAuto,
  },
  where: {
    title: 'where',
    lanes: [NUMS],
    op: ([s]) => s.pipe(filter((x) => x % 2 === 0)),
    label: '.where((x) => x.isEven)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3500, 0, 4], [4500, 0, 5]],
  },
  distinct: {
    title: 'distinct (পরপর একই মান বাদ)',
    lanes: [{ name: 'source', values: [1, 2, 3] }],
    op: ([s]) => s.pipe(distinctUntilChanged()),
    label: '.distinct()',
    auto: [[500, 0, 1], [1300, 0, 1], [2100, 0, 2], [2900, 0, 2], [3700, 0, 1], [4500, 0, 3]],
  },
  distinctUnique: {
    title: 'distinctUnique (জীবনে একবারই)',
    lanes: [{ name: 'source', values: [1, 2, 3] }],
    op: ([s]) => s.pipe(distinct()),
    label: '.distinctUnique()',
    auto: [[500, 0, 1], [1300, 0, 1], [2100, 0, 2], [2900, 0, 2], [3700, 0, 1], [4500, 0, 3]],
  },
  take: {
    title: 'take(3)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(take(3)),
    label: '.take(3)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3500, 0, 4], [4500, 0, 5]],
  },
  skip: {
    title: 'skip(2)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(skip(2)),
    label: '.skip(2)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3500, 0, 4], [4500, 0, 5]],
  },
  takeWhile: {
    title: 'takeWhile',
    lanes: [NUMS],
    op: ([s]) => s.pipe(takeWhile((x) => x < 4)),
    label: '.takeWhile((x) => x < 4)',
    auto: [[500, 0, 1], [1500, 0, 3], [2500, 0, 2], [3500, 0, 4], [4500, 0, 1]],
  },
  takeUntil: {
    title: 'takeUntil',
    lanes: [NUMS, { name: 'dispose\$', values: ['stop'] }],
    op: ([s, n]) => s.pipe(takeUntil(n)),
    label: '.takeUntil(dispose\$)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3200, 1, 'stop'], [4000, 0, 4]],
  },
  skipUntil: {
    title: 'skipUntil',
    lanes: [NUMS, { name: 'ready\$', values: ['go'] }],
    op: ([s, n]) => s.pipe(skipUntil(n)),
    label: '.skipUntil(ready\$)',
    auto: [[500, 0, 1], [1500, 0, 2], [2000, 1, 'go'], [2800, 0, 3], [4000, 0, 4]],
  },
  debounceTime: {
    title: 'debounceTime (টাইপ থামলে)',
    lanes: [{ name: 'keystroke', values: ['h', 'e', 'l', 'o'] }],
    op: ([s]) => s.pipe(debounceTime(800)),
    label: '.debounceTime(Duration(milliseconds: 800))',
    auto: [[400, 0, 'h'], [700, 0, 'e'], [1000, 0, 'l'], [1300, 0, 'l'], [1600, 0, 'o'], [4000, 0, 'h'], [4300, 0, 'e'], [6500, 0, 'o']],
  },
  throttleTime: {
    title: 'throttleTime (প্রতি ১ সেকেন্ডে একবার)',
    lanes: [{ name: 'click', values: ['👆'] }],
    op: ([s]) => s.pipe(throttleTime(1000)),
    label: '.throttleTime(Duration(seconds: 1))',
    auto: [[400, 0, '👆'], [600, 0, '👆'], [800, 0, '👆'], [1100, 0, '👆'], [1600, 0, '👆'], [2000, 0, '👆'], [4000, 0, '👆'], [4300, 0, '👆']],
  },
  sampleTime: {
    title: 'sampleTime (নির্দিষ্ট সময় পরপর সর্বশেষ মান)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(sampleTime(2000)),
    label: '.sampleTime(Duration(seconds: 2))',
    auto: [[300, 0, 1], [800, 0, 2], [1500, 0, 3], [2600, 0, 4], [5200, 0, 5], [5600, 0, 1]],
  },
  delay: {
    title: 'delay',
    lanes: [NUMS],
    op: ([s]) => s.pipe(delay(1000)),
    label: '.delay(Duration(seconds: 1))',
    auto: [[500, 0, 1], [1200, 0, 2], [3000, 0, 3]],
  },
  combineLatest: {
    title: 'combineLatest',
    lanes: [NUMS, LETTERS],
    op: ([a, b]) => combineLatest([a, b]).pipe(map(([x, y]) => `${x}${y}`)),
    label: "Rx.combineLatest2(a, b, (x, y) => '$x$y')",
    auto: [[500, 0, 1], [1500, 1, 'A'], [2500, 0, 2], [3500, 1, 'B'], [4000, 1, 'C'], [5500, 0, 3]],
  },
  zip: {
    title: 'zip (জোড়ায় জোড়ায়)',
    lanes: [NUMS, LETTERS],
    op: ([a, b]) => zip([a, b]).pipe(map(([x, y]) => `${x}${y}`)),
    label: "Rx.zip2(a, b, (x, y) => '$x$y')",
    auto: [[500, 0, 1], [1000, 0, 2], [1500, 0, 3], [2500, 1, 'A'], [3500, 1, 'B'], [5000, 1, 'C'], [6000, 1, 'D']],
  },
  merge: {
    title: 'merge',
    lanes: [NUMS, LETTERS],
    op: ([a, b]) => merge(a, b),
    label: 'Rx.merge([a, b])',
    auto: [[500, 0, 1], [1200, 1, 'A'], [2000, 0, 2], [2600, 1, 'B'], [3500, 0, 3]],
  },
  concat: {
    title: 'concat (প্রথমটা শেষ হলে দ্বিতীয়টা)',
    op: () => concat(
      interval(600).pipe(take(3), map((i) => i + 1)),
      interval(600).pipe(take(3), map((i) => 'ABC'[i])),
    ),
    label: 'Rx.concat([Stream (1,2,3), Stream (A,B,C)])',
  },
  withLatestFrom: {
    title: 'withLatestFrom',
    lanes: [{ name: 'button', values: ['👆'] }, { name: 'text', values: ['A', 'B', 'C'] }],
    op: ([a, b]) => a.pipe(withLatestFrom(b), map(([, y]) => y)),
    label: '.withLatestFrom(text\$, (click, text) => text)',
    auto: [[500, 0, '👆'], [1200, 1, 'A'], [2000, 0, '👆'], [2600, 1, 'B'], [3000, 1, 'C'], [4000, 0, '👆']],
  },
  startWith: {
    title: 'startWith',
    lanes: [NUMS],
    op: ([s]) => s.pipe(startWith(0)),
    label: '.startWith(0)',
    auto: [[1000, 0, 1], [2000, 0, 2]],
  },
  race: {
    title: 'race (যে আগে আসবে সে জিতবে)',
    lanes: [NUMS, LETTERS],
    op: ([a, b]) => race(a, b),
    label: 'Rx.race([a, b])',
    auto: [[1500, 1, 'A'], [2000, 0, 1], [2500, 1, 'B'], [3500, 0, 2], [4000, 1, 'C']],
  },
  forkJoin: {
    title: 'forkJoin (সবাই শেষ হলে শেষ মানগুলো)',
    lanes: [NUMS, LETTERS],
    op: ([a, b]) => forkJoin([a, b]).pipe(map(([x, y]) => `${x}${y}`)),
    label: "Rx.forkJoin2(a, b, (x, y) => '$x$y')",
    auto: [[500, 0, 1], [1200, 1, 'A'], [2000, 0, 2], [2800, 0, '|'], [3500, 1, 'B'], [4500, 1, '|']],
  },
  bufferCount: {
    title: 'bufferCount(3)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(bufferCount(3)),
    label: '.bufferCount(3)',
    auto: [[400, 0, 1], [900, 0, 2], [1400, 0, 3], [2200, 0, 4], [2900, 0, 5], [3600, 0, 1], [4500, 0, '|']],
  },
  bufferTime: {
    title: 'bufferTime',
    lanes: [NUMS],
    op: ([s]) => s.pipe(bufferTime(2000), filter((b) => b.length > 0)),
    label: '.bufferTime(Duration(seconds: 2)).where((b) => b.isNotEmpty)',
    auto: [[300, 0, 1], [700, 0, 2], [1300, 0, 3], [2500, 0, 4], [6500, 0, 5]],
  },
  buffer: {
    title: 'buffer(trigger)',
    lanes: [NUMS, { name: 'trigger', values: ['⚡'] }],
    op: ([s, t]) => s.pipe(buffer(t)),
    label: '.buffer(trigger\$)',
    auto: [[300, 0, 1], [800, 0, 2], [1500, 1, '⚡'], [2200, 0, 3], [2600, 0, 4], [3000, 0, 5], [3800, 1, '⚡']],
  },
  pairwise: {
    title: 'pairwise (আগের আর এখনের মান)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(pairwise()),
    label: '.pairwise()',
    auto: [[500, 0, 1], [1500, 0, 3], [2500, 0, 2], [3500, 0, 5]],
  },
  onErrorReturn: {
    title: 'onErrorReturn',
    lanes: [NUMS],
    errors: true,
    op: ([s]) => s.pipe(catchError(() => of(-1))),
    label: '.onErrorReturn(-1)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, '#']],
  },
  onErrorResume: {
    title: 'onErrorResume (বিকল্প stream-এ চলে যাও)',
    lanes: [NUMS],
    errors: true,
    op: ([s]) => s.pipe(catchError(() => interval(500).pipe(take(3), map((i) => (i + 1) * 100)))),
    label: '.onErrorResume((e, st) => backupStream)',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, '#']],
  },
  noHandler: {
    title: 'কোনো error handler নেই',
    lanes: [NUMS],
    errors: true,
    op: ([s]) => s.pipe(map((x) => x * 10)),
    label: '.map((x) => x * 10)   // error সরাসরি listener-এ যায়',
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, '#']],
  },
  retry: {
    title: 'Rx.retry (৩ বার চেষ্টা)',
    op: () => {
      let attempt = 0;
      return defer(() => {
        attempt++;
        const tail = attempt < 3
          ? timer(500).pipe(mergeMap(() => throwError(() => new Error(`চেষ্টা ${attempt} ব্যর্থ`))))
          : timer(500).pipe(map(() => '✓'));
        return concat(timer(500).pipe(map(() => `#${attempt}`)), tail);
      }).pipe(retry(3));
    },
    label: 'Rx.retry(() => apiCallStream(), 3)',
  },
  timeInterval: {
    title: 'timeInterval (দুই ইভেন্টের মাঝের সময়)',
    lanes: [NUMS],
    op: ([s]) => s.pipe(timeInterval(), map((t) => `${(t.interval / 1000).toFixed(1)}s`)),
    label: '.timeInterval().map((t) => t.interval)',
  },
  cold: {
    title: 'Cold stream: প্রত্যেক listener নতুন করে শুরু থেকে পায়',
    op: () => interval(1000).pipe(take(8)),
    label: 'Stream.periodic(1s, (i) => i).take(8)',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[3200, 'sub', 1]],
  },
  hot: {
    title: 'Hot stream: সবাই একই ধারা শেয়ার করে',
    op: () => interval(1000).pipe(take(8), share()),
    label: 'Stream.periodic(...).take(8).share()',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[3200, 'sub', 1]],
  },
  shareReplay: {
    title: 'shareReplay: দেরিতে এলেও শেষ মান পায়',
    op: () => interval(1000).pipe(take(8), shareReplay({ bufferSize: 1, refCount: true })),
    label: 'Stream.periodic(...).take(8).shareReplay(maxSize: 1)',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[3200, 'sub', 1]],
  },
  publishSubject: {
    title: 'PublishSubject',
    lanes: [{ name: 'subject.add()', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => toSubject(s, new Subject()),
    label: 'final subject = PublishSubject<int>();',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3000, 'sub', 1], [4000, 0, 4], [5000, 0, 5]],
  },
  behaviorSubject: {
    title: 'BehaviorSubject',
    lanes: [{ name: 'subject.add()', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => toSubject(s, new BehaviorSubject(0)),
    label: 'final subject = BehaviorSubject<int>.seeded(0);',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[500, 0, 1], [1500, 0, 2], [2500, 0, 3], [3000, 'sub', 1], [4000, 0, 4], [5000, 0, 5]],
  },
  replaySubject: {
    title: 'ReplaySubject(maxSize: 3)',
    lanes: [{ name: 'subject.add()', values: [1, 2, 3, 4, 5] }],
    op: ([s]) => toSubject(s, new ReplaySubject(3)),
    label: 'final subject = ReplaySubject<int>(maxSize: 3);',
    outputs: [{ name: 'listener A' }, { name: 'listener B', join: true }],
    auto: [[500, 0, 1], [1100, 0, 2], [1700, 0, 3], [2300, 0, 4], [3000, 'sub', 1], [4000, 0, 5]],
  },
  counter: {
    title: 'BLoC Counter',
    lanes: [{ name: 'increment', values: ['+1'] }, { name: 'decrement', values: ['-1'] }],
    op: ([inc, dec]) => merge(inc.pipe(map(() => 1)), dec.pipe(map(() => -1)))
      .pipe(scan((a, b) => a + b, 0), startWith(0)),
    label: 'counter\$ = BehaviorSubject<int>.seeded(0)',
    outputs: [{ name: 'StreamBuilder' }],
    ui: (v) => `<div class="phone"><div class="phone-bar">Counter App</div><div class="phone-body">Text('$count')<div class="big">${v}</div></div></div>`,
    auto: [[600, 0, '+1'], [1300, 0, '+1'], [2000, 0, '+1'], [3000, 1, '-1'], [4000, 0, '+1']],
    dur: 15000,
  },
  cacheNetwork: {
    title: 'Cache তারপর Network',
    op: () => concat(timer(200).pipe(map(() => '💾 cache')), timer(1800).pipe(map(() => '🌐 fresh'))),
    label: 'Rx.concat([repo.cached(), repo.fetchAndSave()])',
    outputs: [{ name: 'UI' }],
    ui: (v) => (String(v).includes('cache') ? '💾 পুরনো ডেটা দেখাচ্ছে (তাৎক্ষণিক)…' : '🌐 নতুন ডেটা দিয়ে আপডেট ✓'),
  },
  pagination: {
    title: 'Infinite scroll (exhaustMap + scan)',
    lanes: [{ name: 'scrollEnd', values: ['⬇'] }, { name: 'refresh', values: ['⟳'] }],
    op: ([more, refresh]) => merge(more.pipe(map(() => 'more')), refresh.pipe(map(() => 'refresh')))
      .pipe(
        startWith('refresh'),
        exhaustMap((a) => timer(800).pipe(map(() => a))),
        scan((page, a) => (a === 'refresh' ? 1 : page + 1), 0),
        map((p) => `p${p}`),
      ),
    label: "actions.exhaustMap((a) => api.page(a)).scan((st, page, _) => ..., [])",
    outputs: [{ name: 'pages' }],
    ui: (v) => `লোড হয়েছে: <b>${Number(v.slice(1)) * 10}</b> টা আইটেম (${v.slice(1)} পেজ)`,
    auto: [[1500, 0, '⬇'], [1700, 0, '⬇'], [1900, 0, '⬇'], [3500, 0, '⬇'], [5500, 1, '⟳'], [7200, 0, '⬇']],
    dur: 12000,
  },
  polling: {
    title: 'Polling — অ্যাপ background-এ গেলে থামে',
    lanes: [{ name: 'lifecycle', values: ['resumed', 'paused'] }],
    op: ([s]) => s.pipe(
      startWith('resumed'),
      distinctUntilChanged(),
      switchMap((st) => (st === 'resumed' ? timer(0, 1000).pipe(map((i) => `#${i + 1}`)) : EMPTY)),
    ),
    label: 'lifecycle\$.switchMap((s) => s == resumed ? Stream.periodic(1s) : Stream.empty())',
    outputs: [{ name: 'API poll' }],
    auto: [[3300, 0, 'paused'], [6200, 0, 'resumed']],
  },
  reconnect: {
    title: 'WebSocket reconnect (exponential backoff)',
    op: () => {
      let attempt = 0;
      return defer(() => {
        attempt++;
        return concat(
          of(`🔌${attempt}`),
          interval(500).pipe(take(2), map((i) => `m${i + 1}`)),
          attempt < 3 ? timer(300).pipe(mergeMap(() => throwError(() => new Error('connection lost')))) : NEVER,
        );
      }).pipe(retry({ count: 5, delay: (e, n) => timer(500 * 2 ** (n - 1)) }));
    },
    label: 'Rx.retryWhen(connect, (e, s) => Rx.timer(null, backoff(attempt++)))',
    outputs: [{ name: 'messages' }],
    dur: 12000,
  },
  undo: {
    title: 'Undo / Redo (scan দিয়ে history)',
    lanes: [{ name: 'action', values: ['+1', '+5', 'undo', 'redo'] }],
    op: ([s]) => s.pipe(
      scan((h, a) => {
        if (a === 'undo') return h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1), future: [h.now, ...h.future] } : h;
        if (a === 'redo') return h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h;
        return { past: [...h.past, h.now], now: h.now + Number(a), future: [] };
      }, { past: [], now: 0, future: [] }),
      map((h) => h.now),
      startWith(0),
    ),
    label: '.scan<History>((h, action, _) => h.apply(action), History.initial())',
    outputs: [{ name: 'state' }],
    ui: (v) => `বর্তমান মান: <b>${v}</b>`,
    auto: [[500, 0, '+1'], [1200, 0, '+5'], [1900, 0, '+1'], [2800, 0, 'undo'], [3500, 0, 'undo'], [4500, 0, 'redo'], [5500, 0, '+5'], [6300, 0, 'redo']],
  },
  optimistic: {
    title: 'Optimistic update + rollback',
    lanes: [{ name: 'like tap', values: ['❤'] }],
    op: ([s]) => {
      const events$ = s.pipe(
        mergeMap((_, i) => concat(of('+1'), timer(1000).pipe(map(() => (i % 2 ? '↩-1' : '✓'))))),
        share(),
      );
      const count$ = events$.pipe(scan((c, e) => c + (e === '+1' ? 1 : e === '↩-1' ? -1 : 0), 0));
      return [events$, count$];
    },
    label: 'tap → সাথে সাথে +1 দেখাও → server ব্যর্থ হলে -1 (rollback)',
    outputs: [{ name: 'events' }, { name: 'likes' }],
    ui: (v) => `❤ লাইক: <b>${v}</b>`,
    auto: [[500, 0, '❤'], [2500, 0, '❤'], [4500, 0, '❤'], [6500, 0, '❤']],
  },
  search: {
    title: 'লাইভ সার্চ (debounce + distinct + switchMap)',
    lanes: [{ name: 'onChanged', type: 'text' }],
    op: ([q]) => {
      const query$ = q.pipe(debounceTime(500), map((s) => s.trim()), filter((s) => s.length > 0), distinctUntilChanged(), share());
      const results$ = query$.pipe(switchMap((s) => timer(300 + Math.random() * 900)
        .pipe(map(() => fruits.filter((f) => f.startsWith(s))))));
      return [query$, results$];
    },
    label: '.debounceTime(500ms).where(notEmpty).distinct().switchMap(api.search)',
    outputs: [{ name: 'query' }, { name: 'results' }],
    ui: (v) => (Array.isArray(v)
      ? (v.length ? `<ul class="results">${v.map((f) => `<li>${f}</li>`).join('')}</ul>` : '<i>কিছু পাওয়া যায়নি</i>')
      : ''),
    auto: [[300, 0, 'আ'], [500, 0, 'আম'], [2500, 0, 'ক'], [4500, 0, 'কা'], [4700, 0, 'ক'], [6500, 0, 'ল']],
    dur: 15000,
  },
};

// নরম, কম-স্যাচুরেটেড রঙ — চোখে আরাম
const PALETTE = ['#5b84b8', '#c0707a', '#c4914a', '#4f9a7c', '#4b97a8', '#8c76bd', '#b86f55', '#7d9550'];
const colorOf = (v) => {
  const s = String(Array.isArray(v) ? v.join('') : v).replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1) || String(v);
  let h = 0;
  for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
const fmt = (v) => (Array.isArray(v) ? `[${v.map(fmt).join(',')}]` : typeof v === 'object' && v ? JSON.stringify(v) : String(v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountPlayground(el, id) {
  const cfg = CONFIGS[id];
  if (!cfg) { el.textContent = `Unknown playground: ${id}`; return; }
  const dur = cfg.dur ?? 10000;
  const lanesDef = cfg.lanes ?? [];
  const outsDef = cfg.outputs ?? [{ name: 'output' }];
  const hasInput = lanesDef.length > 0;

  const row = (name, ctl, cls) => `<div class="pg-row ${cls}"><div class="pg-lbl">${esc(name)}</div>
    <div class="pg-track"><div class="pg-cursor"></div></div><div class="pg-ctl">${ctl}</div></div>`;
  el.classList.add('pg');
  el.innerHTML = `
    <div class="pg-head"><span class="pg-title">🎮 ${esc(cfg.title ?? id)}</span>
      <span class="pg-btns">${cfg.auto || !hasInput ? '<button class="pg-play">▶ চালাও</button>' : ''}<button class="pg-reset">⟲ রিসেট</button></span></div>
    <div class="pg-hint">${hasInput ? 'নিচের বাটনে ক্লিক করে নিজে ইভেন্ট পাঠাও, অথবা ▶ চাপো। সময় বাম থেকে ডানে চলে (১০ সেকেন্ড)।' : '▶ চাপো আর দেখো সময়ের সাথে কী আসে।'}</div>
    <div class="pg-in">${lanesDef.map((l, i) => row(l.name, l.type === 'text'
      ? `<input class="pg-text" data-l="${i}" placeholder="এখানে টাইপ করো... (যেমন: আ, ক, ল)">`
      : l.values.map((v) => `<button class="pg-emit" data-l="${i}" data-v="${esc(v)}" style="--c:${colorOf(v)}">${esc(v)}</button>`).join('')
        + `<button class="pg-emit pg-done-btn" data-l="${i}" data-k="c" title="close() / complete">| close</button>`
        + (cfg.errors ? `<button class="pg-emit pg-err-btn" data-l="${i}" data-k="e" title="addError()">✕ error</button>` : ''), 'in')).join('')}</div>
    <div class="pg-op"><span>⬇</span><code>${esc(cfg.label)}</code><span>⬇</span></div>
    <div class="pg-out">${outsDef.map((o, i) => row(o.name, o.join ? `<button class="pg-join" data-o="${i}">+ listen() করো</button>` : '', 'out')).join('')}</div>
    ${cfg.ui ? '<div class="pg-ui"></div>' : ''}
    <div class="pg-status"></div>`;

  const inTracks = [...el.querySelectorAll('.pg-in .pg-track')];
  const outTracks = [...el.querySelectorAll('.pg-out .pg-track')];
  const cursors = [...el.querySelectorAll('.pg-cursor')];
  const ui = el.querySelector('.pg-ui');
  const status = el.querySelector('.pg-status');
  let inputs; let stopped; let results; let joined; let subs; let timers; let start; let raf; let done;

  const now = () => performance.now() - start;
  const add = (track, kind, v) => {
    if (done) return;
    const x = Math.min((now() / dur) * 100, 99);
    const pos = Math.max(x, (track.lastX ?? -10) + 3.2);
    track.lastX = pos;
    const d = document.createElement('div');
    if (kind === 'n') {
      d.className = 'marble';
      d.style.background = colorOf(v);
      const t = fmt(v);
      d.textContent = t.length > 7 ? `${t.slice(0, 6)}…` : t;
      d.title = t;
      if (t.length > 2) d.classList.add('wide');
    } else if (kind === 'e') {
      d.className = 'm-err'; d.textContent = '✕'; d.title = v?.message ?? 'error';
    } else {
      d.className = 'm-done'; d.title = 'done';
    }
    d.style.left = `${pos}%`;
    track.appendChild(d);
  };

  const stop = () => {
    cancelAnimationFrame(raf);
    (subs ?? []).forEach((s) => s.unsubscribe());
    (timers ?? []).forEach(clearTimeout);
  };

  const subscribeOut = (i) => {
    if (joined[i] || done) return;
    begin();
    joined[i] = true;
    const tr = outTracks[i];
    const j = document.createElement('div');
    j.className = 'm-join'; j.style.left = `${(now() / dur) * 100}%`; j.title = 'এখানে listen() করা হয়েছে';
    tr.appendChild(j);
    tr.classList.add('active');
    el.querySelector(`.pg-join[data-o="${i}"]`)?.setAttribute('disabled', '');
    subs.push(results[i].subscribe({
      next: (v) => { add(tr, 'n', v); if (ui && (i === outsDef.length - 1)) ui.innerHTML = cfg.ui(v); },
      error: (e) => { add(tr, 'e', e); if (ui) ui.innerHTML = `<span class="err-txt">Error: ${esc(e?.message ?? e)}</span>`; },
      complete: () => add(tr, 'c'),
    }));
  };

  function begin() {
    if (start != null) return;
    start = performance.now();
    status.textContent = '';
    const res = cfg.op(inputs.map((s) => s.asObservable()));
    results = Array.isArray(res) ? res : outsDef.map(() => res);
    outsDef.forEach((o, i) => { if (!o.join) subscribeOut(i); });
    const frame = () => {
      const t = now();
      if (t >= dur) { finish(); return; }
      cursors.forEach((c) => { c.style.left = `${(t / dur) * 100}%`; });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    stop();
    done = true;
    cursors.forEach((c) => { c.style.left = '100%'; });
    el.querySelectorAll('.pg-emit, .pg-join, .pg-text').forEach((b) => b.setAttribute('disabled', ''));
    status.textContent = '⏱ সময় শেষ — আবার দেখতে ⟲ রিসেট বা ▶ চাপো';
  }

  const emit = (lane, kind, v) => {
    if (done || stopped[lane]) return;
    begin();
    add(inTracks[lane], kind, kind === 'e' ? new Error('💥') : v);
    if (kind === 'n') inputs[lane].next(v);
    else if (kind === 'e') { stopped[lane] = true; inputs[lane].error(new Error('💥 error')); }
    else { stopped[lane] = true; inputs[lane].complete(); }
  };

  function reset() {
    stop();
    start = null; done = false; subs = []; timers = [];
    inputs = lanesDef.map(() => new Subject());
    stopped = lanesDef.map(() => false);
    joined = outsDef.map(() => false);
    [...inTracks, ...outTracks].forEach((t) => {
      t.querySelectorAll('.marble, .m-err, .m-done, .m-join').forEach((m) => m.remove());
      t.lastX = undefined;
      t.classList.remove('active');
    });
    cursors.forEach((c) => { c.style.left = '0%'; });
    el.querySelectorAll('.pg-emit, .pg-join, .pg-text').forEach((b) => b.removeAttribute('disabled'));
    el.querySelectorAll('.pg-text').forEach((t) => { t.value = ''; });
    if (ui) ui.innerHTML = '<i>এখনো কিছু আসেনি...</i>';
    status.textContent = '';
  }

  const play = () => {
    reset();
    begin();
    for (const [ms, lane, v] of cfg.auto ?? []) {
      timers.push(setTimeout(() => {
        if (lane === 'sub') return subscribeOut(v);
        if (v === '|') return emit(lane, 'c');
        if (v === '#') return emit(lane, 'e');
        const txt = el.querySelector(`.pg-text[data-l="${lane}"]`);
        if (txt) txt.value = v;
        return emit(lane, 'n', v);
      }, ms));
    }
  };

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('pg-play')) play();
    else if (b.classList.contains('pg-reset')) reset();
    else if (b.classList.contains('pg-join')) subscribeOut(+b.dataset.o);
    else if (b.classList.contains('pg-emit')) {
      const lane = +b.dataset.l;
      if (b.dataset.k) emit(lane, b.dataset.k);
      else {
        const raw = lanesDef[lane].values.find((v) => String(v) === b.dataset.v);
        emit(lane, 'n', raw);
      }
    }
  });
  el.addEventListener('input', (e) => {
    if (e.target.classList.contains('pg-text')) emit(+e.target.dataset.l, 'n', e.target.value);
  });
  reset();
}
