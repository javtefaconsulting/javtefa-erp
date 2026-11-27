/* js/parches/30-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 40714-40773 ==== */
/* JAVTEFA · Iniciar en limpio v1 — vacía transacciones de prueba y CONSERVA firmas, clientes y configuración */
(function(){
'use strict';
var G=[
 {id:'ventas',t:'Ventas, cobros y notas de crédito',d:1,c:['ventas','cobros']},
 {id:'compras',t:'Compras, retenciones, importaciones y liquidaciones',d:1,c:['compras','retenciones','importaciones','liquidaciones','provExterior','bajas']},
 {id:'conta',t:'Asientos, cierres, conciliaciones, ajustes y saldos de IVA arrastrados',d:1,c:['asientos','cierres','cierresCaja','arqueos','conciliaciones','ajustes','f104H','f104M']},
 {id:'inv',t:'Inventario (productos, stock y movimientos)',d:1,c:['productos']},
 {id:'sec',t:'Secuenciales de facturación (vuelven a 1)',d:1,c:['secMap','secFact']},
 {id:'rrhh',t:'Nómina y RRHH',d:0,c:['empleados','nominas','vacaciones','riesgos','solicitudesRH','certificados','capacitaciones']},
 {id:'mae',t:'Proveedores y clientes de facturación (maestros)',d:0,c:['proveedores','clientesFact']}
];
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function esProt(k){return /firma/i.test(k)}                 /* firmaP12, firmaData, firmaProv… nunca se tocan */
function cols(sel){var o=[];G.forEach(function(g){if(sel.indexOf(g.id)>=0)g.c.forEach(function(k){if(!esProt(k)&&o.indexOf(k)<0)o.push(k)})});return o}
function tam(v){return Array.isArray(v)?v.length:(v&&typeof v==='object'?Object.keys(v).length:0)}
function plan(clis,sel){var cs=cols(sel),out=[];clis.forEach(function(c){var d=c.contData||{};cs.forEach(function(k){var n=tam(d[k]);if(!n&&k==='secFact'&&d[k]>1)n=1;if(n)out.push({cli:c.nombre,k:k,n:n})})});return out}
function aplicar(clis,sel){var cs=cols(sel),t=0;clis.forEach(function(c){var d=c.contData;if(!d)return;cs.forEach(function(k){var v=d[k];
  if(Array.isArray(v)){t+=v.length;d[k]=[]}else if(v&&typeof v==='object'){t+=Object.keys(v).length;d[k]={}}else if(k==='secFact'&&v>1){d[k]=1;t++}})});return t}
function protegido(clis){var p=0,f=0;clis.forEach(function(c){if(c.contData&&c.contData.firmaP12)p++;if(c.firmaData)f++});
  return{prov:tam(db.firmaProv),pagos:tam(db.firmaPagos),p12:p,fd:f,cli:clis.length}}
function selClis(){var v=($('rstCli')||{}).value;return v==='all'||!v?(db.clientes||[]):(db.clientes||[]).filter(function(c){return String(c.id)===v})}
function selGrp(){return G.filter(function(g){var e=$('rstG_'+g.id);return e&&e.checked}).map(function(g){return g.id})}

window.rstLlenar=function(){var s=$('rstCli'),b=$('rstGrp');if(!s||!b)return;
  if(s.options.length!==(db.clientes||[]).length+1)s.innerHTML='<option value="all">Todos los clientes</option>'+(db.clientes||[]).map(function(c){return'<option value="'+c.id+'">'+esc(c.nombre)+' ('+esc(c.ident)+')</option>'}).join('');
  if(!b.children.length)b.innerHTML=G.map(function(g){return'<label class="flex items-center gap-2 text-sm"><input type="checkbox" id="rstG_'+g.id+'"'+(g.d?' checked':'')+'> '+esc(g.t)+'</label>'}).join('')};

window.rstCerrar=function(){var m=$('rstMod');if(m)m.remove()};
window.rstVer=function(){
  var sel=selGrp(),clis=selClis();if(!sel.length){toast('Marque al menos un grupo',true);return}
  var pl=plan(clis,sel),pr=protegido(clis),tot=pl.reduce(function(s,x){return s+x.n},0);
  var h='<div id="rstMod" style="position:fixed;inset:0;background:rgba(15,23,42,.65);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px"><div style="background:#fff;border-radius:12px;max-width:680px;width:100%;max-height:90vh;overflow:auto;padding:20px;font-size:13px">'+
   '<h3 style="font-weight:800;font-size:16px;margin-bottom:8px">Iniciar en limpio</h3>'+
   '<p style="margin-bottom:8px"><b>Se eliminarán '+tot+' registros</b> de '+clis.length+' cliente(s):</p>'+
   '<div style="max-height:170px;overflow:auto;border:1px solid #e2e8f0;border-radius:8px;padding:6px;margin-bottom:10px">'+(pl.length?pl.map(function(x){return'<div style="display:flex;justify-content:space-between;padding:2px 4px"><span>'+esc(x.cli)+' · '+esc(x.k)+'</span><b>'+x.n+'</b></div>'}).join(''):'<i>No hay datos para eliminar con esta selección.</i>')+'</div>'+
   '<p style="margin-bottom:10px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:8px;padding:8px"><b>Se conserva:</b> '+pr.cli+' cliente(s) con su ficha, '+pr.fd+' con datos de firma, '+pr.p12+' certificado(s) .p12, '+pr.prov+' proveedor(es) de firma, '+pr.pagos+' pago(s) de firmas, el módulo de Firmas completo, usuarios, plan de cuentas y configuración.</p>'+
   '<p style="margin-bottom:6px">Antes de borrar se descarga un <b>respaldo completo</b>. Para continuar escriba <b>REINICIAR</b>:</p>'+
   '<input id="rstConf" class="inp" style="width:100%;margin-bottom:12px" autocomplete="off">'+
   '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-o" onclick="rstCerrar()">Cancelar</button><button class="btn btn-n" onclick="rstAplicar()">Respaldar y reiniciar</button></div></div></div>';
  var d=document.createElement('div');d.innerHTML=h;document.body.appendChild(d.firstChild)};

window.rstAplicar=function(){
  if(String(($('rstConf')||{}).value).trim().toUpperCase()!=='REINICIAR'){toast('Escriba REINICIAR para confirmar',true);return}
  if(!requerirAdmin('reiniciar datos de prueba'))return;
  var sel=selGrp(),clis=selClis();
  try{
    sv();var a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({version:(typeof DB_VERSION!=='undefined'?DB_VERSION:1),fecha:new Date().toISOString(),app:'respaldo previo a reinicio',data:db})],{type:'application/json'}));
    a.download='respaldo_antes_de_reiniciar_'+new Date().toISOString().slice(0,10)+'.json';a.click();
    var n=aplicar(clis,sel);
    bit('Reinicio de datos',n+' registros eliminados · '+clis.length+' cliente(s) · grupos: '+sel.join(','));
    sv();rstCerrar();toast('Listo: '+n+' registros eliminados. Firmas conservadas. Recargando…');setTimeout(function(){location.reload()},1500);
  }catch(e){toast('Error: '+e.message,true)}};
window.JAV_RESET={plan:plan,aplicar:aplicar,G:G};
})();

