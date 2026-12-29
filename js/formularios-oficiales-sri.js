/* js/formularios-oficiales-sri.js · JAVTEFA ERP (Ecuador)
   Formularios oficiales SRI 2026 con casilleros, colores oficiales (#003399 / #D9E8F5 / #F9C74F),
   modo simulación editable y "Descargar PDF Formato Oficial SRI".
   Cubre F104, F103, F102 y F101 dentro del Centro Unificado "Formularios SRI".
   Cargar DESPUÉS de formularios-y-cruce-retenciones.js. No modifica ningún archivo existente:
   reemplaza visualmente el cuerpo del centro (#sec-cFormCentro) cuando el formulario es F104/F103/F102/F101.
   Datos propios: activeCli.contData.sriOf (aislado por RUC; se bloquea si el RUC guardado no coincide).
   Lectura (solo lectura) de activeCli.contData.formSRI para ISD-CPT y valores previos del módulo anterior.
   Parámetros: parametros_sri.json (con respaldo 2026 integrado).
   NOTA: la numeración de casilleros sigue la especificación del proyecto; valide contra el formulario SRI vigente. */
(function () {
  'use strict';
  var SECID = 'sec-cFormCentro', NAVY = '#003399', CEL = '#D9E8F5', ORO = '#F9C74F';
  var FORMS_OF = { F104: 1, F103: 1, F102: 1, F101: 1 }, ANIOS = [2024, 2025, 2026, 2027], DEPTH = 24;
  var sec = null;

  /* ---------- utilidades ---------- */
  function digitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function cent(x) { var n = parseFloat(x); return isFinite(n) ? Math.round((n + (n < 0 ? -Number.EPSILON : Number.EPSILON)) * 100) : 0; }
  function r2(x) { return cent(x) / 100; }
  function sum() { var t = 0; for (var i = 0; i < arguments.length; i++) t += cent(arguments[i]); return t / 100; }
  function SG(G, a) { var t = 0; a.forEach(function (k) { t += cent(G(k)); }); return t / 100; }
  function fm(x) { return r2(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function say(m, er) { try { toast(m, er); } catch (e) { console.log(m); } }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function iso(f) { var m = String(f || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : String(f || '').slice(0, 10); }
  function anio(f) { return +String(iso(f)).slice(0, 4) || 0; }
  function enP(f, p) { return !p || iso(f).indexOf(p) === 0; }
  function save() { try { if (typeof sv === 'function') sv(); } catch (e) { console.warn(e); } }
  function getCli() {
    if (typeof window.getCli === 'function') return window.getCli();
    return (typeof activeCli !== 'undefined' && activeCli) ? activeCli : null;
  }
  function idCli(c) { return digitos(c && (c.ruc || c.ident)); }
  function esRuc(id, c) { var m = idCli(c); id = digitos(id); if (m.length === 10) m += '001'; return m.length === 13 && id === m; }
  function claveDe(x) { return digitos(x.claveAcceso || x.clave || x.autorizacion || x.nroAuth || x.claveAut); }
  function sumaAnios(f, n) { var a = iso(f); return (+a.slice(0, 4) + n) + a.slice(4); }
  function prevPer(p) { var y = +p.slice(0, 4), m = +p.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } return y + '-' + (m < 10 ? '0' : '') + m; }

  function datos(c) {
    if (typeof ensure === 'function') ensure(c);
    var d = c.contData = c.contData || {};
    ['compSRI', 'compras', 'ventas', 'asientos', 'catalogo'].forEach(function (k) { d[k] = d[k] || []; });
    return d;
  }
  /* Estado propio por cliente; se bloquea si pertenece a otro RUC (aislamiento multi-tenant). */
  function store(c) {
    var d = datos(c), ruc = idCli(c); if (!ruc) return null;
    if (d.formSRI && d.formSRI.ruc && d.formSRI.ruc !== ruc) return null;
    var s = d.sriOf; if (!s) s = d.sriOf = { ruc: ruc };
    if (s.ruc && s.ruc !== ruc) return null;
    s.ruc = ruc; ['f104', 'f103', 'f102', 'f101'].forEach(function (k) { s[k] = s[k] || {}; });
    return s;
  }
  function legacy(c) { var f = c && c.contData && c.contData.formSRI; return (f && f.ruc === idCli(c)) ? f : null; }
  function peek(s, form, key) { var f = s[form.toLowerCase()]; return (f && f[key]) || {}; }
  function ovDe(s, form, key) { return peek(s, form, key).ov || {}; }
  function bucket(s, form, key) { var f = s[form.toLowerCase()], b = f[key] = f[key] || {}; b.ov = b.ov || {}; return b; }

  /* ---------- parámetros oficiales 2026 (parametros_sri.json con respaldo) ---------- */
  var IR_RESP = {
    2024: [[11722, 0], [14930, 0.05], [19385, 0.10], [25638, 0.12], [33738, 0.15], [44721, 0.20], [59537, 0.25], [79388, 0.30], [105580, 0.35], [Infinity, 0.37]],
    2025: [[12081, 0, 0], [15387, 0.05, 0], [19978, 0.10, 165], [26422, 0.12, 624], [34770, 0.15, 1398], [46089, 0.20, 2650], [61359, 0.25, 4914], [81817, 0.30, 8731], [108810, 0.35, 14869], [Infinity, 0.37, 24316]],
    2026: [[12208, 0, 0], [15549, 0.05, 0], [20188, 0.10, 167], [26700, 0.12, 631], [35136, 0.15, 1412], [46575, 0.20, 2678], [62005, 0.25, 4965], [82679, 0.30, 8823], [109956, 0.35, 15025], [Infinity, 0.37, 24572]],
    2027: [[12452, 0, 0], [15860, 0.05, 0], [20592, 0.10, 170], [27234, 0.12, 644], [35839, 0.15, 1441], [47507, 0.20, 2731], [63246, 0.25, 5065], [84334, 0.30, 9000], [112157, 0.35, 15326], [Infinity, 0.37, 25064]]
  };
  var PARAM = { cfb: { 2024: 800, 2025: 798.31, 2026: 821.80, 2027: 821.80 }, rebaja: 0.18, tablas: { 2024: IR_RESP[2024], 2025: IR_RESP[2025], 2026: IR_RESP[2026], 2027: IR_RESP[2027] }, fuente: 'respaldo integrado 2026' };
  function tablaIR(y) {
    if (PARAM.tablas[y]) return PARAM.tablas[y];
    var best = 0; Object.keys(PARAM.tablas).forEach(function (k) { if (+k <= y && +k > best) best = +k; });
    return PARAM.tablas[best] || PARAM.tablas[2026];
  }
  function parseTabla(arr) {
    if (!Array.isArray(arr)) return null;
    var out = [];
    arr.forEach(function (r) {
      var lim, tar;
      if (Array.isArray(r)) { lim = r[0]; tar = r[1]; }
      else if (r && typeof r === 'object') {
        lim = r.hasta != null ? r.hasta : (r.limiteSuperior != null ? r.limiteSuperior : (r.limite_superior != null ? r.limite_superior : (r.exceso_hasta != null ? r.exceso_hasta : r.fraccionHasta)));
        tar = r.tarifa != null ? r.tarifa : (r.porcentajeExcedente != null ? r.porcentajeExcedente : (r.porcentaje_excedente != null ? r.porcentaje_excedente : (r.porcentaje != null ? r.porcentaje : r.tasa)));
      }
      if (lim == null || lim === '' || /adelante|infinit|m[aá]s|exceso/i.test(String(lim))) lim = Infinity; else lim = parseFloat(lim);
      tar = parseFloat(tar); if ((lim !== Infinity && isNaN(lim)) || isNaN(tar)) return;
      if (tar > 1) tar = tar / 100; out.push([lim, tar]);
    });
    if (out.length < 3) return null;
    out.sort(function (a, b) { return a[0] - b[0]; }); out[out.length - 1][0] = Infinity;
    return out;
  }
  function aplicarParam(j) {
    var R = j.parametros_sri || j.parametros || j, an = +(R.anio || R.ejercicio || R.ejercicioFiscal || j.anio) || 2026;
    var cfb = R.canastaFamiliarBasica != null ? R.canastaFamiliarBasica : (R.canasta_familiar_basica != null ? R.canasta_familiar_basica : (R.cfb != null ? R.cfb : R.canasta));
    if (cfb && typeof cfb === 'object') cfb = cfb[an] != null ? cfb[an] : cfb.valor;
    cfb = parseFloat(cfb);
    if (cfb > 0) { PARAM.cfb[an] = cfb; ANIOS.forEach(function (y) { if (y > an) PARAM.cfb[y] = cfb; }); }
    var rb = [R.rebajaCargas, R.rebaja_cargas, R.rebajaGastosPersonales, R.rebaja_gastos_personales, R.rebaja].filter(function (v) { return v != null; })[0];
    rb = parseFloat(rb); if (rb > 1) rb = rb / 100; if (rb > 0 && rb <= 1) PARAM.rebaja = rb;
    var T = R.tablaImpuestoRenta || R.tabla_impuesto_renta || R.tablaIR || R.tabla_ir || R.impuestoRenta || R.impuesto_renta || R.tabla;
    if (Array.isArray(T)) { var t0 = parseTabla(T); if (t0) PARAM.tablas[an] = t0; }
    else if (T && typeof T === 'object') Object.keys(T).forEach(function (y) { var t1 = parseTabla(T[y]); if (t1) PARAM.tablas[+y] = t1; });
    aplicarMultiAnio(j);
    PARAM.fuente = 'parametros_sri.json';
  }
  /* Tramos, canasta y rebaja por ejercicio desde tributario_sri */
  function aplicarMultiAnio(j) {
    var ts = j.tributario_sri || {}, ir = ts.impuesto_renta_personas_naturales || {}, gp = ts.gastos_personales || {};
    Object.keys(ir).forEach(function (y) {
      var p = ir[y];
      if (!p || p.activo === false || !Array.isArray(p.tabla_tramos)) return;
      PARAM.tablas[+y] = p.tabla_tramos.map(function (r) { return [r.hasta == null ? Infinity : +r.hasta, r.pct_excedente / 100, +r.imp_fraccion_basica]; });
    });
    var cfb = gp.canasta_por_ejercicio || {}, ult = 0;
    ANIOS.forEach(function (y) {
      if (+cfb[y] > 0) { PARAM.cfb[y] = +cfb[y]; ult = +cfb[y]; }
      else if (ult && y > 2025) PARAM.cfb[y] = ult;
    });
    if (+gp.porcentaje_rebaja > 0) PARAM.rebaja = gp.porcentaje_rebaja / 100;
  }
  function cargarParam() {
    try {
      fetch('parametros_sri.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { aplicarParam(j); render(); }).catch(function () { PARAM.fuente = 'respaldo integrado 2026 (JSON no disponible)'; });
    } catch (e) { PARAM.fuente = 'respaldo integrado 2026'; }
  }

  /* ---------- retenciones recibidas (cruce XML codDoc 07) ---------- */
  function retRecPropio(c) {
    var d = datos(c), out = [], vistos = {};
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'R' || x.personal) return;
      var k = claveDe(x); if (k.length === 49) { if (vistos[k]) return; vistos[k] = 1; } else k = '';
      (x.ret || []).forEach(function (f, i) {
        var cod = String(f.codigo || '').trim(); if (!/^[126]$/.test(cod) || cent(f.valor) <= 0) return;
        out.push({ key: (k || ('N' + x.num)) + '-' + i, clave: k, num: x.num, fecha: iso(x.fecha), emisor: x.emisor, codigo: cod, codRet: f.codRet, base: r2(f.base), pct: f.pct, valor: r2(f.valor) });
      });
    });
    return out;
  }
  function retRec(c) {
    var L = [];
    try { if (window.JV_FORMULARIOS && typeof window.JV_FORMULARIOS.retencionesRecibidas === 'function') L = window.JV_FORMULARIOS.retencionesRecibidas() || []; } catch (e) { console.warn(e); }
    if (!L.length) L = retRecPropio(c);
    var vistos = {}, out = [];
    L.forEach(function (r) { var k = r.key || (r.clave + '|' + r.codRet + '|' + r.valor); if (vistos[k]) return; vistos[k] = 1; out.push(r); });
    out.info = L.info || null; return out;
  }
  function totRet(c, L, p) {
    var isd = (legacy(c) || {}).isd || {}, R = { iva: 0, renta: 0, isdCpt: 0, isdGasto: 0 };
    L.forEach(function (r) {
      if (!enP(r.fecha, p)) return;
      if (r.codigo === '2') R.iva = sum(R.iva, r.valor);
      else if (r.codigo === '1') R.renta = sum(R.renta, r.valor);
      else if (r.codigo === '6') { if (isd[r.key] === 'CPT') R.isdCpt = sum(R.isdCpt, r.valor); else R.isdGasto = sum(R.isdGasto, r.valor); }
    });
    return R;
  }
  function cas851(c, L, a) {
    var fs = legacy(c); if (!fs) return 0;
    var ents = [], t = 0, isd = fs.isd || {}, uso = fs.uso || {};
    L.forEach(function (r) { if (r.codigo === '6' && isd[r.key] === 'CPT') ents.push({ id: 'ret-' + r.key, fecha: r.fecha, monto: r.valor }); });
    (fs.manual || []).forEach(function (m) { if (m.estado !== 'ANULADO') ents.push({ id: m.id, fecha: m.fecha, monto: m.monto }); });
    ents.forEach(function (e) {
      var f = anio(e.fecha), hasta = anio(sumaAnios(e.fecha, 5));
      if (f <= a && a <= hasta) { var u = uso[e.id], x = u && u[a]; t = sum(t, x != null ? Math.min(r2(x), r2(e.monto)) : (a === f ? r2(e.monto) : 0)); }
    });
    return t;
  }

  /* ---------- agregación de IVA (ventas y adquisiciones) con filtro anti-duplicados por clave de 49 dígitos ---------- */
  function agregar(c, d, per) {
    var A = { v: {}, c: {}, V: { base: 0, base0: 0, iva: 0 }, C: { base: 0, base0: 0, iva: 0 }, nV: 0, nC: 0, rev: 0, ncV: 0 }, vistos = {};
    ['g15', 's0', 'c0', 'ex', 're'].forEach(function (k) { A.v[k] = { br: 0, ne: 0, iv: 0 }; });
    ['c15', 's15', 'z0', 'rn'].forEach(function (k) { A.c[k] = { br: 0, ne: 0, iv: 0 }; });
    function dup(x) { var k = claveDe(x); if (k.length !== 49) return false; if (vistos[k]) return true; vistos[k] = 1; return false; }
    function put(b, m, iv, nc) { m = Math.abs(+m || 0); iv = Math.abs(+iv || 0); var sg = nc ? -1 : 1; if (!nc) b.br = sum(b.br, m); b.ne = sum(b.ne, sg * m); b.iv = sum(b.iv, sg * iv); }
    function tot(T, x, nc) { var sg = nc ? -1 : 1; ['base', 'base0', 'iva'].forEach(function (k) { T[k] = sum(T[k], sg * Math.abs(+x[k] || 0)); }); }
    function venta(x, nc) {
      var t = norm([x.tipo, x.tipoVenta, x.tipoComprobante, x.concepto].join(' ')), b = Math.abs(+x.base || 0), b0 = Math.abs(+x.base0 || 0), iv = Math.abs(+x.iva || 0);
      if (x.reembolso || x.esReembolso || /reembolso/.test(t)) put(A.v.re, r2(b + b0), iv, nc);
      else if (x.exportacion || x.esExportacion || /export/.test(t)) put(A.v.ex, r2(b + b0), iv, nc);
      else { put(A.v.g15, b, iv, nc); put((x.exento || x.noObjeto || x.sinCredito === true) ? A.v.s0 : A.v.c0, b0, 0, nc); }
      tot(A.V, x, nc); A.nV++; if (nc) A.ncV = sum(A.ncV, b, b0);
    }
    function compra(x, nc) {
      var b = Math.abs(+x.base || 0), b0 = Math.abs(+x.base0 || 0), iv = Math.abs(+x.iva || 0);
      var sc = x.sinCredito === true || x.creditoTributario === false || x.derechoCredito === false || x.usaCredito === false;
      var np = x.rimpeNegocioPopular || /negocio popular/.test(norm([x.regimenProv, x.tipoContribuyenteProv, x.tipoProv].join(' ')));
      if (np) put(A.c.rn, r2(b + b0), 0, nc);
      else { put(sc ? A.c.s15 : A.c.c15, b, iv, nc); put(A.c.z0, b0, 0, nc); }
      tot(A.C, x, nc); A.nC++;
    }
    d.ventas.forEach(function (v) {
      if (v.estado === 'ANULADA' || !enP(v.fecha, per) || dup(v)) return;
      venta(v, !!(v.esNotaCredito || v.codDoc === '04'));
    });
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !enP(g.fecha, per) || dup(g)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
      if (cl === 'REVISAR') A.rev++;
      if (cl === 'NEGOCIO' && !g.gastoPersonal) compra(g, g.codDoc === '04');
    });
    d.compSRI.forEach(function (x) {
      if (!enP(x.fecha, per) || x.personal || x.estado === 'ANULADA' || (x.codDoc !== '04' && x.codDoc !== '05')) return;
      var re = digitos(x.rucEmisor || x.idEmisor); if (x.rol === 'E' && re && !esRuc(re, c)) return;
      if (dup(x)) return;
      if (x.rol === 'E') venta(x, x.codDoc === '04'); else compra(x, x.codDoc === '04');
    });
    return A;
  }

  /* ---------- retenciones emitidas (F103) ---------- */
  var COD103 = { '302': 1, '303': 1, '304': 1, '307': 1, '309': 1, '310': 1, '312': 1, '319': 1, '320': 1, '322': 1, '343': 1, '3440': 1 };
  function casF103(cod, pct) { var k = String(cod || '').trim(); if (COD103[k]) return k; if (k === '344') return '3440'; return (+pct || 0) <= 1 ? '343' : '3440'; }
  function retEmit(c, d, per) {
    var map = {}, lista = [], iva = 0, vE = {}, vC = {};
    function add(cas, base, valor, pct, o) {
      var a = map[cas] = map[cas] || { base: 0, valor: 0 }; a.base = sum(a.base, base); a.valor = sum(a.valor, valor);
      lista.push({ fecha: iso(o.fecha), num: o.num, sujeto: o.sujeto, cas: cas, base: r2(base), pct: pct, valor: r2(valor), clave: o.clave });
    }
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'E' || !enP(x.fecha, per) || x.estado === 'ANULADA' || /Ya contabilizada/.test(x.nota || '')) return;
      var k = claveDe(x); if (k.length === 49) { if (vE[k]) return; vE[k] = 1; } else k = '';
      (x.ret || []).forEach(function (f) {
        if (f.codigo === '1' && cent(f.valor) > 0) add(casF103(f.codRet, f.pct), f.base, f.valor, +f.pct || 0, { fecha: x.fecha, num: x.num, sujeto: x.receptor || x.cliente || x.proveedor || '', clave: k });
        else if (f.codigo === '2') iva = sum(iva, f.valor);
      });
    });
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !enP(g.fecha, per)) return;
      var k = claveDe(g); if (k.length === 49) { if (vC[k]) return; vC[k] = 1; } else k = '';
      iva = sum(iva, g.retIva || 0);
      if (cent(g.retRenta) > 0) { var b = sum(g.base, g.base0), p = b ? r2(g.retRenta / b * 100) : 0; add(casF103('', p), b, g.retRenta, p, { fecha: g.fecha, num: g.num, sujeto: g.prov || '', clave: k }); }
    });
    return { map: map, lista: lista, iva: iva };
  }

  /* ---------- contabilidad desde asientos del ERP ---------- */
  function tipoCta(d, nombre) {
    var k = d.catalogo.filter(function (z) { return z.nom === nombre; })[0], t = k && k.tipo ? norm(k.tipo) : '', cod = k ? String(k.cod || '') : '';
    if (/activo/.test(t)) return 'A'; if (/pasivo/.test(t)) return 'P'; if (/patrimonio|capital/.test(t)) return 'T';
    if (/ingreso|venta/.test(t)) return 'I'; if (/costo/.test(t)) return 'C'; if (/gasto|egreso/.test(t)) return 'G';
    var m = { '1': 'A', '2': 'P', '3': 'T', '4': 'I', '5': 'C', '6': 'G' }[cod.charAt(0)]; if (m) return m;
    var n = norm(nombre);
    if (/caja|banco|cobrar|inventario|credito tributario|anticipo|iva compras|equipo|vehiculo|activo|mueble|edificio/.test(n)) return 'A';
    if (/pagar|prestamo|obligacion|iva ventas|iva cobrado/.test(n)) return 'P';
    if (/capital|patrimonio|resultados acumulados/.test(n)) return 'T';
    if (/venta|ingreso|interes ganado|rendimiento/.test(n)) return 'I';
    if (/costo/.test(n)) return 'C';
    return 'G';
  }
  function contab(d, a) {
    var fin = a + '-12-31', ini = a + '-01-01', acc = {};
    d.asientos.forEach(function (x) {
      var f = iso(x.fecha); if (!f || f > fin) return;
      (x.lineas || x.L || x.detalle || x.items || []).forEach(function (l) {
        var n = l.cuenta || l.nombre; if (!n) return;
        var o = acc[n] = acc[n] || { n: n, t: tipoCta(d, n), bal: 0, per: 0 }, v = cent(l.debe) - cent(l.haber);
        o.bal += v; if (f >= ini) o.per += v;
      });
    });
    var R = { A: [], P: [], T: [], I: [], C: [], G: [], resAcum: 0 };
    Object.keys(acc).forEach(function (k) {
      var o = acc[k], sg = (o.t === 'A' || o.t === 'C' || o.t === 'G') ? 1 : -1;
      if (o.t === 'A' || o.t === 'P' || o.t === 'T') { if (o.bal) R[o.t].push([o.n, sg * o.bal / 100]); }
      else { R.resAcum += -o.bal; if (o.per) R[o.t].push([o.n, sg * o.per / 100]); }
    });
    ['A', 'P', 'T', 'I', 'C', 'G'].forEach(function (t) { R['t' + t] = R[t].reduce(function (s, z) { return s + cent(z[1]); }, 0) / 100; });
    R.resAcum = r2(R.resAcum / 100); R.utilidad = r2(R.tI - R.tC - R.tG);
    return R;
  }
  var RA = [['311', 'Efectivo y equivalentes (caja y bancos)', /caja|banco/], ['321', 'Cuentas y documentos por cobrar', /cobrar|cliente/], ['331', 'Inventarios', /inventario|mercader|materia prima|suministro/],
    ['341', 'Créditos tributarios (IVA, retenciones, anticipos, ISD)', /credito tributario|iva compra|iva en compra|anticipo|retencion/],
    ['411', 'Propiedad, planta y equipo', /equipo|vehiculo|mueble|edificio|terreno|maquinaria|depreciacion|computacion/], ['451', 'Otros activos', null]];
  var RP = [['541', 'Obligaciones laborales (IESS, beneficios sociales)', /iess|sueldo|nomina|beneficio|decimo|salario|vacacion|participacion/],
    ['511', 'Cuentas y documentos por pagar (proveedores)', /proveedor|cuentas por pagar|documentos por pagar|acreedor/],
    ['531', 'Obligaciones tributarias (IVA, retenciones, renta, SRI)', /\biva\b|retencion|impuesto|renta|\bsri\b|tribut/],
    ['521', 'Obligaciones con instituciones financieras', /prestamo|credito bancario|sobregiro|tarjeta|financier/], ['551', 'Otros pasivos', null]];
  var RI = [['6011', 'Ventas y prestación de servicios', /venta|servicio|honorario/], ['6031', 'Rendimientos financieros e intereses', /interes|rendimiento|financier/], ['6051', 'Otros ingresos', null]];
  var RG = [['7110', 'Gastos de personal', /sueldo|salario|nomina|iess|beneficio|decimo|personal/],
    ['7310', 'Gastos financieros, multas e intereses', /interes|financ|comision|mora|multa|\bisd\b|bancari/], ['7210', 'Gastos de operación, administración y ventas', null]];
  function agrup(lista, reglas) {
    var out = reglas.map(function (r) { return { c: r[0], t: r[1], re: r[2], v: 0 }; });
    lista.forEach(function (z) {
      var n = norm(z[0]), dst = null, i;
      for (i = 0; i < out.length; i++) { if (out[i].re && out[i].re.test(n)) { dst = out[i]; break; } }
      if (!dst) dst = out[out.length - 1];
      dst.v = sum(dst.v, z[1]);
    });
    out.sort(function (a, b) { return a.c < b.c ? -1 : 1; });
    return out;
  }
  function noDedu(C) { return C.G.reduce(function (t, z) { return /no deducible/i.test(z[0]) ? sum(t, z[1]) : t; }, 0); }

  /* ---------- renta PN ---------- */
  var CFB_MULT = [7, 9, 11, 14, 17, 20];
  var RIMPE_TRAMOS = [[20000, 0], [30000, 0.01], [50000, 0.0125], [70000, 0.015], [100000, 0.0175], [200000, 0.0185], [300000, 0.02]];
  var RUBROS_GP = [['773', 'Educación', /educ|escolar|colegio|universid|matricula|pension|curso|libro|cultura/], ['774', 'Salud', /salud|medic|farmac|hospital|clinic|dental|odonto|prepagada/],
    ['775', 'Alimentación', /aliment|supermerc|comida|restaur|viveres/], ['776', 'Vivienda', /vivienda|arriendo|alquiler|hipotec|predial|inmueble/],
    ['777', 'Vestimenta', /vest|ropa|calzado|prenda/], ['796', 'Turismo', /turis|hotel|hospedaje|viaje|aerolinea|pasaje/]];
  var R_ACT = [['611', '631', 'EMP', 'Actividad empresarial'], ['612', '632', 'PRO', 'Libre ejercicio profesional'], ['614', '634', 'ARR', 'Arriendo de inmuebles']];
  function irLORTI(base, y) {
    var T = tablaIR(y), ant = 0, imp = 0, i;
    /* con impuesto a la fracción básica: cálculo oficial por tramo */
    if (T[0].length > 2) {
      for (i = 0; i < T.length - 1 && base > T[i][0]; i++) ant = T[i][0];
      return r2(T[i][2] + Math.max(0, base - ant) * T[i][1]);
    }
    for (i = 0; i < T.length; i++) { if (base <= ant) break; imp += (Math.min(base, T[i][0]) - ant) * T[i][1]; ant = T[i][0]; }
    return r2(imp);
  }
  function rimpeImp(ing) {
    var i; if (ing <= 20000) return 0;
    for (i = 1; i < RIMPE_TRAMOS.length; i++) { if (ing <= RIMPE_TRAMOS[i][0]) return r2(ing * RIMPE_TRAMOS[i][1]); }
    return r2(ing * 0.02);
  }
  function rimpeAuto(c) { var t = norm([c.regimen, c.tipoContribuyente, c.rimpe, c.categoria].join(' ')); return /rimpe/.test(t) && /emprendedor/.test(t); }
  function gpRubros(d, a) {
    var m = {}, otros = 0;
    d.compras.forEach(function (x) {
      if (x.estado === 'ANULADA' || !enP(x.fecha, a)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(x) : (x.clasificacion || ''); if (cl !== 'PERSONAL' && !x.gastoPersonal) return;
      var cf = x.clasifV2 || {}; if (cf.perfil === 'CONSUMIDOR_FINAL' || digitos(x.idReceptor || cf.receptorId) === '9999999999999') return;
      var v = x.total != null ? x.total : sum(x.base, x.base0, x.iva), hit = null;
      /* catPersonal es el campo del ERP (modulos-02); los demás son respaldo del clasificador v2. Gana el primero que sea un rubro. */
      [x.catPersonal, x.catPersonalV2, cf.rubro, x.rubro, x.categoria].forEach(function (cat) {
        var k = norm(cat); RUBROS_GP.forEach(function (r) { if (!hit && r[2].test(k)) hit = r[0]; });
      });
      if (hit) m[hit] = sum(m[hit] || 0, v); else otros = sum(otros, v);
    });
    return { m: m, otros: otros };
  }

  /* ---------- motor de casilleros (valor calculado u override editado) ---------- */
  function K(c, f, o) { var k = { c: c, f: f }; if (o) for (var p in o) if (Object.prototype.hasOwnProperty.call(o, p)) k[p] = o[p]; return k; }
  function KV(c, v, o) { return K(c, function () { return v; }, o); }
  function RW(t, cs, tot) { return { t: t, cs: cs, tot: tot ? 1 : 0 }; }
  function HH(t) { return { h: t }; }
  function motor(F, sim, ov) {
    var defs = {}, memo = {}, pila = {};
    F.secs.forEach(function (S) { S.rows.forEach(function (r) { (r.cs || []).forEach(function (k) { if (k.c) defs[k.c] = k; }); }); });
    function n1(k, v) {
      var t = k.t || 'm'; if (t === 'sel') return String(v == null ? '' : v);
      v = parseFloat(v); if (!isFinite(v)) v = 0;
      if (t === 'int') return Math.max(0, Math.round(v));
      if (t === 'fac') return Math.round(v * 10000) / 10000;
      return r2(v);
    }
    function G(c) {
      var k = defs[c]; if (!k) return 0;
      if (Object.prototype.hasOwnProperty.call(memo, c)) return memo[c];
      if (pila[c]) return 0;
      pila[c] = 1;
      var v = (ov && Object.prototype.hasOwnProperty.call(ov, c) && (k.ed || sim)) ? ov[c] : (k.f ? k.f(G) : 0);
      pila[c] = 0; return (memo[c] = n1(k, v));
    }
    Object.keys(defs).forEach(G);
    return { G: G, V: memo, ovOn: function (c) { var k = defs[c]; return !!(k && ov && Object.prototype.hasOwnProperty.call(ov, c) && (k.ed || sim)); } };
  }

  /* ---------- F104 ---------- */
  function sinTrans(c, per) { var J = window.JV_FORMULARIOS; return !!(J && J.sinTransPrevio && J.sinTransPrevio(c, per)); }
  function calcF104(c, d, s, per, depth, L) { var F = defF104(c, d, s, per, depth, L); return { F: F, M: motor(F, !!s.sim, ovDe(s, 'F104', per)) }; }
  /* Diagnóstico de crédito tributario: meses presentados en $0.00 antes del período y crédito propio de cada mes según el ERP. */
  function diagCredito(c, d, s, per, L) {
    var J = window.JV_FORMULARIOS, H = J && J.historialIVA ? J.historialIVA(c) : {};
    var prev = Object.keys(H).filter(function (p) { return p < per; }).sort();
    var ceros = prev.filter(function (p) { return H[p]; });
    if (!ceros.length) return '';
    var ult = prev[prev.length - 1], ini = String(c.fechaInicioActividades || '').slice(0, 7);
    var lista = [], previos = [], conVentas = [], noArr = 0, x, nota;
    ceros.forEach(function (p) {
      if (ini && p < ini) { previos.push(p); return; }
      var V = calcF104(c, d, s, p, 0, L).M.V, v = sum(V['564'], -V['499'], V['609']);
      if (V['499'] > 0) conVentas.push(p);
      if (v > 0) { lista.push(p + ': $' + fm(v)); noArr = sum(noArr, v); }
    });
    if (H[ult]) { x = 0; nota = 'último período presentado ' + ult + ', en $0.00'; }
    else {
      var U = calcF104(c, d, s, ult, DEPTH, L).M.V;
      x = sum(U['615'], U['617']); nota = 'último período presentado ' + ult + '; valor CALCULADO por el ERP porque el historial SRI no trae importes: confírmelo en los Cas. 615/617 de esa declaración';
    }
    return '<div class="of-box of-warn"><b>💡 Diagnóstico y Recomendación de Crédito Tributario</b><br>' +
      'Los <b>Cas. 605/606</b> deben coincidir con los <b>Cas. 615/617</b> de la última declaración presentada (' + esc(ult) + ').<br>' +
      'a) Saldo seguro a arrastrar (605 + 606): <b>$' + fm(x) + '</b> <span>(' + esc(nota) + ')</span><br>' +
      'b) Crédito tributario retenido en meses declarados en cero (recuperable vía sustitutivas), según el ERP: <b>$' + fm(noArr) + '</b> (' + esc(lista.length ? lista.join(' · ') : 'sin crédito registrado en el ERP') + '). Meses declarados en $0.00: ' + esc(ceros.join(', ')) + '.<br>' +
      'c) Solución recomendada: <i>"Mantenga el saldo declarado en los Cas. 605/606 para evitar inconsistencias. Para recuperar los $' + fm(noArr) + ', presente declaraciones sustitutivas de los períodos en cero antes de arrastrarlos."</i>' +
      (previos.length ? '<br>Excluidos por ser previos al inicio del RUC: ' + esc(previos.join(', ')) + '.' : '') +
      (conVentas.length ? '<br><b>Atención:</b> el ERP registra ventas con IVA en meses declarados en $0.00 (' + esc(conVentas.join(', ')) + '): revise esas declaraciones.' : '') + '</div>';
  }
  function defF104(c, d, s, per, depth, L) {
    var A = agregar(c, d, per), RT = totRet(c, L, per), fs = legacy(c), ant = 0, prevV = null, E = retEmit(c, d, per);
    /* Si hay meses en $0.00 en el historial, se arrastra el saldo de la última declaración presentada (salvo «Acumulado ERP»). */
    var J = window.JV_FORMULARIOS, H = J && J.historialIVA ? J.historialIVA(c) : {};
    var prevH = Object.keys(H).filter(function (p) { return p < per; }).sort();
    var usarUlt = peek(s, 'F104', per).saldo !== 'ERP' && prevH.some(function (p) { return H[p]; });
    if (depth > 0) prevV = calcF104(c, d, s, usarUlt ? prevH[prevH.length - 1] : prevPer(per), depth - 1, L).M.V;
    if (fs && fs.f104 && fs.f104[per]) ant = r2(fs.f104[per].credAnt || 0);
    var cero = peek(s, 'F104', per).saldo !== 'ERP' && sinTrans(c, per);
    function tri(t, cods, o) { var cs = []; cods.forEach(function (cd, i) { cs.push(KV(cd, [o.br, o.ne, o.iv][i])); }); return RW(t, cs); }
    var V = A.v, Q = A.c, T3 = ['Valor bruto', 'Valor neto', 'Impuesto generado'], T3a = ['Valor bruto', 'Valor neto', 'Impuesto / crédito'];
    var s1 = { t: '1. RESUMEN DE VENTAS Y OTRAS OPERACIONES DEL PERÍODO (Cas. 401-499)', cols: T3, rows: [
      tri('Ventas locales gravadas tarifa 15%', ['401', '411', '421'], V.g15),
      tri('Ventas locales tarifa 0% que NO dan derecho a crédito tributario', ['403', '413', '423'], V.s0),
      tri('Ventas locales tarifa 0% que SÍ dan derecho a crédito tributario', ['405', '415', '425'], V.c0),
      tri('Exportaciones de bienes y servicios', ['407', '417'], V.ex),
      tri('Reembolsos como intermediario', ['434', '444', '454'], V.re),
      RW('TOTAL VENTAS Y OTRAS OPERACIONES', [K('409', function (G) { return SG(G, ['401', '403', '405', '407', '434']); }), K('419', function (G) { return SG(G, ['411', '413', '415', '417', '444']); }),
        K('429', function (G) { return SG(G, ['421', '423', '425', '454']); })], 1),
      HH('Liquidación del IVA generado'),
      RW('Impuesto a liquidar del mes anterior (ventas con pago diferido)', [KV('482', 0, { ed: 1 })]),
      RW('Impuesto a liquidar de este mes (total impuesto generado, Cas. 429)', [K('483', function (G) { return G('429'); })]),
      RW('Ajustes de IVA (devuelto / descontado / otros)', [KV('484', 0, { ed: 1 })]),
      RW('TOTAL IMPUESTO A LIQUIDAR EN ESTE MES', [K('499', function (G) { return SG(G, ['482', '483', '484']); })], 1),
      HH('Informativos'),
      RW('Informativo · N° de comprobantes de venta del período', [KV('111', A.nV, { t: 'int' })]),
      RW('Informativo · Notas de crédito emitidas (valor)', [KV('113', A.ncV)])] };
    var s2 = { t: '2. RESUMEN DE ADQUISICIONES Y PAGOS DEL PERÍODO (Cas. 500-565)', cols: T3a, rows: [
      tri('Adquisiciones locales gravadas tarifa 15% con derecho a crédito tributario', ['500', '510', '520'], Q.c15),
      tri('Adquisiciones locales gravadas tarifa 15% SIN derecho a crédito tributario', ['502', '512', '522'], Q.s15),
      tri('Adquisiciones locales tarifa 0% / exentas / no objeto', ['507', '517'], Q.z0),
      tri('Adquisiciones a contribuyentes RIMPE Negocio Popular', ['508', '518'], Q.rn),
      RW('TOTAL ADQUISICIONES Y PAGOS', [K('509', function (G) { return SG(G, ['500', '502', '507', '508']); }), K('519', function (G) { return SG(G, ['510', '512', '517', '518']); }),
        K('529', function (G) { return SG(G, ['520', '522']); })], 1),
      HH('Crédito tributario aplicable'),
      RW('Factor de proporcionalidad para crédito tributario (ventas con derecho / ventas totales)', [K('563', function (G) {
        var den = sum(G('419'), -G('444')), num = SG(G, ['411', '415', '417']); return den > 0 ? Math.min(1, Math.max(0, num / den)) : 1;
      }, { t: 'fac' })]),
      RW('Crédito tributario aplicable en este período (Cas. 520 x factor)', [K('564', function (G) { return r2(G('520') * G('563')); })]),
      RW('IVA en adquisiciones no considerado crédito tributario (al costo / gasto)', [K('565', function (G) { return Math.max(0, sum(G('529'), -G('564'))); })]),
      HH('Informativos'),
      RW('Informativo · N° de comprobantes de compra del período', [KV('115', A.nC, { t: 'int' })]),
      RW('Informativo · Compras en REVISAR no incluidas (N°)', [KV('117', A.rev, { t: 'int' })]),
      RW('Informativo · IVA retenido a proveedores (hasta nov. / 1er sem. 2026 en F104; desde dic. / 2do sem. 2026 aparte, código 2042/2043)', [KV('119', E.iva)])] };
    var s3 = { t: '3. RESUMEN IMPOSITIVO (Cas. 601-999)', cols: ['Valor'], rows: [
      RW('Impuesto causado (499 - 564, si es mayor a cero)', [K('601', function (G) { return Math.max(0, sum(G('499'), -G('564'))); })], 1),
      RW('Crédito tributario aplicable en este período (564 - 499, si es mayor a cero)', [K('602', function (G) { return Math.max(0, sum(G('564'), -G('499'))); })]),
      RW('Saldo crédito tributario del mes anterior por adquisiciones e importaciones (arrastre automático Cas. 615 anterior · editable)', [K('605', function () { return cero ? 0 : (prevV && prevV['615'] > 0) ? prevV['615'] : ant; }, { ed: 1 })]),
      RW('Saldo crédito tributario del mes anterior por retenciones de IVA (arrastre automático Cas. 617 anterior · editable)', [K('606', function () { return cero ? 0 : prevV ? prevV['617'] : 0; }, { ed: 1 })]),
      RW('Retenciones de IVA que le han sido efectuadas en este período (automático desde XML codDoc 07)', [KV('609', RT.iva)]),
      RW('Saldo crédito tributario para el próximo mes por adquisiciones e importaciones', [K('615', function (G) { return Math.max(0, sum(G('602'), G('605'), -G('601'))); })], 1),
      RW('Saldo crédito tributario para el próximo mes por retenciones de IVA', [K('617', function (G) {
        var rem1 = Math.max(0, sum(G('601'), -G('602'), -G('605'))); return Math.max(0, sum(G('606'), G('609'), -rem1));
      })], 1),
      RW('Subtotal a pagar', [K('620', function (G) { var rem1 = Math.max(0, sum(G('601'), -G('602'), -G('605'))); return Math.max(0, sum(rem1, -G('606'), -G('609'))); })], 1),
      RW('Subtotal a pagar tras compensaciones (620 - 859)', [K('699', function (G) { return Math.max(0, sum(G('620'), -G('859'))); })], 1),
      RW('(-) Compensaciones / otros créditos', [KV('859', 0, { ed: 1 })]),
      RW('(-) Pago previo', [KV('890', 0, { ed: 1 })]),
      RW('Total impuesto a pagar', [K('902', function (G) { return Math.max(0, sum(G('699'), -G('890'))); })]),
      RW('Interés por mora', [KV('903', 0, { ed: 1 })]), RW('Multa', [KV('904', 0, { ed: 1 })]),
      RW('TOTAL PAGADO', [K('999', function (G) { return SG(G, ['902', '903', '904']); })], 1)] };
    return { titulo: 'FORMULARIO 104 · DECLARACIÓN DEL IMPUESTO AL VALOR AGREGADO (IVA)', secs: [s1, s2, s3], A: A, prevOk: !!prevV };
  }

  /* ---------- F103 ---------- */
  var F103R = [['302', 'En relación de dependencia que supera o no la base desgravada'], ['303', 'Honorarios profesionales y demás pagos por servicios relacionados con el título profesional'],
    ['304', 'Servicios donde predomina el intelecto no relacionados con el título profesional'], ['307', 'Servicios donde predomina la mano de obra'],
    ['309', 'Servicios prestados por medios de comunicación y agencias de publicidad'], ['310', 'Transporte privado de pasajeros o público/privado de carga'],
    ['312', 'Transferencia de bienes muebles de naturaleza corporal'], ['319', 'Arrendamiento mercantil'], ['320', 'Arrendamiento de bienes inmuebles'],
    ['322', 'Seguros y reaseguros (primas y cesiones)'], ['343', 'Otras retenciones aplicables el 1%'], ['3440', 'Otras retenciones aplicables el 2,75%']];
  function defF103(c, d, s, per) {
    var E = retEmit(c, d, per), bases = [], rets = [];
    var rows = F103R.map(function (r) {
      var cb = r[0], cr = cb === '3440' ? '3940' : String(+cb + 50), man = cb === '302'; bases.push(cb); rets.push(cr);
      return RW(r[1], [K(cb, function () { return (E.map[cb] || { base: 0 }).base; }, { ed: man }), K(cr, function () { return (E.map[cb] || { valor: 0 }).valor; }, { ed: man })]);
    });
    rows.push(RW('SUBTOTAL OPERACIONES EFECTUADAS EN EL PAÍS', [K('349', function (G) { return SG(G, bases); }), K('399', function (G) { return SG(G, rets); })], 1));
    var s1 = { t: '1. RETENCIONES EN LA FUENTE DEL IMPUESTO A LA RENTA (Cas. 302-399)', cols: ['Base imponible', 'Valor retenido'], rows: rows };
    var s2 = { t: '2. RESUMEN DE PAGO (Cas. 902-999)', cols: ['Valor'], rows: [
      RW('Informativo · IVA retenido en el período (se liquida con el IVA)', [KV('_ivaRet', E.iva, { show: '' })]),
      RW('Total retenciones de renta efectuadas (Cas. 399)', [K('_t399', function (G) { return G('399'); }, { show: '399' })], 1),
      RW('(-) Pago previo', [KV('890', 0, { ed: 1 })]),
      RW('Total impuesto a pagar', [K('902', function (G) { return Math.max(0, sum(G('399'), -G('890'))); })], 1),
      RW('Interés por mora', [KV('903', 0, { ed: 1 })]), RW('Multa', [KV('904', 0, { ed: 1 })]),
      RW('TOTAL PAGADO', [K('999', function (G) { return SG(G, ['902', '903', '904']); })], 1)] };
    return { titulo: 'FORMULARIO 103 · DECLARACIÓN DE RETENCIONES EN LA FUENTE DEL IMPUESTO A LA RENTA', secs: [s1, s2], E: E };
  }

  /* ---------- F102 ---------- */
  function defF102(c, d, s, a, L) {
    var ay = +a, pk = peek(s, 'F102', a), fs = legacy(c) || {}, lg = (fs.f102 && fs.f102[a]) || {};
    var reg = pk.reg || lg.reg || 'AUTO', rim = reg === 'RIMPE' ? true : (reg === 'GENERAL' ? false : rimpeAuto(c));
    var oblig = pk.oblig != null ? !!pk.oblig : !!fs.oblig, act = pk.act || lg.act || 'EMP';
    var A = agregar(c, d, a), RT = totRet(c, L, a), c851v = cas851(c, L, ay), C = oblig ? contab(d, a) : null;
    var ingERP = sum(A.V.base, A.V.base0), gasERP = sum(A.C.base, A.C.base0, RT.isdGasto);
    var gp = gpRubros(d, a), fb = tablaIR(ay)[0][0], cfbD = PARAM.cfb[ay] || PARAM.cfb[2026];
    var ln = function (k) { var v = parseFloat(lg[k]); return isFinite(v) ? v : 0; };
    var cRet = rim ? '865' : '845', cPag = rim ? '868' : '855', cFav = rim ? '869' : '856';
    function fc(G) { return G('768') === 'SI' ? 2 : 1; }
    function capR(code, G) { return code === '774' ? 1.3 * fb * fc(G) : 0.325 * fb; }
    function dedRub(G) { var t = 0; RUBROS_GP.forEach(function (r) { t = sum(t, Math.min(G(r[0]), capR(r[0], G))); }); return t; }
    function capTot(G) { var n = Math.min(5, Math.max(0, parseInt(G('767'), 10) || 0)); return r2(CFB_MULT[n] * G('_cfb') * fc(G)); }
    function lim50(G) { return r2((oblig ? sum(C.tI, G('659')) : G('659')) * 0.5); }

    var A1 = [HH('Rentas gravadas no registradas en contabilidad' + (oblig ? ' · con contabilidad activa los valores del ERP se reportan en el Bloque E' : ''))];
    R_ACT.forEach(function (r) {
      var au = !oblig && r[2] === act;
      A1.push(RW(r[3] + ' · ingresos' + (au ? ' (automático: ventas netas del ERP)' : ''), [K(r[0], function () { return au ? ingERP : ln('i' + r[0]); }, { ed: !au })]));
      A1.push(RW(r[3] + ' · costos y gastos deducibles' + (au ? ' (automático: compras de negocio + ISD gasto)' : ''), [K(r[1], function () { return au ? gasERP : ln('g' + r[1]); }, { ed: !au })]));
    });
    A1.push(RW('Rendimientos financieros gravados', [K('618', function () { return ln('c618'); }, { ed: 1 })]));
    A1.push(RW('Subtotal ingresos gravados', [K('659', function (G) { return SG(G, ['611', '612', '614', '618']); })], 1));
    A1.push(RW('Subtotal costos y gastos deducibles', [K('669', function (G) { return SG(G, ['631', '632', '634']); })], 1));
    A1.push(RW('Utilidad / (pérdida) de rentas no registradas en contabilidad (659 - 669)', [K('_netoA', function (G) { return sum(G('659'), -G('669')); })], 1));

    var B1 = [HH('Rentas exentas'),
      RW('Rendimientos financieros exentos (intereses bancarios)', [K('684', function () { return ln('c684'); }, { ed: 1 })]),
      RW('Décimos tercero y cuarto sueldo / Fondos de reserva', [K('685', function () { return ln('c685'); }, { ed: 1 })]),
      RW('Total rentas exentas', [K('689', function (G) { return sum(G('684'), G('685')); })], 1),
      HH('Cargas familiares y enfermedades catastróficas'),
      RW('Número de cargas familiares', [K('767', function () { return Math.max(0, parseInt(lg.c767, 10) || 0); }, { ed: 1, t: 'int' })]),
      RW('Enfermedad catastrófica, rara o huérfana (contribuyente o cargas)', [K('768', function () { return lg.c768 === 'SI' ? 'SI' : 'NO'; }, { ed: 1, t: 'sel', o: [['NO', 'No'], ['SI', 'Sí']] })]),
      RW('Número de personas con enfermedad catastrófica', [K('771', function () { return Math.max(0, parseInt(lg.c771, 10) || 0); }, { ed: 1, t: 'int' })]),
      HH('Gastos personales · cruce automático con el Anexo AGP del ERP (editable)')];
    RUBROS_GP.forEach(function (r) { B1.push(RW(r[1] + ' (AGP del ERP)', [K(r[0], function () { return sum(gp.m[r[0]] || 0, ln('x' + r[0])); }, { ed: 1 })])); });
    B1.push(RW('Total gastos personales', [K('797', function (G) { return SG(G, RUBROS_GP.map(function (r) { return r[0]; })); })], 1));
    B1.push(RW('Gastos personales sin rubro reconocido (no incluidos; clasifíquelos en el AGP)', [KV('_otros', gp.otros)]));
    B1.push(RW('Canasta Familiar Básica ' + a + ' (parámetro SRI)', [K('_cfb', function () { return cfbD; }, { ed: 1 })]));
    B1.push(RW('Límite total deducible (cargas x CFB; máximo 50% de ingresos gravados)', [K('_lim', function (G) { return Math.min(capTot(G), lim50(G)); })]));
    B1.push(RW('Gastos personales deducibles tras límites por rubro y total', [K('_ded', function (G) { return Math.max(0, Math.min(dedRub(G), capTot(G), lim50(G))); })]));
    B1.push(RW('Rebaja por gastos personales (' + Math.round(PARAM.rebaja * 100) + '% del deducible' + (rim ? ' · no aplica en RIMPE' : '') + ')', [K('828', function (G) { return rim ? 0 : r2(G('_ded') * PARAM.rebaja); })], 1));

    var C1 = [HH('Base imponible e impuesto causado'),
      RW('Base imponible gravada' + (oblig ? ' (Bloque A neto + base de conciliación tributaria)' : ' (659 - 669)'), [K('832', function (G) { return Math.max(0, sum(G('_netoA'), oblig ? G('730') : 0)); })], 1),
      RW('Impuesto causado · Régimen General (tabla LORTI ' + a + ')' + (rim ? ' · no aplica (RIMPE)' : ''), [K('839', function (G) { return rim ? 0 : (G('_impMan') > 0 ? G('_impMan') : irLORTI(G('832'), ay)); })]),
      RW('Impuesto RIMPE Emprendedor' + (rim ? '' : ' · no aplica (Régimen General)'), [K('827', function (G) { return rim ? (G('_impMan') > 0 ? G('_impMan') : rimpeImp(G('659'))) : 0; })]),
      RW('Impuesto causado manual (opcional; 0 = cálculo automático)', [K('_impMan', function () { return ln('impCausado'); }, { ed: 1 })]),
      RW('(-) Rebaja por gastos personales', [K('_r828', function (G) { return G('828'); }, { show: '828' })]),
      RW('Impuesto causado mayor a rebaja', [K('842', function (G) { return rim ? 0 : Math.max(0, sum(G('839'), -G('828'))); })], 1),
      HH('Créditos tributarios (cruce automático)'),
      RW('(-) Retenciones en la fuente de renta recibidas (automático desde XML codDoc 07)', [KV(cRet, RT.renta)]),
      RW('(-) Retenciones en relación de dependencia', [K('846', function () { return ln('c846'); }, { ed: 1 })]),
      RW('(-) Crédito tributario de años anteriores', [K('850', function () { return ln('c850'); }, { ed: 1 })]),
      RW('(-) Crédito tributario por ISD en importaciones (listado CPT · desde control ISD-CPT)', [KV('851', c851v)]),
      RW('Total créditos tributarios', [K('_cred', function (G) { return SG(G, [cRet, '846', '850', '851']); })], 1),
      HH('Resultado de la liquidación'),
      RW('Total impuesto a pagar', [K(cPag, function (G) { return Math.max(0, sum(rim ? G('827') : G('842'), -G('_cred'))); })], 1),
      RW('Saldo a favor del contribuyente', [K(cFav, function (G) { return Math.max(0, sum(G('_cred'), -(rim ? G('827') : G('842')))); })], 1),
      HH('Valores a pagar'),
      RW('(-) Pago previo', [K('890', function () { return ln('c890'); }, { ed: 1 })]),
      RW('Total impuesto a pagar', [K('902', function (G) { return Math.max(0, sum(G(cPag), -G('890'))); })]),
      RW('Interés por mora', [K('903', function () { return ln('c903'); }, { ed: 1 })]), RW('Multa', [K('904', function () { return ln('c904'); }, { ed: 1 })]),
      RW('TOTAL PAGADO', [K('999', function (G) { return SG(G, ['902', '903', '904']); })], 1)];

    var gg = oblig ? agrup(C.G, RG).filter(function (z) { return z.c === '7310'; })[0] : null, gFin = oblig ? (gg ? gg.v : 0) : RT.isdGasto;
    var D1 = [RW('Ingresos operacionales · ventas con IVA (ERP)', [KV('1005', A.V.base)]), RW('Ingresos operacionales · ventas tarifa 0% (ERP)', [KV('1010', A.V.base0)]),
      RW('Otros ingresos (rentas gravadas y exentas no provenientes de ventas del ERP)', [K('1015', function (G) { return Math.max(0, sum(oblig ? C.tI : sum(G('659'), G('689')), -G('1005'), -G('1010'))); })]),
      RW('Total ingresos', [K('_totIng', function (G) { return SG(G, ['1005', '1010', '1015']); })], 1),
      RW('Costo de ventas' + (oblig ? '' : ' (el ERP no separa costo de gasto: las compras de negocio se presentan en gastos)'), [KV('1020', oblig ? C.tC : 0)]),
      RW('Utilidad bruta', [K('1025', function (G) { return sum(G('_totIng'), -G('1020')); })], 1),
      RW('Gastos operacionales (administración y ventas)', [K('1030', function (G) { return sum(oblig ? C.tG : G('669'), -gFin); })]),
      RW('Gastos financieros y otros (incl. ISD gasto)', [KV('1035', gFin)]),
      RW('Utilidad operacional', [K('1040', function (G) { return sum(G('1025'), -G('1030')); })], 1),
      RW('Utilidad antes de impuesto a la renta', [K('1075', function (G) { return sum(G('1040'), -G('1035')); })], 1),
      RW('(-) Impuesto causado (' + (rim ? 'RIMPE 827' : 'neto de rebaja 828') + ')', [K('_impD', function (G) { return rim ? G('827') : G('842'); }, { show: '839' })]),
      RW('UTILIDAD NETA', [K('1099', function (G) { return sum(G('1075'), -G('_impD')); })], 1)];

    var secs = [{ t: 'BLOQUE A · RENTAS GRAVADAS NO REGISTRADAS EN CONTABILIDAD (Cas. 611-669)', cols: ['Valor'], rows: A1 },
      { t: 'BLOQUE B · RENTAS EXENTAS Y GASTOS PERSONALES (Cas. 684-828)', cols: ['Valor'], rows: B1 },
      { t: 'BLOQUE C · RESUMEN IMPOSITIVO (Cas. 832-999)', cols: ['Valor'], rows: C1 },
      { t: 'BLOQUE D · RESUMEN FINANCIERO (Cas. 1005-1099)', cols: ['Valor'], rows: D1 }], dif = 0;
    if (oblig) {
      var AA = agrup(C.A, RA), PP = agrup(C.P, RP), II = agrup(C.I, RI), GG = agrup(C.G, RG), pc = 0, pr = 0;
      C.T.forEach(function (z) { if (/capital|aporte|socio|accion/.test(norm(z[0]))) pc = sum(pc, z[1]); else pr = sum(pr, z[1]); });
      var mp = function (x) { return RW(x.t, [KV(x.c, x.v)]); }, cod = function (arr) { return arr.map(function (x) { return x.c; }); };
      var e1 = [HH('ACTIVO')].concat(AA.map(mp), [RW('Total activo', [K('499', function (G) { return SG(G, cod(AA)); })], 1), HH('PASIVO')], PP.map(mp), [RW('Total pasivo', [K('599', function (G) { return SG(G, cod(PP)); })], 1), HH('PATRIMONIO'),
        RW('Capital y aportes', [KV('_pc', pc)]), RW('Reservas y otras cuentas patrimoniales', [KV('_pr', pr)]), RW('Resultados acumulados de ejercicios anteriores', [KV('_ra', sum(C.resAcum, -C.utilidad))]),
        RW('Resultado del ejercicio', [KV('_re', C.utilidad)]), RW('Total patrimonio', [K('698', function (G) { return SG(G, ['_pc', '_pr', '_ra', '_re']); })], 1),
        RW('Total pasivo + patrimonio', [K('699', function (G) { return sum(G('599'), G('698')); })], 1)]);
      var e2 = [HH('INGRESOS')].concat(II.map(mp), [RW('Total ingresos', [K('6999', function (G) { return SG(G, cod(II)); })], 1), HH('COSTOS Y GASTOS'), RW('Costo de ventas y producción', [KV('7010', C.tC)])], GG.map(mp),
        [RW('Total costos y gastos', [K('7999', function (G) { return sum(G('7010'), SG(G, cod(GG))); })], 1),
          RW('Utilidad del ejercicio', [K('701', function (G) { return Math.max(0, sum(G('6999'), -G('7999'))); })], 1), RW('Pérdida del ejercicio', [K('702', function (G) { return Math.max(0, sum(G('7999'), -G('6999'))); })], 1)]);
      var e3 = [RW('Utilidad / (pérdida) contable del ejercicio (Estado de Resultados del ERP)', [KV('703', r2(C.utilidad))]),
        RW('(-) 15% participación de trabajadores', [K('704', function () { return ln('c704'); }, { ed: 1 })]), RW('(-) Rentas exentas (Cas. 689)', [K('705', function (G) { return G('689'); })]),
        RW('(-) Otras deducciones / amortización de pérdidas', [K('706', function () { return ln('c706'); }, { ed: 1 })]), RW('(+) Gastos no deducibles registrados (multas e intereses SRI · automático)', [KV('707', noDedu(C))]),
        RW('(+) Otros gastos no deducibles', [K('708', function () { return ln('c708'); }, { ed: 1 })]),
        RW('Base imponible conciliada', [K('720', function (G) { return sum(G('703'), -G('704'), -G('705'), -G('706'), G('707'), G('708')); })], 1),
        RW('Pérdida sujeta a amortización', [K('725', function (G) { return G('720') < 0 ? r2(-G('720')) : 0; })]), RW('Base imponible aplicada al Cas. 832', [K('730', function (G) { return Math.max(0, G('720')); })], 1)];
      secs.push({ t: 'BLOQUE E.1 · ESTADO DE SITUACIÓN FINANCIERA (Cas. 311-699) · al 31/12/' + a, cols: ['Valor'], rows: e1 }, { t: 'BLOQUE E.2 · ESTADO DE RESULTADOS (Cas. 6011-7999) · año ' + a, cols: ['Valor'], rows: e2 },
        { t: 'BLOQUE E.3 · CONCILIACIÓN TRIBUTARIA (Cas. 701-730)', cols: ['Valor'], rows: e3 });
      dif = r2(C.tA - C.tP - C.tT - C.resAcum);
    }
    var ctl = '<div class="of-bar"><label>Régimen: <select class="of-in" style="width:auto" data-of-sw="reg">' + [['AUTO', 'Automático (' + (rim ? 'RIMPE Emprendedor' : 'General') + ')'], ['GENERAL', 'General'], ['RIMPE', 'RIMPE Emprendedor']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === reg ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label>Ventas del ERP como: <select class="of-in" style="width:auto" data-of-sw="act"' + (oblig ? ' disabled' : '') + '>' + R_ACT.map(function (r) { return '<option value="' + r[2] + '"' + (r[2] === act ? ' selected' : '') + '>' + esc(r[3] + ' (' + r[0] + '/' + r[1] + ')') + '</option>'; }).join('') + '</select></label>' +
      '<label><b><input type="checkbox" data-of-sw="oblig"' + (oblig ? ' checked' : '') + '> Obligado a llevar contabilidad (&gt; $300.000)</b></label></div>';
    var av = '';
    if (ingERP > 300000 && !oblig) av += '<div class="of-box of-warn">Ingresos del año superiores a $300.000: active "Obligado a llevar contabilidad".</div>';
    if (A.rev) av += '<div class="of-box of-warn">' + A.rev + ' compra(s) en REVISAR no incluidas en el cruce.</div>';
    if (dif) av += '<div class="of-box of-warn">El balance no cuadra por $' + fm(dif) + ': revise las cuentas sin clasificar en el plan de cuentas.</div>';
    return { titulo: 'FORMULARIO 102 · DECLARACIÓN DEL IMPUESTO A LA RENTA PERSONAS NATURALES Y SUCESIONES INDIVISAS', secs: secs, ctl: ctl, avisos: av, rim: rim, oblig: oblig, c851: c851v, cRet: cRet, cFav: cFav };
  }

  /* ---------- F101 ---------- */
  function defF101(c, d, s, a, L) {
    var ay = +a, fs = legacy(c) || {}, lg = (fs.f101 && fs.f101[a]) || {}, C = contab(d, a), RT = totRet(c, L, a), c851v = cas851(c, L, ay);
    var AA = agrup(C.A, RA), PP = agrup(C.P, RP), II = agrup(C.I, RI), GG = agrup(C.G, RG), pc = 0, pr = 0;
    C.T.forEach(function (z) { if (/capital|aporte|socio|accion/.test(norm(z[0]))) pc = sum(pc, z[1]); else pr = sum(pr, z[1]); });
    var mp = function (x) { return RW(x.t, [KV(x.c, x.v)]); }, cod = function (arr) { return arr.map(function (x) { return x.c; }); };
    var tar = lg.tarifa != null && isFinite(+lg.tarifa) ? +lg.tarifa : 25;
    var s1 = { t: 'ACTIVO (Cas. 311-499) · al 31/12/' + a, cols: ['Valor'], rows: AA.map(mp).concat([RW('TOTAL ACTIVO', [K('499', function (G) { return SG(G, cod(AA)); })], 1)]) };
    var s2 = { t: 'PASIVO Y PATRIMONIO (Cas. 511-699)', cols: ['Valor'], rows: [HH('PASIVO')].concat(PP.map(mp), [RW('TOTAL PASIVO', [K('599', function (G) { return SG(G, cod(PP)); })], 1), HH('PATRIMONIO'),
      RW('Capital suscrito / asignado y aportes', [KV('601', pc)]), RW('Reservas y otras cuentas patrimoniales', [KV('621', pr)]), RW('Resultados acumulados de ejercicios anteriores', [KV('631', sum(C.resAcum, -C.utilidad))]),
      RW('Resultado del ejercicio', [KV('691', C.utilidad)]), RW('TOTAL PATRIMONIO', [K('698', function (G) { return SG(G, ['601', '621', '631', '691']); })], 1),
      RW('TOTAL PASIVO + PATRIMONIO', [K('699', function (G) { return sum(G('599'), G('698')); })], 1),
      RW('Diferencia de balance (activo - pasivo - patrimonio) · debe ser 0', [K('_dif', function (G) { return sum(G('499'), -G('699')); })])]) };
    var s3 = { t: 'ESTADO DE RESULTADOS INTEGRAL (Cas. 6011-7999) · año ' + a, cols: ['Valor'], rows: [HH('INGRESOS')].concat(II.map(mp), [RW('TOTAL INGRESOS', [K('6999', function (G) { return SG(G, cod(II)); })], 1),
      HH('COSTOS Y GASTOS'), RW('Costo de ventas y producción', [KV('7010', C.tC)])], GG.map(mp), [RW('TOTAL COSTOS Y GASTOS', [K('7999', function (G) { return sum(G('7010'), SG(G, cod(GG))); })], 1)]) };
    var s4 = { t: 'CONCILIACIÓN TRIBUTARIA (Cas. 801-849)', cols: ['Valor'], rows: [
      RW('Utilidad / (pérdida) contable del ejercicio', [K('801', function (G) { return sum(G('6999'), -G('7999')); })], 1),
      RW('(-) 15% participación de trabajadores', [K('802', function (G) { return r2(Math.max(0, G('801')) * 0.15); }, { ed: 1 })]),
      RW('(-) Ingresos exentos / no gravados', [KV('803', 0, { ed: 1 })]),
      RW('(+) Gastos no deducibles registrados (multas e intereses SRI · automático)', [KV('804', noDedu(C))]),
      RW('(+) Otros gastos no deducibles', [KV('805', 0, { ed: 1 })]), RW('(-) Otras deducciones', [KV('806', 0, { ed: 1 })]),
      RW('(-) Amortización de pérdidas tributarias de años anteriores', [KV('807', 0, { ed: 1 })]),
      RW('Utilidad gravable', [K('810', function (G) { return Math.max(0, sum(G('801'), -G('802'), -G('803'), G('804'), G('805'), -G('806'), -G('807'))); })], 1),
      RW('Pérdida tributaria del ejercicio', [K('815', function (G) { return Math.max(0, -sum(G('801'), -G('802'), -G('803'), G('804'), G('805'), -G('806'), -G('807'))); })]),
      RW('BASE IMPONIBLE PARA IMPUESTO A LA RENTA', [K('849', function (G) { return G('810'); })], 1)] };
    var s5 = { t: 'LIQUIDACIÓN DEL IMPUESTO A LA RENTA (Cas. 854-999)', cols: ['Valor'], rows: [
      RW('Base imponible (Cas. 849)', [K('854', function (G) { return G('849'); })]),
      RW('Tarifa del impuesto a la renta (%)', [KV('855', tar, { ed: 1, t: 'pct' })]),
      RW('Impuesto a la renta causado', [K('856', function (G) { return r2(G('854') * G('855') / 100); })], 1),
      RW('Anticipo determinado para el ejercicio (mínimo)', [KV('857', 0, { ed: 1 })]),
      RW('Impuesto a la renta a liquidar (mayor entre causado y anticipo)', [K('858', function (G) { return Math.max(G('856'), G('857')); })], 1),
      RW('(-) Anticipo pagado', [KV('861', 0, { ed: 1 })]),
      RW('(-) Retenciones en la fuente de renta recibidas (automático desde XML codDoc 07)', [KV('862', RT.renta)]),
      RW('(-) Crédito tributario por ISD (listado CPT · Cas. 851 del F102)', [KV('863', c851v)]),
      RW('(-) Crédito tributario de años anteriores', [KV('864', 0, { ed: 1 })]),
      RW('IMPUESTO A PAGAR', [K('880', function (G) { return Math.max(0, sum(G('858'), -SG(G, ['861', '862', '863', '864']))); })], 1),
      RW('SALDO A FAVOR DEL CONTRIBUYENTE', [K('881', function (G) { return Math.max(0, sum(SG(G, ['861', '862', '863', '864']), -G('858'))); })], 1),
      RW('(-) Pago previo', [KV('890', 0, { ed: 1 })]), RW('Total impuesto a pagar', [K('902', function (G) { return Math.max(0, sum(G('880'), -G('890'))); })]),
      RW('Interés por mora', [KV('903', 0, { ed: 1 })]), RW('Multa', [KV('904', 0, { ed: 1 })]), RW('TOTAL PAGADO', [K('999', function (G) { return SG(G, ['902', '903', '904']); })], 1)] };
    return { titulo: 'FORMULARIO 101 · DECLARACIÓN DEL IMPUESTO A LA RENTA Y PRESENTACIÓN DE BALANCES · SOCIEDADES', secs: [s1, s2, s3, s4, s5], avisos: '' };
  }

  /* ---------- vista HTML ---------- */
  function fmtV(k, v) {
    var t = k.t || 'm';
    if (t === 'sel') { var o = (k.o || []).filter(function (z) { return z[0] === v; })[0]; return o ? o[1] : String(v); }
    if (t === 'int') return String(v); if (t === 'fac') return (+v).toFixed(4); if (t === 'pct') return fm(v) + ' %';
    return fm(v);
  }
  function codShow(k) { return k.show != null ? k.show : (k.c && k.c.charAt(0) !== '_' ? k.c : ''); }
  function celda(k, M, sim) {
    var v = M.G(k.c), t = k.t || 'm', ed = !!(k.c && (k.ed || (sim && !k.ro))), on = M.ovOn(k.c), cl = 'of-in' + (on ? ' of-ov' : ''), inp;
    if (!ed) return esc(fmtV(k, v));
    if (t === 'sel') inp = '<select class="' + cl + '" data-of="' + esc(k.c) + '" data-t="sel">' + (k.o || []).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else inp = '<input type="number" class="' + cl + '" step="' + (t === 'int' ? '1' : (t === 'fac' ? '0.0001' : '0.01')) + '" data-of="' + esc(k.c) + '" data-t="' + t + '" value="' + v + '">';
    return inp + (on ? '<button type="button" class="of-x" data-of-clr="' + esc(k.c) + '" title="Volver al valor automático">&#8634;</button>' : '');
  }
  function tablaHTML(F, M, sim) {
    var h = '';
    F.secs.forEach(function (S) {
      var n = (S.cols && S.cols.length) || 1, cols = S.cols || ['Valor'];
      h += '<div style="overflow-x:auto"><table class="of-t"><thead><tr class="of-h"><th colspan="' + (1 + 2 * n) + '">' + esc(S.t) + '</th></tr><tr class="of-ch"><th>Descripción</th>' +
        cols.map(function (x) { return '<th colspan="2">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
      S.rows.forEach(function (r) {
        if (r.h != null) { h += '<tr class="of-sub"><td colspan="' + (1 + 2 * n) + '">' + esc(r.h) + '</td></tr>'; return; }
        h += '<tr' + (r.tot ? ' class="of-g"' : '') + '><td>' + esc(r.t) + '</td>';
        r.cs.forEach(function (k) { h += '<td class="of-c">' + esc(codShow(k)) + '</td><td class="of-v">' + celda(k, M, sim) + '</td>'; });
        if (r.cs.length < n) h += '<td colspan="' + (2 * (n - r.cs.length)) + '"></td>';
        h += '</tr>';
      });
      h += '</tbody></table></div>';
    });
    return h;
  }
  function panelRetRec(L, per, cods, dest) {
    var f = L.filter(function (r) { return enP(r.fecha, per) && cods.indexOf(r.codigo) >= 0; }), nom = { '1': 'Renta', '2': 'IVA', '6': 'ISD' };
    var rows = f.map(function (r) { return '<tr><td>' + esc(r.fecha) + '</td><td>' + esc(r.num) + '</td><td>' + esc(r.emisor) + '</td><td>' + nom[r.codigo] + ' ' + esc(r.codRet || '') + '</td><td style="text-align:right">' + fm(r.base) + '</td><td style="text-align:right">' + esc(r.pct) + '%</td><td style="text-align:right">' + fm(r.valor) + '</td><td>' + esc(dest(r)) + '</td><td style="font-size:10px">' + esc(r.clave || 'sin clave') + '</td></tr>'; }).join('');
    return '<details style="margin:8px 0"><summary style="cursor:pointer;font-weight:700;color:' + NAVY + ';font-size:12px">Retenciones recibidas sincronizadas (XML codDoc 07) · ' + f.length + ' línea(s) · sin duplicados por clave de acceso</summary><div style="overflow-x:auto"><table class="of-t"><thead><tr class="of-ch"><th>Fecha</th><th>Número</th><th>Emisor</th><th>Impuesto</th><th>Base</th><th>%</th><th>Retenido</th><th>Cruza a</th><th>Clave de acceso</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="9">Sin retenciones en el período.</td></tr>') + '</tbody></table></div></details>';
  }
  function panelRetEmit(E) {
    var rows = E.lista.map(function (r) { return '<tr><td>' + esc(r.fecha) + '</td><td>' + esc(r.num) + '</td><td>' + esc(r.sujeto) + '</td><td>' + esc(r.cas) + '</td><td style="text-align:right">' + fm(r.base) + '</td><td style="text-align:right">' + esc(r.pct) + '%</td><td style="text-align:right">' + fm(r.valor) + '</td><td style="font-size:10px">' + esc(r.clave || 'sin clave') + '</td></tr>'; }).join('');
    return '<details style="margin:8px 0"><summary style="cursor:pointer;font-weight:700;color:' + NAVY + ';font-size:12px">Retenciones emitidas cruzadas con el F103 · ' + E.lista.length + ' línea(s)</summary><div style="overflow-x:auto"><table class="of-t"><thead><tr class="of-ch"><th>Fecha</th><th>Número</th><th>Sujeto retenido</th><th>Cas.</th><th>Base</th><th>%</th><th>Retenido</th><th>Clave de acceso</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8">Sin retenciones emitidas en el período.</td></tr>') + '</tbody></table></div></details>';
  }

  /* ---------- cálculo por formulario ---------- */
  function formActual() { var e = sec && sec.querySelector('[data-form]'); return e ? e.value : ''; }
  function claveActual(form) {
    if (form === 'F102' || form === 'F101') { var a = sec.querySelector('[data-anio]'); return a ? String(a.value) : String(new Date().getFullYear()); }
    var p = sec.querySelector('[data-per]'); return p && /^\d{4}-\d{2}$/.test(p.value) ? p.value : new Date().toISOString().slice(0, 7);
  }
  function calcular(c, s, form, key) {
    var d = datos(c), L = retRec(c), F, extra = '', post = '', cab;
    if (form === 'F104') {
      F = defF104(c, d, s, key, DEPTH, L);
      extra = F.A.rev ? '<div class="of-box of-warn">' + F.A.rev + ' compra(s) en REVISAR no incluidas.</div>' : '';
      if (sinTrans(c, key)) {
        var sel = peek(s, 'F104', key).saldo === 'ERP' ? 'ERP' : 'SRI';
        extra += '<div class="of-box of-warn">⚠️ La última declaración de IVA presentada antes de este período consta sin transacciones ($0.00). Los Cas. 605/606 deben coincidir con los Cas. 615/617 de esa declaración.<br><label><b>Saldo anterior a usar (Cas. 605/606):</b> <select class="of-in" data-of-sw="saldo">' +
          [['SRI', 'Saldo declarado SRI ($0.00)'], ['ERP', 'Acumulado ERP']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === sel ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>';
      }
      extra += diagCredito(c, d, s, key, L);
      post = panelRetRec(L, key, ['2'], function () { return 'F104 · Cas. 609'; });
    } else if (form === 'F103') { F = defF103(c, d, s, key); post = panelRetEmit(F.E); }
    else if (form === 'F102') {
      F = defF102(c, d, s, key, L);
      post = panelRetRec(L, key, ['1', '6'], function (r) { return r.codigo === '1' ? 'F102 · Cas. ' + F.cRet : ((legacy(c) || { isd: {} }).isd[r.key] === 'CPT' ? 'F102 · Cas. 851 (CPT)' : 'Gasto deducible'); });
    } else { F = defF101(c, d, s, key, L); post = panelRetRec(L, key, ['1', '6'], function (r) { return r.codigo === '1' ? 'F101 · Cas. 862' : 'F101 · Cas. 863 (CPT)'; }); }
    var M = motor(F, !!s.sim, ovDe(s, form, key));
    if (form === 'F104') {
      var v615 = M.G('615'), v617 = M.G('617');
      if (v615 > 0 || v617 > 0) extra += '<div class="of-box">Crédito tributario para el mes siguiente: <b>$' + fm(v615) + '</b> por adquisiciones (Cas. 615) y <b>$' + fm(v617) + '</b> por retenciones (Cas. 617). Se arrastran automáticamente a los Cas. 605/606 del mes siguiente.</div>';
    }
    cab = [['Razón social / Nombres', c.nombre || ''], ['RUC', idCli(c)], [(form === 'F104' || form === 'F103') ? 'Período fiscal' : 'Ejercicio fiscal', key]];
    if (form === 'F102') cab.push(['Régimen', F.rim ? 'RIMPE Emprendedor' : 'General'], ['Obligado a llevar contabilidad', F.oblig ? 'SI' : 'NO']);
    return { form: form, key: key, F: F, M: M, cab: cab, extra: extra, post: post };
  }
  function vista(c, s, P) {
    var F = P.F, ej = +String(P.key).slice(0, 4), info = 'Parámetros SRI ' + ej + ': CFB $' + fm(PARAM.cfb[ej] || PARAM.cfb[2026]) + ' · rebaja ' + Math.round(PARAM.rebaja * 100) + '% · fuente: ' + PARAM.fuente;
    return '<div data-of-root data-form="' + P.form + '" data-key="' + esc(P.key) + '">' +
      '<h3 style="font-weight:700;color:' + NAVY + ';font-size:14px;margin:4px 0">' + esc(F.titulo) + ' · ' + esc(P.key) + '</h3>' +
      '<div class="of-bar"><label><input type="checkbox" data-of-sw="sim"' + (s.sim ? ' checked' : '') + '> <b>Modo simulación</b> (casilleros editables)</label>' +
      '<button type="button" class="of-btn" data-of-btn="pdf">Descargar PDF Formato Oficial SRI</button><button type="button" class="of-btn sec" data-of-btn="reset">Restablecer valores</button><span>' + esc(info) + '</span></div>' +
      (s.sim ? '<div class="of-box of-sim">SIMULACIÓN ACTIVA: los valores editados no son oficiales. Desactive el modo para volver a los valores reales.</div>' : '') +
      (F.ctl || '') + (F.avisos || '') + P.extra + tablaHTML(F, P.M, !!s.sim) + P.post +
      '<p class="of-nota">Casilleros según la especificación del proyecto (SRI 2026). Valide contra el formulario SRI vigente antes de declarar. Los campos amarillos son editables; en rojo, valores modificados (↺ restablece el valor automático).</p></div>';
  }
  function css() {
    if (document.getElementById('of-css')) return;
    var st = document.createElement('style'); st.id = 'of-css';
    st.textContent = '.of-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 10px;padding:8px 10px;border:1px solid #9fb7d6;border-radius:8px;background:#f4f8fc;color:#0f172a;font-size:12px}' +
      '.of-btn{background:' + NAVY + ';color:#fff;border:1px solid ' + NAVY + ';border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer;font-size:12px}.of-btn.sec{background:#fff;color:' + NAVY + '}' +
      '.of-t{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0;background:#fff;color:#0f172a}.of-t th,.of-t td{border:1px solid #9fb7d6;padding:3px 6px;vertical-align:middle}' +
      '.of-h th{background:' + NAVY + ';color:#fff;text-align:left;font-size:12.5px;padding:6px 8px}.of-ch th{background:' + CEL + ';color:' + NAVY + ';text-align:center;font-size:11px}.of-ch th:first-child{text-align:left}' +
      '.of-c{background:' + CEL + ';color:' + NAVY + ';font-weight:700;text-align:center;width:52px}.of-v{text-align:right;width:140px;white-space:nowrap}' +
      '.of-sub td{background:#eef3fa;color:' + NAVY + ';font-style:italic;font-weight:600}.of-g td{background:' + ORO + ';font-weight:700;color:#1a1a1a}.of-g td.of-c{background:' + CEL + ';color:' + NAVY + '}' +
      '.of-in{width:122px;text-align:right;border:1px solid #f59e0b;background:#fffbea;color:#0f172a;border-radius:4px;padding:2px 4px;font-size:12px}select.of-in{width:auto;max-width:220px;text-align:left}' +
      '.of-ov{border-color:#dc2626;background:#fee2e2;font-weight:700}.of-x{border:0;background:transparent;color:#dc2626;cursor:pointer;font-weight:700;margin-left:2px}' +
      '.of-nota{font-size:11px;color:#475569;margin:6px 0}.of-box{background:#f0f9ff;border:1px solid #9fb7d6;color:#0f172a;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:12px}' +
      '.of-warn{background:#fef3c7;border-color:#f59e0b}.of-sim{background:#fee2e2;border-color:#dc2626;color:#7f1d1d;font-weight:700}';
    document.head.appendChild(st);
  }
  function render() {
    if (!sec) return;
    var c = getCli(), form = formActual(); if (!c || !FORMS_OF[form]) return;
    var s = store(c), body = sec.querySelector('[data-cuerpo]'); if (!s || !body) return;
    var h;
    try { var P = calcular(c, s, form, claveActual(form)); h = vista(c, s, P); }
    catch (e) { console.error(e); h = '<div class="of-box of-warn">Error al generar el formulario: ' + esc(e.message) + '</div>'; }
    body.innerHTML = h;
  }

  /* ---------- PDF formato oficial SRI ---------- */
  function modelo(F, M) {
    return F.secs.map(function (S) {
      return { t: S.t, cols: S.cols || ['Valor'], rows: S.rows.map(function (r) {
        if (r.h != null) return { h: r.h };
        return { t: r.t, tot: r.tot, cells: r.cs.map(function (k) { return { c: codShow(k), v: fmtV(k, M.G(k.c)) }; }) };
      }) };
    });
  }
  function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function pdfOficial(P, c, s) {
    var mod = modelo(P.F, P.M), titulo = P.F.titulo, nombre = P.form + '-' + idCli(c) + '-' + P.key + '.pdf', simul = !!s.sim;
    try {
      if (window.jspdf && window.jspdf.jsPDF) {
        var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), M = 12, TW = 186, CW = 13, VW = 28, y = M, navy = rgb(NAVY), cel = rgb(CEL), oro = rgb(ORO);
        var nueva = function (h) { if (y + h > 284) { doc.addPage(); y = M; } };
        var lineas = function (arr, x, yy, step) { arr.forEach(function (t, i) { doc.text(t, x, yy + i * step); }); };
        doc.setLineWidth(0.15); doc.setDrawColor(150, 170, 200);
        var tl = doc.splitTextToSize(titulo, TW - 6), hb = 5 + 4.6 * tl.length;
        doc.setFillColor(navy[0], navy[1], navy[2]); doc.rect(M, y, TW, hb, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
        lineas(tl, M + 3, y + 5.5, 4.6); y += hb + 2;
        P.cab.forEach(function (r) {
          doc.setFillColor(cel[0], cel[1], cel[2]); doc.rect(M, y, 58, 5.4, 'FD'); doc.setFillColor(255, 255, 255); doc.rect(M + 58, y, TW - 58, 5.4, 'FD');
          doc.setTextColor(navy[0], navy[1], navy[2]); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(String(r[0]), M + 2, y + 3.8);
          doc.setTextColor(20, 20, 20); doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(String(r[1]), TW - 62)[0] || '', M + 60, y + 3.8); y += 5.4;
        });
        if (simul) { doc.setTextColor(185, 28, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('SIMULACION - valores no oficiales', M, y + 5); y += 7; }
        y += 3;
        mod.forEach(function (S) {
          var n = S.cols.length, lw = TW - n * (CW + VW), st = doc.splitTextToSize(S.t, TW - 4); nueva(14 + st.length * 4);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setFillColor(navy[0], navy[1], navy[2]); doc.rect(M, y, TW, 2 + 4 * st.length, 'F'); doc.setTextColor(255, 255, 255);
          lineas(st, M + 2, y + 4, 4); y += 2 + 4 * st.length;
          doc.setFillColor(cel[0], cel[1], cel[2]); doc.rect(M, y, TW, 5, 'FD'); doc.setTextColor(navy[0], navy[1], navy[2]); doc.setFontSize(7.5); doc.text('Descripcion', M + 2, y + 3.5);
          S.cols.forEach(function (t, i) { doc.text(t, M + lw + i * (CW + VW) + (CW + VW) / 2, y + 3.5, { align: 'center' }); }); y += 5;
          S.rows.forEach(function (r) {
            if (r.h != null) {
              var hl = doc.splitTextToSize(r.h, TW - 4); nueva(3 + 3.6 * hl.length); doc.setFillColor(238, 243, 250); doc.rect(M, y, TW, 2 + 3.6 * hl.length, 'FD');
              doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(7.5); doc.setTextColor(navy[0], navy[1], navy[2]); lineas(hl, M + 2, y + 3.4, 3.6); y += 2 + 3.6 * hl.length; return;
            }
            var ls = doc.splitTextToSize(r.t, lw - 3), h = Math.max(5.2, ls.length * 3.6 + 1.8); nueva(h);
            if (r.tot) doc.setFillColor(oro[0], oro[1], oro[2]); else doc.setFillColor(255, 255, 255);
            doc.rect(M, y, lw, h, 'FD'); doc.setTextColor(20, 20, 20); doc.setFont('helvetica', r.tot ? 'bold' : 'normal'); doc.setFontSize(7.5); lineas(ls, M + 1.5, y + 3.5, 3.6);
            for (var i = 0; i < n; i++) {
              var x = M + lw + i * (CW + VW), k = r.cells[i];
              if (!k) { doc.setFillColor(255, 255, 255); doc.rect(x, y, CW + VW, h, 'FD'); continue; }
              doc.setFillColor(cel[0], cel[1], cel[2]); doc.rect(x, y, CW, h, 'FD'); doc.setTextColor(navy[0], navy[1], navy[2]); doc.setFont('helvetica', 'bold'); doc.text(String(k.c), x + CW / 2, y + 3.5, { align: 'center' });
              if (r.tot) doc.setFillColor(oro[0], oro[1], oro[2]); else doc.setFillColor(255, 255, 255);
              doc.rect(x + CW, y, VW, h, 'FD'); doc.setTextColor(20, 20, 20); doc.setFont('helvetica', r.tot ? 'bold' : 'normal'); doc.text(String(k.v), x + CW + VW - 1.5, y + 3.5, { align: 'right' });
            }
            y += h;
          });
          y += 4;
        });
        var np = doc.getNumberOfPages(), p;
        for (p = 1; p <= np; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(90, 90, 90); doc.text('JAVTEFA ERP · Documento de apoyo, valide los casilleros contra el formulario SRI vigente antes de declarar.', M, 292); doc.text('Pagina ' + p + '/' + np, 198, 292, { align: 'right' }); }
        doc.save(nombre); return;
      }
    } catch (e) { console.warn(e); }
    var w = window.open('', '_blank'); if (!w) return say('Permita ventanas emergentes para generar el PDF', true);
    var css2 = 'body{font-family:Arial,sans-serif;padding:18px;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}h2{background:' + NAVY + ';color:#fff;padding:8px;font-size:13px}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #9fb7d6;padding:3px 6px}th{background:' + NAVY + ';color:#fff;text-align:left}.s td{background:#eef3fa;color:' + NAVY + ';font-style:italic}.c{background:' + CEL + ';color:' + NAVY + ';font-weight:700;text-align:center;width:44px}.v{text-align:right;width:110px}.g td{background:' + ORO + ';font-weight:700}.g td.c{background:' + CEL + '}';
    w.document.write('<html><head><meta charset="utf-8"><title>' + esc(nombre) + '</title><style>' + css2 + '</style></head><body><h2>' + esc(titulo) + '</h2><table>' + P.cab.map(function (r) { return '<tr><td class="c" style="width:200px;text-align:left">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>' +
      (simul ? '<p style="color:#b91c1c"><b>SIMULACION - valores no oficiales</b></p>' : '') +
      mod.map(function (S) {
        return '<table><tr><th colspan="' + (1 + 2 * S.cols.length) + '">' + esc(S.t) + '</th></tr><tr><td class="c" style="text-align:left">Descripcion</td>' + S.cols.map(function (t) { return '<td class="c" colspan="2">' + esc(t) + '</td>'; }).join('') + '</tr>' +
          S.rows.map(function (r) {
            if (r.h != null) return '<tr class="s"><td colspan="' + (1 + 2 * S.cols.length) + '">' + esc(r.h) + '</td></tr>';
            return '<tr' + (r.tot ? ' class="g"' : '') + '><td>' + esc(r.t) + '</td>' + r.cells.map(function (k) { return '<td class="c">' + esc(k.c) + '</td><td class="v">' + esc(k.v) + '</td>'; }).join('') + (r.cells.length < S.cols.length ? '<td colspan="' + (2 * (S.cols.length - r.cells.length)) + '"></td>' : '') + '</tr>';
          }).join('') + '</table>';
      }).join('') + '<p style="font-size:10px;color:#555">Documento de apoyo generado por JAVTEFA ERP. Use Imprimir - Guardar como PDF.</p></body></html>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
  }

  /* ---------- eventos ---------- */
  function ctxDe(t) {
    var root = t.closest('[data-of-root]'), c = getCli(), s = c && store(c); if (!root || !s) return null;
    return { c: c, s: s, form: root.getAttribute('data-form'), key: root.getAttribute('data-key') };
  }
  function onChange(e) {
    var t = e.target; if (!t || !t.getAttribute) return;
    var cas = t.getAttribute('data-of'), sw = t.getAttribute('data-of-sw'); if (!cas && !sw) return;
    var x = ctxDe(t); if (!x) return;
    if (sw === 'sim') x.s.sim = !!t.checked;
    else if (sw) { var b = bucket(x.s, x.form, x.key); b[sw] = sw === 'oblig' ? !!t.checked : t.value; if (sw === 'saldo') { delete b.ov['605']; delete b.ov['606']; } }
    else {
      var tp = t.getAttribute('data-t'), v;
      if (tp === 'sel') v = t.value; else if (tp === 'int') v = Math.max(0, parseInt(t.value, 10) || 0);
      else if (tp === 'fac') v = Math.round((parseFloat(t.value) || 0) * 10000) / 10000; else v = r2(t.value);
      bucket(x.s, x.form, x.key).ov[cas] = v;
    }
    save(); render();
  }
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-of-btn],[data-of-clr]'); if (!t) return;
    var x = ctxDe(t); if (!x) return;
    if (t.hasAttribute('data-of-clr')) { delete bucket(x.s, x.form, x.key).ov[t.getAttribute('data-of-clr')]; save(); render(); return; }
    var a = t.getAttribute('data-of-btn');
    if (a === 'pdf') pdfOficial(calcular(x.c, x.s, x.form, x.key), x.c, x.s);
    else if (a === 'reset' && window.confirm('¿Restablecer todos los valores editados de este formulario y período?')) { bucket(x.s, x.form, x.key).ov = {}; save(); render(); }
  }

  /* ---------- montaje: reemplaza el cuerpo del Centro Unificado para F104/F103/F102/F101 ---------- */
  function revisar() {
    if (!sec) return; var body = sec.querySelector('[data-cuerpo]');
    if (!body || !FORMS_OF[formActual()] || body.querySelector('[data-of-root]')) return;
    render();
  }
  function montar() {
    sec = document.getElementById(SECID); if (!sec) return false;
    if (sec.getAttribute('data-of-ok')) return true;
    sec.setAttribute('data-of-ok', '1'); css();
    sec.addEventListener('change', onChange); sec.addEventListener('click', onClick);
    var body = sec.querySelector('[data-cuerpo]');
    if (body && window.MutationObserver) new MutationObserver(revisar).observe(body, { childList: true });
    if (sec.classList.contains('on')) revisar();
    return true;
  }
  var tm = setInterval(function () {
    if (montar()) { clearInterval(tm); setInterval(function () { if (sec && sec.classList.contains('on')) revisar(); }, 1500); }
  }, 600);
  cargarParam();

  window.JV_FORMULARIOS_SRI = { version: '2.0', parametros: PARAM, refrescar: render, recargarParametros: cargarParam };
  console.log('JAVTEFA · Formularios oficiales SRI (F104/F103/F102/F101) OK');
})();
