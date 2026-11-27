/* js/parches/10-javtefa-v118-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 35703-35787 id=javtefa-v118-patch ==== */
/* ===== JAVTEFA v10.18 · Preview con cobro/bancarización ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){}};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function fM(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); }

window.previewVenta = function(id){
  if(!activeCli) return;
  var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(id); });
  if(!v){ T('Venta no encontrada', true); return; }
  var num = v.num||'';
  try{
    if(typeof isTipoComprobante==='function' && isTipoComprobante(num) && v.claveAcceso){
      var pc = parseClaveAcceso(v.claveAcceso);
      if(pc) num = pc.num;
    }
  }catch(e){}

  var old = $('modalPrevVenta'); if(old) old.remove();

  var lineas = (v.lineas||[]).map(function(l){
    var cod = l.cod || l.codigo || l.codigoPrincipal || '';
    var nom = l.nom || l.desc || l.descripcion || '';
    var cant = l.cant || l.cantidad || 1;
    var punit = +(l.pvp||l.precio||l.punit||0);
    var tot = +(l.total||l.tot|| (cant*punit)) || 0;
    return '<tr>'+
      '<td class="font-mono text-[10px]">'+esc(cod)+'</td>'+
      '<td>'+esc(nom)+'</td>'+
      '<td class="text-right">'+cant+'</td>'+
      '<td class="text-right">'+fM(punit)+'</td>'+
      '<td class="text-right">'+fM(tot)+'</td></tr>';
  }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin detalle de líneas</td></tr>';

  var pago = v.pago || v.formaPago || '—';
  var inst = v.instFinanciera || v.institucion || '—';
  var tipo = v.tipoDocPago || v.tipoDocumento || '—';
  var ref  = v.refBanc || v.comprobanteBancario || v.nroTransferencia || '—';
  var fban = v.fechaBanc || v.fechaMovimiento || v.fecha || '—';
  var bancarizado = v.bancarizado ? 'Sí' : (/efectivo/i.test(String(pago)) ? 'No aplica (efectivo)' : (ref && ref!=='—' ? 'Registrado' : 'Pendiente'));

  var html =
    '<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevVenta">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
    '<h3 class="font-bold text-navy-900">Comprobante '+esc(num)+'</h3>'+
    '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="text-xs space-y-1 mb-3">'+
    '<div><b>Fecha:</b> '+esc(v.fecha)+'</div>'+
    '<div><b>Cliente:</b> '+esc(v.cliente||'')+' · '+esc(v.ident||'')+'</div>'+
    '<div><b>Clave acceso:</b> <span class="font-mono break-all">'+(v.claveAcceso||'—')+'</span></div>'+
    '<div><b>N° Autorización:</b> <span class="font-mono">'+(v.nroAuth||v.claveAcceso||'—')+'</span></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-2">'+
    '<div class="card-s"><div class="num text-sm">'+fM((+v.base||0)+(+v.base0||0))+'</div><div class="lbl">Base</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.iva)+'</div><div class="lbl">IVA</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.total)+'</div><div class="lbl">Total</div></div>'+
    '</div></div>'+
    '<table class="tbl text-xs mb-3"><thead><tr>'+
    '<th>Código</th><th>Detalle</th><th>Cant</th><th>P.Unit</th><th>Total</th>'+
    '</tr></thead><tbody>'+lineas+'</tbody></table>'+
    /* ===== COBRO Y BANCARIZACIÓN (igual que editar) ===== */
    '<div class="p-3 rounded-lg bg-slate-50 border mb-3">'+
    '<p class="text-xs font-bold text-slate-700 mb-2"><i class="fas fa-university"></i> Cobro y bancarización</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">'+
    '<div><span class="lbl block text-slate-500">Forma de pago</span><b>'+esc(pago)+'</b></div>'+
    '<div><span class="lbl block text-slate-500">Institución</span><b>'+esc(inst)+'</b></div>'+
    '<div><span class="lbl block text-slate-500">Tipo documento</span><b>'+esc(tipo)+'</b></div>'+
    '<div><span class="lbl block text-slate-500">N° transferencia / cheque</span><b class="font-mono">'+esc(ref)+'</b></div>'+
    '<div><span class="lbl block text-slate-500">Fecha movimiento</span><b>'+esc(fban)+'</b></div>'+
    '<div><span class="lbl block text-slate-500">Bancarización</span><b>'+esc(bancarizado)+'</b></div>'+
    '</div></div>'+
    '<div class="flex justify-end gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove();editarVenta('+v.id+')"><i class="fas fa-pen"></i> Editar</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i> Cerrar</button>'+
    '</div></div></div>';

  document.body.insertAdjacentHTML('beforeend', html);
};

console.log('JAVTEFA v10.18 · preview con cobro y bancarización');
})();
