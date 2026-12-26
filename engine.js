/* engine.js – all calculations (marks, grades, statuses, streaks, consistency, analytics).
   Pure functions of the state object S, so they can be tested in Node. */
(function (root) {
  const U = (root.BG && root.BG.U) || require('./util.js');
  const E = {};

  E.CATEGORIES = [
    { name: 'Study', icon: '📚', color: '#b8a1f0' }, { name: 'Coding', icon: '💻', color: '#8fb8f5' },
    { name: 'Java', icon: '☕', color: '#f6b98f' }, { name: 'SQL', icon: '🗄️', color: '#9fd8e6' },
    { name: 'English Learning', icon: '🔤', color: '#f7b7d2' }, { name: 'Health', icon: '🍎', color: '#ffb3b3' },
    { name: 'Exercise', icon: '🏃', color: '#a9e5cf' }, { name: 'Personal', icon: '🌸', color: '#f9c6e4' },
    { name: 'Reading', icon: '📖', color: '#ffe19a' }, { name: 'Other', icon: '✨', color: '#d3cfe6' }
  ];
  E.catInfo = name => E.CATEGORIES.find(c => c.name === name) || E.CATEGORIES[9];

  E.defaults = () => ({
    appName: 'Bloom & Grow', subtitle: 'My Daily Planner', tagline: 'Small steps every day, big changes over time.',
    profileName: 'Friend', avatar: '', logo: '',
    theme: 'auto', palette: 'lavender',
    colors: { primary: '#b8a1f0', accent: '#f7b7d2', mint: '#a9e5cf', bg: '#fff8ee' },
    weekStart: 1, restDays: [0], dailyHours: 6, dailyTarget: 75, partialMin: 40, trackFrom: '',
    scoring: { mode: 'normalized', weights: { high: 20, medium: 10, low: 5 } },
    grades: { excellent: 90, veryGood: 75, good: 50 },
    notif: { enabled: false, taskStart: true, deadline: true, study: true, habit: true, daily: true, weekly: true, leadMin: 10, dailyTime: '21:00', weeklyDay: 0, weeklyTime: '20:00', habitTime: '09:00' },
    splash: true
  });

  /* ---------- basics ---------- */
  E.todayOf = S => S.today || U.today();
  E.weightOf = (S, t) => {
    const w = Number(t.weight);
    if (w > 0) return w;
    return Number(S.settings.scoring.weights[t.priority]) || 10;
  };
  E.isRest = (S, date) => {
    const o = S.overrides && S.overrides[date];
    if (o === 'rest') return true;
    if (o === 'avail') return false;
    return S.settings.restDays.includes(U.weekday(date));
  };
  E.trackingStart = S => {
    let s = S.settings.trackFrom || S.startDate || E.todayOf(S);
    if (!S.settings.trackFrom) S.tasks.forEach(t => { if (t.date && t.date < s) s = t.date; });
    return s;
  };

  /* ---------- occurrences (recurring tasks expand into one entry per day) ---------- */
  E.occurrences = (S, from, to) => {
    const key = `${S.version}|${from}|${to}`;
    S._occ = S._occ || {};
    if (S._occ.key === key) return S._occ.map;
    const map = {};
    const push = (d, t, done) => (map[d] = map[d] || []).push({ task: t, date: d, done: !!done });
    for (const t of S.tasks) {
      if (!t.recur || t.recur === 'none') {
        if (t.date >= from && t.date <= to) push(t.date, t, t.done);
      } else {
        const a = t.date > from ? t.date : from;
        const b = t.until && t.until < to ? t.until : to;
        if (a > b) continue;
        const wd = U.weekday(t.date), dd = t.doneDates || [];
        for (let d = a; d <= b; d = U.addDays(d, 1)) {
          if (t.recur === 'weekly' && U.weekday(d) !== wd) continue;
          push(d, t, dd.includes(d));
        }
      }
    }
    for (const d in map) map[d].sort((x, y) => (x.task.start || '99:99').localeCompare(y.task.start || '99:99') || x.task.title.localeCompare(y.task.title));
    S._occ.key = key; S._occ.map = map;
    return map;
  };
  E.tasksOn = (S, date) => E.occurrences(S, date, date)[date] || [];

  /* ---------- grades ---------- */
  E.grade = (S, score) => {
    if (score == null) return { key: 'none', label: 'No activities', emoji: '🌱' };
    const g = S.settings.grades;
    if (score >= g.excellent) return { key: 'excellent', label: 'Excellent', emoji: '🌟' };
    if (score >= g.veryGood) return { key: 'verygood', label: 'Very Good', emoji: '🌸' };
    if (score >= g.good) return { key: 'good', label: 'Good', emoji: '🍀' };
    return { key: 'needs', label: 'Needs Improvement', emoji: '🌧️' };
  };

  /* ---------- one day ---------- */
  E.day = (S, date, occMap) => {
    const today = E.todayOf(S);
    const occ = (occMap || E.occurrences(S, date, date))[date] || [];
    const planned = occ.length, done = occ.filter(o => o.done).length;
    let totalW = 0, earnedW = 0;
    occ.forEach(o => { const w = E.weightOf(S, o.task); totalW += w; if (o.done) earnedW += w; });
    let score = null;
    if (planned > 0) {
      score = S.settings.scoring.mode === 'absolute' ? Math.min(100, earnedW) : (totalW > 0 ? (earnedW / totalW) * 100 : 0);
      score = U.r1(score);
    }
    const rest = E.isRest(S, date);
    const isToday = date === today, future = date > today;
    const untracked = date < E.trackingStart(S) && !isToday;
    const target = S.settings.dailyTarget, partialMin = S.settings.partialMin;
    let status;
    if (rest) status = 'rest';
    else if (untracked) status = 'untracked';
    else if (future) status = planned > 0 ? 'planned' : 'future';
    else if (planned === 0) status = isToday ? 'idle' : 'missed';
    else if (score >= target) status = 'productive';
    else if (score >= partialMin) status = 'partial';
    else status = isToday ? 'inprogress' : 'missed';
    let level = 0;
    if (rest) level = 'rest';
    else if (planned > 0 && !future) level = score >= target ? 3 : score >= partialMin ? 2 : 1;
    return {
      date, planned, done, pending: planned - done, totalW, earnedW, score,
      marks: score == null ? 0 : score, remaining: score == null ? 100 : U.r1(100 - score),
      completion: U.pct(done, planned), grade: E.grade(S, score), status, level, rest, isToday, future, untracked, occ
    };
  };
  E.days = (S, from, to) => {
    const occ = E.occurrences(S, from, to);
    return U.range(from, to).map(d => E.day(S, d, occ));
  };

  /* ---------- consistency ---------- */
  E.consistency = (S, from, to) => {
    const today = E.todayOf(S);
    const r = { productive: 0, partial: 0, missed: 0, rest: 0, available: 0, plannedFuture: 0, elapsed: 0, num: 0, denom: 0, pct: 0 };
    for (const d of E.days(S, from, to)) {
      if (d.rest) { r.rest++; continue; }
      if (d.untracked) continue;
      r.available++;
      if (d.status === 'planned') r.plannedFuture++;
      if (d.status === 'productive') r.productive++;
      else if (d.status === 'partial') r.partial++;
      else if (d.status === 'missed') r.missed++;
      if (d.future) continue;
      if (d.date === today) { if (d.status === 'productive') { r.denom++; r.num++; } continue; }
      r.denom++; if (d.status === 'productive') r.num++;
    }
    r.pct = r.denom ? U.r1((r.num / r.denom) * 100) : 0;
    return r;
  };

  E.streaks = S => {
    const today = E.todayOf(S), start = E.trackingStart(S);
    let run = 0, longest = 0;
    if (start > today) return { current: 0, longest: 0 };
    for (const d of E.days(S, start, today)) {
      if (d.rest || d.untracked) continue;
      if (d.status === 'productive') { run++; if (run > longest) longest = run; }
      else if (d.date === today) { /* today is still open – don't break */ }
      else run = 0;
    }
    return { current: run, longest };
  };

  /* ---------- week ---------- */
  E.weekStats = (S, ws) => {
    const today = E.todayOf(S), we = U.addDays(ws, 6);
    const days = E.days(S, ws, we);
    const elapsed = days.filter(d => d.date <= today);
    const scored = elapsed.filter(d => d.score != null);
    const total = scored.reduce((a, d) => a + d.score, 0);
    const avg = scored.length ? total / scored.length : 0;
    let best = null, worst = null;
    scored.forEach(d => { if (!best || d.score > best.score) best = d; if (!worst || d.score < worst.score) worst = d; });
    const doneAll = days.reduce((a, d) => a + d.done, 0), plannedAll = days.reduce((a, d) => a + d.planned, 0);
    const doneEl = elapsed.reduce((a, d) => a + d.done, 0), plannedEl = elapsed.reduce((a, d) => a + d.planned, 0);
    const missed = days.filter(d => d.date < today).reduce((a, d) => a + d.pending, 0);
    return {
      ws, we, number: U.weekNumber(ws), label: U.rangeLabel(ws, we), days,
      totalMarks: U.r1(total), avgDaily: U.r1(avg), productivity: U.r1(avg),
      completed: doneAll, planned: plannedAll, missed, pendingNow: plannedAll - doneAll - missed,
      completionPct: U.pct(doneEl, plannedEl), best, worst, cons: E.consistency(S, ws, we)
    };
  };

  /* ---------- month ---------- */
  E.monthStats = (S, y, m) => {
    const from = U.monthStart(y, m), to = U.monthEnd(y, m), today = E.todayOf(S);
    const days = E.days(S, from, to);
    const cons = E.consistency(S, from, to);
    const elapsed = days.filter(d => d.date <= today);
    const marks = elapsed.reduce((a, d) => a + (d.score || 0), 0);
    const doneEl = elapsed.reduce((a, d) => a + d.done, 0), plannedEl = elapsed.reduce((a, d) => a + d.planned, 0);
    const weeks = {};
    elapsed.filter(d => d.score != null).forEach(d => { const w = U.weekStart(d.date, S.settings.weekStart); (weeks[w] = weeks[w] || []).push(d.score); });
    let bestWeek = null;
    Object.keys(weeks).sort().forEach(w => { const a = U.avg(weeks[w]); if (!bestWeek || a > bestWeek.avg) bestWeek = { ws: w, avg: U.r1(a), number: U.weekNumber(w), label: U.rangeLabel(w, U.addDays(w, 6)) }; });
    const missedMap = {};
    days.filter(d => d.date < today && !d.rest && !d.untracked).forEach(d => d.occ.filter(o => !o.done).forEach(o => {
      const k = o.task.title; missedMap[k] = missedMap[k] || { title: k, category: o.task.category, count: 0 }; missedMap[k].count++;
    }));
    const frequentlyMissed = Object.values(missedMap).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0, 5);
    return {
      y, m, from, to, label: `${U.MONTHS[m]} ${y}`, days, totalDays: days.length, cons,
      totalMarks: U.r1(marks), avgDaily: U.r1(elapsed.filter(d => d.score != null).length ? marks / elapsed.filter(d => d.score != null).length : 0),
      completionPct: U.pct(doneEl, plannedEl), doneEl, plannedEl, bestWeek, frequentlyMissed
    };
  };

  E.yearConsistency = (S, y) => E.consistency(S, `${y}-01-01`, `${y}-12-31`);

  E.suggestions = (S, scope) => {
    const out = [], c = scope.cons;
    if (!c || (c.denom === 0 && c.productive === 0)) return ['Add a few tasks and complete them to start building your consistency history. 🌱'];
    if (c.pct >= 85) out.push('Amazing consistency! Keep your routine and try raising your daily target a little.');
    else if (c.pct >= 60) out.push('Good progress. Aim for one extra productive day each week to reach the next level.');
    else out.push('Consistency is below 60%. Try planning fewer, smaller tasks so each day feels achievable.');
    if (c.missed > 0) out.push(`You missed ${c.missed} available day${c.missed > 1 ? 's' : ''}. Pick a fixed time each day for your most important task.`);
    if (c.partial > c.productive) out.push('Many days were only partly productive – finish the high-priority tasks first.');
    if (scope.frequentlyMissed && scope.frequentlyMissed[0]) out.push(`"${scope.frequentlyMissed[0].title}" is often missed. Try shortening it or moving it to your best time of day.`);
    if (scope.worst && scope.best && scope.worst.date !== scope.best.date) out.push(`${U.DAYS[U.weekday(scope.worst.date)]} was your lowest day – plan lighter tasks for it.`);
    return out;
  };

  /* ---------- range series for graphs ---------- */
  E.series = (S, from, to) => {
    const today = E.todayOf(S), start = E.trackingStart(S);
    const a = from < start ? start : from, b = to > today ? today : to;
    return a > b ? [] : E.days(S, a, b);
  };
  const group = (list, keyFn) => { const g = {}; list.forEach(d => { const k = keyFn(d); (g[k] = g[k] || []).push(d); }); return g; };
  E.weeklyBars = (S, from, to) => {
    const g = group(E.series(S, from, to).filter(d => d.score != null), d => U.weekStart(d.date, S.settings.weekStart));
    return Object.keys(g).sort().map(w => ({ label: `Wk ${U.weekNumber(w)}`, sub: U.shortDate(w), value: U.r1(U.avg(g[w].map(d => d.score))) }));
  };
  E.monthlyBars = (S, from, to) => {
    const g = group(E.series(S, from, to).filter(d => d.score != null), d => d.date.slice(0, 7));
    return Object.keys(g).sort().map(k => ({ label: `${U.MONTHS[+k.slice(5) - 1].slice(0, 3)} ${k.slice(2, 4)}`, value: U.r1(U.avg(g[k].map(d => d.score))) }));
  };
  E.yearlyBars = S => {
    const today = E.todayOf(S), start = E.trackingStart(S);
    const out = [];
    for (let y = +start.slice(0, 4); y <= +today.slice(0, 4); y++) {
      const ds = E.series(S, `${y}-01-01`, `${y}-12-31`).filter(d => d.score != null);
      out.push({ label: String(y), value: ds.length ? U.r1(U.avg(ds.map(d => d.score))) : 0, cons: E.yearConsistency(S, y).pct });
    }
    return out;
  };
  E.completionSplit = (S, from, to) => {
    const today = E.todayOf(S); let done = 0, pending = 0, missed = 0;
    E.series(S, from, to).forEach(d => { if (d.rest && !d.planned) return; done += d.done; if (d.date < today) missed += d.pending; else pending += d.pending; });
    return { done, pending, missed };
  };
  E.categoryStats = (S, from, to) => {
    const r = {}; E.CATEGORIES.forEach(c => r[c.name] = { name: c.name, planned: 0, done: 0, marks: 0 });
    E.series(S, from, to).forEach(d => d.occ.forEach(o => {
      const c = r[o.task.category] || r['Other']; c.planned++;
      if (o.done) { c.done++; c.marks += E.weightOf(S, o.task); }
    }));
    return Object.values(r).filter(c => c.planned > 0).map(c => ({ ...c, pct: U.pct(c.done, c.planned) }));
  };
  E.cumulativeMarks = (S, from, to) => {
    let sum = 0;
    return E.series(S, from, to).filter(d => d.score != null).map(d => ({ date: d.date, value: (sum = U.r1(sum + d.score)) }));
  };

  /* ---------- habits ---------- */
  E.hKey = (id, date) => id + '|' + date;
  E.habitDone = (S, id, date) => !!S.habitLogs[E.hKey(id, date)];
  E.habitStats = (S, h, from, to) => {
    const today = E.todayOf(S), created = h.created || today;
    const lo = from > created ? from : created, hi = to && to < today ? to : today;
    const res = { pct: 0, done: 0, denom: 0, streak: 0, longest: 0, doneToday: E.habitDone(S, h.id, today), weekCount: 0 };
    const ws = U.weekStart(today, S.settings.weekStart);
    for (let d = ws; d <= U.addDays(ws, 6); d = U.addDays(d, 1)) if (E.habitDone(S, h.id, d)) res.weekCount++;
    if (h.freq === 'weekly') {
      const target = Math.max(1, h.target || 1), curWs = ws;
      let w = U.weekStart(created, S.settings.weekStart), run = 0;
      for (; w <= today; w = U.addDays(w, 7)) {
        let c = 0; for (let i = 0; i < 7; i++) if (E.habitDone(S, h.id, U.addDays(w, i))) c++;
        const met = c >= target, inRange = U.addDays(w, 6) >= lo && w <= hi;
        if (met) { run++; res.longest = Math.max(res.longest, run); } else if (w !== curWs) run = 0;
        if (inRange && (met || w !== curWs)) { res.denom++; if (met) res.done++; }
      }
      res.streak = run;
    } else {
      let run = 0;
      for (let d = created; d <= today; d = U.addDays(d, 1)) {
        const dn = E.habitDone(S, h.id, d);
        if (dn) { run++; res.longest = Math.max(res.longest, run); } else if (d !== today) run = 0;
        if (d >= lo && d <= hi && (dn || d !== today)) { res.denom++; if (dn) res.done++; }
      }
      res.streak = run;
    }
    res.pct = U.pct(res.done, res.denom);
    return res;
  };
  E.habitDaily = (S, h, from, to) => U.range(from, to).map(d => ({ date: d, value: E.habitDone(S, h.id, d) ? 1 : 0 }));

  /* ---------- study ---------- */
  E.blockApplies = (b, date) => (b.date ? b.date === date : (b.days || []).includes(U.weekday(date)));
  E.blockMinutes = b => Math.max(0, (U.mins(b.end) || 0) - (U.mins(b.start) || 0));
  E.studyDay = (S, date) => {
    const by = {}; let planned = 0, actual = 0, breaks = 0;
    S.blocks.filter(b => E.blockApplies(b, date)).forEach(b => {
      const m = E.blockMinutes(b);
      if (b.type === 'break') { breaks += m; return; }
      planned += m; const k = b.subjectId || '_'; by[k] = by[k] || { planned: 0, actual: 0 }; by[k].planned += m;
    });
    S.studyLogs.filter(l => l.date === date).forEach(l => { actual += l.minutes; const k = l.subjectId || '_'; by[k] = by[k] || { planned: 0, actual: 0 }; by[k].actual += l.minutes; });
    return { date, planned, actual, breaks, by, target: Math.round((S.settings.dailyHours || 0) * 60) };
  };
  E.studyWeek = (S, ws) => {
    const days = U.range(ws, U.addDays(ws, 6)).map(d => E.studyDay(S, d));
    return { days, planned: days.reduce((a, d) => a + d.planned, 0), actual: days.reduce((a, d) => a + d.actual, 0), target: days.reduce((a, d) => a + d.target, 0) };
  };

  root.BG = root.BG || {};
  root.BG.E = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
