/* js/modulos-19-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 19006-19204 ==== */
/* ===== JAVTEFA v6.52 · Cliente en ventas (completar/editar + enriquecer con XML) y REVISIÓN NORMATIVA ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var PLACE='Cliente no indicado (TXT SRI)';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
/* ---------- validadores Ecuador ---------- */
function cedulaOk(c){
  if(!/^\d{10}$/.test(c))return false;var p=+c.slice(0,2);if(p<1||(p>24&&p!==30))return false;if(+c[2]>5)return false;
  var s=0;for(var i=0;i<9;i++){var x=(+c[i])*(i%2===0?2:1);if(x>9)x-=9;s+=x}return ((10-s%10)%10)===+c[9];
}
function m11(s,w){var sum=0;for(var i=0;i<w.length;i++)sum+=(+s[i])*w[i];var r=11-(sum%11);return r===11?0:(r===10?-1:r)}
function rucOk(r){
  if(!/^\d{13}$/.test(r))return false;var t=+r[2];
  if(t<6)return cedulaOk(r.slice(0,10))&&r.slice(10)!=='000';
  if(t===6)return m11(r.slice(0,8),[3,2,7,6,5,4,3,2])===+r[8]&&r.slice(9)!=='0000';
  if(t===9)return m11(r.slice(0,9),[4,3,2,7,6,5,4,3,2])===+r[9]&&r.slice(10)!=='000';
  return false;
}
function tipoIdDe(id){
  if(id==='9999999999999')return'CONSUMIDOR_FINAL';
  if(/^\d{13}$/.test(id))return'RUC';if(/^\d{10}$/.test(id))return'CEDULA';return'PASAPORTE';
}
window._idValida=function(id){id=String(id||'').trim();if(id==='9999999999999')return true;if(/^\d{13}$/.test(id))return rucOk(id);if(/^\d{10}$/.test(id))return cedulaOk(id);return id.length>=5};
/* ---------- dígito verificador de la clave de acceso (módulo 11, ficha técnica SRI) ---------- */
function dv11(s48){var w=2,sum=0;for(var i=s48.length-1;i>=0;i--){sum+=(+s48[i])*w;w=w===7?2:w+1}var d=11-(sum%11);return d===11?0:(d===10?1:d)}
function infoClave(c){
  c=String(c||'').replace(/\D/g,'');if(c.length!==49)return null;
  return{fecha:c.slice(4,8)+'-'+c.slice(2,4)+'-'+c.slice(0,2),tipo:c.slice(8,10),ruc:c.slice(10,23),amb:c.charAt(23),
    num:c.slice(24,27)+'-'+c.slice(27,30)+'-'+c.slice(30,39),estab:c.slice(24,27),pto:c.slice(27,30),sec:+c.slice(30,39),dvOk:dv11(c.slice(0,48))===+c.charAt(48)};
}
window._infoClave=infoClave;
/* ---------- modal genérico ---------- */
function modal(id,html){
  var o=$(id);if(o)o.remove();var m=document.createElement('div');m.id=id;
  m.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  m.innerHTML='<div style="background:#fff;border-radius:12px;max-width:1000px;width:100%;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.35)">'+html+'</div>';
  document.body.appendChild(m);return m;
}
/* ---------- 1. CLIENTE EN VENTAS ---------- */
function ventaPorId(id){return((activeCli&&activeCli.contData.ventas)||[]).find(function(v){return String(v.id)===String(id)})}
window._clieEditar=function(id){
  var v=ventaPorId(id);if(!v)return;
  var falta=!v.cliente||v.cliente===PLACE;
  modal('clieModal','<h3 class="font-bold text-navy-900 mb-2"><i class="fas fa-user-edit"></i> Cliente de la factura '+esc(v.num)+'</h3>'+
   '<div class="grid gap-2" style="grid-template-columns:1fr 2fr"><div><label class="lbl">Identificación (cédula / RUC / pasaporte)</label><input id="clId" class="inp" value="'+esc(v.ident||'')+'" oninput="_clieBuscar()"></div>'+
   '<div><label class="lbl">Razón social / Nombres</label><input id="clNom" class="inp" value="'+esc(falta?'':v.cliente)+'"></div>'+
   '<div><label class="lbl">Dirección</label><input id="clDir" class="inp" value="'+esc(v.dir||'')+'"></div><div><label class="lbl">Correo</label><input id="clMail" class="inp" value="'+esc(v.email||'')+'"></div></div>'+
   '<p id="clMsg" class="text-xs mt-2 text-slate-500">Si la identificación ya existe en su base de clientes o en otras ventas, el nombre se completa solo.</p>'+
   '<label class="flex items-center gap-2 text-xs mt-2"><input type="checkbox" id="clTodas"> Aplicar también a las demás ventas sin cliente que tengan esta misma identificación</label>'+
   '<div class="flex gap-2 mt-3"><button class="btn btn-g btn-sm" onclick="_clieGuardar('+JSON.stringify(v.id)+')"><i class="fas fa-save"></i> Guardar</button><button class="btn btn-o btn-sm" onclick="document.getElementById(\'clieModal\').remove()">Cancelar</button></div>');
  _clieBuscar();
};
window._clieBuscar=function(){
  var id=($('clId')||{}).value||'';id=id.trim();var msg=$('clMsg'),nom=$('clNom');if(!msg)return;
  if(id.length>=5){
    var c=(activeCli.contData.clientesFact||[]).find(function(x){return x.ident===id});
    var o=!c&&(activeCli.contData.ventas||[]).find(function(x){return x.ident===id&&x.cliente&&x.cliente!==PLACE});
    var nm=c?c.nombre:(o?o.cliente:'');
    if(nm&&nom&&!nom.value){nom.value=nm;if(c){if($('clDir')&&!$('clDir').value)$('clDir').value=c.dir||'';if($('clMail')&&!$('clMail').value)$('clMail').value=c.email||''}}
    var ok=window._idValida(id);msg.className='text-xs mt-2 '+(ok?'text-emerald-700':'text-red-700');
    msg.textContent=ok?('Identificación válida ('+tipoIdDe(id)+')'+(nm?' · cliente encontrado':'')):'La identificación no pasa la validación del dígito verificador (cédula/RUC). Revísela.';
  }
};
window._clieGuardar=function(id){
  var v=ventaPorId(id);if(!v)return;
  var ident=($('clId').value||'').trim(),nom=($('clNom').value||'').trim();
  if(!ident||!nom){toast('Ingrese identificación y nombre del cliente',true);return}
  if(!window._idValida(ident)&&!confirm('La identificación no es válida según su dígito verificador. ¿Guardar de todos modos?'))return;
  var dir=($('clDir').value||'').trim(),mail=($('clMail').value||'').trim(),tipo=tipoIdDe(ident);
  var aplicar=function(x){x.cliente=nom;x.ident=ident;x.tipoId=tipo;if(dir)x.dir=dir;if(mail)x.email=mail};
  aplicar(v);var n=1;
  if($('clTodas')&&$('clTodas').checked)(activeCli.contData.ventas||[]).forEach(function(x){if(x!==v&&x.ident===ident&&(!x.cliente||x.cliente===PLACE)){aplicar(x);n++}});
  var L=activeCli.contData.clientesFact=activeCli.contData.clientesFact||[];
  var c=L.find(function(x){return x.ident===ident});
  if(c){c.nombre=nom;c.tipoId=tipo;if(dir)c.dir=dir;if(mail)c.email=mail}else L.push({ident:ident,tipoId:tipo,nombre:nom,dir:dir,email:mail,tel:''});
  if(typeof bit==='function')bit('Cliente en venta',v.num+' → '+nom);
  sv();$('clieModal').remove();rVentas();toast('Cliente guardado en '+n+' venta(s)');
};
function decorar(){
  var tb=$('ventasTabla');if(!tb||!activeCli)return;
  Array.prototype.forEach.call(tb.querySelectorAll('tr'),function(tr){
    var m=/delVenta\((\d+)\)/.exec(tr.innerHTML);if(!m)return;var v=ventaPorId(m[1]);if(!v)return;
    var td=tr.children[3];if(!td||td.getAttribute('data-dec'))return;td.setAttribute('data-dec','1');
    var falta=!v.cliente||v.cliente===PLACE||!v.ident;
    td.innerHTML='<div>'+(falta&&(!v.cliente||v.cliente===PLACE)?'<span class="text-amber-700">Sin cliente</span>':td.innerHTML)+'</div>'+(v.ident?'<div class="text-[10px] text-slate-500">'+esc(v.ident)+'</div>':'')+
      '<a href="#" class="text-[10px] underline" style="color:#0369a1" onclick="_clieEditar('+m[1]+');return false"><i class="fas fa-pen"></i> '+(falta?'Completar cliente':'Editar cliente')+'</a>';
  });
  /* botón de revisión normativa junto al importador */
  var par=$('impEmitStatus');
  if(par&&!$('btnRevNorm')){var b=document.createElement('button');b.id='btnRevNorm';b.type='button';b.className='btn btn-n btn-sm mt-2';b.innerHTML='<i class="fas fa-clipboard-check"></i> Revisión de consistencia y normativa SRI';b.onclick=function(){window.revisionNormativa()};par.parentNode.insertBefore(b,par.nextSibling)}
}
var _rv=window.rVentas;
window.rVentas=function(){var r=typeof _rv==='function'?_rv.apply(this,arguments):undefined;try{decorar()}catch(e){console.warn(e)}return r};
/* ---------- XML: completa cliente/ident/líneas de ventas ya cargadas por TXT ---------- */
var _cx=window.confirmarImportXmlVentas;
window.confirmarImportXmlVentas=function(){
  var en=0;
  try{
    (window._xmlVentasPendientes||[]).forEach(function(rec){
      var v=((activeCli&&activeCli.contData.ventas)||[]).find(function(x){return(rec.claveAcceso&&x.claveAcceso===rec.claveAcceso)||(rec.num&&x.num===rec.num&&x.fecha===rec.fecha)});
      if(!v)return;var ch=false;
      if((!v.cliente||v.cliente===PLACE)&&rec.cliente){v.cliente=rec.cliente;ch=true}
      if(!v.ident&&rec.ident){v.ident=rec.ident;v.tipoId=tipoIdDe(rec.ident);ch=true}
      if((!v.lineas||!v.lineas.length)&&rec.lineas&&rec.lineas.length){v.lineas=rec.lineas;ch=true}
      if(rec.xmlRaw&&!v.xmlRaw){v.xmlRaw=rec.xmlRaw;ch=true}
      if(ch)en++;
    });
  }catch(e){console.warn(e)}
  var r=typeof _cx==='function'?_cx.apply(this,arguments):undefined;
  if(en){try{sv();rVentas();toast(en+' ventas completadas con los datos del cliente del XML')}catch(e){}}
  return r;
};
/* ---------- 2. REVISIÓN DE CONSISTENCIA Y NORMATIVA ---------- */
var TARIFAS=[0.05,0.08,0.12,0.13,0.14,0.15];
function tarifaOk(base,iva){return TARIFAS.some(function(t){return Math.abs(r2(base*t)-iva)<=0.02})}
window.revisionNormativa=function(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  var d=activeCli.contData,H=[];
  function add(sev,mod,doc,txt,norma){H.push({sev:sev,mod:mod,doc:doc,txt:txt,norma:norma})}
  var rucC=String(activeCli.ident||'').replace(/\D/g,'');
  var lim=null;try{lim=limiteConsumidorFinal()}catch(e){}
  var seen={},vs=(d.ventas||[]).filter(function(v){return v.estado!=='ANULADA'}),seqs={};
  vs.forEach(function(v){
    var doc=(v.num||'—')+' · '+(v.fecha||'');
    var b=+v.base||0,b0=+v.base0||0,iv=+v.iva||0,t=+v.total||0;
    if(Math.abs(r2(b+b0+iv)-r2(t))>0.011)add('ALTA','Ventas',doc,'Base + IVA ('+r2(b+b0+iv).toFixed(2)+') no coincide con el total ('+r2(t).toFixed(2)+').','Ficha técnica SRI: totales del comprobante');
    if(b>0&&iv===0)add('ALTA','Ventas',doc,'Base gravada con IVA en 0: el IVA no se está cruzando.','Ficha técnica SRI, Tabla 17 (tarifas de IVA)');
    else if(b>0&&iv>0&&!tarifaOk(b,iv))add('ALTA','Ventas',doc,'El IVA ('+iv.toFixed(2)+') no corresponde a ninguna tarifa vigente sobre la base '+b.toFixed(2)+'.','Ficha técnica SRI, Tabla 17');
    if(v.ivaEstimado)add('MEDIA','Ventas',doc,'IVA estimado (el TXT no traía IVA). Cargue el XML autorizado para valores exactos.','Exactitud de la declaración F104');
    if(!v.cliente||v.cliente===PLACE||!v.ident)add('MEDIA','Ventas',doc,'Falta identificar al adquirente (cliente/identificación).','Ficha técnica SRI, Tabla 6: identificación del comprador obligatoria; Reglamento de Comprobantes de Venta, art. 11 y 18');
    else if(!window._idValida(v.ident))add('MEDIA','Ventas',doc,'Identificación del cliente inválida ('+v.ident+').','Ficha técnica SRI, Tabla 6');
    if(v.ident==='9999999999999'&&lim&&t>lim.max)add('MEDIA','Ventas',doc,'Factura a consumidor final por '+t.toFixed(2)+' supera el límite configurado en el ERP ('+lim.max.toFixed(2)+').','Verifique el monto máximo vigente (ficha técnica SRI v2.22 lo actualizó)');
    var ck=String(v.claveAcceso||v.nroAuth||'').replace(/\D/g,''),ic=infoClave(ck);
    if(!ck)add('ALTA','Ventas',doc,'Sin clave de acceso/autorización: el ERP no emite ni autoriza comprobantes electrónicos; confirme que exista autorizado en el SRI.','Reglamento de Comprobantes de Venta; ficha técnica SRI (emisión en esquema electrónico)');
    else if(!ic)add('ALTA','Ventas',doc,'La clave de acceso no tiene 49 dígitos.','Ficha técnica SRI, Tabla 1');
    else{
      if(!ic.dvOk)add('ALTA','Ventas',doc,'Dígito verificador (módulo 11) de la clave de acceso incorrecto.','Ficha técnica SRI: dígito verificador módulo 11');
      if(ic.amb!=='2')add('ALTA','Ventas',doc,'La clave es de ambiente de PRUEBAS: no es un comprobante válido para la contabilidad/declaración.','Ficha técnica SRI, Tabla 4');
      if(rucC&&ic.ruc!==rucC)add('ALTA','Ventas',doc,'El RUC de la clave ('+ic.ruc+') no es el del contribuyente.','Ficha técnica SRI, Tabla 1');
      if(ic.tipo!=='01'&&ic.tipo!=='03')add('MEDIA','Ventas',doc,'La clave corresponde a un comprobante tipo '+ic.tipo+' (no factura).','Ficha técnica SRI, Tabla 3');
      if(v.fecha&&ic.fecha!==String(v.fecha).slice(0,10))add('MEDIA','Ventas',doc,'La fecha de la clave ('+ic.fecha+') difiere de la fecha registrada.','Ficha técnica SRI, Tabla 1');
      if(v.num&&ic.num!==v.num)add('MEDIA','Ventas',doc,'El número de la clave ('+ic.num+') difiere del número registrado.','Ficha técnica SRI, Tabla 1');
      var k=ic.estab+'-'+ic.pto;(seqs[k]=seqs[k]||[]).push(ic.sec);
    }
    var key=ck||('N'+v.num+v.fecha);if(seen[key])add('ALTA','Ventas',doc,'Factura duplicada en el registro.','Control de integridad');seen[key]=1;
  });
  Object.keys(seqs).forEach(function(k){
    var a=seqs[k].slice().sort(function(x,y){return x-y}),miss=[];
    for(var i=a[0];i<=a[a.length-1];i++)if(a.indexOf(i)<0)miss.push(i);
    if(miss.length)add('INFO','Ventas','Serie '+k,miss.length+' secuencial(es) sin registrar entre el '+a[0]+' y el '+a[a.length-1]+': '+miss.slice(0,12).join(', ')+(miss.length>12?'…':'')+'. Verifique si faltan cargar o fueron anuladas.','Reglamento de Comprobantes de Venta: numeración secuencial');
  });
  var seenC={};
  (d.compras||[]).forEach(function(g){
    var doc=(g.num||'—')+' · '+(g.prov||'')+' · '+(g.fecha||'');
    var b=+g.base||0,b0=+g.base0||0,iv=+g.iva||0,t=+g.total||0;
    if(Math.abs(r2(b+b0+iv)-r2(t))>0.011)add('ALTA','Compras',doc,'Base + IVA ('+r2(b+b0+iv).toFixed(2)+') no coincide con el total ('+r2(t).toFixed(2)+').','Sustento del crédito tributario');
    if(b>0&&iv>0&&!tarifaOk(b,iv))add('ALTA','Compras',doc,'El IVA ('+iv.toFixed(2)+') no corresponde a una tarifa vigente sobre la base '+b.toFixed(2)+'.','Ficha técnica SRI, Tabla 17');
    var ck=String(g.claveAcceso||'').replace(/\D/g,''),ic=infoClave(ck);
    if(ic){
      if(!ic.dvOk)add('ALTA','Compras',doc,'Dígito verificador de la clave de acceso incorrecto.','Ficha técnica SRI: módulo 11');
      if(ic.amb!=='2')add('ALTA','Compras',doc,'Clave de ambiente de PRUEBAS.','Ficha técnica SRI, Tabla 4');
      if(g.provIdent&&ic.ruc!==String(g.provIdent))add('MEDIA','Compras',doc,'El RUC de la clave ('+ic.ruc+') difiere del RUC del proveedor ('+g.provIdent+').','Ficha técnica SRI, Tabla 1');
    }
    var cl=(typeof clasifDe==='function')?clasifDe(g):(g.clasificacion||'');
    if(cl==='NEGOCIO'&&g.idReceptor&&rucC&&String(g.idReceptor)!==rucC)add('MEDIA','Compras',doc,'Clasificada como negocio pero el receptor ('+g.idReceptor+') no es el RUC del contribuyente: no da derecho a crédito tributario.','LRTI: crédito tributario solo con comprobantes a nombre del contribuyente');
    if(cl==='REVISAR')add('INFO','Compras',doc,'Pendiente de clasificar (negocio / personal).','Control interno');
    var key=ck||('N'+g.num+g.provIdent);if(seenC[key])add('ALTA','Compras',doc,'Compra duplicada.','Control de integridad');seenC[key]=1;
  });
  (d.retenciones||[]).forEach(function(r){
    var doc=(r.num||r.numComp||'—')+' · '+(r.contraparte||'')+' · '+(r.fecha||'');
    if(!/recibida/i.test(r.tipo||''))return;
    var tv=(+r.retIva||0)+(+r.retRenta||0)+(+r.retIsd||0);
    if(tv<=0)add('ALTA','Retenciones',doc,'Retención recibida SIN valores: el F104 y la renta quedarán incompletos. Cargue el XML o complete los valores del RIDE (botón ✎ en Retenciones).','Ficha técnica SRI, Tablas 19-20; LRTI: crédito tributario');
    else if(+r.retIsd>0)add('INFO','Retenciones',doc,'ISD retenido '+r2(r.retIsd).toFixed(2)+': se lleva como '+(r.isdTrat==='GASTO'?'gasto ISD':'crédito tributario ISD')+', no como retención de renta. Confirme el tratamiento con su contador.','Ficha técnica SRI, Tabla 19 (código 6 = ISD)');
  });
  if(/rimpe/i.test(String(activeCli.regimen||'')))add('INFO','Régimen','RIMPE','Los comprobantes deben incluir la leyenda «Contribuyente RIMPE - Emprendedor» o «Contribuyente RIMPE Negocio Popular». Emprendedores emiten solo en esquema electrónico; las notas de venta son solo de Negocios Populares.','Resolución NAC-DGERCGC24-00000027, art. 6');
  var orden={ALTA:0,MEDIA:1,INFO:2};H.sort(function(a,b){return orden[a.sev]-orden[b.sev]});
  var cnt={ALTA:0,MEDIA:0,INFO:0};H.forEach(function(h){cnt[h.sev]++});
  var col={ALTA:'#b91c1c',MEDIA:'#b45309',INFO:'#0369a1'};
  var filas=H.slice(0,500).map(function(h){return'<tr><td><b style="color:'+col[h.sev]+'">'+h.sev+'</b></td><td class="text-xs">'+h.mod+'</td><td class="text-xs font-mono">'+esc(h.doc)+'</td><td class="text-xs">'+esc(h.txt)+'</td><td class="text-[10px] text-slate-500">'+esc(h.norma)+'</td></tr>'}).join('');
  window._revNormData=H;
  modal('revModal','<div class="flex items-center justify-between mb-2"><h3 class="font-bold text-navy-900"><i class="fas fa-clipboard-check"></i> Revisión de consistencia y normativa · '+esc(activeCli.nombre)+'</h3><button class="btn btn-o btn-sm" onclick="document.getElementById(\'revModal\').remove()">✕</button></div>'+
   '<p class="text-xs mb-2">Revisadas <b>'+vs.length+'</b> ventas y <b>'+(d.compras||[]).length+'</b> compras. Hallazgos: <b style="color:#b91c1c">'+cnt.ALTA+' altos</b> · <b style="color:#b45309">'+cnt.MEDIA+' medios</b> · <b style="color:#0369a1">'+cnt.INFO+' informativos</b>.</p>'+
   (H.length?'<div class="overflow-x-auto" style="max-height:55vh;overflow-y:auto"><table class="tbl text-xs"><thead><tr><th>Nivel</th><th>Módulo</th><th>Documento</th><th>Hallazgo</th><th>Base normativa</th></tr></thead><tbody>'+filas+'</tbody></table></div>':'<div class="alert-g show">Sin hallazgos: los datos son consistentes con los controles revisados.</div>')+
   '<div class="flex gap-2 mt-3"><button class="btn btn-o btn-sm" onclick="_revCsv()"><i class="fas fa-file-csv"></i> Descargar CSV</button><button class="btn btn-o btn-sm" onclick="document.getElementById(\'revModal\').remove()">Cerrar</button></div>'+
   '<p class="text-[10px] text-slate-500 mt-2">Los controles se basan en la ficha técnica de comprobantes electrónicos SRI (v2.27), el Reglamento de Comprobantes de Venta y la Res. NAC-DGERCGC24-00000027. Es una ayuda de control interno: no reemplaza la validación del SRI ni el criterio profesional.</p>');
};
window._revCsv=function(){
  var q=function(s){return'"'+String(s).replace(/"/g,'""')+'"'};
  var csv='Nivel;Modulo;Documento;Hallazgo;Base normativa\n'+(window._revNormData||[]).map(function(h){return[h.sev,h.mod,h.doc,h.txt,h.norma].map(q).join(';')}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='revision_normativa_'+(activeCli.ident||'')+'.csv';document.body.appendChild(a);a.click();a.remove();
};
console.log('JAVTEFA v6.52 OK — cliente en ventas + revisión normativa');
})();

