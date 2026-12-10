/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* devolucion-iva-vulnerables-v2.js  (ENTORNO DE PRUEBAS · NO PRODUCCIÓN)
 * Paso 4b: devolución de IVA para Tercera Edad y Personas con Discapacidad.
 * PERFILES: (a) contribuyente solo con Cédula (10 dígitos); (b) contribuyente con RUC persona natural (13 dígitos, 3er dígito < 6)
 *   que compra a título personal con su Cédula de 10 dígitos (= 10 primeros dígitos del RUC). Las facturas con RUC (13) son
 *   de NEGOCIO y nunca entran. Las facturas deben estar a nombre del beneficiario (receptor = su cédula).
 * FILTRO: solo compras PERSONALES con IVA > 0 cuyo rubro esté en rubros_primera_necesidad (parametros_sri-v2.json).
 * TOPE MENSUAL: factor_sbu x SBU del año de la factura x IVA general %, y x pct_del_tope (tercera edad 100%; discapacidad por tramo).
 *   Todo viene de parametros_sri-v2.json -> tributario_sri.devolucion_iva_grupos_vulnerables y laboral_iess.sbu_{año}_usd. Fail-closed.
 * LOPDP: minimización (la exportación NO incluye nombre ni cédula del titular), consentimiento del titular registrado antes de exportar,
 *   identificaciones enmascaradas en bitácora/pantalla, historial solo-anexar, sin borrado físico, sin localStorage.
 * SUPUESTOS A CONFIRMAR: topes y rubros (fuentes de prensa 2026), edad mínima 65 (>=), formato exacto de carga del portal SRI
 *   (el portal hoy pide registrar factura por factura: el CSV es una guía de digitación, no un archivo oficial de importación). */
(function (root) {
  'use strict';
  var VERSION = 'devolucion-iva-vulnerables-v2.1-borrador';
  var P = null, EST = { cargado: false, errores: [], avisos: [] };

  function cents(x) { return Math.round((+x + Number.EPSILON) * 100) || 0; }
  function fm(c) { return (c / 100).toFixed(2); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mask(id) { id = digits(id); return id.length > 5 ? id.slice(0, 3) + '***' + id.slice(-2) : '***'; }
  function sanit(s) { return String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim(); }
  function usuario() { try { return typeof curUser !== 'undefined' && curUser ? String(curUser) : 'sistema'; } catch (e) { return 'sistema'; } }
  function bitS(m) { try { if (typeof bit === 'function') bit(m, usuario()); } catch (e) {} }
  function clienteActivo() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  /* misma fuente de compras clasificadas: base > 0 ? base : max(0, total - iva) */
  function baseC(c) { var b = cents(c.base); return b > 0 ? b : Math.max(0, cents(c.total) - cents(c.iva)); }
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function fechaISO(s) {
    s = String(s || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
  }
  function cedulaValida(c) {
    c = digits(c); if (c.length !== 10) return false;
    var prov = +c.slice(0, 2); if (!((prov >= 1 && prov <= 24) || prov === 30) || +c.charAt(2) > 5) return false;
    var s = 0, i, d;
    for (i = 0; i < 9; i++) { d = +c.charAt(i) * (i % 2 === 0 ? 2 : 1); if (d > 9) d -= 9; s += d; }
    return ((10 - s % 10) % 10) === +c.charAt(9);
  }
  function repartir(totalC, pesos) {
    var s = pesos.reduce(function (a, b) { return a + b; }, 0), base = pesos.map(function () { return 0; });
    if (!s || totalC <= 0) return base;
    base = pesos.map(function (p) { return Math.floor(totalC * p / s); });
    var resto = totalC - base.reduce(function (a, b) { return a + b; }, 0);
    pesos.map(function (p, i) { return { i: i, r: (totalC * p / s) - base[i] }; }).sort(function (a, b) { return b.r - a.r; }).slice(0, resto).forEach(function (o) { base[o.i]++; });
    return base;
  }

  /* ---------- acceso y aislamiento ---------- */
  function esRolCliente() {
    try { var s = root.JAVTEFA_CLOUD && root.JAVTEFA_CLOUD.sesion && root.JAVTEFA_CLOUD.sesion(); if (s && s.rol === 'cliente') return true; } catch (e) {}
    try { if (typeof curRole !== 'undefined' && curRole === 'CLIENT') return true; } catch (e) {}
    return false;
  }
  function acceso(cli) {
    if (!cli) return { ok: false, motivo: 'Sin cliente' };
    if (esRolCliente()) return { ok: false, motivo: 'ROL_CLIENTE: módulo exclusivo de ROL_MATRIZ (contador)' };
    var c = root.JAVTEFA_CLASIFICADOR;
    if (c && typeof c.verificarAislamiento === 'function') return c.verificarAislamiento({ cliente: cli });
    var act = clienteActivo();
    if (!act || !digits(cli.ident) || digits(act.ident) !== digits(cli.ident)) return { ok: false, motivo: 'Sin aislamiento verificable por RUC/Cédula' };
    return { ok: true };
  }
  /* cédula personal del titular: 10 dígitos, o los 10 primeros de un RUC de persona natural */
  function cedulaTitular(cli) {
    var id = digits(cli && cli.ident);
    if (id.length === 10) return { cedula: id, perfil: 'SOLO_CEDULA' };
    if (id.length === 13 && +id.charAt(2) < 6) return { cedula: id.slice(0, 10), perfil: 'RUC_CON_CEDULA' };
    return null;
  }

  /* ---------- parámetros externos (fail-closed) ---------- */
  function aplicarParametros(p) {
    var d = p && p.tributario_sri && p.tributario_sri.devolucion_iva_grupos_vulnerables, err = [], av = [];
    if (!d || d.activo !== true) err.push('devolucion_iva_grupos_vulnerables no está activo/cargado');
    else {
      if (!num(d.factor_sbu) || d.factor_sbu <= 0) err.push('factor_sbu inválido');
      if (!p.tributario_sri || !num(p.tributario_sri.iva_general) || p.tributario_sri.iva_general <= 0) err.push('iva_general inválido');
      if (!Array.isArray(d.rubros_primera_necesidad) || !d.rubros_primera_necesidad.length) err.push('rubros_primera_necesidad ausentes');
      var te = d.tercera_edad, di = d.discapacidad;
      if (!te || te.activo !== true || !num(te.edad_minima) || !num(te.pct_del_tope)) err.push('tercera_edad inactiva o incompleta');
      if (!di || di.activo !== true || !num(di.porcentaje_minimo) || !Array.isArray(di.tramos) || !di.tramos.length) err.push('discapacidad inactiva o incompleta');
      else di.tramos.forEach(function (t, i) { if (!num(t.desde) || !num(t.hasta) || !num(t.pct_del_tope) || t.hasta < t.desde) err.push('tramo de discapacidad ' + i + ' inválido'); });
      if (!d.exportacion || d.exportacion.incluir_datos_titular === true) err.push('exportacion.incluir_datos_titular debe ser false (LOPDP)');
      if (/verificar|PENDIENTE/i.test(String(d.estado || ''))) av.push('Estado normativo: ' + d.estado);
    }
    if (!p || !p.laboral_iess) err.push('laboral_iess (SBU) ausente');
    EST = { cargado: !err.length, errores: err, avisos: av }; P = err.length ? null : p;
    if (err.length) bitS('DevIVA v2: parámetros rechazados · ' + err.slice(0, 3).join(' ; '));
    return !err.length;
  }
  function cargarParametros(origen) {
    if (origen && typeof origen === 'object') return Promise.resolve(aplicarParametros(origen));
    if (typeof fetch !== 'function') { EST.errores = ['fetch no disponible: use cargarParametros(objeto)']; return Promise.resolve(false); }
    var ruta = origen || root.JAVTEFA_DEVIVA_PARAMS_URL || 'parametros_sri.json';
    return fetch(ruta, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(aplicarParametros)
      .catch(function (e) { EST = { cargado: false, errores: ['No se pudo cargar ' + ruta + ': ' + (e && e.message)], avisos: [] }; return false; });
  }
  function D() { if (!P) throw new Error('Parámetros no cargados o inválidos (ver estado().errores): cálculo rechazado'); return P.tributario_sri.devolucion_iva_grupos_vulnerables; }
  function sbuC(anio) {
    var L = P.laboral_iess, v = L['sbu_' + anio + '_usd'], o = L['sbu_' + anio];
    if (!num(v) || v <= 0) throw new Error('SBU ' + anio + ' no cargado en parámetros');
    if (o && o.activo === false) throw new Error('SBU ' + anio + ' PENDIENTE de oficialización (' + (o.estado || 'inactivo') + '): mes rechazado');
    return cents(v);
  }

  /* ---------- almacenamiento (solo-anexar) ---------- */
  function store(cli) {
    cli.contData = cli.contData || {};
    var s = cli.contData.devIva; if (!s || typeof s !== 'object') s = cli.contData.devIva = {};
    if (!Array.isArray(s.beneficiarios)) s.beneficiarios = [];
    if (!Array.isArray(s.historial)) s.historial = [];
    return s;
  }
  function hist(cli, accion, detalle) {
    store(cli).historial.push({ fecha: new Date().toISOString(), usuario: usuario(), accion: accion, detalle: detalle || '' });
    bitS('DevIVA v2: ' + accion + ' · ' + mask(cli.ident) + (detalle ? ' · ' + detalle : ''));
    try { if (typeof sv === 'function') sv(); } catch (e) {}
  }

  /* ---------- beneficiario ---------- */
  function registrarBeneficiario(cli, d) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    try { D(); } catch (e) { return { ok: false, motivo: e.message }; }
    d = d || {}; var t = cedulaTitular(cli), cfg = D(), s = store(cli);
    if (!t) return { ok: false, motivo: 'El contribuyente debe tener Cédula (10) o RUC de persona natural (13)' };
    var ced = digits(d.cedula || t.cedula);
    if (!cedulaValida(ced)) return { ok: false, motivo: 'Cédula inválida (10 dígitos, módulo 10)' };
    if (ced !== t.cedula) return { ok: false, motivo: 'La cédula del beneficiario debe ser la del titular del contribuyente activo (aislamiento)' };
    if (sanit(d.nombres).length < 3) return { ok: false, motivo: 'Nombres requeridos (solo letras)' };
    var fn = fechaISO(d.fechaNacimiento); if (!fn) return { ok: false, motivo: 'Fecha de nacimiento requerida' };
    var disc = d.discapacidadPct != null && +d.discapacidadPct > 0 ? +d.discapacidadPct : 0;
    if (disc && !(disc <= 100 && disc % 1 === 0)) return { ok: false, motivo: 'Porcentaje de discapacidad: entero 1-100' };
    if (!d.consentimientoTitular) return { ok: false, motivo: 'LOPDP: se requiere consentimiento expreso del titular para tratar estos datos' };
    if (s.beneficiarios.some(function (b) { return b.activo !== false && b.cedula === ced; })) return { ok: false, motivo: 'Beneficiario ya registrado (use actualizar)' };
    var b = { id: s.beneficiarios.length + 1, cedula: ced, nombres: sanit(d.nombres), fechaNacimiento: fn, discapacidadPct: disc, perfil: t.perfil,
      consentimiento: { otorgado: true, fecha: new Date().toISOString(), finalidad: 'Solicitud de devolución de IVA ante el SRI' }, activo: true, alta: new Date().toISOString() };
    s.beneficiarios.push(b); hist(cli, 'BENEFICIARIO_ALTA', mask(ced) + ' · ' + t.perfil);
    return { ok: true, beneficiario: { id: b.id, perfil: b.perfil }, avisos: [cfg.estado] };
  }
  function actualizarBeneficiario(cli, cambios) {   // baja lógica de la versión anterior + nueva versión (nunca se sobrescribe)
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    var s = store(cli), t = cedulaTitular(cli), prev = t && s.beneficiarios.filter(function (b) { return b.activo !== false && b.cedula === t.cedula; })[0];
    if (!prev) return { ok: false, motivo: 'Beneficiario activo no encontrado' };
    prev.activo = false; prev.baja = new Date().toISOString();
    var r = registrarBeneficiario(cli, { cedula: prev.cedula, nombres: (cambios && cambios.nombres) || prev.nombres, fechaNacimiento: (cambios && cambios.fechaNacimiento) || prev.fechaNacimiento,
      discapacidadPct: cambios && cambios.discapacidadPct != null ? cambios.discapacidadPct : prev.discapacidadPct, consentimientoTitular: !!(cambios && cambios.consentimientoTitular) || !!(prev.consentimiento && prev.consentimiento.otorgado) });
    if (!r.ok) { prev.activo = true; delete prev.baja; }
    return r;
  }
  function benActivo(cli) { var t = cedulaTitular(cli); return t && store(cli).beneficiarios.filter(function (b) { return b.activo !== false && b.cedula === t.cedula; })[0] || null; }

  /* ---------- elegibilidad y tope ---------- */
  function edadA(fn, hasta) { var a = +hasta.slice(0, 4) - +fn.slice(0, 4); if (hasta.slice(5, 10) < fn.slice(5, 10)) a--; return a; }
  function topeMes(b, periodo) {
    var cfg = D(), anio = +periodo.slice(0, 4), fin = periodo + '-' + ('0' + new Date(anio, +periodo.slice(5, 7), 0).getDate()).slice(-2), base = Math.round(cfg.factor_sbu * sbuC(anio) * P.tributario_sri.iva_general / 100);
    var pct = 0, motivos = [], edad = edadA(b.fechaNacimiento, fin);
    if (edad >= cfg.tercera_edad.edad_minima) { pct = Math.max(pct, cfg.tercera_edad.pct_del_tope); motivos.push('TERCERA_EDAD'); }
    if (b.discapacidadPct >= cfg.discapacidad.porcentaje_minimo) {
      var tr = cfg.discapacidad.tramos.filter(function (t) { return b.discapacidadPct >= t.desde && b.discapacidadPct <= t.hasta; })[0];
      if (tr) { pct = Math.max(pct, tr.pct_del_tope); motivos.push('DISCAPACIDAD'); }
    }
    return { elegible: pct > 0, grupos: motivos, pct: pct, topeC: Math.round(base * pct / 100), baseTopeC: base, edad: edad };
  }

  /* ---------- cálculo mensual ---------- */
  function calcularMes(cli, periodo, asumir) {
    var a0 = acceso(cli); if (!a0.ok) throw new Error(a0.motivo);
    var cfg = D(); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(periodo || ''))) throw new Error('Periodo inválido (AAAA-MM)');
    var b = benActivo(cli); if (!b) throw new Error('Registre primero al beneficiario (con consentimiento LOPDP)');
    var tp = topeMes(b, periodo); if (!tp.elegible) throw new Error('El beneficiario no cumple edad/discapacidad mínima en ' + periodo);
    var rub = cfg.rubros_primera_necesidad.map(function (r) { return String(r).toUpperCase(); }), excl = [], val = [], vistos = {}, fact = [];
    ((cli.contData && cli.contData.compras) || []).forEach(function (c) {
      if (!c || String(c.fecha || '').slice(0, 7) !== periodo) return;
      var ref = (c.num || 's/n') + ' · ' + mask(c.provIdent), rec = digits(c.idReceptor) || digits(c.clasifV2 && c.clasifV2.receptorId);
      if (!rec && asumir && c.clasificacion === 'PERSONAL' && c.importado !== true) rec = b.cedula;
      if (!rec) { val.push({ ref: ref, motivo: 'Sin identificación del receptor: validar que esté a nombre del beneficiario' }); return; }
      if (/^9+$/.test(rec)) { excl.push({ ref: ref, motivo: 'Consumidor final' }); return; }
      if (rec.length === 13) { excl.push({ ref: ref, motivo: 'Factura con RUC (13): compra de negocio' }); return; }
      if (rec.length !== 10 || rec !== b.cedula) { excl.push({ ref: ref, motivo: 'Receptor distinto de la cédula del beneficiario' }); return; }
      if (c.clasificacion !== 'PERSONAL' && c.gastoPersonal !== true) { val.push({ ref: ref, motivo: 'Con cédula del beneficiario pero no clasificada como personal: validar' }); return; }
      var iva = cents(c.iva); if (iva <= 0) { excl.push({ ref: ref, motivo: 'Sin IVA pagado' }); return; }
      var llave = c.claveAcceso || [c.provIdent, c.num, c.fecha].join('|'); if (vistos[llave]) { excl.push({ ref: ref, motivo: 'Duplicado (misma llave)' }); return; } vistos[llave] = 1;
      var v = c.clasifV2, partes;
      if (v && v.desglose && v.desglose.length > 1) { var rp = repartir(iva, v.desglose.map(function (x) { return cents(x.importe); })); partes = v.desglose.map(function (x, i) { return { r: String(x.rubro).toUpperCase(), c: rp[i] }; }); }
      else { var r0 = String((v && v.rubro) || c.catPersonal || '').toUpperCase(); if (!r0) { val.push({ ref: ref, motivo: 'Sin rubro de gasto: clasificar' }); return; } partes = [{ r: r0, c: iva }]; }
      var elegC = 0, rubros = {};
      partes.forEach(function (p) { if (rub.indexOf(p.r) >= 0) { elegC += p.c; rubros[p.r] = (rubros[p.r] || 0) + p.c; } });
      if (elegC <= 0) { excl.push({ ref: ref, motivo: 'Rubro no es de primera necesidad (' + partes.map(function (p) { return p.r; }).join('/') + ')' }); return; }
      fact.push({ fecha: fechaISO(c.fecha), rucProv: digits(c.provIdent), num: c.num || '', clave: c.claveAcceso || '', ivaFactC: iva, baseC: baseC(c), elegC: elegC, rubros: rubros });
    });
    fact.sort(function (x, y) { return x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : String(x.num) < String(y.num) ? -1 : 1; });
    var resto = tp.topeC, sumElig = 0;
    fact.forEach(function (f) { f.aDevolverC = Math.min(f.elegC, resto); resto -= f.aDevolverC; sumElig += f.elegC; });   // el tope se agota en orden cronológico
    var tot = fact.reduce(function (s, f) { return s + f.aDevolverC; }, 0), avisos = ['Tope mensual aplicado: ' + fm(tp.topeC) + ' (' + tp.pct + '% de ' + fm(tp.baseTopeC) + ' · grupos: ' + tp.grupos.join('+') + ')'].concat(EST.avisos);
    if (sumElig > tp.topeC) avisos.push('IVA elegible (' + fm(sumElig) + ') supera el tope: el excedente no se devuelve');
    if (val.length) avisos.push(val.length + ' factura(s) por validar quedaron fuera');
    var previo = store(cli).historial.some(function (h) { return h.accion === 'DEVIVA_EXPORTADO' && String(h.detalle).indexOf(periodo) === 0; });
    if (previo) avisos.push('El periodo ' + periodo + ' ya fue exportado antes: verifique que no duplica una solicitud en el SRI');
    return { ok: true, periodo: periodo, perfil: b.perfil, grupos: tp.grupos, topeMensual: fm(tp.topeC), ivaElegible: fm(sumElig), totalADevolver: fm(tot), facturas: fact.map(function (f) {
      return { fecha: f.fecha, rucProveedor: f.rucProv, numero: f.num, claveAcceso: f.clave, tipoGasto: Object.keys(f.rubros).join('+'), baseSinIva: fm(f.baseC), ivaFactura: fm(f.ivaFactC), ivaADevolver: fm(f.aDevolverC) }; }),
      excluidos: excl, porValidar: val, avisos: avisos };
  }
  function aCsv(r) {
    var l = ['periodo;fecha_emision;ruc_proveedor;numero_comprobante;clave_acceso;tipo_gasto;iva_factura;iva_a_devolver'];
    r.facturas.forEach(function (f) { if (+f.ivaADevolver > 0) l.push([r.periodo, f.fecha, f.rucProveedor, f.numero, f.claveAcceso, f.tipoGasto, f.ivaFactura, f.ivaADevolver].map(csvCell).join(';')); });
    l.push(['TOTAL', '', '', '', '', '', '', r.totalADevolver].map(csvCell).join(';')); return l.join('\r\n');
  }
  function exportar(cli, periodo, opts) {
    var r; try { r = calcularMes(cli, periodo, opts && opts.asumir); } catch (e) { return { ok: false, motivo: e.message }; }
    var b = benActivo(cli);
    if (D().exportacion.requiere_consentimiento_titular && !(b && b.consentimiento && b.consentimiento.otorgado)) return { ok: false, motivo: 'LOPDP: falta consentimiento del titular' };
    if (!(opts && opts.confirmar === true)) return { ok: false, motivo: 'Confirme la exportación (opts.confirmar=true): el archivo contiene datos de comprobantes personales', resultado: r };
    var csv = aCsv(r), nombre = 'DevolucionIVA_' + periodo + '.csv';
    if (opts && opts.sinDescarga) { hist(cli, 'DEVIVA_EXPORTADO', periodo + ' · ' + r.facturas.length + ' factura(s) · ' + r.totalADevolver); return { ok: true, csv: csv, nombre: nombre, resultado: r }; }
    var d = root.document, a = d.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = nombre; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    hist(cli, 'DEVIVA_EXPORTADO', periodo + ' · ' + r.facturas.length + ' factura(s) · ' + r.totalADevolver); return { ok: true, csv: csv, nombre: nombre, resultado: r };
  }
  function montarPanelV20(el) {   /* panel anterior (registro manual de beneficiario): ya no se usa; ver montarPanel v2.1 */
    if (typeof el === 'string') el = root.document.getElementById(el); if (!el) return;
    el.innerHTML = '<div class="p-3 jv-sri"><b>Devolución de IVA · Tercera Edad / Discapacidad</b><label> <input id="dvMan" type="checkbox"> verifiqué que las compras manuales están a nombre de la cédula</label><div style="margin:6px 0">Beneficiario: <input id="dvNom" placeholder="Nombres" size="14"> <input id="dvFn" type="date"> <input id="dvDis" type="number" min="0" max="100" placeholder="% discap." style="width:80px"> <label><input id="dvCon" type="checkbox"> consentimiento LOPDP</label> <button id="dvAdd">Registrar</button></div>' +
      '<div>Mes: <input id="dvPer" type="month"> <button id="dvGo">Calcular</button> <button id="dvCsv">Exportar CSV</button></div><div id="dvOut" style="font-size:12px;margin-top:6px"></div></div>';
    var out = el.querySelector('#dvOut'), q = function (s) { return el.querySelector(s); };
    q('#dvAdd').addEventListener('click', function () { cargarParametros().then(function (ok) { if (!ok) { out.textContent = 'Parámetros rechazados: ' + EST.errores.join('; '); return; }
      var r = registrarBeneficiario(clienteActivo(), { nombres: q('#dvNom').value, fechaNacimiento: q('#dvFn').value, discapacidadPct: q('#dvDis').value, consentimientoTitular: q('#dvCon').checked }); out.textContent = r.ok ? 'Beneficiario registrado' : r.motivo; }); });
    function calc() { cargarParametros().then(function (ok) { if (!ok) { out.textContent = 'Parámetros rechazados: ' + EST.errores.join('; '); return; }
      try { var r = calcularMes(clienteActivo(), q('#dvPer').value, q('#dvMan').checked);
        out.innerHTML = '<p>Tope ' + esc(r.topeMensual) + ' · IVA elegible ' + esc(r.ivaElegible) + ' · <b>A devolver ' + esc(r.totalADevolver) + '</b></p><table border="1" cellpadding="3" style="border-collapse:collapse"><tr><th>Fecha</th><th>Proveedor</th><th>N°</th><th>Gasto</th><th>Base</th><th>IVA</th><th>A devolver</th></tr>' +
          r.facturas.map(function (f) { return '<tr><td>' + esc(f.fecha) + '</td><td>' + esc(mask(f.rucProveedor)) + '</td><td>' + esc(f.numero) + '</td><td>' + esc(f.tipoGasto) + '</td><td align="right">' + esc(f.baseSinIva) + '</td><td align="right">' + esc(f.ivaFactura) + '</td><td align="right">' + esc(f.ivaADevolver) + '</td></tr>'; }).join('') + '</table><p>' + esc(r.avisos.filter(function (x) { return !/pendiente|estado normativo/i.test(x); }).join(' | ')) + '</p>';
      } catch (e) { out.textContent = e.message; } }); }
    q('#dvPer').value = new Date().toISOString().slice(0, 7);
    q('#dvGo').addEventListener('click', calc); q('#dvPer').addEventListener('change', calc); q('#dvMan').addEventListener('change', calc); calc();
    q('#dvCsv').addEventListener('click', function () { cargarParametros().then(function () { var r = exportar(clienteActivo(), q('#dvPer').value, { confirmar: true, asumir: q('#dvMan').checked }); out.textContent = r.ok ? 'CSV generado: ' + r.nombre : r.motivo; }); });
  }

  /* ---------- v2.1: beneficiario automático + condición + rango de fechas (formato del portal SRI) ---------- */
  var RUBROS_UI = [['VIVIENDA', 'Vivienda / Construcción'], ['ALIMENTACION', 'Alimentación'], ['VESTIMENTA', 'Vestimenta'], ['SALUD', 'Salud'], ['EDUCACION', 'Enseñanza (Educación)']];
  function normRubro(x) {
    var r = String(x == null ? '' : x).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z]+/g, '_').replace(/^_|_$/g, '');
    if (r === 'ENSENANZA' || r === 'CONSTRUCCION') r = r === 'ENSENANZA' ? 'EDUCACION' : 'VIVIENDA';
    return RUBROS_UI.some(function (u) { return u[0] === r; }) ? r : '';
  }
  function fdmy(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  /* el beneficiario es el contribuyente activo: cédula de 10 dígitos (o los 10 primeros del RUC de persona natural) */
  function benAuto(cli) { var t = cedulaTitular(cli); return t ? { cedula: t.cedula, nombres: String((cli && cli.nombre) || '').trim(), perfil: t.perfil } : null; }
  function selStore(cli) { var s = store(cli); if (!s.sel || typeof s.sel !== 'object') s.sel = {}; return s.sel; }
  function topeCond(anio, cond, pct) {
    var cfg = D(), base = Math.round(cfg.factor_sbu * sbuC(anio) * P.tributario_sri.iva_general / 100), p = 0;
    if (cond === 'TERCERA_EDAD') p = cfg.tercera_edad.pct_del_tope;
    else if (cond === 'DISCAPACIDAD') {
      if (!(pct >= cfg.discapacidad.porcentaje_minimo && pct <= 100)) throw new Error('Discapacidad: ingrese el porcentaje del carné (' + cfg.discapacidad.porcentaje_minimo + ' a 100)');
      var tr = cfg.discapacidad.tramos.filter(function (t) { return pct >= t.desde && pct <= t.hasta; })[0]; p = tr ? tr.pct_del_tope : 0;
    } else throw new Error('Seleccione la condición');
    return { baseC: base, pct: p, topeC: Math.round(base * p / 100) };
  }
  /* compras PERSONALES con receptor = cédula del contribuyente (10 dígitos) e IVA > 0, dentro del rango */
  function comprobantesRango(cli, desde, hasta, asumir, ced) {
    var filas = [], excl = [], val = [], vistos = {};
    ((cli.contData && cli.contData.compras) || []).forEach(function (c) {
      var f = fechaISO(c && c.fecha); if (!f || f < desde || f > hasta) return;
      var ref = (c.num || 's/n') + ' · ' + mask(c.provIdent), v = c.clasifV2, rec = digits(c.idReceptor) || digits(v && v.receptorId);
      var cls = c.clasificacion || (c.gastoPersonal === true || /personal/i.test(c.tipoGasto || '') ? 'PERSONAL' : 'NEGOCIO');
      if (!rec && asumir && cls === 'PERSONAL' && c.importado !== true) rec = ced;
      if (!rec) { val.push({ ref: ref, motivo: 'Sin identificación del receptor' }); return; }
      if (/^9+$/.test(rec)) { excl.push({ ref: ref, motivo: 'Consumidor final' }); return; }
      if (rec.length === 13) { excl.push({ ref: ref, motivo: 'Factura con RUC (13): compra de negocio' }); return; }
      if (rec.length !== 10 || rec !== ced) { excl.push({ ref: ref, motivo: 'Receptor distinto de la cédula del contribuyente' }); return; }
      if (cls !== 'PERSONAL') { val.push({ ref: ref, motivo: 'Con su cédula pero no clasificada como personal' }); return; }
      var iva = cents(c.iva); if (iva <= 0) { excl.push({ ref: ref, motivo: 'Sin IVA pagado' }); return; }
      var llave = c.claveAcceso || [c.provIdent, c.num, c.fecha].join('|'); if (vistos[llave]) { excl.push({ ref: ref, motivo: 'Duplicado (misma llave)' }); return; } vistos[llave] = 1;
      var rd = '';
      if (v && v.desglose && v.desglose.length) rd = normRubro(v.desglose.slice().sort(function (a, b) { return cents(b.importe) - cents(a.importe); })[0].rubro);
      if (!rd) rd = normRubro((v && v.rubro) || c.catPersonal);
      filas.push({ key: llave, fecha: f, provIdent: digits(c.provIdent), prov: String(c.prov || ''), tipo: String(c.tipoDoc || 'Factura'), num: c.num || '', clave: c.claveAcceso || '', ivaC: iva, rubroDef: rd });
    });
    return { filas: filas, excl: excl, val: val };
  }
  function calcularRango(cli, o) {
    var a0 = acceso(cli); if (!a0.ok) throw new Error(a0.motivo);
    var cfg = D(), b = benAuto(cli); o = o || {};
    if (!b) throw new Error('El contribuyente activo debe ser persona natural (Cédula de 10 dígitos o RUC cuyos 10 primeros dígitos son su cédula)');
    var desde = fechaISO(o.desde), hasta = fechaISO(o.hasta), cond = o.condicion, pct = +o.pct || 0;
    if (!desde || !hasta || desde > hasta) throw new Error('Rango de fechas inválido: Desde debe ser menor o igual a Hasta');
    topeCond(+desde.slice(0, 4), cond, pct);   // valida condición, % de discapacidad y SBU antes de continuar
    var rub = cfg.rubros_primera_necesidad.map(function (r) { return normRubro(r); }), topes = {}, avisos = EST.avisos.slice(), base = comprobantesRango(cli, desde, hasta, o.asumir, b.cedula), sel = selStore(cli);
    function tope(mes) {
      if (!topes[mes]) {
        try { var t = topeCond(+mes.slice(0, 4), cond, pct); topes[mes] = { topeC: t.topeC, restoC: t.topeC, usadoC: 0, pct: t.pct }; }
        catch (e) { topes[mes] = { topeC: 0, restoC: 0, usadoC: 0, pct: 0 }; avisos.push(mes + ': ' + e.message); }
      }
      return topes[mes];
    }
    base.filas.sort(function (x, y) { return x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : String(x.num) < String(y.num) ? -1 : 1; });
    var sinTipo = 0, noAdm = 0, filas = base.filas.map(function (f, i) {
      var s = sel[f.key] || {}, rubro = s.r !== undefined ? normRubro(s.r) : f.rubroDef, marcado = s.s !== undefined ? s.s !== false : true;
      var elegible = rub.indexOf(rubro) >= 0, t = tope(f.fecha.slice(0, 7)), sol = 0;
      if (!rubro) sinTipo++; else if (!elegible) noAdm++;
      if (marcado && elegible) { sol = Math.min(f.ivaC, t.restoC); t.restoC -= sol; t.usadoC += sol; }   // el tope de cada mes se agota en orden cronológico
      return { n: i + 1, key: f.key, fecha: f.fecha, provIdent: f.provIdent, prov: f.prov, tipo: f.tipo, num: f.num, clave: f.clave, ivaC: f.ivaC, solicitadoC: sol, rubro: rubro, marcado: marcado, elegible: elegible };
    });
    var g = {}, totC = 0, totN = 0;
    filas.forEach(function (f) { if (f.solicitadoC <= 0) return; var k = f.provIdent + '|' + f.fecha.slice(0, 7); g[k] = g[k] || { ruc: f.provIdent, cant: 0, totalC: 0, anio: f.fecha.slice(0, 4), mes: f.fecha.slice(5, 7) }; g[k].cant++; g[k].totalC += f.solicitadoC; });
    var resumen = Object.keys(g).sort().map(function (k) { return g[k]; });
    resumen.forEach(function (x) { totC += x.totalC; totN += x.cant; });
    if (sinTipo) avisos.push(sinTipo + ' comprobante(s) sin tipo de gasto: seleccione uno para solicitar el IVA');
    if (noAdm) avisos.push(noAdm + ' comprobante(s) con tipo de gasto no admitido para devolución (admitidos: ' + rub.join(', ') + ')');
    if (base.val.length) avisos.push(base.val.length + ' comprobante(s) por validar quedaron fuera (receptor sin identificar o no marcado como personal)');
    return { ok: true, beneficiario: b, condicion: cond, desde: desde, hasta: hasta, filas: filas,
      resumen: resumen.map(function (x) { return { ruc: x.ruc, cant: x.cant, impuesto: 'IVA', total: fm(x.totalC), anio: x.anio, mes: x.mes }; }),
      totalComprobantes: totN, totalIvaSolicitado: fm(totC),
      topes: Object.keys(topes).sort().map(function (m) { return { mes: m, tope: fm(topes[m].topeC), usado: fm(topes[m].usadoC), pct: topes[m].pct }; }),
      excluidos: base.excl, porValidar: base.val, avisos: avisos };
  }
  function aCsvRango(r) {
    var l = ['periodo;fecha_emision;ruc_proveedor;numero_comprobante;clave_acceso;tipo_gasto;iva_factura;iva_a_devolver'];
    r.filas.forEach(function (f) { if (f.solicitadoC > 0) l.push([f.fecha.slice(0, 7), f.fecha, f.provIdent, f.num, f.clave, f.rubro, fm(f.ivaC), fm(f.solicitadoC)].map(csvCell).join(';')); });
    l.push(['TOTAL', '', '', '', '', '', '', r.totalIvaSolicitado].map(csvCell).join(';')); return l.join('\r\n');
  }
  function exportarRango(cli, o) {
    var r; try { r = calcularRango(cli, o); } catch (e) { return { ok: false, motivo: e.message }; }
    if (D().exportacion.requiere_consentimiento_titular && !(o && o.consentimiento === true)) return { ok: false, motivo: 'LOPDP: marque la autorización del titular para exportar', resultado: r };
    if (!(+r.totalIvaSolicitado > 0)) return { ok: false, motivo: 'No hay IVA solicitado para exportar', resultado: r };
    var csv = aCsvRango(r), nombre = 'DevolucionIVA_' + r.desde + '_a_' + r.hasta + '.csv';
    if (!(o && o.sinDescarga)) {
      var d = root.document, a = d.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = nombre; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
    hist(cli, 'DEVIVA_EXPORTADO', r.desde + '/' + r.hasta + ' · ' + r.totalComprobantes + ' comprobante(s) · ' + r.totalIvaSolicitado + ' · autorización del titular (LOPDP)');
    return { ok: true, csv: csv, nombre: nombre, resultado: r };
  }
  function montarPanel(el) {
    if (typeof el === 'string') el = root.document.getElementById(el); if (!el) return;
    var c0 = clienteActivo(), b0 = benAuto(c0), y = new Date().getFullYear(), q = function (s) { return el.querySelector(s); }, cur = null, aut = false;
    el.innerHTML = `<div class='p-3 jv-sri'><b>Devolución de IVA · Adulto Mayor / Persona con Discapacidad</b>
      <div id=dvBen style='margin:6px 0'></div>
      <div style='margin:6px 0'>Condición: <select id=dvCond><option value=TERCERA_EDAD>Adulto Mayor (Tercera Edad)</option><option value=DISCAPACIDAD>Persona con Discapacidad</option></select>
      <input id=dvPct type=number min=1 max=100 step=1 placeholder='% Discapacidad' style='width:120px' disabled>
      Desde <input id=dvDesde type=date> Hasta <input id=dvHasta type=date> <button id=dvGo>Consultar</button></div>
      <label><input id=dvMan type=checkbox> verifiqué que las compras manuales están a nombre de la cédula</label>
      <div id=dvMsg style='font-size:12px'></div><div id=dvOut style='font-size:12px;margin-top:6px'></div></div>`;
    var out = q('#dvOut');
    q('#dvBen').textContent = b0 ? 'Contribuyente: ' + b0.nombres + ' · Cédula ' + b0.cedula : 'El contribuyente activo no es persona natural: este módulo requiere Cédula (10) o RUC de persona natural.';
    var cs = (c0 && store(c0).condicion) || {};
    q('#dvCond').value = cs.condicion === 'DISCAPACIDAD' ? 'DISCAPACIDAD' : 'TERCERA_EDAD'; q('#dvPct').value = cs.pct || '';
    q('#dvDesde').value = cs.desde || y + '-01-01'; q('#dvHasta').value = cs.hasta || y + '-12-31';
    function opts() { return { condicion: q('#dvCond').value, pct: q('#dvPct').value, desde: q('#dvDesde').value, hasta: q('#dvHasta').value, asumir: q('#dvMan').checked }; }
    function html(r) {
      var rows = r.filas.map(function (f, i) {
        return `<tr><td>${f.n}</td><td>${esc(f.provIdent)} ${esc(f.prov)}</td><td>${esc(f.tipo)} ${esc(f.num)}</td><td>${esc(fdmy(f.fecha))}</td><td align=right>${esc(fm(f.ivaC))}</td><td align=right>${esc(fm(f.solicitadoC))}</td>` +
          `<td><select class=dvRub data-i=${i}><option value=''>Seleccione</option>${RUBROS_UI.map(function (u) { return `<option value=${u[0]}${u[0] === f.rubro ? ' selected' : ''}>${esc(u[1])}</option>`; }).join('')}</select></td>` +
          `<td><input type=checkbox class=dvSel data-i=${i}${f.marcado ? ' checked' : ''}></td></tr>`;
      }).join('') || `<tr><td colspan=8>Sin compras personales con Cédula de 10 dígitos e IVA en el rango</td></tr>`;
      var res = r.resumen.map(function (x) { return `<tr><td>${esc(x.ruc)}</td><td align=right>${esc(x.cant)}</td><td>${esc(x.impuesto)}</td><td align=right>${esc(x.total)}</td><td>${esc(x.anio)}</td><td>${esc(x.mes)}</td></tr>`; }).join('') || `<tr><td colspan=6>Sin IVA solicitado</td></tr>`;
      return `<p>${r.topes.map(function (t) { return esc(t.mes) + ': tope ' + esc(t.tope) + ' (' + esc(t.pct) + '%) · usado ' + esc(t.usado); }).join(' | ')}</p>` +
        `<table border=1 cellpadding=3 style='border-collapse:collapse'><thead><tr><th>No.</th><th>RUC y Razón Social Proveedor</th><th>Tipo y Serie Comprobante</th><th>Fecha Emisión</th><th>Monto IVA (USD)</th><th>IVA Solicitado (USD)</th><th>Tipo de Gasto</th><th>Seleccionar</th></tr></thead><tbody>${rows}</tbody></table>` +
        `<p><b>Detalle de comprobantes de venta</b></p><table border=1 cellpadding=3 style='border-collapse:collapse'><thead><tr><th>RUC Proveedor</th><th>Cantidad de Comprobantes</th><th>Impuesto</th><th>Valor Total del Impuesto (USD)</th><th>Año</th><th>Mes</th></tr></thead><tbody>${res}</tbody></table>` +
        `<p>Total Comprobantes: <b>${esc(r.totalComprobantes)}</b> · Total IVA Solicitado (USD): <b>${esc(r.totalIvaSolicitado)}</b></p>` +
        `<label><input id=dvAut type=checkbox${aut ? ' checked' : ''}> El titular autoriza el tratamiento de estos datos para su solicitud (LOPDP)</label> <button id=dvCsv>Exportar CSV</button><p>${esc(r.avisos.filter(function (x) { return !/pendiente|estado normativo/i.test(x); }).join(' | '))}</p>`;
    }
    function pintar() {
      var c = clienteActivo(); q('#dvPct').disabled = q('#dvCond').value !== 'DISCAPACIDAD';
      if (!c) { out.textContent = 'Seleccione un cliente'; return; }
      (P ? Promise.resolve(true) : cargarParametros()).then(function (ok) {
        if (!ok) { out.textContent = 'Parámetros rechazados: ' + EST.errores.join('; '); return; }
        try { cur = calcularRango(c, opts()); out.innerHTML = html(cur); q('#dvMsg').textContent = ''; } catch (e) { cur = null; out.textContent = e.message; }
      });
    }
    out.addEventListener('change', function (e) {
      var t = e.target; if (!t) return;
      if (t.id === 'dvAut') { aut = t.checked; return; }
      var i = t.getAttribute && t.getAttribute('data-i'), f = cur && i != null ? cur.filas[+i] : null, c = clienteActivo(); if (!f || !c) return;
      var s = selStore(c), esRub = t.classList.contains('dvRub'); s[f.key] = s[f.key] || {};
      if (esRub) s[f.key].r = t.value; else if (t.classList.contains('dvSel')) s[f.key].s = t.checked; else return;
      bitS('DevIVA v2: ' + (esRub ? 'tipo de gasto ' + (t.value || 'sin tipo') : 'selección ' + (t.checked ? 'sí' : 'no')) + ' · ' + mask(c.ident) + ' · ' + f.num);
      try { if (typeof sv === 'function') sv(); } catch (x) {}
      pintar();
    });
    out.addEventListener('click', function (e) {
      if (!e.target || e.target.id !== 'dvCsv') return;
      var r = exportarRango(clienteActivo(), Object.assign(opts(), { consentimiento: aut }));
      q('#dvMsg').textContent = r.ok ? 'CSV generado: ' + r.nombre : r.motivo;
    });
    q('#dvGo').addEventListener('click', function () {
      var c = clienteActivo(), o = opts();
      if (c) { store(c).condicion = { condicion: o.condicion, pct: +o.pct || 0, desde: o.desde, hasta: o.hasta }; try { if (typeof sv === 'function') sv(); } catch (x) {} }
      pintar();
    });
    ['#dvCond', '#dvPct', '#dvDesde', '#dvHasta', '#dvMan'].forEach(function (s) { q(s).addEventListener('change', pintar); });
    pintar();
  }

  var API = { version: VERSION, cargarParametros: cargarParametros, estado: function () { return JSON.parse(JSON.stringify(EST)); }, registrarBeneficiario: registrarBeneficiario, actualizarBeneficiario: actualizarBeneficiario,
    calcularMes: calcularMes, calcularRango: calcularRango, exportarRango: exportarRango, benAuto: benAuto, exportar: exportar, aCsv: aCsv, montarPanel: montarPanel, _cedulaTitular: cedulaTitular, _topeMes: function (b, p) { D(); return topeMes(b, p); } };
  root.JAVTEFA_DEVIVA = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
