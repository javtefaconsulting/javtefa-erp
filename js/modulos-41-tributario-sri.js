/* js/modulos-41-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 28295-28576 ==== */
/* ============================================================================
 * JAVTEFA v9.8.1 FIX — Previsualización real usando lineasFact + calcTotLineas
 * ============================================================================ */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
var fM = function(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); };
var toast = function(m,er){ if(typeof window.toast==='function') return window.toast(m,er); console.log(m); };

/** Construye borrador desde el formulario REAL del ERP (lineasFact) */
window.construirDraftVentaV98 = function(){
  if(!window.activeCli){ toast('Seleccione un cliente del despacho', true); return null; }
  if(typeof ensure==='function') ensure(activeCli);

  var fecha = ($('vFecha')||{}).value;
  var tipoId = ($('vTipoId')||{}).value || 'CEDULA';
  var ident = (($('vIdent')||{}).value||'').trim();
  var cliente = (($('vCliente')||{}).value||'').trim();
  var dir = (($('vDir')||{}).value||'');
  var email = (($('vEmail')||{}).value||'');
  var tel = (($('vTel')||{}).value||'');
  var pago = ($('vPago')||{}).value || 'Efectivo';
  var estab = ($('vEstab')||{}).value || '001';
  var ptoEmi = (($('vPtoEmi')||{}).value || '001').toString().padStart(3,'0');

  if(!fecha){ toast('Ingrese fecha', true); return null; }
  if(typeof valVIdent==='function' && !valVIdent()){ toast('Corrija identificación', true); return null; }
  if(!cliente){ toast('Ingrese cliente', true); return null; }

  var lf = (typeof lineasFact!=='undefined' && Array.isArray(lineasFact)) ? lineasFact : [];
  if(!lf.length || lf.every(function(l){ return !l.prodId && !l.nom; })){
    toast('Agregue productos a la factura', true); return null;
  }

  var tot = (typeof calcTotLineas==='function') ? calcTotLineas() : { base:0, base0:0, iva:0, total:0 };
  if(!(+tot.total > 0)){ toast('Total inválido', true); return null; }

  // Validaciones ligeras (las pesadas se revalidan al confirmar)
  if(tipoId !== 'CONSUMIDOR_FINAL'){
    if(!ident || ident.length < 10){ toast('Identificación del cliente obligatoria', true); return null; }
  }

  var _k = estab + '-' + ptoEmi;
  var _m = (activeCli.contData.secMap = activeCli.contData.secMap || {});
  var sec = _m[_k] || (_k === '001-001' ? (activeCli.contData.secFact || 1) : 1);
  var num = _k + '-' + String(sec).padStart(9, '0');

  var lineasCopy = JSON.parse(JSON.stringify(lf.filter(function(l){ return l.cant > 0 && (l.prodId || l.nom); })));
  lineasCopy = lineasCopy.map(function(l){
    return {
      prodId: l.prodId,
      nom: l.nom || l.descripcion || 'Producto',
      descripcion: l.nom || '',
      cod: l.cod || '',
      cant: +l.cant || 0,
      punit: +l.precio || +l.punit || 0,
      precio: +l.precio || 0,
      ivaPct: l.iva ? 15 : 0,
      iva: !!l.iva,
      subtotal: +l.sub || r2((+l.cant||0)*(+l.precio||0)),
      total: +l.tot || 0
    };
  });

  var ambiente = (activeCli.ambienteFE != null ? String(activeCli.ambienteFE) : null)
    || (activeCli.contData && activeCli.contData.firmaP12 && activeCli.contData.firmaP12.ambiente)
    || ((window.JAVTEFA_V98 && JAVTEFA_V98.fe && JAVTEFA_V98.fe.ambienteDefault) || '2');

  var claveManual = (($('vClaveAcceso')||{}).value||'').trim();
  var clave = claveManual;
  if(!clave || clave.length !== 49){
    if(typeof window.generarClaveAccesoSRI === 'function'){
      clave = window.generarClaveAccesoSRI({
        fecha: fecha,
        ruc: activeCli.ident,
        ambiente: ambiente,
        estab: estab,
        ptoEmi: ptoEmi,
        secuencial: String(sec),
        tipoEmision: '1'
      });
    }
  }

  var draft = {
    fecha: fecha,
    estab: estab,
    ptoEmi: ptoEmi,
    num: num,
    secuencial: String(sec).padStart(9,'0'),
    _secNum: sec,
    _secKey: _k,
    tipoId: tipoId,
    cliIdent: ident,
    ident: ident,
    cliente: cliente,
    dir: dir,
    email: email,
    tel: tel,
    pago: pago,
    lineas: lineasCopy,
    base15: r2(+tot.base || +tot.s15 || 0),
    base: r2(+tot.base || 0),
    base0: r2(+tot.base0 || 0),
    iva: r2(+tot.iva || 0),
    total: r2(+tot.total || 0),
    ambiente: ambiente,
    tipoEmision: '1',
    claveAcceso: clave,
    nroAuth: (($('vNroAuth')||{}).value||'').trim(),
    estadoFE: 'BORRADOR',
    cajaId: (window.JAVTEFA_V98 && JAVTEFA_V98.impresora && JAVTEFA_V98.impresora.cajaId) || 'CAJA-01'
  };

  if(typeof window.generarXMLFactura === 'function'){
    draft.xml = window.generarXMLFactura(draft, activeCli, '1');
  }
  return draft;
};

window.previsualizarVentaV98 = function(){
  try{
    var draft = window.construirDraftVentaV98();
    if(!draft) return;
    if(typeof window.mostrarPreviewFactura === 'function'){
      window.mostrarPreviewFactura(draft);
    } else {
      // Fallback modal mínimo si el módulo no cargó
      window._mostrarPreviewMinimo(draft);
    }
  }catch(e){
    console.error(e);
    toast('Error en previsualización: '+(e.message||e), true);
  }
};

window._mostrarPreviewMinimo = function(draft){
  var old = $('modalPreviewFactura'); if(old) old.remove();
  var lineasHtml = (draft.lineas||[]).map(function(l){
    return '<tr><td>'+esc(l.nom)+'</td><td class="text-right">'+l.cant+'</td><td class="text-right">'+fM(l.punit)+'</td><td class="text-right">'+fM(l.subtotal)+'</td></tr>';
  }).join('');
  var html = '<div id="modalPreviewFactura" class="modal-bg" style="z-index:95">'
    +'<div class="modal-box" style="max-width:800px">'
    +'<h3 class="font-bold text-lg mb-2"><i class="fas fa-file-invoice text-gold-500"></i> Previsualización de factura</h3>'
    +'<p class="text-xs text-slate-500 mb-2">Revise antes de registrar. Aún no se ha guardado.</p>'
    +'<div class="invoice-sheet text-sm">'
    +'<div class="grid grid-cols-2 gap-2 mb-2"><div><b>Emisor:</b> '+esc(activeCli&&activeCli.nombre)+'<br>RUC '+esc(activeCli&&activeCli.ident)+'</div>'
    +'<div class="text-right"><b>N° '+esc(draft.num)+'</b><br>'+esc(draft.fecha)+'</div></div>'
    +'<div class="mb-2"><b>Cliente:</b> '+esc(draft.cliente)+' · '+esc(draft.cliIdent)+'</div>'
    +'<table class="tbl text-xs"><thead><tr><th>Detalle</th><th class="text-right">Cant</th><th class="text-right">P.Unit</th><th class="text-right">Subtotal</th></tr></thead><tbody>'
    +lineasHtml+'</tbody></table>'
    +'<div class="flex justify-end gap-3 mt-2 font-semibold"><span>Base: '+fM(r2(draft.base15+draft.base0))+'</span><span>IVA: '+fM(draft.iva)+'</span><span>TOTAL: '+fM(draft.total)+'</span></div>'
    +'<div class="text-[10px] font-mono mt-2 break-all">Clave: '+esc(draft.claveAcceso||'')+'</div></div>'
    +'<div class="flex flex-wrap gap-2 justify-end mt-4 border-t pt-3">'
    +'<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalPreviewFactura\').remove()">Editar</button>'
    +'<button type="button" class="btn btn-n" onclick="confirmarVentaDesdePreview(false)">Confirmar y registrar</button>'
    +'<button type="button" class="btn btn-g" onclick="confirmarVentaDesdePreview(true)">Confirmar + imprimir</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
  window._draftVentaPreview = draft;
};

/** Confirmar: usa el flujo original de guardado del ERP */
window.confirmarVentaDesdePreview = function(conImpresion){
  var draft = window._draftVentaPreview;
  if(!draft){ toast('No hay borrador', true); return; }

  // Revalidaciones de negocio del ERP original
  if(typeof validarConsumidorFinal==='function'){
    var vcf = validarConsumidorFinal(draft.total);
    if(!vcf.ok){ toast(vcf.msg, true); return; }
  }
  if(draft.total > 500 && draft.pago === 'Efectivo'){
    if(!confirm('Total > $500 en efectivo. ¿Confirma?')) return;
  }
  if(activeCli && activeCli.contData && activeCli.contData.requiereFirma && typeof validarFirmaSRI==='function'){
    var valF = validarFirmaSRI(true);
    if(!valF.ok){ toast('Firma SRI no válida: '+valF.msg, true); return; }
  }

  // Cerrar modal y dejar que el ERP original registre
  var modal = $('modalPreviewFactura'); if(modal) modal.remove();
  window._draftVentaPreview = null;
  window._v98PendingPrint = !!conImpresion;
  window._v98SkipPreview = true; // una sola vez

  // Prefill clave en formulario
  if($('vClaveAcceso') && draft.claveAcceso) $('vClaveAcceso').value = draft.claveAcceso;

  // Llamar implementación original (guardada)
  if(typeof window._svVentaOriginal === 'function'){
    window._svVentaOriginal();
  } else if(typeof window._svVentaCore === 'function'){
    window._svVentaCore();
  } else {
    // Último recurso: invocar la función nativa desactivando preview
    window._v98SkipPreview = true;
    // Buscar en el prototipo no aplica; ejecutar lógica mínima de registro no es ideal
    toast('Registrando…', false);
    try {
      // Forzar llamada al primer svVenta del scope global si quedó referenciado
      if(window.__svVentaNative) window.__svVentaNative();
    } catch(e){ toast('No se pudo completar el registro automático', true); console.error(e); }
  }

  if(conImpresion){
    setTimeout(function(){
      try{
        var list = (activeCli && activeCli.contData && activeCli.contData.ventas) || [];
        var last = list[0] || list[list.length-1];
        if(last && typeof window.imprimirTicketTermico==='function') window.imprimirTicketTermico(last);
        if(last && typeof window.imprimirRidePDF==='function') window.imprimirRidePDF(last);
      }catch(e){}
    }, 400);
  }
};

// Guardar referencia al svVenta "real" del ERP (antes de nuestros overrides de preview)
// Cadena de overrides: queremos el que realmente graba (el original function svVenta)
// Capturar la función que realmente graba (antes del interceptor de preview)
if(!window._svVentaCore){
  if(typeof window._svVentaOriginal === 'function'){
    window._svVentaCore = window._svVentaOriginal;
  } else {
    // Último window.svVenta antes de instalar este interceptor
    window._svVentaCore = window.svVenta;
  }
}

/** Interceptor: Registrar Venta siempre abre preview, salvo flag de confirmación */
window.svVenta = function(){
  if(window._v98SkipPreview){
    window._v98SkipPreview = false;
    if(typeof window._svVentaCore === 'function') return window._svVentaCore.apply(this, arguments);
    return;
  }
  // Abrir previsualización
  window.previsualizarVentaV98();
};

// También cuando confirman desde mostrarPreviewFactura del módulo v9.8
var _confirmarOld = window.confirmarYRegistrarVenta;
window.confirmarYRegistrarVenta = function(conImpresion){
  // Preferir flujo que usa el core del ERP
  window.confirmarVentaDesdePreview(!!conImpresion);
};

window._v98PreviewInstalled = true;

// Asegurar botón visible al entrar a facturación
var _nav = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav === 'function' ? _nav.apply(this, arguments) : undefined;
  setTimeout(function(){
    if(s === 'cFact'){
      var btn = document.querySelector('button[onclick*="previsualizarVentaV98"]');
      if(!btn){
        var reg = document.querySelector('button[onclick*="svVenta"]');
        if(reg && reg.parentNode){
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn btn-n';
          b.innerHTML = '<i class="fas fa-eye"></i> Previsualizar factura';
          b.setAttribute('onclick', 'previsualizarVentaV98()');
          reg.parentNode.insertBefore(b, reg);
        }
      }
      if(typeof window.injectPanelIntegracionesFE === 'function'){
        try{ window.injectPanelIntegracionesFE(); }catch(err){}
      }
    }
  }, 120);
  return r;
};

console.log('JAVTEFA v9.8.1 FIX · Previsualización con lineasFact activa');
/* no toast en login: Previsualización activa en silencio */
})();
