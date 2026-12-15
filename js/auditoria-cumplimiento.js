/* JAVTEFA ERP · Auditoría Integral · Entrega 3
   Pestaña «3. Cumplimiento 2026»: matriz normativa Ecuador 2026, controles automáticos y manuales,
   responsables, evidencias con hash SHA-256 (NIA 230 / 250 / 500) y cruce con los riesgos R01–R08 (NIA 315).
   Cargar DESPUÉS de auditoria-integral.js y auditoria-cedulas.js.
   Persistencia: store 'cumplimiento' (tipo control | norma | evidencia) y 'snapshots' (tipo cumplimiento) de javtefa_auditoria.
   No modifica los registros de las Entregas 1 y 2. */
(function () {
  'use strict';
  if (window.__JCUM_LOADED__) return;
  window.__JCUM_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = { dbName: 'javtefa_auditoria', dbVersion: 1, secCliente: 'sec-cAuditoria', pollMs: 2500, maxBlob: 10 * 1024 * 1024, anioNorma: 2026 };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var ESTADOS = [['pendiente', 'Pendiente'], ['cumple', 'Cumple'], ['observacion', 'Con observación'], ['incumple', 'Incumple'], ['na', 'No aplica']];
  var ROLES = ['Socio de auditoría', 'Gerente de auditoría', 'Auditor sénior', 'Auditor asistente', 'Contador del cliente', 'Representante legal (cliente)', 'Oficial de cumplimiento (cliente)'];
  var AREAS = ['Tributario', 'Societario y contable', 'Laboral y seguridad social', 'Prevención de lavado de activos', 'Protección de datos', 'Marco de auditoría'];

  /* ===================== MATRIZ NORMATIVA ECUADOR 2026 =====================
     Referencias a nivel de instrumento. Las cifras variables (tarifas, umbrales, plazos, SBU) NO se fijan aquí:
     cada norma lleva el campo «confirmar» y una casilla de verificación de vigencia con fuente y fecha. */
  var NORMAS = [
    { id: 'N01', area: 'Tributario', titulo: 'Comprobantes de venta, retención y documentos complementarios electrónicos', ref: 'Reglamento de Comprobantes de Venta, Retención y Documentos Complementarios (RCVRDC); fichas técnicas y esquemas XSD del SRI', req: 'Emisión, autorización, clave de acceso de 49 dígitos, RIDE y conservación de los comprobantes electrónicos.', confirmar: 'Versión vigente de la ficha técnica y de los esquemas XSD.' },
    { id: 'N02', area: 'Tributario', titulo: 'Deberes formales y conservación de documentos', ref: 'Código Tributario (deberes formales; prescripción); RCVRDC (conservación)', req: 'Llevar y conservar contabilidad, comprobantes y respaldos durante los plazos legales.', confirmar: 'Plazo de conservación aplicable y plazos de prescripción.' },
    { id: 'N03', area: 'Tributario', titulo: 'Impuesto al Valor Agregado (IVA) y Formulario 104', ref: 'Ley de Régimen Tributario Interno (LRTI) y su Reglamento — IVA; resoluciones SRI', req: 'Facturación con la tarifa correcta, crédito tributario, liquidación y declaración periódica del IVA.', confirmar: 'Tarifa general vigente en 2026, bienes y servicios con tarifa 0 %, periodicidad (mensual / semestral).' },
    { id: 'N04', area: 'Tributario', titulo: 'Retenciones en la fuente del Impuesto a la Renta (Formulario 103)', ref: 'LRTI y Reglamento — retenciones; resoluciones SRI de porcentajes', req: 'Retener, emitir comprobante de retención, declarar y pagar dentro del plazo.', confirmar: 'Tabla de porcentajes de retención vigente en 2026.' },
    { id: 'N05', area: 'Tributario', titulo: 'Retenciones de IVA y agentes de retención', ref: 'LRTI y Reglamento — retención de IVA; resoluciones SRI de agentes de retención', req: 'Aplicar los porcentajes de retención de IVA según la calidad del contribuyente y el bien o servicio.', confirmar: 'Porcentajes y calificación de agentes de retención vigentes.' },
    { id: 'N06', area: 'Tributario', titulo: 'Bancarización de operaciones', ref: 'LRTI y Reglamento — uso del sistema financiero para costos, gastos y crédito tributario', req: 'Las operaciones sobre el umbral deben pagarse por el sistema financiero para ser deducibles y dar derecho a crédito tributario.', confirmar: 'Umbral vigente en 2026 (el módulo usa el umbral parametrizado en la cédula T-5).' },
    { id: 'N07', area: 'Tributario', titulo: 'Gastos deducibles y sustento', ref: 'LRTI Art. 10 y Reglamento; RCVRDC', req: 'Gasto causado en el ejercicio, relacionado con la generación de renta y sustentado en comprobante válido.', confirmar: 'Límites y topes de deducibilidad vigentes en 2026.' },
    { id: 'N08', area: 'Tributario', titulo: 'Anexos y declaraciones informativas', ref: 'Resoluciones del SRI: ATS, RDEP, anexo de partes relacionadas y demás anexos', req: 'Presentar los anexos en los plazos fijados y que concilien con los formularios 103/104 y la contabilidad.', confirmar: 'Calendario 2026 de anexos y sus umbrales de obligatoriedad.' },
    { id: 'N09', area: 'Tributario', titulo: 'Impuesto a la Renta de sociedades (Formulario 101), anticipo e ICT', ref: 'LRTI y Reglamento; resoluciones SRI (Informe de Cumplimiento Tributario)', req: 'Declarar y pagar el impuesto y el anticipo; presentar el Informe de Cumplimiento Tributario cuando corresponda.', confirmar: 'Plazos por noveno dígito del RUC, tarifa, anticipo y sujetos obligados al ICT.' },
    { id: 'N10', area: 'Tributario', titulo: 'Notas de crédito y de débito', ref: 'RCVRDC — documentos complementarios', req: 'Emitir sobre un comprobante existente, con motivo válido, y ajustar IVA y base en el período correspondiente.', confirmar: 'Condiciones y plazos para ajustes de IVA por notas de crédito.' },
    { id: 'N11', area: 'Societario y contable', titulo: 'Presentación de información a la Superintendencia de Compañías', ref: 'Ley de Compañías; resoluciones de la Superintendencia de Compañías, Valores y Seguros (SCVS)', req: 'Presentar estados financieros anuales, informes y, cuando corresponda, el informe de auditoría externa.', confirmar: 'Umbral de activos para auditoría externa obligatoria y plazos de presentación 2026.' },
    { id: 'N12', area: 'Societario y contable', titulo: 'Marco contable aplicable (NIIF completas / NIIF para PYMES)', ref: 'Resoluciones de la SCVS sobre adopción de NIIF', req: 'Registros contables íntegros, cuadrados y con corte correcto; estados financieros bajo el marco aplicable.', confirmar: 'Marco aplicable al cliente según su clasificación.' },
    { id: 'N13', area: 'Laboral y seguridad social', titulo: 'Obligaciones laborales y del IESS', ref: 'Código del Trabajo; Ley de Seguridad Social; normativa del IESS y del Ministerio del Trabajo', req: 'Afiliación y aportes, décimos, participación de trabajadores en utilidades y registros laborales.', confirmar: 'Salario básico unificado 2026 y porcentajes de aporte vigentes.' },
    { id: 'N14', area: 'Prevención de lavado de activos', titulo: 'Prevención de lavado de activos y financiamiento de delitos', ref: 'Ley Orgánica de Prevención, Detección y Erradicación del Delito de Lavado de Activos y del Financiamiento de Delitos; normativa de la UAFE', req: 'Si el cliente es sujeto obligado: debida diligencia, oficial de cumplimiento y reportes a la UAFE.', confirmar: 'Si el cliente es sujeto obligado y la periodicidad de reportes.' },
    { id: 'N15', area: 'Prevención de lavado de activos', titulo: 'Beneficiarios finales', ref: 'Normativa del SRI y de la SCVS sobre beneficiario final', req: 'Identificar y reportar a los beneficiarios finales y mantener actualizada la información.', confirmar: 'Formato, plazos y sujetos obligados vigentes.' },
    { id: 'N16', area: 'Protección de datos', titulo: 'Protección de datos personales', ref: 'Ley Orgánica de Protección de Datos Personales (LOPDP) y su Reglamento', req: 'Base legal del tratamiento, medidas de seguridad, registro de actividades y atención de derechos de los titulares.', confirmar: 'Normativa secundaria y plazos de adecuación aplicables.' },
    { id: 'N17', area: 'Marco de auditoría', titulo: 'Consideración de leyes y reglamentos, y documentación de auditoría', ref: 'NIA 250, NIA 240, NIA 230, NIA 550, NIA 315', req: 'Evaluar incumplimientos de leyes, documentar el trabajo y comunicar los hallazgos a quienes corresponda.', confirmar: 'Versión de las NIA adoptada en Ecuador.' }
  ];

  function K(id, norma, texto, o) {
    o = o || {};
    return { id: id, norma: norma, texto: texto, auto: o.auto || null, riesgos: o.riesgos || [], cedula: o.cedula || '', resp: o.resp || 'Auditor sénior', frec: o.frec || 'Anual', evid: o.evid || '', crit: o.crit || 'media' };
  }
  var CONTROLES = [
    K('CE-01', 'N01', 'Comprobantes leídos con clave de acceso válida (módulo 11) y sin duplicados.', { auto: { k: 'risk', ids: ['R05'], sri: 1 }, riesgos: ['R05'], cedula: 'T-7', evid: 'Cédula T-7 aprobada.', crit: 'alta' }),
    K('CE-02', 'N01', 'Muestra de comprobantes cotejada con la consulta de autorización en línea del SRI.', { riesgos: ['R05'], cedula: 'T-7', resp: 'Auditor asistente', evid: 'Reporte o captura de la consulta, con fecha y hora.' }),
    K('CE-03', 'N10', 'Notas de crédito y de débito con documento modificado verificado y motivo válido.', { cedula: 'T-6', resp: 'Auditor asistente', evid: 'Cédula T-6 con marcas y documentos sustento.' }),
    K('DF-01', 'N02', 'Archivo documental con manifiesto de integridad SHA-256 de los comprobantes.', { auto: { k: 'manifest' }, cedula: 'T-7', frec: 'Continua', evid: 'MANIFIESTO_INTEGRIDAD.json de la carpeta SRI.' }),
    K('DF-02', 'N02', 'Respaldo y conservación de la contabilidad y de los comprobantes por el plazo legal.', { resp: 'Contador del cliente', evid: 'Política de respaldo y evidencia de copias.' }),
    K('IV-01', 'N03', 'Base imponible y débito de IVA por mes concilian con el Formulario 104 presentado.', { cedula: 'T-3', riesgos: ['R08'], resp: 'Auditor sénior', frec: 'Mensual', evid: 'Formularios 104 y cédula T-3 conciliada.', crit: 'alta' }),
    K('IV-02', 'N03', 'Declaraciones de IVA presentadas y pagadas en plazo en los 12 meses del ejercicio.', { cedula: 'T-3', resp: 'Auditor asistente', frec: 'Mensual', evid: 'Comprobantes de presentación y de pago.' }),
    K('IV-03', 'N03', 'Crédito tributario y factor de proporcionalidad calculados correctamente.', { cedula: 'T-3', resp: 'Auditor sénior', evid: 'Papel de trabajo del cálculo.' }),
    K('RT-01', 'N04', 'Compras sujetas a retención con comprobante de retención registrado.', { auto: { k: 'risk', ids: ['R02'] }, riesgos: ['R02'], cedula: 'T-4', frec: 'Mensual', evid: 'Cédula T-4 aprobada.', crit: 'alta' }),
    K('RT-02', 'N04', 'Formularios 103 presentados y conciliados con las retenciones registradas.', { cedula: 'T-4', riesgos: ['R02'], resp: 'Auditor sénior', frec: 'Mensual', evid: 'Formularios 103 y conciliación.' }),
    K('RT-03', 'N05', 'Porcentajes de retención de IVA aplicados según la calidad del proveedor.', { cedula: 'T-4', riesgos: ['R02'], resp: 'Auditor asistente', evid: 'Muestra de retenciones recalculadas.' }),
    K('BA-01', 'N06', 'Operaciones sobre el umbral sin pago en efectivo (formaPago 01).', { auto: { k: 'risk', ids: ['R03'] }, riesgos: ['R03'], cedula: 'T-5', frec: 'Continua', evid: 'Cédula T-5 aprobada.', crit: 'alta' }),
    K('BA-02', 'N06', 'Soporte bancario de las operaciones sobre el umbral obtenido y cotejado.', { riesgos: ['R03'], cedula: 'T-5', resp: 'Auditor asistente', evid: 'Estados de cuenta o transferencias.', crit: 'alta' }),
    K('DE-01', 'N07', 'Compras y gastos sustentados con comprobante válido a nombre del contribuyente.', { cedula: 'T-2', resp: 'Auditor asistente', frec: 'Continua', evid: 'Cédula T-2 y muestra de comprobantes.' }),
    K('DE-02', 'N07', 'Conciliación tributaria: gastos no deducibles identificados y tratados.', { cedula: 'T-2', resp: 'Auditor sénior', evid: 'Conciliación tributaria del Formulario 101.' }),
    K('AN-01', 'N08', 'ATS presentado cada período y conciliado con los formularios 103/104.', { cedula: 'T-3', resp: 'Auditor asistente', frec: 'Mensual', evid: 'Acuses del ATS y conciliación.' }),
    K('AN-02', 'N08', 'RDEP, partes relacionadas y demás anexos del ejercicio presentados.', { resp: 'Auditor asistente', evid: 'Acuses de presentación.' }),
    K('IR-01', 'N09', 'Formulario 101 y anticipo del Impuesto a la Renta presentados y pagados en plazo.', { resp: 'Auditor sénior', evid: 'Formulario 101 y comprobantes de pago.', crit: 'alta' }),
    K('IR-02', 'N09', 'Informe de Cumplimiento Tributario presentado cuando corresponde.', { resp: 'Gerente de auditoría', evid: 'Acuse de presentación del ICT.' }),
    K('SC-01', 'N11', 'Estados financieros anuales presentados a la SCVS en plazo.', { resp: 'Contador del cliente', evid: 'Acuse de la SCVS.' }),
    K('SC-02', 'N11', 'Informe de auditoría externa presentado cuando se superan los umbrales.', { resp: 'Socio de auditoría', evid: 'Acuse de la SCVS.' }),
    K('CO-01', 'N12', 'Asientos contables cuadrados (debe = haber).', { auto: { k: 'risk', ids: ['R04'] }, riesgos: ['R04'], cedula: 'D-1', frec: 'Continua', evid: 'Reporte de asientos del ERP.', crit: 'alta' }),
    K('CO-02', 'N12', 'Libro diario y mayor completos del período disponibles.', { auto: { k: 'risk', ids: ['R01'] }, riesgos: ['R01'], cedula: 'D-1', evid: 'Libro diario y mayor.', crit: 'alta' }),
    K('CO-03', 'N12', 'Corte correcto: asientos dentro del ejercicio auditado.', { auto: { k: 'risk', ids: ['R07'] }, riesgos: ['R07'], cedula: 'C-1', evid: 'Cédula C-1 aprobada.' }),
    K('CO-04', 'N12', 'Ventas del SRI/ERP concilian con los ingresos contables.', { auto: { k: 'risk', ids: ['R08'] }, riesgos: ['R08'], cedula: 'T-1', evid: 'Cédula T-1 aprobada.', crit: 'alta' }),
    K('CO-05', 'N12', 'Materialidad calculable con datos reales (NIA 320).', { auto: { k: 'mat' }, cedula: 'D-1', evid: 'Cédula D-1 y totales SRI + ERP.' }),
    K('LB-01', 'N13', 'Planillas del IESS, décimos y aportes al día.', { resp: 'Contador del cliente', frec: 'Mensual', evid: 'Planillas y comprobantes de pago.' }),
    K('LB-02', 'N13', 'Participación de trabajadores en utilidades calculada y pagada.', { resp: 'Auditor asistente', evid: 'Cálculo y pago.' }),
    K('UA-01', 'N14', 'Determinación de si el cliente es sujeto obligado ante la UAFE.', { resp: 'Gerente de auditoría', evid: 'Memorando con el análisis y su soporte.' }),
    K('UA-02', 'N14', 'Si es sujeto obligado: debida diligencia, oficial de cumplimiento y reportes a la UAFE.', { resp: 'Oficial de cumplimiento (cliente)', frec: 'Mensual', evid: 'Manual de prevención y acuses de reportes.', crit: 'alta' }),
    K('UA-03', 'N14', 'Concentración de ingresos en un cliente: confirmación y debida diligencia.', { auto: { k: 'risk', ids: ['R06'] }, riesgos: ['R06'], cedula: 'T-1', evid: 'Confirmación de saldos u operaciones.' }),
    K('BF-01', 'N15', 'Beneficiarios finales identificados y reportados.', { resp: 'Representante legal (cliente)', evid: 'Constancia de reporte.' }),
    K('DP-01', 'N16', 'Tratamiento de datos personales con base legal, medidas de seguridad y registro de actividades.', { resp: 'Gerente de auditoría', evid: 'Política de protección de datos y registro de actividades.' }),
    K('AU-01', 'N17', 'Indagación a la administración sobre incumplimientos y carta de representación (NIA 250).', { resp: 'Gerente de auditoría', evid: 'Carta de representación firmada.', crit: 'alta' }),
    K('AU-02', 'N17', 'Papeles de trabajo T-1…D-1 revisados y aprobados con instantánea SHA-256 (NIA 230).', { auto: { k: 'cedulas' }, resp: 'Gerente de auditoría', frec: 'Continua', evid: 'Instantáneas de las cédulas aprobadas.', crit: 'alta' }),
    K('AU-03', 'N17', 'Incumplimientos comunicados a la administración y al gobierno corporativo (NIA 250 / 265).', { resp: 'Socio de auditoría', evid: 'Carta de control interno o comunicación formal.' })
  ];

  /* ===================== UTILIDADES ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); } catch (e) { return '$' + (n || 0).toFixed(2); } }
  function iso() { return new Date().toISOString(); }
  function sello(f) { return new Date(f).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }) + ' (ECT)'; }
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
    t.textContent = m; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
  }
  function bitac(a, b) { try { if (typeof window.bit === 'function') window.bit(a, b); } catch (e) {} }
  function usuario() {
    var c = [window.currentUser, window.usuario, window.USER, window.sessionUser, window.activeUser];
    for (var i = 0; i < c.length; i++) if (c[i]) { var n = c[i].nombre || c[i].name || c[i].usuario || c[i].user; if (n) return String(n); }
    return '';
  }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function rid() { return Date.now() + '_' + Math.random().toString(36).slice(2, 6); }
  function normaDe(id) { return NORMAS.filter(function (n) { return n.id === id; })[0]; }
  function ctrlDe(id) { return CONTROLES.filter(function (c) { return c.id === id; })[0]; }
  function estTxt(e) { var f = ESTADOS.filter(function (x) { return x[0] === e; })[0]; return f ? f[1] : e; }
  function badge(e) { return '<span class="jcu-b ' + esc(e) + '">' + esc(estTxt(e)) + '</span>'; }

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
  function dbPut(s, o) { return dbOp(s, 'readwrite', function (st) { return st.put(o); }); }
  function dbAdd(s, o) { return dbOp(s, 'readwrite', function (st) { return st.add(o); }); } /* add: nunca sobrescribe */
  function dbGet(s, id) { return dbOp(s, 'readonly', function (st) { return st.get(id); }); }
  function dbByIdx(s, i, v) { return dbOp(s, 'readonly', function (st) { return st.index(i).getAll(v); }); }

  /* ===================== CONTEXTO (Entregas 1 y 2) ===================== */
  var CU = null, UI = { fArea: '', fEst: '', det: null, ver: {} }, tokenCarga = 0;

  function ctx() {
    var S = null, ced = {}, sri = null;
    try { S = window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.estado(); } catch (e) {}
    S = S && S.enc ? S : null;
    try {
      if (window.JAVTEFA_CEDULAS) {
        var all = window.JAVTEFA_CEDULAS.cedulas() || {};
        Object.keys(all).forEach(function (k) { if (S && all[k] && all[k].encId === S.encId) ced[k] = all[k]; });
        sri = window.JAVTEFA_CEDULAS.estado();
      }
    } catch (e) {}
    return { S: S, ced: ced, sri: sri };
  }
  function riesgoDe(x, id) { return x.S && x.S.riesgos ? x.S.riesgos.filter(function (r) { return r.riesgoId === id; })[0] : null; }
  function cedRec(code, x) { return code ? x.ced[code] || null : null; }

  /* ===================== EVALUACIÓN ===================== */
  function res(estado, detalle) { return { estado: estado, detalle: detalle, origen: 'auto' }; }
  function evalAuto(c, x) {
    var a = c.auto; if (!a) return null;
    if (!x.S) return res('pendiente', 'Sin datos del encargo.');
    if (a.k === 'mat') return x.S.mat && !x.S.mat.sinDatos ? res('cumple', 'Materialidad global ' + money(x.S.mat.global) + '.') : res('observacion', 'Materialidad no calculable: faltan ingresos, activos o utilidad.');
    if (a.k === 'manifest') {
      if (!x.sri || x.sri.estado !== 'ok') return res('pendiente', 'Carpeta SRI no leída.');
      var n = (x.sri.manifiestos || []).length;
      return n ? res('cumple', n + ' manifiesto(s) de integridad hallado(s).') : res('observacion', 'La carpeta SRI no contiene MANIFIESTO_INTEGRIDAD.json.');
    }
    if (a.k === 'cedulas') {
      var cods = Object.keys(x.ced);
      if (!cods.length) return res('pendiente', 'Cédulas aún no generadas.');
      var ap = cods.filter(function (k) { return x.ced[k].estado === 'aprobado'; }).length;
      if (ap === cods.length) return res('cumple', ap + ' de ' + cods.length + ' cédulas aprobadas.');
      return ap ? res('observacion', ap + ' de ' + cods.length + ' cédulas aprobadas.') : res('pendiente', 'Ninguna cédula aprobada todavía.');
    }
    if (a.k === 'risk') {
      if (!x.S.riesgos || !x.S.riesgos.length) return res('pendiente', 'Sin datos de riesgos.');
      if (a.sri && (!x.sri || x.sri.estado !== 'ok')) return res('pendiente', 'Carpeta SRI no leída.');
      var act = a.ids.map(function (id) { return riesgoDe(x, id); }).filter(function (r) { return r && r.activo; });
      if (act.length) return res('observacion', act.map(function (r) { return r.riesgoId + ' (' + r.nivel + '): ' + r.evidencia; }).join(' '));
      return res('cumple', 'Sin riesgo activo (' + a.ids.join(', ') + ').');
    }
    return null;
  }
  function evActivas(cid) { return CU ? CU.ev.filter(function (v) { return v.ctrlId === cid && !v.anulada; }) : []; }
  function cedAprobada(c, x) { var r = cedRec(c.cedula, x); return r && r.estado === 'aprobado' && r.hashAprobado ? r : null; }
  function hasEvid(c, x) { return evActivas(c.id).length > 0 || !!cedAprobada(c, x); }
  function efectivo(c, x) {
    var rec = CU && CU.ctrl[c.id], au = evalAuto(c, x);
    if (rec && rec.estadoManual) return { estado: rec.estadoManual, origen: 'manual', detalle: rec.nota || '', auto: au };
    if (au) return au;
    return { estado: 'pendiente', origen: 'manual', detalle: '', auto: null };
  }
  function cobertura(r, x) {
    var cs = CONTROLES.filter(function (c) { return c.riesgos.indexOf(r.riesgoId) >= 0; }), es = cs.map(function (c) { return efectivo(c, x); });
    if (es.some(function (e) { return e.estado === 'incumple'; })) return { t: 'Brecha crítica', cls: 'incumple', cs: cs, es: es };
    if (!r.activo) return { t: 'Sin riesgo activo', cls: 'cumple', cs: cs, es: es };
    var ok = cs.every(function (c, i) { return es[i].estado === 'na' || (es[i].estado === 'cumple' && (es[i].origen === 'auto' || hasEvid(c, x))); });
    return ok ? { t: 'Mitigado con evidencia', cls: 'cumple', cs: cs, es: es } : { t: 'Brecha abierta', cls: 'observacion', cs: cs, es: es };
  }
  function resumen(x) {
    var o = { total: CONTROLES.length, cumple: 0, observacion: 0, incumple: 0, pendiente: 0, na: 0, auto: 0, evid: 0, normasOk: 0, brechas: 0 };
    CONTROLES.forEach(function (c) { var e = efectivo(c, x); o[e.estado]++; if (c.auto) o.auto++; });
    o.evid = CU ? CU.ev.filter(function (v) { return !v.anulada; }).length : 0;
    NORMAS.forEach(function (n) { if (CU && CU.norm[n.id] && CU.norm[n.id].verificada) o.normasOk++; });
    if (x.S && x.S.riesgos) x.S.riesgos.forEach(function (r) { if (r.activo && cobertura(r, x).cls !== 'cumple') o.brechas++; });
    var den = o.total - o.na; o.pct = den ? Math.round(o.cumple / den * 100) : 0;
    return o;
  }

  /* ===================== PERSISTENCIA ===================== */
  async function cargar() {
    var tk = ++tokenCarga, x = ctx();
    if (!x.S) { CU = null; return null; }
    var encId = x.S.encId;
    var list = await dbByIdx('cumplimiento', 'encId', encId).catch(function () { return []; });
    var snaps = await dbByIdx('snapshots', 'encId', encId).catch(function () { return []; });
    if (tk !== tokenCarga) return CU;
    var n = { encId: encId, ruc: x.S.ruc, anio: x.S.anio, cliente: x.S.enc.cliente, ctrl: {}, norm: {}, ev: [], snaps: [] };
    list.forEach(function (r) {
      if (r.tipo === 'control') n.ctrl[r.ctrlId] = r; else if (r.tipo === 'norma') n.norm[r.normaId] = r; else if (r.tipo === 'evidencia') n.ev.push(r);
    });
    n.ev.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    n.snaps = snaps.filter(function (s) { return s.tipo === 'cumplimiento'; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    CU = n; return CU;
  }
  function ctrlRec(c) {
    var r = CU.ctrl[c.id];
    if (!r) { r = { id: CU.encId + '_NC_' + c.id, tipo: 'control', encId: CU.encId, ruc: CU.ruc, anio: CU.anio, ctrlId: c.id, normaId: c.norma, estadoManual: '', nota: '', responsable: c.resp, historial: [] }; CU.ctrl[c.id] = r; }
    return r;
  }
  function guardarCtrl(r) { r.actualizado = iso(); return dbPut('cumplimiento', r); }
  function hist(r, accion, detalle) { r.historial = r.historial || []; r.historial.push({ fecha: iso(), usuario: usuario(), accion: accion, detalle: detalle || '' }); }

  /* ===================== ACCIONES ===================== */
  async function cambiarEstado(cid, val) {
    var c = ctrlDe(cid), x = ctx(), r = ctrlRec(c), prev = r.estadoManual || '';
    if (val === prev) return;
    if (val === 'cumple' && !hasEvid(c, x)) { say('No se puede marcar «Cumple» sin evidencia con hash SHA-256 o cédula aprobada. Adjunte la evidencia primero.', true); return pintar(); }
    if (val === 'cumple' && c.auto && !(r.nota || '').trim()) { say('Registre la justificación en el detalle del control antes de reemplazar el resultado automático.', true); return pintar(); }
    if ((val === 'observacion' || val === 'incumple' || val === 'na') && !(r.nota || '').trim()) { say('Registre la nota (motivo) en el detalle del control antes de asignar este estado.', true); UI.det = cid; return pintar(); }
    r.estadoManual = val; hist(r, 'Estado', (prev || 'auto') + ' → ' + (val || 'auto')); r.evaluadoPor = usuario(); r.fechaEval = iso();
    await guardarCtrl(r); bitac('Auditoría · Cumplimiento', cid + ' · ' + (val || 'automático') + ' · ' + (CU.cliente || '')); pintar(); notificar();
  }
  async function guardarNota(cid, v) {
    var r = ctrlRec(ctrlDe(cid)); if ((r.nota || '') === v) return;
    r.nota = v; hist(r, 'Nota', v.slice(0, 120)); await guardarCtrl(r);
  }
  async function guardarResp(cid, v) {
    var c = ctrlDe(cid), r = ctrlRec(c); if ((r.responsable || c.resp) === v) return;
    r.responsable = v; hist(r, 'Responsable', v); await guardarCtrl(r);
  }
  async function verificarNorma(nid, on) {
    var n = normaDe(nid), id = CU.encId + '_NV_' + nid, r = CU.norm[nid] || { id: id, tipo: 'norma', encId: CU.encId, ruc: CU.ruc, anio: CU.anio, normaId: nid };
    if (on) {
      var f = prompt('Fuente consultada para confirmar la vigencia 2026 de «' + n.titulo + '» (Registro Oficial, resolución SRI/SCVS, boletín…):', r.fuente || '');
      if (!f || !f.trim()) { say('La verificación requiere indicar la fuente consultada.', true); return pintar(); }
      r.verificada = true; r.fuente = f.trim(); r.por = usuario(); r.fecha = iso();
    } else { r.verificada = false; r.fecha = iso(); }
    CU.norm[nid] = r; await dbPut('cumplimiento', r); bitac('Auditoría · Norma ' + (on ? 'verificada' : 'desmarcada'), nid + ' · ' + (CU.cliente || '')); pintar();
  }
  function elegir(multi) {
    return new Promise(function (resolve) {
      var i = document.createElement('input'); i.type = 'file'; i.multiple = !!multi; i.style.display = 'none';
      i.onchange = function () { resolve(Array.from(i.files || [])); i.remove(); };
      i.addEventListener('cancel', function () { resolve([]); i.remove(); });
      document.body.appendChild(i); i.click();
    });
  }
  async function agregarArchivos(cid) {
    var files = await elegir(true); if (!files.length) return;
    var desc = prompt('Descripción breve de la evidencia (opcional):', '') || '', n = 0, dup = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i], buf = new Uint8Array(await f.arrayBuffer()), h = await sha256(buf);
      if (evActivas(cid).some(function (v) { return v.sha256 === h; })) { dup++; continue; }
      var fecha = iso(), ev = { id: CU.encId + '_EV_' + cid + '_' + rid(), tipo: 'evidencia', clase: 'archivo', encId: CU.encId, ruc: CU.ruc, anio: CU.anio, ctrlId: cid, nombre: f.name, descripcion: desc, mime: f.type || '', tamano: f.size, sha256: h, fecha: fecha, sello: sello(fecha), usuario: usuario(), blob: f.size <= CFG.maxBlob ? new Blob([buf], { type: f.type || 'application/octet-stream' }) : null, sinCopia: f.size > CFG.maxBlob, anulada: false };
      await dbAdd('cumplimiento', ev); CU.ev.unshift(ev); n++;
      bitac('Auditoría · Evidencia', cid + ' · ' + f.name + ' · ' + h.slice(0, 16));
    }
    say(n ? n + ' evidencia(s) registrada(s) con SHA-256.' + (dup ? ' ' + dup + ' duplicada(s) omitida(s).' : '') : 'Las evidencias ya estaban registradas en este control.', !n);
    pintar(); notificar();
  }
  async function agregarReferencia(cid) {
    var t = prompt('Referencia o nota de evidencia (por ejemplo: n.º de acuse, enlace, ubicación física del documento):', ''); if (!t || !t.trim()) return;
    var fecha = iso(), h = await sha256(stable({ c: cid, t: t.trim(), f: fecha }));
    var ev = { id: CU.encId + '_EV_' + cid + '_' + rid(), tipo: 'evidencia', clase: 'referencia', encId: CU.encId, ruc: CU.ruc, anio: CU.anio, ctrlId: cid, nombre: 'Referencia', descripcion: t.trim(), mime: '', tamano: t.trim().length, sha256: h, fecha: fecha, sello: sello(fecha), usuario: usuario(), blob: null, sinCopia: false, anulada: false };
    await dbAdd('cumplimiento', ev); CU.ev.unshift(ev); bitac('Auditoría · Evidencia', cid + ' · referencia · ' + h.slice(0, 16)); say('Referencia registrada con SHA-256.'); pintar(); notificar();
  }
  async function verificarEv(id) {
    var ev = CU.ev.filter(function (v) { return v.id === id; })[0]; if (!ev) return;
    var h;
    if (ev.clase === 'referencia') h = await sha256(stable({ c: ev.ctrlId, t: ev.descripcion, f: ev.fecha }));
    else if (ev.blob) h = await sha256(new Uint8Array(await ev.blob.arrayBuffer()));
    else { var f = (await elegir(false))[0]; if (!f) return; h = await sha256(new Uint8Array(await f.arrayBuffer())); }
    var ok = h === ev.sha256; UI.ver[id] = ok ? 'ok' : 'alt';
    say(ok ? 'Integridad verificada: el hash coincide.' : 'ALERTA: el contenido NO coincide con el hash registrado.', !ok); pintar();
  }
  function descargarEv(id) {
    var ev = CU.ev.filter(function (v) { return v.id === id; })[0]; if (!ev || !ev.blob) return;
    var u = URL.createObjectURL(ev.blob), a = document.createElement('a'); a.href = u; a.download = ev.nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  async function anularEv(id) {
    var ev = CU.ev.filter(function (v) { return v.id === id; })[0]; if (!ev) return;
    var m = prompt('Motivo de la anulación (la evidencia se conserva en el historial, no se elimina):', ''); if (!m || !m.trim()) return;
    ev.anulada = true; ev.motivoAnulacion = m.trim(); ev.fechaAnulacion = iso(); ev.anuladaPor = usuario();
    await dbPut('cumplimiento', ev); bitac('Auditoría · Evidencia anulada', ev.ctrlId + ' · ' + ev.sha256.slice(0, 16));
    var c = ctrlDe(ev.ctrlId), r = CU.ctrl[ev.ctrlId], x = ctx();
    if (r && r.estadoManual === 'cumple' && !hasEvid(c, x)) { r.estadoManual = ''; hist(r, 'Estado', 'cumple → auto (se anuló la última evidencia)'); await guardarCtrl(r); say('Se anuló la última evidencia: el control volvió a su estado automático/pendiente.', true); }
    pintar(); notificar();
  }
  async function congelar() {
    var x = ctx(); if (!x.S || !CU) return say('Abra un cliente con el encargo cargado.', true);
    var prev = CU.snaps[0] || null, fecha = iso(), rs = resumen(x);
    var ctrls = CONTROLES.map(function (c) {
      var e = efectivo(c, x), r = CU.ctrl[c.id] || {}, cd = cedRec(c.cedula, x);
      return { id: c.id, norma: c.norma, tipo: c.auto ? 'automatico' : 'manual', estado: e.estado, origen: e.origen, responsable: r.responsable || c.resp, nota: r.nota || '', riesgos: c.riesgos, cedula: c.cedula || null, cedulaEstado: cd ? cd.estado : null, cedulaHash: cd && cd.hashAprobado ? cd.hashAprobado : null,
        evidencias: evActivas(c.id).map(function (v) { return { id: v.id, nombre: v.nombre, clase: v.clase, sha256: v.sha256, fecha: v.fecha }; }) };
    });
    var normas = NORMAS.map(function (n) { var v = CU.norm[n.id]; return { id: n.id, verificada: !!(v && v.verificada), fuente: v ? v.fuente || '' : '', por: v ? v.por || '' : '', fecha: v ? v.fecha || '' : '' }; });
    var riesgos = (x.S.riesgos || []).map(function (r) { var cv = cobertura(r, x); return { id: r.riesgoId, activo: r.activo, nivel: r.nivel, cobertura: cv.t, controles: cv.cs.map(function (c) { return c.id; }) }; });
    var contenido = { version: 'JAVTEFA-CUMPL-1', anioNormativo: CFG.anioNorma, encargo: { ruc: CU.ruc, anio: CU.anio, cliente: CU.cliente }, fecha: fecha, preparo: usuario(), hashPrevio: prev ? prev.hash : null, resumen: { controles: rs.total, cumple: rs.cumple, observacion: rs.observacion, incumple: rs.incumple, pendiente: rs.pendiente, na: rs.na, pctCumplimiento: rs.pct }, controles: ctrls, normas: normas, riesgos: riesgos };
    var hash = await sha256(stable(contenido));
    var snap = { id: CU.encId + '_CUMP_' + Date.now(), encId: CU.encId, ruc: CU.ruc, tipo: 'cumplimiento', fecha: fecha, sello: sello(fecha), usuario: usuario(), hash: hash, hashPrevio: prev ? prev.hash : null, resumen: contenido.resumen, contenido: contenido };
    await dbAdd('snapshots', snap); CU.snaps.unshift(snap);
    bitac('Auditoría · Matriz de cumplimiento congelada', CU.cliente + ' · ' + hash.slice(0, 16)); say('Matriz congelada. SHA-256 ' + hash.slice(0, 12) + '…'); pintar(); notificar();
  }
  async function verificarSnap(id) {
    var i = CU.snaps.findIndex(function (s) { return s.id === id; }); if (i < 0) return;
    var s = CU.snaps[i], h = await sha256(stable(s.contenido)), okH = h === s.hash, ant = CU.snaps[i + 1];
    var okC = !s.hashPrevio || (ant && ant.hash === s.hashPrevio);
    UI.ver[id] = okH && okC ? 'ok' : 'alt';
    say(okH && okC ? 'Instantánea íntegra y encadenada con la anterior.' : (!okH ? 'ALERTA: el contenido de la instantánea no coincide con su hash.' : 'ALERTA: la cadena con la instantánea previa está rota.'), !(okH && okC)); pintar();
  }
  function exportarCsv() {
    var x = ctx(), q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var rows = [['ID', 'Norma', 'Control', 'Tipo', 'Riesgos', 'Cédula', 'Responsable', 'Estado', 'Origen', 'Nota', 'Evidencias', 'SHA-256 evidencias'].map(q).join(';')];
    CONTROLES.forEach(function (c) {
      var e = efectivo(c, x), r = CU && CU.ctrl[c.id] || {}, ev = evActivas(c.id);
      rows.push([c.id, c.norma, c.texto, c.auto ? 'Automático' : 'Manual', c.riesgos.join(', '), c.cedula, r.responsable || c.resp, estTxt(e.estado), e.origen, r.nota || '', ev.length, ev.map(function (v) { return v.sha256; }).join(' | ')].map(q).join(';'));
    });
    var b = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = 'matriz_cumplimiento_' + CFG.anioNorma + '_' + (CU ? CU.ruc : '') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function notificar() { try { var x = ctx(); window.dispatchEvent(new CustomEvent('jv:auditoria-cumplimiento', { detail: api.resumen() })); } catch (e) {} }

  /* ===================== ESTILOS ===================== */
  function injectCss() {
    if (document.getElementById('jcu-css')) return;
    var s = document.createElement('style'); s.id = 'jcu-css';
    s.textContent = ['.jcu-b{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}',
      '.jcu-b.cumple{background:#d1fae5;color:#065f46}.jcu-b.observacion{background:#fef3c7;color:#92400e}.jcu-b.incumple{background:#fee2e2;color:#991b1b}.jcu-b.pendiente{background:#e5e7eb;color:#374151}.jcu-b.na{background:#dbeafe;color:#1e40af}',
      '.jcu-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}',
      '.jcu-btn{background:#1e3a5f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer}.jcu-btn.sec{background:#e5e7eb;color:#1f2937}.jcu-btn.mini{padding:2px 8px;font-size:12px}',
      '.jcu-in{border:1px solid #d1d5db;border-radius:6px;padding:4px 6px;font-size:12px;max-width:100%}',
      '.jcu-ta{width:100%;min-height:70px;border:1px solid #d1d5db;border-radius:6px;padding:8px;font-size:13px;box-sizing:border-box}',
      '.jcu-tw{overflow-x:auto;margin-bottom:8px}',
      '.jaud tr.jcu-n td{background:#e8eef7;font-size:12px}.jaud tr.jcu-r.warn td{background:#fffbeb}.jaud tr.jcu-r.bad td{background:#fef2f2}',
      '.jcu-chip{display:inline-block;border:1px solid #cbd5e1;border-radius:4px;padding:0 5px;font-size:11px;margin:0 2px 2px 0;background:#fff}',
      '.jcu-h{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;word-break:break-all}',
      '.jcu-det{border:1px solid #1e3a5f;border-radius:8px;padding:10px 12px;margin:10px 0;background:#f8fafc}',
      '.jcu-al{padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 0;border:1px solid}.jcu-al.alto{background:#fef2f2;border-color:#fca5a5}.jcu-al.medio{background:#fffbeb;border-color:#fcd34d}.jcu-al.info{background:#eff6ff;border-color:#bfdbfe}'].join('');
    document.head.appendChild(s);
  }

  /* ===================== RENDER ===================== */
  function kpiH(l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; }
  function cedChip(c, x) {
    if (!c.cedula) return '—';
    var r = cedRec(c.cedula, x), st = r ? r.estado : 'sin generar';
    return '<span class="jcu-chip" title="Cédula ' + esc(c.cedula) + ': ' + esc(st) + '">' + esc(c.cedula) + (r && r.estado === 'aprobado' ? ' ✓' : '') + '</span>';
  }
  function alertasH(x, rs) {
    var a = [];
    if (!x.sri || x.sri.estado !== 'ok') a.push(['medio', 'La carpeta SRI no está leída: los controles automáticos que dependen de ella quedan «Pendientes».']);
    var sinV = NORMAS.length - rs.normasOk;
    a.push([sinV ? 'medio' : 'info', sinV ? sinV + ' de ' + NORMAS.length + ' normas sin verificación de vigencia 2026. Las cifras variables (tarifas, umbrales, plazos) deben confirmarse en la fuente oficial antes de concluir.' : 'Todas las normas tienen vigencia 2026 verificada.']);
    if (rs.brechas) a.push(['alto', rs.brechas + ' riesgo(s) activo(s) sin mitigación evidenciada (ver cruce con R01–R08).']);
    var sinEv = CONTROLES.filter(function (c) { var e = efectivo(c, x); return e.estado === 'cumple' && !hasEvid(c, x); }).length;
    if (sinEv) a.push(['info', sinEv + ' control(es) automáticos cumplen sin evidencia archivada; apruebe la cédula vinculada o adjunte evidencia.']);
    return a.map(function (z) { return '<div class="jcu-al ' + z[0] + '">' + (z[0] === 'alto' ? '⚠ ' : '') + esc(z[1]) + '</div>'; }).join('');
  }
  function cruceH(x) {
    var rs = x.S.riesgos || [];
    if (!rs.length) return '<div class="sub">Sin riesgos calculados para el encargo.</div>';
    return '<div class="jcu-tw"><table><tr><th>Riesgo</th><th>Nivel</th><th>Aserción</th><th>Controles vinculados</th><th>Normas</th><th>Cobertura</th><th>Respuesta del auditor</th></tr>' + rs.map(function (r) {
      var cv = cobertura(r, x), nor = {};
      cv.cs.forEach(function (c) { nor[c.norma] = 1; });
      return '<tr><td><b>' + esc(r.riesgoId) + '</b> ' + esc(r.titulo) + '</td><td>' + (r.activo ? '<span class="n-' + esc(r.nivel) + '">' + esc(String(r.nivel).toUpperCase()) + '</span>' : '<span class="n-bajo">INACTIVO</span>') + '</td><td>' + esc(r.asercion) + '</td><td>' +
        (cv.cs.length ? cv.cs.map(function (c, i) { return '<span class="jcu-chip" title="' + esc(c.texto) + '">' + esc(c.id) + ' · ' + esc(estTxt(cv.es[i].estado)) + '</span>'; }).join('') : '<span class="sub">Sin control vinculado</span>') +
        '</td><td>' + Object.keys(nor).map(function (n) { return '<span class="jcu-chip">' + esc(n) + '</span>'; }).join('') + '</td><td><span class="jcu-b ' + cv.cls + '">' + esc(cv.t) + '</span></td><td>' + esc(r.respuesta || '') + '</td></tr>';
    }).join('') + '</table></div>';
  }
  function filaCtrl(c, x) {
    var e = efectivo(c, x), r = CU.ctrl[c.id] || {}, ev = evActivas(c.id), ap = cedAprobada(c, x), cls = e.estado === 'incumple' ? 'bad' : (e.estado === 'observacion' ? 'warn' : '');
    var opts = '<option value="">' + (c.auto ? 'Automático' : 'Pendiente') + '</option>' + ESTADOS.filter(function (z) { return z[0] !== 'pendiente'; }).map(function (z) { return '<option value="' + z[0] + '"' + (r.estadoManual === z[0] ? ' selected' : '') + '>' + z[1] + '</option>'; }).join('');
    return '<tr class="jcu-r ' + cls + '"><td><b>' + esc(c.id) + '</b></td><td>' + esc(c.texto) + '<div class="sub" style="margin:2px 0 0">' + (c.auto ? 'Automático' : 'Manual') + ' · criticidad ' + esc(c.crit) + ' · ' + esc(c.frec) + (e.detalle ? ' · ' + esc(e.detalle) : '') + '</div></td><td>' +
      (c.riesgos.length ? c.riesgos.map(function (z) { return '<span class="jcu-chip">' + esc(z) + '</span>'; }).join('') : '—') + '</td><td>' + cedChip(c, x) + '</td>' +
      '<td><input class="jcu-in" list="jcu-roles" data-a="resp" data-c="' + esc(c.id) + '" value="' + esc(r.responsable || c.resp) + '" size="18"></td>' +
      '<td>' + badge(e.estado) + (e.origen === 'manual' && c.auto ? ' <span class="sub">(ajustado)</span>' : '') + '<br><select class="jcu-in" data-a="est" data-c="' + esc(c.id) + '">' + opts + '</select></td>' +
      '<td>' + ev.length + (ap ? ' <span class="jcu-chip" title="Cédula aprobada · SHA-256 ' + esc(ap.hashAprobado) + '">cédula ✓</span>' : '') + '</td><td><button type="button" class="jcu-btn sec mini" data-a="det" data-c="' + esc(c.id) + '">' + (UI.det === c.id ? 'Cerrar' : 'Detalle') + '</button></td></tr>';
  }
  function matrizH(x) {
    var h = '<div class="jcu-tw"><table><tr><th>ID</th><th>Control</th><th>Riesgos</th><th>Cédula</th><th>Responsable</th><th>Estado</th><th>Evidencias</th><th></th></tr>', n = 0;
    NORMAS.forEach(function (nm) {
      if (UI.fArea && nm.area !== UI.fArea) return;
      var cs = CONTROLES.filter(function (c) { return c.norma === nm.id && (!UI.fEst || efectivo(c, x).estado === UI.fEst); });
      if (!cs.length) return;
      var v = CU.norm[nm.id], ok = v && v.verificada;
      h += '<tr class="jcu-n"><td colspan="8"><b>' + esc(nm.id) + ' · ' + esc(nm.titulo) + '</b> <span class="jcu-chip">' + esc(nm.area) + '</span><br><span class="sub" style="margin:0">' + esc(nm.ref) + '</span><br>' + esc(nm.req) + '<br><i>Confirmar para 2026: ' + esc(nm.confirmar) + '</i><br>' +
        '<label><input type="checkbox" data-a="normv" data-n="' + esc(nm.id) + '"' + (ok ? ' checked' : '') + '> Vigencia 2026 verificada</label>' + (ok ? ' <span class="sub">· ' + esc(v.por || 's/d') + ' · ' + esc(new Date(v.fecha).toLocaleDateString('es-EC')) + ' · Fuente: ' + esc(v.fuente) + '</span>' : ' <span class="jcu-b pendiente">Pendiente de verificación</span>') + '</td></tr>';
      cs.forEach(function (c) { h += filaCtrl(c, x); n++; });
    });
    return h + '</table></div>' + (n ? '' : '<div class="sub">Ningún control coincide con los filtros.</div>');
  }
  function evidH(c, x) {
    var all = CU.ev.filter(function (v) { return v.ctrlId === c.id; }), ap = cedAprobada(c, x);
    var rows = all.map(function (v) {
      var ver = UI.ver[v.id] ? (UI.ver[v.id] === 'ok' ? ' <span class="jcu-b cumple">Íntegra</span>' : ' <span class="jcu-b incumple">ALTERADA</span>') : '';
      return '<tr' + (v.anulada ? ' style="opacity:.55"' : '') + '><td>' + esc(v.sello) + '</td><td>' + esc(v.clase === 'archivo' ? v.nombre : 'Referencia') + (v.descripcion ? '<div class="sub" style="margin:0">' + esc(v.descripcion) + '</div>' : '') + (v.sinCopia ? '<div class="sub" style="margin:0">Solo hash (archivo > ' + kb(CFG.maxBlob) + ')</div>' : '') + '</td><td>' + (v.clase === 'archivo' ? kb(v.tamano) : '—') + '</td><td class="jcu-h">' + esc(v.sha256) + '</td><td>' + esc(v.usuario || '—') + '</td><td>' +
        (v.anulada ? '<span class="jcu-b incumple">Anulada</span><div class="sub" style="margin:0">' + esc(v.motivoAnulacion || '') + '</div>' : '<span class="jcu-b cumple">Vigente</span>') + ver + '</td><td>' +
        '<button type="button" class="jcu-btn sec mini" data-a="verev" data-id="' + esc(v.id) + '">Verificar</button> ' + (v.blob ? '<button type="button" class="jcu-btn sec mini" data-a="dl" data-id="' + esc(v.id) + '">Descargar</button> ' : '') + (v.anulada ? '' : '<button type="button" class="jcu-btn sec mini" data-a="anu" data-id="' + esc(v.id) + '">Anular</button>') + '</td></tr>';
    }).join('');
    return (ap ? '<div class="jcu-al info">Cédula ' + esc(c.cedula) + ' aprobada: instantánea SHA-256 <span class="jcu-h">' + esc(ap.hashAprobado) + '</span></div>' : '') +
      (all.length ? '<div class="jcu-tw"><table><tr><th>Sello</th><th>Evidencia</th><th>Tamaño</th><th>SHA-256</th><th>Registró</th><th>Estado</th><th></th></tr>' + rows + '</table></div>' : '<div class="sub">Sin evidencias adjuntas.</div>');
  }
  function detalleH(c, x) {
    var nm = normaDe(c.norma), e = efectivo(c, x), r = CU.ctrl[c.id] || {};
    var hs = (r.historial || []).slice(-6).reverse().map(function (z) { return '<div class="sub" style="margin:0">' + esc(new Date(z.fecha).toLocaleString('es-EC')) + ' · ' + esc(z.usuario || '—') + ' · ' + esc(z.accion) + ': ' + esc(z.detalle) + '</div>'; }).join('');
    return '<div class="jcu-det"><h3 style="margin-top:0">' + esc(c.id) + ' · ' + esc(c.texto) + '</h3><div class="sub">Norma ' + esc(nm.id) + ' · ' + esc(nm.titulo) + ' — ' + esc(nm.ref) + '</div>' +
      '<div><b>Evidencia requerida:</b> ' + esc(c.evid || '—') + '</div><div><b>Resultado automático:</b> ' + (c.auto ? esc(e.auto ? estTxt(e.auto.estado) + ' — ' + e.auto.detalle : 'Sin datos') : 'No aplica (control manual)') + '</div>' +
      '<h3>Nota del auditor <span class="sub">(obligatoria para «Con observación», «Incumple», «No aplica» y para reemplazar un resultado automático)</span></h3>' +
      '<textarea class="jcu-ta" data-a="nota" data-c="' + esc(c.id) + '" placeholder="Procedimiento aplicado, resultado y conclusión…">' + esc(r.nota || '') + '</textarea>' +
      '<h3>Evidencias</h3><div class="jcu-bar"><button type="button" class="jcu-btn" data-a="addfile" data-c="' + esc(c.id) + '">Adjuntar archivo(s)</button><button type="button" class="jcu-btn sec" data-a="addref" data-c="' + esc(c.id) + '">Añadir referencia</button></div>' + evidH(c, x) +
      (hs ? '<h3>Historial reciente</h3>' + hs : '') + '</div>';
  }
  function snapsH() {
    if (!CU.snaps.length) return '<div class="sub">Aún no hay instantáneas. «Congelar matriz» genera un registro inmutable con hash SHA-256 encadenado a la instantánea anterior.</div>';
    return '<div class="jcu-tw"><table><tr><th>Sello</th><th>Preparó</th><th>Cumplimiento</th><th>SHA-256</th><th>Encadenada a</th><th></th></tr>' + CU.snaps.map(function (s) {
      var ver = UI.ver[s.id] ? (UI.ver[s.id] === 'ok' ? ' <span class="jcu-b cumple">Íntegra</span>' : ' <span class="jcu-b incumple">ALTERADA</span>') : '';
      return '<tr><td>' + esc(s.sello) + '</td><td>' + esc(s.usuario || '—') + '</td><td>' + s.resumen.pctCumplimiento + '% (' + s.resumen.cumple + ' cumple · ' + s.resumen.observacion + ' obs. · ' + s.resumen.incumple + ' incumple · ' + s.resumen.pendiente + ' pend.)</td><td class="jcu-h">' + esc(s.hash) + '</td><td class="jcu-h">' + esc(s.hashPrevio ? s.hashPrevio.slice(0, 16) + '…' : 'Génesis') + '</td><td><button type="button" class="jcu-btn sec mini" data-a="versnap" data-id="' + esc(s.id) + '">Verificar</button>' + ver + '</td></tr>';
    }).join('') + '</table></div>';
  }

  function pintar() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jcu') !== '1') return;
    var x = ctx(), y = window.scrollY;
    if (!x.S || !CU) { body.innerHTML = '<div class="jaud-warn">Seleccione un cliente y espere a que el encargo termine de cargarse para ver el cumplimiento.</div>'; return; }
    var rs = resumen(x), c = UI.det ? ctrlDe(UI.det) : null;
    body.innerHTML = '<datalist id="jcu-roles">' + ROLES.map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist>' +
      '<div class="jaud-warn">Matriz de cumplimiento Ecuador ' + CFG.anioNorma + ' · ' + NORMAS.length + ' normas · ' + CONTROLES.length + ' controles. Los controles automáticos solo concluyen «Cumple» u «Observación»; el «Incumple» lo determina el auditor. Esta matriz referencia instrumentos normativos: las cifras variables deben confirmarse en la fuente oficial y quedar registradas en cada norma.</div>' +
      '<div class="jaud-kpis">' + kpiH('Cumplimiento', rs.pct + '%') + kpiH('Cumple', rs.cumple) + kpiH('Con observación', rs.observacion) + kpiH('Incumple', rs.incumple) + kpiH('Pendientes', rs.pendiente) + kpiH('Evidencias vigentes', rs.evid) + kpiH('Normas verificadas', rs.normasOk + ' / ' + NORMAS.length) + kpiH('Riesgos activos con brecha', rs.brechas) + '</div>' +
      '<div class="jaud-bar" style="margin:12px 0"><i style="width:' + rs.pct + '%"></i></div>' + alertasH(x, rs) +
      '<h3>Cruce con riesgos R01–R08 (NIA 315)</h3>' + cruceH(x) +
      '<h3>Matriz normativa y de controles</h3><div class="jcu-bar"><select class="jcu-in" data-a="fArea"><option value="">Todas las áreas</option>' + AREAS.map(function (a) { return '<option' + (UI.fArea === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select>' +
      '<select class="jcu-in" data-a="fEst"><option value="">Todos los estados</option>' + ESTADOS.map(function (z) { return '<option value="' + z[0] + '"' + (UI.fEst === z[0] ? ' selected' : '') + '>' + z[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="jcu-btn" data-a="freeze">Congelar matriz (SHA-256)</button><button type="button" class="jcu-btn sec" data-a="csv">Exportar CSV</button></div>' + matrizH(x) + (c ? detalleH(c, x) : '') +
      '<h3>Instantáneas inmutables de la matriz</h3>' + snapsH() +
      '<div class="sub" style="margin-top:10px">Cliente: ' + esc(CU.cliente) + ' · Ejercicio ' + CU.anio + ' · Datos del encargo: ' + esc(new Date(x.S.enc.actualizado).toLocaleString('es-EC')) + '.</div>';
    bind(body); window.scrollTo(0, y);
  }

  function bind(body) {
    if (body.__jcu) return; body.__jcu = 1;
    body.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b || !body.contains(b)) return;
      var a = b.getAttribute('data-a'), c = b.getAttribute('data-c'), id = b.getAttribute('data-id');
      var run = function (p) { Promise.resolve(p).catch(function (er) { console.error('[Cumplimiento]', er); say('Error: ' + (er && er.message ? er.message : er), true); }); };
      if (a === 'det') { UI.det = UI.det === c ? null : c; pintar(); }
      else if (a === 'addfile') run(agregarArchivos(c)); else if (a === 'addref') run(agregarReferencia(c));
      else if (a === 'verev') run(verificarEv(id)); else if (a === 'dl') descargarEv(id); else if (a === 'anu') run(anularEv(id));
      else if (a === 'freeze') run(congelar()); else if (a === 'csv') exportarCsv(); else if (a === 'versnap') run(verificarSnap(id));
    });
    body.addEventListener('change', function (e) {
      var t = e.target, a = t.getAttribute && t.getAttribute('data-a'); if (!a) return;
      var run = function (p) { Promise.resolve(p).catch(function (er) { console.error('[Cumplimiento]', er); say('Error: ' + (er && er.message ? er.message : er), true); }); };
      if (a === 'est') run(cambiarEstado(t.getAttribute('data-c'), t.value));
      else if (a === 'resp') run(guardarResp(t.getAttribute('data-c'), t.value.trim()));
      else if (a === 'nota') run(guardarNota(t.getAttribute('data-c'), t.value.trim()));
      else if (a === 'normv') run(verificarNorma(t.getAttribute('data-n'), t.checked));
      else if (a === 'fArea') { UI.fArea = t.value; pintar(); } else if (a === 'fEst') { UI.fEst = t.value; pintar(); }
    });
  }

  /* ===================== PESTAÑA 3 · ENGANCHE ===================== */
  var lastSig = '';
  function firma() {
    var x = ctx(); if (!x.S) return '';
    return stable({ e: x.S.encId, a: x.S.enc && x.S.enc.actualizado, r: (x.S.riesgos || []).map(function (r) { return r.activo ? r.riesgoId : ''; }), c: Object.keys(x.ced).map(function (k) { return k + x.ced[k].estado; }), s: x.sri && x.sri.estado, m: x.sri && (x.sri.manifiestos || []).length });
  }
  function render(body) {
    body.innerHTML = '<div class="sub">Cargando matriz de cumplimiento…</div>';
    cargar().then(function () { lastSig = firma(); pintar(); notificar(); }).catch(function (e) { console.error('[Cumplimiento]', e); body.innerHTML = '<div class="jaud-warn">No se pudo leer IndexedDB: ' + esc(e && e.message) + '</div>'; });
  }
  function aplicarDom() {
    var body = document.getElementById('jaud-body'); if (!body) return;
    var on = document.querySelector('#' + CFG.secCliente + ' .jaud-tab.on'), t = on ? parseInt(on.getAttribute('data-tab'), 10) : -1;
    if (t === 3) {
      on.classList.remove('off');
      if (body.getAttribute('data-jcu') !== '1') { body.setAttribute('data-jcu', '1'); render(body); }
    }
  }
  function refrescar() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jcu') !== '1') return;
    var a = document.activeElement; if (a && body.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var s = firma(); if (s === lastSig) return; lastSig = s;
    var x = ctx(); if (x.S && (!CU || CU.encId !== x.S.encId)) render(body); else pintar();
  }

  /* ===================== API / INICIO ===================== */
  var api = {
    version: '1.0', anioNormativo: CFG.anioNorma,
    matriz: function () { return { normas: NORMAS, controles: CONTROLES }; },
    resumen: function () { var x = ctx(); return x.S && CU ? resumen(x) : null; },
    estadoControles: function () { var x = ctx(); var o = {}; CONTROLES.forEach(function (c) { o[c.id] = efectivo(c, x).estado; }); return o; },
    abrir: function () {
      if (window.JAVTEFA_AUDITORIA) window.JAVTEFA_AUDITORIA.abrirCliente();
      setTimeout(function () { var b = document.querySelector('#' + CFG.secCliente + ' .jaud-tab[data-tab="3"]'); if (b) b.click(); }, 400);
    },
    congelar: function () { return congelar(); },
    __t: { stable: stable, sha256: sha256, evalAuto: evalAuto, cobertura: cobertura }
  };
  window.JAVTEFA_CUMPLIMIENTO = api;

  var obsPend = 0;
  function init() {
    injectCss();
    openAud().then(function () {
      setInterval(function () { try { refrescar(); } catch (e) { console.error('[Cumplimiento]', e); } }, CFG.pollMs);
      new MutationObserver(function () {
        if (obsPend) return;
        obsPend = requestAnimationFrame(function () { obsPend = 0; try { aplicarDom(); } catch (e) { console.error('[Cumplimiento]', e); } });
      }).observe(document.body, { childList: true, subtree: true });
      aplicarDom();
    }).catch(function (e) { console.error('[Cumplimiento] no se pudo iniciar IndexedDB', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
