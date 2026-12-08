/* All Hebrew UI text. Edit wording here — no need to touch app.js. */
'use strict';

const STRINGS = Object.freeze({
  appTitle: 'שינון מסכת אבות בע"פ',
  darkMode: 'מצב לילה',

  nav: Object.freeze({
    home: 'ראשי',
    study: 'לימוד',
    quiz: 'מבחן',
    progress: 'התקדמות',
    mainNav: 'ניווט ראשי'
  }),

  status: Object.freeze({
    new: 'טרם נלמד',
    review: 'דורש חיזוק',
    learning: 'בתהליך',
    almost: 'כמעט יודע',
    mastered: 'יודע היטב'
  }),

  hebDays: Object.freeze(['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']),

  when: Object.freeze({
    today: 'היום',
    tomorrow: 'מחר',
    days: (n) => `בעוד ${n} ימים`,
    week: 'בעוד שבוע',
    weeks: (n) => `בעוד ${n} שבועות`,
    monthPlus: 'בעוד חודש+'
  }),

  home: Object.freeze({
    continueEyebrow: 'המשך מהמקום האחרון',
    continueBtn: 'המשך ללמוד',
    dueTitle: 'חזרות להיום',
    reviewTitle: 'דורש חיזוק',
    startNow: 'התחל ←',
    nothing: 'אין כרגע ✓',
    goal: (done, goal) => `יעד יומי: ${done} מתוך ${goal}`,
    streak: (n) => `🔥 ${n} ימים ברצף`,
    chapters: 'לימוד לפי פרקים',
    masteredOf: (m, t) => `${m} / ${t} יודע היטב`
  }),

  study: Object.freeze({
    modeRead: '📖 קריאה',
    modeMemorize: '🧠 שינון',
    prev: 'הקודמת',
    next: 'הבאה',
    position: (i, n) => `${i} מתוך ${n}`,
    notPracticed: 'טרם תורגלה',
    dueNow: '⏰ הגיע זמן החזרה',
    nextReview: (when) => `חזרה הבאה: ${when}`,
    part: (i, n) => `חלק ${i} מתוך ${n}`,
    showPart: 'הצג',
    hidePart: 'הסתר',
    showAll: 'הצג את כל המשנה',
    hideAll: 'הסתר שוב',
    hint: '💡 רמז',
    tip: 'לחיצה על אות חושפת את המילה',
    hiddenWord: 'מילה מוסתרת',
    rateTitle: 'כמה ידעת בעל פה?',
    rateAgain: 'לא ידעתי',
    rateHard: 'חלקית',
    rateGood: 'ידעתי ✓',
    map: 'מפת הפרק',
    sessionDue: 'חזרות להיום',
    sessionReview: 'חיזוק',
    exitSession: 'יציאה',
    sessionDone: 'כל הכבוד! סיימת את הסבב 🎉'
  }),

  quiz: Object.freeze({
    title: '🎯 בחן את עצמי',
    intro: 'אמור את המשנה בעל פה, אחר כך הצג אותה ובדוק את עצמך.',
    due: (n) => `⏰ חזרות להיום (${n})`,
    review: (n) => `↻ דורש חיזוק (${n})`,
    random: 'סבב אקראי',
    countOption: (n) => `${n} משניות`,
    chapterPlaceholder: '📚 מבחן על פרק שלם…',
    question: (i, n) => `${i} מתוך ${n}`,
    end: 'סיום',
    sayIt: 'אמור את המשנה בעל פה ואז הצג אותה',
    hintBtn: (step, max) => `💡 רמז (${step}/${max})`,
    topic: (t) => `נושא: ${t}`,
    openings: (t) => `פתיחות: ${t}`,
    show: '👁️ הצג את המשנה',
    howWell: 'איך הצלחת?',
    doneTitle: (n) => `סיימת סבב של ${n} משניות`,
    good: 'ידעתי',
    hard: 'חלקית',
    again: 'לא ידעתי',
    drillFailed: (n) => `↻ חזק עכשיו את מה שלא ידעת (${n})`,
    newRound: 'סבב חדש',
    pickOne: 'אין משניות במסלול הזה כרגע'
  }),

  progress: Object.freeze({
    title: '📊 ההתקדמות שלי',
    mastered: 'יודע היטב',
    inProgress: 'בתהליך',
    review: 'דורש חיזוק ←',
    week: 'פעילות בשבוע האחרון',
    chapters: 'לפי פרקים',
    settings: '⚙️ הגדרות וגיבוי',
    goal: 'יעד יומי',
    goalOption: (n) => `${n} משניות`,
    masteredDays: 'חזרה על "יודע היטב"',
    masteredOption: (n) => `כל ${n} ימים`,
    fontSize: 'גודל טקסט',
    fontSmaller: 'הקטן טקסט',
    fontBigger: 'הגדל טקסט',
    darkMode: 'מצב לילה',
    exportBtn: '💾 שמור גיבוי',
    importBtn: '📂 שחזר מגיבוי',
    resetBtn: '🗑️ איפוס התקדמות'
  }),

  toast: Object.freeze({
    saved: (when) => `נשמר! חזרה הבאה ${when}`,
    noDue: 'אין חזרות ממתינות להיום 👍',
    noReview: 'אין משניות שדורשות חיזוק 👍',
    goalUpdated: 'היעד היומי עודכן',
    masteredUpdated: (n) => `חזרה על "יודע היטב" — כל ${n} ימים`,
    backupSaved: 'קובץ הגיבוי נשמר',
    backupRestored: 'הגיבוי שוחזר בהצלחה',
    backupInvalid: 'קובץ הגיבוי אינו תקין',
    resetDone: 'ההתקדמות אופסה'
  }),

  confirm: Object.freeze({
    restore: 'לשחזר מקובץ הגיבוי? ההתקדמות הנוכחית תוחלף.',
    reset: 'למחוק את כל ההתקדמות במכשיר זה? מומלץ לשמור גיבוי קודם.'
  })
});
