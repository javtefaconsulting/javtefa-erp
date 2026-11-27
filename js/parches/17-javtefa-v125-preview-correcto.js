/* js/parches/17-javtefa-v125-preview-correcto.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 37776-37913 id=javtefa-v125-preview-correcto ==== */
/* ===== JAVTEFA v10.25.1 · Vista de comprobante = preview con Cobro y bancarización =====
 * El botón "Ver" usaba verFactura() (plantilla tipo factura impresa antigua).
 * Debe usar el modal moderno: códigos, tarjetas Base/IVA/Total, Cobro y bancarización, Editar.
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };
var esc = function(s){
  return String(s==null?'':s).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
};
function fM(x){
  if(typeof window.fM === 'function') return window.fM(x);
  return '$' + (+x||0).toFixed(2);
}

/** Modal correcto (imagen 1 del usuario) */
window.mostrarComprobanteVenta = function(id){
  if(!window.activeCli) return;
  var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(id); });
  if(!v){ T('Venta no encontrada', true); return; }

  var num = v.num || '';
  try{
    if(typeof isTipoComprobante==='function' && isTipoComprobante(num) && v.claveAcceso){
      var pc = parseClaveAcceso(v.claveAcceso);
      if(pc && pc.num) num = pc.num;
    }
  }catch(e){}

  var old = $('modalPrevVenta'); if(old) old.remove();
  // también cerrar modal viejo de verFactura si está abierto
  try{ if(typeof cerrarModal==='function') cerrarModal(); }catch(e){}
  var mx = $('modalExtra'); if(mx) mx.classList.add('hidden');

  var lineas = (v.lineas||[]).map(function(l){
    var cod = l.cod || l.codigo || l.codigoPrincipal || '';
    var nom = l.nom || l.desc || l.descripcion || '';
    var cant = l.cant || l.cantidad || 1;
    var punit = +(l.pvp!=null?l.pvp:(l.precio!=null?l.precio:l.punit)) || 0;
    var tot = +(l.total!=null?l.total:(l.tot!=null?l.tot:(cant*punit))) || 0;
    return '<tr>'+
      '<td class="font-mono text-[10px]">'+esc(cod)+'</td>'+
      '<td>'+esc(nom)+'</td>'+
      '<td class="text-right">'+cant+'</td>'+
      '<td class="text-right">'+fM(punit)+'</td>'+
      '<td class="text-right font-semibold">'+fM(tot)+'</td></tr>';
  }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin detalle de líneas</td></tr>';

  var pago = v.pago || v.formaPago || '—';
  var inst = v.instFinanciera || v.institucion || '—';
  var tipo = v.tipoDocPago || v.tipoDocumento || '—';
  var ref  = v.refBanc || v.comprobanteBancario || v.nroTransferencia || '—';
  var fban = v.fechaBanc || v.fechaMovimiento || v.fecha || '—';
  var bancarizado = v.bancarizado ? 'Sí'
    : (/efectivo/i.test(String(pago)) ? 'No aplica (efectivo)'
    : (ref && ref!=='—' ? 'Registrado' : 'Pendiente'));

  var base = (+v.base||0)+(+v.base0||0);

  var html =
    '<div class="fixed inset-0 z-[60] flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevVenta">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
    '<h3 class="font-bold text-navy-900 text-lg">Comprobante '+esc(num)+'</h3>'+
    '<button type="button" class="btn btn-d btn-sm rounded-full" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="text-xs space-y-1 mb-3">'+
    '<div><b>Fecha:</b> '+esc(v.fecha)+'</div>'+
    '<div><b>Cliente:</b> '+esc(v.cliente||'')+(v.ident?' · '+esc(v.ident):'')+'</div>'+
    '<div><b>Clave acceso:</b> <span class="font-mono break-all text-[11px]">'+(v.claveAcceso||'—')+'</span></div>'+
    '<div><b>N° Autorización:</b> <span class="font-mono text-[11px]">'+(v.nroAuth||v.claveAcceso||'—')+'</span></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-3">'+
    '<div class="rounded-xl border-2 border-slate-200 bg-white p-3 text-center shadow-sm">'+
      '<div class="text-lg font-extrabold text-navy-900">'+fM(base)+'</div>'+
      '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Base</div></div>'+
    '<div class="rounded-xl border-2 border-slate-200 bg-white p-3 text-center shadow-sm">'+
      '<div class="text-lg font-extrabold text-navy-900">'+fM(v.iva)+'</div>'+
      '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">IVA</div></div>'+
    '<div class="rounded-xl border-2 border-amber-400 bg-amber-50/40 p-3 text-center shadow-sm">'+
      '<div class="text-lg font-extrabold text-navy-900">'+fM(v.total)+'</div>'+
      '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Total</div></div>'+
    '</div></div>'+
    '<div class="rounded-xl border border-slate-200 overflow-hidden mb-3">'+
    '<table class="w-full text-xs"><thead><tr class="bg-slate-50 text-slate-500 text-[10px] uppercase">'+
    '<th class="py-2 px-2 text-left">Código</th><th class="py-2 px-2 text-left">Detalle</th>'+
    '<th class="py-2 px-2 text-right">Cant</th><th class="py-2 px-2 text-right">P.Unit</th><th class="py-2 px-2 text-right">Total</th>'+
    '</tr></thead><tbody>'+lineas+'</tbody></table></div>'+
    '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 mb-3">'+
    '<p class="text-xs font-bold text-slate-700 mb-2"><i class="fas fa-university text-navy-700"></i> Cobro y bancarización</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">Forma de pago</span><b>'+esc(pago)+'</b></div>'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">Institución</span><b>'+esc(inst)+'</b></div>'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">Tipo documento</span><b>'+esc(tipo)+'</b></div>'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">N° transferencia / cheque</span><b class="font-mono">'+esc(ref)+'</b></div>'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">Fecha movimiento</span><b>'+esc(fban)+'</b></div>'+
    '<div><span class="block text-[10px] uppercase text-slate-500 font-semibold">Bancarización</span><b>'+esc(bancarizado)+'</b></div>'+
    '</div></div>'+
    '<div class="flex justify-end gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove();if(typeof editarVenta===\'function\')editarVenta('+v.id+')"><i class="fas fa-pen"></i> Editar</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i> Cerrar</button>'+
    '</div></div></div>';

  document.body.insertAdjacentHTML('beforeend', html);
};

// Unificar todos los puntos de entrada al modal correcto
window.previewVenta = window.mostrarComprobanteVenta;
window.verFactura = window.mostrarComprobanteVenta;

// Botones de la tabla: Ver siempre abre el modal correcto
var _htmlAcc = window.htmlAcciones;
if(typeof window.javtefaUnSoloLapiz === 'function'){
  // redefinir htmlAcciones interno no es exportado; parchear al final de limpia
}
// Forzar en render de acciones v125
try{
  var origUn = window.javtefaUnSoloLapiz;
  if(typeof origUn === 'function'){
    window.javtefaUnSoloLapiz = function(){
      var n = origUn.apply(this, arguments);
      var tb = $('ventasTabla');
      if(!tb) return n;
      tb.querySelectorAll('button[title="Ver"], button[title*="Ver"]').forEach(function(b){
        var oc = b.getAttribute('onclick')||'';
        var m = /(?:verFactura|previewVenta|mostrarComprobanteVenta)\(\s*['"]?(\d+)['"]?\s*\)/.exec(oc);
        if(m) b.setAttribute('onclick', 'mostrarComprobanteVenta('+m[1]+')');
      });
      return n;
    };
  }
}catch(e){}

console.log('JAVTEFA v10.25.1 · Ver comprobante = modal Base/IVA/Total + Cobro y bancarización');
})();
