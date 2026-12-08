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
