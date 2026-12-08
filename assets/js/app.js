/* Pirkei Avot memorization app — main logic.
 * Depends on (loaded before this file): config.js, i18n/he.js, data/mishnayot.js
 * Storage: localStorage only. No server / API.
 */
'use strict';

const S = STRINGS;
const $ = (id) => document.getElementById(id);

/* ==================== DATA ==================== */
const CHAPTERS = Object.keys(MISHNAYOT_DATA);
const ALL = CHAPTERS.flatMap((ch) => MISHNAYOT_DATA[ch].map((m) => ({ ...m, ch })));
const BY_ID = Object.fromEntries(ALL.map((m) => [m.id, m]));
const partsOf = (m) => (m.parts && m.parts.length ? m.parts : [m.fullText]);
const chapterIds = (ch) => (MISHNAYOT_DATA[ch] || []).map((m) => m.id);

/* ==================== DATE HELPERS ==================== */
const DAY_MS = 86400000;
function dayIndex(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}
function dayIndexToDate(idx) {
  const d = new Date(idx * DAY_MS);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
}
function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayKey = () => dateKey();

function toHebNumeral(n) {
  const ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  const tens = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
  const res = n === 15 ? 'טו' : n === 16 ? 'טז' : tens[Math.floor(n / 10)] + ones[n % 10];
  return res.length === 1 ? res + "'" : res.slice(0, -1) + '"' + res.slice(-1);
}

function formatWhen(days) {
  if (days <= 0) return S.when.today;
  if (days === 1) return S.when.tomorrow;
  if (days < 7) return S.when.days(days);
  if (days < 30) {
    const w = Math.round(days / 7);
    return w === 1 ? S.when.week : S.when.weeks(w);
  }
  return S.when.monthPlus;
}

/* ==================== STATE (localStorage) ==================== */
function defaultState() {
  const d = CONFIG.DEFAULTS;
  return { records: {}, log: {}, goal: d.goal, last: { ...d.last }, font: d.font, masteredDays: d.masteredDays };
}

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
}

function loadState() {
  const base = defaultState();
  const K = CONFIG.STORAGE;
  const merge = (s) => ({ ...base, ...s, records: s.records || {}, log: s.log || {}, last: s.last || base.last });

  const cur = readJSON(K.STATE);
  if (cur && typeof cur === 'object' && cur.records) return merge(cur);

  // Migrate older app versions
  const v64 = readJSON(K.LEGACY.V64);
  if (v64 && typeof v64.records === 'object') return merge(v64);

  const td = dayIndex();
  const migrated = defaultState();
  const c5 = readJSON(K.LEGACY.C5);
  if (c5 && c5.p && typeof c5.p === 'object') {
    Object.entries(c5.p).forEach(([id, it]) => {
      migrated.records[id] = {
        bucket: Math.min(CONFIG.MAX_BUCKET, Math.max(0, Number(it.b) || 1)),
        dueDay: Number.isFinite(Number(it.d)) ? Number(it.d) : td + 1,
        lastDay: td, needReview: Boolean(it.r), attempts: Number(it.n) || 1
      };
    });
    if (c5.log) migrated.log = { ...c5.log };
    if (c5.goal) migrated.goal = Number(c5.goal) || base.goal;
    if (c5.font) migrated.font = Number(c5.font) || base.font;
    return migrated;
  }
  const g5 = readJSON(K.LEGACY.G5);
  if (g5 && typeof g5 === 'object' && Object.keys(g5).length) {
    Object.entries(g5).forEach(([id, it]) => {
      const lvl = Number(it.level) || 1;
      migrated.records[id] = {
        bucket: Math.min(4, lvl),
        dueDay: it.nextReview ? dayIndex(new Date(Number(it.nextReview))) : td + 1,
        lastDay: td, needReview: lvl === 1, attempts: 1
      };
    });
    return migrated;
  }
  const g4 = readJSON(K.LEGACY.G4);
  if (g4 && typeof g4 === 'object') {
    Object.entries(g4).forEach(([id, v]) => {
      if (v === 'known') migrated.records[id] = { bucket: 4, dueDay: td + 14, lastDay: td, needReview: false, attempts: 1 };
      else if (v === 'review') migrated.records[id] = { bucket: 1, dueDay: td, lastDay: td, needReview: true, attempts: 1 };
    });
  }
  return migrated;
}

let state = loadState();
function saveState() {
  try { localStorage.setItem(CONFIG.STORAGE.STATE, JSON.stringify(state)); } catch (e) { /* storage full / private mode */ }
}

/* ==================== SPACED REPETITION ==================== */
function getRec(id) {
  return state.records[id] || { bucket: 0, dueDay: null, lastDay: null, needReview: false, attempts: 0, partMarks: {} };
}

function statusOf(id) {
  const r = getRec(id);
  if (!r.bucket && !r.needReview) return 'new';
  if (r.needReview) return 'review';
  if (r.bucket >= CONFIG.BUCKET_MASTERED) return 'mastered';
  if (r.bucket >= CONFIG.BUCKET_ALMOST) return 'almost';
  return 'learning';
}

function masteredDays() {
  const d = Number(state.masteredDays);
  const { masteredDaysMin: min, masteredDaysMax: max } = CONFIG.LIMITS;
  return Number.isFinite(d) && d >= min ? Math.min(max, Math.round(d)) : CONFIG.DEFAULTS.masteredDays;
}

function intervalFor(bucket) {
  const b = Math.min(CONFIG.MAX_BUCKET, Math.max(1, Number(bucket) || 1));
  return b === CONFIG.BUCKET_CUSTOM_INTERVAL ? masteredDays() : CONFIG.INTERVALS[b];
}

/** Next bucket for a rating: 0 = didn't know, 1 = partially, 2 = knew it. */
function nextBucket(bucket, quality) {
  const b = bucket || 0;
  if (quality === 0) return Math.max(1, (b || 1) - 1);
  if (quality === 1) return b >= 4 ? 3 : b === 0 ? 1 : b;
  return b === 0 ? 2 : Math.min(CONFIG.MAX_BUCKET, b + 1);
}

function previewDays(id, quality) {
  return quality === 0 ? 1 : intervalFor(nextBucket(getRec(id).bucket, quality));
}

function logActivity() {
  state.log[todayKey()] = (state.log[todayKey()] || 0) + 1;
}

function applyRating(id, quality) {
  const prev = getRec(id);
  const td = dayIndex();
  const bucket = nextBucket(prev.bucket, quality);
  const days = quality === 0 ? 1 : intervalFor(bucket);
  const partMarks = { ...(prev.partMarks || {}) };
  if (quality === 2 && bucket >= 4) {
    Object.keys(partMarks).forEach((k) => { if (partMarks[k] === 'review') partMarks[k] = 'known'; });
  }
  state.records[id] = {
    bucket, dueDay: td + days, lastDay: td, needReview: quality === 0,
    attempts: (prev.attempts || 0) + 1, partMarks
  };
  logActivity();
  saveState();
  return days;
}

function dueIds() {
  const td = dayIndex();
  return ALL.filter((m) => {
    const r = getRec(m.id);
    return (r.bucket > 0 || r.needReview) && r.dueDay !== null && r.dueDay <= td;
  }).sort((a, b) => getRec(a.id).dueDay - getRec(b.id).dueDay).map((m) => m.id);
}
const reviewIds = () => ALL.filter((m) => statusOf(m.id) === 'review').map((m) => m.id);

function countStatuses(ids) {
  const c = { new: 0, review: 0, learning: 0, almost: 0, mastered: 0 };
  ids.forEach((id) => { c[statusOf(id)]++; });
  return c;
}

function streak() {
  let idx = dayIndex();
  const has = (i) => (state.log[dateKey(dayIndexToDate(i))] || 0) > 0;
  if (!has(idx)) idx--;
  let n = 0;
  while (has(idx)) { n++; idx--; }
  return n;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Split text into words with their first Hebrew letter (niqqud removed) and trailing punctuation. */
function tokenize(text) {
  const out = [];
  text.trim().split(/\s+/).forEach((raw) => {
    const m = raw.match(/([,.:;?!־—]+)$/);
    const punct = m ? m[1] : '';
    const word = punct ? raw.slice(0, -punct.length) : raw;
    if (!word && punct && out.length) { out[out.length - 1].punct += ' ' + punct; return; }
    const letter = word.replace(/[\u0591-\u05C7]/g, '').match(/[\u05D0-\u05EA]/);
    out.push({ word, punct, initial: letter ? letter[0] : (word[0] || '') });
  });
  return out;
}

/* ==================== UI STATE ==================== */
const ui = {
  view: 'home',
  study: {
    source: 'chapter',   // 'chapter' | 'due' | 'review'
    ch: state.last?.ch || '1',
    ids: [],
    idx: 0,
    mode: 'memorize',    // 'memorize' | 'read'
    openParts: new Set(),
    openPartHints: new Set(),
    peeked: new Set(),
    hint: false
  },
  quiz: { queue: [], idx: 0, revealed: false, hint: 0, stats: { good: 0, hard: 0, again: 0, failed: [] }, done: false, count: CONFIG.OPTIONS.quizDefaultCount }
};

function resetCard() {
  ui.study.openParts.clear();
  ui.study.openPartHints.clear();
  ui.study.peeked.clear();
  ui.study.hint = false;
}

function setView(v) {
  ui.view = v;
  if (v === 'study' && !ui.study.ids.length) openChapter(ui.study.ch, 0, false);
  render();
  window.scrollTo(0, 0);
}

function openChapter(ch, idx = 0, go = true) {
  const st = ui.study;
  st.source = 'chapter';
  st.ch = MISHNAYOT_DATA[ch] ? ch : '1';
  st.ids = chapterIds(st.ch);
  st.idx = Math.max(0, Math.min(Number(idx) || 0, st.ids.length - 1));
  resetCard();
  if (go) setView('study');
}

function startSession(source, ids) {
  if (!ids.length) { toast(source === 'due' ? S.toast.noDue : S.toast.noReview); return; }
  const st = ui.study;
  st.source = source;
  st.ids = ids;
  st.idx = 0;
  resetCard();
  setView('study');
}

function continueLast() {
  const m = BY_ID[state.last?.id] || ALL[0];
  openChapter(m.ch, chapterIds(m.ch).indexOf(m.id));
}

function stepStudy(delta) {
  const st = ui.study;
  const next = st.idx + delta;
  if (next < 0 || next >= st.ids.length) return;
  st.idx = next;
  resetCard();
  render();
  window.scrollTo(0, 0);
}

function rateStudy(quality) {
  const st = ui.study;
  const id = st.ids[st.idx];
  if (!id) return;
  toast(S.toast.saved(formatWhen(applyRating(id, quality))));
  if (st.idx < st.ids.length - 1) {
    stepStudy(1);
  } else if (st.source !== 'chapter') {
    toast(S.study.sessionDone);
    openChapter(BY_ID[id].ch, chapterIds(BY_ID[id].ch).indexOf(id), false);
    setView('home');
  } else {
    render();
  }
}

function toggleWord(pIdx, wIdx) {
  const st = ui.study;
  const key = `${pIdx}:${wIdx}`;
  if (st.openParts.has(pIdx)) {
    // Clicking a word in an open part hides just that word again
    st.openParts.delete(pIdx);
    const m = BY_ID[st.ids[st.idx]];
    tokenize(partsOf(m)[pIdx]).forEach((_, k) => { if (k !== wIdx) st.peeked.add(`${pIdx}:${k}`); });
  } else if (st.peeked.has(key)) {
    st.peeked.delete(key);
  } else {
    st.peeked.add(key);
  }
  render();
}

function togglePart(pIdx) {
  const open = ui.study.openParts;
  open.has(pIdx) ? open.delete(pIdx) : open.add(pIdx);
  render();
}

function toggleAll() {
  const st = ui.study;
  const n = partsOf(BY_ID[st.ids[st.idx]]).length;
  if (st.openParts.size === n) st.openParts.clear();
  else for (let i = 0; i < n; i++) st.openParts.add(i);
  st.peeked.clear();
  render();
}

/* ---------- Quiz ---------- */
function startQuiz(ids) {
  const clean = ids.filter((id) => BY_ID[id]);
  if (!clean.length) { toast(S.quiz.pickOne); return; }
  Object.assign(ui.quiz, { queue: shuffle(clean), idx: 0, revealed: false, hint: 0, stats: { good: 0, hard: 0, again: 0, failed: [] }, done: false });
  render();
  window.scrollTo(0, 0);
}

function answerQuiz(quality) {
  const q = ui.quiz;
  const id = q.queue[q.idx];
  toast(S.toast.saved(formatWhen(applyRating(id, quality))));
  if (quality === 0) { q.stats.again++; q.stats.failed.push(id); }
  else if (quality === 1) q.stats.hard++;
  else q.stats.good++;
  if (q.idx < q.queue.length - 1) Object.assign(q, { idx: q.idx + 1, revealed: false, hint: 0 });
  else q.done = true;
  render();
  window.scrollTo(0, 0);
}

function endQuiz() {
  ui.quiz.queue = [];
  ui.quiz.done = false;
  render();
}

/* ---------- Settings ---------- */
function applyFont() {
  document.documentElement.style.setProperty('--fs', state.font || 1);
}
function changeFont(dir) {
  const { fontMin, fontMax, fontStep } = CONFIG.LIMITS;
  state.font = Math.min(fontMax, Math.max(fontMin, +((state.font || 1) + dir * fontStep).toFixed(2)));
  applyFont();
  saveState();
}
function isDark() { return document.body.classList.contains('dark'); }
function syncThemeUI() {
  const btn = $('themeBtn');
  if (btn) btn.innerHTML = icon(isDark() ? 'sun' : 'moon');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--header-bg').trim();
}
function toggleDark() {
  document.body.classList.toggle('dark');
  try { localStorage.setItem(CONFIG.STORAGE.DARK, isDark() ? '1' : '0'); } catch (e) { /* ignore */ }
  syncThemeUI();
  if (ui.view === 'progress') render();
}

function exportBackup() {
  const payload = JSON.stringify({ app: CONFIG.BACKUP.app, version: CONFIG.BACKUP.version, exportedAt: new Date().toISOString(), state }, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${CONFIG.BACKUP.filePrefix}${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(S.toast.backupSaved);
}

function importBackup(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(String(r.result));
      const incoming = parsed.state || parsed;
      if (!incoming || typeof incoming.records !== 'object') throw new Error('invalid');
      if (!confirm(S.confirm.restore)) return;
      state = { ...defaultState(), ...incoming, records: incoming.records || {}, log: incoming.log || {} };
      saveState();
      applyFont();
      render();
      toast(S.toast.backupRestored);
    } catch (e) {
      toast(S.toast.backupInvalid);
    }
  };
  r.readAsText(file);
}

function resetProgress() {
  if (!confirm(S.confirm.reset)) return;
  state = { ...defaultState(), font: state.font || 1, masteredDays: masteredDays() };
  saveState();
  render();
  toast(S.toast.resetDone);
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), CONFIG.UI.toastMs);
}

/* ==================== RENDER HELPERS ==================== */
const SVG_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/>',
  study: '<path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v16a2 2 0 0 0-2-2H4.5A2.5 2.5 0 0 1 2 16.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v16a2 2 0 0 1 2-2h5.5a2.5 2.5 0 0 0 2.5-2.5z"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  progress: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/>',
  hint: '<path d="M9 18h6m-5 3h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2v.3h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  flame: '<path d="M12 2c.5 3.5-2 5.5-2 8.5a3.5 3.5 0 0 0 7 0c0-2-1-3.5-2-5 2.5 1.5 4 4 4 7a7 7 0 1 1-14 0c0-3.5 2.5-6.5 7-10.5z"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'
};
function icon(name) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_PATHS[name] || ''}</svg>`;
}

function progressBar(ids) {
  const c = countStatuses(ids);
  const n = ids.length || 1;
  const seg = (k) => `<i class="bar-${k}" style="width:${(c[k] / n) * 100}%"></i>`;
  return `<div class="bar">${seg('mastered')}${seg('almost')}${seg('learning')}${seg('review')}</div>`;
}

function mishnaNum(m) { return m.hebNum || toHebNumeral(m.num); }

/* ==================== VIEWS ==================== */
function render() {
  const navItems = ['home', 'study', 'quiz', 'progress'];
  $('bottomNav').innerHTML = navItems.map((k) =>
    `<button type="button" class="${ui.view === k ? 'active' : ''}" data-action="view" data-v="${k}" ${ui.view === k ? 'aria-current="page"' : ''}>
      <span class="nav-ico">${icon(k)}</span><span>${S.nav[k]}</span>
    </button>`).join('');

  const views = { home: renderHome, study: renderStudy, quiz: renderQuiz, progress: renderProgress };
  $('app').innerHTML = (views[ui.view] || renderHome)();
}

function renderHome() {
  const H = S.home;
  const last = BY_ID[state.last?.id] || ALL[0];
  const due = dueIds().length;
  const review = reviewIds().length;
  const today = state.log[todayKey()] || 0;
  const goal = state.goal || CONFIG.DEFAULTS.goal;

  const statTile = (action, count, title, cls) => `
    <button type="button" class="tile ${cls}${count ? '' : ' empty'}" data-action="${action}">
      <span class="tile-num">${count}</span>
      <span class="tile-title">${title}</span>
      <span class="tile-sub">${count ? H.startNow : H.nothing}</span>
    </button>`;

  return `
    <section class="card hero">
      <div class="eyebrow">${H.continueEyebrow}</div>
      <div class="hero-title">${last.title}</div>
      <button type="button" class="btn primary big" data-action="continue">${H.continueBtn} ←</button>
    </section>

    <div class="tiles">
      ${statTile('startDue', due, H.dueTitle, 'tile-due')}
      ${statTile('startReview', review, H.reviewTitle, 'tile-review')}
    </div>

    <section class="card">
      <div class="row-between"><strong class="inline-ico">${icon('quiz')}${H.goal(today, goal)}</strong><span class="streak-pill">${icon('flame')}${H.streak(streak())}</span></div>
      <div class="bar"><i class="bar-mastered" style="width:${Math.min(100, (today / goal) * 100)}%"></i></div>
    </section>

    <section class="card">
      <h2>${H.chapters}</h2>
      <div class="ch-list">
        ${CHAPTERS.map((ch) => {
          const ids = chapterIds(ch);
          return `<button type="button" class="ch-row" data-action="openChapter" data-ch="${ch}">
            <span class="row-between"><strong>${CHAPTER_NAMES[ch]}</strong><span class="muted small">${H.masteredOf(countStatuses(ids).mastered, ids.length)}</span></span>
            ${progressBar(ids)}
          </button>`;
        }).join('')}
      </div>
    </section>`;
}

function renderStudy() {
  const st = ui.study;
  const T = S.study;
  if (!st.ids.length) openChapter(st.ch, 0, false);
  const m = BY_ID[st.ids[st.idx]] || ALL[0];

  if (st.source === 'chapter' && state.last?.id !== m.id) {
    state.last = { ch: m.ch, id: m.id };
    saveState();
  }

  const rec = getRec(m.id);
  const sk = statusOf(m.id);
  const parts = partsOf(m);
  const multi = parts.length > 1;
  const reading = st.mode === 'read';
  const allOpen = st.openParts.size === parts.length;

  let schedule = T.notPracticed;
  if (rec.bucket > 0 && rec.dueDay !== null) {
    const diff = rec.dueDay - dayIndex();
    schedule = diff <= 0 ? T.dueNow : T.nextReview(formatWhen(diff));
  }

  const pHints = Array.isArray(m.partHints) ? m.partHints : [];
  const partsHtml = parts.map((text, p) => {
    const open = reading || st.openParts.has(p);
    const pHintText = pHints[p] || '';
    const pHintOpen = st.openPartHints.has(p);
    const head = multi ? `
      <div class="part-head">
        <span class="part-tag">${T.part(toHebNumeral(p + 1), toHebNumeral(parts.length))}</span>
        <span class="part-actions">
          ${pHintText ? `<button type="button" class="link-btn part-hint-btn${pHintOpen ? ' active' : ''}" data-action="togglePartHint" data-p="${p}">${icon('hint')}<span>${T.partHint}</span></button>` : ''}
          ${reading ? '' : `<button type="button" class="link-btn" data-action="togglePart" data-p="${p}">${open ? T.hidePart : T.showPart}</button>`}
        </span>
      </div>` : '';
    const hintHtml = (multi && pHintText && pHintOpen) ? `<div class="part-hint">${pHintText}</div>` : '';

    if (reading) return `<div class="part open">${head}${hintHtml}<p class="mishna-text">${text}</p></div>`;

    const words = tokenize(text).map((tok, w) => {
      const show = open || st.peeked.has(`${p}:${w}`);
      return `<button type="button" class="w${show && !open ? ' peek' : ''}${show ? ' shown' : ''}" data-action="word" data-p="${p}" data-w="${w}" aria-label="${show ? tok.word : T.hiddenWord}">${show ? tok.word : tok.initial}</button>${tok.punct ? `<span class="punct">${tok.punct}</span>` : ''}`;
    }).join(' ');
    return `<div class="part${open ? ' open' : ''}">${head}${hintHtml}<div class="words">${words}</div></div>`;
  }).join('');

  const sessionBar = st.source === 'chapter'
    ? `<div class="chips">${CHAPTERS.map((ch) => `<button type="button" class="chip${ch === st.ch ? ' on' : ''}" data-action="openChapter" data-ch="${ch}">${CHAPTER_NAMES[ch]}</button>`).join('')}</div>`
    : `<div class="session-bar st-${st.source === 'due' ? 'learning' : 'review'}">
        <strong>${st.source === 'due' ? T.sessionDue : T.sessionReview}</strong>
        <span>${T.position(st.idx + 1, st.ids.length)}</span>
        <button type="button" class="link-btn" data-action="openChapter" data-ch="${m.ch}" data-idx="${chapterIds(m.ch).indexOf(m.id)}">${T.exitSession} ✕</button>
      </div>`;

  const rateBtn = (q, cls, label) =>
    `<button type="button" class="btn ${cls}" data-action="rate" data-q="${q}"><span>${label}</span><small>${formatWhen(previewDays(m.id, q))}</small></button>`;

  return `
    ${sessionBar}

    <article class="card mishna-card">
      <div class="mishna-head">
        <button type="button" class="arrow" data-action="step" data-d="-1" ${st.idx <= 0 ? 'disabled' : ''} aria-label="${T.prev}">→</button>
        <div class="mishna-title">
          <h2>${m.title}</h2>
          <span class="pill st-${sk}">${S.status[sk]}</span>
        </div>
        <button type="button" class="arrow" data-action="step" data-d="1" ${st.idx >= st.ids.length - 1 ? 'disabled' : ''} aria-label="${T.next}">←</button>
      </div>
      <div class="muted small center">${T.position(toHebNumeral(st.idx + 1), toHebNumeral(st.ids.length))} · ${schedule}</div>

      <div class="segmented" role="group">
        <button type="button" class="${reading ? 'on' : ''}" data-action="mode" data-mode="read">${T.modeRead}</button>
        <button type="button" class="${reading ? '' : 'on'}" data-action="mode" data-mode="memorize">${T.modeMemorize}</button>
      </div>

      <div class="parts">${partsHtml}</div>
      ${reading ? '' : `<div class="muted small center">${T.tip}</div>`}
      ${st.hint ? `<div class="hint">${m.hint}</div>` : ''}

      <div class="row">
        <button type="button" class="btn soft btn-ico" data-action="hint">${icon('hint')}<span>${T.hint}</span></button>
        ${reading ? '' : `<button type="button" class="btn soft btn-ico" data-action="toggleAll">${icon('eye')}<span>${allOpen ? T.hideAll : T.showAll}</span></button>`}
      </div>
    </article>

    <section class="card">
      <div class="label">${T.rateTitle}</div>
      <div class="row">
        ${rateBtn(0, 'bad', T.rateAgain)}
        ${rateBtn(1, 'gold', T.rateHard)}
        ${rateBtn(2, 'ok', T.rateGood)}
      </div>
    </section>

    <section class="card">
      <div class="label">${T.map}</div>
      <div class="map">
        ${st.ids.map((id, i) => `<button type="button" class="dot st-${statusOf(id)}${i === st.idx ? ' cur' : ''}" data-action="jump" data-i="${i}" title="${BY_ID[id].title}">${mishnaNum(BY_ID[id])}</button>`).join('')}
      </div>
    </section>`;
}

function renderQuiz() {
  const q = ui.quiz;
  const Q = S.quiz;

  if (!q.queue.length) {
    return `
      <section class="card">
        <h2>${Q.title}</h2>
        <p class="muted">${Q.intro}</p>
        <div class="stack">
          <button type="button" class="btn primary" data-action="quizDue">${Q.due(dueIds().length)}</button>
          <button type="button" class="btn gold" data-action="quizReview">${Q.review(reviewIds().length)}</button>
          <div class="row">
            <select data-change="quizCount" aria-label="${Q.random}">
              ${CONFIG.OPTIONS.quizCounts.map((n) => `<option value="${n}" ${n === q.count ? 'selected' : ''}>${Q.countOption(n)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-ico" data-action="quizRandom">${icon('shuffle')}<span>${Q.random}</span></button>
          </div>
          <select data-change="quizChapter">
            <option value="">${Q.chapterPlaceholder}</option>
            ${CHAPTERS.map((c) => `<option value="${c}">${CHAPTER_NAMES[c]}</option>`).join('')}
          </select>
        </div>
      </section>`;
  }

  if (q.done) {
    const s = q.stats;
    return `
      <section class="card center">
        <h2>${Q.doneTitle(q.queue.length)}</h2>
        <div class="kpis">
          <div class="kpi st-mastered"><strong>${s.good}</strong><span>${Q.good}</span></div>
          <div class="kpi st-learning"><strong>${s.hard}</strong><span>${Q.hard}</span></div>
          <div class="kpi st-review"><strong>${s.again}</strong><span>${Q.again}</span></div>
        </div>
        <div class="stack">
          ${s.failed.length ? `<button type="button" class="btn bad" data-action="drillFailed">${Q.drillFailed(s.failed.length)}</button>` : ''}
          <button type="button" class="btn primary" data-action="quizEnd">${Q.newRound}</button>
        </div>
      </section>`;
  }

  const m = BY_ID[q.queue[q.idx]];
  const parts = partsOf(m);
  const pHints = Array.isArray(m.partHints) && m.partHints.length === parts.length ? m.partHints : [];
  const maxHints = pHints.length > 1 ? 2 : 1;
  const rateBtn = (qv, cls, label) =>
    `<button type="button" class="btn ${cls}" data-action="answer" data-q="${qv}"><span>${label}</span><small>${formatWhen(previewDays(m.id, qv))}</small></button>`;

  return `
    <section class="card">
      <div class="row-between">
        <span class="muted">${Q.question(toHebNumeral(q.idx + 1), toHebNumeral(q.queue.length))}</span>
        <button type="button" class="link-btn" data-action="quizEnd">${Q.end} ✕</button>
      </div>
      <h2 class="center quiz-title">${m.title}</h2>
      ${!q.revealed ? `
        <p class="muted center">${Q.sayIt}</p>
        ${q.hint >= 1 ? `<div class="hint">${Q.topic(m.hint)}</div>` : ''}
        ${q.hint >= 2 && pHints.length > 1 ? `<div class="hint"><div class="hint-title">${Q.partTopics}</div><ul class="hint-list">${pHints.map((h, i) => `<li><strong>${toHebNumeral(i + 1)}:</strong> ${h}</li>`).join('')}</ul></div>` : ''}
        <div class="row">
          <button type="button" class="btn soft btn-ico" data-action="quizHint" ${q.hint >= maxHints ? 'disabled' : ''}>${icon('hint')}<span>${Q.hintBtn(q.hint, maxHints)}</span></button>
          <button type="button" class="btn primary btn-ico" data-action="quizReveal">${icon('eye')}<span>${Q.show}</span></button>
        </div>
      ` : `
        <div class="parts">${parts.map((p) => `<div class="part open"><p class="mishna-text">${p}</p></div>`).join('')}</div>
        <div class="label">${Q.howWell}</div>
        <div class="row">${rateBtn(0, 'bad', Q.again)}${rateBtn(1, 'gold', Q.hard)}${rateBtn(2, 'ok', Q.good)}</div>
      `}
    </section>`;
}

function renderProgress() {
  const P = S.progress;
  const allIds = ALL.map((m) => m.id);
  const c = countStatuses(allIds);
  const td = dayIndex();
  const days = [...Array(CONFIG.UI.chartDays).keys()].reverse().map((off) => {
    const d = dayIndexToDate(td - off);
    return { label: S.hebDays[d.getDay()], val: state.log[dateKey(d)] || 0 };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.val));

  return `
    <section class="card">
      <h2>${P.title}</h2>
      <div class="kpis">
        <div class="kpi st-mastered"><strong>${c.mastered}</strong><span>${P.mastered}</span></div>
        <div class="kpi st-almost"><strong>${c.almost + c.learning}</strong><span>${P.inProgress}</span></div>
        <button type="button" class="kpi st-review" data-action="startReview"><strong>${c.review}</strong><span>${P.review}</span></button>
      </div>
      ${progressBar(allIds)}
      <div class="legend">
        ${['mastered', 'almost', 'learning', 'review', 'new'].map((k) => `<span class="lg lg-${k}">${S.status[k]} (${c[k]})</span>`).join('')}
      </div>
    </section>

    <section class="card">
      <h2>${P.week}</h2>
      <div class="chart">
        ${days.map((d) => `<div class="chart-col"><i style="height:${Math.round((d.val / maxDay) * CONFIG.UI.chartBarMaxPx)}px"></i><span>${d.label}</span><small>${d.val}</small></div>`).join('')}
      </div>
    </section>

    <section class="card">
      <h2>${P.chapters}</h2>
      <div class="ch-list">
        ${CHAPTERS.map((ch) => {
          const ids = chapterIds(ch);
          const mc = countStatuses(ids).mastered;
          return `<button type="button" class="ch-row" data-action="openChapter" data-ch="${ch}">
            <span class="row-between"><strong>${CHAPTER_NAMES[ch]}</strong><span class="muted small">${mc} / ${ids.length} (${Math.round((mc / ids.length) * 100)}%)</span></span>
            ${progressBar(ids)}
          </button>`;
        }).join('')}
      </div>
    </section>

    <section class="card settings">
      <h2>${P.settings}</h2>
      <label class="row-between"><span>${P.goal}</span>
        <select data-change="goal">${CONFIG.OPTIONS.goals.map((n) => `<option value="${n}" ${n === state.goal ? 'selected' : ''}>${P.goalOption(n)}</option>`).join('')}</select>
      </label>
      <label class="row-between"><span>${P.masteredDays}</span>
        <select data-change="masteredDays">${CONFIG.OPTIONS.masteredDays.map((n) => `<option value="${n}" ${n === masteredDays() ? 'selected' : ''}>${P.masteredOption(n)}</option>`).join('')}</select>
      </label>
      <div class="row-between"><span>${P.fontSize}</span>
        <span class="row tight">
          <button type="button" class="icon-btn" data-action="font" data-d="-1" aria-label="${P.fontSmaller}">א-</button>
          <button type="button" class="icon-btn" data-action="font" data-d="1" aria-label="${P.fontBigger}">א+</button>
        </span>
      </div>
      <div class="row-between"><span>${P.darkMode}</span>
        <button type="button" class="switch${isDark() ? ' on' : ''}" data-action="dark" role="switch" aria-checked="${isDark()}" aria-label="${P.darkMode}"><i></i></button>
      </div>
      <div class="row">
        <button type="button" class="btn" data-action="export">${P.exportBtn}</button>
        <button type="button" class="btn" data-action="import">${P.importBtn}</button>
      </div>
      <button type="button" class="btn bad-outline" data-action="reset">${P.resetBtn}</button>
    </section>`;
}

/* ==================== EVENTS (delegation) ==================== */
const ACTIONS = {
  view: (d) => setView(d.v),
  continue: () => continueLast(),
  startDue: () => startSession('due', dueIds()),
  startReview: () => startSession('review', reviewIds()),
  openChapter: (d) => openChapter(d.ch, d.idx || 0),
  step: (d) => stepStudy(Number(d.d)),
  jump: (d) => { ui.study.idx = Number(d.i); resetCard(); render(); },
  mode: (d) => { ui.study.mode = d.mode; resetCard(); render(); },
  word: (d) => toggleWord(Number(d.p), Number(d.w)),
  togglePart: (d) => togglePart(Number(d.p)),
  togglePartHint: (d) => { const p = Number(d.p); const s = ui.study.openPartHints; s.has(p) ? s.delete(p) : s.add(p); render(); },
  toggleAll: () => toggleAll(),
  hint: () => { ui.study.hint = !ui.study.hint; render(); },
  rate: (d) => rateStudy(Number(d.q)),
  quizDue: () => startQuiz(dueIds()),
  quizReview: () => startQuiz(reviewIds()),
  quizRandom: () => startQuiz(shuffle(ALL.map((m) => m.id)).slice(0, ui.quiz.count)),
  quizHint: () => { ui.quiz.hint++; render(); },
  quizReveal: () => { ui.quiz.revealed = true; render(); },
  answer: (d) => answerQuiz(Number(d.q)),
  quizEnd: () => endQuiz(),
  drillFailed: () => { const ids = [...ui.quiz.stats.failed]; endQuiz(); startSession('review', ids); },
  font: (d) => changeFont(Number(d.d)),
  dark: () => toggleDark(),
  export: () => exportBackup(),
  import: () => $('importFile').click(),
  reset: () => resetProgress()
};

const CHANGES = {
  quizCount: (v) => { ui.quiz.count = Number(v); },
  quizChapter: (v) => { if (v) startQuiz(chapterIds(v)); },
  goal: (v) => { state.goal = Number(v); saveState(); toast(S.toast.goalUpdated); },
  masteredDays: (v) => { state.masteredDays = Number(v); saveState(); toast(S.toast.masteredUpdated(v)); }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el.dataset);
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el.value);
});

$('importFile').addEventListener('change', (e) => {
  importBackup(e.target.files[0]);
  e.target.value = '';
});

/* Swipe left/right on the study card to move between mishnayot */
let touchX = 0, touchY = 0;
$('app').addEventListener('touchstart', (e) => {
  touchX = e.changedTouches[0].screenX;
  touchY = e.changedTouches[0].screenY;
}, { passive: true });
$('app').addEventListener('touchend', (e) => {
  if (ui.view !== 'study' || e.target.closest('.chips')) return;
  const dx = e.changedTouches[0].screenX - touchX;
  const dy = e.changedTouches[0].screenY - touchY;
  if (Math.abs(dx) > CONFIG.UI.swipeMinPx && Math.abs(dx) > Math.abs(dy) * 1.5) stepStudy(dx > 0 ? 1 : -1);
}, { passive: true });

/* Keyboard arrows on desktop (RTL: left = next) */
document.addEventListener('keydown', (e) => {
  if (ui.view !== 'study' || e.target.closest('input, select, textarea')) return;
  if (e.key === 'ArrowLeft') stepStudy(1);
  else if (e.key === 'ArrowRight') stepStudy(-1);
});

/* ==================== INIT ==================== */
function init() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = S[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', S[el.dataset.i18nLabel]); });
  $('bottomNav').setAttribute('aria-label', S.nav.mainNav);

  applyFont();
  const darkPref = localStorage.getItem(CONFIG.STORAGE.DARK);
  if (darkPref === '1' || (darkPref === null && window.matchMedia?.('(prefers-color-scheme: dark)').matches)) {
    document.body.classList.add('dark');
  }
  syncThemeUI();

  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
  navigator.storage?.persist?.().catch(() => {});
}

init();
