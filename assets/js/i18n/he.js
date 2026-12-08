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
    mastered: 'יודע היטב ✓'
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

  rating: Object.freeze({
    title: 'כמה ידעת בעל פה?',
    fail: 'לא ידעתי',
    review: 'צריך חיזוק',
    reviewShort: 'חיזוק',
    partial: 'חלקית',
    good: 'יודע היטב ✓',
    goodShort: 'יודע ✓'
  }),

  guide: Object.freeze({
    btn: 'איך זה עובד?',
    title: 'איך נקבעת דרגת השליטה?',
    close: 'הבנתי',
    masteredRule: (n) => `משנה הופכת ל"יודע היטב ✓" אחרי ${n} הצלחות מצטברות על "יודע היטב ✓", כל עוד היא לא מסומנת כ"דורש חיזוק".`,
    stepsTitle: 'מסלול ההתקדמות (5 שלבים):',
    steps: Object.freeze([
      { status: 'review', text: 'דורש חיזוק — סומן "לא ידעתי" או "צריך חיזוק" (חזרה מחר).' },
      { status: 'learning', text: 'בתהליך — 1 עד 2 הצלחות (חזרה כל 1–3 ימים).' },
      { status: 'almost', text: 'כמעט יודע — 3 עד 4 הצלחות (חזרה כל 7–14 ימים).' },
      { status: 'mastered', text: 'יודע היטב ✓ — 5 הצלחות ומעלה (חזרה כל 30–60 ימים).' }
    ]),
    buttonsTitle: 'מה עושה כל כפתור דירוג?',
    buttons: Object.freeze([
      'לא ידעתי — מאפס לדרגה 1 ומעביר ל"דורש חיזוק".',
      'צריך חיזוק — מוריד דרגה אחת ומעביר ל"דורש חיזוק" (בלי לאפס הכול).',
      'חלקית — שומר על הקצב הנוכחי בלי להכניס ל"דורש חיזוק".',
      'יודע היטב ✓ — מעלה שלב אחד ומקדם לכיוון 5/5.'
    ])
  }),

  home: Object.freeze({
    continueEyebrow: 'המשך מהמקום האחרון',
    continueBtn: 'המשך ללמוד',
    dueTitle: 'חזרות להיום',
    reviewTitle: 'דורש חיזוק',
    startNow: 'התחל ←',
    chooseFromList: 'בחר מהרשימה ←',
    nothing: 'אין כרגע ✓',
    goal: (done, goal) => `יעד יומי: ${done} מתוך ${goal}`,
    streak: (n) => `${n} ימים ברצף`,
    chapters: 'לימוד לפי פרקים',
    masteredOf: (m, t) => `${m} / ${t} יודע היטב`
  }),

  study: Object.freeze({
    modeRead: 'קריאה',
    modeMemorize: 'שינון',
    prev: 'הקודמת',
    next: 'הבאה',
    position: (i, n) => `${i} מתוך ${n}`,
    levelOf: (cur, max) => `${cur}/${max} הצלחות`,
    notPracticed: 'טרם תורגלה',
    dueNow: 'הגיע זמן החזרה',
    nextReview: (when) => `חזרה הבאה: ${when}`,
    part: (i, n) => `חלק ${i} מתוך ${n}`,
    showPart: 'הצג',
    hidePart: 'הסתר',
    partHint: 'נושא',
    showAll: 'הצג את כל המשנה',
    hideAll: 'הסתר שוב',
    hint: 'רמז',
    tip: 'לחיצה על אות חושפת את המילה',
    hiddenWord: 'מילה מוסתרת',
    map: 'מפת הפרק',
    sessionDue: 'חזרות להיום',
    sessionReview: 'חיזוק',
    exitSession: 'יציאה',
    sessionDone: 'כל הכבוד! סיימת את הסבב 🎉',
    sessionDoneReview: 'סיימת את הסבב · המשנה סומנה לחיזוק מחר'
  }),

  quiz: Object.freeze({
    title: 'בחן את עצמי',
    intro: 'בחר רמת בחינה ומסלול. ניתן להציץ בחלקים או במילים בזמן הבחינה ולדרג בכנות.',
    levelLabel: 'רמת בחינה:',
    levels: Object.freeze({
      easy: 'קל · ראשי תיבות',
      medium: 'בינוני · פתיחות',
      hard: 'קשה · בעל פה'
    }),
    levelDesc: Object.freeze({
      easy: 'אותיות ראשונות — לחיצה על אות חושפת מילה אחת.',
      medium: '2 מילים פותחות מכל חלק — עם חשיפה מדורגת לכל חלק.',
      hard: 'שם המשנה בלבד — עם רמז נושא מדורג.'
    }),
    due: (n) => `חזרות להיום (${n})`,
    review: (n) => `דורש חיזוק (${n})`,
    random: 'סבב אקראי',
    countOption: (n) => `${n} משניות`,
    chaptersTitle: 'מבחן לפי פרק:',
    question: (i, n) => `${i} מתוך ${n}`,
    end: 'סיום',
    sayIt: 'אמור את המשנה בעל פה, ובדוק את עצמך',
    easyTip: 'לחיצה על אות חושפת את המילה (נספר כהצצה)',
    mediumTip: 'פתיחות החלקים — לחץ "הצג" על כל חלק או חשוף בהדרגה',
    hintBtn: (step, max) => `רמז (${step}/${max})`,
    topic: (t) => `נושא: ${t}`,
    partTopics: 'נושאי החלקים:',
    revealNextPart: (i, n) => `חשוף חלק ${i} מתוך ${n}`,
    showAll: 'הצג את כל המשנה',
    peeksNote: (peeks, hints) => {
      const a = [];
      if (peeks > 0) a.push(`${peeks} הצצות`);
      if (hints > 0) a.push(`${hints} רמזים`);
      return a.length ? `שימוש בעזרה: ${a.join(' · ')}` : '';
    },
    howWell: 'איך הצלחת?',
    doneTitle: (n) => `סיימת סבב של ${n} משניות`,
    good: 'יודע היטב',
    partial: 'חלקית',
    reviewStat: 'חיזוק / לא ידעתי',
    itemsTitle: 'משניות שנבחנו (לחץ לתרגול):',
    drillFailed: (n) => `חזק עכשיו את מה שהתקשית בו (${n})`,
    newRound: 'סבב חדש',
    pickOne: 'אין משניות במסלול הזה כרגע'
  }),

  progress: Object.freeze({
    title: 'ההתקדמות שלי',
    mastered: 'יודע היטב',
    inProgress: 'בתהליך',
    review: 'דורש חיזוק',
    tapHint: 'לחץ על כל קובייה כדי לראות ולבחור משניות',
    listTitles: Object.freeze({
      mastered: 'משניות ב"יודע היטב ✓"',
      inProgress: 'משניות בתהליך למידה',
      review: 'משניות שדורשות חיזוק — בחר משנה לתרגול'
    }),
    listEmpty: 'אין כרגע משניות בקטגוריה זו.',
    practiceBtn: 'תרגל ←',
    closeList: 'סגור',
    week: 'פעילות בשבוע האחרון',
    chapters: 'לפי פרקים',
    settings: 'הגדרות וגיבוי',
    goal: 'יעד יומי',
    goalOption: (n) => `${n} משניות`,
    masteredDays: 'חזרה על "יודע היטב ✓"',
    masteredOption: (n) => `כל ${n} ימים`,
    fontSize: 'גודל טקסט',
    fontSmaller: 'הקטן טקסט',
    fontBigger: 'הגדל טקסט',
    darkMode: 'מצב לילה',
    exportBtn: 'שמור גיבוי',
    importBtn: 'שחזר מגיבוי',
    resetBtn: 'איפוס התקדמות'
  }),

  toast: Object.freeze({
    saved: (when) => `נשמר! חזרה הבאה ${when}`,
    noDue: 'אין חזרות ממתינות להיום 👍',
    noReview: 'אין משניות שדורשות חיזוק 👍',
    goalUpdated: 'היעד היומי עודכן',
    masteredUpdated: (n) => `מרווח החזרה עודכן לכל ${n} ימים`,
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
