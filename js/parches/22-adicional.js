/* js/parches/22-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 38966-39097 ==== */
/* JAVTEFA · Sincronización de clientes v1 — paquete de intercambio y unión sin duplicados */
(function(){
'use strict';
var COLS=['productos','proveedores','clientesFact','ventas','compras','cobros','retenciones'];
var LBL={ventas:'Ventas',compras:'Compras',cobros:'Cobros',retenciones:'Retenciones',productos:'Productos',proveedores:'Proveedores',clientesFact:'Clientes de facturación',asientos:'Asientos contables'};
/* prefijo de la referencia del asiento -> colección a la que apunta su id */
var PFX={venta:'ventas',cogs:'ventas',nc:'ventas',nccogs:'ventas',anul:'ventas',cobro:'ventas',compra:'compras',ret:'retenciones'};
var AMT={ventas:'total',compras:'total',cobros:'monto'};
function cl(x){return JSON.parse(JSON.stringify(x))}
function N(s){return String(s==null?'':s).trim().toUpperCase()}
function R(n){return (+n||0).toFixed(2)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function nid(a){return a.reduce(function(m,x){return Math.max(m,+x.id||0)},0)+1}

/* Clave natural: identifica el mismo documento en cualquier equipo (los id locales NO sirven) */
var KEY={
  productos:function(p){return N(p.barcode)||N(p.cod)+'|'+N(p.nom)},
  proveedores:function(p){return N(p.ident)||N(p.nombre)},
  clientesFact:function(c){return N(c.ident)||N(c.nombre)},
  ventas:function(v){return (v.esNotaCredito?'NC':'F')+'|'+N(v.num)},
  compras:function(c){var n=N(c.num);return N(c.claveAcceso)||(/^C-\d+$/.test(n)?[N(c.provIdent||c.prov),n,c.fecha,R(c.total)].join('|'):N(c.provIdent||c.prov)+'|'+n)},
  cobros:function(c){return [N(c.factura),c.fecha,R(c.monto),N(c.pago)].join('|')},
  retenciones:function(r){return r.numComp?N(r.numComp)+'|'+N(r.ident)+'|'+N(r.tipo):[r.fecha,N(r.ident),R(r.base),R(r.retIva),R(r.retRenta)].join('|')},
  asientos:function(a){return [a.fecha,N(a.glosa),(a.detalle||[]).map(function(l){return N(l.cuenta)+':'+R(l.debe)+':'+R(l.haber)}).join(';')].join('|')}
};
/* indexa por clave + n-ésima ocurrencia (dos cobros iguales el mismo día no se funden en uno) */
function occ(list,col){var c={},m={};list.forEach(function(x){var k=KEY[col](x);c[k]=(c[k]||0)+1;m[k+'#'+c[k]]=x});return m}

/* L = contData local (se modifica), I = contData del paquete (solo lectura) */
function merge(L,I){
  var rep={cols:{},conf:[],warn:[]},map={},added={},confIds={};
  COLS.concat(['asientos']).forEach(function(k){if(!Array.isArray(L[k]))L[k]=[];if(!Array.isArray(I[k]))I[k]=[]});
  COLS.forEach(function(col){
    var loc=occ(L[col],col),m=map[col]={},ad=added[col]={},ci=confIds[col]={},r=rep.cols[col]={n:0,i:0,c:0},next=nid(L[col]),cnt={};
    I[col].forEach(function(x){
      var k=KEY[col](x);cnt[k]=(cnt[k]||0)+1;var l=loc[k+'#'+cnt[k]];
      if(l){
        m[x.id]=l.id;var f=AMT[col];
        if(f&&Math.abs((+x[f]||0)-(+l[f]||0))>0.005){r.c++;ci[x.id]=1;rep.conf.push(LBL[col]+' '+k+': local $'+R(l[f])+' ≠ paquete $'+R(x[f]))}
        else r.i++;
        if(col==='productos'&&(+x.stock||0)!==(+l.stock||0))rep.warn.push((l.cod||'')+' '+(l.nom||'')+': stock local '+l.stock+' / paquete '+x.stock);
      }else{var y=cl(x);y.id=next++;m[x.id]=y.id;ad[y.id]=1;L[col].push(y);r.n++}
    });
  });
  /* re-enlazar referencias de los registros nuevos */
  var pm=map.productos;
  ['ventas','compras'].forEach(function(col){L[col].forEach(function(y){if(!added[col][y.id])return;(y.lineas||[]).forEach(function(l){if(l.prodId!=null&&pm[l.prodId]!=null)l.prodId=pm[l.prodId]})})});
  var vNum={};L.ventas.forEach(function(v){if(!v.esNotaCredito)vNum[N(v.num)]=v});
  L.cobros.forEach(function(c){if(!added.cobros[c.id])return;var v=vNum[N(c.factura)];
    if(v){c.ventaId=v.id;if(!added.ventas[v.id])v.cobrado=Math.min(+v.total||0,+((+v.cobrado||0)+(+c.monto||0)).toFixed(2))}
    else if(map.ventas[c.ventaId]!=null)c.ventaId=map.ventas[c.ventaId]});
  L.retenciones.forEach(function(r){if(added.retenciones[r.id]&&r.compraId!=null)r.compraId=map.compras[r.compraId]!=null?map.compras[r.compraId]:null});
  /* asientos: se deduplican por contenido; los nuevos se re-enlazan a su documento */
  var la=occ(L.asientos,'asientos'),ma=map.asientos={},ra=rep.cols.asientos={n:0,i:0,c:0},na=nid(L.asientos),cn={};
  I.asientos.forEach(function(a){
    var k=KEY.asientos(a);cn[k]=(cn[k]||0)+1;var l=la[k+'#'+cn[k]];
    if(l){ma[a.id]=l.id;ra.i++;return}
    var mm=/^([a-z]+)-(\d+)$/.exec(a.ref||''),col=mm&&PFX[mm[1]],ref=a.ref||null;
    if(col){if(confIds[col][mm[2]]){ra.c++;return}if(map[col][mm[2]]!=null)ref=mm[1]+'-'+map[col][mm[2]]}
    var y=cl(a);y.id=na++;y.ref=ref;ma[a.id]=y.id;L.asientos.push(y);ra.n++});
  ['ventas','compras'].forEach(function(col){L[col].forEach(function(y){if(added[col][y.id])y.asientoId=ma[y.asientoId]!=null?ma[y.asientoId]:null})});
  /* secuenciales: nunca repetir un número ya emitido por cualquiera de los dos equipos */
  var sm=(L.secMap=L.secMap||{});
  L.ventas.forEach(function(v){if(v.esNotaCredito)return;var q=/^(\d{3})-(\d{3})-(\d{9})$/.exec(v.num||'');if(!q)return;var k=q[1]+'-'+q[2],s=+q[3]+1;if(s>(sm[k]||1))sm[k]=s});
  if(sm['001-001']&&sm['001-001']>(L.secFact||1))L.secFact=sm['001-001'];
  return rep;
}

async function sha(s){try{var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}catch(e){return ''}}
function dl(name,obj){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([typeof obj==='string'?obj:JSON.stringify(obj)],{type:'application/json'}));a.download=name;a.click()}
var S=null;

window.syncLlenar=function(){var s=document.getElementById('syncCli');if(!s||s.options.length===(db.clientes||[]).length&&s.options.length)return;
  s.innerHTML=(db.clientes||[]).map(function(c){return'<option value="'+c.id+'">'+esc(c.nombre)+' ('+esc(c.ident)+')</option>'}).join('')||'<option value="">Sin clientes</option>'};

window.syncExportar=async function(){
  var id=document.getElementById('syncCli').value,c=(db.clientes||[]).find(function(x){return String(x.id)===id});
  if(!c){toast('Seleccione un cliente',true);return}
  if(!requerirAdmin('exportar paquete de cliente'))return;
  var q=cl(c);if(q.contData)q.contData.firmaP12=null;   /* la firma .p12 nunca viaja en el paquete */
  var eq=localStorage.getItem('jv_equipo');if(!eq){eq='EQ'+Math.random().toString(36).slice(2,8).toUpperCase();try{localStorage.setItem('jv_equipo',eq)}catch(e){}}
  var pkg={app:'JAVTEFA_PAQUETE_CLIENTE',v:1,fecha:new Date().toISOString(),equipo:eq,ident:c.ident,nombre:c.nombre,sha:await sha(JSON.stringify(q)),cliente:q};
  dl('paquete_'+c.ident+'_'+new Date().toISOString().slice(0,10)+'.json',pkg);
  bit('Sync exportó paquete',c.nombre+' · '+c.ident);toast('Paquete exportado (sin firma .p12)');
};

window.syncCerrar=function(){var m=document.getElementById('syncMod');if(m)m.remove()};

function show(titulo,msg,rep){
  var h='<div id="syncMod" style="position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px"><div style="background:#fff;border-radius:12px;max-width:720px;width:100%;max-height:88vh;overflow:auto;padding:20px;font-size:13px"><h3 style="font-weight:800;font-size:16px;margin-bottom:6px">'+esc(titulo)+'</h3><p style="margin-bottom:10px;color:#475569">'+msg+'</p>';
  if(rep){
    h+='<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><tr style="background:#f1f5f9"><th align="left" style="padding:4px">Dato</th><th>Nuevos</th><th>Ya existían</th><th>Conflictos</th></tr>'+
      Object.keys(rep.cols).map(function(k){var r=rep.cols[k];return'<tr style="border-top:1px solid #e2e8f0"><td style="padding:4px">'+LBL[k]+'</td><td align="center"><b>'+r.n+'</b></td><td align="center">'+r.i+'</td><td align="center" style="color:'+(r.c?'#dc2626':'inherit')+'">'+r.c+'</td></tr>'}).join('')+'</table>';
    if(rep.conf.length)h+='<p style="font-weight:700;color:#b91c1c">Conflictos: mismo número con distinto valor. Se conserva lo local y NO se importa:</p><ul style="margin:4px 0 10px 18px;list-style:disc">'+rep.conf.slice(0,15).map(function(x){return'<li>'+esc(x)+'</li>'}).join('')+'</ul>';
    if(rep.warn.length)h+='<p style="font-weight:700;color:#b45309">Revisar inventario (no se modifica el stock existente):</p><ul style="margin:4px 0 10px 18px;list-style:disc">'+rep.warn.slice(0,15).map(function(x){return'<li>'+esc(x)+'</li>'}).join('')+'</ul>';
  }
  h+='<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn btn-o" onclick="syncCerrar()">Cancelar</button><button class="btn btn-n" onclick="syncAplicar()">Aplicar unión</button></div></div></div>';
  var d=document.createElement('div');d.innerHTML=h;document.body.appendChild(d.firstChild);
}

window.syncPrevisualizar=function(){
  var f=document.getElementById('syncFile').files[0];if(!f){toast('Seleccione el paquete .json',true);return}
  var rd=new FileReader();
  rd.onload=async function(){try{
    var p=JSON.parse(rd.result);
    if(p.app!=='JAVTEFA_PAQUETE_CLIENTE'||!p.cliente||!p.cliente.contData){toast('No es un paquete de cliente válido',true);return}
    if(p.sha){var h=await sha(JSON.stringify(p.cliente));if(h&&h!==p.sha){toast('El paquete está dañado o fue alterado (huella no coincide)',true);return}}
    var loc=(db.clientes||[]).find(function(c){return N(c.ident)===N(p.ident)});
    S={p:p,loc:loc};
    if(!loc){show('Cliente nuevo','El RUC/cédula <b>'+esc(p.ident)+'</b> ('+esc(p.nombre)+') no existe en este ERP. Se creará con todos sus datos.',null);return}
    S.L=cl(loc.contData);S.rep=merge(S.L,p.cliente.contData);
    show('Unir paquete de '+p.nombre,'Paquete del equipo <b>'+esc(p.equipo||'?')+'</b> generado el '+esc(new Date(p.fecha).toLocaleString('es-EC'))+'. Solo se agregará lo que falta; nada se duplica.',S.rep);
  }catch(e){toast('Error al leer el paquete: '+e.message,true)}};
  rd.readAsText(f);
};

window.syncAplicar=function(){
  if(!S)return;if(!requerirAdmin('unir paquete de cliente'))return;
  try{
    sv();dl('respaldo_antes_de_unir_'+new Date().toISOString().slice(0,10)+'.json',{version:(typeof DB_VERSION!=='undefined'?DB_VERSION:1),fecha:new Date().toISOString(),app:'respaldo previo a union',data:db});
    var nm;
    if(S.loc){S.loc.contData=S.L;nm=S.loc.nombre}
    else{var c=cl(S.p.cliente);c.id=nid(db.clientes);ensure(c);db.clientes.push(c);nm=c.nombre}
    bit('Sync unió paquete',nm+' · '+S.p.ident+' · equipo '+(S.p.equipo||'?')+' · '+S.p.fecha);
    sv();syncCerrar();toast('Unión aplicada. Recargando…');setTimeout(function(){location.reload()},1500);
  }catch(e){toast('Error al unir: '+e.message,true)}
};
window.JAV_SYNC={merge:merge};
})();

