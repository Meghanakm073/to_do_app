/* app.js – boot, theme, splash screen, router and navigation */
(function () {
  const { U, E, S, Store, UI, pages, Notify } = window.BG;
  const esc = U.esc;

  window.BG.PALETTES = {
    lavender: { name: 'Lavender', primary: '#b8a1f0', accent: '#f7b7d2', mint: '#a9e5cf', bg: '#fbf7ff' },
    pink: { name: 'Baby Pink', primary: '#f5a3c7', accent: '#cdb7f6', mint: '#b8ead6', bg: '#fff5f8' },
    mint: { name: 'Mint', primary: '#7fd6b0', accent: '#f7b7d2', mint: '#cdb7f6', bg: '#f3fbf7' },
    cream: { name: 'Cream', primary: '#f2b48a', accent: '#cdb7f6', mint: '#a9e5cf', bg: '#fff8ee' }
  };

  /* ---------- colour helpers ---------- */
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const toHex = a => '#' + a.map(v => Math.round(U.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };

  function isDark() { const t = S.settings.theme; return t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
  function applyTheme() {
    const s = S.settings, p = s.palette === 'custom' ? s.colors : (window.BG.PALETTES[s.palette] || window.BG.PALETTES.lavender), dark = isDark(), r = document.documentElement.style;
    const set = (k, v) => r.setProperty(k, v);
    set('--primary', p.primary); set('--accent', p.accent); set('--mint', p.mint);
    set('--primary-soft', rgba(p.primary, dark ? .22 : .16)); set('--accent-soft', rgba(p.accent, dark ? .22 : .2)); set('--mint-soft', rgba(p.mint, dark ? .2 : .26));
    set('--mint-d', mix(p.mint, '#2d9d73', .35));
    if (dark) {
      set('--bg', mix('#14111f', p.primary, .05)); set('--card', mix('#1f1b2e', p.primary, .06)); set('--text', '#f1ecff'); set('--muted', '#aaa2c4');
      set('--line', mix('#1f1b2e', '#ffffff', .12)); set('--shadow', '0 8px 24px rgba(0,0,0,.35)'); set('--rest', '#3a3550'); set('--ink', '#2d2548');
    } else {
      set('--bg', p.bg); set('--card', '#ffffff'); set('--text', '#3b3350'); set('--muted', '#7a7192');
      set('--line', mix(p.primary, '#ffffff', .8)); set('--shadow', `0 8px 24px ${rgba(mix(p.primary, '#6b5a8e', .4), .16)}`); set('--rest', '#dcd9e6'); set('--ink', '#2d2548');
    }
    set('--ok', '#7fd8a6'); set('--warn', '#ffd36e'); set('--bad', '#ff9b9b');
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#14111f' : p.bg;
  }
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.settings.theme === 'auto') { applyTheme(); render(); } }); } catch (e) { /* old browsers */ } }

  /* ---------- branding / chrome ---------- */
  function applyBrand() {
    document.title = S.settings.appName;
    const b = document.getElementById('brand'); if (b) b.innerHTML = `<span class="brand-logo">${UI.logo(36)}</span><span class="brand-t"><b>${esc(S.settings.appName)}</b><small>${esc(S.settings.subtitle)}</small></span>`;
    const av = document.getElementById('topAvatar');
    if (av) av.innerHTML = S.settings.avatar ? `<img src="${esc(S.settings.avatar)}" alt="Profile">` : '🌷';
  }

  /* ---------- router ---------- */
  const ROUTES = [['dashboard', 'Home', '🏠'], ['tasks', 'Tasks', '✅'], ['week', 'Week', '🗓️'], ['month', 'Calendar', '📆'], ['consistency', 'Consistency', '🔥'], ['analytics', 'Analytics', '📈'], ['habits', 'Habits', '🌱'], ['study', 'Study', '📚'], ['reports', 'Reports', '📄'], ['settings', 'Settings', '⚙️']];
  const ALIAS = { '': 'dashboard', home: 'dashboard' };
  const route = () => { const h = location.hash.replace(/^#\/?/, ''); const [name, param] = h.split('/'); const n = ALIAS[name] || name; return { name: pages[n] ? n : 'dashboard', param }; };
  let lastRoute = null;

  function buildNav() {
    document.getElementById('sideNav').innerHTML = ROUTES.map(([k, l, i]) => `<a href="#${k === 'dashboard' ? 'home' : k}" data-r="${k}"><span>${i}</span>${l}</a>`).join('');
    const main = ['dashboard', 'tasks', 'week', 'month'];
    document.getElementById('tabbar').innerHTML = ROUTES.filter(r => main.includes(r[0])).map(([k, l, i]) => `<a href="#${k === 'dashboard' ? 'home' : k}" data-r="${k}"><span>${i}</span><small>${l}</small></a>`).join('') + `<button id="moreBtn" aria-label="More"><span>✨</span><small>More</small></button>`;
    document.getElementById('moreBtn').onclick = () => UI.dialog('More', `<div class="more-grid">${ROUTES.filter(r => !main.includes(r[0])).map(([k, l, i]) => `<a href="#${k}" data-close><span>${i}</span>${l}</a>`).join('')}</div>`, { onOpen: d => d.querySelectorAll('a').forEach(a => a.addEventListener('click', () => d.close())) });
  }

  let pending = false;
  function render() {
    if (!Store.ready) return;
    const { name, param } = route(), page = pages[name], changedRoute = lastRoute !== name + '/' + (param || '');
    UI.destroyCharts();
    const y = window.scrollY, el = document.createElement('div'); el.className = 'page' + (changedRoute ? ' page-enter' : '');
    try { page.render(el, param); } catch (e) { console.error(e); el.innerHTML = `<div class="card"><h3>Something went wrong</h3><p class="muted">${esc(e.message)}</p></div>`; }
    document.getElementById('page').replaceChildren(el);
    document.getElementById('pageTitle').textContent = page.title;
    document.querySelectorAll('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === name));
    applyBrand();
    window.scrollTo(0, changedRoute ? 0 : y); lastRoute = name + '/' + (param || '');
  }
  const schedule = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; applyTheme(); render(); }); };

  /* ---------- splash ---------- */
  let splashBusy = false;
  window.BG.showSplash = (force) => new Promise(done => {
    const sp = document.getElementById('splash');
    if (!sp || splashBusy || (!force && !S.settings.splash)) { sp && !force && sp.remove(); return done(); }
    splashBusy = true;
    const s = S.settings, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    sp.className = ''; sp.hidden = false;
    sp.querySelector('.sp-logo').innerHTML = UI.logo(120);
    sp.querySelector('.sp-title').textContent = s.appName; sp.querySelector('.sp-sub').textContent = s.subtitle; sp.querySelector('.sp-tag').textContent = '“' + s.tagline + '”';
    const f = sp.querySelector('.sp-float'); f.innerHTML = '';
    const bits = ['🌸', '✿', '❀', '✦', '✧', '⋆', '🌷', '💮', '🍃', '⭐'];
    for (let i = 0; i < 22; i++) {
      const b = document.createElement('i'); b.textContent = bits[i % bits.length];
      b.style.cssText = `left:${Math.round(Math.random() * 96)}%;font-size:${14 + Math.round(Math.random() * 22)}px;animation-duration:${6 + Math.random() * 6}s;animation-delay:${-Math.random() * 8}s;opacity:${.35 + Math.random() * .5}`;
      f.appendChild(b);
    }
    void sp.offsetWidth; sp.classList.add('go');
    const total = reduce ? 1200 : 2700;
    setTimeout(() => sp.classList.add('out'), total);
    setTimeout(() => { sp.hidden = true; sp.className = ''; splashBusy = false; done(); }, total + 650);
  });

  /* ---------- install ---------- */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; window.BG.canInstall = true; const b = document.getElementById('installTop'); if (b) b.hidden = false; if (route().name === 'settings') schedule(); });
  window.addEventListener('appinstalled', () => { deferred = null; window.BG.canInstall = false; const b = document.getElementById('installTop'); if (b) b.hidden = true; UI.toast('App installed 🌸', 'ok'); });
  window.BG.promptInstall = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) { /* ignore */ } deferred = null; window.BG.canInstall = false; schedule(); };

  /* ---------- boot ---------- */
  async function boot() {
    buildNav();
    try { await Store.load(); } catch (e) { console.error(e); document.getElementById('page').innerHTML = '<div class="card"><h3>Storage unavailable</h3><p>Your browser blocked local storage, so data cannot be saved.</p></div>'; }
    applyTheme(); applyBrand();
    Store.on(schedule);
    window.addEventListener('hashchange', render);
    document.getElementById('app').hidden = false;
    render();
    document.getElementById('addTop').onclick = () => UI.taskEditor(E.todayOf(S));
    document.getElementById('modeTop').onclick = () => { Store.saveSettings({ theme: isDark() ? 'light' : 'dark' }); };
    document.getElementById('installTop').onclick = () => window.BG.promptInstall();
    document.getElementById('topAvatarBtn').onclick = () => { location.hash = '#settings'; };
    await window.BG.showSplash(false);
    Notify.start();
    let day = U.today();
    setInterval(() => { const t = U.today(); if (t !== day) { day = t; Store.changed(); } }, 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { const t = U.today(); if (t !== day) { day = t; } Store.changed(); } });
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker not registered:', err));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
