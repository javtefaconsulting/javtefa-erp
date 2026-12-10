/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* formulario-103-v2.js  (ENTORNO DE PRUEBAS · NO PRODUCCIÓN)
 * Paso 4a: consolidación de retenciones en la fuente de IR (Formulario 103) por CÓDIGO DE CONCEPTO SRI
 *   desde compras/pagos de NEGOCIO (RUC, 13 dígitos) y cuadre a 2 decimales contra la contabilidad.
 * REGLA ERP: receptor RUC(13) = negocio; receptor Cédula(10) = gasto personal => NUNCA entra al F103.
 * FUENTES: cliente.contData.compras (retRenta, retConcepto, base, base0), cliente.contData.retenciones
 *   (tipo 'emitida' sin compraId) y cliente.contData.asientos (cuenta 'Retención Renta por Pagar', créditos).
 * PARAMETRIZACIÓN: tolerancia, cuenta contable y estado se leen de parametros_sri-v2.json -> tributario_sri.formulario_103.
 *   La tabla de conceptos (código/%) se toma de window.RETENCIONES_IR del ERP si existe; los casilleros del F103 están
 *   PENDIENTES (no inventados): el resultado se entrega por código de concepto.
 * ZERO-RISK: solo lectura sobre contData (no modifica compras/asientos); sin borrado; sin localStorage; fail-closed. */
(function (root) {
  'use strict';
  var VERSION = 'formulario-103-v2.0-borrador';
  var P = null, EST = { cargado: false, errores: [], avisos: [] };

  function cents(x) { return Math.round((+x + Number.EPSILON) * 100) || 0; }
  function fm(c) { return (c / 100).toFixed(2); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mask(id) { id = digits(id); return id.length > 5 ? id.slice(0, 3) + '***' + id.slice(-2) : '***'; }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function usuario() { try { return typeof curUser !== 'undefined' && curUser ? String(curUser) : 'sistema'; } catch (e) { return 'sistema'; } }
  function bitS(m) { try { if (typeof bit === 'function') bit(m, usuario()); } catch (e) {} }
  function clienteActivo() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  /* ---------- acceso y aislamiento (mismo criterio que el Anexo GP) ---------- */
  function esRolCliente() {
    try { var s = root.JAVTEFA_CLOUD && root.JAVTEFA_CLOUD.sesion && root.JAVTEFA_CLOUD.sesion(); if (s && s.rol === 'cliente') return true; } catch (e) {}
    try { if (typeof curRole !== 'undefined' && curRole === 'CLIENT') return true; } catch (e) {}
    return false;
  }
  function acceso(cli) {
    if (!cli) return { ok: false, motivo: 'Sin cliente' };
    if (esRolCliente()) return { ok: false, motivo: 'ROL_CLIENTE: el Formulario 103 es exclusivo de ROL_MATRIZ (contador)' };
    var c = root.JAVTEFA_CLASIFICADOR;
    if (c && typeof c.verificarAislamiento === 'function') return c.verificarAislamiento({ cliente: cli });
    var act = clienteActivo();
    if (!act || !digits(cli.ident) || digits(act.ident) !== digits(cli.ident)) return { ok: false, motivo: 'Sin aislamiento verificable por RUC/Cédula' };
    return { ok: true };
  }

  /* ---------- parámetros externos (fail-closed) ---------- */
  function aplicarParametros(p) {
    var f = p && p.tributario_sri && p.tributario_sri.formulario_103, err = [], av = [];
    if (!f || f.activo !== true) err.push('tributario_sri.formulario_103 no está activo/cargado');
    else {
      if (typeof f.cuenta_contable_retencion_renta !== 'string' || !f.cuenta_contable_retencion_renta) err.push('cuenta_contable_retencion_renta ausente');
      if (typeof f.cuadre_tolerancia_centavos !== 'number' || f.cuadre_tolerancia_centavos < 0) err.push('cuadre_tolerancia_centavos inválida');
      if (f.casilleros == null) av.push('Casilleros del F103 PENDIENTES: el consolidado se entrega por código de concepto');
      if (/verificar|PENDIENTE/i.test(String(f.estado || ''))) av.push('Estado normativo F103: ' + f.estado);
    }
    var t = p && p.tributario_sri && p.tributario_sri.tabla_retenciones_fuente;
    if (!t || t.activo !== true) av.push('tabla_retenciones_fuente no cargada: los códigos se validan solo contra RETENCIONES_IR del ERP (si existe)');
    EST = { cargado: !err.length, errores: err, avisos: av }; P = err.length ? null : p;
    if (err.length) bitS('F103 v2: parámetros rechazados · ' + err.slice(0, 3).join(' ; '));
    return !err.length;
  }
  function cargarParametros(origen) {
    if (origen && typeof origen === 'object') return Promise.resolve(aplicarParametros(origen));
    if (typeof fetch !== 'function') { EST.errores = ['fetch no disponible: use cargarParametros(objeto)']; return Promise.resolve(false); }
    var ruta = origen || root.JAVTEFA_F103_PARAMS_URL || 'parametros_sri.json';
    return fetch(ruta, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(aplicarParametros)
      .catch(function (e) { EST = { cargado: false, errores: ['No se pudo cargar ' + ruta + ': ' + (e && e.message)], avisos: [] }; return false; });
  }
  function F() { if (!P) throw new Error('Parámetros no cargados o inválidos (ver estado().errores): cálculo rechazado'); return P.tributario_sri.formulario_103; }

  /* ---------- reglas de negocio ---------- */
  function esNegocio(c, rucCli) {
    if (!c) return false;
    var r = digits(c.idReceptor);
    if (r) return r.length === 13 && r === digits(rucCli);          // receptor conocido: solo RUC propio de 13 dígitos
    return c.clasificacion === 'NEGOCIO';                            // sin receptor (compra manual): manda la clasificación
  }
  function catalogo() {
    var m = {}, a = root.RETENCIONES_IR; if (Array.isArray(a)) a.forEach(function (x) { if (x && x.cod != null) m[String(x.cod)] = x; });
    return m;
  }
  /* misma fuente de compras clasificadas: base (+base0) y, si base es 0, total - iva */
  function baseC(c) { var b = cents(c.base), b0 = cents(c.base0); return b > 0 ? b + b0 : Math.max(b0, cents(c.total) - cents(c.iva), 0); }
  function esCuentaRet(nombre) { var n = norm(nombre); return n.indexOf('retencion') >= 0 && n.indexOf('renta') >= 0 && n.indexOf('pagar') >= 0; }
  function enPeriodo(fecha, per) { return String(fecha || '').slice(0, 7) === per; }
  function perValido(per) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(per || '')); }

  /* ---------- consolidación + cuadre ---------- */
  function consolidar(cli, periodo) {
    var a0 = acceso(cli); if (!a0.ok) throw new Error(a0.motivo);
    var f = F(); if (!perValido(periodo)) throw new Error('Periodo inválido (use AAAA-MM)');
    var cat = catalogo(), hayCat = Object.keys(cat).length > 0, g = {}, av = [], excl = [], vistos = {}, d = cli.contData || {}, totC = 0, totBaseC = 0, nDoc = 0;
    function acum(cod, baseC, retC, ref) {
      var k = cod || 'SIN_CODIGO'; g[k] = g[k] || { codigo: k, baseC: 0, retC: 0, n: 0 };
      g[k].baseC += baseC; g[k].retC += retC; g[k].n++; totC += retC; totBaseC += baseC; nDoc++;
      if (k === 'SIN_CODIGO') av.push('Retención sin código de concepto SRI en ' + ref + ': asigne el código antes de declarar');
      else if (hayCat && !cat[k]) av.push('Código ' + k + ' no existe en RETENCIONES_IR (' + ref + ')');
      else if (hayCat && cat[k].pct != null && baseC > 0) {
        var esp = Math.round(baseC * cat[k].pct / 100);
        if (Math.abs(esp - retC) > 1) av.push('Retención de ' + ref + ' difiere de base x ' + cat[k].pct + '% (' + fm(esp) + ' vs ' + fm(retC) + ')');
      }
    }
    var ids = {};
    (d.compras || []).forEach(function (c) {
      if (!c || !enPeriodo(c.fecha, periodo)) return;
      var ret = cents(c.retRenta); if (ret <= 0) return;
      var ref = (c.num || 's/n') + ' · ' + mask(c.provIdent);
      if (!esNegocio(c, cli.ident)) { excl.push({ ref: ref, motivo: 'No es compra de negocio (receptor Cédula/Personal/Revisar)' }); return; }
      var llave = c.claveAcceso || [c.provIdent, c.num, c.fecha].join('|');
      if (vistos[llave]) { excl.push({ ref: ref, motivo: 'Duplicado (misma llave)' }); return; }
      vistos[llave] = 1; ids[c.id] = 1;
      acum(String(c.retConcepto || '').trim(), baseC(c), ret, ref);
    });
    (d.retenciones || []).forEach(function (r) {   // retenciones emitidas manuales no ligadas a una compra
      if (!r || r.tipo !== 'emitida' || r.compraId != null || !enPeriodo(r.fecha, periodo)) return;
      var ret = cents(r.retRenta); if (ret <= 0) return;
      var ref = (r.numComp || r.num || 'ret') + ' · ' + mask(r.ident), llave = r.claveAcceso || ['ret', r.ident, r.numComp || r.num, r.fecha].join('|');
      if (vistos[llave]) return; vistos[llave] = 1;
      acum(String(r.codigo || r.retConcepto || '').trim(), cents(r.base), ret, ref);
    });
    var filas = Object.keys(g).sort().map(function (k) {
      var x = g[k], c = cat[k];
      return { codigo: k, concepto: c ? String(c.concepto || '') : '', pct: c && c.pct != null ? c.pct : null, n: x.n, base: fm(x.baseC), retenido: fm(x.retC), _retC: x.retC };
    });
    /* contabilidad: créditos de la cuenta de retención de renta por pagar en el periodo */
    var cr = 0, db = 0, cta = f.cuenta_contable_retencion_renta;
    (d.asientos || []).forEach(function (a) {
      if (!a || !enPeriodo(a.fecha, periodo)) return;
      (a.detalle || []).forEach(function (l) { if (String(l.cuenta || '').trim() === cta || esCuentaRet(l.cuenta)) { cr += cents(l.haber); db += cents(l.debe); } });
    });
    var dif = totC - cr, tol = f.cuadre_tolerancia_centavos, cuadra = Math.abs(dif) <= tol && !filas.some(function (x) { return x.codigo === 'SIN_CODIGO'; });
    if (Math.abs(dif) > tol) av.push('DESCUADRE: consolidado ' + fm(totC) + ' vs contabilidad ' + fm(cr) + ' (diferencia ' + fm(dif) + ')');
    var res = { ok: true, formulario: '103', periodo: periodo, casilleros: f.casilleros == null ? 'PENDIENTE (por código de concepto)' : 'CARGADOS', filas: filas.map(function (x) { delete x._retC; return x; }),
      totalBase: fm(totBaseC), totalRetenido: fm(totC), documentos: nDoc, contabilidad: { cuenta: cta, creditos: fm(cr), debitos_pagos: fm(db) }, diferencia: fm(dif), cuadrado: cuadra,
      excluidos: excl, avisos: av.concat(EST.avisos) };
    bitS('F103 v2: consolidado ' + periodo + ' · ' + mask(cli.ident) + ' · ' + res.totalRetenido + (cuadra ? ' · CUADRADO' : ' · DESCUADRADO'));
    return res;
  }
  function aCsv(res) {
    var l = ['codigo;concepto;porcentaje;documentos;base;retenido'];
    res.filas.forEach(function (x) { l.push([x.codigo, x.concepto, x.pct == null ? '' : x.pct, x.n, x.base, x.retenido].map(csvCell).join(';')); });
    l.push(['TOTAL', '', '', res.documentos, res.totalBase, res.totalRetenido].map(csvCell).join(';'));
    l.push(['CONTABILIDAD', res.contabilidad.cuenta, '', '', '', res.contabilidad.creditos].map(csvCell).join(';'));
    l.push(['DIFERENCIA', res.cuadrado ? 'CUADRADO' : 'DESCUADRADO', '', '', '', res.diferencia].map(csvCell).join(';'));
    return l.join('\r\n');
  }
  function exportarCsv(cli, periodo) {
    var r; try { r = consolidar(cli, periodo); } catch (e) { return { ok: false, motivo: e.message }; }
    if (!r.cuadrado) return { ok: false, motivo: 'No se exporta mientras exista descuadre o retenciones sin código', resultado: r };
    var d = root.document, a = d.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + aCsv(r)], { type: 'text/csv;charset=utf-8' })); a.download = 'F103_' + periodo + '.csv';
    d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    bitS('F103 v2: CSV exportado ' + periodo); return { ok: true, resultado: r };
  }
  function montarPanel(el) {
    if (typeof el === 'string') el = root.document.getElementById(el); if (!el) return;
    el.innerHTML = '<div class="p-3 jv-sri"><b>Formulario 103 · Retenciones en la fuente</b> <input id="f103Per" type="month"> <button id="f103Go">Consolidar y cuadrar</button> <button id="f103Csv">CSV</button><div id="f103Out" style="font-size:12px;margin-top:6px"></div></div>';
    var out = el.querySelector('#f103Out');
    function per() { return el.querySelector('#f103Per').value; }
    function calc() {
      cargarParametros().then(function (ok) {
        if (!ok) { out.textContent = 'Parámetros rechazados: ' + EST.errores.join('; '); return; }
        try {
          var r = consolidar(clienteActivo(), per());
          out.innerHTML = '<table border="1" cellpadding="3" style="border-collapse:collapse"><tr><th>Código</th><th>Concepto</th><th>Docs</th><th>Base Imponible</th><th>% Retención</th><th>Valor Retenido</th></tr>' +
            r.filas.map(function (x) { return '<tr><td>' + esc(x.codigo) + '</td><td>' + esc(x.concepto) + '</td><td>' + esc(x.n) + '</td><td align="right">' + esc(x.base) + '</td><td align="right">' + esc(x.pct == null ? '' : x.pct) + '</td><td align="right">' + esc(x.retenido) + '</td></tr>'; }).join('') +
            '<tr><th colspan="3">TOTALES</th><th align="right">' + esc(r.totalBase) + '</th><th></th><th align="right">' + esc(r.totalRetenido) + '</th></tr></table><p>Casilleros F103 no cargados en parametros_sri.json: digite por código de concepto.</p><p>Total <b>' + esc(r.totalRetenido) + '</b> · contabilidad ' + esc(r.contabilidad.creditos) + ' · diferencia ' + esc(r.diferencia) + ' · <b>' + (r.cuadrado ? 'CUADRADO' : 'DESCUADRADO') + '</b></p><p>' + esc(r.avisos.filter(function (x) { return !/pendiente|estado normativo/i.test(x); }).join(' | ')) + '</p>';
        } catch (e) { out.textContent = e.message; }
      });
    }
    el.querySelector('#f103Per').value = new Date().toISOString().slice(0, 7);
    el.querySelector('#f103Go').addEventListener('click', calc);
    el.querySelector('#f103Per').addEventListener('change', calc);
    calc();
    el.querySelector('#f103Csv').addEventListener('click', function () {
      cargarParametros().then(function () { var r = exportarCsv(clienteActivo(), per()); out.textContent = r.ok ? 'CSV generado' : r.motivo; });
    });
  }

  var API = { version: VERSION, cargarParametros: cargarParametros, estado: function () { return JSON.parse(JSON.stringify(EST)); }, consolidar: consolidar, aCsv: aCsv, exportarCsv: exportarCsv,
    montarPanel: montarPanel, _esNegocio: esNegocio };
  root.JAVTEFA_F103 = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
