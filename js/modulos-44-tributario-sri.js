/* js/modulos-44-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 28975-29340 ==== */
/* ============================================================================
 * JAVTEFA v9.8.4 — PREVISUALIZACIÓN QUE SÍ FUNCIONA
 * Usa window.lineasFact (strict-safe), modal propio y mensajes claros
 * ============================================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function r2(x) { return Math.round((+x + Number.EPSILON) * 100) / 100; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(x) {
    if (typeof window.fM === 'function') return window.fM(x);
    return '$' + (r2(x) || 0).toFixed(2);
  }
  function toast(m, err) {
    if (typeof window.toast === 'function') return window.toast(m, err);
    alert(m);
  }

  function getLineasFact() {
    // strict mode: siempre window
    var lf = window.lineasFact;
    if (!Array.isArray(lf)) {
      try { if (typeof lineasFact !== 'undefined' && Array.isArray(lineasFact)) lf = lineasFact; } catch (e) { lf = []; }
    }
    return Array.isArray(lf) ? lf : [];
  }

  function getTotales() {
    if (typeof window.calcTotLineas === 'function') {
      try {
        var t = window.calcTotLineas();
        if (t && (+t.total > 0 || t.base != null)) {
          return {
            base15: r2(t.base || t.s15 || 0),
            base0: r2(t.base0 || t.s0 || 0),
            iva: r2(t.iva || 0),
            total: r2(t.total || 0)
          };
        }
      } catch (e) {}
    }
    function num(id) {
      var el = $(id);
      if (!el) return 0;
      return r2(String(el.textContent || el.value || '').replace(/[^0-9.,-]/g, '').replace(',', '.'));
    }
    return { base15: num('vSub15'), base0: num('vSub0'), iva: num('vIvaTot'), total: num('vTotal') };
  }

  window.construirDraftVentaV98 = function () {
    if (!window.activeCli) {
      toast('Seleccione un cliente del despacho', true);
      return null;
    }
    try { if (typeof window.ensure === 'function') window.ensure(window.activeCli); } catch (e) {}

    var fecha = ($('vFecha') || {}).value || '';
    var tipoId = ($('vTipoId') || {}).value || 'CEDULA';
    var ident = (($('vIdent') || {}).value || '').trim();
    var cliente = (($('vCliente') || {}).value || '').trim();
    var dir = (($('vDir') || {}).value || '');
    var email = (($('vEmail') || {}).value || '');
    var tel = (($('vTel') || {}).value || '');
    var pago = ($('vPago') || {}).value || 'Efectivo';
    var estab = ($('vEstab') || {}).value || '001';
    var ptoEmi = String(($('vPtoEmi') || {}).value || '001').padStart(3, '0');
    var refBanc = (($('vRefBanc') || {}).value || '').trim();

    if (tipoId === 'CONSUMIDOR_FINAL') {
      ident = '9999999999999';
      if ($('vIdent')) $('vIdent').value = ident;
      if (!cliente) cliente = 'CONSUMIDOR FINAL';
    }

    if (!fecha) { toast('Ingrese la fecha de la factura', true); return null; }
    if (!cliente) { toast('Ingrese el nombre del cliente', true); return null; }

    // Validar ID solo si no es CF
    if (tipoId !== 'CONSUMIDOR_FINAL' && typeof window.valVIdent === 'function') {
      try {
        if (!window.valVIdent()) {
          toast('Corrija la identificación del cliente', true);
          return null;
        }
      } catch (e) {}
    }

    var lf = getLineasFact().filter(function (l) {
      return l && (+l.cant > 0) && (l.prodId || l.nom || l.descripcion);
    });
    if (!lf.length) {
      toast('Agregue al menos un producto (+ Línea)', true);
      return null;
    }

    var tot = getTotales();
    if (!(+tot.total > 0)) {
      // recalcular desde líneas
      var s15 = 0, s0 = 0, iva = 0, total = 0;
      lf.forEach(function (l) {
        var sub = r2((+l.cant || 0) * (+l.precio || +l.punit || 0));
        if (l.iva || +l.ivaPct === 15) {
          s15 += sub;
          iva += r2(sub * 0.15);
        } else {
          s0 += sub;
        }
      });
      total = r2(s15 + s0 + iva);
      tot = { base15: r2(s15), base0: r2(s0), iva: r2(iva), total: total };
    }
    if (!(+tot.total > 0)) {
      toast('El total de la factura debe ser mayor a 0', true);
      return null;
    }

    var _k = estab + '-' + ptoEmi;
    var _m = (window.activeCli.contData.secMap = window.activeCli.contData.secMap || {});
    var sec = _m[_k] || (_k === '001-001' ? (window.activeCli.contData.secFact || 1) : 1);
    var num = _k + '-' + String(sec).padStart(9, '0');

    var lineas = lf.map(function (l) {
      var cant = +l.cant || 0;
      var punit = +l.precio || +l.punit || 0;
      var sub = r2(cant * punit);
      var ivaPct = (l.iva || +l.ivaPct === 15) ? 15 : 0;
      return {
        prodId: l.prodId,
        nom: l.nom || l.descripcion || 'Producto',
        descripcion: l.nom || l.descripcion || '',
        cod: l.cod || '',
        cant: cant,
        punit: punit,
        precio: punit,
        iva: !!ivaPct,
        ivaPct: ivaPct,
        subtotal: sub,
        total: ivaPct ? r2(sub * 1.15) : sub
      };
    });

    var ambiente = '2';
    try {
      if (window.activeCli.ambienteFE != null) ambiente = String(window.activeCli.ambienteFE);
      else if (window.activeCli.contData && window.activeCli.contData.firmaP12 && window.activeCli.contData.firmaP12.ambiente)
        ambiente = String(window.activeCli.contData.firmaP12.ambiente);
    } catch (e) {}

    var clave = (($('vClaveAcceso') || {}).value || '').trim();
    if ((!clave || clave.length !== 49) && typeof window.generarClaveAccesoSRI === 'function') {
      try {
        clave = window.generarClaveAccesoSRI({
          fecha: fecha,
          ruc: window.activeCli.ident,
          ambiente: ambiente,
          estab: estab,
          ptoEmi: ptoEmi,
          secuencial: String(sec),
          tipoEmision: '1'
        });
      } catch (e) { clave = clave || ''; }
    }

    return {
      fecha: fecha,
      estab: estab,
      ptoEmi: ptoEmi,
      num: num,
      secuencial: String(sec).padStart(9, '0'),
      tipoId: tipoId,
      cliIdent: ident,
      ident: ident,
      cliente: cliente,
      dir: dir,
      email: email,
      tel: tel,
      pago: pago,
      refBanc: refBanc,
      lineas: lineas,
      base15: tot.base15,
      base0: tot.base0,
      base: tot.base15,
      iva: tot.iva,
      total: tot.total,
      ambiente: ambiente,
      tipoEmision: '1',
      claveAcceso: clave,
      nroAuth: (($('vNroAuth') || {}).value || '').trim(),
      estadoFE: 'BORRADOR'
    };
  };

  window.mostrarPreviewFacturaV98 = function (draft) {
    if (!draft) return;
    var old = $('modalPreviewFactura');
    if (old) old.remove();

    var emisor = (window.activeCli && (window.activeCli.nombre || window.activeCli.razonSocial)) || '';
    var emisorId = (window.activeCli && window.activeCli.ident) || '';

    var rows = (draft.lineas || []).map(function (l) {
      return '<tr>' +
        '<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;font-size:12px;">' + esc(l.nom) + '</td>' +
        '<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;">' + l.cant + '</td>' +
        '<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;">' + money(l.punit) + '</td>' +
        '<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;">' + money(l.subtotal) + '</td>' +
        '</tr>';
    }).join('');

    var html =
      '<div id="modalPreviewFactura" style="position:fixed;inset:0;background:rgba(12,30,51,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem;">' +
      '<div style="background:#fff;border-radius:12px;max-width:820px;width:100%;max-height:92vh;overflow:auto;padding:1.25rem;box-shadow:0 20px 50px rgba(0,0,0,.25);">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
      '<h3 style="margin:0;font-size:1.15rem;color:#0c1e33;"><i class="fas fa-file-invoice" style="color:#c9a227"></i> Previsualización de factura</h3>' +
      '<button type="button" onclick="document.getElementById(\'modalPreviewFactura\').remove()" style="border:none;background:#f1f5f9;border-radius:8px;padding:6px 10px;cursor:pointer;">✕</button>' +
      '</div>' +
      '<p style="margin:0 0 12px;font-size:12px;color:#64748b;">Revise los datos. Aún <b>no</b> se ha registrado en el sistema.</p>' +
      '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:14px;background:#fafbfc;">' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;font-size:13px;">' +
      '<div><b>Emisor:</b> ' + esc(emisor) + '<br><span style="color:#64748b">RUC ' + esc(emisorId) + '</span></div>' +
      '<div style="text-align:right;"><b>N° ' + esc(draft.num) + '</b><br>' + esc(draft.fecha) + '<br>' + esc(draft.pago) + '</div>' +
      '</div>' +
      '<div style="font-size:13px;margin-bottom:10px;"><b>Cliente:</b> ' + esc(draft.cliente) + ' · ' + esc(draft.cliIdent) +
      (draft.dir ? '<br><span style="color:#64748b">' + esc(draft.dir) + '</span>' : '') + '</div>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:6px;">' +
      '<thead><tr style="background:#0c1e33;color:#fff;">' +
      '<th style="padding:6px;text-align:left;font-size:11px;">Detalle</th>' +
      '<th style="padding:6px;text-align:right;font-size:11px;">Cant</th>' +
      '<th style="padding:6px;text-align:right;font-size:11px;">P.Unit</th>' +
      '<th style="padding:6px;text-align:right;font-size:11px;">Subtotal</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div style="display:flex;justify-content:flex-end;gap:16px;margin-top:12px;font-size:13px;font-weight:600;">' +
      '<span>Base: ' + money(r2((draft.base15 || 0) + (draft.base0 || 0))) + '</span>' +
      '<span>IVA: ' + money(draft.iva) + '</span>' +
      '<span style="color:#0c1e33;">TOTAL: ' + money(draft.total) + '</span>' +
      '</div>' +
      (draft.refBanc ? '<div style="margin-top:8px;font-size:12px;"><b>Comprobante bancario:</b> ' + esc(draft.refBanc) + '</div>' : '') +
      '<div style="margin-top:10px;font-size:10px;font-family:ui-monospace,monospace;word-break:break-all;color:#475569;">Clave acceso: ' + esc(draft.claveAcceso || '(se genera al confirmar)') + '</div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:16px;border-top:1px solid #e2e8f0;padding-top:12px;">' +
      '<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalPreviewFactura\').remove()">Editar</button>' +
      '<button type="button" class="btn btn-n" onclick="window.confirmarVentaDesdePreview(false)">Confirmar y registrar</button>' +
      '<button type="button" class="btn btn-g" onclick="window.confirmarVentaDesdePreview(true)">Confirmar + imprimir</button>' +
      '</div></div></div>';

    document.body.insertAdjacentHTML('beforeend', html);
    window._draftVentaPreview = draft;
  };

  window.previsualizarVentaV98 = function () {
    try {
      var draft = window.construirDraftVentaV98();
      if (!draft) return;
      window.mostrarPreviewFacturaV98(draft);
    } catch (e) {
      console.error('previsualizarVentaV98', e);
      toast('Error al previsualizar: ' + (e && e.message ? e.message : e), true);
    }
  };

  // Confirmar: usa guardado original del ERP
  window.confirmarVentaDesdePreview = function (conImpresion) {
    var draft = window._draftVentaPreview;
    if (!draft) {
      toast('No hay borrador para confirmar', true);
      return;
    }
    // Bancarización
    var umbral = 500;
    try { if (window.NORM && NORM.BANCARIZACION_UMBRAL) umbral = +NORM.BANCARIZACION_UMBRAL; } catch (e) {}
    if (+draft.total > umbral) {
      if (/efectivo/i.test(String(draft.pago || ''))) {
        toast('Total > $' + umbral + ': use Transferencia, Depósito o Tarjeta', true);
        return;
      }
      if (!draft.refBanc) {
        toast('Indique el N° de comprobante bancario antes de confirmar', true);
        return;
      }
    }
    var modal = $('modalPreviewFactura');
    if (modal) modal.remove();
    window._draftVentaPreview = null;

    if ($('vClaveAcceso') && draft.claveAcceso) $('vClaveAcceso').value = draft.claveAcceso;
    if ($('vRefBanc') && draft.refBanc) $('vRefBanc').value = draft.refBanc;

    window._v98SkipPreview = true;
    var saver = window._svVentaOriginal || window._svVentaCore;
    if (typeof saver === 'function') {
      try { saver(); } catch (e) {
        console.error(e);
        toast('Error al registrar: ' + (e.message || e), true);
      }
    } else {
      // Último recurso: invocar svVenta con skip
      window._v98SkipPreview = true;
      if (typeof window.svVenta === 'function') {
        try { window.svVenta(); } catch (e) { toast('No se pudo registrar automáticamente', true); }
      }
    }

    if (conImpresion) {
      setTimeout(function () {
        try {
          var list = (window.activeCli && window.activeCli.contData && window.activeCli.contData.ventas) || [];
          var last = list.length ? list[list.length - 1] : null;
          if (last) {
            if (typeof window.imprimirTicketTermico === 'function') window.imprimirTicketTermico(last);
            if (typeof window.imprimirRidePDF === 'function') window.imprimirRidePDF(last);
          }
        } catch (e) {}
      }, 300);
    }
  };

  // Registrar Venta → preview (salvo confirmación)
  (function installSvInterceptor() {
    var current = window.svVenta;
    // Preferir original de grabado si está expuesto
    if (typeof window._svVentaOriginal !== 'function' && typeof current === 'function' && !current._isPreviewInterceptor) {
      window._svVentaOriginal = current;
    }
    window.svVenta = function () {
      if (window._v98SkipPreview) {
        window._v98SkipPreview = false;
        var core = window._svVentaOriginal || window._svVentaCore;
        if (typeof core === 'function') return core.apply(this, arguments);
        return;
      }
      return window.previsualizarVentaV98();
    };
    window.svVenta._isPreviewInterceptor = true;
  })();

  // Asegurar botón visible
  function ensurePreviewButton() {
    if (document.querySelector('button[onclick*="previsualizarVentaV98"]')) return;
    var reg = document.querySelector('button[onclick*="svVenta"]');
    if (!reg || !reg.parentNode) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-n';
    b.innerHTML = '<i class="fas fa-eye"></i> Previsualizar factura';
    b.setAttribute('onclick', 'previsualizarVentaV98()');
    reg.parentNode.insertBefore(b, reg);
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.closest && t.closest('button[onclick*="previsualizarVentaV98"]')) {
      // native onclick also fires; no-op
    }
  }, true);

  setTimeout(ensurePreviewButton, 300);
  console.log('JAVTEFA v9.8.4 · Previsualización operativa (lineasFact + modal z-index 9999)');
})();
