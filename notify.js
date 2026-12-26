/* notify.js – reminders. Works fully offline: a timer checks the saved data every 20 seconds while the app is open
   or running in the background and shows system notifications (if permitted) plus an in-app toast. */
(function () {
  const { U, E, S, Store, UI } = window.BG;
  const Notify = {};

  Notify.notify = (title, body, tag) => {
    const show = (reg) => {
      const opts = { body, tag: tag || title, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
      try { if (reg && reg.showNotification) return reg.showNotification(title, opts); new Notification(title, opts); } catch (e) { /* ignore */ }
    };
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.ready && location.protocol.startsWith('http')) navigator.serviceWorker.ready.then(show).catch(() => show());
      else show();
    }
    if (document.visibilityState === 'visible') UI.toast(`${title}: ${body}`, 'ok');
  };

  Notify.check = () => {
    const n = S.settings.notif; if (!n.enabled || !Store.ready) return;
    const now = new Date(), date = U.iso(now), mins = now.getHours() * 60 + now.getMinutes();
    let fired = Store.kvGet('fired') || {};
    if (!fired.__d || fired.__d !== date) fired = { __d: date };
    let dirty = false;
    const fire = (key, title, body) => { if (fired[key]) return; fired[key] = 1; dirty = true; Notify.notify(title, body, key); };
    const due = t => mins >= t && mins < t + 30;
    const day = E.day(S, date);

    day.occ.filter(o => !o.done).forEach(o => {
      const t = o.task, st = U.mins(t.start), en = U.mins(t.end), lead = n.leadMin;
      if (n.taskStart && st != null && t.reminder !== null && t.reminder !== undefined && t.reminder !== '' && due(st - Number(t.reminder)))
        fire(`task|${t.id}`, '⏰ Task reminder', `${t.title}${Number(t.reminder) ? ` starts in ${t.reminder} min` : ' starts now'}`);
      if (n.deadline && en != null && due(en - lead)) fire(`dead|${t.id}`, '⏳ Deadline soon', `${t.title} is due at ${U.t12(t.end)}`);
    });
    if (n.study) S.blocks.filter(b => b.type === 'study' && E.blockApplies(b, date)).forEach(b => {
      const st = U.mins(b.start), s = S.subjects.find(x => x.id === b.subjectId);
      if (st != null && due(st - n.leadMin)) fire(`study|${b.id}`, '📚 Study time', `${s ? s.name : 'Study session'} at ${U.t12(b.start)}`);
    });
    if (n.habit && due(U.mins(n.habitTime))) {
      const left = S.habits.filter(h => !h.archived && h.reminder && !E.habitDone(S, h.id, date));
      if (left.length) fire('habit', '🌱 Habit check-in', `${left.length} habit${left.length > 1 ? 's' : ''} left today: ${left.slice(0, 3).map(h => h.name).join(', ')}${left.length > 3 ? '…' : ''}`);
    }
    if (n.daily && due(U.mins(n.dailyTime)) && day.planned > 0) fire('daily', '🌸 Today’s progress', `${day.done}/${day.planned} done · ${day.score} marks (${day.grade.label})`);
    if (n.weekly && now.getDay() === n.weeklyDay && due(U.mins(n.weeklyTime))) {
      const w = E.weekStats(S, U.weekStart(date, S.settings.weekStart));
      fire('weekly', '📊 Weekly progress', `Week ${w.number}: average ${w.avgDaily} marks, ${w.completed} tasks done, consistency ${w.cons.pct}%`);
    }
    if (dirty) Store.kvSet('fired', fired);
  };
  Notify.start = () => { setInterval(Notify.check, 20000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Notify.check(); }); setTimeout(Notify.check, 1500); };
  window.BG.Notify = Notify;
})();
