/* js/parches/04-javtefa-v107-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 34442-34641 id=javtefa-v107-patch ==== */
/* ===== JAVTEFA v10.6 · ESC en modales · PDF análisis · Cierre de caja con controles · Guía de remisión SRI ===== */
(function(){
'use strict';
var G=function(i){return document.getElementById(i)};
var E=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){alert(m)}};
var money=function(n){try{return fM(n)}catch(e){return '$'+(+n||0).toFixed(2)}};
var r2x=function(n){return Math.round((+n||0)*100)/100};
var D_=function(){return activeCli&&activeCli.contData};
var hoy=function(){return new Date().toISOString().slice(0,10)};

/* ---------- 1. Modales: ESC y clic fuera ---------- */
document.querySelectorAll('.modal-bg').forEach(function(m){m.dataset.st='1'});
function visible(m){return document.body.contains(m)&&!m.classList.contains('hidden')&&getComputedStyle(m).display!=='none'}
function topModal(){var a=[].slice.call(document.querySelectorAll('.modal-bg')).filter(visible);
  a.sort(function(x,y){return (+getComputedStyle(x).zIndex||0)-(+getComputedStyle(y).zIndex||0)});return a.pop()}
function cerrar(m){
  try{m.dispatchEvent(new MouseEvent('click',{bubbles:true}))}catch(e){}
  if(visible(m)){if(m.dataset.st)m.classList.add('hidden');else m.remove()}
}
document.addEventListener('keydown',function(e){
  if(e.key!=='Escape'||e.defaultPrevented)return;
  var m=topModal();if(m){e.preventDefault();cerrar(m)}
});
var downT=null;
document.addEventListener('mousedown',function(e){downT=e.target});
document.addEventListener('input',function(e){var m=e.target.closest&&e.target.closest('.modal-bg');if(m)m.dataset.dirty='1'});
document.addEventListener('click',function(e){
  var m=e.target;
  if(m&&m.classList&&m.classList.contains('modal-bg')&&downT===m&&!m.dataset.dirty&&visible(m))cerrar(m);
});

/* ---------- 2. Análisis financiero: PDF oficial ---------- */
var afL=function(){return window.afInformes?window.afInformes():[]};
var _pdfAF=window.pdfAnalisisFinanciero;
window.pdfAnalisisFinanciero=function(id,oficial){
  var r=_pdfAF.apply(this,arguments);
  try{if(oficial===true){var L=afL(),inf=L.find(function(x){return String(x.id)===String(id)})||L.find(function(x){return String(x.id)===String(window._afActual)});
    if(inf&&inf.estado==='APROBADO'){inf.estado='EMITIDO';inf.emitidoEn=new Date().toISOString();(inf.historial=inf.historial||[]).push({fh:inf.emitidoEn,user:curUser||'usuario',acc:'PDF oficial emitido'});try{sv()}catch(e){}}}}catch(e){}
  return r};
window.afAprobarYEmitir=function(id){
  window.afAprobarInforme(id);
  var i2=afL().find(function(x){return String(x.id)===String(id)});
  if(i2&&i2.estado==='APROBADO'){var m=G('modalAFRev');if(m)m.remove();window.pdfAnalisisFinanciero(id,true)}
};
new MutationObserver(function(ms){ms.forEach(function(r){r.addedNodes.forEach(function(n){
  if(n.id==='modalAFRev'){var b=[].slice.call(n.querySelectorAll('button')).find(function(x){return /Aprobar informe/.test(x.textContent)});
    if(b){var id=(b.getAttribute('onclick').match(/'([^']+)'/)||[])[1];
      var nb=document.createElement('button');nb.type='button';nb.className='btn btn-n';
      nb.innerHTML='<i class="fas fa-file-pdf"></i> Aprobar y emitir PDF';nb.onclick=function(){window.afAprobarYEmitir(id)};b.after(nb)}}
})})}).observe(document.body,{childList:true});
var _rAF=window.rAnalisisFinanciero;
if(typeof _rAF==='function')window.rAnalisisFinanciero=function(){
  var r=_rAF.apply(this,arguments);
  setTimeout(function(){var root=G('afRoot');if(!root||G('afBtnPdf'))return;var bar=root.querySelector('.flex.flex-wrap.gap-2');
    if(bar){var b=document.createElement('button');b.id='afBtnPdf';b.type='button';b.className='btn btn-o btn-sm';
      b.innerHTML='<i class="fas fa-file-pdf text-red-500"></i> PDF del informe';
      b.onclick=function(){var L=afL(),inf=L[L.length-1];if(!inf){window.afPrevisualizarInforme();return}
        window.pdfAnalisisFinanciero(inf.id,inf.estado==='APROBADO'||inf.estado==='EMITIDO')};bar.appendChild(b)}},60);
  return r};

/* ---------- 4. Guía de remisión (modelo Facturador SRI) ---------- */
var DET=[],AD=[],EDIT=null;
var TIPOS={'04':'RUC','05':'Cédula','06':'Pasaporte','08':'Id. exterior'};
window.grAutoTipo=function(i,t){var v=G(i).value.replace(/\D/g,'');if(!G(t).value&&/^\d+$/.test(G(i).value))G(t).value=v.length===13?'04':v.length===10?'05':''};
window.grNextNum=function(){
  var e=(G('grEstab').value||'001').padStart(3,'0'),p=(G('grPto').value||'001').padStart(3,'0'),mx=0;
  ((D_()||{}).guias||[]).forEach(function(g){if(g.estab===e&&g.pto===p&&+g.sec>mx)mx=+g.sec});
  G('grNum').value=EDIT&&EDIT.num?EDIT.num:e+'-'+p+'-'+String(mx+1).padStart(9,'0')};
window.grNueva=function(){EDIT=null;DET=[];AD=[];
  document.querySelectorAll('#sec-cGuia input:not([readonly]):not([type=checkbox]),#sec-cGuia select').forEach(function(i){if(i.tagName==='SELECT')i.selectedIndex=0;else if(!/grEstab|grPto/.test(i.id))i.value=''});
  G('grFecha').value=G('grIni').value=G('grFin').value=hoy();G('grNomCom').value=(activeCli&&(activeCli.nombreComercial||activeCli.nombre))||'';
  G('grPartida').value=(activeCli&&activeCli.dir)||'';grNextNum();grPaint();G('grEstado').textContent=''};
function grPaint(){
  G('grDet').innerHTML=DET.map(function(r,i){return '<tr><td class="font-mono text-xs">'+E(r.cod)+'</td><td>'+E(r.aux)+'</td><td><input type="number" min="0" step="0.01" value="'+r.cant+'" class="inp" style="width:90px" onchange="DETQ('+i+',this.value)"></td><td>'+E(r.desc)+'</td><td><button class="btn btn-d btn-sm" onclick="DETX('+i+')"><i class="fas fa-trash"></i></button></td></tr>'}).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">No existen productos</td></tr>';
  G('grAd').innerHTML=AD.map(function(r,i){return '<tr><td>'+E(r.n)+'</td><td>'+E(r.v)+'</td><td><button class="btn btn-d btn-sm" onclick="ADX('+i+')"><i class="fas fa-trash"></i></button></td></tr>'}).join('')||'<tr><td colspan=3 class="text-slate-400 text-sm">No existen campos adicionales</td></tr>';
  var dl=G('grProdList');if(dl)dl.innerHTML=((D_()||{}).productos||[]).map(function(p){return '<option value="'+E((p.cod||'')+' — '+(p.nom||''))+'">'}).join('')}
window.DETQ=function(i,v){DET[i].cant=+v||0};window.DETX=function(i){DET.splice(i,1);grPaint()};window.ADX=function(i){AD.splice(i,1);grPaint()};
window.grAddProd=function(){var q=G('grProd').value.trim();if(!q)return;
  var P=((D_()||{}).productos||[]),p=P.find(function(x){return (x.cod||'')+' — '+(x.nom||'')===q})||P.find(function(x){return String(x.cod)===q||String(x.barcode)===q||(x.nom||'').toLowerCase()===q.toLowerCase()});
  DET.push(p?{cod:p.cod||'',aux:p.barcode||'',cant:1,desc:p.nom||''}:{cod:'S/C',aux:'',cant:1,desc:q});G('grProd').value='';grPaint()};
window.grAddAd=function(){var n=G('adN').value.trim(),v=G('adV').value.trim();if(!n||!v){T('Complete nombre y descripción',true);return}AD.push({n:n,v:v});G('adN').value=G('adV').value='';grPaint()};
var _sus=null;
window.grValidarSustento=function(){
  var q=G('csQ').value.trim()||(G('csBuscar').value==='clave'?G('csClave').value.trim():G('csNum').value.trim());if(!q){T('Ingrese el valor a buscar',true);return}
  var v=((D_()||{}).ventas||[]).find(function(x){return G('csBuscar').value==='clave'?x.claveAcceso===q:(x.num===q||String(x.num||'').slice(-q.length)===q)});
  if(!v){T('No se encontró el comprobante en las ventas del ERP. Puede llenar los datos manualmente.',true);_sus=null;return}
  _sus=v;G('csClave').value=v.claveAcceso||'';G('csAut').value=v.autorizacion||v.numAutorizacion||(String(v.claveAcceso||'').length===49?v.claveAcceso:'');
  G('csFecha').value=v.fecha||'';G('csNum').value=v.num||'';G('csEmision').value=v.claveAcceso?'Electrónica':'Física';
  if(!G('deId').value){G('deId').value=v.ident||'';G('deTipo').value=String(v.ident||'').length===13?'04':String(v.ident||'').length===10?'05':'';G('deRazon').value=v.cliente||'';G('deDir').value=v.dir||''}
  T('Comprobante '+(v.num||'')+' validado');if(!DET.length)grDesdeSustento()};
window.grDesdeSustento=function(){if(!_sus){T('Valide primero el comprobante sustento',true);return}
  (_sus.lineas||_sus.detalle||[]).forEach(function(l){var c=+l.cant||+l.cantidad||0;if(c>0)DET.push({cod:l.cod||l.codigo||l.prodId||'S/C',aux:l.barcode||'',cant:c,desc:l.nom||l.desc||l.descripcion||''})});grPaint()};
function val(i){return (G(i).value||'').trim()}
function grCollect(){return{estab:val('grEstab').padStart(3,'0'),pto:val('grPto').padStart(3,'0'),fecha:val('grFecha'),nomCom:val('grNomCom'),
  tr:{id:val('trId'),tipo:val('trTipo'),razon:val('trRazon'),mail:val('trMail'),placa:val('trPlaca').toUpperCase()},
  partida:val('grPartida'),ini:val('grIni'),fin:val('grFin'),
  de:{id:val('deId'),tipo:val('deTipo'),razon:val('deRazon'),dir:val('deDir'),ruta:val('deRuta'),motivo:val('deMotivo'),adu:val('deAdu'),codEst:val('deCodEst')},
  cs:{emision:val('csEmision'),doc:val('csDoc'),clave:val('csClave'),aut:val('csAut'),fecha:val('csFecha'),num:val('csNum')},
  det:DET.map(function(r){return Object.assign({},r)}),ad:AD.map(function(r){return Object.assign({},r)})}}
function grErrores(g){var e=[];
  if(!/^\d{3}$/.test(g.estab)||!/^\d{3}$/.test(g.pto))e.push('Establecimiento y punto de emisión deben tener 3 dígitos');
  if(!g.fecha)e.push('Fecha de emisión');if(!g.tr.id||!g.tr.tipo)e.push('Identificación y tipo del transportista');
  else if(g.tr.tipo==='04'&&!/^\d{13}$/.test(g.tr.id)||g.tr.tipo==='05'&&!/^\d{10}$/.test(g.tr.id))e.push('Identificación del transportista no coincide con su tipo');
  if(!g.tr.razon)e.push('Razón social del transportista');if(g.tr.mail&&!/^\S+@\S+\.\S+$/.test(g.tr.mail))e.push('Correo del transportista inválido');
  if(!/^[A-Z]{3}-?\d{3,4}$/.test(g.tr.placa))e.push('Placa (formato ABC-1234)');
  if(!g.partida)e.push('Dirección de partida');if(!g.ini||!g.fin)e.push('Fechas de inicio y fin de transporte');else if(g.fin<g.ini||g.ini<g.fecha)e.push('Fechas de transporte: inicio ≥ emisión y fin ≥ inicio');
  if(!g.de.id||!g.de.tipo||!g.de.razon||!g.de.dir||!g.de.motivo)e.push('Destinatario: identificación, tipo, razón social, dirección y motivo');
  if(g.cs.doc&&!/^\d{3}-\d{3}-\d{9}$/.test(g.cs.num))e.push('N° de comprobante sustento (001-001-000000001)');
  if(g.cs.doc&&!g.cs.fecha)e.push('Fecha del comprobante sustento');
  if(!g.det.length||g.det.some(function(r){return !(+r.cant>0)}))e.push('Detalle: al menos un producto con cantidad > 0');return e}
var dmy=function(f){var a=String(f||'').split('-');return a.length===3?a[2]+'/'+a[1]+'/'+a[0]:''};
function grXml(g){var c=activeCli,x=function(t,v){return '<'+t+'>'+E(v)+'</'+t+'>'};
  var inf=(g.ad||[]).map(function(a){return '<campoAdicional nombre="'+E(a.n)+'">'+E(a.v)+'</campoAdicional>'}).join('');
  return '<?xml version="1.0" encoding="UTF-8"?><guiaRemision id="comprobante" version="1.1.0"><infoTributaria>'+x('ambiente',g.amb)+x('tipoEmision','1')+x('razonSocial',c.nombre||'')+(g.nomCom?x('nombreComercial',g.nomCom):'')+x('ruc',String(c.ident||'').slice(0,13))+x('claveAcceso',g.clave)+x('codDoc','06')+x('estab',g.estab)+x('ptoEmi',g.pto)+x('secuencial',String(g.sec).padStart(9,'0'))+x('dirMatriz',c.dir||g.partida)+'</infoTributaria>'+
  '<infoGuiaRemision>'+x('dirEstablecimiento',g.partida)+x('dirPartida',g.partida)+x('razonSocialTransportista',g.tr.razon)+x('tipoIdentificacionTransportista',g.tr.tipo)+x('rucTransportista',g.tr.id)+x('obligadoContabilidad',c.obligadoContabilidad?'SI':'NO')+x('fechaIniTransporte',dmy(g.ini))+x('fechaFinTransporte',dmy(g.fin))+x('placa',g.tr.placa)+'</infoGuiaRemision>'+
  '<destinatarios><destinatario>'+x('identificacionDestinatario',g.de.id)+x('razonSocialDestinatario',g.de.razon)+x('dirDestinatario',g.de.dir)+x('motivoTraslado',g.de.motivo)+(g.de.adu?x('docAduaneroUnico',g.de.adu):'')+(g.de.codEst?x('codEstabDestino',g.de.codEst):'')+(g.de.ruta?x('ruta',g.de.ruta):'')+
  (g.cs.doc?x('codDocSustento',g.cs.doc)+x('numDocSustento',g.cs.num)+(g.cs.aut?x('numAutDocSustento',g.cs.aut):'')+x('fechaEmisionDocSustento',dmy(g.cs.fecha)):'')+
  '<detalles>'+g.det.map(function(r){return '<detalle>'+x('codigoInterno',r.cod||'S/C')+(r.aux?x('codigoAdicional',r.aux):'')+x('descripcion',r.desc)+x('cantidad',(+r.cant).toFixed(2))+'</detalle>'}).join('')+'</detalles></destinatario></destinatarios>'+
  (inf?'<infoAdicional>'+inf+'</infoAdicional>':'')+'</guiaRemision>'}
async function grTransmitir(g){
  var cfg=(window.JAVTEFA_V98&&JAVTEFA_V98.fe)||{},url=cfg.proveedorApiUrl;
  if(!url)return{ok:true,local:true};
  if(!navigator.onLine)return{ok:false,error:'Sin conexión a internet'};
  try{var ctrl=new AbortController(),t=setTimeout(function(){ctrl.abort()},cfg.timeoutMs||25000);
    var r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':cfg.proveedorApiKey?'Bearer '+cfg.proveedorApiKey:'','X-Api-Key':cfg.proveedorApiKey||''},
      body:JSON.stringify({codDoc:'06',tipoComprobante:'06',xml:g.xml,claveAcceso:g.clave,ruc:activeCli.ident,ambiente:g.amb,secuencial:g.num}),signal:ctrl.signal});
    clearTimeout(t);var d={};try{d=await r.json()}catch(e){}
    if(!r.ok)return{ok:false,error:d.message||d.error||'HTTP '+r.status};
    return{ok:true,aut:d.autorizacion||d.numeroAutorizacion||null}}catch(e){return{ok:false,error:String(e.message||e)}}}
window.grGuardar=async function(firmar){
  if(!activeCli)return;var d=D_();d.guias=d.guias||[];var g=grCollect();
  g.num=EDIT&&EDIT.num||G('grNum').value;g.sec=+g.num.split('-')[2]||1;g.id=EDIT?EDIT.id:Date.now();
  g.origen=g.partida;g.destino=g.de.dir;g.motivo=g.de.motivo;g.trans=g.tr.razon+' · '+g.tr.placa;g.detalle=g.det.map(function(r){return r.cant+' x '+r.desc}).join('; ');
  if(firmar){var er=grErrores(g);if(er.length){T('Falta/ajuste: '+er.join(' · '),true);return}
    g.amb=(activeCli.ambienteFE==='1'||activeCli.ambienteFE==='2')?activeCli.ambienteFE:'1';
    g.clave=generarClaveAccesoSRI(g.fecha,'06',activeCli.ident,g.amb,g.estab,g.pto,g.sec);g.xml=grXml(g);
    var r=await grTransmitir(g);
    g.estado=r.ok?(r.local?'GENERADA':(r.aut?'AUTORIZADA':'ENVIADA')):'ERROR';g.autorizacion=r.aut||null;g.error=r.error||'';
    T(r.ok?(r.local?'Guía '+g.num+' generada (XML + clave). Cárguela en el Facturador SRI o configure proveedor FE.':'Guía '+g.num+' '+g.estado.toLowerCase()):'No se pudo enviar: '+r.error+' (queda ERROR, reintente)',!r.ok)}
  else{g.estado='BORRADOR';if(!g.de.razon&&!g.tr.razon&&!g.det.length){T('Complete al menos transportista, destinatario o productos',true);return}T('Borrador '+g.num+' guardado')}
  var i=d.guias.findIndex(function(x){return x.id===g.id});if(i>=0)d.guias[i]=g;else d.guias.push(g);
  bit('Guía remisión',g.num+' · '+g.estado);sv();EDIT=g;G('grEstado').textContent='Guía '+g.num+' · '+g.estado+(g.clave?' · Clave: '+g.clave:'');window.rGuiaRemision()};
window.svGuiaRemision=function(){window.grGuardar(false)};
window.grEditar=function(id){var g=D_().guias.find(function(x){return x.id==id});if(!g||!g.tr){T('Guía antigua: cree una nueva con el formulario completo',true);return}
  EDIT=g;var s=function(i,v){G(i).value=v==null?'':v};
  s('grFecha',g.fecha);s('grEstab',g.estab);s('grPto',g.pto);s('grNomCom',g.nomCom);s('trId',g.tr.id);s('trTipo',g.tr.tipo);s('trRazon',g.tr.razon);s('trMail',g.tr.mail);s('trPlaca',g.tr.placa);
  s('grPartida',g.partida);s('grIni',g.ini);s('grFin',g.fin);s('deId',g.de.id);s('deTipo',g.de.tipo);s('deRazon',g.de.razon);s('deDir',g.de.dir);s('deRuta',g.de.ruta);s('deMotivo',g.de.motivo);s('deAdu',g.de.adu);s('deCodEst',g.de.codEst);
  s('csEmision',g.cs.emision);s('csDoc',g.cs.doc);s('csClave',g.cs.clave);s('csAut',g.cs.aut);s('csFecha',g.cs.fecha);s('csNum',g.cs.num);
  DET=g.det.map(function(r){return Object.assign({},r)});AD=(g.ad||[]).map(function(r){return Object.assign({},r)});s('grNum',g.num);grPaint();window.scrollTo({top:0,behavior:'smooth'})};
function grGet(id){return D_().guias.find(function(x){return x.id==id})}
window.grXmlDl=function(id){var g=grGet(id);if(!g||!g.xml){T('Firme/genere la guía primero',true);return}
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([g.xml],{type:'text/xml'}));a.download='guia_'+g.clave+'.xml';a.click()};
window.grPdf=function(id){var g=grGet(id);if(!g||!g.tr){T('Guía sin datos completos',true);return}
  var doc=PDFX.nuevo({titulo:'Guía de remisión',sub:'N° '+g.num+(g.clave?' · Clave: '+g.clave:''),periodo:g.fecha});if(!doc)return;PDFX.contribuyente(doc);
  PDFX.seccion(doc,'Transportista y traslado');PDFX.tabla(doc,['Campo','Valor'],[['Transportista',g.tr.razon+' ('+(TIPOS[g.tr.tipo]||'')+' '+g.tr.id+')'],['Placa',g.tr.placa],['Dirección de partida',g.partida],['Inicio / fin de transporte',dmy(g.ini)+' → '+dmy(g.fin)]]);
  PDFX.seccion(doc,'Destinatario');PDFX.tabla(doc,['Campo','Valor'],[['Destinatario',g.de.razon+' ('+g.de.id+')'],['Dirección destino',g.de.dir],['Motivo',g.de.motivo],['Ruta',g.de.ruta||'—'],['Doc. sustento',g.cs.doc?(g.cs.num+' · '+dmy(g.cs.fecha)):'—'],['Autorización sustento',g.cs.aut||'—']]);
  PDFX.seccion(doc,'Detalle de productos');PDFX.tabla(doc,['Código','Aux.','Cantidad','Descripción'],g.det.map(function(r){return [r.cod,r.aux||'',String(r.cant),r.desc]}));
  PDFX.guardar(doc,'guia_'+g.num+'.pdf','PDF guía generado')};
window.grCopiar=function(){var g=EDIT&&EDIT.tr?EDIT:grCollect();
  var t=['GUÍA DE REMISIÓN — datos para el Facturador SRI','Establecimiento: '+g.estab+' | Punto de emisión: '+g.pto,'Transportista: '+g.tr.id+' ('+(TIPOS[g.tr.tipo]||'')+') '+g.tr.razon+' | '+g.tr.mail+' | Placa '+g.tr.placa,
    'Dirección de partida: '+g.partida+' | Inicio: '+g.ini+' | Fin: '+g.fin,'Destinatario: '+g.de.id+' '+g.de.razon+' | Destino: '+g.de.dir+' | Ruta: '+g.de.ruta+' | Motivo: '+g.de.motivo,
    'Sustento: '+(g.cs.doc||'—')+' '+g.cs.num+' | Aut: '+g.cs.aut+' | Fecha: '+g.cs.fecha,'PRODUCTOS:'].concat(g.det.map(function(r){return '  '+r.cod+' | '+(r.aux||'')+' | '+r.cant+' | '+r.desc})).join('\n');
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){T('Datos copiados')},function(){prompt('Copie los datos:',t)})};
window.grAbrirFacturador=function(){window.open('https://facturadorsri.sri.gob.ec/portal-facturadorsri-internet/pages/inicio.html','_blank','noopener')};
window.grReintentar=async function(id){var g=grGet(id);if(!g||!g.xml)return;var r=await grTransmitir(g);g.estado=r.ok?(r.local?'GENERADA':(r.aut?'AUTORIZADA':'ENVIADA')):'ERROR';g.autorizacion=r.aut||null;g.error=r.error||'';sv();window.rGuiaRemision();T(r.ok?'Estado: '+g.estado:'Error: '+r.error,!r.ok)};
window.grDel=function(id){var d=D_(),g=grGet(id);if(!g||g.estado!=='BORRADOR'&&g.estado!=='ERROR'){T('Solo se eliminan borradores o guías con error',true);return}if(!confirm('¿Eliminar '+g.num+'?'))return;d.guias=d.guias.filter(function(x){return x.id!=id});sv();window.rGuiaRemision()};
window.rGuiaRemision=function(){
  if(!activeCli||!G('grTabla'))return;var sp=G('grSoloPend')&&G('grSoloPend').checked,L=(D_().guias||[]).slice().reverse();
  if(sp)L=L.filter(function(g){return !/AUTORIZADA/.test(g.estado||'')});
  var col={BORRADOR:'b-i',GENERADA:'b-w',ENVIADA:'b-w',AUTORIZADA:'b-ok',ERROR:'b-e'};
  G('grTabla').innerHTML=L.map(function(g){var nu=g.tr?1:0;return '<tr><td>'+E(g.fecha)+'</td><td class="font-mono text-xs">'+E(g.num||'—')+'</td><td>'+E(g.de?g.de.razon:g.destino)+'</td><td>'+E(g.motivo)+'</td><td><span class="badge '+(col[g.estado]||'b-i')+'" title="'+E(g.error||'')+'">'+E(g.estado||'REGISTRADA')+'</span></td>'+
    '<td class="whitespace-nowrap">'+(nu?'<button class="btn btn-o btn-sm" title="Editar" onclick="grEditar('+g.id+')"><i class="fas fa-pen"></i></button> <button class="btn btn-o btn-sm" title="PDF" onclick="grPdf('+g.id+')"><i class="fas fa-file-pdf"></i></button> '+(g.xml?'<button class="btn btn-o btn-sm" title="XML" onclick="grXmlDl('+g.id+')"><i class="fas fa-code"></i></button> ':'')+(g.estado==='ERROR'||g.estado==='GENERADA'?'<button class="btn btn-o btn-sm" title="Reintentar envío" onclick="grReintentar('+g.id+')"><i class="fas fa-rotate"></i></button> ':'')+'<button class="btn btn-d btn-sm" onclick="grDel('+g.id+')"><i class="fas fa-trash"></i></button>':'')+'</td></tr>'}).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin guías</td></tr>';
  if(!EDIT&&!G('grPartida').value)window.grNueva();grPaint()};
var st=document.createElement('style');st.textContent='.gr-h{background:#0c4a9e;color:#fff;font-weight:700;font-size:.8rem;padding:.35rem .75rem;border-radius:.25rem;margin-bottom:.6rem}';document.head.appendChild(st);

/* Bridge Firmas → Facturación P12 (v10.7): cruza POR CLIENTE (identificación) y no depende del cliente activo */
window.addEventListener('message',function(ev){
  try{
    if(!ev.data||ev.data.type!=='JAVTEFA_FIRMAS_P12')return;
    var fr=document.getElementById('firmasModuleFrame');
    if(!fr||ev.source!==fr.contentWindow)return;          // solo acepta mensajes del módulo Firmas embebido
    FirmasBridge.recibir(ev.data);
  }catch(e){console.warn('bridge firmas',e)}
});
(function(){
  var fr=document.getElementById('firmasModuleFrame');
  if(fr)fr.addEventListener('load',function(){setTimeout(function(){try{FirmasBridge.syncTodos({silent:true})}catch(e){}},800)});
  var _entrarFB=window.entrarCliente;
  if(typeof _entrarFB==='function'&&!_entrarFB._fb){
    window.entrarCliente=function(){var r=_entrarFB.apply(this,arguments);try{if(typeof activeCli!=='undefined'&&activeCli)FirmasBridge.sync(activeCli)}catch(e){}return r};
    window.entrarCliente._fb=true;
  }
})();

console.log('JAVTEFA v10.7 · cruce Firmas⇄Facturación · v10.6 · ESC modales · PDF AF · cierre de caja · guía SRI');
})();

