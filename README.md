# שינון מסכת אבות בע"פ

A small offline web app (PWA) for memorizing Pirkei Avot. Static site, GitHub Pages ready.

## Structure

```
index.html                  page shell (no logic, no styles)
manifest.json               PWA install info
sw.js                       service worker (offline support)
assets/
  css/style.css             all styles + colors (CSS variables at the top)
  js/config.js              all settings: storage keys, intervals, defaults, options
  js/i18n/he.js             all Hebrew UI text
  js/data/mishnayot.js      the mishnayot (text, parts, hints) + chapter names
  js/app.js                 app logic
  icons/                    app icons
```

- Change wording → `he.js`
- Change colors → top of `style.css`
- Change intervals / defaults / dropdown options → `config.js`
- Fix a mishna's text → `mishnayot.js`

## Deploy

Copy the contents of this folder to the root of the GitHub Pages repo, commit and push.
When you add or rename files, bump `CACHE` in `sw.js`.

Saved progress lives in the browser's `localStorage` (same keys as before, so existing progress is kept).

## Does it need an API?

No. The content is fixed and small (~170 KB), progress is personal and stored on the device,
and the backup button exports a JSON file. A server/API would add hosting, cost and failure points
with no benefit for a few users. Only consider one if you later need progress synced between devices.

## Run locally

Open `index.html` directly, or serve the folder (needed for the service worker):

```
python -m http.server 8000
```

## Android APK & Google Play (AAB)

Every push to `main` automatically builds both:
- `pirkei-avot-offline.apk` — 100% offline signed Release APK (no `INTERNET` permission, supports in-place upgrades and backup/restore)
- `pirkei-avot-playstore.aab` — signed Android App Bundle (`targetSdk 35`) ready for Google Play Console

Both are published to the `latest-apk` Release.

Before publishing to **Google Play**, move signing keys to GitHub Repository Secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASS`, `KEY_ALIAS`, `KEY_PASS`) and remove `android/app/pirkei-avot-release.jks` from the repo.
