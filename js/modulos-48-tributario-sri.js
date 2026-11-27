/* js/modulos-48-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 30358-30728 ==== */
/* ============================================================================
 * JAVTEFA ERP v9.8.7 — FIX PREVISUALIZACIÓN / activeCli
 * Causa: activeCli se declara con `let` (no vive en window).
 * Los módulos de preview miran window.activeCli → siempre null → toast
 * "Seleccione un cliente del despacho" y no registra.
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__v987ActiveCliFix) return;
  window.__v987ActiveCliFix = true;

  var $ = function (id) { return document.getElementById(id); };
  var toast = function (m, er) {
    if (typeof window.toast === 'function') return window.toast(m, er);
    console.log(m);
  };

  /** Resolver cliente activo desde cualquier scope */
  window.getActiveCli = function () {
    try {
      if (window.activeCli) return window.activeCli;
    } catch (e) {}
    try {
      // binding del script principal (let activeCli)
      if (typeof activeCli !== 'undefined' && activeCli) return activeCli;
    } catch (e) {}
    return null;
  };

  /** Sincronizar window.activeCli <-> let activeCli */
  window.syncActiveCli = function (cli) {
    try {
      if (typeof activeCli !== 'undefined') {
        // asignar al let del scope global del script
        activeCli = cli || null;
      }
    } catch (e) {}
    try {
      window.activeCli = cli || null;
    } catch (e) {}
    return cli || null;
  };

  // Hook entrarCliente / salirCliente
  if (typeof window.entrarCliente === 'function' && !window.entrarCliente._v987) {
    var _ent = window.entrarCliente;
    window.entrarCliente = function () {
      var r = _ent.apply(this, arguments);
      try {
        var cli = null;
        try { if (typeof activeCli !== 'undefined') cli = activeCli; } catch (e) {}
        if (!cli) {
          var pick = $('pickCli');
          var id = pick ? +pick.value : 0;
          if (id && window.db && window.db.clientes) {
            cli = window.db.clientes.find(function (c) { return c.id === id; }) || null;
          }
        }
        window.syncActiveCli(cli);
      } catch (e) {}
      return r;
    };
    window.entrarCliente._v987 = true;
  }

  if (typeof window.salirCliente === 'function' && !window.salirCliente._v987) {
    var _sal = window.salirCliente;
    window.salirCliente = function () {
      var r = _sal.apply(this, arguments);
      window.syncActiveCli(null);
      return r;
    };
    window.salirCliente._v987 = true;
  }

  // Si ya hay cliente en pantalla (hdrCli visible), rehidratar
  (function rehydrate() {
    try {
      var hdr = $('hdrCli');
      var name = hdr && !hdr.classList.contains('hidden') ? (hdr.textContent || '').trim() : '';
      if (!name || !window.db || !window.db.clientes) return;
      var cli = window.db.clientes.find(function (c) {
        return (c.nombre || '').trim() === name;
      });
      if (cli) window.syncActiveCli(cli);
    } catch (e) {}
  })();

  // También periódicamente mientras el workspace esté abierto (barato)
  setInterval(function () {
    try {
      var cli = window.getActiveCli();
      if (cli && !window.activeCli) window.activeCli = cli;
      if (!cli) {
        var hdr = $('hdrCli');
        if (hdr && !hdr.classList.contains('hidden') && window.db && window.db.clientes) {
          var n = (hdr.textContent || '').trim();
          var found = window.db.clientes.find(function (c) { return (c.nombre || '').trim() === n; });
          if (found) window.syncActiveCli(found);
        }
      }
    } catch (e) {}
  }, 2000);

  /* ---- Reconstruir draft usando getActiveCli ---- */
  window.construirDraftVentaV98 = function () {
    var cli = window.getActiveCli();
    if (!cli) {
      toast('Seleccione un cliente del despacho', true);
      return null;
    }
    window.syncActiveCli(cli);
    try { if (typeof window.ensure === 'function') window.ensure(cli); } catch (e) {}
    try { consolidarLineasFact(); } catch (e) {}

    var fecha = ($('vFecha') || {}).value;
    var tipoId = ($('vTipoId') || {}).value || 'CEDULA';
    var ident = (($('vIdent') || {}).value || '').trim();
    var cliente = (($('vCliente') || {}).value || '').trim();
    var dir = (($('vDir') || {}).value || '');
    var email = (($('vEmail') || {}).value || '');
    var tel = (($('vTel') || {}).value || '');
    var pago = ($('vPago') || {}).value || 'Efectivo';
    var estab = (($('vEstab') || {}).value || cli.estab || '001').toString().padStart(3, '0');
    var ptoEmi = (($('vPtoEmi') || {}).value || '001').toString().padStart(3, '0');

    if (!fecha) { toast('Ingrese fecha', true); return null; }
    if (typeof window.valVIdent === 'function' && !window.valVIdent()) {
      toast('Corrija identificación', true); return null;
    }
    if (!cliente) { toast('Ingrese cliente', true); return null; }

    var lf = (typeof lineasFact !== 'undefined' && Array.isArray(lineasFact))
      ? lineasFact
      : (window.lineasFact || []);
    if (!lf.length || lf.every(function (l) { return !l.prodId && !l.nom; })) {
      toast('Agregue productos a la factura', true); return null;
    }

    var tot = (typeof window.calcTotLineas === 'function')
      ? window.calcTotLineas()
      : { base: 0, base0: 0, iva: 0, total: 0 };
    if (!(+tot.total > 0)) { toast('Total inválido', true); return null; }

    if (tipoId !== 'CONSUMIDOR_FINAL') {
      if (!ident || ident.length < 10) {
        toast('Identificación del cliente obligatoria', true); return null;
      }
    }

    var _k = estab + '-' + ptoEmi;
    if (!cli.contData) cli.contData = {};
    var _m = (cli.contData.secMap = cli.contData.secMap || {});
    var sec = _m[_k] || (_k === '001-001' ? (cli.contData.secFact || 1) : 1);
    var num = _k + '-' + String(sec).padStart(9, '0');

    var lineas = lf.filter(function (l) { return l.prodId || l.nom; }).map(function (l) {
      var cant = +l.cant || 0;
      var punit = +((l.precio != null && l.precio !== '') ? l.precio : l.punit) || 0;
      var tarifa = ((l.iva === 0 || l.iva === '0') || (typeof esNegocioPopular === 'function' && esNegocioPopular())) ? 0 : 15;
      var sub = Math.round(cant * punit * 100) / 100;
      return {
        prodId: l.prodId,
        nom: l.nom || l.desc || 'Producto',
        cant: cant,
        punit: punit,
        iva: tarifa,
        subtotal: sub,
        total: Math.round(sub * (1 + tarifa / 100) * 100) / 100
      };
    });

    var base15 = +tot.base || +tot.base15 || 0;
    var base0 = +tot.base0 || 0;
    var iva = +tot.iva || 0;
    var total = +tot.total || 0;

    var ambiente = '1';
    try {
      if (cli.ambienteFE != null) ambiente = String(cli.ambienteFE);
      else if (cli.contData.firmaP12 && cli.contData.firmaP12.ambiente)
        ambiente = String(cli.contData.firmaP12.ambiente);
    } catch (e) {}

    var clave = '';
    try {
      if (typeof window.generarClaveAccesoSRI === 'function') {
        clave = window.generarClaveAccesoSRI({
          fecha: fecha,
          tipoComprobante: '01',
          ruc: cli.ident,
          ambiente: ambiente,
          serie: estab + ptoEmi,
          secuencial: String(sec).padStart(9, '0')
        }) || '';
      }
    } catch (e) {}

    var refBanc = (($('vRefBanc') || {}).value || '').trim();
    var bancInst = (($('vBancInst') || {}).value || '').trim();
    var bancTipoDoc = (($('vBancTipoDoc') || {}).value || '').trim();
    var bancNumComp = (($('vBancNumComp') || {}).value || '').trim();
    var bancFecha = (($('vBancFecha') || {}).value || '').trim();

    return {
      fecha: fecha,
      tipoId: tipoId,
      cliIdent: ident,
      cliente: cliente,
      dir: dir,
      email: email,
      tel: tel,
      pago: pago,
      estab: estab,
      ptoEmi: ptoEmi,
      num: num,
      lineas: lineas,
      base15: base15,
      base0: base0,
      iva: iva,
      total: total,
      claveAcceso: clave,
      ambiente: ambiente,
      refBanc: refBanc,
      bancInst: bancInst,
      bancTipoDoc: bancTipoDoc,
      bancNumComp: bancNumComp,
      bancFecha: bancFecha
    };
  };

  window.previsualizarVentaV98 = function () {
    try {
      // Forzar sync antes de construir
      var cli = window.getActiveCli();
      if (!cli) {
        toast('Seleccione un cliente del despacho', true);
        return;
      }
      window.syncActiveCli(cli);
      var draft = window.construirDraftVentaV98();
      if (!draft) return;
      if (typeof window.mostrarPreviewFacturaV98 === 'function') {
        window.mostrarPreviewFacturaV98(draft);
      } else if (typeof window.mostrarPreviewFactura === 'function') {
        window.mostrarPreviewFactura(draft);
      } else if (typeof window._mostrarPreviewMinimo === 'function') {
        window._mostrarPreviewMinimo(draft);
      } else {
        toast('Módulo de previsualización no disponible', true);
      }
    } catch (e) {
      console.error('previsualizarVentaV98', e);
      toast('Error al previsualizar: ' + (e && e.message ? e.message : e), true);
    }
  };

  /* Confirmar desde preview → registrar de verdad */
  window.confirmarVentaDesdePreview = function (conImpresion) {
    var draft = window._draftVentaPreview;
    if (!draft) {
      toast('No hay borrador para confirmar', true);
      return;
    }
    var cli = window.getActiveCli();
    if (!cli) {
      toast('Seleccione un cliente del despacho', true);
      return;
    }
    window.syncActiveCli(cli);

    // Validar bancarización si aplica
    var umbral = 500;
    try { if (window.NORM && NORM.BANCARIZACION_MIN) umbral = +NORM.BANCARIZACION_MIN || 500; } catch (e) {}
    if (+draft.total >= umbral) {
      var pago = (draft.pago || '').toLowerCase();
      if (pago.indexOf('efectivo') >= 0) {
        toast('Transacciones ≥ $' + umbral + ' requieren medio bancarizado (LRTI)', true);
        return;
      }
      if (!draft.refBanc && !draft.bancNumComp && !/cr[eé]dito/i.test(String(draft.pago || ''))) {
        toast('Ingrese N° de comprobante bancario para justificar la bancarización', true);
        return;
      }
    }

    // Cerrar modal
    try {
      var m = $('modalPreviewFactura');
      if (m) m.remove();
    } catch (e) {}

    // Registrar con el guardado original del ERP
    window._v98SkipPreview = true;
    var saver = window._svVentaOriginal || window._svVentaCore;
    if (typeof saver === 'function') {
      try {
        saver();
      } catch (e) {
        console.error(e);
        toast('Error al registrar: ' + (e.message || e), true);
        window._v98SkipPreview = false;
        return;
      }
    } else if (typeof window.svVenta === 'function') {
      try {
        window.svVenta();
      } catch (e) {
        toast('No se pudo registrar', true);
        window._v98SkipPreview = false;
        return;
      }
    } else {
      toast('Función de registro no disponible', true);
      return;
    }
    window._v98SkipPreview = false;

    if (conImpresion) {
      setTimeout(function () {
        try {
          var list = (cli.contData && cli.contData.ventas) || [];
          var last = list.length ? list[list.length - 1] : null;
          if (last) {
            if (typeof window.imprimirTicketTermico === 'function') window.imprimirTicketTermico(last);
            if (typeof window.imprimirRidePDF === 'function') window.imprimirRidePDF(last);
          }
        } catch (e) {}
      }, 400);
    }
  };

  // Interceptor de Registrar Venta → preview
  (function () {
    var current = window.svVenta;
    if (typeof current === 'function' && !current._isPreviewInterceptor) {
      if (typeof window._svVentaOriginal !== 'function') {
        window._svVentaOriginal = current;
      }
    }
    // Si ya era interceptor, conservar _svVentaOriginal
    window.svVenta = function () {
      if (window._v98SkipPreview) {
        window._v98SkipPreview = false;
        var core = window._svVentaOriginal || window._svVentaCore;
        if (typeof core === 'function') return core.apply(this, arguments);
        return;
      }
      // Asegurar cliente
      var cli = window.getActiveCli();
      if (!cli) {
        toast('Seleccione un cliente del despacho', true);
        return;
      }
      window.syncActiveCli(cli);
      return window.previsualizarVentaV98();
    };
    window.svVenta._isPreviewInterceptor = true;
  })();

  // Exponer en botones por si el onclick quedó viejo
  try {
    document.querySelectorAll('button[onclick*="previsualizarVenta"]').forEach(function (b) {
      b.setAttribute('onclick', 'previsualizarVentaV98()');
    });
  } catch (e) {}

  console.log('JAVTEFA v9.8.7 · Fix activeCli / previsualización y registro');
})();
