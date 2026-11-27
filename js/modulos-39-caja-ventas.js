/* js/modulos-39-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 26843-27791 ==== */
/**
 * ============================================================================
 * JAVTEFA ERP v10.2 — INTEGRACIÓN COMPLETA DE 3 PAQUETES
 * ============================================================================
 * PAQUETE 1 · Facturación usable + SRI listo para conectar
 *   1. Modal previsualización RIDE antes de registrar
 *   2. Estados: BORRADOR → REGISTRADO → ENVIADO_SRI → AUTORIZADO/RECHAZADO/CONTINGENCIA
 *   3. Clave de acceso 49 dígitos + XML offline
 *   4. Cola de transmisión SRI (local) + reintentos
 *   5. Modo contingencia (tipo emisión = 2)
 *   6. Imprimir RIDE PDF (jsPDF)
 *   7. Validaciones pre-emisión SRI
 *   8. Conector proveedor FE / API configurable
 *
 * PAQUETE 2 · Impresión térmica ZKP5808 + POS
 *   1. Agente ESC/POS localhost
 *   2. Ticket 58 mm
 *   3. Auto-impresión al confirmar
 *   4. Reimpresión desde listado
 *   5. Config impresora por estación
 *   6. Apertura de cajón
 *   7. Ticket en contingencia
 *   8. Multi-caja
 *
 * PAQUETE 3 · Ecosistema y robustez
 *   1. Capa API/sync (stubs + estructura)
 *   2. API REST interna (schema)
 *   3. Import periódico SRI (hook)
 *   4. Export ATS / anexos
 *   5. Webhooks / notificaciones
 *   6. Roles + auditoría SRI/impresión
 *   7. Plantillas sector
 *   8. Pack cliente enriquecido
 *
 * USO: este bloque va al final del HTML del ERP (v9.7 en adelante).
 * ============================================================================
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((+x + Number.EPSILON) * 100) / 100; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fM = function (x) {
    return (typeof window.fM === 'function') ? window.fM(x) : ('$' + (+x || 0).toFixed(2));
  };
  var toast = function (m, er) {
    if (typeof window.toast === 'function') return window.toast(m, er);
    try { console.log(m); } catch (e) {}
  };
  var bit = function (a, b) {
    try {
      if (typeof bitAudit === 'function') bitAudit(a, b);
      else if (typeof window.bit === 'function') window.bit(a, b);
    } catch (e) {}
  };
  var sv = function () {
    try { if (typeof window.sv === 'function') window.sv(); } catch (e) {}
  };
  var nId = function (arr) {
    if (typeof window.nId === 'function') return window.nId(arr);
    return Date.now() + Math.floor(Math.random() * 999);
  };

  /* ========================================================================
   * CONFIG GLOBAL v9.8
   * ======================================================================== */
  window.JAVTEFA_V98 = {
    version: '9.8',
    fe: {
      ambienteDefault: '2',          // 1=pruebas 2=producción
      exigeFirma: false,
      proveedorApiUrl: '',           // ej. https://api.mifacturador.ec/v1/emitir
      proveedorApiKey: '',
      proveedorRuc: '',              // RUC del proveedor FE registrado (info adicional XML)
      timeoutMs: 25000,
      reintentosMax: 5,
      reintentoCadaMs: 60000
    },
    impresora: {
      agenteUrl: 'http://localhost:8000',  // Plugin Parzibyte / ESC-POS
      nombreImpresora: 'ZKP5808',
      anchoMm: 58,
      autoImprimir: true,
      abrirCajon: false,
      cajaId: 'CAJA-01'
    },
    sync: {
      enabled: false,
      apiBase: '',                   // futuro backend
      apiToken: ''
    }
  };

  function cfg() { return window.JAVTEFA_V98; }

  function loadCfg() {
    try {
      var raw = localStorage.getItem('javtefa_v98_cfg');
      if (raw) {
        var o = JSON.parse(raw);
        if (o.fe) Object.assign(cfg().fe, o.fe);
        if (o.impresora) Object.assign(cfg().impresora, o.impresora);
        if (o.sync) Object.assign(cfg().sync, o.sync);
      }
    } catch (e) {}
  }
  function saveCfg() {
    try {
      localStorage.setItem('javtefa_v98_cfg', JSON.stringify({
        fe: cfg().fe,
        impresora: cfg().impresora,
        sync: cfg().sync
      }));
    } catch (e) {}
  }
  loadCfg();

  /* ========================================================================
   * PAQUETE 1 · UTILIDADES SRI / CLAVE / XML
   * ======================================================================== */

  /** Dígito verificador módulo 11 (clave de acceso SRI) */
  function digitoModulo11(cadena48) {
    var factores = [2, 3, 4, 5, 6, 7];
    var suma = 0, f = 0;
    for (var i = cadena48.length - 1; i >= 0; i--) {
      suma += parseInt(cadena48.charAt(i), 10) * factores[f];
      f = (f + 1) % 6;
    }
    var mod = 11 - (suma % 11);
    if (mod === 11) return 0;
    if (mod === 10) return 1;
    return mod;
  }

  /**
   * Genera clave de acceso 49 dígitos
   * tipoEmision: 1=normal, 2=contingencia
   */
  window.generarClaveAccesoSRI = function (opts) {
    if (opts !== null && typeof opts !== 'object') { var _a = arguments; opts = { fecha: _a[0], tipoComprobante: _a[1], ruc: _a[2], ambiente: _a[3], estab: _a[4], ptoEmi: _a[5], secuencial: _a[6], codigoNumerico: _a[7] }; }
    opts = opts || {};
    var fecha = opts.fecha || new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    var parts = fecha.split('-');
    var dd = parts[2], mm = parts[1], yyyy = parts[0];
    var fechaStr = dd + mm + yyyy; // ddmmyyyy
    var tipoComprobante = String(opts.tipoComprobante || '01').padStart(2, '0'); // 01 factura
    var ruc = String(opts.ruc || '').replace(/\D/g, '').padStart(13, '0').slice(0, 13);
    var ambiente = String(opts.ambiente || cfg().fe.ambienteDefault || '2');
    var serie = opts.serie ? String(opts.serie).replace(/\D/g, '').padStart(6, '0').slice(0, 6) : (String(opts.estab || '001').padStart(3, '0') + String(opts.ptoEmi || '001').padStart(3, '0'));
    var secuencial = String(opts.secuencial || '1').replace(/\D/g, '').padStart(9, '0').slice(-9);
    var codigoNumerico = String(opts.codigoNumerico || Math.floor(10000000 + Math.random() * 89999999)).padStart(8, '0').slice(0, 8);
    var tipoEmision = String(opts.tipoEmision || '1'); // 1 normal, 2 contingencia

    var base48 = fechaStr + tipoComprobante + ruc + ambiente + serie + secuencial + codigoNumerico + tipoEmision;
    if (base48.length !== 48) {
      console.warn('Clave base longitud', base48.length, base48);
    }
    var dv = digitoModulo11(base48);
    return base48 + String(dv);
  };

  /** XML factura mínimo (esquema offline simplificado — completar XSD en producción) */
  window.generarXMLFactura = function (venta, emisor, tipoEmision) {
    tipoEmision = String(tipoEmision || venta.tipoEmision || '1');
    var clave = venta.claveAcceso || venta.clave || '';
    var estab = String(venta.estab || '001').padStart(3, '0');
    var pto = String(venta.ptoEmi || '001').padStart(3, '0');
    var sec = String(venta.num || venta.secuencial || '1').replace(/\D/g, '').padStart(9, '0').slice(-9);
    var fecha = (venta.fecha || '').slice(0, 10);
    var fechaEmision = fecha ? (fecha.slice(8, 10) + '/' + fecha.slice(5, 7) + '/' + fecha.slice(0, 4)) : '';
    var rucE = String((emisor && emisor.ident) || (activeCli && activeCli.ident) || '').replace(/\D/g, '');
    var razonE = esc((emisor && emisor.nombre) || (activeCli && activeCli.nombre) || '');
    var dirE = esc((emisor && emisor.dir) || (activeCli && activeCli.dir) || '');
    var ambiente = String(venta.ambiente || cfg().fe.ambienteDefault || '2');

    var idComprador = String(venta.cliIdent || venta.ident || '9999999999999').replace(/\D/g, '');
    var tipoId = '07'; // consumidor final
    if (idComprador.length === 13) tipoId = '04';
    else if (idComprador.length === 10) tipoId = '05';
    if (/CONSUMIDOR|9999999999999/i.test(venta.tipoId || '') || idComprador === '9999999999999') {
      tipoId = '07';
      idComprador = '9999999999999';
    }
    var razonC = esc(venta.cliente || venta.cliNombre || 'CONSUMIDOR FINAL');
    var base15 = r2(+venta.base15 || +venta.base || 0);
    var base0 = r2(+venta.base0 || 0);
    var iva = r2(+venta.iva || 0);
    var total = r2(+venta.total || base15 + base0 + iva);
    var lineas = venta.lineas || venta.detalle || [];

    var detXml = lineas.map(function (l, i) {
      var cant = r2(+l.cant || +l.cantidad || 1);
      var pu = r2(+l.punit || +l.precio || 0);
      var sub = r2(+l.subtotal || cant * pu);
      var cod = esc(l.cod || l.codigo || ('ITEM' + (i + 1)));
      var desc = esc(l.nom || l.descripcion || l.producto || 'Producto');
      var tarifa = (+l.iva === 0 || +l.ivaPct === 0) ? '0' : '15';
      var valIva = tarifa === '15' ? r2(sub * 0.15) : 0;
      return (
        '<detalle>' +
        '<codigoPrincipal>' + cod + '</codigoPrincipal>' +
        '<descripcion>' + desc + '</descripcion>' +
        '<cantidad>' + cant.toFixed(2) + '</cantidad>' +
        '<precioUnitario>' + pu.toFixed(6) + '</precioUnitario>' +
        '<descuento>0.00</descuento>' +
        '<precioTotalSinImpuesto>' + sub.toFixed(2) + '</precioTotalSinImpuesto>' +
        '<impuestos><impuesto>' +
        '<codigo>2</codigo><codigoPorcentaje>' + (tarifa === '15' ? '4' : '0') + '</codigoPorcentaje>' +
        '<tarifa>' + tarifa + '</tarifa>' +
        '<baseImponible>' + sub.toFixed(2) + '</baseImponible>' +
        '<valor>' + valIva.toFixed(2) + '</valor>' +
        '</impuesto></impuestos></detalle>'
      );
    }).join('');

    var infoAdic = '';
    if (cfg().fe.proveedorRuc) {
      infoAdic += '<campoAdicional nombre="RUCProveedorFE">' + esc(cfg().fe.proveedorRuc) + '</campoAdicional>';
    }
    if (venta.email) infoAdic += '<campoAdicional nombre="Email">' + esc(venta.email) + '</campoAdicional>';
    if (infoAdic) infoAdic = '<infoAdicional>' + infoAdic + '</infoAdicional>';

    var xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<factura id="comprobante" version="1.1.0">' +
      '<infoTributaria>' +
      '<ambiente>' + ambiente + '</ambiente>' +
      '<tipoEmision>' + tipoEmision + '</tipoEmision>' +
      '<razonSocial>' + razonE + '</razonSocial>' +
      '<nombreComercial>' + razonE + '</nombreComercial>' +
      '<ruc>' + rucE + '</ruc>' +
      '<claveAcceso>' + clave + '</claveAcceso>' +
      '<codDoc>01</codDoc>' +
      '<estab>' + estab + '</estab>' +
      '<ptoEmi>' + pto + '</ptoEmi>' +
      '<secuencial>' + sec + '</secuencial>' +
      '<dirMatriz>' + dirE + '</dirMatriz>' +
      '</infoTributaria>' +
      '<infoFactura>' +
      '<fechaEmision>' + fechaEmision + '</fechaEmision>' +
      '<dirEstablecimiento>' + dirE + '</dirEstablecimiento>' +
      '<obligadoContabilidad>' + ((activeCli && activeCli.obligCont) ? 'SI' : 'NO') + '</obligadoContabilidad>' +
      '<tipoIdentificacionComprador>' + tipoId + '</tipoIdentificacionComprador>' +
      '<razonSocialComprador>' + razonC + '</razonSocialComprador>' +
      '<identificacionComprador>' + idComprador + '</identificacionComprador>' +
      '<totalSinImpuestos>' + r2(base15 + base0).toFixed(2) + '</totalSinImpuestos>' +
      '<totalDescuento>0.00</totalDescuento>' +
      '<totalConImpuestos>' + ((base15 > 0 || base0 === 0) ? ('<totalImpuesto><codigo>2</codigo><codigoPorcentaje>4</codigoPorcentaje><baseImponible>' + base15.toFixed(2) + '</baseImponible><valor>' + iva.toFixed(2) + '</valor></totalImpuesto>') : '') + (base0 > 0 ? ('<totalImpuesto><codigo>2</codigo><codigoPorcentaje>0</codigoPorcentaje><baseImponible>' + base0.toFixed(2) + '</baseImponible><valor>0.00</valor></totalImpuesto>') : '') + '</totalConImpuestos>' +
      '<propina>0.00</propina>' +
      '<importeTotal>' + total.toFixed(2) + '</importeTotal>' +
      '<moneda>DOLAR</moneda>' +
      '<pagos><pago><formaPago>' + (window.codFormaPagoSRI ? window.codFormaPagoSRI(venta.pago, venta.tipoDocPago) : '01') + '</formaPago><total>' + total.toFixed(2) + '</total></pago></pagos>' +
      '</infoFactura>' +
      '<detalles>' + detXml + '</detalles>' +
      infoAdic +
      '</factura>';
    return xml;
  };

  /* ---- Validaciones pre-emisión ---- */
  window.validarPreEmisionSRI = function (draft) {
    var errs = [];
    if (!activeCli) errs.push('No hay cliente activo del despacho.');
    var ruc = String((activeCli && activeCli.ident) || '').replace(/\D/g, '');
    if (ruc.length !== 13 && ruc.length !== 10) errs.push('RUC/cédula del emisor inválido.');
    if (!draft.fecha) errs.push('Fecha de emisión requerida.');
    if (!(+draft.total > 0)) errs.push('Total de la factura debe ser mayor a 0.');
    var lineas = draft.lineas || [];
    if (!lineas.length) errs.push('Debe agregar al menos una línea de producto.');
    lineas.forEach(function (l, i) {
      if (!(+l.cant > 0)) errs.push('Línea ' + (i + 1) + ': cantidad inválida.');
      if (!(+l.punit >= 0)) errs.push('Línea ' + (i + 1) + ': precio inválido.');
    });
    // Consumidor final
    var id = String(draft.cliIdent || draft.ident || '').replace(/\D/g, '');
    var esCF = /CONSUMIDOR/i.test(draft.tipoId || '') || id === '9999999999999' || !id;
    if (esCF && +draft.total > 50) {
      // Límite habitual orientativo; el ERP ya tiene banner por régimen
      errs.push('Consumidor final: verifique el límite de monto según régimen del emisor (banner normativo).');
    }
    if (cfg().fe.exigeFirma) {
      // Chequeo simple de P12 guardado en cliente
      var p12ok = activeCli && activeCli.contData && activeCli.contData.firmaP12 && activeCli.contData.firmaP12.ok;
      if (!p12ok) errs.push('Se exige firma P12 válida y no está configurada/validada.');
    }
    var sec = String(draft.num || '').replace(/\D/g, '');
    if (!sec) errs.push('Secuencial de comprobante no generado.');
    return errs;
  };

  /* ---- Cola SRI ---- */
  function getColaSRI() {
    if (!activeCli) return [];
    activeCli.contData = activeCli.contData || {};
    activeCli.contData.colaSRI = activeCli.contData.colaSRI || [];
    return activeCli.contData.colaSRI;
  }

  window.encolarEnvioSRI = function (ventaId, payload) {
    var cola = getColaSRI();
    cola.unshift({
      id: nId(cola),
      ventaId: ventaId,
      ts: new Date().toISOString(),
      intentos: 0,
      estado: 'PENDIENTE',
      payload: payload || null,
      ultimoError: null
    });
    cola.splice(200);
    sv();
    bit('Cola SRI', 'Encolado venta ' + ventaId);
    setTimeout(function () { window.procesarColaSRI(); }, 500);
  };

  /**
   * Procesa cola: intenta proveedor API o marca para envío manual.
   * En producción aquí iría firma XAdES + SOAP recepción SRI.
   */
  window.procesarColaSRI = async function () {
    if (!activeCli) return;
    var cola = getColaSRI();
    var pendientes = cola.filter(function (c) {
      return c.estado === 'PENDIENTE' || c.estado === 'ERROR';
    });
    if (!pendientes.length) return;

    for (var i = 0; i < pendientes.length; i++) {
      var item = pendientes[i];
      if (item.intentos >= cfg().fe.reintentosMax) {
        item.estado = 'FALLIDO';
        continue;
      }
      item.intentos++;
      item.ultimoIntento = new Date().toISOString();

      var venta = (activeCli.contData.ventas || activeCli.contData.facturas || [])
        .find(function (v) { return String(v.id) === String(item.ventaId); });
      if (!venta) {
        item.estado = 'FALLIDO';
        item.ultimoError = 'Venta no encontrada';
        continue;
      }

      try {
        var result = await window.enviarComprobanteFE(venta);
        if (result && result.ok) {
          item.estado = 'ENVIADO';
          venta.estadoFE = result.contingencia ? 'CONTINGENCIA' : 'ENVIADO_SRI';
          if (result.autorizacion) {
            venta.nroAuth = result.autorizacion;
            venta.estadoFE = 'AUTORIZADO';
            item.estado = 'AUTORIZADO';
          }
          if (result.clave) venta.claveAcceso = result.clave;
          bit('SRI envío OK', (venta.num || venta.id) + ' · ' + venta.estadoFE);
        } else {
          item.estado = 'ERROR';
          item.ultimoError = (result && result.error) || 'Sin respuesta';
          // Si es caída de red/SRI → contingencia
          if (result && result.contingencia) {
            venta.estadoFE = 'CONTINGENCIA';
            venta.tipoEmision = '2';
            // Regenerar clave con tipo emisión 2
            venta.claveAcceso = window.generarClaveAccesoSRI({
              fecha: venta.fecha,
              ruc: activeCli.ident,
              ambiente: venta.ambiente || cfg().fe.ambienteDefault,
              estab: venta.estab || '001',
              ptoEmi: venta.ptoEmi || '001',
              secuencial: venta.num || venta.secuencial,
              tipoEmision: '2'
            });
            venta.xml = window.generarXMLFactura(venta, activeCli, '2');
            item.estado = 'CONTINGENCIA';
            bit('SRI contingencia', venta.num || venta.id);
          }
        }
      } catch (err) {
        item.estado = 'ERROR';
        item.ultimoError = String(err && err.message || err);
        venta.estadoFE = 'CONTINGENCIA';
        venta.tipoEmision = '2';
      }
      sv();
    }
    try { if (typeof rVentas === 'function') rVentas(); } catch (e) {}
  };

  /**
   * Conector FE: proveedor API o simulación local.
   * Si hay proveedorApiUrl → POST JSON { xml, clave, ruc, ambiente }
   * Si no → modo local: genera clave/XML y deja ENVIADO_SRI simulado o CONTINGENCIA si offline.
   */
  window.enviarComprobanteFE = async function (venta) {
    var url = cfg().fe.proveedorApiUrl;
    var xml = venta.xml || window.generarXMLFactura(venta, activeCli, venta.tipoEmision || '1');
    venta.xml = xml;

    // Sin internet
    if (!navigator.onLine) {
      return { ok: false, contingencia: true, error: 'Sin conexión a internet' };
    }

    if (url) {
      try {
        var ctrl = new AbortController();
        var t = setTimeout(function () { ctrl.abort(); }, cfg().fe.timeoutMs);
        var res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cfg().fe.proveedorApiKey ? ('Bearer ' + cfg().fe.proveedorApiKey) : '',
            'X-Api-Key': cfg().fe.proveedorApiKey || ''
          },
          body: JSON.stringify({
            xml: xml,
            claveAcceso: venta.claveAcceso,
            ruc: activeCli.ident,
            ambiente: venta.ambiente || cfg().fe.ambienteDefault,
            secuencial: venta.num
          }),
          signal: ctrl.signal
        });
        clearTimeout(t);
        var data = {};
        try { data = await res.json(); } catch (e) {}
        if (!res.ok) {
          return {
            ok: false,
            contingencia: res.status >= 500 || res.status === 0,
            error: data.message || data.error || ('HTTP ' + res.status)
          };
        }
        return {
          ok: true,
          autorizacion: data.autorizacion || data.numeroAutorizacion || data.claveAcceso,
          clave: data.claveAcceso || venta.claveAcceso,
          contingencia: !!data.contingencia
        };
      } catch (e) {
        return { ok: false, contingencia: true, error: String(e.message || e) };
      }
    }

    // Modo local (sin proveedor): no transmite al SRI real; marca REGISTRADO listo para facturador externo
    // El usuario puede pegar clave del facturador SRI o conectar API después
    return {
      ok: true,
      clave: venta.claveAcceso,
      autorizacion: null,
      localOnly: true,
      mensaje: 'XML y clave generados localmente. Configure proveedor FE o use facturador autorizado para transmisión SRI.'
    };
  };

  window.reintentarColaSRI = function () {
    getColaSRI().forEach(function (c) {
      if (c.estado === 'ERROR' || c.estado === 'CONTINGENCIA' || c.estado === 'FALLIDO') {
        if (c.intentos < cfg().fe.reintentosMax + 3) {
          c.estado = 'PENDIENTE';
        }
      }
    });
    sv();
    window.procesarColaSRI();
    toast('Reintentando cola SRI…');
  };

  /* ========================================================================
   * PAQUETE 1 · CAPTURA BORRADOR DESDE FORMULARIO + MODAL PREVIEW
   * ======================================================================== */

  function leerLineasFactura() {
    var rows = [];
    var body = $('lineasBody');
    if (!body) return rows;
    body.querySelectorAll('tr').forEach(function (tr) {
      var inputs = tr.querySelectorAll('input, select');
      // Estructura típica: producto, cant, punit, iva, subtotal, total
      var prod = '', cant = 0, punit = 0, ivaPct = 15, sub = 0, tot = 0, cod = '';
      if (inputs.length >= 3) {
        // Intentar mapear por posición común del ERP
        var cells = tr.querySelectorAll('td');
        prod = (inputs[0] && inputs[0].value) || (cells[0] && cells[0].textContent) || '';
        cant = +(inputs[1] && inputs[1].value) || 0;
        punit = +(inputs[2] && inputs[2].value) || 0;
        var ivaEl = inputs[3];
        if (ivaEl) {
          if (ivaEl.tagName === 'SELECT') ivaPct = +ivaEl.value || 0;
          else ivaPct = +ivaEl.value || 15;
        }
        sub = r2(cant * punit);
        tot = r2(sub * (1 + (ivaPct > 0 ? ivaPct / 100 : 0)));
        rows.push({
          nom: prod, descripcion: prod, cod: cod || prod.slice(0, 10),
          cant: cant, punit: punit, ivaPct: ivaPct, iva: ivaPct,
          subtotal: sub, total: tot
        });
      }
    });
    // Fallback: totales del DOM
    return rows;
  }

  function leerDraftVentaDesdeForm() {
    var sub15 = r2(parseFloat(($('vSub15') || {}).textContent) || 0);
    var sub0 = r2(parseFloat(($('vSub0') || {}).textContent) || 0);
    var iva = r2(parseFloat(($('vIvaTot') || {}).textContent) || 0);
    var total = r2(parseFloat(($('vTotal') || {}).textContent) || 0);
    // Limpiar $ del textContent
    function numFromEl(id) {
      var el = $(id);
      if (!el) return 0;
      return r2(String(el.textContent || el.value || '').replace(/[^0-9.-]/g, ''));
    }
    sub15 = numFromEl('vSub15') || sub15;
    sub0 = numFromEl('vSub0') || sub0;
    iva = numFromEl('vIvaTot') || iva;
    total = numFromEl('vTotal') || total;

    var lineas = leerLineasFactura();
    if (!lineas.length && total > 0) {
      lineas = [{ nom: 'Venta', cant: 1, punit: r2(sub15 + sub0), ivaPct: iva > 0 ? 15 : 0, subtotal: r2(sub15 + sub0), total: total }];
    }

    var estab = (($('vEstab') || {}).value || '001');
    var num = (($('vNum') || {}).value || '').trim();
    var fecha = (($('vFecha') || {}).value || new Date().toISOString().slice(0, 10));
    var tipoId = (($('vTipoId') || {}).value || 'CEDULA');
    var ident = (($('vIdent') || {}).value || '').trim();
    var cliente = (($('vCliente') || {}).value || '').trim();
    var dir = (($('vDir') || {}).value || '').trim();
    var email = (($('vEmail') || {}).value || '').trim();
    var tel = (($('vTel') || {}).value || '').trim();
    var pago = (($('vPago') || {}).value || 'Efectivo');
    var claveManual = (($('vClaveAcceso') || {}).value || '').trim();
    var nroAuth = (($('vNroAuth') || {}).value || '').trim();

    var ptoEmi = '001';
    if (activeCli && activeCli.ptoEmi) ptoEmi = activeCli.ptoEmi;

    var draft = {
      fecha: fecha,
      estab: estab,
      ptoEmi: ptoEmi,
      num: num,
      secuencial: num,
      tipoId: tipoId,
      cliIdent: ident,
      ident: ident,
      cliente: cliente || (tipoId === 'CONSUMIDOR_FINAL' ? 'CONSUMIDOR FINAL' : ''),
      dir: dir,
      email: email,
      tel: tel,
      pago: pago,
      lineas: lineas,
      base15: sub15,
      base: sub15,
      base0: sub0,
      iva: iva,
      total: total,
      ambiente: (activeCli && activeCli.ambienteFE) || cfg().fe.ambienteDefault,
      tipoEmision: '1',
      claveAcceso: claveManual,
      nroAuth: nroAuth,
      estadoFE: 'BORRADOR',
      cajaId: cfg().impresora.cajaId
    };

    // Generar clave si no hay manual
    if (!draft.claveAcceso || draft.claveAcceso.length !== 49) {
      draft.claveAcceso = window.generarClaveAccesoSRI({
        fecha: draft.fecha,
        ruc: activeCli && activeCli.ident,
        ambiente: draft.ambiente,
        estab: draft.estab,
        ptoEmi: draft.ptoEmi,
        secuencial: String(draft.num || '1').replace(/\D/g, ''),
        tipoEmision: '1'
      });
    }
    draft.xml = window.generarXMLFactura(draft, activeCli, '1');
    return draft;
  }

  /** Inyecta modal de previsualización RIDE */
  window.mostrarPreviewFactura = function (draft) {
    var old = $('modalPreviewFactura');
    if (old) old.remove();

    var errs = window.validarPreEmisionSRI(draft);
    var warnHtml = errs.length
      ? '<div class="mb-3 p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs"><b>Validaciones:</b><ul class="mt-1 list-disc pl-4">' +
        errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>'
      : '';

    var lineasHtml = (draft.lineas || []).map(function (l) {
      return '<tr><td class="text-xs">' + esc(l.nom || l.descripcion) + '</td>' +
        '<td class="text-right">' + (+l.cant || 0) + '</td>' +
        '<td class="text-right">' + fM(l.punit) + '</td>' +
        '<td class="text-right">' + (+l.ivaPct || 0) + '%</td>' +
        '<td class="text-right">' + fM(l.subtotal) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin líneas</td></tr>';

    var emisorNom = (activeCli && activeCli.nombre) || '—';
    var emisorId = (activeCli && activeCli.ident) || '—';

    var html =
      '<div id="modalPreviewFactura" class="modal-bg" style="z-index:90">' +
      '<div class="modal-box" style="max-width:820px">' +
      '<div class="flex justify-between items-start mb-3">' +
      '<div><h3 class="text-lg font-extrabold text-navy-900"><i class="fas fa-file-invoice text-gold-500"></i> Previsualización RIDE</h3>' +
      '<p class="text-xs text-slate-500">Revise los datos antes de registrar. Aún no se ha guardado en el sistema.</p></div>' +
      '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPreviewFactura\').remove()"><i class="fas fa-times"></i></button></div>' +
      warnHtml +
      '<div class="invoice-sheet mb-3">' +
      '<div class="grid grid-cols-2 gap-2 text-xs mb-3">' +
      '<div><b>EMISOR</b><br>' + esc(emisorNom) + '<br>RUC: ' + esc(emisorId) + '<br>Estab: ' + esc(draft.estab) + '-' + esc(draft.ptoEmi) + '</div>' +
      '<div class="text-right"><b>FACTURA</b><br>N° ' + esc(draft.num) + '<br>Fecha: ' + esc(draft.fecha) + '<br>Ambiente: ' + (draft.ambiente === '1' ? 'Pruebas' : 'Producción') + '</div>' +
      '</div>' +
      '<div class="text-xs mb-2 p-2 bg-slate-50 rounded border"><b>RECEPTOR:</b> ' + esc(draft.cliente) +
      ' · ID: ' + esc(draft.cliIdent || '—') +
      (draft.dir ? ' · ' + esc(draft.dir) : '') + '</div>' +
      '<div class="tbl-wrap"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th class="text-right">Cant</th><th class="text-right">P.Unit</th><th class="text-right">IVA</th><th class="text-right">Subtotal</th></tr></thead><tbody>' +
      lineasHtml + '</tbody></table></div>' +
      '<div class="flex flex-wrap justify-end gap-4 mt-3 text-sm font-semibold">' +
      '<span>Base 15%: ' + fM(draft.base15) + '</span>' +
      '<span>Base 0%: ' + fM(draft.base0) + '</span>' +
      '<span>IVA: ' + fM(draft.iva) + '</span>' +
      '<span class="text-base text-navy-900">TOTAL: ' + fM(draft.total) + '</span></div>' +
      '<div class="mt-3 text-[11px] font-mono break-all text-slate-600"><b>Clave de acceso:</b> ' + esc(draft.claveAcceso) + '</div>' +
      '<div class="mt-1 text-[11px] text-slate-500">Forma de pago: ' + esc(draft.pago) + ' · Estado: <span class="badge b-w">BORRADOR</span></div>' +
      '</div>' +
      '<div class="flex flex-wrap gap-2 justify-end border-t pt-3">' +
      '<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalPreviewFactura\').remove()"><i class="fas fa-pen"></i> Editar</button>' +
      '<button type="button" class="btn btn-n" id="btnConfirmarVenta"><i class="fas fa-check"></i> Confirmar y registrar</button>' +
      '<button type="button" class="btn btn-g" id="btnConfirmarImprimir"><i class="fas fa-print"></i> Confirmar + imprimir</button>' +
      '</div>' +
      '<p class="text-[10px] text-slate-400 mt-2">La transmisión al SRI se encola automáticamente si hay proveedor FE configurado; si no, se genera XML/clave para facturador autorizado o contingencia.</p>' +
      '</div></div>';

    document.body.insertAdjacentHTML('beforeend', html);
    window._draftVentaPreview = draft;

    $('btnConfirmarVenta').onclick = function () {
      window.confirmarYRegistrarVenta(false);
    };
    $('btnConfirmarImprimir').onclick = function () {
      window.confirmarYRegistrarVenta(true);
    };
  };

  /**
   * Confirma borrador → registra en sistema + encola SRI + opcional impresión
   */
  window.confirmarYRegistrarVenta = function (conImpresion) {
    var draft = window._draftVentaPreview;
    if (!draft || !activeCli) return;
    var errs = window.validarPreEmisionSRI(draft);
    // Permitir continuar con advertencia de CF si el usuario insiste
    var bloqueantes = errs.filter(function (e) { return !/Consumidor final/i.test(e); });
    if (bloqueantes.length) {
      toast(bloqueantes[0], true);
      return;
    }

    draft.estadoFE = 'REGISTRADO';
    draft.id = nId(activeCli.contData.ventas || []);
    draft.ts = new Date().toISOString();
    draft.xml = window.generarXMLFactura(draft, activeCli, draft.tipoEmision || '1');

    activeCli.contData.ventas = activeCli.contData.ventas || [];
    // Evitar doble secuencial
    var exists = activeCli.contData.ventas.some(function (v) {
      return String(v.num) === String(draft.num) && String(v.fecha) === String(draft.fecha);
    });
    if (exists) {
      toast('Ya existe una venta con ese número en la fecha', true);
      return;
    }

    activeCli.contData.ventas.unshift(draft);

    // Asiento contable si existe helper
    try {
      if (typeof window.postAsiento === 'function') {
        window.postAsiento([
          { cuenta: draft.pago === 'Efectivo' ? 'Caja' : 'Cuentas por cobrar', debe: draft.total, haber: 0 },
          { cuenta: 'Ventas', debe: 0, haber: r2(draft.base15 + draft.base0) },
          { cuenta: 'IVA por pagar', debe: 0, haber: draft.iva }
        ], 'venta-' + draft.id, draft.fecha);
      }
    } catch (e) {}

    // Encolar SRI
    window.encolarEnvioSRI(draft.id, { clave: draft.claveAcceso });

    // Auditoría
    bit('Venta registrada', (draft.num || '') + ' · ' + fM(draft.total) + ' · ' + draft.estadoFE);
    sv();

    var modal = $('modalPreviewFactura');
    if (modal) modal.remove();
    window._draftVentaPreview = null;

    // Limpiar formulario básico
    try {
      if ($('lineasBody')) $('lineasBody').innerHTML = '';
      ['vSub15', 'vSub0', 'vIvaTot', 'vTotal'].forEach(function (id) {
        if ($(id)) $(id).textContent = '$0.00';
      });
      if ($('vClaveAcceso')) $('vClaveAcceso').value = draft.claveAcceso;
      if (typeof actualizarNumFact === 'function') actualizarNumFact();
      if (typeof rVentas === 'function') rVentas();
    } catch (e) {}

    toast('Venta ' + (draft.num || '') + ' registrada · ' + draft.estadoFE);

    if (conImpresion) {
      setTimeout(function () {
        window.imprimirTicketTermico(draft);
        window.imprimirRidePDF(draft);
      }, 200);
    } else if (cfg().impresora.autoImprimir) {
      setTimeout(function () { window.imprimirTicketTermico(draft); }, 200);
    }

    // Notificación paquete 3
    window.emitirNotificacionFE({ tipo: 'venta_registrada', venta: draft });
  };

  /**
   * Override de svVenta: en lugar de grabar directo, abre preview
   */
  var _svVentaOriginal = window.svVenta;
  window._svVentaOriginal = _svVentaOriginal;
  window.svVenta = function () {
    try {
      if (!activeCli) {
        toast('Seleccione un cliente del despacho', true);
        return;
      }
      // Bloqueo periodo cerrado
      if (typeof window.assertPeriodoEditable === 'function') {
        var f = ($('vFecha') && $('vFecha').value) || '';
        if (f && !window.assertPeriodoEditable(f, 'emitir venta')) return;
      }
      var draft = leerDraftVentaDesdeForm();
      window.mostrarPreviewFactura(draft);
    } catch (e) {
      console.error(e);
      toast('Error al preparar previsualización: ' + (e.message || e), true);
      // Fallback al original si falla
      if (typeof _svVentaOriginal === 'function') _svVentaOriginal.apply(this, arguments);
    }
  };

  /* ---- RIDE PDF ---- */
  window.imprimirRidePDF = function (venta) {
    try {
      var JsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
      if (!JsPDF) {
        toast('jsPDF no disponible', true);
        return;
      }
      var doc = new JsPDF({ unit: 'mm', format: 'a4' });
      var y = 15;
      doc.setFontSize(14);
      doc.text('FACTURA / RIDE', 105, y, { align: 'center' });
      y += 8;
      doc.setFontSize(10);
      doc.text(String((activeCli && activeCli.nombre) || ''), 20, y); y += 5;
      doc.text('RUC: ' + String((activeCli && activeCli.ident) || ''), 20, y); y += 5;
      doc.text('Factura N° ' + String(venta.num || '') + '  Fecha: ' + String(venta.fecha || ''), 20, y); y += 5;
      doc.text('Cliente: ' + String(venta.cliente || '') + '  ID: ' + String(venta.cliIdent || ''), 20, y); y += 5;
      doc.text('Estado FE: ' + String(venta.estadoFE || ''), 20, y); y += 8;
      doc.setFontSize(9);
      (venta.lineas || []).forEach(function (l) {
        doc.text(
          String(l.nom || '').slice(0, 40) + '  x' + (+l.cant || 0) + '  ' + fM(l.punit) + '  ' + fM(l.subtotal),
          20, y
        );
        y += 5;
        if (y > 270) { doc.addPage(); y = 15; }
      });
      y += 4;
      doc.setFontSize(11);
      doc.text('Subtotal: ' + fM(r2((+venta.base15 || 0) + (+venta.base0 || 0))), 20, y); y += 5;
      doc.text('IVA: ' + fM(venta.iva), 20, y); y += 5;
      doc.text('TOTAL: ' + fM(venta.total), 20, y); y += 8;
      doc.setFontSize(8);
      doc.text('Clave: ' + String(venta.claveAcceso || ''), 20, y, { maxWidth: 170 });
      doc.save('RIDE_' + (venta.num || venta.id || 'factura') + '.pdf');
      bit('PDF RIDE', venta.num || venta.id);
    } catch (e) {
      toast('Error PDF: ' + (e.message || e), true);
    }
  };

  /* ========================================================================
   * PAQUETE 2 · IMPRESIÓN TÉRMICA ZKP5808 (ESC/POS vía agente local)
   * ======================================================================== */

  window.probarAgenteImpresion = async function () {
    var url = cfg().impresora.agenteUrl.replace(/\/$/, '');
    try {
      var res = await fetch(url + '/impresoras', { method: 'GET' });
      var data = await res.json().catch(function () { return res; });
      toast('Agente respondió OK');
      console.log('Impresoras', data);
      return true;
    } catch (e) {
      toast('No se pudo contactar el agente en ' + url + '. Instale el plugin ESC-POS (Parzibyte u otro) en este PC.', true);
      return false;
    }
  };

  /**
   * Construye operaciones ESC/POS compatibles con plugin Parzibyte v3
   */
  window.construirTicketESCPOS = function (venta) {
    var ops = [];
    function t(nombre, args) { ops.push({ nombre: nombre, argumentos: args || [] }); }

    t('Iniciar', []);
    t('EstablecerAlineacion', [1]); // centro
    t('TextoSegunPaginaDeCodigos', [2, 1, String((activeCli && activeCli.nombre) || 'JAVTEFA').slice(0, 32) + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'RUC: ' + String((activeCli && activeCli.ident) || '') + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, '--------------------------------\n']);
    t('EstablecerAlineacion', [0]);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Factura: ' + String(venta.num || '') + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Fecha: ' + String(venta.fecha || '') + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Caja: ' + String(venta.cajaId || cfg().impresora.cajaId) + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Cliente: ' + String(venta.cliente || '').slice(0, 28) + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'ID: ' + String(venta.cliIdent || '') + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, '--------------------------------\n']);

    (venta.lineas || []).forEach(function (l) {
      var nom = String(l.nom || l.descripcion || 'Item').slice(0, 20);
      var cant = +l.cant || 0;
      var tot = r2(+l.subtotal || (+l.cant || 0) * (+l.punit || 0));
      t('TextoSegunPaginaDeCodigos', [2, 0, nom + '\n']);
      t('TextoSegunPaginaDeCodigos', [2, 0, '  ' + cant + ' x ' + (+l.punit || 0).toFixed(2) + '  ' + tot.toFixed(2) + '\n']);
    });

    t('TextoSegunPaginaDeCodigos', [2, 0, '--------------------------------\n']);
    t('TextoSegunPaginaDeCodigos', [2, 1, 'TOTAL: ' + (+venta.total || 0).toFixed(2) + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Pago: ' + String(venta.pago || '') + '\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'IVA: ' + (+venta.iva || 0).toFixed(2) + '\n']);
    if (venta.estadoFE === 'CONTINGENCIA' || venta.tipoEmision === '2') {
      t('TextoSegunPaginaDeCodigos', [2, 1, '*** CONTINGENCIA SRI ***\n']);
      t('TextoSegunPaginaDeCodigos', [2, 0, 'Comprobante en proceso de autorizacion\n']);
    }
    t('TextoSegunPaginaDeCodigos', [2, 0, 'Estado: ' + String(venta.estadoFE || '') + '\n']);
    var clave = String(venta.claveAcceso || '');
    if (clave) {
      t('TextoSegunPaginaDeCodigos', [2, 0, 'Clave:\n' + clave + '\n']);
      try {
        t('ImprimirCodigoQr', [clave, 160, 2, 0]); // si el plugin lo soporta
      } catch (e) {}
    }
    t('TextoSegunPaginaDeCodigos', [2, 0, '\nGracias por su compra\n']);
    t('TextoSegunPaginaDeCodigos', [2, 0, 'JAVTEFA ERP v10.2\n\n\n']);
    t('Corte', [1]);
    if (cfg().impresora.abrirCajon && /efectivo/i.test(String(venta.pago || ''))) {
      t('AbrirCajon', []);
    }
    return ops;
  };

  window.imprimirTicketTermico = async function (venta) {
    if (!venta) return;
    var url = cfg().impresora.agenteUrl.replace(/\/$/, '') + '/imprimir';
    var body = {
      serial: '',
      nombreImpresora: cfg().impresora.nombreImpresora || 'ZKP5808',
      operaciones: window.construirTicketESCPOS(venta)
    };
    try {
      var res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      bit('Impresión térmica', venta.num || venta.id);
      toast('Ticket enviado a ' + cfg().impresora.nombreImpresora);
      // Log impresión
      if (activeCli) {
        activeCli.contData.logImpresion = activeCli.contData.logImpresion || [];
        activeCli.contData.logImpresion.unshift({
          ts: new Date().toISOString(),
          ventaId: venta.id,
          num: venta.num,
          caja: cfg().impresora.cajaId,
          impresora: cfg().impresora.nombreImpresora
        });
        activeCli.contData.logImpresion = activeCli.contData.logImpresion.slice(0, 100);
        sv();
      }
      return true;
    } catch (e) {
      console.warn('Impresión térmica falló', e);
      toast('No se pudo imprimir en térmica. Verifique el agente en ' + cfg().impresora.agenteUrl + '. Se abrirá impresión del navegador.', true);
      // Fallback: ventana de ticket HTML
      window.imprimirTicketHTMLFallback(venta);
      return false;
    }
  };

  window.imprimirTicketHTMLFallback = function (venta, formato) {
    // formato: '58' (ZKP5808) o 'a4'. Por defecto 58 mm.
    formato = (formato || '58').toLowerCase();
    var is58 = formato === '58' || formato === '58mm' || formato === 'zkp5808';
    var w = window.open('', '_blank', is58 ? 'width=340,height=640' : 'width=900,height=700');
    if (!w) { toast('Permita ventanas emergentes para imprimir', true); return; }
    var rows = (venta.lineas || []).map(function (l) {
      return '<div style="display:flex;justify-content:space-between;gap:6px"><span>' + esc(l.nom || l.descripcion || 'Item') + '</span><span>' + fM(l.subtotal || l.total) + '</span></div>' +
        '<div style="font-size:10px;color:#444">' + (+l.cant || 0) + ' x ' + fM(l.punit || l.precio) + '</div>';
    }).join('');
    var css58 = 'body{font-family:monospace;font-size:12px;width:260px;max-width:58mm;margin:6px auto}h1{font-size:14px;text-align:center;margin:4px 0}@media print{body{width:58mm}}';
    var cssA4 = 'body{font-family:Arial,sans-serif;font-size:13px;max-width:800px;margin:24px auto;padding:12px}h1{font-size:18px;text-align:center}@media print{@page{size:A4;margin:12mm}}';
    w.document.write(
      '<html><head><title>Ticket ' + (is58 ? '58mm' : 'A4') + '</title><style>' + (is58 ? css58 : cssA4) + '</style></head><body>' +
      '<h1>' + esc((activeCli && activeCli.nombre) || '') + '</h1>' +
      '<div style="text-align:center">RUC ' + esc((activeCli && activeCli.ident) || '') + '</div>' +
      '<hr><div>Factura: ' + esc(venta.num) + '</div>' +
      '<div>Fecha: ' + esc(venta.fecha) + '</div>' +
      '<div>Cliente: ' + esc(venta.cliente) + '</div><hr>' + rows +
      '<hr><div style="display:flex;justify-content:space-between;font-weight:bold"><span>TOTAL</span><span>' + fM(venta.total) + '</span></div>' +
      '<div style="font-size:9px;word-break:break-all;margin-top:8px">' + esc(venta.claveAcceso || '') + '</div>' +
      '<div style="text-align:center;margin-top:12px">' + esc(venta.estadoFE || '') + '</div>' +
      '<div style="margin-top:16px;text-align:center;font-size:11px">' +
      '<button onclick="window.print()" style="padding:6px 12px;margin:4px">Imprimir</button> ' +
      (is58 ? '<button onclick="window.opener&&window.opener.imprimirTicketHTMLFallback&&window.opener.imprimirTicketHTMLFallback(window.__venta,\'a4\');window.close()" style="padding:6px 12px;margin:4px">Ver A4</button>' : '') +
      '</div>' +
      '<script>window.__venta=' + JSON.stringify({num:venta.num,fecha:venta.fecha,cliente:venta.cliente,total:venta.total,claveAcceso:venta.claveAcceso,estadoFE:venta.estadoFE,lineas:venta.lineas||[]}).replace(/</g,'\\u003c') + ';setTimeout(function(){try{window.focus();window.print()}catch(e){}},400);<\/script></body></html>');
    w.document.close();
  };
})();
