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
  return { records: {}, log: {}, goal: d.goal, last: { ...d.last }, font: d.font, masteredDays: d.masteredDays, quizLevel: 'medium' };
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
  if (!K.LEGACY) return base;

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

/**
 * 4-level rating -> next bucket (5 consecutive successes reach mastered):
 * 0 = לא ידעתי   (reset to 1 + needReview)
 * 1 = צריך חיזוק (step down 1 + needReview)
 * 2 = חלקית      (keep / gentle cap at 3, no needReview)
 * 3 = יודע היטב  (+1 step: 0->1->2->3->4->5 mastered ->6)
 */
function nextBucket(bucket, quality) {
  const b = bucket || 0;
  if (quality === 0) return 1;
  if (quality === 1) return Math.max(1, (b || 1) - 1);
  if (quality === 2) return b >= 4 ? 3 : b === 0 ? 1 : b;
  return Math.min(CONFIG.MAX_BUCKET, b + 1);
}

function previewDays(id, quality) {
  return quality <= 1 ? 1 : intervalFor(nextBucket(getRec(id).bucket, quality));
}

function logActivity() {
  state.log[todayKey()] = (state.log[todayKey()] || 0) + 1;
}

function applyRating(id, quality) {
  const prev = getRec(id);
  const td = dayIndex();
  const bucket = nextBucket(prev.bucket, quality);
  const needReview = quality <= 1;
  const days = needReview ? 1 : intervalFor(bucket);
  const partMarks = { ...(prev.partMarks || {}) };
  if (quality === 3 && bucket >= 4) {
    Object.keys(partMarks).forEach((k) => { if (partMarks[k] === 'review') partMarks[k] = 'known'; });
  }
  state.records[id] = {
    bucket, dueDay: td + days, lastDay: td, needReview,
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
const masteredIds = () => ALL.filter((m) => statusOf(m.id) === 'mastered').map((m) => m.id);
const inProgressIds = () => ALL.filter((m) => { const s = statusOf(m.id); return s === 'learning' || s === 'almost'; }).map((m) => m.id);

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
  guideOpen: false,
  progressBucket: null, // null | 'mastered' | 'inProgress' | 'review'
  updateReady: false,
  swReg: null,
  installPrompt: null,
  study: {
    source: 'chapter',   // 'chapter' | 'due' | 'review'
    ch: state.last?.ch || '1',
    chPickerOpen: false,
    ids: [],
    idx: 0,
    mode: 'memorize',    // 'memorize' | 'read'
    openParts: new Set(),
    openPartHints: new Set(),
    peeked: new Set(),
    hint: false
  },
  quiz: {
    level: state.quizLevel || 'medium',     // 'easy' | 'medium' | 'hard'
    queue: [],
    idx: 0,
    revealed: false,
    openParts: new Set(),
    peeked: new Set(),
    peekCount: 0,
    hint: 0,
    stats: { good: 0, partial: 0, review: 0, failed: [], results: [] },
    done: false,
    count: CONFIG.OPTIONS.quizDefaultCount
  }
};

function resetCard() {
  ui.study.openParts.clear();
  ui.study.openPartHints.clear();
  ui.study.peeked.clear();
  ui.study.hint = false;
}

function resetQuizCard() {
  ui.quiz.revealed = false;
  ui.quiz.openParts.clear();
  ui.quiz.peeked.clear();
  ui.quiz.peekCount = 0;
  ui.quiz.hint = 0;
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
  st.chPickerOpen = false;
  st.ids = chapterIds(st.ch);
  st.idx = Math.max(0, Math.min(Number(idx) || 0, st.ids.length - 1));
  resetCard();
  if (go) setView('study');
}

function openMishna(id) {
  const m = BY_ID[id];
  if (!m) return;
  openChapter(m.ch, chapterIds(m.ch).indexOf(m.id));
}

function startSession(source, ids) {
  if (!ids.length) { toast(source === 'due' ? S.toast.noDue : S.toast.noReview); return; }
  const st = ui.study;
  st.source = source;
  st.mode = 'memorize';
  st.ids = ids;
  st.idx = 0;
  resetCard();
  setView('study');
}

function openReviewPicker() {
  if (!reviewIds().length) { toast(S.toast.noReview); return; }
  ui.progressBucket = 'review';
  setView('progress');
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
  const days = applyRating(id, quality);
  if (st.idx < st.ids.length - 1) {
    toast(S.toast.saved(formatWhen(days)));
    stepStudy(1);
  } else if (st.source !== 'chapter') {
    toast(quality <= 1 ? S.study.sessionDoneReview : S.study.sessionDone);
    openChapter(BY_ID[id].ch, chapterIds(BY_ID[id].ch).indexOf(id), false);
    setView('home');
  } else {
    toast(S.study.chapterDone(CHAPTER_NAMES[st.ch] || ''));
    render();
  }
}

function toggleWord(pIdx, wIdx) {
  const st = ui.study;
  const key = `${pIdx}:${wIdx}`;
  if (st.openParts.has(pIdx)) {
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
  ui.quiz.queue = shuffle(clean);
  ui.quiz.idx = 0;
  ui.quiz.done = false;
  ui.quiz.stats = { good: 0, partial: 0, review: 0, failed: [], results: [] };
  resetQuizCard();
  render();
  window.scrollTo(0, 0);
}

function quizToggleWord(pIdx, wIdx) {
  const q = ui.quiz;
  const key = `${pIdx}:${wIdx}`;
  if (q.peeked.has(key)) {
    q.peeked.delete(key);
  } else {
    q.peeked.add(key);
    q.peekCount++;
  }
  render();
}

function quizTogglePart(pIdx) {
  const q = ui.quiz;
  if (q.openParts.has(pIdx)) {
    q.openParts.delete(pIdx);
  } else {
    q.openParts.add(pIdx);
    q.peekCount++;
  }
  const n = partsOf(BY_ID[q.queue[q.idx]]).length;
  if (q.openParts.size === n) q.revealed = true;
  render();
}

function quizRevealNextPart() {
  const q = ui.quiz;
  const n = partsOf(BY_ID[q.queue[q.idx]]).length;
  for (let i = 0; i < n; i++) {
    if (!q.openParts.has(i)) {
      q.openParts.add(i);
      q.peekCount++;
      break;
    }
  }
  if (q.openParts.size === n) q.revealed = true;
  render();
}

function answerQuiz(quality) {
  const q = ui.quiz;
  const id = q.queue[q.idx];
  toast(S.toast.saved(formatWhen(applyRating(id, quality))));
  const s = q.stats;
  s.results.push({ id, quality });
  if (quality <= 1) { s.review++; if (!s.failed.includes(id)) s.failed.push(id); }
  else if (quality === 2) s.partial++;
  else s.good++;

  if (q.idx < q.queue.length - 1) {
    q.idx++;
    resetQuizCard();
  } else {
    q.done = true;
  }
  render();
  window.scrollTo(0, 0);
}

function endQuiz() {
  ui.quiz.queue = [];
  ui.quiz.done = false;
  resetQuizCard();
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
  render();
}
function isDark() { return document.body.classList.contains('dark'); }
function syncThemeUI() {
  const btn = $('themeBtn');
  if (btn) {
    btn.innerHTML = icon(isDark() ? 'sun' : 'moon');
    btn.setAttribute('aria-label', isDark() ? S.lightMode : S.darkMode);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bg').trim();
}
function toggleDark() {
  document.body.classList.toggle('dark');
  try { localStorage.setItem(CONFIG.STORAGE.DARK, isDark() ? '1' : '0'); } catch (e) { /* ignore */ }
  syncThemeUI();
  if (ui.view === 'progress') render();
}

function exportBackup() {
  const filename = `${CONFIG.BACKUP.filePrefix}${todayKey()}.json`;
  const payload = JSON.stringify({ app: CONFIG.BACKUP.app, version: CONFIG.BACKUP.version, exportedAt: new Date().toISOString(), state }, null, 2);
  if (window.AndroidBridge?.exportBackup) {
    window.AndroidBridge.exportBackup(filename, payload);
    return;
  }
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(S.toast.backupSaved);
}

function importBackupText(rawText) {
  try {
    const parsed = JSON.parse(String(rawText));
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
}

function importBackup(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => importBackupText(r.result);
  r.readAsText(file);
}

window.onAndroidBackupExported = (ok) => toast(ok ? S.toast.backupSaved : S.toast.backupInvalid);
window.onAndroidBackupImport = (text) => { if (text) importBackupText(text); else toast(S.toast.backupInvalid); };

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
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor"/>'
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

function levelLabel(id) {
  const r = getRec(id);
  const cur = Math.min(CONFIG.BUCKET_MASTERED, r.bucket || 0);
  return S.study.levelOf(cur, CONFIG.BUCKET_MASTERED);
}

function previewSub(id, q) {
  const when = formatWhen(previewDays(id, q));
  if (q === 3) {
    const nxt = nextBucket(getRec(id).bucket, 3);
    if (nxt <= CONFIG.BUCKET_MASTERED) return `${nxt}/${CONFIG.BUCKET_MASTERED} · ${when}`;
  }
  return when;
}

function renderRatingButtons(id, action) {
  const R = S.rating;
  const btn = (q, cls, label) =>
    `<button type="button" class="btn ${cls}" data-action="${action}" data-q="${q}"><span>${label}</span><small>${previewSub(id, q)}</small></button>`;
  return `
    <div class="rating-grid">
      ${btn(0, 'bad', R.fail)}
      ${btn(1, 'review-soft', R.review)}
      ${btn(2, 'gold', R.partial)}
      ${btn(3, 'ok', R.good)}
    </div>`;
}

function renderGuideModal() {
  if (!ui.guideOpen) return '';
  const G = S.guide;
  return `
    <div class="modal-backdrop" data-action="closeGuide" role="dialog" aria-modal="true" aria-label="${G.title}">
      <div class="modal-card" data-stop="1">
        <div class="row-between">
          <h2>${G.title}</h2>
          <button type="button" class="link-btn" data-action="closeGuide">✕</button>
        </div>
        <p class="guide-lead">${G.masteredRule(CONFIG.BUCKET_MASTERED)}</p>
        <div class="label">${G.stepsTitle}</div>
        <ul class="guide-list">
          ${G.steps.map((st) => `<li><span class="pill st-${st.status}">${S.status[st.status]}</span><span>${st.text}</span></li>`).join('')}
        </ul>
        <div class="label">${G.buttonsTitle}</div>
        <ul class="guide-plain">
          ${G.buttons.map((b) => `<li>${b}</li>`).join('')}
        </ul>
        <button type="button" class="btn primary big" data-action="closeGuide">${G.close}</button>
      </div>
    </div>`;
}

/* ==================== VIEWS ==================== */
function render() {
  const navItems = ['home', 'study', 'quiz', 'progress'];
  $('bottomNav').innerHTML = navItems.map((k) =>
    `<button type="button" class="${ui.view === k ? 'active' : ''}" data-action="view" data-v="${k}" ${ui.view === k ? 'aria-current="page"' : ''}>
      <span class="nav-ico">${icon(k)}</span><span>${S.nav[k]}</span>
    </button>`).join('');

  const views = { home: renderHome, study: renderStudy, quiz: renderQuiz, progress: renderProgress };
  const app = $('app');
  app.classList.toggle('has-rate-dock', ui.view === 'study');
  document.body.classList.toggle('has-rate-dock', ui.view === 'study');
  app.innerHTML = (views[ui.view] || renderHome)() + renderGuideModal();
}

function renderHome() {
  const H = S.home;
  const last = BY_ID[state.last?.id] || ALL[0];
  const due = dueIds().length;
  const review = reviewIds().length;
  const today = state.log[todayKey()] || 0;
  const goal = state.goal || CONFIG.DEFAULTS.goal;

  const iosBanner = (isIosBrowser() && !state.iosBannerDismissed)
    ? `<section class="card ios-banner">
        <div class="row-between">
          <strong>${S.progress.iosTitle}</strong>
          <button type="button" class="link-btn" data-action="dismissIos" aria-label="${S.progress.closeList}">✕</button>
        </div>
        <p class="muted small" style="margin:4px 0 0;">${S.progress.iosSteps}</p>
      </section>` : '';

  return `
    ${iosBanner}
    <section class="card hero">
      <div class="eyebrow">${H.continueEyebrow}</div>
      <div class="hero-title">${last.title}</div>
      <button type="button" class="btn primary big" data-action="continue">${H.continueBtn} ←</button>
    </section>

    <div class="tiles">
      <button type="button" class="tile tile-due${due ? '' : ' empty'}" data-action="startDue">
        <span class="tile-num">${due}</span>
        <span class="tile-title">${H.dueTitle}</span>
        <span class="tile-sub">${due ? H.startNow : H.nothing}</span>
      </button>
      <button type="button" class="tile tile-review${review ? '' : ' empty'}" data-action="openReviewPicker">
        <span class="tile-num">${review}</span>
        <span class="tile-title">${H.reviewTitle}</span>
        <span class="tile-sub">${review ? H.chooseFromList : H.nothing}</span>
      </button>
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
    ? `<div class="chapter-bar">
        <button type="button" class="ch-toggle-btn${st.chPickerOpen ? ' open' : ''}" data-action="toggleChPicker" aria-expanded="${st.chPickerOpen}">
          <span>${CHAPTER_NAMES[st.ch]}</span><span class="caret">▾</span>
        </button>
        <span class="muted small">${T.position(toHebNumeral(st.idx + 1), toHebNumeral(st.ids.length))} · ${schedule}</span>
      </div>
      ${st.chPickerOpen ? `<div class="chips">${CHAPTERS.map((ch) => `<button type="button" class="chip${ch === st.ch ? ' on' : ''}" data-action="openChapter" data-ch="${ch}">${CHAPTER_NAMES[ch]}</button>`).join('')}</div>` : ''}`
    : `<div class="session-bar st-${st.source === 'due' ? 'learning' : 'review'}">
        <strong>${st.source === 'due' ? T.sessionDue : T.sessionReview}</strong>
        <span>${T.position(st.idx + 1, st.ids.length)}</span>
        <button type="button" class="link-btn" data-action="openChapter" data-ch="${m.ch}" data-idx="${chapterIds(m.ch).indexOf(m.id)}">${T.exitSession} ✕</button>
      </div>`;

  const R = S.rating;
  const dockBtn = (q, cls, label) =>
    `<button type="button" class="dock-rate ${cls}" data-action="rate" data-q="${q}"><span>${label}</span><small>${previewSub(m.id, q)}</small></button>`;

  const isSession = st.source !== 'chapter';
  const nextChIdx = CHAPTERS.indexOf(st.ch) + 1;
  const nextCh = (!isSession && st.idx === st.ids.length - 1 && nextChIdx < CHAPTERS.length) ? CHAPTERS[nextChIdx] : null;
  const dotLabel = (id) => (isSession ? `${toHebNumeral(Number(BY_ID[id].ch)).replace("'", '')}:${mishnaNum(BY_ID[id])}` : mishnaNum(BY_ID[id]));

  return `
    ${sessionBar}

    <article class="card mishna-card">
      <div class="mishna-head">
        <button type="button" class="nav-step-btn" data-action="step" data-d="-1" ${st.idx <= 0 ? 'disabled' : ''}><span>→</span><span>${T.prev}</span></button>
        <div class="mishna-title">
          <h2>${m.title}</h2>
          <div class="status-row">
            <span class="pill st-${sk}">${S.status[sk]}</span>
            <span class="level-chip">${levelLabel(m.id)}</span>
            <button type="button" class="help-btn" data-action="openGuide" aria-label="${S.guide.btn}" title="${S.guide.btn}">${icon('help')}</button>
          </div>
        </div>
        <button type="button" class="nav-step-btn" data-action="step" data-d="1" ${st.idx >= st.ids.length - 1 ? 'disabled' : ''}><span>${T.next}</span><span>←</span></button>
      </div>

      <div class="segmented" role="group">
        <button type="button" class="${reading ? 'on' : ''}" data-action="mode" data-mode="read">${T.modeRead}</button>
        <button type="button" class="${reading ? '' : 'on'}" data-action="mode" data-mode="memorize">${T.modeMemorize}</button>
      </div>

      ${reading ? '' : `<div class="study-tip">${T.tip}</div>`}

      <div class="parts">${partsHtml}</div>
      ${st.hint ? `<div class="hint">${m.hint}</div>` : ''}

      <div class="row">
        <button type="button" class="btn soft btn-ico" data-action="hint">${icon('hint')}<span>${T.hint}</span></button>
        ${reading ? '' : `<button type="button" class="btn soft btn-ico" data-action="toggleAll">${icon('eye')}<span>${allOpen ? T.hideAll : T.showAll}</span></button>`}
      </div>

      ${nextCh ? `<button type="button" class="btn primary" data-action="openChapter" data-ch="${nextCh}">${T.nextChapterBtn(CHAPTER_NAMES[nextCh])}</button>` : ''}
    </article>

    <section class="card">
      <div class="label">${isSession ? T.sessionMap : T.map}</div>
      <div class="map">
        ${st.ids.map((id, i) => `<button type="button" class="dot${isSession ? ' dot-wide' : ''} st-${statusOf(id)}${i === st.idx ? ' cur' : ''}" data-action="jump" data-i="${i}" title="${BY_ID[id].title}">${dotLabel(id)}</button>`).join('')}
      </div>
    </section>

    <div class="rating-dock" role="group" aria-label="${R.title}">
      ${dockBtn(0, 'bad', R.fail)}
      ${dockBtn(1, 'review-soft', R.reviewShort)}
      ${dockBtn(2, 'gold', R.partial)}
      ${dockBtn(3, 'ok', R.goodShort)}
    </div>`;
}

function renderQuiz() {
  const q = ui.quiz;
  const Q = S.quiz;

  if (!q.queue.length) {
    const levels = ['easy', 'medium', 'hard'];
    return `
      <section class="card">
        <h2>${Q.title}</h2>
        <p class="muted small" style="margin:0 0 12px;">${Q.intro}</p>

        <div class="label">${Q.levelLabel}</div>
        <div class="segmented" role="group">
          ${levels.map((lv) => `<button type="button" class="${q.level === lv ? 'on' : ''}" data-action="quizLevel" data-lv="${lv}">${Q.levels[lv]}</button>`).join('')}
        </div>
        <div class="muted small center" style="margin:8px 0 14px;">${Q.levelDesc[q.level]}</div>

        <div class="stack">
          <button type="button" class="btn primary" data-action="quizDue">${Q.due(dueIds().length)}</button>
          <button type="button" class="btn gold" data-action="quizReview">${Q.review(reviewIds().length)}</button>
          <div class="row">
            <select data-change="quizCount" aria-label="${Q.random}">
              ${CONFIG.OPTIONS.quizCounts.map((n) => `<option value="${n}" ${n === q.count ? 'selected' : ''}>${Q.countOption(n)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-ico" data-action="quizRandom">${icon('shuffle')}<span>${Q.random}</span></button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="label">${Q.chaptersTitle}</div>
        <div class="ch-grid">
          ${CHAPTERS.map((c) => `<button type="button" class="btn soft" data-action="quizChapterBtn" data-ch="${c}"><span>${CHAPTER_NAMES[c]}</span><small>${chapterIds(c).length} משניות</small></button>`).join('')}
        </div>
      </section>`;
  }

  if (q.done) {
    const s = q.stats;
    const qCls = (qv) => (qv <= 1 ? 'review' : qv === 2 ? 'learning' : 'mastered');
    const qLbl = (qv) => (qv === 0 ? S.rating.fail : qv === 1 ? S.rating.review : qv === 2 ? S.rating.partial : S.rating.good);
    return `
      <section class="card center">
        <h2>${Q.doneTitle(q.queue.length)}</h2>
        <div class="kpis">
          <div class="kpi st-mastered"><strong>${s.good}</strong><span>${Q.good}</span></div>
          <div class="kpi st-learning"><strong>${s.partial}</strong><span>${Q.partial}</span></div>
          <div class="kpi st-review"><strong>${s.review}</strong><span>${Q.reviewStat}</span></div>
        </div>
        <div class="stack">
          ${s.failed.length ? `<button type="button" class="btn bad" data-action="drillFailed">${Q.drillFailed(s.failed.length)}</button>` : ''}
          <button type="button" class="btn primary" data-action="quizEnd">${Q.newRound}</button>
        </div>
      </section>

      <section class="card">
        <div class="label">${Q.itemsTitle}</div>
        <div class="mishna-list">
          ${s.results.map(({ id, quality }) => `
            <button type="button" class="mishna-list-item" data-action="openMishna" data-id="${id}">
              <span><strong>${BY_ID[id].title}</strong></span>
              <span class="pill st-${qCls(quality)}">${qLbl(quality)}</span>
            </button>`).join('')}
        </div>
      </section>`;
  }

  const m = BY_ID[q.queue[q.idx]];
  const parts = partsOf(m);
  const multi = parts.length > 1;
  const pHints = Array.isArray(m.partHints) && m.partHints.length === parts.length ? m.partHints : [];
  const maxHints = pHints.length > 1 ? 2 : 1;
  const shownPartsCount = q.revealed ? parts.length : q.openParts.size;
  const peeksTxt = Q.peeksNote(q.peekCount, q.hint);

  let bodyHtml = '';
  if (q.revealed) {
    bodyHtml = `<div class="parts">${parts.map((p, i) => `
      <div class="part open">
        ${multi ? `<div class="part-head"><span class="part-tag">${S.study.part(toHebNumeral(i + 1), toHebNumeral(parts.length))}</span></div>` : ''}
        <p class="mishna-text">${p}</p>
      </div>`).join('')}</div>`;
  } else if (q.level === 'easy') {
    bodyHtml = `
      <div class="study-tip">${Q.easyTip}</div>
      <div class="parts">
        ${parts.map((text, p) => {
          const open = q.openParts.has(p);
          const head = multi ? `<div class="part-head"><span class="part-tag">${S.study.part(toHebNumeral(p + 1), toHebNumeral(parts.length))}</span><button type="button" class="link-btn" data-action="quizPart" data-p="${p}">${open ? S.study.hidePart : S.study.showPart}</button></div>` : '';
          if (open) return `<div class="part open">${head}<p class="mishna-text">${text}</p></div>`;
          const words = tokenize(text).map((tok, w) => {
            const show = q.peeked.has(`${p}:${w}`);
            return `<button type="button" class="w${show ? ' peek shown' : ''}" data-action="quizWord" data-p="${p}" data-w="${w}" aria-label="${show ? tok.word : S.study.hiddenWord}">${show ? tok.word : tok.initial}</button>${tok.punct ? `<span class="punct">${tok.punct}</span>` : ''}`;
          }).join(' ');
          return `<div class="part">${head}<div class="words">${words}</div></div>`;
        }).join('')}
      </div>`;
  } else if (q.level === 'medium') {
    bodyHtml = `
      <div class="study-tip">${Q.mediumTip}</div>
      <div class="parts">
        ${parts.map((text, p) => {
          const open = q.openParts.has(p);
          const opening = tokenize(text).slice(0, 2).map((t) => t.word + (t.punct || '')).join(' ');
          const head = `<div class="part-head">
            <span class="part-tag">${multi ? S.study.part(toHebNumeral(p + 1), toHebNumeral(parts.length)) : m.title}</span>
            <button type="button" class="link-btn" data-action="quizPart" data-p="${p}">${open ? S.study.hidePart : S.study.showPart}</button>
          </div>`;
          return `<div class="part${open ? ' open' : ''}">${head}${open ? `<p class="mishna-text">${text}</p>` : `<p class="mishna-text opening-preview">${opening} <span class="muted">…</span></p>`}</div>`;
        }).join('')}
      </div>`;
  } else {
    bodyHtml = `
      <p class="muted center" style="margin:4px 0 8px;">${Q.sayIt}</p>
      ${shownPartsCount > 0 ? `<div class="parts">${parts.map((text, p) => q.openParts.has(p) ? `<div class="part open">${multi ? `<div class="part-head"><span class="part-tag">${S.study.part(toHebNumeral(p + 1), toHebNumeral(parts.length))}</span></div>` : ''}<p class="mishna-text">${text}</p></div>` : '').join('')}</div>` : ''}`;
  }

  return `
    <section class="card mishna-card">
      <div class="row-between">
        <span class="muted small">${Q.question(toHebNumeral(q.idx + 1), toHebNumeral(q.queue.length))} · <strong>${Q.levels[q.level]}</strong></span>
        <button type="button" class="link-btn" data-action="quizEnd">${Q.end} ✕</button>
      </div>
      <h2 class="center quiz-title">${m.title}</h2>

      ${bodyHtml}

      ${!q.revealed && q.hint >= 1 ? `<div class="hint">${Q.topic(m.hint)}</div>` : ''}
      ${!q.revealed && q.hint >= 2 && pHints.length > 1 ? `<div class="hint"><div class="hint-title">${Q.partTopics}</div><ul class="hint-list">${pHints.map((h, i) => `<li><strong>${toHebNumeral(i + 1)}:</strong> ${h}</li>`).join('')}</ul></div>` : ''}
      ${peeksTxt ? `<div class="muted small center">${peeksTxt}</div>` : ''}

      ${!q.revealed ? `
        <div class="stack">
          <div class="row">
            <button type="button" class="btn soft btn-ico" data-action="quizHint" ${q.hint >= maxHints ? 'disabled' : ''}>${icon('hint')}<span>${Q.hintBtn(q.hint, maxHints)}</span></button>
            ${multi && shownPartsCount < parts.length ? `<button type="button" class="btn soft" data-action="quizNextPart">${Q.revealNextPart(shownPartsCount + 1, parts.length)}</button>` : ''}
          </div>
          <button type="button" class="btn primary btn-ico" data-action="quizReveal">${icon('eye')}<span>${Q.showAll}</span></button>
        </div>
      ` : `
        <div class="label">${Q.howWell}</div>
        ${renderRatingButtons(m.id, 'answer')}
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

  const bucketIds = ui.progressBucket === 'mastered' ? masteredIds()
    : ui.progressBucket === 'inProgress' ? inProgressIds()
    : ui.progressBucket === 'review' ? reviewIds() : [];

  return `
    <section class="card">
      <div class="row-between" style="margin-bottom:10px;">
        <h2 style="margin:0;">${P.title}</h2>
        <button type="button" class="link-btn inline-ico" data-action="openGuide">${icon('help')}<span>${S.guide.btn}</span></button>
      </div>
      <div class="kpis">
        <button type="button" class="kpi st-mastered${ui.progressBucket === 'mastered' ? ' selected' : ''}" data-action="toggleBucket" data-b="mastered"><strong>${c.mastered}</strong><span>${P.mastered}</span></button>
        <button type="button" class="kpi st-almost${ui.progressBucket === 'inProgress' ? ' selected' : ''}" data-action="toggleBucket" data-b="inProgress"><strong>${c.almost + c.learning}</strong><span>${P.inProgress}</span></button>
        <button type="button" class="kpi st-review${ui.progressBucket === 'review' ? ' selected' : ''}" data-action="toggleBucket" data-b="review"><strong>${c.review}</strong><span>${P.review}</span></button>
      </div>
      <div class="muted small center" style="margin-bottom:8px;">${P.tapHint}</div>

      ${ui.progressBucket ? `
        <div class="bucket-panel">
          <div class="row-between" style="margin-bottom:8px;">
            <strong>${P.listTitles[ui.progressBucket]} (${bucketIds.length})</strong>
            <button type="button" class="link-btn" data-action="toggleBucket" data-b="${ui.progressBucket}">${P.closeList} ✕</button>
          </div>
          ${bucketIds.length ? `
            <div class="mishna-list">
              ${bucketIds.map((id) => `
                <button type="button" class="mishna-list-item" data-action="openMishna" data-id="${id}">
                  <span class="mishna-list-main"><strong>${BY_ID[id].title}</strong><small class="muted">${levelLabel(id)}</small></span>
                  <span class="link-text">${P.practiceBtn}</span>
                </button>`).join('')}
            </div>
          ` : `<p class="muted small" style="margin:4px 0 0;">${P.listEmpty}</p>`}
        </div>
      ` : ''}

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
          <button type="button" class="icon-btn" data-action="font" data-d="-1" ${(state.font || 1) <= CONFIG.LIMITS.fontMin ? 'disabled' : ''} aria-label="${P.fontSmaller}">א-</button>
          <button type="button" class="icon-btn" data-action="font" data-d="1" ${(state.font || 1) >= CONFIG.LIMITS.fontMax ? 'disabled' : ''} aria-label="${P.fontBigger}">א+</button>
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
    </section>

    <section class="card settings">
      <div class="row-between">
        <h2>${P.appTitle}</h2>
        <span class="level-chip">${P.versionLabel(CONFIG.APP_VERSION)}</span>
      </div>
      ${ui.updateReady ? `<button type="button" class="btn primary" data-action="applyUpdate">${P.updateReady}</button>` : ''}
      ${'serviceWorker' in navigator && location.protocol.startsWith('http') ? `<button type="button" class="btn soft" data-action="checkUpdate">${P.checkUpdateBtn}</button>` : ''}
      ${ui.installPrompt ? `<button type="button" class="btn primary" data-action="installPwa">${P.installAndroidBtn}</button>` : ''}
      ${isIosBrowser() ? `<div class="ios-box"><strong>${P.iosTitle}</strong><p class="muted small" style="margin:4px 0 0;">${P.iosSteps}</p></div>` : ''}
    </section>`;
}

/* ==================== EVENTS (delegation) ==================== */
const ACTIONS = {
  view: (d) => setView(d.v),
  continue: () => continueLast(),
  startDue: () => startSession('due', dueIds()),
  openReviewPicker: () => openReviewPicker(),
  openChapter: (d) => openChapter(d.ch, d.idx || 0),
  toggleChPicker: () => { ui.study.chPickerOpen = !ui.study.chPickerOpen; render(); },
  openMishna: (d) => openMishna(d.id),
  step: (d) => stepStudy(Number(d.d)),
  jump: (d) => { ui.study.idx = Number(d.i); resetCard(); render(); },
  mode: (d) => { ui.study.mode = d.mode; resetCard(); render(); },
  word: (d) => toggleWord(Number(d.p), Number(d.w)),
  togglePart: (d) => togglePart(Number(d.p)),
  togglePartHint: (d) => { const p = Number(d.p); const s = ui.study.openPartHints; s.has(p) ? s.delete(p) : s.add(p); render(); },
  toggleAll: () => toggleAll(),
  hint: () => { ui.study.hint = !ui.study.hint; render(); },
  rate: (d) => rateStudy(Number(d.q)),
  quizLevel: (d) => { ui.quiz.level = d.lv; state.quizLevel = d.lv; saveState(); render(); },
  quizDue: () => startQuiz(dueIds()),
  quizReview: () => startQuiz(reviewIds()),
  quizRandom: () => startQuiz(shuffle(ALL.map((m) => m.id)).slice(0, ui.quiz.count)),
  quizChapterBtn: (d) => startQuiz(chapterIds(d.ch)),
  quizWord: (d) => quizToggleWord(Number(d.p), Number(d.w)),
  quizPart: (d) => quizTogglePart(Number(d.p)),
  quizNextPart: () => quizRevealNextPart(),
  quizHint: () => { ui.quiz.hint++; render(); },
  quizReveal: () => { ui.quiz.revealed = true; render(); },
  answer: (d) => answerQuiz(Number(d.q)),
  quizEnd: () => endQuiz(),
  drillFailed: () => { const ids = [...ui.quiz.stats.failed]; endQuiz(); startSession('review', ids); },
  toggleBucket: (d) => { ui.progressBucket = ui.progressBucket === d.b ? null : d.b; render(); },
  openGuide: () => { ui.guideOpen = true; render(); },
  closeGuide: () => { ui.guideOpen = false; render(); },
  font: (d) => changeFont(Number(d.d)),
  dark: () => toggleDark(),
  export: () => exportBackup(),
  import: () => (window.AndroidBridge?.importBackup ? window.AndroidBridge.importBackup() : $('importFile').click()),
  reset: () => resetProgress(),
  dismissIos: () => { state.iosBannerDismissed = true; saveState(); render(); },
  checkUpdate: () => checkAppUpdate(),
  applyUpdate: () => applyAppUpdate(),
  installPwa: () => triggerInstallPwa()
};

function isIosBrowser() {
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
  return isIos && !standalone;
}

function checkAppUpdate() {
  if (!ui.swReg) { toast(S.progress.upToDate); return; }
  ui.swReg.update().then(() => {
    if (ui.swReg.waiting) { ui.updateReady = true; render(); }
    else toast(S.progress.upToDate);
  }).catch(() => toast(S.progress.upToDate));
}

function applyAppUpdate() {
  if (ui.swReg?.waiting) {
    ui.swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
  } else {
    location.reload();
  }
}

function triggerInstallPwa() {
  if (!ui.installPrompt) return;
  ui.installPrompt.prompt();
  ui.installPrompt.userChoice.finally(() => { ui.installPrompt = null; render(); });
}

const CHANGES = {
  quizCount: (v) => { ui.quiz.count = Number(v); },
  goal: (v) => { state.goal = Number(v); saveState(); toast(S.toast.goalUpdated); },
  masteredDays: (v) => { state.masteredDays = Number(v); saveState(); toast(S.toast.masteredUpdated(v)); }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  if (el.classList.contains('modal-backdrop') && e.target !== el) return;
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
  if (ui.view !== 'study' || ui.guideOpen || e.target.closest('.chips')) return;
  const dx = e.changedTouches[0].screenX - touchX;
  const dy = e.changedTouches[0].screenY - touchY;
  if (Math.abs(dx) > CONFIG.UI.swipeMinPx && Math.abs(dx) > Math.abs(dy) * 1.5) stepStudy(dx > 0 ? 1 : -1);
}, { passive: true });

/* Keyboard arrows on desktop (RTL: left = next) + Escape closes guide */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.guideOpen) { ui.guideOpen = false; render(); return; }
  if (ui.view !== 'study' || ui.guideOpen || e.target.closest('input, select, textarea')) return;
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

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ui.installPrompt = e;
    if (ui.view === 'progress') render();
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        ui.swReg = reg;
        if (reg.waiting) { ui.updateReady = true; render(); }
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              ui.updateReady = true;
              render();
              toast(S.progress.updateReady);
            }
          });
        });
      }).catch(() => {});
    });
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) { refreshing = true; location.reload(); }
    });
  }
  navigator.storage?.persist?.().catch(() => {});
}

init();
