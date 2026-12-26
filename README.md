# 🌸 Bloom & Grow – My Daily Planner

A cute, pastel, **fully offline** productivity app (PWA): daily tasks with marks out of 100, weekly planner,
monthly calendar, streaks & consistency, GitHub-style heatmap, 8 interactive Chart.js graphs, habit tracker,
study timetable, daily / weekly / monthly reports (PDF + CSV), reminders, backup & restore, light/dark mode and
custom themes. No server, no account, no paid API. All data stays on your device (IndexedDB).

## Run it (pick one)

1. **Quickest:** double-click `index.html`. Everything works and saves, but "install as app" and the
   offline cache need a web address (options 2 or 3).
2. **On your computer:** open a terminal in this folder and run `python -m http.server 8000`, then open
   <http://localhost:8000>. (localhost counts as secure, so install + offline work.)
3. **Free hosting (best for your phone):** drag this whole folder onto <https://app.netlify.com/drop>
   (or use GitHub Pages). Open the link in Chrome on Android → menu → **Install app**.

### Install
* **Android (Chrome):** open the hosted link → ⋮ menu → *Install app* / *Add to Home screen*.
* **Windows (Chrome / Edge):** open the link → click the install icon in the address bar (or Settings → *Install app*).
* The app also shows an **Install** button (top bar / Settings) when the browser allows it.
* After the first visit the app opens with no internet at all.

## Where things are
| Screen | What you can do |
|---|---|
| Home | greeting, 10 live statistics, today's ring, quick add, habits today |
| Tasks | add / edit / delete, priority, 10 categories, start time + deadline, notes, repeat daily/weekly, reminder, marks, daily performance summary |
| Week | week number + date range, 7 clickable days, previous / next week, weekly analytics |
| Calendar | full month, colours (productive / partial / missed / rest / future), choose available days, mark any date as rest, monthly consistency |
| Consistency | current + longest streak, weekly / monthly / yearly consistency, 12-month heatmap, history |
| Analytics | 8 graphs, filters (7 / 30 / 90 days, 6 months, 1 year, custom range) |
| Habits | 8 default habits, custom habits, daily or weekly goal, streaks, history graphs |
| Study | subjects, timetable blocks + breaks, timer, planned vs actual |
| Reports | daily, weekly, monthly; **Export PDF** (print → *Save as PDF*) and **Export CSV** |
| Settings | name, picture, app name / tagline / logo, themes, week start, rest days, targets, scoring, reminders, backup / restore, sample data |

## How the numbers are calculated
* **Daily marks (out of 100):** by default each task's weight is shared out of 100 – `earned = weight of done tasks ÷ weight of all tasks × 100`.
  Default weights: High 20, Medium 10, Low 5 (or type your own marks on a task). Switch to "Add task marks (max 100)" in Settings if you prefer to give tasks marks that add up.
* **Grades:** 90–100 Excellent · 75–89 Very Good · 50–74 Good · below 50 Needs Improvement (all editable).
* **Day status:** Productive = reached your daily target (default 75) · Partial = reached 40 · Missed = past available day below that (or nothing planned) ·
  Rest = weekly rest day or a date you marked · Future days are **never** counted as missed.
* **Consistency = productive days ÷ available days × 100.** Available days exclude rest days, days before you started tracking, and future days;
  today only counts once it is productive.
* **Streak:** productive days in a row; rest days are skipped; today never breaks the streak while it is still open.
* Days before your first use are "not tracked" (set a different start in Settings → *Count days from*).

## Good to know
* **Reminders** are shown while the app is open or running in the background (a browser cannot promise alerts when an app is fully closed). Allow notifications in Settings.
* **Export PDF** uses your browser's print window → choose *Save as PDF*.
* Back up regularly: Settings → *Export backup* (JSON). Clearing browser data deletes the app's data.
* An uploaded logo changes the app header and opening screen, but the installed home-screen icon stays the flower.
* If you edit the files and re-host, change `VERSION` in `sw.js` so phones fetch the new files.
* `Load sample data` fills the app with 75 days of example history so you can see graphs; `Remove sample data` deletes only that sample.

## Files
`index.html` · `css/style.css` · `js/` (util, engine = all calculations, db, store, ui, pages/*, notify, app) · `sw.js` (offline cache) ·
`manifest.webmanifest` · `icons/` · `fonts/` (Nunito, OFL) · `js/vendor/chart.umd.js` (Chart.js 4.4.1, MIT) · `dev/engine.test.js` (17 calculation tests: `node dev/engine.test.js`).
