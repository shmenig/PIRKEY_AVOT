/* App configuration — every tunable value lives here. */
'use strict';

const CONFIG = Object.freeze({
  APP_VERSION: '8.0.0',

  // localStorage keys. Do NOT rename STATE/DARK, or users will lose saved progress.
  STORAGE: Object.freeze({
    STATE: 'pirkei_avot_unified_v7',
    DARK: 'avot_dark_v6',
    LEGACY: Object.freeze({
      V64: 'pirkei_avot_unified_v6_4',
      C5: 'avot_v5',
      G5: 'pirkei_avot_srs_v5',
      G4: 'pirkei_avot_progress_v4'
    })
  }),

  // Spaced repetition: days until next review, by bucket (0 = new … 6 = top level).
  INTERVALS: Object.freeze([0, 1, 3, 7, 14, 30, 60]),
  MAX_BUCKET: 6,
  BUCKET_ALMOST: 3,          // bucket >= 3  -> "כמעט יודע"
  BUCKET_MASTERED: 5,        // bucket >= 5  -> "יודע היטב"
  BUCKET_CUSTOM_INTERVAL: 5, // this bucket ("יודע היטב") uses the user's "masteredDays" setting

  DEFAULTS: Object.freeze({
    goal: 5,
    masteredDays: 30,
    font: 1,
    last: Object.freeze({ ch: '1', id: '1-1' })
  }),

  LIMITS: Object.freeze({
    fontMin: 0.85,
    fontMax: 1.45,
    fontStep: 0.1,
    masteredDaysMin: 1,
    masteredDaysMax: 60
  }),

  OPTIONS: Object.freeze({
    goals: Object.freeze([3, 5, 8, 10, 15]),
    masteredDays: Object.freeze([7, 14, 21, 30, 45, 60]),
    quizCounts: Object.freeze([5, 10, 15, 20]),
    quizDefaultCount: 10
  }),

  UI: Object.freeze({
    toastMs: 2500,
    swipeMinPx: 68,
    chartBarMaxPx: 56,
    chartDays: 7
  }),

  BACKUP: Object.freeze({
    app: 'pirkei-avot',
    version: 7,
    filePrefix: 'pirkei-avot-backup-'
  })
});
