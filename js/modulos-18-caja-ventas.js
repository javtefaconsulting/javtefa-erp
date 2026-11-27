/* js/modulos-18-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 18880-19005 ==== */
/* ===== JAVTEFA v6.51 · RESET SELECTIVO de transacciones (eliminar solo registros elegidos) ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var _resetTodo=window.resetTransaccionesCliente;   /* función original: borra TODO */
var SEL={ventas:{},compras:{},retenciones:{},cobros:{}},TAB='ventas';
var CFG={
  ventas:{t:'Ventas',cols:['Fecha','N°','Cliente','Base','IVA','Total'],
    row:function(x){return[x.fecha,x.num,x.cliente,r2((+x.base||0)+(+x.base0||0)),r2(x.iva),r2(x.total)]},flag:function(x){return x.estado==='ANULADA'?'ANULADA':((+x.iva||0)===0&&(+x.base||0)>0?'IVA 0':(x.ivaEstimado?'IVA estimado':''))}},
  compras:{t:'Compras',cols:['Fecha','N°','Proveedor','Base','IVA','Total'],
    row:function(x){return[x.fecha,x.num,x.prov,r2((+x.base||0)+(+x.base0||0)),r2(x.iva),r2(x.total)]},flag:function(x){return x.clasificacion||''}},
  retenciones:{t:'Retenciones',cols:['Fecha','Comprobante','Contraparte','Base','Ret. IVA','Ret. Renta'],
    row:function(x){return[x.fecha,x.numComp||'',x.contraparte||'',r2(x.base),r2(x.retIva),r2(x.retRenta)]},flag:function(x){return x.tipo||''}},
  cobros:{t:'Cobros',cols:['Fecha','Factura','Cliente','','','Monto'],
    row:function(x){return[x.fecha,x.factura||'',x.cliente||'','','',r2(x.monto)]},flag:function(x){return x.pago||''}}
};
function money(n){return typeof n==='number'?'$'+n.toFixed(2):(n||'')}
function lista(k){return (activeCli.contData[k]||[]).slice().sort(function(a,b){return String(b.fecha||'').localeCompare(String(a.fecha||''))})}
function filtrada(k){
  var q=(($('rsQ')||{}).value||'').toLowerCase().trim(),d=($('rsD')||{}).value||'',h=($('rsH')||{}).value||'',f=($('rsF')||{}).value||'';
  return lista(k).filter(function(x){
    if(d&&String(x.fecha)<d)return false;if(h&&String(x.fecha)>h)return false;
    if(f==='iva0'&&!(k==='ventas'&&(+x.iva||0)===0&&(+x.base||0)>0)&&!(k==='compras'&&(+x.iva||0)===0))return false;
    if(f==='imp'&&!(x.importado||x.origenImport||x.origen))return false;
    if(q){var s=CFG[k].row(x).join(' ').toLowerCase()+' '+(x.claveAcceso||'');if(s.indexOf(q)<0)return false}
    return true;
  });
}
function conteo(){return Object.keys(SEL).reduce(function(s,k){return s+Object.keys(SEL[k]).length},0)}
function pintar(){
  var k=TAB,L=filtrada(k),C=CFG[k];
  var tabs=Object.keys(CFG).map(function(t){
    var n=Object.keys(SEL[t]).length;
    return '<button class="btn btn-sm '+(t===k?'btn-n':'btn-o')+'" onclick="_rsTab(\''+t+'\')">'+CFG[t].t+' ('+(activeCli.contData[t]||[]).length+')'+(n?' · <b>'+n+' ✓</b>':'')+'</button>'}).join(' ');
  var filas=L.slice(0,400).map(function(x){
    var r=C.row(x),fl=C.flag(x),on=SEL[k][x.id]?'checked':'';
    return '<tr'+(fl==='IVA 0'||fl==='IVA estimado'?' style="background:#fffbeb"':'')+'><td><input type="checkbox" '+on+' onchange="_rsMarcar(\''+k+'\','+JSON.stringify(x.id)+',this.checked)"></td>'+
      '<td class="text-xs">'+r[0]+'</td><td class="text-xs font-mono">'+r[1]+'</td><td class="text-xs">'+String(r[2]).slice(0,32)+'</td>'+
      '<td class="text-right text-xs">'+money(r[3])+'</td><td class="text-right text-xs">'+money(r[4])+'</td><td class="text-right text-xs font-semibold">'+money(r[5])+'</td><td class="text-[10px]">'+fl+'</td></tr>'}).join('');
  var m=$('rsBody');if(!m)return;
  m.innerHTML=
   '<div class="flex flex-wrap gap-2 mb-2">'+tabs+'</div>'+
   '<div class="flex flex-wrap gap-2 items-end mb-2 text-xs">'+
   '<input id="rsQ" class="inp text-xs" style="width:170px" placeholder="Buscar n°, cliente, clave…" value="'+(($('rsQ')||{}).value||'')+'" oninput="_rsRefrescar()">'+
   '<label>Desde <input id="rsD" type="date" class="inp text-xs" value="'+(($('rsD')||{}).value||'')+'" onchange="_rsRefrescar()"></label>'+
   '<label>Hasta <input id="rsH" type="date" class="inp text-xs" value="'+(($('rsH')||{}).value||'')+'" onchange="_rsRefrescar()"></label>'+
   '<select id="rsF" class="inp text-xs" onchange="_rsRefrescar()"><option value="">Todos</option><option value="iva0"'+((($('rsF')||{}).value==='iva0')?' selected':'')+'>Solo con IVA en 0</option><option value="imp"'+((($('rsF')||{}).value==='imp')?' selected':'')+'>Solo importados</option></select>'+
   '<button class="btn btn-o btn-sm" onclick="_rsTodosVisibles(true)">Marcar visibles</button><button class="btn btn-o btn-sm" onclick="_rsTodosVisibles(false)">Desmarcar visibles</button></div>'+
   '<div class="overflow-x-auto" style="max-height:48vh;overflow-y:auto"><table class="tbl text-xs"><thead><tr><th></th>'+C.cols.map(function(c,i){return '<th'+(i>=3?' class="text-right"':'')+'>'+c+'</th>'}).join('')+'<th></th></tr></thead><tbody>'+
   (filas||'<tr><td colspan="8" class="text-center text-slate-500 py-4">Sin registros con ese filtro</td></tr>')+'</tbody></table></div>'+
   (L.length>400?'<p class="text-[10px] text-slate-500 mt-1">Mostrando 400 de '+L.length+'. Use los filtros.</p>':'')+
   '<div class="flex flex-wrap items-center gap-2 mt-3"><button class="btn btn-d btn-sm" onclick="_rsEliminar()"><i class="fas fa-trash"></i> Eliminar seleccionadas (<span id="rsN">'+conteo()+'</span>)</button>'+
   '<button class="btn btn-o btn-sm" onclick="_rsCerrar()">Cerrar</button>'+
   '<span class="flex-1"></span><button class="btn btn-o btn-sm" style="color:#b91c1c" onclick="_rsBorrarTodo()"><i class="fas fa-exclamation-triangle"></i> Borrar TODAS las transacciones</button></div>'+
   '<p class="text-[10px] text-slate-500 mt-2">Al eliminar una venta o compra también se eliminan sus asientos contables (y los cobros/retenciones ligados). Las demás transacciones, productos, proveedores y empleados no se tocan. Solo afecta al ERP: no anula nada ante el SRI.</p>';
  var q=$('rsQ');if(q&&document.activeElement&&document.activeElement.id==='rsQ'){}
}
window._rsTab=function(t){TAB=t;pintar()};
window._rsRefrescar=function(){var a=document.activeElement,id=a&&a.id,pos=a&&a.selectionStart;pintar();if(id){var e=$(id);if(e){e.focus();try{if(pos!=null)e.setSelectionRange(pos,pos)}catch(x){}}}};
window._rsMarcar=function(k,id,on){if(on)SEL[k][id]=1;else delete SEL[k][id];var n=$('rsN');if(n)n.textContent=conteo()};
window._rsTodosVisibles=function(on){filtrada(TAB).forEach(function(x){if(on)SEL[TAB][x.id]=1;else delete SEL[TAB][x.id]});pintar()};
window._rsCerrar=function(){var m=$('rsModal');if(m)m.remove()};
window._rsBorrarTodo=function(){_rsCerrar();if(typeof _resetTodo==='function')_resetTodo()};
function quitarAsientos(d,pred){d.asientos=(d.asientos||[]).filter(function(a){return !pred(a)})}
window._rsEliminar=function(){
  var n=conteo();if(!n){toast('Marque al menos un registro',true);return}
  var det=Object.keys(SEL).filter(function(k){return Object.keys(SEL[k]).length}).map(function(k){return CFG[k].t+': '+Object.keys(SEL[k]).length}).join(' · ');
  if(typeof requerirAdmin==='function'&&!requerirAdmin('eliminar '+n+' transacciones seleccionadas de '+activeCli.nombre))return;
  if(!confirm('¿Eliminar '+n+' registro(s)?\n'+det+'\n\nSe eliminarán también sus asientos contables. No se puede deshacer.'))return;
  var d=activeCli.contData,cnt={ventas:0,compras:0,retenciones:0,cobros:0};
  var has=function(k,id){return SEL[k]&&Object.prototype.hasOwnProperty.call(SEL[k],id)};
  /* Cobros */
  (d.cobros||[]).filter(function(c){return has('cobros',c.id)}).forEach(function(c){
    var v=(d.ventas||[]).find(function(x){return x.id==c.ventaId});if(v)v.cobrado=r2(Math.max(0,(+v.cobrado||0)-(+c.monto||0)));
    var i=(d.asientos||[]).findIndex(function(a){return a.ref==='cobro-'+c.ventaId&&(a.detalle||[]).some(function(l){return r2(l.debe)===r2(c.monto)})});
    if(i>=0)d.asientos.splice(i,1);cnt.cobros++;
  });
  d.cobros=(d.cobros||[]).filter(function(c){return !has('cobros',c.id)});
  /* Ventas */
  (d.ventas||[]).filter(function(v){return has('ventas',v.id)}).forEach(function(v){
    if(v.estado!=='ANULADA'){
      if(window.JAV_INV&&JAV_INV.devolverVenta)JAV_INV.devolverVenta(v,'Eliminación masiva de ventas');
      else (v.lineas||[]).forEach(function(l){if(l.prodId){var p=(d.productos||[]).find(function(x){return x.id==l.prodId});if(p)p.stock=r2((+p.stock||0)+(+l.cant||0))}});
    }
    quitarAsientos(d,function(a){return a.id===v.asientoId||a.ref==='venta-'+v.id||a.ref==='cogs-'+v.id||a.ref==='anul-'+v.id});
    d.cobros=(d.cobros||[]).filter(function(c){if(c.ventaId==v.id){quitarAsientos(d,function(a){return a.ref==='cobro-'+v.id});return false}return true});
    cnt.ventas++;
  });
  d.ventas=(d.ventas||[]).filter(function(v){return !has('ventas',v.id)});
  /* Compras (y retenciones emitidas ligadas a ellas) */
  (d.compras||[]).filter(function(g){return has('compras',g.id)}).forEach(function(g){
    quitarAsientos(d,function(a){return a.id===g.asientoId||a.ref==='compra-'+g.id});
    (d.retenciones||[]).filter(function(r){return r.compraId==g.id}).forEach(function(r){quitarAsientos(d,function(a){return a.id===r.asientoId||a.ref==='ret-'+r.id});SEL.retenciones[r.id]=1});
    cnt.compras++;
  });
  d.compras=(d.compras||[]).filter(function(g){return !has('compras',g.id)});
  /* Retenciones */
  (d.retenciones||[]).filter(function(r){return has('retenciones',r.id)}).forEach(function(r){
    quitarAsientos(d,function(a){return a.id===r.asientoId||a.ref==='ret-'+r.id||a.origen==='ret-'+r.id});cnt.retenciones++;
  });
  d.retenciones=(d.retenciones||[]).filter(function(r){return !has('retenciones',r.id)});
  SEL={ventas:{},compras:{},retenciones:{},cobros:{}};
  if(typeof bit==='function')bit('Reset selectivo',activeCli.nombre+' · ventas '+cnt.ventas+', compras '+cnt.compras+', retenciones '+cnt.retenciones+', cobros '+cnt.cobros);
  if(typeof sv==='function')sv();
  ['rVentas','rCompras','rCartera','rCliDash','rRet'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(e){}});
  toast('Eliminadas: '+cnt.ventas+' ventas · '+cnt.compras+' compras · '+cnt.retenciones+' retenciones · '+cnt.cobros+' cobros');
  pintar();
};
window.resetTransaccionesCliente=function(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  try{ensure(activeCli)}catch(e){}
  SEL={ventas:{},compras:{},retenciones:{},cobros:{}};TAB='ventas';
  var old=$('rsModal');if(old)old.remove();
  var m=document.createElement('div');m.id='rsModal';
  m.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  m.innerHTML='<div style="background:#fff;border-radius:12px;max-width:980px;width:100%;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.35)">'+
    '<div class="flex items-center justify-between mb-2"><h3 class="font-bold text-navy-900"><i class="fas fa-eraser"></i> Reset de transacciones · '+activeCli.nombre+'</h3><button class="btn btn-o btn-sm" onclick="_rsCerrar()">✕</button></div>'+
    '<p class="text-xs text-slate-600 mb-2">Marque solo los registros que quiere eliminar (por ejemplo, una venta importada con IVA incorrecto). Lo que no marque se conserva.</p><div id="rsBody"></div></div>';
  document.body.appendChild(m);pintar();
};
console.log('JAVTEFA v6.51 OK — reset selectivo');
})();

