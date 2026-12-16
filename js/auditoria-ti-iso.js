/* JAVTEFA ERP - Modulo Auditoria TI, Forense e ISO - Pestana "7. TI, Forense e ISO"
   Sub-cedulas: F-1 (NIA 240/UAFE), TI-1 (Informatica/LOPDP), ISO-1 (ISO 9001/14001/MAATE) */
(function () {
  'use strict';
  if (window.__JAUD_TI_LOADED__) return;
  window.__JAUD_TI_LOADED__ = true;

  var DBN = 'javtefa_auditoria', SEC = 'sec-cAuditoria';
  var V = { sub: 'F1', activo: false, st: null, stKey: null, seals: [], res: null };
  var LBL = { cumple: 'Cumple', observacion: 'Observación', nc: 'No Conformidad', na: 'No Aplica', pendiente: 'Pendiente' };

  /* ===================== UTILIDADES ===================== */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v == null || v === '') return 0;
    var n = Number(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function money(n) {
    try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); }
    catch (e) { return '$' + (n || 0).toFixed(2); }
  }
  function first(o, keys) {
    if (!o) return undefined;
    for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]];
    return undefined;
  }
  function arr(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; });
    return [];
  }
  function user() { try { return window.sessionStorage.getItem('jv5_u') || ''; } catch (e) { return ''; } }
  function fdt(iso) { try { return new Date(iso).toLocaleString('es-EC'); } catch (e) { return iso || ''; } }
  function parseFecha(s) {
    s = String(s || '');
    var m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    return null;
  }
  function fIso(d) { return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }
  function hashObj(o) {
    var s = JSON.stringify(o), h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return String(h);
  }
  function sha256(text) {
    var sub = window.crypto && window.crypto.subtle;
    if (!sub) return Promise.resolve('NOSHA-' + hashObj(text));
    return sub.digest('SHA-256', new TextEncoder().encode(text)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }

  /* ===================== CONTEXTO / DATOS ===================== */
  function ctx() {
    var A = window.JAVTEFA_AUDITORIA, S = A && A.estado && A.estado();
    return (S && S.encId) ? S : null;
  }
  function getCli(S) {
    try { if (typeof activeCli !== 'undefined' && activeCli && activeCli.ruc) return activeCli; } catch (e) {}
    if (window.activeCli && window.activeCli.ruc) return window.activeCli;
    return { ruc: S.ruc, nombre: S.enc && S.enc.cliente, contData: {} };
  }
  function normDocs(list, tipo) {
    return arr(list).map(function (d) {
      var total = num(first(d, ['total', 'importeTotal', 'valorTotal', 'valor']));
      var base = num(first(d, ['subtotal', 'baseImponible', 'base', 'subTotalSinImpuestos']));
      return {
        tipo: tipo,
        numero: String(first(d, ['numero', 'numDoc', 'numeroDocumento', 'secuencial', 'claveAcceso']) || ''),
        fecha: String(first(d, ['fecha', 'fechaEmision', 'fechaEmisionDoc']) || ''),
        tercero: String(first(d, ['ruc', 'rucComprador', 'rucProveedor', 'identificacion', 'cliente', 'proveedor']) || '').replace(/\s/g, ''),
        nombre: String(first(d, ['razonSocial', 'nombre', 'cliente', 'proveedor']) || ''),
        total: total || base
      };
    });
  }
  function datos(cli) {
    var cd = cli.contData || {};
    return { ventas: normDocs(cd.ventas || cd.sales, 'venta'), compras: normDocs(cd.compras || cd.purchases, 'compra'), cd: cd };
  }
  function idKey(s) {
    var d = String(s || '').replace(/\D/g, '');
    if (d.length === 13 && d.slice(10) === '001') return d.slice(0, 10);
    return d;
  }

  /* ===================== INDEXEDDB (javtefa_auditoria) ===================== */
  var dbP = null;
  function openDB() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      var rq = indexedDB.open(DBN);
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { dbP = null; rej(rq.error); };
    });
    return dbP;
  }
  function dbOp(store, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (res, rej) {
        if (!db.objectStoreNames.contains(store)) return rej(new Error('Store no disponible: ' + store));
        var tx = db.transaction(store, mode), out = fn(tx.objectStore(store));
        tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
      });
    });
  }
  function dbPut(s, o) { return dbOp(s, 'readwrite', function (st) { return st.put(o); }); }
  function dbGet(s, id) { return dbOp(s, 'readonly', function (st) { return st.get(id); }); }
  function dbAll(s) { return dbOp(s, 'readonly', function (st) { return st.getAll(); }); }

  /* ===================== ESTADO PERSISTENTE ===================== */
  function ensureState(S) {
    if (V.st && V.stKey === S.encId) return Promise.resolve(V.st);
    return Promise.all([dbGet('cedulas', S.encId + '_TIISO_ESTADO'), dbAll('cedulas')]).then(function (r) {
      V.st = r[0] || { id: S.encId + '_TIISO_ESTADO', encId: S.encId, ruc: S.ruc, tipo: 'estado_ti_iso', codigo: 'TI-ISO', lopdp: {}, iso: {}, notas: {} };
      V.stKey = S.encId;
      V.seals = (r[1] || []).filter(function (x) { return x && x.sha256; });
      return V.st;
    }).catch(function (e) {
      V.st = { id: S.encId + '_TIISO_ESTADO', encId: S.encId, ruc: S.ruc, tipo: 'estado_ti_iso', codigo: 'TI-ISO', lopdp: {}, iso: {}, notas: {} };
      V.stKey = S.encId; V.seals = [];
      console.warn('[Auditoría TI/ISO] no se pudo leer el estado', e);
      return V.st;
    });
  }
  var saveT = null;
  function saveState() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      V.st.actualizado = new Date().toISOString();
      dbPut('cedulas', V.st).catch(function (e) { toast('No se pudo guardar: ' + (e && e.message)); });
    }, 300);
  }
  function toast(m) { var el = document.getElementById('jti-msg'); if (el) { el.textContent = m; el.style.display = m ? '' : 'none'; } }

  /* ===================== F-1 FORENSE ===================== */
  function benford(docs) {
    var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], n = 0;
    docs.forEach(function (d) {
      var v = Math.abs(d.total);
      if (!(v > 0)) return;
      var dg = parseInt(v.toExponential().charAt(0), 10);
      if (dg >= 1 && dg <= 9) { c[dg]++; n++; }
    });
    var rows = [], mad = 0, chi = 0;
    for (var d = 1; d <= 9; d++) {
      var pe = Math.log(1 + 1 / d) / Math.LN10, po = n ? c[d] / n : 0, z = 0;
      if (n) z = (Math.abs(po - pe) - 1 / (2 * n)) / Math.sqrt(pe * (1 - pe) / n);
      mad += Math.abs(po - pe) / 9;
      if (n) chi += Math.pow(c[d] - n * pe, 2) / (n * pe);
      rows.push({ d: d, c: c[d], pe: pe, po: po, z: z, flag: n >= 30 && z > 1.96 });
    }
    var cls = mad <= 0.006 ? 'Conformidad cercana' : mad <= 0.012 ? 'Conformidad aceptable' : mad <= 0.015 ? 'Conformidad marginal' : 'No conformidad';
    return { n: n, rows: rows, mad: mad, chi: chi, cls: cls, suf: n >= 30, alerta: n >= 30 && (mad > 0.015 || chi > 15.507), marginal: n >= 30 && mad > 0.012 && mad <= 0.015 };
  }
  function fraccion(docs) {
    var g = {}, out = [];
    docs.forEach(function (d) {
      var k = d.tercero.replace(/\D/g, '');
      if (!k || /^9+$/.test(k)) return;
      var dt = parseFecha(d.fecha);
      if (!dt || !(d.total > 0)) return;
      (g[d.tipo + '|' + k] = g[d.tipo + '|' + k] || []).push({ d: d, dt: dt });
    });
    Object.keys(g).forEach(function (k) {
      var L = g[k].sort(function (a, b) { return a.dt - b.dt; }), i = 0;
      while (i < L.length) {
        var j = i;
        while (j + 1 < L.length && (L[j + 1].dt - L[i].dt) / 864e5 <= 5) j++;
        var w = L.slice(i, j + 1), found = false;
        if (w.length >= 2) {
          var sum = w.reduce(function (a, x) { return a + x.d.total; }, 0);
          var max = Math.max.apply(null, w.map(function (x) { return x.d.total; }));
          var nivel = null;
          if (sum > 10000 && max < 10000) nivel = 'UAFE (> $10.000)';
          else if (sum > 500 && max <= 500) nivel = 'Bancarización (> $500)';
          if (nivel) {
            found = true;
            out.push({ tipo: w[0].d.tipo, tercero: w[0].d.tercero, nombre: w[0].d.nombre, n: w.length, suma: sum, desde: fIso(w[0].dt), hasta: fIso(w[w.length - 1].dt),
                       docs: w.map(function (x) { return x.d.numero || 's/n'; }).join(', '), nivel: nivel });
          }
        }
        i = found ? j + 1 : i + 1;
      }
    });
    return out.sort(function (a, b) { return b.suma - a.suma; });
  }
  function relacionados(D, cli) {
    var cd = D.cd, emp = {}, tit = {};
    [cli.ruc, cli.identificacion, cli.cedula].forEach(function (x) { var k = idKey(x); if (k) tit[k] = 1; });
    var le = arr(cd.empleados).concat(arr(cd.employees), arr(cli.empleados), arr(cd.nomina && cd.nomina.empleados));
    le.forEach(function (e) { var k = idKey(first(e, ['cedula', 'identificacion', 'ruc', 'cedulaEmpleado'])); if (k) emp[k] = (e.nombre || e.nombres || e.name || 'Empleado'); });
    var g = {};
    D.compras.forEach(function (c) {
      var k = idKey(c.tercero), rel = emp[k] ? 'Empleado: ' + emp[k] : (tit[k] ? 'Titular / empresa' : null);
      if (!k || !rel) return;
      var o = g[k] = g[k] || { tercero: c.tercero, nombre: c.nombre, relacion: rel, n: 0, total: 0 };
      o.n++; o.total += c.total;
    });
    return { lista: Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.total - a.total; }), empleados: Object.keys(emp).length };
  }
  function finde(docs) {
    return docs.filter(function (d) {
      var dt = parseFecha(d.fecha); return dt && (dt.getDay() === 0 || dt.getDay() === 6) && d.total >= 500;
    }).sort(function (a, b) { return b.total - a.total; });
  }
  function calcF1(S) {
    var D = datos(getCli(S)), all = D.ventas.concat(D.compras), rel = relacionados(D, getCli(S));
    return { bV: benford(D.ventas), bC: benford(D.compras), frac: fraccion(all), rel: rel, finde: finde(all), nDocs: all.length };
  }
  function f1Hallazgos(R) {
    var H = [], nia = 'NIA 240';
    [['ventas', R.bV], ['compras', R.bC]].forEach(function (p) {
      if (p[1].alerta) H.push({ codigo: 'F1-BENF-' + p[0].toUpperCase(), titulo: 'Desviación de la Ley de Benford en ' + p[0], severidad: 'media',
        condicion: 'MAD=' + p[1].mad.toFixed(4) + ' (' + p[1].cls + '), χ²=' + p[1].chi.toFixed(2) + ' (crítico 15,507) sobre n=' + p[1].n + ' documentos de ' + p[0] + '.',
        criterio: 'NIA 240 (procedimientos analíticos para riesgo de fraude); Nigrini: MAD > 0,015 = no conformidad.', causa: 'Posibles montos manipulados, fraccionados o redondeados; o población no apta para Benford.',
        efecto: 'Riesgo de incorrección material por fraude no descartado.', recomendacion: 'Examinar documentos de los dígitos con z>1,96 y ampliar pruebas sustantivas.', nia: nia });
    });
    if (R.frac.length) H.push({ codigo: 'F1-FRAC', titulo: 'Posible fraccionamiento de operaciones (' + R.frac.length + ' casos)', severidad: R.frac.some(function (x) { return x.nivel.indexOf('UAFE') === 0; }) ? 'alta' : 'media',
      condicion: R.frac.length + ' grupos de documentos del mismo RUC en <= 5 días cuya suma supera $500 (bancarización) o $10.000 (UAFE), con montos individuales bajo el umbral.',
      criterio: 'LRTI/Reglamento (bancarización > $500); normativa UAFE/PLA-FT (umbral $10.000); NIA 240.', causa: 'Evasión de umbrales de control o práctica comercial recurrente.',
      efecto: 'Pérdida de deducibilidad/crédito tributario y riesgo de reporte UAFE omitido.', recomendacion: 'Solicitar soporte bancario, evaluar reporte a UAFE y depurar la política de pagos.', nia: nia });
    if (R.rel.lista.length) H.push({ codigo: 'F1-REL', titulo: 'Operaciones con partes relacionadas no identificadas (' + R.rel.lista.length + ')', severidad: 'alta',
      condicion: 'Proveedores cuya identificación coincide con empleados o con el titular: ' + R.rel.lista.map(function (x) { return x.tercero; }).slice(0, 5).join(', ') + '.',
      criterio: 'NIA 550 (partes relacionadas) y NIA 240 (conflicto de interés).', causa: 'Falta de control de conflictos de interés.', efecto: 'Riesgo de fraude y de precios fuera de mercado.',
      recomendacion: 'Validar sustancia económica, aprobaciones y revelar en notas.', nia: 'NIA 550 / NIA 240' });
    if (R.finde.length) H.push({ codigo: 'F1-FINDE', titulo: 'Operaciones >= $500 en fin de semana (' + R.finde.length + ')', severidad: 'baja',
      condicion: R.finde.length + ' documentos emitidos en sábado o domingo por montos >= $500.', criterio: 'NIA 240 (asientos/operaciones inusuales).',
      causa: 'Operación fuera de horario habitual o registro retroactivo.', efecto: 'Posible irregularidad de corte u ocurrencia.', recomendacion: 'Verificar autorización y soporte de cada operación.', nia: nia });
    return H;
  }

  /* ===================== TI-1 ===================== */
  function findUsers() {
    var c = [window.usuarios, window.USUARIOS, window.users];
    try { if (window.DB && window.DB.usuarios) c.push(window.DB.usuarios); } catch (e) {}
    for (var i = 0; i < c.length; i++) { var a = arr(c[i]); if (a.length && (a[0].rol || a[0].role)) return a; }
    function scan(o, dep) {
      if (Array.isArray(o)) return (o.length && o[0] && typeof o[0] === 'object' && (o[0].rol || o[0].role) && (o[0].user || o[0].usuario || o[0].username || o[0].nombre)) ? o : null;
      if (o && typeof o === 'object' && dep < 3) {
        var ks = Object.keys(o).sort(function (x) { return /usuario|users?/i.test(x) ? -1 : 1; });
        for (var j = 0; j < ks.length; j++) { var r = scan(o[ks[j]], dep + 1); if (r) return r; }
      }
      return null;
    }
    var keys = [];
    try { keys = window.ERPStorage ? window.ERPStorage.keys() : Object.keys(localStorage); } catch (e) {}
    for (var k = 0; k < keys.length; k++) {
      if (!/erp|jv|javtefa|usuario|user/i.test(keys[k])) continue;
      var v; try { v = localStorage.getItem(keys[k]); } catch (e) { continue; }
      if (!v || v.length > 6e6 || (v.charAt(0) !== '{' && v.charAt(0) !== '[')) continue;
      try { var r2 = scan(JSON.parse(v), 0); if (r2) return r2; } catch (e) {}
    }
    return null;
  }
  function auditUsers() {
    var L = findUsers();
    if (!L) return { found: false, admins: [], total: 0, issues: [] };
    var admins = [], issues = [];
    L.forEach(function (u) {
      var rol = String(u.rol || u.role || '').toUpperCase();
      if (rol !== 'ADMIN' && rol !== 'ADMINISTRADOR') return;
      var pk = Object.keys(u).filter(function (k) { return /^(pass|password|clave|pwd|contrasena|contraseña)$/i.test(k); })[0];
      var pv = pk ? String(u[pk] || '') : null, cred = 'No accesible';
      if (pv !== null) cred = (/^[a-f0-9]{64}$/i.test(pv) || /^\$2[aby]\$/.test(pv) || /^pbkdf2/i.test(pv)) ? 'Hash' : 'Texto visible';
      var login = u.user || u.usuario || u.username || '';
      admins.push({ nombre: u.nombre || u.name || '', login: login, estado: u.estado || u.status || 'active', email: u.email || '', cred: cred,
                    debil: cred === 'Texto visible' && (pv.length < 8 || /^\d+$/.test(pv) || pv.toLowerCase() === String(login).toLowerCase()) });
    });
    if (admins.length > 2) issues.push({ s: 'media', t: 'Existen ' + admins.length + ' usuarios Administradores; se recomienda segregar funciones (máx. 2).' });
    if (!admins.length) issues.push({ s: 'media', t: 'No se identificó ningún usuario Administrador en los datos leídos.' });
    if (admins.some(function (a) { return a.cred === 'Texto visible'; })) issues.push({ s: 'alta', t: 'Credenciales de administrador almacenadas/visibles en texto plano (sin hash).' });
    if (admins.some(function (a) { return a.debil; })) issues.push({ s: 'alta', t: 'Administradores con contraseña débil (<8 caracteres, solo dígitos o igual al usuario).' });
    if (admins.some(function (a) { return !a.email; })) issues.push({ s: 'baja', t: 'Administradores sin correo registrado (sin canal de recuperación/notificación).' });
    if (admins.some(function (a) { return /^admin$/i.test(a.login); })) issues.push({ s: 'baja', t: 'Usuario genérico "admin" en uso: dificulta la trazabilidad individual.' });
    if (admins.some(function (a) { return a.estado !== 'active'; })) issues.push({ s: 'baja', t: 'Administradores inactivos o bloqueados que deberían depurarse.' });
    return { found: true, admins: admins, total: L.length, issues: issues };
  }
  function stor() {
    try { return window.ERPStorage && window.ERPStorage.status ? window.ERPStorage.status() : null; } catch (e) { return null; }
  }
  var LOPDP = [
    { id: 'A7-1', ref: 'Art. 7', t: 'Base de legitimación del tratamiento documentada (consentimiento u otra causal) para clientes, proveedores y empleados.' },
    { id: 'A7-2', ref: 'Art. 7', t: 'Finalidades del tratamiento determinadas, explícitas y limitadas a la prestación del servicio.' },
    { id: 'A12-1', ref: 'Art. 12', t: 'Aviso/política de privacidad entregada al titular (finalidad, base legal, destinatarios, plazo de conservación).' },
    { id: 'A12-2', ref: 'Art. 12', t: 'Canal habilitado para que el titular ejerza sus derechos (acceso, rectificación, eliminación, oposición).' },
    { id: 'A37-1', ref: 'Art. 37', t: 'Cifrado de datos personales en reposo.', auto: true },
    { id: 'A37-2', ref: 'Art. 37', t: 'Almacenamiento persistente protegido contra borrado automático del navegador.', auto: true },
    { id: 'A37-3', ref: 'Art. 37', t: 'Respaldo automático en archivo configurado y cifrado.', auto: true },
    { id: 'A37-4', ref: 'Art. 37', t: 'Control de accesos y gestión de cuentas administradoras.', auto: true },
    { id: 'A37-5', ref: 'Art. 37', t: 'Integridad del almacenamiento (sin errores, pendientes de guardado ni claves ilegibles).', auto: true },
    { id: 'A37-6', ref: 'Art. 37', t: 'Pista de auditoría / historial inmutable de cambios con retención.', auto: true },
    { id: 'A47-1', ref: 'Art. 47', t: 'Registro de actividades de tratamiento mantenido por el responsable.' },
    { id: 'A47-2', ref: 'Art. 47', t: 'Contratos/cláusulas con encargados del tratamiento (nube, facturador electrónico, soporte).' },
    { id: 'A47-3', ref: 'Art. 47', t: 'Procedimiento de notificación de vulneraciones de seguridad a la Autoridad y a los titulares.' },
    { id: 'A47-4', ref: 'Art. 47', t: 'Capacitación del personal que accede a datos personales.' }
  ];
  function tiAuto(s, U) {
    var A = {};
    if (!s) {
      ['A37-1', 'A37-2', 'A37-3', 'A37-5', 'A37-6'].forEach(function (k) { A[k] = { estado: 'nc', ev: 'window.ERPStorage no disponible.' }; });
    } else {
      A['A37-1'] = s.cifradoEnReposo ? { estado: 'cumple', ev: 'AES-GCM 256 activo.' } : { estado: 'nc', ev: 'Cifrado en reposo NO activo (¿contexto http?).' };
      A['A37-2'] = s.almacenamientoPersistente === true ? { estado: 'cumple', ev: 'storage.persist() concedido.' } : { estado: 'observacion', ev: s.almacenamientoPersistente === false ? 'Persistencia denegada.' : 'Persistencia no confirmada.' };
      A['A37-3'] = s.respaldoEnArchivo ? { estado: 'cumple', ev: 'Archivo de respaldo configurado.' } : { estado: 'observacion', ev: 'Respaldo en archivo no configurado.' };
      var bad = s.error || s.clavesIlegibles > 0 || s.modo !== 'indexeddb';
      A['A37-5'] = bad ? { estado: 'nc', ev: 'Modo: ' + s.modo + (s.error ? '; error: ' + s.error : '') + '; claves ilegibles: ' + s.clavesIlegibles } : { estado: 'cumple', ev: 'Modo IndexedDB, ' + s.pendientes + ' pendientes.' };
      A['A37-6'] = typeof window.ERPStorage.historial === 'function' ? { estado: 'cumple', ev: 'Store "hist" disponible (retención 7 años).' } : { estado: 'nc', ev: 'Sin historial inmutable.' };
    }
    if (!U.found) A['A37-4'] = { estado: 'observacion', ev: 'No se pudo leer la lista de usuarios.' };
    else if (U.issues.some(function (i) { return i.s === 'alta'; })) A['A37-4'] = { estado: 'nc', ev: U.issues.length + ' hallazgos de acceso (ver tabla).' };
    else A['A37-4'] = U.issues.length ? { estado: 'observacion', ev: U.issues.length + ' observaciones de acceso.' } : { estado: 'cumple', ev: 'Sin incidencias en administradores.' };
    return A;
  }
  function tiHallazgos(st, A, U) {
    var H = [];
    LOPDP.forEach(function (it) {
      var e = eff(it, st.lopdp, A);
      if (e !== 'nc' && e !== 'observacion') return;
      H.push({ codigo: 'TI1-' + it.id, titulo: 'LOPDP ' + it.ref + ': ' + it.t.slice(0, 80), severidad: e === 'nc' ? 'alta' : 'media',
        condicion: it.t + ' Estado: ' + LBL[e] + (A[it.id] ? '. Evidencia: ' + A[it.id].ev : '.'), criterio: 'Ley Orgánica de Protección de Datos Personales (Ecuador), ' + it.ref + '; NIA 315/330 (controles generales de TI).',
        causa: 'Control no implementado o no evidenciado.', efecto: 'Riesgo de sanción administrativa y de vulneración de datos personales.', recomendacion: 'Implementar/documentar el control y conservar evidencia.', nia: 'NIA 315 / LOPDP' });
    });
    U.issues.forEach(function (i, n) {
      H.push({ codigo: 'TI1-USR-' + (n + 1), titulo: 'Control de accesos: ' + i.t.slice(0, 80), severidad: i.s, condicion: i.t, criterio: 'LOPDP Art. 37; NIA 315 (controles generales de TI: acceso).',
        causa: 'Gestión de cuentas privilegiadas insuficiente.', efecto: 'Acceso no autorizado a datos y modificación de registros.', recomendacion: 'Aplicar hash a credenciales, política de contraseñas y revisión periódica de privilegios.', nia: 'NIA 315' });
    });
    return H;
  }

  /* ===================== ISO-1 ===================== */
  var DIV = [[1, 3, 'A'], [5, 9, 'B'], [10, 33, 'C'], [35, 35, 'D'], [36, 39, 'E'], [41, 43, 'F'], [45, 47, 'G'], [49, 53, 'H'], [55, 56, 'I'], [58, 63, 'J'], [64, 66, 'K'], [68, 68, 'L'], [69, 75, 'M'], [77, 82, 'N'], [84, 84, 'O'], [85, 85, 'P'], [86, 88, 'Q'], [90, 93, 'R'], [94, 96, 'S']];
  function perfil(cli) {
    var raw = first(cli, ['ciiu', 'actividadPrincipal', 'ciiuPrincipal']);
    if (!raw && Array.isArray(cli.ciius) && cli.ciius.length) raw = cli.ciius[0].codigo || cli.ciius[0];
    raw = String(raw || '');
    var act = String(cli.actividad || cli.actTipo || '').toUpperCase(), sec = (raw.match(/^[A-U]/i) || [''])[0].toUpperCase();
    if (!sec) {
      var m = raw.replace(/\D/g, '').slice(0, 2);
      if (m) DIV.forEach(function (r) { if (+m >= r[0] && +m <= r[1]) sec = r[2]; });
    }
    var key = 'SERV', lab = 'Servicios / general';
    if (sec === 'C' || act === 'CONFECCION' || act === 'PRODUCCION') { key = 'MANU'; lab = 'Manufactura / producción'; }
    if (sec === 'I' || act === 'RESTAURANTE') { key = 'ALIM'; lab = 'Alimentos y bebidas / restaurantes'; }
    else if (sec === 'G' || act === 'COMERCIO' || act === 'FERRETERIA' || act === 'IMPORTADOR') { key = 'COM'; lab = act === 'IMPORTADOR' ? 'Comercio / importación' : 'Comercio'; }
    else if (sec === 'F') { key = 'CONS'; lab = 'Construcción'; }
    else if (sec === 'H') { key = 'TRANS'; lab = 'Transporte y almacenamiento'; }
    return { key: key, label: lab, ciiu: raw || '(sin CIIU)', sec: sec || '-' };
  }
  function isoItems(p) {
    var L = [
      { id: 'Q-01', ref: 'ISO 9001 §4', t: 'Contexto de la organización y partes interesadas identificados.' },
      { id: 'Q-02', ref: 'ISO 9001 §5.2', t: 'Política de calidad documentada y comunicada.' },
      { id: 'Q-03', ref: 'ISO 9001 §6.2', t: 'Objetivos de calidad medibles con responsables y plazos.' },
      { id: 'Q-04', ref: 'ISO 9001 §7.5', t: 'Control de información documentada (procedimientos, registros, versiones).' },
      { id: 'Q-05', ref: 'ISO 9001 §8.4', t: 'Evaluación y selección de proveedores críticos.' },
      { id: 'Q-06', ref: 'ISO 9001 §9.1.2', t: 'Medición de satisfacción del cliente y gestión de quejas.' },
      { id: 'Q-07', ref: 'ISO 9001 §9.2-9.3', t: 'Auditorías internas y revisión por la dirección.' },
      { id: 'Q-08', ref: 'ISO 9001 §10.2', t: 'Tratamiento de no conformidades y acciones correctivas.' },
      { id: 'E-01', ref: 'ISO 14001 §6.1.2', t: 'Aspectos e impactos ambientales identificados y evaluados.' },
      { id: 'E-02', ref: 'MAATE / COA', t: 'Regularización ambiental vigente (registro, certificado o licencia ambiental en SUIA) según la actividad.' },
      { id: 'E-03', ref: 'MAATE / COA', t: 'Gestión de residuos y desechos: gestores calificados y, si aplica, registro de generador de desechos peligrosos.' },
      { id: 'E-04', ref: 'ISO 14001 §6.2', t: 'Objetivos y programa ambiental (energía, agua, residuos).' },
      { id: 'E-05', ref: 'ISO 14001 §8.2', t: 'Preparación y respuesta ante emergencias ambientales.' }
    ];
    var X = {
      MANU: [{ id: 'Q-M1', ref: 'ISO 9001 §8.5', t: 'Control de producción e inspección de producto terminado.' }, { id: 'Q-M2', ref: 'ISO 9001 §7.1.5', t: 'Calibración y mantenimiento de equipos de medición.' }, { id: 'E-M1', ref: 'MAATE / COA', t: 'Monitoreo de emisiones, descargas y ruido según el plan de manejo ambiental.' }, { id: 'E-M2', ref: 'COA (REP)', t: 'Responsabilidad extendida del productor para envases/productos prioritarios.' }],
      ALIM: [{ id: 'Q-A1', ref: 'ARCSA / BPM', t: 'Buenas prácticas de manufactura, permiso de funcionamiento y trazabilidad de lotes.' }, { id: 'E-A1', ref: 'MAATE / GAD', t: 'Manejo de aceites usados, grasas y aguas residuales de cocina.' }],
      COM: [{ id: 'Q-C1', ref: 'ISO 9001 §8.6', t: 'Control de recepción de mercadería, devoluciones y garantías.' }, { id: 'Q-C2', ref: 'INEN / RTE', t: 'Conformidad de productos regulados (RTE INEN, rotulado, certificados).' }, { id: 'E-C1', ref: 'COA (REP)', t: 'Manejo de embalajes y productos postconsumo (importadores: responsabilidad extendida).' }],
      CONS: [{ id: 'Q-K1', ref: 'ISO 9001 §8.6', t: 'Inspección y liberación de obra / entregables.' }, { id: 'E-K1', ref: 'MAATE / GAD', t: 'Plan de manejo de escombros y control de polvo/ruido en obra.' }],
      TRANS: [{ id: 'Q-T1', ref: 'ISO 9001 §8.5', t: 'Mantenimiento preventivo de vehículos y control de rutas/entregas.' }, { id: 'E-T1', ref: 'MAATE / ANT', t: 'Revisión técnica vehicular (emisiones) y gestión de aceites y neumáticos usados.' }],
      SERV: [{ id: 'Q-S1', ref: 'ISO 9001 §8.5', t: 'Revisión de calidad de entregables antes de su envío al cliente.' }, { id: 'E-S1', ref: 'ISO 14001 §8.1', t: 'Uso eficiente de papel y energía; disposición de residuos electrónicos.' }]
    };
    return L.concat(X[p.key] || []);
  }
  function isoHallazgos(items, st, p) {
    var H = [];
    items.forEach(function (it) {
      var e = eff(it, st.iso, null);
      if (e !== 'nc' && e !== 'observacion') return;
      var amb = /^E-/.test(it.id);
      H.push({ codigo: 'ISO1-' + it.id, titulo: (amb ? 'Ambiental' : 'Calidad') + ': ' + it.t.slice(0, 80), severidad: e === 'nc' ? 'media' : 'baja',
        condicion: it.t + ' Estado: ' + LBL[e] + '. Perfil: ' + p.label + ' (CIIU ' + p.ciiu + ').', criterio: it.ref + (amb ? '; Código Orgánico del Ambiente / MAATE.' : '.'),
        causa: 'Requisito no implementado o sin evidencia.', efecto: amb ? 'Riesgo de sanciones ambientales y pasivos contingentes.' : 'Riesgo de reprocesos, quejas y pérdida de clientes.',
        recomendacion: 'Definir plan de acción con responsable y fecha; conservar evidencia.', nia: 'NIA 250 / NIA 315' });
    });
    return H;
  }

  /* ===================== HELPERS DE CHECKLIST ===================== */
  function eff(it, map, auto) {
    if (map && map[it.id]) return map[it.id];
    if (auto && auto[it.id]) return auto[it.id].estado;
    return 'pendiente';
  }
  function chkHtml(items, map, auto, store) {
    var cnt = { cumple: 0, observacion: 0, nc: 0, na: 0, pendiente: 0 };
    var rows = items.map(function (it) {
      var e = eff(it, map, auto); cnt[e]++;
      var sel = '<select data-ck="' + store + '" data-id="' + it.id + '"><option value="">' + (auto && auto[it.id] ? 'Auto' : 'Pendiente') + '</option>' +
        ['cumple', 'observacion', 'nc', 'na'].map(function (o) { return '<option value="' + o + '"' + (map[it.id] === o ? ' selected' : '') + '>' + LBL[o] + '</option>'; }).join('') + '</select>';
      return '<tr><td>' + esc(it.id) + '</td><td>' + esc(it.ref) + '</td><td>' + esc(it.t) + (auto && auto[it.id] ? '<div class="sub">Evidencia ERP: ' + esc(auto[it.id].ev) + '</div>' : '') +
        '</td><td>' + estBadge(e) + '</td><td>' + sel + '</td></tr>';
    }).join('');
    var ap = items.length - cnt.na, pc = ap ? Math.round(cnt.cumple / ap * 100) : 0;
    return { cnt: cnt, pc: pc, html: '<table><tr><th>ID</th><th>Referencia</th><th>Requisito</th><th>Estado</th><th>Evaluación</th></tr>' + rows + '</table>' };
  }
  function estBadge(e) {
    var c = { cumple: '#047857', observacion: '#b45309', nc: '#b91c1c', na: '#6b7280', pendiente: '#6b7280' }[e];
    return '<b style="color:' + c + '">' + LBL[e] + '</b>';
  }
  function kpi(l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; }
  function sevTxt(s) { return '<span class="n-' + (s === 'alta' ? 'alto' : s === 'media' ? 'medio' : 'bajo') + '">' + s.toUpperCase() + '</span>'; }
  function notes(html) { return '<details class="jti-n" open><summary>Notas técnicas</summary>' + html + '</details>'; }
  function sealBox(code) {
    var mine = V.seals.filter(function (x) { return x.encId === V.stKey && x.codigo === code; }).sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); });
    return '<h3>Sellado SHA-256</h3><button class="jti-b" data-act="sellar" data-c="' + code + '">Sellar cédula ' + code + '</button> ' +
      (mine.length ? '<div class="sub">' + mine.length + ' sello(s). Último: ' + esc(fdt(mine[0].fecha)) + ' · <code>' + esc(mine[0].sha256) + '</code></div>' : '<div class="sub">Sin sellos para esta cédula.</div>');
  }

  /* ===================== RENDER ===================== */
  function subNav() {
    return '<div class="jti-sub">' + [['F1', 'F-1 Forense'], ['TI1', 'TI-1 Informática y LOPDP'], ['ISO1', 'ISO-1 Calidad y Ambiente']].map(function (x) {
      return '<button class="jti-b' + (V.sub === x[0] ? ' on' : '') + '" data-act="sub" data-v="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div><div id="jti-msg" class="jaud-warn" style="display:none"></div>';
  }
  function viewF1(S, R) {
    function bt(nom, b) {
      if (!b.n) return '<h3>Benford · ' + nom + '</h3><div class="sub">Sin documentos con importe.</div>';
      var rows = b.rows.map(function (r) {
        return '<tr><td>' + r.d + '</td><td>' + r.c + '</td><td>' + (r.pe * 100).toFixed(1) + '%</td><td>' + (r.po * 100).toFixed(1) + '%</td><td>' + r.z.toFixed(2) + (r.flag ? ' ⚠' : '') +
          '</td><td style="width:40%"><div class="jti-bar"><i style="width:' + (r.pe * 100 * 2) + '%;background:#9ca3af"></i></div><div class="jti-bar"><i style="width:' + (r.po * 100 * 2) + '%;background:' + (r.flag ? '#b91c1c' : '#2563eb') + '"></i></div></td></tr>';
      }).join('');
      return '<h3>Benford · ' + nom + ' (n=' + b.n + ')</h3>' + (b.suf ? '' : '<div class="jaud-warn">Muestra insuficiente (n&lt;30): resultado solo referencial.</div>') +
        '<div class="jaud-kpis">' + kpi('MAD', b.mad.toFixed(4)) + kpi('Conformidad (Nigrini)', esc(b.cls)) + kpi('χ² (crít. 15,507)', b.chi.toFixed(2)) + kpi('Resultado', b.alerta ? '⚠ Desviación' : b.marginal ? 'Marginal' : 'Sin alerta') + '</div>' +
        '<table><tr><th>Dígito</th><th>Cant.</th><th>Esperado</th><th>Observado</th><th>z</th><th>Gris=esperado · Color=observado</th></tr>' + rows + '</table>';
    }
    var tf = R.frac.length ? '<table><tr><th>Tipo</th><th>RUC/ID</th><th>Docs</th><th>Suma</th><th>Periodo</th><th>Nivel</th><th>Comprobantes</th></tr>' + R.frac.slice(0, 50).map(function (f) {
      return '<tr><td>' + f.tipo + '</td><td>' + esc(f.tercero) + '</td><td>' + f.n + '</td><td>' + money(f.suma) + '</td><td>' + f.desde + ' → ' + f.hasta + '</td><td>' + esc(f.nivel) + '</td><td>' + esc(f.docs) + '</td></tr>';
    }).join('') + '</table>' : '<div class="sub">Sin patrones de fraccionamiento detectados.</div>';
    var tr = R.rel.lista.length ? '<table><tr><th>Proveedor (ID)</th><th>Nombre</th><th>Relación</th><th>Docs</th><th>Total</th></tr>' + R.rel.lista.slice(0, 50).map(function (r) {
      return '<tr><td>' + esc(r.tercero) + '</td><td>' + esc(r.nombre) + '</td><td>' + esc(r.relacion) + '</td><td>' + r.n + '</td><td>' + money(r.total) + '</td></tr>';
    }).join('') + '</table>' : '<div class="sub">Sin coincidencias (' + R.rel.empleados + ' empleados cotejados).</div>';
    var tw = R.finde.length ? '<table><tr><th>Fecha</th><th>Tipo</th><th>N°</th><th>Tercero</th><th>Total</th></tr>' + R.finde.slice(0, 50).map(function (d) {
      return '<tr><td>' + esc(d.fecha) + '</td><td>' + d.tipo + '</td><td>' + esc(d.numero) + '</td><td>' + esc(d.tercero) + '</td><td>' + money(d.total) + '</td></tr>';
    }).join('') + '</table>' : '<div class="sub">Sin operaciones >= $500 en fin de semana.</div>';
    var H = f1Hallazgos(R);
    return '<h2>F-1 · Forense Avanzada (NIA 240 / UAFE)</h2><div class="sub">' + R.nDocs + ' documentos analizados (ventas y compras).</div>' +
      notes('<ul><li>Benford (1.er dígito): se calcula MAD (Nigrini: ≤0,006 cercana; ≤0,012 aceptable; ≤0,015 marginal; &gt;0,015 no conformidad), χ² (8 g.l., crítico 5% = 15,507) y z por dígito (|z|&gt;1,96). Requiere n≥30 y datos sin montos fijados por tarifa.</li><li>Fraccionamiento: documentos del mismo RUC en ventana ≤5 días con importes individuales bajo el umbral y suma superior a $500 (bancarización) o $10.000 (UAFE).</li><li>Un resultado es un indicador para dirigir pruebas, no prueba de fraude.</li></ul>') +
      bt('Ventas', R.bV) + bt('Compras', R.bC) +
      '<h3>Fraccionamiento (' + R.frac.length + ')</h3>' + tf + '<h3>Terceros relacionados (' + R.rel.lista.length + ')</h3>' + tr + '<h3>Operaciones ≥ $500 en fin de semana (' + R.finde.length + ')</h3>' + tw +
      '<h3>Hallazgos</h3><button class="jti-b" data-act="enviar" data-c="F1" ' + (H.length ? '' : 'disabled') + '>Enviar a hallazgos (' + H.length + ')</button>' +
      '<h3>Notas del auditor</h3><textarea class="jti-ta" data-nota="F1">' + esc(V.st.notas.F1 || '') + '</textarea>' + sealBox('F-1');
  }
  function viewTI(S) {
    var s = stor(), U = auditUsers(), A = tiAuto(s, U);
    var seals = V.seals, mine = seals.filter(function (x) { return x.encId === S.encId; });
    var srows = s ? [['Modo de almacenamiento', s.modo, s.modo === 'indexeddb'], ['Cifrado en reposo AES-GCM 256', s.cifradoEnReposo ? 'Activo' : 'NO activo', s.cifradoEnReposo],
      ['Almacenamiento persistente', s.almacenamientoPersistente === true ? 'Sí' : s.almacenamientoPersistente === false ? 'No' : 'Sin confirmar', s.almacenamientoPersistente === true],
      ['Respaldo en archivo', s.respaldoEnArchivo ? 'Configurado' : 'No configurado', s.respaldoEnArchivo], ['Claves almacenadas', s.claves, true],
      ['Pendientes de guardar', s.pendientes, s.pendientes === 0], ['Último guardado', s.ultimoGuardado ? fdt(s.ultimoGuardado) : '—', !!s.ultimoGuardado],
      ['Claves ilegibles', s.clavesIlegibles, s.clavesIlegibles === 0], ['Error', s.error || 'Ninguno', !s.error]].map(function (r) {
        return '<tr><td>' + r[0] + '</td><td>' + esc(r[1]) + '</td><td>' + (r[2] ? '✔' : '⚠') + '</td></tr>';
      }).join('') : '<tr><td colspan="3">window.ERPStorage no disponible.</td></tr>';
    var urows = U.admins.map(function (a) {
      return '<tr><td>' + esc(a.nombre) + '</td><td>' + esc(a.login) + '</td><td>' + esc(a.estado) + '</td><td>' + esc(a.email || '—') + '</td><td>' + esc(a.cred) + (a.debil ? ' · débil' : '') + '</td></tr>';
    }).join('');
    var ck = chkHtml(LOPDP, V.st.lopdp, A, 'lopdp'), H = tiHallazgos(V.st, A, U);
    return '<h2>TI-1 · Auditoría Informática y LOPDP Ecuador</h2>' +
      notes('<ul><li>Lee <code>ERPStorage.status()</code>. El cifrado AES-GCM protege copias de disco/perfil, no contra código JS del mismo origen.</li><li>Los sellos SHA-256 dan evidencia de integridad de cédulas (NIA 230).</li><li>Los artículos citados de la LOPDP deben verificarse contra el texto oficial vigente; el checklist es una guía de apoyo.</li></ul>') +
      '<h3>Infraestructura de almacenamiento</h3><table><tr><th>Control</th><th>Valor</th><th></th></tr>' + srows + '</table>' +
      '<h3>Sellos SHA-256</h3><div class="jaud-kpis">' + kpi('Sellos de este encargo', mine.length) + kpi('Sellos en javtefa_auditoria', seals.length) + '</div>' +
      '<h3>Usuarios Administradores (' + U.admins.length + (U.found ? ' de ' + U.total + ' usuarios' : '') + ')</h3>' +
      (U.found ? '<table><tr><th>Nombre</th><th>Usuario</th><th>Estado</th><th>Email</th><th>Credencial</th></tr>' + urows + '</table>' +
        (U.issues.length ? '<ul>' + U.issues.map(function (i) { return '<li>' + sevTxt(i.s) + ' ' + esc(i.t) + '</li>'; }).join('') + '</ul>' : '<div class="sub">Sin incidencias.</div>') : '<div class="jaud-warn">No se pudo leer la lista de usuarios del ERP desde este módulo.</div>') +
      '<h3>Checklist LOPDP (Art. 7, 12, 37, 47) · Cumplimiento ' + ck.pc + '%</h3>' + ck.html +
      '<h3>Hallazgos</h3><button class="jti-b" data-act="enviar" data-c="TI1" ' + (H.length ? '' : 'disabled') + '>Enviar a hallazgos (' + H.length + ')</button>' +
      '<h3>Notas del auditor</h3><textarea class="jti-ta" data-nota="TI1">' + esc(V.st.notas.TI1 || '') + '</textarea>' + sealBox('TI-1');
  }
  function viewISO(S) {
    var p = perfil(getCli(S)), items = isoItems(p), ck = chkHtml(items, V.st.iso, null, 'iso'), H = isoHallazgos(items, V.st, p);
    return '<h2>ISO-1 · Calidad ISO 9001 y Medioambiente ISO 14001 / MAATE</h2><div class="sub">Perfil detectado: <b>' + esc(p.label) + '</b> · CIIU ' + esc(p.ciiu) + ' (sección ' + p.sec + ')</div>' +
      notes('<ul><li>Checklist adaptado al CIIU: se añaden requisitos específicos según la actividad (manufactura, alimentos, comercio/importación, construcción, transporte, servicios).</li><li>Regularización ambiental (registro/licencia) y gestión de desechos: Código Orgánico del Ambiente y normativa del MAATE; confirmar la categoría aplicable en el SUIA.</li><li>Se evalúa implementación/evidencia, no se certifica el sistema de gestión.</li></ul>') +
      '<div class="jaud-kpis">' + kpi('Cumple', ck.cnt.cumple) + kpi('Observación', ck.cnt.observacion) + kpi('No Conformidad', ck.cnt.nc) + kpi('No Aplica', ck.cnt.na) + kpi('Pendiente', ck.cnt.pendiente) + kpi('% cumplimiento', ck.pc + '%') + '</div>' +
      ck.html + '<h3>Hallazgos</h3><button class="jti-b" data-act="enviar" data-c="ISO1" ' + (H.length ? '' : 'disabled') + '>Enviar NC y observaciones a hallazgos (' + H.length + ')</button>' +
      '<h3>Notas del auditor</h3><textarea class="jti-ta" data-nota="ISO1">' + esc(V.st.notas.ISO1 || '') + '</textarea>' + sealBox('ISO-1');
  }
  function draw() {
    var body = document.getElementById('jaud-body');
    if (!body || !V.activo) return;
    var S = ctx();
    if (!S) {
      body.innerHTML = '<div class="jaud-warn">Cargando encargo… abra primero la pestaña 0 o seleccione un cliente.</div>';
      if (window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.ejecutar) window.JAVTEFA_AUDITORIA.ejecutar().then(function () { if (ctx()) draw(); });
      return;
    }
    ensureState(S).then(function () {
      var h;
      try {
        if (V.sub === 'F1') { V.res = calcF1(S); h = viewF1(S, V.res); }
        else if (V.sub === 'TI1') h = viewTI(S);
        else h = viewISO(S);
      } catch (e) { console.error('[Auditoría TI/ISO]', e); h = '<div class="jaud-warn">Error al generar la cédula: ' + esc(e.message) + '</div>'; }
      body = document.getElementById('jaud-body');
      if (!body) return;
      body.innerHTML = subNav() + h;
      body.onclick = onClick; body.onchange = onChange;
    });
  }

  /* ===================== ACCIONES ===================== */
  function hallazgosDe(code, S) {
    if (code === 'F1') return f1Hallazgos(V.res || calcF1(S));
    if (code === 'TI1') { var U = auditUsers(); return tiHallazgos(V.st, tiAuto(stor(), U), U); }
    var p = perfil(getCli(S)); return isoHallazgos(isoItems(p), V.st, p);
  }
  function enviar(code) {
    var S = ctx(), H = hallazgosDe(code, S), ced = { F1: 'F-1', TI1: 'TI-1', ISO1: 'ISO-1' }[code], now = new Date().toISOString();
    if (!H.length) return toast('No hay hallazgos para enviar.');
    Promise.all(H.map(function (h) {
      return dbPut('hallazgos', { id: S.encId + '_H_' + h.codigo, encId: S.encId, ruc: S.ruc, anio: S.anio, codigo: h.codigo, origen: 'TI-ISO', cedula: ced, tipo: 'hallazgo',
        titulo: h.titulo, condicion: h.condicion, criterio: h.criterio, causa: h.causa, efecto: h.efecto, recomendacion: h.recomendacion, nia: h.nia,
        severidad: h.severidad, estado: 'abierto', creado: now, actualizado: now, usuario: user() });
    })).then(function () { toast(H.length + ' hallazgo(s) enviados al store "hallazgos" (pestaña 4).'); })
      .catch(function (e) { toast('Error al enviar hallazgos: ' + (e && e.message)); });
  }
  function sellar(code) {
    var S = ctx(), now = new Date().toISOString(), c = {}, sub = code === 'F-1' ? 'F1' : code === 'TI-1' ? 'TI1' : 'ISO1';
    if (sub === 'F1') { var R = V.res || calcF1(S); c = { benfordVentas: { n: R.bV.n, mad: R.bV.mad, chi: R.bV.chi }, benfordCompras: { n: R.bC.n, mad: R.bC.mad, chi: R.bC.chi }, fraccionamiento: R.frac, relacionados: R.rel.lista, finSemana: R.finde.length, nDocs: R.nDocs }; }
    else if (sub === 'TI1') { var U = auditUsers(); c = { storage: stor(), usuarios: { found: U.found, admins: U.admins.length, issues: U.issues }, lopdp: V.st.lopdp, auto: tiAuto(stor(), U) }; }
    else { var p = perfil(getCli(S)); c = { perfil: p, iso: V.st.iso, items: isoItems(p).length }; }
    c.notas = V.st.notas[sub] || '';
    var payload = JSON.stringify({ encId: S.encId, codigo: code, fecha: now, usuario: user(), contenido: c });
    sha256(payload).then(function (hex) {
      var rec = { id: S.encId + '_' + code + '_SELLO_' + Date.now(), encId: S.encId, ruc: S.ruc, codigo: code, tipo: 'sello_ti_iso', fecha: now, usuario: user(), sha256: hex, contenido: c };
      return dbPut('cedulas', rec).then(function () { V.seals.push(rec); draw(); setTimeout(function () { toast('Cédula ' + code + ' sellada: ' + hex); }, 200); });
    }).catch(function (e) { toast('No se pudo sellar: ' + (e && e.message)); });
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || t.disabled) return;
    var a = t.getAttribute('data-act');
    if (a === 'sub') { V.sub = t.getAttribute('data-v'); draw(); }
    else if (a === 'enviar') enviar(t.getAttribute('data-c'));
    else if (a === 'sellar') sellar(t.getAttribute('data-c'));
  }
  function onChange(e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-ck')) {
      var m = V.st[t.getAttribute('data-ck')], id = t.getAttribute('data-id');
      if (t.value) m[id] = t.value; else delete m[id];
      saveState(); draw();
    } else if (t.getAttribute && t.getAttribute('data-nota')) {
      V.st.notas[t.getAttribute('data-nota')] = t.value; saveState();
    }
  }

  /* ===================== INYECCION DE LA PESTANA ===================== */
  function css() {
    if (document.getElementById('jti-css')) return;
    var s = document.createElement('style'); s.id = 'jti-css';
    s.textContent = '.jti-sub{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.jti-b{padding:6px 12px;border:1px solid #1e3a5f;border-radius:6px;background:#fff;color:#1e3a5f;cursor:pointer;font-size:13px}' +
      '.jti-b.on{background:#1e3a5f;color:#fff}.jti-b:disabled{opacity:.4;cursor:not-allowed}.jti-n{border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;background:#f9fafb;font-size:13px;margin:8px 0}' +
      '.jti-n summary{cursor:pointer;font-weight:600}.jti-bar{height:8px;background:#f3f4f6;border-radius:4px;margin:2px 0;overflow:hidden}.jti-bar i{display:block;height:100%}' +
      '.jti-ta{width:100%;min-height:70px;border:1px solid #d1d5db;border-radius:6px;padding:6px;font:inherit}.jaud code{font-size:11px;word-break:break-all}';
    document.head.appendChild(s);
  }
  function inject() {
    var sec = document.getElementById(SEC);
    var tabs = sec && sec.querySelector('.jaud-tabs');
    if (!tabs || tabs.querySelector('[data-jti-tab]')) return;
    css();
    var b = document.createElement('button');
    b.className = 'jaud-tab'; b.setAttribute('data-jti-tab', '1'); b.textContent = '7. TI, Forense e ISO';
    V.activo = false;
    b.addEventListener('click', function () {
      tabs.querySelectorAll('.jaud-tab').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on'); b.classList.remove('off'); V.activo = true; draw();
    });
    tabs.addEventListener('click', function (e) {
      var o = e.target.closest ? e.target.closest('.jaud-tab') : null;
      if (o && o !== b) { b.classList.remove('on'); V.activo = false; }
    });
    tabs.appendChild(b);
  }
  var tm = null;
  function sched() { clearTimeout(tm); tm = setTimeout(inject, 150); }
  function init() {
    inject();
    new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
    setInterval(inject, 2000);
  }
  window.JAVTEFA_AUDITORIA_TI = { dibujar: draw, forense: function () { var S = ctx(); return S ? calcF1(S) : null; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
