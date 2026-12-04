# RxDart বাংলায় 🇧🇩

বাংলায় RxDart শেখার ইন্টারঅ্যাক্টিভ সাইট — Future ও Stream থেকে শুরু করে Subjects, operators, Flutter BLoC, testing আর অ্যাডভান্সড টপিক পর্যন্ত।

**সাইট:** https://dartplayground.github.io/rxdart-bangla/

## ফিচার

- ৩১টি লেসন, শূন্য থেকে প্রো লেভেল (event loop, offline-first, pagination, real-time, isolate, flutter_bloc/Riverpod, ইন্টারভিউ প্রস্তুতি)
- ৫৫+ ইন্টারঅ্যাক্টিভ marble diagram playground — বাটনে ক্লিক করে নিজে ইভেন্ট পাঠাও
- Mermaid ডায়াগ্রাম, কুইজ, কপি-যোগ্য Dart কোড

## লোকালি চালানো

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Build step নেই। প্লেগ্রাউন্ড ব্রাউজারে RxJS দিয়ে simulate করা (RxDart-এর সমান semantics), দেখানো কোড আসল RxDart।

## অবদান রাখো

- লেসন: `lessons/*.md` (Markdown)। ক্রম ও শিরোনাম: `app.js`-এর `LESSONS`
- নতুন playground: `playground.js`-এর `CONFIGS`-এ যোগ করে লেসনে লেখো:
  ````
  ```pg
  configId
  ```
  ````
- কুইজ: ` ```quiz ` ব্লকে প্রথম লাইন প্রশ্ন, `+` সঠিক, `-` ভুল, `>` ব্যাখ্যা
