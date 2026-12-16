/* JAVTEFA ERP · Auditoría Integral · Fase 2 · Módulo complementario «6. Operativa y Forense»
   Auditoría Operativa, Efectivo e Inventarios. Tres cédulas analíticas conectadas a los datos del ERP:
     O-1 Arqueos, Cierres de Caja y Cartera CxC · O-2 Kárdex Valuado, Bajas y Guías de Remisión · O-3 Costos de Producción y Márgenes (NIA 501 / NIC 2).
   Cada cédula admite marcas de auditoría por fila, notas técnicas, sello SHA-256 encadenado (NIA 230) y envía las anomalías
   detectadas como sugerencias de hallazgo a window.JAVTEFA_HALLAZGOS (NIA 265).
   Cargar en index.html DESPUÉS de auditoria-integral.js, auditoria-cedulas.js, auditoria-cumplimiento.js, auditoria-hallazgos.js y auditoria-informe.js.
   Persistencia (DB javtefa_auditoria, sin cambiar la versión): store 'cedulas' (tipo operativa | operativa_params), 'snapshots' (tipo operativa)
   y 'hallazgos' (solo altas/actualizaciones de las sugerencias propias). Los datos del ERP se leen en modo solo lectura. */
(function () {
  'use strict';
  if (window.__JOP_LOADED__) return;
  window.__JOP_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = { dbName: 'javtefa_auditoria', dbVersion: 1, secCliente: 'sec-cAuditoria', tabIdx: 6, tabLabel: '6. Operativa y Forense', pollMs: 4000,
    maxVista: 150, topDetalle: 10, ventanaDep: 10, plazoDef: 30, mapKey: 'javtefa_operativa_map' };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var SEV = { alta: 'Alta', media: 'Media', baja: 'Baja' }, SEVN = { alta: 3, media: 2, baja: 1 };
  var MARCAS = [['✓', 'Verificado, sin excepción'], ['✗', 'Excepción confirmada'], ['Σ', 'Recalculado / sumado'], ['Ⓒ', 'Cotejado con soporte'], ['⚠', 'Requiere seguimiento'], ['Ⓗ', 'Hallazgo: se envía a NIA 265']];
  var CEDS = {
    'O-1': { nombre: 'O-1 · Arqueos, Cierres de Caja y Cartera CxC', corto: 'O-1 Caja y Cartera', nia: 'NIA 330 · NIA 500 · NIA 315' },
    'O-2': { nombre: 'O-2 · Kárdex Valuado, Bajas y Guías de Remisión', corto: 'O-2 Kárdex y Guías', nia: 'NIA 501 · NIC 2 · NIA 330' },
    'O-3': { nombre: 'O-3 · Costos de Producción y Márgenes', corto: 'O-3 Costos y Márgenes', nia: 'NIA 501 · NIC 2 (valor neto realizable)' }
  };
  /* Definición de pruebas: nombre, NIA, criterio y recomendación que viajan al hallazgo sugerido. expo=false: sin impacto económico propio. */
  var TD = {
    O1a: { c: 'O-1', n: 'Diferencias en arqueos y cierres de caja', nia: 'NIA 330 · NIA 500', crit: 'Política de control de efectivo: el efectivo contado debe coincidir con el saldo del sistema y toda diferencia debe justificarse y regularizarse oportunamente.', rec: 'Investigar cada diferencia, exigir justificación escrita, regularizarla contablemente y establecer arqueos sorpresivos revisados por un supervisor independiente.' },
    O1b: { c: 'O-1', n: 'Días con cobros en efectivo sin cierre ni arqueo de caja', nia: 'NIA 330', crit: 'Control diario de caja: toda jornada con recaudación en efectivo debe cerrarse y arquearse.', rec: 'Exigir cierre y arqueo diario documentado y firmado; bloquear en el sistema la operación del día siguiente si el cierre previo no existe.' },
    O1c: { c: 'O-1', n: 'Cobros en efectivo sin depósito identificado', nia: 'NIA 330 · NIA 505', crit: 'Política de depósito íntegro y oportuno de las recaudaciones en efectivo.', rec: 'Conciliar cada cierre de caja con su papeleta de depósito, investigar los saldos no depositados y fijar un plazo máximo de depósito.' },
    O1d: { c: 'O-1', n: 'Cartera vencida sin gestión de cobranza', nia: 'NIA 330 · NIA 540', crit: 'Gestión de cartera: seguimiento documentado de cuentas vencidas y evaluación del deterioro de las cuentas por cobrar.', rec: 'Registrar la gestión de cobranza de toda factura vencida, asignar responsables, y evaluar el deterioro y la provisión de incobrables.' },
    O1e: { c: 'O-1', n: 'Segregación de funciones: el mismo usuario emite y anula facturas', nia: 'NIA 315 · NIA 265', expo: false, crit: 'Segregación de funciones: quien emite un comprobante no debe poder anularlo sin autorización de otra persona.', rec: 'Restringir el permiso de anulación a un perfil distinto del de facturación y exigir autorización y motivo documentado.' },
    O1f: { c: 'O-1', n: 'Segregación de funciones: el mismo usuario emite la factura y registra su cobro', nia: 'NIA 315 · NIA 265', expo: false, crit: 'Segregación de funciones: facturación y recaudación deben estar a cargo de personas distintas.', rec: 'Separar los perfiles de facturación y caja o, si el tamaño de la entidad no lo permite, implementar una revisión compensatoria independiente.' },
    O1g: { c: 'O-1', n: 'Arqueos sin revisor independiente', nia: 'NIA 315 · NIA 265', expo: false, crit: 'Los arqueos de caja deben ser realizados o revisados por una persona distinta del cajero responsable.', rec: 'Designar un supervisor independiente que realice y firme los arqueos.' },
    O2a: { c: 'O-2', n: 'Saldos negativos en el kárdex', nia: 'NIA 501 · NIC 2', crit: 'NIC 2 / control de existencias: no puede haber salidas de bienes que superen las existencias registradas.', rec: 'Bloquear en el sistema las salidas sin existencia, corregir el orden cronológico de los registros y regularizar compras o ingresos no registrados.' },
    O2b: { c: 'O-2', n: 'Kárdex vs. maestro de inventario y valoración', nia: 'NIA 501 · NIC 2', crit: 'El saldo del kárdex debe coincidir con las existencias del maestro y todo ítem con existencia debe tener un costo válido.', rec: 'Conciliar kárdex, maestro y toma física; completar costos faltantes y regularizar las diferencias.' },
    O2c: { c: 'O-2', n: 'Bajas de inventario sin respaldo documental', nia: 'NIA 501 · NIC 2', crit: 'Toda baja de inventario requiere autorización y sustento documental (acta de baja, informe técnico u otro). La deducibilidad tributaria de la baja también depende de su sustento.', rec: 'Exigir acta o documento de sustento y autorización previa para cada baja; regularizar las existentes.' },
    O2d: { c: 'O-2', n: 'Bajas de inventario sobre el umbral de materialidad', nia: 'NIA 450 · NIA 501', crit: 'Las bajas significativas deben ser revisadas por el auditor, observadas en su ejecución y evaluadas frente a la materialidad (NIA 320).', rec: 'Verificar la existencia física, el motivo y la autorización de cada baja significativa y evaluar si corresponde a una incorrección.' },
    O2e: { c: 'O-2', n: 'Guías de remisión sin factura asociada', nia: 'NIA 330 · NIA 501', crit: 'Reglamento de Comprobantes de Venta, Retención y Documentos Complementarios (SRI): el traslado de bienes debe sustentarse con guía de remisión y la venta con su factura. Los despachos no facturados indican ingresos no registrados o problemas de corte.', rec: 'Cruzar cada guía con su factura, facturar o regularizar los despachos pendientes y exigir en el sistema la referencia obligatoria a la factura.' },
    O2f: { c: 'O-2', n: 'Facturas de bienes sin guía de remisión', nia: 'NIA 330', expo: false, crit: 'Reglamento de Comprobantes de Venta, Retención y Documentos Complementarios (SRI): el traslado de bienes requiere guía de remisión. Se informa para evaluación del auditor.', rec: 'Verificar si los bienes fueron trasladados y, de ser así, emitir y vincular la guía de remisión correspondiente.' },
    O3a: { c: 'O-3', n: 'Productos vendidos por debajo de su costo', nia: 'NIA 501 · NIC 2', crit: 'NIC 2: los inventarios se miden al menor entre el costo y el valor neto realizable. La venta bajo el costo es un indicio de deterioro no reconocido o de errores de costeo o de precio.', rec: 'Revisar la política de precios y descuentos, validar el costeo de los productos afectados y evaluar el ajuste al valor neto realizable.' },
    O3b: { c: 'O-3', n: 'Precio de lista inferior al costo', nia: 'NIA 501 · NIC 2', crit: 'NIC 2: indicio de que el valor neto realizable del inventario en existencia es menor que su costo.', rec: 'Actualizar los precios de lista o el costeo y evaluar el deterioro del inventario en existencia.' },
    O3c: { c: 'O-3', n: 'Merma inusual en producción', nia: 'NIA 501 · NIC 2', crit: 'NIC 2: las pérdidas anormales de materiales no forman parte del costo y deben reconocerse como gasto del periodo. Las mermas deben compararse con el estándar técnico.', rec: 'Investigar las órdenes con merma atípica, documentar la causa y excluir del costo del inventario las pérdidas anormales.' },
    O3d: { c: 'O-3', n: 'Variación inusual del costo unitario de producción', nia: 'NIA 501 · NIC 2', crit: 'NIC 2: el costo de transformación debe asignarse de forma sistemática; variaciones atípicas del costo unitario sugieren errores de captura o de asignación.', rec: 'Revisar las órdenes de producción desviadas, validar insumos, mano de obra y costos indirectos y corregir los registros.' }
  };

  /* ===================== UTILIDADES ===================== */
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); } catch (e) { return '$' + (n || 0).toFixed(2); } }
  function mny(v) { return v == null ? 's/d' : money(v); }
  function iso() { return new Date().toISOString(); }
  function hoy() { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' }); } catch (e) { return iso().slice(0, 10); } }
  function sello(f) { return new Date(f).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }) + ' (ECT)'; }
  function pad3(n) { return ('00' + n).slice(-3); }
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
  function say(m, er) {
    try { if (typeof window.toast === 'function') { window.toast(esc(m), er); return; } } catch (e) {}
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:99999;background:' + (er ? '#7a1f1f' : '#0c1e33') + ';color:#fff;padding:10px 14px;border-radius:8px;font-size:13px;max-width:90vw';
    t.textContent = m; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4500);
  }
  function bitac(a, b) { try { if (typeof window.bit === 'function') window.bit(a, b); } catch (e) {} }
  function usuario() {
    var c = [window.currentUser, window.usuario, window.USER, window.sessionUser, window.activeUser];
    for (var i = 0; i < c.length; i++) if (c[i]) { var n = c[i].nombre || c[i].name || c[i].usuario || c[i].user; if (n) return String(n); }
    return '';
  }
  function rid() { return Date.now() + '_' + Math.random().toString(36).slice(2, 6); }
  function runP(p) { Promise.resolve(p).catch(function (er) { console.error('[Operativa]', er); say('Error: ' + (er && er.message ? er.message : er), true); }); }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; if (v == null || v === '') return 0; var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  function first(o, keys) { if (!o) return undefined; for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; return undefined; }
  function hasK(o, keys) { if (!o) return false; for (var i = 0; i < keys.length; i++) if (Object.prototype.hasOwnProperty.call(o, keys[i])) return true; return false; }
  function arr(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }); return []; }
  function s(v) { return String(v == null ? '' : v).trim(); }
  function lc(v) { return s(v).toLowerCase(); }
  function strip(v) { return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function truthy(v) { if (v == null || v === '') return false; if (typeof v === 'boolean') return v; return !/^(false|no|0|n|pendiente|null|undefined)$/i.test(s(v)); }
  function nn(v) { return v === undefined ? null : num(v); }
  function fd(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) return isNaN(v) ? '' : v.toISOString().slice(0, 10);
    if (typeof v === 'number') { var d = new Date(v); return isNaN(d) ? '' : d.toISOString().slice(0, 10); }
    var t = String(v).trim(), m;
    if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
    if ((m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  function dias(a, b) { if (!a || !b) return 0; return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
  function sumDias(f, n) { return new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10); }
  function fNorm(v) { var t = s(v); if (!t) return ''; var d = t.replace(/\D/g, ''); if (d.length) return d.slice(-9).replace(/^0+/, '') || '0'; return t.toLowerCase(); }
  function pkey(cod, desc) { var c = lc(cod); return c ? 'c:' + c : (s(desc) ? 'd:' + strip(desc) : ''); }
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; }
  function sevMonto(a, M) { a = Math.abs(a); var ok = M && !M.sinDatos && M.global > 0, tr = ok ? M.trivialidad : 50, ej = ok ? M.ejecucion : 500; return a <= tr ? 'baja' : a <= ej ? 'media' : 'alta'; }
  function sevMax(l) { var m = 'baja'; l.forEach(function (f) { if (SEVN[f.sev] > SEVN[m]) m = f.sev; }); return m; }
  function opts(map, sel) { return Object.keys(map).map(function (k) { return '<option value="' + esc(k) + '"' + (String(sel) === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); }

  /* ===================== INDEXEDDB ===================== */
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
  function dbPut(st, o) { return dbOp(st, 'readwrite', function (x) { return x.put(o); }); }
  function dbAdd(st, o) { return dbOp(st, 'readwrite', function (x) { return x.add(o); }); }
  function dbGet(st, id) { return dbOp(st, 'readonly', function (x) { return x.get(id); }); }
  function dbByIdx(st, i, v) { return dbOp(st, 'readonly', function (x) { return x.index(i).getAll(v); }); }

  /* ===================== CONTEXTO ===================== */
  function ctx() { var S = null; try { S = window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.estado(); } catch (e) {} return S && S.enc ? S : null; }
  function matActual(S) {
    var m = null;
    try { if (window.JAVTEFA_CEDULAS && S) m = window.JAVTEFA_CEDULAS.materialidad(S.anio); } catch (e) {}
    if (m && !m.sinDatos && m.global > 0) return m;
    return S && S.mat ? S.mat : { sinDatos: true, global: 0, ejecucion: 0, trivialidad: 0 };
  }
  /* Misma lógica de getCli() de auditoria-integral.js, en el mismo orden:
       0) sin espacio de trabajo visible → no hay cliente;  1) activeCli;  2) window.activeCli;
       3) almacén del ERP (clientes + activeCliId/clienteActivo, o el RUC de 13 dígitos visible en pantalla);
       4) último recurso: cliente mínimo armado con el RUC visible en pantalla.
     Ajustes al esquema real: el ERP identifica al cliente activo con activeCli.ident (ver modulos-10) además de .ruc, y se exige que el
     cliente coincida con el RUC del encargo (S.ruc) para no auditar datos de otro cliente. El almacén se lee con localStorage: storage.js
     reemplaza getItem/setItem y responde desde su memoria (ERPStorage), que contiene también lo grande que ya no se espeja en disco. */
  var KEY_ERP = null;
  function idCli(c) { return c ? s(c.ruc || c.ident || c.identificacion) : ''; }
  function clientesDe(d) { return d && typeof d === 'object' ? arr(d.clientes || d.clients) : []; }
  function leerERP() {
    var probadas = {}, ks = ['javtefa_erp_v1', 'jv_data', 'erpData'], i, d;
    if (KEY_ERP) ks.unshift(KEY_ERP);
    function probar(k) {
      if (probadas[k]) return null; probadas[k] = 1;
      var raw = null; try { raw = localStorage.getItem(k); } catch (e) {}
      if (!raw || typeof raw !== 'string' || raw.charAt(0) !== '{') return null;
      try { d = JSON.parse(raw); } catch (e) { return null; }
      if (clientesDe(d).length) { KEY_ERP = k; return d; }
      return null;
    }
    for (i = 0; i < ks.length; i++) { d = probar(ks[i]); if (d) return d; }
    /* Claves reales: storage.js las expone en ERPStorage.keys(); se toma la primera cuyo contenido trae la lista de clientes. */
    try {
      if (window.ERPStorage && typeof window.ERPStorage.keys === 'function') {
        var all = window.ERPStorage.keys();
        for (i = 0; i < all.length; i++) {
          if (probadas[all[i]] || /clave|pass|pwd|token|secret|p12|cert|banc|tarjeta|jv_cloud|usuario|users?\b/i.test(all[i])) continue;
          var raw = null; try { raw = localStorage.getItem(all[i]); } catch (e) {}
          if (!raw || typeof raw !== 'string' || raw.charAt(0) !== '{' || (raw.indexOf('"clientes"') < 0 && raw.indexOf('"clients"') < 0)) continue;
          d = probar(all[i]); if (d) return d;
        }
      }
    } catch (e) {}
    return null;
  }
  function getCliente(S) {
    var ruc = S && S.ruc != null ? s(S.ruc) : '', c = null;
    var ws = document.getElementById('workspace');
    if (ws && ws.offsetParent === null) return null;
    try { if (typeof activeCli !== 'undefined' && activeCli && idCli(activeCli) && (!ruc || idCli(activeCli) === ruc)) return activeCli; } catch (e) {}
    if (window.activeCli && idCli(window.activeCli) && (!ruc || idCli(window.activeCli) === ruc)) return window.activeCli;
    try {
      var d = leerERP();
      if (d) {
        var list = clientesDe(d), cid = d.activeCliId || d.clienteActivo || localStorage.getItem('activeCliId');
        if (cid) {
          c = list.filter(function (x) { return x && (String(x.id) === String(cid) || idCli(x) === String(cid)); })[0];
          if (c && (!ruc || idCli(c) === ruc)) return c;
        }
        if (ruc) { c = list.filter(function (x) { return x && idCli(x) === ruc; })[0]; if (c) return c; }
        var m = (document.body ? document.body.innerText : '').match(/\b(\d{13})\b/);
        if (m && list.length) { c = list.filter(function (x) { return x && idCli(x) === m[1]; })[0]; if (c && (!ruc || idCli(c) === ruc)) return c; }
      }
    } catch (e) {}
    var mRuc = (document.body ? document.body.innerText : '').match(/\b(\d{13})\b/);
    if (mRuc && (!ruc || mRuc[1] === ruc)) {
      var pill = document.querySelector('header .bg-amber-500, header .bg-yellow-500, [class*="cliente"]');
      var nom = (pill && pill.textContent.trim()) || 'Cliente ' + mRuc[1];
      return { id: mRuc[1], ruc: mRuc[1], nombre: nom, razonSocial: nom, contData: {} };
    }
    return null;
  }

  /* ===================== FUENTES DEL ERP (detección tolerante) ===================== */
  /* Nombres reales (contData.*) según modulos-02/05/25: ventas, compras, productos (maestro con movimientos[] = kárdex), arqueos, cierresCaja,
     extractoBancario (depósitos). El catálogo de cuentas es contData.catalogo: NO es inventario. Las fuentes que ningún módulo adjunto define
     (cobros, cartera, gestiones, bajas, guías, producción) conservan detección tolerante; la cartera se deriva de ventas con «cobrado». */
  var SRC = {
    arqueos: /^arqueos$/, cierres: /^cierrescaja$/,
    cobros: /cobro|recaud|abono|recibo.*caja|ingreso.*caja|mov.*caja|caja.*mov|^caja$/, depositos: /^extractobancario$/,
    cartera: /cartera|cxc|porcobrar/, gestiones: /gestion.*cobr|cobranza|seguimiento|gestioncxc/,
    ventas: /^ventas$/, compras: /^compras$/,
    inventario: /^productos$/, kardex: /kardex/,
    bajas: /baja/, guias: /guia|remision/, produccion: /produccion|ordenes?prod|ordenprod|manufactura/
  };
  var SRC_TXT = { arqueos: 'Arqueos de caja', cierres: 'Cierres de caja', cobros: 'Cobros / movimientos de caja', depositos: 'Depósitos bancarios', cartera: 'Cartera CxC', gestiones: 'Gestiones de cobranza',
    ventas: 'Ventas (facturas)', compras: 'Compras', inventario: 'Maestro de inventario', kardex: 'Kárdex', bajas: 'Bajas de inventario', guias: 'Guías de remisión', produccion: 'Órdenes de producción' };
  var PROV = {}, MAPA = {};
  try { MAPA = JSON.parse(localStorage.getItem(CFG.mapKey) || '{}') || {}; } catch (e) { MAPA = {}; }

  function listaDe(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') { var vals = Object.keys(v).map(function (k) { return v[k]; }); if (vals.length && vals.every(function (x) { return x && typeof x === 'object' && !Array.isArray(x); })) return vals; }
    return null;
  }
  function ruta(o, path) { var p = String(path).split('.'), c = o; for (var i = 0; i < p.length && c != null; i++) c = c[p[i]]; return c; }
  function buscarEn(roots, rx) {
    for (var r = 0; r < roots.length; r++) {
      var o = roots[r][1]; if (!o || typeof o !== 'object') continue;
      var ks = Object.keys(o), i, l;
      for (i = 0; i < ks.length; i++) if (rx.test(strip(ks[i]))) { l = listaDe(o[ks[i]]); if (l && l.length) return { path: roots[r][0] + '.' + ks[i], list: l }; }
      for (i = 0; i < ks.length; i++) {
        var c = o[ks[i]]; if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
        var k2 = Object.keys(c); if (k2.length > 60) continue;
        for (var j = 0; j < k2.length; j++) if (rx.test(strip(k2[j]))) { l = listaDe(c[k2[j]]); if (l && l.length) return { path: roots[r][0] + '.' + ks[i] + '.' + k2[j], list: l }; }
      }
    }
    return null;
  }

  /* ===================== NORMALIZADORES ===================== */
  var K_REV = ['arqueadoPor', 'supervisor', 'revisadoPor', 'aprobadoPor', 'verificadoPor', 'autorizadoPor'];
  var K_GEST = ['gestiones', 'seguimientos', 'llamadas', 'historialGestion', 'gestionesCobranza', 'ultimaGestion', 'fechaUltimaGestion', 'gestion', 'gestionada', 'ultimoContacto'];
  var K_DEP = ['depositado', 'conciliado', 'depositoId', 'fechaDeposito', 'numeroDeposito', 'idDeposito'];
  var K_RESP = ['respaldo', 'acta', 'actaBaja', 'documento', 'documentoSoporte', 'sustento', 'soporte', 'adjunto', 'evidencia', 'numeroActa'];
  var K_AUT = ['autorizadoPor', 'aprobadoPor', 'autorizacion', 'aprobacion'];

  function nItems(list) {
    return arr(list).map(function (it) {
      var cant = num(first(it, ['cantidad', 'cant', 'qty', 'unidades'])), pu = num(first(it, ['precioUnitario', 'precio', 'pu', 'valorUnitario', 'precioUnit', 'costoUnitario', 'costo'])), dc = num(first(it, ['descuento', 'dcto', 'desc'])), t = first(it, ['precioTotalSinImpuesto', 'subtotal', 'totalLinea', 'valorTotal', 'total', 'importe']);
      return { cod: s(first(it, ['codigo', 'codigoPrincipal', 'cod', 'sku', 'codigoInterno', 'productoId', 'idProducto', 'id'])), desc: s(first(it, ['descripcion', 'nombre', 'nom', 'producto', 'detalle', 'concepto'])), cant: cant, pu: pu, dc: dc, tot: t !== undefined ? num(t) : r2(cant * pu - dc) };
    });
  }
  function esAnul(x) { var e = lc(first(x, ['estado', 'status', 'situacion'])); return x.anulada === true || x.anulado === true || /anulad/.test(e); }
  function nVenta(v, i) {
    var total = num(first(v, ['total', 'importeTotal', 'valorTotal', 'valor'])), bb = first(v, ['base', 'subtotal', 'baseImponible', 'subTotalSinImpuestos']), base = bb !== undefined ? num(bb) + (first(v, ['base']) !== undefined ? num(first(v, ['base0'])) : 0) : 0;
    return { id: s(first(v, ['id', 'claveAcceso', 'num', 'numero', 'numDoc'])) || ('V' + (i + 1)), numero: s(first(v, ['num', 'numero', 'numDoc', 'numeroDocumento', 'secuencial', 'factura'])), clave: s(first(v, ['claveAcceso'])),
      fecha: fd(first(v, ['fecha', 'fechaEmision'])), cliente: s(first(v, ['cliente', 'nombreCliente', 'razonSocial', 'comprador', 'ident', 'rucComprador', 'ruc', 'identificacion'])), total: total || base, base: base || total,
      usuario: lc(first(v, ['usuario', 'creadoPor', 'emitidoPor', 'elaboradoPor', 'vendedor', 'user', 'cajero', 'registradoPor'])), anulada: esAnul(v), anuladaPor: lc(first(v, ['anuladoPor', 'usuarioAnula', 'anuladaPor', 'userAnula'])),
      items: nItems(first(v, ['items', 'detalles', 'detalle', 'productos', 'lineas', 'conceptos'])) };
  }
  function nCompra(v) { return { fecha: fd(first(v, ['fecha', 'fechaEmision'])), anulada: esAnul(v), items: nItems(first(v, ['items', 'detalles', 'detalle', 'productos', 'lineas', 'conceptos'])) }; }
  function nArq(tipo) {
    return function (a, i) {
      var esp = first(a, ['esperado', 'saldoSistema', 'saldoLibros', 'sistema', 'totalSistema', 'montoSistema', 'efectivoSistema', 'saldoEsperado', 'teorico', 'ventasEfectivo']);
      var con = first(a, ['contado', 'fisico', 'efectivoContado', 'totalContado', 'real', 'saldoFisico', 'declarado', 'totalDeclarado', 'efectivoReal', 'efectivoFisico', 'conteo']);
      var dif = first(a, ['diferencia', 'dif', 'descuadre', 'sobranteFaltante', 'faltanteSobrante']);
      return { tipo: tipo, id: s(first(a, ['id', 'numero', 'codigo'])) || (tipo[0] + (i + 1)), fecha: fd(first(a, ['fecha', 'fechaArqueo', 'fechaCierre', 'fechaHora'])), caja: s(first(a, ['caja', 'cajaId', 'nombreCaja', 'puntoVenta'])),
        cajero: lc(first(a, ['cajero', 'responsable', 'usuario', 'creadoPor', 'operador'])), revisor: lc(first(a, K_REV)), campoRev: hasK(a, K_REV),
        esperado: nn(esp), contado: nn(con), dif: dif !== undefined ? num(dif) : (esp !== undefined && con !== undefined ? r2(num(con) - num(esp)) : null), just: s(first(a, ['justificacion', 'observacion', 'observaciones', 'nota', 'motivo'])),
        total: nn(first(a, ['total'])), efectivo: nn(first(a, ['efectivo'])), deposito: nn(first(a, ['deposito'])) };
    };
  }
  function nCobro(c, i) {
    var forma = s(first(c, ['formaPago', 'forma_pago', 'forma', 'metodo', 'medio', 'tipoPago', 'pago'])), dep = first(c, K_DEP);
    return { id: s(first(c, ['id', 'numero', 'codigo'])) || ('C' + (i + 1)), fecha: fd(first(c, ['fecha', 'fechaCobro', 'fechaPago'])), monto: num(first(c, ['monto', 'valor', 'total', 'importe', 'cobrado'])), forma: forma, efectivo: /efectivo|^01$|cash/i.test(forma),
      ref: fNorm(first(c, ['factura', 'documento', 'numeroFactura', 'facturaId', 'docRef', 'ventaId', 'num', 'numero'])), usuario: lc(first(c, ['usuario', 'cobradoPor', 'cajero', 'registradoPor', 'creadoPor'])), campoDep: hasK(c, K_DEP), dep: dep !== undefined ? truthy(dep) : null };
  }
  function nDep(d) {
    var t = lc(first(d, ['tipo', 'movimiento', 'naturaleza'])), cr = first(d, ['credito']), db = first(d, ['debito']);
    var monto = cr !== undefined ? num(cr) : num(first(d, ['monto', 'valor', 'total', 'importe', 'haber']));
    return { fecha: fd(first(d, ['fecha', 'fechaDeposito', 'fechaMovimiento'])), monto: monto, egreso: /retiro|egreso|debito|cheque|pago/.test(t) || (cr !== undefined && num(cr) <= 0 && num(db) > 0) || monto < 0 };
  }
  function nCart(x, i) {
    var sd = first(x, ['saldo', 'saldoPendiente', 'pendiente', 'porCobrar', 'saldoActual', 'saldoCxC']), tot = first(x, ['total', 'importeTotal', 'valorTotal', 'valor', 'monto']), est = lc(first(x, ['estado', 'status', 'situacion'])), cob = first(x, ['cobrado', 'pagado', 'abonado', 'totalCobrado']);
    var saldo = sd !== undefined ? num(sd) : (cob !== undefined && tot !== undefined ? r2(num(tot) - num(cob)) : null);
    if (saldo === null && /pagad|cobrad|cancelad/.test(est)) saldo = 0;
    var ges = first(x, ['gestiones', 'seguimientos', 'llamadas', 'historialGestion', 'gestionesCobranza']);
    return { id: s(first(x, ['id', 'numero'])) || ('R' + (i + 1)), numero: s(first(x, ['num', 'numero', 'factura', 'numeroFactura', 'documento', 'numDoc', 'secuencial'])) || s(first(x, ['id'])), cliente: s(first(x, ['cliente', 'nombreCliente', 'razonSocial', 'comprador', 'ident', 'ruc'])),
      fecha: fd(first(x, ['fecha', 'fechaEmision'])), venc: fd(first(x, ['vencimiento', 'fechaVencimiento', 'fechaVenc', 'vence'])), plazo: num(first(x, ['plazo', 'diasPlazo', 'diasCredito'])), saldo: saldo, anulada: esAnul(x),
      ultGest: fd(first(x, ['ultimaGestion', 'fechaUltimaGestion', 'fechaGestion', 'ultimoContacto'])), tieneGest: arr(ges).length > 0 || truthy(first(x, ['gestion', 'gestionada', 'gestionado'])), campoGest: hasK(x, K_GEST) };
  }
  function nGest(g) { return { ref: fNorm(first(g, ['factura', 'num', 'numero', 'documento', 'facturaId', 'docRef', 'idDocumento', 'numeroFactura'])), cliente: lc(first(g, ['cliente', 'nombreCliente', 'razonSocial', 'ruc'])), fecha: fd(first(g, ['fecha', 'fechaGestion'])) }; }
  function nInv(p) {
    return { cod: s(first(p, ['cod', 'codigo', 'codigoPrincipal', 'sku', 'codigoInterno', 'id'])), desc: s(first(p, ['nom', 'descripcion', 'nombre', 'producto', 'detalle'])), stock: nn(first(p, ['stock', 'existencia', 'existencias', 'cantidad', 'saldo', 'stockActual'])),
      costo: num(first(p, ['costo', 'costoPromedio', 'costoUnitario', 'costoUnit', 'costoProm', 'precioCompra', 'costoCompra'])), precio: num(first(p, ['pvp', 'precio', 'precioVenta', 'precioUnitario', 'precio1'])),
      tipoInv: s(first(p, ['tipoInv'])), inactivo: /inactiv/i.test(s(first(p, ['estado']))), servicio: /servicio/i.test(s(first(p, ['tipoInv', 'tipo', 'categoria', 'clase']))) };
  }
  function nKar(r, i) {
    var cant = first(r, ['cant', 'cantidad', 'unidades']), ent = first(r, ['entrada', 'cantidadEntrada', 'entradas', 'ingreso']), sal = first(r, ['salida', 'cantidadSalida', 'salidas', 'egreso']);
    var tipo = s(first(r, ['tipo', 'tipoMovimiento', 'movimiento', 'concepto', 'operacion'])), tk = strip(tipo);
    /* Esquema real: la cantidad va siempre positiva y el sentido lo da el prefijo del tipo (entrada_* / salida_*). */
    if (ent === undefined && sal === undefined && cant !== undefined) { if (/^entrada/.test(tk)) ent = cant; else if (/^salida/.test(tk)) sal = cant; }
    return { i: i, cod: s(first(r, ['cod', 'codigo', 'codigoProducto', 'sku', 'productoId', 'idProducto', 'item'])), desc: s(first(r, ['nom', 'descripcion', 'producto', 'nombre', 'detalle'])), fecha: fd(first(r, ['fecha', 'fechaMovimiento'])), tipo: tipo,
      cant: nn(cant), ent: ent !== undefined ? num(ent) : null, sal: sal !== undefined ? num(sal) : null, saldoCant: nn(first(r, ['despues', 'saldo', 'saldoCantidad', 'saldoCant', 'existencia', 'stock', 'cantidadSaldo'])),
      doc: s(first(r, ['documento', 'doc', 'referencia', 'numeroDoc', 'comprobante', 'compraId', 'motivo'])) };
  }
  /* El ERP no tiene colección de kárdex: cada producto guarda sus movimientos en productos[].movimientos. Se aplana agregando cod y nom del producto. */
  function derivarKardex(prods) {
    var out = [];
    arr(prods).forEach(function (p) { if (!p) return; arr(p.movimientos).forEach(function (m) { if (m && typeof m === 'object') out.push(Object.assign({ cod: p.cod, nom: p.nom }, m)); }); });
    return out;
  }
  function nBaja(b, i) {
    return { id: s(first(b, ['id', 'numero', 'codigo'])) || ('B' + (i + 1)), cod: s(first(b, ['cod', 'codigo', 'codigoProducto', 'sku', 'productoId', 'idProducto'])), desc: s(first(b, ['nom', 'descripcion', 'producto', 'nombre', 'detalle'])), fecha: fd(first(b, ['fecha', 'fechaBaja'])),
      cant: num(first(b, ['cantidad', 'cant', 'unidades'])), cu: num(first(b, ['costoUnitario', 'costo', 'costoUnit'])), valor: nn(first(b, ['valor', 'total', 'costoTotal', 'importe', 'monto'])), motivo: s(first(b, ['motivo', 'causa', 'razon', 'concepto'])),
      respaldo: s(first(b, K_RESP)), autoriza: s(first(b, K_AUT)), campoResp: hasK(b, K_RESP), campoAut: hasK(b, K_AUT), anulada: esAnul(b) };
  }
  function nGuia(g, i) {
    return { id: s(first(g, ['id', 'numero', 'secuencial'])) || ('G' + (i + 1)), numero: s(first(g, ['num', 'numero', 'secuencial', 'numDoc', 'id'])) || ('G' + (i + 1)), fecha: fd(first(g, ['fecha', 'fechaEmision', 'fechaInicioTraslado'])), dest: s(first(g, ['destinatario', 'cliente', 'razonSocialDestinatario', 'nombreDestinatario'])),
      facRaw: s(first(g, ['factura', 'facturaNumero', 'numeroFactura', 'numFactura', 'numDocSustento', 'docSustento', 'documentoSustento', 'facturaId', 'idFactura', 'comprobanteVenta', 'ventaId', 'ventaNumero', 'referencia'])),
      facK: fNorm(first(g, ['factura', 'facturaNumero', 'numeroFactura', 'numFactura', 'numDocSustento', 'docSustento', 'documentoSustento', 'facturaId', 'idFactura', 'comprobanteVenta', 'ventaId', 'ventaNumero', 'referencia'])),
      valor: nn(first(g, ['valor', 'total', 'importe'])), items: nItems(first(g, ['items', 'detalles', 'detalle', 'productos', 'lineas'])), anulada: esAnul(g) };
  }
  function nOrd(o, i) {
    var cant = num(first(o, ['cantidadProducida', 'producido', 'cantidadReal', 'cantidad', 'cant'])), mp = first(o, ['mermaPct', 'porcentajeMerma', 'pctMerma', 'mermaPorcentaje', 'desperdicioPct']), mq = first(o, ['merma', 'mermaCantidad', 'desperdicio', 'cantidadMerma']);
    var cr = first(o, ['consumoReal', 'insumoReal', 'materialReal', 'cantidadConsumida']), ct = first(o, ['consumoTeorico', 'consumoEstandar', 'insumoTeorico', 'materialTeorico', 'consumoStd']), ep = first(o, ['mermaEstandar', 'mermaStd', 'mermaPermitida', 'mermaEsperada', 'mermaPctEstandar']);
    var pct = null;
    if (mp !== undefined) pct = num(mp); else if (mq !== undefined && cant > 0) pct = num(mq) / (cant + num(mq)) * 100; else if (cr !== undefined && ct !== undefined && num(ct) > 0) pct = (num(cr) - num(ct)) / num(ct) * 100;
    return { id: s(first(o, ['id', 'numero', 'codigo', 'orden'])) || ('OP' + (i + 1)), fecha: fd(first(o, ['fecha', 'fechaInicio', 'fechaProduccion', 'fechaFin', 'fechaCierre'])), cod: s(first(o, ['cod', 'codigo', 'codigoProducto', 'productoId', 'idProducto', 'sku'])), desc: s(first(o, ['nom', 'producto', 'descripcion', 'nombre', 'nombreProducto'])),
      cant: cant, costo: num(first(o, ['costoTotal', 'costoProduccion', 'total', 'costo'])), merma: pct, mermaStd: ep !== undefined ? num(ep) : null, anulada: esAnul(o) };
  }

  /* Reúne y normaliza todas las fuentes del cliente. Devuelve D con meta (ruta y n.º de registros por fuente). */
  async function reunir(cli) {
    var D = { meta: {} }, raw = {}, names = Object.keys(SRC);
    for (var i = 0; i < names.length; i++) {
      var n = names[i], got = null, l;
      if (PROV[n]) { try { l = arr(await PROV[n](cli)); if (l.length) got = { path: 'proveedor registrado (JAVTEFA_OPERATIVA.fuente)', list: l }; } catch (e) { console.error('[Operativa] proveedor', n, e); } }
      if (!got && MAPA[n]) { l = listaDe(ruta(cli, MAPA[n])); if (l && l.length) got = { path: 'cliente.' + MAPA[n] + ' (mapeo manual)', list: l }; }
      if (!got) got = buscarEn([['contData', cli.contData], ['cliente', cli]], SRC[n]);
      raw[n] = got ? got.list : []; D.meta[n] = { path: got ? got.path : '', n: raw[n].length };
    }
    if (!raw.kardex.length && raw.inventario.length) { raw.kardex = derivarKardex(raw.inventario); if (raw.kardex.length) D.meta.kardex = { path: D.meta.inventario.path + '[].movimientos (kárdex derivado del maestro)', n: raw.kardex.length }; }
    D.ventas = raw.ventas.map(nVenta); D.compras = raw.compras.map(nCompra);
    D.arqueos = raw.arqueos.map(nArq('Arqueo')); D.cierres = raw.cierres.map(nArq('Cierre'));
    D.cobros = raw.cobros.map(nCobro); D.depositos = raw.depositos.map(nDep).filter(function (d) { return !d.egreso && d.monto > 0; });
    D.gestiones = raw.gestiones.map(nGest);
    var cart = raw.cartera.length ? raw.cartera : raw.ventas.filter(function (v) { return first(v, ['saldo', 'saldoPendiente', 'pendiente', 'porCobrar', 'cobrado', 'pagado']) !== undefined; });
    D.cartera = cart.map(nCart);
    if (!raw.cartera.length && D.cartera.length) D.meta.cartera = { path: D.meta.ventas.path + ' (ventas con saldo)', n: D.cartera.length };
    D.inventario = raw.inventario.map(nInv); D.kardex = raw.kardex.map(nKar); D.bajas = raw.bajas.map(nBaja);
    D.guias = raw.guias.map(nGuia); D.produccion = raw.produccion.map(nOrd);
    var vm = 0; D.produccion.forEach(function (o) { [o.merma, o.mermaStd].forEach(function (v) { if (v != null && Math.abs(v) > vm) vm = Math.abs(v); }); });
    if (vm > 0 && vm <= 1) D.produccion.forEach(function (o) { if (o.merma != null) o.merma *= 100; if (o.mermaStd != null) o.mermaStd *= 100; });
    return D;
  }

  /* ===================== MOTOR ANALÍTICO ===================== */
  function mkT(id) { var d = TD[id]; return { id: id, cedula: d.c, nombre: d.n, nia: d.nia, expo: d.expo !== false, estado: 'sin_datos', fuente: '', evaluados: 0, filas: [], nota: '' }; }
  function fila(t, key, ref, desc, monto, sev, det) { t.filas.push({ key: t.id + '|' + key, test: t.id, ref: ref, desc: desc, monto: r2(Math.abs(monto || 0)), sev: sev, det: det || '' }); }
  function cerrarT(t) { t.casos = t.filas.length; t.monto = r2(t.filas.reduce(function (a, f) { return a + f.monto; }, 0)); t.sev = t.filas.length ? sevMax(t.filas) : ''; return t; }
  function inEj(A, f) { return !f || (f.slice(0, 4) === String(A.anio) && f <= A.corte); }

  function prepararA(A) {
    var D = A.D, prod = {}, comp = {};
    A.ix = {}; A.byK = {};
    D.inventario.forEach(function (m) { m.k = pkey(m.cod, m.desc); A.byK[m.k] = m; if (m.cod) A.ix['c:' + lc(m.cod)] = m; if (m.desc) A.ix['d:' + strip(m.desc)] = m; });
    A.res = function (cod, desc) { var c = lc(cod), d = strip(desc), m = (c && A.ix['c:' + c]) || (d && A.ix['d:' + d]) || (lc(desc) && A.ix['c:' + lc(desc)]); return m ? m.k : pkey(cod, desc); };
    D.produccion.forEach(function (o) { o.k = A.res(o.cod, o.desc); if (!o.k || o.anulada || o.cant <= 0 || o.costo <= 0) return; var p = prod[o.k] = prod[o.k] || { c: 0, q: 0 }; p.c += o.costo; p.q += o.cant; });
    D.compras.forEach(function (c) { if (c.anulada) return; c.items.forEach(function (it) { if (it.cant > 0 && it.tot > 0) { var k = A.res(it.cod, it.desc); if (k) { var p = comp[k] = comp[k] || { c: 0, q: 0 }; p.c += it.tot; p.q += it.cant; } } }); });
    A.costo = function (k) {
      var p = prod[k]; if (p && p.q > 0) return { cu: p.c / p.q, f: 'producción' };
      var m = A.byK[k]; if (m && m.costo > 0) return { cu: m.costo, f: 'maestro de inventario' };
      p = comp[k]; if (p && p.q > 0) return { cu: p.c / p.q, f: 'compras' };
      return null;
    };
    A.vIdx = {}; D.ventas.forEach(function (v) { [fNorm(v.numero), s(v.id).toLowerCase(), s(v.clave).toLowerCase()].forEach(function (k) { if (k && !A.vIdx[k]) A.vIdx[k] = v; }); });
    A.umbralBaja = A.P.umbralBaja > 0 ? A.P.umbralBaja : (A.M && !A.M.sinDatos && A.M.trivialidad > 0 ? A.M.trivialidad : 500);
  }

  /* ---------- O-1 · Arqueos, cierres de caja y cartera CxC ---------- */
  function cedO1(A) {
    var D = A.D, P = A.P, M = A.M, tests = [], extras = [], i;
    /* O1a */
    var ta = mkT('O1a'); ta.fuente = 'Arqueos y cierres de caja';
    var arq = D.arqueos.concat(D.cierres).filter(function (x) { return inEj(A, x.fecha); });
    if (!D.arqueos.length && !D.cierres.length) ta.nota = 'No se encontró ninguna colección de arqueos ni de cierres de caja en el ERP.';
    else {
      var ev = arq.filter(function (x) { return x.dif !== null; }); ta.evaluados = ev.length;
      if (!ev.length) ta.nota = 'Los registros no traen valores esperado/contado ni diferencia: no es posible evaluar.';
      else {
        ta.estado = 'ok';
        ev.forEach(function (x) {
          if (Math.abs(x.dif) > P.tol) fila(ta, x.tipo + '|' + x.id, x.tipo + ' ' + x.id + (x.caja ? ' · ' + x.caja : ''), (x.fecha || 's/f') + (x.cajero ? ' · ' + x.cajero : '') + ' — ' + (x.dif < 0 ? 'faltante' : 'sobrante'), x.dif, sevMonto(x.dif, M),
            'Esperado ' + mny(x.esperado) + ' · Contado ' + mny(x.contado) + ' · Diferencia ' + money(x.dif) + (x.just ? ' · Justificación: ' + x.just : ' · sin justificación registrada'));
        });
      }
    }
    tests.push(cerrarT(ta));
    /* O1b */
    var tb = mkT('O1b'); tb.fuente = 'Cobros en efectivo vs. cierres y arqueos';
    var efec = D.cobros.filter(function (c) { return c.efectivo && c.monto > 0 && c.fecha && inEj(A, c.fecha); });
    if (!efec.length) tb.nota = 'No hay cobros en efectivo identificables (se requiere una colección de cobros con fecha, monto y forma de pago «efectivo»).';
    else if (!D.arqueos.length && !D.cierres.length) tb.nota = 'Existen cobros en efectivo pero no hay fuente de cierres ni de arqueos para contrastar.';
    else {
      tb.estado = 'ok'; var cierres = {}, pd = {};
      D.arqueos.concat(D.cierres).forEach(function (x) { if (x.fecha) cierres[x.fecha] = 1; });
      efec.forEach(function (c) { var o = pd[c.fecha] = pd[c.fecha] || { t: 0, n: 0 }; o.t += c.monto; o.n++; });
      tb.evaluados = Object.keys(pd).length;
      Object.keys(pd).sort().forEach(function (f) { if (!cierres[f]) fila(tb, f, 'Día ' + f, pd[f].n + ' cobro(s) en efectivo sin cierre ni arqueo ese día', pd[f].t, sevMonto(pd[f].t, M), 'Recaudación en efectivo del día: ' + money(pd[f].t)); });
    }
    tests.push(cerrarT(tb));
    /* O1c */
    var tc = mkT('O1c'); tc.fuente = 'Cobros en efectivo vs. depósitos bancarios';
    if (!efec.length) tc.nota = 'No hay cobros en efectivo identificables (colección de cobros con forma de pago «efectivo»).';
    else if (!D.depositos.length && !efec.some(function (c) { return c.campoDep; })) tc.nota = 'No existe fuente de depósitos ni indicador de depósito en los cobros: no es posible contrastar.';
    else {
      tc.estado = 'ok'; tc.evaluados = efec.length;
      var pend = efec.filter(function (c) { return !(c.campoDep && c.dep === true); }), usadas = {};
      pend.sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
      var libre = function (monto, f0) { for (var j = 0; j < D.depositos.length; j++) { var d = D.depositos[j]; if (usadas[j]) continue; if (Math.abs(d.monto - monto) <= 0.01 && (!d.fecha || (d.fecha >= f0 && dias(f0, d.fecha) <= CFG.ventanaDep))) return j; } return -1; };
      if (D.depositos.length) {
        pend = pend.filter(function (c) { var j = libre(c.monto, c.fecha); if (j >= 0) { usadas[j] = 1; return false; } return true; });
        var g = {}; pend.forEach(function (c) { (g[c.fecha] = g[c.fecha] || []).push(c); });
        Object.keys(g).forEach(function (f) { var t = r2(g[f].reduce(function (a, c) { return a + c.monto; }, 0)), j = libre(t, f); if (j >= 0) { usadas[j] = 1; g[f].forEach(function (c) { c._ok = 1; }); } });
        pend = pend.filter(function (c) { return !c._ok; });
      }
      pend.forEach(function (c) {
        var dd = dias(c.fecha, A.corte); if (dd <= P.diasDeposito) return;
        fila(tc, c.id, 'Cobro ' + c.id, c.fecha + ' · ' + money(c.monto) + (c.usuario ? ' · ' + c.usuario : '') + ' — sin depósito tras ' + dd + ' día(s)', c.monto, dd > 30 ? 'alta' : sevMonto(c.monto, M),
          (c.campoDep ? 'El cobro está marcado como no depositado' : 'Sin depósito bancario por el mismo valor (individual o agrupado por día) en ' + CFG.ventanaDep + ' días') + '.');
      });
    }
    tests.push(cerrarT(tc));
    /* O1d */
    var td = mkT('O1d'); td.fuente = 'Cartera CxC y gestiones de cobranza';
    var cart = D.cartera.filter(function (x) { return !x.anulada && x.saldo !== null && x.saldo > 0.01 && x.fecha <= A.corte; });
    if (!D.cartera.length) td.nota = 'No se encontró cartera CxC ni ventas con saldo pendiente.';
    else {
      var hayGest = D.gestiones.length > 0 || D.cartera.some(function (x) { return x.campoGest; });
      td.estado = hayGest ? 'ok' : 'parcial'; td.evaluados = cart.length;
      if (!hayGest) td.nota = 'El ERP no registra gestiones de cobranza: se listan todas las facturas vencidas como cartera vencida sin evidencia de gestión.';
      var byRef = {}, byCli = {};
      D.gestiones.forEach(function (g) { var f = g.fecha || '9999-12-31'; if (g.ref && (!byRef[g.ref] || f > byRef[g.ref])) byRef[g.ref] = f; if (g.cliente && (!byCli[g.cliente] || f > byCli[g.cliente])) byCli[g.cliente] = f; });
      var bk = [['Por vencer', 0, 0], ['1 a 30 días', 0, 0], ['31 a 60 días', 0, 0], ['61 a 90 días', 0, 0], ['Más de 90 días', 0, 0]];
      cart.forEach(function (x) {
        var sup = !x.venc && !x.plazo, venc = x.venc || sumDias(x.fecha || A.corte, x.plazo || CFG.plazoDef), dv = dias(venc, A.corte), b = dv <= 0 ? 0 : dv <= 30 ? 1 : dv <= 60 ? 2 : dv <= 90 ? 3 : 4;
        bk[b][1]++; bk[b][2] += x.saldo; if (dv <= 0) return;
        var cub = (byRef[fNorm(x.numero)] && byRef[fNorm(x.numero)] >= venc) || (byCli[lc(x.cliente)] && byCli[lc(x.cliente)] >= venc) || x.tieneGest || (x.ultGest && x.ultGest >= venc);
        x._v = { dv: dv, cub: !!cub, b: b };
        if (cub && hayGest) return;
        fila(td, x.id, 'Factura ' + (x.numero || x.id), (x.cliente || 's/cliente') + ' · saldo ' + money(x.saldo) + ' · ' + dv + ' día(s) vencida', x.saldo, dv > 90 || x.saldo > (M && M.ejecucion > 0 ? M.ejecucion : 5000) ? 'alta' : dv > 30 ? 'media' : 'baja',
          'Vence ' + venc + (sup ? ' (vencimiento supuesto a ' + CFG.plazoDef + ' días: la factura no trae plazo)' : '') + (hayGest ? ' · sin gestión posterior al vencimiento' : ' · sin información de gestión'));
      });
      var totC = bk.reduce(function (a, b) { return a + b[2]; }, 0);
      extras.push({ titulo: 'Antigüedad de la cartera al ' + A.corte, cols: ['Tramo', 'Facturas', 'Saldo', '% cartera'], rows: bk.map(function (b) { return [b[0], b[1], money(b[2]), totC ? (b[2] / totC * 100).toFixed(1) + '%' : '—']; }).concat([['Total', cart.length, money(totC), '100%']]) });
    }
    tests.push(cerrarT(td));
    /* Perfil por usuario + segregación de funciones */
    var perf = {};
    var pu = function (u) { return perf[u] = perf[u] || { em: 0, an: 0, anPropia: 0, co: 0, coPropio: 0, ca: 0, caSin: 0 }; };
    D.ventas.forEach(function (v) { if (!v.usuario || !inEj(A, v.fecha)) return; var p = pu(v.usuario); p.em++; if (v.anulada) p.an++; });
    /* O1e */
    var te = mkT('O1e'); te.fuente = 'Facturas anuladas (usuario que emite y que anula)';
    var anul = D.ventas.filter(function (v) { return v.anulada && inEj(A, v.fecha); });
    if (!D.ventas.length) te.nota = 'No se encontraron ventas.';
    else if (!anul.length) { te.estado = 'ok'; te.evaluados = D.ventas.length; te.nota = 'No hay facturas anuladas en el ejercicio.'; }
    else if (!anul.some(function (v) { return v.anuladaPor; })) { te.estado = 'parcial'; te.evaluados = anul.length; te.nota = 'Hay ' + anul.length + ' facturas anuladas pero el ERP no registra qué usuario las anuló: no se puede evaluar la segregación. Esto es una limitación de control en sí misma.'; }
    else {
      te.estado = 'ok'; te.evaluados = anul.length; var ge = {};
      anul.forEach(function (v) { if (v.usuario && v.anuladaPor && v.usuario === v.anuladaPor) { var o = ge[v.usuario] = ge[v.usuario] || { n: 0, t: 0, ej: [] }; o.n++; o.t += v.total; if (o.ej.length < 5) o.ej.push(v.numero || v.id); pu(v.usuario).anPropia++; } });
      Object.keys(ge).forEach(function (u) { fila(te, u, 'Usuario ' + u, ge[u].n + ' de ' + anul.length + ' anulaciones fueron hechas por quien emitió la factura', ge[u].t, ge[u].n >= 3 ? 'alta' : 'media', 'Ejemplos: ' + ge[u].ej.join(', ')); });
    }
    tests.push(cerrarT(te));
    /* O1f */
    var tf = mkT('O1f'); tf.fuente = 'Cobros vinculados a facturas (usuario que factura y que cobra)';
    var conU = D.cobros.filter(function (c) { return c.usuario && c.ref && inEj(A, c.fecha); });
    if (!D.cobros.length) tf.nota = 'No se encontraron cobros.';
    else if (!conU.length) tf.nota = 'Los cobros no indican usuario o factura vinculada: no se puede cruzar con el usuario que emitió la factura.';
    else {
      var vinc = 0, gf = {};
      conU.forEach(function (c) { var v = A.vIdx[c.ref]; if (!v || !v.usuario) return; vinc++; pu(c.usuario).co++; if (v.usuario === c.usuario) { pu(c.usuario).coPropio++; var o = gf[c.usuario] = gf[c.usuario] || { n: 0, t: 0, ej: [] }; o.n++; o.t += c.monto; if (o.ej.length < 5) o.ej.push(v.numero || v.id); } });
      tf.evaluados = vinc;
      if (!vinc) tf.nota = 'Ningún cobro pudo vincularse con una factura que tenga usuario emisor.';
      else {
        tf.estado = 'ok';
        Object.keys(gf).forEach(function (u) { fila(tf, u, 'Usuario ' + u, gf[u].n + ' de ' + vinc + ' cobros fueron registrados por quien emitió la factura', gf[u].t, gf[u].n >= 5 || gf[u].n / vinc > 0.5 ? 'alta' : 'media', 'Ejemplos: ' + gf[u].ej.join(', ') + '. En entidades pequeñas puede no existir otra persona: evalúe controles compensatorios.'); });
      }
    }
    tests.push(cerrarT(tf));
    /* O1g */
    var tg = mkT('O1g'); tg.fuente = 'Arqueos y cierres (cajero vs. revisor)';
    var aq = D.arqueos.concat(D.cierres).filter(function (x) { return inEj(A, x.fecha); });
    if (!aq.length) tg.nota = 'No hay arqueos ni cierres de caja en el ejercicio.';
    else if (!aq.some(function (x) { return x.campoRev; })) tg.nota = 'Los arqueos y cierres no registran revisor, supervisor ni aprobador: no es posible evaluar la independencia.';
    else {
      tg.estado = 'ok'; tg.evaluados = aq.length; var gg = {};
      aq.forEach(function (x) { if (x.cajero) pu(x.cajero).ca++; if (!x.campoRev) return; var k = !x.revisor ? '(sin revisor)' : (x.revisor === x.cajero ? x.cajero : ''); if (!k) return; if (x.cajero) pu(x.cajero).caSin++; var o = gg[k] = gg[k] || { n: 0, ej: [] }; o.n++; if (o.ej.length < 5) o.ej.push(x.tipo + ' ' + x.id); });
      Object.keys(gg).forEach(function (k) { fila(tg, k, k === '(sin revisor)' ? 'Arqueos sin revisor' : 'Cajero ' + k, gg[k].n + (k === '(sin revisor)' ? ' arqueo(s) o cierre(s) sin revisor registrado' : ' arqueo(s) o cierre(s) revisados por el propio cajero'), 0, gg[k].n >= 5 ? 'alta' : 'media', 'Ejemplos: ' + gg[k].ej.join(', ')); });
    }
    tests.push(cerrarT(tg));
    var us = Object.keys(perf);
    if (us.length) extras.push({ titulo: 'Perfil de funciones por usuario (segregación de funciones)', cols: ['Usuario', 'Facturas emitidas', 'Anuladas', 'Anuló su propia factura', 'Cobros vinculados', 'Cobró su propia factura', 'Arqueos como cajero', 'Sin independencia'],
      rows: us.sort().map(function (u) { var p = perf[u]; return [u, p.em, p.an, p.anPropia, p.co, p.coPropio, p.ca, p.caSin]; }) });
    return { code: 'O-1', pruebas: tests, extras: extras };
  }

  /* ---------- O-2 · Kárdex, bajas y guías de remisión ---------- */
  function signed(r) {
    if (r.ent !== null || r.sal !== null) return (r.ent || 0) - (r.sal || 0);
    var q = r.cant; if (q === null) return null; var t = strip(r.tipo); if (!t) return q;
    if (/devolucion.*(venta|cliente)/.test(t)) return Math.abs(q);
    if (/salida|egreso|venta|baja|consumo|despacho|merma|faltante|devolucion.*(compra|proveedor)|transferenciasal/.test(t)) return -Math.abs(q);
    if (/entrada|ingreso|compra|recepcion|produccion|inicial|sobrante|transferenciaent|ajustepos/.test(t)) return Math.abs(q);
    return null;
  }
  function nombreP(A, k, desc, cod) { var m = A.byK[k]; return (m && (m.desc || m.cod)) || desc || cod || k; }
  function cedO2(A) {
    var D = A.D, P = A.P, M = A.M, tests = [], extras = [];
    /* Saldos del kárdex */
    var kg = {}, kfin = {}, desconocidos = 0, nombres = {};
    D.kardex.forEach(function (r) { r.k = A.res(r.cod, r.desc); if (!r.k) return; nombres[r.k] = nombres[r.k] || r.desc || r.cod; (kg[r.k] = kg[r.k] || []).push(r); });
    var ta = mkT('O2a'); ta.fuente = 'Kárdex (movimientos)';
    if (!D.kardex.length) ta.nota = 'No se encontró el kárdex en el ERP.';
    else {
      ta.estado = 'ok'; ta.evaluados = Object.keys(kg).length;
      Object.keys(kg).forEach(function (k) {
        var L = kg[k].filter(function (r) { return !r.fecha || r.fecha <= A.corte; }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.i - b.i; });
        var conSaldo = L.length > 0 && L.filter(function (r) { return r.saldoCant !== null; }).length >= L.length * 0.6;
        var run = 0, min = 0, minF = '', prim = '', nNeg = 0;
        L.forEach(function (r) {
          var sal; if (conSaldo && r.saldoCant !== null) sal = r.saldoCant; else { var q = signed(r); if (q === null) { desconocidos++; q = 0; } sal = run + q; }
          run = sal;
          if (sal < -0.0001 && (!r.fecha || r.fecha.slice(0, 4) === String(A.anio))) { nNeg++; if (!prim) prim = r.fecha; if (sal < min) { min = sal; minF = r.fecha; } }
        });
        kfin[k] = { q: run, prop: conSaldo };
        if (nNeg) { var c = A.costo(k), val = c ? Math.abs(min) * c.cu : 0, nm = nombreP(A, k, nombres[k]);
          fila(ta, k, 'Producto ' + nm, 'Saldo negativo en ' + nNeg + ' movimiento(s); mínimo ' + min.toFixed(2) + ' u. el ' + (minF || 's/f'), val, val > 0 ? (sevMonto(val, M) === 'baja' ? 'media' : sevMonto(val, M)) : 'media',
            'Primer saldo negativo: ' + (prim || 's/f') + ' · saldo final calculado ' + run.toFixed(2) + ' u. · ' + (conSaldo ? 'saldo tomado del kárdex' : 'saldo recalculado con entradas y salidas') + (c ? ' · valor aprox. ' + money(val) + ' a costo de ' + c.f : ' · sin costo para valorar')); }
      });
      if (desconocidos) ta.nota = desconocidos + ' movimiento(s) con tipo no reconocible se trataron como cantidad cero; el saldo recalculado puede ser inexacto para esos productos.';
    }
    tests.push(cerrarT(ta));
    /* Kárdex vs. maestro */
    var tb = mkT('O2b'); tb.fuente = 'Kárdex y maestro de inventario';
    if (!D.inventario.length) tb.nota = 'No se encontró el maestro de inventario.';
    else {
      tb.estado = 'ok'; var comp = D.kardex.length > 0 && A.corte >= hoy(), nC = 0;
      D.inventario.forEach(function (m) {
        if (m.servicio) return; var nm = m.desc || m.cod, c = A.costo(m.k);
        if (m.stock !== null && m.stock > 0 && !(m.costo > 0) && !c) fila(tb, 'sc|' + m.k, 'Producto ' + nm, 'Existencia de ' + m.stock + ' u. sin costo registrado', 0, 'media', 'El ítem tiene existencia y ninguna fuente de costo (maestro, producción o compras): el inventario no puede valorarse.');
        else if (m.stock !== null && m.stock > 0 && !(m.costo > 0)) fila(tb, 'sm|' + m.k, 'Producto ' + nm, 'Existencia de ' + m.stock + ' u. con costo cero en el maestro', c.cu * m.stock, 'media', 'Costo referencial de ' + c.f + ': ' + money(c.cu) + ' por unidad.');
        if (m.stock !== null && m.stock < -0.0001) fila(tb, 'sn|' + m.k, 'Producto ' + nm, 'Existencia negativa en el maestro: ' + m.stock, (c ? c.cu : 0) * Math.abs(m.stock), 'media', 'El maestro muestra existencia negativa.');
        if (comp && m.stock !== null && kfin[m.k]) { nC++; var d = r2(kfin[m.k].q - m.stock); if (Math.abs(d) > 0.001) fila(tb, 'df|' + m.k, 'Producto ' + nm, 'Saldo del kárdex ' + kfin[m.k].q.toFixed(2) + ' vs. maestro ' + m.stock + ' (diferencia ' + d.toFixed(2) + ' u.)', (c ? c.cu : 0) * Math.abs(d), sevMonto((c ? c.cu : 0) * Math.abs(d), M), c ? 'Valorada a costo de ' + c.f + '.' : 'Sin costo para valorar.'); }
      });
      tb.evaluados = D.inventario.length;
      tb.nota = comp ? nC + ' producto(s) conciliados entre kárdex y maestro.' : (D.kardex.length ? 'El corte es anterior a hoy: no se compara el kárdex con el stock actual del maestro; solo se evalúa la valoración.' : 'Sin kárdex: solo se evalúa la valoración del maestro.');
    }
    tests.push(cerrarT(tb));
    /* Bajas */
    var bj = D.bajas.filter(function (b) { return !b.anulada && inEj(A, b.fecha); });
    bj.forEach(function (b) { b.k = A.res(b.cod, b.desc); var c = A.costo(b.k); b.val = b.valor !== null && b.valor > 0 ? b.valor : r2(b.cant * (b.cu > 0 ? b.cu : (c ? c.cu : 0))); });
    var tc = mkT('O2c'); tc.fuente = 'Bajas de inventario (respaldo y autorización)';
    if (!D.bajas.length) tc.nota = 'No se encontró la colección de bajas de inventario.';
    else if (!bj.length) { tc.estado = 'ok'; tc.nota = 'No hay bajas en el ejercicio.'; }
    else if (!bj.some(function (b) { return b.campoResp || b.campoAut; })) {
      tc.estado = 'parcial'; tc.evaluados = bj.length; tc.nota = 'La estructura de las bajas no contiene campos de respaldo documental ni de autorización: el ERP no permite sustentarlas.';
      fila(tc, 'estructura', 'Registro de bajas', bj.length + ' baja(s) del ejercicio sin campo de respaldo ni de autorización en el sistema', bj.reduce(function (a, b) { return a + b.val; }, 0), 'alta', 'Valor total de las bajas: ' + money(bj.reduce(function (a, b) { return a + b.val; }, 0)) + '.');
    } else {
      tc.estado = 'ok'; tc.evaluados = bj.length;
      bj.forEach(function (b) {
        var f = []; if (b.campoResp && !b.respaldo) f.push('sin documento de respaldo'); if (b.campoAut && !b.autoriza) f.push('sin autorización'); if (!f.length) return;
        fila(tc, b.id, 'Baja ' + b.id, (b.fecha || 's/f') + ' · ' + nombreP(A, b.k, b.desc, b.cod) + ' · ' + b.cant + ' u. — ' + f.join(' y '), b.val, b.val >= A.umbralBaja ? 'alta' : 'media', (b.motivo ? 'Motivo: ' + b.motivo + ' · ' : '') + 'Valor ' + money(b.val));
      });
    }
    tests.push(cerrarT(tc));
    var tdd = mkT('O2d'); tdd.fuente = 'Bajas de inventario vs. umbral';
    if (!D.bajas.length) tdd.nota = 'No se encontró la colección de bajas de inventario.';
    else {
      tdd.estado = 'ok'; tdd.evaluados = bj.length;
      var totB = 0, mot = {};
      bj.forEach(function (b) { totB += b.val; var mm = b.motivo || '(sin motivo)'; mot[mm] = mot[mm] || [0, 0]; mot[mm][0]++; mot[mm][1] += b.val;
        if (b.val >= A.umbralBaja) fila(tdd, b.id, 'Baja ' + b.id, (b.fecha || 's/f') + ' · ' + nombreP(A, b.k, b.desc, b.cod) + ' · ' + money(b.val), b.val, M && M.ejecucion > 0 && b.val >= M.ejecucion ? 'alta' : 'media', 'Supera el umbral de revisión de ' + money(A.umbralBaja) + (b.motivo ? ' · Motivo: ' + b.motivo : '')); });
      if (M && !M.sinDatos && M.ejecucion > 0 && totB > M.ejecucion) fila(tdd, 'acum', 'Acumulado del ejercicio', bj.length + ' baja(s) suman ' + money(totB) + ', más que la materialidad de ejecución (' + money(M.ejecucion) + ')', totB, 'alta', 'Las bajas, en conjunto, son significativas (NIA 320 / 450).');
      tdd.nota = 'Umbral de revisión individual: ' + money(A.umbralBaja) + (P.umbralBaja > 0 ? ' (definido por el auditor)' : ' (umbral de trivialidad de la materialidad; editable en parámetros)') + '. Total de bajas del ejercicio: ' + money(totB) + '.';
      if (bj.length) extras.push({ titulo: 'Bajas del ejercicio por motivo', cols: ['Motivo', 'Bajas', 'Valor'], rows: Object.keys(mot).map(function (k) { return [k, mot[k][0], money(mot[k][1])]; }).concat([['Total', bj.length, money(totB)]]) });
    }
    tests.push(cerrarT(tdd));
    /* Guías de remisión */
    var gs = D.guias.filter(function (g) { return !g.anulada && inEj(A, g.fecha); });
    var te = mkT('O2e'); te.fuente = 'Guías de remisión vs. facturas de venta';
    if (!D.guias.length) te.nota = 'No se encontró la colección de guías de remisión.';
    else if (!D.ventas.length) te.nota = 'Hay guías pero no se encontraron ventas para cruzarlas.';
    else {
      te.estado = 'ok'; te.evaluados = gs.length;
      gs.forEach(function (g) {
        var v = g.facK ? (A.vIdx[g.facK] || A.vIdx[s(g.facRaw).toLowerCase()]) : null, motivo = '';
        if (!g.facRaw) motivo = 'no referencia ninguna factura'; else if (!v) motivo = 'referencia la factura ' + g.facRaw + ', que no existe en las ventas'; else if (v.anulada) motivo = 'referencia la factura ' + (v.numero || v.id) + ', que está anulada';
        if (!motivo) return;
        var val = g.valor !== null && g.valor > 0 ? g.valor : r2(g.items.reduce(function (a, it) { var c = A.costo(A.res(it.cod, it.desc)); return a + it.cant * (c ? c.cu : 0); }, 0));
        fila(te, g.id, 'Guía ' + g.numero, (g.fecha || 's/f') + (g.dest ? ' · ' + g.dest : '') + ' — ' + motivo, val, val > 0 && sevMonto(val, M) !== 'baja' ? sevMonto(val, M) : 'media', val > 0 ? 'Valor de la mercadería despachada: ' + money(val) + (g.valor ? '' : ' (a costo)') : 'No se pudo determinar el valor de lo despachado.');
      });
    }
    tests.push(cerrarT(te));
    var tf = mkT('O2f'); tf.fuente = 'Facturas de bienes vs. guías de remisión';
    if (!D.guias.length) tf.nota = 'No se encontró la colección de guías de remisión.';
    else if (!D.ventas.some(function (v) { return v.items.length; }) || !D.inventario.length) tf.nota = 'Las facturas no traen detalle de ítems o no hay maestro de inventario: no se puede saber qué facturas corresponden a bienes.';
    else {
      tf.estado = 'ok'; var conG = {}; gs.forEach(function (g) { if (g.facK) conG[g.facK] = 1; if (g.facRaw) conG[s(g.facRaw).toLowerCase()] = 1; });
      var bienes = D.ventas.filter(function (v) { return !v.anulada && inEj(A, v.fecha) && v.items.some(function (it) { var m = A.byK[A.res(it.cod, it.desc)]; return m && !m.servicio; }); });
      tf.evaluados = bienes.length;
      bienes.forEach(function (v) { if (conG[fNorm(v.numero)] || conG[s(v.id).toLowerCase()]) return; fila(tf, v.id, 'Factura ' + (v.numero || v.id), (v.fecha || 's/f') + (v.cliente ? ' · ' + v.cliente : '') + ' · ' + money(v.total) + ' — factura de bienes sin guía de remisión', v.total, 'baja', 'Solo informativo: la guía es obligatoria únicamente si hubo traslado de los bienes.'); });
    }
    tests.push(cerrarT(tf));
    return { code: 'O-2', pruebas: tests, extras: extras };
  }

  /* ---------- O-3 · Costos de producción y márgenes ---------- */
  function cedO3(A) {
    var D = A.D, P = A.P, M = A.M, tests = [], extras = [];
    var ta = mkT('O3a'); ta.fuente = 'Ventas (líneas) vs. costo de producción / compra';
    var agg = {}, mg = {}, lineas = 0, hayItems = D.ventas.some(function (v) { return v.items.length; });
    if (!D.ventas.length) ta.nota = 'No se encontraron ventas.';
    else if (!hayItems) ta.nota = 'Las facturas no traen detalle de ítems (cantidad y precio por producto): no se puede comparar el precio con el costo.';
    else {
      D.ventas.forEach(function (v) {
        if (v.anulada || !inEj(A, v.fecha)) return;
        v.items.forEach(function (it) {
          if (it.cant <= 0) return; var k = A.res(it.cod, it.desc), c = A.costo(k); if (!k || !c || c.cu <= 0) return;
          var neto = it.tot > 0 ? it.tot / it.cant : Math.max(0, it.pu - it.dc / it.cant); lineas++;
          var g = mg[k] = mg[k] || { q: 0, ing: 0, cost: 0, f: c.f }; g.q += it.cant; g.ing += neto * it.cant; g.cost += c.cu * it.cant;
          if (neto < c.cu - 0.005) { var a = agg[k] = agg[k] || { n: 0, q: 0, perd: 0, ing: 0, cost: 0, f: c.f, ej: [] }; a.n++; a.q += it.cant; a.perd += (c.cu - neto) * it.cant; a.ing += neto * it.cant; a.cost += c.cu * it.cant; if (a.ej.length < 4) a.ej.push(v.numero || v.id); }
        });
      });
      ta.evaluados = lineas;
      if (!lineas) ta.nota = 'No se pudo asociar ninguna línea de factura con un producto que tenga costo conocido (código o descripción distinta del maestro, o productos sin costo).';
      else {
        ta.estado = 'ok';
        Object.keys(agg).forEach(function (k) { var a = agg[k], pm = a.ing / a.q, cm = a.cost / a.q;
          fila(ta, k, 'Producto ' + nombreP(A, k), a.n + ' línea(s) vendida(s) bajo el costo · ' + a.q.toFixed(2) + ' u.', a.perd, sevMonto(a.perd, M), 'Precio neto promedio ' + money(pm) + ' vs. costo ' + money(cm) + ' (' + a.f + ') · margen ' + ((pm - cm) / cm * 100).toFixed(1) + '% · Facturas: ' + a.ej.join(', ')); });
        var top = Object.keys(mg).sort(function (x, y) { return mg[y].ing - mg[x].ing; }).slice(0, 15);
        extras.push({ titulo: 'Márgenes por producto (15 de mayor venta)', cols: ['Producto', 'Cantidad', 'Ingreso', 'Costo', 'Margen USD', 'Margen %', 'Fuente del costo'],
          rows: top.map(function (k) { var g = mg[k], m = g.ing - g.cost; return [nombreP(A, k), g.q.toFixed(2), money(g.ing), money(g.cost), money(m), g.ing ? (m / g.ing * 100).toFixed(1) + '%' : '—', g.f]; }) });
      }
    }
    tests.push(cerrarT(ta));
    var tb = mkT('O3b'); tb.fuente = 'Maestro de inventario (precio de lista vs. costo)';
    var inv = D.inventario.filter(function (m) { return !m.servicio; });
    if (!inv.length) tb.nota = 'No se encontró el maestro de inventario.';
    else if (!inv.some(function (m) { return m.precio > 0; })) tb.nota = 'El maestro no trae precio de venta.';
    else {
      tb.estado = 'ok'; tb.evaluados = inv.length;
      inv.forEach(function (m) { var c = A.costo(m.k); if (!c || m.precio <= 0 || m.precio >= c.cu - 0.005) return; var q = m.stock !== null && m.stock > 0 ? m.stock : 0, per = (c.cu - m.precio) * q;
        fila(tb, m.k, 'Producto ' + (m.desc || m.cod), 'Precio de lista ' + money(m.precio) + ' < costo ' + money(c.cu) + ' (' + c.f + ')', per, per > 0 ? sevMonto(per, M) : 'media', 'Existencia ' + (m.stock !== null ? m.stock + ' u.' : 's/d') + ' · pérdida potencial sobre la existencia ' + money(per)); });
    }
    tests.push(cerrarT(tb));
    /* Merma y costo unitario */
    var ord = D.produccion.filter(function (o) { return !o.anulada && o.cant > 0 && inEj(A, o.fecha); }), og = {};
    ord.forEach(function (o) { if (o.k) (og[o.k] = og[o.k] || []).push(o); });
    var tc = mkT('O3c'); tc.fuente = 'Órdenes de producción (merma real vs. histórico y estándar)';
    if (!D.produccion.length) tc.nota = 'No se encontró la colección de órdenes de producción.';
    else if (!ord.some(function (o) { return o.merma !== null; })) tc.nota = 'Las órdenes de producción no registran merma (ni porcentaje, ni cantidad, ni consumo real vs. teórico). La merma se interpreta como porcentaje.';
    else {
      tc.estado = 'ok'; var nEv = 0;
      Object.keys(og).forEach(function (k) {
        var L = og[k].filter(function (o) { return o.merma !== null; }); nEv += L.length;
        L.forEach(function (o) {
          /* Comparación contra las DEMÁS órdenes del producto (el valor atípico no contamina su propia media) */
          var R = L.filter(function (x) { return x !== o; }), mean = R.length ? R.reduce(function (a, x) { return a + x.merma; }, 0) / R.length : 0,
            sd = R.length > 1 ? Math.sqrt(R.reduce(function (a, x) { return a + Math.pow(x.merma - mean, 2); }, 0) / (R.length - 1)) : 0;
          var sdEf = Math.max(sd, 0.5), m1 = L.length >= 4 && (o.merma - mean) / sdEf > P.zMerma && o.merma - mean >= 2, m2 = o.mermaStd !== null && o.merma > o.mermaStd * 1.2 && o.merma - o.mermaStd >= 2;
          if (!m1 && !m2) return;
          var exceso = Math.max(0, o.merma - (m2 ? o.mermaStd : mean)), costoM = o.costo * exceso / 100;
          fila(tc, o.id, 'Orden ' + o.id, nombreP(A, k, o.desc, o.cod) + ' · ' + (o.fecha || 's/f') + ' · merma ' + o.merma.toFixed(1) + '%', costoM, costoM > 0 ? sevMonto(costoM, M) : 'media',
            (m1 ? 'Resto de órdenes del producto: media ' + mean.toFixed(1) + '% (σ ' + sd.toFixed(1) + ', ' + R.length + ' órdenes) · z ' + ((o.merma - mean) / sdEf).toFixed(1) : '') + (m1 && m2 ? ' · ' : '') + (m2 ? 'Estándar ' + o.mermaStd.toFixed(1) + '%' : '') + ' · costo de la merma en exceso ≈ ' + money(costoM));
        });
      });
      tc.evaluados = nEv;
      tc.nota = 'Criterio: z > ' + P.zMerma + ' frente al resto de órdenes del producto (σ mínima 0,5 pp) y al menos 2 puntos sobre su media (productos con 4 o más órdenes), o 20% sobre el estándar técnico cuando existe.';
    }
    tests.push(cerrarT(tc));
    var td = mkT('O3d'); td.fuente = 'Órdenes de producción (costo unitario)';
    if (!D.produccion.length) td.nota = 'No se encontró la colección de órdenes de producción.';
    else {
      td.estado = 'ok'; var n3 = 0;
      Object.keys(og).forEach(function (k) {
        var L = og[k].filter(function (o) { return o.costo > 0; }); if (L.length < 3) return; n3 += L.length;
        var med = median(L.map(function (o) { return o.costo / o.cant; })); if (med <= 0) return;
        L.forEach(function (o) { var cu = o.costo / o.cant, dv = (cu - med) / med * 100; if (Math.abs(dv) <= P.tolCosto) return; var imp = Math.abs(cu - med) * o.cant;
          fila(td, o.id, 'Orden ' + o.id, nombreP(A, k, o.desc, o.cod) + ' · ' + (o.fecha || 's/f') + ' · costo unitario ' + money(cu) + ' vs. mediana ' + money(med) + ' (' + (dv > 0 ? '+' : '') + dv.toFixed(1) + '%)', imp, sevMonto(imp, M), 'Desviación sobre ' + o.cant + ' u. producidas = ' + money(imp) + ' · tolerancia ±' + P.tolCosto + '%'); });
      });
      td.evaluados = n3; if (!n3) { td.estado = 'sin_datos'; td.nota = 'No hay productos con 3 o más órdenes con costo para comparar.'; }
    }
    tests.push(cerrarT(td));
    return { code: 'O-3', pruebas: tests, extras: extras };
  }

  function safe(fn, A, code) {
    try { return fn(A); } catch (e) {
      console.error('[Operativa]', code, e);
      return { code: code, error: e && e.message ? e.message : String(e), pruebas: Object.keys(TD).filter(function (k) { return TD[k].c === code; }).map(function (id) { var t = mkT(id); t.estado = 'error'; t.nota = 'Error en el análisis: ' + (e && e.message); return cerrarT(t); }), extras: [] };
    }
  }
  function analizarDatos(D, P, M, corte, anio) {
    var A = { D: D, P: P, M: M, corte: corte, anio: anio }; prepararA(A);
    return { A: A, C: { 'O-1': safe(cedO1, A, 'O-1'), 'O-2': safe(cedO2, A, 'O-2'), 'O-3': safe(cedO3, A, 'O-3') } };
  }

  /* ===================== ESTADO Y PERSISTENCIA ===================== */
  var ST = null, RES = null, UI = { sub: 'O-1', fuentesOpen: false, ver: {} }, corriendo = false, lastSig = '', ERR = '';
  function corteDef(S) { var y = parseInt(hoy().slice(0, 4), 10); return S.anio < y ? S.anio + '-12-31' : hoy(); }
  function defParams(S) { return { corte: corteDef(S), diasDeposito: 3, umbralBaja: 0, tol: 0.01, zMerma: 2, tolCosto: 25, auto: true }; }
  async function cargarEstado(S) {
    var rows = await dbByIdx('cedulas', 'encId', S.encId).catch(function () { return []; }), snaps = await dbByIdx('snapshots', 'encId', S.encId).catch(function () { return []; });
    var n = { encId: S.encId, ruc: S.ruc, anio: S.anio, cliente: S.enc.cliente, rec: {}, params: defParams(S), paramsRec: null, seals: {}, hall: {} };
    rows.forEach(function (r) { if (r.tipo === 'operativa' && CEDS[r.codigo]) { r.mk = r.mk || {}; r.nt = r.nt || {}; n.rec[r.codigo] = r; } else if (r.tipo === 'operativa_params') { n.paramsRec = r; n.params = Object.assign(defParams(S), r.params || {}); } });
    snaps.filter(function (x) { return x.tipo === 'operativa'; }).forEach(function (x) { (n.seals[x.cedula] = n.seals[x.cedula] || []).push(x); });
    Object.keys(n.seals).forEach(function (k) { n.seals[k].sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }); });
    ST = n;
  }
  function getRec(code) {
    if (!ST.rec[code]) ST.rec[code] = { id: ST.encId + '_OPE_' + code, tipo: 'operativa', codigo: code, encId: ST.encId, ruc: ST.ruc, anio: ST.anio, nombre: CEDS[code].nombre, mk: {}, nt: {}, notas: '', conclusion: '', preparo: '', revisor: '', creado: iso(), actualizado: iso() };
    return ST.rec[code];
  }
  function guardarRec(rec) { rec.actualizado = iso(); return dbPut('cedulas', rec); }
  async function setParam(p, v) {
    if (!ST) return;
    if (p === 'auto') v = !!v; else if (p === 'corte') v = fd(v) || corteDef(ctx() || { anio: ST.anio }); else { v = Number(v); if (!isFinite(v) || v < 0) v = defParams({ anio: ST.anio })[p]; }
    if (ST.params[p] === v) return;
    ST.params[p] = v;
    ST.paramsRec = { id: ST.encId + '_OPE_PARAMS', tipo: 'operativa_params', encId: ST.encId, ruc: ST.ruc, params: ST.params, actualizado: iso() };
    await dbPut('cedulas', ST.paramsRec);
    if (p === 'auto') return pintar();
    await correr({}); pintar();
  }
  function sigFuentes(cli, S) {
    return S.encId + '|' + Object.keys(SRC).map(function (n) {
      var l = (PROV[n] ? null : (MAPA[n] && listaDe(ruta(cli, MAPA[n])))) || (PROV[n] ? null : (buscarEn([['contData', cli.contData], ['cliente', cli]], SRC[n]) || {}).list);
      if (n === 'kardex' && !(l && l.length)) {
        var pr = (PROV.inventario ? null : (MAPA.inventario && listaDe(ruta(cli, MAPA.inventario)))) || (PROV.inventario ? null : (buscarEn([['contData', cli.contData], ['cliente', cli]], SRC.inventario) || {}).list);
        l = pr ? derivarKardex(pr) : null;
      }
      return n + ':' + (l ? l.length : 0);
    }).join('|');
  }

  /* ===================== CORRIDA DEL ANÁLISIS ===================== */
  async function correr(o) {
    o = o || {}; if (corriendo) return RES;
    corriendo = true;
    try {
      var S = ctx(); if (!S) return null;
      var cli = getCliente(S);
      if (!cli) { ERR = 'No se localizó el cliente activo (RUC ' + S.ruc + ') en la memoria del ERP: abra el cliente desde el selector y vuelva a intentarlo.'; RES = null; return null; }
      ERR = '';
      if (!ST || ST.encId !== S.encId) await cargarEstado(S);
      var D = await reunir(cli), M = matActual(S), R = analizarDatos(D, ST.params, M, ST.params.corte || corteDef(S), S.anio);
      RES = { fecha: iso(), encId: S.encId, D: D, A: R.A, C: R.C, M: M };
      lastSig = sigFuentes(cli, S);
      await refrescarHall();
      if (ST.params.auto) { var tot = 0; for (var c in CEDS) { var r = await enviarCedula(c, { grupos: true, filas: true }); tot += r.n; } if (tot && o.avisar !== false) say(tot + ' sugerencia(s) nueva(s) enviada(s) automáticamente a Hallazgos NIA 265.'); }
      notificar();
      return RES;
    } finally { corriendo = false; }
  }

  /* ===================== ENVÍO A HALLAZGOS NIA 265 (window.JAVTEFA_HALLAZGOS) ===================== */
  async function leerHall() {
    var rows = await dbByIdx('hallazgos', 'encId', ST.encId).catch(function () { return []; }), map = {}, max = 0;
    rows.forEach(function (r) { if (r.tipo === 'hallazgo') { if (r.num > max) max = r.num; if (r.origenOperativa) map[r.origenOperativa] = r; } });
    return { map: map, max: max };
  }
  async function refrescarHall() { if (ST) ST.hall = (await leerHall()).map; }
  function histH(h, accion, detalle) { h.historial = h.historial || []; h.historial.push({ fecha: iso(), usuario: usuario() || 'Módulo Operativa', accion: accion, detalle: detalle || '' }); }
  /* Mismo esquema que auditoria-hallazgos.js. origen = 'manual' para que su sincronización no marque estos registros como «origen no vigente». */
  function nuevoHallazgo(id, num, b) {
    var f = iso();
    var h = { id: id, tipo: 'hallazgo', encId: ST.encId, ruc: ST.ruc, anio: ST.anio, num: num, origen: 'manual', origenKey: '', origenVigente: true, titulo: b.titulo, condicion: b.condicion, criterio: b.criterio, causa: '', efecto: '', recomendacion: b.recomendacion,
      naturaleza: 'deficiencia', clase265: '', tipo450: '', corregida: false, impacto: b.impacto || 0, impactoTipo: b.impacto ? 'estimado' : 'no_cuantificable', severidad: b.severidad, riesgos: [], cedula: '', normaId: '', controlId: '',
      estado: 'abierto', comunicadoA: '', fechaComunicacion: '', respuestaAdm: '', planAccion: '', planResp: '', planPlazo: '', planEstado: 'sin_plan', planFechaImpl: '', planVerificadoPor: '', planFechaVerif: '', notaCierre: '', motivoDescarte: '', historial: [],
      creado: f, creadoPor: usuario() || 'Módulo Operativa', actualizado: f };
    histH(h, 'Creado', 'Sugerencia automática · ' + b.ref);
    return h;
  }
  function textoGrupo(code, t) {
    var top = t.filas.slice().sort(function (a, b) { return b.monto - a.monto; }).slice(0, CFG.topDetalle);
    return 'Procedimiento ' + t.id + ' de la cédula ' + code + ' (' + t.nombre + '), ejecutado con fecha de corte ' + (ST.params.corte) + ' sobre ' + t.evaluados + ' registro(s): ' + t.filas.length + ' caso(s) detectado(s)' + (t.expo && t.monto ? ' por ' + money(t.monto) : '') + '.\n' +
      top.map(function (f) { return '• ' + f.ref + ' — ' + f.desc + (f.monto ? ' (' + money(f.monto) + ')' : ''); }).join('\n') + (t.filas.length > top.length ? '\n… y ' + (t.filas.length - top.length) + ' caso(s) más: ver la cédula ' + code + '.' : '') +
      '\nSugerencia generada automáticamente por el módulo Operativa. Requiere evaluación y juicio del auditor (clasificación NIA 265, impacto y severidad).';
  }
  async function enviarCedula(code, o) {
    o = o || { grupos: true, filas: true }; var n = 0, u = 0;
    if (!RES || !ST || !RES.C[code]) return { n: 0, u: 0 };
    if (!window.JAVTEFA_HALLAZGOS) { if (o.avisar) say('No está cargado auditoria-hallazgos.js: window.JAVTEFA_HALLAZGOS no existe.', true); return { n: 0, u: 0 }; }
    var Rz = RES.C[code], H = await leerHall(), numero = H.max + 1, vig = {}, rec = getRec(code), firmado = usuario() || 'Módulo Operativa';
    async function alta(key, b) {
      vig[key] = 1; var id = ST.encId + '_H_' + (await sha256(key)).slice(0, 12), ex = H.map[key];
      if (!ex) {
        var h = nuevoHallazgo(id, numero, b); h.origenOperativa = key; h.sugeridoPor = 'JAVTEFA_OPERATIVA'; h.condicionAuto = b.condicion; h.impactoAuto = h.impacto;
        try { await dbAdd('hallazgos', h); numero++; H.map[key] = h; n++; } catch (e) { var ya = await dbGet('hallazgos', id).catch(function () { return null; }); if (ya) H.map[key] = ya; else throw e; }
      } else if (ex.estado === 'abierto' && ex.condicion === ex.condicionAuto && ex.condicion !== b.condicion) {
        ex.condicion = b.condicion; ex.condicionAuto = b.condicion; if (ex.impacto === ex.impactoAuto) { ex.impacto = b.impacto || 0; ex.impactoAuto = ex.impacto; }
        ex.sinDeteccion = false; histH(ex, 'Actualizado por Operativa', 'Se reejecutó el procedimiento con datos más recientes.'); ex.actualizado = iso(); await dbPut('hallazgos', ex); u++;
      } else if (ex.sinDeteccion) { ex.sinDeteccion = false; histH(ex, 'Anomalía detectada de nuevo', 'El procedimiento volvió a detectar el caso.'); ex.actualizado = iso(); await dbPut('hallazgos', ex); u++; }
    }
    if (o.grupos) {
      for (var i = 0; i < Rz.pruebas.length; i++) {
        var t = Rz.pruebas[i], d = TD[t.id]; if (t.estado === 'error' || !t.filas.length) continue;
        await alta('OPE|' + code + '|' + t.id, { ref: 'Operativa ' + code + ' · ' + t.id, titulo: 'Operativa ' + code + ' · ' + t.nombre, condicion: textoGrupo(code, t), criterio: d.crit + ' [' + d.nia + ']', recomendacion: d.rec, severidad: t.sev, impacto: t.expo ? t.monto : 0 });
      }
      Object.keys(H.map).forEach(function (k) { var x = H.map[k], p = k.split('|'); if (p.length === 3 && p[1] === code && !vig[k] && x.estado === 'abierto' && !x.sinDeteccion) { x.sinDeteccion = true; histH(x, 'Anomalía no detectada', 'La última ejecución del procedimiento ya no detecta el caso. Revise si procede cerrar o descartar.'); x.actualizado = iso(); dbPut('hallazgos', x).catch(function () {}); u++; } });
    }
    if (o.filas) {
      for (var j = 0; j < Rz.pruebas.length; j++) {
        var tt = Rz.pruebas[j], dd = TD[tt.id];
        for (var q = 0; q < tt.filas.length; q++) {
          var f = tt.filas[q]; if ((rec.mk[f.key] || []).indexOf('Ⓗ') < 0) continue;
          await alta('OPE|' + code + '|' + f.key, { ref: 'Operativa ' + code + ' · ' + f.key, titulo: 'Operativa ' + code + ' · ' + f.ref, condicion: f.desc + (f.det ? '\n' + f.det : '') + (rec.nt[f.key] ? '\nNota del auditor: ' + rec.nt[f.key] : '') + '\nFila marcada con Ⓗ en la cédula ' + code + ' (procedimiento ' + tt.id + ').', criterio: dd.crit + ' [' + dd.nia + ']', recomendacion: dd.rec, severidad: f.sev, impacto: tt.expo ? f.monto : 0 });
        }
      }
    }
    ST.hall = H.map;
    if (n || u) { bitac('Auditoría · Operativa ' + code + ' → Hallazgos', n + ' nuevo(s), ' + u + ' actualizado(s) · ' + (ST.cliente || '')); try { window.dispatchEvent(new CustomEvent('jv:auditoria-operativa-hallazgos', { detail: { cedula: code, nuevos: n, actualizados: u } })); } catch (e) {} }
    if (o.avisar) say(n || u ? n + ' hallazgo(s) sugerido(s) nuevo(s), ' + u + ' actualizado(s). Se verán en «4. Hallazgos NIA 265» al abrir esa pestaña.' : 'No hay anomalías nuevas que enviar (las ya enviadas se conservan sin duplicarse).');
    return { n: n, u: u, firmado: firmado };
  }

  /* ===================== MARCAS Y NOTAS ===================== */
  async function toggleMarca(code, key, m) {
    var rec = getRec(code), a = (rec.mk[key] || []).slice(), i = a.indexOf(m);
    if (i >= 0) a.splice(i, 1); else a.push(m);
    if (a.length) rec.mk[key] = a; else delete rec.mk[key];
    await guardarRec(rec);
    if (m === 'Ⓗ' && i < 0) await enviarCedula(code, { filas: true, avisar: true });
    else if (m === 'Ⓗ') say('Marca Ⓗ retirada. El hallazgo ya creado se conserva: descártelo desde «4. Hallazgos NIA 265» si no procede.');
    pintar();
  }
  async function setNota(code, key, v) { var rec = getRec(code); v = String(v || '').trim(); if (v) rec.nt[key] = v; else delete rec.nt[key]; await guardarRec(rec); }
  async function setCampoCed(code, f, v) { var rec = getRec(code); if (rec[f] === v) return; rec[f] = v; await guardarRec(rec); }

  /* ===================== SELLO SHA-256 (NIA 230) ===================== */
  function filasDe(code) { var out = []; RES.C[code].pruebas.forEach(function (t) { t.filas.forEach(function (f) { out.push(f); }); }); return out; }
  async function sellar(code) {
    if (!RES || !ST) return say('Ejecute primero el análisis.', true);
    var Rz = RES.C[code], rec = getRec(code), prev = (ST.seals[code] || [])[0] || null, fecha = iso(), M = RES.M;
    var huella = await sha256(stable({ ventas: RES.D.ventas, cartera: RES.D.cartera, arqueos: RES.D.arqueos, cierres: RES.D.cierres, cobros: RES.D.cobros, depositos: RES.D.depositos, gestiones: RES.D.gestiones, inventario: RES.D.inventario, kardex: RES.D.kardex, bajas: RES.D.bajas, guias: RES.D.guias, produccion: RES.D.produccion, compras: RES.D.compras }));
    var contenido = { version: 'JAVTEFA-OPE-1', cedula: code, nombre: CEDS[code].nombre, encargo: { ruc: ST.ruc, anio: ST.anio, cliente: ST.cliente }, fecha: fecha, preparo: usuario(), hashPrevio: prev ? prev.hash : null, parametros: ST.params, huellaDatos: huella,
      fuentes: Object.keys(RES.D.meta).map(function (k) { return { fuente: k, ruta: RES.D.meta[k].path, registros: RES.D.meta[k].n }; }), materialidad: { global: M.global, ejecucion: M.ejecucion, trivialidad: M.trivialidad, sinDatos: !!M.sinDatos },
      pruebas: Rz.pruebas.map(function (t) { return { id: t.id, nombre: t.nombre, estado: t.estado, evaluados: t.evaluados, casos: t.casos, monto: t.monto, nota: t.nota }; }),
      filas: filasDe(code).map(function (f) { return { key: f.key, ref: f.ref, desc: f.desc, monto: f.monto, sev: f.sev, marcas: rec.mk[f.key] || [], nota: rec.nt[f.key] || '' }; }),
      notas: rec.notas, conclusion: rec.conclusion, preparadoPor: rec.preparo, revisadoPor: rec.revisor };
    var hash = await sha256(stable(contenido));
    var snap = { id: ST.encId + '_OPE_' + code + '_' + Date.now(), encId: ST.encId, ruc: ST.ruc, tipo: 'operativa', cedula: code, fecha: fecha, sello: sello(fecha), usuario: usuario(), hash: hash, hashPrevio: prev ? prev.hash : null,
      resumen: { casos: Rz.pruebas.reduce(function (a, t) { return a + t.casos; }, 0), monto: r2(Rz.pruebas.reduce(function (a, t) { return a + (t.expo ? t.monto : 0); }, 0)), marcadas: Object.keys(rec.mk).length }, contenido: contenido };
    await dbAdd('snapshots', snap); (ST.seals[code] = ST.seals[code] || []).unshift(snap);
    bitac('Auditoría · Cédula ' + code + ' sellada', (ST.cliente || '') + ' · ' + hash.slice(0, 16)); say('Cédula ' + code + ' sellada. SHA-256 ' + hash.slice(0, 12) + '…'); pintar();
  }
  async function verificarSello(code, id) {
    var L = ST.seals[code] || [], i = L.findIndex(function (x) { return x.id === id; }); if (i < 0) return;
    var x = L[i], h = await sha256(stable(x.contenido)), okH = h === x.hash, ant = L[i + 1], okC = !x.hashPrevio || (ant && ant.hash === x.hashPrevio);
    UI.ver[id] = okH && okC ? 'ok' : 'alt';
    say(okH && okC ? 'Sello íntegro y encadenado con el anterior.' : (!okH ? 'ALERTA: el contenido del sello no coincide con su hash.' : 'ALERTA: la cadena con el sello previo está rota.'), !(okH && okC)); pintar();
  }
  function exportarCsv(code) {
    var rec = getRec(code), q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var rows = [['Cédula', 'Prueba', 'Referencia', 'Descripción', 'Monto USD', 'Severidad', 'Detalle', 'Marcas', 'Nota técnica'].map(q).join(';')];
    RES.C[code].pruebas.forEach(function (t) { t.filas.forEach(function (f) { rows.push([code, t.id + ' ' + t.nombre, f.ref, f.desc, f.monto, SEV[f.sev], f.det, (rec.mk[f.key] || []).join(' '), rec.nt[f.key] || ''].map(q).join(';')); }); });
    var b = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = 'operativa_' + code + '_' + ST.ruc + '_' + ST.anio + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function notificar() { try { window.dispatchEvent(new CustomEvent('jv:auditoria-operativa', { detail: api.resumen() })); } catch (e) {} }

  /* ===================== ESTILOS ===================== */
  function injectCss() {
    if (document.getElementById('jop-css')) return;
    var st = document.createElement('style'); st.id = 'jop-css';
    st.textContent = ['.jop-b{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}',
      '.jop-b.ok,.jop-b.baja,.jop-b.cerrado,.jop-b.resuelto{background:#d1fae5;color:#065f46}.jop-b.parcial,.jop-b.media,.jop-b.abierto{background:#fef3c7;color:#92400e}.jop-b.alta,.jop-b.error{background:#fee2e2;color:#991b1b}',
      '.jop-b.sin_datos,.jop-b.descartado{background:#e5e7eb;color:#374151}.jop-b.en_gestion{background:#dbeafe;color:#1e40af}.jop-b.comunicado{background:#e0e7ff;color:#3730a3}',
      '.jop-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.jop-bar label{font-size:12px;color:#4b5563;display:flex;gap:4px;align-items:center}',
      '.jop-btn{background:#1e3a5f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer}.jop-btn.sec{background:#e5e7eb;color:#1f2937}.jop-btn.mini{padding:2px 8px;font-size:12px}',
      '.jop-in{border:1px solid #d1d5db;border-radius:6px;padding:4px 6px;font-size:13px;box-sizing:border-box;max-width:100%}.jop-in.w{width:100%}.jop-in.n{width:84px}',
      '.jop-ta{width:100%;min-height:70px;border:1px solid #d1d5db;border-radius:6px;padding:8px;font-size:13px;box-sizing:border-box}',
      '.jop-tw{overflow-x:auto;margin-bottom:8px}.jop-h{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;word-break:break-all}',
      '.jop-sub{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.jop-sub button{border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:6px 12px;font-size:13px;cursor:pointer}.jop-sub button.on{background:#0c1e33;color:#fff;border-color:#0c1e33}',
      '.jop-mk{border:1px solid #cbd5e1;background:#fff;border-radius:4px;padding:0 5px;font-size:13px;cursor:pointer;margin:0 2px 2px 0;line-height:20px}.jop-mk.on{background:#1e3a5f;color:#fff;border-color:#1e3a5f}',
      '.jaud tr.jop-r.alta td{background:#fef2f2}.jaud tr.jop-r.media td{background:#fffbeb}',
      '.jop-al{padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 0;border:1px solid #bfdbfe;background:#eff6ff}.jop-al.alto{background:#fef2f2;border-color:#fca5a5}',
      '.jop-det summary{cursor:pointer;font-size:13px;font-weight:600;margin:8px 0}.jop-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}.jop-g label{display:block;font-size:12px;color:#4b5563;margin-bottom:2px}'].join('');
    document.head.appendChild(st);
  }

  /* ===================== RENDER ===================== */
  var ESTT = { ok: 'Ejecutada', parcial: 'Parcial', sin_datos: 'Sin datos', error: 'Error' };
  function kp(l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; }
  function tabla(cols, rows) { return '<div class="jop-tw"><table><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }
  function hChip(key) {
    var h = ST.hall[key]; if (!h) return '';
    return ' <span class="jop-b ' + esc(h.estado) + '" title="Registrado en Hallazgos NIA 265">H-' + pad3(h.num) + ' · ' + esc(h.estado.replace('_', ' ')) + '</span>' + (h.sinDeteccion ? ' <span class="jop-b sin_datos" title="La última ejecución ya no detecta el caso">ya no detectado</span>' : '');
  }
  function fuentesHtml() {
    var m = RES.D.meta;
    return '<details class="jop-det"' + (UI.fuentesOpen ? ' open' : '') + '><summary>Fuentes de datos del ERP detectadas (' + Object.keys(m).filter(function (k) { return m[k].n; }).length + ' de ' + Object.keys(m).length + ')</summary>' +
      tabla(['Fuente', 'Ubicación detectada', 'Registros'], Object.keys(SRC_TXT).map(function (k) { return [SRC_TXT[k], m[k].n ? m[k].path : 'No encontrada', m[k].n]; })) +
      '<div class="sub">Si una fuente existe con otro nombre, indique su ruta desde la consola: <code>JAVTEFA_OPERATIVA.mapear({bajas:\'contData.su_coleccion\'})</code>, o registre una función lectora con <code>JAVTEFA_OPERATIVA.fuente(\'kardex\', function(cli){ return [...]; })</code> (puede devolver una Promesa). Las pruebas cuya fuente no se encuentra se muestran como «Sin datos»: no equivalen a «sin anomalías».</div></details>';
  }
  function paramsHtml() {
    var p = ST.params;
    function ni(k, v, st) { return '<input class="jop-in n" type="number" min="0" step="' + (st || 'any') + '" value="' + esc(v) + '" data-a="par" data-p="' + k + '">'; }
    return '<div class="jop-bar"><label>Fecha de corte <input class="jop-in" type="date" value="' + esc(p.corte) + '" data-a="par" data-p="corte"></label><label>Plazo máx. de depósito (días) ' + ni('diasDeposito', p.diasDeposito, 1) + '</label>' +
      '<label title="0 = usar el umbral de trivialidad de la materialidad">Umbral de bajas USD ' + ni('umbralBaja', p.umbralBaja) + '</label><label>Tolerancia de arqueo USD ' + ni('tol', p.tol, '0.01') + '</label><label>z de merma ' + ni('zMerma', p.zMerma, '0.1') + '</label><label>Tolerancia de costo % ' + ni('tolCosto', p.tolCosto, 1) + '</label>' +
      '<label><input type="checkbox" data-a="par" data-p="auto"' + (p.auto ? ' checked' : '') + '> Enviar anomalías a Hallazgos automáticamente</label><button type="button" class="jop-btn sec" data-a="run">Actualizar análisis</button></div>';
  }
  function filaHtml(code, f, rec) {
    var mk = rec.mk[f.key] || [], key = esc(f.key);
    return '<tr class="jop-r ' + f.sev + '"><td>' + esc(f.test) + '</td><td><b>' + esc(f.ref) + '</b><div>' + esc(f.desc) + '</div>' + (f.det ? '<div class="sub" style="margin:2px 0 0">' + esc(f.det) + '</div>' : '') + (mk.indexOf('Ⓗ') >= 0 ? hChip('OPE|' + code + '|' + f.key) : '') + '</td>' +
      '<td style="text-align:right;white-space:nowrap">' + (f.monto ? money(f.monto) : '—') + '</td><td><span class="jop-b ' + f.sev + '">' + esc(SEV[f.sev]) + '</span></td>' +
      '<td>' + MARCAS.map(function (m) { return '<button type="button" class="jop-mk' + (mk.indexOf(m[0]) >= 0 ? ' on' : '') + '" title="' + esc(m[1]) + '" data-a="mk" data-c="' + code + '" data-k="' + key + '" data-m="' + m[0] + '">' + m[0] + '</button>'; }).join('') + '</td>' +
      '<td><input class="jop-in w" value="' + esc(rec.nt[f.key] || '') + '" placeholder="Nota técnica…" data-a="nt" data-c="' + code + '" data-k="' + key + '"></td></tr>';
  }
  function cedulaHtml(code) {
    var Rz = RES.C[code], rec = getRec(code), all = filasDe(code), P = Rz.pruebas;
    all.sort(function (a, b) { return SEVN[b.sev] - SEVN[a.sev] || b.monto - a.monto; });
    var ejec = P.filter(function (t) { return t.estado === 'ok' || t.estado === 'parcial'; }).length, sinD = P.filter(function (t) { return t.estado === 'sin_datos'; }).length;
    var expo = r2(P.reduce(function (a, t) { return a + (t.expo ? t.monto : 0); }, 0)), nH = all.filter(function (f) { return (rec.mk[f.key] || []).indexOf('Ⓗ') >= 0; }).length;
    var enviados = P.filter(function (t) { return ST.hall['OPE|' + code + '|' + t.id]; }).length;
    var h = '<h3>' + esc(CEDS[code].nombre) + '</h3><div class="sub">' + esc(CEDS[code].nia) + ' · Corte ' + esc(ST.params.corte) + ' · Datos leídos ' + esc(sello(RES.fecha)) + '</div>' +
      '<div class="jaud-kpis">' + kp('Pruebas ejecutadas', ejec + ' de ' + P.length) + kp('Pruebas sin datos', sinD) + kp('Casos detectados', all.length) + kp('Monto expuesto (pruebas monetarias)', money(expo)) + kp('Filas marcadas Ⓗ', nH) + kp('Sugerencias en Hallazgos', enviados) + '</div>';
    if (sinD) h += '<div class="jop-al alto">⚠ ' + sinD + ' prueba(s) no pudieron ejecutarse por falta de datos en el ERP. «Sin datos» no significa «sin anomalías»: revise las fuentes detectadas o el alcance del encargo.</div>';
    h += '<h3>Procedimientos analíticos</h3><div class="jop-tw"><table><tr><th>Prueba</th><th>Procedimiento</th><th>NIA</th><th>Evaluados</th><th>Casos</th><th>Monto</th><th>Estado</th><th>Hallazgo (NIA 265)</th></tr>' +
      P.map(function (t) { return '<tr><td><b>' + esc(t.id) + '</b></td><td>' + esc(t.nombre) + '<div class="sub" style="margin:2px 0 0">' + esc(t.fuente) + (t.nota ? ' · ' + esc(t.nota) : '') + '</div></td><td>' + esc(t.nia) + '</td><td>' + t.evaluados + '</td><td>' + t.casos + '</td><td style="text-align:right">' + (t.monto ? money(t.monto) : '—') + '</td><td><span class="jop-b ' + t.estado + '">' + esc(ESTT[t.estado]) + '</span></td><td>' + (hChip('OPE|' + code + '|' + t.id) || '<span class="sub">—</span>') + '</td></tr>'; }).join('') + '</table></div>';
    Rz.extras.forEach(function (x) { h += '<h3>' + esc(x.titulo) + '</h3>' + tabla(x.cols, x.rows); });
    h += '<h3>Anomalías detectadas · marcas y notas técnicas</h3><div class="sub">Marcas: ' + MARCAS.map(function (m) { return '<b>' + m[0] + '</b> ' + esc(m[1]); }).join(' · ') + '. Marcar una fila con Ⓗ crea además un hallazgo individual.</div>';
    h += all.length ? '<div class="jop-tw"><table><tr><th>Prueba</th><th>Caso</th><th>Monto</th><th>Severidad</th><th>Marcas</th><th>Nota técnica</th></tr>' + all.slice(0, CFG.maxVista).map(function (f) { return filaHtml(code, f, rec); }).join('') + '</table></div>' + (all.length > CFG.maxVista ? '<div class="sub">Se muestran los ' + CFG.maxVista + ' casos de mayor severidad y monto de ' + all.length + '. El CSV contiene todos.</div>' : '') : '<div class="sub">No se detectaron anomalías en las pruebas que pudieron ejecutarse.</div>';
    h += '<h3>Notas técnicas y conclusión de la cédula</h3><div class="jop-g"><div><label>Notas técnicas (alcance, procedimientos adicionales, explicaciones de la administración)</label><textarea class="jop-ta" data-a="cf" data-c="' + code + '" data-f="notas">' + esc(rec.notas) + '</textarea></div>' +
      '<div><label>Conclusión del auditor</label><textarea class="jop-ta" data-a="cf" data-c="' + code + '" data-f="conclusion">' + esc(rec.conclusion) + '</textarea></div>' +
      '<div><label>Preparó</label><input class="jop-in w" data-a="cf" data-c="' + code + '" data-f="preparo" value="' + esc(rec.preparo) + '" placeholder="' + esc(usuario()) + '"><label style="margin-top:6px">Revisó</label><input class="jop-in w" data-a="cf" data-c="' + code + '" data-f="revisor" value="' + esc(rec.revisor) + '"></div></div>';
    h += '<div class="jop-bar"><button type="button" class="jop-btn" data-a="send" data-c="' + code + '">Enviar anomalías a Hallazgos NIA 265</button><button type="button" class="jop-btn" data-a="seal" data-c="' + code + '">Sellar cédula (SHA-256)</button><button type="button" class="jop-btn sec" data-a="csv" data-c="' + code + '">Exportar CSV</button>' +
      '<button type="button" class="jop-btn sec" data-a="hall">Abrir Hallazgos NIA 265</button></div>';
    var L = ST.seals[code] || [];
    h += '<h3>Sellos inmutables de la cédula</h3>' + (L.length ? '<div class="jop-tw"><table><tr><th>Sello</th><th>Preparó</th><th>Resumen</th><th>SHA-256</th><th>Encadenado a</th><th></th></tr>' + L.map(function (x) {
      var v = UI.ver[x.id] ? (UI.ver[x.id] === 'ok' ? ' <span class="jop-b ok">Íntegro</span>' : ' <span class="jop-b alta">ALTERADO</span>') : '';
      return '<tr><td>' + esc(x.sello) + '</td><td>' + esc(x.usuario || '—') + '</td><td>' + x.resumen.casos + ' caso(s) · ' + money(x.resumen.monto) + ' · ' + x.resumen.marcadas + ' fila(s) con marcas</td><td class="jop-h">' + esc(x.hash) + '</td><td class="jop-h">' + esc(x.hashPrevio ? x.hashPrevio.slice(0, 16) + '…' : 'Génesis') + '</td><td><button type="button" class="jop-btn sec mini" data-a="ver" data-c="' + code + '" data-id="' + esc(x.id) + '">Verificar</button>' + v + '</td></tr>';
    }).join('') + '</table></div>' : '<div class="sub">Aún no hay sellos. «Sellar cédula» congela las pruebas, las filas con marcas y notas, los parámetros y una huella SHA-256 de los datos analizados, encadenada al sello anterior.</div>');
    return h;
  }
  function pintar() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jop') !== '1') return;
    var S = ctx(), y = window.scrollY;
    if (!S) { body.innerHTML = '<div class="jaud-warn">Seleccione un cliente y espere a que el encargo termine de cargarse.</div>'; return; }
    if (ERR) { body.innerHTML = '<div class="jaud-warn">' + esc(ERR) + '</div>'; bind(body); return; }
    if (!RES || !ST || ST.encId !== S.encId) { body.innerHTML = '<div class="sub">Analizando los datos del ERP…</div>'; return; }
    var tabs = Object.keys(CEDS).map(function (c) { var n = RES.C[c].pruebas.reduce(function (a, t) { return a + t.casos; }, 0); return '<button type="button" class="' + (UI.sub === c ? 'on' : '') + '" data-a="sub" data-c="' + c + '">' + esc(CEDS[c].corto) + ' (' + n + ')</button>'; }).join('');
    body.innerHTML = '<div class="jaud-warn">Cédulas analíticas O-1, O-2 y O-3 sobre los datos reales del ERP. Los resultados son <b>indicios</b> para el juicio del auditor: confirme cada caso con evidencia antes de concluir. Las anomalías se envían como sugerencias a «4. Hallazgos NIA 265» (sin duplicarse al reejecutar) y no modifican los datos del ERP.' +
      (window.JAVTEFA_HALLAZGOS ? '' : ' <b>No está cargado auditoria-hallazgos.js: el envío a Hallazgos está deshabilitado.</b>') + '</div>' + paramsHtml() + fuentesHtml() + '<div class="jop-sub">' + tabs + '</div>' + cedulaHtml(UI.sub);
    bind(body); window.scrollTo(0, y);
  }
  function bind(body) {
    if (body.__jop) return; body.__jop = 1;
    body.addEventListener('toggle', function (e) { if (e.target && e.target.classList && e.target.classList.contains('jop-det')) UI.fuentesOpen = e.target.open; }, true);
    body.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b || !body.contains(b)) return;
      var a = b.getAttribute('data-a'), c = b.getAttribute('data-c');
      if (a === 'sub') { UI.sub = c; pintar(); }
      else if (a === 'run') runP(correr({ avisar: true }).then(pintar));
      else if (a === 'mk') runP(toggleMarca(c, b.getAttribute('data-k'), b.getAttribute('data-m')));
      else if (a === 'send') runP(enviarCedula(c, { grupos: true, filas: true, avisar: true }).then(pintar));
      else if (a === 'seal') runP(sellar(c)); else if (a === 'csv') exportarCsv(c); else if (a === 'ver') runP(verificarSello(c, b.getAttribute('data-id')));
      else if (a === 'hall') { if (window.JAVTEFA_HALLAZGOS) window.JAVTEFA_HALLAZGOS.abrir(); else say('auditoria-hallazgos.js no está cargado.', true); }
    });
    body.addEventListener('change', function (e) {
      var t = e.target, a = t.getAttribute && t.getAttribute('data-a'); if (!a) return;
      if (a === 'par') runP(setParam(t.getAttribute('data-p'), t.type === 'checkbox' ? t.checked : t.value));
      else if (a === 'nt') runP(setNota(t.getAttribute('data-c'), t.getAttribute('data-k'), t.value));
      else if (a === 'cf') runP(setCampoCed(t.getAttribute('data-c'), t.getAttribute('data-f'), t.value));
    });
  }

  /* ===================== PESTAÑA 6 · ENGANCHE EN EL MÓDULO BASE ===================== */
  function activar(sec, btn) {
    sec.querySelectorAll('.jaud-tab').forEach(function (b) { b.classList.remove('on'); });
    btn.classList.add('on');
    var old = document.getElementById('jaud-body'); if (!old) return;
    var nb = document.createElement('div'); nb.id = 'jaud-body'; nb.setAttribute('data-jop', '1'); nb.innerHTML = '<div class="sub">Analizando los datos del ERP…</div>';
    old.parentNode.replaceChild(nb, old);   /* cuerpo nuevo: sin atributos ni oyentes de otras pestañas */
    runP(correr({}).then(pintar));
  }
  function aplicarDom() {
    var sec = document.getElementById(CFG.secCliente); if (!sec) return;
    var tabs = sec.querySelector('.jaud-tabs'); if (!tabs || tabs.querySelector('.jaud-tab[data-tab="' + CFG.tabIdx + '"]')) return;
    var b = document.createElement('button'); b.className = 'jaud-tab'; b.setAttribute('data-tab', String(CFG.tabIdx)); b.textContent = CFG.tabLabel;
    b.addEventListener('click', function (e) { e.stopPropagation(); activar(sec, b); });
    tabs.appendChild(b);
  }
  function poll() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jop') !== '1' || corriendo) return;
    var a = document.activeElement; if (a && body.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var S = ctx(); if (!S) return;
    if (!ST || ST.encId !== S.encId || !RES) return runP(correr({}).then(pintar));
    var cli = getCliente(S); if (cli && sigFuentes(cli, S) !== lastSig) runP(correr({}).then(pintar));
  }

  /* ===================== API / INICIO ===================== */
  var api = {
    version: '1.0',
    abrir: function () {
      if (window.JAVTEFA_AUDITORIA) window.JAVTEFA_AUDITORIA.abrirCliente();
      setTimeout(function () { var b = document.querySelector('#' + CFG.secCliente + ' .jaud-tab[data-tab="' + CFG.tabIdx + '"]'); if (b) b.click(); }, 500);
    },
    ejecutar: function () { return correr({ avisar: false }); },
    resultados: function () { return RES ? JSON.parse(JSON.stringify({ fecha: RES.fecha, cedulas: RES.C, fuentes: RES.D.meta })) : null; },
    resumen: function () {
      if (!RES) return null; var o = { fecha: RES.fecha, cedulas: {} };
      Object.keys(RES.C).forEach(function (c) { var P = RES.C[c].pruebas; o.cedulas[c] = { casos: P.reduce(function (a, t) { return a + t.casos; }, 0), sinDatos: P.filter(function (t) { return t.estado === 'sin_datos'; }).length, monto: r2(P.reduce(function (a, t) { return a + (t.expo ? t.monto : 0); }, 0)) }; });
      return o;
    },
    enviarHallazgos: function (code) { return enviarCedula(code, { grupos: true, filas: true, avisar: false }); },
    sellar: function (code) { return sellar(code); },
    fuente: function (nombre, fn) { if (!SRC[nombre]) throw new Error('Fuente desconocida: ' + nombre + '. Válidas: ' + Object.keys(SRC).join(', ')); if (typeof fn === 'function') PROV[nombre] = fn; else delete PROV[nombre]; },
    mapear: function (m) { Object.keys(m || {}).forEach(function (k) { if (SRC[k]) { if (m[k]) MAPA[k] = m[k]; else delete MAPA[k]; } }); try { localStorage.setItem(CFG.mapKey, JSON.stringify(MAPA)); } catch (e) {} return Object.assign({}, MAPA); },
    __t: { reunir: reunir, analizarDatos: analizarDatos, signed: signed, fd: fd, fNorm: fNorm, sevMonto: sevMonto, stable: stable, sha256: sha256 }
  };
  window.JAVTEFA_OPERATIVA = api;

  var obsPend = 0;
  function init() {
    injectCss();
    openAud().then(function () {
      setInterval(function () { try { poll(); } catch (e) { console.error('[Operativa]', e); } }, CFG.pollMs);
      window.addEventListener('jv:auditoria-hallazgos', function () { var b = document.getElementById('jaud-body'); if (b && b.getAttribute('data-jop') === '1' && ST) runP(refrescarHall().then(pintar)); });
      new MutationObserver(function () {
        if (obsPend) return;
        obsPend = requestAnimationFrame(function () { obsPend = 0; try { aplicarDom(); } catch (e) { console.error('[Operativa]', e); } });
      }).observe(document.body, { childList: true, subtree: true });
      aplicarDom();
    }).catch(function (e) { console.error('[Operativa] no se pudo iniciar IndexedDB', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
