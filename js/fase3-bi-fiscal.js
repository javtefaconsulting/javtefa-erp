/* JAVTEFA ERP - Fase 3 · Módulo 1: Inteligencia Financiera y Simulador Fiscal SRI Ecuador */
(function () {
  'use strict';
  if (window.__JBI_LOADED__) return;
  window.__JBI_LOADED__ = true;

  /* ===================== CONFIG / PARÁMETROS (editables) =====================
   * Sobrescriba cualquier bloque con window.JAVTEFA_BI_PARAMS = { renta: {...}, ... } ANTES de cargar este script.
   * IMPORTANTE: las tablas de renta son REFERENCIALES. Valide contra la Resolución SRI vigente del ejercicio 2026. */
  var CFG = { navCliente: 'navCliente', secId: 'sec-cBIFiscal', pollMs: 1200, storeKey: 'jv_bifiscal_v1:' };
  var P = {
    semaforos: {
      liquidez: { ok: 1.5, warn: 1.0 },          // >=ok Óptimo; >=warn Alerta; <warn Crítico
      margenBruto: { ok: 30, warn: 15 },         // %
      margenNeto: { ok: 8, warn: 0 },            // %
      diasCobro: { ok: 30, warn: 60 },           // <=ok Óptimo; <=warn Alerta; >warn Crítico
      cobPE: { ok: 1.2, warn: 1.0 }              // ventas mensuales / punto de equilibrio
    },
    renta: {
      tarifaSociedades: 0.25,
      participacionTrabajadores: 0.15,
      // Tabla progresiva (desde, hasta, impuesto fracción básica, % excedente). Referencia base SRI 2024: ACTUALIZAR a 2026.
      tablaProgresiva: [
        { d: 0, h: 11722, f: 0, p: 0 }, { d: 11722, h: 14930, f: 0, p: 0.05 }, { d: 14930, h: 19385, f: 160, p: 0.10 },
        { d: 19385, h: 26031, f: 606, p: 0.12 }, { d: 26031, h: 34255, f: 1403, p: 0.15 }, { d: 34255, h: 45407, f: 2637, p: 0.20 },
        { d: 45407, h: 60450, f: 4868, p: 0.25 }, { d: 60450, h: 80605, f: 8629, p: 0.30 }, { d: 80605, h: 107199, f: 14675, p: 0.35 },
        { d: 107199, h: Infinity, f: 23983, p: 0.37 }
      ],
      // Cuota fija Negocio Popular por tramo de ingresos brutos anuales. VALIDAR y completar con la tabla SRI vigente.
      negocioPopular: [{ h: 20000, cuota: 0 }]
    },
    nomina: { iessPersonal: 0.0945, iessPatronal: 0.1115, fondosReserva: 0.0833, sbu: 482 },
    // Día de vencimiento según 9.º dígito del RUC (declaraciones mensuales SRI)
    diasSRI: { '1': 10, '2': 12, '3': 14, '4': 16, '5': 18, '6': 20, '7': 22, '8': 24, '9': 26, '0': 28 },
    // IESS (planilla patronal): referencial, validar con calendario IESS vigente
    diasIESS: { '1': 15, '2': 15, '3': 16, '4': 16, '5': 17, '6': 17, '7': 18, '8': 18, '9': 19, '0': 19 }
  };
  (function mergeParams() {
    var o = window.JAVTEFA_BI_PARAMS;
    if (!o || typeof o !== 'object') return;
    Object.keys(o).forEach(function (k) {
      if (P[k] && typeof P[k] === 'object' && !Array.isArray(P[k]) && typeof o[k] === 'object') Object.assign(P[k], o[k]);
      else P[k] = o[k];
    });
  })();

  var MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var S = null, tab = 0, lastRuc = null, lastSig = '', chart = null;

  /* ===================== UTILIDADES (exactitud a 2 decimales: aritmética en centavos) ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v == null || v === '') return 0;
    var n = Number(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function c(x) { return Math.round((num(x) + (x < 0 ? -1e-9 : 1e-9)) * 100); }   // dólares -> centavos
  function d2(cents) { return Math.round(cents) / 100; }                          // centavos -> dólares
  function r2(x) { return Math.round((num(x) + (x < 0 ? -1e-9 : 1e-9)) * 100) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(r2(n)); } catch (e) { return '$' + r2(n).toFixed(2); } }
  function pc(n) { return n == null ? 'n/d' : r2(n).toFixed(2) + '%'; }
  function rt(n) { return n == null ? 'n/d' : r2(n).toFixed(2); }
  function first(o, keys) { if (!o) return undefined; for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; return undefined; }
  function arr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }
  function fecha(s) {
    s = String(s || '').trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return { y: +m[1], m: +m[2], d: +m[3] };
    if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/))) return { y: +m[3], m: +m[2], d: +m[1] };
    return null;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(dt) { return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); }
  function anulado(o) { return /anul|void|cancel/i.test(String(first(o, ['estado', 'status', 'estadoDoc']) || '')); }

  /* ===================== CLIENTE ACTIVO (aislamiento por RUC) ===================== */
  function getCli() {
    var _ws = document.getElementById('workspace');
    if (_ws && _ws.offsetParent === null) return null; // sin cliente abierto
    try { if (typeof activeCli !== 'undefined' && activeCli && activeCli.ruc) return activeCli; } catch (e) {}
    if (window.activeCli && window.activeCli.ruc) return window.activeCli;
    try {
      var raw = localStorage.getItem('javtefa_erp_v1') || localStorage.getItem('jv_data') || localStorage.getItem('erpData');
      if (raw) {
        var d = JSON.parse(raw);
        var list = d.clientes || d.clients || [];
        var cid = d.activeCliId || d.clienteActivo || localStorage.getItem('activeCliId');
        if (cid) {
          var f = list.find(function (c) { return String(c.id) === String(cid) || String(c.ruc) === String(cid); });
          if (f) return f;
        }
        var txtHdr = document.body ? document.body.innerText : '';
        var m = txtHdr.match(/\b(\d{13})\b/);
        if (m && list.length) {
          var f2 = list.find(function (c) { return String(c.ruc) === m[1]; });
          if (f2) return f2;
        }
      }
    } catch (e) {}
    var bodyTxt = document.body ? document.body.innerText : '';
    var mRuc = bodyTxt.match(/\b(\d{13})\b/);
    if (mRuc) {
      var pill = document.querySelector('header .bg-amber-500, header .bg-yellow-500, [class*="cliente"]');
      var nom = (pill && pill.textContent.trim()) || 'Cliente ' + mRuc[1];
      return { id: mRuc[1], ruc: mRuc[1], nombre: nom, razonSocial: nom, contData: {} };
    }
    return null;
  }
  function ownerOk(o, ruc) {   // descarta registros etiquetados con otro RUC propietario
    var t = first(o, ['rucEmpresa', 'empresaRuc', 'rucContribuyente', 'tenantRuc']);
    return t == null || String(t).trim() === ruc;
  }
  function storeLoad(ruc) { try { return JSON.parse(localStorage.getItem(CFG.storeKey + ruc) || '{}') || {}; } catch (e) { return {}; } }
  function storeSave(ruc, o) { try { localStorage.setItem(CFG.storeKey + ruc, JSON.stringify(o)); } catch (e) {} }

  /* ===================== PLAN DE CUENTAS ===================== */
  function clasif(code, nombre) {
    var s = String(code || '').trim(), g = parseInt(s.charAt(0), 10) || 0, sub = 0, ter = 0, p;
    if (s.indexOf('.') >= 0) { p = s.split('.'); sub = parseInt(p[1], 10) || 0; ter = parseInt(p[2], 10) || 0; }
    else {
      var dg = s.replace(/\D/g, '');
      if (dg.charAt(1) === '0' && dg.length >= 3) { sub = parseInt(dg.charAt(2), 10) || 0; ter = parseInt(dg.substr(3, 2), 10) || 0; }
      else { sub = parseInt(dg.charAt(1), 10) || 0; ter = parseInt(dg.substr(2, 2), 10) || 0; }
    }
    return { g: g, sub: sub, ter: ter, nombre: String(nombre || '') };
  }

  /* ===================== EXTRACCIÓN ===================== */
  function extraer(cli, anio) {
    var ruc = String(cli.ruc).trim(), cd = cli.contData || {}, aj = 0, sinFecha = 0;
    function docs(list, esVenta) {
      var out = [];
      arr(list).forEach(function (x) {
        if (!x || anulado(x)) return;
        if (!ownerOk(x, ruc)) { aj++; return; }
        var tot = num(first(x, ['total', 'importeTotal', 'valorTotal', 'valor']));
        var iva = num(first(x, ['iva', 'valorIva', 'impuesto']));
        var base = num(first(x, ['subtotal', 'baseImponible', 'base', 'subTotalSinImpuestos']));
        if (!base) base = r2(tot - iva);
        if (!tot) tot = r2(base + iva);
        var f = fecha(first(x, ['fecha', 'fechaEmision', 'fechaEmisionDoc']));
        if (!f) { sinFecha++; return; }
        var sal = first(x, ['saldo', 'saldoPendiente', 'pendiente']);
        out.push({ f: f, base: c(base), iva: c(iva), total: c(tot), saldo: sal == null ? null : c(sal),
                   gasto: !esVenta && /gasto/i.test(String(first(x, ['tipo', 'categoria', 'clasificacion']) || '')),
                   retRenta: c(first(x, ['retRenta', 'retencionRenta', 'valorRetRenta'])), retIva: c(first(x, ['retIva', 'retencionIva', 'valorRetIva'])) });
      });
      return out;
    }
    var ventas = docs(cd.ventas || cd.sales, true), compras = docs(cd.compras || cd.purchases, false);

    var ret = [], sinClasif = 0;
    arr(cd.retenciones || cd.retentions).forEach(function (r) {
      if (!r || anulado(r)) return;
      if (!ownerOk(r, ruc)) { aj++; return; }
      var f = fecha(first(r, ['fecha', 'fechaEmision'])); if (!f) { sinFecha++; return; }
      var ag = String(first(r, ['rucAgente', 'rucRetenedor', 'rucEmisor']) || '').trim();
      var su = String(first(r, ['rucSujeto', 'rucProveedor', 'rucRetenido', 'rucReceptor']) || '').trim();
      if ((ag || su) && ag !== ruc && su !== ruc) { aj++; return; }
      var dir = ag === ruc ? 'E' : su === ruc ? 'R' : '';
      if (!dir) {
        var t = String(first(r, ['direccion', 'origen', 'tipo', 'clase']) || '');
        if (/recib|sufrid|cliente|venta/i.test(t)) dir = 'R'; else if (/emit|practic|propia|proveedor|compra/i.test(t)) dir = 'E';
        else if (r.ventaId) dir = 'R'; else if (r.compraId) dir = 'E';
      }
      var rent = num(first(r, ['valorRenta', 'retRenta', 'retencionRenta'])), iv = num(first(r, ['valorIva', 'retIva', 'retencionIva']));
      if (!rent && !iv) {
        var v = num(first(r, ['valorRetenido', 'valor', 'total', 'retenido'])), imp = String(first(r, ['impuesto', 'tipoImpuesto', 'tipo_impuesto', 'codigoImpuesto']) || '');
        if (/iva|^2$/i.test(imp)) iv = v; else if (/renta|^1$/i.test(imp) || imp === '') rent = v;
      }
      if (!dir) { sinClasif++; return; }
      ret.push({ f: f, dir: dir, renta: c(rent), iva: c(iv) });
    });

    var asientos = [];
    arr(cd.asientos || cd.diario || cd.entries).forEach(function (a) {
      if (!a || anulado(a)) return;
      if (!ownerOk(a, ruc)) { aj++; return; }
      var f = fecha(first(a, ['fecha'])); if (!f) { sinFecha++; return; }
      var movs = arr(first(a, ['movimientos', 'detalle', 'lineas', 'items', 'cuentas']) || []);
      if (!movs.length && (a.debe != null || a.haber != null)) movs = [a];
      var cierre = /cierre/i.test(String(first(a, ['tipo', 'glosa', 'descripcion', 'detalle']) || '') + '');
      asientos.push({ f: f, cierre: cierre, movs: movs.map(function (m) {
        return { cod: String(first(m, ['cuenta', 'codigo', 'codCuenta', 'cod']) || ''), nom: String(first(m, ['nombre', 'nombreCuenta', 'cuentaNombre', 'descripcion']) || ''), debe: c(first(m, ['debe', 'debito'])), haber: c(first(m, ['haber', 'credito'])) };
      }) });
    });

    var cart = arr(cd.cartera || cd.cxc || cd.cuentasPorCobrar), cxc = null;
    if (cart.length) { cxc = 0; cart.forEach(function (x) { if (x && ownerOk(x, ruc) && !anulado(x)) cxc += c(first(x, ['saldo', 'saldoPendiente', 'pendiente'])); }); }
    else if (ventas.some(function (v) { return v.saldo != null; })) { cxc = 0; ventas.forEach(function (v) { cxc += v.saldo || 0; }); }
    var cxp = null;
    if (compras.some(function (v) { return v.saldo != null; })) { cxp = 0; compras.forEach(function (v) { cxp += v.saldo || 0; }); }

    var inv = 0, invN = 0;
    arr(cd.productos || cd.inventario || cd.articulos || cd.items).forEach(function (p) {
      if (!p || !ownerOk(p, ruc)) return;
      var st = num(first(p, ['stock', 'cantidad', 'existencia', 'existencias'])), co = num(first(p, ['costoUnitario', 'costoPromedio', 'costo', 'precioCompra']));
      if (st > 0 && co > 0) { inv += Math.round(st * co * 100); invN++; }
    });

    var emp = arr(cd.empleados || cd.personal || (cd.nomina && (cd.nomina.empleados || cd.nomina.trabajadores)) || cd.nomina).filter(function (e) {
      return e && typeof e === 'object' && ownerOk(e, ruc) && num(first(e, ['sueldo', 'salario', 'remuneracion', 'sueldoBase'])) > 0 && !/inactiv|liquid|cesad|retirad/i.test(String(first(e, ['estado', 'status']) || ''));
    }).map(function (e) { return { sueldo: c(first(e, ['sueldo', 'salario', 'remuneracion', 'sueldoBase'])), ingreso: fecha(first(e, ['fechaIngreso', 'ingreso', 'fechaInicio'])) }; });

    return { ventas: ventas, compras: compras, ret: ret, asientos: asientos, cxc: cxc, cxp: cxp, inv: inv, invN: invN, emp: emp,
             aj: aj, sinFecha: sinFecha, sinClasif: sinClasif, hayAsientos: asientos.length > 0 };
  }

  /* ===================== CÁLCULO ===================== */
  function nz(a) { for (var i = 0; i < a.length; i++) if (a[i]) return true; return false; }
  function zeros() { var a = []; for (var i = 0; i <= 12; i++) a.push(0); return a; }
  function cum(a) { var o = zeros(), s = 0; for (var i = 0; i <= 12; i++) { s += a[i]; o[i] = s; } return o; }
  function nivel(v, ok, warn, inverso) {
    if (v == null) return 'nd';
    if (inverso) return v <= ok ? 'ok' : v <= warn ? 'warn' : 'crit';
    return v >= ok ? 'ok' : v >= warn ? 'warn' : 'crit';
  }
  function tipoContrib(cli) {
    var r = String(first(cli, ['regimen', 'regimenSri', 'regimenImpositivo']) || (cli.contData && cli.contData.regimen) || '');
    var reg = /popular/i.test(r) ? 'NP' : /rimpe|emprendedor/i.test(r) ? 'RE' : 'RG';
    var d3 = String(cli.ruc).charAt(2), soc = d3 === '9' || d3 === '6' || /sociedad|juridica|jurídica/i.test(String(cli.tipoPersona || cli.tipo || ''));
    if (/natural/i.test(String(cli.tipoPersona || cli.tipo || ''))) soc = false;
    return { reg: reg, soc: soc, label: reg === 'NP' ? 'RIMPE Negocio Popular' : reg === 'RE' ? 'RIMPE Emprendedor' : (soc ? 'Régimen General · Sociedad' : 'Régimen General · Persona natural') };
  }
  function tablaProg(base) {
    var t = P.renta.tablaProgresiva, i;
    if (base <= 0) return 0;
    for (i = 0; i < t.length; i++) if (base <= t[i].h || i === t.length - 1) return r2(t[i].f + (base - t[i].d) * t[i].p);
    return 0;
  }
  function diasEjercicio(anio, mesesTr) {
    var hoy = new Date(), y = hoy.getFullYear();
    if (anio < y) return (new Date(anio, 11, 31) - new Date(anio, 0, 0)) / 864e5;
    if (anio === y) return Math.round((new Date(y, hoy.getMonth(), hoy.getDate()) - new Date(y, 0, 0)) / 864e5);
    return new Date(anio, mesesTr, 0).getDate() + (mesesTr > 1 ? Math.round((new Date(anio, mesesTr - 1, 0) - new Date(anio, 0, 0)) / 864e5) : 0);
  }

  function calcular(cli, inp) {
    var ruc = String(cli.ruc).trim(), anio = parseInt(cli.ejercicio || cli.periodo || cli.anio, 10) || new Date().getFullYear();
    inp = inp || {};
    var D = extraer(cli, anio), tc = tipoContrib(cli), avisos = [];
    var ing = zeros(), cos = zeros(), gas = zeros(), ac = zeros(), pc_ = zeros(), ef = zeros(), cx = zeros();
    var hasG6 = D.asientos.some(function (a) { return a.movs.some(function (m) { return clasif(m.cod, m.nom).g === 6; }); });
    D.asientos.forEach(function (a) {
      var mi = a.f.y < anio ? 0 : a.f.y === anio ? a.f.m : -1; if (mi < 0) return;
      a.movs.forEach(function (m) {
        var k = clasif(m.cod, m.nom), neto = m.debe - m.haber;
        if (k.g === 1 && k.sub === 1) { ac[mi] += neto; if (k.ter === 1 || /^(caja|banco|efectivo)/i.test(k.nombre)) ef[mi] += neto; else if (k.ter === 2) cx[mi] += neto; }
        else if (k.g === 2 && k.sub === 1) pc_[mi] -= neto;
        if (mi === 0 || a.cierre) return;
        if (k.g === 4) ing[mi] -= neto;
        else if (k.g === 5 || k.g === 6) {
          var costo = k.g === 5 && (hasG6 || k.sub === 1) || /costo de (venta|ventas|producci)/i.test(k.nombre);
          if (costo) cos[mi] += neto; else gas[mi] += neto;
        }
      });
    });
    var fuente = 'Asientos contables';
    if (!nz(ing) && !nz(cos) && !nz(gas)) {
      fuente = 'Documentos (ventas / compras)';
      D.ventas.forEach(function (v) { if (v.f.y === anio) ing[v.f.m] += v.base; });
      D.compras.forEach(function (v) { if (v.f.y === anio) { if (v.gasto) gas[v.f.m] += v.base; else cos[v.f.m] += v.base; } });
      avisos.push('Sin asientos del ejercicio: los resultados se estiman desde ventas y compras registradas (base imponible).');
    }
    ing[0] = cos[0] = gas[0] = 0;
    var mesesTr = 0, i;
    for (i = 1; i <= 12; i++) if (ing[i] || cos[i] || gas[i]) mesesTr = i;
    D.ventas.concat(D.compras).forEach(function (v) { if (v.f.y === anio && v.f.m > mesesTr) mesesTr = v.f.m; });
    if (anio < new Date().getFullYear()) mesesTr = 12;
    if (mesesTr < 1) mesesTr = 1;

    var cAc = cum(ac), cPc = cum(pc_), cEf = cum(ef), cCx = cum(cx);
    var meses = [];
    for (i = 1; i <= 12; i++) {
      var u = ing[i] - cos[i] - gas[i], act = i <= mesesTr;
      meses.push({ m: i, ing: d2(ing[i]), cos: d2(cos[i]), gas: d2(gas[i]), util: d2(u),
        mb: ing[i] > 0 ? r2((ing[i] - cos[i]) / ing[i] * 100) : null, mn: ing[i] > 0 ? r2(u / ing[i] * 100) : null,
        liq: act && cPc[i] > 0 ? r2(cAc[i] / cPc[i]) : null, ctn: act ? d2(cAc[i] - cPc[i]) : null, activo: act });
    }
    var tI = 0, tC = 0, tG = 0;
    for (i = 1; i <= 12; i++) { tI += ing[i]; tC += cos[i]; tG += gas[i]; }
    var tU = tI - tC - tG;

    // Liquidez / capital de trabajo
    var AC = cAc[12], PC = cPc[12], fAC = 'Asientos contables';
    var cxcVal = D.cxc != null ? D.cxc : (cCx[12] > 0 ? cCx[12] : null);
    if (!D.hayAsientos || (AC <= 0 && PC <= 0)) {
      fAC = 'Estimado (cartera + inventario + caja manual vs. cuentas por pagar)';
      AC = (cxcVal || 0) + D.inv + (inp.cajaManual != null ? c(inp.cajaManual) : 0); PC = D.cxp || 0;
      avisos.push('Liquidez estimada sin asientos de balance. Para mayor precisión registre los asientos de situación inicial y operaciones.');
    }
    var liq = PC > 0 ? r2(AC / PC) : null, ctn = AC - PC;
    var mb = tI > 0 ? r2((tI - tC) / tI * 100) : null, mn = tI > 0 ? r2(tU / tI * 100) : null;
    var ventasTot = 0; D.ventas.forEach(function (v) { if (v.f.y === anio) ventasTot += v.total; });
    var dias = diasEjercicio(anio, mesesTr), dso = (cxcVal != null && (ventasTot || tI)) ? r2(cxcVal / (ventasTot || tI) * dias) : null;
    var cvR = tI > 0 ? tC / tI : null, mcR = cvR != null ? 1 - cvR : null;
    var gFijoM = tG / mesesTr, pe = (mcR != null && mcR > 0) ? r2(gFijoM / mcR / 100) : null, ventaM = tI / mesesTr;
    var cobPE = (pe && pe > 0) ? ventaM / 100 / pe : null;
    var T = P.semaforos;
    var kpi = {
      liq: { v: liq, n: nivel(liq, T.liquidez.ok, T.liquidez.warn) },
      ctn: { v: d2(ctn), n: ctn < 0 ? 'crit' : (PC > 0 && ctn < PC * 0.2 ? 'warn' : 'ok') },
      mb: { v: mb, n: nivel(mb, T.margenBruto.ok, T.margenBruto.warn) },
      mn: { v: mn, n: nivel(mn, T.margenNeto.ok, T.margenNeto.warn) },
      dso: { v: dso, n: nivel(dso, T.diasCobro.ok, T.diasCobro.warn, true) },
      pe: { v: pe, n: nivel(cobPE, T.cobPE.ok, T.cobPE.warn), ventaM: d2(ventaM), cob: cobPE == null ? null : r2(cobPE) },
      ac: d2(AC), pc: d2(PC), cxc: cxcVal == null ? null : d2(cxcVal), inv: d2(D.inv), fuenteBal: fAC
    };

    // ---- Renta ----
    var retRec = 0, retRecIva = 0, retEmiR = zeros(), retEmiI = zeros(), retRecI = zeros();
    D.ret.forEach(function (r) {
      if (r.f.y !== anio) return;
      if (r.dir === 'R') { retRec += r.renta; retRecIva += r.iva; retRecI[r.f.m] += r.iva; }
      else { retEmiR[r.f.m] += r.renta; retEmiI[r.f.m] += r.iva; }
    });
    var retDocs = 0; D.ventas.forEach(function (v) { if (v.f.y === anio) retDocs += v.retRenta; });
    var retFuente = 'Registro de retenciones recibidas';
    if (!retRec && retDocs) { retRec = retDocs; retFuente = 'Retenciones registradas en las ventas'; }
    if (D.sinClasif) avisos.push(D.sinClasif + ' retención(es) sin identificar como emitida/recibida fueron excluidas (agregue rucAgente / rucSujeto).');
    if (D.aj) avisos.push(D.aj + ' registro(s) etiquetados con otro RUC fueron excluidos por aislamiento multi-tenant.');
    if (D.sinFecha) avisos.push(D.sinFecha + ' registro(s) sin fecha válida no se incluyeron.');

    var hayNom = D.emp.length > 0, ptOn = inp.pt == null ? (tc.soc && hayNom) : !!inp.pt;
    var tarifa = inp.tarifaPct != null && inp.tarifaPct !== '' ? num(inp.tarifaPct) / 100 : P.renta.tarifaSociedades;
    var gnd = c(inp.gnd), exe = c(inp.exentos), cred0 = c(inp.creditoPrev), antic = c(inp.anticipo);
    function renta(utilC, ingC, f) {     // f = factor de proyección
      var ut = Math.round(utilC * f), ig = Math.round(ingC * f), pt = (ptOn && tc.soc && ut > 0) ? Math.round(ut * P.renta.participacionTrabajadores) : 0;
      var base = ut - pt + gnd - exe, caus = 0, desc = '';
      if (tc.reg === 'NP') {
        var tr = P.renta.negocioPopular, k = tr[tr.length - 1]; for (var j = 0; j < tr.length; j++) if (ig <= c(tr[j].h)) { k = tr[j]; break; }
        caus = c(k.cuota); base = ig; desc = 'Cuota fija sobre ingresos brutos anuales';
      } else if (tc.reg === 'RE' || !tc.soc) { caus = c(tablaProg(d2(Math.max(0, base)))); desc = 'Tabla progresiva sobre base imponible'; }
      else { caus = base > 0 ? Math.round(base * tarifa) : 0; desc = 'Tarifa ' + r2(tarifa * 100) + '% sobre base imponible'; }
      var rr = Math.round(retRec * f), saldo = caus - rr - antic - cred0;
      return { util: d2(ut), pt: d2(pt), gnd: d2(gnd), exe: d2(exe), base: d2(base), causado: d2(caus), ret: d2(rr), antic: d2(antic), cred0: d2(cred0), saldo: d2(saldo), desc: desc, ing: d2(ig) };
    }
    var rentaR = { tc: tc, tarifa: r2(tarifa * 100), ptOn: ptOn, fuenteRet: retFuente, retIva: d2(retRecIva), alFecha: renta(tU, tI, 1), proy: renta(tU, tI, 12 / mesesTr) };
    if (tc.reg === 'NP' && P.renta.negocioPopular.length === 1 && !P.renta.negocioPopular[0].cuota) avisos.push('Tabla de cuota fija Negocio Popular sin valores: configure JAVTEFA_BI_PARAMS.renta.negocioPopular con la tabla SRI vigente.');
    avisos.push('Tablas de renta referenciales: valide contra la resolución SRI del ejercicio ' + anio + '. No incluye anticipo mínimo ni conciliación tributaria detallada.');

    // ---- Radar ----
    var hoy = new Date(), mp = hoy.getMonth() + 1, ap = hoy.getFullYear();            // período en curso
    var mv = mp === 12 ? 1 : mp + 1, av = mp === 12 ? ap + 1 : ap, dg = ruc.charAt(8);
    function ivaPago(m) {
      var prev = 0, pago = zeros(), cred = 0;
      for (var j = 1; j <= m; j++) {
        var iv = 0, ic = 0; D.ventas.forEach(function (v) { if (v.f.y === anio && v.f.m === j) iv += v.iva; });
        D.compras.forEach(function (v) { if (v.f.y === anio && v.f.m === j) ic += v.iva; });
        var n = iv - ic - retRecI[j] - cred + retEmiI[j]; pago[j] = Math.max(0, n); cred = Math.max(0, -n);
      }
      return pago;
    }
    var pm = (ap === anio) ? mp : 12, pagos = ivaPago(pm), ult = [], j2;
    for (j2 = pm; j2 >= 1 && ult.length < 3; j2--) ult.push(j2);
    function prom(a) { var s = 0; ult.forEach(function (k) { s += a[k]; }); return ult.length ? Math.round(s / ult.length) : 0; }
    var iva104 = Math.max(pagos[pm] || 0, prom(pagos)), f103 = Math.max(retEmiR[pm] || 0, prom(retEmiR));
    var sumS = 0, fr = 0; D.emp.forEach(function (e) {
      sumS += e.sueldo; var meses12 = e.ingreso ? ((ap - e.ingreso.y) * 12 + (mp - e.ingreso.m)) : 99; if (meses12 >= 12) fr += Math.round(e.sueldo * P.nomina.fondosReserva);
    });
    var netoEmp = Math.round(sumS * (1 - P.nomina.iessPersonal)), iess = Math.round(sumS * (P.nomina.iessPersonal + P.nomina.iessPatronal));
    var decimos = Math.round(sumS / 12) + D.emp.length * Math.round(c(P.nomina.sbu) / 12);
    var caja = inp.cajaManual != null && inp.cajaManual !== '' ? c(inp.cajaManual) : (D.hayAsientos ? cEf[12] : null);
    function venc(dia, m, y) { return ajustaHabil(new Date(y, m - 1, dia)); }
    var perTxt = MESES_L[mp - 1] + ' ' + ap, obl = [];
    var diaS = P.diasSRI[dg] || 28, diaI = P.diasIESS[dg] || 19;
    obl.push({ n: 'F104 · Declaración de IVA', per: perTxt, f: venc(diaS, mv, av), monto: iva104, nota: 'Incluye IVA retenido a pagar; neto de crédito tributario y retenciones recibidas' });
    obl.push({ n: 'F103 · Retenciones en la fuente', per: perTxt, f: venc(diaS, mv, av), monto: f103, nota: retEmiR[pm] || prom(retEmiR) ? 'Retenciones de renta practicadas' : 'Sin retenciones emitidas registradas' });
    obl.push({ n: 'ATS · Anexo Transaccional Simplificado', per: perTxt, f: venc(diaS, mv, av), monto: 0, nota: 'Sin desembolso; sujeto a multa si se omite' });
    if (hayNom) obl.push({ n: 'IESS · Planilla de aportes', per: perTxt, f: venc(diaI, mv, av), monto: iess + fr, nota: 'Aporte personal + patronal' + (fr ? ' + fondos de reserva' : '') });
    anuales(mv, tc, cli).forEach(function (a) { obl.push({ n: a.n, per: a.per.replace('{y}', av - 1), f: venc(diaS, mv, av), monto: a.pagaRenta ? Math.max(0, c(rentaR.proy.saldo)) : 0, nota: a.nota }); });
    var nomT = netoEmp + decimos, impT = iva104 + f103 + (obl.filter(function (o) { return o.monto && /IR |F101|F102/.test(o.n); }).reduce(function (s, o) { return s + o.monto; }, 0));
    var total = impT + nomT + iess + fr;
    var cubre = caja == null ? null : caja - total, fixM = Math.round(gFijoM);
    var rd = { mes: MESES_L[mv - 1] + ' ' + av, dg: dg, obl: obl.sort(function (a, b) { return a.f < b.f ? -1 : 1; }), perAct: perTxt,
      iva: d2(iva104), f103: d2(f103), iess: d2(iess), fr: d2(fr), netoEmp: d2(netoEmp), decimos: d2(decimos), nominaTot: d2(nomT + iess + fr), imp: d2(impT),
      total: d2(total), caja: caja == null ? null : d2(caja), remanente: cubre == null ? null : d2(cubre), hayNom: hayNom,
      nivel: cubre == null ? 'nd' : cubre < 0 ? 'crit' : cubre < fixM * 0.5 ? 'warn' : 'ok', gastoFijoM: d2(fixM) };

    return { ruc: ruc, nombre: String(cli.razonSocial || cli.nombre || cli.nombreComercial || ruc), anio: anio, mesesTr: mesesTr, fuente: fuente, tc: tc,
      totales: { ing: d2(tI), cos: d2(tC), gas: d2(tG), util: d2(tU) }, kpi: kpi, meses: meses, renta: rentaR, radar: rd, avisos: avisos, inp: inp, hayNom: hayNom };
  }

  /* ===================== CALENDARIO ===================== */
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
    return iso(dt);
  }
  function anuales(mes, tc, cli) {
    var o = [], sem = /semestral/i.test(String(cli.periodicidadIva || cli.periodicidad || ''));
    if (mes === 1 || mes === 7) if (sem) o.push({ n: 'F104 · IVA semestral', per: mes === 1 ? '2.º semestre {y}' : '1.er semestre {y}', nota: 'Solo contribuyentes con declaración semestral' });
    if (mes === 2) o.push({ n: 'Anexo RDEP · Relación de dependencia', per: 'Ejercicio {y}', nota: 'Obligatorio si tuvo empleados en el ejercicio' });
    if (mes === 3 && (!tc.soc || tc.reg !== 'RG')) o.push({ n: 'IR anual (F102 / RIMPE)', per: 'Ejercicio {y}', pagaRenta: true, nota: 'Impuesto a la renta personas naturales / RIMPE' });
    if (mes === 4 && tc.soc && tc.reg === 'RG') o.push({ n: 'IR sociedades (F101)', per: 'Ejercicio {y}', pagaRenta: true, nota: 'Impuesto a la renta causado menos retenciones y anticipos' });
    if (mes === 5 && tc.soc) o.push({ n: 'Anexos societarios (accionistas / dividendos)', per: 'Ejercicio {y}', nota: 'Verifique obligación según Supercias / SRI' });
    return o;
  }

  /* ===================== ESTILOS / DOM ===================== */
  function injectCss() {
    if (document.getElementById('jbi-css')) return;
    var s = document.createElement('style'); s.id = 'jbi-css';
    s.textContent = '.jbi{padding:16px;color:#1f2937}.jbi h2{margin:0 0 4px;font-size:20px}.jbi h3{margin:16px 0 8px;font-size:15px}.jbi .sub{color:#6b7280;font-size:13px;margin-bottom:10px}' +
      '.jbi-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid #d1d5db;margin:12px 0}.jbi-tab{padding:8px 12px;border-radius:6px 6px 0 0;cursor:pointer;background:none;border:0;font-size:13px}.jbi-tab.on{background:#1e3a5f;color:#fff}' +
      '.jbi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.jbi-k{border:1px solid #e5e7eb;border-left:5px solid #9ca3af;border-radius:8px;padding:10px;background:#fff}' +
      '.jbi-k.ok{border-left-color:#16a34a}.jbi-k.warn{border-left-color:#f59e0b}.jbi-k.crit{border-left-color:#dc2626}.jbi-k span{font-size:12px;color:#6b7280}.jbi-k b{display:block;font-size:20px;margin:2px 0}.jbi-k small{font-size:11px;color:#6b7280}' +
      '.jbi-b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;color:#fff}.jbi-b.ok{background:#16a34a}.jbi-b.warn{background:#d97706}.jbi-b.crit{background:#dc2626}.jbi-b.nd{background:#9ca3af}' +
      '.jbi table{width:100%;border-collapse:collapse;font-size:13px;background:#fff}.jbi th,.jbi td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left}.jbi th{background:#f3f4f6}.jbi td.r,.jbi th.r{text-align:right}' +
      '.jbi-w{background:#fef3c7;border:1px solid #f59e0b;padding:8px 10px;border-radius:6px;font-size:12px;margin:6px 0}.jbi-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin:8px 0}' +
      '.jbi-f label{font-size:12px;color:#374151;display:block}.jbi-f input{width:100%;border:1px solid #d1d5db;border-radius:6px;padding:5px 8px;font-size:13px}.jbi-btn{padding:6px 12px;border-radius:6px;background:#1e3a5f;color:#fff;border:0;cursor:pointer;font-size:13px;margin-right:6px}' +
      '.jbi-tot td{font-weight:700;background:#f9fafb}.jbi-nav{cursor:pointer}';
    document.head.appendChild(s);
  }
  function getHost() {
    // Clientes: <div id="workspace"> (hermanas sec-cDash, sec-cFact...)
    var ref = document.getElementById('sec-cDash');
    if (ref && ref.parentNode) return ref.parentNode;
    return document.getElementById('workspace') || document.body;
  }
  function ensureSec() {
    var el = document.getElementById(CFG.secId), host = getHost();
    if (!el) { el = document.createElement('section'); el.id = CFG.secId; }
    el.classList.add('sec');                 // misma clase que las demás vistas
    el.classList.remove('active', 'hidden'); // el ERP usa "on", no "active"
    if (el.parentNode !== host) host.appendChild(el);
    return el;
  }
  function showSec() {
    var ws = document.getElementById('workspace');
    var main = document.querySelector('main');
    if (ws) ws.classList.remove('hidden');
    (main || document).querySelectorAll('.sec').forEach(function (s) {
      s.classList.toggle('on', s.id === CFG.secId);
      s.style.display = '';                  // la visibilidad la manda solo la clase .sec.on
    });
    var nav = document.getElementById(CFG.navCliente);
    if (nav) nav.querySelectorAll('.nav-a.on').forEach(function (b) { b.classList.remove('on'); });
    var mine = nav && nav.querySelector('[data-jbi="cliente"]');
    if (mine) mine.classList.add('on');
  }
  function placeBtn(b, aside) {            // justo debajo de "Auditoría Integral"; si aún no existe, al final del último .seg-c
    var aud = aside.querySelector('[data-jaud="cliente"]');
    if (aud && aud.parentNode) { if (aud.nextSibling !== b) aud.parentNode.insertBefore(b, aud.nextSibling); return; }
    if (b.parentNode) return;
    var cont = aside.querySelector('nav') || aside, segs = cont.querySelectorAll('.seg-c');
    (segs.length ? segs[segs.length - 1] : cont).appendChild(b);
  }
  function injectBtn() {
    var aside = document.getElementById(CFG.navCliente);
    if (!aside) return;
    var ex = aside.querySelector('[data-jbi="cliente"]');
    if (ex && ex.classList.contains('nav-a')) { placeBtn(ex, aside); return; }
    if (ex) ex.remove();
    var b = document.createElement('a');
    b.className = 'nav-a jbi-nav';
    b.setAttribute('data-jbi', 'cliente');
    b.setAttribute('data-s', 'cBIFiscal');
    b.innerHTML = '<i class="fas fa-chart-line"></i> BI Fiscal Gerencial';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); abrir(); });
    placeBtn(b, aside);
  }
  function syncNav() {
    var navC = document.getElementById(CFG.navCliente);
    if (!navC) return;
    var ex = navC.querySelector('[data-jbi="cliente"]');
    if (getCli()) injectBtn(); else if (ex) ex.remove();
  }

  /* ===================== RENDER ===================== */
  var NIV = { ok: 'Óptimo', warn: 'Alerta', crit: 'Crítico', nd: 'Sin datos' };
  function badge(n) { return '<span class="jbi-b ' + n + '">' + NIV[n] + '</span>'; }
  function kcard(t, v, n, sub) { return '<div class="jbi-k ' + n + '"><span>' + esc(t) + '</span><b>' + v + '</b>' + badge(n) + (sub ? '<br><small>' + sub + '</small>' : '') + '</div>'; }
  function tr(cells, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (x, i) { return '<td' + (i ? ' class="r"' : '') + '>' + x + '</td>'; }).join('') + '</tr>'; }
  function avisosHtml(R) { return R.avisos.map(function (a) { return '<div class="jbi-w">' + esc(a) + '</div>'; }).join(''); }

  function tabKpis(R) {
    var k = R.kpi, h = '<div class="jbi-grid">' +
      kcard('Liquidez corriente', rt(k.liq.v), k.liq.n, 'Activo cte. ' + money(k.ac) + ' / Pasivo cte. ' + money(k.pc)) +
      kcard('Capital de trabajo neto', money(k.ctn.v), k.ctn.n, 'Activo cte. − Pasivo cte.') +
      kcard('Margen bruto', pc(k.mb.v), k.mb.n, 'Ingresos − costo de ventas') +
      kcard('Margen neto', pc(k.mn.v), k.mn.n, 'Utilidad acumulada ' + money(R.totales.util)) +
      kcard('Rotación de cartera', k.dso.v == null ? 'n/d' : rt(k.dso.v) + ' días', k.dso.n, k.cxc == null ? 'Sin cartera registrada' : 'Cartera ' + money(k.cxc)) +
      kcard('Punto de equilibrio mensual', k.pe.v == null ? 'n/d' : money(k.pe.v), k.pe.n, 'Ventas mensuales prom. ' + money(k.pe.ventaM) + (k.pe.cob == null ? '' : ' (' + rt(k.pe.cob) + '× PE)')) + '</div>';
    h += '<p class="sub" style="margin-top:8px">Fuente de resultados: ' + esc(R.fuente) + ' · Balance: ' + esc(k.fuenteBal) + ' · Inventario valorado: ' + money(k.inv) + ' · ' + R.mesesTr + ' mes(es) con movimiento.</p>';
    h += '<h3>Comparativo mes a mes · Ejercicio ' + R.anio + '</h3><div style="overflow-x:auto"><table><tr><th>Mes</th><th class="r">Ingresos</th><th class="r">Costos</th><th class="r">Gastos</th><th class="r">Utilidad</th><th class="r">Var. ingresos</th><th class="r">Margen bruto</th><th class="r">Margen neto</th><th class="r">Liquidez</th><th class="r">Cap. trabajo</th></tr>';
    R.meses.forEach(function (m, i) {
      if (!m.activo) return;
      var p = i > 0 ? R.meses[i - 1] : null, v = p && p.ing > 0 ? pc((m.ing - p.ing) / p.ing * 100) : '—';
      h += tr([MESES[i], money(m.ing), money(m.cos), money(m.gas), money(m.util), v, pc(m.mb), pc(m.mn), rt(m.liq), m.ctn == null ? 'n/d' : money(m.ctn)]);
    });
    h += tr(['Total', money(R.totales.ing), money(R.totales.cos), money(R.totales.gas), money(R.totales.util), '', pc(k.mb.v), pc(k.mn.v), rt(k.liq.v), money(k.ctn.v)], 'jbi-tot');
    return h + '</table></div><div style="max-width:900px;height:260px;margin-top:12px"><canvas id="jbiChart"></canvas></div>';
  }
  function inputsRenta(R) {
    var i = R.inp || {};
    function f(id, lb, v, st) { return '<div><label>' + lb + '</label><input data-in="' + id + '" type="' + (st || 'number') + '" step="0.01" value="' + (v == null ? '' : esc(v)) + '"></div>'; }
    return '<div class="jbi-f">' + f('gnd', 'Gastos no deducibles (USD)', i.gnd || 0) + f('exentos', 'Ingresos exentos / deducciones adicionales (USD)', i.exentos || 0) +
      f('anticipo', 'Anticipo de renta pagado (USD)', i.anticipo || 0) + f('creditoPrev', 'Crédito tributario de años anteriores (USD)', i.creditoPrev || 0) +
      (R.tc.reg === 'RG' && R.tc.soc ? f('tarifaPct', 'Tarifa IR % (25 general; ajuste por reducción)', i.tarifaPct != null && i.tarifaPct !== '' ? i.tarifaPct : R.renta.tarifa) : '') +
      f('cajaManual', 'Caja y bancos disponible (manual, opcional)', i.cajaManual != null ? i.cajaManual : '') +
      (R.tc.soc ? '<div><label>Participación trabajadores 15%</label><select data-in="pt" style="width:100%;border:1px solid #d1d5db;border-radius:6px;padding:5px 8px"><option value="">Automático</option><option value="1"' + (i.pt === true ? ' selected' : '') + '>Aplicar</option><option value="0"' + (i.pt === false ? ' selected' : '') + '>No aplicar</option></select></div>' : '') +
      '</div><button class="jbi-btn" data-act="recalc">Recalcular</button>';
  }
  function tabRenta(R) {
    var r = R.renta, a = r.alFecha, p = r.proy, rows = [
      ['Utilidad contable', a.util, p.util], ['(−) Participación trabajadores 15%', a.pt, p.pt], ['(+) Gastos no deducibles', a.gnd, p.gnd], ['(−) Ingresos exentos / deducciones', a.exe, p.exe],
      ['Base imponible', a.base, p.base], ['Impuesto a la renta causado', a.causado, p.causado], ['(−) Retenciones en la fuente recibidas', a.ret, p.ret], ['(−) Anticipo pagado', a.antic, p.antic],
      ['(−) Crédito tributario años anteriores', a.cred0, p.cred0]];
    var h = '<p class="sub">Régimen: <b>' + esc(R.tc.label) + '</b> · ' + esc(a.desc) + '. Retenciones: ' + esc(r.fuenteRet) + '.</p>' + inputsRenta(R) +
      '<table><tr><th>Concepto</th><th class="r">A la fecha (' + R.mesesTr + ' m)</th><th class="r">Proyección anual ' + R.anio + '</th></tr>' + rows.map(function (x) { return tr([x[0], money(x[1]), money(x[2])]); }).join('');
    function res(v) { return v >= 0 ? 'Saldo a pagar ' + money(v) : 'Crédito tributario estimado ' + money(-v); }
    return h + tr(['Resultado', res(a.saldo), res(p.saldo)], 'jbi-tot') + '</table>' +
      '<p class="sub" style="margin-top:6px">Retenciones de IVA recibidas del ejercicio (se compensan en F104, no en renta): ' + money(r.retIva) + '</p>';
  }
  function tabRadar(R) {
    var d = R.radar, h = '<p class="sub">Vencimientos de <b>' + esc(d.mes) + '</b> (período ' + esc(d.perAct) + ') · 9.º dígito del RUC: <b>' + esc(d.dg) + '</b></p>' +
      '<table><tr><th>Obligación</th><th>Período</th><th>Vence</th><th class="r">Estimado a desembolsar</th><th>Detalle</th></tr>' +
      d.obl.map(function (o) { return tr([esc(o.n), esc(o.per), esc(o.f), money(d2(o.monto)), esc(o.nota)]); }).join('') + '</table>' +
      '<h3>Provisión de efectivo requerida</h3><table>' + [
        ['Impuestos (F104 + F103' + (d.obl.some(function (o) { return o.pagaRenta; }) ? ' + renta' : '') + ')', d.imp], ['Sueldos netos + provisión décimos', d.netoEmp + d.decimos], ['IESS (aportes personal + patronal)', d.iess], ['Fondos de reserva', d.fr]
      ].map(function (x) { return tr([x[0], money(x[1])]); }).join('') + tr(['Total provisión', money(d.total)], 'jbi-tot') +
      tr(['Caja y bancos disponible', d.caja == null ? 'n/d (ingrese manualmente en la pestaña Renta)' : money(d.caja)]) +
      tr(['Remanente tras pagos', (d.remanente == null ? 'n/d' : money(d.remanente)) + ' ' + badge(d.nivel)], 'jbi-tot') + '</table>';
    if (!d.hayNom) h += '<div class="jbi-w">No se detectó nómina en contData: la provisión de sueldos/IESS es $0.00.</div>';
    h += '<p class="sub">Alerta si el remanente es menor al 50% del gasto fijo mensual (' + money(d.gastoFijoM) + '). Fechas trasladadas al siguiente día hábil por fines de semana y feriados de ley; no incluye traslados por decreto.</p>';
    return h;
  }
  function render() {
    var cli = getCli(); if (!cli) return;
    var ruc = String(cli.ruc).trim(); if (S && S.ruc !== ruc) S = null;
    var inp = storeLoad(ruc), sec = ensureSec();
    S = calcular(cli, inp); lastRuc = ruc;
    var body = tab === 0 ? tabKpis(S) : tab === 1 ? tabRenta(S) : tabRadar(S);
    var tn = ['1. Indicadores financieros', '2. Simulador Renta ' + S.anio, '3. Radar tributario y caja'];
    sec.innerHTML = '<div class="jbi"><h2>BI Fiscal Gerencial</h2><div class="sub">' + esc(S.nombre) + ' · RUC ' + esc(S.ruc) + ' · ' + esc(S.tc.label) + ' · Ejercicio ' + S.anio + '</div>' +
      '<div><button class="jbi-btn" data-act="pdf">Exportar PDF</button></div><div class="jbi-tabs">' +
      tn.map(function (t, i) { return '<button class="jbi-tab' + (i === tab ? ' on' : '') + '" data-tab="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>' + avisosHtml(S) + body + '</div>';
    sec.querySelectorAll('.jbi-tab').forEach(function (b) { b.addEventListener('click', function () { tab = +b.getAttribute('data-tab'); render(); }); });
    sec.querySelectorAll('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-act');
        if (a === 'pdf') exportPDF();
        else if (a === 'recalc') { var o = storeLoad(ruc); sec.querySelectorAll('[data-in]').forEach(function (el) {
          var k = el.getAttribute('data-in'), v = el.value;
          if (k === 'pt') o.pt = v === '' ? null : v === '1'; else if (k === 'cajaManual' || k === 'tarifaPct') o[k] = v === '' ? null : num(v); else o[k] = num(v);
        }); storeSave(ruc, o); render(); }
      });
    });
    drawChart();
  }
  function drawChart() {
    if (chart) { try { chart.destroy(); } catch (e) {} chart = null; }
    var cv = document.getElementById('jbiChart'); if (!cv || !window.Chart || !S) return;
    var ms = S.meses.filter(function (m) { return m.activo; });
    try {
      chart = new window.Chart(cv.getContext('2d'), { type: 'bar', data: { labels: ms.map(function (m) { return MESES[m.m - 1]; }), datasets: [
        { label: 'Ingresos', data: ms.map(function (m) { return m.ing; }), backgroundColor: '#1e3a5f' },
        { label: 'Costos + gastos', data: ms.map(function (m) { return r2(m.cos + m.gas); }), backgroundColor: '#c9a227' },
        { label: 'Utilidad', data: ms.map(function (m) { return m.util; }), type: 'line', borderColor: '#16a34a', backgroundColor: '#16a34a', tension: .2 }] },
        options: { responsive: true, maintainAspectRatio: false, animation: false } });
    } catch (e) { chart = null; }
  }
  function abrir() {
    var cli = getCli(); if (!cli) return;
    injectCss(); ensureSec(); showSec(); render();
  }

  /* ===================== PDF ===================== */
  function exportPDF() {
    var cli = getCli(); if (!cli || !S || S.ruc !== String(cli.ruc).trim()) return;
    if (!window.jspdf || !window.jspdf.jsPDF) { alert('jsPDF no está disponible.'); return; }
    var R = S, doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' }), y = 40, k = R.kpi, W = doc.internal.pageSize.getWidth();
    function at(head, body, opt) { doc.autoTable(Object.assign({ startY: y, head: [head], body: body, styles: { fontSize: 8 }, headStyles: { fillColor: [30, 58, 95] }, margin: { left: 40, right: 40 } }, opt || {})); y = doc.lastAutoTable.finalY + 14; }
    function ttl(t) { if (y > 740) { doc.addPage(); y = 40; } doc.setFontSize(11); doc.setFont(undefined, 'bold'); doc.text(t, 40, y); y += 8; }
    doc.setFontSize(15); doc.setFont(undefined, 'bold'); doc.text('BI Fiscal Gerencial · Ejercicio ' + R.anio, 40, y); y += 16;
    doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.text(R.nombre + ' · RUC ' + R.ruc + ' · ' + R.tc.label, 40, y); y += 12;
    doc.text('Generado: ' + new Date().toLocaleString('es-EC') + ' · Cifras en USD', 40, y); y += 14;
    ttl('1. Indicadores financieros');
    at(['Indicador', 'Valor', 'Semáforo'], [['Liquidez corriente', rt(k.liq.v), NIV[k.liq.n]], ['Capital de trabajo neto', money(k.ctn.v), NIV[k.ctn.n]], ['Margen bruto', pc(k.mb.v), NIV[k.mb.n]], ['Margen neto', pc(k.mn.v), NIV[k.mn.n]],
      ['Rotación de cartera (días)', k.dso.v == null ? 'n/d' : rt(k.dso.v), NIV[k.dso.n]], ['Punto de equilibrio mensual', k.pe.v == null ? 'n/d' : money(k.pe.v), NIV[k.pe.n]]]);
    at(['Mes', 'Ingresos', 'Costos', 'Gastos', 'Utilidad', 'M. bruto', 'M. neto', 'Liquidez'], R.meses.filter(function (m) { return m.activo; }).map(function (m) { return [MESES[m.m - 1], money(m.ing), money(m.cos), money(m.gas), money(m.util), pc(m.mb), pc(m.mn), rt(m.liq)]; }));
    var cv = document.getElementById('jbiChart');
    if (cv && chart) { try { if (y > 560) { doc.addPage(); y = 40; } doc.addImage(cv.toDataURL('image/png'), 'PNG', 40, y, W - 80, 170); y += 184; } catch (e) {} }
    ttl('2. Simulador de Impuesto a la Renta ' + R.anio);
    var a = R.renta.alFecha, p = R.renta.proy;
    at(['Concepto', 'A la fecha', 'Proyección anual'], [['Utilidad contable', money(a.util), money(p.util)], ['(−) Participación trabajadores', money(a.pt), money(p.pt)], ['(+) Gastos no deducibles', money(a.gnd), money(p.gnd)], ['(−) Exentos / deducciones', money(a.exe), money(p.exe)],
      ['Base imponible', money(a.base), money(p.base)], ['IR causado', money(a.causado), money(p.causado)], ['(−) Retenciones recibidas', money(a.ret), money(p.ret)], ['(−) Anticipo', money(a.antic), money(p.antic)], ['(−) Crédito años anteriores', money(a.cred0), money(p.cred0)],
      ['Resultado (+ pagar / − crédito)', money(a.saldo), money(p.saldo)]]);
    ttl('3. Radar de obligaciones · ' + R.radar.mes);
    at(['Obligación', 'Período', 'Vence', 'Estimado'], R.radar.obl.map(function (o) { return [o.n, o.per, o.f, money(d2(o.monto))]; }));
    at(['Provisión de efectivo', 'USD'], [['Impuestos', money(R.radar.imp)], ['Nómina neta + décimos', money(R.radar.netoEmp + R.radar.decimos)], ['IESS', money(R.radar.iess)], ['Fondos de reserva', money(R.radar.fr)], ['Total', money(R.radar.total)],
      ['Caja disponible', R.radar.caja == null ? 'n/d' : money(R.radar.caja)], ['Remanente (' + NIV[R.radar.nivel] + ')', R.radar.remanente == null ? 'n/d' : money(R.radar.remanente)]]);
    doc.setFontSize(7); R.avisos.forEach(function (t) { if (y > 800) { doc.addPage(); y = 40; } var ls = doc.splitTextToSize('• ' + t, W - 80); doc.text(ls, 40, y); y += ls.length * 9; });
    doc.save('BI-Fiscal_' + R.ruc + '_' + R.anio + '.pdf');
  }

  /* ===================== CICLO / TIEMPO REAL ===================== */
  function firmaDatos(cli) {
    var cd = cli.contData || {}, s = String(cli.ruc);
    Object.keys(cd).forEach(function (k) { var v = cd[k]; s += '|' + k + ':' + (Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : String(v).length)); });
    ['ventas', 'compras', 'asientos', 'retenciones'].forEach(function (k) { var a = arr(cd[k]); if (a.length) { var l = a[a.length - 1]; s += '#' + k + (l && (l.id || l.fecha || l.total || l.valor) || ''); } });
    return s;
  }
  function tick() {
    try {
      syncNav();
      var cli = getCli(), ruc = cli ? String(cli.ruc).trim() : null, sec = document.getElementById(CFG.secId);
      if (ruc !== lastRuc) {                                   // cambio de cliente: purgar todo rastro del anterior
        lastRuc = ruc; S = null; lastSig = ''; tab = 0;
        if (chart) { try { chart.destroy(); } catch (e) {} chart = null; }
        if (sec) sec.innerHTML = '';
      }
      if (cli && sec && sec.classList.contains('on')) {
        var sig = firmaDatos(cli);
        if (sig !== lastSig) { lastSig = sig; if (!sec.innerHTML || S) { var act = document.activeElement; if (!(act && sec.contains(act) && act.tagName === 'INPUT')) render(); } }
      }
    } catch (e) { try { console.error('[BI Fiscal]', e); } catch (_) {} }
  }
  function init() {
    injectCss();
    tick();
    setInterval(tick, CFG.pollMs);
    var obs = new MutationObserver(function () { syncNav(); });
    var n = document.getElementById(CFG.navCliente);
    if (n) obs.observe(n, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.JAVTEFA_BI_FISCAL = { calcular: calcular, abrir: abrir, exportarPDF: exportPDF, params: P };
})();
