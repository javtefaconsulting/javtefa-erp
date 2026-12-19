/* JAVTEFA ERP - Modulo Integral de Auditoria Financiera y Tributaria - Entrega 1 */
(function () {
  'use strict';
  if (window.__JAUD_LOADED__) return;
  window.__JAUD_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = {
    dbName: 'javtefa_auditoria',
    dbVersion: 1,
    paramsUrl: 'parametros_auditoria.json',
    navCliente: 'navCliente',
    navDespacho: 'navDespacho',
    secCliente: 'sec-cAuditoria',
    secDespacho: 'sec-dAuditoria',
    pollMs: 1200
  };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var TABS = ['0. Panel del encargo', '1. Planificación', '2. Papeles de trabajo', '3. Cumplimiento 2026', '4. Hallazgos NIA 265', '5. Informe NIA 700'];

  var DEFAULT_PARAMS = {
    materialidad: { porcentajes: { ingresos: 0.01, activos: 0.015, utilidad: 0.05 }, ejecucion: 0.75, trivialidad: 0.05 },
    marcas: [], cedulas: [], checklists: {}
  };

  var P = DEFAULT_PARAMS;      // parametros
  var S = null;                // estado calculado del encargo activo
  var tabActual = 0;
  var lastRuc = null;
  var running = false;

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
  function pct(n) { return (n * 100).toFixed(0) + '%'; }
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

    function getRol() {
    var c = [window.currentUser, window.usuario, window.USER, window.sessionUser, window.activeUser];
    for (var i = 0; i < c.length; i++) if (c[i] && (c[i].rol || c[i].role)) return c[i].rol || c[i].role;
    return window.rolActual || window.currentRole || window.ROL_ACTUAL || null;
  }
 function canAudit() {
  return true;
}
  function hashObj(o) {
    var s = JSON.stringify(o), h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return String(h);
  }

  /* ===================== INDEXEDDB ===================== */
  var dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (res, rej) {
      var rq = indexedDB.open(CFG.dbName, CFG.dbVersion);
      rq.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (n) {
          if (!db.objectStoreNames.contains(n)) {
            var st = db.createObjectStore(n, { keyPath: 'id' });
            st.createIndex('ruc', 'ruc', { unique: false });
            if (n !== 'encargos') st.createIndex('encId', 'encId', { unique: false });
          }
        });
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
    return dbPromise;
  }
  function dbOp(store, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(store, mode), st = tx.objectStore(store), out = fn(st);
        tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = function () { rej(tx.error); };
        tx.onabort = function () { rej(tx.error); };
      });
    });
  }
  function dbPut(store, obj) { return dbOp(store, 'readwrite', function (s) { return s.put(obj); }); }
  function dbGet(store, id) { return dbOp(store, 'readonly', function (s) { return s.get(id); }); }
  function dbAll(store) { return dbOp(store, 'readonly', function (s) { return s.getAll(); }); }
  function dbByIdx(store, idx, val) { return dbOp(store, 'readonly', function (s) { return s.index(idx).getAll(val); }); }

  /* ===================== PARAMETROS ===================== */
  function loadParams() {
    return fetch(CFG.paramsUrl, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { P = j; })
      .catch(function (e) { console.warn('[Auditoría] parametros_auditoria.json no disponible, uso valores por defecto', e); P = DEFAULT_PARAMS; });
  }

  /* ===================== EXTRACCION DE DATOS ===================== */
  function normDocs(list, tipo) {
    return arr(list).map(function (d) {
      var total = num(first(d, ['total', 'importeTotal', 'valorTotal', 'valor']));
      var base = num(first(d, ['subtotal', 'baseImponible', 'base', 'subTotalSinImpuestos']));
      return {
        tipo: tipo,
        numero: String(first(d, ['numero', 'numDoc', 'numeroDocumento', 'secuencial', 'claveAcceso']) || ''),
        fecha: String(first(d, ['fecha', 'fechaEmision', 'fechaEmisionDoc']) || ''),
        tercero: String(first(d, ['ruc', 'rucComprador', 'rucProveedor', 'identificacion', 'cliente', 'proveedor']) || ''),
        base: base || total,
        total: total || base,
        pago: String(first(d, ['formaPago', 'forma_pago', 'pago', 'metodoPago']) || '')
      };
    });
  }
  function extraerDatos(cli) {
    var cd = cli.contData || {};
    var ventas = normDocs(cd.ventas || cd.sales, 'venta');
    var compras = normDocs(cd.compras || cd.purchases, 'compra');
    var retenciones = arr(cd.retenciones || cd.retentions).map(function (r) {
      return { valor: num(first(r, ['valorRetenido', 'valor', 'total', 'retenido'])), fecha: String(first(r, ['fecha', 'fechaEmision']) || '') };
    });
    var asientos = arr(cd.asientos || cd.diario || cd.entries).map(function (a) {
      var movs = arr(first(a, ['movimientos', 'detalle', 'lineas', 'items']) || []).map(function (m) {
        return { cuenta: String(first(m, ['cuenta', 'codigo', 'codCuenta']) || ''), debe: num(first(m, ['debe', 'debito'])), haber: num(first(m, ['haber', 'credito'])) };
      });
      if (!movs.length && (a.debe != null || a.haber != null)) {
        movs = [{ cuenta: String(first(a, ['cuenta', 'codigo']) || ''), debe: num(a.debe), haber: num(a.haber) }];
      }
      return { fecha: String(first(a, ['fecha']) || ''), movs: movs };
    });
    return { ventas: ventas, compras: compras, retenciones: retenciones, asientos: asientos };
  }
  function resumen(d) {
    var t = { ingresos: 0, compras: 0, retenciones: 0, activos: 0, pasivos: 0, ingresosCont: 0, gastos: 0, descuadrados: 0, fueraEjercicio: 0 };
    d.ventas.forEach(function (v) { t.ingresos += v.base; });
    d.compras.forEach(function (c) { t.compras += c.base; });
    d.retenciones.forEach(function (r) { t.retenciones += r.valor; });
    d.asientos.forEach(function (a) {
      var dsum = 0, hsum = 0;
      a.movs.forEach(function (m) {
        dsum += m.debe; hsum += m.haber;
        var g = m.cuenta.charAt(0), neto = m.debe - m.haber;
        if (g === '1') t.activos += neto;
        else if (g === '2') t.pasivos += -neto;
        else if (g === '4') t.ingresosCont += -neto;
        else if (g === '5' || g === '6') t.gastos += neto;
      });
      if (Math.abs(dsum - hsum) > 0.01) t.descuadrados++;
    });
    t.utilidad = t.ingresosCont - t.gastos;
    if (!t.ingresos && t.ingresosCont) t.ingresos = t.ingresosCont;
    return t;
  }

  /* ===================== AÑO FISCAL (selector de Resumen Cliente) ===================== */
  function anioDe(f) {
    var s = String(f || ''), m = /^(\d{4})[-\/]/.exec(s) || /[-\/](\d{4})/.exec(s);
    return m ? +m[1] : 0;
  }
  /* Deja solo ventas, compras, retenciones y asientos del año elegido (evita falsos R07/R08 por mezcla de ejercicios). */
  function filtrarAnio(d, y) {
    function ok(x) { return anioDe(x.fecha) === y; }
    return { ventas: d.ventas.filter(ok), compras: d.compras.filter(ok), retenciones: d.retenciones.filter(ok), asientos: d.asientos.filter(ok) };
  }

  /* ===================== MATERIALIDAD NIA 320 ===================== */
  function calcMaterialidad(t) {
    var p = (P.materialidad && P.materialidad.porcentajes) || DEFAULT_PARAMS.materialidad.porcentajes;
    var ej = (P.materialidad && P.materialidad.ejecucion) || 0.75;
    var tr = (P.materialidad && P.materialidad.trivialidad) || 0.05;
    var bench = [
      { clave: 'ingresos', nombre: 'Ingresos', base: t.ingresos, pct: p.ingresos },
      { clave: 'activos', nombre: 'Activos totales', base: t.activos, pct: p.activos },
      { clave: 'utilidad', nombre: 'Utilidad antes de impuestos', base: t.utilidad, pct: p.utilidad }
    ].map(function (b) { b.valor = b.base > 0 ? b.base * b.pct : 0; return b; });
    var validos = bench.filter(function (b) { return b.valor > 0; });
    var sel = validos.length ? validos.reduce(function (a, b) { return b.valor < a.valor ? b : a; }) : null;
    var global = sel ? sel.valor : 0;
    return {
      benchmarks: bench, seleccionado: sel ? sel.clave : null, global: global,
      ejecucion: global * ej, trivialidad: global * tr, pctEjecucion: ej, pctTrivialidad: tr,
      sinDatos: !sel
    };
  }

  /* ===================== RIESGOS NIA 315 ===================== */
  function calcRiesgos(d, t, m) {
    var R = [];
    function add(id, titulo, asercion, nivel, activo, evidencia, cedula, respuesta) {
      R.push({ riesgoId: id, titulo: titulo, asercion: asercion, nivel: activo ? nivel : 'bajo', activo: !!activo,
               significativo: activo && nivel === 'alto', evidencia: evidencia, cedula: cedula, respuesta: respuesta, nia: 'NIA 315' });
    }
    var sinAsientos = d.asientos.length === 0;
    add('R01', 'Información contable insuficiente', 'Integridad', 'alto', sinAsientos && (d.ventas.length || d.compras.length),
        sinAsientos ? 'Existen documentos sin asientos contables cargados.' : 'Asientos disponibles.', 'A-2',
        'Solicitar libro diario/mayor completo del periodo antes de ejecutar pruebas.');

    var sinRet = d.compras.length > 0 && d.retenciones.length === 0;
    add('R02', 'Compras sin retenciones registradas', 'Cumplimiento / Integridad', 'alto', sinRet,
        d.compras.length + ' compras y ' + d.retenciones.length + ' retenciones.', 'T-3',
        'Revisar sujeción a retención en compras y cotejar con Formularios 103/104.');

    var ef = d.ventas.concat(d.compras).filter(function (x) { return x.total > 500 && /efectivo|^01$|cash/i.test(x.pago); });
    add('R03', 'Operaciones > USD 500 en efectivo (bancarización)', 'Cumplimiento / Ocurrencia', 'alto', ef.length > 0,
        ef.length + ' operaciones > USD 500 con pago en efectivo.', 'T-2',
        'Solicitar soporte bancario; evaluar impacto en deducibilidad y crédito tributario.');

    add('R04', 'Asientos descuadrados', 'Exactitud', 'alto', t.descuadrados > 0,
        t.descuadrados + ' asientos con debe ≠ haber.', 'T-5', 'Recalcular y corregir asientos; evaluar controles del sistema contable.');

    var seen = {}, dup = 0;
    d.ventas.concat(d.compras).forEach(function (x) {
      if (!x.numero) return;
      var k = x.tipo + '|' + x.tercero + '|' + x.numero;
      if (seen[k]) dup++; else seen[k] = 1;
    });
    add('R05', 'Comprobantes duplicados', 'Ocurrencia / Exactitud', 'medio', dup > 0,
        dup + ' comprobantes con la misma numeración y tercero.', 'T-7', 'Verificar autorizaciones SRI y depurar duplicados.');

    var porCli = {}, totV = 0;
    d.ventas.forEach(function (v) { porCli[v.tercero] = (porCli[v.tercero] || 0) + v.base; totV += v.base; });
    var top = 0, topK = '';
    Object.keys(porCli).forEach(function (k) { if (porCli[k] > top) { top = porCli[k]; topK = k; } });
    var conc = totV > 0 ? top / totV : 0;
    add('R06', 'Concentración de ingresos en un cliente', 'Ocurrencia', 'medio', conc > 0.5,
        'Cliente ' + (topK || 's/d') + ' representa ' + pct(conc) + ' de ventas.', 'T-1', 'Confirmar saldos/operaciones y evaluar dependencia.');

    var yr = new Date().getFullYear();
    var fuera = 0;
    d.asientos.forEach(function (a) { var y = parseInt((a.fecha || '').slice(0, 4), 10); if (y && y !== (S && S.anio || yr)) fuera++; });
    add('R07', 'Asientos fuera del ejercicio (corte)', 'Corte', 'medio', fuera > 0, fuera + ' asientos con fecha fuera del ejercicio.', 'T-5', 'Pruebas de corte de ingresos y gastos.');

    var difVC = Math.abs(t.ingresos - t.ingresosCont);
    var act8 = d.asientos.length > 0 && d.ventas.length > 0 && !m.sinDatos && difVC > m.ejecucion;
    add('R08', 'Ventas vs ingresos contables no concilian', 'Integridad / Exactitud', 'alto', act8,
        'Diferencia ' + money(difVC) + ' vs materialidad de ejecución ' + money(m.ejecucion) + '.', 'T-1', 'Conciliar ventas (ATS/104) con cuentas de ingreso.');
    return R;
  }

  /* ===================== HOJA DE RUTA NIA 300 ===================== */
  function tareasDef(d, t, m, R) {
    var hayDatos = d.ventas.length + d.compras.length + d.asientos.length > 0;
    return [
      { tareaId: 'F01', fase: 'Planificación', titulo: 'Aceptación y continuidad del cliente (NIA 210/220)', cedula: 'A-1', auto: !!(getCli() && getCli().ruc) },
      { tareaId: 'F02', fase: 'Planificación', titulo: 'Obtención automática de datos del cliente', cedula: 'A-2', auto: hayDatos },
      { tareaId: 'F03', fase: 'Planificación', titulo: 'Determinación de materialidad (NIA 320)', cedula: 'B-1', auto: !m.sinDatos },
      { tareaId: 'F04', fase: 'Planificación', titulo: 'Evaluación inicial de riesgos (NIA 315)', cedula: 'B-1', auto: R.length > 0 },
      { tareaId: 'F05', fase: 'Ejecución', titulo: 'Respuesta a riesgos y pruebas sustantivas (NIA 330)', cedula: 'T-1…T-7', auto: false },
      { tareaId: 'F06', fase: 'Ejecución', titulo: 'Papeles de trabajo referenciados y marcados (NIA 230)', cedula: 'T-1…T-7', auto: false },
      { tareaId: 'F07', fase: 'Cumplimiento', titulo: 'Checklist de cumplimiento Ecuador 2026 (NIA 250)', cedula: 'C-1', auto: false },
      { tareaId: 'F08', fase: 'Conclusión', titulo: 'Evaluación y comunicación de hallazgos (NIA 265/450)', cedula: 'D-1', auto: false },
      { tareaId: 'F09', fase: 'Conclusión', titulo: 'Informe del auditor (NIA 700)', cedula: 'D-1', auto: false },
      { tareaId: 'F10', fase: 'Conclusión', titulo: 'Cierre y archivo del encargo (NIA 230)', cedula: 'D-1', auto: false }
    ];
  }

  /* ===================== MOTOR AUTOMATICO ===================== */
  function ejecutar() {
    var cli = getCli();
    if (!cli || !cli.ruc || running) return Promise.resolve(null);
    running = true;
    var ruc = String(cli.ruc);
    var anioSel = (typeof window.JVAnioFiscal === 'function') ? window.JVAnioFiscal() : null;
    var d = extraerDatos(cli);
    if (anioSel) d = filtrarAnio(d, anioSel);
    var t = resumen(d);
    var anio = anioSel || parseInt(cli.ejercicio || cli.periodo || cli.anio, 10) || new Date().getFullYear();
    var encId = ruc + '_' + anio;
    var m = calcMaterialidad(t);
    S = { ruc: ruc, anio: anio, encId: encId };
    var R = calcRiesgos(d, t, m);
    var T = tareasDef(d, t, m, R);

    return Promise.all([
      dbGet('encargos', encId),
      dbByIdx('riesgos', 'encId', encId),
      dbByIdx('fases', 'encId', encId),
      dbByIdx('cumplimiento', 'encId', encId)
    ]).then(function (r) {
      var enc = r[0] || { id: encId, ruc: ruc, anio: anio, creado: new Date().toISOString(), estado: 'en_planificacion' };
      var oldR = {}; r[1].forEach(function (x) { oldR[x.id] = x; });
      var oldF = {}; r[2].forEach(function (x) { oldF[x.id] = x; });
      var oldC = {}; r[3].forEach(function (x) { oldC[x.id] = x; });

      var riesgos = R.map(function (x) {
        var id = encId + '_' + x.riesgoId, o = oldR[id] || {};
        return Object.assign({}, x, { id: id, encId: encId, ruc: ruc, estado: o.estado || 'abierto', respuestaAuditor: o.respuestaAuditor || '' });
      });
      var fases = T.map(function (x) {
        var id = encId + '_' + x.tareaId, o = oldF[id] || {};
        var done = x.auto || !!o.manualDone;
        return Object.assign({}, x, { id: id, encId: encId, ruc: ruc, manualDone: !!o.manualDone, done: done });
      });
      var cumpl = [];
      var activos = {}; riesgos.forEach(function (x) { activos[x.riesgoId] = x.activo; });
      Object.keys(P.checklists || {}).forEach(function (grp) {
        (P.checklists[grp].items || []).forEach(function (it) {
          var id = encId + '_' + it.id, o = oldC[id] || {};
          var estado = o.estadoManual || (it.auto ? (activos[it.auto] ? 'observacion' : (riesgos.length ? 'cumple' : 'pendiente')) : 'pendiente');
          cumpl.push({ id: id, encId: encId, ruc: ruc, grupo: grp, itemId: it.id, texto: it.texto, criticidad: it.criticidad, cedula: P.checklists[grp].cedula,
                       auto: it.auto || null, estado: estado, estadoManual: o.estadoManual || null });
        });
      });

      var avance = fases.length ? Math.round(fases.filter(function (f) { return f.done; }).length / fases.length * 100) : 0;
      Object.assign(enc, {
        cliente: cli.nombre || cli.razonSocial || cli.name || ruc, materialidad: m, totales: t,
        conteos: { ventas: d.ventas.length, compras: d.compras.length, retenciones: d.retenciones.length, asientos: d.asientos.length },
        riesgosAltos: riesgos.filter(function (x) { return x.activo && x.nivel === 'alto'; }).length,
        riesgosActivos: riesgos.filter(function (x) { return x.activo; }).length,
        avance: avance, actualizado: new Date().toISOString()
      });

      var h = hashObj({ m: m.global, t: t, c: enc.conteos });
      var writes = [dbPut('encargos', enc)]
        .concat(riesgos.map(function (x) { return dbPut('riesgos', x); }))
        .concat(fases.map(function (x) { return dbPut('fases', x); }))
        .concat(cumpl.map(function (x) { return dbPut('cumplimiento', x); }));
      if (enc.ultimoHash !== h) {
        enc.ultimoHash = h;
        writes.push(dbPut('encargos', enc));
        writes.push(dbPut('snapshots', { id: encId + '_' + Date.now(), encId: encId, ruc: ruc, fecha: new Date().toISOString(), materialidad: m, totales: t, conteos: enc.conteos, riesgos: riesgos.length }));
      }
      return Promise.all(writes).then(function () {
        S = { ruc: ruc, anio: anio, encId: encId, enc: enc, riesgos: riesgos, fases: fases, cumpl: cumpl, mat: m, tot: t };
        running = false;
        return S;
      });
    }).catch(function (e) { running = false; console.error('[Auditoría] error en autoejecución', e); return null; });
  }

  /* ===================== ESTILOS ===================== */
  function injectCss() {
    if (document.getElementById('jaud-css')) return;
    var s = document.createElement('style'); s.id = 'jaud-css';
    s.textContent = [
      '.jaud{font-family:inherit;padding:16px;color:#1f2937}',
      '.jaud h2{margin:0 0 4px;font-size:20px}.jaud h3{margin:18px 0 8px;font-size:15px}',
      '.jaud .sub{color:#6b7280;font-size:13px;margin-bottom:12px}',
      '.jaud-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid #d1d5db;margin:12px 0}',
      '.jaud-tab{padding:8px 12px;border:1px solid transparent;border-radius:6px 6px 0 0;cursor:pointer;background:none;font-size:13px}',
      '.jaud-tab.on{background:#1e3a5f;color:#fff}.jaud-tab.off{opacity:.55}',
      '.jaud-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}',
      '.jaud-kpi{border:1px solid #e5e7eb;border-radius:8px;padding:10px;background:#fff}',
      '.jaud-kpi b{display:block;font-size:18px;margin-top:2px}.jaud-kpi span{font-size:12px;color:#6b7280}',
      '.jaud table{width:100%;border-collapse:collapse;font-size:13px;background:#fff}',
      '.jaud th,.jaud td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left;vertical-align:top}',
      '.jaud th{background:#f3f4f6}',
      '.jaud .n-alto{color:#b91c1c;font-weight:600}.jaud .n-medio{color:#b45309;font-weight:600}.jaud .n-bajo{color:#047857}',
      '.jaud-bar{height:10px;background:#e5e7eb;border-radius:6px;overflow:hidden}.jaud-bar i{display:block;height:100%;background:#16a34a}',
      '.jaud-warn{background:#fef3c7;border:1px solid #f59e0b;padding:8px 10px;border-radius:6px;font-size:13px;margin:8px 0}',
      '.jaud-nav{cursor:pointer}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ===================== NAVEGACION / DOM ===================== */
  function isCliSec(id) { return String(id || '').indexOf('sec-c') === 0; }
  function getHost(id) {
    // Clientes: <div id="workspace"> (hermanas sec-cDash, sec-cFact...). Despacho: <main> (hermanas sec-dash, sec-clientes...).
    var ref = document.getElementById(isCliSec(id) ? 'sec-cDash' : 'sec-dash');
    if (ref && ref.parentNode) return ref.parentNode;
    return (isCliSec(id) ? document.getElementById('workspace') : document.querySelector('main')) || document.body;
  }
  function ensureSection(id) {
    var el = document.getElementById(id), host = getHost(id);
    if (!el) { el = document.createElement('section'); el.id = id; }
    el.classList.add('sec');                 // misma clase que las demás vistas
    el.classList.remove('active', 'hidden'); // el ERP usa "on", no "active"
    if (el.parentNode !== host) host.appendChild(el);
    return el;
  }
  function showSec(id) {
    var cli = isCliSec(id);
    var ws = document.getElementById('workspace');
    var main = document.querySelector('main');
    if (cli && ws) ws.classList.remove('hidden');
    if (!cli && ws) ws.classList.add('hidden');
    (main || document).querySelectorAll('.sec').forEach(function (s) {
      var on = s.id === id;
      s.classList.toggle('on', on);
      s.style.display = '';                  // la visibilidad la manda solo la clase .sec.on
    });
    var nav = document.getElementById(cli ? CFG.navCliente : CFG.navDespacho);
    if (nav) nav.querySelectorAll('.nav-a.on').forEach(function (b) { b.classList.remove('on'); });
    var mine = nav && nav.querySelector('[data-jaud="' + (cli ? 'cliente' : 'despacho') + '"]');
    if (mine) mine.classList.add('on');
  }
  function injectBtn(navId, dataKey, label, handler) {
    var aside = document.getElementById(navId);
    if (!aside) return;
    var ex = aside.querySelector('[data-jaud="' + dataKey + '"]');
    if (ex && ex.classList.contains('nav-a')) return;
    if (ex) ex.remove();
    var cont = aside.querySelector('nav') || aside;
    var segs = cont.querySelectorAll('.seg-c');
    var parent = segs.length ? segs[segs.length - 1] : cont;
    var b = document.createElement('a');
    b.className = 'nav-a jaud-nav';
    b.setAttribute('data-jaud', dataKey);
    b.setAttribute('data-s', dataKey === 'cliente' ? 'cAuditoria' : 'dAuditoria');
    b.innerHTML = '<i class="fas fa-magnifying-glass-chart"></i> Auditoría Integral';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); handler(); });
    parent.appendChild(b);
  }
  function syncNav() {
    var navC = document.getElementById(CFG.navCliente);
    if (navC) {
      var ex = navC.querySelector('[data-jaud="cliente"]');
      if (canAudit() && getCli()) injectBtn(CFG.navCliente, 'cliente', 'Auditoría Integral', abrirCliente);
      else if (ex) ex.remove();
    }
    if (document.getElementById(CFG.navDespacho)) {
      if (canAudit()) injectBtn(CFG.navDespacho, 'despacho', 'Auditoría Integral', abrirDespacho);
    }
  }
  function whenIdle(cb, n) {
    n = n || 0;
    if (!running || n > 60) return cb();
    setTimeout(function () { whenIdle(cb, n + 1); }, 100);
  }

  /* ===================== RENDER CLIENTE ===================== */
  function abrirCliente() {
    if (!canAudit()) return;
    injectCss();
    var sec = ensureSection(CFG.secCliente);
    showSec(CFG.secCliente);
    sec.innerHTML = '<div class="jaud"><div class="sub">Analizando información del cliente…</div></div>';
    ejecutar().then(function () { whenIdle(renderCliente); });
  }
  function renderCliente() {
    var sec = document.getElementById(CFG.secCliente);
    if (!sec) return;
    if (!S || !S.enc) { sec.innerHTML = '<div class="jaud"><div class="jaud-warn">Seleccione un cliente para iniciar la auditoría.</div></div>'; return; }
    var tabs = TABS.map(function (t, i) {
      return '<button class="jaud-tab ' + (i === tabActual ? 'on' : '') + (i > 1 ? ' off' : '') + '" data-tab="' + i + '">' + esc(t) + '</button>';
    }).join('');
    sec.innerHTML = '<div class="jaud"><h2>Auditoría Integral</h2><div class="sub">' + esc(S.enc.cliente) + ' · RUC ' + esc(S.ruc) +
      ' · Ejercicio ' + S.anio + '</div><div class="jaud-tabs">' + tabs + '</div><div id="jaud-body"></div></div>';
    sec.querySelectorAll('.jaud-tab').forEach(function (b) {
      b.addEventListener('click', function () { tabActual = parseInt(b.getAttribute('data-tab'), 10); renderCliente(); });
    });
    var body = document.getElementById('jaud-body');
    var fn = [tab0, tab1, tab2, tab3, tab4, tab5][tabActual];
    body.innerHTML = fn();
    bindTab(body);
  }
  function kpi(label, val) { return '<div class="jaud-kpi"><span>' + esc(label) + '</span><b>' + val + '</b></div>'; }
  function nivelTxt(r) { return '<span class="n-' + r.nivel + '">' + esc(r.nivel.toUpperCase()) + '</span>'; }

  function tab0() {
    var e = S.enc, m = S.mat;
    var html = '<div class="jaud-kpis">' +
      kpi('Avance del encargo', e.avance + '%') + kpi('Materialidad global', m.sinDatos ? 'Sin datos' : money(m.global)) +
      kpi('Materialidad de ejecución', m.sinDatos ? '—' : money(m.ejecucion)) + kpi('Riesgos activos', e.riesgosActivos) +
      kpi('Riesgos altos / significativos', e.riesgosAltos) + kpi('Documentos analizados', e.conteos.ventas + e.conteos.compras) + '</div>' +
      '<div class="jaud-bar" style="margin:12px 0"><i style="width:' + e.avance + '%"></i></div>';
    if (m.sinDatos) html += '<div class="jaud-warn">No hay ingresos, activos ni utilidad positivos en <code>contData</code>; la materialidad no pudo calcularse.</div>';
    html += '<h3>Datos leídos automáticamente</h3><table><tr><th>Ventas</th><th>Compras</th><th>Retenciones</th><th>Asientos</th></tr><tr><td>' +
      e.conteos.ventas + '</td><td>' + e.conteos.compras + '</td><td>' + e.conteos.retenciones + '</td><td>' + e.conteos.asientos + '</td></tr></table>';
    html += '<h3>Riesgos principales</h3>' + tablaRiesgos(S.riesgos.filter(function (r) { return r.activo; }).slice(0, 5));
    html += '<div class="sub" style="margin-top:10px">Última actualización: ' + esc(new Date(e.actualizado).toLocaleString('es-EC')) + '</div>';
    return html;
  }

  function tablaRiesgos(list) {
    if (!list.length) return '<div class="sub">Sin riesgos activos detectados con los datos actuales.</div>';
    return '<table><tr><th>ID</th><th>Riesgo</th><th>Aserción</th><th>Nivel</th><th>Evidencia</th><th>Cédula</th></tr>' +
      list.map(function (r) {
        return '<tr><td>' + esc(r.riesgoId) + '</td><td>' + esc(r.titulo) + (r.significativo ? ' <span title="Riesgo significativo">⚠</span>' : '') + '</td><td>' + esc(r.asercion) +
          '</td><td>' + nivelTxt(r) + '</td><td>' + esc(r.evidencia) + '</td><td>' + esc(r.cedula) + '</td></tr>';
      }).join('') + '</table>';
  }

  function tab1() {
    var m = S.mat, t = S.tot;
    var html = '<h3>Materialidad (NIA 320)</h3><table><tr><th>Referencia</th><th>Base</th><th>%</th><th>Materialidad</th><th></th></tr>' +
      m.benchmarks.map(function (b) {
        return '<tr><td>' + esc(b.nombre) + '</td><td>' + money(b.base) + '</td><td>' + (b.pct * 100).toFixed(1) + '%</td><td>' + money(b.valor) +
          '</td><td>' + (b.clave === m.seleccionado ? '✓ Seleccionada (criterio conservador)' : '') + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="jaud-kpis" style="margin-top:10px">' + kpi('Materialidad global', money(m.global)) +
      kpi('Materialidad de ejecución (' + pct(m.pctEjecucion) + ')', money(m.ejecucion)) +
      kpi('Umbral de trivialidad (' + pct(m.pctTrivialidad) + ')', money(m.trivialidad)) + '</div>';
    html += '<h3>Matriz de riesgos iniciales (NIA 315)</h3>' + tablaRiesgos(S.riesgos.filter(function (r) { return r.activo; }));
    html += '<h3>Hoja de ruta (NIA 300) · ' + S.enc.avance + '% completado</h3><table><tr><th></th><th>Fase</th><th>Tarea</th><th>Cédula</th><th>Origen</th></tr>' +
      S.fases.map(function (f) {
        return '<tr><td><input type="checkbox" data-fase="' + esc(f.id) + '" ' + (f.done ? 'checked' : '') + (f.auto ? ' disabled' : '') + '></td><td>' + esc(f.fase) +
          '</td><td>' + esc(f.titulo) + '</td><td>' + esc(f.cedula) + '</td><td>' + (f.auto ? 'Automático' : 'Manual') + '</td></tr>';
      }).join('') + '</table>';
    return html;
  }

  function tab2() {
    var ced = P.cedulas || [];
    return '<div class="jaud-warn">Base lista para la Entrega 2: generación automática de cédulas con marcas de auditoría.</div>' +
      '<h3>Catálogo de cédulas</h3><table><tr><th>Código</th><th>Cédula</th><th>Fase</th><th>NIA</th></tr>' +
      ced.map(function (c) { return '<tr><td>' + esc(c.codigo) + '</td><td>' + esc(c.nombre) + '</td><td>' + esc(c.fase) + '</td><td>' + esc(c.nia) + '</td></tr>'; }).join('') + '</table>' +
      '<h3>Leyenda de marcas</h3><table><tr><th>Marca</th><th>Significado</th></tr>' +
      (P.marcas || []).map(function (k) { return '<tr><td style="font-size:16px">' + esc(k.simbolo) + '</td><td>' + esc(k.nombre) + ': ' + esc(k.descripcion) + '</td></tr>'; }).join('') + '</table>';
  }

  function tab3() {
    var g = {};
    S.cumpl.forEach(function (c) { (g[c.grupo] = g[c.grupo] || []).push(c); });
    var html = '<div class="jaud-warn">Base lista para la Entrega 3. Los ítems con origen automático ya reflejan los riesgos detectados.</div>';
    Object.keys(g).forEach(function (k) {
      html += '<h3>' + esc((P.checklists[k] && P.checklists[k].titulo) || k) + '</h3><table><tr><th>Ítem</th><th>Criticidad</th><th>Estado</th></tr>' +
        g[k].map(function (c) { return '<tr><td>' + esc(c.texto) + '</td><td>' + esc(c.criticidad) + '</td><td>' + esc(c.estado) + (c.auto ? ' (auto)' : '') + '</td></tr>'; }).join('') + '</table>';
    });
    return html;
  }
  function tab4() {
    return '<div class="jaud-warn">Base lista para la Entrega 4: registro de hallazgos y deficiencias de control interno (NIA 265), almacenados en el store <code>hallazgos</code>.</div>';
  }
  function tab5() {
    return '<div class="jaud-warn">Base lista para la Entrega 5: borrador del informe del auditor (NIA 700) generado desde cédulas, hallazgos y diferencias frente a la trivialidad.</div>';
  }

  function bindTab(body) {
    body.querySelectorAll('input[data-fase]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var id = cb.getAttribute('data-fase');
        var f = S.fases.filter(function (x) { return x.id === id; })[0];
        if (!f) return;
        f.manualDone = cb.checked; f.done = f.auto || cb.checked;
        S.enc.avance = Math.round(S.fases.filter(function (x) { return x.done; }).length / S.fases.length * 100);
        S.enc.actualizado = new Date().toISOString();
        Promise.all([dbPut('fases', f), dbPut('encargos', S.enc)]).then(renderCliente);
      });
    });
  }

  /* ===================== RENDER DESPACHO ===================== */
  function abrirDespacho() {
    if (!canAudit()) return;
    injectCss();
    var sec = ensureSection(CFG.secDespacho);
    showSec(CFG.secDespacho);
    dbAll('encargos').then(function (list) {
      list.sort(function (a, b) { return (b.actualizado || '').localeCompare(a.actualizado || ''); });
      var rows = list.map(function (e) {
        return '<tr><td>' + esc(e.cliente) + '</td><td>' + esc(e.ruc) + '</td><td>' + e.anio + '</td><td>' + (e.materialidad && !e.materialidad.sinDatos ? money(e.materialidad.global) : '—') +
          '</td><td>' + (e.riesgosAltos || 0) + '</td><td>' + (e.avance || 0) + '%</td><td>' + esc(new Date(e.actualizado).toLocaleDateString('es-EC')) + '</td></tr>';
      }).join('');
      var altos = list.reduce(function (a, e) { return a + (e.riesgosAltos || 0); }, 0);
      var avg = list.length ? Math.round(list.reduce(function (a, e) { return a + (e.avance || 0); }, 0) / list.length) : 0;
      sec.innerHTML = '<div class="jaud"><h2>Auditoría Integral · Resumen consolidado</h2><div class="sub">Encargos generados al abrir cada cliente.</div>' +
        '<div class="jaud-kpis">' + kpi('Encargos', list.length) + kpi('Riesgos altos (total)', altos) + kpi('Avance promedio', avg + '%') + '</div>' +
        (list.length ? '<h3>Encargos</h3><table><tr><th>Cliente</th><th>RUC</th><th>Ejercicio</th><th>Materialidad</th><th>Riesgos altos</th><th>Avance</th><th>Actualizado</th></tr>' + rows + '</table>'
                     : '<div class="jaud-warn">Aún no hay encargos. Se crean automáticamente al abrir Auditoría Integral dentro de un cliente.</div>') + '</div>';
    });
  }

  /* ===================== CICLO / DETECCION DE CLIENTE ===================== */
  function tick() {
    syncNav();
    var cli = getCli(), ruc = cli && cli.ruc ? String(cli.ruc) : null;
    if (ruc !== lastRuc) {
      lastRuc = ruc; S = null; tabActual = 0;
      var sec = document.getElementById(CFG.secCliente);
      if (ruc) { if (sec && sec.classList.contains('on')) abrirCliente(); else ejecutar(); }
      else if (sec) sec.innerHTML = '';
    }
  }

  function init() {
    injectCss();
    openDB().then(loadParams).then(function () {
      tick();
      setInterval(tick, CFG.pollMs);
      var obs = new MutationObserver(function () { syncNav(); });
      [CFG.navCliente, CFG.navDespacho].forEach(function (id) {
        var n = document.getElementById(id);
        if (n) obs.observe(n, { childList: true });
      });
    }).catch(function (e) { console.error('[Auditoría] no se pudo iniciar IndexedDB', e); });
  }

  /* Cambio de AÑO FISCAL en Resumen Cliente: recalcula el encargo (ruc_año) y repinta si la vista está abierta. */
  window.addEventListener('jv:anio-fiscal', function () {
    S = null; tabActual = 0;
    setTimeout(function () {
      var sec = document.getElementById(CFG.secCliente);
      if (sec && sec.classList.contains('on')) abrirCliente(); else ejecutar();
    }, 0);
  });

  window.JAVTEFA_AUDITORIA = { abrirCliente: abrirCliente, abrirDespacho: abrirDespacho, ejecutar: ejecutar, estado: function () { return S; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();