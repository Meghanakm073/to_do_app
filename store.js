/* store.js – in-memory state backed by IndexedDB. Every change bumps S.version so all pages and graphs re-render. */
(function () {
  const { U, E, DB } = window.BG;
  const S = {
    version: 1, tasks: [], habits: [], habitLogs: {}, habitRecs: {}, subjects: [], blocks: [], studyLogs: [],
    settings: E.defaults(), overrides: {}, startDate: U.today(), kv: {}
  };
  const listeners = [];
  const Store = { S, on(fn) { listeners.push(fn); }, ready: false };

  function deepMerge(base, over) {
    if (!over || typeof over !== 'object') return base;
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const k in over) {
      if (base && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k]) && typeof over[k] === 'object' && over[k] !== null) out[k] = deepMerge(base[k], over[k]);
      else out[k] = over[k];
    }
    return out;
  }
  Store.changed = () => { S.version++; listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
  const kvSet = (key, value) => { S.kv[key] = value; return DB.put('kv', { key, value }); };
  Store.kvSet = kvSet;
  Store.kvGet = key => S.kv[key];

  const DEFAULT_HABITS = [
    ['Wake up early', '🌅'], ['Study Java', '☕'], ['Practice SQL', '🗄️'], ['Solve coding problems', '💻'],
    ['Learn English', '🔤'], ['Exercise', '🏃'], ['Read books', '📖'], ['Drink enough water', '💧']
  ];

  Store.load = async () => {
    await DB.open();
    const [tasks, habits, logs, subjects, blocks, studyLogs, kv] = await Promise.all(DB.stores.map(s => DB.getAll(s)));
    S.tasks = tasks; S.habits = habits; S.subjects = subjects; S.blocks = blocks; S.studyLogs = studyLogs;
    S.habitLogs = {}; S.habitRecs = {}; logs.forEach(r => { S.habitLogs[r.key] = true; S.habitRecs[r.key] = r; });
    S.kv = {}; kv.forEach(r => S.kv[r.key] = r.value);
    S.settings = deepMerge(E.defaults(), S.kv.settings || {});
    S.overrides = S.kv.overrides || {};
    if (!S.kv.startDate) await kvSet('startDate', U.today());
    S.startDate = S.kv.startDate;
    if (!S.kv.seeded) {
      for (const [name, icon] of DEFAULT_HABITS) {
        const h = { id: U.id(), name, icon, freq: 'daily', target: 1, created: U.today(), reminder: true };
        S.habits.push(h); await DB.put('habits', h);
      }
      await kvSet('seeded', 1);
    }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    Store.ready = true; Store.changed();
  };

  /* ---------- settings ---------- */
  Store.saveSettings = patch => { S.settings = deepMerge(S.settings, patch); kvSet('settings', S.settings); Store.changed(); };
  Store.setSettingsRaw = obj => { S.settings = obj; kvSet('settings', S.settings); Store.changed(); };
  Store.setOverride = (date, val) => {
    if (val) S.overrides[date] = val; else delete S.overrides[date];
    kvSet('overrides', { ...S.overrides }); Store.changed();
  };

  /* ---------- tasks ---------- */
  Store.saveTask = t => {
    const i = S.tasks.findIndex(x => x.id === t.id);
    if (i >= 0) S.tasks[i] = t; else S.tasks.push(t);
    DB.put('tasks', t); Store.changed();
  };
  Store.newTask = (date, o) => Object.assign({ id: U.id(), title: '', desc: '', notes: '', category: 'Study', priority: 'medium', date, start: '', end: '', weight: null, recur: 'none', until: '', done: false, doneAt: null, doneDates: [], reminder: null, created: Date.now() }, o || {});
  Store.deleteTask = id => { S.tasks = S.tasks.filter(t => t.id !== id); DB.del('tasks', id); Store.changed(); };
  Store.setDone = (task, date, val) => {
    if (task.recur && task.recur !== 'none') {
      const s = new Set(task.doneDates || []); val ? s.add(date) : s.delete(date); task.doneDates = [...s].sort();
    } else { task.done = !!val; }
    task.doneAt = val ? Date.now() : null;
    DB.put('tasks', task); Store.changed();
  };

  /* ---------- habits ---------- */
  Store.saveHabit = h => { const i = S.habits.findIndex(x => x.id === h.id); i >= 0 ? S.habits[i] = h : S.habits.push(h); DB.put('habits', h); Store.changed(); };
  Store.deleteHabit = id => {
    S.habits = S.habits.filter(h => h.id !== id); DB.del('habits', id);
    Object.keys(S.habitRecs).filter(k => k.startsWith(id + '|')).forEach(k => { delete S.habitLogs[k]; delete S.habitRecs[k]; DB.del('habitLogs', k); });
    Store.changed();
  };
  Store.toggleHabit = (id, date) => {
    const key = E.hKey(id, date);
    if (S.habitLogs[key]) { delete S.habitLogs[key]; delete S.habitRecs[key]; DB.del('habitLogs', key); }
    else { S.habitLogs[key] = true; S.habitRecs[key] = { key, at: Date.now() }; DB.put('habitLogs', S.habitRecs[key]); }
    Store.changed();
  };

  /* ---------- study ---------- */
  Store.saveSubject = s => { const i = S.subjects.findIndex(x => x.id === s.id); i >= 0 ? S.subjects[i] = s : S.subjects.push(s); DB.put('subjects', s); Store.changed(); };
  Store.deleteSubject = id => {
    S.subjects = S.subjects.filter(s => s.id !== id); DB.del('subjects', id);
    S.blocks.filter(b => b.subjectId === id).forEach(b => DB.del('blocks', b.id)); S.blocks = S.blocks.filter(b => b.subjectId !== id);
    S.studyLogs.filter(l => l.subjectId === id).forEach(l => DB.del('studyLogs', l.id)); S.studyLogs = S.studyLogs.filter(l => l.subjectId !== id);
    Store.changed();
  };
  Store.saveBlock = b => { const i = S.blocks.findIndex(x => x.id === b.id); i >= 0 ? S.blocks[i] = b : S.blocks.push(b); DB.put('blocks', b); Store.changed(); };
  Store.deleteBlock = id => { S.blocks = S.blocks.filter(b => b.id !== id); DB.del('blocks', id); Store.changed(); };
  Store.addStudyLog = l => { l.id = l.id || U.id(); S.studyLogs.push(l); DB.put('studyLogs', l); Store.changed(); };
  Store.deleteStudyLog = id => { S.studyLogs = S.studyLogs.filter(l => l.id !== id); DB.del('studyLogs', id); Store.changed(); };

  /* ---------- backup / restore ---------- */
  Store.exportData = () => ({
    app: 'bloom-grow', version: 1, exportedAt: new Date().toISOString(),
    data: { tasks: S.tasks, habits: S.habits, habitLogs: Object.values(S.habitRecs), subjects: S.subjects, blocks: S.blocks, studyLogs: S.studyLogs, kv: S.kv }
  });
  Store.importData = async obj => {
    if (!obj || obj.app !== 'bloom-grow' || !obj.data) throw new Error('This file is not a Bloom & Grow backup.');
    const d = obj.data;
    const arr = x => (Array.isArray(x) ? x : []);
    for (const s of DB.stores) await DB.clear(s);
    await DB.bulk('tasks', arr(d.tasks)); await DB.bulk('habits', arr(d.habits)); await DB.bulk('habitLogs', arr(d.habitLogs));
    await DB.bulk('subjects', arr(d.subjects)); await DB.bulk('blocks', arr(d.blocks)); await DB.bulk('studyLogs', arr(d.studyLogs));
    const kv = d.kv && typeof d.kv === 'object' ? d.kv : {};
    await DB.bulk('kv', Object.keys(kv).map(key => ({ key, value: kv[key] })));
    await Store.load();
  };
  Store.resetAll = async () => {
    for (const s of DB.stores) await DB.clear(s);
    await Store.load();
  };

  /* ---------- sample data (clearly flagged so it can be removed) ---------- */
  Store.hasDemo = () => S.tasks.some(t => t.demo) || S.subjects.some(s => s.demo);
  Store.addDemo = async () => {
    if (Store.hasDemo()) return;
    let seed = 20261224; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const today = U.today();
    const tpl = [
      ['Revise Java OOP notes', 'Java', 'high'], ['Solve 3 SQL queries', 'SQL', 'high'], ['Practice 2 coding problems', 'Coding', 'high'],
      ['Read 20 pages', 'Reading', 'medium'], ['30 min workout', 'Exercise', 'medium'], ['Learn 10 English words', 'English Learning', 'medium'],
      ['Plan tomorrow', 'Personal', 'low'], ['Walk and stretch', 'Health', 'low'], ['Study for exam', 'Study', 'high']
    ];
    const tasks = [];
    for (let i = 75; i >= 0; i--) {
      const date = U.addDays(today, -i);
      if (U.weekday(date) === 0) continue;
      const mood = rnd();               // how good this day was
      if (mood < 0.07) continue;         // a day with nothing planned (missed)
      const n = 3 + Math.floor(rnd() * 3);
      const pick = tpl.slice().sort(() => rnd() - 0.5).slice(0, n);
      pick.forEach((p, k) => {
        const chance = i === 0 ? 0.4 : mood > 0.55 ? 0.92 : mood > 0.3 ? 0.55 : 0.2;
        const start = U.pad(7 + k * 2) + ':00';
        tasks.push(Store.newTask(date, { title: p[0], category: p[1], priority: p[2], start, end: U.pad(8 + k * 2) + ':00', done: rnd() < chance, demo: true, doneAt: Date.now() }));
      });
    }
    for (let i = 1; i <= 6; i++) {
      const date = U.addDays(today, i);
      if (U.weekday(date) === 0) continue;
      [tpl[0], tpl[2], tpl[3]].forEach((p, k) => tasks.push(Store.newTask(date, { title: p[0], category: p[1], priority: p[2], start: U.pad(9 + k * 2) + ':00', end: U.pad(10 + k * 2) + ':00', demo: true })));
    }
    const rec = Store.newTask(U.addDays(today, -60), { title: 'Morning planning (daily)', category: 'Personal', priority: 'low', recur: 'daily', start: '07:00', end: '07:15', demo: true });
    for (let i = 60; i >= 1; i--) if (rnd() < 0.75) rec.doneDates.push(U.addDays(today, -i));
    tasks.push(rec);
    const subs = [['Java', '#f6b98f', 90], ['SQL', '#9fd8e6', 60], ['English', '#f7b7d2', 45]].map(s => ({ id: U.id(), name: s[0], color: s[1], dailyTargetMin: s[2], demo: true }));
    const blocks = [];
    [[0, '18:00', '19:30'], [1, '19:45', '20:45'], [2, '21:00', '21:45']].forEach(([i, a, b]) => blocks.push({ id: U.id(), type: 'study', subjectId: subs[i].id, days: [1, 2, 3, 4, 5, 6], start: a, end: b, demo: true }));
    blocks.push({ id: U.id(), type: 'break', label: 'Tea break', days: [1, 2, 3, 4, 5, 6], start: '19:30', end: '19:45', demo: true });
    const logs = [];
    for (let i = 21; i >= 0; i--) {
      const date = U.addDays(today, -i); if (U.weekday(date) === 0) continue;
      subs.forEach(s => { if (rnd() < 0.8) logs.push({ id: U.id(), date, subjectId: s.id, minutes: Math.round((s.dailyTargetMin * (0.5 + rnd() * 0.8)) / 5) * 5, demo: true }); });
    }
    const hl = [];
    S.habits.forEach(h => {
      const from = U.addDays(today, -45);
      if (!h.created || h.created > from) { h.origCreated = h.created || today; h.created = from; DB.put('habits', h); }
      const p = 0.35 + rnd() * 0.55;
      for (let i = 45; i >= 0; i--) if (rnd() < p) hl.push({ key: E.hKey(h.id, U.addDays(today, -i)), demo: true });
    });
    S.tasks.push(...tasks); S.subjects.push(...subs); S.blocks.push(...blocks); S.studyLogs.push(...logs);
    hl.forEach(r => { if (!S.habitLogs[r.key]) { S.habitLogs[r.key] = true; S.habitRecs[r.key] = r; } });
    await DB.bulk('tasks', S.tasks); await DB.bulk('subjects', S.subjects); await DB.bulk('blocks', S.blocks); await DB.bulk('studyLogs', S.studyLogs);
    await DB.bulk('habitLogs', Object.values(S.habitRecs));
    Store.changed();
  };
  Store.removeDemo = async () => {
    S.habits.forEach(h => { if (h.origCreated) { h.created = h.origCreated; delete h.origCreated; DB.put('habits', h); } });
    S.tasks = S.tasks.filter(t => !t.demo); S.subjects = S.subjects.filter(s => !s.demo); S.blocks = S.blocks.filter(b => !b.demo); S.studyLogs = S.studyLogs.filter(l => !l.demo);
    Object.keys(S.habitRecs).forEach(k => { if (S.habitRecs[k].demo) { delete S.habitRecs[k]; delete S.habitLogs[k]; } });
    await DB.bulk('tasks', S.tasks); await DB.bulk('subjects', S.subjects); await DB.bulk('blocks', S.blocks); await DB.bulk('studyLogs', S.studyLogs);
    await DB.bulk('habitLogs', Object.values(S.habitRecs));
    Store.changed();
  };

  window.BG.Store = Store; window.BG.S = S;
})();
