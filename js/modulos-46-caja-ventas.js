/* js/modulos-46-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 29614-30085 ==== */
/* ============================================================================
 * JAVTEFA ERP v9.8.5 — Bancarización completa (ventas+compras) + Alerta umbrales contabilidad
 * ============================================================================ */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((+x + Number.EPSILON) * 100) / 100; };
  var toast = function (m, e) { if (typeof window.toast === 'function') return window.toast(m, e); console.log(m); };
  var UMBRAL = 500;
  try {
    if (window.NORM && NORM.BANCARIZACION_UMBRAL) UMBRAL = +NORM.BANCARIZACION_UMBRAL;
    else if (window.JAVTEFA && JAVTEFA.NORM && JAVTEFA.NORM.BANCARIZACION_UMBRAL) UMBRAL = +JAVTEFA.NORM.BANCARIZACION_UMBRAL;
  } catch (e) {}

  function totalVentaActual() {
    try {
      if (typeof calcTotLineas === 'function') {
        var t = calcTotLineas();
        if (t && +t.total > 0) return +t.total;
      }
    } catch (e) {}
    var el = $('vTotal');
    if (!el) return 0;
    return parseFloat(String(el.textContent || el.value || '').replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0;
  }

  function totalCompraActual() {
    var b15 = +(($('gBase') || {}).value || 0);
    var b0 = +(($('gBase0') || {}).value || 0);
    return r2(b15 + b0 + r2(b15 * 0.15));
  }

  window.actualizarUIBancarizacionVenta = function () {
    var total = totalVentaActual();
    var pago = (($('vPago') || {}).value || '');
    var alertB = $('vBanc');
    var requiere = total > UMBRAL;
    if (alertB) {
      if (requiere) {
        alertB.classList.add('show');
        alertB.style.display = 'block';
        alertB.innerHTML = '<i class="fas fa-university"></i> <b>Bancarización (LRTI/SRI):</b> Total &gt; US$' + UMBRAL +
          '. Debe cobrar por Transferencia, Depósito, Tarjeta, Cheque u otro medio del sistema financiero y registrar institución + N° de comprobante.';
        if (/efectivo/i.test(pago)) {
          alertB.innerHTML += ' <span style="color:#991b1b;font-weight:700">⚠ Efectivo no cumple bancarización.</span>';
        }
      } else {
        alertB.classList.remove('show');
      }
    }
    ['vInstFin', 'vTipoDocPago', 'vRefBanc'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.style.borderColor = requiere ? '#f59e0b' : '';
    });
  };

  window.actualizarUIBancarizacionCompra = function () {
    var total = totalCompraActual();
    var pago = (($('gPago') || {}).value || '');
    var alertB = $('gBanc');
    var requiere = total > UMBRAL;
    if (alertB) {
      if (requiere) {
        alertB.classList.add('show');
        alertB.style.display = 'block';
        alertB.innerHTML = '<i class="fas fa-university"></i> <b>Bancarización compra:</b> Total &gt; US$' + UMBRAL +
          '. Para deducibilidad IR y crédito IVA el pago debe ser por sistema financiero. Complete institución, tipo y N° de comprobante.';
        if (/efectivo/i.test(pago)) {
          alertB.innerHTML += ' <span style="color:#991b1b;font-weight:700">⚠ Efectivo → gasto no deducible / sin crédito IVA.</span>';
        }
      } else {
        alertB.classList.remove('show');
      }
    }
    ['gInstFin', 'gTipoDocPago', 'gRefBanc'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.style.borderColor = requiere ? '#f59e0b' : '';
    });
  };

  if (typeof window.calcTotLineas === 'function' && !window.calcTotLineas._bancV985) {
    var _calc = window.calcTotLineas;
    window.calcTotLineas = function () {
      var r = _calc.apply(this, arguments);
      try { window.actualizarUIBancarizacionVenta(); } catch (e) {}
      return r;
    };
    window.calcTotLineas._bancV985 = true;
  }

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.id) return;
    if (t.id === 'gBase' || t.id === 'gBase0') {
      try { window.actualizarUIBancarizacionCompra(); } catch (e) {}
    }
  });

  window.aplicarBancarizacionAVenta = function (venta) {
    if (!venta) return;
    var ref = (($('vRefBanc') || {}).value || '').trim();
    var inst = (($('vInstFin') || {}).value || '').trim();
    var tipoDoc = (($('vTipoDocPago') || {}).value || '').trim();
    var fechaB = (($('vFechaBanc') || {}).value || '').trim();
    var pago = (($('vPago') || {}).value || venta.pago || '');
    venta.refBanc = ref;
    venta.comprobanteBancario = ref;
    venta.instFinanciera = inst;
    venta.tipoDocPago = tipoDoc;
    venta.fechaBanc = fechaB || venta.fecha;
    venta.pago = pago;
    venta.bancarizado = !!(ref && inst && !/efectivo/i.test(String(pago)) && +venta.total > UMBRAL);
    venta.medioFinanciero = /transfer|dep[oó]sit|tarjeta|cheque/i.test(String(pago));
    if (window.activeCli) {
      activeCli.contData.bancRegistro = activeCli.contData.bancRegistro || [];
      var list = activeCli.contData.bancRegistro;
      var i = list.findIndex(function (x) { return String(x.ventaId) === String(venta.id); });
      var row = {
        ventaId: venta.id, tipo: 'VENTA', fecha: venta.fecha, num: venta.num, total: venta.total,
        pago: venta.pago, ref: ref, instFinanciera: inst, tipoDocPago: tipoDoc, fechaBanc: fechaB,
        cliente: venta.cliente || venta.cliNombre, ts: new Date().toISOString()
      };
      if (i >= 0) list[i] = row; else list.unshift(row);
      list.splice(400);
    }
  };

  window.aplicarBancarizacionACompra = function (compra) {
    if (!compra) return;
    var ref = (($('gRefBanc') || {}).value || '').trim();
    var inst = (($('gInstFin') || {}).value || '').trim();
    var tipoDoc = (($('gTipoDocPago') || {}).value || '').trim();
    var fechaB = (($('gFechaBanc') || {}).value || '').trim();
    var pago = (($('gPago') || {}).value || compra.pago || '');
    compra.refBanc = ref;
    compra.comprobanteBancario = ref;
    compra.instFinanciera = inst;
    compra.tipoDocPago = tipoDoc;
    compra.fechaBanc = fechaB || compra.fecha;
    compra.pago = pago;
    compra.bancarizado = !!(ref && inst && !/efectivo/i.test(String(pago)) && +compra.total > UMBRAL);
    compra.medioFinanciero = /transfer|dep[oó]sit|tarjeta|cheque/i.test(String(pago));
    if (window.activeCli) {
      activeCli.contData.bancRegistro = activeCli.contData.bancRegistro || [];
      var list = activeCli.contData.bancRegistro;
      var i = list.findIndex(function (x) { return String(x.compraId) === String(compra.id); });
      var row = {
        compraId: compra.id, tipo: 'COMPRA', fecha: compra.fecha, num: compra.num || compra.nro, total: compra.total,
        pago: compra.pago, ref: ref, instFinanciera: inst, tipoDocPago: tipoDoc, fechaBanc: fechaB,
        proveedor: compra.provNombre || compra.proveedor, ts: new Date().toISOString()
      };
      if (i >= 0) list[i] = row; else list.unshift(row);
      list.splice(400);
    }
  };

  function validarBancAntesDeGuardar(total, pago, ref, inst, tipoDoc) {
    if (!(+total > UMBRAL)) return true;
    if (/cr[eé]dito/i.test(String(pago || ''))) return true; /* v9.9: a crédito se bancariza al cobrar/pagar */
    if (/efectivo/i.test(String(pago || ''))) {
      toast('Total > $' + UMBRAL + ': use Transferencia, Depósito, Tarjeta o Cheque (bancarización).', true);
      return false;
    }
    if (!ref) { toast('Indique el N° de comprobante bancario (obligatorio por normativa > $' + UMBRAL + ').', true); return false; }
    if (!inst) { toast('Seleccione la institución financiera.', true); return false; }
    if (!tipoDoc) { toast('Seleccione el tipo de documento de pago.', true); return false; }
    return true;
  }

  function wrapSvVentaBanc(fn) {
    if (typeof fn !== 'function' || fn._bancV985) return fn;
    var wrapped = function () {
      var total = totalVentaActual();
      var pago = (($('vPago') || {}).value || '');
      var ref = (($('vRefBanc') || {}).value || '').trim();
      var inst = (($('vInstFin') || {}).value || '').trim();
      var tipoDoc = (($('vTipoDocPago') || {}).value || '').trim();
      if (!validarBancAntesDeGuardar(total, pago, ref, inst, tipoDoc)) {
        if ($('vRefBanc')) $('vRefBanc').focus();
        return;
      }
      var beforeLen = (activeCli && activeCli.contData && activeCli.contData.ventas) ? activeCli.contData.ventas.length : 0;
      var result = fn.apply(this, arguments);
      try {
        if (activeCli && activeCli.contData && activeCli.contData.ventas) {
          var list = activeCli.contData.ventas;
          var venta = null;
          if (list.length > beforeLen) {
            venta = list[0];
            if (list[list.length - 1] && list[list.length - 1].ts && (!venta.ts || list[list.length - 1].ts > venta.ts)) venta = list[list.length - 1];
          } else if (list.length) {
            venta = list[0];
            var fecha = ($('vFecha') || {}).value;
            for (var i = 0; i < Math.min(5, list.length); i++) {
              if (Math.abs((+list[i].total || 0) - total) < 0.02 && String(list[i].fecha || '') === String(fecha || '')) { venta = list[i]; break; }
            }
          }
          if (venta) {
            window.aplicarBancarizacionAVenta(venta);
            if (typeof sv === 'function') sv();
            if (typeof rBanc === 'function') try { rBanc(); } catch (e) {}
          }
        }
      } catch (e) { console.warn('banc venta', e); }
      ['vRefBanc', 'vInstFin', 'vTipoDocPago', 'vFechaBanc'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      return result;
    };
    wrapped._bancV985 = true;
    return wrapped;
  }

  function wrapSvCompraBanc(fn) {
    if (typeof fn !== 'function' || fn._bancV985) return fn;
    var wrapped = function () {
      var total = totalCompraActual();
      var pago = (($('gPago') || {}).value || '');
      var ref = (($('gRefBanc') || {}).value || '').trim();
      var inst = (($('gInstFin') || {}).value || '').trim();
      var tipoDoc = (($('gTipoDocPago') || {}).value || '').trim();
      if (!validarBancAntesDeGuardar(total, pago, ref, inst, tipoDoc)) {
        if ($('gRefBanc')) $('gRefBanc').focus();
        return;
      }
      var beforeLen = (activeCli && activeCli.contData && activeCli.contData.compras) ? activeCli.contData.compras.length : 0;
      var result = fn.apply(this, arguments);
      try {
        if (activeCli && activeCli.contData && activeCli.contData.compras) {
          var list = activeCli.contData.compras;
          var compra = null;
          if (list.length > beforeLen) {
            compra = list[list.length - 1];
            if (list[0] && list[0].ts && (!compra.ts || list[0].ts > compra.ts)) compra = list[0];
          } else if (list.length) compra = list[list.length - 1];
          if (compra) {
            window.aplicarBancarizacionACompra(compra);
            if (typeof sv === 'function') sv();
            if (typeof rBanc === 'function') try { rBanc(); } catch (e) {}
          }
        }
      } catch (e) { console.warn('banc compra', e); }
      ['gRefBanc', 'gInstFin', 'gTipoDocPago', 'gFechaBanc'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      return result;
    };
    wrapped._bancV985 = true;
    return wrapped;
  }

  setTimeout(function () {
    if (typeof window._svVentaOriginal === 'function') window._svVentaOriginal = wrapSvVentaBanc(window._svVentaOriginal);
    if (typeof window._svVentaCore === 'function') window._svVentaCore = wrapSvVentaBanc(window._svVentaCore);
    if (typeof window.svCompra === 'function') window.svCompra = wrapSvCompraBanc(window.svCompra);
    if (typeof window._svCompra === 'function') window._svCompra = wrapSvCompraBanc(window._svCompra);
  }, 80);

  var _rBanc = window.rBanc;
  window.rBanc = function () {
    if (typeof _rBanc === 'function') _rBanc.apply(this, arguments);
    setTimeout(function () {
      try {
        if (!activeCli) return;
        var tb = $('bancV');
        if (!tb) return;
        var ventas = (activeCli.contData.ventas || []).filter(function (v) { return +v.total > UMBRAL; });
        var compras = (activeCli.contData.compras || []).filter(function (g) { return +g.total > UMBRAL; });
        var regs = {};
        (activeCli.contData.bancRegistro || []).forEach(function (r) {
          if (r.ventaId) regs['V' + r.ventaId] = r;
          if (r.compraId) regs['C' + r.compraId] = r;
        });
        var rows = [];
        ventas.slice().reverse().forEach(function (v) {
          var reg = regs['V' + v.id] || {};
          var ref = v.refBanc || v.comprobanteBancario || reg.ref || '';
          var inst = v.instFinanciera || reg.instFinanciera || '';
          var tipo = v.tipoDocPago || reg.tipoDocPago || '';
          var ok = !!(ref && inst && !/efectivo/i.test(String(v.pago || '')));
          rows.push('<tr><td>' + String(v.fecha || '') + '</td><td><span class="badge b-i">VENTA</span> ' + String(v.num || '') +
            '</td><td>$' + (+v.total || 0).toFixed(2) + '</td><td>' + String(v.pago || '') + '</td><td class="text-xs">' + (inst || '—') +
            '</td><td class="text-xs">' + (tipo || '—') + '</td><td><span class="badge ' + (ok ? 'b-ok' : 'b-w') + '">' + (ok ? 'OK' : 'Pendiente') +
            '</span></td><td class="text-xs"><input class="inp text-xs" style="min-width:100px" placeholder="N° comprobante" value="' +
            String(ref).replace(/"/g, '&quot;') + '" onchange="actualizarRefBancVenta(\'' + v.id + '\', this.value)"></td></tr>');
        });
        compras.slice().reverse().forEach(function (g) {
          var reg = regs['C' + g.id] || {};
          var ref = g.refBanc || g.comprobanteBancario || reg.ref || '';
          var inst = g.instFinanciera || reg.instFinanciera || '';
          var tipo = g.tipoDocPago || reg.tipoDocPago || '';
          var ok = !!(ref && inst && !/efectivo/i.test(String(g.pago || '')));
          rows.push('<tr><td>' + String(g.fecha || '') + '</td><td><span class="badge b-w">COMPRA</span> ' + String(g.num || g.nro || '') +
            '</td><td>$' + (+g.total || 0).toFixed(2) + '</td><td>' + String(g.pago || '') + '</td><td class="text-xs">' + (inst || '—') +
            '</td><td class="text-xs">' + (tipo || '—') + '</td><td><span class="badge ' + (ok ? 'b-ok' : 'b-w') + '">' + (ok ? 'OK' : 'Pendiente') +
            '</span></td><td class="text-xs"><input class="inp text-xs" style="min-width:100px" placeholder="N° comprobante" value="' +
            String(ref).replace(/"/g, '&quot;') + '" onchange="actualizarRefBancCompra(\'' + g.id + '\', this.value)"></td></tr>');
        });
        tb.innerHTML = rows.join('') || '<tr><td colspan="8" class="text-slate-400">Sin operaciones sobre el umbral de US$' + UMBRAL + '</td></tr>';
      } catch (e) { console.warn(e); }
    }, 120);
  };

  window.actualizarRefBancCompra = function (compraId, ref) {
    if (!activeCli) return;
    var g = (activeCli.contData.compras || []).find(function (x) { return String(x.id) === String(compraId); });
    if (!g) { toast('Compra no encontrada', true); return; }
    g.refBanc = (ref || '').trim();
    g.comprobanteBancario = g.refBanc;
    g.bancarizado = !!(g.refBanc && g.instFinanciera && !/efectivo/i.test(String(g.pago || '')));
    window.aplicarBancarizacionACompra(g);
    if (typeof sv === 'function') sv();
    toast('Comprobante bancario de compra actualizado');
    if (typeof rBanc === 'function') rBanc();
  };

  /* ---- Umbrales obligado a contabilidad (datos vivos) ---- */
  window.calcularTotalesAnioCliente = function (cli, anio) {
    anio = String(anio || new Date().getFullYear());
    var d = (cli && cli.contData) || {};
    var ventas = (d.ventas || []).filter(function (v) {
      return v.estado !== 'ANULADA' && String(v.fecha || '').slice(0, 4) === anio;
    });
    var compras = (d.compras || []).filter(function (g) {
      var cls = (typeof clasifDe === 'function') ? clasifDe(g) : (g.clasificacion || g.tipo || '');
      return String(g.fecha || '').slice(0, 4) === anio && String(cls).toUpperCase() !== 'PERSONAL';
    });
    var ingresos = ventas.reduce(function (s, v) { return s + (+v.total || 0); }, 0);
    var gastos = compras.reduce(function (s, g) { return s + (+g.total || 0); }, 0);
    var capital = +(cli.capital || cli.capitalPropio || 0);
    if (!capital && d.sitInicial && Array.isArray(d.sitInicial)) {
      var act = 0, pas = 0;
      d.sitInicial.forEach(function (r) {
        var cod = String(r.cuenta || r.cod || '');
        if (/^1/.test(cod)) act += +r.saldo || +r.debe || 0;
        if (/^2/.test(cod)) pas += +r.saldo || +r.haber || 0;
      });
      capital = r2(act - pas);
    }
    return { anio: anio, ingresos: r2(ingresos), gastos: r2(gastos), capital: r2(capital), nVentas: ventas.length, nCompras: compras.length };
  };

  window.validarObligadoContabilidadLive = function (cli) {
    if (!cli) return { obligado: false, motivos: [], progreso: {}, datos: {} };
    var NORM = window.NORM || (window.JAVTEFA && JAVTEFA.NORM) || {};
    var U = (NORM.OBLIG_CONT) || { ingresos: 300000, gastos: 240000, capital: 180000 };
    var id = String(cli.ident || '').replace(/\D/g, '');
    var motivos = [];
    var anioActual = (typeof window.JVAnioFiscal === 'function' && window.JVAnioFiscal()) || new Date().getFullYear();   /* AÑO FISCAL elegido; null (Todos) = año actual */
    var anioAnt = anioActual - 1;
    if (id.length === 13 && +id[2] >= 6) {
      motivos.push('Sociedad (RUC 3er dígito ≥6): siempre obligada a llevar contabilidad');
      return {
        obligado: true, motivos: motivos,
        progreso: { ingresos: 100, gastos: 100, capital: 100 },
        datos: { actual: window.calcularTotalesAnioCliente(cli, anioActual), anterior: window.calcularTotalesAnioCliente(cli, anioAnt), ingRef: 0, gasRef: 0, capRef: 0 },
        umbrales: U, esSociedad: true, cerca: true
      };
    }
    if (cli.obligadoContabilidad === true || cli.obligCont === true || cli.cObligCont === true) {
      motivos.push('Marcado manualmente como obligado en ficha del cliente');
    }
    var datosAct = window.calcularTotalesAnioCliente(cli, anioActual);
    var datosAnt = window.calcularTotalesAnioCliente(cli, anioAnt);
    var ingRef = Math.max(datosAct.ingresos, datosAnt.ingresos, +(cli.ingAnt || 0), +(cli.ingProy || 0));
    var gasRef = Math.max(datosAct.gastos, datosAnt.gastos, +(cli.gastos || 0));
    var capRef = Math.max(datosAct.capital, +(cli.capital || cli.capitalPropio || 0));
    if (ingRef > U.ingresos) motivos.push('Ingresos brutos > US$' + U.ingresos.toLocaleString() + ' (ref. US$' + ingRef.toLocaleString() + ')');
    if (gasRef > U.gastos) motivos.push('Costos y gastos > US$' + U.gastos.toLocaleString() + ' (ref. US$' + gasRef.toLocaleString() + ')');
    if (capRef > U.capital) motivos.push('Capital propio > US$' + U.capital.toLocaleString() + ' (ref. US$' + capRef.toLocaleString() + ')');
    var progIng = Math.min(100, r2((ingRef / U.ingresos) * 100));
    var progGas = Math.min(100, r2((gasRef / U.gastos) * 100));
    var progCap = Math.min(100, r2((capRef / U.capital) * 100));
    return {
      obligado: motivos.length > 0, motivos: motivos,
      progreso: { ingresos: progIng, gastos: progGas, capital: progCap },
      datos: { actual: datosAct, anterior: datosAnt, ingRef: ingRef, gasRef: gasRef, capRef: capRef },
      umbrales: U, esSociedad: false, cerca: progIng >= 80 || progGas >= 80 || progCap >= 80
    };
  };

  window.renderAlertaObligadoContabilidad = function () {
    if (!window.activeCli) return;
    var val = window.validarObligadoContabilidadLive(activeCli);
    var sec = $('sec-cDash');
    if (!sec) return;
    var box = $('alertaObligContLive');
    if (!box) {
      box = document.createElement('div');
      box.id = 'alertaObligContLive';
      var cards = $('cliCards');
      if (cards && cards.parentNode) cards.parentNode.insertBefore(box, cards);
      else sec.insertBefore(box, sec.firstChild);
    }
    var U = val.umbrales;
    var dAct = val.datos.actual || {};
    var color, icon, titulo;
    if (val.esSociedad || val.obligado) {
      color = 'bg-red-50 border-red-300 text-red-900'; icon = 'fa-exclamation-triangle'; titulo = 'OBLIGADO A LLEVAR CONTABILIDAD';
    } else if (val.cerca) {
      color = 'bg-amber-50 border-amber-300 text-amber-900'; icon = 'fa-bell'; titulo = 'Cerca de umbrales de contabilidad';
    } else {
      color = 'bg-emerald-50 border-emerald-200 text-emerald-900'; icon = 'fa-check-circle'; titulo = 'No obligado a contabilidad formal (aún)';
    }
    function bar(pct, label, valN, umbral) {
      var c = pct >= 100 ? '#dc2626' : pct >= 80 ? '#f59e0b' : '#059669';
      return '<div class="mb-1.5"><div class="flex justify-between text-[11px] mb-0.5"><span>' + label +
        '</span><span><b>$' + (+valN || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }) + '</b> / $' +
        (+umbral).toLocaleString() + ' (' + pct + '%)</span></div>' +
        '<div style="height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden"><div style="height:100%;width:' +
        Math.min(100, pct) + '%;background:' + c + ';border-radius:4px"></div></div></div>';
    }
    box.className = 'mb-4 p-4 rounded-xl border text-sm ' + color;
    box.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-2 mb-2">' +
      '<div><b><i class="fas ' + icon + ' mr-1"></i> ' + titulo + '</b>' +
      '<div class="text-[11px] mt-0.5 opacity-80">Umbrales LRTI personas naturales: Ingresos &gt; $300.000 · Gastos &gt; $240.000 · Capital &gt; $180.000 (basta uno). Sociedades: siempre.</div></div>' +
      '<button type="button" class="btn btn-o btn-sm" onclick="renderAlertaObligadoContabilidad()"><i class="fas fa-sync"></i> Recalcular</button></div>' +
      bar(val.progreso.ingresos, 'Ingresos (' + (dAct.anio || 'año') + ' + ref.)', val.datos.ingRef, U.ingresos) +
      bar(val.progreso.gastos, 'Costos y gastos negocio', val.datos.gasRef, U.gastos) +
      bar(val.progreso.capital, 'Capital propio estimado', val.datos.capRef, U.capital) +
      '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-[11px]">' +
      '<div class="rounded-lg bg-white/70 p-2 border border-black/5"><div class="font-bold">Ventas ' + (dAct.anio || '') + '</div><div>$' +
      (+dAct.ingresos || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }) + ' · ' + (dAct.nVentas || 0) + ' docs</div></div>' +
      '<div class="rounded-lg bg-white/70 p-2 border border-black/5"><div class="font-bold">Compras negocio ' + (dAct.anio || '') + '</div><div>$' +
      (+dAct.gastos || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }) + ' · ' + (dAct.nCompras || 0) + ' docs</div></div>' +
      '<div class="rounded-lg bg-white/70 p-2 border border-black/5"><div class="font-bold">Año ant. ingresos</div><div>$' +
      (+(val.datos.anterior && val.datos.anterior.ingresos) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }) + '</div></div>' +
      '<div class="rounded-lg bg-white/70 p-2 border border-black/5"><div class="font-bold">Año ant. gastos</div><div>$' +
      (+(val.datos.anterior && val.datos.anterior.gastos) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }) + '</div></div></div>' +
      (val.motivos.length
        ? '<div class="mt-2 text-[11px]"><b>Motivos:</b> ' + val.motivos.join(' · ') + '</div>'
        : '<div class="mt-2 text-[11px]">Los totales se calculan desde ventas y compras registradas en el ERP (excluye gastos personales).</div>') +
      (val.obligado && !val.esSociedad
        ? '<div class="mt-2 text-[11px] font-semibold">Acción sugerida: activar módulos contables completos y notificar al cliente. Quien ya llevó contabilidad no puede dejar de llevarla sin autorización del SRI.</div>'
        : '');
  };

  /* Cambio de AÑO FISCAL (Resumen Cliente): recalcula Umbrales LRTI; el botón Recalcular usa el mismo año. */
  window.addEventListener('jv:anio-fiscal', function () {
    try { if (typeof activeCli !== 'undefined' && activeCli) window.renderAlertaObligadoContabilidad(); } catch (e) { console.warn(e); }
  });

  var _rDash = window.rCliDash;
  window.rCliDash = function () {
    var r = typeof _rDash === 'function' ? _rDash.apply(this, arguments) : undefined;
    setTimeout(function () {
      try { window.renderAlertaObligadoContabilidad(); } catch (e) { console.warn(e); }
      try { if (typeof mostrarBannerNormativo === 'function') mostrarBannerNormativo(); } catch (e) {}
    }, 80);
    return r;
  };

  var _valOblig = window.validarObligadoContabilidad;
  window.validarObligadoContabilidad = function (cli) {
    var live = window.validarObligadoContabilidadLive(cli);
    return {
      obligado: live.obligado, motivos: live.motivos,
      regimenSugerido: (cli && cli.regimen) || '', declaraIva: true, ivaFrecuencia: 'mensual',
      progreso: live.progreso, datos: live.datos
    };
  };

  var _nav = window.navCli;
  window.navCli = function (e, s) {
    var r = typeof _nav === 'function' ? _nav.apply(this, arguments) : undefined;
    setTimeout(function () {
      if (s === 'cFact') { try { window.actualizarUIBancarizacionVenta(); } catch (err) {} }
      if (s === 'cComp') { try { window.actualizarUIBancarizacionCompra(); } catch (err) {} }
      if (s === 'cDash') { try { window.renderAlertaObligadoContabilidad(); } catch (err) {} }
      if (s === 'cBanc') { try { if (typeof rBanc === 'function') rBanc(); } catch (err) {} }
    }, 100);
    return r;
  };

  console.log('JAVTEFA v9.8.5 · Bancarización completa (ventas+compras) · Alerta umbrales contabilidad en vivo');
})();
