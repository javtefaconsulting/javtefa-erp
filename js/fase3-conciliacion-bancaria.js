/* JAVTEFA ERP - Fase 3 · Módulo 3: Conciliación Bancaria Automática (CSV / Excel) · Ecuador */
(function () {
  'use strict';
  if (window.__JCB_LOADED__) return;
  window.__JCB_LOADED__ = true;

  var CFG = { navCliente: 'navCliente', secId: 'sec-cConciliacionFase3', pollMs: 1200, storeKey: 'jv_concbanc_f3_v1:', ventanaDias: 5,
    xlsxUrl: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js' };
  var S = null, lastRuc = null, lastSig = '', tab = 0;
  var TABS = ['1. Importar extracto', '2. Conciliados', '3. En tránsito', '4. No contabilizados', '5. Saldo conciliado / Acta'];
  var CAMPOS = [['fecha', 'Fecha'], ['doc', 'Documento / Ref.'], ['concepto', 'Concepto'], ['deb', 'Débito / Cargo'], ['cre', 'Crédito / Abono'], ['monto', 'Monto único (±)'], ['tipo', 'Tipo (D/C)'], ['saldo', 'Saldo']];

  /* ===================== UTILIDADES (aritmética en centavos) ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; if (v == null || v === '') return 0; var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  function c(x) { x = num(x); return Math.round((x + (x < 0 ? -1e-9 : 1e-9)) * 100); }
  function d2(cents) { return Math.round(cents) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(Math.round(n * 100) / 100); } catch (e) { return '$' + (Math.round(n * 100) / 100).toFixed(2); } }
  function m(cents) { return money(d2(cents)); }
  function first(o, keys) { if (!o) return undefined; for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; return undefined; }
  function arr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }
  function ownerOk(o, ruc) { var t = first(o, ['rucEmpresa', 'empresaRuc', 'rucContribuyente', 'tenantRuc']); return t == null || String(t).trim() === ruc; }
  function lc(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function normDoc(s) { var t = norm(s).replace(/^0+/, ''); return t; }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function toast(t) { try { if (typeof window.toast === 'function') return window.toast(t); } catch (e) {} alert(t); }

  function pdate(v) {
    var s = String(v == null ? '' : v).trim(), r;
    if (!s) return '';
    function ok(y, mo, d) { return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate() && y >= 1990 && y <= 2100 ? y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d : ''; }
    if ((r = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return ok(+r[1], +r[2], +r[3]);
    if ((r = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) return ok(r[3].length === 2 ? 2000 + (+r[3]) : +r[3], +r[2], +r[1]);
    if ((r = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return ok(+r[1], +r[2], +r[3]);
    if (/^\d{5}(\.\d+)?$/.test(s)) { var dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5); return ok(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); }
    return '';
  }
  function dayDiff(a, b) { var x = a.split('-'), y = b.split('-'); return Math.round((Date.UTC(+x[0], +x[1] - 1, +x[2]) - Date.UTC(+y[0], +y[1] - 1, +y[2])) / 864e5); }
  function fmtF(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

  function pnum(v) {   // devuelve centavos con signo; null si no es número
    var s = String(v == null ? '' : v).trim();
    if (!s) return null;
    var neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s);
    s = s.replace(/[^0-9.,]/g, '');
    if (!s || !/\d/.test(s)) return null;
    var lc_ = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc_ >= 0 && ld >= 0) { if (lc_ > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); }
    else if (lc_ >= 0) { if (/,\d{1,2}$/.test(s) && s.indexOf(',') === lc_) s = s.replace(',', '.'); else s = s.replace(/,/g, ''); }
    else if (ld >= 0 && s.indexOf('.') !== ld) s = s.replace(/\./g, '');
    var n = Number(s); if (!isFinite(n)) return null;
    var cents = Math.round((n + 1e-9) * 100);
    return neg ? -cents : cents;
  }

  /* ===================== CLIENTE ACTIVO (aislamiento por RUC) ===================== */
  function rucDe(c) { return c && typeof c === 'object' ? String(c.ruc || c.RUC || c.ident || c.identificacion || c.cedula || '').trim() : (typeof c === 'string' && /^\d{10,13}$/.test(c.trim()) ? c.trim() : ''); }
  function getCli() {
    var ws = document.getElementById('workspace');
    if (ws && ws.offsetParent === null) return null;
    var c = null, r = '';
    try { if (typeof activeCli !== 'undefined' && activeCli) c = activeCli; } catch (e) {}   // variable léxica global (let activeCli)
    if (!c && window.activeCli) c = window.activeCli;
    if (c && typeof c === 'object') r = rucDe(c) || activeRuc() || '';
    else { r = rucDe(c) || activeRuc() || ''; c = r ? findCli(r) : null; }
    if (!c || !r) return null;
    if (!c.ruc) { try { Object.defineProperty(c, 'ruc', { value: r, writable: true, configurable: true, enumerable: false }); } catch (e) {} }
    return c;
  }
  function findCli(r) {
    var found = null;
    function scan(l) { if (found || !Array.isArray(l)) return; l.forEach(function (c) { if (!found && c && typeof c === 'object' && rucDe(c) === r) found = c; }); }
    function deep(o, d) { if (found || !o || typeof o !== 'object' || d > 2) return; if (Array.isArray(o)) { scan(o); return; } Object.keys(o).forEach(function (k) { try { deep(o[k], d + 1); } catch (e) {} }); }
    try { if (typeof clientes !== 'undefined') scan(clientes); } catch (e) {}
    ['clientes', 'D', 'DB', 'db', 'erp', 'ERP', 'APP', 'data'].forEach(function (g) { try { deep(window[g], 0); } catch (e) {} });
    return found;
  }
  function activeRuc() {   // idéntico al Tablero Despacho
    try { if (typeof activeCli !== 'undefined' && activeCli && rucDe(activeCli)) return rucDe(activeCli); } catch (e) {}
    if (window.activeCli && rucDe(window.activeCli)) return rucDe(window.activeCli);
    var h = document.getElementById('hdrCli'), m = h && (h.textContent || '').match(/\b(\d{10,13})\b/);
    if (m) return m[1];
    var b = document.body ? document.body.innerText.match(/\b(\d{13})\b/) : null;
    return b ? b[1] : null;
  }
  function clienteAbierto() {   // idéntico al Tablero Despacho
    var ws = document.getElementById('workspace');
    if (ws && ws.offsetParent === null) return false;
    var nav = document.getElementById(CFG.navCliente);
    return !!(nav && nav.offsetParent !== null) || !!activeRuc();
  }
  function storeLoad(ruc) { try { return JSON.parse(localStorage.getItem(CFG.storeKey + ruc) || '{}') || {}; } catch (e) { return {}; } }
  function storeSave(ruc, o) { try { localStorage.setItem(CFG.storeKey + ruc, JSON.stringify(o)); } catch (e) {} }

  /* ===================== CUENTAS BANCARIAS DEL CLIENTE ===================== */
  function cuentasBanco(cli) {
    var cd = cli.contData || {}, out = [], seen = {};
    function add(nom, cod) { var k = lc(nom); if (!k || seen[k]) return; seen[k] = 1; out.push({ nom: String(nom), cod: String(cod || '') }); }
    arr(cd.catalogo).forEach(function (x) {
      if (!x) return; var nom = first(x, ['nom', 'nombre', 'cuenta']), cod = first(x, ['cod', 'codigo']) || '';
      if (/^1\.1\.01\.02/.test(String(cod)) || (/banco/i.test(nom || '') && /^1\.1\.0[12]/.test(String(cod)))) add(nom, cod);
    });
    arr(cd.asientos).forEach(function (a) { arr(a && (a.detalle || a.lineas || a.detalles)).forEach(function (l) { var n = first(l, ['cuenta', 'nombre', 'cuentaNombre']); if (/banco/i.test(n || '')) add(n, ''); }); });
    if (!out.length) add('Bancos', '1.1.02');
    return out;
  }
  function lineIs(l, acc) {
    var nomL = lc(acc.nom), codL = lc(acc.cod);
    return [l.cuenta, l.nombre, l.cuentaNombre, l.cod, l.codigo, l.cuentaCodigo].some(function (v) {
      var s = lc(v); if (!s) return false;
      return s === nomL || (codL && (s === codL || s.indexOf(codL + ' ') === 0 || s.indexOf(codL + ' -') === 0));
    });
  }

  /* ===================== LIBROS (ERP) ===================== */
  function libros(cli, acc, ruc) {
    var cd = cli.contData || {}, as = arr(cd.asientos), skip = {}, out = [], sinFecha = 0;
    as.forEach(function (a) { if (!a) return; var t = first(a, ['reversaDe', 'revierteA', 'revierte', 'reversoDe', 'contraAsientoDe']); if (t != null) { skip[a.id] = 1; skip[t] = 1; } });
    as.forEach(function (a) {
      if (!a || a.anulado || a.revertido || a.reversado || skip[a.id] || !ownerOk(a, ruc)) return;
      var net = 0, hit = false;
      arr(a.detalle || a.lineas || a.detalles).forEach(function (l) { if (l && lineIs(l, acc)) { hit = true; net += c(l.debe) - c(l.haber); } });
      if (!hit || !net) return;
      var f = pdate(a.fecha); if (!f) { sinFecha++; return; }
      var glosa = String(first(a, ['glosa', 'desc', 'descripcion', 'concepto']) || '');
      out.push({ id: a.id, fecha: f, glosa: glosa, ref: String(a.ref || ''), num: String(first(a, ['num', 'numero', 'comprobante', 'doc']) || ''), cents: net,
        txt: norm(glosa + ' ' + (a.ref || '') + ' ' + (first(a, ['num', 'numero', 'comprobante', 'doc']) || '')) });
    });
    out.sinFecha = sinFecha;
    return out;
  }

  /* ===================== IMPORTADOR UNIVERSAL ===================== */
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 12), best = ';', bc = -1;
    [';', ',', '\t', '|'].forEach(function (sp) { var n = 0; lines.forEach(function (l) { var q = false; for (var i = 0; i < l.length; i++) { if (l[i] === '"') q = !q; else if (!q && l[i] === sp) n++; } }); if (n > bc) { bc = n; best = sp; } });
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === best) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(function (x) { return String(x).trim(); })) rows.push(row); row = []; }
      else cell += ch;
    }
    row.push(cell); if (row.some(function (x) { return String(x).trim(); })) rows.push(row);
    S.sep = best === '\t' ? 'TAB' : best;
    return rows;
  }
  var RX = { fecha: /fecha|date/i, saldo: /saldo|balance/i, deb: /d[eé]bito|cargo|retiro|egreso|salida|debe/i, cre: /cr[eé]dito|abono|dep[oó]sito|ingreso|entrada|haber/i,
    monto: /^(monto|valor|importe)/i, tipo: /^(tipo|d\/c|dc|naturaleza)/i, concepto: /concepto|descripci|detalle|glosa|observaci|movimiento|transacci/i, doc: /documento|referencia|comprobante|n[uú]m|nro|no\.|secuencial|cheque|ref/i };
  function detectHdr(rows) {
    var bestI = 0, bestS = -1;
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var sc = 0; rows[i].forEach(function (x) { var t = String(x || ''); if (t && Object.keys(RX).some(function (k) { return RX[k].test(t); })) sc++; });
      if (sc >= 3) return i; if (sc > bestS) { bestS = sc; bestI = i; }
    }
    return bestS >= 2 ? bestI : 0;
  }
  function autoMap(hdr) {
    var map = {}, used = {};
    ['fecha', 'saldo', 'deb', 'cre', 'monto', 'tipo', 'concepto', 'doc'].forEach(function (k) {
      for (var i = 0; i < hdr.length; i++) if (!used[i] && RX[k].test(String(hdr[i] || ''))) { map[k] = i; used[i] = 1; break; }
    });
    if (map.fecha == null && map.deb == null && map.cre == null) { map = { fecha: 0, doc: 1, concepto: 2, deb: 3, cre: 4, saldo: 5 }; }
    return map;
  }
  function buildBank() {
    var map = S.map, items = [], ord = {}, desc = null, firstDate = null, lastDate = null, skipped = 0;
    for (var i = S.hdr + 1; i < S.rows.length; i++) {
      var r = S.rows[i], f = map.fecha != null ? pdate(r[map.fecha]) : '';
      if (!f) { skipped++; continue; }
      var cents = 0;
      if (map.deb != null || map.cre != null) {
        var dv = map.deb != null ? pnum(r[map.deb]) : null, cv = map.cre != null ? pnum(r[map.cre]) : null;
        cents = Math.abs(cv || 0) - Math.abs(dv || 0);
      } else if (map.monto != null) {
        var mv = pnum(r[map.monto]); if (mv == null) { skipped++; continue; }
        var tp = map.tipo != null ? lc(r[map.tipo]) : '';
        cents = tp ? (/^(d|deb|cargo|ret)/.test(tp) ? -Math.abs(mv) : Math.abs(mv)) : mv;
      }
      if (!cents) { skipped++; continue; }
      var doc = map.doc != null ? String(r[map.doc] || '').trim() : '', con = map.concepto != null ? String(r[map.concepto] || '').trim() : '';
      var sd = map.saldo != null ? pnum(r[map.saldo]) : null;
      var bk = f + '|' + normDoc(doc) + '|' + cents + '|' + norm(con).slice(0, 24); ord[bk] = (ord[bk] || 0) + 1;
      items.push({ i: items.length, fila: i + 1, fecha: f, doc: doc, concepto: con, cents: cents, saldo: sd, key: bk + '|' + ord[bk], docN: normDoc(doc) });
      if (!firstDate || f < firstDate) firstDate = f; if (!lastDate || f > lastDate) lastDate = f;
    }
    S.bank = items; S.skipped = skipped; S.fMin = firstDate; S.fMax = lastDate;
    var conSaldo = items.filter(function (x) { return x.saldo != null; });
    S.saldoAuto = null;
    if (conSaldo.length) { desc = items[0].fecha > items[items.length - 1].fecha; S.saldoAuto = desc ? conSaldo[0].saldo : conSaldo[conSaldo.length - 1].saldo; }
    if (!S.periodo && (!S.corte || S.corte < (firstDate || '') || S.corte > (lastDate || '9999'))) S.corte = lastDate || '';
  }
  function loadXlsxLib(cb) {
    if (window.XLSX) return cb(true);
    var s = document.createElement('script'); s.src = CFG.xlsxUrl; s.onload = function () { cb(!!window.XLSX); }; s.onerror = function () { cb(false); }; document.head.appendChild(s);
  }
  function importFile(file) {
    var cli = getCli(); if (!cli || !S) return;
    var ruc = S.ruc, name = file.name, ext = (name.split('.').pop() || '').toLowerCase(), rd = new FileReader();
    function done(rows, cabecera) {
      var cl = getCli(); if (!cl || String(cl.ruc).trim() !== ruc || !S) { toast('Cliente activo cambió; importación descartada.'); return; }
      rows = rows.filter(function (r) { return r && r.some(function (x) { return String(x == null ? '' : x).trim(); }); });
      if (!rows.length) { toast('El archivo no contiene filas.'); return; }
      S.archivo = file; S.fileName = name; S.rows = rows.map(function (r) { return r.map(function (x) { return x == null ? '' : String(x); }); });
      S.hdr = detectHdr(S.rows); S.map = autoMap(S.rows[S.hdr]); S.saldoManual = null; S.sel = {}; S.contra = {};
      S.titular = window.JV_TITULAR ? window.JV_TITULAR.revisar(cabecera != null ? cabecera : S.rows.slice(0, S.hdr).map(function (r) { return r.join(' '); }).join('\n'), cl) : { bloqueado: true };
      buildBank(); calcular(); tab = 0; render();
    }
    if (ext === 'pdf') {
      if (!window.JV_PDF) { toast('El lector de PDF no está cargado; recargue la página.'); return; }
      toast('Leyendo PDF en este equipo…');
      window.JV_PDF.leer(file).then(function (res) {
        if (S) S.sep = 'PDF';
        done(res.filas, res.cabecera);
        if (res.aviso) alert(res.aviso);
      }).catch(function (e) { alert('No se pudo leer el PDF: ' + e.message); });
      return;
    }
    if (ext === 'xlsx' || ext === 'xls' || ext === 'xlsm') {
      rd.onload = function () {
        loadXlsxLib(function (okLib) {
          if (!okLib) { toast('SheetJS (XLSX) no está disponible. Exporte el extracto a CSV e impórtelo.'); return; }
          try {
            var wb = window.XLSX.read(new Uint8Array(rd.result), { type: 'array' }), best = null, bl = -1;
            wb.SheetNames.forEach(function (n) { var rr = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', dateNF: 'dd/mm/yyyy' }); if (rr.length > bl) { bl = rr.length; best = rr; } });
            S.sep = 'XLSX'; done(best || []);
          } catch (e) { toast('No se pudo leer el Excel: ' + e.message); }
        });
      }; rd.readAsArrayBuffer(file);
    } else {
      rd.onload = function () { try { done(parseCSV(rd.result)); } catch (e) { toast('No se pudo leer el CSV: ' + e.message); } };
      rd.readAsText(file, 'UTF-8');
    }
  }

  /* ===================== MOTOR DE CRUCE ===================== */
  function calcular() {
    var cli = getCli(); if (!cli || !S) return;
    var ruc = String(cli.ruc).trim(); if (S.ruc !== ruc) return;
    var acc = S.accs[S.accIdx] || S.accs[0], W = S.ventana;
    var L = libros(cli, acc, ruc), post = [], enPeriodo = [];
    L.forEach(function (x) { if (S.corte && x.fecha > S.corte) post.push(x); else enPeriodo.push(x); });
    var libroUsado = {}, bancoUsado = {}, pares = [];
    function unir(b, l, how, dias) { bancoUsado[b.i] = 1; libroUsado[l.id + '|' + l.cents + '|' + l.fecha + '|' + l.glosa] = 1; l._u = 1; pares.push({ b: b, l: l, how: how, dias: dias }); }
    // Pasada 1: número de comprobante/transferencia + monto exacto
    S.bank.forEach(function (b) {
      if (b.docN.length < 4) return; var best = null;
      enPeriodo.forEach(function (l) { if (l._u || l.cents !== b.cents || l.txt.indexOf(b.docN) < 0) return; var dd = Math.abs(dayDiff(b.fecha, l.fecha)); if (!best || dd < best.dd) best = { l: l, dd: dd }; });
      if (best) unir(b, best.l, 'Comprobante + monto', dayDiff(b.fecha, best.l.fecha));
    });
    // Pasada 2: monto exacto + ventana de fechas
    var cand = [], porMonto = {};
    enPeriodo.forEach(function (l) { if (!l._u) (porMonto[l.cents] = porMonto[l.cents] || []).push(l); });
    S.bank.forEach(function (b) { if (bancoUsado[b.i]) return; (porMonto[b.cents] || []).forEach(function (l) { var dd = dayDiff(b.fecha, l.fecha); if (Math.abs(dd) <= W) cand.push({ b: b, l: l, dd: dd, a: Math.abs(dd) }); }); });
    cand.sort(function (x, y) { return x.a - y.a || x.b.i - y.b.i; });
    cand.forEach(function (p) { if (bancoUsado[p.b.i] || p.l._u) return; unir(p.b, p.l, 'Monto + fecha (±' + W + ' d)', p.dd); });
    var transito = enPeriodo.filter(function (l) { return !l._u; }), unb = S.bank.filter(function (b) { return !bancoUsado[b.i]; });
    transito.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    var saldoLibros = 0, transNet = 0, unbNet = 0;
    enPeriodo.forEach(function (l) { saldoLibros += l.cents; });
    transito.forEach(function (l) { transNet += l.cents; });
    unb.forEach(function (b) { unbNet += b.cents; });
    S.res = { acc: acc, pares: pares, transito: transito, unb: unb, posteriores: post.length, sinFecha: L.sinFecha || 0, saldoLibros: saldoLibros, transNet: transNet, unbNet: unbNet, nLibros: enPeriodo.length };
    unb.forEach(function (b) { if (!S.contra[b.key]) S.contra[b.key] = sugerir(b); });
    try { if (window.JV_CONC && !(S.titular && S.titular.bloqueado)) window.JV_CONC.cruzar(cli, S); } catch (e) { console.error(e); }
    S.sig = hash(JSON.stringify([S.bank.length, S.corte, S.ventana, S.accIdx]));
  }
  function sugerir(b) {
    var t = lc(b.concepto), deb = b.cents < 0;
    if (deb) {
      if (/isd|salida de divisas/.test(t)) return 'Impuesto a la Salida de Divisas';
      if (/comisi|mantenim|servicio|tarifa|emisi[oó]n|chequera|sms|notificaci|cargo/.test(t)) return 'Gastos Bancarios';
      if (/inter[eé]s|mora/.test(t)) return 'Gasto Financiero';
      return 'Cuentas por Pagar';
    }
    if (/inter[eé]s|rendimiento|ganad/.test(t)) return 'Ingresos Financieros';
    return 'Cuentas por Cobrar';
  }
  function tipoDe(n) { n = lc(n); if (/gasto|comisi|costo|impuesto/.test(n)) return 'Gasto'; if (/ingreso|ventas|rendimiento/.test(n)) return 'Ingreso'; if (/pagar|retenci|iva por|obligaci|prestamo|préstamo/.test(n)) return 'Pasivo'; return 'Activo'; }
  function asegurarCuenta(cd, nom) {
    var cat = cd.catalogo = cd.catalogo || [];
    if (cat.some(function (x) { return lc(first(x, ['nom', 'nombre', 'cuenta'])) === lc(nom); })) return;
    var tp = tipoDe(nom), pre = { Gasto: '5.2.', Ingreso: '4.2.', Activo: '1.1.', Pasivo: '2.1.' }[tp], mx = 0;
    cat.forEach(function (x) { var cod = String(first(x, ['cod', 'codigo']) || ''); if (cod.indexOf(pre) === 0) { var n = parseInt(cod.slice(pre.length), 10); if (n > mx) mx = n; } });
    cat.push({ cod: pre + (mx + 1 < 10 ? '0' : '') + (mx + 1), nom: nom, tipo: tp });
  }

  function archivarExtracto() { /* JV_ARCHIVO_BANCOS */
  var cli = getCli(), t = S && S.titular;
  if (!cli || !S || String(cli.ruc).trim() !== S.ruc) return;
  var aviso = function (msg) { alert('⚠ El extracto NO se archivó en el disco.\n' + msg + '\n\nEl Acta o los asientos sí se procesaron.'); };
  /* 'distinto' nunca se archiva, aunque se haya autorizado un ensayo; 'sindatos' solo si el usuario confirmó */
  if (!t || t.bloqueado || (t.estado !== 'ok' && t.estado !== 'sindatos') || t.id !== String(cli.ident || cli.ruc || '').trim()) {
    aviso('El titular del extracto no está verificado para este cliente.'); return;
  }
  var file = S.archivo;
  if (!file) { aviso('No se conserva el archivo original; vuelva a importarlo.'); return; }
  var fechas = (S.bank || []).map(function (b) { return String(b.fecha || ''); }).filter(function (f) { return /^\d{4}-\d{2}-\d{2}/.test(f); }).sort();
  var per = /^(\d{4})-(0[1-9]|1[0-2])/.exec(fechas.length ? fechas[fechas.length - 1] : String(S.corte || ''));
  if (!per) { aviso('No se pudo determinar el año y mes del extracto.'); return; }
  var datos = { ident: S.ruc, ruc: S.ruc, nombre: cli.nombre || cli.razonSocial || cli.nom || S.ruc };
  jvBancosGuardar(Object.assign({}, cli, datos), file, per[1], +per[2], t.estado).then(function (r) {
    if (!r) { aviso('La carpeta del Disco D no está vinculada o no tiene permiso. Use «Vincular carpeta raíz» y vuelva a exportar el Acta.'); return; }
    toast((r.ya ? 'Extracto ya archivado: ' : 'Extracto archivado: ') + r.ruta);
  }).catch(function (e) { console.error('[Archivo bancos]', e); aviso('Error: ' + (e && e.message || e)); });
}

  async function jvBancosGuardar(cli, file, anio, numMes, estado) {
  var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MAN = 'MANIFIESTO_INTEGRIDAD.json';
  var arch = window.JV_SRI_ARCHIVADOR;
  if (!arch || !arch.carpeta) return null;
  var base = await arch.carpeta(cli);
  if (!base) return null;
  var sha = async function (b) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  };
  var bytes = await file.arrayBuffer(), huella = await sha(bytes);
  var tarea = async function () {
    var dir = base, partes = [anio, 'estados de cuenta bancarios', MES[numMes - 1]];
    for (var p of partes) dir = await dir.getDirectoryHandle(p, { create: true });
    var man = null;
    try {
      var texto = await (await (await dir.getFileHandle(MAN)).getFile()).text();
      man = JSON.parse(texto); /* si está dañado se detiene aquí: no se sobrescribe */
    } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    man = man || { version: 1, ruc: cli.ruc, cliente: cli.nombre, archivos: {} };
    man.archivos = man.archivos || {};
    var enDisco = {}, igual = null;
    for await (var h of dir.values()) {
      enDisco[h.name.toLowerCase()] = true;
      if (h.kind !== 'file' || h.name === MAN || igual) continue;
      var f = await h.getFile();
      if (f.size === bytes.byteLength && (await sha(await f.arrayBuffer())) === huella) igual = h.name;
    }
    var nombre = igual, ya = !!igual;
    if (!nombre) {
      var limpio = String(file.name).replace(/[<>:"\/\\|?*\x00-\x1f]/g, ' ').replace(/[. ]+$/, '').trim() || 'extracto';
      var punto = limpio.lastIndexOf('.'), raiz = punto > 0 ? limpio.slice(0, punto) : limpio, ext = punto > 0 ? limpio.slice(punto) : '';
      var usado = function (n) {
        var k = Object.keys(man.archivos).find(function (x) { return x.toLowerCase() === n.toLowerCase(); });
        return !!enDisco[n.toLowerCase()] || n.toLowerCase() === MAN.toLowerCase() || (!!k && (k !== n || man.archivos[k].sha256 !== huella));
      };
      nombre = limpio;
      for (var i = 2; usado(nombre); i++) nombre = raiz + ' (' + i + ')' + ext;
      var w = await (await dir.getFileHandle(nombre, { create: true })).createWritable();
      await w.write(bytes); await w.close();
    }
    if (!man.archivos[nombre]) {
      man.archivos[nombre] = { sha256: huella, bytes: bytes.byteLength, nombreOriginal: file.name, titular: estado === 'ok' ? 'verificado' : 'confirmado por el usuario', archivado: new Date().toISOString() };
      man.actualizado = new Date().toISOString();
      var m = await (await dir.getFileHandle(MAN, { create: true })).createWritable();
      await m.write(JSON.stringify(man, null, 2)); await m.close();
    }
    return { ya: ya, ruta: base.name + '\\' + partes.join('\\') + '\\' + nombre };
  };
  return navigator.locks ? navigator.locks.request('jv-archivo', tarea) : tarea();
}

  /* ===================== GENERACIÓN DE ASIENTOS DE AJUSTE ===================== */
  function generarAsientos() {
    if (S && S.titular && S.titular.bloqueado) { toast('⛔ El titular del extracto no está verificado: no se generan asientos.'); return; }
    var cli = getCli(); if (!cli || !S || !S.res || String(cli.ruc).trim() !== S.ruc) { toast('Cliente activo no coincide con la conciliación.'); return; }
    var ac = null; try { ac = typeof activeCli !== 'undefined' ? activeCli : window.activeCli; } catch (e) {}
    if (!ac || String(ac.ruc).trim() !== S.ruc) { toast('El cliente activo del ERP no coincide; operación cancelada.'); return; }
    var sel = S.res.unb.filter(function (b) { return S.sel[b.key]; });
    if (window.JV_CONC) sel = window.JV_CONC.filtrar(sel, S);
    if (!sel.length) { toast('Seleccione al menos una partida.'); return; }
    var acc = S.res.acc, bad = sel.filter(function (b) { var cu = String(S.contra[b.key] || '').trim(); return !cu || lc(cu) === lc(acc.nom); });
    if (bad.length) { toast('Indique una cuenta contrapartida válida (distinta del banco) en todas las partidas seleccionadas.'); return; }
    var tot = sel.reduce(function (s, b) { return s + Math.abs(b.cents); }, 0);
    if (!window.confirm('Se generarán ' + sel.length + ' asiento(s) de ajuste por ' + m(tot) + ' para el RUC ' + S.ruc + '. ¿Continuar?')) return;
    var cd = ac.contData = ac.contData || {}; cd.asientos = cd.asientos || [];
    var ok = 0, dup = 0, errs = 0;
    sel.forEach(function (b) {
      var cu = String(S.contra[b.key]).trim(), cents = Math.abs(b.cents), ref = 'conc3-' + hash(S.ruc + '|' + acc.nom + '|' + b.key);
      if (cd.asientos.some(function (a) { return a.ref === ref && !a.anulado; })) { dup++; return; }
      asegurarCuenta(cd, cu);
      var L = b.cents > 0 ? [{ cuenta: acc.nom, debe: d2(cents), haber: 0 }, { cuenta: cu, debe: 0, haber: d2(cents) }]
                          : [{ cuenta: cu, debe: d2(cents), haber: 0 }, { cuenta: acc.nom, debe: 0, haber: d2(cents) }];
      var td = L.reduce(function (s, l) { return s + c(l.debe); }, 0), th = L.reduce(function (s, l) { return s + c(l.haber); }, 0);
      if (td !== th || td <= 0) { errs++; return; }
      var glosa = 'Conciliación bancaria · ' + (b.concepto || 'Movimiento bancario') + (b.doc ? ' · Doc ' + b.doc : '') + ' [extracto ' + fmtF(b.fecha) + ']';
      try {
        var id = null;
        if (typeof window.postAsiento === 'function') id = window.postAsiento(b.fecha, glosa, L, ref);
        else { id = 'conc3-' + Date.now().toString(36) + '-' + ok; cd.asientos.push({ id: id, fecha: b.fecha, glosa: glosa, desc: glosa, ref: ref, detalle: L }); }
        var a = cd.asientos.find(function (x) { return x.id === id; }) || cd.asientos.find(function (x) { return x.ref === ref; });
        if (a) { a.rucEmpresa = S.ruc; a.respaldo = { origen: 'Extracto bancario', archivo: S.fileName, fila: b.fila, fecha: b.fecha, documento: b.doc, concepto: b.concepto, monto: d2(b.cents) }; }
        ok++;
      } catch (e) { errs++; try { console.error('[Conciliación]', e); } catch (_) {} }
    });
    if (ok) {
      try { if (typeof window.sv === 'function') window.sv(); } catch (e) {}
      try { if (typeof window.bit === 'function') window.bit('Conciliación bancaria', ok + ' asiento(s) de ajuste · ' + acc.nom); } catch (e) {}
      ['rDiario', 'rMayor', 'rBG'].forEach(function (fn) { try { if (typeof window[fn] === 'function') window[fn](); } catch (e) {} });
    }
    S.sel = {}; calcular(); render();
    if (ok || dup) archivarExtracto();
    toast('Asientos generados: ' + ok + (dup ? ' · duplicados omitidos: ' + dup : '') + (errs ? ' · con error: ' + errs : ''));
  }

  /* ===================== ESTILOS / DOM (mismo mecanismo que fase3-bi-fiscal.js) ===================== */
  function injectCss() {
    if (document.getElementById('jcb-css')) return;
    var s = document.createElement('style'); s.id = 'jcb-css';
    s.textContent = '.jcb{padding:16px;color:#1f2937}.jcb h2{margin:0 0 4px;font-size:20px}.jcb h3{margin:14px 0 8px;font-size:15px}.jcb .sub{color:#6b7280;font-size:13px;margin-bottom:10px}' +
      '.jcb-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid #d1d5db;margin:12px 0}.jcb-tab{padding:8px 12px;border-radius:6px 6px 0 0;cursor:pointer;background:none;border:0;font-size:13px}.jcb-tab.on{background:#1e3a5f;color:#fff}' +
      '.jcb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}.jcb-k{border:1px solid #e5e7eb;border-left:5px solid #9ca3af;border-radius:8px;padding:10px;background:#fff}.jcb-k.ok{border-left-color:#16a34a}.jcb-k.warn{border-left-color:#f59e0b}.jcb-k.crit{border-left-color:#dc2626}.jcb-k span{font-size:12px;color:#6b7280}.jcb-k b{display:block;font-size:19px;margin:2px 0}' +
      '.jcb table{width:100%;border-collapse:collapse;font-size:13px;background:#fff}.jcb th,.jcb td{border:1px solid #e5e7eb;padding:5px 8px;text-align:left}.jcb th{background:#f3f4f6}.jcb td.r,.jcb th.r{text-align:right}.jcb-tot td{font-weight:700;background:#f9fafb}' +
      '.jcb-w{background:#fef3c7;border:1px solid #f59e0b;padding:8px 10px;border-radius:6px;font-size:12px;margin:6px 0}.jcb-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:8px 0}' +
      '.jcb-f label{font-size:12px;color:#374151;display:block}.jcb input,.jcb select{width:100%;border:1px solid #d1d5db;border-radius:6px;padding:5px 8px;font-size:13px;background:#fff}.jcb input[type=checkbox]{width:auto}' +
      '.jcb-btn{padding:6px 12px;border-radius:6px;background:#1e3a5f;color:#fff;border:0;cursor:pointer;font-size:13px;margin:4px 6px 4px 0}.jcb-btn.g{background:#16a34a}.jcb-btn.s{background:#6b7280}.jcb-nav{cursor:pointer}';
    document.head.appendChild(s);
  }
  function getHost() { var ref = document.getElementById('sec-cDash'); if (ref && ref.parentNode) return ref.parentNode; return document.getElementById('workspace') || document.body; }
  function ensureSec() {
    var el = document.getElementById(CFG.secId), host = getHost();
    if (!el) { el = document.createElement('section'); el.id = CFG.secId; bind(el); }
    el.classList.add('sec'); el.classList.remove('active', 'hidden');
    if (el.parentNode !== host) host.appendChild(el);
    return el;
  }
  function showSec() {
    var ws = document.getElementById('workspace'), main = document.querySelector('main');
    if (ws) ws.classList.remove('hidden');
    (main || document).querySelectorAll('.sec').forEach(function (s) { s.classList.toggle('on', s.id === CFG.secId); s.style.display = ''; });
    var nav = document.getElementById(CFG.navCliente);
    if (nav) nav.querySelectorAll('.nav-a.on').forEach(function (b) { b.classList.remove('on'); });
    var mine = nav && nav.querySelector('[data-jcb="cliente"]'); if (mine) mine.classList.add('on');
  }
  function placeBtn(b, aside) {   // justo debajo de "Tablero Despacho"; si aún no existe, tras BI Fiscal / Auditoría / final del último .seg-c
    var ref = aside.querySelector('[data-jtd="cliente"],[data-s="cTableroDespacho"],[data-s="cTablero"]');
    if (!ref) Array.prototype.some.call(aside.querySelectorAll('.nav-a'), function (a) { if (a !== b && /tablero\s+despacho/i.test(a.textContent)) { ref = a; return true; } return false; });
    if (!ref) ref = aside.querySelector('[data-jbi="cliente"]') || aside.querySelector('[data-jaud="cliente"]');
    if (ref && ref.parentNode) { if (ref.nextSibling !== b) ref.parentNode.insertBefore(b, ref.nextSibling); return; }
    if (b.parentNode) return;
    var cont = aside.querySelector('nav') || aside, segs = cont.querySelectorAll('.seg-c');
    (segs.length ? segs[segs.length - 1] : cont).appendChild(b);
  }
  function injectBtn() {
    var aside = document.getElementById(CFG.navCliente); if (!aside) return;
    var ex = aside.querySelector('[data-jcb="cliente"]');
    if (ex && ex.classList.contains('nav-a')) { placeBtn(ex, aside); return; }
    if (ex) ex.remove();
    var b = document.createElement('a');
    b.className = 'nav-a jcb-nav'; b.setAttribute('data-jcb', 'cliente'); b.setAttribute('data-s', 'cConciliacionFase3');
    b.innerHTML = '<i class="fas fa-scale-balanced"></i> Conciliación Inteligente';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); abrir(); });
    placeBtn(b, aside);
  }
  function syncNav() {
    var navC = document.getElementById(CFG.navCliente); if (!navC) return;
    var ex = navC.querySelector('[data-jcb="cliente"]');
    if (clienteAbierto()) injectBtn(); else if (ex) ex.remove();
  }

  /* ===================== ESTADO / RENDER ===================== */
  function nuevoEstado(cli) {
    var ruc = String(cli.ruc).trim(), pref = storeLoad(ruc), accs = cuentasBanco(cli), idx = 0;
    if (pref.acc) accs.forEach(function (a, i) { if (lc(a.nom) === lc(pref.acc)) idx = i; });
    return { ruc: ruc, accs: accs, accIdx: idx, ventana: pref.ventana != null ? pref.ventana : CFG.ventanaDias, rows: null, hdr: 0, map: {}, bank: [], contra: {}, sel: {}, saldoManual: null, corte: '', res: null, fileName: '', sep: '' };
  }
  function abrir() {
    if (!clienteAbierto()) return;
    var cli = getCli();
    injectCss(); var sec = ensureSec(); showSec();
    if (!cli) { sec.innerHTML = '<div class="jcb"><h2>Conciliación Bancaria Inteligente</h2><div class="jcb-w">No se pudo identificar el cliente activo. Seleccione un cliente y vuelva a abrir el módulo.</div></div>'; return; }
    if (!S || S.ruc !== String(cli.ruc).trim()) S = nuevoEstado(cli);
    render();
  }
  function saldoBanco() { return S.saldoManual != null ? S.saldoManual : S.saldoAuto; }
  function kcard(t, v, n, sub) { return '<div class="jcb-k ' + n + '"><span>' + esc(t) + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function cuadre() {
    var R = S.res, sb = saldoBanco(); if (!R || sb == null) return null;
    var A = sb + R.transNet, B = R.saldoLibros + R.unbNet; return { sb: sb, A: A, B: B, dif: A - B };
  }

  function tabImportar() {
    var h = '<div class="jcb-f"><div><label>Cuenta contable bancaria</label><select data-f="acc">' + S.accs.map(function (a, i) { return '<option value="' + i + '"' + (i === S.accIdx ? ' selected' : '') + '>' + esc((a.cod ? a.cod + ' · ' : '') + a.nom) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Período (Mes/Año)</label><input type="month" data-f="periodo" value="' + (S.periodo || '') + '"></div>' +
      '<div><label>Historial</label><button type="button" onclick="window.JV_CONC&&window.JV_CONC.historial()">Conciliaciones anteriores</button></div>' +
      '<div><label>Ventana de fechas (± días)</label><input type="number" min="0" max="30" data-f="ventana" value="' + S.ventana + '"></div>' +
      '<div><label>Banco / formato</label><select data-f="banco"><option>Pichincha</option><option>Guayaquil</option><option>Produbanco</option><option>Pacífico</option><option>Internacional</option><option>Cooperativa</option><option>Otro</option></select></div>' +
      '<div><label>Extracto (PDF / CSV / XLSX)</label><input type="file" id="jcbFile" accept=".pdf,.csv,.txt,.xlsx,.xls,.xlsm"></div></div>';
    if (!S.rows) return h + '<div class="jcb-w">Cargue el extracto bancario. Se detecta automáticamente el separador (; , tab |), la fila de encabezados y las columnas. Podrá ajustar el mapeo manualmente.</div>';
    var hdr = S.rows[S.hdr] || [], opts = function (sel) { return '<option value="">— ninguna —</option>' + hdr.map(function (x, i) { return '<option value="' + i + '"' + (sel === i ? ' selected' : '') + '>' + (i + 1) + ' · ' + esc(String(x || 'Col ' + (i + 1)).slice(0, 28)) + '</option>'; }).join(''); };
    h += '<h3>Mapeo de columnas · ' + esc(S.fileName) + ' (' + esc(S.sep) + ')</h3><div class="jcb-f"><div><label>Fila de encabezados</label><input type="number" min="1" data-f="hdr" value="' + (S.hdr + 1) + '"></div>' +
      CAMPOS.map(function (k) { return '<div><label>' + k[1] + '</label><select data-f="map" data-k="' + k[0] + '">' + opts(S.map[k[0]]) + '</select></div>'; }).join('') + '</div>';
    var sb = saldoBanco();
    h += '<div class="jcb-f"><div><label>Fecha de corte</label><input type="date" data-f="corte" value="' + esc(S.corte) + '"></div><div><label>Saldo final según banco (editable)</label><input type="number" step="0.01" data-f="saldoBanco" value="' + (sb == null ? '' : d2(sb).toFixed(2)) + '"></div></div>';
    h += '<p class="sub">Movimientos leídos: ' + S.bank.length + ' · filas omitidas (sin fecha/monto): ' + S.skipped + (S.fMin ? ' · período ' + fmtF(S.fMin) + ' a ' + fmtF(S.fMax) : '') + '</p>';
    h += '<div style="overflow-x:auto"><table><tr><th>Fila</th><th>Fecha</th><th>Documento</th><th>Concepto</th><th class="r">Débito</th><th class="r">Crédito</th><th class="r">Saldo</th></tr>' +
      S.bank.slice(0, 8).map(function (b) { return '<tr><td>' + b.fila + '</td><td>' + fmtF(b.fecha) + '</td><td>' + esc(b.doc) + '</td><td>' + esc(b.concepto) + '</td><td class="r">' + (b.cents < 0 ? m(-b.cents) : '') + '</td><td class="r">' + (b.cents > 0 ? m(b.cents) : '') + '</td><td class="r">' + (b.saldo == null ? '' : m(b.saldo)) + '</td></tr>'; }).join('') + '</table></div>';
    if (!S.bank.length) h += '<div class="jcb-w">No se detectaron movimientos: revise fila de encabezados y columnas de fecha / débito / crédito.</div>';
    return h;
  }
  function tabConciliados() {
    var R = S.res; if (!R) return '<div class="jcb-w">Importe un extracto primero.</div>';
    var tot = R.pares.reduce(function (s, p) { return s + p.b.cents; }, 0);
    return '<h3>Conciliados exactos (' + R.pares.length + ')</h3><div style="overflow-x:auto"><table><tr><th>Fecha banco</th><th>Doc.</th><th>Concepto banco</th><th class="r">Monto</th><th>Fecha libros</th><th>Asiento / glosa</th><th class="r">Δ días</th><th>Criterio</th></tr>' +
      R.pares.map(function (p) { return '<tr><td>' + fmtF(p.b.fecha) + '</td><td>' + esc(p.b.doc) + '</td><td>' + esc(p.b.concepto) + '</td><td class="r">' + m(p.b.cents) + '</td><td>' + fmtF(p.l.fecha) + '</td><td>' + esc((p.l.id != null ? '#' + p.l.id + ' · ' : '') + p.l.glosa) + '</td><td class="r">' + p.dias + '</td><td>' + esc(p.how) + '</td></tr>'; }).join('') +
      '<tr class="jcb-tot"><td colspan="3">Neto conciliado</td><td class="r">' + m(tot) + '</td><td colspan="4"></td></tr></table></div>';
  }
  function tabTransito() {
    var R = S.res; if (!R) return '<div class="jcb-w">Importe un extracto primero.</div>';
    var ini = S.fMin ? function (l) { return dayDiff(l.fecha, S.fMin) < -CFG.ventanaDias ? ' <i>(anterior al período)</i>' : ''; } : function () { return ''; };
    return '<h3>Partidas en tránsito (' + R.transito.length + ') · registradas en libros, aún no en el banco</h3><div style="overflow-x:auto"><table><tr><th>Fecha</th><th>Asiento</th><th>Glosa</th><th class="r">Depósitos en tránsito</th><th class="r">Cheques/pagos en tránsito</th></tr>' +
      R.transito.map(function (l) { return '<tr><td>' + fmtF(l.fecha) + '</td><td>' + esc(l.id != null ? '#' + l.id : '') + '</td><td>' + esc(l.glosa) + ini(l) + '</td><td class="r">' + (l.cents > 0 ? m(l.cents) : '') + '</td><td class="r">' + (l.cents < 0 ? m(-l.cents) : '') + '</td></tr>'; }).join('') +
      '<tr class="jcb-tot"><td colspan="3">Efecto neto sobre saldo banco</td><td class="r" colspan="2">' + m(R.transNet) + '</td></tr></table></div>' +
      (R.posteriores ? '<p class="sub">' + R.posteriores + ' movimiento(s) de libros posteriores a la fecha de corte no se consideran.</p>' : '');
  }
  function tabNoCont() {
    var R = S.res; if (!R) return '<div class="jcb-w">Importe un extracto primero.</div>';
    var dl = '<datalist id="jcbAcc">' + arr((getCli() || {}).contData && getCli().contData.catalogo).map(function (x) { return '<option value="' + esc(first(x, ['nom', 'nombre', 'cuenta']) || '') + '">'; }).join('') + '</datalist>';
    var h = dl + '<h3>Partidas bancarias no contabilizadas (' + R.unb.length + ')</h3><p class="sub">Seleccione las partidas y confirme la cuenta contrapartida; el asiento se registra cuadrado con respaldo del extracto.</p>' +
      '<button class="jcb-btn s" data-a="selall">Seleccionar / quitar todo</button><button class="jcb-btn g" data-a="gen">Generar asientos de ajuste</button>' +
      '<div style="overflow-x:auto"><table><tr><th></th><th>Fecha</th><th>Doc.</th><th>Concepto</th><th class="r">Débito</th><th class="r">Crédito</th><th>Cuenta contrapartida</th></tr>' +
      R.unb.map(function (b, i) { return '<tr><td><input type="checkbox" data-f="sel" data-i="' + i + '"' + (S.sel[b.key] ? ' checked' : '') + '></td><td>' + fmtF(b.fecha) + '</td><td>' + esc(b.doc) + '</td><td>' + esc(b.concepto) + '</td><td class="r">' + (b.cents < 0 ? m(-b.cents) : '') + '</td><td class="r">' + (b.cents > 0 ? m(b.cents) : '') + '</td><td><input list="jcbAcc" data-f="contra" data-i="' + i + '" value="' + esc(S.contra[b.key] || '') + '"></td></tr>'; }).join('') +
      '<tr class="jcb-tot"><td colspan="4">Efecto neto sobre libros</td><td class="r" colspan="3">' + m(R.unbNet) + '</td></tr></table></div>';
    return h;
  }
  function tabSaldo() {
    var R = S.res, q = cuadre(); if (!R) return '<div class="jcb-w">Importe un extracto primero.</div>';
    if (!q) return '<div class="jcb-w">Indique el saldo final según banco en la pestaña «Importar» (el extracto no trae columna de saldo).</div>';
    var ok = q.dif === 0;
    return '<div class="jcb-grid">' + kcard('Saldo conciliado (banco)', m(q.A), ok ? 'ok' : 'warn', 'Banco ± tránsito') + kcard('Saldo conciliado (libros)', m(q.B), ok ? 'ok' : 'warn', 'Libros ± ajustes') + kcard('Diferencia', m(q.dif), ok ? 'ok' : 'crit', ok ? 'Conciliado' : 'Sin explicar') + '</div>' +
      '<h3>Saldo conciliado al ' + fmtF(S.corte) + ' · ' + esc(R.acc.nom) + '</h3><table>' +
      '<tr><td>Saldo según banco (extracto)</td><td class="r">' + m(q.sb) + '</td></tr>' +
      '<tr><td>(+) Depósitos en tránsito</td><td class="r">' + m(R.transito.reduce(function (s, l) { return s + (l.cents > 0 ? l.cents : 0); }, 0)) + '</td></tr>' +
      '<tr><td>(−) Cheques / pagos en tránsito</td><td class="r">' + m(R.transito.reduce(function (s, l) { return s + (l.cents < 0 ? l.cents : 0); }, 0)) + '</td></tr>' +
      '<tr class="jcb-tot"><td>Saldo conciliado (lado banco)</td><td class="r">' + m(q.A) + '</td></tr>' +
      '<tr><td>Saldo según libros (ERP)</td><td class="r">' + m(R.saldoLibros) + '</td></tr>' +
      '<tr><td>(+) Créditos bancarios no contabilizados</td><td class="r">' + m(R.unb.reduce(function (s, b) { return s + (b.cents > 0 ? b.cents : 0); }, 0)) + '</td></tr>' +
      '<tr><td>(−) Débitos bancarios no contabilizados</td><td class="r">' + m(R.unb.reduce(function (s, b) { return s + (b.cents < 0 ? b.cents : 0); }, 0)) + '</td></tr>' +
      '<tr class="jcb-tot"><td>Saldo conciliado (lado libros)</td><td class="r">' + m(q.B) + '</td></tr>' +
      '<tr class="jcb-tot"><td>Diferencia</td><td class="r">' + m(q.dif) + '</td></tr></table>' +
      (ok ? '' : '<div class="jcb-w">Diferencia no explicada: revise saldo inicial, partidas anteriores al período, fecha de corte o mapeo de columnas.</div>') +
      '<button class="jcb-btn" data-a="pdf">Exportar Acta PDF</button>';
  }
  function render() {
    var cli = getCli(), sec = document.getElementById(CFG.secId); if (!cli || !sec) return;
    if (!S || S.ruc !== String(cli.ruc).trim()) S = nuevoEstado(cli);
    var body = [tabImportar, tabConciliados, tabTransito, tabNoCont, tabSaldo][tab]();
    var R = S.res, kp = '';
    if (R) kp = '<div class="jcb-grid">' + kcard('Conciliados', R.pares.length, 'ok', m(R.pares.reduce(function (s, p) { return s + p.b.cents; }, 0))) + kcard('En tránsito', R.transito.length, R.transito.length ? 'warn' : 'ok', m(R.transNet)) +
      kcard('No contabilizados', R.unb.length, R.unb.length ? 'crit' : 'ok', m(R.unbNet)) + kcard('Movimientos banco', S.bank.length, '', 'Libros: ' + R.nLibros) + '</div>';
    sec.innerHTML = '<div class="jcb"><h2>Conciliación Bancaria Inteligente</h2><div class="sub">' + esc(cli.nombre || cli.razonSocial || '') + ' · RUC ' + esc(S.ruc) + ' · cifras en USD</div>' + kp +
      '<div class="jcb-tabs">' + TABS.map(function (t, i) { return '<button class="jcb-tab' + (i === tab ? ' on' : '') + '" data-a="tab" data-i="' + i + '">' + t + '</button>'; }).join('') + '</div>' + body + '</div>';
  }
  function remap() { if (!S.rows) return; S.hdr = Math.max(0, Math.min(S.hdr, S.rows.length - 1)); buildBank(); calcular(); render(); }
  function bind(sec) {
    sec.addEventListener('click', function (e) {
      var t = e.target.closest('[data-a]'); if (!t || !S) return; var a = t.getAttribute('data-a');
      if (a === 'tab') { tab = +t.getAttribute('data-i'); render(); }
      else if (a === 'selall') { var all = S.res.unb.every(function (b) { return S.sel[b.key]; }); S.res.unb.forEach(function (b) { S.sel[b.key] = !all; }); render(); }
      else if (a === 'gen') generarAsientos();
      else if (a === 'pdf') exportPDF();
    });
    sec.addEventListener('change', function (e) {
      var t = e.target, f = t.getAttribute && t.getAttribute('data-f'); if (!S) return;
      if (t.id === 'jcbFile') { if (t.files && t.files[0]) importFile(t.files[0]); return; }
      if (!f) return;
      if (f === 'acc') { S.accIdx = +t.value; var p = storeLoad(S.ruc); p.acc = S.accs[S.accIdx].nom; storeSave(S.ruc, p); calcular(); render(); }
      else if (f === 'ventana') { S.ventana = Math.max(0, Math.min(30, Math.round(num(t.value)))); var p2 = storeLoad(S.ruc); p2.ventana = S.ventana; storeSave(S.ruc, p2); calcular(); render(); }
      else if (f === 'hdr') { S.hdr = Math.max(0, Math.round(num(t.value)) - 1); if (S.rows) S.map = autoMap(S.rows[S.hdr] || []); remap(); }
      else if (f === 'map') { S.map[t.getAttribute('data-k')] = t.value === '' ? null : +t.value; remap(); }
      else if (f === 'corte') { S.periodo = ''; S.corte = t.value; calcular(); render(); }
      else if (f === 'periodo') { S.periodo = t.value; if (t.value) { var pm = t.value.split('-'); S.corte = t.value + '-' + new Date(Date.UTC(+pm[0], +pm[1], 0)).getUTCDate(); } calcular(); render(); }
      else if (f === 'saldoBanco') { S.saldoManual = t.value === '' ? null : c(t.value); calcular(); render(); }
      else if (f === 'sel') { var b = S.res.unb[+t.getAttribute('data-i')]; if (b) S.sel[b.key] = t.checked; }
      else if (f === 'contra') { var b2 = S.res.unb[+t.getAttribute('data-i')]; if (b2) S.contra[b2.key] = t.value; }
    });
  }

  /* ===================== PDF (jsPDF + autoTable, igual que fase3-bi-fiscal.js) ===================== */
  function exportPDF() {
    var cli = getCli(); if (!cli || !S || !S.res || S.ruc !== String(cli.ruc).trim()) return;
    if (!window.jspdf || !window.jspdf.jsPDF) { alert('jsPDF no está disponible.'); return; }
    var q = cuadre(); if (!q) { alert('Indique el saldo según banco antes de exportar.'); return; }
    var R = S.res, doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' }), y = 40, W = doc.internal.pageSize.getWidth();
    function at(head, body, opt) { if (!doc.autoTable) return; doc.autoTable(Object.assign({ startY: y, head: [head], body: body, styles: { fontSize: 8 }, headStyles: { fillColor: [30, 58, 95] }, margin: { left: 40, right: 40 } }, opt || {})); y = doc.lastAutoTable.finalY + 14; }
    function ttl(t) { if (y > 740) { doc.addPage(); y = 40; } doc.setFontSize(11); doc.setFont(undefined, 'bold'); doc.text(t, 40, y); y += 8; }
    doc.setFontSize(15); doc.setFont(undefined, 'bold'); doc.text('Acta de Conciliación Bancaria', 40, y); y += 16;
    doc.setFontSize(9); doc.setFont(undefined, 'normal');
    doc.text((cli.nombre || cli.razonSocial || '') + ' · RUC ' + S.ruc, 40, y); y += 12;
    doc.text('Cuenta: ' + R.acc.nom + (R.acc.cod ? ' (' + R.acc.cod + ')' : '') + ' · Corte: ' + fmtF(S.corte) + ' · Extracto: ' + (S.fileName || 'n/d'), 40, y); y += 12;
    doc.text('Generado: ' + new Date().toLocaleString('es-EC') + ' · Cifras en USD', 40, y); y += 14;
    ttl('1. Saldo conciliado');
    at(['Concepto', 'USD'], [['Saldo según banco', m(q.sb)], ['(+) Depósitos en tránsito', m(R.transito.reduce(function (s, l) { return s + (l.cents > 0 ? l.cents : 0); }, 0))], ['(−) Pagos / cheques en tránsito', m(R.transito.reduce(function (s, l) { return s + (l.cents < 0 ? l.cents : 0); }, 0))], ['Saldo conciliado (banco)', m(q.A)],
      ['Saldo según libros', m(R.saldoLibros)], ['(+/−) Partidas bancarias no contabilizadas', m(R.unbNet)], ['Saldo conciliado (libros)', m(q.B)], ['Diferencia', m(q.dif)]]);
    ttl('2. Conciliados exactos (' + R.pares.length + ')');
    at(['Fecha banco', 'Doc.', 'Concepto', 'Monto', 'Fecha libros', 'Criterio'], R.pares.map(function (p) { return [fmtF(p.b.fecha), p.b.doc, p.b.concepto, m(p.b.cents), fmtF(p.l.fecha), p.how]; }));
    ttl('3. Partidas en tránsito (' + R.transito.length + ')');
    at(['Fecha', 'Asiento', 'Glosa', 'Monto'], R.transito.map(function (l) { return [fmtF(l.fecha), l.id != null ? '#' + l.id : '', l.glosa, m(l.cents)]; }));
    ttl('4. Partidas bancarias no contabilizadas (' + R.unb.length + ')');
    at(['Fecha', 'Doc.', 'Concepto', 'Monto', 'Contrapartida sugerida'], R.unb.map(function (b) { return [fmtF(b.fecha), b.doc, b.concepto, m(b.cents), S.contra[b.key] || '']; }));
    if (y > 700) { doc.addPage(); y = 40; } y += 40;
    doc.line(60, y, 240, y); doc.line(W - 240, y, W - 60, y); doc.setFontSize(8); doc.text('Elaborado por', 120, y + 10); doc.text('Revisado / Aprobado', W - 200, y + 10);
    doc.save('Acta-Conciliacion_' + S.ruc + '_' + (S.corte || 'sin-fecha') + '.pdf');
    archivarExtracto();
  }

  /* ===================== CICLO / TIEMPO REAL ===================== */
  function firmaDatos(cli) { var cd = cli.contData || {}, a = arr(cd.asientos), l = a[a.length - 1]; return String(cli.ruc) + '|' + a.length + '|' + (l && (l.id || l.fecha) || ''); }
  function tick() {
    try {
      syncNav();
      var cli = getCli(), ruc = cli ? String(cli.ruc).trim() : null, sec = document.getElementById(CFG.secId);
      if (ruc !== lastRuc) { lastRuc = ruc; S = null; lastSig = ''; tab = 0; if (sec) sec.innerHTML = ''; }   // cambio de cliente: purga total
      if (cli && sec && sec.classList.contains('on') && S && S.rows) {
        var sig = firmaDatos(cli);
        if (sig !== lastSig) { lastSig = sig; var act = document.activeElement; if (!(act && sec.contains(act) && (act.tagName === 'INPUT' || act.tagName === 'SELECT'))) { calcular(); render(); } }
      }
    } catch (e) { try { console.error('[Conciliación]', e); } catch (_) {} }
  }
  function init() {
    injectCss(); tick(); setInterval(tick, CFG.pollMs);
    var obs = new MutationObserver(function () { syncNav(); });
    var n = document.getElementById(CFG.navCliente); if (n) obs.observe(n, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.JAVTEFA_CONCILIACION = { abrir: abrir, exportarPDF: exportPDF, parseCSV: function (t) { S = S || { }; return parseCSV(t); }, pnum: pnum, pdate: pdate };
})();
