/* JAVTEFA ERP · Auditoría Integral · Entrega 2
   Lectura automática SRI (DECLARACIONES SRI) + ERP, totales reales para materialidad (NIA 320),
   papeles de trabajo T-1…T-7, C-1, D-1 (NIA 230 / 500) con marcas, notas, estados y snapshots SHA-256.
   Requiere: js/archivador-sri-v2.js (handle 'raiz' en IndexedDB javtefa_archivador) y js/auditoria-integral.js.
   Cargar DESPUÉS de auditoria-integral.js. Solo lectura sobre la carpeta SRI. */
(function () {
  'use strict';
  if (window.__JCED_LOADED__) return;
  window.__JCED_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = { dbName: 'javtefa_auditoria', dbVersion: 1, arch: 'javtefa_archivador', secCliente: 'sec-cAuditoria',
    pollMs: 1500, rescanMs: 60000, umbral: 500, conc: 8, mapa: 'jv_carpetas_sri', paramsUrl: 'parametros_auditoria.json', pag: 100 };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  var MAN = 'MANIFIESTO_INTEGRIDAD.json', PV = 2;
  var TARIFA = { '0': '0%', '2': '12%', '3': '14%', '4': '15%', '5': '5%', '6': 'No objeto de IVA', '7': 'Exento de IVA', '8': 'IVA diferenciado', '10': '13%' };
  var FPAGO = { '01': 'Sin sistema financiero (efectivo)', '15': 'Compensación de deudas', '16': 'Tarjeta de débito', '17': 'Dinero electrónico', '18': 'Tarjeta prepago', '19': 'Tarjeta de crédito', '20': 'Otros con sistema financiero', '21': 'Endoso de títulos' };
  var MARCAS = [
    { s: '✓', n: 'Verificado', d: 'Verificado contra documento fuente (XML SRI / ERP) sin excepción.' },
    { s: 'Σ', n: 'Sumado', d: 'Total recalculado y sumado; coincide con la cifra presentada.' },
    { s: '≠', n: 'Diferencia', d: 'Diferencia entre SRI y ERP u otra fuente; requiere explicación.' },
    { s: '¶', n: 'Ver nota', d: 'Ver nota técnica del auditor.' },
    { s: '◊', n: 'Soporte pendiente', d: 'Soporte solicitado y aún no recibido (bancario/físico).' },
    { s: 'Ⓗ', n: 'Hallazgo', d: 'Trasladado a hallazgos (NIA 265 / 450).' },
    { s: '⚠', n: 'Riesgo / incumplimiento', d: 'Posible incumplimiento tributario o riesgo significativo.' }
  ];
  var CATALOGO = [
    { codigo: 'T-1', nombre: 'Cédula Sumaria de Ventas e Ingresos', nia: 'NIA 500 / 505', objetivo: 'Conciliar facturas emitidas (XML SRI) con ventas del ERP y desglosar por tarifa de IVA.' },
    { codigo: 'T-2', nombre: 'Cédula Sumaria de Compras y Gastos', nia: 'NIA 500 / 505', objetivo: 'Conciliar facturas recibidas (XML SRI) con compras del ERP y evaluar sustento tributario.' },
    { codigo: 'T-3', nombre: 'Conciliación Mensual de IVA (Form. 104)', nia: 'NIA 500 / 250', objetivo: 'IVA en ventas vs. IVA en compras, retenciones de IVA y crédito tributario por mes.' },
    { codigo: 'T-4', nombre: 'Retenciones en la Fuente e IVA (Form. 103)', nia: 'NIA 500 / 250', objetivo: 'Comprobantes de retención (07) recibidos y emitidos; cruce con ERP y con su documento sustento.' },
    { codigo: 'T-5', nombre: 'Prueba de Bancarización Obligatoria', nia: 'NIA 250 / 500', objetivo: 'Operaciones sobre el umbral pagadas sin utilizar el sistema financiero (formaPago 01).' },
    { codigo: 'T-6', nombre: 'Notas de Crédito (04) y Débito (05)', nia: 'NIA 500 / 330', objetivo: 'Revisar ajustes a ventas y compras y su documento modificado.' },
    { codigo: 'T-7', nombre: 'Integridad Documental y Criptográfica', nia: 'NIA 230 / 500', objetivo: 'Claves de acceso (módulo 11) y hashes SHA-256 frente a MANIFIESTO_INTEGRIDAD.json.' },
    { codigo: 'C-1', nombre: 'Corte Documental', nia: 'NIA 500 / 330', objetivo: 'Corte de operaciones por período: emisión vs. autorización, ejercicio y secuencias emitidas.' },
    { codigo: 'D-1', nombre: 'Revisión Analítica', nia: 'NIA 520 / 320', objetivo: 'Variaciones mensuales, razones y diferencias frente a materialidad y trivialidad.' }
  ];

  /* ===================== UTILIDADES ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; if (v == null || v === '') return 0; var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); } catch (e) { return '$' + (n || 0).toFixed(2); } }
  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function first(o, keys) { if (!o) return undefined; for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; return undefined; }
  function arr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }
  function sum(list, f) { var s = 0; list.forEach(function (x) { s += typeof f === 'function' ? f(x) : (f === undefined ? x : x[f]); }); return r2(s); }
  function pct(a, b) { return b ? (a / b * 100).toFixed(1) + '%' : '—'; }
  function iso() { return new Date().toISOString(); }
  function stable(o) {
    if (o === undefined || o === null) return 'null';
    if (typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']';
    return '{' + Object.keys(o).filter(function (k) { return o[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
  }
  function sha256(data) {
    var b = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    return crypto.subtle.digest('SHA-256', b).then(function (buf) { return Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); });
  }
  function dvClave(k48) { var s = 0, w = 2; for (var i = 47; i >= 0; i--) { s += Number(k48.charAt(i)) * w; w = w === 7 ? 2 : w + 1; } var r = 11 - (s % 11); return r === 11 ? 0 : (r === 10 ? 1 : r); }
  function claveValida(k) { return /^\d{49}$/.test(k) && dvClave(k.slice(0, 48)) === Number(k.charAt(48)); }
  function say(m, er) {
    try { if (typeof window.toast === 'function') { window.toast(esc(m), er); return; } } catch (e) {}
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:99999;background:' + (er ? '#7a1f1f' : '#0c1e33') + ';color:#fff;padding:10px 14px;border-radius:8px;font-size:13px;max-width:90vw';
    t.textContent = m; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
  }
  function bitac(a, b) { try { if (typeof window.bit === 'function') window.bit(a, b); } catch (e) {} }
  function pf(s) { s = String(s || ''); var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return { a: +m[1], m: +m[2] }; m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return { a: +m[3], m: +m[2] }; return { a: 0, m: 0 }; }
  function usuario() { var c = [window.currentUser, window.usuario, window.USER, window.sessionUser, window.activeUser]; for (var i = 0; i < c.length; i++) if (c[i]) { var n = c[i].nombre || c[i].name || c[i].usuario || c[i].user; if (n) return String(n); } return ''; }

  /* ===================== INDEXEDDB (auditoría) ===================== */
  var dbP = null;
  function openAud() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      var rq = indexedDB.open(CFG.dbName, CFG.dbVersion);
      rq.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (n) {
          if (!db.objectStoreNames.contains(n)) { var st = db.createObjectStore(n, { keyPath: 'id' }); st.createIndex('ruc', 'ruc', { unique: false }); if (n !== 'encargos') st.createIndex('encId', 'encId', { unique: false }); }
        });
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { dbP = null; rej(rq.error); };
    });
    return dbP;
  }
  function dbOp(store, mode, fn) {
    return openAud().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(store, mode), st = tx.objectStore(store), out = fn(st);
        tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
      });
    });
  }
  function dbPut(s, o) { return dbOp(s, 'readwrite', function (st) { return st.put(o); }); }
  function dbAdd(s, o) { return dbOp(s, 'readwrite', function (st) { return st.add(o); }); } /* add: nunca sobrescribe (inmutabilidad) */
  function dbGet(s, id) { return dbOp(s, 'readonly', function (st) { return st.get(id); }); }
  function dbByIdx(s, i, v) { return dbOp(s, 'readonly', function (st) { return st.index(i).getAll(v); }); }
  function dbPutMany(s, list) { return dbOp(s, 'readwrite', function (st) { var r; list.forEach(function (o) { r = st.put(o); }); return r; }); }

  /* ===================== CARPETA SRI (solo lectura) ===================== */
  function leerRaiz() {
    return new Promise(function (res, rej) {
      var o = indexedDB.open(CFG.arch, 1);
      o.onupgradeneeded = function () { if (!o.result.objectStoreNames.contains('h')) o.result.createObjectStore('h'); };
      o.onerror = function () { rej(o.error); };
      o.onsuccess = function () {
        var db = o.result, tx = db.transaction('h', 'readonly'), r = tx.objectStore('h').get('raiz');
        tx.oncomplete = function () { db.close(); res(r.result || null); };
        tx.onerror = tx.onabort = function () { db.close(); rej(tx.error); };
      };
    });
  }
  function permisoLectura(h) { try { return h.queryPermission({ mode: 'read' }); } catch (e) { return Promise.resolve('denied'); } }
  async function reconectar() {
    try {
      var h = await leerRaiz();
      if (!h) return say('No hay carpeta vinculada. Use «Vincular carpeta raíz» en el Dashboard del cliente.', true);
      var p = await h.requestPermission({ mode: 'read' });
      if (p === 'granted') { say('Carpeta SRI reconectada (solo lectura).'); escanear(true); } else say('Permiso de lectura no concedido.', true);
    } catch (e) { if (e.name !== 'AbortError') say(e.message, true); }
  }
  var TRATO = /^(sr|sra|srta|sres|srs|ing|lic|dr|dra|don|dona|abg|econ|arq|cpa|mgs|msc|tlgo|ab|eco|prof)$/;
  function palabras(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(function (p) { return p.length > 2 && !TRATO.test(p); }); }
  async function carpetaCliente(raiz, ci) {
    var dirs = [];
    for await (var e of raiz.values()) if (e.kind === 'directory' && !/^[.$]/.test(e.name) && e.name !== 'PENDIENTES_CLASIFICAR') dirs.push(e);
    var r10 = ci.ruc.slice(0, 10), mp = {}; try { mp = JSON.parse(localStorage.getItem(CFG.mapa)) || {}; } catch (x) {}
    var by = function (f) { var l = dirs.filter(f); return l.length === 1 ? l[0] : null; };
    var h = by(function (d) { return (d.name.match(/\d{10,13}/g) || []).some(function (m) { return m === ci.ruc; }); });
    if (!h) { var pref = mp[ci.ruc] || mp[r10]; if (pref) h = by(function (d) { return d.name === pref; }); }
    if (!h) h = by(function (d) { return (d.name.match(/\d{10,13}/g) || []).some(function (m) { return m.slice(0, 10) === r10; }); });
    if (!h) {
      var mias = palabras(ci.nombre), mejor = 0, emp = [];
      dirs.forEach(function (d) { var pd = palabras(d.name), com = pd.filter(function (x) { return mias.indexOf(x) >= 0; }).length; if (com < 2) return; var sc = com * 10 - (pd.length - com); if (sc > mejor) { mejor = sc; emp = [d]; } else if (sc === mejor) emp.push(d); });
      if (emp.length === 1) h = emp[0];
    }
    return h;
  }
  async function walk(dir, path, out) {
    for await (var e of dir.values()) {
      if (e.kind === 'directory') { var n = e.name.toLowerCase(); if (n === 'ride' || n === 'txt' || n === 'pdf') continue; await walk(e, path.concat(e.name), out); }
      else if (/\.xml$/i.test(e.name)) out.xml.push({ h: e, path: path.concat(e.name) });
      else if (e.name === MAN) out.man.push({ h: e, path: path });
    }
  }

  /* ===================== PARSEO XML SRI ===================== */
  function parseDoc(tx, ruc13) {
    var DP = new DOMParser(), d = DP.parseFromString(tx, 'text/xml');
    if (d.getElementsByTagName('parsererror').length) return { err: 'XML mal formado' };
    var v = function (n, t) { var x = n.getElementsByTagName(t)[0]; return x ? x.textContent.trim() : ''; };
    var estado = v(d, 'estado'), fAut = v(d, 'fechaAutorizacion'), nAut = v(d, 'numeroAutorizacion'), inner = v(d, 'comprobante'), f = d;
    if (inner) { f = DP.parseFromString(inner, 'text/xml'); if (f.getElementsByTagName('parsererror').length) return { err: 'Comprobante interno mal formado' }; }
    var k = v(f, 'claveAcceso') || nAut, cod = v(f, 'codDoc');
    if (!k) return { err: 'Sin clave de acceso' };
    var fe = v(f, 'fechaEmision').split('/');
    if (fe.length !== 3) { if (/^\d{49}$/.test(k)) fe = [k.substr(0, 2), k.substr(2, 2), k.substr(4, 4)]; else return { err: 'Sin fecha de emisión' }; }
    var tp = /^\d{49}$/.test(k) ? k.substr(8, 2) : cod;
    var ruc = v(f, 'ruc'), c10 = ruc13.slice(0, 10);
    var CI = { '03': 'identificacionProveedor', '06': 'identificacionDestinatario', '07': 'identificacionSujetoRetenido' }[tp] || 'identificacionComprador';
    var CN = { '03': 'razonSocialProveedor', '06': 'razonSocialDestinatario', '07': 'razonSocialSujetoRetenido' }[tp] || 'razonSocialComprador';
    var comp = v(f, CI);
    var rol = (ruc === ruc13 || ruc.slice(0, 10) === c10) ? 'emitido' : (comp.slice(0, 10) === c10 ? 'recibido' : 'ajeno');
    var impN = tp === '05' ? f.getElementsByTagName('impuesto') : (tp === '01' || tp === '03' || tp === '04') ? f.getElementsByTagName('totalImpuesto') : [];
    var det = {}, iva = 0;
    Array.from(impN).forEach(function (t) {
      if (v(t, 'codigo') !== '2') return;
      var cp = v(t, 'codigoPorcentaje'), nm = TARIFA[cp] || ('Cód. ' + cp), o = det[nm] = det[nm] || { b: 0, i: 0 };
      o.b += Number(v(t, 'baseImponible') || 0); o.i += Number(v(t, 'valor') || 0); iva += Number(v(t, 'valor') || 0);
    });
    Object.keys(det).forEach(function (n) { det[n].b = r2(det[n].b); det[n].i = r2(det[n].i); });
    var base = Number(v(f, 'totalSinImpuestos') || 0);
    var total = tp === '04' ? Number(v(f, 'valorModificacion') || 0) : tp === '05' ? Number(v(f, 'valorTotal') || 0) : (tp === '01' || tp === '03') ? Number(v(f, 'importeTotal') || 0) : 0;
    var pagos = Array.from(f.getElementsByTagName('pago')).map(function (p) { return { f: v(p, 'formaPago'), t: Number(v(p, 'total') || 0) }; });
    var ret = [], sust = [];
    if (tp === '07') {
      var rn = f.getElementsByTagName('retencion'), nodes = rn.length ? Array.from(rn) : Array.from(f.getElementsByTagName('impuesto'));
      ret = nodes.map(function (x) { return { c: v(x, 'codigo'), cr: v(x, 'codigoRetencion'), b: Number(v(x, 'baseImponible') || 0), p: Number(v(x, 'porcentajeRetener') || 0), v: Number(v(x, 'valorRetenido') || 0) }; });
      Array.from(f.getElementsByTagName('numDocSustento')).forEach(function (x) { var s = x.textContent.trim(); if (s && sust.indexOf(s) < 0) sust.push(s); });
      total = ret.reduce(function (s, x) { return s + x.v; }, 0);
    }
    var motivo = tp === '05' ? v(f, 'razon') : v(f, 'motivo');
    return { clave: k, tp: tp, codDoc: cod, rol: rol, serie: [v(f, 'estab'), v(f, 'ptoEmi'), v(f, 'secuencial')].join('-'),
      iso: fe[2] + '-' + fe[1] + '-' + fe[0], anio: +fe[2], mes: +fe[1], ruc: ruc, razon: v(f, 'razonSocial'), comp: comp, compN: v(f, CN),
      base: r2(base), iva: r2(iva), total: r2(total), det: det, pagos: pagos, ret: ret, sust: sust, mod: v(f, 'numDocModificado'), motivo: motivo,
      estado: estado, fAut: fAut, noAut: !!estado && estado !== 'AUTORIZADO', per: v(f, 'periodoFiscal') };
  }

  /* ===================== ESTADO GLOBAL ===================== */
  var SRI = null, PROG = null, scanning = false, pendEscan = false, CACHE = {}, PARAMS = null;
  var RECS = {}, RECS_ENC = '', DSC = null, anioSel = null, lastKey = null, lastScan = 0, saveT = {};
  var UI = { vista: 'cat', code: null, pg: {}, q: {} };

  function cliActivo() { var c = null; try { if (typeof activeCli !== 'undefined' && activeCli) c = activeCli; } catch (e) {} return c || window.activeCli || null; }
  function clienteInfo() {
    var S0 = null; try { S0 = window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.estado(); } catch (e) {}
    var c = cliActivo(), d = dig((c && (c.ruc || c.ident || c.identificacion)) || '');
    if (S0 && ruc13(S0.ruc) !== ruc13(d)) S0 = null;
    if (d.length === 10) d += '001';
    if (d.length !== 13) return null;
    var ws = document.getElementById('workspace'); if (ws && ws.offsetParent === null) return null;
    var anioFS = (typeof window.JVAnioFiscal === 'function') ? window.JVAnioFiscal() : null;   /* AÑO FISCAL de Resumen Cliente (null = Todos) */
    var anio = anioFS || (S0 && S0.anio) || parseInt(c && (c.ejercicio || c.periodo || c.anio), 10) || new Date().getFullYear();
    if (S0 && S0.anio !== anio) S0 = null;   /* encargo de otro ejercicio: no mezclar materialidad/riesgos */
    return { ruc: d, nombre: (S0 && S0.enc && S0.enc.cliente) || (c && (c.nombre || c.razonSocial || c.name)) || d, anio: anio, encId: d + '_' + anio, S: S0 && S0.enc ? S0 : null, cli: c };
  }

  /* Cambio de AÑO FISCAL: descarta el año local y el dataset en caché para que cualquier cédula y el resumen usen el ejercicio activo. */
  window.addEventListener('jv:anio-fiscal', function () { anioSel = null; DSC = null; lastKey = null; });

  /* ===================== LECTURA ERP ===================== */
  function erpContData(ci) {
    var c = ci.cli, cd = c && c.contData;
    if (cd && typeof cd === 'object') return { cd: cd, fuente: 'ERP (cliente activo)' };
    try {
      var keys = ['javtefa_erp_v1', 'jv_data', 'erpData'];
      for (var i = 0; i < keys.length; i++) {
        var raw = localStorage.getItem(keys[i]); if (!raw) continue;
        var d = JSON.parse(raw), list = arr(d.clientes || d.clients);
        var f = list.filter(function (x) { var r = dig(x.ruc || x.ident || x.identificacion); return ruc13(r) === ci.ruc; })[0];
        if (f && f.contData) return { cd: f.contData, fuente: 'ERP (localStorage)' };
      }
    } catch (e) {}
    return { cd: {}, fuente: 'ERP sin datos' };
  }
  function normErp(list) {
    return arr(list).map(function (d) {
      var total = num(first(d, ['total', 'importeTotal', 'valorTotal', 'valor'])), ivaR = first(d, ['iva', 'valorIva', 'totalIva', 'ivaValor']);
      var base = num(first(d, ['subtotal', 'baseImponible', 'base', 'subTotalSinImpuestos'])), iva = ivaR === undefined ? 0 : num(ivaR);
      if (!base && total) base = r2(total - iva);
      if (!total && base) total = r2(base + iva);
      if (ivaR === undefined && total > base) iva = r2(total - base);
      var fe = String(first(d, ['fecha', 'fechaEmision', 'fechaEmisionDoc']) || ''), p = pf(fe);
      return { numero: String(first(d, ['claveAcceso', 'numero', 'numDoc', 'numeroDocumento', 'secuencial']) || ''), fecha: fe, a: p.a, mes: p.m,
        tercero: String(first(d, ['ruc', 'rucComprador', 'rucProveedor', 'identificacion']) || ''), nombre: String(first(d, ['cliente', 'proveedor', 'razonSocial', 'nombre']) || ''),
        base: r2(base), iva: r2(iva), total: r2(total), pago: String(first(d, ['formaPago', 'forma_pago', 'pago', 'metodoPago']) || '') };
    });
  }
  function erpDatos(ci, anio) {
    var x = erpContData(ci), cd = x.cd;
    var fy = function (l) { return l.filter(function (d) { return !d.a || d.a === anio; }); };
    var ventas = fy(normErp(cd.ventas || cd.sales)), compras = fy(normErp(cd.compras || cd.purchases));
    var ret = arr(cd.retenciones || cd.retentions).map(function (r) { var p = pf(first(r, ['fecha', 'fechaEmision'])); return { valor: num(first(r, ['valorRetenido', 'valor', 'total', 'retenido'])), a: p.a, mes: p.m }; }).filter(function (r) { return !r.a || r.a === anio; });
    var asientos = arr(cd.asientos || cd.diario || cd.entries).map(function (a) {
      var movs = arr(first(a, ['movimientos', 'detalle', 'lineas', 'items']) || []), d = 0, h = 0;
      movs.forEach(function (m) { d += num(first(m, ['debe', 'debito'])); h += num(first(m, ['haber', 'credito'])); });
      if (!movs.length) { d = num(a.debe); h = num(a.haber); }
      var fe = String(first(a, ['fecha']) || ''); return { fecha: fe, a: pf(fe).a, n: movs.length, d: r2(d), h: r2(h) };
    });
    return { ventas: ventas, compras: compras, ret: ret, asientos: asientos, fuente: x.fuente };
  }

  /* ===================== ESCANEO SRI ===================== */
  function nuevoSRI(ci) { return { ruc: ci.ruc, estado: 'leyendo', msg: '', carpeta: '', docs: [], archivos: [], manifiestos: [], integ: [], anios: [], xmlTotal: 0, t: Date.now(), iso: iso() }; }
  async function escanear(forzar) {
    if (scanning) { pendEscan = true; return; }
    var ci = clienteInfo(); if (!ci) return;
    scanning = true; lastScan = Date.now();
    var R = nuevoSRI(ci); PROG = { hechos: 0, total: 0, ruc: ci.ruc }; refrescarEstado();
    try {
      var raiz = await leerRaiz();
      if (!raiz) { R.estado = 'sinHandle'; R.msg = 'Carpeta «DECLARACIONES SRI» no vinculada. Use «Vincular carpeta raíz» en el Dashboard del cliente.'; return fin(R); }
      if ((await permisoLectura(raiz)) !== 'granted') { R.estado = 'sinPermiso'; R.msg = 'El navegador requiere reactivar el permiso de lectura.'; return fin(R); }
      var cf = await carpetaCliente(raiz, ci);
      if (!cf) { R.estado = 'sinCarpeta'; R.msg = 'No se encontró subcarpeta con el RUC ' + ci.ruc + ' en DECLARACIONES SRI.'; return fin(R); }
      R.carpeta = cf.name;
      var out = { xml: [], man: [] };
      for await (var ye of cf.values()) if (ye.kind === 'directory' && /^(19|20)\d{2}$/.test(ye.name)) { R.anios.push(+ye.name); await walk(ye, [ye.name], out); }
      R.anios.sort(); R.xmlTotal = out.xml.length; PROG.total = out.xml.length;
      var cached = await dbByIdx('cache_xml', 'ruc', ci.ruc).catch(function () { return []; });
      CACHE = {}; cached.forEach(function (c) { CACHE[c.id] = c; });
      var nuevos = [], idx = 0, lecturas = new Array(out.xml.length);
      var worker = async function () {
        while (idx < out.xml.length) {
          var i = idx++, it = out.xml[i];
          try {
            var f = await it.h.getFile(), id = ci.ruc + '|' + it.path.join('/'), c = CACHE[id];
            if (!forzar && c && c.size === f.size && c.mtime === f.lastModified && c.v === PV) lecturas[i] = c;
            else {
              var buf = new Uint8Array(await f.arrayBuffer()), sh = await sha256(buf), ent;
              ent = { id: id, ruc: ci.ruc, encId: ci.ruc + '_' + it.path[0], path: it.path.join('/'), size: f.size, mtime: f.lastModified, sha: sh, v: PV, doc: parseDoc(new TextDecoder().decode(buf), ci.ruc) };
              CACHE[id] = ent; nuevos.push(ent); lecturas[i] = ent;
            }
          } catch (e) { lecturas[i] = { path: it.path.join('/'), sha: '', doc: { err: 'No se pudo leer: ' + e.message } }; }
          PROG.hechos++; if (!(PROG.hechos % 25)) refrescarEstado();
        }
      };
      await Promise.all(Array.apply(null, Array(CFG.conc)).map(worker));
      if (nuevos.length) dbPutMany('cache_xml', nuevos).catch(function () {});
      /* manifiestos */
      var mans = {};
      for (var mi = 0; mi < out.man.length; mi++) {
        var m = out.man[mi], key = m.path.join('/');
        try {
          var j = JSON.parse(await (await m.h.getFile()).text()), exp = {};
          Object.keys(j.comprobantes || {}).forEach(function (ck) {
            var rg = j.comprobantes[ck], bn = function (s) { return String(s || '').split(/[\\/]/).pop(); };
            if (rg.archivo) exp[bn(rg.archivo)] = rg.sha256;
            (rg.versiones || []).forEach(function (vv) { if (vv.archivo) exp[bn(vv.archivo)] = vv.sha256; });
          });
          mans[key] = { path: key, exp: exp, n: Object.keys(exp).length, ok: 0, alt: 0, noL: 0, falt: [], vistos: {} };
        } catch (e) { R.manifiestos.push({ path: key, n: 0, ok: 0, alt: 0, noL: 0, falt: [], error: 'JSON inválido' }); }
      }
      var porClave = {};
      out.xml.forEach(function (it, i) {
        var l = lecturas[i], dc = l && l.doc, P = it.path, file = P[P.length - 1];
        if (!dc || dc.err) { R.archivos.push({ path: P.join('/'), err: dc ? dc.err : 'Sin lectura' }); R.integ.push({ path: P.join('/'), clave: '', hash: 'sin_manifiesto', fmt: false, dv: false, ruc: false, fecha: false, tipo: false, aut: false, dup: false, err: dc ? dc.err : 'Sin lectura' }); return; }
        var cand = [P.slice(0, -1).join('/')]; if (P.length > 2 && P[P.length - 2].toLowerCase() === 'xml') cand.push(P.slice(0, -2).join('/'));
        var mm = null; cand.forEach(function (c) { if (!mm && mans[c]) mm = mans[c]; });
        var hs;
        if (!mm) hs = 'sin_manifiesto';
        else { var e = mm.exp[file]; mm.vistos[file] = 1; if (!e) { hs = 'no_listado'; mm.noL++; } else if (e === l.sha) { hs = 'ok'; mm.ok++; } else { hs = 'alterado'; mm.alt++; } }
        var d = Object.assign({}, dc, { path: P.join('/'), file: file, sha: l.sha, anioCarp: +P[0] });
        R.docs.push(d); (porClave[d.clave] = porClave[d.clave] || []).push(d);
        R.integ.push({ path: d.path, clave: d.clave, hash: hs, fmt: /^\d{49}$/.test(d.clave), dv: claveValida(d.clave), ruc: d.clave.substr(10, 13) === d.ruc,
          fecha: d.clave.substr(0, 8) === d.iso.substr(8, 2) + d.iso.substr(5, 2) + d.iso.substr(0, 4), tipo: !d.codDoc || d.clave.substr(8, 2) === d.codDoc, aut: !d.noAut, rol: d.rol });
      });
      R.integ.forEach(function (r) { var g = porClave[r.clave]; r.dup = !!(g && g.length > 1); });
      Object.keys(mans).forEach(function (k) {
        var mm = mans[k]; Object.keys(mm.exp).forEach(function (nm) { if (!mm.vistos[nm]) mm.falt.push(nm); });
        R.manifiestos.push({ path: k, n: mm.n, ok: mm.ok, alt: mm.alt, noL: mm.noL, falt: mm.falt });
      });
      R.estado = 'ok';
    } catch (e) {
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) { R.estado = 'sinPermiso'; R.msg = 'El navegador requiere reactivar el permiso de lectura.'; }
      else { R.estado = 'error'; R.msg = (e && e.message) || String(e); console.error('[Cédulas] escaneo', e); }
    }
    return fin(R);
    function fin(R2) {
      R2.t = Date.now(); R2.iso = iso(); SRI = R2; scanning = false; PROG = null; DSC = null;
      onScanDone().catch(function (e) { console.error('[Cédulas]', e); });
      if (pendEscan) { pendEscan = false; setTimeout(function () { escanear(false); }, 800); }
    }
  }

  /* ===================== DATASET / CÁLCULOS ===================== */
  function erpSig(ci, anio) { var e = erpDatos(ci, anio); return [e.ventas.length, sum(e.ventas, 'total'), e.compras.length, sum(e.compras, 'total'), e.ret.length, sum(e.ret, 'valor'), e.asientos.length, djb(stable(contabilidad(ci, anio).cuentas.map(function (c) { return [c.nom, c.t, c.ini, c.d, c.h]; })) + stable((ci.cli && ci.cli.contData && ci.cli.contData.asientos) || []))].join('|'); }
  function getDS(anio) {
    var ci = clienteInfo(); if (!ci) return null;
    var key = (SRI ? SRI.t : 0) + '|' + anio + '|' + ci.ruc + '|' + (ci.S ? 1 : 0) + '|' + erpSig(ci, anio);
    if (DSC && DSC.key === key) return DSC.ds;
    var ds = buildDS(ci, anio); DSC = { key: key, ds: ds }; return ds;
  }
  function buildDS(ci, anio) {
    var seen = {}, docs = [], noAut = [], all = (SRI && SRI.docs || []).slice();
    var orig = function (d) { return /_v[0-9a-f]{8}\.xml$/i.test(d.file) ? 1 : 0; };
    all.sort(function (a, b) { return orig(a) - orig(b) || (a.path < b.path ? -1 : 1); });
    all.forEach(function (d) { if (d.rol === 'ajeno' || seen[d.clave]) return; seen[d.clave] = 1; if (d.noAut) noAut.push(d); else docs.push(d); });
    docs = docs.filter(function (d) { return d.anio === anio; });
    var ds = { anio: anio, ci: ci, docs: docs, noAut: noAut, ced: {} };
    var is = function (tp, rol) { return docs.filter(function (d) { return d.tp === tp && d.rol === rol; }); };
    ds.ventas = is('01', 'emitido').concat(is('03', 'recibido'));
    ds.compras = is('01', 'recibido').concat(is('03', 'emitido'));
    ds.ncV = is('04', 'emitido'); ds.ndV = is('05', 'emitido'); ds.ncC = is('04', 'recibido'); ds.ndC = is('05', 'recibido');
    ds.retRec = is('07', 'recibido'); ds.retEmi = is('07', 'emitido');
    ds.erp = erpDatos(ci, anio);
    var t = {};
    t.ventasBrutas = sum(ds.ventas, 'base'); t.ncVentas = sum(ds.ncV, 'base'); t.ndVentas = sum(ds.ndV, 'base');
    t.ingresosNetos = r2(t.ventasBrutas + t.ndVentas - t.ncVentas);
    t.ivaVentas = r2(sum(ds.ventas, 'iva') + sum(ds.ndV, 'iva') - sum(ds.ncV, 'iva'));
    t.comprasBrutas = sum(ds.compras, 'base'); t.ncCompras = sum(ds.ncC, 'base'); t.ndCompras = sum(ds.ndC, 'base');
    t.comprasNetas = r2(t.comprasBrutas + t.ndCompras - t.ncCompras);
    t.ivaCompras = r2(sum(ds.compras, 'iva') + sum(ds.ndC, 'iva') - sum(ds.ncC, 'iva'));
    t.retRec = sum(ds.retRec, 'total'); t.retEmi = sum(ds.retEmi, 'total');
    ds.tot = t; ds.cont = contabilidad(ci, anio); ds.mat = calcMat(ds, ci.S);
    return ds;
  }
  function loadParams() {
    return fetch(CFG.paramsUrl, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { PARAMS = j; }).catch(function () { PARAMS = null; });
  }
  function calcMat(ds, S0) {
    var M = (PARAMS && PARAMS.materialidad) || {}, p = M.porcentajes || { ingresos: 0.01, activos: 0.015, utilidad: 0.05 }, ej = M.ejecucion || 0.75, tr = M.trivialidad || 0.05;
    var t = (S0 && S0.tot) || {}, conAsientos = !!(t.ingresosCont || t.gastos);
    var ing = ds.tot.ingresosNetos, act = num(t.activos), ut = conAsientos ? num(t.utilidad) : r2(ing - ds.tot.comprasNetas);
    var bench = [
      { clave: 'ingresos', nombre: 'Ingresos', base: ing, pct: p.ingresos, fuente: 'SRI · facturas emitidas netas de NC' },
      { clave: 'activos', nombre: 'Activos totales', base: act, pct: p.activos, fuente: 'ERP · asientos' },
      { clave: 'utilidad', nombre: 'Utilidad antes de impuestos', base: ut, pct: p.utilidad, fuente: conAsientos ? 'ERP · asientos' : 'Estimada: ingresos SRI − compras SRI' }
    ];
    var K = ds.cont;
    if (K && K.n) bench.forEach(function (b) {
      var v = K.tot[b.clave === 'utilidad' ? 'uai' : b.clave], estimada = b.clave === 'utilidad' && !conAsientos && (K.tot.ingresos || K.tot.gastos);
      if (estimada || (!(b.base > 0) && v > 0)) { b.base = v; b.fuente = 'ERP · contabilidad (asientos y saldos iniciales)'; }
    });
    bench.forEach(function (b) { b.valor = b.base > 0 ? r2(b.base * b.pct) : 0; });
    var val = bench.filter(function (b) { return b.valor > 0; }), sel = val.length ? val.reduce(function (a, b) { return b.valor < a.valor ? b : a; }) : null, g = sel ? sel.valor : 0;
    return { benchmarks: bench, seleccionado: sel ? sel.clave : null, global: g, ejecucion: r2(g * ej), trivialidad: r2(g * tr), pctEjecucion: ej, pctTrivialidad: tr, sinDatos: !sel, origen: 'SRI+ERP' };
  }
  function totalesPublicos(anio) {
    var ci = clienteInfo(); if (!ci) return null; anio = anio || ci.anio;
    var ds = getDS(anio); if (!ds) return null;
    return { anio: anio, ruc: ci.ruc, estado: SRI ? SRI.estado : 'sinLectura', carpeta: SRI ? SRI.carpeta : '', leido: SRI ? SRI.iso : null, comprobantes: ds.docs.length,
      ingresos: ds.tot.ingresosNetos, ventasBrutas: ds.tot.ventasBrutas, ncVentas: ds.tot.ncVentas, ivaVentas: ds.tot.ivaVentas,
      compras: ds.tot.comprasNetas, ivaCompras: ds.tot.ivaCompras, retenciones: ds.tot.retRec, retencionesEmitidas: ds.tot.retEmi,
      erp: { ingresos: sum(ds.erp.ventas, 'base'), compras: sum(ds.erp.compras, 'base'), retenciones: sum(ds.erp.ret, 'valor'), fuente: ds.erp.fuente }, materialidad: ds.mat };
  }

  /* ===================== CRUCE SRI vs ERP ===================== */
  function cruzar(sri, erp, compras) {
    var byC = {}, byS = {}, byN = {};
    erp.forEach(function (e) {
      e._u = 0; var d = dig(e.numero);
      if (d.length === 49) (byC[d] = byC[d] || []).push(e);
      else if (d.length >= 15) { var k = d.slice(-15); (byS[k] = byS[k] || []).push(e); }
      else if (d.length) { var n = String(parseInt(d, 10)); (byN[n] = byN[n] || []).push(e); }
    });
    var pares = [], soloSRI = [];
    sri.forEach(function (s) {
      var e = null, t10 = dig(s.ruc).slice(0, 10), c10 = dig(s.comp).slice(0, 10);
      var pick = function (list) {
        var l = (list || []).filter(function (x) { return !x._u; }); if (!l.length) return null;
        var ter = compras ? t10 : c10, f = l.filter(function (x) { return dig(x.tercero).slice(0, 10) === ter; });
        return f.length ? f[0] : (l.length === 1 ? l[0] : null);
      };
      e = pick(byC[s.clave]) || pick(byS[dig(s.serie).slice(-15)]) || pick(byN[String(parseInt(s.serie.split('-')[2], 10))]);
      if (e) { e._u = 1; pares.push({ s: s, e: e, dif: Math.abs(s.base - e.base) > 0.01 || Math.abs(s.total - e.total) > 0.01 }); } else soloSRI.push(s);
    });
    var st = {}; pares.forEach(function (p) { st[p.s.clave] = p.dif ? 'DIF' : 'OK'; }); soloSRI.forEach(function (s) { st[s.clave] = 'SOLO SRI'; });
    return { pares: pares, soloSRI: soloSRI, soloERP: erp.filter(function (e) { return !e._u; }), st: st };
  }
  function porMes(list, f) { var a = []; for (var i = 0; i < 12; i++) a.push(0); list.forEach(function (d) { var i2 = (d.mes || 0) - 1; if (i2 >= 0 && i2 < 12) a[i2] += f(d); }); return a.map(r2); }
  function C(t, r) { return { t: t, r: !!r }; }
  function kv(l, v) { return { l: l, v: String(v) }; }
  function pagoTxt(d) { return d.pagos.length ? d.pagos.map(function (p) { return p.f; }).join('/') : '—'; }
  function byFecha(a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : (a.serie < b.serie ? -1 : 1); }
  function umbralDe(rec) { var u = rec && rec.params && Number(rec.params.umbral); return u > 0 ? u : CFG.umbral; }
  function alerta(n, t) { return { n: n, t: t }; }
  function difAlerta(al, etq, dif, ds) {
    var tv = ds.mat.trivialidad, ej = ds.mat.ejecucion, ad = Math.abs(dif);
    if (ds.mat.sinDatos) { if (ad > 0.01) al.push(alerta('medio', etq + ': diferencia de ' + money(dif) + ' (materialidad no calculable).')); return; }
    if (ad > ej) al.push(alerta('alto', etq + ': diferencia de ' + money(dif) + ' supera la materialidad de ejecución (' + money(ej) + '). Evaluar como error (NIA 450).'));
    else if (ad > tv) al.push(alerta('medio', etq + ': diferencia de ' + money(dif) + ' supera el umbral de trivialidad (' + money(tv) + ').'));
    else if (ad > 0.01) al.push(alerta('info', etq + ': diferencia de ' + money(dif) + ' bajo el umbral de trivialidad.'));
  }

  /* ===================== CÉDULAS ===================== */
  function tablaMeses(ds, titulo, id, sriL, erpL, extra) {
    var sN = porMes(sriL, function () { return 1; }), sB = porMes(sriL, function (d) { return d.base; }), sI = porMes(sriL, function (d) { return d.iva; }), sT = porMes(sriL, function (d) { return d.total; });
    var eN = porMes(erpL, function () { return 1; }), eB = porMes(erpL, function (d) { return d.base; });
    var rows = MES.map(function (m, i) { return { k: 'm' + pad2(i + 1), f: Math.abs(sB[i] - eB[i]) > 0.01 ? 'warn' : '', c: [m, String(sN[i]), money(sB[i]), money(sI[i]), money(sT[i]), String(eN[i]), money(eB[i]), money(r2(sB[i] - eB[i]))] }; });
    return { id: id, titulo: titulo, cols: [C('Mes'), C('N.º SRI', 1), C('Base SRI', 1), C('IVA SRI', 1), C('Total SRI', 1), C('N.º ERP', 1), C('Base ERP', 1), C('Dif. SRI − ERP', 1)], rows: rows,
      tot: ['TOTAL', String(sriL.length), money(sum(sB)), money(sum(sI)), money(sum(sT)), String(erpL.length), money(sum(eB)), money(r2(sum(sB) - sum(eB)))] };
  }
  function tablaTarifa(list, id) {
    var t = {}; list.forEach(function (d) { Object.keys(d.det).forEach(function (k) { var o = t[k] = t[k] || { b: 0, i: 0, n: 0 }; o.b += d.det[k].b; o.i += d.det[k].i; o.n++; }); });
    var ord = Object.keys(t).sort(function (a, b) { var w = function (x) { return x === '15%' ? 0 : x === '0%' ? 1 : 2; }; return w(a) - w(b) || (a < b ? -1 : 1); });
    return { id: id, titulo: 'Desglose por tarifa de IVA', cols: [C('Tarifa'), C('Comprobantes', 1), C('Base imponible', 1), C('IVA', 1)],
      rows: ord.map(function (k) { return { k: 't' + k, c: [k, String(t[k].n), money(r2(t[k].b)), money(r2(t[k].i))] }; }),
      tot: ['TOTAL', '', money(r2(ord.reduce(function (s, k) { return s + t[k].b; }, 0))), money(r2(ord.reduce(function (s, k) { return s + t[k].i; }, 0)))] };
  }
  function cedVentasCompras(ds, esVenta) {
    var sri = esVenta ? ds.ventas : ds.compras, erp = esVenta ? ds.erp.ventas : ds.erp.compras, cr = cruzar(sri, erp, !esVenta);
    var sb = sum(sri, 'base'), eb = sum(erp, 'base'), al = [], dif = r2(sb - eb), et = esVenta ? 'Ventas' : 'Compras';
    if (!sri.length) al.push(alerta('medio', 'No hay facturas ' + (esVenta ? 'emitidas' : 'recibidas') + ' del ejercicio ' + ds.anio + ' leídas desde la carpeta SRI.'));
    if (!erp.length) al.push(alerta('medio', 'El ERP no registra ' + et.toLowerCase() + ' del ejercicio: la cédula refleja solo la fuente SRI.'));
    if (sri.length && erp.length) difAlerta(al, et + ' SRI vs ERP', dif, ds);
    if (cr.soloSRI.length && erp.length) al.push(alerta('medio', cr.soloSRI.length + ' comprobante(s) en el SRI sin registro en el ERP (' + money(sum(cr.soloSRI, 'base')) + ').'));
    if (cr.soloERP.length && sri.length) al.push(alerta('medio', cr.soloERP.length + ' registro(s) del ERP sin XML en el SRI (' + money(sum(cr.soloERP, 'base')) + ').'));
    var umb = CFG.umbral;
    var det = sri.slice().sort(byFecha).map(function (d) {
      var e = cr.st[d.clave] || 'SOLO SRI';
      var c = esVenta ? [d.iso, d.serie, d.comp, d.compN, money(d.base), money(d.iva), money(d.total), pagoTxt(d), e]
        : [d.iso, d.serie, d.ruc, d.razon, money(d.base), money(d.iva), money(d.total), sustento(d, umb), e];
      return { k: d.clave, f: e === 'OK' ? '' : (e === 'DIF' ? 'bad' : 'warn'), c: c };
    });
    var tablas = [tablaMeses(ds, 'Conciliación mensual XML SRI vs. ERP', 'mes', sri, erp)];
    if (esVenta) tablas.push(tablaTarifa(sri, 'tar'));
    else {
      var cat = {}; sri.forEach(function (d) { var s = sustento(d, umb); var o = cat[s] = cat[s] || { n: 0, b: 0, i: 0 }; o.n++; o.b += d.base; o.i += d.iva; });
      tablas.push({ id: 'sus', titulo: 'Sustento tributario (clasificación)', cols: [C('Clasificación'), C('Comprobantes', 1), C('Base', 1), C('IVA', 1)],
        rows: Object.keys(cat).sort().map(function (k) { return { k: 's' + k, f: /Observado/.test(k) ? 'bad' : '', c: [k, String(cat[k].n), money(r2(cat[k].b)), money(r2(cat[k].i))] }; }) });
      tablas.push(tablaTarifa(sri, 'tar'));
    }
    tablas.push({ id: 'det', titulo: 'Detalle de comprobantes (' + (esVenta ? 'emitidos' : 'recibidos') + ')', cols: esVenta ? [C('Fecha'), C('Serie'), C('Cliente (ID)'), C('Razón social'), C('Base', 1), C('IVA', 1), C('Total', 1), C('Forma pago'), C('Cruce ERP')]
      : [C('Fecha'), C('Serie'), C('RUC proveedor'), C('Proveedor'), C('Base', 1), C('IVA', 1), C('Total', 1), C('Sustento tributario'), C('Cruce ERP')], rows: det,
      tot: ['TOTAL', '', '', '', money(sb), money(sum(sri, 'iva')), money(sum(sri, 'total')), '', ''] });
    if (cr.soloERP.length) tablas.push({ id: 'erp', titulo: 'Registros del ERP sin XML en el SRI', cols: [C('Fecha'), C('N.º'), C('Tercero'), C('Nombre'), C('Base', 1), C('Total', 1)],
      rows: cr.soloERP.map(function (e, i) { return { k: 'e' + i + '|' + e.numero, f: 'warn', c: [e.fecha, e.numero, e.tercero, e.nombre, money(e.base), money(e.total)] }; }) });
    return { kpis: [kv('Facturas SRI', sri.length), kv('Base SRI', money(sb)), kv('IVA SRI', money(sum(sri, 'iva'))), kv('Base ERP', money(eb)), kv('Diferencia SRI − ERP', money(dif)), kv('Cruzadas', cr.pares.length + ' / ' + sri.length)],
      tablas: tablas, alertas: al, cifra: 'Base SRI ' + money(sb), dif: erp.length && sri.length ? dif : null };
  }
  function sustento(d, umb) {
    if (d.total > umb && d.pagos.some(function (p) { return p.f === '01'; })) return 'Observado: efectivo sobre umbral (bancarización)';
    if (d.tp === '03') return 'Liquidación de compra: gasto/costo deducible';
    if (d.iva > 0) return 'Gasto/costo deducible con crédito tributario IVA';
    return 'Gasto/costo deducible sin crédito IVA (0% / exento)';
  }
  function cedT3(ds) {
    var vB15 = porMes(ds.ventas.concat(ds.ndV), function (d) { return (d.det['15%'] ? d.det['15%'].b : 0) * (d.tp === '04' ? -1 : 1); });
    var ncB15 = porMes(ds.ncV, function (d) { return d.det['15%'] ? d.det['15%'].b : 0; });
    var vB0 = porMes(ds.ventas.concat(ds.ndV), function (d) { return d.base - (d.det['15%'] ? d.det['15%'].b : 0) - Object.keys(d.det).reduce(function (s, k) { return s + (k !== '15%' && k !== '0%' && k !== 'No objeto de IVA' && k !== 'Exento de IVA' ? d.det[k].b : 0); }, 0); });
    var iV = porMes(ds.ventas.concat(ds.ndV), function (d) { return d.iva; }), iVnc = porMes(ds.ncV, function (d) { return d.iva; });
    var iC = porMes(ds.compras.concat(ds.ndC), function (d) { return d.iva; }), iCnc = porMes(ds.ncC, function (d) { return d.iva; });
    var rIva = porMes(ds.retRec, function (d) { return d.ret.filter(function (x) { return x.c === '2'; }).reduce(function (s, x) { return s + x.v; }, 0); });
    var eV = porMes(ds.erp.ventas, function (d) { return d.iva; });
    var cred = 0, rows = [], tp = 0, al = [];
    for (var i = 0; i < 12; i++) {
      var ivaV = r2(iV[i] - iVnc[i]), ivaC = r2(iC[i] - iCnc[i]), neto = r2(ivaV - ivaC - rIva[i] - cred), pagar = neto > 0 ? neto : 0, sig = neto < 0 ? -neto : 0, prev = cred;
      var dE = ds.erp.ventas.length ? r2(ivaV - eV[i]) : null;
      rows.push({ k: 'm' + pad2(i + 1), f: (dE !== null && Math.abs(dE) > 0.01) ? 'warn' : '', c: [MES[i], money(r2(vB15[i] - ncB15[i])), money(r2(vB0[i])), money(ivaV), money(ivaC), money(rIva[i]), money(prev), money(pagar), money(sig), dE === null ? '—' : money(dE)] });
      tp += pagar; cred = sig;
    }
    if (!ds.compras.length && ds.ventas.length) al.push(alerta('medio', 'Hay ventas pero ninguna compra con IVA leída del SRI: el crédito tributario podría estar subestimado.'));
    if (ds.erp.ventas.length) difAlerta(al, 'IVA ventas SRI vs ERP', r2(sum(iV) - sum(iVnc) - sum(eV)), ds);
    return { kpis: [kv('IVA en ventas (neto NC)', money(r2(sum(iV) - sum(iVnc)))), kv('IVA en compras (neto NC)', money(r2(sum(iC) - sum(iCnc)))), kv('Retenciones IVA recibidas', money(sum(rIva))), kv('IVA a pagar (acum.)', money(r2(tp))), kv('Crédito tributario final', money(r2(cred)))],
      tablas: [{ id: 'iva', titulo: 'Conciliación mensual del Formulario 104 (simplificada: sin factor de proporcionalidad ni ajustes)', cols: [C('Mes'), C('Base 15% (neta NC)', 1), C('Base 0% / otros', 1), C('IVA ventas (neto)', 1), C('IVA compras (neto)', 1), C('Ret. IVA recibidas', 1), C('Crédito mes anterior', 1), C('IVA a pagar', 1), C('Crédito siguiente', 1), C('Dif. IVA vs ERP', 1)], rows: rows,
        tot: ['TOTAL', money(r2(sum(vB15) - sum(ncB15))), money(sum(vB0)), money(r2(sum(iV) - sum(iVnc))), money(r2(sum(iC) - sum(iCnc))), money(sum(rIva)), '', money(r2(tp)), money(r2(cred)), ''] }],
      alertas: al, cifra: 'IVA a pagar ' + money(r2(tp)), dif: ds.erp.ventas.length ? r2(sum(iV) - sum(iVnc) - sum(eV)) : null };
  }
  function nomRet(c) { return c === '1' ? 'Renta' : c === '2' ? 'IVA' : c === '6' ? 'ISD' : 'Cód. ' + c; }
  function cedT4(ds) {
    var all = ds.retRec.concat(ds.retEmi), al = [], agr = {};
    var ventasSer = {}, comprasSer = {}; ds.ventas.forEach(function (d) { ventasSer[d.serie] = 1; }); ds.compras.forEach(function (d) { comprasSer[d.serie] = 1; });
    var lin = function (d, c) { return d.ret.filter(function (x) { return x.c === c; }); };
    var rows = all.slice().sort(byFecha).map(function (d) {
      var rec = d.rol === 'recibido', enc = d.sust.length ? d.sust.every(function (s) { return rec ? ventasSer[s] : comprasSer[s]; }) : false;
      d.ret.forEach(function (x) { var k = d.rol + '|' + nomRet(x.c) + '|' + x.cr; var o = agr[k] = agr[k] || { rol: d.rol, tipo: nomRet(x.c), cr: x.cr, n: 0, b: 0, v: 0 }; o.n++; o.b += x.b; o.v += x.v; });
      return { k: d.clave, f: enc ? '' : 'warn', c: [d.iso, d.serie, d.rol, rec ? d.razon : d.compN, d.sust.join(', ') || '—', money(sum(lin(d, '1'), 'b')), money(sum(lin(d, '1'), 'v')), money(sum(lin(d, '2'), 'v')), money(sum(lin(d, '6'), 'v')), money(d.total), enc ? 'Sustento en SRI' : 'Sustento no hallado'] };
    });
    var rIva = sum(ds.retRec, function (d) { return sum(lin(d, '2'), 'v'); }), rRen = sum(ds.retRec, function (d) { return sum(lin(d, '1'), 'v'); });
    var eR = sum(ds.erp.ret, 'valor');
    if (ds.erp.ret.length || ds.retRec.length) difAlerta(al, 'Retenciones recibidas SRI vs ERP', r2(ds.tot.retRec - eR), ds);
    if (!ds.retRec.length && ds.ventas.length) al.push(alerta('medio', 'No hay comprobantes de retención recibidos leídos del SRI para el ejercicio.'));
    var sinS = rows.filter(function (r) { return r.f === 'warn'; }).length; if (sinS) al.push(alerta('medio', sinS + ' retención(es) cuyo documento sustento no consta entre los comprobantes del ejercicio.'));
    return { kpis: [kv('Retenciones recibidas', ds.retRec.length), kv('Renta retenida', money(rRen)), kv('IVA retenido', money(rIva)), kv('Total recibido SRI', money(ds.tot.retRec)), kv('Total ERP', money(eR)), kv('Retenciones emitidas', money(ds.tot.retEmi))],
      tablas: [{ id: 'cod', titulo: 'Resumen por código de retención (Formularios 103 / 104)', cols: [C('Sentido'), C('Impuesto'), C('Código'), C('Líneas', 1), C('Base', 1), C('Valor retenido', 1)],
        rows: Object.keys(agr).sort().map(function (k) { var o = agr[k]; return { k: 'c' + k, c: [o.rol === 'recibido' ? 'Recibida (crédito)' : 'Emitida (agente)', o.tipo, o.cr || '—', String(o.n), money(r2(o.b)), money(r2(o.v))] }; }) },
      { id: 'det', titulo: 'Detalle de comprobantes de retención (07)', cols: [C('Fecha'), C('Serie'), C('Sentido'), C('Tercero'), C('Doc. sustento'), C('Base renta', 1), C('Ret. renta', 1), C('Ret. IVA', 1), C('ISD', 1), C('Total', 1), C('Cruce sustento')], rows: rows,
        tot: ['TOTAL', '', '', '', '', '', '', '', '', money(r2(ds.tot.retRec + ds.tot.retEmi)), ''] }],
      alertas: al, cifra: 'Recibidas ' + money(ds.tot.retRec), dif: ds.erp.ret.length || ds.retRec.length ? r2(ds.tot.retRec - eR) : null };
  }
  function cedT5(ds, rec) {
    var umb = umbralDe(rec), base = ds.ventas.concat(ds.compras), over = base.filter(function (d) { return d.total > umb; }).sort(byFecha);
    var ef = 0, mEf = 0, sin = 0, rev = 0, al = [];
    var rows = over.map(function (d) {
      var f = d.pagos.map(function (p) { return p.f; }), res, cls = '';
      if (!f.length) { res = 'Sin forma de pago en XML'; sin++; cls = 'warn'; }
      else if (f.indexOf('01') >= 0) { res = 'EFECTIVO (01): incumple bancarización'; ef++; mEf += d.total; cls = 'bad'; }
      else if (f.indexOf('15') >= 0 || f.indexOf('21') >= 0) { res = 'Revisar: compensación/endoso'; rev++; cls = 'warn'; }
      else res = 'Sistema financiero';
      return { k: d.clave, f: cls, c: [d.iso, d.serie, d.rol === 'emitido' ? (d.tp === '01' ? 'Venta' : 'Compra (LC)') : (d.tp === '01' ? 'Compra' : 'Venta'), d.rol === 'emitido' ? d.compN : d.razon, money(d.total), f.map(function (x) { return x + (FPAGO[x] ? ' ' + FPAGO[x] : ''); }).join(' / ') || '—', res] };
    });
    if (ef) al.push(alerta('alto', ef + ' operación(es) sobre ' + money(umb) + ' pagadas en efectivo por ' + money(r2(mEf)) + ': riesgo de no deducibilidad del gasto y pérdida de crédito tributario.'));
    if (sin) al.push(alerta('medio', sin + ' operación(es) sin forma de pago en el XML: solicitar soporte bancario.'));
    if (rev) al.push(alerta('info', rev + ' operación(es) con compensación/endoso: confirmar que cumplen la normativa de bancarización.'));
    return { kpis: [kv('Umbral aplicado', money(umb)), kv('Operaciones sobre umbral', over.length), kv('En efectivo (01)', ef), kv('Monto en efectivo', money(r2(mEf))), kv('Sin forma de pago', sin), kv('% incumplimiento', pct(ef, over.length))],
      tablas: [{ id: 'banc', titulo: 'Operaciones sobre el umbral de bancarización', cols: [C('Fecha'), C('Serie'), C('Naturaleza'), C('Tercero'), C('Total', 1), C('Forma(s) de pago'), C('Resultado')], rows: rows,
        tot: ['TOTAL', '', '', '', money(sum(over, 'total')), '', ''] }],
      alertas: al, cifra: ef + ' en efectivo / ' + over.length, dif: null, params: { umbral: umb } };
  }
  function cedT6(ds) {
    var lst = ds.ncV.concat(ds.ndV, ds.ncC, ds.ndC).sort(byFecha), al = [], idx = {};
    (SRI && SRI.docs || []).forEach(function (d) { if (d.tp === '01' || d.tp === '03') idx[d.serie] = d; });
    var norm = function (s) { var p = String(s || '').replace(/[^0-9]/g, ''); return p.length >= 15 ? p.slice(-15) : p; }, idx2 = {};
    Object.keys(idx).forEach(function (k) { idx2[norm(k)] = idx[k]; });
    var rows = lst.map(function (d) {
      var m = idx2[norm(d.mod)], vf = !d.mod ? 'Sin documento modificado' : !m ? 'Doc. modificado no hallado en el SRI leído' : (m.anio !== ds.anio ? 'Doc. de otro ejercicio (' + m.anio + ')' : 'Doc. modificado hallado');
      var cls = !d.mod ? 'bad' : (!m ? 'warn' : (m.anio !== ds.anio ? 'warn' : ''));
      return { k: d.clave, f: cls, c: [d.iso, d.serie, d.tp === '04' ? 'Nota de crédito' : 'Nota de débito', d.rol === 'emitido' ? 'Emitida' : 'Recibida', d.rol === 'emitido' ? d.compN : d.razon, d.mod || '—', money(d.base), money(d.iva), money(d.total), d.motivo || '—', vf] };
    });
    var ncv = sum(ds.ncV, 'base'), pv = ds.tot.ventasBrutas ? ncv / ds.tot.ventasBrutas : 0;
    if (pv > 0.05) al.push(alerta('medio', 'Las notas de crédito emitidas representan ' + (pv * 100).toFixed(1) + '% de las ventas: revisar causas y autorización.'));
    var bad = rows.filter(function (r) { return r.f === 'bad'; }).length; if (bad) al.push(alerta('alto', bad + ' nota(s) sin documento modificado.'));
    var nf = rows.filter(function (r) { return r.f === 'warn'; }).length; if (nf) al.push(alerta('medio', nf + ' nota(s) cuyo documento modificado no está en el ejercicio / no fue hallado.'));
    return { kpis: [kv('NC emitidas', ds.ncV.length + ' · ' + money(ncv)), kv('ND emitidas', ds.ndV.length + ' · ' + money(sum(ds.ndV, 'base'))), kv('NC recibidas', ds.ncC.length + ' · ' + money(sum(ds.ncC, 'base'))), kv('ND recibidas', ds.ndC.length + ' · ' + money(sum(ds.ndC, 'base'))), kv('NC / ventas', pct(ncv, ds.tot.ventasBrutas))],
      tablas: [{ id: 'nc', titulo: 'Notas de crédito (04) y débito (05)', cols: [C('Fecha'), C('Serie'), C('Tipo'), C('Sentido'), C('Tercero'), C('Doc. modificado'), C('Base', 1), C('IVA', 1), C('Total', 1), C('Motivo'), C('Verificación')], rows: rows,
        tot: ['TOTAL', '', '', '', '', '', money(sum(lst, 'base')), money(sum(lst, 'iva')), money(sum(lst, 'total')), '', ''] }],
      alertas: al, cifra: 'NC emitidas ' + money(ncv), dif: null };
  }
  function cedT7(ds) {
    var I = (SRI && SRI.integ) || [], M = (SRI && SRI.manifiestos) || [], al = [];
    var c = function (f) { return I.filter(f).length; };
    var nFmt = c(function (r) { return !r.fmt; }), nDv = c(function (r) { return r.fmt && !r.dv; }), nOk = c(function (r) { return r.hash === 'ok'; }), nAlt = c(function (r) { return r.hash === 'alterado'; });
    var nSin = c(function (r) { return r.hash === 'sin_manifiesto'; }), nNL = c(function (r) { return r.hash === 'no_listado'; }), nDup = c(function (r) { return r.dup; });
    var nRuc = c(function (r) { return r.fmt && !r.ruc; }), nFe = c(function (r) { return r.fmt && !r.fecha; }), nAut = c(function (r) { return !r.aut; }), nAj = c(function (r) { return r.rol === 'ajeno'; });
    var falt = M.reduce(function (s, m) { return s + m.falt.length; }, 0);
    if (nAlt) al.push(alerta('alto', nAlt + ' archivo(s) con hash distinto al MANIFIESTO_INTEGRIDAD.json: posible alteración de evidencia.'));
    if (falt) al.push(alerta('alto', falt + ' comprobante(s) del manifiesto no existen en disco.'));
    if (nDv) al.push(alerta('alto', nDv + ' clave(s) de acceso con dígito verificador (módulo 11) inválido.'));
    if (nFmt) al.push(alerta('alto', nFmt + ' archivo(s) sin clave de acceso de 49 dígitos.'));
    if (nSin) al.push(alerta('medio', nSin + ' archivo(s) sin manifiesto de integridad en su carpeta.'));
    if (nNL) al.push(alerta('medio', nNL + ' archivo(s) no listados en su manifiesto.'));
    if (nDup) al.push(alerta('medio', nDup + ' archivo(s) comparten clave de acceso con otro (versiones).'));
    if (nAut) al.push(alerta('alto', nAut + ' comprobante(s) con estado distinto de AUTORIZADO.'));
    var rows = I.filter(function (r) { return r.err || !r.fmt || !r.dv || !r.ruc || !r.fecha || !r.tipo || !r.aut || r.dup || r.hash !== 'ok'; }).map(function (r) {
      var f = r.hash === 'alterado' || !r.dv || !r.fmt || !r.aut || r.err ? 'bad' : 'warn', yn = function (b) { return b ? 'Sí' : 'NO'; };
      return { k: r.path, f: f, c: [r.path, r.clave || (r.err || '—'), yn(r.fmt), r.fmt ? yn(r.dv) : '—', r.fmt ? yn(r.ruc) : '—', r.fmt ? yn(r.fecha) : '—', yn(r.aut), { ok: 'OK', alterado: 'ALTERADO', sin_manifiesto: 'Sin manifiesto', no_listado: 'No listado' }[r.hash] || r.hash, r.dup ? 'Sí' : 'No'] };
    });
    var mrows = M.map(function (m) { return { k: 'M' + m.path, f: m.alt || m.falt.length || m.error ? 'bad' : '', c: [m.path || '(raíz)', String(m.n), String(m.ok), String(m.alt), String(m.noL), String(m.falt.length), m.error || (m.falt.slice(0, 3).join(', ') + (m.falt.length > 3 ? '…' : '')) || '—'] }; });
    return { kpis: [kv('XML leídos', I.length), kv('Hash verificado OK', nOk), kv('Alterados', nAlt), kv('Sin manifiesto', nSin), kv('Claves módulo 11 válidas', c(function (r) { return r.dv; }) + ' / ' + I.length), kv('Faltantes en disco', falt)],
      tablas: [{ id: 'res', titulo: 'Resumen de pruebas de integridad', cols: [C('Prueba'), C('Resultado', 1)], rows: [
        { k: 'p1', c: ['Clave de acceso con 49 dígitos', (I.length - nFmt) + ' / ' + I.length] }, { k: 'p2', f: nDv ? 'bad' : '', c: ['Dígito verificador módulo 11 válido', (c(function (r) { return r.dv; })) + ' / ' + I.length] },
        { k: 'p3', f: nRuc ? 'warn' : '', c: ['RUC embebido en la clave = RUC del emisor', (I.length - nFmt - nRuc) + ' / ' + (I.length - nFmt)] }, { k: 'p4', f: nFe ? 'warn' : '', c: ['Fecha embebida en la clave = fecha de emisión', (I.length - nFmt - nFe) + ' / ' + (I.length - nFmt)] },
        { k: 'p5', f: nAlt ? 'bad' : '', c: ['SHA-256 igual al manifiesto', nOk + ' OK · ' + nAlt + ' alterados · ' + nNL + ' no listados · ' + nSin + ' sin manifiesto'] }, { k: 'p6', f: nAj ? 'warn' : '', c: ['Comprobantes de otro RUC en la carpeta', String(nAj)] }] },
      { id: 'man', titulo: 'Manifiestos de integridad (MANIFIESTO_INTEGRIDAD.json)', cols: [C('Carpeta'), C('Entradas', 1), C('OK', 1), C('Alterados', 1), C('No listados', 1), C('Faltantes', 1), C('Detalle')], rows: mrows },
      { id: 'exc', titulo: 'Excepciones por archivo', cols: [C('Archivo'), C('Clave de acceso'), C('49 díg.'), C('Mód. 11'), C('RUC=clave'), C('Fecha=clave'), C('Autorizado'), C('Hash'), C('Duplicada')], rows: rows }],
      alertas: al, cifra: nOk + ' OK / ' + nAlt + ' alterados', dif: null };
  }
  function cedC1(ds) {
    var al = [], d = ds.docs, em = d.filter(function (x) { return x.tp === '01' && x.rol === 'emitido'; });
    var porM = porMes(em, function () { return 1; }), eM = porMes(ds.erp.ventas, function () { return 1; });
    var rowsM = MES.map(function (m, i) { return { k: 'm' + pad2(i + 1), f: porM[i] !== eM[i] && ds.erp.ventas.length ? 'warn' : '', c: [m, String(porM[i]), String(eM[i]), String(porM[i] - eM[i])] }; });
    var corte = d.filter(function (x) { return x.fAut && x.fAut.substr(0, 7) !== x.iso.substr(0, 7); }).sort(byFecha);
    var rowsC = corte.map(function (x) { var cr = x.fAut.substr(0, 4) !== String(ds.anio); return { k: x.clave, f: cr ? 'bad' : 'warn', c: [x.iso, x.serie, x.tp, x.fAut.substr(0, 10), cr ? 'Autorizado en otro ejercicio' : 'Autorizado en mes distinto'] }; });
    var fuera = (SRI && SRI.docs || []).filter(function (x) { return x.rol !== 'ajeno' && x.anioCarp !== x.anio && (x.anioCarp === ds.anio || x.anio === ds.anio); });
    var rowsF = fuera.map(function (x) { return { k: x.clave, f: 'warn', c: [x.path, x.iso, x.serie, String(x.anioCarp), String(x.anio)] }; });
    var gr = {}; em.forEach(function (x) { var p = x.serie.split('-'); var k = p[0] + '-' + p[1]; (gr[k] = gr[k] || []).push(parseInt(p[2], 10)); });
    var rowsG = [], nG = 0;
    Object.keys(gr).sort().forEach(function (k) {
      var s = gr[k].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
      for (var i = 1; i < s.length; i++) if (s[i] - s[i - 1] > 1) { nG += s[i] - s[i - 1] - 1; if (rowsG.length < 300) rowsG.push({ k: 'g' + k + '|' + s[i - 1], f: 'warn', c: [k, String(s[i - 1] + 1), String(s[i] - 1), String(s[i] - s[i - 1] - 1)] }); }
    });
    var asFuera = ds.erp.asientos.filter(function (a) { return a.a && a.a !== ds.anio; });
    if (rowsC.length) al.push(alerta('medio', rowsC.length + ' comprobante(s) autorizado(s) en un mes distinto al de emisión (corte).'));
    if (rowsF.length) al.push(alerta('medio', rowsF.length + ' comprobante(s) archivado(s) en una carpeta de ejercicio distinta a su fecha de emisión.'));
    if (nG) al.push(alerta('medio', nG + ' secuencial(es) faltante(s) en facturas emitidas: confirmar anulaciones o comprobantes no archivados.'));
    if (asFuera.length) al.push(alerta('medio', asFuera.length + ' asiento(s) del ERP con fecha fuera del ejercicio.'));
    var rowsA = asFuera.slice(0, 100).map(function (a, i) { return { k: 'a' + i + a.fecha, f: 'warn', c: [a.fecha, String(a.n), money(a.d), money(a.h)] }; });
    return { kpis: [kv('Facturas emitidas del ejercicio', em.length), kv('Corte emisión/autorización', rowsC.length), kv('Carpeta ≠ año emisión', rowsF.length), kv('Secuenciales faltantes', nG), kv('Asientos ERP fuera de ejercicio', asFuera.length)],
      tablas: [{ id: 'mes', titulo: 'Facturas emitidas por mes: SRI vs ERP', cols: [C('Mes'), C('N.º SRI', 1), C('N.º ERP', 1), C('Dif.', 1)], rows: rowsM, tot: ['TOTAL', String(em.length), String(ds.erp.ventas.length), String(em.length - ds.erp.ventas.length)] },
      { id: 'cor', titulo: 'Emisión vs. autorización (corte)', cols: [C('Emisión'), C('Serie'), C('Tipo'), C('Autorización'), C('Observación')], rows: rowsC },
      { id: 'car', titulo: 'Comprobantes en carpeta de otro ejercicio', cols: [C('Archivo'), C('Emisión'), C('Serie'), C('Carpeta'), C('Año emisión')], rows: rowsF },
      { id: 'sec', titulo: 'Huecos de secuencia en facturas emitidas (por establecimiento-punto)', cols: [C('Estab.-Pto.'), C('Desde', 1), C('Hasta', 1), C('Faltantes', 1)], rows: rowsG },
      { id: 'asi', titulo: 'Asientos ERP fuera del ejercicio (primeros 100)', cols: [C('Fecha'), C('Líneas', 1), C('Debe', 1), C('Haber', 1)], rows: rowsA }],
      alertas: al, cifra: nG + ' secuenciales faltantes', dif: null };
  }
  function cedD1(ds, rec, recs) {
    var v = porMes(ds.ventas.concat(ds.ndV), function (x) { return x.base; }), vn = porMes(ds.ncV, function (x) { return x.base; }), c = porMes(ds.compras.concat(ds.ndC), function (x) { return x.base; }), cn = porMes(ds.ncC, function (x) { return x.base; });
    var iv = porMes(ds.ventas.concat(ds.ndV), function (x) { return x.iva; }), al = [], tv = ds.mat.trivialidad, rows = [], pv = null, pc = null;
    for (var i = 0; i < 12; i++) {
      var V = r2(v[i] - vn[i]), K = r2(c[i] - cn[i]), vv = pv === null || !pv ? null : (V - pv) / pv * 100, vc = pc === null || !pc ? null : (K - pc) / pc * 100, flag = '';
      if (vv !== null && Math.abs(vv) > 50 && Math.abs(V - pv) > tv) flag += 'Ventas ' + (vv > 0 ? '↑' : '↓') + ' ';
      if (vc !== null && Math.abs(vc) > 50 && Math.abs(K - pc) > tv) flag += 'Compras ' + (vc > 0 ? '↑' : '↓');
      rows.push({ k: 'm' + pad2(i + 1), f: flag ? 'warn' : '', c: [MES[i], money(V), money(K), money(r2(V - K)), vv === null ? '—' : vv.toFixed(1) + '%', vc === null ? '—' : vc.toFixed(1) + '%', V ? (iv[i] / V * 100).toFixed(1) + '%' : '—', flag.trim() || '—'] });
      if (flag) al.push(alerta('medio', MES[i] + ': variación inusual (' + flag.trim() + ') frente al mes anterior; obtener explicación de la administración (NIA 520).'));
      pv = V || pv; pc = K || pc;
    }
    var prog = CATALOGO.filter(function (x) { return x.codigo !== 'D-1'; }).map(function (x) {
      var cc = computeCedula(x.codigo, ds, recs[x.codigo], recs, true), r = recs[x.codigo] || {}, mk = Object.keys(r.marcas || {}).reduce(function (s, k) { return s + (r.marcas[k] || []).filter(function (z) { return z === '⚠' || z === 'Ⓗ'; }).length; }, 0);
      var dd = cc.dif, cls = dd === null || dd === undefined ? 'Sin cruce' : Math.abs(dd) <= 0.01 ? 'Sin diferencia' : Math.abs(dd) <= tv ? 'Bajo trivialidad' : (Math.abs(dd) <= ds.mat.ejecucion ? 'Sobre trivialidad' : 'Sobre materialidad de ejecución');
      return { k: x.codigo, f: /ejecución/.test(cls) ? 'bad' : (/Sobre triv/.test(cls) ? 'warn' : ''), c: [x.codigo, x.nombre, (r.estado || 'pendiente').toUpperCase(), cc.cifra, dd === null || dd === undefined ? '—' : money(dd), cls, String(mk)] };
    });
    var vb = ds.tot.ventasBrutas;
    var ratios = [['Compras netas / ingresos netos', pct(ds.tot.comprasNetas, ds.tot.ingresosNetos)], ['IVA ventas / base ventas', pct(ds.tot.ivaVentas, ds.tot.ingresosNetos)], ['Retenciones recibidas / ingresos', pct(ds.tot.retRec, ds.tot.ingresosNetos)], ['Notas de crédito / ventas', pct(ds.tot.ncVentas, vb)],
      ['Materialidad global / ejecución / trivialidad', ds.mat.sinDatos ? 'Sin datos' : money(ds.mat.global) + ' / ' + money(ds.mat.ejecucion) + ' / ' + money(ds.mat.trivialidad)]].map(function (x, i) { return { k: 'r' + i, c: x }; });
    return { kpis: [kv('Ingresos netos', money(ds.tot.ingresosNetos)), kv('Compras netas', money(ds.tot.comprasNetas)), kv('Margen bruto aprox.', money(r2(ds.tot.ingresosNetos - ds.tot.comprasNetas))), kv('Materialidad global', ds.mat.sinDatos ? '—' : money(ds.mat.global)), kv('Trivialidad', ds.mat.sinDatos ? '—' : money(ds.mat.trivialidad))],
      tablas: [{ id: 'ana', titulo: 'Análisis mensual y variaciones', cols: [C('Mes'), C('Ventas netas', 1), C('Compras netas', 1), C('Margen aprox.', 1), C('Var. ventas', 1), C('Var. compras', 1), C('IVA / base', 1), C('Alerta')], rows: rows,
        tot: ['TOTAL', money(ds.tot.ingresosNetos), money(ds.tot.comprasNetas), money(r2(ds.tot.ingresosNetos - ds.tot.comprasNetas)), '', '', '', ''] },
      { id: 'rat', titulo: 'Razones clave', cols: [C('Razón'), C('Valor', 1)], rows: ratios },
      { id: 'prg', titulo: 'Estado del programa y diferencias vs. materialidad (NIA 320 / 450)', cols: [C('Cód.'), C('Cédula'), C('Estado'), C('Cifra clave'), C('Dif. SRI − ERP', 1), C('Evaluación'), C('Marcas ⚠/Ⓗ', 1)], rows: prog }],
      alertas: al.slice(0, 12), cifra: ds.mat.sinDatos ? 'Sin materialidad' : 'Mat. ' + money(ds.mat.global), dif: null };
  }
  function computeCedula(code, ds, rec, recs, ligero) {
    var def = CATALOGO.filter(function (x) { return x.codigo === code; })[0];
    var u = code === 'T-5' ? umbralDe(rec) : 0, ck = code + '|' + u;
    if (ds.ced[ck] && !ligero) return ds.ced[ck];
    var r;
    switch (code) {
      case 'T-1': r = cedVentasCompras(ds, true); break;
      case 'T-2': r = cedVentasCompras(ds, false); break;
      case 'T-3': r = cedT3(ds); break; case 'T-4': r = cedT4(ds); break; case 'T-5': r = cedT5(ds, rec); break;
      case 'T-6': r = cedT6(ds); break; case 'T-7': r = cedT7(ds); break; case 'C-1': r = cedC1(ds); break;
      case 'D-1': r = cedD1(ds, rec, recs || RECS); break;
      case 'M-1': r = cedM1(ds); break; case 'PS-1': r = cedPS1(ds); break;
      default: r = cedSumaria(ds, rec, code);
    }
    r.def = def; ds.ced[ck] = r; return r;
  }
  function hashCedula(c) { return sha256(stable({ k: c.kpis, t: c.tablas })); }

  /* ===================== CONTABILIDAD REAL DEL ERP (solo lectura, aislada por RUC) ===================== */
  var RUBROS = { 'S-1': 'Efectivo y equivalentes', 'S-2': 'Cuentas por cobrar', 'S-3': 'Inventarios', 'S-4': 'Propiedad, planta y equipo', 'S-5': 'Pasivos corrientes', 'S-6': 'Patrimonio', 'S-7': 'Ingresos operacionales', 'S-8': 'Costo de ventas', 'S-9': 'Gastos administrativos y de ventas', 'S-10': 'Otras cuentas (fuera de los rubros anteriores)' };
  Object.keys(RUBROS).forEach(function (k) { CATALOGO.push({ codigo: k, nombre: 'Sumaria · ' + RUBROS[k], nia: 'NIIF / NIA 500', objetivo: 'Saldos del rubro importados desde la contabilidad del ERP.' }); });
  CATALOGO.push({ codigo: 'M-1', nombre: 'Cédula de Materialidad', nia: 'NIA 320', objetivo: 'Materialidad global, de ejecución y umbral de trivialidad.' });
  CATALOGO.push({ codigo: 'PS-1', nombre: 'Pruebas Sustantivas Contables Automáticas', nia: 'NIA 330 / 265 / 450', objetivo: 'Partida doble, asientos manuales sin soporte y saldos contrarios a su naturaleza.' });

  function ruc13(v) { var d = dig(v); return d.length === 10 ? d + '001' : d; }
  function rucActivo() { var c = cliActivo(); return c ? ruc13(c.ruc) : ''; }
  function cts(v) { return Math.round(num(v) * 100); }
  function usd(c) { return money(c / 100); }
  function clasificar(nom, cta) {
    var n = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), cod = String((cta && cta.cod) || ''), tc = String((cta && cta.tipo) || '').toLowerCase();
    var t = /^activo/.test(tc) ? 'A' : /^pasivo/.test(tc) ? 'P' : /^patrimonio/.test(tc) ? 'K' : /^ingreso/.test(tc) ? 'I' : /^(costo|gasto|egreso)/.test(tc) ? 'G' : ({ '1': 'A', '2': 'P', '3': 'K', '4': 'I', '5': 'G', '6': 'G' })[cod.charAt(0)];
    if (!t) t = /iva compras|credito tributario|a favor|anticipo a |depreciacion acumulada/.test(n) ? 'A' : /por pagar|prestamo|obligacion|provision|anticipo de cliente/.test(n) ? 'P' : /capital|reserva|resultados? acumulad|utilidad|perdida acumulad|patrimonio/.test(n) ? 'K'
      : /costo|gasto|sueldo|depreciacion|arriendo|honorario/.test(n) ? 'G' : /^ventas|ingreso|en ventas|sobre ventas/.test(n) ? 'I' : /caja|banco|efectivo|cobrar|inventario|mercader|propiedad|equipo|vehiculo|mueble|terreno|edificio|maquinaria/.test(n) ? 'A' : 'X';
    var contra = (t === 'A' && /depreciacion acumulada|deterioro|incobrable/.test(n)) || (t === 'I' && /devolucion|descuento/.test(n)) || (t === 'K' && /perdida/.test(n));
    var r = 'S-10';
    if (t === 'A' && !/iva|retencion|tributario|anticipo/.test(n)) r = /depreciacion|propiedad|planta|equipo|mueble|vehiculo|maquinaria|terreno|edificio|activo fijo/.test(n) ? 'S-4' : /cobrar|clientes|incobrable/.test(n) ? 'S-2' : /inventario|mercader/.test(n) ? 'S-3' : /\bcaja\b|banco|efectivo|equivalente/.test(n) ? 'S-1' : 'S-10';
    else if (t === 'P') r = (/^2\.2/.test(cod) || /largo plazo|no corriente|jubilacion|desahucio/.test(n)) ? 'S-10' : 'S-5';
    else if (t === 'K') r = 'S-6';
    else if (t === 'I') r = /otros ingresos|no operaci|financier/.test(n) ? 'S-10' : 'S-7';
    else if (t === 'G') r = /costo de (venta|produccion)|^costo/.test(n) ? 'S-8' : /financier|impuesto a la renta|participacion/.test(n) ? 'S-10' : 'S-9';
    return { t: t, rubro: r, nat: (t === 'P' || t === 'K' || t === 'I' ? -1 : 1) * (contra ? -1 : 1), pres: (t === 'P' || t === 'K' || t === 'I') ? -1 : 1 };
  }
  function esApertura(a) { return /^apertura/i.test(a.ref || '') || /asiento de apertura/i.test(a.glosa || ''); }
  function esReversa(a) { return !!(a.anulado || a.reversa || a.reversaDe || a.anulaA) || /revers|contra-?asiento|anulaci/i.test((a.glosa || '') + ' ' + (a.ref || '')); }
  function contabilidad(ci, anio) {
    var cli = ci.cli, ok = cli && ruc13(cli.ruc) === ci.ruc, cd = (ok && cli.contData) || {};
    var porNom = {}, porCod = {}; arr(cd.catalogo || cd.planCuentas || cd.plan).forEach(function (c) { var x = { cod: c.cod || c.codigo || '', nom: c.nom || c.nombre || '', tipo: c.tipo || '' }; if (x.nom) porNom[x.nom.trim().toLowerCase()] = x; if (x.cod) porCod[x.cod] = x; });
    var todos = arr(cd.asientos).map(function (a) { return { a: a, anio: pf(a.fecha).a || anio }; }).filter(function (x) { return x.anio <= anio; });
    var si = cd.situacionInicial || {}, siAnio = parseInt(si.ejercicio, 10) || 0;
    var base = 0; todos.forEach(function (x) { if (esApertura(x.a) && !esReversa(x.a) && x.anio > base) base = x.anio; });
    var usaSI = siAnio === anio && base !== anio && Object.keys(si.saldos || {}).length > 0; if (usaSI) base = anio;
    var C_ = {};
    function cuenta(ref) {
      var k = String(ref || '(sin cuenta)').trim(), x = porNom[k.toLowerCase()] || porCod[k] || { cod: /^\d/.test(k) ? k : '', nom: k, tipo: '' };
      return C_[x.nom] || (C_[x.nom] = Object.assign({ nom: x.nom, cod: x.cod, ini: 0, d: 0, h: 0, movs: [] }, clasificar(x.nom, x)));
    }
    if (usaSI) Object.keys(si.saldos).forEach(function (k) { var c = cuenta(k), v = cts(si.saldos[k]); if (v) c.ini += c.pres * v; });
    var lista = [];
    todos.forEach(function (x) {
      if (x.anio < base) return;
      var a = x.a, ap = esApertura(a), cierre = /^cierre/i.test(a.ref || '') || /asiento de cierre/i.test(a.glosa || ''), td = 0, th = 0, ls = [];
      arr(a.detalle || a.movimientos || a.lineas || a.items).forEach(function (l) {
        var c = cuenta(l.cuenta || l.codigo), d = cts(first(l, ['debe', 'debito'])), h = cts(first(l, ['haber', 'credito'])), resultado = c.t === 'I' || c.t === 'G';
        td += d; th += h; ls.push({ c: c, d: d, h: h });
        if (resultado && cierre) return;
        if (resultado && x.anio < anio) { c.prev = (c.prev || 0) + d - h; return; }
        if (ap || x.anio < anio) c.ini += d - h; else { c.d += d; c.h += h; c.movs.push({ f: String(a.fecha || ''), v: d - h }); }
      });
      if (x.anio === anio) lista.push({ a: a, d: td, h: th, ls: ls, ap: ap });
    });
    var cuentas = Object.keys(C_).map(function (k) { var c = C_[k]; c.fin = c.ini + c.d - c.h; return c; });
    var T = { A: 0, P: 0, K: 0, I: 0, G: 0, X: 0 }, imp = 0, prev = 0;
    cuentas.forEach(function (c) { T[c.t] += c.fin * c.pres; prev += c.prev || 0; if (c.t === 'G' && /impuesto a la renta/i.test(c.nom)) imp += c.fin; });
    var res = T.I - T.G;
    return { cuentas: cuentas, asientos: lista, n: lista.length + (usaSI ? 1 : 0), usaSI: usaSI,
      tot: { activos: T.A / 100, pasivos: T.P / 100, patrimonio: T.K / 100, ingresos: T.I / 100, gastos: T.G / 100, uai: (res + imp) / 100, resultado: res / 100, ecuacion: (T.A - T.P - T.K - res + prev) / 100 } };
  }

  /* ===================== SUMARIAS · MATERIALIDAD · PRUEBAS ===================== */
  function filasRubro(ct, code) {
    return ct.cuentas.filter(function (c) { return c.rubro === code && (c.ini || c.d || c.h); }).sort(function (a, b) { return (a.cod || a.nom).localeCompare(b.cod || b.nom); })
      .map(function (c) { return { cod: c.cod, nom: c.nom, ini: c.ini * c.pres, d: c.d, h: c.h, fin: c.fin * c.pres }; });
  }
  function cedSumaria(ds, rec, code) {
    var imp = rec && rec.imp && rec.imp.ruc === ds.ci.ruc ? rec.imp : null, L = imp ? imp.filas : [], al = [];
    var t = function (k) { return L.reduce(function (s, x) { return s + x[k]; }, 0); };
    if (!imp) al.push(alerta('info', 'Pulse «Importar saldos desde Contabilidad ERP» para llenar esta sumaria.'));
    else if (stable(filasRubro(ds.cont, code)) !== stable(L)) al.push(alerta('medio', 'La contabilidad cambió desde la importación del ' + new Date(imp.fecha).toLocaleString('es-EC') + '. Reimporte (solo actualiza cédulas en estado Pendiente).'));
    if (imp && Math.abs(ds.cont.tot.ecuacion) > 0.009) al.push(alerta('alto', 'La ecuación contable no cuadra por ' + money(ds.cont.tot.ecuacion) + ': revise PS-1 y la situación inicial.'));
    return { kpis: [kv('Cuentas', L.length), kv('Saldo inicial', usd(t('ini'))), kv('Saldo final', usd(t('fin'))), kv('Variación', usd(t('fin') - t('ini')))],
      tablas: [{ id: 'sum', titulo: RUBROS[code], cols: [C('Código'), C('Cuenta'), C('Saldo inicial', 1), C('Debe', 1), C('Haber', 1), C('Saldo final', 1), C('Variación', 1)],
        rows: L.map(function (x) { return { k: 'c' + x.nom, f: x.fin < 0 && !/depreciaci|deterioro|incobrab|devoluc|descuento|p[eé]rdida/i.test(x.nom) ? 'warn' : '', c: [x.cod || '—', x.nom, usd(x.ini), usd(x.d), usd(x.h), usd(x.fin), usd(x.fin - x.ini)] }; }),
        tot: ['', 'TOTAL', usd(t('ini')), usd(t('d')), usd(t('h')), usd(t('fin')), usd(t('fin') - t('ini'))] }],
      alertas: al, cifra: imp ? 'Saldo ' + usd(t('fin')) : 'Sin importar', dif: null };
  }
  function cedM1(ds) {
    var m = ds.mat, v = function (x) { return m.sinDatos ? 'Sin datos' : money(x); };
    return { kpis: [kv('Materialidad global', v(m.global)), kv('Materialidad de ejecución', v(m.ejecucion)), kv('Umbral de trivialidad', v(m.trivialidad))],
      tablas: [{ id: 'mat', titulo: 'Referencias NIA 320 (criterio conservador: la menor cifra positiva)', cols: [C('Referencia'), C('Base', 1), C('%', 1), C('Materialidad', 1), C('Fuente'), C('Selección')],
        rows: m.benchmarks.map(function (b) { return { k: b.clave, c: [b.nombre, money(b.base), (b.pct * 100).toFixed(1) + '%', money(b.valor), b.fuente, b.clave === m.seleccionado ? '✓ Seleccionada' : ''] }; }) }],
      alertas: m.sinDatos ? [alerta('medio', 'No existen ingresos, activos ni utilidad positivos en la contabilidad ni en el SRI.')] : [], cifra: m.sinDatos ? 'Sin datos' : 'Mat. ' + money(m.global), dif: null };
  }
  function djb(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function pruebas(ds) {
    var ct = ds.cont, a1 = [], a2 = [], a3 = [], enc = ds.ci.ruc + '_' + ds.anio;
    function H(tipo, clave, nia, titulo, detalle, importe, extra) {
      var g = ds.mat.sinDatos ? 'medio' : Math.abs(importe) / 100 > ds.mat.ejecucion ? 'alto' : Math.abs(importe) / 100 > ds.mat.trivialidad ? 'medio' : 'bajo';
      return Object.assign({ id: enc + '_H_' + tipo + '_' + djb(clave + '|' + importe), ruc: ds.ci.ruc, encId: enc, anio: ds.anio, origen: 'verificador-contable', tipo: tipo, nia: nia, titulo: titulo, detalle: detalle, importe: importe / 100, severidad: g, estado: 'abierto' }, extra);
    }
    ct.asientos.forEach(function (x, i) {
      var a = x.a, id = String(a.id || a.ref || 'n' + i), ref = a.glosa || a.ref || '—';
      if (x.d !== x.h) a1.push({ h: H('descuadre', id, 'NIA 450', 'Asiento descuadrado', (a.fecha || '') + ' · ' + ref + ' · Debe ' + usd(x.d) + ' / Haber ' + usd(x.h), x.d - x.h, { asientoId: id }), c: [a.fecha || '—', ref, usd(x.d), usd(x.h), usd(x.d - x.h)] });
      var ctl = x.ls.filter(function (l) { return l.c.rubro === 'S-1' || l.c.rubro === 'S-3'; });
      var soporte = a.doc || a.documento || a.soporte || a.comprobante || a.numDoc || /\d{3}-\d{3}-\d{4,9}|\d{49}/.test(a.glosa || '') || (a.ref && !/^man(ual)?\b/i.test(a.ref));
      if (ctl.length && !soporte && !x.ap && !esReversa(a)) {
        var m = ctl.reduce(function (s, l) { return s + Math.max(l.d, l.h); }, 0), nom = ctl.map(function (l) { return l.c.nom; }).join(', ');
        a2.push({ h: H('manual_sin_soporte', id, 'NIA 265', 'Asiento manual en cuenta de control sin soporte', (a.fecha || '') + ' · ' + ref + ' · ' + nom, m, { asientoId: id }), c: [a.fecha || '—', ref, nom, usd(m)] });
      }
    });
    ct.cuentas.forEach(function (c) {
      if (c.t === 'X') return;
      var mal = c.fin * c.nat < 0 ? c.fin : 0, cuando = 'Saldo final';
      if (!mal && c.rubro === 'S-1') {
        var s = c.ini, dia = {}; c.movs.forEach(function (m) { dia[m.f] = (dia[m.f] || 0) + m.v; });
        var orden = function (f) { return f.replace(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/, function (_, d, m, y) { return y + '-' + pad2(+m) + '-' + pad2(+d); }); };
        Object.keys(dia).sort(function (a, b) { return orden(a) < orden(b) ? -1 : 1; }).forEach(function (f) { s += dia[f]; if (s < mal) { mal = s; cuando = 'Sobregiro al ' + f; } });
      }
      if (mal) a3.push({ h: H('saldo_contrario', c.nom, 'NIA 450', 'Saldo contrario a su naturaleza: ' + c.nom, cuando + ': ' + usd(Math.abs(mal)) + (c.nat > 0 ? ' acreedor' : ' deudor'), mal, { cuenta: c.nom }), c: [c.nom, c.nat > 0 ? 'Deudora' : 'Acreedora', cuando, usd(mal * c.nat)] });
    });
    return [a1, a2, a3];
  }
  function cedPS1(ds) {
    var p = pruebas(ds), al = [];
    if (!ds.cont.n) al.push(alerta('medio', 'El ERP no tiene asientos del ejercicio para este RUC.'));
    if (p[0].length) al.push(alerta('alto', p[0].length + ' asiento(s) descuadrado(s).'));
    if (p[1].length) al.push(alerta('medio', p[1].length + ' asiento(s) manual(es) en Caja/Bancos/Inventarios sin documento soporte.'));
    if (p[2].length) al.push(alerta('alto', p[2].length + ' cuenta(s) con saldo contrario a su naturaleza.'));
    var T = function (id, titulo, cols, l) { return { id: id, titulo: titulo, hz: 1, cols: cols, rows: l.map(function (x) { return { k: x.h.id, h: x.h, f: x.h.severidad === 'alto' ? 'bad' : 'warn', c: x.c }; }) }; };
    return { kpis: [kv('Asientos analizados', ds.cont.asientos.length), kv('Descuadrados', p[0].length), kv('Manuales sin soporte', p[1].length), kv('Saldos contrarios', p[2].length)],
      tablas: [T('des', 'a) Asientos descuadrados', [C('Fecha'), C('Glosa / ref.'), C('Debe', 1), C('Haber', 1), C('Diferencia', 1)], p[0]),
        T('man', 'b) Asientos manuales sin soporte en cuentas de control', [C('Fecha'), C('Glosa / ref.'), C('Cuentas'), C('Importe', 1)], p[1]),
        T('con', 'c) Saldos contrarios a la naturaleza', [C('Cuenta'), C('Naturaleza'), C('Momento'), C('Saldo según naturaleza', 1)], p[2])],
      alertas: al, cifra: (p[0].length + p[1].length + p[2].length) + ' hallazgo(s)', dif: null };
  }

  /* ===================== IMPORTACIÓN Y HALLAZGOS ===================== */
  async function importarSaldos() {
    var ci = clienteInfo(); if (!ci || rucActivo() !== ci.ruc) return say('El RUC del cliente activo no coincide con el encargo.', true);
    var anio = anioSel || ci.anio; await asegurarCedulas(); DSC = null;
    var ds = getDS(anio); if (!ds.cont.n) return say('No hay asientos ni saldos iniciales para el ejercicio ' + anio + '.', true);
    var lote = [], omit = 0, fecha = iso();
    Object.keys(RUBROS).forEach(function (k) {
      var r = RECS[k]; if (!r || r.ruc !== ci.ruc) return;
      if (r.estado !== 'pendiente') { omit++; return; }
      r.imp = { ruc: ci.ruc, fecha: fecha, filas: filasRubro(ds.cont, k) }; r.actualizado = fecha; hist(r, 'Saldos importados desde Contabilidad ERP', r.imp.filas.length + ' cuentas'); lote.push(r);
    });
    if (rucActivo() !== ci.ruc) return say('Cambió el cliente activo: importación cancelada.', true);
    if (lote.length) await dbPutMany('cedulas', lote);
    DSC = null; await asegurarCedulas(); pintar(); bitac('Auditoría · Saldos importados', ci.ruc + ' · ' + anio);
    say(lote.length + ' sumarias actualizadas' + (omit ? ' · ' + omit + ' revisadas/aprobadas sin tocar' : '') + '.');
  }
  var ENVIADOS = {};
  function listaHz() { if (!window.JAVTEFA_HALLAZGOS) window.JAVTEFA_HALLAZGOS = []; return window.JAVTEFA_HALLAZGOS; }
  function enviado(id) { var L = listaHz(); return !!ENVIADOS[id] || (Array.isArray(L) && L.some(function (x) { return x.id === id; })); }
  async function enviarHallazgo(h) {
    if (h.ruc !== rucActivo()) throw new Error('El hallazgo pertenece a otro RUC.');
    if (enviado(h.id)) return;
    var o = Object.assign({ fecha: iso(), auditor: usuario() }, h);
    try { await dbAdd('hallazgos', o); } catch (e) { if (!e || e.name !== 'ConstraintError') throw e; o = await dbGet('hallazgos', h.id); }
    var L = listaHz(), fn = L.agregar || L.add || L.registrar;
    if (Array.isArray(L)) L.push(o); else if (typeof fn === 'function') fn.call(L, o);
    ENVIADOS[h.id] = 1;
    window.dispatchEvent(new CustomEvent('jv:hallazgo', { detail: o }));
  }
  function cargarHallazgos(ruc) {
    var L = listaHz(); ENVIADOS = {};
    if (Array.isArray(L)) for (var i = L.length - 1; i >= 0; i--) if (L[i].origen === 'verificador-contable' && L[i].ruc !== ruc) L.splice(i, 1);
    if (!ruc) return;
    dbByIdx('hallazgos', 'ruc', ruc).then(function (l) { if (rucActivo() !== ruc || !Array.isArray(L)) return; l.forEach(function (h) { if (h.origen === 'verificador-contable' && !enviado(h.id)) L.push(h); }); }).catch(function () {});
  }
  async function enviarDesde(id) {
    var c = computeCedula('PS-1', getDS(anioSel), RECS['PS-1'], RECS), n = 0;
    for (var t of c.tablas) for (var r of t.rows) if ((!id || r.h.id === id) && !enviado(r.h.id)) { await enviarHallazgo(r.h); n++; }
    say(n + ' hallazgo(s) enviado(s) a NIA 265 / 450.'); pintar();
  }

  /* ===================== PERSISTENCIA DE CÉDULAS ===================== */
  async function asegurarCedulas() {
    var ci = clienteInfo(); if (!ci) return; var anio = anioSel || ci.anio, encId = ci.ruc + '_' + anio;
    var list = await dbByIdx('cedulas', 'encId', encId); RECS = {}; list.forEach(function (r) { RECS[r.codigo] = r; });
    var nuevos = [], ds = getDS(anio);
    CATALOGO.forEach(function (c) {
      if (!RECS[c.codigo]) { var r = { id: encId + '_' + c.codigo, encId: encId, ruc: ci.ruc, anio: anio, codigo: c.codigo, nombre: c.nombre, nia: c.nia, estado: 'pendiente', preparador: usuario(), revisor: '', fechaPrep: null, fechaRev: null, notas: '', marcas: {}, marcasCedula: [], notasFila: {}, params: {}, historial: [{ fecha: iso(), accion: 'Cédula generada automáticamente', detalle: 'Fuente: SRI + ERP' }], creado: iso(), actualizado: iso() }; RECS[c.codigo] = r; nuevos.push(r); }
    });
    if (ds) CATALOGO.forEach(function (c) { var r = RECS[c.codigo]; if (r.estado !== 'aprobado') { var cc = computeCedula(c.codigo, ds, r, RECS); r.cifras = cc.kpis; r.cifra = cc.cifra; r.dif = cc.dif; if (nuevos.indexOf(r) < 0) nuevos.push(r); } });
    if (nuevos.length) await dbPutMany('cedulas', nuevos);
    RECS_ENC = encId;
  }
  function guardarRec(rec) { clearTimeout(saveT[rec.id]); saveT[rec.id] = setTimeout(function () { rec.actualizado = iso(); dbPut('cedulas', rec).catch(function (e) { say('No se pudo guardar la cédula: ' + e.message, true); }); }, 300); }
  function hist(rec, accion, detalle) { rec.historial = rec.historial || []; rec.historial.push({ fecha: iso(), accion: accion, detalle: detalle || '' }); }
  async function aprobar(code) {
    var rec = RECS[code], ci = clienteInfo(), ds = getDS(anioSel || ci.anio), c = computeCedula(code, ds, rec, RECS);
    if (!rec.revisor.trim()) return say('Registre el revisor antes de aprobar.', true);
    if (rec.revisor.trim().toLowerCase() === (rec.preparador || '').trim().toLowerCase() && !confirm('Preparador y revisor son la misma persona (revisión independiente, NIA 220). ¿Aprobar de todos modos?')) return;
    var fecha = iso(), hd = await hashCedula(c), meta = { carpeta: SRI ? SRI.carpeta : '', xmlLeidos: SRI ? SRI.integ.length : 0, leido: SRI ? SRI.iso : null, erp: ds.erp.fuente, manifiestos: SRI ? SRI.manifiestos.length : 0 };
    var contenido = { version: 'JAVTEFA-CED-2', cedula: { codigo: code, nombre: c.def.nombre, nia: c.def.nia, objetivo: c.def.objetivo }, encargo: { ruc: ci.ruc, anio: ds.anio, cliente: ci.nombre }, preparador: rec.preparador, revisor: rec.revisor, fechaPrep: rec.fechaPrep, fechaRev: fecha,
      notas: rec.notas, marcas: rec.marcas, marcasCedula: rec.marcasCedula, notasFila: rec.notasFila, parametros: rec.params, kpis: c.kpis, alertas: c.alertas, tablas: c.tablas, fuente: meta, hashDatos: hd };
    var hash = await sha256(stable(contenido));
    var snap = { id: rec.encId + '_CED_' + code + '_' + Date.now(), encId: rec.encId, ruc: rec.ruc, tipo: 'cedula', codigo: code, fecha: fecha, sello: new Date(fecha).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }) + ' (ECT)', algoritmo: 'SHA-256', hash: hash, aprobadoPor: rec.revisor, contenido: contenido };
    await dbAdd('snapshots', snap);
    rec.estado = 'aprobado'; rec.fechaRev = fecha; rec.snapshotId = snap.id; rec.hashAprobado = hash; rec.hashDatos = hd; hist(rec, 'Aprobada y congelada', 'Instantánea ' + snap.id + ' · SHA-256 ' + hash);
    rec.actualizado = iso(); await dbPut('cedulas', rec);
    bitac('Auditoría · Cédula aprobada', code + ' · ' + ci.nombre + ' · ' + hash.slice(0, 16)); say('Cédula ' + code + ' aprobada. Instantánea SHA-256 ' + hash.slice(0, 12) + '… guardada.');
  }
  async function cambiarEstado(code, a) {
    var rec = RECS[code]; if (!rec) return;
    if (a === 'revisado') { if (!rec.preparador.trim()) return say('Registre el preparador.', true); rec.estado = 'revisado'; rec.fechaPrep = iso(); hist(rec, 'Marcada como Revisada', 'Preparó: ' + rec.preparador); }
    else if (a === 'pendiente') { rec.estado = 'pendiente'; hist(rec, 'Devuelta a Pendiente', ''); }
    else if (a === 'aprobado') { await aprobar(code); return pintar(); }
    else if (a === 'reabrir') { if (!confirm('La cédula aprobada se reabrirá. Las instantáneas anteriores se conservan intactas. ¿Continuar?')) return; rec.estado = 'pendiente'; hist(rec, 'Reabierta tras aprobación', 'Instantánea previa conservada: ' + (rec.snapshotId || '')); }
    rec.actualizado = iso(); await dbPut('cedulas', rec); pintar();
  }

  /* ===================== ESTILOS ===================== */
  function injectCss() {
    if (document.getElementById('jc-css')) return;
    var s = document.createElement('style'); s.id = 'jc-css';
    s.textContent = ['.jc-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 10px}',
      '.jc-btn{background:#1e3a5f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer}.jc-btn.sec{background:#e5e7eb;color:#1f2937}.jc-btn.ok{background:#047857}.jc-btn.bad{background:#b91c1c}.jc-btn[disabled]{opacity:.45;cursor:not-allowed}',
      '.jc-rec{background:none;border:0;color:#6b7280;text-decoration:underline;font-size:12px;cursor:pointer;padding:0}',
      '.jc-b{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:600}.jc-b.pendiente{background:#fef3c7;color:#92400e}.jc-b.revisado{background:#dbeafe;color:#1e40af}.jc-b.aprobado{background:#dcfce7;color:#166534}',
      '.jc-al{padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 0;border:1px solid}.jc-al.alto{background:#fef2f2;border-color:#fca5a5}.jc-al.medio{background:#fffbeb;border-color:#fcd34d}.jc-al.info{background:#eff6ff;border-color:#bfdbfe}',
      '.jaud tr.bad td{background:#fef2f2}.jaud tr.warn td{background:#fffbeb}.jaud td.r,.jaud th.r{text-align:right;white-space:nowrap}.jaud tr.tot td{font-weight:700;background:#f3f4f6}',
      '.jc-mk{cursor:pointer;min-width:70px;white-space:nowrap;font-size:15px}.jc-mk:hover{background:#e0e7ff}.jc-tw{overflow-x:auto;margin-bottom:6px}',
      '.jc-in{border:1px solid #d1d5db;border-radius:6px;padding:5px 8px;font-size:13px}.jc-ta{width:100%;min-height:90px;border:1px solid #d1d5db;border-radius:6px;padding:8px;font-size:13px;box-sizing:border-box}',
      '#jc-pal{position:fixed;z-index:99998;background:#fff;border:1px solid #9ca3af;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.25);padding:10px;width:290px}',
      '#jc-pal .m{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}#jc-pal .m button{font-size:18px;width:36px;height:34px;border:1px solid #d1d5db;border-radius:6px;background:#fff;cursor:pointer}#jc-pal .m button.on{background:#1e3a5f;color:#fff}',
      '.jc-pg{display:flex;gap:8px;align-items:center;font-size:12px;color:#6b7280;margin:4px 0 12px}'].join('');
    document.head.appendChild(s);
  }

  /* ===================== UI · PESTAÑA 2 ===================== */
  function estadoSriHtml() {
    var h = '<span class="sub">', S = SRI;
    if (PROG && scanning) return h + 'Leyendo carpeta SRI… ' + PROG.hechos + ' / ' + PROG.total + ' XML</span>';
    if (!S) return h + 'Sin lectura de la carpeta SRI todavía.</span>';
    if (S.estado === 'ok') return h + 'Carpeta «' + esc(S.carpeta) + '» · ' + S.integ.length + ' XML · ejercicios ' + esc(S.anios.join(', ') || '—') + ' · leído ' + esc(new Date(S.iso).toLocaleTimeString('es-EC')) + '</span>';
    return h + esc(S.msg || S.estado) + '</span>' + (S.estado === 'sinPermiso' ? ' <button type="button" class="jc-rec" data-a="reconectar">Reconectar carpeta SRI</button>' : '');
  }
  function refrescarEstado() { document.querySelectorAll('.jc-estado').forEach(function (n) { n.innerHTML = estadoSriHtml(); }); }
  function leyenda() { return '<h3>Leyenda de marcas de auditoría</h3><table><tr><th>Marca</th><th>Significado</th></tr>' + MARCAS.map(function (m) { return '<tr><td style="font-size:16px">' + esc(m.s) + '</td><td><b>' + esc(m.n) + '</b>: ' + esc(m.d) + '</td></tr>'; }).join('') + '</table>'; }
  function kpisHtml(k) { return '<div class="jaud-kpis">' + k.map(function (x) { return '<div class="jaud-kpi"><span>' + esc(x.l) + '</span><b>' + esc(x.v) + '</b></div>'; }).join('') + '</div>'; }
  function alertasHtml(a) { return (a || []).map(function (x) { return '<div class="jc-al ' + x.n + '">' + (x.n === 'alto' ? '⚠ ' : '') + esc(x.t) + '</div>'; }).join(''); }
  function aniosOpc(ci) { var s = {}; (SRI && SRI.anios || []).forEach(function (a) { s[a] = 1; }); s[ci.anio] = 1; s[new Date().getFullYear()] = 1; return Object.keys(s).sort().reverse(); }
  function cabecera(ci) {
    return '<div class="jc-bar"><label class="sub">Ejercicio <select class="jc-in" data-a="anio">' + aniosOpc(ci).map(function (a) { return '<option ' + (String(a) === String(anioSel || ci.anio) ? 'selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="jc-btn sec" data-a="refrescar">Actualizar lectura SRI</button><button type="button" class="jc-btn ok" data-a="importar">Importar saldos desde Contabilidad ERP</button><span class="jc-estado">' + estadoSriHtml() + '</span></div>';
  }
  function marcasCount(rec) { var n = 0; Object.keys(rec.marcas || {}).forEach(function (k) { n += (rec.marcas[k] || []).length; }); return n + (rec.marcasCedula || []).length; }
  function pintar() {
    var root = document.getElementById('jc-root'); if (!root) return;
    var ci = clienteInfo(); if (!ci) { root.innerHTML = '<div class="jaud-warn">Seleccione un cliente.</div>'; return; }
    if (!anioSel) anioSel = ci.anio;
    var enc = ci.ruc + '_' + anioSel;
    if (RECS_ENC !== enc) { root.innerHTML = '<div class="sub">Generando papeles de trabajo…</div>'; asegurarCedulas().then(function () { pintar(); }).catch(function (e) { root.innerHTML = '<div class="jaud-warn">' + esc(e.message) + '</div>'; }); return; }
    if (UI.vista === 'ced' && UI.code) pintarDetalle(root, ci); else pintarCatalogo(root, ci);
  }
  function pintarCatalogo(root, ci) {
    var ds = getDS(anioSel), rows = CATALOGO.map(function (def) {
      var rec = RECS[def.codigo], c = computeCedula(def.codigo, ds, rec, RECS), dif = c.dif;
      return '<tr><td><b>' + def.codigo + '</b></td><td>' + esc(def.nombre) + '</td><td>' + esc(def.nia) + '</td><td>' + esc(c.cifra) + '</td><td class="r">' + (dif === null || dif === undefined ? '—' : money(dif)) + '</td><td>' + marcasCount(rec) + '</td><td><span class="jc-b ' + rec.estado + '">' + esc(rec.estado.toUpperCase()) + '</span> <span data-chg="' + def.codigo + '"></span></td><td>' + esc(rec.preparador || '—') + '</td><td>' + esc(rec.revisor || '—') + '</td><td><button type="button" class="jc-btn" data-a="abrir" data-c="' + def.codigo + '">Abrir</button></td></tr>';
    }).join('');
    var t = ds.tot, aprob = CATALOGO.filter(function (d) { return RECS[d.codigo].estado === 'aprobado'; }).length;
    root.innerHTML = '<h3 style="margin-top:0">Papeles de trabajo · NIA 230 / 500 · Ejercicio ' + anioSel + '</h3>' + cabecera(ci) +
      kpisHtml([kv('Ingresos netos (SRI)', money(t.ingresosNetos)), kv('Compras netas (SRI)', money(t.comprasNetas)), kv('Retenciones recibidas', money(t.retRec)), kv('Comprobantes del ejercicio', ds.docs.length), kv('Materialidad global', ds.mat.sinDatos ? 'Sin datos' : money(ds.mat.global)), kv('Cédulas aprobadas', aprob + ' / ' + CATALOGO.length)]) +
      '<h3>Catálogo de cédulas</h3><div class="jc-tw"><table><tr><th>Código</th><th>Cédula</th><th>NIA</th><th>Cifra clave</th><th>Dif. SRI − ERP</th><th>Marcas</th><th>Estado</th><th>Preparó</th><th>Revisó</th><th></th></tr>' + rows + '</table></div>' + leyenda();
    CATALOGO.forEach(function (def) { var rec = RECS[def.codigo]; if (rec.estado === 'aprobado' && rec.hashDatos) hashCedula(computeCedula(def.codigo, ds, rec, RECS)).then(function (h) { var n = root.querySelector('[data-chg="' + def.codigo + '"]'); if (n && h !== rec.hashDatos) n.innerHTML = '<span class="n-medio" title="Los datos fuente cambiaron después de la aprobación">⚠ datos cambiaron</span>'; }); });
  }
  function tablaHtml(code, t, rec) {
    var key = code + '|' + t.id, q = (UI.q[key] || '').toLowerCase(), pg = UI.pg[key] || 0, rows = t.rows;
    if (q) rows = rows.filter(function (r) { return r.c.join(' ').toLowerCase().indexOf(q) >= 0; });
    var pages = Math.max(1, Math.ceil(rows.length / CFG.pag)); if (pg >= pages) pg = pages - 1; UI.pg[key] = pg;
    var sl = rows.slice(pg * CFG.pag, (pg + 1) * CFG.pag), apr = rec.estado === 'aprobado';
    var head = '<tr><th>Marcas</th>' + t.cols.map(function (c) { return '<th class="' + (c.r ? 'r' : '') + '">' + esc(c.t) + '</th>'; }).join('') + (t.hz ? '<th>Hallazgo</th>' : '') + '</tr>';
    var body = sl.map(function (r) {
      var mk = t.id + '|' + r.k, a = (rec.marcas || {})[mk] || [], nt = (rec.notasFila || {})[mk];
      return '<tr class="' + (r.f || '') + '"><td class="jc-mk" data-k="' + esc(mk) + '" title="' + esc(nt || (apr ? 'Cédula aprobada' : 'Clic para marcar / anotar')) + '"><span class="jc-sy">' + esc(a.join(' ') + (nt ? ' ✎' : '')) + '</span><span style="color:#9ca3af">' + (apr ? '' : ' ＋') + '</span></td>' +
        r.c.map(function (x, i) { return '<td class="' + (t.cols[i] && t.cols[i].r ? 'r' : '') + '">' + esc(x) + '</td>'; }).join('') + (t.hz ? '<td><button type="button" class="jc-btn sec" data-a="hz" data-id="' + esc(r.h.id) + '"' + (enviado(r.h.id) ? ' disabled>✓ Enviado' : '>Enviar') + '</button></td>' : '') + '</tr>';
    }).join('') || '<tr><td colspan="' + (t.cols.length + 1) + '" class="sub">Sin registros.</td></tr>';
    var tot = t.tot && !q ? '<tr class="tot"><td></td>' + t.tot.map(function (x, i) { return '<td class="' + (t.cols[i] && t.cols[i].r ? 'r' : '') + '">' + esc(x) + '</td>'; }).join('') + '</tr>' : '';
    var filtro = t.rows.length > 12 ? '<input class="jc-in" placeholder="Filtrar…" data-q="' + esc(key) + '" value="' + esc(UI.q[key] || '') + '" style="max-width:220px;margin-bottom:6px">' : '';
    var pag = pages > 1 ? '<div class="jc-pg"><button type="button" class="jc-btn sec" data-a="pg" data-k="' + esc(key) + '" data-d="-1">‹</button> Página ' + (pg + 1) + ' de ' + pages + ' · ' + rows.length + ' filas <button type="button" class="jc-btn sec" data-a="pg" data-k="' + esc(key) + '" data-d="1">›</button></div>' : '';
    return '<div data-tw="' + esc(key) + '"><h3>' + esc(t.titulo) + '</h3>' + filtro + '<div class="jc-tw"><table>' + head + body + tot + '</table></div>' + pag + '</div>';
  }
  async function pintarDetalle(root, ci) {
    var code = UI.code, rec = RECS[code], ds = getDS(anioSel), c = computeCedula(code, ds, rec, RECS), apr = rec.estado === 'aprobado', dis = apr ? ' disabled' : '';
    var snaps = (await dbByIdx('snapshots', 'encId', rec.encId).catch(function () { return []; })).filter(function (s) { return s.tipo === 'cedula' && s.codigo === code; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    if (!document.getElementById('jc-root') || UI.code !== code) return;
    var cambio = '';
    if (apr && rec.hashDatos) { var h = await hashCedula(c); if (h !== rec.hashDatos) cambio = '<div class="jc-al alto">⚠ Los datos fuente (SRI/ERP) cambiaron después de la aprobación. La instantánea conserva las cifras aprobadas; reabra la cédula para actualizarla.</div>'; }
    var estBtn = rec.estado === 'pendiente' ? '<button type="button" class="jc-btn" data-a="est" data-e="revisado">Marcar como Revisado</button>' : rec.estado === 'revisado' ? '<button type="button" class="jc-btn sec" data-a="est" data-e="pendiente">Volver a Pendiente</button> <button type="button" class="jc-btn ok" data-a="est" data-e="aprobado">Aprobar y congelar (SHA-256)</button>' : '<button type="button" class="jc-btn bad" data-a="est" data-e="reabrir">Reabrir</button>';
    var extra = code === 'T-5' ? '<div class="jc-bar"><label class="sub">Umbral de bancarización (USD) <input type="number" class="jc-in" data-f="umbral" value="' + umbralDe(rec) + '" style="width:110px"' + dis + '></label></div>' : '';
    if (code === 'PS-1') extra = '<div class="jc-bar"><button type="button" class="jc-btn" data-a="hz">Enviar todos a hallazgos (NIA 265 / 450)</button></div>';
    var rehash = code === 'T-7' ? '<div class="jc-bar"><button type="button" class="jc-btn sec" data-a="rehash">Re-verificar SHA-256 (lectura completa, sin caché)</button></div>' : '';
    var mcs = MARCAS.map(function (m) { var on = (rec.marcasCedula || []).indexOf(m.s) >= 0; return '<button type="button" class="jc-btn ' + (on ? '' : 'sec') + '" data-a="mkc" data-s="' + esc(m.s) + '" title="' + esc(m.n + ': ' + m.d) + '"' + dis + '>' + esc(m.s) + '</button>'; }).join(' ');
    var sn = snaps.map(function (s) { return '<tr><td>' + esc(s.sello) + '</td><td>' + esc(s.aprobadoPor) + '</td><td title="' + esc(s.hash) + '"><code>' + esc(s.hash.slice(0, 24)) + '…</code></td><td><button type="button" class="jc-btn sec" data-a="verif" data-id="' + esc(s.id) + '">Verificar integridad</button> <span data-v="' + esc(s.id) + '"></span></td></tr>'; }).join('');
    var hs = (rec.historial || []).slice().reverse().slice(0, 15).map(function (x) { return '<tr><td>' + esc(new Date(x.fecha).toLocaleString('es-EC')) + '</td><td>' + esc(x.accion) + '</td><td>' + esc(x.detalle) + '</td></tr>'; }).join('');
    root.innerHTML = '<div class="jc-bar"><button type="button" class="jc-btn sec" data-a="volver">‹ Catálogo</button><h3 style="margin:0">' + esc(code) + ' · ' + esc(c.def.nombre) + '</h3><span class="jc-b ' + rec.estado + '">' + esc(rec.estado.toUpperCase()) + '</span></div>' +
      '<div class="sub">' + esc(c.def.nia) + ' · ' + esc(c.def.objetivo) + '</div>' + cabecera(ci) + cambio +
      '<div class="jc-bar"><label class="sub">Preparó <input class="jc-in" data-f="preparador" value="' + esc(rec.preparador) + '"' + dis + '></label><label class="sub">Revisó <input class="jc-in" data-f="revisor" value="' + esc(rec.revisor) + '"' + dis + '></label>' +
      '<span class="sub">' + (rec.fechaPrep ? 'Preparada: ' + esc(new Date(rec.fechaPrep).toLocaleString('es-EC')) : '') + (rec.fechaRev ? ' · Aprobada: ' + esc(new Date(rec.fechaRev).toLocaleString('es-EC')) : '') + '</span>' + estBtn + '</div>' +
      extra + rehash + kpisHtml(c.kpis) + alertasHtml(c.alertas) + c.tablas.map(function (t) { return tablaHtml(code, t, rec); }).join('') +
      '<h3>Marcas generales de la cédula</h3><div class="jc-bar">' + mcs + '</div>' + leyenda() +
      '<h3>Notas técnicas del auditor</h3><textarea class="jc-ta" data-f="notas" placeholder="Procedimientos, evidencia, conclusión del auditor…"' + dis + '>' + esc(rec.notas) + '</textarea>' +
      '<h3>Instantáneas inmutables (SHA-256)</h3>' + (sn ? '<table><tr><th>Sello fecha/hora</th><th>Aprobó</th><th>Hash</th><th></th></tr>' + sn + '</table>' : '<div class="sub">Se generará al aprobar la cédula.</div>') +
      '<h3>Historial</h3><table><tr><th>Fecha</th><th>Acción</th><th>Detalle</th></tr>' + hs + '</table>';
  }
  function repintarTabla(key) {
    var code = UI.code, rec = RECS[code], ds = getDS(anioSel), c = computeCedula(code, ds, rec, RECS), tid = key.split('|')[1];
    var t = c.tablas.filter(function (x) { return x.id === tid; })[0], w = document.querySelector('[data-tw="' + key.replace(/"/g, '\\"') + '"]'); if (!t || !w) return;
    var tmp = document.createElement('div'); tmp.innerHTML = tablaHtml(code, t, rec); w.parentNode.replaceChild(tmp.firstChild, w);
    var inp = document.querySelector('[data-q="' + key.replace(/"/g, '\\"') + '"]'); if (inp && UI.q[key]) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
  /* paleta de marcas por fila */
  function cerrarPaleta() { var p = document.getElementById('jc-pal'); if (p && p.parentNode) p.parentNode.removeChild(p); }
  function abrirPaleta(td) {
    var rec = RECS[UI.code]; if (!rec) return;
    if (rec.estado === 'aprobado') return say('Cédula aprobada: reábrala para modificar marcas.', true);
    cerrarPaleta(); var mk = td.getAttribute('data-k'), p = document.createElement('div'); p.id = 'jc-pal';
    p.innerHTML = '<div class="m">' + MARCAS.map(function (m) { return '<button type="button" data-s="' + esc(m.s) + '" title="' + esc(m.n + ': ' + m.d) + '" class="' + (((rec.marcas || {})[mk] || []).indexOf(m.s) >= 0 ? 'on' : '') + '">' + esc(m.s) + '</button>'; }).join('') + '</div>' +
      '<input class="jc-in" placeholder="Nota breve de la fila" value="' + esc((rec.notasFila || {})[mk] || '') + '" style="width:100%;box-sizing:border-box;margin-bottom:6px"><div style="display:flex;gap:6px"><button type="button" class="jc-btn" data-p="ok">Guardar nota</button><button type="button" class="jc-btn sec" data-p="x">Cerrar</button></div>';
    document.body.appendChild(p);
    var r = td.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 310)) + 'px'; p.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - 190)) + 'px';
    p.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-s')) {
        var a = (rec.marcas[mk] = rec.marcas[mk] || []), s = b.getAttribute('data-s'), i = a.indexOf(s);
        if (i >= 0) a.splice(i, 1); else a.push(s); if (!a.length) delete rec.marcas[mk]; b.classList.toggle('on'); actualizarCelda(td, mk, rec); guardarRec(rec);
      } else if (b.getAttribute('data-p') === 'ok') {
        var v = p.querySelector('input').value.trim(); if (v) rec.notasFila[mk] = v; else delete rec.notasFila[mk]; actualizarCelda(td, mk, rec); guardarRec(rec); cerrarPaleta();
      } else cerrarPaleta();
    });
  }
  function actualizarCelda(td, mk, rec) { var a = (rec.marcas || {})[mk] || [], nt = (rec.notasFila || {})[mk]; td.querySelector('.jc-sy').textContent = a.join(' ') + (nt ? ' ✎' : ''); td.title = nt || 'Clic para marcar / anotar'; }
  document.addEventListener('mousedown', function (e) { var p = document.getElementById('jc-pal'); if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest('.jc-mk'))) cerrarPaleta(); });

  function enlazar(root) {
    root.addEventListener('click', async function (e) {
      var mk = e.target.closest('.jc-mk'); if (mk) return abrirPaleta(mk);
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
      try {
        if (a === 'abrir') { UI.vista = 'ced'; UI.code = b.getAttribute('data-c'); pintar(); }
        else if (a === 'volver') { UI.vista = 'cat'; UI.code = null; pintar(); }
        else if (a === 'refrescar') { escanear(true); }
        else if (a === 'importar') await importarSaldos();
        else if (a === 'hz') await enviarDesde(b.getAttribute('data-id'));
        else if (a === 'rehash') { escanear(true); say('Re-verificando todos los hashes SHA-256…'); }
        else if (a === 'reconectar') reconectar();
        else if (a === 'est') cambiarEstado(UI.code, b.getAttribute('data-e'));
        else if (a === 'pg') { var k = b.getAttribute('data-k'); UI.pg[k] = (UI.pg[k] || 0) + Number(b.getAttribute('data-d')); repintarTabla(k); }
        else if (a === 'mkc') { var rec = RECS[UI.code], s = b.getAttribute('data-s'), l = rec.marcasCedula = rec.marcasCedula || [], i = l.indexOf(s); if (i >= 0) l.splice(i, 1); else l.push(s); guardarRec(rec); b.classList.toggle('sec'); }
        else if (a === 'verif') {
          var id = b.getAttribute('data-id'), sn = await dbGet('snapshots', id), h = await sha256(stable(sn.contenido)), n = root.querySelector('[data-v="' + id.replace(/"/g, '\\"') + '"]');
          if (n) n.innerHTML = h === sn.hash ? '<b style="color:#047857">✓ Íntegra</b>' : '<b style="color:#b91c1c">✗ ALTERADA</b>';
        }
      } catch (er) { say(er.message || String(er), true); }
    });
    root.addEventListener('change', function (e) {
      var t = e.target, a = t.getAttribute('data-a'), f = t.getAttribute('data-f');
      if (a === 'anio') { anioSel = parseInt(t.value, 10); RECS_ENC = ''; UI.vista = 'cat'; UI.code = null; DSC = null; pintar(); }
      else if (f === 'umbral') { var rec = RECS[UI.code]; rec.params = rec.params || {}; rec.params.umbral = Number(t.value) > 0 ? Number(t.value) : CFG.umbral; guardarRec(rec); DSC = null; pintar(); }
    });
    root.addEventListener('input', function (e) {
      var t = e.target, f = t.getAttribute('data-f'), q = t.getAttribute('data-q');
      if (f === 'preparador' || f === 'revisor' || f === 'notas') { var rec = RECS[UI.code]; if (rec && rec.estado !== 'aprobado') { rec[f] = t.value; guardarRec(rec); } }
      else if (q) { UI.q[q] = t.value; UI.pg[q] = 0; clearTimeout(enlazar._t); enlazar._t = setTimeout(function () { repintarTabla(q); }, 250); }
    });
  }
  function renderTab2(body) { injectCss(); body.innerHTML = '<div id="jc-root"></div>'; enlazar(body.firstChild); pintar(); }

  /* ===================== PESTAÑAS 0 y 1 · TOTALES REALES → MATERIALIDAD ===================== */
  function setKpi(body, etq, val) { Array.from(body.querySelectorAll('.jaud-kpi')).forEach(function (k) { var s = k.querySelector('span'), b = k.querySelector('b'); if (s && b && s.textContent.indexOf(etq) === 0) b.textContent = val; }); }
  function sriBox(ds) {
    var ok = SRI && SRI.estado === 'ok', h = '<div id="jc-sri-box"><h3>Totales reales leídos (SRI + ERP) · ejercicio ' + (ds ? ds.anio : '') + '</h3>';
    if (ds && ok) {
      h += '<table><tr><th>Ingresos netos SRI</th><th>Compras netas SRI</th><th>Retenciones recibidas</th><th>ERP ventas (base)</th><th>ERP compras (base)</th><th>XML leídos</th></tr><tr><td>' + money(ds.tot.ingresosNetos) + '</td><td>' + money(ds.tot.comprasNetas) + '</td><td>' + money(ds.tot.retRec) + '</td><td>' + money(sum(ds.erp.ventas, 'base')) + '</td><td>' + money(sum(ds.erp.compras, 'base')) + '</td><td>' + SRI.integ.length + '</td></tr></table><div class="sub">Carpeta «' + esc(SRI.carpeta) + '» · leído ' + esc(new Date(SRI.iso).toLocaleString('es-EC')) + ' · materialidad calculada con estos totales (NIA 320).</div>';
    } else h += '<div class="jaud-warn">' + esc(SRI ? (SRI.msg || SRI.estado) : 'Leyendo carpeta SRI…') + (SRI && SRI.estado === 'sinPermiso' ? ' <button type="button" class="jc-rec" data-a="reconectar">Reconectar carpeta SRI</button>' : '') + '</div>';
    return h + '</div>';
  }
  function matTabla(m) {
    return '<table><tr><th>Referencia</th><th>Base</th><th>%</th><th>Materialidad</th><th>Fuente</th><th></th></tr>' + m.benchmarks.map(function (b) { return '<tr><td>' + esc(b.nombre) + '</td><td>' + money(b.base) + '</td><td>' + (b.pct * 100).toFixed(1) + '%</td><td>' + money(b.valor) + '</td><td>' + esc(b.fuente) + '</td><td>' + (b.clave === m.seleccionado ? '✓ Seleccionada (criterio conservador)' : '') + '</td></tr>'; }).join('') + '</table>';
  }
  function matKpis(m) {
    var k = function (l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; };
    return '<div class="jaud-kpis" style="margin-top:10px">' + k('Materialidad global', money(m.global)) + k('Materialidad de ejecución (' + (m.pctEjecucion * 100).toFixed(0) + '%)', money(m.ejecucion)) + k('Umbral de trivialidad (' + (m.pctTrivialidad * 100).toFixed(0) + '%)', money(m.trivialidad)) + '</div>';
  }
  function parchear(body, t) {
    var ci = clienteInfo(); if (!ci) return; var ds = getDS(ci.anio), ok = ds && SRI && SRI.estado === 'ok' && SRI.docs.length > 0;
    if (!body._jcBound) { body._jcBound = 1; body.addEventListener('click', function (e) { var b = e.target.closest('[data-a="reconectar"]'); if (b) reconectar(); }); }
    var box = body.querySelector('#jc-sri-box'); if (box) box.parentNode.removeChild(box);
    var tmp = document.createElement('div'); tmp.innerHTML = sriBox(ds);
    var hayMat = !!(ds && !ds.mat.sinDatos);
    if (t === 0) {
      var bar = body.querySelector('.jaud-bar'); if (bar && bar.parentNode) bar.parentNode.insertBefore(tmp.firstChild, bar.nextSibling); else body.insertBefore(tmp.firstChild, body.firstChild);
      if (hayMat) {
        var m = ds.mat; setKpi(body, 'Materialidad global', m.sinDatos ? 'Sin datos' : money(m.global)); setKpi(body, 'Materialidad de ejecución', m.sinDatos ? '—' : money(m.ejecucion));
        var dn = ds.docs.filter(function (d) { return d.tp === '01'; }).length; setKpi(body, 'Documentos analizados', String(Math.max(dn, ci.S ? ci.S.enc.conteos.ventas + ci.S.enc.conteos.compras : 0)));
        if (!m.sinDatos) Array.from(body.querySelectorAll('.jaud-warn')).forEach(function (w) { if (/no pudo calcularse/.test(w.textContent)) w.parentNode.removeChild(w); });
      }
    } else if (t === 1 && hayMat) {
      var m1 = ds.mat, h3 = Array.from(body.querySelectorAll('h3')).filter(function (h) { return /Materialidad \(NIA 320\)/.test(h.textContent); })[0];
      if (h3) {
        h3.parentNode.insertBefore(tmp.firstChild, h3.nextSibling);
        var tb = body.querySelector('#jc-sri-box').nextElementSibling; if (tb && tb.tagName === 'TABLE') { tb.outerHTML = matTabla(m1); var kp = body.querySelector('#jc-sri-box').nextElementSibling.nextElementSibling; if (kp && kp.classList.contains('jaud-kpis')) kp.outerHTML = matKpis(m1); }
      }
    } else if (t === 1) { var h31 = Array.from(body.querySelectorAll('h3'))[0]; if (h31) h31.parentNode.insertBefore(tmp.firstChild, h31); }
    if (hayMat) persistirMat(ci, ds);
  }
  async function persistirMat(ci, ds) {
    try {
      var enc = await dbGet('encargos', ci.encId); if (!enc) return; var m = ds.mat, h = stable({ g: m.global, e: m.ejecucion, i: ds.tot.ingresosNetos, c: ds.tot.comprasNetas, r: ds.tot.retRec });
      if (enc.hashSRI === h && enc.materialidad && Math.abs(enc.materialidad.global - m.global) < 0.005) return;
      enc.materialidad = m; if (SRI && SRI.estado === 'ok') enc.totales = Object.assign({}, enc.totales, { ingresos: ds.tot.ingresosNetos, compras: ds.tot.comprasNetas, retenciones: ds.tot.retRec });
      enc.fuenteTotales = SRI && SRI.estado === 'ok' ? 'SRI+ERP' : 'ERP'; enc.hashSRI = h; enc.actualizado = iso(); await dbPut('encargos', enc);
    } catch (e) { console.warn('[Cédulas] no se pudo persistir materialidad', e); }
  }

  /* ===================== OBSERVADOR / CICLO ===================== */
  var obsPend = 0;
  function aplicarDom() {
    var body = document.getElementById('jaud-body'); if (!body) return;
    var on = document.querySelector('#' + CFG.secCliente + ' .jaud-tab.on'), t = on ? parseInt(on.getAttribute('data-tab'), 10) : -1;
    if (t === 2) {
      on.classList.remove('off');
      if (body.getAttribute('data-jc') !== '2') { body.setAttribute('data-jc', '2'); renderTab2(body); }
    } else if (t === 0 || t === 1) {
      if (body.getAttribute('data-jc') !== 'p' + t) { body.setAttribute('data-jc', 'p' + t); try { parchear(body, t); } catch (e) { console.error('[Cédulas] parche', e); } }
    }
  }
  function repintar() {
    var body = document.getElementById('jaud-body'); if (!body) return;
    var a = document.activeElement, editando = a && body.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (editando) { setTimeout(repintar, 3000); return; }
    var t = body.getAttribute('data-jc'); if (t === '2') pintar(); else if (t) { body.removeAttribute('data-jc'); aplicarDom(); }
  }
  async function onScanDone() {
    var ci = clienteInfo(); if (!ci) return;
    await asegurarCedulas().catch(function () {});
    var ds = getDS(ci.anio); if (ds && !ds.mat.sinDatos) persistirMat(ci, ds);
    try { window.dispatchEvent(new CustomEvent('jv:auditoria-totales', { detail: totalesPublicos(ci.anio) })); } catch (e) {}
    repintar(); refrescarEstado();
  }
  function tick() {
    var ci = clienteInfo(), key = ci ? ci.ruc + '_' + ci.anio : null;
    if (key !== lastKey) { lastKey = key; SRI = null; DSC = null; RECS = {}; RECS_ENC = ''; anioSel = ci ? ci.anio : null; cargarHallazgos(ci ? ci.ruc : ''); UI = { vista: 'cat', code: null, pg: {}, q: {} }; if (ci) escanear(false); return; }
    if (ci && SRI && SRI.estado !== 'sinHandle' && !scanning && document.visibilityState === 'visible' && Date.now() - lastScan > CFG.rescanMs) escanear(false);
    if (ci && SRI && SRI.estado === 'sinPermiso' && !scanning) { leerRaiz().then(function (h) { return h && permisoLectura(h); }).then(function (p) { if (p === 'granted') escanear(true); }).catch(function () {}); }
    if (ci && S0listo(ci) && lastS0 !== ci.encId) { lastS0 = ci.encId; DSC = null; onScanDone().catch(function () {}); }
  }
  var lastS0 = null; function S0listo(ci) { return !!ci.S; }

  function init() {
    injectCss();
    openAud().then(loadParams).then(function () {
      tick(); setInterval(tick, CFG.pollMs);
      new MutationObserver(function () { if (obsPend) return; obsPend = requestAnimationFrame(function () { obsPend = 0; try { aplicarDom(); } catch (e) { console.error('[Cédulas]', e); } }); }).observe(document.body, { childList: true, subtree: true });
      var deb; window.addEventListener('jv:sri-comprobantes', function () { clearTimeout(deb); deb = setTimeout(function () { escanear(false); }, 2500); });
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && clienteInfo() && Date.now() - lastScan > 15000) escanear(false); });
    }).catch(function (e) { console.error('[Cédulas] no se pudo iniciar IndexedDB', e); });
  }

  window.JAVTEFA_CEDULAS = {
    version: '2.1', importarSaldos: importarSaldos, totales: totalesPublicos, materialidad: function (anio) { var t = totalesPublicos(anio); return t && t.materialidad; }, estado: function () { return SRI; },
    recargar: function (forzar) { return escanear(!!forzar); }, reconectar: reconectar, cedulas: function () { return RECS; },
    abrir: function (code) { UI.vista = 'ced'; UI.code = code; if (window.JAVTEFA_AUDITORIA) window.JAVTEFA_AUDITORIA.abrirCliente(); },
    __t: { parseDoc: parseDoc, claveValida: claveValida, dvClave: dvClave, cruzar: cruzar, stable: stable, calcMat: calcMat, contabilidad: contabilidad, pruebas: pruebas }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
