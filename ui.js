/* ui.js – shared UI pieces: dialogs, toasts, task rows, task editor, charts, logo */
(function () {
  const { U, E, Store, S } = window.BG;
  const UI = { charts: {} };
  const esc = U.esc;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  UI.$ = $; UI.$$ = $$;

  UI.logoSVG = (size = 96) => `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
    <defs><radialGradient id="lg1" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fff3c9"/><stop offset="1" stop-color="#ffd8a8"/></radialGradient></defs>
    <path d="M60 70 C58 88 60 100 62 112" stroke="#7fcfae" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M61 96 C74 88 84 90 90 82 C82 80 70 82 61 96Z" fill="#a9e5cf"/><path d="M60 88 C48 82 38 84 32 76 C42 74 52 76 60 88Z" fill="#8edcbc"/>
    <g transform="translate(60 48)">
      ${[0, 72, 144, 216, 288].map((a, i) => `<ellipse cx="0" cy="-23" rx="14" ry="21" transform="rotate(${a})" fill="${['#f7b7d2', '#cdb7f6', '#f7b7d2', '#cdb7f6', '#f9c6e4'][i]}" stroke="#fff" stroke-width="2"/>`).join('')}
      <circle r="13" fill="url(#lg1)"/><circle cx="-4" cy="-2" r="1.8" fill="#6b5a8e"/><circle cx="4" cy="-2" r="1.8" fill="#6b5a8e"/>
      <path d="M-4 3 Q0 7 4 3" stroke="#6b5a8e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="-8" cy="3" r="2.2" fill="#ffb3c6" opacity=".7"/><circle cx="8" cy="3" r="2.2" fill="#ffb3c6" opacity=".7"/>
    </g></svg>`;
  UI.logo = (size) => {
    const l = S.settings.logo;
    return l ? `<img src="${esc(l)}" alt="" width="${size}" height="${size}" style="object-fit:contain;border-radius:22%">` : UI.logoSVG(size);
  };

  /* ---------- toast ---------- */
  UI.toast = (msg, kind) => {
    const box = $('#toasts'); if (!box) return;
    const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg;
    box.appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
  };

  /* ---------- dialog ---------- */
  UI.dialog = (title, body, opts = {}) => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form method="dialog" class="dlg-in ${opts.wide ? 'wide' : ''}" id="dlgForm" novalidate>
      <div class="dlg-head"><h3>${title}</h3><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></div>
      <div class="dlg-body">${body}</div>
      ${opts.actions ? `<div class="dlg-foot">${opts.actions.map((a, i) => `<button type="button" class="btn ${a.cls || ''}" data-i="${i}">${a.label}</button>`).join('')}</div>` : ''}
    </form>`;
    const close = () => { if (dlg.open) dlg.close(); };
    dlg.onclick = e => { if (e.target === dlg) close(); };
    dlg.querySelector('[data-close]').onclick = close;
    (opts.actions || []).forEach((a, i) => { dlg.querySelector(`[data-i="${i}"]`).onclick = () => a.onClick && a.onClick(close, dlg); });
    dlg.onclose = () => { dlg.innerHTML = ''; opts.onClose && opts.onClose(); };
    if (!dlg.open) dlg.showModal();
    opts.onOpen && opts.onOpen(dlg, close);
    return close;
  };
  UI.confirm = (msg, okLabel = 'Delete') => new Promise(res => {
    let decided = false;
    UI.dialog('Please confirm', `<p>${msg}</p>`, {
      actions: [{ label: 'Cancel', cls: 'ghost', onClick: c => { decided = true; res(false); c(); } }, { label: okLabel, cls: 'danger', onClick: c => { decided = true; res(true); c(); } }],
      onClose: () => { if (!decided) res(false); }
    });
  });

  /* ---------- small components ---------- */
  UI.ring = (pct, label, sub, size = 150) => {
    pct = U.clamp(pct || 0, 0, 100);
    return `<div class="ring-wrap" style="width:${size}px;height:${size}px"><svg class="ring" viewBox="0 0 120 120" width="${size}" height="${size}">
      <circle class="ring-bg" cx="60" cy="60" r="52"/><circle class="ring-fg" cx="60" cy="60" r="52" stroke-dasharray="326.73" stroke-dashoffset="${(326.73 * (1 - pct / 100)).toFixed(2)}" transform="rotate(-90 60 60)"/></svg>
      <div class="ring-txt"><b>${label}</b><small>${sub || ''}</small></div></div>`;
  };
  UI.bar = (pct, cls) => `<div class="bar ${cls || ''}"><i style="width:${U.clamp(pct, 0, 100)}%"></i></div>`;
  UI.stat = (icon, value, label, tone, extra) => `<div class="stat ${tone || ''}"><span class="stat-ic">${icon}</span><b>${value}</b><small>${label}</small>${extra ? `<em>${extra}</em>` : ''}</div>`;
  UI.empty = (icon, title, text, btn) => `<div class="empty"><div class="empty-ic">${icon}</div><h4>${title}</h4><p>${text}</p>${btn || ''}</div>`;
  UI.statusChip = st => ({ productive: ['Productive', 'ok'], partial: ['Partial', 'warn'], missed: ['Missed', 'bad'], rest: ['Rest day', 'rest'], planned: ['Planned', 'plan'], future: ['Upcoming', 'plan'], inprogress: ['In progress', 'plan'], idle: ['No tasks yet', 'plan'], untracked: ['Not tracked', 'rest'] }[st] || ['', '']);
  UI.statusHTML = st => { const [l, c] = UI.statusChip(st); return `<span class="pill st-${c}">${l}</span>`; };
  UI.gradeHTML = g => `<span class="pill grade-${g.key}">${g.emoji} ${g.label}</span>`;

  UI.marksText = (occ, totalW) => {
    const w = E.weightOf(S, occ.task);
    if (S.settings.scoring.mode === 'absolute') return `${w} marks`;
    return totalW > 0 ? `${U.r1((w / totalW) * 100)} marks` : `${w} pts`;
  };
  UI.taskRow = (occ, totalW, opts = {}) => {
    const t = occ.task, c = E.catInfo(t.category);
    const time = t.start || t.end ? `⏰ ${t.start ? U.t12(t.start) : ''}${t.start && t.end ? ' – ' : ''}${t.end ? (t.start ? '' : 'by ') + U.t12(t.end) : ''}` : '';
    const rec = t.recur === 'daily' ? '🔁 Daily' : t.recur === 'weekly' ? '🔁 Weekly' : '';
    const overdue = !occ.done && occ.date < E.todayOf(S) ? '<span class="pill st-bad">Missed</span>' : '';
    return `<div class="task pr-${t.priority} ${occ.done ? 'done' : ''}" data-tid="${t.id}" data-date="${occ.date}">
      <button type="button" class="check" data-act="toggle" aria-label="${occ.done ? 'Mark as not done' : 'Mark as done'}" aria-pressed="${occ.done}"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></button>
      <div class="tbody" data-act="edit" tabindex="0">
        <div class="ttitle">${esc(t.title)}</div>
        <div class="tmeta">
          <span class="pill cat" style="--c:${c.color}">${c.icon} ${esc(t.category)}</span>
          <span class="pill pri-${t.priority}">${t.priority === 'high' ? '🔴 High' : t.priority === 'medium' ? '🟡 Medium' : '🟢 Low'}</span>
          ${time ? `<span>${time}</span>` : ''}<span title="Marks this task is worth">🎯 ${UI.marksText(occ, totalW)}</span>
          ${rec ? `<span>${rec}</span>` : ''}${t.reminder !== null && t.reminder !== '' && t.reminder != null ? '<span title="Reminder on">🔔</span>' : ''}${overdue}
        </div>
        ${t.desc ? `<div class="tdesc">${esc(t.desc)}</div>` : ''}
      </div>
      ${opts.noDelete ? '' : `<button type="button" class="icon-btn" data-act="del" aria-label="Delete task" title="Delete">🗑️</button>`}
    </div>`;
  };
  UI.totalW = list => list.reduce((a, o) => a + E.weightOf(S, o.task), 0);
  UI.taskList = (occs, emptyHTML) => {
    if (!occs.length) return emptyHTML || '';
    const tw = UI.totalW(occs);
    return `<div class="tasks">${occs.map(o => UI.taskRow(o, tw)).join('')}</div>`;
  };

  /* delegated task actions: toggle / edit / delete */
  UI.bindTasks = root => {
    root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const row = a.closest('.task'); if (!row) return;
      const t = S.tasks.find(x => x.id === row.dataset.tid); if (!t) return;
      const date = row.dataset.date;
      if (a.dataset.act === 'toggle') {
        const wasDone = t.recur !== 'none' && t.recur ? (t.doneDates || []).includes(date) : t.done;
        Store.setDone(t, date, !wasDone);
        if (!wasDone) UI.toast('Nice work! 🌸 Marks updated', 'ok');
      } else if (a.dataset.act === 'edit') UI.taskEditor(date, t);
      else if (a.dataset.act === 'del') {
        const rec = t.recur && t.recur !== 'none';
        if (await UI.confirm(`Delete “${esc(t.title)}”${rec ? ' and all of its repeats' : ''}?`)) { Store.deleteTask(t.id); UI.toast('Task deleted'); }
      }
    });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.tbody')) e.target.click(); });
  };

  /* ---------- task editor ---------- */
  UI.taskEditor = (date, existing) => {
    const t = existing ? JSON.parse(JSON.stringify(existing)) : Store.newTask(date);
    const w = S.settings.scoring.weights;
    const body = `
      <label class="fld">Title<input id="f_title" type="text" maxlength="120" placeholder="e.g. Practice 3 SQL joins" value="${esc(t.title)}" required></label>
      <div class="err" id="f_err" hidden></div>
      <div class="row2">
        <label class="fld">Category<select id="f_cat">${E.CATEGORIES.map(c => `<option ${c.name === t.category ? 'selected' : ''} value="${esc(c.name)}">${c.icon} ${esc(c.name)}</option>`).join('')}</select></label>
        <label class="fld">Date<input id="f_date" type="date" value="${t.date}"></label>
      </div>
      <div class="fld">Priority
        <div class="seg" id="f_pri">${['high', 'medium', 'low'].map(p => `<button type="button" data-v="${p}" class="${t.priority === p ? 'on' : ''}">${p === 'high' ? '🔴 High' : p === 'medium' ? '🟡 Medium' : '🟢 Low'}</button>`).join('')}</div>
      </div>
      <div class="row3">
        <label class="fld">Start time<input id="f_start" type="time" value="${t.start || ''}"></label>
        <label class="fld">Deadline<input id="f_end" type="time" value="${t.end || ''}"></label>
        <label class="fld">Marks / weight<input id="f_w" type="number" min="1" max="1000" step="1" placeholder="auto: ${w[t.priority]}" value="${t.weight || ''}"></label>
      </div>
      <div class="row2">
        <label class="fld">Repeat<select id="f_rec"><option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week (same weekday)</option></select></label>
        <label class="fld">Reminder<select id="f_rem"><option value="">No reminder</option><option value="0">At start time</option><option value="5">5 min before</option><option value="10">10 min before</option><option value="15">15 min before</option><option value="30">30 min before</option><option value="60">1 hour before</option></select></label>
      </div>
      <label class="fld" id="f_until_w" hidden>Repeat until (optional)<input id="f_until" type="date" value="${t.until || ''}"></label>
      <label class="fld">Description<textarea id="f_desc" rows="2" maxlength="400" placeholder="What exactly will you do?">${esc(t.desc)}</textarea></label>
      <label class="fld">Notes<textarea id="f_notes" rows="2" maxlength="800" placeholder="Links, ideas, reminders…">${esc(t.notes)}</textarea></label>
      ${existing && t.recur !== 'none' ? '<p class="hint">Editing a repeating task changes all of its days.</p>' : ''}`;
    UI.dialog(existing ? 'Edit task' : 'New task', body, {
      actions: [
        ...(existing ? [{ label: '🗑️ Delete', cls: 'danger ghost', onClick: async c => { if (await UI.confirm('Delete this task?')) { Store.deleteTask(t.id); c(); UI.toast('Task deleted'); } } }] : []),
        { label: 'Cancel', cls: 'ghost', onClick: c => c() },
        { label: existing ? 'Save changes' : 'Add task', cls: 'primary', onClick: c => save(c) }
      ],
      onOpen: (dlg) => {
        $('#f_rec', dlg).value = t.recur || 'none'; $('#f_rem', dlg).value = t.reminder == null ? '' : String(t.reminder);
        const untilVis = () => { $('#f_until_w', dlg).hidden = $('#f_rec', dlg).value === 'none'; };
        untilVis(); $('#f_rec', dlg).onchange = untilVis;
        $$('#f_pri button', dlg).forEach(b => b.onclick = () => { $$('#f_pri button', dlg).forEach(x => x.classList.remove('on')); b.classList.add('on'); $('#f_w', dlg).placeholder = 'auto: ' + w[b.dataset.v]; });
        $('#f_title', dlg).focus();
        dlg.querySelector('form').onsubmit = ev => { ev.preventDefault(); };
        dlg.onkeydown = ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); save(() => dlg.close()); } };
      }
    });
    function save(close) {
      const dlg = $('#dlg'), title = $('#f_title', dlg).value.trim(), err = $('#f_err', dlg);
      const fail = m => { err.textContent = m; err.hidden = false; };
      const date2 = $('#f_date', dlg).value, st = $('#f_start', dlg).value, en = $('#f_end', dlg).value;
      if (!title) return fail('Please enter a task title.');
      if (!date2) return fail('Please choose a date.');
      if (st && en && en < st) return fail('The deadline must be after the start time.');
      const wv = $('#f_w', dlg).value.trim(); if (wv && !(Number(wv) > 0)) return fail('Marks must be a positive number.');
      const rec = $('#f_rec', dlg).value, until = $('#f_until', dlg).value;
      if (rec !== 'none' && until && until < date2) return fail('“Repeat until” must be after the start date.');
      const rem = $('#f_rem', dlg).value;
      const wasRec = existing && existing.recur !== 'none';
      Object.assign(t, {
        title, category: $('#f_cat', dlg).value, date: date2, priority: $('#f_pri .on', dlg).dataset.v, start: st, end: en,
        weight: wv ? Number(wv) : null, recur: rec, until: rec === 'none' ? '' : until, reminder: rem === '' ? null : Number(rem),
        desc: $('#f_desc', dlg).value.trim(), notes: $('#f_notes', dlg).value.trim()
      });
      if (rec !== 'none' && !wasRec) { t.doneDates = t.done ? [t.date] : []; }
      if (rec === 'none' && wasRec) { t.done = false; }
      Store.saveTask(t); close(); UI.toast(existing ? 'Task updated ✨' : 'Task added 🌸', 'ok');
    }
  };

  /* ---------- charts ---------- */
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  UI.css = css;
  UI.destroyCharts = () => { Object.values(UI.charts).forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } }); UI.charts = {}; };
  UI.mkChart = (id, cfg) => {
    const cv = document.getElementById(id); if (!cv || !window.Chart) return null;
    if (UI.charts[id]) UI.charts[id].destroy();
    Chart.defaults.font.family = 'Nunito, system-ui, sans-serif';
    Chart.defaults.color = css('--muted'); Chart.defaults.borderColor = css('--line');
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 600 } }, cfg.options || {});
    UI.charts[id] = new Chart(cv, cfg); return UI.charts[id];
  };
  UI.chartCard = (id, title, sub, h = 260) => `<div class="card chart-card"><div class="card-h"><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ''}</div><div class="chart-box" style="height:${h}px"><canvas id="${id}" role="img" aria-label="${esc(title)}"></canvas></div></div>`;

  /* greeting */
  UI.greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Sweet dreams' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night'; };
  UI.QUOTES = ['Small steps every day, big changes over time.', 'Progress, not perfection. 🌷', 'You bloom at your own pace.', 'One task at a time – you’ve got this!', 'Consistency is a quiet superpower. ✨', 'Tiny habits grow into beautiful gardens. 🌱', 'Today’s effort is tomorrow’s confidence.'];

  /* download helper */
  UI.download = (name, text, type) => {
    const blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* weekday selector chips (used for rest days) */
  UI.weekdayChips = (id, selected, order) => `<div class="chips" id="${id}">${order.map(d => `<button type="button" class="chip ${selected.includes(d) ? 'on' : ''}" data-d="${d}">${U.DAYS[d].slice(0, 3)}</button>`).join('')}</div>`;
  UI.weekOrder = () => Array.from({ length: 7 }, (_, i) => (S.settings.weekStart + i) % 7);

  window.BG.UI = UI;
})();
