/* db.js – permanent offline storage. IndexedDB first, localStorage as fallback. */
(function () {
  const NAME = 'bloom-grow-db', VER = 1;
  const STORES = { tasks: 'id', habits: 'id', habitLogs: 'key', subjects: 'id', blocks: 'id', studyLogs: 'id', kv: 'key' };
  let db = null, mode = 'idb';

  function lsKey(s) { return 'bloomgrow.' + s; }
  const ls = {
    all(s) { try { return JSON.parse(localStorage.getItem(lsKey(s)) || '[]'); } catch (e) { return []; } },
    save(s, arr) { localStorage.setItem(lsKey(s), JSON.stringify(arr)); }
  };

  function open() {
    return new Promise(resolve => {
      if (!('indexedDB' in window)) { mode = 'ls'; return resolve(); }
      let req;
      try { req = indexedDB.open(NAME, VER); } catch (e) { mode = 'ls'; return resolve(); }
      req.onupgradeneeded = () => {
        const d = req.result;
        Object.keys(STORES).forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: STORES[s] }); });
      };
      req.onsuccess = () => { db = req.result; db.onversionchange = () => db.close(); resolve(); };
      req.onerror = () => { mode = 'ls'; resolve(); };
      req.onblocked = () => { mode = 'ls'; resolve(); };
    });
  }
  function tx(store, rw) { return db.transaction(store, rw ? 'readwrite' : 'readonly').objectStore(store); }
  function wrap(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

  const DB = {
    open,
    get mode() { return mode; },
    async getAll(store) {
      if (mode === 'ls') return ls.all(store);
      return wrap(tx(store).getAll());
    },
    async put(store, obj) {
      if (mode === 'ls') { const a = ls.all(store), k = STORES[store]; const i = a.findIndex(x => x[k] === obj[k]); i >= 0 ? a[i] = obj : a.push(obj); return ls.save(store, a); }
      return wrap(tx(store, true).put(obj));
    },
    async del(store, key) {
      if (mode === 'ls') { const k = STORES[store]; return ls.save(store, ls.all(store).filter(x => x[k] !== key)); }
      return wrap(tx(store, true).delete(key));
    },
    async clear(store) {
      if (mode === 'ls') return ls.save(store, []);
      return wrap(tx(store, true).clear());
    },
    async bulk(store, arr) {
      if (mode === 'ls') { return ls.save(store, arr); }
      return new Promise((res, rej) => {
        const t = db.transaction(store, 'readwrite'), o = t.objectStore(store);
        arr.forEach(x => o.put(x));
        t.oncomplete = () => res(); t.onerror = () => rej(t.error);
      });
    },
    stores: Object.keys(STORES)
  };
  (window.BG = window.BG || {}).DB = DB;
})();
