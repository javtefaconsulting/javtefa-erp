/* JAVTEFA ERP · Auditoría Integral · Entrega 5
   Pestaña «5. Informe NIA 700»: borrador del informe del auditor independiente (NIA 700 / 705 / 706 / 570 / 701 / 720),
   carta de comunicación de deficiencias del control interno (NIA 265) generada desde window.JAVTEFA_HALLAZGOS,
   resumen de incorrecciones no corregidas frente a la materialidad y la trivialidad (NIA 450 / 320),
   vista previa imprimible, exportación a HTML, Word y PDF, y sello de integridad SHA-256 encadenado.
   Cargar DESPUÉS de auditoria-integral.js, auditoria-cedulas.js, auditoria-cumplimiento.js y auditoria-hallazgos.js.
   Persistencia: store 'snapshots' de javtefa_auditoria (tipo 'informe_borrador' = borrador editable; tipo 'informe' = versión sellada).
   No modifica los registros de las Entregas 1 a 4 (solo lectura; solo invoca JAVTEFA_HALLAZGOS.sincronizar() y .congelar()).
   El módulo genera un BORRADOR: el tipo de opinión, el carácter generalizado de los efectos, los asuntos clave y la
   redacción final son juicio profesional del auditor y deben ser revisados y aprobados por el socio del encargo. */
(function () {
  'use strict';
  if (window.__JINF_LOADED__) return;
  window.__JINF_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = { dbName: 'javtefa_auditoria', dbVersion: 1, secCliente: 'sec-cAuditoria', pollMs: 3000 };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var OPINIONES = { no_modificada: 'Opinión no modificada (favorable)', salvedades: 'Opinión con salvedades', adversa: 'Opinión adversa', abstencion: 'Abstención de opinión' };
  var RANK = { no_modificada: 0, salvedades: 1, adversa: 2, abstencion: 3 };
  var OPH = { no_modificada: 'Opinión', salvedades: 'Opinión con salvedades', adversa: 'Opinión adversa', abstencion: 'Abstención de opinión' };
  var FUH = { no_modificada: 'Fundamento de la opinión', salvedades: 'Fundamento de la opinión con salvedades', adversa: 'Fundamento de la opinión adversa', abstencion: 'Fundamento de la abstención de opinión' };
  var MARCOS = { niif_pymes: 'NIIF para las PYMES', niif: 'NIIF completas', otro: 'Otro marco (especifique)' };
  var MARCO_TXT = { niif_pymes: 'la Norma Internacional de Información Financiera para Pequeñas y Medianas Entidades (NIIF para las PYMES)', niif: 'las Normas Internacionales de Información Financiera (NIIF)' };
  var NEGOCIO = { sin_incertidumbre: 'Sin incertidumbre material', incertidumbre_revelada: 'Incertidumbre material adecuadamente revelada', incertidumbre_no_revelada: 'Incertidumbre material NO adecuadamente revelada', uso_inapropiado: 'Uso inapropiado del principio de empresa en funcionamiento' };
  var OTRAINFO = { ninguna: 'No hay otra información', sin_incorreccion: 'Otra información leída, sin incorrección material', con_incorreccion: 'Otra información con incorrección material' };
  var PARTES = { todo: 'Documento completo', dictamen: 'Informe del auditor (NIA 700)', carta: 'Carta de deficiencias (NIA 265)', anexo: 'Anexo NIA 450' };
  var CL265 = { '': 'Clasificación pendiente', deficiencia: 'Deficiencia', significativa: 'Deficiencia significativa' };
  var TIPO450 = { '': '—', facticas: 'Fáctica', juicio: 'De juicio', proyectada: 'Proyectada' };
  var PLAN = { sin_plan: 'Sin plan', pendiente: 'Pendiente', en_curso: 'En curso', implementado: 'Implementado', verificado: 'Verificado por el auditor' };
  var COMUNICADOS = ['comunicado', 'resuelto', 'cerrado'];

  /* ===================== UTILIDADES ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); } catch (e) { return '$' + (n || 0).toFixed(2); } }
  function iso() { return new Date().toISOString(); }
  function hoy() { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' }); } catch (e) { return iso().slice(0, 10); } }
  function sello(f) { return new Date(f).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }) + ' (ECT)'; }
  function pad3(n) { return ('00' + n).slice(-3); }
  function rid() { return Date.now() + '_' + Math.random().toString(36).slice(2, 6); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function fechaLarga(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
    if (!m) return '[COMPLETAR: fecha]';
    return parseInt(m[3], 10) + ' de ' + MESES[parseInt(m[2], 10) - 1] + ' de ' + m[1];
  }
  function stable(o) {
    if (o === undefined || o === null) return 'null';
    if (typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']';
    return '{' + Object.keys(o).filter(function (k) { return o[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
  }
  function sha256(data) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('El sello SHA-256 requiere un contexto seguro (HTTPS o localhost).'));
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
  function runP(p) { Promise.resolve(p).catch(function (er) { console.error('[Informe]', er); say('Error: ' + (er && er.message ? er.message : er), true); }); }
  function opts(map, sel) { return Object.keys(map).map(function (k) { return '<option value="' + esc(k) + '"' + (String(sel) === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); }
  function byId(id) { return document.getElementById(id); }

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
  function dbByIdx(s, i, v) { return dbOp(s, 'readonly', function (st) { return st.index(i).getAll(v); }); }

  /* ===================== ESTADO ===================== */
  var I = null;            /* borrador activo del informe */
  var SN = [];             /* versiones selladas del informe (más reciente primero) */
  var HS = [];             /* instantáneas congeladas del registro de hallazgos (más reciente primero) */
  var UI = { parte: 'todo', ver: {} };
  var tokenCarga = 0, lastSig = '', dirty = true, saveT = null, obsPend = 0;

  function ctx() {
    var S = null;
    try { S = window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.estado(); } catch (e) {}
    return S && S.enc ? S : null;
  }
  function defaults(S) {
    var ent = S.enc.cliente || S.ruc;
    return {
      id: S.encId + '_INFB', tipo: 'informe_borrador', encId: S.encId, ruc: S.ruc, anio: S.anio,
      marco: 'niif_pymes', marcoTexto: '', entTerm: 'la Entidad', destinatario: 'A los Propietarios de ' + ent,
      gobierno: 'los responsables del gobierno de la Entidad', fechaCorte: S.anio + '-12-31', estadosTxt: '',
      opinion: '', hayLimitacion: false, generalizado: false, limitacionTxt: '', fundamentoModif: '', incorrAnterior: 0, repObtenida: false,
      negocio: 'sin_incertidumbre', negocioNota: '', negocioDesc: '',
      cotizada: false, kamVoluntario: false, kam: [], enfasis: [], otros: [],
      otraInfo: 'ninguna', otraInfoDesc: 'el informe de gestión de la Administración', otraInfoTxt: '',
      legal: false, legalTxt: '',
      ciudad: '', fecha: hoy(), socio: '', registroSocio: '', firma: 'JAVTEFA Consulting', registroFirma: '', aprobadoPor: '',
      cartaDest: 'A la Administración y a los responsables del gobierno de ' + ent, cartaFecha: '', cartaOtras: true, cartaIncum: true,
      creado: iso(), actualizado: iso()
    };
  }
  function leerSnaps() {
    var S = ctx(); if (!S) return Promise.resolve();
    return dbByIdx('snapshots', 'encId', S.encId).catch(function () { return []; }).then(function (rows) {
      var f = function (a, b) { return a.fecha < b.fecha ? 1 : -1; };
      SN = rows.filter(function (r) { return r.tipo === 'informe'; }).sort(f);
      HS = rows.filter(function (r) { return r.tipo === 'hallazgos'; }).sort(f);
      return rows;
    });
  }
  function cargar() {
    var S = ctx(); if (!S) { I = null; return Promise.resolve(); }
    return leerSnaps().then(function (rows) {
      var b = (rows || []).filter(function (r) { return r.tipo === 'informe_borrador'; })[0];
      var d = defaults(S);
      I = Object.assign(d, b || {});
      I.id = S.encId + '_INFB'; I.tipo = 'informe_borrador'; I.encId = S.encId; I.ruc = S.ruc; I.anio = S.anio;
      ['kam', 'enfasis', 'otros'].forEach(function (k) { if (!Array.isArray(I[k])) I[k] = []; });
    });
  }
  function guardarSoon() {
    clearTimeout(saveT);
    saveT = setTimeout(function () { if (!I) return; I.actualizado = iso(); runP(dbPut('snapshots', I)); }, 400);
  }

  /* ===================== MATERIALIDAD / NIA 450 ===================== */
  function clasif(monto, m) {
    var a = Math.abs(Number(monto) || 0);
    if (!m || m.sinDatos) return { t: 'Materialidad no calculable', nivel: 0 };
    if (a <= 0.01) return { t: 'Sin impacto cuantificado', nivel: 0 };
    if (a <= m.trivialidad) return { t: 'Claramente trivial (NIA 450)', nivel: 1 };
    if (a <= m.ejecucion) return { t: 'Supera trivialidad · acumulable', nivel: 2 };
    if (a <= m.global) return { t: 'Supera materialidad de ejecución', nivel: 3 };
    return { t: 'Supera materialidad global', nivel: 4 };
  }
  function sugerir(D) {
    var I_ = D.I, m = D.m, tipo = 'no_modificada', R = [];
    if (m.sinDatos) return { tipo: null, razones: ['La materialidad no es calculable (NIA 320): no se puede sugerir el tipo de opinión.'] };
    function up(t, why) { if (RANK[t] > RANK[tipo]) tipo = t; R.push(why); }
    if (D.acumTot > m.global) up(I_.generalizado ? 'adversa' : 'salvedades', 'Las incorrecciones no corregidas acumuladas (' + money(D.acumTot) + ') superan la materialidad global (' + money(m.global) + ')' + (I_.generalizado ? ' y se declararon efectos generalizados.' : '; si sus efectos fueran generalizados correspondería opinión adversa.'));
    else if (D.acumTot > m.ejecucion) R.push('Las incorrecciones no corregidas acumuladas (' + money(D.acumTot) + ') superan la materialidad de ejecución sin superar la global: no modifican por sí solas la opinión, pero debe solicitarse su corrección (NIA 450).');
    if (I_.hayLimitacion) up(I_.generalizado ? 'abstencion' : 'salvedades', 'Se declaró una limitación al alcance' + (I_.generalizado ? ' con posibles efectos generalizados (NIA 705).' : ' (NIA 705); si los posibles efectos fueran generalizados correspondería abstención.'));
    if (I_.negocio === 'uso_inapropiado') up('adversa', 'Uso inapropiado del principio de empresa en funcionamiento (NIA 570).');
    if (I_.negocio === 'incertidumbre_no_revelada') up(I_.generalizado ? 'adversa' : 'salvedades', 'Incertidumbre material sin revelación adecuada (NIA 570).');
    if (D.sig.length) R.push(D.sig.length + ' deficiencia(s) significativa(s) del control interno: no modifican por sí solas la opinión; se comunican por escrito (NIA 265).');
    if (!R.length) R.push('No se registran incorrecciones, limitaciones ni incertidumbres que modifiquen la opinión con los datos actuales.');
    return { tipo: tipo, razones: R };
  }
  function motivos(D) {
    var I_ = D.I, inc = !D.m.sinDatos && D.acumTot > D.m.global, lim = !!I_.hayLimitacion;
    var gc = I_.negocio === 'incertidumbre_no_revelada' || I_.negocio === 'uso_inapropiado';
    return { inc: inc, lim: lim, gc: gc, n: (inc ? 1 : 0) + (lim ? 1 : 0) + (gc ? 1 : 0) };
  }
  function kamActivo(D) { return (D.I.cotizada || D.I.kamVoluntario) && D.op !== 'abstencion'; }
  function marcoTxt(I_) { return I_.marco === 'otro' ? (I_.marcoTexto.trim() || '[COMPLETAR: marco de información financiera aplicable]') : MARCO_TXT[I_.marco]; }

  /* ===================== DATOS DEL ENCARGO ===================== */
  function datos() {
    var S = ctx(); if (!S || !I || I.encId !== S.encId) return null;
    var HL = window.JAVTEFA_HALLAZGOS, L = [], rs = null;
    try { L = HL ? HL.listar() : []; rs = HL ? HL.resumen() : null; } catch (e) {}
    var m = rs && rs.materialidad ? rs.materialidad : (S.mat || { sinDatos: true, global: 0, ejecucion: 0, trivialidad: 0 });
    var Lv = L.filter(function (h) { return h.estado !== 'descartado'; });
    var inc = Lv.filter(function (h) { return h.naturaleza === 'incorreccion'; }).map(function (h) {
      var c = clasif(h.impacto, m);
      return { h: h, c: c, acum: h.impacto > 0 && c.nivel !== 1, triv: c.nivel === 1, sinCuant: !(h.impacto > 0) };
    });
    function suma(a) { return r2(a.reduce(function (s, z) { return s + (z.h.impacto || 0); }, 0)); }
    var acumNC = suma(inc.filter(function (z) { return z.acum && !z.h.corregida; }));
    var def = Lv.filter(function (h) { return h.naturaleza === 'deficiencia'; });
    var D = {
      S: S, I: I, hl: !!HL, hCargado: rs !== null, L: Lv, m: m, inc: inc, ent: S.enc.cliente || S.ruc,
      acumNC: acumNC, acumCorr: suma(inc.filter(function (z) { return z.acum && z.h.corregida; })), triv: suma(inc.filter(function (z) { return z.triv; })),
      nSinCuant: inc.filter(function (z) { return z.sinCuant && !z.h.corregida; }).length,
      acumTot: r2(acumNC + Math.abs(num(I.incorrAnterior))),
      def: def, sig: def.filter(function (h) { return h.clase265 === 'significativa'; }),
      otras: def.filter(function (h) { return h.clase265 !== 'significativa'; }),
      sinClasif: def.filter(function (h) { return !h.clase265; }),
      incum: Lv.filter(function (h) { return h.naturaleza === 'incumplimiento'; })
    };
    D.sigSinCom = D.sig.filter(function (h) { return COMUNICADOS.indexOf(h.estado) < 0; });
    D.sinPlanAltos = Lv.filter(function (h) { return h.severidad === 'alta' && ['cerrado', 'resuelto'].indexOf(h.estado) < 0 && h.planEstado === 'sin_plan'; }).length;
    D.sug = sugerir(D);
    D.op = I.opinion || D.sug.tipo || 'no_modificada';
    D.mot = motivos(D);
    return D;
  }
  function preparar(D) {
    D.partes = construirPartes(D);
    var txt = D.partes.dictamen + D.partes.carta + D.partes.anexo;
    D.pend = (txt.match(/\[COMPLETAR/g) || []).length;
    D.al = verificar(D);
    D.estado = ((D.I.aprobadoPor || '').trim() && !D.al.some(function (z) { return z[0] === 'alto'; })) ? 'para_firma' : 'borrador';
    return D;
  }

  /* ===================== VERIFICACIONES PREVIAS A LA EMISIÓN ===================== */
  function verificar(D) {
    var I_ = D.I, m = D.m, A = [];
    function a(n, t) { A.push([n, t]); }
    if (!D.hl) a('alto', 'El módulo de hallazgos (Entrega 4) no está cargado: incluya auditoria-hallazgos.js antes de este archivo.');
    else if (!D.hCargado) a('alto', 'El registro de hallazgos todavía no se ha cargado. Abra «4. Hallazgos NIA 265» o espere unos segundos; sin él, la carta y el resumen NIA 450 salen incompletos.');
    if (m.sinDatos) a('alto', 'La materialidad no es calculable (NIA 320): no es posible evaluar las incorrecciones (NIA 450) ni sugerir la opinión.');
    if (!I_.opinion && D.sug.tipo === null) a('alto', 'Defina manualmente el tipo de opinión (no hay base para sugerirlo).');
    else if (I_.opinion && D.sug.tipo && RANK[I_.opinion] < RANK[D.sug.tipo]) a('alto', 'La opinión elegida («' + OPINIONES[I_.opinion] + '») es menos severa que la sugerida («' + OPINIONES[D.sug.tipo] + '»). Documente el juicio que la sustenta o ajuste la opinión.');
    else if (I_.opinion && D.sug.tipo && RANK[I_.opinion] > RANK[D.sug.tipo]) a('medio', 'La opinión elegida («' + OPINIONES[I_.opinion] + '») es más severa que la sugerida («' + OPINIONES[D.sug.tipo] + '»). Documente el fundamento.');
    if (I_.negocio === 'uso_inapropiado' && D.op !== 'adversa') a('alto', 'NIA 570: si el principio de empresa en funcionamiento es inapropiado, corresponde opinión adversa.');
    if (I_.negocio === 'incertidumbre_no_revelada' && D.op === 'no_modificada') a('alto', 'NIA 570: una incertidumbre material no revelada adecuadamente exige opinión con salvedades o adversa.');
    if (D.pend) a('alto', 'El documento contiene ' + D.pend + ' campo(s) «[COMPLETAR: …]» resaltado(s) en amarillo. Complételos antes de la emisión.');
    if (D.sigSinCom.length) a('alto', D.sigSinCom.length + ' deficiencia(s) significativa(s) sin comunicar por escrito al gobierno corporativo (NIA 265, párr. 9). Registre la comunicación en la pestaña 4.');
    if (D.sinClasif.length) a('medio', D.sinClasif.length + ' deficiencia(s) sin clasificar como «Deficiencia» o «Deficiencia significativa» (NIA 265).');
    if (D.nSinCuant) a('medio', D.nSinCuant + ' incorrección(es) no corregida(s) sin cuantificar: el resumen NIA 450 puede estar subestimado.');
    if (D.acumTot > m.ejecucion && !m.sinDatos && D.op === 'no_modificada') a('medio', 'Las incorrecciones no corregidas superan la materialidad de ejecución y la opinión no se modifica: confirme que la Administración no las corregirá y documente la conclusión (NIA 450, párr. 11-12).');
    if (!I_.repObtenida) a('medio', 'No se marcó la representación escrita de la Administración sobre las incorrecciones no corregidas (NIA 450, párr. 14 / NIA 580).');
    if (D.sinPlanAltos) a('medio', D.sinPlanAltos + ' hallazgo(s) de severidad alta abierto(s) sin plan de acción.');
    if (!HS.length) a('medio', 'El registro de hallazgos no ha sido congelado: congélelo para que el informe quede ligado a una instantánea con SHA-256.');
    else if (D.hCargado && cambioHall(D)) a('medio', 'El registro de hallazgos cambió después de la última instantánea congelada. Vuelva a congelarlo antes de sellar el informe.');
    if (kamActivo(D)) {
      var inc_ = I_.kam.filter(function (k) { return !k.titulo.trim() || !k.descripcion.trim() || !k.respuesta.trim(); }).length;
      if (inc_) a('medio', inc_ + ' asunto(s) clave de la auditoría incompleto(s) (título, descripción o respuesta de auditoría).');
      if (I_.cotizada && !I_.kam.length) a('info', 'Entidad cotizada sin asuntos clave: el informe declarará que no hay asuntos clave que comunicar (NIA 701, párr. 16). Confirme esta conclusión.');
    } else if (D.op === 'abstencion' && (I_.cotizada || I_.kamVoluntario || I_.otraInfo !== 'ninguna')) {
      a('info', 'Con abstención de opinión se omiten las secciones de asuntos clave (NIA 701) y de otra información (NIA 720).');
    }
    if (!I_.ciudad.trim()) a('alto', 'Falta la ciudad de emisión del informe (NIA 700, párr. 50).');
    if (!I_.socio.trim() && !I_.firma.trim()) a('alto', 'Falta el nombre del socio o de la firma auditora que firma el informe.');
    if (!I_.fecha) a('alto', 'Falta la fecha del informe.');
    else if (I_.fechaCorte && I_.fecha < I_.fechaCorte) a('alto', 'La fecha del informe es anterior a la fecha de cierre de los estados financieros (NIA 700, párr. 49).');
    else if (I_.fecha > hoy()) a('medio', 'La fecha del informe es futura: debe ser la fecha en que se obtuvo evidencia suficiente y adecuada (NIA 700, párr. 49).');
    if (I_.marco === 'otro' && !I_.marcoTexto.trim()) a('alto', 'Indique el marco de información financiera aplicable.');
    if (!(I_.aprobadoPor || '').trim()) a('info', 'Sin aprobación del socio/gerente: el documento permanece como BORRADOR y no puede considerarse listo para firma.');
    var ord = { alto: 0, medio: 1, info: 2 };
    return A.sort(function (x, y) { return ord[x[0]] - ord[y[0]]; });
  }
  function cambioHall(D) {
    var s = HS[0] && HS[0].resumen; if (!s) return false;
    var cur = { total: D.L.length, significativas: D.sig.length, incumplimientos: D.incum.length, incorrNoCorregidas: D.acumNC, incorrCorregidas: D.acumCorr };
    return Object.keys(cur).some(function (k) { return s[k] !== undefined && Number(s[k]) !== Number(cur[k]); });
  }

  /* ===================== GENERACIÓN DEL DOCUMENTO ===================== */
  function PEND(t) { return '[COMPLETAR: ' + t + ']'; }
  function nl(s) { return esc(s).replace(/\[COMPLETAR:[^\]]*\]/g, function (m) { return '<span class="jd-pend">' + m + '</span>'; }).replace(/\n/g, '<br>'); }
  function P(s) { return '<p>' + nl(s) + '</p>'; }
  function paras(s) { return String(s || '').split(/\n{2,}/).map(function (x) { return x.trim(); }).filter(Boolean).map(P).join(''); }
  function H2(s) { return '<h2>' + esc(s) + '</h2>'; }
  function UL(a) { return '<ul>' + a.map(function (x) { return '<li>' + nl(x) + '</li>'; }).join('') + '</ul>'; }

  function opinionTxt(D, t, fc, marco) {
    var op = D.op, mot = D.mot, sing = mot.n <= 1;
    var base = 'la situación financiera de ' + t + ' al ' + fc + ', así como su desempeño financiero y sus flujos de efectivo por el año terminado en esa fecha, de conformidad con ' + marco + '.';
    if (op === 'no_modificada') return 'En nuestra opinión, los estados financieros adjuntos presentan razonablemente, en todos los aspectos materiales, ' + base;
    if (op === 'salvedades') {
      var ef = (mot.lim && !mot.inc && !mot.gc) ? 'los posibles efectos' : (mot.lim ? 'los efectos y posibles efectos' : 'los efectos');
      return 'En nuestra opinión, excepto por ' + ef + (sing ? ' del asunto descrito' : ' de los asuntos descritos') + ' en la sección «Fundamento de la opinión con salvedades», los estados financieros adjuntos presentan razonablemente, en todos los aspectos materiales, ' + base;
    }
    if (op === 'adversa') return 'En nuestra opinión, debido a la importancia ' + (sing ? 'del asunto descrito' : 'de los asuntos descritos') + ' en la sección «Fundamento de la opinión adversa», los estados financieros adjuntos no presentan razonablemente, en todos los aspectos materiales, la situación financiera de ' + t + ' al ' + fc + ', ni su desempeño financiero ni sus flujos de efectivo por el año terminado en esa fecha, de conformidad con ' + marco + '.';
    return 'Debido a la significatividad ' + (sing ? 'del asunto descrito' : 'de los asuntos descritos') + ' en la sección «Fundamento de la abstención de opinión», no hemos podido obtener evidencia de auditoría suficiente y adecuada para proporcionar una base para una opinión de auditoría sobre estos estados financieros. En consecuencia, no expresamos una opinión sobre los estados financieros adjuntos.';
  }
  function autoFund(D) {
    var I_ = D.I, m = D.m, out = [];
    if (D.mot.inc) {
      var L_ = D.inc.filter(function (z) { return z.acum && !z.h.corregida; });
      var lst = L_.slice(0, 8).map(function (z) { return 'H-' + pad3(z.h.num) + ' (' + (z.h.titulo || 'sin título') + ': ' + money(z.h.impacto) + ')'; }).join('; ');
      var rest = L_.length > 8 ? '; y ' + (L_.length - 8) + ' más' : '';
      out.push('Los estados financieros adjuntos contienen incorrecciones no corregidas por la Administración, cuyo efecto acumulado asciende a ' + money(D.acumTot) + (num(I_.incorrAnterior) ? ' (incluye ' + money(Math.abs(num(I_.incorrAnterior))) + ' de periodos anteriores)' : '') + ' y que superan la materialidad establecida para la auditoría (' + money(m.global) + '). Las incorrecciones identificadas corresponden a: ' + (lst || PEND('detalle de las incorrecciones')) + rest + '.\n' + PEND('indique los rubros de los estados financieros afectados y, si es practicable, el efecto financiero sobre cada uno (NIA 705, párr. 21)'));
    }
    if (I_.hayLimitacion) out.push(I_.limitacionTxt.trim() || PEND('describa la limitación al alcance y los posibles efectos sobre los estados financieros (NIA 705, párr. 23-24)'));
    if (I_.negocio === 'incertidumbre_no_revelada') out.push('Como se indica en ' + (I_.negocioNota.trim() || PEND('Nota de los estados financieros')) + ', ' + (I_.negocioDesc.trim() || PEND('describa los hechos o condiciones que generan la incertidumbre material')) + ' Los estados financieros no revelan de forma adecuada esta incertidumbre material sobre la capacidad de continuar como empresa en funcionamiento (NIA 570, párr. 23).');
    if (I_.negocio === 'uso_inapropiado') out.push('Los estados financieros han sido preparados sobre la base de empresa en funcionamiento; sin embargo, según la evidencia de auditoría obtenida, esa base no es adecuada: ' + (I_.negocioDesc.trim() || PEND('describa los hechos o condiciones que muestran que el principio no es apropiado')) + ' (NIA 570, párr. 21).');
    if (!out.length) out.push(PEND('describa el asunto que da lugar a la modificación de la opinión y, si es practicable, cuantifique su efecto (NIA 705)'));
    return out.join('\n\n');
  }
  function firmaHtml(D) {
    var I_ = D.I, h = '<div class="jd-firma">' + P((I_.ciudad.trim() || PEND('ciudad')) + ', ' + fechaLarga(I_.fecha));
    h += '<p><br><br>_______________________________<br>' + (I_.socio.trim() ? '<b>' + esc(I_.socio) + '</b><br>Socio del encargo' + (I_.registroSocio.trim() ? ' · ' + esc(I_.registroSocio) : '') + '<br>' : '') + '<b>' + esc(I_.firma || '') + '</b>' + (I_.registroFirma.trim() ? '<br>' + esc(I_.registroFirma) : '') + '</p></div>';
    return h;
  }
  function respAuditor(D) {
    var I_ = D.I, t = I_.entTerm || 'la Entidad', h = H2('Responsabilidades del auditor en relación con la auditoría de los estados financieros');
    var etica = 'Somos independientes de ' + t + ' de conformidad con el Código de Ética para Profesionales de la Contabilidad del Consejo de Normas Internacionales de Ética para Contadores (Código del IESBA) junto con los requerimientos de ética que son aplicables a nuestra auditoría de los estados financieros en Ecuador, y hemos cumplido con nuestras demás responsabilidades de ética de conformidad con estos requerimientos y con el Código del IESBA.';
    if (D.op === 'abstencion') {
      return h + P('Nuestra responsabilidad consiste en llevar a cabo una auditoría de los estados financieros de ' + D.ent + ' de conformidad con las Normas Internacionales de Auditoría (NIA) y emitir un informe de auditoría. Sin embargo, debido a los asuntos descritos en la sección «Fundamento de la abstención de opinión», no hemos podido obtener evidencia de auditoría suficiente y adecuada para proporcionar una base para una opinión de auditoría sobre estos estados financieros.') + P(etica);
    }
    h += P('Nuestros objetivos son obtener una seguridad razonable de que los estados financieros en su conjunto están libres de incorrección material, debida a fraude o error, y emitir un informe de auditoría que contiene nuestra opinión. Seguridad razonable es un alto grado de seguridad, pero no garantiza que una auditoría realizada de conformidad con las NIA siempre detecte una incorrección material cuando existe. Las incorrecciones pueden deberse a fraude o error y se consideran materiales si, individualmente o de forma agregada, puede preverse razonablemente que influyan en las decisiones económicas que los usuarios toman basándose en los estados financieros.');
    h += P('Como parte de una auditoría de conformidad con las NIA, aplicamos nuestro juicio profesional y mantenemos una actitud de escepticismo profesional durante toda la auditoría. También:');
    h += UL([
      'Identificamos y evaluamos los riesgos de incorrección material en los estados financieros, debida a fraude o error, diseñamos y aplicamos procedimientos de auditoría para responder a dichos riesgos, y obtenemos evidencia de auditoría suficiente y adecuada para proporcionar una base para nuestra opinión. El riesgo de no detectar una incorrección material debida a fraude es más elevado que en el caso de una incorrección material debida a error, ya que el fraude puede implicar colusión, falsificación, omisiones deliberadas, manifestaciones intencionadamente erróneas o la elusión del control interno.',
      'Obtenemos conocimiento del control interno relevante para la auditoría con el fin de diseñar procedimientos de auditoría que sean adecuados en función de las circunstancias, y no con la finalidad de expresar una opinión sobre la eficacia del control interno de ' + t + '.',
      'Evaluamos lo adecuado de las políticas contables aplicadas y la razonabilidad de las estimaciones contables y de la correspondiente información revelada por la Administración.',
      'Concluimos sobre lo adecuado de la utilización, por la Administración, del principio contable de empresa en funcionamiento y, basándonos en la evidencia de auditoría obtenida, concluimos sobre si existe o no una incertidumbre material relacionada con hechos o con condiciones que pueden generar dudas significativas sobre la capacidad de ' + t + ' para continuar como empresa en funcionamiento. Si concluimos que existe una incertidumbre material, se requiere que llamemos la atención en nuestro informe de auditoría sobre la correspondiente información revelada en los estados financieros o, si dicha información revelada no es adecuada, que expresemos una opinión modificada. Nuestras conclusiones se basan en la evidencia de auditoría obtenida hasta la fecha de nuestro informe de auditoría. Sin embargo, hechos o condiciones futuros pueden ser la causa de que ' + t + ' deje de ser una empresa en funcionamiento.',
      'Evaluamos la presentación global, la estructura y el contenido de los estados financieros, incluida la información revelada, y si los estados financieros representan las transacciones y hechos subyacentes de un modo que logren una presentación razonable.'
    ]);
    h += P('Nos comunicamos con ' + (I_.gobierno || 'los responsables del gobierno') + ' en relación con, entre otras cuestiones, el alcance y el momento de realización de la auditoría planificados y los hallazgos significativos de la auditoría, así como cualquier deficiencia significativa del control interno que identificamos en el transcurso de la auditoría.');
    if (kamActivo(D)) {
      h += P('También proporcionamos a ' + (I_.gobierno || 'los responsables del gobierno') + ' una declaración de que hemos cumplido los requerimientos de ética aplicables relativos a la independencia y les hemos comunicado todas las relaciones y demás cuestiones de las que se puede esperar razonablemente que pueden afectar a nuestra independencia y, en su caso, las correspondientes salvaguardas.');
      h += P('Entre los asuntos que han sido objeto de comunicación con ' + (I_.gobierno || 'los responsables del gobierno') + ', determinamos los que han sido de la mayor significatividad en la auditoría de los estados financieros del periodo actual y que son, en consecuencia, los asuntos clave de la auditoría. Describimos estos asuntos en nuestro informe de auditoría salvo que las disposiciones legales o reglamentarias prohíban revelar públicamente el asunto o, en circunstancias extremadamente poco frecuentes, determinemos que un asunto no se debería comunicar en nuestro informe porque cabe razonablemente esperar que las consecuencias adversas de hacerlo superarían los beneficios de interés público de tal comunicación.');
    }
    return h;
  }
  function docDictamen(D) {
    var I_ = D.I, op = D.op, t = I_.entTerm || 'la Entidad', fc = fechaLarga(I_.fechaCorte), marco = marcoTxt(I_), abst = op === 'abstencion', h = '';
    var estados = I_.estadosTxt.trim() || ('el estado de situación financiera al ' + fc + ', y los estados de resultado integral, de cambios en el patrimonio y de flujos de efectivo por el año terminado en esa fecha, así como las notas a los estados financieros, que incluyen un resumen de las políticas contables significativas');
    h += '<h1>Informe del auditor independiente</h1>';
    h += '<p class="jd-dest"><b>' + nl(I_.destinatario.trim() || PEND('destinatario del informe')) + '</b></p>';
    h += H2(OPH[op]);
    h += P((abst ? 'Fuimos contratados para auditar' : 'Hemos auditado') + ' los estados financieros de ' + D.ent + ' (' + t + '), que comprenden ' + estados + '.');
    h += P(opinionTxt(D, t, fc, marco));
    h += H2(FUH[op]);
    if (op !== 'no_modificada') h += paras(I_.fundamentoModif.trim() || autoFund(D));
    if (!abst) {
      h += P('Hemos llevado a cabo nuestra auditoría de conformidad con las Normas Internacionales de Auditoría (NIA). Nuestras responsabilidades de acuerdo con tales normas se describen más adelante en la sección «Responsabilidades del auditor en relación con la auditoría de los estados financieros» de nuestro informe. Somos independientes de ' + t + ' de conformidad con el Código de Ética para Profesionales de la Contabilidad del Consejo de Normas Internacionales de Ética para Contadores (Código del IESBA) junto con los requerimientos de ética que son aplicables a nuestra auditoría de los estados financieros en Ecuador, y hemos cumplido con nuestras demás responsabilidades de ética de conformidad con estos requerimientos y con el Código del IESBA. Consideramos que la evidencia de auditoría que hemos obtenido proporciona una base suficiente y adecuada para nuestra opinión' + (op === 'salvedades' ? ' con salvedades' : (op === 'adversa' ? ' adversa' : '')) + '.');
    }
    if (I_.negocio === 'incertidumbre_revelada' && !abst) {
      h += H2('Incertidumbre material relacionada con la empresa en funcionamiento');
      h += P('Llamamos la atención sobre ' + (I_.negocioNota.trim() || PEND('Nota de los estados financieros')) + ', que ' + (I_.negocioDesc.trim() || PEND('describa los hechos o condiciones y los planes de la Administración')) + ' Estos hechos o condiciones indican que existe una incertidumbre material que puede generar dudas significativas sobre la capacidad de ' + t + ' para continuar como empresa en funcionamiento. ' + (op === 'no_modificada' ? 'Nuestra opinión no ha sido modificada en relación con esta cuestión.' : ''));
    }
    I_.enfasis.forEach(function (e) {
      var tx = (e.texto || '').trim() || PEND('texto del párrafo de énfasis');
      h += H2((e.titulo || '').trim() || 'Énfasis en un asunto');
      h += P(tx + (/no ha sido modificada/i.test(tx) || op !== 'no_modificada' ? '' : ' Nuestra opinión no ha sido modificada en relación con este asunto.'));
    });
    if (kamActivo(D)) {
      h += H2('Asuntos clave de la auditoría');
      if (I_.kam.length) {
        h += P('Los asuntos clave de la auditoría son aquellos asuntos que, según nuestro juicio profesional, han sido de la mayor significatividad en nuestra auditoría de los estados financieros del periodo actual. Estos asuntos han sido tratados en el contexto de nuestra auditoría de los estados financieros en su conjunto y en la formación de nuestra opinión sobre éstos, y no expresamos una opinión por separado sobre esos asuntos.');
        I_.kam.forEach(function (k) {
          h += '<h3>' + nl(k.titulo.trim() || PEND('título del asunto clave')) + '</h3>' + paras(k.descripcion.trim() || PEND('descripción del asunto clave y por qué fue de la mayor significatividad')) + '<p><b>Cómo se abordó el asunto en la auditoría:</b></p>' + paras(k.respuesta.trim() || PEND('procedimientos aplicados para responder al asunto clave'));
        });
      } else {
        h += P((I_.negocio === 'incertidumbre_revelada' ? 'Además del asunto descrito en la sección «Incertidumbre material relacionada con la empresa en funcionamiento», hemos' : 'Hemos') + ' determinado que no existen otros asuntos clave de la auditoría que debamos comunicar en nuestro informe.');
      }
    }
    I_.otros.forEach(function (o) {
      h += H2((o.titulo || '').trim() || 'Otros asuntos') + paras((o.texto || '').trim() || PEND('texto del párrafo sobre otros asuntos'));
    });
    if (I_.otraInfo !== 'ninguna' && !abst) {
      var oi = 'La Administración es responsable de la otra información. La otra información comprende ' + (I_.otraInfoDesc.trim() || PEND('identifique la otra información')) + ', pero no incluye los estados financieros ni nuestro informe de auditoría correspondiente.\n\nNuestra opinión sobre los estados financieros no cubre la otra información y no expresamos ninguna forma de conclusión de aseguramiento sobre la misma.\n\nEn relación con nuestra auditoría de los estados financieros, nuestra responsabilidad consiste en leer la otra información y, al hacerlo, considerar si existe una incongruencia material entre la otra información y los estados financieros o el conocimiento que hemos obtenido en la auditoría, o si parece que existe una incorrección material en la otra información por otros motivos. Si, basándonos en el trabajo que hemos realizado, concluimos que existe una incorrección material en esta otra información, estamos obligados a informar de este hecho.\n\n';
      oi += I_.otraInfo === 'sin_incorreccion' ? 'No tenemos nada que informar a este respecto.' : (I_.otraInfoTxt.trim() || PEND('describa la incorrección material en la otra información (NIA 720, párr. 22)'));
      h += H2('Otra información') + paras(oi);
    }
    h += H2('Responsabilidades de la Administración y de los responsables del gobierno de ' + (I_.entTerm || 'la Entidad') + ' en relación con los estados financieros');
    h += P('La Administración es responsable de la preparación y presentación razonable de los estados financieros adjuntos de conformidad con ' + marco + ', y del control interno que la Administración considere necesario para permitir la preparación de estados financieros libres de incorrección material, debida a fraude o error.');
    h += P('En la preparación de los estados financieros, la Administración es responsable de la evaluación de la capacidad de ' + t + ' de continuar como empresa en funcionamiento, revelando, según corresponda, las cuestiones relacionadas con la empresa en funcionamiento y utilizando el principio contable de empresa en funcionamiento, excepto si la Administración tiene intención de liquidar ' + t + ' o de cesar sus operaciones, o bien no exista otra alternativa realista.');
    h += P(cap(I_.gobierno || 'los responsables del gobierno') + ' son responsables de la supervisión del proceso de información financiera de ' + t + '.');
    h += respAuditor(D);
    if (I_.legal) h += H2('Informe sobre otros requerimientos legales y reglamentarios') + paras(I_.legalTxt.trim() || PEND('requerimientos legales y reglamentarios aplicables y su conclusión (NIA 700, párr. 43-44)'));
    h += firmaHtml(D);
    return h;
  }
  function bloqueH(h, D, req) {
    var m = D.m, ci = clasif(h.impacto, m), rows = '';
    function f(l, v, rq) {
      var vv = String(v || '').trim(); if (!vv && !rq) return '';
      return '<tr><th>' + esc(l) + '</th><td>' + nl(vv || PEND('completar en el hallazgo H-' + pad3(h.num) + ' de la pestaña 4')) + '</td></tr>';
    }
    var plan = h.planAccion ? h.planAccion + '\nResponsable: ' + (h.planResp || 's/r') + ' · Plazo: ' + (h.planPlazo || 'sin plazo') + ' · Estado: ' + (PLAN[h.planEstado] || h.planEstado) : '';
    rows += f('Condición', h.condicion, req) + f('Criterio', h.criterio, false) + f('Causa', h.causa, false) + f('Efecto o riesgo potencial', h.efecto, req) + f('Recomendación', h.recomendacion, req) + f('Respuesta de la Administración', h.respuestaAdm, false) + f('Plan de acción acordado', plan, false);
    if (h.impacto > 0) rows += '<tr><th>Impacto económico</th><td>' + money(h.impacto) + ' (' + esc(ci.t) + ')</td></tr>';
    var tag = h.naturaleza === 'deficiencia' ? ' · ' + (CL265[h.clase265] || CL265['']) : '';
    return '<table class="jd-t"><tr><th colspan="2" class="jd-th">H-' + pad3(h.num) + ' · ' + esc(h.titulo || '(sin título)') + esc(tag) + '</th></tr>' + rows + '</table>';
  }
  function docCarta(D) {
    var I_ = D.I, t = I_.entTerm || 'la Entidad', fc = fechaLarga(I_.fechaCorte), h = '';
    h += '<h1>Comunicación de deficiencias del control interno</h1><p style="text-align:center;margin-top:-6pt"><i>(Norma Internacional de Auditoría 265)</i></p>';
    h += P((I_.ciudad.trim() || PEND('ciudad')) + ', ' + fechaLarga(I_.cartaFecha || I_.fecha));
    h += '<p><b>' + nl(I_.cartaDest.trim() || PEND('destinatario de la carta')) + '</b></p>';
    h += P('Ref.: Auditoría de los estados financieros de ' + D.ent + ' (RUC ' + D.S.ruc + ') por el año terminado el ' + fc + '.');
    h += P('De nuestra consideración:');
    h += P('En el marco de nuestra auditoría de los estados financieros de ' + D.ent + ' por el año terminado el ' + fc + ', y en cumplimiento de la NIA 265, comunicamos por escrito y de forma oportuna las deficiencias del control interno que hemos identificado y que, según nuestro juicio profesional, tienen la importancia suficiente para merecer la atención de la Administración y, en el caso de las deficiencias significativas, de ' + (I_.gobierno || 'los responsables del gobierno') + '.');
    h += UL([
      'El propósito de nuestra auditoría fue expresar una opinión sobre los estados financieros.',
      'En la auditoría consideramos el control interno relevante para la preparación y presentación razonable de los estados financieros con el fin de diseñar procedimientos de auditoría adecuados en las circunstancias, pero no para expresar una opinión sobre la eficacia del control interno de ' + t + '.',
      'Los asuntos que se comunican se limitan a las deficiencias que identificamos durante la auditoría y que concluimos son de la importancia suficiente para merecer su atención; por lo tanto, no constituyen una lista exhaustiva de todas las deficiencias que pudieran existir.'
    ]);
    h += H2('A. Deficiencias significativas del control interno');
    h += P('Una deficiencia significativa es una deficiencia, o una combinación de deficiencias, del control interno que, según nuestro juicio profesional, es de la importancia suficiente para merecer la atención de los responsables del gobierno.');
    h += D.sig.length ? D.sig.map(function (x) { return bloqueH(x, D, true); }).join('') : P('Durante nuestra auditoría no identificamos deficiencias del control interno clasificadas como significativas.');
    if (I_.cartaOtras) {
      h += H2('B. Otras deficiencias del control interno que merecen la atención de la Administración');
      if (D.sinClasif.length) h += P(PEND('clasifique ' + D.sinClasif.length + ' deficiencia(s) pendiente(s) como «Deficiencia» o «Deficiencia significativa» en la pestaña 4'));
      h += D.otras.length ? D.otras.map(function (x) { return bloqueH(x, D, false); }).join('') : P('No se registraron otras deficiencias del control interno que deban comunicarse.');
    }
    if (I_.cartaIncum) {
      h += H2('C. Posibles incumplimientos de leyes y reglamentos (NIA 250)');
      if (D.incum.length) h += P('En el curso de la auditoría identificamos los siguientes asuntos de posible incumplimiento de leyes y reglamentos, que se comunican para su evaluación y acción.') + D.incum.map(function (x) { return bloqueH(x, D, false); }).join('');
      else h += P('No se registraron asuntos de posible incumplimiento de leyes y reglamentos que deban comunicarse.');
    }
    h += H2('D. Incorrecciones identificadas durante la auditoría (NIA 450)');
    h += P('Las incorrecciones acumuladas durante la auditoría, su corrección por la Administración y su evaluación frente a la materialidad se resumen en el Anexo A de esta comunicación.');
    h += P('Agradecemos la colaboración recibida del personal de ' + D.ent + ' durante la auditoría y quedamos a su disposición para ampliar cualquiera de los asuntos aquí comunicados. Esta comunicación es para uso exclusivo de la Administración y de ' + (I_.gobierno || 'los responsables del gobierno') + ', y no debe ser distribuida ni utilizada por terceros sin nuestro consentimiento previo por escrito.');
    h += P('Atentamente,');
    h += firmaHtml(D);
    return h;
  }
  function tabla450(D, doc) {
    var m = D.m, rows = D.inc.map(function (z) {
      var h = z.h, ev = z.sinCuant ? 'Sin cuantificar' : (z.triv ? 'Claramente trivial · no acumulada' : z.c.t);
      return '<tr><td>H-' + pad3(h.num) + '</td><td>' + esc(h.titulo || '(sin título)') + '</td><td>' + esc(TIPO450[h.tipo450] || '—') + '</td><td class="jd-num" style="text-align:right">' + (h.impacto ? money(h.impacto) : '—') + '</td><td>' + esc(ev) + '</td><td>' + (h.corregida ? 'Sí' : 'No') + '</td></tr>';
    }).join('');
    return '<table' + (doc ? ' class="jd-t"' : '') + '><tr><th>N.º</th><th>Incorrección</th><th>Tipo</th><th>Importe (USD)</th><th>Evaluación</th><th>Corregida</th></tr>' + (rows || '<tr><td colspan="6">No se registraron incorrecciones.</td></tr>') + '</table>';
  }
  function lectura450(D) {
    var m = D.m, c = clasif(D.acumTot, m), pc = m.global ? (D.acumTot / m.global * 100).toFixed(1) + '%' : '—';
    var s = 'Las incorrecciones no corregidas acumuladas ascienden a ' + money(D.acumTot) + ', equivalentes al ' + pc + ' de la materialidad global (' + money(m.global) + '). Evaluación: ' + c.t.toLowerCase() + '.';
    if (c.nivel >= 4) s += ' Al superar la materialidad global, las incorrecciones son materiales: la opinión debe modificarse (NIA 450, párr. 11; NIA 705).';
    else if (c.nivel === 3) s += ' Superan la materialidad de ejecución: evalúe si debe revisarse la estrategia y los procedimientos de auditoría (NIA 450, párr. 5) y solicite su corrección a la Administración (NIA 450, párr. 8).';
    else if (c.nivel === 2) s += ' Superan el umbral de trivialidad: se comunican a la Administración solicitando su corrección (NIA 450, párr. 8).';
    return { texto: s, nivel: c.nivel, pc: pc };
  }
  function docAnexo(D) {
    var I_ = D.I, m = D.m, fc = fechaLarga(I_.fechaCorte), lec = lectura450(D), h = '';
    h += '<h1>Anexo A · Resumen de incorrecciones no corregidas</h1><p style="text-align:center;margin-top:-6pt"><i>(NIA 450 · Materialidad NIA 320)</i></p>';
    h += P('Entidad: ' + D.ent + ' · RUC ' + D.S.ruc + ' · Ejercicio terminado el ' + fc + '.');
    if (m.sinDatos) h += P(PEND('la materialidad no pudo calcularse; complete los datos del cliente (NIA 320)'));
    h += '<table class="jd-t"><tr><th>Materialidad global</th><th>Materialidad de ejecución</th><th>Umbral de trivialidad</th></tr><tr><td>' + money(m.global) + '</td><td>' + money(m.ejecucion) + '</td><td>' + money(m.trivialidad) + '</td></tr></table>';
    h += tabla450(D, true);
    h += '<table class="jd-t"><tr><th colspan="2" class="jd-th">Acumulación y evaluación</th></tr>' +
      '<tr><th>Incorrecciones corregidas por la Administración (superiores a la trivialidad)</th><td style="text-align:right">' + money(D.acumCorr) + '</td></tr>' +
      '<tr><th>Incorrecciones no corregidas acumuladas (superiores a la trivialidad)</th><td style="text-align:right">' + money(D.acumNC) + '</td></tr>' +
      (num(I_.incorrAnterior) ? '<tr><th>Incorrecciones no corregidas de periodos anteriores</th><td style="text-align:right">' + money(Math.abs(num(I_.incorrAnterior))) + '</td></tr>' : '') +
      '<tr><th>Total evaluado frente a la materialidad</th><td style="text-align:right"><b>' + money(D.acumTot) + '</b> (' + esc(lec.pc) + ' de la materialidad global)</td></tr>' +
      '<tr><th>Incorrecciones claramente triviales (no acumuladas; informativo)</th><td style="text-align:right">' + money(D.triv) + '</td></tr>' +
      '<tr><th>Incorrecciones no corregidas sin cuantificar</th><td style="text-align:right">' + D.nSinCuant + '</td></tr></table>';
    h += P(lec.texto);
    h += P('Los montos se registran en valor absoluto, sin compensar signos entre incorrecciones. Representación escrita de la Administración sobre los efectos de las incorrecciones no corregidas (NIA 450, párr. 14): ' + (I_.repObtenida ? 'obtenida.' : PEND('obtener la representación escrita de la Administración')));
    return h;
  }
  function construirPartes(D) {
    return { dictamen: '<div class="jd-sec">' + docDictamen(D) + '</div>', carta: '<div class="jd-sec">' + docCarta(D) + '</div>', anexo: '<div class="jd-sec">' + docAnexo(D) + '</div>' };
  }
  function cuerpo(partes, parte) {
    var o = [];
    if (parte === 'todo' || parte === 'dictamen') o.push(partes.dictamen);
    if (parte === 'todo' || parte === 'carta') o.push(partes.carta);
    if (parte === 'todo' || parte === 'anexo') o.push(partes.anexo);
    return o.join('<div class="jd-pb"><br clear="all" style="page-break-before:always;mso-break-type:page-break"></div>');
  }
  function bannerHtml(estado) {
    return estado === 'para_firma'
      ? '<div class="jd-banner ok">VERSIÓN PARA FIRMA · Aprobada para revisión final por el socio. Verifique que no queden campos pendientes.</div>'
      : '<div class="jd-banner">BORRADOR · Sujeto a revisión y aprobación del socio del encargo · No constituye un informe emitido</div>';
  }
  function selloHtml(snap) {
    if (!snap) return '<div class="jd-sello">Borrador sin sello de integridad. Use «Sellar versión» en el ERP (Auditoría Integral › 5. Informe NIA 700) para fijar esta versión con SHA-256.</div>';
    var hh = snap.contenido && snap.contenido.hallazgosCongelados;
    return '<div class="jd-sello"><b>SELLO DE INTEGRIDAD (SHA-256)</b><br>Versión v' + snap.version + ' · ' + esc(snap.sello) + '<br>Hash del contenido: ' + esc(snap.hash) + '<br>Encadenado a: ' + esc(snap.hashPrevio || 'Génesis') + '<br>Registro de hallazgos congelado: ' + esc(hh ? hh.hash : 'sin congelar') + '<br>Preparó: ' + esc(snap.usuario || '—') + '</div>';
  }
  function docHtml(partes, parte, meta) { return bannerHtml(meta.estado) + cuerpo(partes, parte) + selloHtml(meta.snap); }

  var DOC_CSS = [
    ".jdoc{font-family:'Times New Roman',Times,serif;font-size:11pt;line-height:1.45;color:#000;text-align:justify}",
    '.jdoc h1{font-size:14pt;text-align:center;margin:0 0 14pt;text-transform:uppercase}',
    '.jdoc h2{font-size:11.5pt;margin:16pt 0 6pt;text-align:left}.jdoc h3{font-size:11pt;margin:10pt 0 4pt;text-align:left}',
    '.jdoc p{margin:0 0 8pt}.jdoc ul{margin:0 0 8pt 18pt;padding:0}.jdoc li{margin:0 0 4pt}',
    '.jdoc table{width:100%;border-collapse:collapse;margin:0 0 10pt;font-size:10pt;text-align:left}',
    '.jdoc table th,.jdoc table td{border:1px solid #444;padding:3pt 5pt;vertical-align:top;background:#fff;color:#000}',
    '.jdoc table th{background:#eee;text-align:left}.jdoc table.jd-t th:first-child{width:28%}.jdoc table.jd-t th.jd-th{background:#d9e2ee;width:auto}',
    '.jdoc .jd-pend{background:#fde68a;color:#7c2d12}',
    '.jdoc .jd-banner{border:1px solid #b45309;background:#fffbeb;color:#92400e;font:bold 10pt Arial,sans-serif;padding:5pt 8pt;margin:0 0 12pt;text-align:center}.jdoc .jd-banner.ok{border-color:#047857;background:#ecfdf5;color:#065f46}',
    '.jdoc .jd-firma{margin-top:26pt;text-align:left}',
    '.jdoc .jd-sello{margin-top:22pt;border:1px solid #666;padding:6pt 8pt;font:8.5pt Consolas,monospace;word-break:break-all;text-align:left;background:#f8f8f8}',
    '.jdoc .jd-pb{height:0}@media screen{.jdoc .jd-pb{border-top:1px dashed #9ca3af;margin:20px 0}}'
  ].join('');
  var EXPORT_CSS = '@page{size:A4;margin:2.2cm 2cm}@page WordSection1{size:21.0cm 29.7cm;margin:2.2cm 2cm}div.WordSection1{page:WordSection1}@media print{.jdoc .jd-pb{border:0;margin:0;page-break-before:always}}' + DOC_CSS;

  function paginaCompleta(inner, titulo, word) {
    return (word ? '\ufeff' : '') + '<!DOCTYPE html><html lang="es"' + (word ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"' : '') + '><head><meta charset="utf-8"><title>' + esc(titulo) + '</title>' +
      (word ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' : '') +
      '<style>' + EXPORT_CSS + '</style></head><body><div class="jdoc WordSection1">' + inner + '</div></body></html>';
  }
  function descargar(nombre, mime, contenido) {
    var b = new Blob([contenido], { type: mime }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function imprimir(html) {
    var f = document.createElement('iframe'), hecho = false;
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    f.onload = function () {
      if (hecho) return; hecho = true;
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { say('No se pudo abrir el cuadro de impresión: ' + e.message, true); }
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 60000);
    };
    document.body.appendChild(f); f.srcdoc = html;
    say('En el cuadro de impresión elija «Guardar como PDF» como destino.');
  }
  function exportar(fmt, parte, snap) {
    var D = datos(); if (!D) return say('Abra un cliente con el encargo cargado.', true);
    var partes, meta;
    if (snap) { partes = snap.contenido.partes; meta = { estado: snap.estadoDoc, snap: snap }; }
    else { preparar(D); partes = D.partes; meta = { estado: D.estado, snap: null }; }
    parte = parte || 'todo';
    var inner = docHtml(partes, parte, meta), titulo = 'Informe del auditor independiente · ' + D.ent + ' · ' + D.S.anio;
    var nom = 'Informe_NIA700_' + D.S.ruc + '_' + D.S.anio + (parte !== 'todo' ? '_' + parte : '') + (snap ? '_v' + snap.version + '_sellado' : '_borrador');
    if (fmt === 'html') descargar(nom + '.html', 'text/html;charset=utf-8', paginaCompleta(inner, titulo, false));
    else if (fmt === 'word') descargar(nom + '.doc', 'application/msword', paginaCompleta(inner, titulo, true));
    else imprimir(paginaCompleta(inner, titulo, false));
    bitac('Auditoría · Informe exportado (' + fmt + ')', D.ent + ' · ' + (snap ? 'v' + snap.version : 'borrador'));
  }

  /* ===================== SELLO SHA-256 ===================== */
  function resumenInf(D) {
    return { opinion: D.op, opinionSugerida: D.sug.tipo, kam: kamActivo(D) ? D.I.kam.length : 0, significativas: D.sig.length, otrasDeficiencias: D.otras.length, incumplimientos: D.incum.length,
      incorrNoCorregidas: D.acumNC, incorrTotalEvaluado: D.acumTot, incorrTriviales: D.triv, materialidadGlobal: D.m.global, camposPendientes: D.pend };
  }
  async function sellar() {
    var D = datos(); if (!D) return say('Abra un cliente con el encargo cargado.', true);
    preparar(D);
    var altos = D.al.filter(function (z) { return z[0] === 'alto'; });
    if (altos.length && !confirm('Hay ' + altos.length + ' verificación(es) crítica(s) pendiente(s). ¿Sellar de todas formas esta versión como BORRADOR?')) return;
    var prev = SN[0] || null, fecha = iso(), hs = HS[0] || null, m = D.m;
    var contenido = {
      version: 'JAVTEFA-INF-1', encargo: { ruc: D.S.ruc, anio: D.S.anio, cliente: D.ent }, fecha: fecha, preparo: usuario(), hashPrevio: prev ? prev.hash : null, estadoDoc: D.estado,
      materialidad: { global: m.global, ejecucion: m.ejecucion, trivialidad: m.trivialidad, sinDatos: !!m.sinDatos }, resumen: resumenInf(D),
      hallazgosCongelados: hs ? { hash: hs.hash, fecha: hs.fecha, sello: hs.sello } : null,
      verificaciones: D.al.map(function (z) { return z[0] + ': ' + z[1]; }), config: JSON.parse(JSON.stringify(D.I)), partes: D.partes
    };
    var hash = await sha256(stable(contenido));
    var snap = { id: D.S.encId + '_INF_' + Date.now(), encId: D.S.encId, ruc: D.S.ruc, tipo: 'informe', version: SN.length + 1, fecha: fecha, sello: sello(fecha), usuario: usuario(), estadoDoc: D.estado, hash: hash, hashPrevio: prev ? prev.hash : null, opinion: D.op, resumen: contenido.resumen, contenido: contenido };
    await dbAdd('snapshots', snap); SN.unshift(snap);
    bitac('Auditoría · Informe sellado', D.ent + ' · v' + snap.version + ' · ' + hash.slice(0, 16));
    say('Informe sellado (v' + snap.version + '). SHA-256 ' + hash.slice(0, 12) + '…');
    actualizar(); notificar();
  }
  async function verificarSnap(id) {
    var i = SN.findIndex(function (s) { return s.id === id; }); if (i < 0) return;
    var s = SN[i], h = await sha256(stable(s.contenido)), okH = h === s.hash, ant = SN[i + 1], okC = !s.hashPrevio || (ant && ant.hash === s.hashPrevio);
    UI.ver[id] = okH && okC ? 'ok' : 'alt';
    say(okH && okC ? 'Versión íntegra y encadenada con la anterior.' : (!okH ? 'ALERTA: el contenido de la versión no coincide con su hash.' : 'ALERTA: la cadena con la versión previa está rota.'), !(okH && okC));
    actualizar();
  }

  /* ===================== ESTILOS DE LA INTERFAZ ===================== */
  function injectCss() {
    if (byId('jinf-css')) return;
    var s = document.createElement('style'); s.id = 'jinf-css';
    s.textContent = [
      '.jinf-b{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}.jinf-b.ok{background:#d1fae5;color:#065f46}.jinf-b.warn{background:#fef3c7;color:#92400e}.jinf-b.bad{background:#fee2e2;color:#991b1b}.jinf-b.mute{background:#e5e7eb;color:#374151}',
      '.jinf-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}',
      '.jinf-btn{background:#1e3a5f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer}.jinf-btn.sec{background:#e5e7eb;color:#1f2937}.jinf-btn.mini{padding:2px 8px;font-size:12px}',
      '.jinf-in{border:1px solid #d1d5db;border-radius:6px;padding:4px 6px;font-size:13px;max-width:100%;box-sizing:border-box}.jinf-w{width:100%}',
      '.jinf-ta{width:100%;min-height:70px;border:1px solid #d1d5db;border-radius:6px;padding:8px;font-size:13px;box-sizing:border-box}',
      '.jinf-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}.jinf-g label{display:block;font-size:12px;color:#4b5563;margin-bottom:2px}',
      '.jinf-chk{font-size:13px;color:#1f2937;display:flex;gap:6px;align-items:center}',
      '.jinf-item{border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin:8px 0;background:#f8fafc}',
      '.jinf-box{border:1px solid #1e3a5f;border-radius:8px;padding:8px 12px;margin:10px 0;background:#f8fafc;font-size:13px}.jinf-box ul{margin:4px 0 4px 18px;padding:0}',
      '.jinf-al{padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 0;border:1px solid}.jinf-al.alto{background:#fef2f2;border-color:#fca5a5}.jinf-al.medio{background:#fffbeb;border-color:#fcd34d}.jinf-al.info{background:#eff6ff;border-color:#bfdbfe}',
      '.jinf-tw{overflow-x:auto;margin-bottom:8px}.jinf-h{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;word-break:break-all}',
      '.jinf-paper{background:#fff;border:1px solid #cbd5e1;box-shadow:0 2px 8px rgba(0,0,0,.08);padding:28px 34px;max-width:860px;margin:8px auto;overflow-x:auto}',
      DOC_CSS
    ].join('');
    document.head.appendChild(s);
  }

  /* ===================== INTERFAZ ===================== */
  function kpiI(l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; }
  function fld(l, inner, vis) { return '<div' + (vis ? ' data-vis="' + vis + '"' : '') + '><label>' + esc(l) + '</label>' + inner + '</div>'; }
  function fi(l, c, type, extra, vis) { return fld(l, '<input class="jinf-in jinf-w" type="' + (type || 'text') + '" data-i="' + c + '" value="' + esc(I[c]) + '" ' + (extra || '') + '>', vis); }
  function ft(l, c, ph, vis) { return fld(l, '<textarea class="jinf-ta" data-i="' + c + '" placeholder="' + esc(ph || '') + '">' + esc(I[c]) + '</textarea>', vis); }
  function fs(l, c, map, vis) { return fld(l, '<select class="jinf-in jinf-w" data-i="' + c + '">' + opts(map, I[c]) + '</select>', vis); }
  function fc(l, c, vis) { return '<div' + (vis ? ' data-vis="' + vis + '"' : '') + '><label>&nbsp;</label><label class="jinf-chk"><input type="checkbox" data-i="' + c + '"' + (I[c] ? ' checked' : '') + '> ' + esc(l) + '</label></div>'; }

  var ETQ = { kam: 'Asunto clave', enfasis: 'Párrafo de énfasis', otros: 'Otro asunto' };
  function itemsHtml(l) {
    var A = I[l]; if (!A.length) return '<div class="sub">Sin elementos.</div>';
    function li(ix, f, label, val, area) {
      var a = 'data-l="' + l + '" data-ix="' + ix + '" data-f="' + f + '"';
      return '<div><label>' + esc(label) + '</label>' + (area ? '<textarea class="jinf-ta" ' + a + '>' + esc(val) + '</textarea>' : '<input class="jinf-in jinf-w" type="text" ' + a + ' value="' + esc(val) + '">') + '</div>';
    }
    return A.map(function (it, ix) {
      var campos = l === 'kam' ? li(ix, 'titulo', 'Título del asunto', it.titulo) + li(ix, 'descripcion', 'Descripción y por qué fue de la mayor significatividad', it.descripcion, true) + li(ix, 'respuesta', 'Cómo se abordó en la auditoría', it.respuesta, true)
        : l === 'enfasis' ? li(ix, 'titulo', 'Título (vacío = «Énfasis en un asunto»)', it.titulo) + li(ix, 'texto', 'Texto (debe remitir a la nota que revela el asunto)', it.texto, true)
        : li(ix, 'titulo', 'Título (vacío = «Otros asuntos»)', it.titulo) + li(ix, 'texto', 'Texto', it.texto, true);
      return '<div class="jinf-item"><div class="jinf-bar"><b>' + ETQ[l] + ' ' + (ix + 1) + '</b>' + (it.riesgoId ? '<span class="jinf-b mute">' + esc(it.riesgoId) + '</span>' : '') + '<button type="button" class="jinf-btn sec mini" data-a="del" data-l="' + l + '" data-ix="' + ix + '">Quitar</button></div><div class="jinf-g">' + campos + '</div></div>';
    }).join('');
  }
  function pintar(body) {
    var x = ctx();
    if (!x || !I) { body.innerHTML = '<div class="jaud-warn">Seleccione un cliente y espere a que el encargo termine de cargarse para preparar el informe.</div>'; return; }
    body.innerHTML = '<div class="jaud-warn">Este módulo genera un <b>borrador</b> del informe y de la carta de deficiencias a partir de los datos del encargo. El tipo de opinión, el carácter generalizado de los efectos, los asuntos clave y la redacción final son juicio profesional del auditor y deben ser aprobados por el socio antes de emitir. Los campos «[COMPLETAR: …]» quedan resaltados en el documento.</div>' +
      '<div id="jinf-res"></div>' +
      '<h3>1. Datos del informe</h3><div class="jinf-g">' + fs('Marco de información financiera', 'marco', MARCOS) + fi('Marco aplicable (si eligió «Otro»)', 'marcoTexto', 'text', '', 'marcootro') +
      fi('Término para referirse a la entidad', 'entTerm', 'text', 'placeholder="la Entidad / la Compañía"') + fi('Fecha de cierre de los estados financieros', 'fechaCorte', 'date') + fi('Destinatario del informe', 'destinatario') + fi('Gobierno corporativo (término)', 'gobierno') +
      ft('Estados financieros que comprende (vacío = texto estándar)', 'estadosTxt', 'el estado de situación financiera al…, los estados de resultado integral, de cambios en el patrimonio y de flujos de efectivo…') + '</div>' +
      '<h3>2. Opinión (NIA 700 / 705)</h3><div class="jinf-g"><div><label>Tipo de opinión</label><select class="jinf-in jinf-w" data-i="opinion"><option value="" id="jinf-opt-auto">Usar la sugerida por el módulo</option>' + opts(OPINIONES, I.opinion) + '</select></div>' +
      fc('Existe una limitación al alcance de la auditoría', 'hayLimitacion') + fc('Los efectos son generalizados (juicio del auditor)', 'generalizado') +
      fi('Incorrecciones no corregidas de periodos anteriores (USD)', 'incorrAnterior', 'number', 'min="0" step="0.01"') + fc('Representación escrita de la Administración obtenida (NIA 450 / 580)', 'repObtenida') + '</div>' +
      '<div class="jinf-g" style="margin-top:8px">' + ft('Descripción de la limitación al alcance y sus posibles efectos', 'limitacionTxt', 'Describa qué evidencia no pudo obtenerse y por qué', 'limit') +
      ft('Fundamento de la modificación (vacío = texto sugerido a partir de los hallazgos)', 'fundamentoModif', 'Describa el asunto y cuantifique su efecto si es practicable (NIA 705, párr. 21)', 'fund') + '</div>' +
      '<div class="jinf-bar" data-vis="fund"><button type="button" class="jinf-btn sec" data-a="fundsug">Cargar el texto sugerido para editarlo</button></div>' +
      '<h3>3. Empresa en funcionamiento (NIA 570)</h3><div class="jinf-g">' + fs('Conclusión', 'negocio', NEGOCIO) + fi('Nota de los estados financieros que lo revela', 'negocioNota', 'text', 'placeholder="la Nota 2"', 'gc') + ft('Hechos o condiciones y planes de la Administración', 'negocioDesc', 'Complete la frase del informe', 'gc') + '</div>' +
      '<h3>4. Asuntos clave de la auditoría (NIA 701)</h3><div class="jinf-g">' + fc('Entidad cotizada o de interés público (NIA 701 obligatoria)', 'cotizada') + fc('Comunicar asuntos clave de forma voluntaria', 'kamVoluntario') + '</div>' +
      '<div data-vis="kam"><div class="jinf-bar"><button type="button" class="jinf-btn sec" data-a="add" data-l="kam">Añadir asunto clave</button><button type="button" class="jinf-btn sec" data-a="kamsug" title="Importa los riesgos significativos de la matriz NIA 315">Importar desde riesgos significativos</button></div><div id="jinf-l-kam">' + itemsHtml('kam') + '</div></div>' +
      '<h3>5. Énfasis y otros asuntos (NIA 706)</h3><div class="jinf-bar"><button type="button" class="jinf-btn sec" data-a="add" data-l="enfasis">Añadir párrafo de énfasis</button><button type="button" class="jinf-btn sec" data-a="add" data-l="otros">Añadir párrafo de otros asuntos</button></div><div id="jinf-l-enfasis">' + itemsHtml('enfasis') + '</div><div id="jinf-l-otros">' + itemsHtml('otros') + '</div>' +
      '<h3>6. Otra información (NIA 720) y otros requerimientos legales</h3><div class="jinf-g">' + fs('Otra información', 'otraInfo', OTRAINFO) + fi('Qué comprende la otra información', 'otraInfoDesc', 'text', '', 'oi') + ft('Descripción de la incorrección material en la otra información', 'otraInfoTxt', '', 'oiinc') + fc('Incluir sección de otros requerimientos legales y reglamentarios', 'legal') + ft('Texto de otros requerimientos legales', 'legalTxt', '', 'leg') + '</div>' +
      '<h3>7. Firma y aprobación</h3><div class="jinf-g">' + fi('Ciudad de emisión', 'ciudad') + fi('Fecha del informe', 'fecha', 'date') + fi('Firma auditora', 'firma') + fi('Registro de la firma (p. ej., número de calificación)', 'registroFirma') + fi('Socio del encargo', 'socio') + fi('Registro profesional del socio', 'registroSocio') + fi('Aprobado por (socio o gerente que revisó)', 'aprobadoPor') + '</div>' +
      '<h3>8. Carta de deficiencias del control interno (NIA 265)</h3><div class="jinf-g">' + fi('Destinatario de la carta', 'cartaDest') + fi('Fecha de la carta (vacío = fecha del informe)', 'cartaFecha', 'date') + fc('Incluir otras deficiencias (no significativas)', 'cartaOtras') + fc('Incluir posibles incumplimientos (NIA 250)', 'cartaIncum') + '</div>' +
      '<div id="jinf-450"></div>' +
      '<h3>Vista previa, exportación y sello</h3><div class="jinf-bar"><select class="jinf-in" data-ui="parte">' + opts(PARTES, UI.parte) + '</select><button type="button" class="jinf-btn" data-a="sellar">Sellar versión (SHA-256)</button><button type="button" class="jinf-btn sec" data-a="exp" data-fmt="html">Exportar HTML</button><button type="button" class="jinf-btn sec" data-a="exp" data-fmt="word">Exportar Word</button><button type="button" class="jinf-btn sec" data-a="exp" data-fmt="pdf">Exportar PDF</button><button type="button" class="jinf-btn sec" data-a="cong" title="Congela el registro de hallazgos de la pestaña 4">Congelar hallazgos (SHA-256)</button></div>' +
      '<div id="jinf-prev"></div><h3>Versiones selladas</h3><div id="jinf-snaps"></div>';
    bind(body); actualizar();
  }

  function vis(k, D) {
    var I_ = D.I;
    return { marcootro: I_.marco === 'otro', limit: I_.hayLimitacion, fund: D.op !== 'no_modificada', gc: I_.negocio !== 'sin_incertidumbre', kam: I_.cotizada || I_.kamVoluntario, oi: I_.otraInfo !== 'ninguna', oiinc: I_.otraInfo === 'con_incorreccion', leg: I_.legal }[k];
  }
  function actualizar() {
    var body = byId('jaud-body'); if (!body || body.getAttribute('data-jinf') !== '1' || !byId('jinf-res')) return;
    var D = datos(); if (!D) { byId('jinf-res').innerHTML = '<div class="jaud-warn">Seleccione un cliente y espere a que el encargo termine de cargarse.</div>'; return; }
    preparar(D);
    var sug = D.sug, m = D.m, lec = lectura450(D), altos = D.al.filter(function (z) { return z[0] === 'alto'; }).length;
    var oa = byId('jinf-opt-auto'); if (oa) oa.textContent = 'Usar la sugerida por el módulo (' + (sug.tipo ? OPINIONES[sug.tipo] : 'no determinable') + ')';
    Array.prototype.forEach.call(body.querySelectorAll('[data-vis]'), function (e) { e.style.display = vis(e.getAttribute('data-vis'), D) ? '' : 'none'; });
    byId('jinf-res').innerHTML = '<div class="jaud-kpis">' + kpiI('Opinión del borrador', esc(OPINIONES[D.op])) + kpiI('Opinión sugerida', esc(sug.tipo ? OPINIONES[sug.tipo] : 'No determinable')) + kpiI('Deficiencias significativas', D.sig.length) +
      kpiI('Incorrecciones no corregidas', money(D.acumTot)) + kpiI('% de la materialidad global', lec.pc) + kpiI('Verificaciones críticas', altos) + kpiI('Estado del documento', D.estado === 'para_firma' ? 'Para firma' : 'Borrador') + kpiI('Versiones selladas', SN.length) + '</div>' +
      '<div class="jinf-box"><b>Opinión sugerida por el módulo:</b> ' + esc(sug.tipo ? OPINIONES[sug.tipo] : 'no determinable') + '<ul>' + sug.razones.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul><div class="sub" style="margin:0">La sugerencia aplica reglas mecánicas sobre materialidad, incorrecciones, limitación declarada y NIA 570. El tipo de opinión y la generalización de los efectos son juicio del auditor (NIA 705).</div></div>' +
      '<h3>Verificaciones previas a la emisión</h3>' + (D.al.length ? D.al.map(function (z) { return '<div class="jinf-al ' + z[0] + '">' + (z[0] === 'alto' ? '⚠ ' : '') + esc(z[1]) + '</div>'; }).join('') : '<div class="jinf-al info">Sin observaciones pendientes.</div>');
    byId('jinf-450').innerHTML = '<h3>Resumen de incorrecciones no corregidas (NIA 450 / 320)</h3><div class="jaud-kpis">' + kpiI('Materialidad global', m.sinDatos ? 'Sin datos' : money(m.global)) + kpiI('Materialidad de ejecución', m.sinDatos ? '—' : money(m.ejecucion)) + kpiI('Umbral de trivialidad', m.sinDatos ? '—' : money(m.trivialidad)) +
      kpiI('No corregidas acumuladas', money(D.acumNC)) + kpiI('Corregidas por la Administración', money(D.acumCorr)) + kpiI('Triviales (no acumuladas)', money(D.triv)) + kpiI('Sin cuantificar', D.nSinCuant) + '</div>' +
      '<div class="jinf-tw" style="margin-top:8px">' + tabla450(D, false) + '</div><div class="sub">' + esc(lec.texto) + '</div>';
    byId('jinf-prev').innerHTML = '<div class="jinf-paper"><div class="jdoc">' + docHtml(D.partes, UI.parte, { estado: D.estado, snap: null }) + '</div></div>';
    byId('jinf-snaps').innerHTML = snapsHtml();
  }
  function snapsHtml() {
    if (!SN.length) return '<div class="sub">Aún no hay versiones selladas. «Sellar versión» fija el texto completo del informe, la carta y el anexo con un hash SHA-256 encadenado a la versión anterior.</div>';
    return '<div class="jinf-tw"><table><tr><th>Versión</th><th>Sello</th><th>Preparó</th><th>Estado</th><th>Opinión</th><th>Resumen</th><th>SHA-256</th><th>Encadenada a</th><th></th></tr>' + SN.map(function (s) {
      var v = UI.ver[s.id] ? (UI.ver[s.id] === 'ok' ? ' <span class="jinf-b ok">Íntegra</span>' : ' <span class="jinf-b bad">ALTERADA</span>') : '', r = s.resumen || {};
      return '<tr><td>v' + s.version + '</td><td>' + esc(s.sello) + '</td><td>' + esc(s.usuario || '—') + '</td><td><span class="jinf-b ' + (s.estadoDoc === 'para_firma' ? 'ok' : 'warn') + '">' + (s.estadoDoc === 'para_firma' ? 'Para firma' : 'Borrador') + '</span></td><td>' + esc(OPINIONES[s.opinion] || s.opinion) + '</td><td>' + (r.significativas || 0) + ' def. significativas · no corregidas ' + money(r.incorrNoCorregidas || 0) + (r.camposPendientes ? ' · ' + r.camposPendientes + ' campo(s) pendiente(s)' : '') + '</td><td class="jinf-h">' + esc(s.hash) + '</td><td class="jinf-h">' + esc(s.hashPrevio ? s.hashPrevio.slice(0, 16) + '…' : 'Génesis') + '</td><td style="white-space:nowrap"><button type="button" class="jinf-btn sec mini" data-a="versnap" data-id="' + esc(s.id) + '">Verificar</button> <button type="button" class="jinf-btn sec mini" data-a="snapexp" data-fmt="html" data-id="' + esc(s.id) + '">HTML</button> <button type="button" class="jinf-btn sec mini" data-a="snapexp" data-fmt="word" data-id="' + esc(s.id) + '">Word</button> <button type="button" class="jinf-btn sec mini" data-a="snapexp" data-fmt="pdf" data-id="' + esc(s.id) + '">PDF</button>' + v + '</td></tr>';
    }).join('') + '</table></div>';
  }

  function bind(body) {
    if (body.__jinf) return; body.__jinf = 1;
    body.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b || !body.contains(b)) return;
      var a = b.getAttribute('data-a'), l = b.getAttribute('data-l'), ix = parseInt(b.getAttribute('data-ix'), 10), id = b.getAttribute('data-id'), fmt = b.getAttribute('data-fmt');
      if (a === 'add') {
        I[l].push(l === 'kam' ? { id: rid(), titulo: '', descripcion: '', respuesta: '', riesgoId: '' } : { id: rid(), titulo: l === 'enfasis' ? 'Énfasis en un asunto' : 'Otros asuntos', texto: '' });
        guardarSoon(); repintarLista(l); actualizar();
      } else if (a === 'del') { I[l].splice(ix, 1); guardarSoon(); repintarLista(l); actualizar(); }
      else if (a === 'kamsug') kamSugeridos();
      else if (a === 'fundsug') { var D = datos(); if (D) { preparar(D); I.fundamentoModif = autoFund(D); var t = body.querySelector('textarea[data-i="fundamentoModif"]'); if (t) t.value = I.fundamentoModif; guardarSoon(); actualizar(); } }
      else if (a === 'sellar') runP(sellar());
      else if (a === 'cong') runP(congelarHall());
      else if (a === 'exp') exportar(fmt, UI.parte);
      else if (a === 'versnap') runP(verificarSnap(id));
      else if (a === 'snapexp') { var s = SN.filter(function (z) { return z.id === id; })[0]; if (s) exportar(fmt, UI.parte, s); }
    });
    body.addEventListener('change', function (e) {
      var t = e.target; if (!t.getAttribute) return;
      var ui = t.getAttribute('data-ui'); if (ui === 'parte') { UI.parte = t.value; actualizar(); return; }
      var l = t.getAttribute('data-l');
      if (l) { var it = I[l][parseInt(t.getAttribute('data-ix'), 10)]; if (it) { it[t.getAttribute('data-f')] = t.value; guardarSoon(); actualizar(); } return; }
      var f = t.getAttribute('data-i'); if (!f) return;
      I[f] = t.type === 'checkbox' ? t.checked : (t.type === 'number' ? r2(Math.abs(Number(t.value) || 0)) : t.value);
      guardarSoon(); actualizar();
    });
  }
  function repintarLista(l) { var c = byId('jinf-l-' + l); if (c) c.innerHTML = itemsHtml(l); }
  function kamSugeridos() {
    var S = ctx(); if (!S) return;
    var ya = {}; I.kam.forEach(function (k) { if (k.riesgoId) ya[k.riesgoId] = 1; });
    var n = 0;
    (S.riesgos || []).filter(function (r) { return r.activo && r.significativo && !ya[r.riesgoId]; }).forEach(function (r) {
      I.kam.push({ id: rid(), riesgoId: r.riesgoId, titulo: r.titulo, descripcion: 'Riesgo significativo ' + r.riesgoId + ' (aserción: ' + r.asercion + '). ' + r.evidencia + ' ' + PEND('explique por qué este asunto fue de la mayor significatividad en la auditoría'), respuesta: '' });
      n++;
    });
    if (!n) return say('No hay riesgos significativos nuevos que importar.', true);
    guardarSoon(); repintarLista('kam'); actualizar(); say(n + ' asunto(s) clave sugerido(s). Redacte cómo se abordó cada uno en la auditoría.');
  }
  async function congelarHall() {
    var HL = window.JAVTEFA_HALLAZGOS; if (!HL) return say('El módulo de hallazgos no está cargado.', true);
    await HL.congelar(); await leerSnaps(); actualizar();
  }
  function notificar() { try { var D = datos(); if (D) { preparar(D); window.dispatchEvent(new CustomEvent('jv:auditoria-informe', { detail: { opinion: D.op, estado: D.estado, versiones: SN.length, pendientes: D.pend } })); } } catch (e) {} }

  /* ===================== PESTAÑA 5 · ENGANCHE ===================== */
  function firma() {
    var HL = window.JAVTEFA_HALLAZGOS, L = [];
    try { L = HL ? HL.listar() : []; } catch (e) {}
    var S = ctx();
    return stable({ e: S && S.encId, m: S && S.mat && S.mat.global, h: L.map(function (h) { return [h.id, h.actualizado]; }), hs: HS.map(function (s) { return s.id; }), sn: SN.map(function (s) { return s.id; }), r: S && S.enc && S.enc.actualizado });
  }
  function render(body) {
    body.innerHTML = '<div class="sub">Cargando informe…</div>';
    var tk = ++tokenCarga;
    cargar().then(function () { return window.JAVTEFA_HALLAZGOS ? window.JAVTEFA_HALLAZGOS.sincronizar({ avisar: false }) : null; }).then(function () {
      if (tk !== tokenCarga) return;
      lastSig = firma(); dirty = false; pintar(body);
    }).catch(function (e) { console.error('[Informe]', e); body.innerHTML = '<div class="jaud-warn">No se pudo preparar el informe: ' + esc(e && e.message) + '</div>'; });
  }
  function aplicarDom() {
    var b5 = document.querySelector('#' + CFG.secCliente + ' .jaud-tab[data-tab="5"]'); if (b5) b5.classList.remove('off');
    var body = byId('jaud-body'); if (!body) return;
    var on = document.querySelector('#' + CFG.secCliente + ' .jaud-tab.on'), t = on ? parseInt(on.getAttribute('data-tab'), 10) : -1;
    if (t === 5 && body.getAttribute('data-jinf') !== '1') { body.setAttribute('data-jinf', '1'); render(body); }
  }
  function refrescar() {
    var body = byId('jaud-body'); if (!body || body.getAttribute('data-jinf') !== '1') return;
    var a = document.activeElement; if (a && body.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var S = ctx(); if (S && (!I || I.encId !== S.encId)) return render(body);
    leerSnaps().then(function () { var s = firma(); if (s === lastSig && !dirty) return; lastSig = s; dirty = false; actualizar(); });
  }

  /* ===================== API / INICIO ===================== */
  var api = {
    version: '1.0',
    estado: function () { var D = datos(); if (!D) return null; preparar(D); return { opinion: D.op, sugerida: D.sug, verificaciones: D.al, estadoDoc: D.estado, resumen: resumenInf(D) }; },
    html: function (parte) { var D = datos(); if (!D) return ''; preparar(D); return docHtml(D.partes, parte || 'todo', { estado: D.estado, snap: null }); },
    informes: function () { return SN.map(function (s) { return { id: s.id, version: s.version, fecha: s.fecha, hash: s.hash, hashPrevio: s.hashPrevio, estadoDoc: s.estadoDoc, opinion: s.opinion, resumen: s.resumen }; }); },
    sellar: function () { return sellar(); },
    exportar: function (fmt, parte) { return exportar(fmt || 'html', parte || 'todo'); },
    abrir: function () {
      if (window.JAVTEFA_AUDITORIA) window.JAVTEFA_AUDITORIA.abrirCliente();
      setTimeout(function () { var b = document.querySelector('#' + CFG.secCliente + ' .jaud-tab[data-tab="5"]'); if (b) b.click(); }, 400);
    },
    __t: { clasif: clasif, stable: stable, sha256: sha256, fechaLarga: fechaLarga, sugerir: sugerir }
  };
  window.JAVTEFA_INFORME = api;

  function init() {
    injectCss();
    openAud().then(function () {
      setInterval(function () { try { refrescar(); } catch (e) { console.error('[Informe]', e); } }, CFG.pollMs);
      window.addEventListener('jv:auditoria-hallazgos', function () { dirty = true; });
      window.addEventListener('jv:auditoria-cumplimiento', function () { dirty = true; });
      window.addEventListener('jv:auditoria-totales', function () { dirty = true; });
      new MutationObserver(function () {
        if (obsPend) return;
        obsPend = requestAnimationFrame(function () { obsPend = 0; try { aplicarDom(); } catch (e) { console.error('[Informe]', e); } });
      }).observe(document.body, { childList: true, subtree: true });
      aplicarDom();
    }).catch(function (e) { console.error('[Informe] no se pudo iniciar IndexedDB', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
