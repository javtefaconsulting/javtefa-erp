/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* anexo-gp-107-rdep-v2.js  (ENTORNO DE PRUEBAS · NO PRODUCCIÓN)
 * Paso 3: Anexo de Gastos Personales (AGP) + registro de cargas + rebaja de IR + Formulario 107 + XML RDEP.
 * Se alimenta de cliente.contData.compras ya clasificadas por clasificador-gastos-v2.js (campo clasifV2).
 * PARAMETRIZACIÓN: ninguna tarifa, tope, canasta, porcentaje ni tramo vive en este código: todo se lee de
 *   parametros_sri-v2.json (tributario_sri.gastos_personales, tributario_sri.impuesto_renta_personas_naturales,
 *   relacion_dependencia). Si faltan o están inactivos, los cálculos se rechazan (fail-closed).
 * ZERO-RISK: sin borrado físico (cargas = baja lógica; historial solo-anexar), sin localStorage, sin red salvo fetch del JSON.
 * AISLAMIENTO: usa JAVTEFA_CLASIFICADOR.verificarAislamiento (RUC/Cédula) y bloquea ROL_CLIENTE (módulo exclusivo ROL_MATRIZ).
 * SUPUESTOS A CONFIRMAR: ver parametros_sri-v2.json (gastos_personales.pendientes y relacion_dependencia.*.estado);
 *   el XSD del RDEP proviene del portal SRI sin fecha de versión; los casilleros del F107 NO están cargados. */
(function (root) {
  'use strict';
  var VERSION = 'anexo-gp-107-rdep-v2.0-borrador';
  var P = null, EST = { cargado: false, errores: [], avisos: [], rdep: false };

  /* ---------- utilidades ---------- */
  function cents(x) { return Math.round((+x + Number.EPSILON) * 100) || 0; }
  function fm(c) { return (c / 100).toFixed(2); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mask(id) { id = digits(id); return id.length > 5 ? id.slice(0, 3) + '***' + id.slice(-2) : '***'; }
  function sanit(s) { return String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim(); }
  function usuario() { try { return typeof curUser !== 'undefined' && curUser ? String(curUser) : 'sistema'; } catch (e) { return 'sistema'; } }
  function bitS(m) { try { if (typeof bit === 'function') bit(m, usuario()); } catch (e) {} }
  function avisar(m, err) { try { if (typeof toast === 'function') toast(m, !!err); } catch (e) {} }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function clienteActivo() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }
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
  /* reparto exacto en centavos (mayor resto) */
  function repartir(totalC, pesos) {
    var s = pesos.reduce(function (a, b) { return a + b; }, 0), base = pesos.map(function () { return 0; });
    if (!s || totalC <= 0) return base;
    base = pesos.map(function (p) { return Math.floor(totalC * p / s); });
    var resto = totalC - base.reduce(function (a, b) { return a + b; }, 0);
    pesos.map(function (p, i) { return { i: i, r: (totalC * p / s) - base[i] }; }).sort(function (a, b) { return b.r - a.r; }).slice(0, resto).forEach(function (o) { base[o.i]++; });
    return base;
  }

  /* ---------- control de acceso y aislamiento ---------- */
  function esRolCliente() {
    try { var s = root.JAVTEFA_CLOUD && root.JAVTEFA_CLOUD.sesion && root.JAVTEFA_CLOUD.sesion(); if (s && s.rol === 'cliente') return true; } catch (e) {}
    try { if (typeof curRole !== 'undefined' && curRole === 'CLIENT') return true; } catch (e) {}
    return false;
  }
  function acceso(cli) {
    if (!cli) return { ok: false, motivo: 'Sin cliente' };
    if (esRolCliente()) return { ok: false, motivo: 'ROL_CLIENTE: el Anexo GP / F107 / RDEP es exclusivo de ROL_MATRIZ (contador)' };
    var c = root.JAVTEFA_CLASIFICADOR;
    if (c && typeof c.verificarAislamiento === 'function') return c.verificarAislamiento({ cliente: cli });
    var act = clienteActivo();
    if (!act || !digits(cli.ident) || digits(act.ident) !== digits(cli.ident)) return { ok: false, motivo: 'Sin aislamiento verificable por RUC/Cédula (cargue clasificador-gastos-v2.js)' };
    return { ok: true };
  }

  /* ---------- parámetros externos (fail-closed) ---------- */
  function validarParametros(p) {
    var err = [], av = [], t = p && p.tributario_sri, g = t && t.gastos_personales, ir = t && t.impuesto_renta_personas_naturales;
    if (!g || g.activo !== true) err.push('tributario_sri.gastos_personales no está activo/cargado');
    else {
      if (!num(g.canasta_familiar_basica_usd) || g.canasta_familiar_basica_usd <= 0) err.push('canasta_familiar_basica_usd inválida');
      if (!num(g.porcentaje_rebaja) || g.porcentaje_rebaja <= 0 || g.porcentaje_rebaja > 100) err.push('porcentaje_rebaja inválido');
      var cc = g.canastas_por_cargas || {};
      ['0', '1', '2', '3', '4', '5_o_mas'].forEach(function (k) { if (!num(cc[k]) || cc[k] <= 0) err.push('canastas_por_cargas.' + k + ' inválido'); });
      if (!num(g.canastas_discapacidad_o_enfermedad_catastrofica) || g.canastas_discapacidad_o_enfermedad_catastrofica <= 0) err.push('canastas_discapacidad_o_enfermedad_catastrofica inválido');
      if (!Array.isArray(g.rubros) || !g.rubros.length) err.push('rubros ausentes');
      if (!num(g.ejercicio)) err.push('ejercicio ausente');
      if (g.valor_computable_comprobante !== 'TOTAL_CON_IVA' && g.valor_computable_comprobante !== 'SIN_IVA') err.push('valor_computable_comprobante inválido');
      (g.pendientes || []).forEach(function (x) { av.push('PENDIENTE normativo: ' + x); });
      var tr = ir && ir[String(g.ejercicio)];
      if (!tr || tr.activo !== true || !Array.isArray(tr.tabla_tramos) || !tr.tabla_tramos.length) err.push('tabla del impuesto a la renta del ejercicio ' + g.ejercicio + ' no activa');
      else tr.tabla_tramos.forEach(function (x, i, a) {
        if (!num(x.desde) || !num(x.imp_fraccion_basica) || !num(x.pct_excedente)) err.push('tramo ' + i + ' inválido');
        if (i > 0 && a[i - 1].hasta !== x.desde) err.push('tramos no contiguos en ' + i);
        if (i < a.length - 1 && !num(x.hasta)) err.push('tramo ' + i + ' sin límite superior');
      });
      if (tr && !num(tr.base_exenta_anual_usd)) err.push('base_exenta_anual_usd ausente');
    }
    var rd = p && p.relacion_dependencia && p.relacion_dependencia.rdep;
    var rdOk = !!(rd && rd.activo === true && rd.formulas && rd.formulas.ingGravConEsteEmpl && rd.formulas.basImp);
    if (!rdOk) av.push('relacion_dependencia.rdep inactivo o incompleto: F107/RDEP deshabilitados');
    var f = p && p.relacion_dependencia && p.relacion_dependencia.formulario_107;
    if (!f || f.activo !== true || !f.casilleros) av.push('Formulario 107: numeración de casilleros PENDIENTE (se genera con nombres de campo del XSD)');
    return { errores: err, avisos: av, rdep: rdOk };
  }
  function aplicarParametros(p) {
    var v = validarParametros(p);
    EST = { cargado: false, errores: v.errores, avisos: v.avisos, rdep: false };
    if (v.errores.length) { P = null; bitS('AGP v2: parámetros rechazados · ' + v.errores.slice(0, 3).join(' ; ')); return false; }
    P = p; EST.cargado = true; EST.rdep = v.rdep; return true;
  }
  function cargarParametros(origen) {
    if (origen && typeof origen === 'object') return Promise.resolve(aplicarParametros(origen));
    if (typeof fetch !== 'function') { EST.errores = ['fetch no disponible: use cargarParametros(objeto)']; return Promise.resolve(false); }
    var ruta = origen || root.JAVTEFA_AGP_PARAMS_URL || 'parametros_sri.json';
    return fetch(ruta, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(aplicarParametros)
      .catch(function (e) { EST = { cargado: false, errores: ['No se pudo cargar ' + ruta + ': ' + (e && e.message)], avisos: [], rdep: false }; return false; });
  }
  function requerir(ej) {
    if (!P) throw new Error('Parámetros no cargados o inválidos (ver estado().errores): cálculo rechazado');
    if (ej != null) jvEjercicio(+ej);
  }
  function GP() { return P.tributario_sri.gastos_personales; }
  function IR() { return P.tributario_sri.impuesto_renta_personas_naturales[String(GP().ejercicio)]; }
  function RD() { return P.relacion_dependencia && P.relacion_dependencia.rdep; }

  function jvEjercicio(ej) { /* JV_F107_V2 */
  var g = P.tributario_sri.gastos_personales, tr = P.tributario_sri.impuesto_renta_personas_naturales[String(ej)];
  if (!tr || tr.activo !== true || !tr.tabla_tramos || !tr.tabla_tramos.length) throw new Error('No hay tabla de IR activa para ' + ej);
  var por = g.canasta_por_ejercicio || {}, cfb = +por[ej];
  if (!(cfb > 0) && ej === 2027) { cfb = +por[2026]; root.JV_AVISO_CFB(2027); }
  if (!(cfb > 0)) throw new Error('Falta la Canasta Familiar Básica de ' + ej + ' en parametros_sri.json');
  g.ejercicio = ej; g.canasta_familiar_basica_usd = cfb;
}
  function jvBanner() {
  root.JV_CFB_PROVISIONAL = true;
  var d = root.document; if (!d || d.getElementById('jvCfbAviso')) return;
  var b = d.createElement('div'); b.id = 'jvCfbAviso'; b.setAttribute('role', 'alert'); b.title = 'Clic para cerrar';
  b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:10px;border:2px solid #d97706;border-radius:8px;background:#fef3c7;color:#92400e;font-weight:600;cursor:pointer';
  b.textContent = '⚠ CFB 2027 provisional hasta publicación INEC (se usa la CFB 2026).';
  b.onclick = function () { b.remove(); }; d.body.appendChild(b);
}
  function jvValidar(items, ruc, err) {
  if (!/^\d{10}001$/.test(ruc)) err.push('RUC del empleador inválido (13 dígitos terminados en 001)');
  items.forEach(function (it, i) {
    var p = 'Trabajador ' + (i + 1) + ': ';
    if (it.n.tipIdRet === 'C' && !cedulaValida(it.n.idRet)) err.push(p + 'cédula inválida');
    if (!it.n.apellidoTrab || !it.n.nombreTrab) err.push(p + 'faltan apellidos o nombres');
    [it.r.F, it.r.D].forEach(function (o) { Object.keys(o).forEach(function (k) { if (!isFinite(o[k]) || o[k] < 0) err.push(p + 'valor no válido en ' + k); }); });
  });
}
  function jvAnio(el) { return +el.querySelector('#jvAnio').value; }
  function jvIdx(el) { return +el.querySelector('#jvTrab').value || 0; }
  function jvSumarRoles(cli, anio) {
  var mapa = {};
  ((cli.contData && cli.contData.nominas) || []).forEach(function (n) {
    var a = (/20\d{2}/.exec(String(n.periodo || '')) || /20\d{2}/.exec(String(n.fecha || '')) || [])[0];
    if (+a !== anio || /anul/i.test(n.estado || '')) return;
    var id = digits(n.empleadoCedula) || String(n.empleadoId);
    var t = mapa[id] || (mapa[id] = { id: id, nombre: n.empleadoNombre || '', roles: 0, grav: 0, extra: 0, d3: 0, d4: 0, fr: 0, iess: 0, ir: 0, hayIr: false, he: false });
    var c = function (v) { return Math.round((+v || 0) * 100); };
    t.roles++; t.d3 += c(n.dec3); t.d4 += c(n.dec4); t.fr += c(n.fondo); t.iess += c(n.iess);
    t.grav += c(n.totalIngresos) - c(n.dec3) - c(n.dec4) - c(n.fondo);
    t.extra += c(n.comisiones) + c(n.bonos);
    if (+n.horas100 || +n.horas50 || +n.horas25) t.he = true;
    var ir = n.ir != null ? n.ir : (n.retIR != null ? n.retIR : n.impRenta);
    if (ir != null) { t.hayIr = true; t.ir += c(ir); }
  });
  return Object.keys(mapa).map(function (k) { return mapa[k]; });
}
  function jvPanelExtra(el, cli, msg, calc, rubros) {
  var d = root.document, caja = d.createElement('div'), lista = [], ruc = '';
  caja.style.margin = '6px 0';
  var hoy = new Date().getFullYear() >= 2027 ? 2027 : 2026;
  caja.innerHTML = 'Año fiscal <select id="jvAnio"><option>2026</option><option>2027</option></select> Trabajador F107 <select id="jvTrab"></select> ' +
    '<button id="jvPdf">Descargar PDF F107</button> <button id="jvRoles">Cargar desde roles de nómina</button> <select id="jvEmp" hidden></select><div id="jvForm"></div>';
  var out = el.querySelector('#agpOut'); out.parentNode.insertBefore(caja, out);
  var q = function (s) { return caja.querySelector(s); };
  q('#jvAnio').value = String(hoy);
  function relDep() { var c = cli(); return c && c.contData && c.contData.agp && c.contData.agp.relDep; }
  function llenarTrab() {
    var r = relDep(), s = q('#jvTrab'); s.textContent = '';
    ((r && r.trabajadores) || []).forEach(function (w, i) { var o = d.createElement('option'); o.value = i; o.textContent = (w.apellidoTrab || '') + ' ' + (w.nombreTrab || ''); s.appendChild(o); });
  }
  function form() {
    var t = lista[+q('#jvEmp').value], f = q('#jvForm'); f.textContent = ''; if (!t) return;
    var r = relDep(), w = ((r && r.trabajadores) || []).filter(function (x) { return x.idRet === t.id && +x.ejercicio === jvAnio(el); })[0] || {};
    var p = t.nombre.trim().split(/\s+/), na = p.length > 2 ? 2 : 1, g = w.gastos || {}, ing = w.ingresos || {};
    var campos = [['apellidoTrab', 'Apellidos', w.apellidoTrab || p.slice(0, na).join(' ')], ['nombreTrab', 'Nombres', w.nombreTrab || p.slice(na).join(' ')], ['estab', 'Establecimiento', w.estab || '001'],
      ['suelSal', 'Sueldos (incluye horas extras)', (t.grav - t.extra) / 100], ['sobSuelComRemu', 'Comisiones y bonos', t.extra / 100],
      ['decimTer', 'Décimo tercero (exento)', t.d3 / 100], ['decimCuar', 'Décimo cuarto (exento)', t.d4 / 100], ['fondoReserva', 'Fondos de reserva (exento)', t.fr / 100],
      ['apoPerIess', 'Aporte personal IESS', t.iess / 100], ['valRet', 'IR retenido', t.hayIr ? t.ir / 100 : (w.valRet || 0)], ['numCargas', 'N.º de cargas', w.numCargas || 0]]
      .concat(rubros.map(function (u) { return ['g_' + u[0], 'Gasto ' + u[1], g[u[0]] || 0]; }));
    if (!t.hayIr && ing.otrosIngRenGrav) campos.push(['otrosIngRenGrav', 'Otros ingresos gravados', ing.otrosIngRenGrav]);
    campos.forEach(function (c) {
      var l = d.createElement('label'), i = d.createElement('input'); l.style.cssText = 'display:inline-block;margin:2px 6px';
      l.textContent = c[1] + ' '; i.setAttribute('data-k', c[0]); i.value = c[2]; i.size = 12; l.appendChild(i); f.appendChild(l);
    });
    var lab = d.createElement('label'); lab.innerHTML = '<input type="checkbox" id="jvCat"> Enfermedad catastrófica, rara o huérfana'; f.appendChild(lab);
    q('#jvCat').checked = w.enfcatastro === 'SI';
    var avisos = [t.roles + ' rol(es) sumados. Revise antes de guardar.'];
    if (!t.hayIr) avisos.push('Los roles no registran IR retenido: ingréselo manualmente.');
    if (t.he) avisos.push('Hay horas extras incluidas en Sueldos: si corresponde, páselas a Comisiones y bonos.');
    if (Math.abs(t.iess - Math.round(t.grav * 0.0945)) > t.roles * 5) avisos.push('El IESS de los roles no cuadra con 9,45%: verifique.');
    var a = d.createElement('p'); a.textContent = avisos.join(' '); f.appendChild(a);
    var b = d.createElement('button'); b.type = 'button'; b.textContent = 'Guardar trabajador'; f.appendChild(b);
    b.onclick = function () {
      var c = cli(); if (!c || digits(c.ident) !== ruc) return msg('El cliente activo cambió: vuelva a cargar los roles.');
      var v = {}, malo = null;
      f.querySelectorAll('input[data-k]').forEach(function (i) {
        var k = i.getAttribute('data-k');
        if (k === 'apellidoTrab' || k === 'nombreTrab' || k === 'estab') { v[k] = i.value.trim(); return; }
        v[k] = +String(i.value).replace(',', '.'); if (!isFinite(v[k]) || v[k] < 0) malo = k;
      });
      if (malo) return msg('Valor no válido en ' + malo);
      var nuevo = { esTitular: false, ejercicio: jvAnio(el), tipIdRet: 'C', idRet: t.id, apellidoTrab: v.apellidoTrab, nombreTrab: v.nombreTrab, estab: v.estab, numCargas: v.numCargas,
        enfcatastro: q('#jvCat').checked ? 'SI' : 'NO', apoPerIess: v.apoPerIess, valRet: v.valRet, ingresos: Object.assign({}, w.ingresos), gastos: {} };
      ['suelSal', 'sobSuelComRemu', 'decimTer', 'decimCuar', 'fondoReserva'].forEach(function (k) { nuevo.ingresos[k] = v[k]; });
      rubros.forEach(function (u) { nuevo.gastos[u[0]] = v['g_' + u[0]]; });
      var prev = relDep(), mismo = prev && prev.empleador && digits(prev.empleador.ruc) === ruc;
      if (prev && !mismo && !root.confirm('Hay datos guardados de otro empleador. ¿Reemplazarlos? (se conserva una versión anterior)')) return;
      var otros = mismo ? prev.trabajadores.filter(function (x) { return !x.esTitular && +x.ejercicio === nuevo.ejercicio && x.idRet !== nuevo.idRet; }) : [];
      var res = guardarRelDep(c, { empleador: Object.assign({}, mismo && prev.empleador, { ruc: ruc, razonSocial: c.nombre || c.razonSocial || '' }), trabajadores: otros.concat([nuevo]) });
      msg(res.ok ? 'Trabajador guardado.' : res.motivo); llenarTrab(); q('#jvTrab').value = String(otros.length);
    };
  }
  q('#jvRoles').onclick = function () {
    var c = cli(); if (!c) return msg('Abra un cliente.');
    ruc = digits(c.ident); lista = jvSumarRoles(c, jvAnio(el));
    var s = q('#jvEmp'); s.textContent = ''; s.hidden = !lista.length;
    lista.forEach(function (t, i) { var o = d.createElement('option'); o.value = i; o.textContent = t.nombre + ' (' + t.roles + ' roles)'; s.appendChild(o); });
    if (!lista.length) { q('#jvForm').textContent = 'No hay roles de ' + jvAnio(el) + ' en este cliente.'; return; }
    form();
  };
  q('#jvEmp').onchange = form;
  q('#jvAnio').onchange = function () { q('#jvForm').textContent = ''; q('#jvEmp').hidden = true; calc(); };
  q('#jvPdf').onclick = function () { cargarParametros().then(function () { var r = jvPdfF107(cli(), jvAnio(el), jvIdx(el)); msg(r.ok ? 'PDF F107 generado.' : r.motivo); }); };
  llenarTrab();
}
  function jvPdfF107(cli, anio, idx) {
  var f = generarF107(cli, anio, idx); if (!f.ok) return f;
  if (!root.jspdf || !root.jspdf.jsPDF) return { ok: false, motivo: 'jsPDF no está disponible' };
  var doc = new root.jspdf.jsPDF({ unit: 'pt', format: 'a4' }), y = 40;
  if (!doc.autoTable) return { ok: false, motivo: 'autoTable no está disponible' };
  function tabla(head, body) { doc.autoTable({ startY: y, head: [head], body: body, styles: { fontSize: 8, cellPadding: 2 }, headStyles: { fillColor: [30, 58, 95] } }); y = doc.lastAutoTable.finalY + 10; }
  doc.setFontSize(12); doc.text('Formulario 107 · Comprobante de retenciones en la fuente del Impuesto a la Renta', 40, y); y += 14;
  doc.setFontSize(9); doc.text('Ingresos del trabajo en relación de dependencia · Ejercicio fiscal ' + anio, 40, y); y += 10;
  if (anio === 2027 && root.JV_CFB_PROVISIONAL) { doc.text('CFB 2027 provisional hasta publicación INEC.', 40, y + 4); y += 14; }
  tabla(['Empleador', ''], [['RUC', f.empleador.ruc], ['Razón social', f.empleador.razonSocial]]);
  tabla(['Trabajador', ''], [['Identificación', f.trabajador.idRet], ['Apellidos y nombres', f.trabajador.apellidos + ' ' + f.trabajador.nombres]]);
  f.secciones.forEach(function (s) { tabla([s.titulo, 'USD'], s.campos.map(function (c) { return [c.label, c.valor]; })); });
  if (y > 730) { doc.addPage(); y = 40; }
  y += 55; doc.line(60, y, 240, y); doc.line(350, y, 530, y); doc.setFontSize(8);
  doc.text('Firma del Empleador / Agente de retención', 68, y + 12); doc.text('Firma del Trabajador', 405, y + 12);
  doc.save('F107_' + anio + '_' + f.trabajador.idRet + '.pdf');
  return { ok: true };
}
  root.JV_AVISO_CFB = function (anio) { if (+anio === 2027) jvAvisar2027(); };
  function jvAvisar2027() { if (typeof fetch !== 'function') return; fetch(root.JAVTEFA_AGP_PARAMS_URL || 'parametros_sri.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (!(+j.tributario_sri.gastos_personales.canasta_por_ejercicio[2027] > 0)) jvBanner(); }).catch(jvBanner); }

  /* ---------- cálculo: tabla de IR y rebaja (todo en centavos enteros) ---------- */
  function impuestoRenta(baseC) {
    var t = IR().tabla_tramos, i, x;
    for (i = 0; i < t.length; i++) {
      x = t[i];
      if (x.hasta == null || baseC <= cents(x.hasta)) return cents(x.imp_fraccion_basica) + Math.round(Math.max(0, baseC - cents(x.desde)) * x.pct_excedente / 100);
    }
    return 0;
  }
  function limitesRebaja(nCargas, especial) {
    var g = GP(), canastas = especial ? g.canastas_discapacidad_o_enfermedad_catastrofica : g.canastas_por_cargas[nCargas >= 5 ? '5_o_mas' : String(nCargas)];
    return { canastas: canastas, topeC: cents(g.canasta_familiar_basica_usd) * canastas, pctBp: Math.round(g.porcentaje_rebaja * 100) };
  }
  function rebajaDe(gastosC, lim) {
    var baseC = Math.min(gastosC, lim.topeC);
    return { baseC: baseC, rebajaC: Math.round(baseC * lim.pctBp / 10000), rebajaMaxC: Math.round(lim.topeC * lim.pctBp / 10000) };
  }

  /* ---------- almacenamiento en cliente.contData.agp (solo-anexar) ---------- */
  function agp(cli) {
    cli.contData = cli.contData || {};
    var a = cli.contData.agp; if (!a || typeof a !== 'object') a = cli.contData.agp = {};
    if (!Array.isArray(a.cargas)) a.cargas = [];
    if (!Array.isArray(a.historial)) a.historial = [];
    return a;
  }
  function hist(cli, accion, detalle) {
    agp(cli).historial.push({ fecha: new Date().toISOString(), usuario: usuario(), accion: accion, detalle: detalle || '' });
    bitS('AGP v2: ' + accion + ' · ' + mask(cli.ident) + (detalle ? ' · ' + detalle : ''));
    try { if (typeof sv === 'function') sv(); } catch (e) {}
  }

  /* ---------- cargas familiares ---------- */
  var PARENTESCOS = ['HIJO', 'CONYUGE', 'UNION_HECHO', 'PADRE', 'MADRE'];
  function perfilCargas(cli) {
    var a = agp(cli), act = a.cargas.filter(function (x) { return x.activa !== false; });
    return { n: act.length, ids: act.map(function (x) { return String(x.ident); }),
      especial: !!a.titularDiscapacidadOCatastrofica || act.some(function (x) { return x.enfermedadCatastrofica || x.discapacidad; }) };
  }
  function configurarTitular(cli, o) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    agp(cli).titularDiscapacidadOCatastrofica = !!(o && o.discapacidadOCatastrofica);
    hist(cli, 'TITULAR_ESPECIAL', agp(cli).titularDiscapacidadOCatastrofica ? 'SI' : 'NO'); return { ok: true };
  }
  function registrarCarga(cli, d) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    try { requerir(); } catch (e) { return { ok: false, motivo: e.message }; }
    d = d || {};
    var g = GP(), ident = digits(d.ident), par = String(d.parentesco || '').toUpperCase(), av = [], nom = sanit(d.nombres), ape = sanit(d.apellidos), a = agp(cli);
    if (!cedulaValida(ident)) return { ok: false, motivo: 'Cédula de la carga inválida (10 dígitos, módulo 10)' };
    if (PARENTESCOS.indexOf(par) < 0) return { ok: false, motivo: 'Parentesco inválido (' + PARENTESCOS.join(' / ') + ')' };
    if (digits(cli.ident).slice(0, 10) === ident) return { ok: false, motivo: 'El titular no puede ser su propia carga' };
    if (nom.length < 2 || ape.length < 2) return { ok: false, motivo: 'Nombres y apellidos requeridos (solo letras)' };
    if (d.dependeEconomicamente !== true) return { ok: false, motivo: 'Debe confirmarse la dependencia económica del titular' };
    if (a.cargas.some(function (x) { return x.activa !== false && x.ident === ident; })) return { ok: false, motivo: 'Esta persona ya está registrada como carga activa' };
    var ing = +d.ingresosGravadosAnuales || 0, tope = IR().base_exenta_anual_usd;
    if (ing > tope) return { ok: false, motivo: 'La carga percibe ingresos gravados superiores a ' + tope + ' (no califica)' };
    var disc = !!(d.discapacidad && d.discapacidad.si), pd = disc ? +d.discapacidad.porcentaje : 0;
    if (disc && !(pd > 0 && pd <= 100)) return { ok: false, motivo: 'Discapacidad: indique el porcentaje del carné (1-100)' };
    if (disc && g.discapacidad_porcentaje_min == null) av.push('Umbral legal mínimo de discapacidad no cargado (PENDIENTE): validar carné');
    if (disc && g.discapacidad_porcentaje_min != null && pd < g.discapacidad_porcentaje_min) return { ok: false, motivo: 'Porcentaje de discapacidad menor al mínimo legal' };
    var fn = fechaISO(d.fechaNacimiento);
    if (par === 'HIJO') {
      if (!fn) return { ok: false, motivo: 'Fecha de nacimiento requerida para hijos' };
      var edad = +g.ejercicio - (+fn.slice(0, 4));
      if (edad > g.carga_hijo_edad_max && !disc) return { ok: false, motivo: 'Hijo mayor de ' + g.carga_hijo_edad_max + ' años sin discapacidad' };
      if (edad === g.carga_hijo_edad_max) av.push('Hijo en el límite de edad (' + edad + '): confirmar condición');
    }
    try {
      if (typeof db !== 'undefined' && db && Array.isArray(db.clientes) && db.clientes.length > 1 && db.clientes.some(function (c) {
        return c !== cli && c.contData && c.contData.agp && (c.contData.agp.cargas || []).some(function (x) { return x.activa !== false && x.ident === ident; }); }))
        av.push('Esta persona ya figura como carga en otro contribuyente: el SRI no admite doble registro');
    } catch (e) {}
    var c = { id: a.cargas.length + 1, ident: ident, tipoId: 'C', nombres: nom, apellidos: ape, parentesco: par, fechaNacimiento: fn || null,
      discapacidad: disc ? { porcentaje: pd } : null, enfermedadCatastrofica: !!d.enfermedadCatastrofica, ingresosGravadosAnuales: ing, activa: true, alta: new Date().toISOString() };
    a.cargas.push(c); hist(cli, 'CARGA_ALTA', mask(ident) + ' · ' + par);
    return { ok: true, carga: c, avisos: av };
  }
  function darDeBajaCarga(cli, ident, motivo) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    var c = agp(cli).cargas.filter(function (x) { return x.activa !== false && x.ident === digits(ident); })[0];
    if (!c) return { ok: false, motivo: 'Carga activa no encontrada' };
    c.activa = false; c.baja = new Date().toISOString(); c.motivoBaja = String(motivo || '').slice(0, 200);   // baja lógica: nunca se borra
    hist(cli, 'CARGA_BAJA', mask(ident)); return { ok: true };
  }

  /* Subtotal sin IVA = total - IVA (incluye base gravada + base 0% + exento/no objeto, que el ERP no guarda por separado).
     Respaldo si falta total: base + base0. Nunca menor que base + base0. */
  function subtotalSinIvaC(c) {
    var bb = cents(c.base) + cents(c.base0), t = cents(c.total), i = cents(c.iva);
    return t > 0 && t >= i ? Math.max(bb, t - i) : bb;
  }
  /* Consumidor Final (9999999999999) o comprobante importado sin identificación del receptor: nunca sustenta gasto personal */
  function esConsumidorFinal(c) {
    var v = c.clasifV2, id = digits(c.idReceptor || (v && v.receptorId));
    return !!(v && v.perfil === 'CONSUMIDOR_FINAL') || /^9{10,13}$/.test(id) || (c.importado === true && !id);
  }

  /* ---------- consolidación AGP desde compras clasificadas ---------- */
  function consolidar(cli, ejercicio) {
    var a0 = acceso(cli); if (!a0.ok) throw new Error(a0.motivo);
    requerir(ejercicio); ejercicio = GP().ejercicio;
    var g = GP(), rubros = g.rubros.map(function (r) { return String(r).toLowerCase(); }), pc = perfilCargas(cli), B = root.JAVTEFA_BLINDAJE,
      ac = {}, ben = {}, excl = [], val = [], vistos = {}, usados = 0;
    rubros.forEach(function (r) { ac[r] = 0; });
    ((cli.contData && cli.contData.compras) || []).forEach(function (c) {
      if (!c || String(c.fecha || '').slice(0, 4) !== String(ejercicio)) return;
      var cls = c.clasificacion || (c.gastoPersonal === true || /personal/i.test(c.tipoGasto || '') ? 'PERSONAL' : 'NEGOCIO');   // mismo criterio que clasifDe del ERP
      if (cls !== 'NEGOCIO' && esConsumidorFinal(c)) { excl.push({ ref: (c.num || 's/n') + ' · ' + mask(c.provIdent), motivo: 'No sustenta gasto personal: Consumidor Final o sin identificación válida' }); return; }
      if (cls !== 'PERSONAL') return;
      var v = c.clasifV2, ref = (c.num || 's/n') + ' · ' + mask(c.provIdent);
      var rid = digits(c.idReceptor || (v && v.receptorId)), cat = String(c.catPersonal || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '_');
      if ((!v || v.deducibleGP == null) && rubros.indexOf(cat) >= 0 && (!rid || rid.slice(0, 10) === digits(cli.ident).slice(0, 10))) {
        if (!rid) val.manual = (val.manual || 0) + 1;
        v = { deducibleGP: true, relacion: 'TITULAR', rubro: cat };
      }
      if (!v) { val.push({ ref: ref, motivo: 'Clasificada a mano en el ERP sin análisis de receptor: validar' }); return; }
      if (v.deducibleGP == null) { val.push({ ref: ref, motivo: 'Reclasificación manual sin verificar receptor/rubro: validar' }); return; }
      if (v.deducibleGP !== true) { excl.push({ ref: ref, motivo: 'No sustenta gasto personal (' + v.perfil + '/' + v.relacion + ')' }); return; }
      if (v.relacion !== 'TITULAR' && v.relacion !== 'CARGA') { excl.push({ ref: ref, motivo: 'Receptor no es titular ni carga' }); return; }
      if (v.relacion === 'CARGA' && pc.ids.indexOf(String(v.receptorId)) < 0) { excl.push({ ref: ref, motivo: 'Receptor ya no figura como carga activa' }); return; }
      var an = B && B.analizarComprobante ? B.analizarComprobante(c, cli.ident, 'compras') : null;
      var llave = (an && an.llave) || c.claveAcceso || [c.provIdent, c.num, c.fecha].join('|');
      if (vistos[llave]) { excl.push({ ref: ref, motivo: 'Duplicado (misma llave): se cuenta una sola vez' }); return; }
      vistos[llave] = 1;
      var totC = g.valor_computable_comprobante === 'SIN_IVA' ? subtotalSinIvaC(c) : cents(c.total), partes;
      if (v.desglose && v.desglose.length > 1) {
        var rp = repartir(totC, v.desglose.map(function (x) { return cents(x.importe); }));
        partes = v.desglose.map(function (x, i) { return { r: String(x.rubro).toLowerCase(), c: rp[i] }; });
      } else partes = [{ r: String(v.rubro).toLowerCase(), c: totC }];
      var k = v.relacion === 'TITULAR' ? 'TITULAR' : String(v.receptorId); ben[k] = ben[k] || {};
      partes.forEach(function (p) { if (rubros.indexOf(p.r) < 0 || p.c <= 0) return; ac[p.r] += p.c; ben[k][p.r] = (ben[k][p.r] || 0) + p.c; });
      usados++;
    });
    var tot = rubros.reduce(function (s, r) { return s + ac[r]; }, 0);
    return { ejercicio: ejercicio, rubros: ac, totalC: tot, beneficiarios: ben, excluidos: excl, porValidar: val, comprobantes: usados,
      avisos: ['Las notas de crédito no se descuentan (pendiente normativo/operativo)'].concat(val.manual ? [val.manual + ' compra(s) manual(es) sin receptor se sumaron al titular: verifique el comprobante'] : []).concat(val.length ? [val.length + ' comprobante(s) por validar quedaron fuera'] : []) };
  }
  function calcularRebaja(cli, ejercicio, opts) {
    var cons = consolidar(cli, ejercicio), pc = perfilCargas(cli), lim = limitesRebaja(pc.n, pc.especial), r = rebajaDe(cons.totalC, lim);
    var out = { ejercicio: cons.ejercicio, cargas: pc.n, regimenEspecial: pc.especial, canastas: lim.canastas, canastaUsd: GP().canasta_familiar_basica_usd,
      limiteMaxGastos: fm(lim.topeC), gastosConsolidados: fm(cons.totalC), baseRebaja: fm(r.baseC), rebajaMaximaPosible: fm(r.rebajaMaxC), rebaja: fm(r.rebajaC),
      excedeTope: cons.totalC > lim.topeC, consolidado: cons, avisos: cons.avisos.slice() };
    if (opts && opts.baseImponible != null) {
      var imp = impuestoRenta(cents(opts.baseImponible)), ap = Math.min(r.rebajaC, imp);
      out.impuestoCausado = fm(imp); out.rebajaAplicable = fm(ap); out.impuestoNetoRebaja = fm(imp - ap);
    }
    if (out.excedeTope) out.avisos.push('Los gastos superan el tope: la rebaja se calcula sobre el tope');
    return out;
  }

  /* ---------- relación de dependencia: datos, cálculo, F107 y RDEP ---------- */
  var INGRESOS = ['suelSal', 'sobSuelComRemu', 'partUtil', 'intGrabGen', 'impRentEmpl', 'decimTer', 'decimCuar', 'fondoReserva', 'salarioDigno', 'otrosIngRenGrav'];
  var LABELS = { suelSal: 'Sueldos y salarios', sobSuelComRemu: 'Sobresueldos, comisiones y otras remuneraciones', partUtil: 'Participación de utilidades', intGrabGen: 'Ingresos gravados generados',
    impRentEmpl: 'Impuesto a la renta asumido por el empleador', decimTer: 'Décimo tercer sueldo', decimCuar: 'Décimo cuarto sueldo', fondoReserva: 'Fondo de reserva', salarioDigno: 'Salario digno',
    otrosIngRenGrav: 'Ingresos gravados con otros empleadores', ingGravConEsteEmpl: 'Total ingresos gravados con este empleador', apoPerIess: 'Aporte personal IESS (este empleador)',
    aporPerIessConOtrosEmpls: 'Aporte personal IESS (otros empleadores)', deducVivienda: 'Gastos personales: Vivienda', deducSalud: 'Gastos personales: Salud',
    deducEducartcult: 'Gastos personales: Educación, Arte y Cultura', deducAliement: 'Gastos personales: Alimentación', deducVestim: 'Gastos personales: Vestimenta',
    deduccionTurismo: 'Gastos personales: Turismo', exoDiscap: 'Exoneración por discapacidad', exoTerEd: 'Exoneración por tercera edad', basImp: 'Base imponible',
    impRentCaus: 'Impuesto a la renta causado', valRetAsuOtrosEmpls: 'Valor retenido asumido por otros empleadores', valImpAsuEsteEmpl: 'Valor del impuesto asumido por este empleador', valRet: 'Valor retenido' };
  function tieneRelDep(cli) { var r = cli && cli.contData && cli.contData.agp && cli.contData.agp.relDep; return !!(r && r.activa !== false && Array.isArray(r.trabajadores) && r.trabajadores.length); }
  function guardarRelDep(cli, datos) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    if (!datos || !datos.empleador || digits(datos.empleador.ruc).length !== 13) return { ok: false, motivo: 'empleador.ruc (13 dígitos) requerido' };
    if (!Array.isArray(datos.trabajadores) || !datos.trabajadores.length) return { ok: false, motivo: 'Se requiere al menos un trabajador' };
    var a = agp(cli), previo = a.relDep ? JSON.stringify(a.relDep) : null;
    a.relDep = JSON.parse(JSON.stringify(datos)); a.relDep.activa = datos.activa !== false;
    if (previo) { (a.relDepVersiones = a.relDepVersiones || []).push({ fecha: new Date().toISOString(), usuario: usuario(), json: previo }); }   // versiones anteriores se conservan
    hist(cli, 'RELDEP_GUARDADA', datos.trabajadores.length + ' trabajador(es)'); return { ok: true };
  }
  function normW(w, rd) {
    return { benGalpg: w.benGalpg || 'NO', enfcatastro: w.enfcatastro || 'NO', tipIdRet: String(w.tipIdRet || 'C').toUpperCase(), idRet: String(w.idRet || '').replace(/[^0-9a-zA-Z]/g, ''),
      apellidoTrab: sanit(w.apellidoTrab), nombreTrab: sanit(w.nombreTrab), estab: String(w.estab || '001'), residenciaTrab: String(w.residenciaTrab || rd.residencia_trabajador_defecto),
      paisResidencia: String(w.paisResidencia || rd.pais_residencia_defecto), aplicaConvenio: String(w.aplicaConvenio || rd.aplica_convenio_defecto),
      tipoTrabajDiscap: String(w.tipoTrabajDiscap || rd.tipo_trabajador_discap_no_aplica), porcentajeDiscap: w.porcentajeDiscap != null ? +w.porcentajeDiscap : 0,
      tipIdDiscap: String(w.tipIdDiscap || 'N').toUpperCase(), idDiscap: String(w.idDiscap || '').replace(/[^0-9a-zA-Z]/g, ''), sisSalNet: w.sisSalNet != null ? +w.sisSalNet : 1 };
  }
  function formula(f, F) { var s = 0; (f.suma || []).forEach(function (k) { s += F[k] || 0; }); (f.resta || []).forEach(function (k) { s -= F[k] || 0; }); return s; }
  function calcularTrabajador(cli, w, ejercicio) {
    requerir(ejercicio); if (w.ejercicio && +w.ejercicio !== +(ejercicio || GP().ejercicio)) throw new Error('Los datos del trabajador son del año ' + w.ejercicio + ': cárguelos de nuevo para el año elegido'); var rd = RD(), g = GP(), n = normW(w, rd), F = {}, av = [], gastos = {}, pc, fuente, ing = w.ingresos || {};
    if (!rd) throw new Error('Parámetros RDEP no cargados');
    INGRESOS.forEach(function (k) { F[k] = cents(ing[k]); });
    F.ingGravConEsteEmpl = formula(rd.formulas.ingGravConEsteEmpl, F);
    ['apoPerIess', 'aporPerIessConOtrosEmpls', 'exoDiscap', 'exoTerEd', 'valRetAsuOtrosEmpls', 'valImpAsuEsteEmpl', 'valRet'].forEach(function (k) { F[k] = cents(w[k]); });
    F.basImp = Math.max(0, formula(rd.formulas.basImp, F));
    var rubros = g.rubros.map(function (r) { return String(r).toLowerCase(); });
    if (w.esTitular && w.fuenteGastos !== 'PROYECTADO') {
      if (digits(w.idRet).slice(0, 10) !== digits(cli.ident).slice(0, 10)) throw new Error('esTitular=true pero idRet no coincide con la identificación del cliente activo');
      var cons = consolidar(cli, ejercicio); rubros.forEach(function (r) { gastos[r] = cons.rubros[r] || 0; }); pc = perfilCargas(cli); fuente = 'CONSOLIDADO_ERP';
      if (cons.porValidar.length) av.push(cons.porValidar.length + ' comprobante(s) por validar excluidos del consolidado');
    } else {
      var pg = w.gastos || {}; rubros.forEach(function (r) { gastos[r] = cents(pg[r]); });
      pc = { n: Math.max(0, +w.numCargas || 0), especial: false }; fuente = 'PROYECTADO_POR_EL_TRABAJADOR';
    }
    var esp = pc.especial || n.enfcatastro === 'SI' || ['01', '02', '03'].indexOf(n.tipoTrabajDiscap) >= 0;
    var tot = rubros.reduce(function (s, r) { return s + gastos[r]; }, 0), lim = limitesRebaja(pc.n, esp), reb = rebajaDe(tot, lim), umb = g.umbral_ingresos_para_rebaja_usd;
    if (umb != null && F.ingGravConEsteEmpl + F.otrosIngRenGrav > cents(umb)) { reb.rebajaC = 0; av.push('Ingresos superan el umbral para rebaja de gastos personales'); }
    var imp = impuestoRenta(F.basImp), ap = Math.min(reb.rebajaC, imp);
    F.impRentCaus = rd.imp_rent_caus_despues_de_rebaja ? imp - ap : imp;
    var D = { deducVivienda: gastos.vivienda || 0, deducSalud: gastos.salud || 0, deducEducartcult: (gastos.educacion || 0) + (gastos.arte_cultura || 0), deducAliement: gastos.alimentacion || 0,
      deducVestim: gastos.vestimenta || 0, deduccionTurismo: gastos.turismo || 0 };
    if (tot > lim.topeC) av.push('Gastos (' + fm(tot) + ') superan el tope (' + fm(lim.topeC) + '): la rebaja se limita al tope');
    if (F.impRentCaus > F.valRet + F.valRetAsuOtrosEmpls + F.valImpAsuEsteEmpl) av.push('Impuesto causado (' + fm(F.impRentCaus) + ') mayor a lo retenido: posible valor a regularizar');
    return { F: F, D: D, gastosC: gastos, totalGastosC: tot, limites: lim, rebaja: { aplicableC: ap, maxC: reb.rebajaMaxC, calculadaC: reb.rebajaC }, impuestoTablaC: imp, fuenteGastos: fuente, avisos: av };
  }
  function validarTrabajador(w, r, i) {
    var rd = RD(), n = normW(w, rd), e = [], p = 'Trabajador ' + (i + 1) + ': ', tipo = ['C', 'P', 'E'];
    if (tipo.indexOf(n.tipIdRet) < 0) e.push(p + 'tipIdRet debe ser C, P o E');
    if (!/^[0-9a-zA-Z]{3,13}$/.test(n.idRet)) e.push(p + 'idRet inválido (3-13 alfanuméricos)');
    else if (n.tipIdRet === 'C' && !cedulaValida(n.idRet)) e.push(p + 'cédula inválida');
    if (n.apellidoTrab.length < 2 || n.apellidoTrab.length > 100) e.push(p + 'apellidos inválidos (solo letras A-Z, 2-100)');
    if (n.nombreTrab.length < 2 || n.nombreTrab.length > 100) e.push(p + 'nombres inválidos (solo letras A-Z, 2-100)');
    if (!/^\d{3}$/.test(n.estab)) e.push(p + 'estab debe tener 3 dígitos');
    if (['00', '01', '02'].indexOf(n.residenciaTrab) < 0) e.push(p + 'residenciaTrab debe ser 00, 01 o 02');
    if (!/^\d{3}$/.test(n.paisResidencia)) e.push(p + 'paisResidencia debe tener 3 dígitos');
    if (['SI', 'NO', 'NA', 'SD'].indexOf(n.aplicaConvenio) < 0) e.push(p + 'aplicaConvenio inválido');
    if (['00', '01', '02', '03', '04'].indexOf(n.tipoTrabajDiscap) < 0) e.push(p + 'tipoTrabajDiscap inválido');
    if (!(n.porcentajeDiscap >= 0 && n.porcentajeDiscap <= 100 && n.porcentajeDiscap % 1 === 0)) e.push(p + 'porcentajeDiscap debe ser entero 0-100');
    if (['01', '02', '03'].indexOf(n.tipoTrabajDiscap) >= 0 && !(n.porcentajeDiscap > 0)) e.push(p + 'discapacidad indicada sin porcentaje');
    if (['C', 'P', 'E', 'N'].indexOf(n.tipIdDiscap) < 0) e.push(p + 'tipIdDiscap inválido');
    if (n.tipIdDiscap !== 'N' && !/^[0-9a-zA-Z]{3,13}$/.test(n.idDiscap)) e.push(p + 'idDiscap requerido cuando tipIdDiscap ≠ N');
    if (['SI', 'NO'].indexOf(n.benGalpg) < 0 || ['SI', 'NO'].indexOf(n.enfcatastro) < 0) e.push(p + 'benGalpg/enfcatastro deben ser SI o NO');
    if (n.sisSalNet !== 1 && n.sisSalNet !== 2) e.push(p + 'sisSalNet debe ser 1 o 2');
    var todos = {}; Object.keys(r.F).forEach(function (k) { todos[k] = r.F[k]; }); Object.keys(r.D).forEach(function (k) { todos[k] = r.D[k]; });
    Object.keys(todos).forEach(function (k) { if (todos[k] < 0) e.push(p + k + ' negativo'); else if (todos[k] > 999999999999) e.push(p + k + ' excede 9999999999.99'); });
    return e;
  }
  function generarF107(cli, ejercicio, idx) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, motivo: a0.motivo };
    try { requerir(ejercicio); } catch (e) { return { ok: false, motivo: e.message }; }
    if (!EST.rdep) return { ok: false, motivo: 'Parámetros de relación de dependencia inactivos' };
    if (!tieneRelDep(cli)) return { ok: false, motivo: 'El contribuyente no tiene ingresos bajo relación de dependencia registrados' };
    var rdp = cli.contData.agp.relDep, w = rdp.trabajadores[idx || 0]; if (!w) return { ok: false, motivo: 'Trabajador inexistente' };
    var r; try { r = calcularTrabajador(cli, w, ejercicio); } catch (e) { return { ok: false, motivo: e.message }; }
    var n = normW(w, RD()), cas = (P.relacion_dependencia.formulario_107 || {}).casilleros || null;
    function campo(k, src) { return { tag: k, label: LABELS[k] || k, casillero: cas && cas[k] != null ? cas[k] : null, valor: fm(src[k] || 0) }; }
    var ing = INGRESOS.concat(['ingGravConEsteEmpl']).map(function (k) { return campo(k, r.F); });
    var ded = ['deducVivienda', 'deducSalud', 'deducEducartcult', 'deducAliement', 'deducVestim', 'deduccionTurismo'].map(function (k) { return campo(k, r.D); });
    var res = ['apoPerIess', 'aporPerIessConOtrosEmpls', 'exoDiscap', 'exoTerEd', 'basImp', 'impRentCaus', 'valRetAsuOtrosEmpls', 'valImpAsuEsteEmpl', 'valRet'].map(function (k) { return campo(k, r.F); });
    res.push({ tag: 'rebajaGastosPersonales', label: 'Rebaja por gastos personales (cálculo ERP, informativo)', casillero: null, valor: fm(r.rebaja.aplicableC) });
    hist(cli, 'F107_GENERADO', 'ejercicio ' + ejercicio + ' · trabajador ' + mask(n.idRet));
    return { ok: true, formulario: '107', ejercicio: ejercicio, casilleros: cas ? 'CARGADOS' : 'PENDIENTE (numeración no verificada)', fuenteGastos: r.fuenteGastos,
      empleador: { ruc: digits(rdp.empleador.ruc), razonSocial: rdp.empleador.razonSocial || '' }, trabajador: { tipIdRet: n.tipIdRet, idRet: n.idRet, apellidos: n.apellidoTrab, nombres: n.nombreTrab },
      secciones: [{ id: 'ingresos', titulo: 'Ingresos', campos: ing }, { id: 'gastos', titulo: 'Gastos personales (informativo / rebaja)', campos: ded }, { id: 'resumen', titulo: 'Resumen impositivo', campos: res }], avisos: r.avisos };
  }
  function xesc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function tg(n, v) { return '<' + n + '>' + xesc(v) + '</' + n + '>'; }
  function generarRdepXml(cli, ejercicio) {
    var a0 = acceso(cli); if (!a0.ok) return { ok: false, errores: [a0.motivo] };
    try { requerir(ejercicio); } catch (e) { return { ok: false, errores: [e.message] }; }
    var rd = RD(); if (!EST.rdep || !rd) return { ok: false, errores: ['Parámetros RDEP inactivos'] };
    if (rd.modo_educacion_arte !== 'COMBINADO') return { ok: false, errores: ['modo_educacion_arte distinto de COMBINADO no implementado'] };
    if (!tieneRelDep(cli)) return { ok: false, errores: ['El contribuyente no tiene ingresos bajo relación de dependencia registrados'] };
    var rdp = cli.contData.agp.relDep, ruc = digits(rdp.empleador.ruc), err = [], av = [], items = [], seen = {};
    if (ruc.length !== 13) err.push('RUC del empleador debe tener 13 dígitos');
    rdp.trabajadores.forEach(function (w, i) {
      var r; try { r = calcularTrabajador(cli, w, ejercicio); } catch (e) { err.push('Trabajador ' + (i + 1) + ': ' + e.message); return; }
      err = err.concat(validarTrabajador(w, r, i)); r.avisos.forEach(function (x) { av.push('Trabajador ' + (i + 1) + ': ' + x); });
      var n = normW(w, rd), k = n.tipIdRet + '|' + n.idRet; if (seen[k]) err.push('Trabajador ' + (i + 1) + ': duplicado (tipIdRet+idRet)'); seen[k] = 1;
      items.push({ n: n, r: r });
    });
    jvValidar(items, ruc, err);
    if (err.length) return { ok: false, errores: err, avisos: av };
    var x = ['<?xml version="1.0" encoding="' + 'ISO-8859-1' + '"?>', '<rdep>', tg('numRuc', ruc), tg('anio', ejercicio), '<retRelDep>'];
    items.forEach(function (it) {
      var n = it.n, F = it.r.F, D = it.r.D, m = function (k, src) { return tg(k, fm(src[k] || 0)); };
      x.push('<datRetRelDep>', '<empleado>', tg('benGalpg', n.benGalpg), tg('enfcatastro', n.enfcatastro), tg('tipIdRet', n.tipIdRet), tg('idRet', n.idRet), tg('apellidoTrab', n.apellidoTrab),
        tg('nombreTrab', n.nombreTrab), tg('estab', n.estab), tg('residenciaTrab', n.residenciaTrab), tg('paisResidencia', n.paisResidencia), tg('aplicaConvenio', n.aplicaConvenio),
        tg('tipoTrabajDiscap', n.tipoTrabajDiscap), tg('porcentajeDiscap', n.porcentajeDiscap), tg('tipIdDiscap', n.tipIdDiscap));
      if (n.tipIdDiscap !== 'N') x.push(tg('idDiscap', n.idDiscap));
      x.push('</empleado>');
      INGRESOS.concat(['ingGravConEsteEmpl']).forEach(function (k) { x.push(m(k, F)); });
      x.push(tg('sisSalNet', n.sisSalNet), m('apoPerIess', F), m('aporPerIessConOtrosEmpls', F), m('deducVivienda', D), m('deducSalud', D), m('deducEducartcult', D), m('deducAliement', D), m('deducVestim', D),
        m('deduccionTurismo', D), m('exoDiscap', F), m('exoTerEd', F), m('basImp', F), m('impRentCaus', F), m('valRetAsuOtrosEmpls', F), m('valImpAsuEsteEmpl', F), m('valRet', F), '</datRetRelDep>');
    });
    x.push('</retRelDep>', '</rdep>');
    var xml = x.join('\n'), bad = /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/.exec(xml);
    if (/>\s*(NaN|-?Infinity|undefined|null)\s*</.test(xml)) return { ok: false, errores: ['El XML contiene valores no válidos (NaN/undefined)'] };
    if (bad) return { ok: false, errores: ['El XML contiene caracteres fuera de ISO-8859-1 (' + JSON.stringify(bad[0]) + '): revise los datos'] };
    hist(cli, 'RDEP_GENERADO', 'ejercicio ' + ejercicio + ' · ' + items.length + ' trabajador(es) · empleador ' + mask(ruc));
    return { ok: true, xml: xml, nombre: String(rd.nombre_archivo || 'RDEP{anio}.xml').replace('{anio}', ejercicio), trabajadores: items.length, avisos: av,
      aviso: 'Validado contra reglas del XSD publicado por el SRI (sin fecha de versión): confirme vigencia y pruebe en el validador del SRI antes de presentar' };
  }

  /* ---------- exportación: XML y ZIP (método almacenado, sin compresión) ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF, i; for (i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function aBytes(s) { var u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function zipStored(nombre, bytes) {
    var nb = aBytes(nombre), crc = crc32(bytes), sz = bytes.length, lh = new Uint8Array(30 + nb.length), v = new DataView(lh.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(12, 0x21, true); v.setUint32(14, crc, true); v.setUint32(18, sz, true); v.setUint32(22, sz, true); v.setUint16(26, nb.length, true); lh.set(nb, 30);
    var cd = new Uint8Array(46 + nb.length), c = new DataView(cd.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nb.length, true); cd.set(nb, 46);
    var eo = new Uint8Array(22), e = new DataView(eo.buffer);
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, 1, true); e.setUint16(10, 1, true); e.setUint32(12, cd.length, true); e.setUint32(16, lh.length + sz, true);
    var out = new Uint8Array(lh.length + sz + cd.length + 22); out.set(lh, 0); out.set(bytes, lh.length); out.set(cd, lh.length + sz); out.set(eo, lh.length + sz + cd.length); return out;
  }
  function descargarRdep(cli, ejercicio, comoZip) {
    var r = generarRdepXml(cli, ejercicio); if (!r.ok) return r;
    var bytes = aBytes(r.xml), nombre = comoZip ? r.nombre.replace(/\.xml$/i, '.zip') : r.nombre, d = root.document;
    var a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([comoZip ? zipStored(r.nombre, bytes) : bytes], { type: comoZip ? 'application/zip' : 'application/xml;charset=ISO-8859-1' }));
    a.download = nombre; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    hist(cli, 'RDEP_EXPORTADO', nombre); return r;
  }

  /* ---------- panel mínimo (todo texto escapado; sin datos sensibles completos) ---------- */
  var RUBROS_SRI = [['vivienda', 'Vivienda'], ['educacion', 'Educación'], ['arte_cultura', 'Arte y Cultura'], ['salud', 'Salud'], ['vestimenta', 'Vestimenta'], ['alimentacion', 'Alimentación'], ['turismo', 'Turismo']];
  function montarPanel(el) {
    if (typeof el === 'string') el = root.document.getElementById(el); if (!el) return;
    el.innerHTML = '<div class="p-3 jv-sri"><b>Anexo de Gastos Personales · Formulario 107 · RDEP</b> <button id="agpGo">Consolidar y calcular</button> <button id="agpF">Formulario 107</button> <button id="agpX">XML RDEP</button> <button id="agpZ">ZIP RDEP</button>' +
      '<div style="margin:6px 0">Carga: <input id="agpId" placeholder="Cédula" size="10"> <input id="agpNom" placeholder="Nombres" size="12"> <input id="agpApe" placeholder="Apellidos" size="12"> <select id="agpPar"><option>HIJO</option><option>CONYUGE</option><option>UNION_HECHO</option><option>PADRE</option><option>MADRE</option></select> <input id="agpFn" type="date"> <label><input id="agpDep" type="checkbox"> depende económicamente</label> <button id="agpAdd">Registrar carga</button></div>' +
      '<div style="margin:6px 0">Relación de dependencia: <input id="agpRdRuc" placeholder="RUC empleador" size="14" maxlength="13"> <input id="agpRdSue" type="number" min="0" step="0.01" placeholder="Sueldo anual" style="width:110px"> <input id="agpRdIess" type="number" min="0" step="0.01" placeholder="Aporte personal IESS" style="width:140px"> <input id="agpRdIr" type="number" min="0" step="0.01" placeholder="IR retenido por empleador" style="width:160px"> <button id="agpRdOk">Guardar</button></div><div id="agpOut" style="font-size:12px"></div></div>';
    var out = el.querySelector('#agpOut'), cli = function () { return clienteActivo(); };
    function msg(t) { out.textContent = t; }
    function tabla(campos) { return '<table border="1" cellpadding="3" style="border-collapse:collapse"><tbody>' + campos.map(function (c) { return '<tr><td>' + esc(c.casillero == null ? '—' : c.casillero) + '</td><td>' + esc(c.label) + '</td><td align="right">' + esc(c.valor) + '</td></tr>'; }).join('') + '</tbody></table>'; }
    function calc() {
      cargarParametros().then(function (ok) {
        if (!ok) return msg('Parámetros rechazados: ' + EST.errores.join('; '));
        try {
          requerir(jvAnio(el)); var r = calcularRebaja(cli(), jvAnio(el)), c = r.consolidado;
          out.innerHTML = '<p>Ejercicio ' + esc(r.ejercicio) + ' · cargas ' + esc(r.cargas) + ' · canastas ' + esc(r.canastas) + ' · límite máx. gastos <b>' + esc(r.limiteMaxGastos) + '</b> · gastos consolidados ' + esc(r.gastosConsolidados) + ' · rebaja <b>' + esc(r.rebaja) + '</b> (máx. posible ' + esc(r.rebajaMaximaPosible) + ')</p>' +
            '<table border="1" cellpadding="3" style="border-collapse:collapse"><thead><tr><th>Rubro</th><th>Base imponible (' + (GP().valor_computable_comprobante === 'SIN_IVA' ? 'sin IVA' : 'total comprobante') + ')</th></tr></thead><tbody>' + RUBROS_SRI.filter(function (u) { return u[0] in c.rubros; }).map(function (u) { return '<tr><td>' + esc(u[1]) + '</td><td align="right">' + esc(fm(c.rubros[u[0]])) + '</td></tr>'; }).join('') + '<tr><th>Total</th><th align="right">' + esc(fm(c.totalC)) + '</th></tr></tbody></table>' +
            '<p>Por validar: ' + esc(c.porValidar.length) + ' · excluidos: ' + esc(c.excluidos.length) + '</p><p>' + esc(r.avisos.concat(EST.avisos).filter(function (x) { return !/pendiente|estado normativo/i.test(x); }).join(' | ')) + '</p>';
        } catch (e) { msg(e.message); }
      });
    }
    el.querySelector('#agpGo').addEventListener('click', calc);
    el.querySelector('#agpAdd').addEventListener('click', function () {
      cargarParametros().then(function (ok) {
        if (!ok) return msg('Parámetros rechazados');
        var r = registrarCarga(cli(), { ident: el.querySelector('#agpId').value, nombres: el.querySelector('#agpNom').value, apellidos: el.querySelector('#agpApe').value, parentesco: el.querySelector('#agpPar').value,
          fechaNacimiento: el.querySelector('#agpFn').value, dependeEconomicamente: el.querySelector('#agpDep').checked });
        msg(r.ok ? 'Carga registrada. ' + r.avisos.join(' | ') : r.motivo);
      });
    });
    function nv(id) { return +el.querySelector(id).value || 0; }
    function cargarRd() {
      var c = cli(), r = c && c.contData && c.contData.agp && c.contData.agp.relDep, w = r && r.trabajadores && r.trabajadores[0];
      if (!w) return;
      el.querySelector('#agpRdRuc').value = (r.empleador && r.empleador.ruc) || '';
      el.querySelector('#agpRdSue').value = (w.ingresos && w.ingresos.suelSal) || '';
      el.querySelector('#agpRdIess').value = w.apoPerIess || '';
      el.querySelector('#agpRdIr').value = w.valRet || '';
    }
    el.querySelector('#agpRdOk').addEventListener('click', function () {
      var c = cli(), p = String((c && c.nombre) || '').trim().split(/\s+/), na = p.length > 2 ? 2 : 1,
        prev = c && c.contData && c.contData.agp && c.contData.agp.relDep, w0 = (prev && prev.trabajadores && prev.trabajadores[0]) || {};
      var w = Object.assign({}, w0, { esTitular: true, tipIdRet: 'C', idRet: digits(c && c.ident).slice(0, 10), apellidoTrab: p.slice(0, na).join(' '), nombreTrab: p.slice(na).join(' ') || p[0],
        ingresos: Object.assign({}, w0.ingresos, { suelSal: nv('#agpRdSue') }), apoPerIess: nv('#agpRdIess'), valRet: nv('#agpRdIr') });
      if (prev && prev.trabajadores && prev.trabajadores.some(function (x) { return !x.esTitular; }) && !root.confirm('Esto reemplaza los trabajadores cargados desde nómina. ¿Continuar?')) return;
      w.ejercicio = jvAnio(el);
      var r = guardarRelDep(c, { empleador: Object.assign({}, prev && prev.empleador, { ruc: el.querySelector('#agpRdRuc').value }), trabajadores: [w] });
      msg(r.ok ? 'Relación de dependencia guardada' : r.motivo);
    });
    jvPanelExtra(el, cli, msg, calc, RUBROS_SRI); cargarRd(); calc();
    el.querySelector('#agpF').addEventListener('click', function () {
      cargarParametros().then(function () {
        var f = generarF107(cli(), jvAnio(el), jvIdx(el)); if (!f.ok) return msg(f.motivo);
        out.innerHTML = '<p>Formulario 107 · casilleros: ' + esc(f.casilleros) + ' · gastos: ' + esc(f.fuenteGastos) + '</p>' + f.secciones.map(function (s) { return '<b>' + esc(s.titulo) + '</b>' + tabla(s.campos); }).join('') + '<p>' + esc(f.avisos.join(' | ')) + '</p>';
      });
    });
    [['#agpX', false], ['#agpZ', true]].forEach(function (b) {
      el.querySelector(b[0]).addEventListener('click', function () {
        cargarParametros().then(function () { var r = descargarRdep(cli(), jvAnio(el), b[1]); msg(r.ok ? 'Archivo generado. ' + r.aviso : (r.errores || [r.motivo]).join(' | ')); });
      });
    });
  }

  var API = {
    version: VERSION, cargarParametros: cargarParametros, validarParametros: validarParametros, estado: function () { return JSON.parse(JSON.stringify(EST)); },
    registrarCarga: registrarCarga, darDeBajaCarga: darDeBajaCarga, configurarTitular: configurarTitular, perfilCargas: perfilCargas,
    consolidar: consolidar, calcularRebaja: calcularRebaja, impuestoRenta: function (usd) { requerir(); return fm(impuestoRenta(cents(usd))); },
    guardarRelDep: guardarRelDep, tieneRelDep: tieneRelDep, calcularTrabajador: calcularTrabajador, generarF107: generarF107, generarRdepXml: generarRdepXml, descargarRdep: descargarRdep,
    montarPanel: montarPanel, _cedulaValida: cedulaValida, _zip: zipStored, _crc32: crc32, _repartir: repartir
  };
  root.JAVTEFA_AGP = API;
  /* clases del ERP en los paneles SRI (.jv-sri) */
  if (root.document && root.MutationObserver) new root.MutationObserver(function () {
    root.document.querySelectorAll('.jv-sri').forEach(function (p) {
      var poner = function (sel, cls) { p.querySelectorAll(sel).forEach(function (e) { cls.split(' ').forEach(function (c) { e.classList.add(c); }); }); };
      if (!p.classList.contains('panel')) p.classList.add('panel');
      poner('button:not(.btn)', 'btn btn-n btn-sm'); poner('input:not([type=checkbox]):not(.inp),select:not(.inp),textarea:not(.inp)', 'inp'); poner('table:not(.tbl)', 'tbl');
    });
  }).observe(root.document.documentElement, { childList: true, subtree: true });
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
