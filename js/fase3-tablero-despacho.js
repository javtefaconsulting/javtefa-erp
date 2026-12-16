/* JAVTEFA ERP - Fase 3 · Módulo 2: Tablero Consolidado Multi-Cliente del Despacho (torre de control gerencial)
 * Módulo independiente: NO modifica ningún archivo existente. Solo LEE metadatos administrativos del cliente
 * (RUC, nombre, régimen, estado, fechas de respaldo/sincronización SRI). No accede a certificados .p12, claves ni bóveda de firmas.
 * Auditoría (Fase 2): lectura de solo lectura sobre IndexedDB "javtefa_auditoria" (nunca crea ni altera esa base).
 * Parámetros editables: window.JAVTEFA_TD_PARAMS = { diasRespaldo: 7, urgente: 3, proximo: 7, alerta: 5 } ANTES de cargar este script. */
(function () {
  'use strict';
  if (window.__JTD_LOADED__) return;
  window.__JTD_LOADED__ = true;

  var CFG = { navCliente: 'navCliente', secId: 'sec-cTableroDespacho', pollMs: 1200, auditMs: 15000, cliMs: 4000, storeKey: 'jv_tdespacho_v1', auditDB: 'javtefa_auditoria' };
  var P = {
    diasRespaldo: 7,   // respaldo/sincronización SRI más antiguo que esto => "Sin respaldo reciente"
    urgente: 3, proximo: 7, alerta: 5,
    // Día de vencimiento SRI según 9.º dígito del RUC (F104 / F103 / ATS)
    diasSRI: { '1': 10, '2': 12, '3': 14, '4': 16, '5': 18, '6': 20, '7': 22, '8': 24, '9': 26, '0': 28 },
    diaIESS: 15
  };
  (function () { var o = window.JAVTEFA_TD_PARAMS; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (P[k] && typeof P[k] === 'object') Object.assign(P[k], o[k]); else P[k] = o[k]; }); })();

  var OBL = [{ c: 'F104', n: 'F104 IVA' }, { c: 'F103', n: 'F103 Retenciones' }, { c: 'ATS', n: 'ATS' }, { c: 'IESS', n: 'Planilla IESS' }];
  var NIV = { venc: 'Vencido', urg: 'Urgente', prox: 'Próximo', ok: 'Al día', na: 'N/A' };
  var MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var SENSIBLE = /clave|pass|pwd|token|secret|p12|cert|firma|banc|tarjeta|usuario/i;

  var CL = [], AUD = { map: {}, ok: false, msg: 'Consultando…', ts: 0 }, ROWS = [], q = '', flt = 'todos';
  var lastCliTs = 0, lastAudTs = 0, lastSig = '', rawLen = {}, rawCache = {};

  /* ===================== UTILIDADES ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function first(o, keys) { if (!o) return undefined; for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; return undefined; }
  function arr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(dt) { return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); }
  function dmy(s) { var p = String(s).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s || '—'); }
  function hoy0() { var h = new Date(); return new Date(h.getFullYear(), h.getMonth(), h.getDate()); }
  function parseFecha(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && isFinite(v)) { var t = new Date(v); return isNaN(t) ? null : t; }
    var s = String(v).trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/))) return new Date(+m[3], +m[2] - 1, +m[1]);
    var d = new Date(s); return isNaN(d) ? null : d;
  }
  function anulado(o) { return /inactiv|baja|suspend|retirad|archiv|elimin/i.test(String(first(o, ['estado', 'status', 'situacion']) || '')); }

  /* ===================== CALENDARIO (mismo criterio de BI Fiscal: fines de semana y feriados de ley) ===================== */
  function pascua(y) {
    var a = y % 19, b = Math.floor(y / 100), cc = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(cc / 4), k = cc % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mes - 1, dia);
  }
  function feriados(y) {
    var set = {}, p = pascua(y);
    function add(dt) { set[iso(dt)] = 1; }
    [[1, 1], [5, 1], [5, 24], [8, 10], [10, 9], [11, 2], [11, 3], [12, 25]].forEach(function (x) { add(new Date(y, x[0] - 1, x[1])); });
    add(new Date(p.getFullYear(), p.getMonth(), p.getDate() - 2)); add(new Date(p.getFullYear(), p.getMonth(), p.getDate() - 47)); add(new Date(p.getFullYear(), p.getMonth(), p.getDate() - 48));
    return set;
  }
  function ajustaHabil(dt) {
    var fer = feriados(dt.getFullYear()), n = 0;
    while ((dt.getDay() === 0 || dt.getDay() === 6 || fer[iso(dt)]) && n++ < 10) { dt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1); fer = feriados(dt.getFullYear()); }
    return dt;
  }

  /* ===================== PERSISTENCIA LOCAL (solo "presentado" marcado por el despacho) ===================== */
  function stLoad() { try { return JSON.parse(localStorage.getItem(CFG.storeKey) || '{}') || {}; } catch (e) { return {}; } }
  function stSave(o) { try { localStorage.setItem(CFG.storeKey, JSON.stringify(o)); } catch (e) {} }

  /* ===================== CLIENTES (solo metadatos administrativos en lista blanca) ===================== */
  function norm(c) {
    if (!c || typeof c !== 'object') return null;
    var ruc = String(first(c, ['ruc', 'identificacion', 'ruc_ci', 'cedulaRuc']) || '').replace(/\D/g, '');
    if (ruc.length < 10 || ruc.length > 13) return null;
    var reg = String(first(c, ['regimen', 'regimenSri', 'regimenImpositivo']) || (c.contData && c.contData.regimen) || '');
    var sync = first(c, ['ultimaSyncSRI', 'ultimaSyncSri', 'ultimaSincronizacion', 'sriUltimaSync', 'lastSyncSri', 'fechaUltimaSync', 'ultimoRespaldoSRI', 'ultimoRespaldoSri', 'ultimoRespaldo', 'fechaRespaldo', 'ultimaDescargaSRI']);
    if (sync == null) ['sri', 'sriSync', 'sync'].forEach(function (k) {
      if (sync == null && c[k] && typeof c[k] === 'object') sync = first(c[k], ['ultima', 'ultimaSync', 'fecha', 'lastSync', 'ultimoRespaldo']);
    });
    var tn = first(c, ['tieneNomina', 'conNomina']);
    return { id: String(first(c, ['id', 'cid', '_id']) != null ? first(c, ['id', 'cid', '_id']) : ruc), ruc: ruc,
      nombre: String(first(c, ['razonSocial', 'nombre', 'nombreComercial', 'razon_social']) || ruc),
      regimen: reg, np: /popular/i.test(reg), semestral: /semestral/i.test(String(first(c, ['periodicidadIva', 'periodicidad']) || '')),
      iess: tn === false || /^(no|false|0)$/i.test(String(tn)) ? false : true,
      activo: c.activo !== false && !anulado(c), sync: parseFecha(sync) };
  }
  function listsFrom(o, out) {
    if (!o || typeof o !== 'object') return;
    ['clientes', 'clients'].forEach(function (k) { if (o[k]) out.push(arr(o[k])); });
  }
  function collectClientes() {
    var out = [], key, i, raw;
    try { if (typeof clientes !== 'undefined') out.push(arr(clientes)); } catch (e) {}
    ['D', 'DB', 'db', 'erp', 'ERP', 'APP', 'data'].forEach(function (g) { try { listsFrom(window[g], out); } catch (e) {} });
    try {
      for (i = 0; i < localStorage.length; i++) {
        key = localStorage.key(i);
        if (!key || SENSIBLE.test(key) || !/^(jv_|javtefa|erp|clientes|clients)/i.test(key) || key.indexOf(CFG.storeKey) === 0) continue;
        raw = localStorage.getItem(key);
        if (!raw || raw.length < 20 || raw.length > 8e6 || (raw.charAt(0) !== '{' && raw.charAt(0) !== '[')) continue;
        if (rawLen[key] !== raw.length) { try { rawCache[key] = JSON.parse(raw); } catch (e) { rawCache[key] = null; } rawLen[key] = raw.length; }
        var p = rawCache[key];
        if (Array.isArray(p)) { if (p.length && p[0] && typeof p[0] === 'object' && (p[0].ruc || p[0].identificacion)) out.push(p); }
        else listsFrom(p, out);
      }
    } catch (e) {}
    var res = {}, order = [];
    out.forEach(function (l) { l.forEach(function (c) { var n = norm(c); if (n && !res[n.ruc]) { res[n.ruc] = n; order.push(n.ruc); } }); });
    if (!order.length) {   // respaldo: selector de clientes del Despacho (#pickCli)
      var sel = document.getElementById('pickCli');
      if (sel) Array.prototype.forEach.call(sel.options, function (op) {
        var m = (op.textContent || '').match(/\b(\d{10,13})\b/);
        if (m && !res[m[1]]) { res[m[1]] = { id: op.value, ruc: m[1], nombre: op.textContent.replace(m[1], '').replace(/[\s\-·|()]+$/, '').replace(/^[\s\-·|()]+/, '') || m[1], regimen: '', np: false, semestral: false, iess: true, activo: true, sync: null }; order.push(m[1]); }
      });
    }
    return order.map(function (r) { return res[r]; });
  }
  function activeRuc() {
    try { if (typeof activeCli !== 'undefined' && activeCli && activeCli.ruc) return String(activeCli.ruc).trim(); } catch (e) {}
    if (window.activeCli && window.activeCli.ruc) return String(window.activeCli.ruc).trim();
    var h = document.getElementById('hdrCli'), m = h && (h.textContent || '').match(/\b(\d{10,13})\b/);
    if (m) return m[1];
    var b = document.body ? document.body.innerText.match(/\b(\d{13})\b/) : null;
    return b ? b[1] : null;
  }
  function clienteAbierto() {
    var ws = document.getElementById('workspace');
    if (ws && ws.offsetParent === null) return false;
    var nav = document.getElementById(CFG.navCliente);
    return !!(nav && nav.offsetParent !== null) || !!activeRuc();
  }

  /* ===================== VENCIMIENTOS ===================== */
  function nivelDias(d) { return d < 0 ? 'venc' : d <= P.urgente ? 'urg' : d <= P.proximo ? 'prox' : 'ok'; }
  function obligacion(c, code, hoy, pres) {
    if (c.np && code !== 'IESS') return { nivel: 'na' };
    if (code === 'IESS' && !c.iess) return { nivel: 'na' };
    var dia = code === 'IESS' ? P.diaIESS : (P.diasSRI[c.ruc.charAt(8)] || 28);
    for (var k = 0; k < 12; k++) {
      var m = hoy.getMonth() + k, y = hoy.getFullYear() + Math.floor(m / 12); m = m % 12;
      if (code === 'F104' && c.semestral && m !== 0 && m !== 6) continue;
      var due = ajustaHabil(new Date(y, m, dia)), pm = m === 0 ? 11 : m - 1, py = m === 0 ? y - 1 : y;
      var key = c.ruc + '|' + code + '|' + py + '-' + pad(pm + 1);
      if (pres[key]) continue;
      var d = Math.round((due - hoy) / 864e5);
      return { key: key, fecha: iso(due), dias: d, nivel: nivelDias(d), per: MESES_L[pm] + ' ' + py };
    }
    return { nivel: 'na' };
  }
  function pesoNivel(n) { return n === 'venc' ? 0 : n === 'urg' ? 1 : n === 'prox' ? 2 : n === 'ok' ? 3 : 4; }

  /* ===================== AUDITORÍA (IndexedDB javtefa_auditoria · solo lectura) ===================== */
  var RE_HALL = /hallazg|deficien|nia.?265/i, RE_AVAN = /cedula|cédula|programa|procedim|papel|prueba|checklist|tarea/i;
  var RE_CERR = /cerrad|resuelt|subsan|remedi|closed|corregid|implementad|solucionad/i, RE_HECHO = /complet|termin|cerrad|ejecutad|hecho|finaliz|revisad|aprobad/i;
  function leerAuditoria(done) {
    if (!window.indexedDB || !indexedDB.databases) return done({}, false, 'El navegador no permite listar IndexedDB: consolidado de auditoría no disponible.');
    indexedDB.databases().then(function (list) {
      if (!list.some(function (d) { return d.name === CFG.auditDB; })) return done({}, false, 'Aún no existe la base ' + CFG.auditDB + ' (sin auditorías registradas).');
      var rq = indexedDB.open(CFG.auditDB);
      rq.onupgradeneeded = function () { try { rq.transaction.abort(); } catch (e) {} };   // nunca crear/alterar la base de Fase 2
      rq.onerror = rq.onblocked = function () { done({}, false, 'No se pudo abrir ' + CFG.auditDB + '.'); };
      rq.onsuccess = function () {
        var db = rq.result, names = [].slice.call(db.objectStoreNames), data = {};
        if (!names.length) { db.close(); return done({}, true, ''); }
        var tx; try { tx = db.transaction(names, 'readonly'); } catch (e) { db.close(); return done({}, false, 'Lectura de auditoría no disponible.'); }
        names.forEach(function (n) { var g = tx.objectStore(n).getAll(); g.onsuccess = function () { data[n] = g.result || []; }; });
        tx.oncomplete = function () { db.close(); done(data, true, ''); };
        tx.onerror = tx.onabort = function () { db.close(); done(data, false, 'Lectura de auditoría interrumpida.'); };
      };
    }).catch(function () { done({}, false, 'No se pudo consultar IndexedDB.'); });
  }
  function consolidar(data) {
    var byId = {}, map = {};
    CL.forEach(function (c) { byId[c.id] = c.ruc; });
    function slot(r) { return map[r] || (map[r] = { h: 0, hAb: 0, tot: 0, hecho: 0, expl: null }); }
    function rucDe(rec, store) {
      var r = String(first(rec, ['ruc', 'rucCliente', 'clienteRuc', 'rucEmpresa', 'empresaRuc', 'rucContribuyente']) || '').replace(/\D/g, '');
      if (r.length >= 10) return r;
      var id = first(rec, ['clienteId', 'cliId', 'idCliente', 'cliente_id', 'cid']);
      if (id != null && byId[String(id)]) return byId[String(id)];
      var m = String(first(rec, ['id', 'key', 'clave']) || '').match(/\d{13}/);
      return m ? m[0] : null;
    }
    function visit(rec, store, ruc, hint) {
      if (!rec || typeof rec !== 'object') return;
      var r = rucDe(rec, store) || ruc; if (!r) return;
      var kids = 0;
      Object.keys(rec).forEach(function (k) {
        if (SENSIBLE.test(k)) return;
        if (Array.isArray(rec[k]) && rec[k].length && typeof rec[k][0] === 'object') { kids++; rec[k].forEach(function (x) { visit(x, store, r, k); }); }
      });
      var tag = (hint || '') + ' ' + store, est = String(first(rec, ['estado', 'status', 'situacion']) || ''), s = slot(r);
      if (RE_HALL.test(tag) && !kids) { s.h++; if (!RE_CERR.test(est)) s.hAb++; }
      else if (RE_AVAN.test(tag) && !kids) { s.tot++; if (rec.completado === true || rec.hecho === true || rec.done === true || RE_HECHO.test(est)) s.hecho++; }
      var ex = first(rec, ['avance', 'progreso', 'porcentajeAvance', 'pctAvance']);
      if (ex != null && isFinite(+ex)) s.expl = Math.max(s.expl || 0, Math.min(100, +ex));
    }
    Object.keys(data).forEach(function (st) { data[st].forEach(function (rec) { visit(rec, st, null, ''); }); });
    Object.keys(map).forEach(function (r) { var s = map[r]; s.av = s.tot ? Math.round(s.hecho / s.tot * 100) : (s.expl != null ? Math.round(s.expl) : null); });
    return map;
  }
  function refrescarAuditoria(cb) {
    lastAudTs = Date.now();
    leerAuditoria(function (data, ok, msg) { AUD = { map: consolidar(data), ok: ok, msg: msg, ts: Date.now() }; if (cb) cb(); });
  }

  /* ===================== MODELO ===================== */
  function construir() {
    var hoy = hoy0(), pres = stLoad(), act = CL.filter(function (c) { return c.activo; });
    ROWS = act.map(function (c) {
      var ob = {}, peor = 'na';
      OBL.forEach(function (o) { ob[o.c] = obligacion(c, o.c, hoy, pres); if (pesoNivel(ob[o.c].nivel) < pesoNivel(peor)) peor = ob[o.c].nivel; });
      var a = AUD.map[c.ruc] || { hAb: 0, av: null }, dias = c.sync ? Math.floor((hoy - new Date(c.sync.getFullYear(), c.sync.getMonth(), c.sync.getDate())) / 864e5) : null;
      return { c: c, ob: ob, peor: peor, hAb: a.hAb || 0, av: a.av, sinResp: dias == null || dias > P.diasRespaldo, diasSync: dias };
    }).sort(function (a, b) { return pesoNivel(a.peor) - pesoNivel(b.peor) || a.c.nombre.localeCompare(b.c.nombre, 'es'); });
  }
  function kpis() {
    var porVencer = 0, conH = 0, sinR = 0;
    ROWS.forEach(function (r) {
      OBL.forEach(function (o) { var x = r.ob[o.c]; if (x.nivel !== 'na' && x.dias >= 0 && x.dias <= P.alerta) porVencer++; });
      if (r.hAb > 0) conH++; if (r.sinResp) sinR++;
    });
    return { activos: ROWS.length, porVencer: porVencer, conH: conH, sinR: sinR };
  }
  function filtrar() {
    var t = q.trim().toLowerCase();
    return ROWS.filter(function (r) {
      if (t && r.c.ruc.indexOf(t) < 0 && r.c.nombre.toLowerCase().indexOf(t) < 0) return false;
      if (flt === 'urgentes') return r.peor === 'venc' || r.peor === 'urg';
      if (flt === 'hallazgos') return r.hAb > 0;
      if (flt === 'respaldo') return r.sinResp;
      return true;
    });
  }

  /* ===================== ESTILOS / DOM (mismo mecanismo que BI Fiscal) ===================== */
  function injectCss() {
    if (document.getElementById('jtd-css')) return;
    var s = document.createElement('style'); s.id = 'jtd-css';
    s.textContent = '.jtd{padding:16px;color:#1f2937}.jtd h2{margin:0 0 4px;font-size:20px}.jtd .sub{color:#6b7280;font-size:13px;margin-bottom:10px}' +
      '.jtd-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:10px 0}.jtd-k{border:1px solid #e5e7eb;border-left:5px solid #1e3a5f;border-radius:8px;padding:10px;background:#fff}' +
      '.jtd-k.warn{border-left-color:#f59e0b}.jtd-k.crit{border-left-color:#dc2626}.jtd-k.ok{border-left-color:#16a34a}.jtd-k span{font-size:12px;color:#6b7280}.jtd-k b{display:block;font-size:26px;margin:2px 0}.jtd-k small{font-size:11px;color:#6b7280}' +
      '.jtd-b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;color:#fff;white-space:nowrap}.jtd-b.venc{background:#dc2626}.jtd-b.urg{background:#ea580c}.jtd-b.prox{background:#d97706}.jtd-b.ok{background:#16a34a}.jtd-b.na{background:#9ca3af}.jtd-b.hal{background:#b91c1c}' +
      '.jtd table{width:100%;border-collapse:collapse;font-size:12.5px;background:#fff}.jtd th,.jtd td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left;vertical-align:top}.jtd th{background:#f3f4f6;white-space:nowrap}' +
      '.jtd-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.jtd-bar input,.jtd-bar select{border:1px solid #d1d5db;border-radius:6px;padding:6px 8px;font-size:13px}.jtd-bar input{min-width:240px}' +
      '.jtd-btn{padding:6px 12px;border-radius:6px;background:#1e3a5f;color:#fff;border:0;cursor:pointer;font-size:13px}.jtd-nm{color:#1e3a5f;font-weight:600;cursor:pointer;text-decoration:underline}.jtd-nm:hover{color:#c9a227}' +
      '.jtd tr.cur td{background:#fffbeb}.jtd-w{background:#fef3c7;border:1px solid #f59e0b;padding:8px 10px;border-radius:6px;font-size:12px;margin:6px 0}.jtd-pr{display:block;font-size:11px;color:#6b7280;margin-top:2px;cursor:pointer}' +
      '.jtd-av{background:#e5e7eb;border-radius:6px;height:8px;width:90px;display:inline-block;vertical-align:middle;overflow:hidden}.jtd-av i{display:block;height:8px;background:#16a34a}.jtd-nav{cursor:pointer}';
    document.head.appendChild(s);
  }
  function getHost() {
    var ref = document.getElementById('sec-cDash');
    if (ref && ref.parentNode) return ref.parentNode;
    return document.getElementById('workspace') || document.body;
  }
  function ensureSec() {
    var el = document.getElementById(CFG.secId), host = getHost();
    if (!el) { el = document.createElement('section'); el.id = CFG.secId; }
    el.classList.add('sec');
    el.classList.remove('active', 'hidden');
    if (el.parentNode !== host) host.appendChild(el);
    return el;
  }
  function showSec() {
    var ws = document.getElementById('workspace'), main = document.querySelector('main');
    if (ws) ws.classList.remove('hidden');
    (main || document).querySelectorAll('.sec').forEach(function (s) { s.classList.toggle('on', s.id === CFG.secId); s.style.display = ''; });
    var nav = document.getElementById(CFG.navCliente);
    if (nav) nav.querySelectorAll('.nav-a.on').forEach(function (b) { b.classList.remove('on'); });
    var mine = nav && nav.querySelector('[data-jtd="cliente"]');
    if (mine) mine.classList.add('on');
  }
  function placeBtn(b, aside) {            // justo debajo de "BI Fiscal Gerencial"; si aún no existe, debajo de Auditoría Integral o al final del último .seg-c
    var bi = aside.querySelector('[data-jbi="cliente"]') || aside.querySelector('[data-jaud="cliente"]');
    if (bi && bi.parentNode) { if (bi.nextSibling !== b) bi.parentNode.insertBefore(b, bi.nextSibling); return; }
    if (b.parentNode) return;
    var cont = aside.querySelector('nav') || aside, segs = cont.querySelectorAll('.seg-c');
    (segs.length ? segs[segs.length - 1] : cont).appendChild(b);
  }
  function injectBtn() {
    var aside = document.getElementById(CFG.navCliente);
    if (!aside) return;
    var ex = aside.querySelector('[data-jtd="cliente"]');
    if (ex && ex.classList.contains('nav-a')) { placeBtn(ex, aside); return; }
    if (ex) ex.remove();
    var b = document.createElement('a');
    b.className = 'nav-a jtd-nav';
    b.setAttribute('data-jtd', 'cliente');
    b.setAttribute('data-s', 'cTableroDespacho');
    b.innerHTML = '<i class="fas fa-tower-observation"></i> Tablero Despacho';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); abrir(); });
    placeBtn(b, aside);
  }
  function syncNav() {
    var navC = document.getElementById(CFG.navCliente);
    if (!navC) return;
    var ex = navC.querySelector('[data-jtd="cliente"]');
    if (clienteAbierto()) injectBtn(); else if (ex) ex.remove();
  }

  /* ===================== RENDER ===================== */
  function badge(n, t) { return '<span class="jtd-b ' + n + '">' + esc(t || NIV[n]) + '</span>'; }
  function kcard(t, v, cls, sub) { return '<div class="jtd-k ' + cls + '"><span>' + esc(t) + '</span><b>' + v + '</b><small>' + esc(sub) + '</small></div>'; }
  function celdaOb(r, code) {
    var x = r.ob[code]; if (x.nivel === 'na') return badge('na');
    var d = x.dias < 0 ? 'hace ' + (-x.dias) + ' d' : x.dias === 0 ? 'hoy' : 'en ' + x.dias + ' d';
    return esc(dmy(x.fecha)) + '<br>' + badge(x.nivel) + ' <small>' + d + '</small><label class="jtd-pr" title="Marque cuando el despacho haya presentado ' + esc(x.per) + '"><input type="checkbox" data-pres="' + esc(x.key) + '"> presentado (' + esc(x.per) + ')</label>';
  }
  function filas() {
    var act = activeRuc(), L = filtrar();
    if (!L.length) return '<tr><td colspan="9" style="text-align:center;color:#6b7280">Sin clientes para el filtro seleccionado.</td></tr>';
    return L.map(function (r) {
      var av = r.av == null ? 'n/d' : '<span class="jtd-av"><i style="width:' + r.av + '%"></i></span> ' + r.av + '%';
      var rs = r.c.sync ? esc(dmy(iso(r.c.sync))) + (r.sinResp ? '<br>' + badge('venc', 'Hace ' + r.diasSync + ' d') : '<br>' + badge('ok', 'Reciente')) : badge('venc', 'Sin respaldo');
      return '<tr' + (act === r.c.ruc ? ' class="cur"' : '') + '><td><span class="jtd-nm" data-go="' + esc(r.c.ruc) + '" title="Cambiar a este cliente">' + esc(r.c.nombre) + '</span><br><small style="color:#6b7280">' + esc(r.c.regimen || 'Régimen n/d') + '</small></td><td>' + esc(r.c.ruc) + '</td>' +
        OBL.map(function (o) { return '<td>' + celdaOb(r, o.c) + '</td>'; }).join('') +
        '<td>' + (AUD.ok ? (r.hAb > 0 ? '<span class="jtd-b hal">' + r.hAb + ' abierto(s)</span>' : '0') : 'n/d') + '</td><td>' + (AUD.ok ? av : 'n/d') + '</td><td>' + rs + '</td></tr>';
    }).join('');
  }
  function bindBody(sec) {
    var tb = sec.querySelector('#jtdBody'); if (!tb) return;
    tb.querySelectorAll('[data-go]').forEach(function (e) { e.addEventListener('click', function () { cambiarCliente(e.getAttribute('data-go')); }); });
    tb.querySelectorAll('[data-pres]').forEach(function (e) {
      e.addEventListener('change', function () { var o = stLoad(); o[e.getAttribute('data-pres')] = true; stSave(o); lastSig = ''; refrescarVista(); });
    });
  }
  function refrescarVista() {
    var sec = document.getElementById(CFG.secId); if (!sec) return;
    construir();
    var k = kpis(), tb = sec.querySelector('#jtdBody'), kp = sec.querySelector('#jtdKpi'), cnt = sec.querySelector('#jtdCnt');
    if (!tb || !kp) { render(); return; }
    kp.innerHTML = kpisHtml(k); tb.innerHTML = filas(); if (cnt) cnt.textContent = filtrar().length + ' de ' + ROWS.length + ' cliente(s)';
    bindBody(sec);
  }
  function kpisHtml(k) {
    return kcard('Clientes activos', k.activos, 'ok', 'Registrados y activos en el ERP') +
      kcard('Obligaciones por vencer (≤ ' + P.alerta + ' días)', k.porVencer, k.porVencer ? 'warn' : 'ok', 'F104 · F103 · ATS · IESS, no presentadas') +
      kcard('Clientes con hallazgos abiertos', AUD.ok ? k.conH : 'n/d', k.conH ? 'crit' : 'ok', AUD.ok ? 'NIA 265 · Auditoría Fase 2' : AUD.msg) +
      kcard('Pendientes de respaldo / sync SRI', k.sinR, k.sinR ? 'warn' : 'ok', 'Sin respaldo en los últimos ' + P.diasRespaldo + ' días');
  }
  function render() {
    var sec = ensureSec(); construir();
    sec.innerHTML = '<div class="jtd"><h2>Tablero Despacho · Torre de control</h2><div class="sub">Consolidado multi-cliente · ' + esc(new Date().toLocaleDateString('es-EC')) + ' · Fechas con traslado a día hábil (fines de semana y feriados de ley)</div>' +
      '<div class="jtd-bar"><input id="jtdQ" type="search" placeholder="Buscar por RUC o nombre…" value="' + esc(q) + '"><select id="jtdF"><option value="todos">Todos</option><option value="urgentes">Urgentes</option><option value="hallazgos">Con hallazgos</option><option value="respaldo">Sin respaldo reciente</option></select>' +
      '<button class="jtd-btn" id="jtdPdf">Exportar PDF</button><button class="jtd-btn" id="jtdRef" style="background:#6b7280">Actualizar</button><span id="jtdCnt" class="sub" style="margin:0"></span></div>' +
      '<div class="jtd-grid" id="jtdKpi"></div>' + (AUD.ok ? '' : '<div class="jtd-w">' + esc(AUD.msg) + '</div>') +
      '<h3 style="margin:12px 0 6px;font-size:15px">Matriz consolidada de vencimientos SRI / IESS y auditoría</h3><div style="overflow-x:auto"><table><thead><tr><th>Cliente (clic para abrir)</th><th>RUC</th>' +
      OBL.map(function (o) { return '<th>' + o.n + '</th>'; }).join('') + '<th>Hallazgos NIA 265</th><th>Avance auditoría</th><th>Último respaldo SRI</th></tr></thead><tbody id="jtdBody"></tbody></table></div>' +
      '<p class="sub" style="margin-top:8px">Vencimiento SRI por 9.º dígito del RUC (F104, F103, ATS); IESS día ' + P.diaIESS + '. Semáforo: Vencido · Urgente ≤ ' + P.urgente + ' d · Próximo ≤ ' + P.proximo + ' d · Al día. “Presentado” lo marca el despacho (no se lee del SRI); Negocio Popular no declara F104/F103/ATS. Verifique calendario oficial y decretos de traslado.</p></div>';
    var f = sec.querySelector('#jtdF'); f.value = flt;
    f.addEventListener('change', function () { flt = f.value; refrescarVista(); });
    sec.querySelector('#jtdQ').addEventListener('input', function (e) { q = e.target.value; refrescarVista(); });
    sec.querySelector('#jtdPdf').addEventListener('click', exportPDF);
    sec.querySelector('#jtdRef').addEventListener('click', function () { CL = collectClientes(); refrescarAuditoria(function () { lastSig = ''; refrescarVista(); }); });
    refrescarVista();
  }
  function abrir() {
    if (!clienteAbierto()) return;
    injectCss(); CL = collectClientes(); lastCliTs = Date.now(); ensureSec(); showSec(); render();
    refrescarAuditoria(function () { if (document.getElementById(CFG.secId).classList.contains('on')) refrescarVista(); });
  }

  /* ===================== CAMBIO DE CLIENTE (mismo flujo del selector del Despacho) ===================== */
  function cambiarCliente(ruc) {
    var c = CL.filter(function (x) { return x.ruc === ruc; })[0]; if (!c) return;
    var sel = document.getElementById('pickCli'), ok = false;
    if (sel) Array.prototype.forEach.call(sel.options, function (op) {
      if (!ok && (op.value === c.id || op.value === c.ruc || (op.textContent || '').indexOf(c.ruc) >= 0)) { sel.value = op.value; ok = true; }
    });
    if (!ok || typeof window.entrarCliente !== 'function') { alert('No se pudo cambiar automáticamente al cliente ' + c.nombre + '. Use «Volver al Despacho» y selecciónelo.'); return; }
    try { sel.dispatchEvent(new Event('change', { bubbles: true })); window.entrarCliente(); } catch (e) { try { console.error('[Tablero Despacho]', e); } catch (_) {} return; }
    setTimeout(function () { syncNav(); abrir(); }, 450);   // permanece en el Tablero con el nuevo cliente resaltado
  }

  /* ===================== PDF ===================== */
  function exportPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) { alert('jsPDF no está disponible.'); return; }
    construir();
    var L = filtrar(), k = kpis(), doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' }), y = 40;
    var fl = { todos: 'Todos', urgentes: 'Urgentes', hallazgos: 'Con hallazgos', respaldo: 'Sin respaldo reciente' }[flt];
    doc.setFontSize(15); doc.setFont(undefined, 'bold'); doc.text('Tablero Despacho · Consolidado multi-cliente', 40, y); y += 16;
    doc.setFontSize(9); doc.setFont(undefined, 'normal');
    doc.text('Generado: ' + new Date().toLocaleString('es-EC') + ' · Filtro: ' + fl + (q ? ' · Búsqueda: ' + q : '') + ' · ' + L.length + ' de ' + ROWS.length + ' cliente(s)', 40, y); y += 10;
    doc.autoTable({ startY: y + 4, head: [['Clientes activos', 'Obligaciones ≤ ' + P.alerta + ' días', 'Clientes con hallazgos abiertos (NIA 265)', 'Pendientes respaldo/sync SRI']],
      body: [[k.activos, k.porVencer, AUD.ok ? k.conH : 'n/d', k.sinR]], styles: { fontSize: 9, halign: 'center' }, headStyles: { fillColor: [30, 58, 95] }, margin: { left: 40, right: 40 } });
    function t(r, code) { var x = r.ob[code]; return x.nivel === 'na' ? 'N/A' : dmy(x.fecha) + ' · ' + NIV[x.nivel] + ' (' + (x.dias < 0 ? x.dias : '+' + x.dias) + ' d)'; }
    doc.autoTable({ startY: doc.lastAutoTable.finalY + 12,
      head: [['Cliente', 'RUC', 'F104', 'F103', 'ATS', 'IESS', 'Hallazgos', 'Avance', 'Respaldo SRI']],
      body: L.map(function (r) { return [r.c.nombre, r.c.ruc, t(r, 'F104'), t(r, 'F103'), t(r, 'ATS'), t(r, 'IESS'), AUD.ok ? r.hAb : 'n/d', AUD.ok && r.av != null ? r.av + '%' : 'n/d', r.c.sync ? dmy(iso(r.c.sync)) + (r.sinResp ? ' (desactualizado)' : '') : 'Sin respaldo']; }),
      styles: { fontSize: 7, cellPadding: 3 }, headStyles: { fillColor: [30, 58, 95] }, margin: { left: 40, right: 40 },
      didParseCell: function (d) {
        if (d.section !== 'body' || d.column.index < 2 || d.column.index > 5) return;
        var s = String(d.cell.raw);
        if (/Vencido/.test(s)) d.cell.styles.textColor = [220, 38, 38]; else if (/Urgente/.test(s)) d.cell.styles.textColor = [234, 88, 12]; else if (/Próximo/.test(s)) d.cell.styles.textColor = [180, 83, 9];
      } });
    var yy = doc.lastAutoTable.finalY + 12; doc.setFontSize(7);
    doc.text('Vencimientos por 9.º dígito del RUC con traslado a día hábil. “Presentado” es una marca interna del despacho. Verifique el calendario oficial del SRI/IESS.', 40, yy);
    doc.save('Tablero-Despacho_' + iso(new Date()) + '.pdf');
  }

  /* ===================== CICLO / TIEMPO REAL ===================== */
  function tick() {
    try {
      syncNav();
      var sec = document.getElementById(CFG.secId);
      if (!sec || !sec.classList.contains('on')) return;
      var now = Date.now();
      if (now - lastCliTs > CFG.cliMs) { lastCliTs = now; CL = collectClientes(); }
      if (now - lastAudTs > CFG.auditMs) refrescarAuditoria(function () { lastSig = ''; });
      var sig = CL.length + '|' + CL.map(function (c) { return c.ruc + c.activo + (c.sync ? c.sync.getTime() : '') + c.regimen; }).join(',') + '|' + AUD.ts + '|' + iso(new Date()) + '|' + activeRuc();
      if (sig !== lastSig) {
        lastSig = sig;
        var act = document.activeElement;
        if (!(act && sec.contains(act) && (act.tagName === 'INPUT' || act.tagName === 'SELECT'))) { if (sec.querySelector('#jtdBody')) refrescarVista(); else render(); }
      }
    } catch (e) { try { console.error('[Tablero Despacho]', e); } catch (_) {} }
  }
  function init() {
    injectCss();
    tick();
    setInterval(tick, CFG.pollMs);
    var obs = new MutationObserver(function () { syncNav(); });
    var n = document.getElementById(CFG.navCliente);
    if (n) obs.observe(n, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.JAVTEFA_TABLERO_DESPACHO = { abrir: abrir, exportarPDF: exportPDF, params: P };
})();
