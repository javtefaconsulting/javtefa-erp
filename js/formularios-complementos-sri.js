/* js/formularios-complementos-sri.js · JAVTEFA ERP (Ecuador)
   Módulo complementario. Cargar DESPUÉS de formularios-oficiales-sri.js. No modifica ningún archivo existente.
   1) Paleta corporativa JAVTEFA ERP en #sec-cFormCentro: Azul Marino #0F294A, Dorado #D4AF37 / #FEF3C7, casilleros #E8F0FE.
   2) Validación RUC (3er dígito): < 6 = Persona Natural (F102) · 6 o 9 = Sociedad (F101). Selección automática + aviso.
   3) Vistas oficiales para F106, ISD-CPT, ATS (XML AT-MMAAAA.xml) y AGP (XML GP-AAAA.xml), con PDF.
   Datos propios: activeCli.contData.sriCompl (aislado por RUC). Lectura de contData.formSRI (ISD/CPT) y,
   solo para ISD-CPT y cargas familiares, escritura puntual en ese mismo registro para mantener coherencia con F102.
   NOTA: la estructura XML sigue la ficha técnica conocida del ATS y la especificación del proyecto para el AGP;
   valide los archivos con el validador/esquema vigente del SRI antes de cargarlos. */
(function () {
  'use strict';
  var SECID = 'sec-cFormCentro', NAVY = '#0F294A', ORO = '#D4AF37', CREMA = '#FEF3C7', CAS = '#E8F0FE';
  var ANIOS = [2024, 2025, 2026, 2027], sec = null, wasOn = false, lastRuc = '';
  var ST = { per: null, anio: null, tab: 'resumen', auto: {} };
  var MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var CFB_MULT = [7, 9, 11, 14, 17, 20];
  var RUBROS = [
    { c: '776', n: 'Vivienda', tag: 'vivienda', re: /vivienda|arriendo|alquiler|hipotec|predial|inmueble/, k: 0.325 },
    { c: '773', n: 'Educación, Arte y Cultura', tag: 'educacionArteCultura', re: /educ|escolar|colegio|universid|matricula|pension|curso|libro|arte|cultura/, k: 0.325 },
    { c: '774', n: 'Salud', tag: 'salud', re: /salud|medic|farmac|hospital|clinic|dental|odonto|prepagada/, k: 1.3 },
    { c: '777', n: 'Vestimenta', tag: 'vestimenta', re: /vest|ropa|calzado|prenda/, k: 0.325 },
    { c: '775', n: 'Alimentación', tag: 'alimentacion', re: /aliment|supermerc|comida|restaur|viveres/, k: 0.325 },
    { c: '796', n: 'Turismo', tag: 'turismo', re: /turis|hotel|hospedaje|viaje|aerolinea|pasaje/, k: 0.325 }
  ];

  /* ---------- utilidades ---------- */
  function digitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function cent(x) { var n = parseFloat(x); return isFinite(n) ? Math.round((n + (n < 0 ? -Number.EPSILON : Number.EPSILON)) * 100) : 0; }
  function r2(x) { return cent(x) / 100; }
  function sum() { var t = 0; for (var i = 0; i < arguments.length; i++) t += cent(arguments[i]); return t / 100; }
  function ab(x) { return Math.abs(parseFloat(x) || 0); }
  function fm(x) { return r2(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function n2(x) { return r2(x).toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function xe(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; }); }
  function say(m, er) { try { toast(m, er); } catch (e) { console.log(m); } }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function iso(f) { var m = String(f || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : String(f || '').slice(0, 10); }
  function fd(f) { var a = iso(f); return a.length >= 10 ? a.slice(8, 10) + '/' + a.slice(5, 7) + '/' + a.slice(0, 4) : a; }
  function anio(f) { return +String(iso(f)).slice(0, 4) || 0; }
  function enP(f, p) { return !p || iso(f).indexOf(p) === 0; }
  function sumaAnios(f, n) { var a = iso(f); return (+a.slice(0, 4) + n) + a.slice(4); }
  function pad(s, n) { s = String(s); while (s.length < n) s = '0' + s; return s.slice(-n); }
  function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function save() { try { if (typeof sv === 'function') sv(); } catch (e) { console.warn(e); } }
  function getCli() {
    if (typeof window.getCli === 'function') return window.getCli();
    return (typeof activeCli !== 'undefined' && activeCli) ? activeCli : null;
  }
  function idCli(c) { return digitos(c && (c.ruc || c.ident)); }
  function esRuc(id, c) { var m = idCli(c); id = digitos(id); if (m.length === 10) m += '001'; return m.length === 13 && id === m; }
  function claveDe(x) { return digitos(x.claveAcceso || x.clave || x.autorizacion || x.nroAuth || x.claveAut); }
  function provId(x) { return digitos(x.rucProv || x.idProv || x.rucProveedor || x.rucEmisor || x.idEmisor || x.ruc || x.identificacion); }
  function numPartes(n) {
    var m = String(n || '').match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,9})/);
    if (m) return [pad(m[1], 3), pad(m[2], 3), pad(m[3], 9)];
    var dg = digitos(n); if (dg.length >= 15) return [dg.slice(0, 3), dg.slice(3, 6), dg.slice(6, 15)];
    return ['001', '001', pad(dg || '0', 9)];
  }
  function t2(x) { x = digitos(x); return x.length === 1 ? '0' + x : (x || '01'); }
  function datos(c) {
    if (typeof ensure === 'function') ensure(c);
    var d = c.contData = c.contData || {};
    ['compSRI', 'compras', 'ventas', 'asientos', 'catalogo'].forEach(function (k) { d[k] = d[k] || []; });
    return d;
  }
  function store(c) {
    var d = datos(c), ruc = idCli(c); if (!ruc) return null;
    var s = d.sriCompl; if (!s) s = d.sriCompl = { ruc: ruc };
    if (s.ruc && s.ruc !== ruc) return null;
    s.ruc = ruc; s.f106 = s.f106 || {}; s.agp = s.agp || {};
    return s;
  }
  function legacy(c) { var f = c && c.contData && c.contData.formSRI; return (f && f.ruc === idCli(c)) ? f : null; }
  function PARAMS() { return (window.JV_FORMULARIOS_SRI && window.JV_FORMULARIOS_SRI.parametros) || null; }
  var JSON_SRI = null;
  fetch(window.JAVTEFA_PARAMS_URL || 'parametros_sri.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { JSON_SRI = j.tributario_sri || null; })
    .catch(function (e) { console.warn('parametros_sri.json no cargó; se usan valores de respaldo', e); });
  window.addEventListener('jv:anio-fiscal', function (ev) {
    var y = +(ev && ev.detail && ev.detail.anio);
    if (ANIOS.indexOf(y) >= 0) ST.anio = y;
  });
  function cfbDe(y) {
    var c = JSON_SRI && JSON_SRI.gastos_personales && JSON_SRI.gastos_personales.canasta_por_ejercicio;
    if (c && c[y] > 0) return c[y];
    if (y >= 2027) (window.JV_AVISO_CFB && window.JV_AVISO_CFB(y), console.warn)('Canasta ' + y + ' sin cargar en parametros_sri.json: valor provisional');
    var P = PARAMS(); return (P && P.cfb && P.cfb[y]) || { 2024: 800, 2025: 798.31, 2026: 821.80, 2027: 821.80 }[y] || 821.80; }
  function fbDe(y) {
    var R = JSON_SRI && JSON_SRI.impuesto_renta_personas_naturales;
    if (R && R[y] && R[y].activo !== false && R[y].base_exenta_anual_usd > 0) return R[y].base_exenta_anual_usd;
    var P = PARAMS(), T = P && P.tablas, best = 0, fb = { 2024: 11722, 2025: 12081, 2026: 12208, 2027: 12452 };
    if (T) { Object.keys(T).forEach(function (k) { if (+k <= y && +k > best) best = +k; }); if (best && T[best] && T[best][0]) return T[best][0][0]; }
    return fb[y] || fb[2026];
  }
  function rebajaPct() { var P = PARAMS(); return (P && P.rebaja > 0 && P.rebaja <= 1) ? P.rebaja : 0.18; }
  function perDef() {
    if (ST.per) return ST.per;
    var e = sec && sec.querySelector('[data-per]');
    ST.per = (e && /^\d{4}-\d{2}$/.test(e.value)) ? e.value : new Date().toISOString().slice(0, 7); return ST.per;
  }
  function anioDef() {
    if (ST.anio) return ST.anio;
    var e = sec && sec.querySelector('[data-anio]'), y = e ? +e.value : 0;
    if (ANIOS.indexOf(y) < 0) y = Math.min(2027, Math.max(2024, new Date().getFullYear()));
    ST.anio = y; return y;
  }

  /* ---------- 1) paleta corporativa ---------- */
  function css() {
    if (document.getElementById('jvc-css')) return;
    var S = '#' + SECID, st = document.createElement('style'); st.id = 'jvc-css';
    st.textContent =
      S + ' h3[style]{color:' + NAVY + '!important}' + S + ' summary{color:' + NAVY + '!important}' +
      S + ' thead th{background:' + NAVY + ';color:#fff}' +
      S + ' .of-h th{background:' + NAVY + '!important;color:#fff!important}' +
      S + ' .of-ch th{background:' + CAS + '!important;color:' + NAVY + '!important}' +
      S + ' .of-c{background:' + CAS + '!important;color:' + NAVY + '!important;border-color:' + ORO + '!important}' +
      S + ' .of-t th,' + S + ' .of-t td{border-color:' + ORO + '!important}' +
      S + ' .of-sub td{background:#FFFBEB!important;color:' + NAVY + '!important}' +
      S + ' .of-g td{background:' + CREMA + '!important;color:' + NAVY + '!important;border-color:' + ORO + '!important}' +
      S + ' .of-g td.of-c{background:' + CAS + '!important}' +
      S + ' .of-btn,' + S + ' .btn-primary{background:' + NAVY + '!important;border-color:' + NAVY + '!important;color:#fff!important}' +
      S + ' .of-btn.sec{background:#fff!important;color:' + NAVY + '!important;border-color:' + ORO + '!important}' +
      S + ' .of-bar,' + S + ' .of-box{border-color:' + ORO + '!important;background:#FFFBEB!important;color:' + NAVY + '}' +
      S + ' .of-warn{background:' + CREMA + '!important}' + S + ' .of-sim{background:#fee2e2!important;border-color:#dc2626!important;color:#7f1d1d!important}' +
      S + ' .of-in{border-color:' + ORO + '!important;background:' + CREMA + '!important}' + S + ' .of-in.of-ov{border-color:#dc2626!important;background:#fee2e2!important}' +
      /* vistas propias */
      S + ' .jvc-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 10px;padding:8px 10px;border:1px solid ' + ORO + ';border-radius:8px;background:#FFFBEB;color:' + NAVY + ';font-size:12px}' +
      S + ' .jvc-btn{background:' + NAVY + ';color:#fff;border:1px solid ' + NAVY + ';border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;font-size:12px}' +
      S + ' .jvc-btn.sec{background:#fff;color:' + NAVY + ';border-color:' + ORO + '}' + S + ' .jvc-btn.on{background:' + ORO + ';color:' + NAVY + ';border-color:' + ORO + '}' +
      S + ' .jvc-t{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0;background:#fff;color:#0f172a}' +
      S + ' .jvc-t th,' + S + ' .jvc-t td{border:1px solid ' + ORO + ';padding:3px 6px;vertical-align:middle}' +
      S + ' .jvc-h th{background:' + NAVY + ';color:#fff;text-align:left;font-size:12.5px;padding:6px 8px}' +
      S + ' .jvc-ch th{background:' + CAS + ';color:' + NAVY + ';font-size:11px;text-align:center}' +
      S + ' .jvc-c{background:' + CAS + ';color:' + NAVY + ';font-weight:700;text-align:center}' + S + ' .jvc-n{text-align:right;white-space:nowrap}' +
      S + ' .jvc-g td{background:' + CREMA + ';color:' + NAVY + ';font-weight:700}' + S + ' .jvc-g td.jvc-c{background:' + CAS + '}' +
      S + ' .jvc-in{border:1px solid ' + ORO + ';background:' + CREMA + ';color:#0f172a;border-radius:4px;padding:2px 4px;font-size:12px}' +
      S + ' input.jvc-in[type=number]{width:118px;text-align:right}' + S + ' input.jvc-t2{width:78px;text-align:center}' +
      S + ' .jvc-box{background:#FFFBEB;border:1px solid ' + ORO + ';color:' + NAVY + ';border-radius:8px;padding:8px 10px;margin:8px 0;font-size:12px}' +
      S + ' .jvc-warn{background:#fee2e2;border-color:#dc2626;color:#7f1d1d;font-weight:700}' +
      S + ' .jvc-nota{font-size:11px;color:#475569;margin:6px 0}';
    document.head.appendChild(st);
  }
  /* El PDF de F104/F103/F102/F101 (módulo oficial) se dibuja con jsPDF: se remapean sus colores a la paleta corporativa. */
  function parchePdf() {
    try {
      var J = window.jspdf && window.jspdf.jsPDF; if (!J || J.__jvc) return;
      var MAP = { '0,51,153': rgb(NAVY), '217,232,245': rgb(CAS), '249,199,74': rgb(CREMA), '150,170,200': rgb(ORO), '238,243,250': rgb('#FFFBEB') };
      var W = function (o) {
        var d = new J(o);
        ['setFillColor', 'setTextColor', 'setDrawColor'].forEach(function (m) {
          var f = d[m]; if (typeof f !== 'function') return;
          d[m] = function (a, b, c) { if (arguments.length === 3) { var k = MAP[a + ',' + b + ',' + c]; if (k) return f.call(d, k[0], k[1], k[2]); } return f.apply(d, arguments); };
        });
        return d;
      };
      W.API = J.API; W.version = J.version; W.__jvc = 1; window.jspdf.jsPDF = W;
    } catch (e) { console.warn(e); }
  }

  /* ---------- 2) validación RUC ---------- */
  function tipoRuc(c) {
    var id = idCli(c); if (id.length < 10) return { t: '?', d: null };
    var d3 = +id.charAt(2);
    if (d3 < 6) return { t: 'PN', d: d3 };
    if (d3 === 6 || d3 === 9) return { t: 'SO', d: d3 };
    return { t: '?', d: d3 };
  }
  function formSel() {
    var el = sec && sec.querySelector('[data-form]'); if (!el) return { code: '', el: null };
    var v = norm(el.value), t = (el.options && el.selectedIndex >= 0) ? norm(el.options[el.selectedIndex].text) : '', m;
    if ((m = v.match(/^f?(10[1-4])$/))) return { code: 'F' + m[1], el: el };
    function de(x) {
      if (/(^|[^0-9])106([^0-9]|$)|multiple de pagos/.test(x)) return 'F106';
      if (/isd|cpt/.test(x)) return 'ISD';
      if (/\bats\b|transaccional/.test(x)) return 'ATS';
      if (/\bagp\b|gastos personales/.test(x)) return 'AGP';
      return '';
    }
    var r = de(v); if (r) return { code: r, el: el };
    if ((m = t.match(/(^|[^0-9])(10[1-4])([^0-9]|$)/))) return { code: 'F' + m[2], el: el };
    return { code: de(t), el: el };
  }
  function setForm(code) {
    var fs = formSel(), el = fs.el; if (!el) return;
    var re = new RegExp('(^|[^0-9])' + code.replace('F', '') + '([^0-9]|$)');
    for (var i = 0; i < el.options.length; i++) {
      if (re.test(norm(el.options[i].value)) || re.test(norm(el.options[i].text))) {
        el.value = el.options[i].value; el.dispatchEvent(new Event('change', { bubbles: true })); return;
      }
    }
  }
  function entrada() {
    var c = getCli(); if (!c) return; var tr = tipoRuc(c), tgt = tr.t === 'PN' ? 'F102' : (tr.t === 'SO' ? 'F101' : ''); if (!tgt) return;
    var ruc = idCli(c), cur = formSel().code, first = !ST.auto[ruc]; ST.auto[ruc] = 1;
    if (cur === tgt) return;
    if (first || cur === 'F101' || cur === 'F102') setForm(tgt);
  }
  function aviso() {
    var body = sec.querySelector('[data-cuerpo]'), host = sec.querySelector('#jvc-aviso');
    if (!host && body && body.parentNode) { host = document.createElement('div'); host.id = 'jvc-aviso'; body.parentNode.insertBefore(host, body); }
    if (!host) return;
    var c = getCli(), f = formSel().code, h = '';
    if (c && (f === 'F101' || f === 'F102')) {
      var tr = tipoRuc(c), id = idCli(c);
      if (tr.t === 'PN' && f === 'F101') h = '<div class="jvc-box jvc-warn">ATENCIÓN: el RUC ' + esc(id) + ' (3.er dígito ' + tr.d + ') corresponde a PERSONA NATURAL; el F101 es para sociedades. Debe declarar con el F102. ' + btnH('Cambiar a F102', 'forzar', 'F102') + '</div>';
      else if (tr.t === 'SO' && f === 'F102') h = '<div class="jvc-box jvc-warn">ATENCIÓN: el RUC ' + esc(id) + ' (3.er dígito ' + tr.d + ') corresponde a SOCIEDAD; el F102 es para personas naturales. Debe declarar con el F101. ' + btnH('Cambiar a F101', 'forzar', 'F101') + '</div>';
      else if (tr.t === '?') h = '<div class="jvc-box">No se pudo determinar si el RUC es Persona Natural o Sociedad (verifique el RUC del cliente).</div>';
      else h = '<div class="jvc-box">RUC ' + esc(id) + ' · ' + (tr.t === 'PN' ? 'Persona Natural' : 'Sociedad') + ' ✓ formulario de renta correcto (' + f + ').</div>';
    }
    if (host.innerHTML !== h) host.innerHTML = h;
  }

  /* ---------- fuentes de datos ---------- */
  function retRecProp(c) {
    var d = datos(c), out = [], vistos = {};
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'R' || x.personal) return;
      var k = claveDe(x); if (k.length === 49) { if (vistos[k]) return; vistos[k] = 1; } else k = '';
      (x.ret || []).forEach(function (f, i) {
        var cod = String(f.codigo || '').trim(); if (!/^[126]$/.test(cod) || cent(f.valor) <= 0) return;
        out.push({ key: (k || ('N' + x.num)) + '-' + i, clave: k, num: x.num, fecha: iso(x.fecha), emisor: x.emisor, ruc: digitos(x.rucEmisor || x.idEmisor), codigo: cod, codRet: f.codRet, base: r2(f.base), pct: f.pct, valor: r2(f.valor) });
      });
    });
    return out;
  }
  function retRecAll(c) {
    var L = [];
    try { if (window.JV_FORMULARIOS && typeof window.JV_FORMULARIOS.retencionesRecibidas === 'function') L = window.JV_FORMULARIOS.retencionesRecibidas() || []; } catch (e) { console.warn(e); }
    if (!L.length) L = retRecProp(c);
    var vis = {}, out = [];
    L.forEach(function (r) { var k = r.key || (r.clave + '|' + r.codRet + '|' + r.valor); if (vis[k]) return; vis[k] = 1; out.push(r); });
    return out;
  }
  function retEmitMonto(d, per) {
    var R = { renta: 0, iva: 0 }, vE = {}, vC = {};
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'E' || !enP(x.fecha, per) || x.estado === 'ANULADA' || /Ya contabilizada/.test(x.nota || '')) return;
      var k = claveDe(x); if (k.length === 49) { if (vE[k]) return; vE[k] = 1; }
      (x.ret || []).forEach(function (f) { if (f.codigo === '1' && cent(f.valor) > 0) R.renta = sum(R.renta, f.valor); else if (f.codigo === '2') R.iva = sum(R.iva, f.valor); });
    });
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !enP(g.fecha, per)) return;
      var k = claveDe(g); if (k.length === 49) { if (vC[k]) return; vC[k] = 1; }
      R.iva = sum(R.iva, g.retIva || 0); if (cent(g.retRenta) > 0) R.renta = sum(R.renta, g.retRenta);
    });
    return R;
  }

  /* ---------- construcción de tablas (HTML + PDF desde el mismo modelo) ---------- */
  function blk(t, cols, rows, vacio) { return { t: t, cols: cols, rows: rows, vacio: vacio }; }
  function R_(cells, tot) { return { c: cells, tot: tot ? 1 : 0 }; }
  function ptxt(x) { return x == null ? '' : (x.raw != null ? String(x.txt == null ? '' : x.txt) : String(x)); }
  function tbl(b) {
    var n = b.cols.length, h = '<div style="overflow-x:auto"><table class="jvc-t"><thead><tr class="jvc-h"><th colspan="' + n + '">' + esc(b.t) + '</th></tr><tr class="jvc-ch">' +
      b.cols.map(function (k) { return '<th>' + esc(k.h) + '</th>'; }).join('') + '</tr></thead><tbody>';
    b.rows.forEach(function (r) {
      h += '<tr' + (r.tot ? ' class="jvc-g"' : '') + '>' + b.cols.map(function (k, i) {
        var x = r.c[i], cl = k.cas ? 'jvc-c' : (k.al === 'r' ? 'jvc-n' : '');
        return '<td class="' + cl + '">' + ((x && x.raw != null) ? x.raw : esc(x == null ? '' : x)) + '</td>';
      }).join('') + '</tr>';
    });
    if (!b.rows.length) h += '<tr><td colspan="' + n + '">' + esc(b.vacio || 'Sin registros.') + '</td></tr>';
    return h + '</tbody></table></div>';
  }
  function btnH(txt, act, v, sc, on) { return '<button type="button" class="jvc-btn' + (sc ? ' sec' : '') + (on ? ' on' : '') + '" data-jvc-btn="' + act + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + esc(txt) + '</button>'; }
  function selPer(per) { return '<label>Período: <input type="month" class="jvc-in" data-jvc="per" value="' + esc(per) + '"></label>'; }
  function selAnio(a) { return '<label>Año: <select class="jvc-in" data-jvc="anio">' + ANIOS.map(function (y) { return '<option value="' + y + '"' + (y === a ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>'; }
  function marco(f, titulo, bar, mid, blocks, nota) {
    return '<div data-jvc-root data-f="' + f + '"><h3 style="font-weight:700;color:' + NAVY + ';font-size:14px;margin:4px 0">' + esc(titulo) + '</h3><div class="jvc-bar">' + bar + '</div>' + (mid || '') +
      blocks.map(tbl).join('') + '<p class="jvc-nota">' + esc(nota || '') + '</p></div>';
  }

  /* ---------- PDF genérico (formato oficial JAVTEFA/SRI) ---------- */
  function pdfDoc(sp) {
    var J = window.jspdf && window.jspdf.jsPDF, nombre = sp.nombre;
    try {
      if (J) {
        var or = sp.or === 'l' ? 'landscape' : 'portrait', doc = new J({ unit: 'mm', format: 'a4', orientation: or });
        var PW = sp.or === 'l' ? 297 : 210, PH = sp.or === 'l' ? 210 : 297, M = 10, TW = PW - 2 * M, y = M;
        var navy = rgb(NAVY), oro = rgb(ORO), cre = rgb(CREMA), cas = rgb(CAS);
        doc.setLineWidth(0.15); doc.setDrawColor(oro[0], oro[1], oro[2]);
        var tl = doc.splitTextToSize(sp.titulo, TW - 6), hb = 5 + 4.6 * tl.length;
        doc.setFillColor(navy[0], navy[1], navy[2]); doc.rect(M, y, TW, hb, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
        tl.forEach(function (t, i) { doc.text(t, M + 3, y + 5.5 + i * 4.6); }); y += hb + 2;
        sp.cab.forEach(function (r) {
          doc.setFillColor(cas[0], cas[1], cas[2]); doc.rect(M, y, 58, 5.4, 'FD'); doc.setFillColor(255, 255, 255); doc.rect(M + 58, y, TW - 58, 5.4, 'FD');
          doc.setTextColor(navy[0], navy[1], navy[2]); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(String(r[0]), M + 2, y + 3.8);
          doc.setTextColor(20, 20, 20); doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(String(r[1]), TW - 62)[0] || '', M + 60, y + 3.8); y += 5.4;
        });
        y += 4;
        sp.bloques.forEach(function (b) {
          var tw = b.cols.reduce(function (s, k) { return s + (k.w || 1); }, 0), W = b.cols.map(function (k) { return TW * (k.w || 1) / tw; });
          function cabecera() {
            var st = doc.splitTextToSize(b.t, TW - 4), hh = 2 + 4 * st.length;
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setFillColor(navy[0], navy[1], navy[2]); doc.rect(M, y, TW, hh, 'F'); doc.setTextColor(255, 255, 255);
            st.forEach(function (t, i) { doc.text(t, M + 2, y + 4 + i * 4); }); y += hh;
            var x = M; doc.setFontSize(7); b.cols.forEach(function (k, i) {
              doc.setFillColor(cas[0], cas[1], cas[2]); doc.rect(x, y, W[i], 5, 'FD'); doc.setTextColor(navy[0], navy[1], navy[2]);
              doc.text(doc.splitTextToSize(k.h, W[i] - 1)[0] || '', x + W[i] / 2, y + 3.4, { align: 'center' }); x += W[i];
            }); y += 5;
          }
          if (y + 24 > PH - 14) { doc.addPage(); y = M; }
          cabecera();
          if (!b.rows.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(20, 20, 20); doc.rect(M, y, TW, 5.2); doc.text(b.vacio || 'Sin registros.', M + 2, y + 3.6); y += 5.2; }
          b.rows.forEach(function (r) {
            doc.setFont('helvetica', r.tot ? 'bold' : 'normal'); doc.setFontSize(7);
            var ls = b.cols.map(function (k, i) { return doc.splitTextToSize(ptxt(r.c[i]), W[i] - 2.5); }), nl = Math.max.apply(null, ls.map(function (a) { return a.length || 1; })), h = Math.max(5, nl * 3.2 + 1.8);
            if (y + h > PH - 14) { doc.addPage(); y = M; cabecera(); doc.setFont('helvetica', r.tot ? 'bold' : 'normal'); doc.setFontSize(7); }
            var x = M; b.cols.forEach(function (k, i) {
              if (k.cas) doc.setFillColor(cas[0], cas[1], cas[2]); else if (r.tot) doc.setFillColor(cre[0], cre[1], cre[2]); else doc.setFillColor(255, 255, 255);
              doc.rect(x, y, W[i], h, 'FD'); doc.setTextColor(k.cas ? navy[0] : 20, k.cas ? navy[1] : 20, k.cas ? navy[2] : 20);
              ls[i].forEach(function (t, j) { if (k.al === 'r') doc.text(t, x + W[i] - 1.3, y + 3.4 + j * 3.2, { align: 'right' }); else if (k.cas) doc.text(t, x + W[i] / 2, y + 3.4 + j * 3.2, { align: 'center' }); else doc.text(t, x + 1.3, y + 3.4 + j * 3.2); });
              x += W[i];
            }); y += h;
          });
          y += 4;
        });
        var np = doc.getNumberOfPages(), p;
        for (p = 1; p <= np; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(90, 90, 90); doc.text(sp.pie || 'JAVTEFA ERP · Documento de apoyo, valide contra el formulario/anexo SRI vigente.', M, PH - 6); doc.text('Pagina ' + p + '/' + np, PW - M, PH - 6, { align: 'right' }); }
        doc.save(nombre); return;
      }
    } catch (e) { console.warn(e); }
    var w = window.open('', '_blank'); if (!w) return say('Permita ventanas emergentes para generar el PDF', true);
    var cs = 'body{font-family:Arial,sans-serif;padding:16px;font-size:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}h2{background:' + NAVY + ';color:#fff;padding:8px;font-size:13px}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid ' + ORO + ';padding:3px 5px}th{background:' + NAVY + ';color:#fff;text-align:left}.c{background:' + CAS + ';color:' + NAVY + ';font-weight:700;text-align:center}.g td{background:' + CREMA + ';font-weight:700}';
    w.document.write('<html><head><meta charset="utf-8"><title>' + esc(nombre) + '</title><style>' + cs + '</style></head><body><h2>' + esc(sp.titulo) + '</h2><table>' +
      sp.cab.map(function (r) { return '<tr><td class="c" style="width:200px;text-align:left">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>' +
      sp.bloques.map(function (b) {
        return '<table><tr><th colspan="' + b.cols.length + '">' + esc(b.t) + '</th></tr><tr>' + b.cols.map(function (k) { return '<td class="c">' + esc(k.h) + '</td>'; }).join('') + '</tr>' +
          (b.rows.length ? b.rows.map(function (r) { return '<tr' + (r.tot ? ' class="g"' : '') + '>' + b.cols.map(function (k, i) { return '<td' + (k.cas ? ' class="c"' : (k.al === 'r' ? ' style="text-align:right"' : '')) + '>' + esc(ptxt(r.c[i])) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + b.cols.length + '">' + esc(b.vacio || 'Sin registros.') + '</td></tr>') + '</table>';
      }).join('') + '<p style="font-size:9px;color:#555">Documento de apoyo generado por JAVTEFA ERP. Use Imprimir - Guardar como PDF.</p></body></html>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
  }
  function bajar(nombre, txt, mime) {
    var b = new Blob([txt], { type: mime || 'application/xml;charset=utf-8' }), a = document.createElement('a'), u = URL.createObjectURL(b);
    a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(u); }, 600);
  }

  /* ---------- 3a) F106 ---------- */
  function vistaF106(c, s, d) {
    var per = perDef(), pl = per.slice(5, 7) + '/' + per.slice(0, 4), st = s.f106[per] || {}, E = retEmitMonto(d, per);
    var defs = [
      { k: 'iva', cod: '2011', desc: 'Impuesto al Valor Agregado (F104 · tome el Cas. 902 del F104)', v: 0, cta: 'IVA por pagar (obligaciones tributarias)' },
      { k: 'ret', cod: '1041', desc: 'Retenciones en la fuente del Impuesto a la Renta (F103 · automático desde el ERP)', v: E.renta, cta: 'Retenciones en la fuente por pagar' },
      { k: 'ir', cod: '1011', desc: 'Impuesto a la Renta (F102 / F101 · tome el Cas. 902)', v: 0, cta: 'Impuesto a la renta por pagar' },
      { k: 'ot', cod: '', desc: 'Otro impuesto (indique el código)', v: 0, cta: 'Obligaciones tributarias por pagar' }];
    function inp(k, f, v, tx) {
      return { raw: '<input class="jvc-in' + (tx ? ' jvc-t2' : '') + '" ' + (tx ? 'type="text"' : 'type="number" step="0.01"') + ' data-jvc="f106" data-k="' + k + '" data-f="' + f + '" value="' + esc(v) + '">', txt: tx ? String(v) : fm(v) };
    }
    var T = { a: 0, b: 0, c: 0, t: 0 }, rows = [], deb = [], pie = 0;
    defs.forEach(function (x) {
      var o = st[x.k] || {}, cod = o.cod != null ? o.cod : x.cod, pe = o.pe != null ? o.pe : pl, v2 = o.v902 != null ? o.v902 : x.v, v3 = o.v903 != null ? o.v903 : 0, v4 = o.v904 != null ? o.v904 : 0, tot = sum(v2, v3, v4);
      T.a = sum(T.a, v2); T.b = sum(T.b, v3); T.c = sum(T.c, v4); T.t = sum(T.t, tot);
      rows.push(R_([x.desc, inp(x.k, 'cod', cod, 1), inp(x.k, 'pe', pe, 1), inp(x.k, 'v902', v2), inp(x.k, 'v903', v3), inp(x.k, 'v904', v4), fm(tot)]));
      if (cent(v2) > 0) deb.push([x.cta + ' · cód. ' + cod, v2, 0]);
    });
    rows.push(R_(['TOTAL A PAGAR', '', '', fm(T.a), fm(T.b), fm(T.c), fm(T.t)], 1));
    var cols = [{ h: 'Descripción', w: 5 }, { h: 'Código de impuesto', w: 1.3, cas: 1 }, { h: 'Período', w: 1.3, cas: 1 }, { h: 'Cas. 902 Impuesto', w: 1.6, al: 'r' }, { h: 'Cas. 903 Interés', w: 1.4, al: 'r' }, { h: 'Cas. 904 Multa', w: 1.4, al: 'r' }, { h: 'Cas. 999 Total pagado', w: 1.6, al: 'r' }];
    var b1 = blk('FORMULARIO MÚLTIPLE DE PAGOS (F106) · Período ' + pl, cols, rows);
    var asRows = deb.map(function (z) { return R_([z[0], fm(z[1]), '']); });
    if (cent(T.b) > 0 || cent(T.c) > 0) asRows.push(R_(['Intereses y multas SRI · no deducible', fm(sum(T.b, T.c)), '']));
    asRows.push(R_(['Bancos (pago al SRI)', '', fm(T.t)]));
    var dd = 0; asRows.forEach(function (r) { dd = sum(dd, r.c[1] || 0 ? parseFloat(String(r.c[1]).replace(/,/g, '')) : 0); });
    asRows.push(R_(['SUMAS (Debe = Haber)', fm(dd), fm(T.t)], 1));
    var b2 = blk('ASIENTO CONTABLE AUTOMÁTICO DEL PAGO · ' + fd(new Date().toISOString().slice(0, 10)), [{ h: 'Cuenta', w: 6 }, { h: 'Debe', w: 1.5, al: 'r' }, { h: 'Haber', w: 1.5, al: 'r' }], asRows);
    var cab = [['Razón social / Nombres', c.nombre || ''], ['RUC', idCli(c)], ['Período fiscal', per]];
    var avi = cent(dd) !== cent(T.t) ? '<div class="jvc-box jvc-warn">El asiento no cuadra: revise los valores.</div>' : '';
    return { html: marco('F106', 'FORMULARIO 106 · FORMULARIO MÚLTIPLE DE PAGOS · ' + per, selPer(per) + btnH('Descargar PDF Formato Oficial SRI', 'pdf') + btnH('Restablecer valores', 'reset', null, 1), avi, [b1, b2],
        'Códigos de impuesto referenciales: valide contra el catálogo SRI vigente. Los campos amarillos son editables. El asiento se muestra para su registro en contabilidad.'),
      pdf: { titulo: 'FORMULARIO 106 · FORMULARIO MÚLTIPLE DE PAGOS', cab: cab, bloques: [b1, b2], nombre: 'F106-' + idCli(c) + '-' + per + '.pdf', or: 'p' } };
  }

  /* ---------- 3b) ISD-CPT ---------- */
  function isdEntradas(c) {
    var fs = legacy(c); if (!fs) return [];
    var L = retRecAll(c), isd = fs.isd || {}, uso = fs.uso || {}, ents = [];
    L.forEach(function (r) { if (r.codigo === '6' && isd[r.key] === 'CPT') ents.push({ id: 'ret-' + r.key, fecha: iso(r.fecha), monto: r2(r.valor), num: r.num, emisor: r.emisor, origen: 'Retención ISD' }); });
    (fs.manual || []).forEach(function (m) { if (m.estado !== 'ANULADO') ents.push({ id: m.id, fecha: iso(m.fecha), monto: r2(m.monto), num: m.num || m.documento || '', emisor: m.concepto || m.descripcion || 'Registro manual', origen: 'Manual' }); });
    return ents.map(function (e) { e.f = anio(e.fecha); e.hasta = anio(sumaAnios(e.fecha, 5)); e.u = uso[e.id] || {}; return e; });
  }
  function aplicado(e, y) { if (y < e.f || y > e.hasta) return 0; var x = e.u[y]; return x != null ? Math.min(r2(x), e.monto) : (y === e.f ? e.monto : 0); }
  function vistaISD(c) {
    var a = anioDef(), fs = legacy(c), isd = (fs && fs.isd) || {}, rid = idCli(c);
    var L = retRecAll(c).filter(function (r) { return r.codigo === '6' && anio(r.fecha) === a; }).sort(function (x, y) { return iso(x.fecha) < iso(y.fecha) ? -1 : 1; });
    var tot = 0, tc = 0, tg = 0, mc = [], mv = [], i;
    for (i = 0; i < 12; i++) { mc.push(0); mv.push(0); }
    var rows = L.map(function (r) {
      var cpt = isd[r.key] === 'CPT', m = +iso(r.fecha).slice(5, 7) - 1; mc[m]++; mv[m] = sum(mv[m], r.valor); tot = sum(tot, r.valor); if (cpt) tc = sum(tc, r.valor); else tg = sum(tg, r.valor);
      var est = fs ? { raw: '<select class="jvc-in" data-jvc="isd" data-k="' + esc(r.key) + '"><option value="GASTO"' + (cpt ? '' : ' selected') + '>Gasto deducible</option><option value="CPT"' + (cpt ? ' selected' : '') + '>Crédito tributario (CPT)</option></select>', txt: cpt ? 'CPT' : 'Gasto' } : (cpt ? 'CPT' : 'Gasto');
      var lim = sumaAnios(r.fecha, 5), rest = anio(lim) - a;
      return R_([fd(r.fecha), r.num, r.emisor, fm(r.base), (r.pct == null ? '' : r.pct + '%'), fm(r.valor), est, cpt ? fd(lim) : '-', cpt ? (rest >= 0 ? rest + ' año(s)' : 'Vencido') : '-']);
    });
    rows.push(R_(['TOTAL ISD DEL AÑO ' + a, '', '', '', '', fm(tot), 'CPT: ' + fm(tc), 'Gasto: ' + fm(tg), ''], 1));
    var b1 = blk('RETENCIONES DE ISD RECIBIDAS · AÑO ' + a + ' (todas las del año, enero a diciembre)', [{ h: 'Fecha', w: 1.1 }, { h: 'Número', w: 1.7 }, { h: 'Emisor', w: 2.6 }, { h: 'Base', w: 1.1, al: 'r' }, { h: '%', w: .6, al: 'r' }, { h: 'Valor ISD', w: 1.1, al: 'r' }, { h: 'Estado', w: 1.7 }, { h: 'Vigente hasta', w: 1.1 }, { h: 'Vigencia restante', w: 1.2 }], rows, 'No hay retenciones de ISD en ' + a + '.');
    var hd = [{ h: 'Concepto', w: 1.5 }].concat(MESES.map(function (m) { return { h: m, w: 1, al: 'r' }; }));
    var b2 = blk('COBERTURA MENSUAL DE RETENCIONES ISD · ' + a, hd, [R_(['N.º retenciones'].concat(mc.map(String))), R_(['Valor ISD'].concat(mv.map(fm)))]);
    var ents = isdEntradas(c).filter(function (e) { return e.f <= a && a <= e.hasta; }), c851 = 0;
    var r3 = ents.map(function (e) {
      var ap = aplicado(e, a), acu = 0, y; for (y = e.f; y <= a; y++) acu = sum(acu, aplicado(e, y)); c851 = sum(c851, ap);
      return R_([e.origen, fd(e.fecha), e.num + (e.emisor ? ' · ' + e.emisor : ''), fm(e.monto), '31/12/' + e.hasta, (e.hasta - a) + ' año(s)', fm(ap), fm(acu), fm(Math.max(0, sum(e.monto, -acu)))]);
    });
    r3.push(R_(['Cas. 851 F102 ' + a, '', '', '', '', '', fm(c851), '', ''], 1));
    var b3 = blk('CONTROL DE CRÉDITO TRIBUTARIO ISD (CPT) · VIGENCIA 5 AÑOS · AÑO ' + a, [{ h: 'Origen', w: 1.2 }, { h: 'Fecha', w: 1 }, { h: 'Documento', w: 3 }, { h: 'Monto', w: 1, al: 'r' }, { h: 'Vigente hasta', w: 1.1 }, { h: 'Restante', w: 1 }, { h: 'Aplicado ' + a, w: 1.1, al: 'r' }, { h: 'Aplicado acumulado', w: 1.2, al: 'r' }, { h: 'Saldo', w: 1, al: 'r' }], r3, fs ? 'No hay créditos CPT vigentes para ' + a + '.' : 'Sin registro de control ISD-CPT para este RUC.');
    var mid = '<div class="jvc-box"><b>Cas. 851 del F102 ' + a + ': $' + fm(c851) + '</b> · crédito tributario por ISD utilizable hasta 5 años desde la fecha de la retención. ' + (fs ? '' : 'Aún no existe control ISD-CPT guardado para este RUC: la clasificación CPT/Gasto se habilita cuando el módulo de control crea el registro.') + '</div>';
    return { html: marco('ISD', 'CONTROL CRÉDITO TRIBUTARIO ISD · IMPORTACIÓN DE MATERIA PRIMA E INSUMOS · ' + a, selAnio(a) + btnH('Descargar PDF Formato Oficial SRI', 'pdf'), mid, [b1, b2, b3],
        'Cambiar el estado CPT/Gasto actualiza el control ISD-CPT y el Cas. 851 del F102. Valide contra la normativa vigente del SRI.'),
      pdf: { titulo: 'CONTROL CRÉDITO TRIBUTARIO ISD (CPT) · IMPORTACIÓN MP E INSUMOS · ' + a, cab: [['Razón social / Nombres', c.nombre || ''], ['RUC', rid], ['Ejercicio fiscal', String(a)], ['Cas. 851 F102', fm(c851)]], bloques: [b1, b2, b3], nombre: 'ISD-CPT-' + rid + '-' + a + '.pdf', or: 'l' } };
  }

  /* ---------- 3c) ATS ---------- */
  function tpProv(id) { id = digitos(id); return id.length === 13 ? '01' : (id.length === 10 ? '02' : '03'); }
  function tpCli(id) { id = digitos(id); if (/^9{10,13}$/.test(id)) return '07'; return id.length === 13 ? '04' : (id.length === 10 ? '05' : '06'); }
  function codAir(pct) { var p = r2(pct); return p === 1 ? '312' : (p === 2 ? '307' : (p === 8 ? '304' : (p === 10 ? '303' : (p === 2.75 ? '3440' : '343')))); }
  function retIvaCampos(iva, ret) {
    var o = { valRetBien10: 0, valRetServ20: 0, valorRetBienes: 0, valRetServ50: 0, valorRetServicios: 0, valRetServ100: 0 }; if (cent(ret) <= 0 || cent(iva) <= 0) return o;
    var p = Math.round(ret / iva * 100), cand = [[10, 'valRetBien10'], [20, 'valRetServ20'], [30, 'valorRetBienes'], [50, 'valRetServ50'], [70, 'valorRetServicios'], [100, 'valRetServ100']], b = cand[0], i;
    for (i = 1; i < cand.length; i++) if (Math.abs(cand[i][0] - p) < Math.abs(b[0] - p)) b = cand[i];
    o[b[1]] = r2(ret); return o;
  }
  function atsDatos(c, d, per) {
    var A = { C: [], V: [], AN: [], RET: [], REC: [], adv: [] }, vC = {}, vV = {};
    function dup(m, x) { var k = claveDe(x); if (k.length !== 49) return false; if (m[k]) return true; m[k] = 1; return false; }
    function compra(x, tipo) {
      var p = numPartes(x.num), id = provId(x), sc = x.sinCredito === true || x.creditoTributario === false || x.derechoCredito === false || x.usaCredito === false;
      var r = { fecha: iso(x.fecha), p: p, prov: x.prov || x.emisor || '', id: id, tp: tpProv(id), tipo: t2(tipo), base: ab(x.base), base0: ab(x.base0), iva: ab(x.iva), retIva: ab(x.retIva), retRenta: ab(x.retRenta), sust: sc ? '02' : '01', aut: claveDe(x), air: [], ret: null, num: x.num };
      if (!r.aut) { A.adv.push('Compra ' + p.join('-') + ': sin autorización/clave de acceso (se exporta 0000000000).'); r.aut = '0000000000'; }
      if (!id) A.adv.push('Compra ' + p.join('-') + ': sin identificación del proveedor.');
      if (r.tipo === '04') A.adv.push('Nota de crédito ' + p.join('-') + ': el ATS exige el documento modificado; complete esos datos antes de cargar.');
      A.C.push(r);
    }
    function venta(x, tipo) {
      var p = numPartes(x.num), id = digitos(x.rucCliente || x.idCliente || x.rucReceptor || x.idReceptor || x.ruc || x.identificacion || x.cedula) || '9999999999999';
      A.V.push({ fecha: iso(x.fecha), p: p, cli: x.cliente || x.receptor || x.nombreCliente || '', id: id, tp: tpCli(id), tipo: tipo === '04' ? '04' : (tipo === '05' ? '05' : '18'), base: ab(x.base), base0: ab(x.base0), iva: ab(x.iva) });
    }
    function anul(x) { var p = numPartes(x.num); A.AN.push({ tipo: t2(x.codDoc || '01'), est: p[0], pto: p[1], sec: p[2], aut: claveDe(x) || '0000000000', fecha: iso(x.fecha) }); }
    d.ventas.forEach(function (v) {
      if (!enP(v.fecha, per)) return; if (v.estado === 'ANULADA') { anul(v); return; } if (dup(vV, v)) return;
      venta(v, (v.esNotaCredito || v.codDoc === '04') ? '04' : (v.codDoc === '05' ? '05' : '01'));
    });
    d.compras.forEach(function (g) {
      if (!enP(g.fecha, per) || g.estado === 'ANULADA' || dup(vC, g)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(g) : (g.clasificacion || 'NEGOCIO'); if (cl !== 'NEGOCIO' || g.gastoPersonal) return;
      compra(g, g.codDoc === '04' ? '04' : (g.codDoc || '01'));
    });
    d.compSRI.forEach(function (x) {
      if (!enP(x.fecha, per) || x.personal || (x.codDoc !== '04' && x.codDoc !== '05')) return;
      if (x.estado === 'ANULADA') { if (x.rol === 'E') anul(x); return; }
      if (x.rol === 'E') { var re = digitos(x.rucEmisor || x.idEmisor); if (re && !esRuc(re, getCli())) return; if (dup(vV, x)) return; venta(x, x.codDoc); }
      else if (x.rol === 'R') { if (dup(vC, x)) return; compra(x, x.codDoc); }
    });
    /* retenciones emitidas: vinculadas a su compra por el documento sustento */
    var idx = {}; A.C.forEach(function (r) { idx[r.p.join('')] = r; });
    var vE = {};
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'E' || !enP(x.fecha, per) || x.estado === 'ANULADA' || /Ya contabilizada/.test(x.nota || '')) return;
      var k = claveDe(x); if (k.length === 49) { if (vE[k]) return; vE[k] = 1; }
      var sd = digitos(x.numDocSustento || x.docSustento || x.sustento || x.docRef || x.numSustento).slice(-15), tgt = sd.length === 15 ? idx[sd] : null;
      (x.ret || []).forEach(function (f) {
        if (cent(f.valor) <= 0 || (f.codigo !== '1' && f.codigo !== '2')) return;
        var ln = { imp: f.codigo === '1' ? 'Renta' : 'IVA', fecha: iso(x.fecha), num: x.num, sujeto: x.receptor || x.cliente || x.proveedor || '', cod: String(f.codRet || ''), base: r2(f.base), pct: +f.pct || 0, valor: r2(f.valor), vinc: !!tgt, origen: 'XML' };
        A.RET.push(ln);
        if (tgt && f.codigo === '1') { tgt.air.push({ cod: ln.cod || codAir(ln.pct), base: ln.base, pct: ln.pct, val: ln.valor }); tgt.ret = { p: numPartes(x.num), aut: claveDe(x) || '0000000000', fecha: iso(x.fecha) }; }
        else if (f.codigo === '1') A.adv.push('Retención ' + x.num + ': no se pudo vincular a una compra (falta documento sustento); revise el Anexo.');
      });
    });
    A.C.forEach(function (r) {
      if (cent(r.retRenta) > 0 && !r.air.length) {
        var b = sum(r.base, r.base0), pc = b ? r2(r.retRenta / b * 100) : 0;
        r.air.push({ cod: codAir(pc), base: b, pct: pc, val: r.retRenta });
        A.RET.push({ imp: 'Renta', fecha: r.fecha, num: r.p.join('-'), sujeto: r.prov, cod: codAir(pc), base: b, pct: pc, valor: r.retRenta, vinc: true, origen: 'ERP' });
        A.adv.push('Compra ' + r.p.join('-') + ': retención de renta sin comprobante de retención registrado (estab/pto/sec/autorización).');
      }
      if (cent(r.retIva) > 0) A.RET.push({ imp: 'IVA', fecha: r.fecha, num: r.p.join('-'), sujeto: r.prov, cod: '', base: r.iva, pct: r.iva ? r2(r.retIva / r.iva * 100) : 0, valor: r.retIva, vinc: true, origen: 'ERP' });
    });
    retRecProp(c_ || getCli()).forEach(function (r) { if (enP(r.fecha, per) && r.codigo !== '6') A.REC.push(r); });
    return A;
  }
  var c_ = null;
  function atsVentasAgr(A) {
    var m = {}, o = [];
    A.V.forEach(function (v) {
      var k = v.id + '|' + v.tipo, a = m[k]; if (!a) { a = m[k] = { id: v.id, tp: v.tp, cli: v.cli, tipo: v.tipo, n: 0, base: 0, base0: 0, iva: 0, rIva: 0, rRenta: 0 }; o.push(a); }
      a.n++; a.base = sum(a.base, v.base); a.base0 = sum(a.base0, v.base0); a.iva = sum(a.iva, v.iva);
    });
    var done = {};
    o.forEach(function (a) {
      if (a.tipo === '04' || done[a.id]) return; done[a.id] = 1;
      A.REC.forEach(function (r) { if (r.ruc && r.ruc === a.id) { if (r.codigo === '2') a.rIva = sum(a.rIva, r.valor); else if (r.codigo === '1') a.rRenta = sum(a.rRenta, r.valor); } });
    });
    return o;
  }
  function xmlATS(c, per, A, VA) {
    var y = per.slice(0, 4), m = per.slice(5, 7), id = idCli(c); if (id.length === 10) id += '001';
    var nm = String(c.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 &.\-]/g, ' ').replace(/\s+/g, ' ').trim();
    function T(n, v) { return '<' + n + '>' + xe(v) + '</' + n + '>'; }
    var ests = {}, x = [];
    A.V.forEach(function (v) { ests[v.p[0]] = sum(ests[v.p[0]] || 0, (v.tipo === '04' ? -1 : 1) * sum(v.base, v.base0)); });
    var ek = Object.keys(ests).sort(); if (!ek.length) { ek = ['001']; ests['001'] = 0; }
    var totV = 0; ek.forEach(function (k) { totV = sum(totV, ests[k]); });
    x.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<iva>', T('TipoIDInformante', 'R'), T('IdInformante', id), T('razonSocial', nm), T('Anio', y), T('Mes', m), T('numEstabRuc', pad(parseInt(ek[ek.length - 1], 10) || 1, 3)), T('totalVentas', n2(totV)), T('codigoOperativo', 'IVA'));
    if (A.C.length) {
      x.push('<compras>');
      A.C.forEach(function (r) {
        var q = [T('codSustento', r.sust), T('tpIdProv', r.tp), T('idProv', r.id), T('tipoComprobante', r.tipo), T('parteRel', 'NO')];
        if (r.tp === '03') q.push(T('tipoProv', '01'), T('denoProv', String(r.prov).toUpperCase()));
        q.push(T('fechaRegistro', fd(r.fecha)), T('establecimiento', r.p[0]), T('puntoEmision', r.p[1]), T('secuencial', r.p[2]), T('fechaEmision', fd(r.fecha)), T('autorizacion', r.aut),
          T('baseNoGraIva', '0.00'), T('baseImponible', n2(r.base0)), T('baseImpGrav', n2(r.base)), T('baseImpExe', '0.00'), T('montoIce', '0.00'), T('montoIva', n2(r.iva)));
        var rc = retIvaCampos(r.iva, r.retIva);
        ['valRetBien10', 'valRetServ20', 'valorRetBienes', 'valRetServ50', 'valorRetServicios', 'valRetServ100'].forEach(function (k) { q.push(T(k, n2(rc[k]))); });
        q.push(T('totbasesImpReemb', '0.00'), '<pagoExterior>' + T('pagoLocExt', '01') + T('paisEfecPago', 'NA') + T('aplicConvDobTrib', 'NA') + T('pagExtSujRetNorLeg', 'NA') + '</pagoExterior>');
        if (sum(r.base, r.base0, r.iva) >= 1000) q.push('<formasDePago>' + T('formaPago', '20') + '</formasDePago>');
        if (r.air.length) {
          q.push('<air>'); r.air.forEach(function (a) { q.push('<detalleAir>' + T('codRetAir', a.cod) + T('baseImpAir', n2(a.base)) + T('porcentajeAir', n2(a.pct)) + T('valRetAir', n2(a.val)) + '</detalleAir>'); }); q.push('</air>');
          if (r.ret) q.push(T('estabRetencion1', r.ret.p[0]), T('ptoEmiRetencion1', r.ret.p[1]), T('secRetencion1', r.ret.p[2]), T('autRetencion1', r.ret.aut), T('fechaEmiRet1', fd(r.ret.fecha)));
        }
        x.push('<detalleCompras>', q.join('\n'), '</detalleCompras>');
      });
      x.push('</compras>');
    }
    if (VA.length) {
      x.push('<ventas>');
      VA.forEach(function (a) {
        x.push('<detalleVentas>', [T('tpIdCliente', a.tp), T('idCliente', a.id), T('parteRelVtas', 'NO'), T('tipoComprobante', a.tipo), T('tipoEmision', 'E'), T('numeroComprobantes', a.n), T('baseNoGraIva', '0.00'), T('baseImponible', n2(a.base0)),
          T('baseImpGrav', n2(a.base)), T('montoIva', n2(a.iva)), T('montoIce', '0.00'), T('valorRetIva', n2(a.rIva)), T('valorRetRenta', n2(a.rRenta))].join('\n'), '</detalleVentas>');
      });
      x.push('</ventas>');
    }
    x.push('<ventasEstablecimiento>'); ek.forEach(function (k) { x.push('<ventaEst>' + T('codEstab', k) + T('ventasEstab', n2(ests[k])) + T('ivaComp', '0.00') + '</ventaEst>'); }); x.push('</ventasEstablecimiento>');
    if (A.AN.length) {
      x.push('<anulados>'); A.AN.forEach(function (a) { x.push('<detalleAnulados>' + T('tipoComprobante', a.tipo) + T('establecimiento', a.est) + T('puntoEmision', a.pto) + T('secuencialInicio', a.sec) + T('secuencialFin', a.sec) + T('autorizacion', a.aut) + '</detalleAnulados>'); }); x.push('</anulados>');
    }
    x.push('</iva>'); return x.join('\n');
  }
  function vistaATS(c, d) {
    var per = perDef(), pl = per.slice(5, 7) + per.slice(0, 4); c_ = c;
    var A = atsDatos(c, d, per), VA = atsVentasAgr(A), tab = ST.tab, nm = 'AT-' + pl + '.xml';
    var tc = { base: 0, base0: 0, iva: 0 }, tv = { base: 0, base0: 0, iva: 0 }, ncv = 0, rr = 0, ri = 0, rrr = 0, rri = 0;
    A.C.forEach(function (r) { var sg = r.tipo === '04' ? -1 : 1; tc.base = sum(tc.base, sg * r.base); tc.base0 = sum(tc.base0, sg * r.base0); tc.iva = sum(tc.iva, sg * r.iva); });
    A.V.forEach(function (r) { var sg = r.tipo === '04' ? -1 : 1; if (sg < 0) ncv = sum(ncv, r.base, r.base0); tv.base = sum(tv.base, sg * r.base); tv.base0 = sum(tv.base0, sg * r.base0); tv.iva = sum(tv.iva, sg * r.iva); });
    A.RET.forEach(function (r) { if (r.imp === 'Renta') rr = sum(rr, r.valor); else ri = sum(ri, r.valor); });
    A.REC.forEach(function (r) { if (r.codigo === '1') rrr = sum(rrr, r.valor); else if (r.codigo === '2') rri = sum(rri, r.valor); });
    var Cn = [{ h: 'Concepto', w: 4 }, { h: 'N.º', w: .8, al: 'r' }, { h: 'Base tarifa 0%', w: 1.4, al: 'r' }, { h: 'Base gravada', w: 1.4, al: 'r' }, { h: 'IVA', w: 1.2, al: 'r' }, { h: 'Total', w: 1.4, al: 'r' }];
    var bRes = blk('TALÓN RESUMEN ATS · ' + per, Cn, [
      R_(['Compras y adquisiciones (netas de NC)', A.C.length, fm(tc.base0), fm(tc.base), fm(tc.iva), fm(sum(tc.base0, tc.base, tc.iva))]),
      R_(['Ventas y operaciones (netas de NC)', A.V.length, fm(tv.base0), fm(tv.base), fm(tv.iva), fm(sum(tv.base0, tv.base, tv.iva))]),
      R_(['Notas de crédito emitidas (valor informativo)', '', '', '', '', fm(ncv)]),
      R_(['Retenciones emitidas · renta / IVA', A.RET.length, '', '', fm(ri), fm(rr)]),
      R_(['Retenciones recibidas · renta / IVA', A.REC.length, '', '', fm(rri), fm(rrr)]),
      R_(['Comprobantes anulados', A.AN.length, '', '', '', ''], 1)]);
    var bAdv = blk('VALIDACIONES PREVIAS A LA CARGA', [{ h: 'Observación', w: 1 }], A.adv.map(function (t) { return R_([t]); }), 'Sin observaciones.');
    var bC = blk('DETALLE DE COMPRAS', [{ h: 'Fecha', w: 1.1 }, { h: 'Tp. ID', w: .6, cas: 1 }, { h: 'ID proveedor', w: 1.4 }, { h: 'Proveedor', w: 2.6 }, { h: 'Comp.', w: .7, cas: 1 }, { h: 'Número', w: 1.8 }, { h: 'Sust.', w: .6, cas: 1 }, { h: 'Base 0%', w: 1.1, al: 'r' }, { h: 'Base grav.', w: 1.1, al: 'r' }, { h: 'IVA', w: 1, al: 'r' }, { h: 'Ret. IVA', w: 1, al: 'r' }, { h: 'Ret. renta', w: 1, al: 'r' }],
      A.C.map(function (r) { return R_([fd(r.fecha), r.tp, r.id, r.prov, r.tipo, r.p.join('-'), r.sust, fm(r.base0), fm(r.base), fm(r.iva), fm(r.retIva), fm(r.retRenta)]); }), 'Sin compras en el período.');
    var bV = blk('DETALLE DE VENTAS (agrupado por cliente y tipo de comprobante)', [{ h: 'Tp. ID', w: .6, cas: 1 }, { h: 'ID cliente', w: 1.5 }, { h: 'Cliente', w: 2.8 }, { h: 'Comp.', w: .7, cas: 1 }, { h: 'N.º comprob.', w: .9, al: 'r' }, { h: 'Base 0%', w: 1.1, al: 'r' }, { h: 'Base grav.', w: 1.1, al: 'r' }, { h: 'IVA', w: 1, al: 'r' }, { h: 'Ret. IVA', w: 1, al: 'r' }, { h: 'Ret. renta', w: 1, al: 'r' }],
      VA.map(function (a) { return R_([a.tp, a.id, a.cli, a.tipo, a.n, fm(a.base0), fm(a.base), fm(a.iva), fm(a.rIva), fm(a.rRenta)]); }), 'Sin ventas en el período.');
    var bRe = blk('RETENCIONES EMITIDAS (AIR / IVA)', [{ h: 'Fecha', w: 1.1 }, { h: 'Número', w: 1.8 }, { h: 'Sujeto retenido', w: 2.6 }, { h: 'Impuesto', w: .9 }, { h: 'Cód.', w: .7, cas: 1 }, { h: 'Base', w: 1.1, al: 'r' }, { h: '%', w: .7, al: 'r' }, { h: 'Retenido', w: 1.1, al: 'r' }, { h: 'Vinculada', w: .9 }],
      A.RET.map(function (r) { return R_([fd(r.fecha), r.num, r.sujeto, r.imp, r.cod, fm(r.base), r.pct, fm(r.valor), r.vinc ? 'Sí' : 'No']); }), 'Sin retenciones emitidas.');
    var bRr = blk('RETENCIONES RECIBIDAS (se declaran en Ventas: valorRetIva / valorRetRenta)', [{ h: 'Fecha', w: 1.1 }, { h: 'Número', w: 1.8 }, { h: 'Emisor', w: 2.6 }, { h: 'RUC emisor', w: 1.4 }, { h: 'Impuesto', w: .9 }, { h: 'Base', w: 1.1, al: 'r' }, { h: 'Retenido', w: 1.1, al: 'r' }],
      A.REC.map(function (r) { return R_([fd(r.fecha), r.num, r.emisor, r.ruc, r.codigo === '2' ? 'IVA' : 'Renta', fm(r.base), fm(r.valor)]); }), 'Sin retenciones recibidas.');
    var bA = blk('COMPROBANTES ANULADOS', [{ h: 'Fecha', w: 1.1 }, { h: 'Comp.', w: .7, cas: 1 }, { h: 'Estab.', w: .8 }, { h: 'Pto. emisión', w: .9 }, { h: 'Secuencial', w: 1.2 }, { h: 'Autorización', w: 3 }],
      A.AN.map(function (a) { return R_([fd(a.fecha), a.tipo, a.est, a.pto, a.sec, a.aut]); }), 'Sin comprobantes anulados.');
    var tabs = [['resumen', 'Talón Resumen'], ['compras', 'Compras'], ['ventas', 'Ventas'], ['retenciones', 'Retenciones'], ['anulados', 'Anulados']];
    var bar = selPer(per) + tabs.map(function (t) { return btnH(t[1], 'tab', t[0], tab !== t[0], tab === t[0]); }).join('') + btnH('Descargar XML Oficial ATS (SRI)', 'xml') + btnH('Descargar Talón PDF', 'pdf', null, 1);
    var sel = { resumen: [bRes, bAdv], compras: [bC], ventas: [bV], retenciones: [bRe, bRr], anulados: [bA] }[tab] || [bRes, bAdv];
    var mid = A.adv.length ? '<div class="jvc-box jvc-warn">' + A.adv.length + ' observación(es) antes de cargar el ATS: revise la pestaña Talón Resumen.</div>' : '';
    return { html: marco('ATS', 'ANEXO TRANSACCIONAL SIMPLIFICADO (ATS) · ' + per, bar, mid, sel, 'Archivo: ' + nm + '. Estructura según ficha técnica del ATS; valide con el DIMM/validador del SRI antes de cargar. Compras de negocio únicamente; gastos personales y compras en REVISAR no se incluyen.'),
      pdf: { titulo: 'ANEXO TRANSACCIONAL SIMPLIFICADO (ATS) · TALÓN RESUMEN', cab: [['Razón social / Nombres', c.nombre || ''], ['RUC', idCli(c)], ['Período', per.slice(5, 7) + '/' + per.slice(0, 4)], ['Archivo', nm]], bloques: [bRes, bAdv], nombre: 'ATS-Talon-' + idCli(c) + '-' + pl + '.pdf', or: 'p' },
      xml: { nombre: nm, texto: xmlATS(c, per, A, VA) } };
  }

  /* ---------- 3d) AGP ---------- */
  function agpCalc(d, a) {
    var m = {}, det = [], otros = 0;
    d.compras.forEach(function (x) {
      if (x.estado === 'ANULADA' || !enP(x.fecha, String(a))) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(x) : (x.clasificacion || ''); if (cl !== 'PERSONAL' && !x.gastoPersonal) return;
      var k = norm(x.tipoGasto || x.rubro || x.categoria || 'otros'), v = x.total != null ? r2(x.total) : sum(x.base, x.base0, x.iva), hit = null;
      RUBROS.forEach(function (r) { if (!hit && r.re.test(k)) hit = r; });
      if (hit) { m[hit.c] = sum(m[hit.c] || 0, v); det.push({ fecha: iso(x.fecha), id: provId(x), prov: x.prov || x.emisor || '', num: numPartes(x.num).join('-'), aut: claveDe(x), r: hit, v: v }); }
      else otros = sum(otros, v);
    });
    return { m: m, det: det, otros: otros };
  }
  function vistaAGP(c, s, d) {
    var a = anioDef(), fs = legacy(c), sa = s.agp[a] || {}, lg = (fs && fs.f102 && fs.f102[a]) || {};
    var n = Math.min(5, Math.max(0, parseInt(sa.cargas != null ? sa.cargas : lg.c767, 10) || 0)), cfb = cfbDe(a), fb = fbDe(a), G = agpCalc(d, a);
    var topeG = r2(CFB_MULT[n] * cfb), tReg = 0, tDed = 0;
    var rows = RUBROS.map(function (r) {
      var v = G.m[r.c] || 0, cap = r2(r.k * fb), ded = Math.min(v, cap); tReg = sum(tReg, v); tDed = sum(tDed, ded);
      return R_([r.n, r.c, fm(v), fm(cap), fm(ded), fm(Math.max(0, sum(v, -cap)))]);
    });
    var fin = Math.min(tDed, topeG), reb = r2(fin * rebajaPct());
    rows.push(R_(['TOTAL GASTOS PERSONALES', '', fm(tReg), '', fm(tDed), fm(Math.max(0, sum(tReg, -tDed)))], 1));
    rows.push(R_(['Tope global deducible (' + CFB_MULT[n] + ' CFB x $' + fm(cfb) + ')', '', '', fm(topeG), fm(fin), fm(Math.max(0, sum(tDed, -fin)))], 1));
    rows.push(R_(['Rebaja de impuesto a la renta (' + Math.round(rebajaPct() * 100) + '% del deducible)', '', '', '', fm(reb), ''], 1));
    var b1 = blk('GRILLA OFICIAL DE GASTOS PERSONALES · AÑO ' + a, [{ h: 'Rubro', w: 4 }, { h: 'Cas.', w: .7, cas: 1 }, { h: 'Gastos registrados (ERP)', w: 1.6, al: 'r' }, { h: 'Tope por rubro', w: 1.4, al: 'r' }, { h: 'Deducible', w: 1.4, al: 'r' }, { h: 'Exceso no deducible', w: 1.5, al: 'r' }], rows);
    var b2 = blk('DETALLE DE COMPROBANTES DE GASTOS PERSONALES · ' + a, [{ h: 'Fecha', w: 1 }, { h: 'RUC proveedor', w: 1.4 }, { h: 'Proveedor', w: 2.6 }, { h: 'Número', w: 1.8 }, { h: 'Rubro', w: 2 }, { h: 'Valor', w: 1, al: 'r' }],
      G.det.sort(function (x, y) { return x.fecha < y.fecha ? -1 : 1; }).map(function (z) { return R_([fd(z.fecha), z.id, z.prov, z.num, z.r.n, fm(z.v)]); }), 'No hay gastos personales clasificados en ' + a + '.');
    var cs = '<label>Cargas familiares: <select class="jvc-in" data-jvc="cargas">' + [0, 1, 2, 3, 4, 5].map(function (k) { return '<option value="' + k + '"' + (k === n ? ' selected' : '') + '>' + (k === 5 ? '5 o más' : k) + ' (' + CFB_MULT[k] + ' CFB)</option>'; }).join('') + '</select></label>';
    var mid = '<div class="jvc-box">Tope global ' + a + ': <b>$' + fm(topeG) + '</b> (' + CFB_MULT[n] + ' CFB x $' + fm(cfb) + ').' + (cent(G.otros) > 0 ? ' Gastos personales sin rubro reconocido (no incluidos): $' + fm(G.otros) + '; clasifíquelos en el AGP.' : '') + '</div>';
    var nm = 'GP-' + a + '.xml';
    return { html: marco('AGP', 'ANEXO DE GASTOS PERSONALES (AGP) · ' + a, selAnio(a) + cs + btnH('Descargar XML Oficial AGP (SRI)', 'xml') + btnH('Descargar PDF Formato Oficial SRI', 'pdf', null, 1), mid, [b1, b2],
        'Topes por rubro: 0,325 x fracción básica (salud: 1,3 x). El F102 aplica además el límite del 50% de ingresos gravados y el factor por enfermedad catastrófica; aquí no se consideran. Archivo: ' + nm + '.'),
      pdf: { titulo: 'ANEXO DE GASTOS PERSONALES (AGP) · EJERCICIO ' + a, cab: [['Razón social / Nombres', c.nombre || ''], ['RUC', idCli(c)], ['Ejercicio fiscal', String(a)], ['Cargas familiares', n === 5 ? '5 o más' : String(n)]], bloques: [b1, b2], nombre: 'AGP-' + idCli(c) + '-' + a + '.pdf', or: 'p' },
      xml: { nombre: nm, texto: xmlAGP(c, a, n, G, topeG, fin) } };
  }
  function xmlAGP(c, a, n, G, topeG, fin) {
    function T(k, v) { return '<' + k + '>' + xe(v) + '</' + k + '>'; }
    var x = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<gastosPersonales>', T('numRuc', idCli(c).length === 10 ? idCli(c) + '001' : idCli(c)), T('anio', a), T('numCargas', n), T('topeDeducible', n2(topeG))];
    RUBROS.forEach(function (r) { x.push(T(r.tag, n2(G.m[r.c] || 0))); });
    x.push(T('totalGastosPersonales', n2(RUBROS.reduce(function (t, r) { return sum(t, G.m[r.c] || 0); }, 0))), T('totalDeducible', n2(fin)), '<detalleComprobantes>');
    G.det.forEach(function (z) { x.push('<comprobante>' + T('idProveedor', z.id) + T('numeroComprobante', z.num) + T('fechaEmision', fd(z.fecha)) + T('rubro', z.r.tag) + T('autorizacion', z.aut || '0000000000') + T('valor', n2(z.v)) + '</comprobante>'); });
    x.push('</detalleComprobantes>', '</gastosPersonales>'); return x.join('\n');
  }

  /* ---------- render y eventos ---------- */
  function construir(c, s, f) {
    var d = datos(c); c_ = c;
    if (f === 'F106') return vistaF106(c, s, d);
    if (f === 'ISD') return vistaISD(c);
    if (f === 'ATS') return vistaATS(c, d);
    if (f === 'AGP') return vistaAGP(c, s, d);
    return null;
  }
  function render() {
    if (!sec) return; var f = formSel().code; if (!/^(F106|ISD|ATS|AGP)$/.test(f)) return;
    var body = sec.querySelector('[data-cuerpo]'), c = getCli(); if (!body) return;
    if (!c) { body.innerHTML = '<div class="jvc-box">Seleccione un cliente.</div>'; return; }
    var s = store(c); if (!s) { body.innerHTML = '<div class="jvc-box jvc-warn">El cliente no tiene RUC o sus datos pertenecen a otro RUC: no se puede generar el formulario.</div>'; return; }
    var h; try { h = construir(c, s, f).html; } catch (e) { console.error(e); h = '<div class="jvc-box jvc-warn">Error al generar el formulario: ' + esc(e.message) + '</div>'; }
    body.innerHTML = h;
  }
  function revisar() {
    if (!sec) return; var f = formSel().code, body = sec.querySelector('[data-cuerpo]'); if (!body || !/^(F106|ISD|ATS|AGP)$/.test(f)) return;
    var r = body.querySelector('[data-jvc-root]'); if (!r || r.getAttribute('data-f') !== f) render();
  }
  function refrescarOficial() { try { if (window.JV_FORMULARIOS_SRI && window.JV_FORMULARIOS_SRI.refrescar) window.JV_FORMULARIOS_SRI.refrescar(); } catch (e) { } }
  function onChange(e) {
    var t = e.target, k = t && t.getAttribute && t.getAttribute('data-jvc'); if (!k) return;
    var c = getCli(), s = c && store(c); if (!s) return;
    if (k === 'per') { if (/^\d{4}-\d{2}$/.test(t.value)) ST.per = t.value; }
    else if (k === 'anio') ST.anio = +t.value;
    else if (k === 'f106') {
      var per = perDef(), kk = t.getAttribute('data-k'), ff = t.getAttribute('data-f'), b = (s.f106[per] = s.f106[per] || {}); b[kk] = b[kk] || {};
      b[kk][ff] = (ff === 'cod' || ff === 'pe') ? String(t.value).trim() : r2(t.value); save();
    } else if (k === 'cargas') {
      var a = anioDef(), n = Math.min(5, Math.max(0, parseInt(t.value, 10) || 0)); (s.agp[a] = s.agp[a] || {}).cargas = n;
      var fs = legacy(c); if (fs) { fs.f102 = fs.f102 || {}; (fs.f102[a] = fs.f102[a] || {}).c767 = n; } save(); refrescarOficial();
    } else if (k === 'isd') {
      var fl = legacy(c); if (!fl) return; fl.isd = fl.isd || {}; fl.isd[t.getAttribute('data-k')] = t.value; save(); refrescarOficial();
    }
    render();
  }
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-jvc-btn]'); if (!t) return;
    var a = t.getAttribute('data-jvc-btn'), v = t.getAttribute('data-v');
    if (a === 'forzar') { setForm(v); return; }
    var c = getCli(), s = c && store(c), f = formSel().code; if (!s) return;
    if (a === 'tab') { ST.tab = v; render(); return; }
    if (a === 'reset') { if (window.confirm('¿Restablecer los valores editados del F106 de este período?')) { delete s.f106[perDef()]; save(); render(); } return; }
    var P; try { P = construir(c, s, f); } catch (er) { console.error(er); return say('No se pudo generar el documento', true); }
    if (!P) return;
    if (a === 'pdf') pdfDoc(P.pdf);
    else if (a === 'xml' && P.xml) { bajar(P.xml.nombre, P.xml.texto); say('Descargado ' + P.xml.nombre); }
  }

  /* ---------- montaje ---------- */
  function montar() {
    sec = document.getElementById(SECID); if (!sec) return false;
    if (sec.getAttribute('data-jvc-ok')) return true;
    sec.setAttribute('data-jvc-ok', '1'); css(); parchePdf();
    sec.addEventListener('change', onChange); sec.addEventListener('click', onClick);
    var body = sec.querySelector('[data-cuerpo]');
    if (body && window.MutationObserver) new MutationObserver(function () { revisar(); aviso(); }).observe(body, { childList: true });
    return true;
  }
  setInterval(function () {
    if (!montar()) return;
    parchePdf();
    var on = sec.classList.contains('on'), c = getCli(), ruc = c ? idCli(c) : '';
    if (on) { if (!wasOn || ruc !== lastRuc) entrada(); aviso(); revisar(); }
    wasOn = on; lastRuc = ruc;
  }, 800);

  window.JV_FORMULARIOS_COMPL = { version: '1.0', tipoRuc: tipoRuc, refrescar: render };
  console.log('JAVTEFA · Complementos SRI (paleta, validación RUC, F106, ISD-CPT, ATS, AGP) OK');
})();
