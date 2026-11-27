/* js/parches/11-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 35788-36212 ==== */
/* =====================================================================
   JAVTEFA v10.19 · Facturación ⇄ Inventario ⇄ Kárdex ⇄ Contabilidad
   --------------------------------------------------------------------
   1) Buscador de productos en las líneas de factura (código, barras, nombre)
   2) Precio de venta automático (ficha → pvp → costo + margen sugerido)
   3) Motor único de inventario (JAV_INV): toda venta / devolución / anulación /
      edición mueve existencias por ubicación, ficha de producto (movimientos),
      kárdex valuado (promedio) y costo de ventas contable.
   ===================================================================== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var T=function(m,e){try{toast(m,!!e)}catch(x){try{console.log(m)}catch(y){}}};
var D=function(){try{return (typeof activeCli!=='undefined'&&activeCli&&activeCli.contData)||null}catch(e){return null}};
var hoy=function(){return new Date().toISOString().slice(0,10)};
var norm=function(s){return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()};
var money=function(n){try{return typeof fM==='function'?fM(n):'$'+r2(n).toFixed(2)}catch(e){return '$'+r2(n).toFixed(2)}};
var usr=function(){try{return typeof curUser!=='undefined'?curUser:''}catch(e){return ''}};
var MARGEN_DEF=30;

/* ===================== PRECIOS ===================== */
function margenPct(d){var m=+(d&&d.margenVentaPct);return m>0?m:MARGEN_DEF}
function precioSugerido(costo,pct){costo=+costo||0;if(costo<=0)return 0;return r2(costo*(1+(+pct||MARGEN_DEF)/100))}
function ivaFlag(p){return (+p.iva>0)?1:0}
function precioDe(p,d){
  var v=+p.precio;if(v>0)return{precio:v,auto:!!p.precioAuto};
  v=+p.pvp||+p.precioVenta||0;if(v>0)return{precio:v,auto:false};
  var s=precioSugerido(p.costo,margenPct(d));return{precio:s,auto:s>0};
}
/* Materializa el precio en la ficha cuando falta (compras/XML crean productos con precio 0) */
function completarPrecios(d,forzar){
  if(!d)return 0;var n=0,pct=margenPct(d);
  (d.productos||[]).forEach(function(p){
    if((+p.precio>0)&&!p.precioAuto)return;                 /* precio fijado por el usuario */
    var alt=+p.pvp||+p.precioVenta||0;
    if(!(+p.precio>0)&&alt>0){p.precio=alt;p.precioAuto=false;n++;return}
    var s=precioSugerido(p.costo,pct);if(!(s>0))return;
    var cambio=!(+p.precio>0)||forzar||p.precioAutoCosto!==(+p.costo||0)||p.precioAutoPct!==pct;
    if(cambio){if(+p.precio!==s)n++;p.precio=s;p.precioAuto=true;p.precioAutoCosto=+p.costo||0;p.precioAutoPct=pct}
  });
  return n;
}

/* ===================== KÁRDEX / EXISTENCIAS ===================== */
function ultimoKardex(d,prodId){var k=d.kardex||[];for(var i=k.length-1;i>=0;i--)if(String(k[i].prodId)===String(prodId))return k[i];return null}
/* Registra un movimiento en el kárdex asegurando que el saldo previo coincida con la existencia real */
function kardexMov(d,p,tipo,cant,costoU,glosa,fecha,extra,stockPrevio){
  if(typeof window.registrarKardex!=='function')return null;
  d.kardex=d.kardex||[];
  var last=ultimoKardex(d,p.id),saldo=last?(+last.saldoU||0):0,dif=r2((+stockPrevio||0)-saldo);
  if(Math.abs(dif)>0.0001){
    if(dif>0)window.registrarKardex(p.id,'EN',dif,+p.costo||0,last?'Conciliación con existencia (+)':'Saldo inicial (existencia previa al kárdex)',fecha);
    else window.registrarKardex(p.id,'SA',-dif,+p.costo||0,'Conciliación con existencia (−)',fecha);
  }
  window.registrarKardex(p.id,tipo,cant,costoU,glosa,fecha);
  var row=d.kardex[d.kardex.length-1];
  if(row&&extra)Object.keys(extra).forEach(function(k){row[k]=extra[k]});
  return row;
}
/* Mantiene coherentes las existencias por ubicación con el total */
function ajustarUbic(p,nuevo){
  var keys=['stockExhib','stockEstante','stockBodega','stockTransito'];
  if(!keys.some(function(k){return p[k]!=null}))return;
  var sum=0;keys.forEach(function(k){sum+=(+p[k]||0)});
  var delta=r2(nuevo-sum);if(Math.abs(delta)<0.0001)return;
  if(delta>0){p.stockBodega=r2((+p.stockBodega||0)+delta);return}
  var falta=-delta;
  keys.forEach(function(k){if(falta<=0)return;var v=+p[k]||0;if(v<=0)return;var t=Math.min(v,falta);p[k]=r2(v-t);falta=r2(falta-t)});
}
function movProd(d,p,sentido,cant,costoU,ctx){
  var antes=+p.stock||0,fecha=ctx.fecha||hoy();
  kardexMov(d,p,sentido==='SA'?'SA':'EN',cant,costoU,ctx.glosa,fecha,{ventaId:ctx.ventaId,doc:ctx.doc},antes);
  p.stock=sentido==='SA'?Math.max(0,r2(antes-cant)):r2(antes+cant);
  ajustarUbic(p,p.stock);
  p.movimientos=p.movimientos||[];
  p.movimientos.push({fecha:fecha,tipo:sentido==='SA'?'salida_venta':'entrada_devolucion',antes:antes,despues:p.stock,cant:cant,costoUnit:costoU,motivo:ctx.glosa,ventaId:ctx.ventaId,usuario:usr()});
}

/* ===================== VENTAS ⇄ INVENTARIO ===================== */
function mapa(v,soloLineas){
  var o={};
  if(!v)return o;
  if(!soloLineas&&(v.estado==='ANULADA'||v.esNotaCredito||v.codDoc==='04'))return o;
  (v.lineas||[]).forEach(function(l){
    if(l.prodId!=null&&l.prodId!==''){var k=String(l.prodId);o[k]=r2((o[k]||0)+(+l.cant||0))}
  });
  return o;
}
/* Ventas anteriores a v10.19: se asume descargado lo que tienen ligado a producto */
function stampAplicado(v){if(v&&v.invAplicado==null)v.invAplicado=mapa(v)}
function validarEdicion(v,nuevas){
  var d=D();if(!d)return null;stampAplicado(v);
  var want={};(nuevas||[]).forEach(function(l){if(l.prodId!=null&&l.prodId!==''){var k=String(l.prodId);want[k]=r2((want[k]||0)+(+l.cant||0))}});
  var msg=null;
  Object.keys(want).forEach(function(k){
    if(msg)return;var p=(d.productos||[]).find(function(x){return String(x.id)===k});if(!p)return;
    var need=r2(want[k]-(+(v.invAplicado||{})[k]||0));
    if(need>0&&(+p.stock||0)<need)msg='Stock insuficiente para «'+p.nom+'»: disponible '+(+p.stock||0)+', requiere '+need+' más';
  });
  return msg;
}
/* Sincroniza lo descargado de inventario con lo que dice la venta (idempotente) */
function sincronizarVenta(v,opts){
  opts=opts||{};var d=D(),res={matched:0,mov:0,costo:0};if(!d||!v)return res;
  var obj=opts.devolverTodo?{}:mapa(v),ap=v.invAplicado||{},keys={};
  Object.keys(obj).forEach(function(k){keys[k]=1});Object.keys(ap).forEach(function(k){keys[k]=1});
  v.invCostoU=v.invCostoU||{};var nuevo={};
  var fecha=opts.fecha||v.fecha||hoy(),doc=v.num||('V'+v.id),cli=v.cliente||'';
  Object.keys(keys).forEach(function(k){
    var p=(d.productos||[]).find(function(x){return String(x.id)===k});
    var want=obj[k]||0,have=+ap[k]||0;
    if(!p){if(have>0)nuevo[k]=have;return}
    var delta=r2(want-have);
    if(delta>0){
      var cu=+p.costo||0;
      movProd(d,p,'SA',delta,cu,{fecha:fecha,glosa:'Venta '+doc+(cli?' · '+cli:''),ventaId:v.id,doc:doc});
      var prevC=+v.invCostoU[k]||0;
      v.invCostoU[k]=have>0&&prevC>0?r2(((have*prevC)+(delta*cu))/(have+delta)):cu;
      (v.lineas||[]).forEach(function(l){if(String(l.prodId)===k&&l.costoUnit==null)l.costoUnit=cu});
      res.mov++;res.costo=r2(res.costo+cu*delta);
    }else if(delta<0){
      var cd=(+v.invCostoU[k])||+p.costo||0;
      movProd(d,p,'EN',-delta,cd,{fecha:opts.fecha||hoy(),glosa:(opts.motivo||'Reverso venta')+' '+doc,ventaId:v.id,doc:doc});
      res.mov++;res.costo=r2(res.costo-cd*(-delta));
    }
    if(want>0){nuevo[k]=want;res.matched++}
  });
  v.invAplicado=nuevo;
  if(res.mov&&!opts.noAsiento)reasentarCosto(v);
  if(res.mov)refrescarVistas();
  return res;
}
function costoTotalVenta(v){var t=0,ap=v.invAplicado||{},cu=v.invCostoU||{};Object.keys(ap).forEach(function(k){t+=(+ap[k]||0)*(+cu[k]||0)});return r2(t)}
/* Asiento de costo de ventas: se crea/actualiza/elimina según lo realmente descargado */
function reasentarCosto(v){
  var d=D();if(!d||typeof postAsiento!=='function')return;
  var ref='cogs-'+v.id,tot=costoTotalVenta(v);
  var a=(d.asientos||[]).find(function(x){return x.ref===ref});
  if(v.estado==='ANULADA'||tot<=0){if(a&&v.estado!=='ANULADA')d.asientos=d.asientos.filter(function(x){return x.ref!==ref});return}
  if(a){a.detalle=[{cuenta:'Costo de Ventas',cod:'',debe:tot,haber:0},{cuenta:'Inventario',cod:'',debe:0,haber:tot}];return}
  postAsiento(v.fecha||hoy(),'Costo venta '+(v.num||v.id),[{cuenta:'Costo de Ventas',debe:tot,haber:0},{cuenta:'Inventario',debe:0,haber:tot}],ref);
}
/* Asiento de la venta (caja/bancos/CxC, ventas, IVA) tras editarla */
function reasentarVenta(v){
  var d=D();if(!d||typeof postAsiento!=='function'||!v)return;
  var ref='venta-'+v.id,a=(d.asientos||[]).find(function(x){return x.ref===ref});if(!a)return;
  var tot=r2(v.total),base=r2((+v.base||0)+(+v.base0||0)),iva=r2(v.iva);
  var pago=String(v.pago||'').toLowerCase(),cta=/cr[eé]dito/.test(pago)?'Cuentas por Cobrar':(/efectivo/.test(pago)?'Caja':'Bancos');
  var det=[{cuenta:cta,cod:'',debe:tot,haber:0},{cuenta:'Ventas',cod:'',debe:0,haber:base||r2(tot-iva)}];
  if(iva>0)det.push({cuenta:'IVA por Pagar',cod:'',debe:0,haber:iva});
  a.detalle=det;
}
function salidaVenta(v,opts){
  if(!v)return null;opts=opts||{};v.invAplicado={};
  return sincronizarVenta(v,{fecha:opts.fecha||v.fecha,noAsiento:true});
}
function devolverVenta(v,motivo){
  if(!v)return null;stampAplicado(v);
  return sincronizarVenta(v,{devolverTodo:true,motivo:motivo||'Devolución',fecha:hoy(),noAsiento:true});
}
/* Nota de crédito: reingresa lo acreditado y reversa su costo */
function devolucionNC(v,nc){
  var d=D();if(!d)return 0;stampAplicado(v);v.invCostoU=v.invCostoU||{};var costo=0,n=0;
  (nc.lineas||[]).forEach(function(l){
    if(l.prodId==null||l.prodId==='')return;var k=String(l.prodId);
    var p=(d.productos||[]).find(function(x){return String(x.id)===k});if(!p)return;
    var cant=+l.cant||0;if(cant<=0)return;
    var cu=(+l.costoUnit)||(+v.invCostoU[k])||+p.costo||0;
    movProd(d,p,'EN',cant,cu,{fecha:nc.fecha,glosa:'NC '+(nc.num||'')+' sobre '+(v.num||''),ventaId:v.id,doc:nc.num});
    v.invAplicado[k]=Math.max(0,r2((+v.invAplicado[k]||0)-cant));
    costo=r2(costo+cu*cant);n++;
  });
  if(n)refrescarVistas();
  return costo;
}
function refrescarVistas(){['rProductos','rKardex','rInventario'].forEach(function(f){try{if(typeof window[f]==='function'&&$({rProductos:'productosTabla',rKardex:'kardexRoot',rInventario:'sec-cInv'}[f]))window[f]()}catch(e){}})}

/* Ajustes manuales / bajas: dejan rastro en el kárdex y mantienen las ubicaciones coherentes */
function kardexAjuste(p,antes,glosa,fecha,tipoMov){
  var d=D();if(!d||!p)return;
  var dif=r2((+p.stock||0)-(+antes||0));if(Math.abs(dif)<0.0001)return;
  kardexMov(d,p,dif>0?'EN':'SA',Math.abs(dif),+p.costo||0,glosa,fecha||hoy(),{doc:tipoMov||'ajuste'},antes);
  ajustarUbic(p,p.stock);
  try{
    var ed=$('prEditId');
    if(ed&&String(ed.value)===String(p.id)){
      [['prStockBodega','stockBodega'],['prStockEstante','stockEstante'],['prStockExhib','stockExhib'],['prStockTransito','stockTransito']].forEach(function(m){
        var el=$(m[0]);if(!el)return;el.value=(p[m[1]]!=null)?p[m[1]]:(m[1]==='stockBodega'?p.stock:0);
      });
      if(typeof syncStockUbic==='function')syncStockUbic();
    }
  }catch(e){}
  refrescarVistas();
}

/* Conciliación manual kárdex ↔ existencias */
function conciliarKardex(){
  var d=D();if(!d){T('Seleccione un cliente',true);return}
  var n=0;
  (d.productos||[]).forEach(function(p){
    var last=ultimoKardex(d,p.id),saldo=last?(+last.saldoU||0):0,dif=r2((+p.stock||0)-saldo);
    if(Math.abs(dif)<0.0001||typeof window.registrarKardex!=='function')return;
    if(dif>0)window.registrarKardex(p.id,'EN',dif,+p.costo||0,last?'Conciliación con existencia (+)':'Saldo inicial (existencia previa al kárdex)',hoy());
    else window.registrarKardex(p.id,'SA',-dif,+p.costo||0,'Conciliación con existencia (−)',hoy());
    n++;
  });
  try{sv()}catch(e){}
  refrescarVistas();
  T(n?'Kárdex conciliado: '+n+' producto(s) ajustados a la existencia real':'Kárdex ya coincide con las existencias');
}
function normalizarCliente(){
  var d=D();if(!d)return;
  d.productos=d.productos||[];d.kardex=d.kardex||[];
  try{completarPrecios(d)}catch(e){console.warn('v10.19 precios',e)}
  try{(d.ventas||[]).forEach(stampAplicado)}catch(e){}
}

window.JAV_INV={margenPct:margenPct,precioSugerido:precioSugerido,precioDe:precioDe,completarPrecios:completarPrecios,
  salidaVenta:salidaVenta,sincronizarVenta:sincronizarVenta,devolverVenta:devolverVenta,devolucionNC:devolucionNC,
  validarEdicion:validarEdicion,reasentarVenta:reasentarVenta,reasentarCosto:reasentarCosto,stampAplicado:stampAplicado,
  conciliarKardex:conciliarKardex,normalizar:normalizarCliente,kardexMov:kardexMov,kardexAjuste:kardexAjuste};

/* Auxiliares que Editar venta (v10.15) ya invocaba pero no existían */
window.javtefaFindProd=function(q){
  var d=D();if(!d||!q)return null;
  var p=typeof window.buscarProdPorCodigo==='function'?window.buscarProdPorCodigo(q):null;if(p)return p;
  var n=norm(q);return (d.productos||[]).find(function(x){return norm(x.nom)===n})||null;
};
window.javtefaMatchProducto=function(l){return window.javtefaFindProd(l&&l.cod)||window.javtefaFindProd(l&&l.nom)};

/* window.activeCli ⇄ let activeCli: enlace en vivo (editar/eliminar venta usan window.activeCli y quedaba desfasado al cambiar de cliente) */
try{Object.defineProperty(window,'activeCli',{configurable:true,enumerable:true,get:function(){return activeCli},set:function(v){activeCli=v}})}catch(e){console.warn('v10.19 activeCli',e)}

/* Al abrir Editar venta: asegurar el control de lo ya descargado */
var _edV=window.editarVenta;
if(typeof _edV==='function'&&!_edV._v1019){
  window.editarVenta=function(id){
    try{var d=D(),v=d&&(d.ventas||[]).find(function(x){return String(x.id)===String(id)});if(v)stampAplicado(v)}catch(e){}
    return _edV.apply(this,arguments);
  };
  window.editarVenta._v1019=true;
}
/* Guardado: normaliza precios y control de ventas en cada sv() */
var _sv=window.sv;
if(typeof _sv==='function'&&!_sv._v1019){
  window.sv=function(){try{normalizarCliente()}catch(e){}return _sv.apply(this,arguments)};
  window.sv._v1019=true;
}

/* ===================== LÍNEAS DE FACTURA ===================== */
function lineaLabel(l){return l.prodId?((l.cod||'')+' - '+(l.nom||'')):(l.nom||'')}
window.renderLineas=function(){
  var body=$('lineasBody');if(!body)return;
  try{pbClose()}catch(e){}
  var d=D();if(d)try{completarPrecios(d)}catch(e){}
  var np=typeof esNegocioPopular==='function'&&esNegocioPopular();
  var pct=margenPct(d);
  body.innerHTML=lineasFact.map(function(l,i){
    var p=(l.prodId&&d)?(d.productos||[]).find(function(x){return x.id==l.prodId}):null;
    var info='';
    if(p){
      var c=+p.costo||0,pr=+l.precio||0;
      info='<div style="font-size:10px;line-height:1.35;margin-top:2px;color:#64748b">Disp.: <b>'+(+p.stock||0)+'</b> '+esc(p.unidad||'')+
        (c>0?' · Costo '+money(c):'')+
        (p.precioAuto&&pr===+p.precio?' · <span style="color:#b45309">precio sugerido (costo +'+pct+'%)</span>':'')+
        (c>0&&pr>0&&pr<c?' · <span style="color:#dc2626">⚠ bajo el costo</span>':'')+
        (pr<=0?' · <span style="color:#dc2626">sin precio: ingréselo (queda en la ficha)</span>':'')+'</div>';
    }
    return '<tr>'+
      '<td style="min-width:250px"><input class="inp text-xs pb-inp" data-i="'+i+'" autocomplete="off" spellcheck="false" placeholder="🔍 Buscar por código, barras o nombre…" value="'+esc(lineaLabel(l))+'" '+
        'oninput="JAV_PB.input('+i+',this)" onfocus="JAV_PB.focus('+i+',this)" onkeydown="JAV_PB.key(event,'+i+',this)" onblur="JAV_PB.blur('+i+',this)">'+info+'</td>'+
      '<td><input type="number" min="0.01" step="0.01" value="'+l.cant+'" class="inp text-xs w-16" data-qty="'+i+'" onchange="updLinea('+i+',\'cant\',this.value)"></td>'+
      '<td><input type="number" min="0" step="0.01" value="'+l.precio+'" class="inp text-xs w-20" data-pu="'+i+'" onchange="updLinea('+i+',\'precio\',this.value)"></td>'+
      '<td><select class="inp text-xs w-16" onchange="updLinea('+i+',\'iva\',this.value)"'+(np?' disabled':'')+'><option value="1"'+((+l.iva>0&&!np)?' selected':'')+'>15%</option><option value="0"'+((+l.iva>0&&!np)?'':' selected')+'>0%</option></select></td>'+
      '<td>'+money(l.sub)+'</td><td class="font-semibold">'+money(l.tot)+'</td>'+
      '<td><button class="btn btn-d btn-sm" onclick="delLinea('+i+')"><i class="fas fa-times"></i></button></td></tr>';
  }).join('')||'<tr><td colspan="7" class="text-slate-400 text-sm">Agregue líneas</td></tr>';
  calcTotLineas();
};
window.selProd=function(i,id){
  var d=D();if(!d||!lineasFact[i])return;
  var p=(d.productos||[]).find(function(x){return x.id==id});
  if(!p){lineasFact[i].prodId='';lineasFact[i].cod='';lineasFact[i].nom='';recalcLinea(i);renderLineas();return}
  var stock=+p.stock||0;
  if(stock<=0){T('«'+p.nom+'» no tiene stock disponible',true);renderLineas();return}
  var j=lineasFact.findIndex(function(l,k){return k!==i&&l.prodId==p.id});
  if(j>=0){
    var nueva=r2((+lineasFact[j].cant||0)+1);
    if(nueva>stock)T('Stock insuficiente para «'+p.nom+'» (disponible: '+stock+')',true);
    else{lineasFact[j].cant=nueva;recalcLinea(j);T('«'+p.nom+'»: cantidad '+nueva)}
    lineasFact.splice(i,1);renderLineas();return;
  }
  try{completarPrecios(d)}catch(e){}
  var pr=precioDe(p,d);
  Object.assign(lineasFact[i],{prodId:p.id,cod:p.cod,nom:p.nom,precio:pr.precio,iva:ivaFlag(p),cant:1});
  recalcLinea(i);renderLineas();
  setTimeout(function(){var el=document.querySelector((pr.precio>0?'[data-qty="':'[data-pu="')+i+'"]');if(el){el.focus();el.select&&el.select()}},40);
};
window.updLinea=function(i,f,v){
  var l=lineasFact[i],d=D();if(!l)return;
  if(f==='iva'&&typeof esNegocioPopular==='function'&&esNegocioPopular())v=0;
  v=+v;if(!isFinite(v))v=0;
  var p=(l.prodId&&d)?(d.productos||[]).find(function(x){return x.id==l.prodId}):null;
  if(f==='cant'&&p&&v>(+p.stock||0)){T('Stock insuficiente: disponible '+(+p.stock||0)+' de «'+p.nom+'»',true);v=+p.stock||0}
  l[f]=v;
  if(f==='precio'&&p&&v>0&&!(+p.precio>0)){p.precio=v;p.precioAuto=false;T('Precio guardado en la ficha de «'+p.nom+'»')}
  recalcLinea(i);renderLineas();
};

/* ---------- Buscador flotante (no se recorta dentro de la tabla) ---------- */
var PB={i:-1,sel:0,items:[],input:null,box:null,total:0};
(function(){
  var st=document.createElement('style');
  st.textContent='#pbBox .pb-it{display:flex;justify-content:space-between;gap:10px;padding:7px 10px;cursor:pointer;border-bottom:1px solid #f1f5f9}'+
  '#pbBox .pb-it:hover,#pbBox .pb-it.pb-sel{background:#eff6ff}#pbBox .pb-it.pb-off{opacity:.45;cursor:not-allowed}'+
  '#pbBox .pb-cod{font-family:ui-monospace,monospace;color:#0c1e33}#pbBox .pb-side{white-space:nowrap;text-align:right}'+
  '#pbBox .pb-stk{color:#475569;margin-right:8px}#pbBox .pb-stk.cero{color:#dc2626;font-weight:600}#pbBox .pb-pr{font-weight:700;color:#0c1e33}'+
  '#pbBox .pb-ft{padding:6px 10px;color:#64748b;font-size:11px;background:#f8fafc;position:sticky;bottom:0}#pbBox mark{background:#fde68a;border-radius:2px;padding:0}';
  document.head.appendChild(st);
})();
function pbBox(){
  if(PB.box)return PB.box;
  var b=document.createElement('div');b.id='pbBox';
  b.style.cssText='position:fixed;z-index:100000;display:none;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 32px rgba(15,23,42,.22);overflow:auto;font-size:12px';
  b.addEventListener('mousedown',function(e){e.preventDefault()});
  b.addEventListener('click',function(e){var it=e.target.closest&&e.target.closest('.pb-it');if(it&&!it.classList.contains('pb-off'))pbPick(+it.getAttribute('data-k'))});
  document.body.appendChild(b);PB.box=b;return b;
}
function pbBuscar(q){
  var d=D();if(!d)return[];
  var qn=norm(q),toks=qn.split(/\s+/).filter(Boolean),out=[];
  (d.productos||[]).forEach(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO')return;
    var cod=norm(p.cod),bar=norm(p.barcode||p.barras||p.codBarras),prv=norm(p.codProveedor||p.provCod),nom=norm(p.nom);
    var hay=cod+' '+bar+' '+prv+' '+nom+' '+norm(p.categoria),sc;
    if(!toks.length)sc=5;
    else{
      if(!toks.every(function(t){return hay.indexOf(t)>=0}))return;
      if(qn&&(qn===cod||qn===bar||qn===prv))sc=0;
      else if(cod.indexOf(qn)===0||(bar&&bar.indexOf(qn)===0))sc=1;
      else if(nom.indexOf(qn)===0)sc=2;
      else sc=3+Math.min(Math.max(nom.indexOf(toks[0]),0),50)/100;
    }
    out.push({p:p,sc:sc});
  });
  out.sort(function(a,b){return a.sc-b.sc||((+b.p.stock>0)-(+a.p.stock>0))||String(a.p.nom).localeCompare(String(b.p.nom),'es')});
  return out;
}
function pbMark(txt,toks){
  var s=esc(txt);
  toks.forEach(function(t){if(!t)return;try{s=s.replace(new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig'),'<mark>$1</mark>')}catch(e){}});
  return s;
}
function pbRender(q){
  var b=pbBox(),d=D(),all=pbBuscar(q);PB.total=all.length;PB.items=all.slice(0,40);
  var toks=norm(q).split(/\s+/).filter(Boolean);
  if(PB.sel>=PB.items.length)PB.sel=Math.max(0,PB.items.length-1);
  if(!PB.items.length){b.innerHTML='<div class="pb-ft" style="position:static">Sin coincidencias para «'+esc(q)+'». Revise el código o cree el producto en Gestión de Producto.</div>'}
  else b.innerHTML=PB.items.map(function(it,k){
    var p=it.p,sin=!(+p.stock>0),pr=precioDe(p,d);
    return '<div class="pb-it'+(sin?' pb-off':'')+(k===PB.sel?' pb-sel':'')+'" data-k="'+k+'"><div><span class="pb-cod">'+pbMark(p.cod||'',toks)+'</span> '+pbMark(p.nom||'',toks)+'</div>'+
      '<div class="pb-side"><span class="pb-stk'+(sin?' cero':'')+'">'+(sin?'Sin stock':'Stk '+(+p.stock))+'</span><span class="pb-pr">'+(pr.precio>0?money(pr.precio)+(pr.auto?'*':''):'s/precio')+'</span></div></div>';
  }).join('')+(PB.total>PB.items.length?'<div class="pb-ft">Mostrando 40 de '+PB.total+' · siga escribiendo para filtrar</div>':'<div class="pb-ft">'+PB.total+' producto(s) · ↑↓ para moverse · Enter para elegir · * precio sugerido</div>');
  b.style.display='block';pbPos();
}
function pbPos(){
  if(!PB.input||!PB.box||PB.box.style.display==='none')return;
  var r=PB.input.getBoundingClientRect(),b=PB.box,vw=window.innerWidth,vh=window.innerHeight;
  var w=Math.min(Math.max(r.width,420),vw-16),left=Math.min(Math.max(8,r.left),vw-w-8);
  b.style.width=w+'px';b.style.left=left+'px';
  var below=vh-r.bottom-8,above=r.top-8;
  if(below<200&&above>below){b.style.top='';b.style.bottom=(vh-r.top+4)+'px';b.style.maxHeight=Math.min(340,above)+'px'}
  else{b.style.bottom='';b.style.top=(r.bottom+4)+'px';b.style.maxHeight=Math.max(140,Math.min(340,below))+'px'}
}
function pbClose(){if(PB.box)PB.box.style.display='none';PB.input=null;PB.i=-1}
function pbPick(k){
  var it=PB.items[k],i=PB.i;if(!it)return;
  var p=it.p;pbClose();
  if(!(+p.stock>0)){T('«'+p.nom+'» no tiene stock disponible',true);return}
  window.selProd(i,p.id);
}
window.addEventListener('scroll',pbPos,true);window.addEventListener('resize',pbPos);
window.JAV_PB={
  input:function(i,el){PB.i=i;PB.input=el;PB.sel=0;pbRender(el.value)},
  focus:function(i,el){PB.i=i;PB.input=el;PB.sel=0;try{el.select()}catch(e){}if(!lineasFact[i]||!lineasFact[i].prodId)pbRender('')},
  key:function(ev,i,el){
    var open=PB.box&&PB.box.style.display!=='none';
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){
      ev.preventDefault();if(!open){PB.i=i;PB.input=el;PB.sel=0;pbRender(el.value);return}
      if(!PB.items.length)return;
      PB.sel=(PB.sel+(ev.key==='ArrowDown'?1:-1)+PB.items.length)%PB.items.length;
      pbRender(el.value);var s=PB.box.querySelector('.pb-sel');if(s&&s.scrollIntoView)s.scrollIntoView({block:'nearest'});
    }else if(ev.key==='Enter'){
      ev.preventDefault();
      if(open&&PB.items.length)pbPick(PB.sel);
      else if(el.value.trim()&&typeof agregarProdRapido==='function'){agregarProdRapido(el.value)}
    }else if(ev.key==='Escape'){pbClose();el.value=lineaLabel(lineasFact[i]||{});el.blur()}
  },
  blur:function(i,el){setTimeout(function(){if(PB.input===el)pbClose();try{if(el.isConnected)el.value=lineaLabel(lineasFact[i]||{})}catch(e){}},130)}
};

/* ===================== GESTIÓN DE PRODUCTO: margen + kárdex ===================== */
function barraProductos(){
  var k=$('prodKpis'),d=D();if(!k||!d||$('jav19Bar'))return;
  k.insertAdjacentHTML('beforebegin','<div id="jav19Bar" class="flex flex-wrap items-end gap-3 mb-3 p-3 rounded-lg border text-xs" style="background:#fffbeb;border-color:#fcd34d">'+
    '<div><label class="lbl">Margen sugerido sobre costo (%)</label><input id="jav19Margen" type="number" min="1" step="1" class="inp text-xs" style="width:110px" value="'+margenPct(d)+'"></div>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="JAV_INV_UI.aplicarMargen()"><i class="fas fa-percent"></i> Aplicar a precios sugeridos</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="JAV_INV.conciliarKardex()"><i class="fas fa-balance-scale"></i> Conciliar kárdex con existencias</button>'+
    '<p class="text-[11px] text-slate-600 flex-1" style="min-width:240px">Los productos que llegan de compras/XML sin precio de venta reciben un <b>precio sugerido = costo + margen</b> (marcado <b>sug.</b>) y se actualiza si cambia el costo. Edite el producto para fijar su precio definitivo.</p></div>');
}
window.JAV_INV_UI={aplicarMargen:function(){
  var d=D();if(!d)return;var m=+($('jav19Margen')||{}).value;
  if(!(m>0)){T('Ingrese un margen mayor a 0',true);return}
  d.margenVentaPct=m;var n=completarPrecios(d,true);
  try{sv()}catch(e){}
  try{rProductos()}catch(e){}
  T('Margen '+m+'% aplicado · '+n+' precio(s) sugerido(s) actualizado(s)');
}};
setInterval(function(){try{barraProductos()}catch(e){}},1500);
console.log('JAVTEFA v10.19 · buscador de productos · precio automático · inventario/kárdex/costo de ventas integrados');
})();
