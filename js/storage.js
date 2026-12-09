/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* js/storage.js - ERP AutoSave v3 (auditado). Debe cargarse PRIMERO, en el <head>. */
/*! ERP AutoSave v3 - JAVTEFA
 * Guarda en IndexedDB (cientos de MB; sobrevive a cierres, apagones y reinicios).
 * Se coloca DETRAS de localStorage: el resto del ERP no cambia. Nunca lanza
 * "almacenamiento lleno" a la aplicacion. Reglas de seguridad:
 *  - Lo guardado en IndexedDB manda sobre todo.
 *  - Antes de terminar de cargar, ninguna escritura puede pisar datos existentes.
 *  - Lo grande se borra de localStorage solo DESPUES de confirmar que quedo en IndexedDB.
 *
 * CAMBIOS v3 (auditoria Ecuador: LOPDP / SRI Reglamento de Comprobantes art. 41):
 *  1. Cifrado en reposo AES-GCM 256 (WebCrypto). La clave es NO exportable y vive en IndexedDB (store 'meta').
 *     Protege copias de disco/perfil; NO protege contra codigo JS ejecutandose dentro del mismo origen.
 *  2. Historial inmutable (store 'hist'): antes de reemplazar o borrar una clave se conserva la version anterior
 *     (primera del dia + toda eliminacion), con usuario, fecha y hora. Retencion: 7 anios.
 *     Diarias 30 dias; luego solo la del dia 01 de cada mes (las eliminaciones se conservan los 7 anios).
 *  3. Claves sensibles (clave/pass/token/p12/cert/banco/usuarios) ya NO se espejan en localStorage en texto plano.
 *  4. Respaldos (manual y a archivo) se cifran con una clave del usuario (PBKDF2-SHA256 + AES-GCM).
 *  5. Esquema IndexedDB v1 -> v2 (solo se AGREGA el store 'hist'; 'kv' y 'meta' no cambian). Datos v1 se migran solos.
 */
(function (global) {
  'use strict';
  if (global.ERPStorage) return;

  var DB_NAME = 'erp_autosave_v1', DB_VER = 2, KV = 'kv', META = 'meta', HIST = 'hist';
  var FLUSH_MS = 250, SAFETY_MS = 5000, FILE_BACKUP_MS = 30000;
  var MIRROR_MAX = 200000;                 // solo se espeja en localStorage lo pequeno
  var RETENCION_ANIOS = 7;                 // SRI: Reglamento de Comprobantes de Venta, Retencion y Doc. Complementarios, art. 41
  var HIST_DIARIO_DIAS = 30;
  var PBKDF2_ITER = 310000;
  var SENSIBLE = /clave|pass|pwd|token|secret|p12|cert|banc|cuenta|tarjeta|jv_cloud|usuario|users?\b/i;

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
  var illegible = new Set();         // claves cifradas que no se pudieron descifrar (no se tocan)
  var keysCache = null;
  var ready = false, mode = 'iniciando', db = null, timer = null, fileTimer = null, inflight = null;
  var lastSaved = null, lastError = null, persisted = null, fileHandle = null, backupPass = null;
  var subtle = global.crypto && global.crypto.subtle, dek = null;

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

  /* ---------- Espejo pequeno en localStorage (nunca claves sensibles) ---------- */
  function mirrorSet(k, v) {
    if (!lsObj || !ready) return;          // antes de estar listo no se toca localStorage
    if (v.length > MIRROR_MAX || SENSIBLE.test(k)) return;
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
    mem.forEach(function (_, k) { mark(k, 'del'); });   // la version anterior queda en 'hist'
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
      var rq = global.indexedDB.open(DB_NAME, DB_VER);
      rq.onupgradeneeded = function () {
        var d = rq.result;
        if (!d.objectStoreNames.contains(KV)) d.createObjectStore(KV);
        if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
        if (!d.objectStoreNames.contains(HIST)) d.createObjectStore(HIST);   // v2: historial inmutable
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
      // No se rechaza: se espera a que se cierren las otras pestanas (evita caer a modo localStorage)
      rq.onblocked = function () { banner('Cierre las demas pestanas del ERP para actualizar el almacenamiento.'); };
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

  /* ---------- Cifrado en reposo (AES-GCM 256, clave no exportable) ---------- */
  function initDek() {
    if (!subtle) return Promise.resolve();   // contexto no seguro (http): se guarda sin cifrar y se informa en status()
    return metaGet('dek').then(function (k) {
      if (k) { dek = k; return; }
      return subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']).then(function (nk) {
        return metaPut('dek', nk).then(function () { dek = nk; });   // solo se usa si quedo persistida
      });
    }).catch(function (e) { dek = null; try { console.warn('[ERPStorage] sin cifrado en reposo:', e); } catch (_) {} });
  }
  function enc(str) {
    if (!dek) return Promise.resolve(str);
    var iv = global.crypto.getRandomValues(new Uint8Array(12));
    return subtle.encrypt({ name: 'AES-GCM', iv: iv }, dek, new TextEncoder().encode(str))
      .then(function (ct) { return { e: 1, iv: iv, ct: ct }; });
  }
  function esCifrado(v) { return !!(v && typeof v === 'object' && v.e === 1); }
  function dec(v) {
    if (!esCifrado(v)) return Promise.resolve(v);
    if (!dek) return Promise.reject(new Error('clave de cifrado no disponible'));
    return subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, dek, v.ct).then(function (b) { return new TextDecoder().decode(b); });
  }
  function descifrarTodo(raw) {
    var plain = new Map(), legacy = new Set(), jobs = [];
    raw.forEach(function (v, k) {
      jobs.push(dec(v).then(function (s) {
        plain.set(k, s);
        if (!esCifrado(v) && dek) legacy.add(k);          // dato v1 en texto plano: se re-guarda cifrado
      }, function (e) {
        illegible.add(k);
        try { console.error('[ERPStorage] no se pudo descifrar (se conserva intacto):', k, e); } catch (_) {}
      }));
    });
    return Promise.all(jobs).then(function () { return { plain: plain, legacy: legacy }; });
  }

  /* ---------- Grabacion (con historial de la version anterior) ---------- */
  function usuarioActual() { try { return global.sessionStorage.getItem('jv5_u') || ''; } catch (e) { return ''; } }

  function commit(items) {
    return new Promise(function (res, rej) {
      var tx;
      try { tx = db.transaction([KV, HIST], 'readwrite', { durability: 'strict' }); }
      catch (e) { tx = db.transaction([KV, HIST], 'readwrite'); }
      var st = tx.objectStore(KV), hs = tx.objectStore(HIST);
      var iso = new Date().toISOString(), dia = iso.slice(0, 10), usr = usuarioActual();
      items.forEach(function (it) {
        var g = st.get(it.k);
        g.onsuccess = function () {
          var old = g.result;
          if (old !== undefined && (esCifrado(old) || (typeof old === 'string' && !dek))) {
            var borrado = (it.op === 'del');
            // set: una version por dia (la previa al primer cambio del dia). del: siempre, con marca de tiempo.
            var r = hs.add({ k: it.k, at: iso, usr: usr, accion: it.op, v: old }, it.k + '|' + (borrado ? iso : dia));
            r.onerror = function (ev) { ev.preventDefault(); ev.stopPropagation(); };   // ya existia la del dia: es normal
          }
          if (it.op === 'set') st.put(it.v, it.k); else st.delete(it.k);
        };
      });
      tx.oncomplete = res;
      tx.onerror = tx.onabort = function () { rej(tx.error || new Error('Transaccion cancelada')); };
    });
  }

  function flush() {
    if (!ready || !db || !dirty.size) return Promise.resolve();
    if (inflight) return inflight.then(function () { return flush(); });
    var batch = dirty; dirty = new Map();
    var jobs = [];
    batch.forEach(function (op, k) {
      if (op === 'set' && mem.has(k)) jobs.push(enc(mem.get(k)).then(function (v) { return { k: k, op: 'set', v: v }; }));
      else jobs.push(Promise.resolve({ k: k, op: 'del' }));
    });
    inflight = Promise.all(jobs).then(commit).then(function () {
      lastSaved = new Date(); lastError = null;
      // Confirmado en IndexedDB: se libera localStorage de lo grande y de lo sensible
      batch.forEach(function (op, k) {
        var v = mem.get(k);
        if (op === 'set' && v !== undefined && dek && (v.length > MIRROR_MAX || SENSIBLE.test(k))) mirrorRemove(k);
        else if (op === 'set' && v !== undefined && v.length > MIRROR_MAX) mirrorRemove(k);
      });
      banner(null);
      emit('erp-storage-saved', { at: lastSaved });
      scheduleFileBackup();
    }, function (e) {
      batch.forEach(function (op, k) { if (!dirty.has(k)) dirty.set(k, op); }); // reintentar
      fail(e);
    }).then(function () { inflight = null; });
    return inflight;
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

  /* ---------- Historial: consulta y depuracion por retencion ---------- */
  function historial(clave) {   // -> Promise<[id de version]>; usar leerVersion(id) para ver el contenido
    return new Promise(function (res, rej) {
      if (!db) return res([]);
      var out = [], tx = db.transaction(HIST, 'readonly');
      var rq = tx.objectStore(HIST).openKeyCursor(IDBKeyRange.bound(clave + '|', clave + '|\uffff'));
      rq.onsuccess = function () { var c = rq.result; if (c) { out.push(c.key); c.continue(); } };
      tx.oncomplete = function () { res(out); };
      tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }
  function leerVersion(id) {    // -> Promise<{k, at, usr, accion, valor}>
    return new Promise(function (res, rej) {
      var tx = db.transaction(HIST, 'readonly'), rq = tx.objectStore(HIST).get(id);
      tx.oncomplete = function () {
        var r = rq.result; if (!r) return res(null);
        dec(r.v).then(function (s) { res({ k: r.k, at: r.at, usr: r.usr, accion: r.accion, valor: s }); }, rej);
      };
      tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }
  function depurarHistorial() {
    // Solo se eliminan COPIAS historicas vencidas (>7 anios) o diarias redundantes (>30 dias, que no sean dia 01).
    // Nunca se toca el almacen vigente 'kv'.
    if (!db) return;
    try {
      var ahora = Date.now(), l7 = ahora - RETENCION_ANIOS * 365.25 * 864e5, l30 = ahora - HIST_DIARIO_DIAS * 864e5;
      var tx = db.transaction(HIST, 'readwrite'), st = tx.objectStore(HIST), rq = st.openKeyCursor();
      rq.onsuccess = function () {
        var c = rq.result; if (!c) return;
        var key = String(c.key), seg = key.slice(key.lastIndexOf('|') + 1), t = Date.parse(seg);
        if (!isNaN(t)) {
          var esDel = seg.length > 10;
          if (t < l7 || (t < l30 && !esDel && seg.slice(8, 10) !== '01')) st.delete(c.key);
        }
        c.continue();
      };
    } catch (e) {}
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

  /* ---------- Respaldos cifrados (clave del usuario, PBKDF2-SHA256 + AES-GCM) ---------- */
  function b64(buf) {
    var u = new Uint8Array(buf), s = '', i;
    for (i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(s), u = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function claveDesde(pass, salt, iter) {
    return subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function cifrarRespaldo(texto, pass) {
    if (!subtle) return Promise.reject(new Error('El navegador no permite cifrar (use https).'));
    var salt = global.crypto.getRandomValues(new Uint8Array(16)), iv = global.crypto.getRandomValues(new Uint8Array(12));
    return claveDesde(pass, salt, PBKDF2_ITER).then(function (k) {
      return subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(texto));
    }).then(function (ct) {
      return JSON.stringify({ app: 'JAVTEFA ERP', formato: 2, cifrado: 'AES-256-GCM/PBKDF2-SHA256', iter: PBKDF2_ITER,
                              salt: b64(salt), iv: b64(iv), ct: b64(ct) });
    });
  }
  function descifrarRespaldo(json, pass) {   // -> Promise<string> con el JSON del respaldo en claro (formato 1)
    var o = typeof json === 'string' ? JSON.parse(json) : json;
    if (!o || o.formato !== 2) return Promise.resolve(typeof json === 'string' ? json : JSON.stringify(json));
    return claveDesde(pass, unb64(o.salt), o.iter).then(function (k) {
      return subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k, unb64(o.ct));
    }).then(function (b) { return new TextDecoder().decode(b); },
            function () { throw new Error('Clave incorrecta o respaldo danado'); });
  }

  function snapshot() {
    var data = {};
    mem.forEach(function (v, k) { data[k] = v; });
    return { app: 'JAVTEFA ERP', formato: 1, guardado: new Date().toISOString(), data: data };
  }
  function descargar(texto) {
    var s = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    var blob = new Blob([texto], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'respaldo-erp-' + s + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function exportBackup() {
    var pass = global.prompt('Clave para CIFRAR el respaldo (minimo 8 caracteres).\nDejela vacia solo si acepta descargarlo SIN cifrar (contiene datos personales):', '');
    if (pass === null) return;                                   // cancelado
    if (pass && pass.length < 8) { global.alert('La clave debe tener al menos 8 caracteres.'); return; }
    var texto = JSON.stringify(snapshot());
    if (!pass) {
      if (!global.confirm('El respaldo se descargara SIN cifrar. Protejalo: contiene datos personales (LOPDP). ¿Continuar?')) return;
      descargar(texto); return;
    }
    cifrarRespaldo(texto, pass).then(descargar, function (e) { global.alert(e && e.message ? e.message : 'No se pudo cifrar el respaldo'); });
  }

  /* ---------- Respaldo automatico a un archivo del disco (Chrome / Edge) - siempre cifrado ---------- */
  function pedirClaveArchivo() {
    var p = global.prompt('Clave para cifrar el respaldo automatico en archivo (minimo 8 caracteres).\nSe pedira de nuevo al reabrir el navegador:', '');
    if (!p || p.length < 8) throw new Error('Se requiere una clave de al menos 8 caracteres para el respaldo en archivo.');
    backupPass = p;
  }
  function backupPermission(ask) {
    if (!fileHandle) return Promise.resolve(false);
    var o = { mode: 'readwrite' };
    return fileHandle.queryPermission(o).then(function (p) {
      if (p === 'granted') return true;
      return ask ? fileHandle.requestPermission(o).then(function (q) { return q === 'granted'; }) : false;
    });
  }
  function writeFileBackup() {
    if (!backupPass) return Promise.resolve(false);
    return backupPermission(false).then(function (ok) {
      if (!ok) return false;
      return cifrarRespaldo(JSON.stringify(snapshot()), backupPass).then(function (txt) {
        return fileHandle.createWritable().then(function (w) {
          return w.write(txt).then(function () { return w.close(); });
        });
      }).then(function () { return true; });
    }).catch(function (e) { try { console.warn('[ERPStorage] respaldo a archivo:', e); } catch (_) {} return false; });
  }
  function scheduleFileBackup() {
    if (!fileHandle || !backupPass || fileTimer) return;
    fileTimer = setTimeout(function () { fileTimer = null; writeFileBackup(); }, FILE_BACKUP_MS);
  }
  function chooseBackupFile() {   // requiere un clic del usuario
    if (!global.showSaveFilePicker) {
      return Promise.reject(new Error('Use Chrome o Edge para el respaldo automatico a archivo.'));
    }
    return global.showSaveFilePicker({
      suggestedName: 'ERP-autorespaldo.json',
      types: [{ description: 'Respaldo JSON cifrado', accept: { 'application/json': ['.json'] } }]
    }).then(function (h) {
      fileHandle = h;
      pedirClaveArchivo();
      return metaPut('backupHandle', h);
    }).then(writeFileBackup);
  }
  function reconnectBackupFile() { // tras reiniciar el navegador hay que reconfirmar con un clic
    return backupPermission(true).then(function (ok) {
      if (!ok) return false;
      if (!backupPass) pedirClaveArchivo();
      return writeFileBackup();
    });
  }

  /* ---------- Arranque ---------- */
  var readyPromise = openDB().then(function (d) {
    db = d;
    db.onversionchange = function () { db.close(); };
    return initDek();
  }).then(function () {
    return readAll(KV);
  }).then(descifrarTodo).then(function (r) {
    var idb = r.plain;
    // 1) Lo guardado en IndexedDB manda
    idb.forEach(function (v, k) { mem.set(k, v); dirty.delete(k); });
    // 2) Escrituras tempranas no pueden pisar datos que ya existian (ni los ilegibles)
    early.forEach(function (k) {
      if (!idb.has(k) && (seed.has(k) || illegible.has(k))) {
        if (seed.has(k)) mem.set(k, seed.get(k)); else mem.delete(k);
        dirty.delete(k);
        try { console.warn('[ERPStorage] escritura temprana ignorada para proteger datos:', k); } catch (_) {}
      }
    });
    // 3) Todo lo que aun no esta en IndexedDB se migra; lo que estaba en texto plano se re-guarda cifrado
    mem.forEach(function (_, k) { if (!idb.has(k) && !illegible.has(k)) dirty.set(k, 'set'); });
    r.legacy.forEach(function (k) { dirty.set(k, 'set'); });
    keysCache = null; ready = true; mode = 'indexeddb';
    early.forEach(function (k) { if (mem.has(k) && !seed.has(k)) mirrorSet(k, mem.get(k)); });
    early.clear();
    metaGet('backupHandle').then(function (h) { fileHandle = h || null; }, function () {});
    if (global.navigator.storage && global.navigator.storage.persist) {
      global.navigator.storage.persist().then(function (p) { persisted = p; }, function () {});
    }
    setTimeout(depurarHistorial, 15000);
    banner(null);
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
    descifrarRespaldo: descifrarRespaldo,  // para la pantalla de restauracion: respaldos formato 2 (cifrados)
    chooseBackupFile: chooseBackupFile,
    reconnectBackupFile: reconnectBackupFile,
    historial: historial,                  // versiones anteriores de una clave (pista de auditoria)
    leerVersion: leerVersion,
    usage: function () {
      return global.navigator.storage && global.navigator.storage.estimate
        ? global.navigator.storage.estimate() : Promise.resolve(null);
    },
    status: function () {
      return {
        modo: mode, listo: ready, claves: mem.size, pendientes: dirty.size,
        ultimoGuardado: lastSaved, error: lastError ? lastError.message : null,
        almacenamientoPersistente: persisted, respaldoEnArchivo: !!fileHandle,
        cifradoEnReposo: !!dek, clavesIlegibles: illegible.size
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
    ' \u00b7 cifrado en reposo: ' + (s.cifradoEnReposo ? 's\u00ed' : 'NO') +
    ' \u00b7 \u00faltimo guardado ' + t +
    (s.almacenamientoPersistente ? ' \u00b7 protegido contra borrado autom\u00e1tico' : '') +
    ' \u00b7 respaldo en archivo: ' + (s.respaldoEnArchivo ? 'configurado' : 'no configurado');
};
window.erpElegirArchivoRespaldo = function () {
  ERPStorage.chooseBackupFile().then(function () {
    if (window.toast) toast('Autorespaldo en archivo activado (cifrado)');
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
  }).catch(function (e) {
    if (window.toast) toast(e && e.message ? e.message : 'No se pudo reconectar', true);
  });
};
window.addEventListener('erp-storage-saved', function () { window.erpRefrescarEstadoGuardado(); });
window.addEventListener('erp-storage-ready', function () { window.erpRefrescarEstadoGuardado(); });