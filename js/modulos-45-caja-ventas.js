/* js/modulos-45-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 29341-29611 ==== */
/* Continuación paquetes impresión + API (reparado v10.2.1) */
(function(){
  'use strict';
  var toast = function(m,er){ if(typeof window.toast==='function') return window.toast(m,er); try{console.log(m)}catch(e){} };
  var fM = function(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); };
  function cfg(){ var c = window.JAVTEFA_V98 || {}; c.fe = c.fe || {}; c.impresora = c.impresora || {}; return c; }
  /* jv-ayudantes */
  var $ = function(id){ return document.getElementById(id); };
  var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return '&#' + c.charCodeAt(0) + ';'; }); };
  function getColaSRI(){ return (typeof window.getColaSRI === 'function' && window.getColaSRI()) || []; }
  function saveCfg(){ if (typeof window.saveCfg === 'function') return window.saveCfg(); console.warn('saveCfg no disponible: la configuración FE no se guardó'); }

  window.reimprimirVenta = function (ventaId) {
    if (!window.activeCli) return;
    var v = (activeCli.contData.ventas || []).find(function (x) { return String(x.id) === String(ventaId); });
    if (!v) { toast('Venta no encontrada', true); return; }
    if (typeof window.imprimirTicketTermico === 'function') {
      window.imprimirTicketTermico(v);
    } else if (typeof window.imprimirTicketHTMLFallback === 'function') {
      window.imprimirTicketHTMLFallback(v);
    } else {
      toast('Módulo de impresión no disponible', true);
    }
  };

  /* ========================================================================
   * PAQUETE 3 · API schema, ATS, notificaciones, plantillas, pack
   * ======================================================================== */

  window.JAVTEFA_API_SCHEMA = {
    version: '9.8',
    endpoints: {
      'GET /clientes': 'Lista clientes del despacho',
      'GET /clientes/:id': 'Detalle + contData resumen',
      'GET /clientes/:id/ventas': 'Ventas del periodo',
      'POST /clientes/:id/ventas': 'Crear venta (mismo flujo preview)',
      'POST /clientes/:id/ventas/:vid/sri': 'Forzar envío SRI',
      'GET /clientes/:id/compras': 'Compras/gastos',
      'GET /clientes/:id/productos': 'Inventario',
      'GET /clientes/:id/cola-sri': 'Cola de transmisión',
      'POST /sync': 'Push/pull contData cifrado'
    }
  };

  window.emitirNotificacionFE = function (evt) {
    try {
      activeCli.contData.notificaciones = activeCli.contData.notificaciones || [];
      activeCli.contData.notificaciones.unshift({
        ts: new Date().toISOString(),
        tipo: evt.tipo,
        detalle: evt.venta ? (evt.venta.num + ' ' + fM(evt.venta.total)) : (evt.msg || '')
      });
      activeCli.contData.notificaciones = activeCli.contData.notificaciones.slice(0, 50);
      // Webhook opcional
      var wh = cfg().sync && cfg().sync.webhookUrl;
      if (wh && navigator.onLine) {
        fetch(wh, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'javtefa', version: '9.8', event: evt })
        }).catch(function () {});
      }
    } catch (e) {}
  };

  window.exportarATS_CSV = function (mes, anio) {
    if (!activeCli) { toast('Seleccione cliente', true); return; }
    mes = +mes || (new Date().getMonth() + 1);
    anio = +anio || new Date().getFullYear();
    var ventas = (activeCli.contData.ventas || []).filter(function (v) {
      var f = String(v.fecha || '');
      return f.slice(0, 4) == String(anio) && +f.slice(5, 7) === mes;
    });
    var compras = (activeCli.contData.compras || []).filter(function (g) {
      var cls = g.clasificacion || (g.gastoPersonal === true || /personal/i.test(g.tipoGasto || '') ? 'PERSONAL' : 'NEGOCIO');
      if (cls === 'PERSONAL') return false;
      var f = String(g.fecha || '');
      return f.slice(0, 4) == String(anio) && +f.slice(5, 7) === mes;
    });
    var rows = [['tipo', 'fecha', 'serie', 'secuencial', 'id_contraparte', 'base', 'iva', 'total', 'clave', 'estado_fe']];
    ventas.forEach(function (v) {
      rows.push(['VENTA', v.fecha, (v.estab || '') + '-' + (v.ptoEmi || ''), v.num, v.cliIdent, v.base15 || v.base, v.iva, v.total, v.claveAcceso, v.estadoFE]);
    });
    compras.forEach(function (g) {
      rows.push(['COMPRA', g.fecha, '', g.num, g.provIdent, g.base, g.iva, g.total, g.claveAcceso || g.clave || '', g.clasificacion || '']);
    });
    var csv = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'ATS_' + (activeCli.ident || 'cli') + '_' + anio + '-' + String(mes).padStart(2, '0') + '.csv';
    a.click();
    toast('ATS/CSV exportado');
  };

  // Pack cliente enriquecido
  var _exportPack = window.exportarPackCliente;
  window.exportarPackCliente = function () {
    if (typeof _exportPack === 'function') _exportPack.apply(this, arguments);
    try {
      if (!activeCli) return;
      var mes = new Date().getMonth() + 1, anio = new Date().getFullYear();
      // Adjuntar XML autorizados del mes en un zip lógico (JSON)
      var ventasMes = (activeCli.contData.ventas || []).filter(function (v) {
        var f = String(v.fecha || '');
        return f.slice(0, 4) == String(anio) && +f.slice(5, 7) === mes && v.xml;
      });
      var extra = {
        version: '9.8',
        xmlsMes: ventasMes.map(function (v) {
          return { num: v.num, clave: v.claveAcceso, estado: v.estadoFE, xml: v.xml };
        }),
        colaSRI: getColaSRI().slice(0, 50),
        atsResumen: { ventas: ventasMes.length }
      };
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(extra, null, 2)], { type: 'application/json' }));
      a.download = 'pack_fe_' + (activeCli.ident || '') + '_' + anio + '-' + mes + '.json';
      a.click();
    } catch (e) {}
  };

  /* ========================================================================
   * UI · PANEL DE CONFIGURACIÓN FE + IMPRESORA + COLA
   * ======================================================================== */

  window.injectPanelIntegracionesFE = function () {
    if (document.getElementById('panelIntegracionesV98')) return;
    var sec = $('sec-cFact');
    if (!sec || $('panelIntegracionesV98')) return;

    var panel = document.createElement('div');
    panel.id = 'panelIntegracionesV98';
    panel.className = 'panel border-l-4 border-l-gold-500 mb-3';
    panel.innerHTML =
      '<div class="flex flex-wrap justify-between gap-2 mb-2">' +
      '<h3 class="font-semibold text-navy-800"><i class="fas fa-plug text-gold-500"></i> Integraciones v9.8 · SRI · Impresión · Cola</h3>' +
      '<div class="flex flex-wrap gap-2">' +
      '<button type="button" class="btn btn-o btn-sm" onclick="procesarColaSRI()"><i class="fas fa-sync"></i> Procesar cola SRI</button>' +
      '<button type="button" class="btn btn-o btn-sm" onclick="reintentarColaSRI()"><i class="fas fa-redo"></i> Reintentar errores</button>' +
      '<button type="button" class="btn btn-o btn-sm" onclick="probarAgenteImpresion()"><i class="fas fa-print"></i> Probar agente térmica</button>' +
      '</div></div>' +
      '<div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">' +
      '<div><label class="lbl">URL API proveedor FE</label>' +
      '<input id="cfgFeUrl" class="inp text-xs" placeholder="https://api.proveedor.ec/emitir" value="' + esc(cfg().fe.proveedorApiUrl) + '"></div>' +
      '<div><label class="lbl">API Key proveedor</label>' +
      '<input id="cfgFeKey" class="inp text-xs" type="password" placeholder="Bearer / X-Api-Key" value="' + esc(cfg().fe.proveedorApiKey) + '"></div>' +
      '<div><label class="lbl">RUC proveedor FE (info adicional)</label>' +
      '<input id="cfgFeRuc" class="inp text-xs" value="' + esc(cfg().fe.proveedorRuc) + '"></div>' +
      '<div><label class="lbl">Agente impresión (URL)</label>' +
      '<input id="cfgPrUrl" class="inp text-xs" value="' + esc(cfg().impresora.agenteUrl) + '"></div>' +
      '<div><label class="lbl">Nombre impresora (ZKP5808)</label>' +
      '<input id="cfgPrName" class="inp text-xs" value="' + esc(cfg().impresora.nombreImpresora) + '"></div>' +
      '<div><label class="lbl">ID Caja</label>' +
      '<input id="cfgCaja" class="inp text-xs" value="' + esc(cfg().impresora.cajaId) + '"></div>' +
      '<div class="flex items-center gap-3 md:col-span-2">' +
      '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="cfgAutoPrint" ' + (cfg().impresora.autoImprimir ? 'checked' : '') + '> Auto-imprimir ticket al confirmar</label>' +
      '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="cfgCajon" ' + (cfg().impresora.abrirCajon ? 'checked' : '') + '> Abrir cajón (efectivo)</label>' +
      '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="cfgExigeP12" ' + (cfg().fe.exigeFirma ? 'checked' : '') + '> Exigir P12 para emitir</label>' +
      '</div>' +
      '<div class="flex items-end"><button type="button" class="btn btn-g btn-sm" onclick="guardarCfgV98()"><i class="fas fa-save"></i> Guardar configuración</button></div>' +
      '</div>' +
      '<div id="colaSRIStatus" class="mt-3 text-xs text-slate-600"></div>';

    // Insertar al inicio del módulo facturación (después del aviso)
    var firstPanel = sec.querySelector('.panel');
    if (firstPanel) sec.insertBefore(panel, firstPanel);
    else sec.appendChild(panel);

    window.actualizarEstadoColaSRI();
  };

  window.guardarCfgV98 = function () {
    cfg().fe.proveedorApiUrl = ($('cfgFeUrl') || {}).value || '';
    cfg().fe.proveedorApiKey = ($('cfgFeKey') || {}).value || '';
    cfg().fe.proveedorRuc = ($('cfgFeRuc') || {}).value || '';
    cfg().fe.exigeFirma = !!($('cfgExigeP12') || {}).checked;
    cfg().impresora.agenteUrl = ($('cfgPrUrl') || {}).value || 'http://localhost:8000';
    cfg().impresora.nombreImpresora = ($('cfgPrName') || {}).value || 'ZKP5808';
    cfg().impresora.cajaId = ($('cfgCaja') || {}).value || 'CAJA-01';
    cfg().impresora.autoImprimir = !!($('cfgAutoPrint') || {}).checked;
    cfg().impresora.abrirCajon = !!($('cfgCajon') || {}).checked;
    saveCfg();
    toast('Configuración v9.8 guardada en este equipo');
    bit('Config FE/Impresión', cfg().impresora.nombreImpresora);
  };

  window.actualizarEstadoColaSRI = function () {
    var el = $('colaSRIStatus');
    if (!el || !activeCli) return;
    var cola = getColaSRI();
    var p = cola.filter(function (c) { return c.estado === 'PENDIENTE'; }).length;
    var e = cola.filter(function (c) { return c.estado === 'ERROR' || c.estado === 'CONTINGENCIA'; }).length;
    var ok = cola.filter(function (c) { return c.estado === 'AUTORIZADO' || c.estado === 'ENVIADO'; }).length;
    el.innerHTML =
      '<b>Cola SRI:</b> ' + cola.length + ' ítems · ' +
      '<span class="text-amber-700">' + p + ' pendientes</span> · ' +
      '<span class="text-red-600">' + e + ' error/contingencia</span> · ' +
      '<span class="text-emerald-700">' + ok + ' enviados/autorizados</span>' +
      (cfg().fe.proveedorApiUrl
        ? ' · API: <code class="text-[10px]">' + esc(cfg().fe.proveedorApiUrl) + '</code>'
        : ' · <span class="text-slate-500">Sin API proveedor (modo local: XML+clave)</span>');
  };

  /* ---- Enriquecer tabla de ventas con acciones v9.8 ---- */
  var _rVentas = window.rVentas;
  window.rVentas = function () {
    if (typeof _rVentas === 'function') _rVentas.apply(this, arguments);
    setTimeout(function () {
      try {
        var tb = $('ventasTabla');
        if (!tb || !activeCli) return;
        // Añadir botones reimprimir / PDF / reenviar SRI si no existen
        tb.querySelectorAll('tr').forEach(function (tr, idx) {
          if (tr.querySelector('.v98-actions')) return;
          var ventas = activeCli.contData.ventas || [];
          // Identificar por ID de la fila; sin ID no se agregan botones
          var m = /(?:verFactura|delVenta|emitirNotaCredito)\(\s*(?:'|&#39;|&quot;)?([^)'"&,\s]+)/.exec(tr.innerHTML);
          var v = m && ventas.find(function (x) { return String(x.id) === m[1]; });
          if (!v) return;
          var td = tr.lastElementChild;
          if (!td) return;
          var span = document.createElement('span');
          span.className = 'v98-actions inline-flex gap-1 ml-1';
          span.innerHTML =
            '<button type="button" class="btn btn-o btn-sm" title="Reimprimir ticket" onclick="reimprimirVenta(\'' + v.id + '\')"><i class="fas fa-print"></i></button>' +
            '<button type="button" class="btn btn-o btn-sm" title="PDF RIDE" onclick="(function(){var x=(activeCli.contData.ventas||[]).find(function(z){return String(z.id)===\'' + v.id + '\'});if(x)imprimirRidePDF(x);})()"><i class="fas fa-file-pdf text-red-500"></i></button>' +
            '<button type="button" class="btn btn-o btn-sm" title="Reenviar SRI" onclick="(function(){encolarEnvioSRI((activeCli.contData.ventas.find(function(z){return String(z.id)===\'' + v.id + '\'})||{}).id);toast(\'Reencolado SRI\');})()"><i class="fas fa-cloud-upload-alt"></i></button>';
          td.appendChild(span);
          // Badge estado FE
          if (v.estadoFE) {
            var b = document.createElement('span');
            var cls = 'b-i';
            if (v.estadoFE === 'AUTORIZADO') cls = 'b-ok';
            else if (v.estadoFE === 'CONTINGENCIA' || v.estadoFE === 'RECHAZADO') cls = 'b-e';
            else if (v.estadoFE === 'REGISTRADO' || v.estadoFE === 'ENVIADO_SRI') cls = 'b-w';
            b.className = 'badge ' + cls + ' ml-1';
            b.textContent = v.estadoFE;
            td.insertBefore(b, span);
          }
        });
        window.actualizarEstadoColaSRI();
      } catch (e) {}
    }, 80);
  };

  /* ---- Hook navegación a facturación ---- */
  var _navCli = window.navCli;
  window.navCli = function (e, s) {
    var r = typeof _navCli === 'function' ? _navCli.apply(this, arguments) : undefined;
    setTimeout(function () {
      if (s === 'cFact') {
        window.injectPanelIntegracionesFE();
        window.actualizarEstadoColaSRI();
      }
    }, 100);
    return r;
  };

  /* ---- Procesar cola periódicamente ---- */
  setInterval(function () {
    try {
      if (activeCli && navigator.onLine) window.procesarColaSRI();
    } catch (e) {}
  }, Math.max(30000, cfg().fe.reintentoCadaMs || 60000));

  /* ---- Banner versión en facturación ---- */
  setTimeout(function () {
    try {
      if ($('sec-cFact') && activeCli) window.injectPanelIntegracionesFE();
    } catch (e) {}
  }, 800);

  console.log('JAVTEFA ERP v10.2 · Paquetes 1+2+3 cargados · Preview FE · Cola SRI · ZKP5808 · ATS/Pack');
})();

