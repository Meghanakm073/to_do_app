const assert = require('assert');
const U = require('../js/util.js');
const E = require('../js/engine.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
function mk(today, tasks = [], extra = {}) {
  const settings = E.defaults(); Object.assign(settings, extra.settings || {});
  return { version: Math.random(), today, startDate: extra.startDate || '2026-12-01', tasks, habits: [], habitLogs: {}, subjects: [], blocks: [], studyLogs: [], settings, overrides: extra.overrides || {} };
}
const task = (o) => Object.assign({ id: U.id(), title: 'T', category: 'Study', priority: 'medium', date: '2026-12-21', done: false, recur: 'none', weight: null }, o);

t('week 52 of 2026 is Dec 21-27 and label matches the spec', () => {
  assert.strictEqual(U.weekNumber('2026-12-21'), 52);
  assert.strictEqual(U.rangeLabel('2026-12-21', '2026-12-27'), 'December 21–27, 2026');
  assert.strictEqual(U.weekStart('2026-12-24', 1), '2026-12-21');
  assert.strictEqual(U.weekStart('2026-12-24', 0), '2026-12-20');
  assert.strictEqual(U.DAYS[U.weekday('2026-12-21')], 'Monday');
});
t('month lengths / leap year', () => { assert.strictEqual(U.daysInMonth(2028, 1), 29); assert.strictEqual(U.daysInMonth(2026, 1), 28); assert.strictEqual(U.addDays('2026-12-31', 1), '2027-01-01'); });
t('score normalised to 100 by weights', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-24', weight: 30, done: true }), task({ date: '2026-12-24', weight: 10 })]);
  const d = E.day(S, '2026-12-24'); assert.strictEqual(d.score, 75); assert.strictEqual(d.remaining, 25); assert.strictEqual(d.grade.label, 'Very Good');
});
t('absolute mode caps at 100', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-24', weight: 80, done: true }), task({ date: '2026-12-24', weight: 40, done: true })], { settings: { scoring: { mode: 'absolute', weights: { high: 20, medium: 10, low: 5 } } } });
  assert.strictEqual(E.day(S, '2026-12-24').score, 100);
});
t('default weights by priority', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-24', priority: 'high', done: true }), task({ date: '2026-12-24', priority: 'low' })]);
  assert.strictEqual(E.day(S, '2026-12-24').score, 80);
});
t('grade boundaries', () => {
  const S = mk('2026-12-24'); const g = s => E.grade(S, s).label;
  assert.deepStrictEqual([g(100), g(90), g(89.9), g(75), g(74), g(50), g(49.9), g(0)], ['Excellent', 'Excellent', 'Very Good', 'Very Good', 'Good', 'Good', 'Needs Improvement', 'Needs Improvement']);
});
t('future days are never missed; past empty available days are missed', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-28' })], { startDate: '2026-12-20' });
  assert.strictEqual(E.day(S, '2026-12-28').status, 'planned');
  assert.strictEqual(E.day(S, '2026-12-30').status, 'future');
  assert.strictEqual(E.day(S, '2026-12-22').status, 'missed');
  assert.strictEqual(E.day(S, '2026-12-24').status, 'idle');
  assert.strictEqual(E.day(S, '2026-12-19').status, 'untracked');
  assert.strictEqual(E.day(S, '2026-12-20').status, 'rest'); // Sunday
});
t('rest day overrides', () => {
  const S = mk('2026-12-24', [], { startDate: '2026-12-01', overrides: { '2026-12-22': 'rest', '2026-12-20': 'avail' } });
  assert.strictEqual(E.isRest(S, '2026-12-22'), true); assert.strictEqual(E.isRest(S, '2026-12-20'), false); assert.strictEqual(E.isRest(S, '2026-12-27'), true);
});
t('recurring daily and weekly expansion + per-day completion', () => {
  const S = mk('2026-12-24', [task({ id: 'a', date: '2026-12-21', recur: 'daily', doneDates: ['2026-12-22'] }), task({ id: 'b', date: '2026-12-21', recur: 'weekly' })]);
  const occ = E.occurrences(S, '2026-12-21', '2026-12-28');
  assert.strictEqual(occ['2026-12-23'].length, 1); assert.strictEqual(occ['2026-12-21'].length, 2); assert.strictEqual(occ['2026-12-28'].length, 2);
  assert.strictEqual(occ['2026-12-22'][0].done, true); assert.strictEqual(occ['2026-12-23'][0].done, false);
});
t('consistency = productive / available elapsed; today only counts when productive; future excluded', () => {
  const tasks = [];
  // Mon-Thu this week (Dec 21-24, today=Thu 24). Mon, Tue productive, Wed missed (nothing done), Thu not yet.
  tasks.push(task({ date: '2026-12-21', done: true }), task({ date: '2026-12-22', done: true }), task({ date: '2026-12-23', done: false }), task({ date: '2026-12-24', done: false }));
  const S = mk('2026-12-24', tasks, { startDate: '2026-12-21' });
  let c = E.consistency(S, '2026-12-21', '2026-12-27');
  assert.strictEqual(c.productive, 2); assert.strictEqual(c.missed, 1); assert.strictEqual(c.denom, 3); assert.strictEqual(c.pct, 66.7);
  assert.strictEqual(c.rest, 1); assert.strictEqual(c.available, 6); // Mon-Sat available, Sunday rest
  tasks[3].done = true; S.version = Math.random(); c = E.consistency(S, '2026-12-21', '2026-12-27');
  assert.strictEqual(c.denom, 4); assert.strictEqual(c.pct, 75);
});
t('streaks: rest days skipped, partial/missed breaks, today does not break', () => {
  const tasks = ['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22', '2026-12-23'].map(d => task({ date: d, done: true }));
  tasks.push(task({ date: '2026-12-24' }));
  const S = mk('2026-12-24', tasks, { startDate: '2026-12-18' });
  // Fri18 Sat19 (Sun20 rest) Mon21 Tue22 Wed23 productive, Thu24 pending (open)
  assert.deepStrictEqual(E.streaks(S), { current: 5, longest: 5 });
  S.tasks.push(task({ date: '2026-12-20', done: false })); S.version = Math.random(); // rest day, ignored
  assert.deepStrictEqual(E.streaks(S), { current: 5, longest: 5 });
  S.tasks[1].done = false; S.version = Math.random(); // Sat19 missed breaks streak
  assert.deepStrictEqual(E.streaks(S), { current: 3, longest: 3 });
});
t('week stats: totals, best/worst weekday, missed', () => {
  const tasks = [task({ date: '2026-12-21', done: true, weight: 10 }), task({ date: '2026-12-22', done: true, weight: 10 }), task({ date: '2026-12-22', weight: 10 }), task({ date: '2026-12-23', weight: 10 })];
  const S = mk('2026-12-24', tasks, { startDate: '2026-12-21' });
  const w = E.weekStats(S, '2026-12-21');
  assert.strictEqual(w.number, 52); assert.strictEqual(w.totalMarks, 150); assert.strictEqual(w.avgDaily, 50); assert.strictEqual(w.completed, 2); assert.strictEqual(w.missed, 2);
  assert.strictEqual(U.DAYS[U.weekday(w.best.date)], 'Monday'); assert.strictEqual(U.DAYS[U.weekday(w.worst.date)], 'Wednesday');
});
t('month stats: counts add up', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-21', done: true }), task({ date: '2026-12-28' })], { startDate: '2026-12-15' });
  const m = E.monthStats(S, 2026, 11);
  assert.strictEqual(m.totalDays, 31);
  const c = m.cons; assert.strictEqual(c.rest, 4); // Sundays 6,13,20,27
  assert.strictEqual(c.available, 15); // 31 days - 4 Sundays - 12 untracked weekdays (Dec 1-14 minus 2 Sundays)
  assert.strictEqual(c.productive, 1); assert.strictEqual(c.plannedFuture, 1);
});
t('daily habit stats and streak', () => {
  const S = mk('2026-12-24'); const h = { id: 'h1', freq: 'daily', created: '2026-12-20' };
  ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-24'].forEach(d => S.habitLogs[E.hKey('h1', d)] = true);
  const st = E.habitStats(S, h, '2026-12-20', '2026-12-24');
  assert.strictEqual(st.done, 4); assert.strictEqual(st.denom, 5); assert.strictEqual(st.pct, 80); assert.strictEqual(st.streak, 1); assert.strictEqual(st.longest, 3);
});
t('weekly habit target', () => {
  const S = mk('2026-12-24'); const h = { id: 'h2', freq: 'weekly', target: 2, created: '2026-12-07' };
  ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-22'].forEach(d => S.habitLogs[E.hKey('h2', d)] = true);
  const st = E.habitStats(S, h, '2026-12-07', '2026-12-24');
  // weeks: 7th met(2), 14th not met(1), 21st (current) has 1 -> not counted
  assert.strictEqual(st.done, 1); assert.strictEqual(st.denom, 2); assert.strictEqual(st.pct, 50); assert.strictEqual(st.streak, 0);
});
t('study planned vs actual', () => {
  const S = mk('2026-12-24'); S.blocks.push({ id: 'b', type: 'study', subjectId: 's', days: [4], start: '09:00', end: '11:00' }, { id: 'c', type: 'break', days: [4], start: '11:00', end: '11:15' });
  S.studyLogs.push({ id: 'l', date: '2026-12-24', subjectId: 's', minutes: 90 });
  const d = E.studyDay(S, '2026-12-24'); assert.strictEqual(d.planned, 120); assert.strictEqual(d.actual, 90); assert.strictEqual(d.breaks, 15); assert.strictEqual(d.by.s.actual, 90);
});
t('analytics series exclude future and untracked', () => {
  const S = mk('2026-12-24', [task({ date: '2026-12-22', done: true }), task({ date: '2026-12-30', done: true })], { startDate: '2026-12-21' });
  const s = E.series(S, '2026-11-01', '2027-01-31'); assert.strictEqual(s[0].date, '2026-12-21'); assert.strictEqual(s[s.length - 1].date, '2026-12-24');
  const cm = E.cumulativeMarks(S, '2026-11-01', '2027-01-31'); assert.strictEqual(cm.length, 1); assert.strictEqual(cm[0].value, 100);
});
console.log(`\n${n} tests passed`);
