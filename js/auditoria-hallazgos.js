/* JAVTEFA ERP · Auditoría Integral · Entrega 4
   Pestaña «4. Hallazgos NIA 265»: registro y gestión de hallazgos y deficiencias de control interno
   (NIA 265 / 450 / 250), importación automática desde marcas Ⓗ de las cédulas y desde incumplimientos y
   observaciones de la matriz de cumplimiento, impacto económico frente a la materialidad (NIA 320),
   plan de acción con responsable y plazo, y evidencias con SHA-256 (NIA 230).
   Cargar DESPUÉS de auditoria-integral.js, auditoria-cedulas.js y auditoria-cumplimiento.js.
   Persistencia: store 'hallazgos' (tipo hallazgo | evidencia) y 'snapshots' (tipo hallazgos) de javtefa_auditoria.
   No modifica los registros de las Entregas 1 a 3 (solo lectura). */
(function () {
  'use strict';
  if (window.__JHAL_LOADED__) return;
  window.__JHAL_LOADED__ = true;

  /* ===================== CONFIG ===================== */
  var CFG = { dbName: 'javtefa_auditoria', dbVersion: 1, secCliente: 'sec-cAuditoria', pollMs: 3000, maxBlob: 10 * 1024 * 1024 };
  var STORES = ['encargos', 'riesgos', 'fases', 'cedulas', 'cumplimiento', 'hallazgos', 'snapshots', 'cache_xml'];
  var ESTADOS = [['abierto', 'Abierto'], ['en_gestion', 'En gestión'], ['comunicado', 'Comunicado'], ['resuelto', 'Resuelto'], ['cerrado', 'Cerrado'], ['descartado', 'Descartado']];
  var NAT = { deficiencia: 'Deficiencia de control interno (NIA 265)', incorreccion: 'Incorrección (NIA 450)', incumplimiento: 'Incumplimiento de leyes (NIA 250)', otro: 'Otro asunto' };
  var CLASE265 = { '': 'Sin clasificar', deficiencia: 'Deficiencia', significativa: 'Deficiencia significativa' };
  var TIPO450 = { '': '—', facticas: 'Fáctica', juicio: 'De juicio', proyectada: 'Proyectada' };
  var IMP_TIPO = { cuantificado: 'Cuantificado', estimado: 'Estimado', no_cuantificable: 'No cuantificable' };
  var SEV = { alta: 'Alta', media: 'Media', baja: 'Baja' };
  var COMUNICADO = { '': 'Pendiente', administracion: 'Administración', gobierno: 'Gobierno corporativo', ambos: 'Administración y gobierno corporativo' };
  var PLAN = { sin_plan: 'Sin plan', pendiente: 'Pendiente', en_curso: 'En curso', implementado: 'Implementado', verificado: 'Verificado por el auditor' };
  var ORIGEN = { cedula: 'Cédula', cumplimiento: 'Cumplimiento', manual: 'Manual' };
  var ROLES = ['Socio de auditoría', 'Gerente de auditoría', 'Auditor sénior', 'Auditor asistente', 'Contador del cliente', 'Representante legal (cliente)', 'Oficial de cumplimiento (cliente)', 'Gerente financiero (cliente)'];
  var CEDULAS = ['T-1', 'T-2', 'T-3', 'T-4', 'T-5', 'T-6', 'T-7', 'C-1', 'D-1'];
  var CAMPOS_LOG = ['estado', 'severidad', 'naturaleza', 'clase265', 'tipo450', 'impacto', 'impactoTipo', 'comunicadoA', 'planEstado', 'planResp', 'planPlazo', 'corregida'];

  /* ===================== UTILIDADES ===================== */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) { try { return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n || 0); } catch (e) { return '$' + (n || 0).toFixed(2); } }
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
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function rid() { return Date.now() + '_' + Math.random().toString(36).slice(2, 6); }
  function estTxt(e) { var f = ESTADOS.filter(function (x) { return x[0] === e; })[0]; return f ? f[1] : e; }
  function runP(p) { Promise.resolve(p).catch(function (er) { console.error('[Hallazgos]', er); say('Error: ' + (er && er.message ? er.message : er), true); }); }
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
  function dbPut(s, o) { return dbOp(s, 'readwrite', function (st) { return st.put(o); }); }
  function dbAdd(s, o) { return dbOp(s, 'readwrite', function (st) { return st.add(o); }); } /* add: nunca sobrescribe */
  function dbByIdx(s, i, v) { return dbOp(s, 'readonly', function (st) { return st.index(i).getAll(v); }); }

  /* ===================== CONTEXTO (Entregas 1 a 3, solo lectura) ===================== */
  var H = null, UI = { fEst: '', fNat: '', fSev: '', fOri: '', det: null, ver: {} }, syncing = false, dirty = true, tokenCarga = 0, lastSig = '';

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
  function matActual(x) {
    var m = null;
    try { if (window.JAVTEFA_CEDULAS && x.S) m = window.JAVTEFA_CEDULAS.materialidad(x.S.anio); } catch (e) {}
    if (m && !m.sinDatos && m.global > 0) return m;
    return x.S && x.S.mat ? x.S.mat : { sinDatos: true, global: 0, ejecucion: 0, trivialidad: 0 };
  }
  function clasifImpacto(monto, m) {
    var a = Math.abs(Number(monto) || 0);
    if (!m || m.sinDatos) return { t: 'Materialidad no calculable', cls: 'pendiente', nivel: 0 };
    if (a <= 0.01) return { t: 'Sin impacto cuantificado', cls: 'pendiente', nivel: 0 };
    if (a <= m.trivialidad) return { t: 'Claramente trivial (NIA 450)', cls: 'cumple', nivel: 1 };
    if (a <= m.ejecucion) return { t: 'Supera trivialidad · acumulable', cls: 'observacion', nivel: 2 };
    if (a <= m.global) return { t: 'Supera materialidad de ejecución', cls: 'alta', nivel: 3 };
    return { t: 'Supera materialidad global', cls: 'incumple', nivel: 4 };
  }
  function sevSugerida(h, m) {
    if (h.naturaleza === 'incumplimiento' || h.clase265 === 'significativa') return 'alta';
    var n = clasifImpacto(h.impacto, m).nivel;
    return n >= 3 ? 'alta' : n === 2 ? 'media' : 'baja';
  }
  function vencido(h) { return !!(h.planPlazo && h.planPlazo < hoy() && ['implementado', 'verificado'].indexOf(h.planEstado) < 0 && ['cerrado', 'descartado', 'resuelto'].indexOf(h.estado) < 0); }
  function evActivas(hid) { return H ? H.ev.filter(function (v) { return v.hallazgoId === hid && !v.anulada; }) : []; }
  function lista() { return H ? Object.keys(H.items).map(function (k) { return H.items[k]; }).sort(function (a, b) { return a.num - b.num; }) : []; }

  /* ===================== CARGA Y PERSISTENCIA ===================== */
  async function cargar() {
    var tk = ++tokenCarga, x = ctx();
    if (!x.S) { H = null; return null; }
    var encId = x.S.encId;
    var rows = await dbByIdx('hallazgos', 'encId', encId).catch(function () { return []; });
    var snaps = await dbByIdx('snapshots', 'encId', encId).catch(function () { return []; });
    if (tk !== tokenCarga) return H;
    var n = { encId: encId, ruc: x.S.ruc, anio: x.S.anio, cliente: x.S.enc.cliente, items: {}, ev: [], snaps: [] };
    rows.forEach(function (r) { if (r.tipo === 'hallazgo') n.items[r.id] = r; else if (r.tipo === 'evidencia') n.ev.push(r); });
    n.ev.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    n.snaps = snaps.filter(function (s) { return s.tipo === 'hallazgos'; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    H = n; return H;
  }
  function hist(h, accion, detalle) { h.historial = h.historial || []; h.historial.push({ fecha: iso(), usuario: usuario(), accion: accion, detalle: detalle || '' }); }
  function guardar(h) { h.actualizado = iso(); return dbPut('hallazgos', h); }
  function siguienteNum() { var m = 0; Object.keys(H.items).forEach(function (k) { if (H.items[k].num > m) m = H.items[k].num; }); return m + 1; }
  function nuevoRegistro(id, num, b) {
    var f = iso();
    var h = { id: id, tipo: 'hallazgo', encId: H.encId, ruc: H.ruc, anio: H.anio, num: num, origen: b.origen || 'manual', origenKey: b.origenKey || '', origenVigente: true,
      titulo: b.titulo || '', condicion: b.condicion || '', criterio: b.criterio || '', causa: '', efecto: '', recomendacion: '',
      naturaleza: b.naturaleza || 'deficiencia', clase265: '', tipo450: b.naturaleza === 'incorreccion' ? 'facticas' : '', corregida: false,
      impacto: Number(b.impacto) || 0, impactoTipo: b.impacto ? 'estimado' : 'no_cuantificable', severidad: 'baja',
      riesgos: b.riesgos || [], cedula: b.cedula || '', normaId: b.normaId || '', controlId: b.controlId || '',
      estado: 'abierto', comunicadoA: '', fechaComunicacion: '', respuestaAdm: '',
      planAccion: '', planResp: b.planResp || '', planPlazo: '', planEstado: 'sin_plan', planFechaImpl: '', planVerificadoPor: '', planFechaVerif: '',
      notaCierre: '', motivoDescarte: '', historial: [], creado: f, creadoPor: usuario(), actualizado: f };
    h.severidad = b.severidad || sevSugerida(h, b.mat);
    hist(h, 'Creado', (ORIGEN[h.origen] || h.origen) + (h.origenKey ? ' · ' + h.origenKey : ''));
    return h;
  }

  /* ===================== IMPORTACIÓN AUTOMÁTICA ===================== */
  function natCed(code, sym, dif) {
    if (sym === '⚠' || code === 'T-3' || code === 'T-4' || code === 'T-5') return 'incumplimiento';
    if (code === 'T-7' || code === 'C-1') return 'deficiencia';
    return dif ? 'incorreccion' : 'deficiencia';
  }
  function filaTxt(mk) {
    var p = mk.split('|'), tb = p.shift(), k = p.join('|');
    return 'tabla «' + tb + '», fila ' + (k.length > 20 ? k.slice(0, 6) + '…' + k.slice(-8) : k);
  }
  function candidatosCedulas(x, conCand) {
    var out = [], vig = {};
    Object.keys(x.ced).forEach(function (code) {
      var rec = x.ced[code], marcas = rec.marcas || {}, dif = rec.dif != null && isFinite(rec.dif) ? Math.abs(Number(rec.dif)) : 0, nom = code + ' · ' + (rec.nombre || '');
      Object.keys(marcas).forEach(function (mk) {
        var a = marcas[mk] || [], tieneH = a.indexOf('Ⓗ') >= 0, tieneW = a.indexOf('⚠') >= 0; if (!tieneH && !tieneW) return;
        var key = 'CED|' + code + '|' + mk; vig[key] = 1;
        if (!tieneH && !conCand) return;
        var sym = tieneH ? 'Ⓗ' : '⚠', nota = (rec.notasFila || {})[mk] || '';
        out.push({ key: key, b: { origen: 'cedula', origenKey: key, titulo: 'Cédula ' + code + ' · ' + filaTxt(mk), condicion: (nota ? nota + '\n' : '') + 'Fila marcada con ' + sym + ' en la cédula ' + nom + '.', naturaleza: natCed(code, sym, 0), cedula: code, riesgos: [] } });
      });
      if ((rec.marcasCedula || []).indexOf('Ⓗ') >= 0) {
        var kc = 'CED|' + code + '|*'; vig[kc] = 1;
        out.push({ key: kc, b: { origen: 'cedula', origenKey: kc, titulo: 'Cédula ' + code + ' · hallazgo a nivel de cédula', condicion: (rec.notas ? rec.notas + '\n' : '') + 'Cédula ' + nom + ' marcada con Ⓗ' + (dif ? '. Diferencia registrada en la cédula: ' + money(dif) + '.' : '.'), naturaleza: natCed(code, 'Ⓗ', dif), cedula: code, impacto: dif, riesgos: [] } });
      }
    });
    return { out: out, vig: vig };
  }
  async function leerControles(encId) {
    var rows = await dbByIdx('cumplimiento', 'encId', encId).catch(function () { return []; }), m = {};
    rows.forEach(function (r) { if (r.tipo === 'control') m[r.ctrlId] = { estadoManual: r.estadoManual, nota: r.nota, responsable: r.responsable }; });
    return m;
  }
  function estadoControl(c, rec, x) {
    if (rec && rec.estadoManual) return { estado: rec.estadoManual, detalle: rec.nota || '', origen: 'manual' };
    var au = null;
    try { au = window.JAVTEFA_CUMPLIMIENTO && window.JAVTEFA_CUMPLIMIENTO.__t.evalAuto(c, x); } catch (e) {}
    return au ? { estado: au.estado, detalle: au.detalle || '', origen: 'auto' } : { estado: 'pendiente', detalle: '', origen: 'manual' };
  }
  async function candidatosCumplimiento(x) {
    var out = [], vig = {}; if (!window.JAVTEFA_CUMPLIMIENTO) return { out: out, vig: vig, sin: true };
    var recs = await leerControles(x.S.encId), mz = window.JAVTEFA_CUMPLIMIENTO.matriz();
    mz.controles.forEach(function (c) {
      var rec = recs[c.id], e = estadoControl(c, rec, x); if (e.estado !== 'incumple' && e.estado !== 'observacion') return;
      var key = 'CUM|' + c.id, nm = mz.normas.filter(function (n) { return n.id === c.norma; })[0]; vig[key] = 1;
      var inc = e.estado === 'incumple';
      out.push({ key: key, b: { origen: 'cumplimiento', origenKey: key, titulo: 'Control ' + c.id + ': ' + (c.texto.length > 110 ? c.texto.slice(0, 107) + '…' : c.texto), condicion: 'Control evaluado como «' + (inc ? 'Incumple' : 'Con observación') + '» (' + (e.origen === 'auto' ? 'resultado automático' : 'evaluación del auditor') + ').' + (e.detalle ? '\n' + e.detalle : ''),
        criterio: nm ? nm.titulo + ' — ' + nm.ref : '', naturaleza: inc ? 'incumplimiento' : 'deficiencia', severidad: inc ? 'alta' : (c.crit === 'alta' ? 'media' : 'baja'), cedula: c.cedula || '', riesgos: c.riesgos.slice(), normaId: c.norma, controlId: c.id, planResp: (rec && rec.responsable) || c.resp } });
    });
    return { out: out, vig: vig, sin: false };
  }
  async function sincronizar(o) {
    o = o || {}; if (syncing) return null; syncing = true;
    try {
      var x = ctx(); if (!x.S) return null;
      if (!H || H.encId !== x.S.encId) await cargar(); if (!H) return null;
      var m = matActual(x), ced = candidatosCedulas(x, !!o.candidatos), cum = await candidatosCumplimiento(x), all = ced.out.concat(cum.out), vig = Object.assign({}, ced.vig, cum.vig);
      var nuevos = 0, cambios = 0, num = siguienteNum();
      for (var i = 0; i < all.length; i++) {
        var id = H.encId + '_H_' + (await sha256(all[i].key)).slice(0, 12), ex = H.items[id];
        if (!ex) { all[i].b.mat = m; var h = nuevoRegistro(id, num++, all[i].b); await dbAdd('hallazgos', h); H.items[id] = h; nuevos++; }
        else if (ex.origenVigente === false) { ex.origenVigente = true; hist(ex, 'Origen vigente', 'La marca o incumplimiento de origen reapareció.'); await guardar(ex); cambios++; }
      }
      for (var k in H.items) {
        var it = H.items[k]; if (it.origen === 'manual' || !it.origenKey) continue;
        if (!vig[it.origenKey] && it.origenVigente !== false && !(it.origen === 'cumplimiento' && cum.sin)) { it.origenVigente = false; hist(it, 'Origen no vigente', 'La marca o el incumplimiento de origen ya no está activo. Revise si procede descartar o cerrar.'); await guardar(it); cambios++; }
      }
      dirty = false;
      if (nuevos) { bitac('Auditoría · Hallazgos importados', nuevos + ' · ' + (H.cliente || '')); if (o.avisar) say(nuevos + ' hallazgo(s) importado(s) desde cédulas y cumplimiento.'); }
      else if (o.avisar) say(cambios ? 'Sincronizado: ' + cambios + ' hallazgo(s) actualizado(s) en su vigencia de origen.' : 'Sin hallazgos nuevos que importar.');
      if (cum.sin && o.avisar) say('La matriz de cumplimiento (Entrega 3) no está cargada: solo se importaron cédulas.', true);
      if (nuevos || cambios) notificar();
      return { nuevos: nuevos, cambios: cambios };
    } finally { syncing = false; }
  }

  /* ===================== ACCIONES ===================== */
  async function setCampo(hid, f, v) {
    var h = H.items[hid]; if (!h) return;
    if (f === 'riesgos') v = String(v).split(/[,;\s]+/).map(function (z) { return z.trim().toUpperCase(); }).filter(Boolean);
    if (f === 'impacto') v = r2(Math.abs(Number(String(v).replace(/[^0-9.\-]/g, '')) || 0));
    var ant = h[f]; if (stable(ant) === stable(v)) return;
    if (f === 'estado') return cambiarEstado(h, v);
    if (f === 'planEstado' && v === 'verificado') {
      if (!evActivas(hid).length) { say('Para marcar el plan como «Verificado» adjunte antes la evidencia (SHA-256).', true); return pintar(); }
      if (!(h.planVerificadoPor || '').trim()) { say('Registre quién verifica el plan (campo «Verificado por»).', true); return pintar(); }
      h.planFechaVerif = iso();
    }
    if (f === 'planEstado' && v === 'implementado' && !h.planFechaImpl) h.planFechaImpl = hoy();
    h[f] = v;
    if (f === 'naturaleza') { if (v !== 'deficiencia') h.clase265 = ''; if (v === 'incorreccion' && !h.tipo450) h.tipo450 = 'facticas'; if (v !== 'incorreccion') { h.tipo450 = ''; h.corregida = false; } }
    if (f === 'impacto' && h.impactoTipo === 'no_cuantificable' && v) h.impactoTipo = 'estimado';
    if (f === 'planAccion' && v && h.planEstado === 'sin_plan') h.planEstado = 'pendiente';
    if (CAMPOS_LOG.indexOf(f) >= 0) hist(h, 'Cambio · ' + f, (Array.isArray(ant) ? ant.join(',') : ant) + ' → ' + (Array.isArray(v) ? v.join(',') : v)); else hist(h, 'Edición', f);
    await guardar(h); pintar(); notificar();
  }
  async function cambiarEstado(h, v) {
    var n = evActivas(h.id).length;
    if (v === 'comunicado') {
      if (!h.comunicadoA) { say('Indique a quién se comunicó (administración o gobierno corporativo) antes de marcar «Comunicado».', true); return pintar(); }
      if (!h.fechaComunicacion) { say('Registre la fecha de comunicación.', true); return pintar(); }
      if (h.naturaleza === 'deficiencia' && !h.clase265) { say('Clasifique la deficiencia (NIA 265) antes de comunicarla.', true); return pintar(); }
      if (h.clase265 === 'significativa' && h.comunicadoA === 'administracion') { say('NIA 265: las deficiencias significativas se comunican por escrito también a los responsables del gobierno corporativo.', true); return pintar(); }
    }
    if (v === 'resuelto' || v === 'cerrado') {
      if (['implementado', 'verificado'].indexOf(h.planEstado) < 0) { say('El plan de acción debe estar «Implementado» o «Verificado» para ' + (v === 'cerrado' ? 'cerrar' : 'resolver') + ' el hallazgo.', true); return pintar(); }
      if (!n) { say('Adjunte al menos una evidencia con SHA-256 antes de ' + (v === 'cerrado' ? 'cerrar' : 'resolver') + ' el hallazgo.', true); UI.det = h.id; return pintar(); }
    }
    if (v === 'cerrado') {
      if (h.planEstado !== 'verificado') { say('Para cerrar, el auditor debe verificar el plan (estado «Verificado por el auditor»).', true); return pintar(); }
      if (!(h.notaCierre || '').trim()) { say('Registre la nota de cierre con la conclusión del auditor.', true); UI.det = h.id; return pintar(); }
    }
    if (v === 'descartado' && !(h.motivoDescarte || '').trim()) { say('Registre el motivo del descarte antes de descartar el hallazgo.', true); UI.det = h.id; return pintar(); }
    var ant = h.estado; h.estado = v; hist(h, 'Estado', ant + ' → ' + v);
    await guardar(h); bitac('Auditoría · Hallazgo H-' + pad3(h.num), ant + ' → ' + v + ' · ' + (H.cliente || '')); pintar(); notificar();
  }
  async function nuevoManual() {
    var t = prompt('Título del hallazgo:', ''); if (!t || !t.trim()) return;
    var x = ctx(), h = nuevoRegistro(H.encId + '_H_M' + rid(), siguienteNum(), { origen: 'manual', titulo: t.trim(), mat: matActual(x) });
    await dbAdd('hallazgos', h); H.items[h.id] = h; UI.det = h.id; bitac('Auditoría · Hallazgo manual', 'H-' + pad3(h.num) + ' · ' + (H.cliente || '')); pintar(); notificar();
    setTimeout(function () { var el = document.getElementById('jch-det'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }
  function elegir(multi) {
    return new Promise(function (resolve) {
      var i = document.createElement('input'); i.type = 'file'; i.multiple = !!multi; i.style.display = 'none';
      i.onchange = function () { resolve(Array.from(i.files || [])); i.remove(); };
      i.addEventListener('cancel', function () { resolve([]); i.remove(); });
      document.body.appendChild(i); i.click();
    });
  }
  async function agregarArchivos(hid) {
    var files = await elegir(true); if (!files.length) return;
    var desc = prompt('Descripción breve de la evidencia (opcional):', '') || '', n = 0, dup = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i], buf = new Uint8Array(await f.arrayBuffer()), h = await sha256(buf);
      if (evActivas(hid).some(function (v) { return v.sha256 === h; })) { dup++; continue; }
      var fecha = iso(), ev = { id: H.encId + '_HEV_' + hid.slice(-14) + '_' + rid(), tipo: 'evidencia', clase: 'archivo', encId: H.encId, ruc: H.ruc, anio: H.anio, hallazgoId: hid, nombre: f.name, descripcion: desc, mime: f.type || '', tamano: f.size, sha256: h, fecha: fecha, sello: sello(fecha), usuario: usuario(), blob: f.size <= CFG.maxBlob ? new Blob([buf], { type: f.type || 'application/octet-stream' }) : null, sinCopia: f.size > CFG.maxBlob, anulada: false };
      await dbAdd('hallazgos', ev); H.ev.unshift(ev); n++; bitac('Auditoría · Evidencia de hallazgo', 'H-' + pad3(H.items[hid].num) + ' · ' + f.name + ' · ' + h.slice(0, 16));
    }
    say(n ? n + ' evidencia(s) registrada(s) con SHA-256.' + (dup ? ' ' + dup + ' duplicada(s) omitida(s).' : '') : 'Las evidencias ya estaban registradas en este hallazgo.', !n); pintar(); notificar();
  }
  async function agregarReferencia(hid) {
    var t = prompt('Referencia o nota de evidencia (n.º de acuse, comunicación, enlace, ubicación del documento):', ''); if (!t || !t.trim()) return;
    var fecha = iso(), h = await sha256(stable({ c: hid, t: t.trim(), f: fecha }));
    var ev = { id: H.encId + '_HEV_' + hid.slice(-14) + '_' + rid(), tipo: 'evidencia', clase: 'referencia', encId: H.encId, ruc: H.ruc, anio: H.anio, hallazgoId: hid, nombre: 'Referencia', descripcion: t.trim(), mime: '', tamano: t.trim().length, sha256: h, fecha: fecha, sello: sello(fecha), usuario: usuario(), blob: null, sinCopia: false, anulada: false };
    await dbAdd('hallazgos', ev); H.ev.unshift(ev); say('Referencia registrada con SHA-256.'); pintar(); notificar();
  }
  async function verificarEv(id) {
    var ev = H.ev.filter(function (v) { return v.id === id; })[0]; if (!ev) return; var h;
    if (ev.clase === 'referencia') h = await sha256(stable({ c: ev.hallazgoId, t: ev.descripcion, f: ev.fecha }));
    else if (ev.blob) h = await sha256(new Uint8Array(await ev.blob.arrayBuffer()));
    else { var f = (await elegir(false))[0]; if (!f) return; h = await sha256(new Uint8Array(await f.arrayBuffer())); }
    var ok = h === ev.sha256; UI.ver[id] = ok ? 'ok' : 'alt'; say(ok ? 'Integridad verificada: el hash coincide.' : 'ALERTA: el contenido NO coincide con el hash registrado.', !ok); pintar();
  }
  function descargarEv(id) {
    var ev = H.ev.filter(function (v) { return v.id === id; })[0]; if (!ev || !ev.blob) return;
    var u = URL.createObjectURL(ev.blob), a = document.createElement('a'); a.href = u; a.download = ev.nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  async function anularEv(id) {
    var ev = H.ev.filter(function (v) { return v.id === id; })[0]; if (!ev) return;
    var m = prompt('Motivo de la anulación (la evidencia se conserva en el historial, no se elimina):', ''); if (!m || !m.trim()) return;
    ev.anulada = true; ev.motivoAnulacion = m.trim(); ev.fechaAnulacion = iso(); ev.anuladaPor = usuario(); await dbPut('hallazgos', ev);
    var h = H.items[ev.hallazgoId];
    if (h && !evActivas(h.id).length && (h.planEstado === 'verificado' || h.estado === 'cerrado' || h.estado === 'resuelto')) {
      if (h.planEstado === 'verificado') h.planEstado = 'implementado'; if (h.estado === 'cerrado' || h.estado === 'resuelto') h.estado = 'en_gestion';
      hist(h, 'Reabierto', 'Se anuló la última evidencia vigente.'); await guardar(h); say('Se anuló la última evidencia: el hallazgo volvió a «En gestión».', true);
    }
    pintar(); notificar();
  }

  /* ===================== RESUMEN, SNAPSHOTS Y CSV ===================== */
  function resumen(x) {
    var m = matActual(x), L = lista().filter(function (h) { return h.estado !== 'descartado'; });
    var abiertos = L.filter(function (h) { return ['cerrado', 'resuelto'].indexOf(h.estado) < 0; });
    var inc = L.filter(function (h) { return h.naturaleza === 'incorreccion' && clasifImpacto(h.impacto, m).nivel !== 1 && h.impacto > 0; });
    var noCorr = r2(inc.filter(function (h) { return !h.corregida; }).reduce(function (s, h) { return s + h.impacto; }, 0));
    var corr = r2(inc.filter(function (h) { return h.corregida; }).reduce(function (s, h) { return s + h.impacto; }, 0));
    var o = { total: L.length, abiertos: abiertos.length, cerrados: L.filter(function (h) { return h.estado === 'cerrado'; }).length, descartados: lista().length - L.length,
      significativas: L.filter(function (h) { return h.clase265 === 'significativa'; }).length, sinClasificar: L.filter(function (h) { return h.naturaleza === 'deficiencia' && !h.clase265; }).length,
      incumplimientos: L.filter(function (h) { return h.naturaleza === 'incumplimiento'; }).length, altas: abiertos.filter(function (h) { return h.severidad === 'alta'; }).length,
      vencidos: L.filter(vencido).length, sinComunicar: abiertos.filter(function (h) { return h.clase265 === 'significativa' && h.estado !== 'comunicado'; }).length,
      sinPlanAltos: abiertos.filter(function (h) { return h.severidad === 'alta' && h.planEstado === 'sin_plan'; }).length, noVigentes: abiertos.filter(function (h) { return h.origenVigente === false; }).length,
      incorrNoCorregidas: noCorr, incorrCorregidas: corr, materialidad: m,
      impactoTotal: r2(L.reduce(function (s, h) { return s + (h.impacto || 0); }, 0)) };
    o.pctCierre = o.total ? Math.round(o.cerrados / o.total * 100) : 0;
    o.lecturaNia450 = clasifImpacto(noCorr, m);
    return o;
  }
  async function congelar() {
    var x = ctx(); if (!x.S || !H) return say('Abra un cliente con el encargo cargado.', true);
    var prev = H.snaps[0] || null, fecha = iso(), rs = resumen(x), m = matActual(x);
    var items = lista().map(function (h) {
      var c = Object.assign({}, h); delete c.historial;
      c.evidencias = H.ev.filter(function (v) { return v.hallazgoId === h.id && !v.anulada; }).map(function (v) { return { id: v.id, nombre: v.nombre, clase: v.clase, sha256: v.sha256, fecha: v.fecha }; });
      c.impactoVsMaterialidad = clasifImpacto(h.impacto, m).t; return c;
    });
    var contenido = { version: 'JAVTEFA-HALL-1', encargo: { ruc: H.ruc, anio: H.anio, cliente: H.cliente }, fecha: fecha, preparo: usuario(), hashPrevio: prev ? prev.hash : null,
      materialidad: { global: m.global, ejecucion: m.ejecucion, trivialidad: m.trivialidad, sinDatos: !!m.sinDatos },
      resumen: { total: rs.total, abiertos: rs.abiertos, cerrados: rs.cerrados, significativas: rs.significativas, incumplimientos: rs.incumplimientos, incorrNoCorregidas: rs.incorrNoCorregidas, incorrCorregidas: rs.incorrCorregidas }, hallazgos: items };
    var hash = await sha256(stable(contenido));
    var snap = { id: H.encId + '_HALL_' + Date.now(), encId: H.encId, ruc: H.ruc, tipo: 'hallazgos', fecha: fecha, sello: sello(fecha), usuario: usuario(), hash: hash, hashPrevio: prev ? prev.hash : null, resumen: contenido.resumen, contenido: contenido };
    await dbAdd('snapshots', snap); H.snaps.unshift(snap); bitac('Auditoría · Hallazgos congelados', (H.cliente || '') + ' · ' + hash.slice(0, 16)); say('Registro de hallazgos congelado. SHA-256 ' + hash.slice(0, 12) + '…'); pintar(); notificar();
  }
  async function verificarSnap(id) {
    var i = H.snaps.findIndex(function (s) { return s.id === id; }); if (i < 0) return;
    var s = H.snaps[i], h = await sha256(stable(s.contenido)), okH = h === s.hash, ant = H.snaps[i + 1], okC = !s.hashPrevio || (ant && ant.hash === s.hashPrevio);
    UI.ver[id] = okH && okC ? 'ok' : 'alt';
    say(okH && okC ? 'Instantánea íntegra y encadenada con la anterior.' : (!okH ? 'ALERTA: el contenido de la instantánea no coincide con su hash.' : 'ALERTA: la cadena con la instantánea previa está rota.'), !(okH && okC)); pintar();
  }
  function exportarCsv() {
    var x = ctx(), m = matActual(x), q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var rows = [['N.º', 'Origen', 'Título', 'Naturaleza', 'Clasificación NIA 265', 'Tipo NIA 450', 'Corregida', 'Impacto USD', 'Tipo de impacto', 'Impacto vs materialidad', 'Severidad', 'Riesgos', 'Cédula', 'Estado', 'Comunicado a', 'Fecha comunicación', 'Acción', 'Responsable', 'Plazo', 'Estado del plan', 'Evidencias', 'SHA-256 evidencias'].map(q).join(';')];
    lista().forEach(function (h) {
      var ev = evActivas(h.id);
      rows.push(['H-' + pad3(h.num), ORIGEN[h.origen] || h.origen, h.titulo, NAT[h.naturaleza], CLASE265[h.clase265] || '', TIPO450[h.tipo450] || '', h.naturaleza === 'incorreccion' ? (h.corregida ? 'Sí' : 'No') : '', h.impacto, IMP_TIPO[h.impactoTipo] || '', clasifImpacto(h.impacto, m).t, SEV[h.severidad], (h.riesgos || []).join(', '), h.cedula, estTxt(h.estado), COMUNICADO[h.comunicadoA] || '', h.fechaComunicacion, h.planAccion, h.planResp, h.planPlazo, PLAN[h.planEstado], ev.length, ev.map(function (v) { return v.sha256; }).join(' | ')].map(q).join(';'));
    });
    var b = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = 'hallazgos_nia265_' + (H ? H.ruc + '_' + H.anio : '') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function notificar() { try { window.dispatchEvent(new CustomEvent('jv:auditoria-hallazgos', { detail: api.resumen() })); } catch (e) {} }

  /* ===================== ESTILOS ===================== */
  function injectCss() {
    if (document.getElementById('jch-css')) return;
    var s = document.createElement('style'); s.id = 'jch-css';
    s.textContent = ['.jch-b{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}',
      '.jch-b.cumple,.jch-b.cerrado,.jch-b.baja,.jch-b.verificado{background:#d1fae5;color:#065f46}.jch-b.observacion,.jch-b.abierto,.jch-b.media{background:#fef3c7;color:#92400e}',
      '.jch-b.incumple,.jch-b.alta{background:#fee2e2;color:#991b1b}.jch-b.pendiente,.jch-b.descartado{background:#e5e7eb;color:#374151}.jch-b.en_gestion{background:#dbeafe;color:#1e40af}.jch-b.comunicado{background:#e0e7ff;color:#3730a3}.jch-b.resuelto{background:#ccfbf1;color:#115e59}',
      '.jch-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}',
      '.jch-btn{background:#1e3a5f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer}.jch-btn.sec{background:#e5e7eb;color:#1f2937}.jch-btn.mini{padding:2px 8px;font-size:12px}',
      '.jch-in{border:1px solid #d1d5db;border-radius:6px;padding:4px 6px;font-size:13px;max-width:100%;box-sizing:border-box}.jch-w{width:100%}',
      '.jch-ta{width:100%;min-height:64px;border:1px solid #d1d5db;border-radius:6px;padding:8px;font-size:13px;box-sizing:border-box}',
      '.jch-tw{overflow-x:auto;margin-bottom:8px}.jch-h{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;word-break:break-all}',
      '.jch-chip{display:inline-block;border:1px solid #cbd5e1;border-radius:4px;padding:0 5px;font-size:11px;margin:0 2px 2px 0;background:#fff}',
      '.jch-det{border:1px solid #1e3a5f;border-radius:8px;padding:10px 14px;margin:10px 0;background:#f8fafc}',
      '.jch-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}.jch-g label{display:block;font-size:12px;color:#4b5563;margin-bottom:2px}',
      '.jaud tr.jch-r.bad td{background:#fef2f2}.jaud tr.jch-r.warn td{background:#fffbeb}.jaud tr.jch-r.mute td{opacity:.6}',
      '.jch-al{padding:6px 10px;border-radius:6px;font-size:13px;margin:4px 0;border:1px solid}.jch-al.alto{background:#fef2f2;border-color:#fca5a5}.jch-al.medio{background:#fffbeb;border-color:#fcd34d}.jch-al.info{background:#eff6ff;border-color:#bfdbfe}'].join('');
    document.head.appendChild(s);
  }

  /* ===================== RENDER ===================== */
  function kpiH(l, v) { return '<div class="jaud-kpi"><span>' + esc(l) + '</span><b>' + v + '</b></div>'; }
  function fld(l, inner) { return '<div><label>' + esc(l) + '</label>' + inner + '</div>'; }
  function inp(h, f, type, extra) { return '<input class="jch-in jch-w" type="' + (type || 'text') + '" data-a="f" data-f="' + f + '" data-h="' + esc(h.id) + '" value="' + esc(h[f]) + '" ' + (extra || '') + '>'; }
  function sel(h, f, map) { return '<select class="jch-in jch-w" data-a="f" data-f="' + f + '" data-h="' + esc(h.id) + '">' + opts(map, h[f]) + '</select>'; }
  function ta(h, f, ph) { return '<textarea class="jch-ta" data-a="f" data-f="' + f + '" data-h="' + esc(h.id) + '" placeholder="' + esc(ph || '') + '">' + esc(h[f]) + '</textarea>'; }

  function alertasH(x, rs) {
    var a = [];
    if (rs.materialidad.sinDatos) a.push(['medio', 'La materialidad no es calculable: no se puede comparar el impacto económico (NIA 320 / 450). Complete la lectura SRI + ERP o los datos del cliente.']);
    if (rs.lecturaNia450.nivel >= 3) a.push(['alto', 'Las incorrecciones no corregidas acumuladas (' + money(rs.incorrNoCorregidas) + ') — ' + rs.lecturaNia450.t.toLowerCase() + '. Evalúe solicitar la corrección y reconsiderar la estrategia de auditoría (NIA 450).']);
    else if (rs.lecturaNia450.nivel === 2) a.push(['medio', 'Las incorrecciones no corregidas acumuladas (' + money(rs.incorrNoCorregidas) + ') superan la trivialidad: comuníquelas a la administración y solicite su corrección (NIA 450).']);
    if (rs.sinClasificar) a.push(['medio', rs.sinClasificar + ' deficiencia(s) de control interno sin clasificar como «Deficiencia» o «Deficiencia significativa» (NIA 265).']);
    if (rs.sinComunicar) a.push(['alto', rs.sinComunicar + ' deficiencia(s) significativa(s) sin comunicar por escrito al gobierno corporativo (NIA 265).']);
    if (rs.sinPlanAltos) a.push(['alto', rs.sinPlanAltos + ' hallazgo(s) de severidad alta sin plan de acción.']);
    if (rs.vencidos) a.push(['alto', rs.vencidos + ' plan(es) de acción vencido(s).']);
    if (rs.noVigentes) a.push(['info', rs.noVigentes + ' hallazgo(s) abierto(s) cuya marca o incumplimiento de origen ya no está activo: revise si procede cerrarlos o descartarlos.']);
    return a.map(function (z) { return '<div class="jch-al ' + z[0] + '">' + (z[0] === 'alto' ? '⚠ ' : '') + esc(z[1]) + '</div>'; }).join('');
  }
  function materialidadH(rs) {
    var m = rs.materialidad;
    if (m.sinDatos) return '';
    return '<h3>Impacto económico frente a la materialidad (NIA 320 / 450)</h3><div class="jaud-kpis">' + kpiH('Materialidad global', money(m.global)) + kpiH('Materialidad de ejecución', money(m.ejecucion)) + kpiH('Umbral de trivialidad', money(m.trivialidad)) +
      kpiH('Incorrecciones no corregidas (acumuladas)', money(rs.incorrNoCorregidas)) + kpiH('Incorrecciones corregidas', money(rs.incorrCorregidas)) + kpiH('% de la materialidad global', m.global ? (rs.incorrNoCorregidas / m.global * 100).toFixed(1) + '%' : '—') + '</div>' +
      '<div class="sub" style="margin-top:6px">Lectura: <span class="jch-b ' + rs.lecturaNia450.cls + '">' + esc(rs.lecturaNia450.t) + '</span> · Se acumulan las incorrecciones que superan la trivialidad; los montos se registran en valor absoluto (sin compensar signos).</div>';
  }
  function filaH(h, m) {
    var ci = clasifImpacto(h.impacto, m), ev = evActivas(h.id).length, ven = vencido(h), sug = sevSugerida(h, m);
    var cls = h.estado === 'descartado' ? 'mute' : (h.severidad === 'alta' && ['cerrado', 'resuelto'].indexOf(h.estado) < 0 ? 'bad' : (ven ? 'warn' : ''));
    return '<tr class="jch-r ' + cls + '"><td><b>H-' + pad3(h.num) + '</b></td><td>' + esc(h.titulo || '(sin título)') + '<div style="margin-top:2px"><span class="jch-chip">' + esc(ORIGEN[h.origen] || h.origen) + '</span>' + (h.cedula ? '<span class="jch-chip">' + esc(h.cedula) + '</span>' : '') + (h.controlId ? '<span class="jch-chip">' + esc(h.controlId) + '</span>' : '') + (h.riesgos || []).map(function (r) { return '<span class="jch-chip">' + esc(r) + '</span>'; }).join('') + (h.origenVigente === false ? '<span class="jch-b pendiente" title="La marca o el incumplimiento de origen ya no está activo">origen no vigente</span>' : '') + '</div></td>' +
      '<td>' + esc(NAT[h.naturaleza]) + (h.naturaleza === 'deficiencia' ? '<div class="sub" style="margin:0">' + esc(CLASE265[h.clase265]) + '</div>' : '') + '</td>' +
      '<td><span class="jch-b ' + h.severidad + '">' + esc(SEV[h.severidad]) + '</span>' + (sug !== h.severidad ? '<div class="sub" style="margin:0">sugerida: ' + esc(SEV[sug]) + '</div>' : '') + '</td>' +
      '<td style="text-align:right;white-space:nowrap">' + (h.impacto ? money(h.impacto) : '—') + '<div class="sub" style="margin:0;text-align:left">' + esc(h.impacto ? ci.t : IMP_TIPO[h.impactoTipo]) + '</div></td>' +
      '<td><span class="jch-b ' + h.estado + '">' + esc(estTxt(h.estado)) + '</span></td>' +
      '<td>' + (h.planAccion ? esc(h.planResp || 's/r') + '<div class="sub" style="margin:0">' + (h.planPlazo ? esc(h.planPlazo) : 'sin plazo') + (ven ? ' · <b style="color:#991b1b">VENCIDO</b>' : '') + ' · ' + esc(PLAN[h.planEstado]) + '</div>' : '<span class="sub">Sin plan</span>') + '</td>' +
      '<td>' + ev + '</td><td><button type="button" class="jch-btn sec mini" data-a="det" data-h="' + esc(h.id) + '">' + (UI.det === h.id ? 'Cerrar' : 'Detalle') + '</button></td></tr>';
  }
  function evidH(h) {
    var all = H.ev.filter(function (v) { return v.hallazgoId === h.id; });
    if (!all.length) return '<div class="sub">Sin evidencias adjuntas.</div>';
    return '<div class="jch-tw"><table><tr><th>Sello</th><th>Evidencia</th><th>Tamaño</th><th>SHA-256</th><th>Registró</th><th>Estado</th><th></th></tr>' + all.map(function (v) {
      var ver = UI.ver[v.id] ? (UI.ver[v.id] === 'ok' ? ' <span class="jch-b cumple">Íntegra</span>' : ' <span class="jch-b incumple">ALTERADA</span>') : '';
      return '<tr' + (v.anulada ? ' style="opacity:.55"' : '') + '><td>' + esc(v.sello) + '</td><td>' + esc(v.clase === 'archivo' ? v.nombre : 'Referencia') + (v.descripcion ? '<div class="sub" style="margin:0">' + esc(v.descripcion) + '</div>' : '') + (v.sinCopia ? '<div class="sub" style="margin:0">Solo hash (archivo > ' + kb(CFG.maxBlob) + ')</div>' : '') + '</td><td>' + (v.clase === 'archivo' ? kb(v.tamano) : '—') + '</td><td class="jch-h">' + esc(v.sha256) + '</td><td>' + esc(v.usuario || '—') + '</td><td>' +
        (v.anulada ? '<span class="jch-b incumple">Anulada</span><div class="sub" style="margin:0">' + esc(v.motivoAnulacion || '') + '</div>' : '<span class="jch-b cumple">Vigente</span>') + ver + '</td><td><button type="button" class="jch-btn sec mini" data-a="verev" data-id="' + esc(v.id) + '">Verificar</button> ' + (v.blob ? '<button type="button" class="jch-btn sec mini" data-a="dl" data-id="' + esc(v.id) + '">Descargar</button> ' : '') + (v.anulada ? '' : '<button type="button" class="jch-btn sec mini" data-a="anu" data-id="' + esc(v.id) + '">Anular</button>') + '</td></tr>';
    }).join('') + '</table></div>';
  }
  function detalleH(h, m) {
    var ci = clasifImpacto(h.impacto, m), hs = (h.historial || []).slice(-8).reverse().map(function (z) { return '<div class="sub" style="margin:0">' + esc(new Date(z.fecha).toLocaleString('es-EC')) + ' · ' + esc(z.usuario || '—') + ' · ' + esc(z.accion) + (z.detalle ? ': ' + esc(z.detalle) : '') + '</div>'; }).join('');
    var h265 = h.naturaleza === 'deficiencia', h450 = h.naturaleza === 'incorreccion';
    return '<div class="jch-det" id="jch-det"><h3 style="margin-top:0">H-' + pad3(h.num) + ' · ' + esc(h.titulo) + '</h3>' +
      '<div class="sub">Origen: ' + esc(ORIGEN[h.origen]) + (h.origenKey ? ' · ' + esc(h.origenKey) : '') + ' · Creado ' + esc(new Date(h.creado).toLocaleString('es-EC')) + (h.creadoPor ? ' por ' + esc(h.creadoPor) : '') + '</div>' +
      '<h3>1. Descripción (condición, criterio, causa, efecto y recomendación)</h3><div class="jch-g">' + fld('Título', inp(h, 'titulo')) + fld('Riesgos vinculados (R01–R08, separados por coma)', inp(h, 'riesgos', 'text', 'list="jch-rs" value="' + esc((h.riesgos || []).join(', ')) + '"')) +
      fld('Cédula de referencia', '<select class="jch-in jch-w" data-a="f" data-f="cedula" data-h="' + esc(h.id) + '"><option value="">—</option>' + CEDULAS.map(function (c) { return '<option' + (h.cedula === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>') + '</div>' +
      '<div class="jch-g" style="margin-top:8px">' + fld('Condición (qué se encontró)', ta(h, 'condicion')) + fld('Criterio (norma, política o control esperado)', ta(h, 'criterio')) + fld('Causa', ta(h, 'causa')) + fld('Efecto o riesgo', ta(h, 'efecto')) + fld('Recomendación', ta(h, 'recomendacion')) + '</div>' +
      '<h3>2. Clasificación (NIA 265 / 450 / 250)</h3><div class="jch-g">' + fld('Naturaleza', sel(h, 'naturaleza', NAT)) + (h265 ? fld('Clasificación NIA 265', sel(h, 'clase265', CLASE265)) : '') + (h450 ? fld('Tipo de incorrección (NIA 450)', sel(h, 'tipo450', { facticas: 'Fáctica', juicio: 'De juicio', proyectada: 'Proyectada' })) + fld('Corregida por la administración', '<label style="font-size:13px;color:#1f2937"><input type="checkbox" data-a="f" data-f="corregida" data-h="' + esc(h.id) + '"' + (h.corregida ? ' checked' : '') + '> Sí, ya fue corregida</label>') : '') +
      fld('Severidad' + (sevSugerida(h, m) !== h.severidad ? ' (sugerida: ' + SEV[sevSugerida(h, m)] + ')' : ''), sel(h, 'severidad', SEV)) + '</div>' +
      '<h3>3. Impacto económico</h3><div class="jch-g">' + fld('Impacto en USD (valor absoluto)', inp(h, 'impacto', 'number', 'min="0" step="0.01"')) + fld('Tipo de impacto', sel(h, 'impactoTipo', IMP_TIPO)) + '<div><label>Frente a la materialidad</label><span class="jch-b ' + ci.cls + '">' + esc(ci.t) + '</span>' + (h.impacto && !m.sinDatos && m.global ? '<div class="sub" style="margin:2px 0 0">' + (Math.abs(h.impacto) / m.global * 100).toFixed(1) + '% de la materialidad global</div>' : '') + '</div></div>' +
      '<h3>4. Comunicación (NIA 265 / 260)</h3><div class="jch-g">' + fld('Comunicado a', sel(h, 'comunicadoA', COMUNICADO)) + fld('Fecha de comunicación', inp(h, 'fechaComunicacion', 'date')) + fld('Respuesta de la administración', ta(h, 'respuestaAdm')) + '</div>' +
      '<h3>5. Plan de acción</h3><div class="jch-g">' + fld('Acción correctiva', ta(h, 'planAccion', 'Acción acordada con la administración…')) + fld('Responsable', inp(h, 'planResp', 'text', 'list="jch-roles"')) + fld('Plazo', inp(h, 'planPlazo', 'date')) + fld('Estado del plan', sel(h, 'planEstado', PLAN)) + fld('Fecha de implementación', inp(h, 'planFechaImpl', 'date')) + fld('Verificado por (auditor)', inp(h, 'planVerificadoPor', 'text', 'list="jch-roles"')) + '</div>' +
      '<h3>6. Estado y cierre</h3><div class="jch-g">' + fld('Estado del hallazgo', '<select class="jch-in jch-w" data-a="f" data-f="estado" data-h="' + esc(h.id) + '">' + ESTADOS.map(function (z) { return '<option value="' + z[0] + '"' + (h.estado === z[0] ? ' selected' : '') + '>' + z[1] + '</option>'; }).join('') + '</select>') + fld('Nota de cierre (conclusión del auditor)', ta(h, 'notaCierre')) + fld('Motivo de descarte (si aplica)', ta(h, 'motivoDescarte')) + '</div>' +
      '<div class="sub">Reglas: «Comunicado» exige destinatario y fecha (las deficiencias significativas, también al gobierno corporativo); «Resuelto» y «Cerrado» exigen plan implementado y evidencia SHA-256; «Cerrado» exige plan verificado y nota; «Descartado» exige motivo.</div>' +
      '<h3>7. Evidencias (SHA-256)</h3><div class="jch-bar"><button type="button" class="jch-btn" data-a="addfile" data-h="' + esc(h.id) + '">Adjuntar archivo(s)</button><button type="button" class="jch-btn sec" data-a="addref" data-h="' + esc(h.id) + '">Añadir referencia</button></div>' + evidH(h) +
      (hs ? '<h3>Historial reciente</h3>' + hs : '') + '</div>';
  }
  function snapsH() {
    if (!H.snaps.length) return '<div class="sub">Aún no hay instantáneas. «Congelar registro» genera un sello inmutable con hash SHA-256 encadenado a la instantánea anterior.</div>';
    return '<div class="jch-tw"><table><tr><th>Sello</th><th>Preparó</th><th>Resumen</th><th>SHA-256</th><th>Encadenada a</th><th></th></tr>' + H.snaps.map(function (s) {
      var ver = UI.ver[s.id] ? (UI.ver[s.id] === 'ok' ? ' <span class="jch-b cumple">Íntegra</span>' : ' <span class="jch-b incumple">ALTERADA</span>') : '';
      return '<tr><td>' + esc(s.sello) + '</td><td>' + esc(s.usuario || '—') + '</td><td>' + s.resumen.total + ' hallazgos · ' + s.resumen.abiertos + ' abiertos · ' + s.resumen.significativas + ' significativas · no corregidas ' + money(s.resumen.incorrNoCorregidas) + '</td><td class="jch-h">' + esc(s.hash) + '</td><td class="jch-h">' + esc(s.hashPrevio ? s.hashPrevio.slice(0, 16) + '…' : 'Génesis') + '</td><td><button type="button" class="jch-btn sec mini" data-a="versnap" data-id="' + esc(s.id) + '">Verificar</button>' + ver + '</td></tr>';
    }).join('') + '</table></div>';
  }
  function pintar() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jch') !== '1') return;
    var x = ctx(), y = window.scrollY;
    if (!x.S || !H) { body.innerHTML = '<div class="jaud-warn">Seleccione un cliente y espere a que el encargo termine de cargarse para gestionar los hallazgos.</div>'; return; }
    var rs = resumen(x), m = rs.materialidad;
    var L = lista().filter(function (h) { return (!UI.fEst || h.estado === UI.fEst) && (!UI.fNat || h.naturaleza === UI.fNat) && (!UI.fSev || h.severidad === UI.fSev) && (!UI.fOri || h.origen === UI.fOri); });
    var det = UI.det && H.items[UI.det] ? H.items[UI.det] : null;
    body.innerHTML = '<datalist id="jch-roles">' + ROLES.map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist><datalist id="jch-rs">' + ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'].map(function (r) { return '<option value="' + r + '">'; }).join('') + '</datalist>' +
      '<div class="jaud-warn">Los hallazgos se importan automáticamente desde las marcas Ⓗ de las cédulas y desde los controles «Incumple» o «Con observación» de la matriz de cumplimiento. La clasificación NIA 265 (deficiencia / significativa), el monto del impacto y la severidad final son juicio del auditor: las sugerencias del módulo no los reemplazan.</div>' +
      '<div class="jaud-kpis">' + kpiH('Hallazgos', rs.total) + kpiH('Abiertos', rs.abiertos) + kpiH('Cerrados', rs.cerrados + ' (' + rs.pctCierre + '%)') + kpiH('Deficiencias significativas', rs.significativas) + kpiH('Incumplimientos', rs.incumplimientos) + kpiH('Severidad alta abiertos', rs.altas) + kpiH('Planes vencidos', rs.vencidos) + kpiH('Impacto total', money(rs.impactoTotal)) + '</div>' +
      alertasH(x, rs) + materialidadH(rs) +
      '<h3>Registro de hallazgos y deficiencias</h3><div class="jch-bar"><button type="button" class="jch-btn" data-a="sync">Sincronizar desde cédulas y cumplimiento</button><button type="button" class="jch-btn sec" data-a="syncw" title="Importa también las filas marcadas con ⚠ como candidatas">Importar candidatos ⚠</button><button type="button" class="jch-btn sec" data-a="nuevo">Nuevo hallazgo</button>' +
      '<select class="jch-in" data-a="fEst"><option value="">Todos los estados</option>' + opts(Object.fromEntries(ESTADOS), UI.fEst) + '</select><select class="jch-in" data-a="fNat"><option value="">Toda naturaleza</option>' + opts(NAT, UI.fNat) + '</select><select class="jch-in" data-a="fSev"><option value="">Toda severidad</option>' + opts(SEV, UI.fSev) + '</select><select class="jch-in" data-a="fOri"><option value="">Todo origen</option>' + opts(ORIGEN, UI.fOri) + '</select>' +
      '<button type="button" class="jch-btn" data-a="freeze">Congelar registro (SHA-256)</button><button type="button" class="jch-btn sec" data-a="csv">Exportar CSV</button></div>' +
      (L.length ? '<div class="jch-tw"><table><tr><th>N.º</th><th>Hallazgo</th><th>Naturaleza</th><th>Severidad</th><th>Impacto</th><th>Estado</th><th>Plan de acción</th><th>Evid.</th><th></th></tr>' + L.map(function (h) { return filaH(h, m); }).join('') + '</table></div>' : '<div class="sub">' + (lista().length ? 'Ningún hallazgo coincide con los filtros.' : 'Aún no hay hallazgos. Marque filas con Ⓗ en las cédulas, evalúe controles en «3. Cumplimiento 2026» o cree uno manualmente.') + '</div>') +
      (det ? detalleH(det, m) : '') + '<h3>Instantáneas inmutables del registro</h3>' + snapsH() +
      '<div class="sub" style="margin-top:10px">Cliente: ' + esc(H.cliente) + ' · Ejercicio ' + H.anio + '.</div>';
    bind(body); window.scrollTo(0, y);
  }
  function bind(body) {
    if (body.__jch) return; body.__jch = 1;
    body.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b || !body.contains(b)) return;
      var a = b.getAttribute('data-a'), hid = b.getAttribute('data-h'), id = b.getAttribute('data-id');
      if (a === 'det') { UI.det = UI.det === hid ? null : hid; pintar(); if (UI.det) setTimeout(function () { var el = document.getElementById('jch-det'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); }
      else if (a === 'sync') runP(sincronizar({ avisar: true }).then(pintar)); else if (a === 'syncw') runP(sincronizar({ avisar: true, candidatos: true }).then(pintar));
      else if (a === 'nuevo') runP(nuevoManual()); else if (a === 'freeze') runP(congelar()); else if (a === 'csv') exportarCsv();
      else if (a === 'addfile') runP(agregarArchivos(hid)); else if (a === 'addref') runP(agregarReferencia(hid)); else if (a === 'verev') runP(verificarEv(id)); else if (a === 'dl') descargarEv(id); else if (a === 'anu') runP(anularEv(id)); else if (a === 'versnap') runP(verificarSnap(id));
    });
    body.addEventListener('change', function (e) {
      var t = e.target, a = t.getAttribute && t.getAttribute('data-a'); if (!a) return;
      if (a === 'f') runP(setCampo(t.getAttribute('data-h'), t.getAttribute('data-f'), t.type === 'checkbox' ? t.checked : t.value));
      else if (a === 'fEst') { UI.fEst = t.value; pintar(); } else if (a === 'fNat') { UI.fNat = t.value; pintar(); } else if (a === 'fSev') { UI.fSev = t.value; pintar(); } else if (a === 'fOri') { UI.fOri = t.value; pintar(); }
    });
  }

  /* ===================== PESTAÑA 4 · ENGANCHE ===================== */
  function firma() {
    var x = ctx(); if (!x.S) return '';
    var ced = Object.keys(x.ced).map(function (k) { var r = x.ced[k]; return k + (r.estado || '') + Object.keys(r.marcas || {}).length + ((r.marcasCedula || []).length); }), cum = '';
    try { cum = stable(window.JAVTEFA_CUMPLIMIENTO ? window.JAVTEFA_CUMPLIMIENTO.estadoControles() : {}); } catch (e) {}
    return stable({ e: x.S.encId, a: x.S.enc && x.S.enc.actualizado, c: ced, k: cum });
  }
  function render(body) {
    body.innerHTML = '<div class="sub">Cargando hallazgos…</div>';
    cargar().then(function () { return sincronizar({}); }).then(function () { lastSig = firma(); pintar(); notificar(); }).catch(function (e) { console.error('[Hallazgos]', e); body.innerHTML = '<div class="jaud-warn">No se pudo leer IndexedDB: ' + esc(e && e.message) + '</div>'; });
  }
  function aplicarDom() {
    var body = document.getElementById('jaud-body'); if (!body) return;
    var on = document.querySelector('#' + CFG.secCliente + ' .jaud-tab.on'), t = on ? parseInt(on.getAttribute('data-tab'), 10) : -1;
    if (t === 4) { on.classList.remove('off'); if (body.getAttribute('data-jch') !== '1') { body.setAttribute('data-jch', '1'); render(body); } }
  }
  function refrescar() {
    var body = document.getElementById('jaud-body'); if (!body || body.getAttribute('data-jch') !== '1') return;
    var a = document.activeElement; if (a && body.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var s = firma(); if (s === lastSig && !dirty) return; lastSig = s;
    var x = ctx(); if (x.S && (!H || H.encId !== x.S.encId)) return render(body);
    runP(sincronizar({}).then(pintar));
  }

  /* ===================== API / INICIO ===================== */
  var api = {
    version: '1.0',
    listar: function () { return lista().map(function (h) { return Object.assign({}, h); }); },
    resumen: function () { var x = ctx(); return x.S && H ? resumen(x) : null; },
    sincronizar: function (o) { return sincronizar(o || { avisar: false }); },
    congelar: function () { return congelar(); },
    abrir: function () {
      if (window.JAVTEFA_AUDITORIA) window.JAVTEFA_AUDITORIA.abrirCliente();
      setTimeout(function () { var b = document.querySelector('#' + CFG.secCliente + ' .jaud-tab[data-tab="4"]'); if (b) b.click(); }, 400);
    },
    __t: { clasifImpacto: clasifImpacto, sevSugerida: sevSugerida, natCed: natCed, stable: stable, sha256: sha256 }
  };
  window.JAVTEFA_HALLAZGOS = api;

  var obsPend = 0;
  function init() {
    injectCss();
    openAud().then(function () {
      setInterval(function () { try { refrescar(); } catch (e) { console.error('[Hallazgos]', e); } }, CFG.pollMs);
      window.addEventListener('jv:auditoria-cumplimiento', function () { dirty = true; });
      window.addEventListener('jv:auditoria-totales', function () { dirty = true; });
      new MutationObserver(function () {
        if (obsPend) return;
        obsPend = requestAnimationFrame(function () { obsPend = 0; try { aplicarDom(); } catch (e) { console.error('[Hallazgos]', e); } });
      }).observe(document.body, { childList: true, subtree: true });
      aplicarDom();
    }).catch(function (e) { console.error('[Hallazgos] no se pudo iniciar IndexedDB', e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
