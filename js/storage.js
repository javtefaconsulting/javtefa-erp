/* js/storage.js - ERP AutoSave v2. Debe cargarse PRIMERO, en el <head>. */
/*! ERP AutoSave v2 - JAVTEFA
 * Guarda en IndexedDB (cientos de MB; sobrevive a cierres, apagones y reinicios).
 * Se coloca DETRAS de localStorage: el resto del ERP no cambia. Nunca lanza
 * "almacenamiento lleno" a la aplicacion. Reglas de seguridad:
 *  - Lo guardado en IndexedDB manda sobre todo.
 *  - Antes de terminar de cargar, ninguna escritura puede pisar datos existentes.
 *  - Lo grande se borra de localStorage solo DESPUES de confirmar que quedo en IndexedDB.
 */
(function (global) {
  'use strict';
  if (global.ERPStorage) return;

  var DB_NAME = 'erp_autosave_v1', KV = 'kv', META = 'meta';
  var FLUSH_MS = 250, SAFETY_MS = 5000, FILE_BACKUP_MS = 30000;
  var MIRROR_MAX = 200000; // solo se espeja en localStorage lo pequeno

  var lsObj = null;
  try { lsObj = global.localStorage; } catch (e) { /* bloqueado */ }

  function natOf(P) {
    var d = Object.getOwnPropertyDescriptor(P, 'length');
    return { get: P.getItem, set: P.setItem, remove: P.removeItem, clear: P.clear,
             key: P.key, len: d && d.get, lenDesc: d };
  }
  var nat = natOf(global.Storage.prototype);
  var patched = [];                  // ventanas donde se reemplazo localStorage

  var mem = new Map();               // fuente de verdad en memoria (lectura sincrona)
  var seed = null;                   // copia inicial de localStorage (datos anteriores)
  var early = new Set();             // claves tocadas antes de terminar la carga
  var dirty = new Map();             // pendientes de grabar: clave -> 'set' | 'del'
  var keysCache = null;
  var ready = false, mode = 'iniciando', db = null, timer = null, fileTimer = null;
  var lastSaved = null, lastError = null, persisted = null, fileHandle = null;

  /* ---------- Semilla: lo que ya habia en localStorage ---------- */
  if (lsObj && nat.len) {
    try {
      var n = nat.len.call(lsObj);
      for (var i = 0; i < n; i++) {
        var k0 = nat.key.call(lsObj, i);
        if (k0 !== null) mem.set(k0, nat.get.call(lsObj, k0));
      }
    } catch (e) { /* ignorar */ }
  }
  seed = new Map(mem);

  /* ---------- Espejo pequeno en localStorage ---------- */
  function mirrorSet(k, v) {
    if (!lsObj || !ready) return;          // antes de estar listo no se toca localStorage
    if (v.length > MIRROR_MAX) return;     // lo grande vive solo en IndexedDB
    try { nat.set.call(lsObj, k, v); }
    catch (e) { try { nat.remove.call(lsObj, k); } catch (_) {} }
  }
  function mirrorRemove(k) {
    if (!lsObj || !ready) return;
    try { nat.remove.call(lsObj, k); } catch (e) {}
  }

  /* ---------- Operaciones sobre el almacen ---------- */
  function schedule() {
    if (!ready || !db || timer) return;
    timer = setTimeout(function () { timer = null; flush(); }, FLUSH_MS);
  }
  function mark(k, op) { dirty.set(k, op); if (!ready) early.add(k); schedule(); }

  function sGet(k) { k = String(k); return mem.has(k) ? mem.get(k) : null; }
  function sSet(k, v) {
    k = String(k); v = String(v);
    mem.set(k, v); keysCache = null; mirrorSet(k, v); mark(k, 'set');
  }
  function sRemove(k) {
    k = String(k);
    mem.delete(k); keysCache = null; mirrorRemove(k); mark(k, 'del');
  }
  function sClear() {
    mem.forEach(function (_, k) { mark(k, 'del'); });
    mem.clear(); keysCache = null;
    if (ready && lsObj) { try { nat.clear.call(lsObj); } catch (e) {} }
  }
  function sKey(i) {
    if (!keysCache) keysCache = Array.from(mem.keys());
    var v = keysCache[Number(i)];
    return v === undefined ? null : v;
  }

  /* ---------- Reemplazo de localStorage en una ventana (principal o iframe) ---------- */
  function install(win) {
    var ls, P;
    try { ls = win.localStorage; P = win.Storage.prototype; } catch (e) { return; }
    if (!ls || win.__erpStorageInstalled) return;
    win.__erpStorageInstalled = true;
    var n0 = (win === global) ? nat : natOf(P);
    var is = function (o) { return o === ls; };
    P.getItem = function (k) { return is(this) ? sGet(k) : n0.get.call(this, k); };
    P.setItem = function (k, v) { return is(this) ? sSet(k, v) : n0.set.call(this, k, v); };
    P.removeItem = function (k) { return is(this) ? sRemove(k) : n0.remove.call(this, k); };
    P.clear = function () { return is(this) ? sClear() : n0.clear.call(this); };
    P.key = function (i) { return is(this) ? sKey(i) : n0.key.call(this, i); };
    if (n0.len) {
      Object.defineProperty(P, 'length', {
        configurable: true,
        get: function () { return is(this) ? mem.size : n0.len.call(this); }
      });
    }
    patched.push({ P: P, n: n0 });
  }
  function uninstallAll() {
    patched.forEach(function (p) {
      try {
        p.P.getItem = p.n.get; p.P.setItem = p.n.set; p.P.removeItem = p.n.remove;
        p.P.clear = p.n.clear; p.P.key = p.n.key;
        if (p.n.lenDesc) Object.defineProperty(p.P, 'length', p.n.lenDesc);
      } catch (e) {}
    });
    patched = [];
  }
  install(global);

  /* ---------- IndexedDB ---------- */
  function openDB() {
    return new Promise(function (res, rej) {
      if (!global.indexedDB) return rej(new Error('IndexedDB no disponible en este navegador'));
      var rq = global.indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function () {
        var d = rq.result;
        if (!d.objectStoreNames.contains(KV)) d.createObjectStore(KV);
        if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
      rq.onblocked = function () { rej(new Error('IndexedDB bloqueada por otra pestana')); };
    });
  }
  function readAll(store) {
    return new Promise(function (res, rej) {
      var out = new Map();
      var tx = db.transaction(store, 'readonly');
      var rq = tx.objectStore(store).openCursor();
      rq.onsuccess = function () { var c = rq.result; if (c) { out.set(c.key, c.value); c.continue(); } };
      tx.oncomplete = function () { res(out); };
      tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }
  function metaPut(k, v) {
    return new Promise(function (res, rej) {
      var tx = db.transaction(META, 'readwrite');
      tx.objectStore(META).put(v, k);
      tx.oncomplete = res; tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }
  function metaGet(k) {
    return new Promise(function (res, rej) {
      var tx = db.transaction(META, 'readonly');
      var rq = tx.objectStore(META).get(k);
      tx.oncomplete = function () { res(rq.result); };
      tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }

  /* ---------- Grabacion ---------- */
  function flush() {
    if (!ready || !db || !dirty.size) return Promise.resolve();
    var batch = dirty; dirty = new Map();
    return new Promise(function (res, rej) {
      var tx;
      try { tx = db.transaction(KV, 'readwrite', { durability: 'strict' }); }
      catch (e) { tx = db.transaction(KV, 'readwrite'); }
      var st = tx.objectStore(KV);
      batch.forEach(function (op, k) {
        if (op === 'set' && mem.has(k)) st.put(mem.get(k), k); else st.delete(k);
      });
      tx.oncomplete = res;
      tx.onerror = tx.onabort = function () { rej(tx.error || new Error('Transaccion cancelada')); };
    }).then(function () {
      lastSaved = new Date(); lastError = null;
      // Ya esta confirmado en IndexedDB: se puede liberar localStorage de lo grande
      batch.forEach(function (op, k) {
        var v = mem.get(k);
        if (op === 'set' && v !== undefined && v.length > MIRROR_MAX) mirrorRemove(k);
      });
      banner(null);
      emit('erp-storage-saved', { at: lastSaved });
      scheduleFileBackup();
    }, function (e) {
      batch.forEach(function (op, k) { if (!dirty.has(k)) dirty.set(k, op); }); // reintentar
      fail(e);
    });
  }
  function flushNow() {
    if (timer) { clearTimeout(timer); timer = null; }
    return flush();
  }
  function fail(e) {
    lastError = e || new Error('Error de almacenamiento');
    try { console.error('[ERPStorage]', lastError); } catch (_) {}
    banner('No se pudo guardar en el disco del equipo.');
    emit('erp-storage-error', { error: lastError });
  }
  function emit(name, detail) {
    try { global.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {}
  }

  /* ---------- Aviso visible solo si de verdad falla el guardado ---------- */
  function banner(msg) {
    function go() {
      var b = document.getElementById('erp-storage-banner');
      if (!msg) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('div');
        b.id = 'erp-storage-banner';
        b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;background:#b91c1c;' +
          'color:#fff;padding:10px 14px;border-radius:8px;font:600 13px system-ui,sans-serif;' +
          'box-shadow:0 4px 14px rgba(0,0,0,.3);max-width:360px';
        document.body.appendChild(b);
      }
      b.textContent = msg + ' ';
      var a = document.createElement('button');
      a.textContent = 'Descargar respaldo';
      a.style.cssText = 'margin-left:6px;padding:4px 8px;border:0;border-radius:6px;cursor:pointer;font-weight:700';
      a.onclick = exportBackup;
      b.appendChild(a);
    }
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }

  /* ---------- Respaldo manual ---------- */
  function snapshot() {
    var data = {};
    mem.forEach(function (v, k) { data[k] = v; });
    return { app: 'JAVTEFA ERP', formato: 1, guardado: new Date().toISOString(), data: data };
  }
  function exportBackup() {
    var s = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    var blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'respaldo-erp-' + s + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* ---------- Respaldo automatico a un archivo del disco (Chrome / Edge) ---------- */
  function backupPermission(ask) {
    if (!fileHandle) return Promise.resolve(false);
    var o = { mode: 'readwrite' };
    return fileHandle.queryPermission(o).then(function (p) {
      if (p === 'granted') return true;
      return ask ? fileHandle.requestPermission(o).then(function (q) { return q === 'granted'; }) : false;
    });
  }
  function writeFileBackup() {
    return backupPermission(false).then(function (ok) {
      if (!ok) return false;
      return fileHandle.createWritable().then(function (w) {
        return w.write(JSON.stringify(snapshot())).then(function () { return w.close(); });
      }).then(function () { return true; });
    }).catch(function (e) { try { console.warn('[ERPStorage] respaldo a archivo:', e); } catch (_) {} return false; });
  }
  function scheduleFileBackup() {
    if (!fileHandle || fileTimer) return;
    fileTimer = setTimeout(function () { fileTimer = null; writeFileBackup(); }, FILE_BACKUP_MS);
  }
  function chooseBackupFile() {   // requiere un clic del usuario
    if (!global.showSaveFilePicker) {
      return Promise.reject(new Error('Use Chrome o Edge para el respaldo automatico a archivo.'));
    }
    return global.showSaveFilePicker({
      suggestedName: 'ERP-autorespaldo.json',
      types: [{ description: 'Respaldo JSON', accept: { 'application/json': ['.json'] } }]
    }).then(function (h) {
      fileHandle = h;
      return metaPut('backupHandle', h);
    }).then(writeFileBackup);
  }
  function reconnectBackupFile() { // tras reiniciar el navegador hay que reconfirmar con un clic
    return backupPermission(true).then(function (ok) { return ok ? writeFileBackup() : false; });
  }

  /* ---------- Arranque ---------- */
  var readyPromise = openDB().then(function (d) {
    db = d;
    db.onversionchange = function () { db.close(); };
    return readAll(KV);
  }).then(function (idb) {
    // 1) Lo guardado en IndexedDB manda
    idb.forEach(function (v, k) { mem.set(k, v); dirty.delete(k); });
    // 2) Escrituras tempranas no pueden pisar datos que ya existian
    early.forEach(function (k) {
      if (!idb.has(k) && seed.has(k)) {
        mem.set(k, seed.get(k)); dirty.delete(k);
        try { console.warn('[ERPStorage] escritura temprana ignorada para proteger datos:', k); } catch (_) {}
      }
    });
    // 3) Todo lo que aun no esta en IndexedDB se migra
    mem.forEach(function (_, k) { if (!idb.has(k)) dirty.set(k, 'set'); });
    keysCache = null; ready = true; mode = 'indexeddb';
    early.forEach(function (k) { if (mem.has(k) && !seed.has(k)) mirrorSet(k, mem.get(k)); });
    early.clear();
    metaGet('backupHandle').then(function (h) { fileHandle = h || null; }, function () {});
    if (global.navigator.storage && global.navigator.storage.persist) {
      global.navigator.storage.persist().then(function (p) { persisted = p; }, function () {});
    }
    return flush();
  }).catch(function (e) {
    // Sin IndexedDB: el ERP vuelve a funcionar como antes (localStorage directo)
    ready = true; mode = 'solo-localStorage';
    uninstallAll();
    mem.forEach(function (v, k) { try { nat.set.call(lsObj, k, v); } catch (_) {} });
    fail(e);
  }).then(function () {
    emit('erp-storage-ready', { mode: mode });
    return { mode: mode, claves: mem.size };
  });

  /* ---------- Grabar ante cualquier cierre o cambio de pestana ---------- */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushNow();
  });
  global.addEventListener('pagehide', flushNow);
  global.addEventListener('beforeunload', flushNow);
  setInterval(function () { if (ready && dirty.size) flush(); }, SAFETY_MS);

  /* ---------- API publica ---------- */
  global.ERPStorage = {
    ready: readyPromise,
    attach: install,                       // para iframes del mismo origen
    flush: flushNow,
    keys: function () { return Array.from(mem.keys()); },
    exportBackup: exportBackup,
    chooseBackupFile: chooseBackupFile,
    reconnectBackupFile: reconnectBackupFile,
    usage: function () {
      return global.navigator.storage && global.navigator.storage.estimate
        ? global.navigator.storage.estimate() : Promise.resolve(null);
    },
    status: function () {
      return {
        modo: mode, listo: ready, claves: mem.size, pendientes: dirty.size,
        ultimoGuardado: lastSaved, error: lastError ? lastError.message : null,
        almacenamientoPersistente: persisted, respaldoEnArchivo: !!fileHandle
      };
    }
  };
})(window);

/* ---- Pegamento con la pantalla "Copia de seguridad" ---- */
window.erpRefrescarEstadoGuardado = function () {
  var el = document.getElementById('erpBkFileInfo');
  if (!el || !window.ERPStorage) return;
  var s = ERPStorage.status();
  var t = s.ultimoGuardado ? s.ultimoGuardado.toLocaleTimeString('es-EC') : '\u2014';
  el.textContent = 'Disco del equipo: ' + (s.modo === 'indexeddb' ? 'autoguardado activo' : s.modo) +
    ' \u00b7 \u00faltimo guardado ' + t +
    (s.almacenamientoPersistente ? ' \u00b7 protegido contra borrado autom\u00e1tico' : '') +
    ' \u00b7 respaldo en archivo: ' + (s.respaldoEnArchivo ? 'configurado' : 'no configurado');
};
window.erpElegirArchivoRespaldo = function () {
  ERPStorage.chooseBackupFile().then(function () {
    if (window.toast) toast('Autorespaldo en archivo activado');
    erpRefrescarEstadoGuardado();
  }).catch(function (e) {
    if (e && e.name === 'AbortError') return;
    if (window.toast) toast(e && e.message ? e.message : 'No se pudo configurar el archivo', true);
  });
};
window.erpReconectarArchivoRespaldo = function () {
  ERPStorage.reconnectBackupFile().then(function (ok) {
    if (window.toast) toast(ok ? 'Respaldo en archivo reconectado' : 'No hay archivo de respaldo configurado', !ok);
    erpRefrescarEstadoGuardado();
  });
};
window.addEventListener('erp-storage-saved', function () { window.erpRefrescarEstadoGuardado(); });
window.addEventListener('erp-storage-ready', function () { window.erpRefrescarEstadoGuardado(); });
