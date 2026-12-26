/* util.js – dates, ids and small helpers (works in browser and in Node tests) */
(function (root) {
  const U = {};
  U.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  U.DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  U.pad = n => String(n).padStart(2, '0');
  U.iso = d => `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`;
  U.parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  U.today = () => U.iso(new Date());
  U.addDays = (s, n) => { const d = U.parse(s); d.setDate(d.getDate() + n); return U.iso(d); };
  U.diffDays = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 864e5);
  U.weekday = s => U.parse(s).getDay();
  U.range = (a, b) => { const out = []; let c = a; while (c <= b) { out.push(c); c = U.addDays(c, 1); } return out; };
  U.weekStart = (s, startDay) => U.addDays(s, -((U.weekday(s) - startDay + 7) % 7));
  U.monthStart = (y, m) => `${y}-${U.pad(m + 1)}-01`;
  U.monthEnd = (y, m) => U.iso(new Date(y, m + 1, 0));
  U.daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  U.isoWeek = s => {
    const d = U.parse(s);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { week: Math.ceil(((t - y0) / 864e5 + 1) / 7), year: t.getUTCFullYear() };
  };
  // week number of a week that starts on `ws` (uses its middle day so Monday weeks equal ISO weeks)
  U.weekNumber = ws => U.isoWeek(U.addDays(ws, 3)).week;
  U.longDate = s => { const d = U.parse(s); return `${U.DAYS[d.getDay()]}, ${U.MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
  U.shortDate = s => { const d = U.parse(s); return `${U.MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
  U.rangeLabel = (a, b) => {
    const x = U.parse(a), y = U.parse(b);
    if (x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth())
      return `${U.MONTHS[x.getMonth()]} ${x.getDate()}–${y.getDate()}, ${y.getFullYear()}`;
    if (x.getFullYear() === y.getFullYear())
      return `${U.MONTHS[x.getMonth()]} ${x.getDate()} – ${U.MONTHS[y.getMonth()]} ${y.getDate()}, ${y.getFullYear()}`;
    return `${U.shortDate(a)}, ${x.getFullYear()} – ${U.shortDate(b)}, ${y.getFullYear()}`;
  };
  U.mins = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  U.t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${U.pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
  U.hm = min => { min = Math.round(min || 0); const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`; };
  U.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.r1 = v => Math.round(v * 10) / 10;
  U.r0 = v => Math.round(v);
  U.pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  U.avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  U.csv = rows => rows.map(r => r.map(c => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  U.nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  root.BG = root.BG || {};
  root.BG.U = U;
  if (typeof module !== 'undefined') module.exports = U;
})(typeof window !== 'undefined' ? window : globalThis);
