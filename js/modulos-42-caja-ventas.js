/* js/modulos-42-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 28579-28837 ==== */
/* ============================================================================
 * JAVTEFA v9.8.2 — Fix CF identificación + Bancarización en la venta
 * ============================================================================ */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x+Number.EPSILON)*100)/100; };
var toast = function(m,e){ if(typeof window.toast==='function') return window.toast(m,e); console.log(m); };
var UMBRAL = 500;
try{ if(window.NORM && NORM.BANCARIZACION_UMBRAL) UMBRAL = +NORM.BANCARIZACION_UMBRAL; }catch(e){}

/** Fix definitivo valVIdent: debe devolver boolean */
window.valVIdent = function(){
  var err = $('vIdErr');
  var tipo = ($('vTipoId') && $('vTipoId').value) || 'CEDULA';
  var ident = (($('vIdent') && $('vIdent').value) || '').trim().replace(/\s/g,'');
  if(tipo === 'CONSUMIDOR_FINAL' || ident === '9999999999999' || ident === '9999999999'){
    if(err) err.textContent = '';
    // normalizar a 13 nueves
    if($('vIdent') && tipo === 'CONSUMIDOR_FINAL') $('vIdent').value = '9999999999999';
    return true;
  }
  var ok = true, msg = '';
  try{
    if(typeof window.J !== 'undefined' && J.validarIdentificacion){
      var r = J.validarIdentificacion(tipo, ident);
      ok = !!(r && r.ok); msg = (r && r.msg) || '';
    } else if(typeof vId === 'function'){
      var e = vId(tipo === 'RUC' ? 'RUC' : 'Cédula', ident);
      ok = !e; msg = e || '';
    } else {
      if(tipo === 'RUC'){ ok = /^\d{13}$/.test(ident); msg = ok?'':'RUC: 13 dígitos'; }
      else { ok = /^\d{10}$/.test(ident); msg = ok?'':'Cédula: 10 dígitos'; }
    }
  }catch(ex){ ok = true; }
  if(err) err.textContent = ok ? '' : msg;
  return ok;
};

window.onPagoVentaChange = function(){
  window.actualizarUIBancarizacionVenta();
};

window.actualizarUIBancarizacionVenta = function(){
  var totEl = $('vTotal');
  var total = 0;
  if(totEl){
    total = parseFloat(String(totEl.textContent||totEl.value||'').replace(/[^0-9.,-]/g,'').replace(',','.')) || 0;
  }
  if(typeof calcTotLineas === 'function'){
    try{ var t = calcTotLineas(); if(t && t.total) total = +t.total; }catch(e){}
  }
  var pago = ($('vPago')||{}).value || '';
  var box = $('vBancBox');
  var ref = $('vRefBanc');
  var alertB = $('vBanc');
  var requiere = total > UMBRAL;
  var esElectronico = /transfer|dep[oó]sit|tarjeta|sistema financiero/i.test(pago);

  if(alertB){
    if(requiere){
      alertB.classList.add('show');
      alertB.style.display = 'block';
      alertB.innerHTML = '<i class="fas fa-university"></i> <b>Bancarización (LRTI/SRI):</b> Total &gt; US$'+UMBRAL+
        '. Debe cobrar por Transferencia, Depósito, Tarjeta u otro medio del sistema financiero y registrar el <b>N° de comprobante</b> en esta misma pantalla.';
      if(/efectivo/i.test(pago)){
        alertB.innerHTML += ' <span style="color:#991b1b;font-weight:700">⚠ Efectivo no cumple bancarización.</span>';
      }
    } else {
      alertB.classList.remove('show');
    }
  }
  if(box){
    box.style.display = (requiere || esElectronico) ? '' : '';
    var lbl = box.querySelector('.lbl');
    if(lbl){
      lbl.innerHTML = requiere
        ? 'N° comprobante bancario / transferencia / depósito <span class="text-amber-600">(obligatorio · total &gt; $'+UMBRAL+')</span>'
        : 'N° comprobante bancario / transferencia / depósito <span class="text-slate-400">(opcional)</span>';
    }
  }
  // Si supera umbral y está en efectivo, sugerir cambio
  if(requiere && /efectivo/i.test(pago) && $('vPago')){
    // no forzar automáticamente para no sorprender, solo alerta
  }
};

// Recalcular UI cuando cambian totales
var _calc = window.calcTotLineas;
if(typeof _calc === 'function'){
  window.calcTotLineas = function(){
    var r = _calc.apply(this, arguments);
    try{ window.actualizarUIBancarizacionVenta(); }catch(e){}
    return r;
  };
}

/** Guardar ref bancaria en la última venta y sincronizar módulo bancarización */
window.aplicarRefBancAVenta = function(venta, ref, pago){
  if(!venta) return;
  ref = (ref || '').trim();
  venta.refBanc = ref;
  venta.comprobanteBancario = ref;
  venta.pago = pago || venta.pago;
  venta.bancarizado = !!(ref && !/efectivo/i.test(String(venta.pago||'')) && +venta.total > UMBRAL);
  venta.medioFinanciero = /transfer|dep[oó]sit|tarjeta/i.test(String(venta.pago||''));
  if(activeCli){
    activeCli.contData.bancRegistro = activeCli.contData.bancRegistro || [];
    // upsert por ventaId
    var list = activeCli.contData.bancRegistro;
    var i = list.findIndex(function(x){ return String(x.ventaId)===String(venta.id); });
    var row = {
      ventaId: venta.id,
      fecha: venta.fecha,
      num: venta.num,
      total: venta.total,
      pago: venta.pago,
      ref: ref,
      cliente: venta.cliente || venta.cliNombre,
      tipo: 'VENTA',
      ts: new Date().toISOString()
    };
    if(i>=0) list[i] = row; else list.unshift(row);
    list.splice(300);
  }
};

// Envolver svVenta core / original para exigir ref y grabar
function wrapSaveConBanc(fn){
  if(typeof fn !== 'function' || fn._bancWrapped) return fn;
  var wrapped = function(){
    var total = 0;
    try{
      if(typeof calcTotLineas==='function'){ var tt=calcTotLineas(); total=+tt.total||0; }
    }catch(e){}
    var pago = ($('vPago')||{}).value || '';
    var ref = (($('vRefBanc')||{}).value||'').trim();
    if(total > UMBRAL){
      if(/efectivo/i.test(pago)){
        toast('Total > $'+UMBRAL+': debe usar Transferencia, Depósito o Tarjeta (bancarización).', true);
        if($('vPago')){ $('vPago').focus(); }
        return;
      }
      if(!ref){
        toast('Indique el N° de comprobante bancario (transferencia/depósito/voucher). Es obligatorio por normativa.', true);
        if($('vRefBanc')){ $('vRefBanc').focus(); }
        return;
      }
    }
    // Ejecutar guardado original
    var beforeLen = (activeCli && activeCli.contData && activeCli.contData.ventas) ? activeCli.contData.ventas.length : 0;
    var result = fn.apply(this, arguments);
    try{
      if(activeCli && activeCli.contData && activeCli.contData.ventas){
        // la venta nueva suele ir al final o al inicio
        var list = activeCli.contData.ventas;
        var venta = null;
        if(list.length > beforeLen){
          // buscar la más reciente por ts o última insertada
          venta = list[list.length-1];
          if(list[0] && list[0].ts && (!venta.ts || list[0].ts > venta.ts)) venta = list[0];
        } else if(list.length){
          venta = list[list.length-1];
          // preferir match por total+fecha hoy
          var fecha = ($('vFecha')||{}).value;
          for(var i=list.length-1;i>=Math.max(0,list.length-5);i--){
            if(Math.abs((+list[i].total||0)-total)<0.02 && String(list[i].fecha||'')===String(fecha||'')){
              venta = list[i]; break;
            }
          }
        }
        if(venta){
          window.aplicarRefBancAVenta(venta, ref, pago);
          if(typeof sv==='function') sv();
          if(typeof rBanc==='function') try{ rBanc(); }catch(e){}
        }
      }
    }catch(e){ console.warn('ref banc', e); }
    // limpiar ref para siguiente venta
    if($('vRefBanc')) $('vRefBanc').value = '';
    return result;
  };
  wrapped._bancWrapped = true;
  return wrapped;
}

// Aplicar wrap a la cadena de guardado
setTimeout(function(){
  if(typeof window._svVentaOriginal === 'function'){
    window._svVentaOriginal = wrapSaveConBanc(window._svVentaOriginal);
  }
  if(typeof window._svVentaCore === 'function'){
    window._svVentaCore = wrapSaveConBanc(window._svVentaCore);
  }
}, 0);

// Mejorar rBanc para mostrar ref y permitir completarla
var _rBanc = window.rBanc;
window.rBanc = function(){
  if(typeof _rBanc === 'function') _rBanc.apply(this, arguments);
  setTimeout(function(){
    try{
      if(!activeCli) return;
      var tb = $('bancV');
      if(!tb) return;
      var umbral = UMBRAL;
      var ventas = (activeCli.contData.ventas||[]).filter(function(v){ return +v.total > umbral; });
      var regs = {};
      (activeCli.contData.bancRegistro||[]).forEach(function(r){ if(r.ventaId) regs[r.ventaId]=r; });
      tb.innerHTML = ventas.slice().reverse().map(function(v){
        var ref = v.refBanc || v.comprobanteBancario || (regs[v.id]&&regs[v.id].ref) || '';
        var ok = !!(ref && !/efectivo/i.test(String(v.pago||'')));
        return '<tr>'+
          '<td>'+String(v.fecha||'')+'</td>'+
          '<td>$'+(+v.total||0).toFixed(2)+'</td>'+
          '<td>'+String(v.pago||'')+'</td>'+
          '<td><span class="badge '+(ok?'b-ok':'b-w')+'">'+(ok?'Con comprobante':'Pendiente ref.')+'</span></td>'+
          '<td class="text-xs">'+
          '<input class="inp text-xs" style="min-width:120px" placeholder="N° comprobante" value="'+String(ref).replace(/"/g,'&quot;')+'" '+
          'onchange="actualizarRefBancVenta(\''+v.id+'\', this.value)">'+
          '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin ventas sobre el umbral</td></tr>';
      // header if needed
      var thead = tb.previousElementSibling || (tb.parentElement && tb.parentElement.querySelector('thead'));
    }catch(e){ console.warn(e); }
  }, 100);
};

window.actualizarRefBancVenta = function(ventaId, ref){
  if(!activeCli) return;
  var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(ventaId); });
  if(!v){ toast('Venta no encontrada', true); return; }
  window.aplicarRefBancAVenta(v, ref, v.pago);
  if(typeof sv==='function') sv();
  toast('Comprobante bancario actualizado');
  if(typeof rBanc==='function') rBanc();
};

// Al cargar facturación
var _nav = window.navCli;
window.navCli = function(e,s){
  var r = typeof _nav==='function' ? _nav.apply(this, arguments) : undefined;
  setTimeout(function(){
    if(s==='cFact'){
      window.actualizarUIBancarizacionVenta();
      if($('vTipoId') && $('vTipoId').value==='CONSUMIDOR_FINAL'){
        if($('vIdent')) $('vIdent').value='9999999999999';
        window.valVIdent();
      }
    }
  }, 150);
  return r;
};

// Toast once
console.log('JAVTEFA v9.8.2 · CF id fix · Bancarización en venta');
})();
