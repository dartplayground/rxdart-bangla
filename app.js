import { marked } from 'https://cdn.jsdelivr.net/npm/marked@12.0.2/+esm';
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
import { mountPlayground } from './playground.js';

// [id, শিরোনাম, লেভেল]
const LESSONS = [
  ['00-intro', 'রিয়্যাক্টিভ প্রোগ্রামিং কী?', 'শূন্য থেকে শুরু'],
  ['01-future', 'Future ও async/await', 'শূন্য থেকে শুরু'],
  ['02-stream', 'Stream কী? Future বনাম Stream', 'শূন্য থেকে শুরু'],
  ['03-stream-controller', 'StreamController ও Subscription', 'শূন্য থেকে শুরু'],
  ['04-setup', 'RxDart সেটআপ ও Marble Diagram পড়া', 'শূন্য থেকে শুরু'],
  ['05-creating', 'Stream তৈরি করা', 'বেসিক RxDart'],
  ['06-subjects', 'Subjects: Publish, Behavior, Replay', 'বেসিক RxDart'],
  ['07-transform', 'রূপান্তর: map, scan, expand', 'বেসিক RxDart'],
  ['08-filtering', 'ফিল্টারিং: where, distinct, take...', 'বেসিক RxDart'],
  ['09-time', 'সময় নিয়ন্ত্রণ: debounce, throttle, delay', 'মাঝারি'],
  ['10-combining', 'একাধিক Stream মেলানো', 'মাঝারি'],
  ['11-flattening', 'flatMap, switchMap, concatMap, exhaustMap', 'মাঝারি'],
  ['12-buffering', 'Buffer ও Window', 'মাঝারি'],
  ['13-errors', 'Error হ্যান্ডলিং ও Retry', 'মাঝারি'],
  ['14-utility', 'Side effect ও Utility operator', 'মাঝারি'],
  ['15-hot-cold', 'Hot বনাম Cold, share, ValueStream', 'অ্যাডভান্সড'],
  ['16-flutter-bloc', 'Flutter: StreamBuilder ও BLoC', 'অ্যাডভান্সড'],
  ['17-search', 'প্রজেক্ট: লাইভ সার্চ', 'অ্যাডভান্সড'],
  ['18-memory', 'Subscription ম্যানেজমেন্ট ও Memory leak', 'অ্যাডভান্সড'],
  ['19-testing', 'Stream টেস্ট করা', 'অ্যাডভান্সড'],
  ['20-advanced', 'Custom Operator ও Backpressure', 'অ্যাডভান্সড'],
  ['21-internals', 'ভেতরের রহস্য: Event loop ও নিজের operator', 'প্রো লেভেল 🏆'],
  ['22-architecture', 'Reactive আর্কিটেকচার ও Offline-first', 'প্রো লেভেল 🏆'],
  ['23-pagination', 'প্রজেক্ট: Infinite scroll', 'প্রো লেভেল 🏆'],
  ['24-realtime', 'Real-time: WebSocket, Polling', 'প্রো লেভেল 🏆'],
  ['25-state-patterns', 'Undo/Redo, Optimistic update, Form', 'প্রো লেভেল 🏆'],
  ['26-bloc-riverpod', 'RxDart + flutter_bloc + Riverpod', 'প্রো লেভেল 🏆'],
  ['27-isolates', 'Isolate ও Stream', 'প্রো লেভেল 🏆'],
  ['28-performance', 'ডিবাগিং ও পারফরম্যান্স', 'প্রো লেভেল 🏆'],
  ['29-interview', 'প্রো চ্যালেঞ্জ: ইন্টারভিউ প্রশ্ন', 'প্রো লেভেল 🏆'],
  ['30-cheatsheet', 'চিট শিট: কোন operator কখন', 'প্রো লেভেল 🏆'],
];

function applyTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  document.getElementById('hl-light').disabled = dark;
  document.getElementById('hl-dark').disabled = !dark;
  mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'neutral', fontFamily: 'Hind Siliguri, sans-serif' });
}
applyTheme();
document.getElementById('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('rxbn-theme', next);
  applyTheme();
  render(); // mermaid ডায়াগ্রাম নতুন থিমে আঁকতে
};

const nav = document.getElementById('nav');
const content = document.getElementById('content');
const visited = new Set(JSON.parse(localStorage.getItem('rxbn-visited') ?? '[]'));

function buildNav(current) {
  let html = '';
  let group = '';
  LESSONS.forEach(([id, title, lvl], i) => {
    if (lvl !== group) { group = lvl; html += `<div class="nav-group">${lvl}</div>`; }
    html += `<a href="#${id}" class="${id === current ? 'active' : ''} ${visited.has(id) ? 'seen' : ''}">
      <span class="num">${String(i).padStart(2, '0')}</span>${title}</a>`;
  });
  nav.innerHTML = html;
  const pct = Math.round((visited.size / LESSONS.length) * 100);
  document.getElementById('progress').innerHTML = `<div style="width:${pct}%"></div><span>অগ্রগতি ${pct}%</span>`;
}

function buildQuiz(text) {
  const lines = text.trim().split('\n');
  const box = document.createElement('div');
  box.className = 'quiz';
  const explain = lines.filter((l) => l.startsWith('>')).map((l) => l.slice(1).trim()).join(' ');
  box.innerHTML = `<div class="quiz-q">🧠 ${marked.parseInline(lines[0])}</div>`;
  lines.filter((l) => /^[+-] /.test(l)).forEach((l) => {
    const b = document.createElement('button');
    b.innerHTML = marked.parseInline(l.slice(2));
    b.onclick = () => {
      if (l[0] === '+') {
        b.classList.add('right');
        box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        if (explain) box.insertAdjacentHTML('beforeend', `<div class="quiz-ex">✅ ${marked.parseInline(explain)}</div>`);
      } else {
        b.classList.add('wrong');
        b.disabled = true;
      }
    };
    box.appendChild(b);
  });
  return box;
}

async function render() {
  const id = location.hash.slice(1) || LESSONS[0][0];
  const idx = LESSONS.findIndex((l) => l[0] === id);
  if (idx < 0) { location.hash = LESSONS[0][0]; return; }
  content.innerHTML = '<p class="loading">লোড হচ্ছে...</p>';
  const md = await fetch(`lessons/${id}.md`).then((r) => r.text());
  content.innerHTML = marked.parse(md);

  const mermaids = [];
  content.querySelectorAll('pre > code').forEach((code) => {
    const pre = code.parentElement;
    const lang = (code.className.match(/language-(\S+)/) ?? [])[1];
    if (lang === 'pg') {
      const div = document.createElement('div');
      pre.replaceWith(div);
      mountPlayground(div, code.textContent.trim());
    } else if (lang === 'quiz') {
      pre.replaceWith(buildQuiz(code.textContent));
    } else if (lang === 'mermaid') {
      const div = document.createElement('div');
      div.className = 'mermaid';
      div.textContent = code.textContent;
      pre.replaceWith(div);
      mermaids.push(div);
    } else {
      if (lang) window.hljs?.highlightElement(code);
      const btn = document.createElement('button');
      btn.className = 'copy';
      btn.textContent = 'কপি';
      btn.onclick = () => navigator.clipboard.writeText(code.textContent).then(() => { btn.textContent = '✓ কপি হয়েছে'; });
      pre.appendChild(btn);
    }
  });
  content.querySelectorAll('table').forEach((t) => t.outerHTML = `<div class="table-wrap">${t.outerHTML}</div>`);
  if (mermaids.length) mermaid.run({ nodes: mermaids });

  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];
  content.insertAdjacentHTML('beforeend', `<nav class="pager">
    ${prev ? `<a href="#${prev[0]}">← ${prev[1]}</a>` : '<span></span>'}
    ${next ? `<a href="#${next[0]}" class="next">${next[1]} →</a>` : '<span></span>'}</nav>`);

  visited.add(id);
  localStorage.setItem('rxbn-visited', JSON.stringify([...visited]));
  buildNav(id);
  document.title = `${LESSONS[idx][1]} — RxDart বাংলায়`;
  document.body.classList.remove('nav-open');
  window.scrollTo(0, 0);
}

document.getElementById('menu').onclick = () => document.body.classList.toggle('nav-open');
addEventListener('hashchange', render);
render();
