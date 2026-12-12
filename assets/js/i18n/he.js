/* All Hebrew UI text. Edit wording here — no need to touch app.js. */
'use strict';

const STRINGS = Object.freeze({
  appTitle: 'שינון מסכת אבות בע"פ',
  darkMode: 'מצב לילה',
  lightMode: 'מצב יום',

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
    review: 'חיזוק',
    reviewShort: 'חיזוק',
    partial: 'חלקית',
    good: 'יודע ✓',
    goodShort: 'יודע ✓'
  }),

  guide: Object.freeze({
    btn: 'איך זה עובד?',
    title: 'איך נקבעת דרגת השליטה?',
    close: 'הבנתי',
    masteredRule: (n) => `משנה הופכת ל"יודע היטב ✓" אחרי ${n} הצלחות מצטברות על "יודע ✓", כל עוד היא לא מסומנת כ"דורש חיזוק".`,
    stepsTitle: 'איך מתקדמים ל־5/5?',
    steps: Object.freeze([
      { status: 'review', text: 'דורש חיזוק — סומן "לא ידעתי" או "חיזוק" (חזרה מחר).' },
      { status: 'learning', text: 'בתהליך — 1 עד 2 הצלחות (חזרה כל 1–3 ימים).' },
      { status: 'almost', text: 'כמעט יודע — 3 עד 4 הצלחות (חזרה כל 7–14 ימים).' },
      { status: 'mastered', text: 'יודע היטב ✓ — 5 הצלחות ומעלה (חזרה לפי ההגדרה שלך).' }
    ]),
    buttonsTitle: 'מה עושה כל כפתור דירוג?',
    buttons: Object.freeze([
      'לא ידעתי — מאפס לדרגה 1 ומעביר ל"דורש חיזוק".',
      'חיזוק — מוריד דרגה אחת ומעביר ל"דורש חיזוק" (בלי לאפס הכול).',
      'חלקית — שומר על הקצב הנוכחי בלי להכניס ל"דורש חיזוק".',
      'יודע ✓ — מעלה שלב אחד (1/5 → 2/5 → ... → 5/5 יודע היטב ✓).'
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
    streak: (n) => (n === 1 ? 'יום אחד ברצף' : `${n} ימים ברצף`),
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
    sessionMap: 'מפת הסבב',
    nextChapterBtn: (name) => `ל${name} ←`,
    chapterDone: (name) => `כל הכבוד! סיימת את ${name}`,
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
      easy: 'קל',
      medium: 'בינוני',
      hard: 'קשה'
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
    sayIt: 'אמור את המשנה בעל פה, ואז הצג אותה כדי לבדוק ולדרג',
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
    resetBtn: 'איפוס התקדמות',
    appTitle: 'אפליקציה ועדכונים',
    versionLabel: (v) => `גרסה ${v}`,
    checkUpdateBtn: 'בדוק עדכון גרסה',
    updateReady: 'יש גרסה חדשה — לחץ לעדכון (בלי לאבד נתונים)',
    updateBtn: 'עדכן עכשיו',
    upToDate: 'אתה על הגרסה העדכנית ביותר ✓',
    installAndroidBtn: 'התקן כאפליקציה במכשיר',
    iosTitle: 'התקנה באייפון (אופליין):',
    iosSteps: 'ב־Safari לחץ על כפתור השיתוף ⬆️ בתחתית המסך ← "הוסף למסך הבית".'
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
