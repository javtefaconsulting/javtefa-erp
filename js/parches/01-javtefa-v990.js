/* js/parches/01-javtefa-v990.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 30730-33522 id=javtefa-v990 ==== */
/* ===== JAVTEFA v9.9.0 · Facturación sin duplicados · Preview con valores · Pruebas SRI sin firma · Bancarización ventas+compras · Inspector ===== */
(function(){
'use strict';
function AC(){try{return (typeof window.getActiveCli==='function'&&window.getActiveCli())||(typeof activeCli!=='undefined'?activeCli:null)}catch(e){return null}}
function $id(i){return document.getElementById(i)}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function R2(x){return Math.round((Number(x)+Number.EPSILON)*100)/100}
function M(n){return '$'+Number(n||0).toFixed(2)}
function T(m,er){try{toast(m,er)}catch(e){try{console.log(m)}catch(e2){}}}
function UMB(){try{if(window.NORM&&NORM.BANCARIZACION_MIN)return +NORM.BANCARIZACION_MIN||500}catch(e){}return 500}
function SV(){try{if(typeof sv==='function')sv()}catch(e){}}

/* ---------- 1) PRUEBAS SRI SIN FIRMA P12 ---------- */
window.esPruebaSinFirma=function(){
  var c=AC();if(!c)return false;
  var f=c.contData&&c.contData.firmaP12;var tiene=!!(f&&f.data);
  return !tiene&&String(c.ambienteFE||'0')==='1';
};
var _vf=window.validarFirmaSRI;
if(typeof _vf==='function'&&!_vf._v990){
  window.validarFirmaSRI=function(silent){
    if(silent===true&&window.esPruebaSinFirma())return{ok:true,msg:'Ambiente PRUEBAS: emisión simulada sin firma P12',simulada:true};
    return _vf.apply(this,arguments);
  };
  window.validarFirmaSRI._v990=true;
}

/* ---------- 2) Forma de pago SRI (tabla 24) ---------- */
window.codFormaPagoSRI=function(pago,tipo){
  var p=String(pago||'').toLowerCase(),t=String(tipo||'').toLowerCase();
  if(!p&&!t)return '01';
  if(/efectivo/.test(p))return '01';
  if(/compens/.test(p+t))return '15';
  if(/endoso/.test(p+t))return '21';
  if(/prepago/.test(p+t))return '18';
  if(/dinero electr/.test(p+t))return '17';
  if(/d[eé]bito autom/.test(t))return '20';
  if(/d[eé]bito/.test(p+t))return '16';
  if(/tarjeta/.test(p+t))return '19';
  return '20';
};

/* ---------- 3) Normalizador de venta (líneas guardadas usan precio/sub; impresión usa punit/subtotal) ---------- */
function normVenta(v){
  if(!v)return v;
  var o=Object.assign({},v);
  o.lineas=(v.lineas||[]).map(function(l){
    var c=+l.cant||0;
    var p=+((l.punit!=null&&l.punit!=='')?l.punit:l.precio)||0;
    var s=(l.subtotal!=null&&l.subtotal!=='')?+l.subtotal:((l.sub!=null&&l.sub!=='')?+l.sub:c*p);
    return Object.assign({},l,{cant:c,punit:p,subtotal:R2(s)});
  });
  o.cliIdent=o.cliIdent||o.ident;
  o.base15=(o.base15!=null)?o.base15:o.base;
  o.estadoFE=o.estadoFE||o.estadoSRI;
  return o;
}
window.normVentaImpresion=normVenta;
function esPruebaVenta(v){
  return !!(v&&(v.pruebaSinFirma||String(v.estadoSRI||v.estadoFE||'')==='PRUEBA_SIN_FIRMA'||(String(v.ambienteSRI||v.ambiente||'')==='1'&&!v.firmaElectronica)));
}
function ambTxt(v){var a=String(v.ambienteSRI||v.ambiente||'');return a==='2'?'PRODUCCIÓN':(a==='1'?'PRUEBAS':'SIN AUTORIZACIÓN SRI')}
function feRucProv(){try{return (window.JAVTEFA_V98&&JAVTEFA_V98.fe&&JAVTEFA_V98.fe.proveedorRuc)||''}catch(e){return ''}}

function rideHTML(v){
  var c=AC()||{};var prueba=esPruebaVenta(v);
  var rows=(v.lineas||[]).map(function(l,i){
    return '<tr><td>'+E(l.cod||('ITEM'+(i+1)))+'</td><td>'+E(l.nom||l.desc||'')+'</td><td class="r">'+l.cant+'</td><td class="r">'+M(l.punit)+'</td><td class="r">'+((+l.iva)?'15%':'0%')+'</td><td class="r">'+M(l.subtotal)+'</td></tr>';
  }).join('');
  var b15=R2(+v.base15||0),b0=R2(+v.base0||0),iva=R2(+v.iva||0),tot=R2(+v.total||0);
  var banc=(v.refBanc||v.instFinanciera)?('<p><b>Pago bancarizado:</b> '+E(v.instFinanciera||'')+' · '+E(v.tipoDocPago||'')+' · N° '+E(v.refBanc||'')+'</p>'):'';
  var prov=feRucProv();
  return '<!doctype html><html><head><meta charset="utf-8"><title>RIDE '+E(v.num||'')+'</title><style>'+
   'body{font-family:Arial,Helvetica,sans-serif;font-size:12px;margin:18px;color:#111;position:relative}'+
   'h1{font-size:16px;margin:0 0 4px}.box{border:1px solid #999;border-radius:6px;padding:8px;margin-bottom:8px}'+
   'table{width:100%;border-collapse:collapse}th{background:#0c1e33;color:#fff;padding:4px;font-size:11px;text-align:left}td{padding:4px;border-bottom:1px solid #ddd}.r{text-align:right}'+
   '.wm{position:fixed;top:38%;left:8%;font-size:110px;font-weight:800;color:rgba(220,38,38,.13);transform:rotate(-28deg);pointer-events:none;z-index:0}'+
   '.ban{background:#fee2e2;border:1px solid #ef4444;color:#991b1b;padding:6px;text-align:center;font-weight:700;margin-bottom:8px}'+
   '.tot td{border:none;padding:2px 4px}.cl{font-family:monospace;font-size:10px;word-break:break-all}@media print{.np{display:none}}'+
   '</style></head><body>'+(prueba?'<div class="wm">PRUEBA</div><div class="ban">AMBIENTE DE PRUEBAS · COMPROBANTE SIN VALIDEZ TRIBUTARIA · NO ENVIADO AL SRI</div>':'')+
   '<div class="box"><h1>'+E(c.nombre||'')+'</h1><div>RUC: '+E(c.ident||'')+'</div><div>'+E(c.dir||'')+'</div></div>'+
   '<div class="box"><b>FACTURA N° '+E(v.num||'')+'</b><br>Fecha emisión: '+E(v.fecha||'')+' · Ambiente: <b>'+ambTxt(v)+'</b> · Emisión: NORMAL<br>'+
   '<span class="cl">Clave de acceso: '+E(v.claveAcceso||'(no generada)')+'</span><br>'+(v.nroAuth&&!prueba?'N° autorización: <span class="cl">'+E(v.nroAuth)+'</span>':'')+'</div>'+
   '<div class="box"><b>Cliente:</b> '+E(v.cliente||'')+' · '+E(v.cliIdent||'')+'<br>'+(v.dir?E(v.dir):'')+(v.email?' · '+E(v.email):'')+'</div>'+
   '<table><thead><tr><th>Cód.</th><th>Descripción</th><th class="r">Cant.</th><th class="r">P. Unit.</th><th class="r">IVA</th><th class="r">Subtotal</th></tr></thead><tbody>'+rows+'</tbody></table>'+
   '<table class="tot" style="width:260px;margin:8px 0 8px auto"><tr><td>Subtotal 15%</td><td class="r">'+M(b15)+'</td></tr><tr><td>Subtotal 0%</td><td class="r">'+M(b0)+'</td></tr><tr><td>IVA 15%</td><td class="r">'+M(iva)+'</td></tr><tr><td><b>TOTAL</b></td><td class="r"><b>'+M(tot)+'</b></td></tr></table>'+
   '<p><b>Forma de pago:</b> '+E(v.pago||'')+' (cód. SRI '+window.codFormaPagoSRI(v.pago,v.tipoDocPago)+')</p>'+banc+
   (prov?'<p><b>RUC proveedor de facturación electrónica:</b> '+E(prov)+'</p>':'')+
   '<p class="np"><button onclick="window.print()">Imprimir</button></p></body></html>';
}
window.imprimirRideHTML=function(venta){
  var v=normVenta(venta);var w=window.open('','_blank','width=900,height=800');
  if(!w){T('El navegador bloqueó la ventana de impresión. Permita ventanas emergentes.',true);return}
  w.document.write(rideHTML(v));w.document.close();setTimeout(function(){try{w.focus();w.print()}catch(e){}},500);
};
window.imprimirRidePDF=function(venta){
  var v=normVenta(venta);
  try{
    var J=(window.jspdf&&window.jspdf.jsPDF)||window.jsPDF;
    if(!J){window.imprimirRideHTML(v);return}
    var d=new J({unit:'mm',format:'a4'}),y=16,c=AC()||{},prueba=esPruebaVenta(v);
    if(prueba){d.setTextColor(238,200,200);d.setFontSize(80);d.text('PRUEBA',105,160,{align:'center',angle:30});d.setTextColor(0,0,0)}
    if(prueba){d.setTextColor(185,28,28);d.setFontSize(9);d.text('AMBIENTE DE PRUEBAS · SIN VALIDEZ TRIBUTARIA · NO ENVIADO AL SRI',105,9,{align:'center'});d.setTextColor(0,0,0)}
    d.setFontSize(14);d.text('FACTURA / RIDE',105,y,{align:'center'});y+=8;d.setFontSize(10);
    d.text(String(c.nombre||''),15,y);y+=5;d.text('RUC: '+String(c.ident||''),15,y);y+=5;
    d.text('Factura N° '+String(v.num||'')+'   Fecha: '+String(v.fecha||'')+'   Ambiente: '+ambTxt(v),15,y);y+=5;
    d.text('Cliente: '+String(v.cliente||'')+'   ID: '+String(v.cliIdent||''),15,y);y+=7;
    d.setFontSize(9);d.text('Descripción',15,y);d.text('Cant',120,y,{align:'right'});d.text('P.Unit',150,y,{align:'right'});d.text('Subtotal',190,y,{align:'right'});y+=2;d.line(15,y,195,y);y+=4;
    (v.lineas||[]).forEach(function(l){
      d.text(String(l.nom||'').slice(0,60),15,y);d.text(String(l.cant),120,y,{align:'right'});d.text(M(l.punit),150,y,{align:'right'});d.text(M(l.subtotal),190,y,{align:'right'});y+=5;
      if(y>265){d.addPage();y=15}
    });
    y+=3;d.line(120,y,195,y);y+=5;d.setFontSize(10);
    d.text('Subtotal 15%: '+M(v.base15),190,y,{align:'right'});y+=5;d.text('Subtotal 0%: '+M(v.base0),190,y,{align:'right'});y+=5;
    d.text('IVA 15%: '+M(v.iva),190,y,{align:'right'});y+=6;d.setFontSize(12);d.text('TOTAL: '+M(v.total),190,y,{align:'right'});y+=8;
    d.setFontSize(9);d.text('Forma de pago: '+String(v.pago||'')+' (cód. SRI '+window.codFormaPagoSRI(v.pago,v.tipoDocPago)+')',15,y);y+=5;
    if(v.refBanc||v.instFinanciera){d.text('Bancarización: '+String(v.instFinanciera||'')+' · '+String(v.tipoDocPago||'')+' · N° '+String(v.refBanc||''),15,y);y+=5}
    if(feRucProv()){d.text('RUC proveedor FE: '+feRucProv(),15,y);y+=5}
    d.setFontSize(8);d.text('Clave de acceso: '+String(v.claveAcceso||'(no generada)'),15,y,{maxWidth:180});
    d.save('RIDE_'+String(v.num||v.id||'factura')+'.pdf');
    try{bit('PDF RIDE',v.num||v.id)}catch(e){}
  }catch(e){T('Error PDF: '+(e.message||e)+' — se abre vista imprimible',true);window.imprimirRideHTML(v)}
};
/* Ticket térmico */
var _cesc=window.construirTicketESCPOS;
if(typeof _cesc==='function'&&!_cesc._v990){
  window.construirTicketESCPOS=function(v){
    var n=normVenta(v);var ops=_cesc.call(this,n);
    if(esPruebaVenta(n)){ops.splice(1,0,{nombre:'EstablecerAlineacion',argumentos:[1]},{nombre:'TextoSegunPaginaDeCodigos',argumentos:[2,1,'*** PRUEBA SRI - SIN VALIDEZ ***\n']},{nombre:'EstablecerAlineacion',argumentos:[0]})}
    return ops;
  };
  window.construirTicketESCPOS._v990=true;
}
var _itt=window.imprimirTicketTermico;
if(typeof _itt==='function'&&!_itt._v990){
  window.imprimirTicketTermico=function(v){return _itt.call(this,normVenta(v))};
  window.imprimirTicketTermico._v990=true;
}
window.imprimirTicketHTMLFallback=function(venta){
  var v=normVenta(venta);var c=AC()||{};var prueba=esPruebaVenta(v);
  var w=window.open('','_blank','width=340,height=640');if(!w){T('Permita ventanas emergentes para imprimir',true);return}
  var rows=(v.lineas||[]).map(function(l){return '<div style="display:flex;justify-content:space-between"><span>'+E(l.nom)+'</span><span>'+M(l.subtotal)+'</span></div><div style="font-size:10px;color:#444">'+l.cant+' x '+M(l.punit)+'</div>'}).join('');
  w.document.write('<html><head><title>Ticket</title><style>body{font-family:monospace;font-size:12px;width:260px;margin:8px}h1{font-size:14px;text-align:center}.p{background:#000;color:#fff;text-align:center;padding:3px;font-weight:700}</style></head><body>'+
   (prueba?'<div class="p">*** PRUEBA SRI · SIN VALIDEZ ***</div>':'')+'<h1>'+E(c.nombre||'')+'</h1><div style="text-align:center">RUC '+E(c.ident||'')+'</div><hr>'+
   '<div>Factura: '+E(v.num||'')+'</div><div>Fecha: '+E(v.fecha||'')+'</div><div>Cliente: '+E(v.cliente||'')+'</div><hr>'+rows+'<hr>'+
   '<div>Sub 15%: '+M(v.base15)+'</div><div>Sub 0%: '+M(v.base0)+'</div><div>IVA: '+M(v.iva)+'</div><div style="font-weight:700;font-size:14px">TOTAL: '+M(v.total)+'</div><div>Pago: '+E(v.pago||'')+'</div>'+
   '<div style="font-size:9px;word-break:break-all;margin-top:6px">Clave: '+E(v.claveAcceso||'')+'</div><p style="text-align:center">Gracias por su compra</p></body></html>');
  w.document.close();setTimeout(function(){try{w.focus();w.print()}catch(e){}},400);
};

/* ---------- 4) Previsualización: valores por línea + desglose + aviso de pruebas ---------- */
var _mp=window.mostrarPreviewFacturaV98;
if(typeof _mp==='function'&&!_mp._v990){
  window.mostrarPreviewFacturaV98=function(draft){
    try{(draft.lineas||[]).forEach(function(l){
      if(!(+l.punit>0)&&+l.precio>0)l.punit=+l.precio;
      if(!(+l.subtotal>0))l.subtotal=R2((+l.cant||0)*(+l.punit||0));
    })}catch(e){}
    var r=_mp.apply(this,arguments);
    try{
      var m=$id('modalPreviewFactura');if(!m)return r;
      var spans=[].slice.call(m.querySelectorAll('span')).filter(function(s){return /^Base:/.test(s.textContent)});
      if(spans[0]){
        var box=spans[0].parentNode;
        box.style.flexWrap='wrap';
        box.innerHTML='<span>Subtotal 15%: '+M(draft.base15)+'</span><span>Subtotal 0%: '+M(draft.base0)+'</span><span>IVA 15%: '+M(draft.iva)+'</span><span style="color:#0c1e33;">TOTAL: '+M(draft.total)+'</span>';
      }
      var info=m.querySelector('p');
      if(info&&window.esPruebaSinFirma()){
        info.insertAdjacentHTML('afterend','<div style="background:#fffbeb;border:1px solid #fcd34d;color:#92400e;border-radius:8px;padding:8px;font-size:12px;margin-bottom:10px"><b>🧪 Ambiente de PRUEBAS SRI</b> — sin firma P12. Se registrará un comprobante de prueba, se imprimirá con marca «PRUEBA» y no se enviará al SRI.</div>');
      }
      if(draft.pago&&/efectivo/i.test(draft.pago)===false&&(draft.refBanc||draft.bancNumComp)){
        /* ya se muestra comprobante bancario */
      }
    }catch(e){console.warn('preview v990',e)}
    return r;
  };
  window.mostrarPreviewFacturaV98._v990=true;
}

/* ---------- 5) BANCARIZACIÓN unificada Ventas + Compras ---------- */
var INST=['Banco Pichincha','Banco de Guayaquil','Produbanco','Banco del Pacífico','Banco Bolivariano','Banco Internacional','Banco Solidario','Banco del Austro','Banco General Rumiñahui','Cooperativa / Mutualista','Otra entidad financiera'];
var TIPOS=['Transferencia','Depósito','Cheque','Tarjeta de crédito','Tarjeta de débito','Débito automático','Otro medio electrónico'];
var PAGOS=['Efectivo','Transferencia','Depósito','Tarjeta','Cheque','Crédito'];
var _bs={tab:'V',soloPend:false,todas:false};
function bancList(tab,todas){
  var c=AC();if(!c)return[];var d=c.contData||{};
  var desde=($id('bancDesde')||{}).value||'1900-01-01',hasta=($id('bancHasta')||{}).value||'2999-12-31';
  var src=tab==='V'?(d.ventas||[]):(d.compras||[]);
  return src.filter(function(x){
    var f=String(x.fecha||'');if(f<desde||f>hasta)return false;
    if(x.estado==='ANULADA')return false;
    var t=+x.total||0;return todas?t>0:t>UMB();
  }).sort(function(a,b){return String(b.fecha||'').localeCompare(String(a.fecha||''))});
}
function bancEstado(x){
  var pago=String(x.pago||''),ref=x.refBanc||x.comprobanteBancario||'',inst=x.instFinanciera||'',tipo=x.tipoDocPago||'';
  if(!(+x.total>UMB()))return{k:'na',t:'Bajo umbral',c:'b-i'};
  if(/efectivo/i.test(pago))return{k:'efe',t:'Efectivo > umbral',c:'b-e'};
  if(/cr[eé]dito/i.test(pago)&&!(ref&&inst&&tipo))return{k:'cred',t:'Crédito: registrar al pagar',c:'b-w'};
  if(!pago)return{k:'pend',t:'Falta forma de pago',c:'b-w'};
  if(ref&&inst&&tipo)return{k:'ok',t:'Bancarizado',c:'b-ok'};
  return{k:'pend',t:'Faltan datos',c:'b-w'};
}
function selHTML(list,val,handler,ph){
  return '<select class="inp text-xs" style="min-width:120px" onchange="'+handler+'"><option value="">'+(ph||'—')+'</option>'+list.map(function(o){return '<option'+(String(o)===String(val)?' selected':'')+'>'+E(o)+'</option>'}).join('')+'</select>';
}
function bancRender(){
  var c=AC();var box=$id('bancUnif');if(!box||!c)return;
  var k={ok:0,pend:0,efe:0,cred:0,riesgo:0},nV=0,nC=0;
  ['V','C'].forEach(function(t){bancList(t,false).forEach(function(x){
    var e=bancEstado(x).k;if(t==='V')nV++;else nC++;
    if(e==='ok')k.ok++;else if(e==='efe'){k.efe++;k.riesgo+=+x.total||0}else if(e==='cred')k.cred++;else k.pend++;
  })});
  var items=bancList(_bs.tab,_bs.todas);
  if(_bs.soloPend)items=items.filter(function(x){var e=bancEstado(x).k;return e!=='ok'&&e!=='na'});
  var kp=function(t,v,col){return '<div class="rounded-lg border p-2 text-center" style="border-color:'+col+'"><div class="text-[10px] text-slate-500">'+t+'</div><div class="font-bold text-lg">'+v+'</div></div>'};
  var rows=items.map(function(x){
    var e=bancEstado(x),id=String(x.id).replace(/'/g,''),t=_bs.tab;
    var ter=t==='V'?(x.cliente||''):(x.prov||x.proveedor||x.provNombre||'');
    var ident=t==='V'?(x.ident||''):(x.provIdent||'');
    var pagoEd=t==='C'&&(!x.asientoId||/cr[eé]dito/i.test(String(x.pago||'')));
    var pagoCell=pagoEd?selHTML(PAGOS,x.pago,"bancSet('C','"+id+"','pago',this.value)",'Forma de pago'):E(x.pago||'—');
    var ref=x.refBanc||x.comprobanteBancario||'';
    return '<tr><td>'+E(x.fecha||'')+'</td><td class="text-xs">'+E(x.num||x.nro||'')+'</td><td class="text-xs">'+E(ter)+'<br><span class="text-slate-400">'+E(ident)+'</span></td>'+
     '<td class="font-semibold">'+M(x.total)+'</td><td class="text-xs">'+pagoCell+'</td>'+
     '<td>'+selHTML(INST,x.instFinanciera,"bancSet('"+t+"','"+id+"','inst',this.value)",'Institución')+'</td>'+
     '<td>'+selHTML(TIPOS,x.tipoDocPago,"bancSet('"+t+"','"+id+"','tipo',this.value)",'Tipo doc.')+'</td>'+
     '<td><input class="inp text-xs" style="min-width:120px" placeholder="N° comprobante" value="'+E(ref)+'" onchange="bancSet(\''+t+'\',\''+id+'\',\'ref\',this.value)"></td>'+
     '<td><input type="date" class="inp text-xs" value="'+E(x.fechaBanc||'')+'" onchange="bancSet(\''+t+'\',\''+id+'\',\'fecha\',this.value)"></td>'+
     '<td class="text-xs text-center">'+window.codFormaPagoSRI(x.pago,x.tipoDocPago)+'</td>'+
     '<td><span class="badge '+e.c+'">'+e.t+'</span></td></tr>';
  }).join('')||'<tr><td colspan="11" class="text-slate-400 text-sm">Sin operaciones '+(_bs.todas?'':'sobre el umbral de US$'+UMB())+' en el período</td></tr>';
  box.innerHTML=
   '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">'+kp('Bancarizadas',k.ok,'#6ee7b7')+kp('Faltan datos',k.pend,'#fcd34d')+kp('Crédito por registrar',k.cred,'#cbd5e1')+kp('Efectivo > umbral',k.efe,'#fca5a5')+kp('Monto en riesgo (no deducible)',M(k.riesgo),'#fca5a5')+'</div>'+
   '<div class="flex flex-wrap gap-2 items-center mb-2">'+
   '<button class="btn btn-sm '+(_bs.tab==='V'?'btn-n':'btn-o')+'" onclick="bancTab(\'V\')">Ventas ('+nV+')</button>'+
   '<button class="btn btn-sm '+(_bs.tab==='C'?'btn-n':'btn-o')+'" onclick="bancTab(\'C\')">Compras ('+nC+')</button>'+
   '<label class="text-xs ml-3"><input type="checkbox" '+(_bs.soloPend?'checked':'')+' onchange="bancToggle(\'soloPend\',this.checked)"> Solo pendientes</label>'+
   '<label class="text-xs"><input type="checkbox" '+(_bs.todas?'checked':'')+' onchange="bancToggle(\'todas\',this.checked)"> Ver también ≤ umbral</label>'+
   '<button class="btn btn-o btn-sm ml-auto" onclick="bancExportCSV()"><i class="fas fa-file-csv"></i> Exportar CSV (con cód. forma de pago SRI)</button></div>'+
   '<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Fecha</th><th>Documento</th><th>'+(_bs.tab==='V'?'Cliente':'Proveedor')+'</th><th>Total</th><th>Forma de pago</th><th>Institución financiera</th><th>Tipo doc. pago</th><th>N° comprobante</th><th>Fecha mov.</th><th>Cód. SRI</th><th>Estado</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
   '<p class="text-[10px] text-slate-500 mt-2">Las compras importadas del SRI entran como «Crédito»: al pagarlas, elija forma de pago y registre institución, tipo y N° de comprobante. Si cambia la forma de pago de una compra ya contabilizada, use «Sincronizar contabilidad» en el Libro Diario.</p>';
}
window.bancTab=function(t){_bs.tab=t;bancRender()};
window.bancToggle=function(k,v){_bs[k]=!!v;bancRender()};
window.bancSet=function(tab,id,campo,val){
  var c=AC();if(!c)return;var d=c.contData;var arr=tab==='V'?d.ventas:d.compras;
  var x=(arr||[]).find(function(y){return String(y.id)===String(id)});if(!x){T('Registro no encontrado',true);return}
  val=String(val==null?'':val);
  if(campo==='ref'){x.refBanc=val.trim();x.comprobanteBancario=x.refBanc}
  else if(campo==='inst')x.instFinanciera=val;
  else if(campo==='tipo')x.tipoDocPago=val;
  else if(campo==='fecha')x.fechaBanc=val;
  else if(campo==='pago')x.pago=val;
  x.bancarizado=!!((x.refBanc||'')&&x.instFinanciera&&x.tipoDocPago&&!/efectivo/i.test(String(x.pago||''))&&+x.total>UMB());
  x.medioFinanciero=/transfer|dep[oó]sit|tarjeta|cheque/i.test(String(x.pago||''));
  var lst=d.bancRegistro=d.bancRegistro||[];var key=tab==='V'?'ventaId':'compraId';
  var i=lst.findIndex(function(r){return String(r[key])===String(x.id)});
  var row={tipo:tab==='V'?'VENTA':'COMPRA',fecha:x.fecha,num:x.num||x.nro||'',total:x.total,pago:x.pago,ref:x.refBanc||'',instFinanciera:x.instFinanciera||'',tipoDocPago:x.tipoDocPago||'',fechaBanc:x.fechaBanc||'',ts:new Date().toISOString()};
  row[key]=x.id;if(i>=0)lst[i]=row;else lst.unshift(row);lst.splice(400);
  SV();bancRender();
};
window.bancExportCSV=function(){
  var c=AC();if(!c)return;
  var q=function(s){return '"'+String(s==null?'':s).replace(/"/g,'""')+'"'};
  var out=[['Tipo','Fecha','Documento','Tercero','Identificación','Total','Forma de pago','Cód. SRI','Institución financiera','Tipo doc. pago','N° comprobante','Fecha movimiento','Estado'].map(q).join(',')];
  ['V','C'].forEach(function(t){bancList(t,false).forEach(function(x){
    var ter=t==='V'?x.cliente:(x.prov||x.proveedor||x.provNombre),ident=t==='V'?x.ident:x.provIdent;
    out.push([t==='V'?'VENTA':'COMPRA',x.fecha,x.num||x.nro,ter,ident,(+x.total||0).toFixed(2),x.pago,window.codFormaPagoSRI(x.pago,x.tipoDocPago),x.instFinanciera,x.tipoDocPago,x.refBanc||x.comprobanteBancario,x.fechaBanc,bancEstado(x).t].map(q).join(','));
  })});
  var b=new Blob(['\ufeff'+out.join('\r\n')],{type:'text/csv;charset=utf-8'});var a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='bancarizacion_'+String(c.ident||'cliente')+'.csv';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
};
window.rBanc=function(){bancRender()};

/* ---------- 6) INSPECTOR DE ANOMALÍAS (benchmark: Alegra / Contífico) ---------- */
window.abrirInspector=function(){
  var c=AC();if(!c){T('Seleccione un cliente del despacho',true);return}
  var d=c.contData||{},issues=[];
  function add(sev,tit,det,n){if(n>0)issues.push({sev:sev,tit:tit,det:det,n:n})}
  var ventas=(d.ventas||[]).filter(function(v){return v.estado!=='ANULADA'}),compras=d.compras||[];
  /* compras duplicadas */
  var seen={},dups=[];
  compras.forEach(function(g){var num=String(g.num||g.nro||'').replace(/\D/g,'');if(!num)return;var k=String(g.provIdent||g.prov||g.proveedor||'')+'|'+num;if(seen[k])dups.push((g.num||g.nro)+' · '+(g.prov||g.proveedor||''));else seen[k]=1});
  add('alta','Compras duplicadas (mismo proveedor y N° de comprobante)',dups.slice(0,8).join(' | '),dups.length);
  /* claves duplicadas */
  var kc={},cd=[];ventas.concat(compras).forEach(function(x){var k=String(x.claveAcceso||x.clave||'');if(k.length<40)return;if(kc[k])cd.push(k.slice(0,12)+'…');else kc[k]=1});
  add('alta','Claves de acceso repetidas',cd.slice(0,8).join(' | '),cd.length);
  /* saltos de secuencial */
  var series={};ventas.forEach(function(v){var m=String(v.num||'').match(/^(\d{3})-(\d{3})-(\d{9})$/);if(!m)return;var k=m[1]+'-'+m[2];(series[k]=series[k]||[]).push(+m[3])});
  var gaps=[];Object.keys(series).forEach(function(k){var a=series[k].sort(function(x,y){return x-y});for(var i=1;i<a.length;i++){if(a[i]-a[i-1]>1&&gaps.length<30)gaps.push(k+': faltan del '+(a[i-1]+1)+(a[i]-a[i-1]>2?' al '+(a[i]-1):''))}});
  add('media','Saltos en la secuencia de facturas (verifique anuladas / otros emisores)',gaps.slice(0,6).join(' | '),gaps.length);
  /* bancarización */
  var efe=0,pend=0;['V','C'].forEach(function(t){bancList(t,false).forEach(function(x){var e=bancEstado(x).k;if(e==='efe')efe++;else if(e==='pend')pend++})});
  add('alta','Operaciones > umbral pagadas en efectivo (no deducible / sin crédito IVA)','Revise en Bancarización',efe);
  add('media','Operaciones > umbral con datos bancarios incompletos','Complete institución, tipo y N° de comprobante en Bancarización',pend);
  /* IVA / totales */
  var iv=ventas.filter(function(v){return !v.negocioPopular&&Math.abs(R2((+v.base||0)*0.15)-R2(+v.iva||0))>0.05}).map(function(v){return v.num});
  add('media','Ventas con IVA distinto al 15% de la base',iv.slice(0,8).join(' | '),iv.length);
  var tt=ventas.filter(function(v){return Math.abs(R2((+v.base||0)+(+v.base0||0)+(+v.iva||0))-R2(+v.total||0))>0.02}).map(function(v){return v.num});
  add('alta','Ventas donde base + IVA ≠ total',tt.slice(0,8).join(' | '),tt.length);
  /* inventario */
  var prods=d.productos||[];
  add('alta','Productos con stock negativo',prods.filter(function(p){return +p.stock<0}).slice(0,8).map(function(p){return p.nom}).join(' | '),prods.filter(function(p){return +p.stock<0}).length);
  var sinCosto=prods.filter(function(p){return p.estado!=='INACTIVO'&&!(+p.costo>0)});
  add('baja','Productos activos sin costo (el costo de ventas queda en cero)',sinCosto.slice(0,8).map(function(p){return p.nom}).join(' | '),sinCosto.length);
  var pm=[];ventas.forEach(function(v){(v.lineas||[]).forEach(function(l){var p=prods.find(function(x){return x.id==l.prodId});var pu=+(l.precio!=null?l.precio:l.punit)||0;if(p&&+p.costo>0&&pu<+p.costo)pm.push(v.num+' · '+l.nom)})});
  add('media','Ventas por debajo del costo',pm.slice(0,6).join(' | '),pm.length);
  /* proveedores sin ident */
  var sp=compras.filter(function(g){return !String(g.provIdent||'').trim()});
  add('baja','Compras sin identificación del proveedor (afecta ATS)','',sp.length);
  /* FE proveedor */
  var amb2=String(c.ambienteFE||'')==='2';
  if(amb2&&!feRucProv())add('media','Facturación en producción sin RUC del proveedor FE configurado','Resolución SRI (R.O. 28-jul-2026): si emite por plataforma de terceros debe constar el RUC del proveedor en información adicional. Configúrelo en Integraciones FE.',1);
  var col={alta:'#dc2626',media:'#d97706',baja:'#2563eb'};
  var body=issues.length?issues.map(function(i){return '<div style="border-left:4px solid '+col[i.sev]+';background:#f8fafc;border-radius:6px;padding:8px 10px;margin-bottom:8px"><div style="font-size:13px;font-weight:700">'+E(i.tit)+' <span style="font-weight:600;color:'+col[i.sev]+'">· '+i.n+'</span></div>'+(i.det?'<div style="font-size:11px;color:#475569;margin-top:2px">'+E(i.det)+'</div>':'')+'</div>'}).join(''):'<p style="color:#047857;font-weight:700">✓ No se detectaron anomalías con las reglas actuales.</p>';
  var old=$id('modalInspectorV990');if(old)old.remove();
  document.body.insertAdjacentHTML('beforeend','<div id="modalInspectorV990" style="position:fixed;inset:0;background:rgba(12,30,51,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem" onclick="if(event.target===this)this.remove()"><div style="background:#fff;border-radius:12px;max-width:760px;width:100%;max-height:90vh;overflow:auto;padding:1.25rem"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3 style="margin:0;font-size:1.1rem;color:#0c1e33"><i class="fas fa-search" style="color:#c9a227"></i> Inspector de anomalías · '+E(c.nombre||'')+'</h3><button onclick="document.getElementById(\'modalInspectorV990\').remove()" style="border:none;background:#f1f5f9;border-radius:8px;padding:6px 10px;cursor:pointer">✕</button></div>'+body+'</div></div>');
};

/* ---------- 7) UI: avisos de pruebas / FE y botón inspector ---------- */
function ui990(){
  try{
    var c=AC();if(!c)return;
    var sec=$id('sec-cFact');
    if(sec&&sec.classList.contains('active')||(sec&&sec.offsetParent!==null)){
      var p=sec.querySelector('.panel')||sec;var b=$id('bannerPruebasFE');
      if(window.esPruebaSinFirma()){
        if(!b){b=document.createElement('div');b.id='bannerPruebasFE';b.className='mb-3 p-3 rounded-lg text-xs border';b.style.cssText='background:#fffbeb;border-color:#fcd34d;color:#92400e';
          b.innerHTML='<b>🧪 Ambiente SRI: PRUEBAS · sin firma P12 cargada.</b> Puede registrar e imprimir comprobantes de prueba (llevan marca «PRUEBA – SIN VALIDEZ» y no se envían al SRI). Para probar la autorización real cargue su firma .p12 en la pestaña de firma electrónica.';
          p.insertBefore(b,p.firstChild)}
      }else if(b)b.remove();
    }
    ['sec-cFact','sec-cComp','sec-cBanc'].forEach(function(id){
      var s=$id(id);if(!s||s.querySelector('.btn-insp'))return;var h=s.querySelector('h2.page-title');if(!h)return;
      h.insertAdjacentHTML('afterend','<div class="mb-2"><button type="button" class="btn btn-o btn-sm btn-insp" onclick="abrirInspector()"><i class="fas fa-search"></i> Inspector de anomalías</button></div>');
    });
  }catch(e){}
}
setInterval(ui990,2000);
document.addEventListener('DOMContentLoaded',ui990);
console.log('JAVTEFA v9.9.0 · líneas sin duplicar · preview con valores · pruebas sin firma · bancarización ventas+compras · inspector');
})();

/* ===== JAVTEFA v10.1 · Desglose con XML/RIDE + bancarización · Editar venta · Lector de barras ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var UMB=function(){try{return +NORM.BANCARIZACION_UMBRAL||500}catch(e){return 500}};
var D=function(){return activeCli&&activeCli.contData};
var tst=function(m,e){try{toast(m,!!e)}catch(x){}};
var INST=['Banco Pichincha','Banco de Guayaquil','Produbanco','Banco del Pacífico','Banco Bolivariano','Banco Internacional','Banco Solidario','Banco del Austro','Banco General Rumiñahui','Cooperativa / Mutualista','Otra entidad financiera'];
var TIPOS=['Transferencia','Depósito','Cheque','Tarjeta de crédito','Tarjeta de débito','Débito automático','Otro medio electrónico'];
var PAGOS=['Efectivo','Transferencia','Depósito','Tarjeta','Cheque','Crédito'];
var DEST=[['MERCADERIA','Mercadería (venta)'],['MATERIA_PRIMA','Materia prima'],['INSUMO','Insumo'],['PRODUCTO_TERMINADO','Producto terminado'],['ACTIVO_FIJO','Activo fijo (no inventario)'],['GASTO','Gasto / servicio (no inventario)']];
var isInv=function(d){return ['MERCADERIA','MATERIA_PRIMA','INSUMO','PRODUCTO_TERMINADO'].indexOf(d)>=0};
var opts=function(list,val,ph){return (ph?'<option value="">'+ph+'</option>':'')+list.map(function(o){var v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(String(v)===String(val)?' selected':'')+'>'+esc(t)+'</option>'}).join('')};
var norm=function(s){return String(s==null?'':s).trim().toLowerCase()};

/* ---------- 1. Búsqueda unificada por código (cod · barcode · SKU proveedor) ---------- */
window.buscarProdPorCodigo=function(code){
  var q=norm(code);if(!q||!D())return null;
  return (D().productos||[]).find(function(p){return [p.cod,p.barcode,p.barras,p.codBarras,p.codProveedor].some(function(x){return x&&norm(x)===q})})||null;
};
window.eanValido=function(c){c=String(c||'');if(!/^\d{13}$/.test(c))return false;var s=0;for(var i=0;i<12;i++)s+=(+c[i])*(i%2?3:1);return (10-s%10)%10===+c[12]};

/* Fix: el lector de facturación buscaba en p.barras, pero el producto guarda p.barcode */
var _apr=window.agregarProdRapido;
if(typeof _apr==='function'){
  window.agregarProdRapido=function(txt){
    var p=window.buscarProdPorCodigo(txt);
    return _apr.call(this,p?p.cod:txt);
  };
}

/* ---------- 2. Escáner: lector USB/Bluetooth (teclado) + cámara ---------- */
window.abrirCamaraScan=function(cb){
  // Prefer USB / laser: focus nearest scan input instead of forcing camera
  var preferInputs=['tfScan','vScan','gScan','prBarcode','qsIn','cdScan','mdi2Scan'];
  for(var i=0;i<preferInputs.length;i++){
    var el=document.getElementById(preferInputs[i]);
    if(el && el.offsetParent!==null){
      try{el.focus();el.select&&el.select()}catch(e){}
      tst('Lector USB/láser listo. Escanee en el campo activo (o use cámara si está disponible).');
      // still offer camera below if supported
      break;
    }
  }
  if(!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    tst('Cámara no disponible en este navegador. Use Chrome/Edge o un lector USB conectado.',true);
    return;
  }
  var m=document.createElement('div');m.className='modal-bg';m.id='modalCamScan';m.style.zIndex=10050;
  m.innerHTML='<div class="modal-box" style="max-width:460px"><div class="flex justify-between items-center mb-2"><b><i class="fas fa-barcode"></i> Escanear código (cámara)</b><button type="button" class="btn btn-o btn-sm" id="camX"><i class="fas fa-times"></i></button></div><video id="camV" playsinline muted style="width:100%;border-radius:8px;background:#000"></video><p class="text-xs text-slate-500 mt-2">Apunte la cámara al código. Si usa pistola USB, cierre y escanee en el campo de texto.</p></div>';
  document.body.appendChild(m);
  var stream=null,stop=false;
  function close(){stop=true;try{stream&&stream.getTracks().forEach(function(t){t.stop()})}catch(e){}m.remove()}
  var cx=document.getElementById('camX');if(cx)cx.onclick=close;
  navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(function(s){
    stream=s;var v=document.getElementById('camV');if(v){v.srcObject=s;v.play()}
    var det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','code_128','code_39','qr_code']});
    (function loop(){if(stop)return;det.detect(v).then(function(r){if(r&&r.length){var c=r[0].rawValue;close();if(typeof cb==='function')cb(c)}else setTimeout(loop,180)}).catch(function(){setTimeout(loop,300)})})();
  }).catch(function(err){close();console.warn(err);tst('No se pudo acceder a la cámara. Use lector USB o Chrome/Edge.',true)});
};
function cargarProdScan(code){
  var p=window.buscarProdPorCodigo(code);
  if(p){if(typeof editProd==='function')editProd(p.id);tst('Producto existente: '+p.nom);return}
  if(typeof resetProdForm==='function')resetProdForm();
  var b=$('prBarcode');if(b){b.removeAttribute('readonly');b.value=code}
  if(!window.eanValido(code))tst('Código nuevo (no es EAN-13 válido, se acepta igual). Complete el producto.');else tst('Código nuevo. Complete el producto.');
  var n=$('prNom');if(n)n.focus();
}
function rutearScan(code){
  var s=document.querySelector('#workspace .sec.on'),id=s?s.id:'';
  if(window.scanRoutes&&window.scanRoutes[id]&&window.scanRoutes[id](code))return true;
  if(id==='sec-cFact'){window.agregarProdRapido(code);return true}
  if(id==='sec-cProd'){cargarProdScan(code);return true}
  return false;
}
(function(){ /* detector de ráfaga: ≥6 caracteres con <45 ms entre teclas + Enter */
  var buf='',last=0;
  document.addEventListener('keydown',function(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    var now=Date.now(),gap=now-last;last=now;
    if(e.key==='Enter'){
      var code=buf;buf='';
      if(code.length<6)return;
      var ae=document.activeElement,own=ae&&['vScan','prBarcode','prodBuscar'].indexOf(ae.id)>=0||(ae&&/^(mdi2|tf|qs|cd|ar|ev)/.test(ae.id||''));
      if(own||(ae&&ae.closest&&ae.closest('.modal-bg')))return;
      if(ae&&/^(INPUT|TEXTAREA)$/.test(ae.tagName)&&String(ae.value).slice(-code.length)===code){ae.value=String(ae.value).slice(0,-code.length);ae.dispatchEvent(new Event('input',{bubbles:true}))}
      if(rutearScan(code)){e.preventDefault();e.stopPropagation()}
      return;
    }
    if(e.key&&e.key.length===1){if(gap>45)buf='';buf+=e.key}
  },true);
})();
function uiBarras(){
  try{
    var b=$('prBarcode');
    if(b&&!b._v101){b._v101=1;b.removeAttribute('readonly');b.placeholder='Escanee o digite el código (EAN-13)';
      b.addEventListener('keydown',function(e){if(e.key!=='Enter')return;e.preventDefault();var c=b.value.trim();if(!c)return;
        var p=window.buscarProdPorCodigo(c),eid=$('prEditId')&&$('prEditId').value;
        if(p&&String(p.id)!==String(eid)){tst('Ese código ya existe: '+p.nom,true);if(typeof editProd==='function')editProd(p.id);return}
        if(!window.eanValido(c))tst('Aviso: no es EAN-13 válido (se acepta como código interno)');
        var n=$('prNom');if(n)n.focus()});
      b.insertAdjacentHTML('afterend','<button type="button" class="btn btn-o btn-sm shrink-0" title="Escanear con cámara" onclick="abrirCamaraScan(function(c){var i=document.getElementById(\'prBarcode\');i.value=c;i.dispatchEvent(new KeyboardEvent(\'keydown\',{key:\'Enter\'}))})"><i class="fas fa-camera"></i></button>');}
    var s=$('vScan');
    if(s&&!s._v101){s._v101=1;s.insertAdjacentHTML('afterend','<button type="button" class="btn btn-o btn-sm" title="Escanear con cámara" onclick="abrirCamaraScan(function(c){agregarProdRapido(c)})"><i class="fas fa-camera"></i></button>')}
    var q=$('prodBuscar');
    if(q&&!q._v101){q._v101=1;q.addEventListener('keydown',function(e){if(e.key!=='Enter')return;var p=window.buscarProdPorCodigo(q.value);if(p){e.preventDefault();editProd(p.id);q.value='';if(typeof rProductos==='function')rProductos()}})}
  }catch(e){}
}

/* ---------- 3. Desglose de inventario v10.1 (XML/RIDE + destino por ítem + bancarización) ---------- */
function filasDesde(g,tipo){
  var src=(g.desgloseInv&&g.desgloseInv.length)?g.desgloseInv:null,out=[];
  if(src){src.forEach(function(r){out.push({codigo:r.codigo||'',nombre:r.nombre||'',cant:+r.cant||1,unidad:r.unidad||'u',importe:+r.importe||0,dest:r.dest||tipo})});return out}
  (g.lineas||[]).forEach(function(l){
    var c=+l.cant||+l.cantidad||1,imp=l.total!=null?+l.total:r2(c*(+l.precio||+l.pvp||0));
    out.push({codigo:l.codigo||l.codigoPrincipal||'',nombre:l.nom||l.descripcion||l.nombre||'Ítem',cant:c,unidad:'u',importe:imp,dest:(l.dest&&l.dest!=='GASTO'?l.dest:tipo)});
  });
  if(!out.length)out.push({codigo:'',nombre:'',cant:1,unidad:'u',importe:r2((+g.base||0)+(+g.base0||0)),dest:tipo});
  return out;
}
function estadoFila(r){
  if(!isInv(r.dest))return '<span class="badge b-i">No va a inventario</span>';
  var p=(r.codigo&&window.buscarProdPorCodigo(r.codigo))||(D().productos||[]).find(function(x){return norm(x.nom)===norm(r.nombre)&&r.nombre});
  return p?'<span class="badge b-ok" title="'+esc(p.nom)+'">Existe · suma stock</span>':'<span class="badge b-w">Producto nuevo</span>';
}
window.abrirModalDesgloseCompra=function(g,tipo,onOk){
  if(!g)return;
  var old=$('modalDesgloseInv');if(old)old.remove();
  var base=r2((+g.base||0)+(+g.base0||0));if(base<=0)base=r2(+g.total||0);
  window._mdi={g:g,tipo:tipo||'MERCADERIA',rows:filasDesde(g,tipo||'MERCADERIA'),base:base,onOk:onOk};
  var needB=function(){return true};
  var h='<div class="modal-bg" id="modalDesgloseInv"><div class="modal-box" style="max-width:1020px;max-height:92vh;overflow:auto">'+
  '<div class="flex justify-between items-start gap-2 mb-2"><div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-layer-group text-gold-500"></i> Desglose de compra → inventario</h3>'+
  '<p class="text-xs text-slate-500 mt-1">Cada ítem va a su destino: inventario (se crea o actualiza el producto por código/nombre) o gasto/activo. Los datos de pago se envían a Bancarización.</p></div>'+
  '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalDesgloseInv\').remove()"><i class="fas fa-times"></i></button></div>'+
  '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 text-xs"><div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Proveedor</p><b>'+esc(g.prov||g.proveedor||'—')+'</b></div>'+
  '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Comprobante</p><b id="mdi2Num">'+esc(g.num||'—')+'</b></div>'+
  '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Base factura $</p><b id="mdi2Base">'+base.toFixed(2)+'</b></div>'+
  '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Total con IVA $</p><b>'+r2(+g.total||0).toFixed(2)+'</b></div></div>'+
  '<div class="flex flex-wrap gap-2 items-center mb-2"><button type="button" class="btn btn-n btn-sm" onclick="mdi2Cargar()"><i class="fas fa-file-code"></i> Cargar XML / RIDE</button>'+
  '<span class="text-[11px] text-slate-500" id="mdi2Soporte">'+(g.rideNombre?('RIDE adjunto: '+esc(g.rideNombre)):(g.xmlRaw?'XML cargado':'Sin XML/RIDE'))+'</span>'+
  '<label class="text-xs ml-auto">Margen sugerido % (productos nuevos) <input id="mdi2Margen" type="number" min="0" step="1" class="inp text-xs" style="width:70px" placeholder="0"></label></div>'+
  '<div class="tbl-wrap mb-2"><table class="tbl text-xs"><thead><tr><th>Código / barras</th><th>Descripción</th><th>Destino</th><th>Cant.</th><th>Unidad</th><th>Importe $</th><th>Costo/u</th><th>Estado</th><th></th></tr></thead><tbody id="mdi2Body"></tbody></table></div>'+
  '<div class="flex flex-wrap gap-2 mb-3 items-center"><button type="button" class="btn btn-o btn-sm" onclick="mdi2Add()"><i class="fas fa-plus"></i> Ítem</button>'+
  '<button type="button" class="btn btn-o btn-sm" onclick="abrirCamaraScan(function(c){mdi2Add(c)})"><i class="fas fa-camera"></i> Escanear ítem</button>'+
  '<span class="text-xs text-slate-500">Suma ítems: $<b id="mdi2Suma">0.00</b> · Diferencia vs base: $<b id="mdi2Diff">0.00</b></span></div>'+
  '<div class="p-3 rounded-lg bg-slate-50 border mb-3"><p class="text-xs font-bold text-navy-800 uppercase mb-2"><i class="fas fa-university"></i> Pago y bancarización (umbral US$'+UMB()+')</p>'+
  '<div class="grid grid-cols-2 md:grid-cols-5 gap-2"><div><label class="lbl">Forma de pago</label><select id="mdi2Pago" class="inp text-xs">'+opts(PAGOS,g.pago||'Efectivo')+'</select></div>'+
  '<div><label class="lbl">Institución financiera</label><select id="mdi2Inst" class="inp text-xs">'+opts(INST,g.instFinanciera,'— Seleccione —')+'</select></div>'+
  '<div><label class="lbl">Tipo documento</label><select id="mdi2Tipo" class="inp text-xs">'+opts(TIPOS,g.tipoDocPago,'— Seleccione —')+'</select></div>'+
  '<div><label class="lbl">N° transferencia / cheque / voucher</label><input id="mdi2Ref" class="inp text-xs" value="'+esc(g.refBanc||'')+'"></div>'+
  '<div><label class="lbl">Fecha movimiento</label><input id="mdi2Fecha" type="date" class="inp text-xs" value="'+esc(g.fechaBanc||g.fecha||'')+'"></div></div></div>'+
  '<div class="flex flex-wrap gap-2 justify-end border-t pt-3"><button type="button" class="btn btn-o" onclick="document.getElementById(\'modalDesgloseInv\').remove()">Cancelar</button>'+
  '<button type="button" class="btn btn-g" onclick="mdi2Ok()"><i class="fas fa-check"></i> Aplicar (inventario + bancarización)</button></div></div></div>';
  document.body.insertAdjacentHTML('beforeend',h);
  mdi2Render();
};
function mdi2Render(){
  var b=$('mdi2Body');if(!b)return;
  b.innerHTML=window._mdi.rows.map(function(r,i){
    return '<tr><td><input id="mdi2c'+i+'" class="inp text-xs font-mono" style="min-width:110px" value="'+esc(r.codigo)+'" oninput="mdi2Set('+i+',\'codigo\',this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();mdi2Look('+i+')}" placeholder="escanee"></td>'+
    '<td><input class="inp text-xs" style="min-width:200px" value="'+esc(r.nombre)+'" oninput="mdi2Set('+i+',\'nombre\',this.value)"></td>'+
    '<td><select class="inp text-xs" onchange="mdi2Set('+i+',\'dest\',this.value,1)">'+opts(DEST,r.dest)+'</select></td>'+
    '<td><input type="number" step="0.001" min="0" class="inp text-xs" style="width:80px" value="'+r.cant+'" oninput="mdi2Set('+i+',\'cant\',this.value)"></td>'+
    '<td><select class="inp text-xs" onchange="mdi2Set('+i+',\'unidad\',this.value)">'+opts(['u','m','rollo','kg','lb','l','caja','par','yd','cm'],r.unidad)+'</select></td>'+
    '<td><input type="number" step="0.01" min="0" class="inp text-xs" style="width:90px" value="'+r.importe+'" oninput="mdi2Set('+i+',\'importe\',this.value)"></td>'+
    '<td class="font-semibold" id="mdi2u'+i+'"></td><td id="mdi2e'+i+'"></td>'+
    '<td><button type="button" class="btn btn-o btn-sm" onclick="mdi2Del('+i+')"><i class="fas fa-trash text-red-500"></i></button></td></tr>';
  }).join('');
  mdi2Upd();
}
function mdi2Upd(){
  var m=window._mdi;if(!m)return;var s=0;
  m.rows.forEach(function(r,i){
    s+=+r.importe||0;
    var u=$('mdi2u'+i),e=$('mdi2e'+i);
    if(u)u.textContent='$'+((+r.cant>0)?(+r.importe||0)/(+r.cant):0).toFixed(4);
    if(e)e.innerHTML=estadoFila(r);
  });
  s=r2(s);if($('mdi2Suma'))$('mdi2Suma').textContent=s.toFixed(2);
  var d=r2(m.base-s);if($('mdi2Diff')){$('mdi2Diff').textContent=d.toFixed(2);$('mdi2Diff').style.color=Math.abs(d)<0.05?'#047857':'#b45309'}
}
window.mdi2Set=function(i,k,v,re){var r=window._mdi.rows[i];if(!r)return;r[k]=(k==='cant'||k==='importe')?(+v||0):v;if(re)mdi2Render();else mdi2Upd()};
window.mdi2Add=function(code){window._mdi.rows.push({codigo:code||'',nombre:'',cant:1,unidad:'u',importe:0,dest:window._mdi.tipo});if(code)mdi2Look(window._mdi.rows.length-1,true);else mdi2Render()};
window.mdi2Del=function(i){window._mdi.rows.splice(i,1);if(!window._mdi.rows.length)window._mdi.rows.push({codigo:'',nombre:'',cant:1,unidad:'u',importe:0,dest:window._mdi.tipo});mdi2Render()};
window.mdi2Look=function(i,r){var row=window._mdi.rows[i],p=window.buscarProdPorCodigo(row.codigo);
  if(p){if(!row.nombre)row.nombre=p.nom;if(p.tipoInv&&isInv(p.tipoInv))row.dest=p.tipoInv}
  mdi2Render();var n=$('mdi2c'+(i+1));};
window.mdi2Cargar=function(){
  var inp=document.createElement('input');inp.type='file';inp.accept='.xml,.pdf,text/xml,application/pdf';
  inp.onchange=async function(){
    var f=inp.files&&inp.files[0];if(!f)return;var m=window._mdi,g=m.g;
    try{
      if(/\.pdf$/i.test(f.name)){
        g.rideNombre=f.name;var k=f.name.match(/\d{49}/);if(k&&!g.claveAcceso)g.claveAcceso=k[0];
        if(f.size<2500000){g.rideB64=await new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(fr.result)};fr.readAsDataURL(f)})}
        $('mdi2Soporte').textContent='RIDE adjunto: '+f.name+' (respaldo). Para importar ítems cargue el XML del SRI.';
        tst('RIDE guardado como respaldo. Los ítems se leen del XML autorizado.');
      }else{
        var txt=await f.text();g.xmlRaw=txt;
        var rec=typeof parseFacturaXmlSRI==='function'?parseFacturaXmlSRI(txt):null;
        if(!rec||!(rec.lineas&&rec.lineas.length)){tst('El XML no tiene detalle de ítems',true);return}
        g.lineas=rec.lineas;if(rec.claveAcceso)g.claveAcceso=rec.claveAcceso;
        if(rec.base!=null){g.base=rec.base;g.base0=rec.base0||0;g.iva=rec.iva;g.total=rec.total}
        if(rec.num)g.num=rec.num;
        g.desgloseInv=null;m.rows=filasDesde(g,m.tipo);
        m.base=r2((+g.base||0)+(+g.base0||0));$('mdi2Base').textContent=m.base.toFixed(2);$('mdi2Num').textContent=g.num||'—';
        $('mdi2Soporte').textContent='XML cargado: '+m.rows.length+' ítems';mdi2Render();tst('XML cargado: '+m.rows.length+' ítems listos para clasificar');
      }
    }catch(e){console.warn(e);tst('No se pudo leer el archivo',true)}
  };inp.click();
};
window.mdi2Ok=function(){
  var m=window._mdi;if(!m)return;var g=m.g;
  var rows=m.rows.filter(function(r){return (+r.cant||0)>0&&String(r.nombre||r.codigo).trim()});
  if(!rows.length){tst('Ingrese al menos un ítem con cantidad',true);return}
  var suma=r2(rows.reduce(function(a,r){return a+(+r.importe||0)},0));
  if(Math.abs(m.base-suma)>0.05&&!confirm('La suma de ítems ($'+suma.toFixed(2)+') difiere de la base ($'+m.base.toFixed(2)+'). ¿Continuar?'))return;
  var pago=$('mdi2Pago').value,inst=$('mdi2Inst').value,tipoD=$('mdi2Tipo').value,ref=$('mdi2Ref').value.trim(),fb=$('mdi2Fecha').value;
  var tot=+g.total||0,cred=/cr[eé]dito/i.test(pago),efe=/efectivo/i.test(pago);
  if(tot>UMB()&&!cred){
    if(efe){if(!confirm('Total > US$'+UMB()+' en efectivo: no es deducible ni da crédito de IVA. ¿Continuar?'))return}
    else if(!inst||!tipoD||!ref){tst('Total > US$'+UMB()+': registre institución, tipo y N° de comprobante/cheque',true);return}
  }
  var marg=+($('mdi2Margen').value)||0;
  g.desgloseInv=rows.map(function(r){var c=+r.cant,imp=r2(+r.importe||0);return{codigo:String(r.codigo||'').trim(),nombre:String(r.nombre||r.codigo).trim(),cant:c,unidad:r.unidad||'u',importe:imp,costoUnit:c>0?imp/c:0,dest:r.dest,margen:marg}});
  var invRows=g.desgloseInv.filter(function(r){return isInv(r.dest)}),dom=m.tipo;
  if(invRows.length){var best={};invRows.forEach(function(r){best[r.dest]=(best[r.dest]||0)+r.importe});dom=Object.keys(best).sort(function(a,b){return best[b]-best[a]})[0]}
  g.tipoInv=dom;g.cantInventario=r2(invRows.reduce(function(a,r){return a+r.cant},0));
  var ci=r2(invRows.reduce(function(a,r){return a+r.importe},0));g.costoUnitInv=g.cantInventario>0?ci/g.cantInventario:0;
  if(invRows.length)g.tipoGasto=dom==='MATERIA_PRIMA'?'Materia Prima':dom==='INSUMO'?'Insumo':dom==='PRODUCTO_TERMINADO'?'Producto Terminado':'Inventario / Mercadería';
  var cambioPago=pago!==g.pago;
  g.pago=pago;g.instFinanciera=inst;g.tipoDocPago=tipoD;g.refBanc=ref;g.comprobanteBancario=ref;g.fechaBanc=fb||g.fecha;
  g.bancarizado=!!(ref&&inst&&tipoD&&!efe&&tot>UMB());
  try{if(cambioPago&&g.asientoId&&(g.clasificacion||'NEGOCIO')==='NEGOCIO'&&typeof quitarAsientoCompra==='function'&&typeof contabilizarCompra==='function'){quitarAsientoCompra(g);contabilizarCompra(g)}}catch(e){console.warn(e)}
  var mm=$('modalDesgloseInv');if(mm)mm.remove();
  window.aplicarDesgloseAlInventario(g,dom,g.desgloseInv);
  try{sv()}catch(e){}
  ['rCompras','rBanc','rProductos','rInventario'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(e){}});
};
/* Aplicar al inventario: crea/actualiza SOLO productos (por código, barras o nombre); idempotente por ítem */
window.aplicarDesgloseAlInventario=function(g,tipo,desglose){
  if(!activeCli||!g)return;
  var d=D();d.productos=d.productos||[];g._invRows=g._invRows||{};
  var nuevos=0,act=0,omit=0;
  (desglose||g.desgloseInv||[]).forEach(function(row,idx){
    var dest=row.dest||tipo;if(!isInv(dest)){omit++;return}
    var key=idx+'|'+norm(row.codigo||row.nombre),prev=g._invRows[key],cant=+row.cant||0,cu=+row.costoUnit||(cant>0?(+row.importe||0)/cant:0);
    var code=String(row.codigo||'').trim();
    var p=prev&&d.productos.find(function(x){return x.id===prev.prodId})||(code&&window.buscarProdPorCodigo(code))||d.productos.find(function(x){return row.nombre&&norm(x.nom)===norm(row.nombre)});
    if(!p){
      var nid=(typeof nId==='function'?nId(d.productos):Date.now()+idx);
      var uni={u:'UNIDAD',caja:'CAJA'}[row.unidad]||row.unidad||'UNIDAD';
      p={id:nid,cod:code||('PRD'+String(nid).padStart(3,'0')),barcode:/^\d{8,14}$/.test(code)?code:'',codProveedor:code,nom:String(row.nombre||code).slice(0,120),
        tipoInv:dest,categoria:dest==='MATERIA_PRIMA'?'Materia prima':dest==='INSUMO'?'Insumos':dest==='PRODUCTO_TERMINADO'?'Producto terminado':'Mercadería',
        unidad:uni,stock:0,min:0,costo:0,precio:row.margen>0?r2(cu*(1+row.margen/100)):0,iva:(+g.iva>0)?1:0,estado:'ACTIVO',ubic:'',notas:'Origen compra '+(g.num||g.id)+' · '+(g.prov||''),proveedor:g.prov||'',compraId:g.id,movimientos:[]};
      d.productos.push(p);nuevos++;
    }else act++;
    var delta=r2(cant-(prev?+prev.cant:0));
    if(delta!==0){
      var antes=+p.stock||0,ca=+p.costo||0,ns=r2(antes+delta);
      if(delta>0)p.costo=ns>0?Math.round(((antes*ca)+(delta*cu))/ns*10000)/10000:cu;
      p.stock=Math.max(0,ns);p.tipoInv=dest;p.movimientos=p.movimientos||[];
      p.movimientos.push({tipo:'entrada_compra',compraId:g.id,cant:delta,costoUnit:cu,fecha:g.fecha||new Date().toISOString().slice(0,10)});
      if(delta>0&&typeof window.registrarKardex==='function'){try{window.registrarKardex(p.id,'EN',delta,cu,'Compra '+(g.num||g.id)+' desglose',g.fecha)}catch(e){}}
    }
    g._invRows[key]={prodId:p.id,cant:cant,costoUnit:cu};
  });
  g._invAplicado=true;
  try{bit('Desglose a inventario',(g.num||g.id)+' · '+nuevos+' nuevos · '+act+' actualizados · '+omit+' no inventariables')}catch(e){}
  try{sv()}catch(e){}
  tst('Inventario: '+nuevos+' producto(s) nuevo(s), '+act+' actualizado(s)'+(omit?' · '+omit+' ítem(s) fuera de inventario':''));
};
/* Fix: el botón buscaba en contData.gastos (no existe); las compras están en contData.compras */
window.abrirDesgloseDesdeCompra=function(id){
  var g=((D()||{}).compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g){tst('Compra no encontrada',true);return}
  var t=g.tipoInv||'MERCADERIA',tg=String(g.tipoGasto||'');
  if(/materia/i.test(tg))t='MATERIA_PRIMA';else if(/insumo/i.test(tg))t='INSUMO';else if(/terminado/i.test(tg))t='PRODUCTO_TERMINADO';
  window.abrirModalDesgloseCompra(g,t,null);
};
/* Cargar XML/RIDE desde la ficha: al cargar, los productos pasan directo al desglose de inventario */
window.adjuntarXmlCompra=function(id){
  var inp=document.createElement('input');inp.type='file';inp.accept='.xml,.pdf,text/xml,application/pdf';
  inp.onchange=async function(){
    var f=inp.files&&inp.files[0];if(!f)return;
    var g=((D()||{}).compras||[]).find(function(x){return String(x.id)===String(id)});if(!g)return;
    try{
      if(/\.pdf$/i.test(f.name)){
        g.rideNombre=f.name;var k=f.name.match(/\d{49}/);if(k&&!g.claveAcceso)g.claveAcceso=k[0];
        if(f.size<2500000)g.rideB64=await new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(fr.result)};fr.readAsDataURL(f)});
        sv();tst('RIDE adjuntado como respaldo. Cargue el XML para importar ítems.');return;
      }
      var txt=await f.text();g.xmlRaw=txt;
      var rec=typeof parseFacturaXmlSRI==='function'?parseFacturaXmlSRI(txt):null;
      if(rec){if(rec.lineas&&rec.lineas.length)g.lineas=rec.lineas;if(rec.claveAcceso)g.claveAcceso=rec.claveAcceso;
        if(rec.base!=null){g.base=rec.base;g.base0=rec.base0||0;g.iva=rec.iva;g.total=rec.total}if(rec.num)g.num=rec.num;g.desgloseInv=null}
      sv();try{rCompras()}catch(e){}
      if(g.lineas&&g.lineas.length&&(g.clasificacion||'NEGOCIO')!=='PERSONAL'){
        var inv=/materia|insumo|inventario|mercader|terminado/i.test(String(g.tipoGasto||''));
        if(inv||confirm('XML cargado con '+g.lineas.length+' ítems. ¿Desglosar y enviar los productos a inventario?'))window.abrirDesgloseDesdeCompra(g.id);
      }else tst('XML cargado');
    }catch(e){console.warn(e);tst('No se pudo leer el archivo',true)}
  };inp.click();
};
/* Botón "Desglose / inventario" dentro de la ficha de compra */
function uiFichaCompra(){
  var m=$('modalPrevCompra');if(!m||m.querySelector('.v101-dg'))return;
  var btn=[].slice.call(m.querySelectorAll('button')).find(function(b){return /adjuntarXmlCompra\(/.test(b.getAttribute('onclick')||'')});if(!btn)return;
  var id=(btn.getAttribute('onclick').match(/adjuntarXmlCompra\((\d+|'[^']+')\)/)||[])[1];if(!id)return;
  btn.insertAdjacentHTML('afterend','<button type="button" class="btn btn-n btn-sm v101-dg" onclick="document.getElementById(\'modalPrevCompra\').remove();abrirDesgloseDesdeCompra('+id+')"><i class="fas fa-layer-group"></i> Desglose / inventario / pago</button>');
}

/* ---------- 4. Editar venta (facturación) ---------- */
function ivaFactor(){return 1.15}
window.editarVenta=function(id){
  var v=((D()||{}).ventas||[]).find(function(x){return String(x.id)===String(id)});if(!v)return;
  if(v.estado==='ANULADA'){tst('Venta anulada: no se puede editar',true);return}
  var aut=/AUTORIZ/i.test(String(v.estadoFE||'')+' '+String(v.estadoSRI||'')),lock=aut?' disabled':'';
  window._ev={v:v,aut:aut,lineas:JSON.parse(JSON.stringify(v.lineas||[]))};
  var old=$('modalEditVenta');if(old)old.remove();
  var f=function(l,k,val,t){return '<div><label class="lbl">'+l+'</label><input id="ev_'+k+'" class="inp text-xs" type="'+(t||'text')+'" value="'+esc(val||'')+'"'+lock+'></div>'};
  var h='<div class="modal-bg" id="modalEditVenta"><div class="modal-box" style="max-width:900px;max-height:92vh;overflow:auto">'+
  '<div class="flex justify-between items-start mb-2"><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-pen"></i> Editar venta '+esc(v.num)+'</h3><button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalEditVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
  (aut?'<div class="alert-b mb-2"><i class="fas fa-lock"></i> Comprobante <b>autorizado por el SRI</b>: montos, ítems y cliente no se pueden modificar. Puede corregir forma de pago, bancarización y observación. Para otros cambios emita una <b>nota de crédito</b> o anule.</div>':'')+
  '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">'+f('Fecha','fecha',v.fecha,'date')+f('Cliente','cliente',v.cliente)+f('Identificación','ident',v.ident)+f('Email','email',v.email)+f('Dirección','dir',v.dir)+f('Teléfono','tel',v.tel)+
  '<div class="md:col-span-2"><label class="lbl">Observación</label><input id="ev_obs" class="inp text-xs" value="'+esc(v.obs||v.observacion||'')+'"></div></div>'+
  '<div class="tbl-wrap mb-2"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th>Cant.</th><th>P. unit.</th><th>IVA</th><th>Total</th><th></th></tr></thead><tbody id="evBody"></tbody></table></div>'+
  (aut?'':'<div class="flex gap-2 mb-2"><button type="button" class="btn btn-o btn-sm" onclick="evAdd()"><i class="fas fa-plus"></i> Línea</button><input id="evScan" class="inp text-xs" style="width:240px" placeholder="Escanear código + Enter" onkeydown="if(event.key===\'Enter\'){event.preventDefault();evScan(this.value);this.value=\'\'}"></div>')+
  '<div class="p-3 rounded-lg bg-slate-50 border mb-3"><p class="text-xs font-bold text-navy-800 uppercase mb-2"><i class="fas fa-university"></i> Cobro y bancarización</p>'+
  '<div class="grid grid-cols-2 md:grid-cols-5 gap-2"><div><label class="lbl">Forma de pago</label><select id="ev_pago" class="inp text-xs">'+opts(PAGOS,v.pago||'Efectivo')+'</select></div>'+
  '<div><label class="lbl">Institución</label><select id="ev_inst" class="inp text-xs">'+opts(INST,v.instFinanciera,'—')+'</select></div>'+
  '<div><label class="lbl">Tipo documento</label><select id="ev_tipo" class="inp text-xs">'+opts(TIPOS,v.tipoDocPago,'—')+'</select></div>'+
  '<div><label class="lbl">N° transferencia / cheque</label><input id="ev_ref" class="inp text-xs" value="'+esc(v.refBanc||'')+'"></div>'+
  '<div><label class="lbl">Fecha movimiento</label><input id="ev_fb" type="date" class="inp text-xs" value="'+esc(v.fechaBanc||v.fecha||'')+'"></div></div></div>'+
  '<div class="flex justify-between items-center border-t pt-3"><b>Total: $<span id="evTot">0.00</span></b><div class="flex gap-2"><button type="button" class="btn btn-o" onclick="document.getElementById(\'modalEditVenta\').remove()">Cancelar</button><button type="button" class="btn btn-g" onclick="evGuardar()"><i class="fas fa-save"></i> Guardar cambios</button></div></div></div></div>';
  document.body.insertAdjacentHTML('beforeend',h);evRender();
};
function evCalc(){
  var np=typeof esNegocioPopular==='function'&&esNegocioPopular(),b=0,b0=0,iva=0;
  window._ev.lineas.forEach(function(l){var s=r2((+l.cant||0)*(+l.precio||0));l.sub=s;if(np||!l.iva){l.iva=np?0:l.iva;b0+=s;l.tot=s}else{b+=s;iva+=s*(ivaFactor()-1);l.tot=r2(s*ivaFactor())}});
  return{base:r2(b),base0:r2(b0),iva:r2(iva),total:r2(b+b0+iva)};
}
function evRender(){
  var e=window._ev,lk=e.aut?' disabled':'';
  $('evBody').innerHTML=e.lineas.map(function(l,i){
    return '<tr><td><input class="inp text-xs" value="'+esc(l.nom||l.desc||'')+'" oninput="evSet('+i+',\'nom\',this.value)"'+lk+'></td>'+
    '<td><input type="number" step="0.01" class="inp text-xs" style="width:80px" value="'+(+l.cant||0)+'" oninput="evSet('+i+',\'cant\',this.value)"'+lk+'></td>'+
    '<td><input type="number" step="0.01" class="inp text-xs" style="width:90px" value="'+(+l.precio||0)+'" oninput="evSet('+i+',\'precio\',this.value)"'+lk+'></td>'+
    '<td><select class="inp text-xs" onchange="evSet('+i+',\'iva\',this.value)"'+lk+'><option value="1"'+(l.iva?' selected':'')+'>15%</option><option value="0"'+(l.iva?'':' selected')+'>0%</option></select></td>'+
    '<td id="evT'+i+'" class="font-semibold"></td><td>'+(e.aut?'':'<button type="button" class="btn btn-o btn-sm" onclick="evDel('+i+')"><i class="fas fa-trash text-red-500"></i></button>')+'</td></tr>';
  }).join('');evUpd();
}
function evUpd(){var t=evCalc();window._ev.lineas.forEach(function(l,i){var c=$('evT'+i);if(c)c.textContent='$'+(+l.tot||0).toFixed(2)});$('evTot').textContent=t.total.toFixed(2)}
window.evSet=function(i,k,v){var l=window._ev.lineas[i];l[k]=(k==='nom')?v:+v;evUpd()};
window.evAdd=function(){window._ev.lineas.push({nom:'',cant:1,precio:0,iva:1});evRender()};
window.evDel=function(i){window._ev.lineas.splice(i,1);evRender()};
window.evScan=function(c){var p=window.buscarProdPorCodigo(c);if(!p){tst('Producto no encontrado: '+c,true);return}
  var ya=window._ev.lineas.find(function(l){return l.prodId==p.id});if(ya)ya.cant=(+ya.cant||0)+1;else window._ev.lineas.push({prodId:p.id,cod:p.cod,nom:p.nom,cant:1,precio:p.precio,iva:p.iva});evRender()};
window.evGuardar=function(){
  var e=window._ev,v=e.v,d=D();
  var pago=$('ev_pago').value,inst=$('ev_inst').value,tipo=$('ev_tipo').value,ref=$('ev_ref').value.trim(),fb=$('ev_fb').value;
  var t=e.aut?{base:v.base,base0:v.base0,iva:v.iva,total:v.total}:evCalc();
  if(!e.aut&&!e.lineas.length){tst('La venta necesita al menos una línea',true);return}
  var cred=/cr[eé]dito/i.test(pago),efe=/efectivo/i.test(pago);
  if(t.total>UMB()&&!cred){
    if(efe){if(!confirm('Total > US$'+UMB()+' en efectivo no cumple bancarización. ¿Continuar?'))return}
    else if(!inst||!tipo||!ref){tst('Total > US$'+UMB()+': registre institución, tipo y N° de transferencia/cheque',true);return}
  }
  var _eS=window.JAV_INV?JAV_INV.validarEdicion(v,e.lineas):null;if(_eS){tst(_eS,true);return}
  if(!e.aut){
    v.lineas=e.lineas;v.base=t.base;v.base0=t.base0;v.iva=t.iva;v.total=t.total;
    ['fecha','cliente','ident','email','dir','tel'].forEach(function(k){var el=$('ev_'+k);if(el)v[k]=el.value.trim()});
    v.cobrado=cred?Math.min(+v.cobrado||0,t.total):t.total;
    if(window.JAV_INV){JAV_INV.sincronizarVenta(v,{motivo:'Edición de venta'});JAV_INV.reasentarVenta(v)}
  }else{
    if(!cred&&(+v.cobrado||0)<v.total)v.cobrado=v.total;
    if(window.JAV_INV){
      (e.lineas||[]).forEach(function(l,i){if(v.lineas&&v.lineas[i]&&l.prodId){v.lineas[i].prodId=l.prodId;if(l.cod)v.lineas[i].cod=l.cod}});
      var _eA=JAV_INV.sincronizarVenta(v,{motivo:'Asignación de códigos'});
      if(_eA.mov)tst('Inventario actualizado: '+_eA.mov+' movimiento(s) · kárdex al día');
    }
  }
  v.obs=$('ev_obs').value;v.pago=pago;v.instFinanciera=inst;v.tipoDocPago=tipo;v.refBanc=ref;v.comprobanteBancario=ref;v.fechaBanc=fb||v.fecha;
  v.bancarizado=!!(ref&&inst&&tipo&&!efe&&v.total>UMB());v.editadoEn=new Date().toISOString();
  try{bit('Editó venta',v.num+' · $'+(+v.total).toFixed(2)+(e.aut?' (solo cobro/bancarización)':''))}catch(x){}
  try{sv()}catch(x){}
  $('modalEditVenta').remove();
  try{if(typeof refrescarContabilidad==='function')refrescarContabilidad()}catch(x){}
  ['rVentas','rBanc','rProductos','rCartera'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(x){}});
  tst('Venta actualizada'+(v.bancarizado?' · enviada a Bancarización':''));
};
function uiEditVenta(){
  var tb=$('ventasTabla');if(!tb||!D())return;var ventas=D().ventas||[];
  tb.querySelectorAll('tr').forEach(function(tr){
    if(tr.querySelector('.v101-edit'))return;var td=tr.children[1],last=tr.lastElementChild;if(!td||!last)return;
    var num=td.textContent.trim(),v=ventas.find(function(x){return String(x.num)===num});if(!v||v.estado==='ANULADA')return;
    var b=document.createElement('button');b.type='button';b.className='btn btn-o btn-sm v101-edit ml-1';b.title='Editar venta';b.innerHTML='<i class="fas fa-pen"></i>';
    b.onclick=function(ev){ev.stopPropagation();window.editarVenta(v.id)};last.appendChild(b);
  });
}

/* ---------- 5. Arranque ---------- */
var _t=0;
function tick(){try{uiBarras();uiFichaCompra();uiEditVenta()}catch(e){}}
setInterval(tick,1200);document.addEventListener('DOMContentLoaded',tick);
console.log('JAVTEFA v10.1 · desglose XML/RIDE + bancarización · editar venta · lector de barras');
})();

/* ===== JAVTEFA v10.2 · Compras manual con detalle/liquidación · Escáner percha-precios · Toma física con reconteo · Arqueo con controles ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var D=function(){return activeCli&&activeCli.contData};
var tst=function(m,e){try{toast(m,!!e)}catch(x){}};
var norm=function(s){return String(s==null?'':s).trim().toLowerCase()};
var pad=function(n,l){return String(n).padStart(l||2,'0')};
var hoy=function(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
var hora=function(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
var opts=function(list,val,ph){return (ph?'<option value="">'+ph+'</option>':'')+list.map(function(o){var v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(String(v)===String(val)?' selected':'')+'>'+esc(t)+'</option>'}).join('')};
var user=function(){try{return typeof roleUser==='function'?roleUser():''}catch(e){return ''}};
var timers={};var later=function(k,fn,ms){clearTimeout(timers[k]);timers[k]=setTimeout(fn,ms||700)};
var saveSoon=function(){later('sv',function(){try{sv()}catch(e){}})};
function beep(ok){try{var c=window._ac||(window._ac=new(window.AudioContext||window.webkitAudioContext)()),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=ok?1100:220;g.gain.value=.08;o.start();o.stop(c.currentTime+(ok?.08:.25))}catch(e){}}
window.scanBeep=beep;
function empleadosList(){return ((D()||{}).empleados||[]).map(function(e){return e.nombre||e.nom||((e.apellidos||'')+' '+(e.nombres||'')).trim()}).filter(Boolean)}
function dl(id){return '<datalist id="'+id+'">'+empleadosList().map(function(n){return '<option value="'+esc(n)+'">'}).join('')+'</datalist>'}

/* ================= 1. FACTURACIÓN: escáner con cantidad (5*código) y sonido ================= */
var _apr2=window.agregarProdRapido;
if(typeof _apr2==='function'){
  window.agregarProdRapido=function(txt){
    txt=String(txt||'').trim();if(!txt)return;
    var m=txt.match(/^(\d+)\s*[*xX]\s*(.+)$/),qty=1;if(m){qty=Math.min(999,+m[1]||1);txt=m[2].trim()}
    var p=window.buscarProdPorCodigo?window.buscarProdPorCodigo(txt):null;
    var ok=!!p||((D()||{}).productos||[]).some(function(x){return norm(x.nom).indexOf(norm(txt))>=0});
    beep(ok);if(!ok)qty=1;
    for(var i=0;i<qty;i++)_apr2.call(this,txt);
  };
}

/* ================= 2. COMPRAS MANUAL: detalle, tipo de comprobante y liquidación de compra ================= */
var CD_DEST=[['GASTO','Gasto / servicio (según tipo de gasto)'],['MERCADERIA','Inventario · mercadería'],['MATERIA_PRIMA','Inventario · materia prima'],['INSUMO','Inventario · insumo'],['ACTIVO_FIJO','Activo fijo']];
var TC={'01':'Factura','02':'Nota de venta','03':'Liquidación de compra','99':'Otro documento'};
window._cd=window._cd||{rows:[{cod:'',desc:'',cant:1,pu:0,iva:1,dest:'GASTO'}]};
function cdPanel(){
  var box=$('gBancBox');if(!box||$('cdPanel'))return;
  box.insertAdjacentHTML('beforebegin',
  '<div id="cdPanel" class="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200">'+
  '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2"><div><label class="lbl">Tipo de comprobante</label><select id="gTipoComp" class="inp text-xs" onchange="cdTipo()">'+opts(Object.keys(TC).map(function(k){return [k,TC[k]]}),'01')+'</select></div>'+
  '<div class="md:col-span-2"><label class="lbl">Concepto / descripción general (va al Libro Diario)</label><input id="gConcepto" class="inp text-xs" placeholder="Ej. Compra de tela polar y botones para producción"></div></div>'+
  '<div id="cdHint" class="hidden alert-b mb-2"><i class="fas fa-info-circle"></i> <b>Liquidación de compra:</b> se usa cuando compra a quien no emite factura (artesano, agricultor, persona sin RUC). Usted emite el comprobante, <b>detalle cada bien o servicio</b> y aplique la retención que corresponda (ATS cód. 346).</div>'+
  '<p class="text-xs font-bold text-navy-800 uppercase mb-1"><i class="fas fa-list"></i> Detalle de lo comprado</p>'+
  '<div class="tbl-wrap"><table class="tbl text-xs"><thead><tr><th>Código</th><th>Descripción</th><th>Cant.</th><th>P. unit.</th><th>IVA</th><th>Destino</th><th>Total</th><th></th></tr></thead><tbody id="cdBody"></tbody></table></div>'+
  '<div class="flex flex-wrap gap-2 mt-2 items-center"><button type="button" class="btn btn-o btn-sm" onclick="cdAdd()"><i class="fas fa-plus"></i> Línea</button>'+
  '<button type="button" class="btn btn-o btn-sm" onclick="abrirCamaraScan(function(c){cdAdd(c)})"><i class="fas fa-camera"></i> Escanear</button>'+
  '<span class="text-xs text-slate-500 ml-auto">Base 15%: $<b id="cdB15">0.00</b> · Base 0%: $<b id="cdB0">0.00</b> · IVA: $<b id="cdIva">0.00</b> · <b>Total: $<span id="cdTot">0.00</span></b></span></div>'+
  '<p class="text-[10px] text-slate-500 mt-1">Si llena el detalle, Base 15% y Base 0% se calculan solos. Si lo deja vacío puede ingresar las bases manualmente.</p></div>');
  cdRender();
}
function cdRender(){
  var b=$('cdBody');if(!b)return;
  b.innerHTML=window._cd.rows.map(function(r,i){
    return '<tr><td><input id="cdCod'+i+'" class="inp text-xs font-mono" style="width:105px" value="'+esc(r.cod)+'" oninput="cdSet('+i+',\'cod\',this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();cdLook('+i+')}" placeholder="escanee"></td>'+
    '<td><input class="inp text-xs" style="min-width:210px" value="'+esc(r.desc)+'" oninput="cdSet('+i+',\'desc\',this.value)" placeholder="Qué se compra: material, insumo, servicio…"></td>'+
    '<td><input type="number" step="0.001" min="0" class="inp text-xs" style="width:75px" value="'+r.cant+'" oninput="cdSet('+i+',\'cant\',this.value)"></td>'+
    '<td><input type="number" step="0.0001" min="0" class="inp text-xs" style="width:90px" value="'+r.pu+'" oninput="cdSet('+i+',\'pu\',this.value)"></td>'+
    '<td><select class="inp text-xs" onchange="cdSet('+i+',\'iva\',this.value)"><option value="1"'+(+r.iva?' selected':'')+'>15%</option><option value="0"'+(+r.iva?'':' selected')+'>0%</option></select></td>'+
    '<td><select class="inp text-xs" onchange="cdSet('+i+',\'dest\',this.value)">'+opts(CD_DEST,r.dest)+'</select></td>'+
    '<td class="font-semibold" id="cdT'+i+'">$0.00</td><td><button type="button" class="btn btn-o btn-sm" onclick="cdDel('+i+')"><i class="fas fa-trash text-red-500"></i></button></td></tr>';
  }).join('');cdUpd();
}
function cdTot(){var b15=0,b0=0;window._cd.rows.forEach(function(r){var s=r2((+r.cant||0)*(+r.pu||0));r.sub=s;if(+r.iva)b15+=s;else b0+=s});return{b15:r2(b15),b0:r2(b0),iva:r2(b15*0.15),has:window._cd.rows.some(function(r){return r.sub>0})}}
function cdUpd(){
  var t=cdTot();
  window._cd.rows.forEach(function(r,i){var c=$('cdT'+i);if(c)c.textContent='$'+(+r.sub||0).toFixed(2)});
  if($('cdB15')){$('cdB15').textContent=t.b15.toFixed(2);$('cdB0').textContent=t.b0.toFixed(2);$('cdIva').textContent=t.iva.toFixed(2);$('cdTot').textContent=r2(t.b15+t.b0+t.iva).toFixed(2)}
  var g1=$('gBase'),g0=$('gBase0');
  if(g1&&g0){g1.readOnly=g0.readOnly=t.has;
    if(t.has){g1.value=t.b15;g0.value=t.b0;
      try{g1.dispatchEvent(new Event('input',{bubbles:true}))}catch(e){}
      try{var gp=$('gPago');if(gp)gp.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){}}}
}
window.cdSet=function(i,k,v){var r=window._cd.rows[i];if(!r)return;r[k]=(k==='cant'||k==='pu'||k==='iva')?(+v||0):v;cdUpd()};
window.cdAdd=function(code){window._cd.rows.push({cod:code||'',desc:'',cant:1,pu:0,iva:1,dest:'GASTO'});if(code)window.cdLook(window._cd.rows.length-1);else cdRender()};
window.cdDel=function(i){window._cd.rows.splice(i,1);if(!window._cd.rows.length)window._cd.rows.push({cod:'',desc:'',cant:1,pu:0,iva:1,dest:'GASTO'});cdRender()};
window.cdLook=function(i){var r=window._cd.rows[i],p=window.buscarProdPorCodigo&&window.buscarProdPorCodigo(r.cod);
  if(p){if(!r.desc)r.desc=p.nom;if(!+r.pu)r.pu=+p.costo||0;r.dest=p.tipoInv&&/MERCADERIA|MATERIA|INSUMO/.test(p.tipoInv)?p.tipoInv:'MERCADERIA';r.iva=+p.iva?1:0;beep(true)}else if(r.cod)beep(false);
  cdRender()};
window.cdTipo=function(){var h=$('cdHint'),v=$('gTipoComp').value;if(h)h.classList.toggle('hidden',v!=='03');
  var n=$('gNum');if(n)n.placeholder=v==='03'?'N° de su liquidación 001-001-000000001':'001-001-000000001'};
var _sv3=window.svCompra;
if(typeof _sv3==='function'){
  window.svCompra=function(){
    if(!activeCli)return;
    var rows=window._cd.rows.filter(function(r){return String(r.desc).trim()||(+r.cant>0&&+r.pu>0)});
    var tcEl=$('gTipoComp'),tc=tcEl?tcEl.value:'01',num=($('gNum').value||'').trim(),pid=($('gProvIdent').value||'').trim();
    if(rows.some(function(r){return !String(r.desc).trim()})){tst('Cada línea del detalle necesita descripción',true);return}
    if(tc==='03'&&!rows.length){tst('La liquidación de compra requiere el detalle de lo adquirido',true);return}
    if(num&&(tc==='01'||tc==='03')&&!/^\d{3}-\d{3}-\d{9}$/.test(num)&&!confirm('El N° "'+num+'" no tiene el formato 000-000-000000000. ¿Registrar igual?'))return;
    if(num&&pid&&((D().compras)||[]).some(function(c){return norm(c.num)===norm(num)&&norm(c.provIdent)===norm(pid)})){tst('Ya existe una compra de ese proveedor con el N° '+num,true);return}
    var concepto=($('gConcepto')&&$('gConcepto').value.trim())||rows.map(function(r){return r.desc}).join(' · ');
    var inv={};rows.forEach(function(r){if(r.dest!=='GASTO')inv[r.dest]=(inv[r.dest]||0)+(r.sub||0)});
    var dom=Object.keys(inv).sort(function(a,b){return inv[b]-inv[a]})[0];
    if(dom){var sel=$('gTipoGasto');if(sel)sel.value=dom==='ACTIVO_FIJO'?'Activo Fijo':'Inventario'}
    var n0=(D().compras||[]).length,r=_sv3.apply(this,arguments);
    var cs=D().compras||[];
    if(cs.length>n0){
      var g=cs[cs.length-1];
      g.tipoComprobante=tc;g.tipoDoc=TC[tc];g.liquidacionCompra=(tc==='03');g.concepto=concepto.slice(0,300);
      if(rows.length)g.lineas=rows.map(function(r){return{nom:r.desc,codigo:r.cod,cant:+r.cant,precio:+r.pu,pvp:+r.pu,total:r2(r.sub),iva:+r.iva,dest:r.dest}});
      try{var a=(D().asientos||[]).find(function(x){return x.id===g.asientoId||x.ref==='compra-'+g.id});if(a&&g.concepto&&String(a.glosa).indexOf(g.concepto)<0)a.glosa=(a.glosa+' — '+g.concepto).slice(0,400)}catch(e){}
      try{bit('Compra '+TC[tc],(g.num||'')+' · '+g.concepto)}catch(e){}
      try{sv()}catch(e){}
      window._cd.rows=[{cod:'',desc:'',cant:1,pu:0,iva:1,dest:'GASTO'}];if($('gConcepto'))$('gConcepto').value='';cdRender();
      var gb=$('gBase'),g0=$('gBase0');if(gb)gb.readOnly=false;if(g0)g0.readOnly=false;
      if(tc==='03')tst('Liquidación de compra registrada. Recuerde la retención al proveedor.');
      if(dom&&dom!=='ACTIVO_FIJO')setTimeout(function(){if(confirm('¿Enviar ahora los ítems de inventario al desglose (stock/costo/pago)?'))window.abrirDesgloseDesdeCompra&&window.abrirDesgloseDesdeCompra(g.id)},350);
    }
    return r;
  };
}
var _cc=window.contabilizarCompra;
if(typeof _cc==='function'){window.contabilizarCompra=function(g){var r=_cc.apply(this,arguments);
  try{if(g&&g.concepto&&g.asientoId){var a=(D().asientos||[]).find(function(x){return x.id===g.asientoId});if(a&&String(a.glosa).indexOf(g.concepto)<0)a.glosa=(a.glosa+' — '+g.concepto).slice(0,400)}}catch(e){}return r}}

/* ================= 3. GESTIÓN DE PRODUCTO: escáner rápido (percha y precios) ================= */
window._qs={log:[],cur:null};
window.abrirEscanerRapido=function(){
  var old=$('modalQS');if(old)old.remove();
  document.body.insertAdjacentHTML('beforeend','<div class="modal-bg" id="modalQS"><div class="modal-box" style="max-width:760px;max-height:92vh;overflow:auto">'+
  '<div class="flex justify-between items-start mb-2"><div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-barcode text-gold-500"></i> Escáner rápido · percha y precios</h3><p class="text-xs text-slate-500">Escanee un producto: ajuste precio, asigne percha/ubicación y siga con el siguiente. Código nuevo = alta rápida.</p></div><button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalQS\').remove()"><i class="fas fa-times"></i></button></div>'+
  '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2"><div class="md:col-span-2"><label class="lbl">Escanear código</label><div class="flex gap-1"><input id="qsIn" class="inp" placeholder="Apunte el lector aquí y escanee" autocomplete="off"><button type="button" class="btn btn-o btn-sm" onclick="abrirCamaraScan(function(c){qsBuscar(c)})"><i class="fas fa-camera"></i></button></div></div>'+
  '<div><label class="lbl">Percha / ubicación a asignar</label><input id="qsUbic" class="inp" placeholder="Ej. Pasillo A-3 / Percha 2"></div></div>'+
  '<div id="qsCard" class="p-3 border rounded-lg bg-slate-50 text-sm text-slate-500">Esperando escaneo…</div>'+
  '<div class="mt-3"><p class="text-xs font-bold text-navy-800 mb-1">Últimos movimientos</p><div id="qsLog" class="text-xs text-slate-600 space-y-0.5"></div></div></div></div>');
  var i=$('qsIn');i.focus();i.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();var c=i.value.trim();i.value='';if(c)window.qsBuscar(c)}});
};
window.qsBuscar=function(code){
  var p=window.buscarProdPorCodigo(code),card=$('qsCard'),ub=($('qsUbic')||{}).value||'';
  if(p){
    beep(true);if(ub.trim()){p.ubic=ub.trim();p.ubicacion=ub.trim();saveSoon();qsLog('📍 '+p.nom+' → '+ub.trim())}
    window._qs.cur=p.id;var mg=(+p.precio>0)?r2(((+p.precio-(+p.costo||0))/(+p.precio))*100):0;
    card.className='p-3 border rounded-lg bg-white text-sm';
    card.innerHTML='<div class="flex justify-between"><div><b>'+esc(p.nom)+'</b><div class="text-xs text-slate-500 font-mono">'+esc(p.cod)+' · '+esc(p.barcode||'sin barras')+'</div></div><div class="text-right text-xs">Stock <b>'+(+p.stock||0)+'</b><br>Costo <b>$'+(+p.costo||0).toFixed(4)+'</b></div></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-2"><div><label class="lbl">Precio venta $</label><input id="qsPrecio" type="number" step="0.01" class="inp" value="'+(+p.precio||0)+'"></div>'+
    '<div><label class="lbl">Ubicación</label><input id="qsU2" class="inp" value="'+esc(p.ubic||'')+'"></div><div><label class="lbl">Stock mínimo</label><input id="qsMin" type="number" class="inp" value="'+(+p.min||0)+'"></div></div>'+
    '<div class="flex justify-between items-center mt-2"><span class="text-xs text-slate-500">Margen actual: <b>'+mg+'%</b></span><button type="button" class="btn btn-g btn-sm" onclick="qsGuardar()"><i class="fas fa-check"></i> Guardar y siguiente (Enter)</button></div>';
    ['qsPrecio','qsU2','qsMin'].forEach(function(id){$(id).addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();window.qsGuardar()}})});
    $('qsPrecio').focus();$('qsPrecio').select();
  }else{
    beep(false);window._qs.cur=null;
    card.className='p-3 border rounded-lg bg-amber-50 text-sm';
    card.innerHTML='<b>Código nuevo: '+esc(code)+'</b><div class="grid grid-cols-3 gap-2 mt-2"><div class="col-span-3"><label class="lbl">Nombre *</label><input id="qsNom" class="inp"></div><div><label class="lbl">Costo $</label><input id="qsCosto" type="number" step="0.01" class="inp" value="0"></div><div><label class="lbl">Precio venta $</label><input id="qsPrecioN" type="number" step="0.01" class="inp" value="0"></div><div><label class="lbl">IVA</label><select id="qsIvaN" class="inp"><option value="1">15%</option><option value="0">0%</option></select></div></div>'+
    '<div class="text-right mt-2"><button type="button" class="btn btn-g btn-sm" onclick="qsCrear(\''+esc(code).replace(/'/g,'')+'\')"><i class="fas fa-plus"></i> Crear producto</button></div>';
    $('qsNom').focus();$('qsNom').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();window.qsCrear(code)}});
  }
};
function qsLog(t){var l=window._qs.log;l.unshift(t);if(l.length>8)l.pop();var b=$('qsLog');if(b)b.innerHTML=l.map(function(x){return '<div>'+esc(x)+'</div>'}).join('')}
function qsReset(){var c=$('qsCard');if(c){c.className='p-3 border rounded-lg bg-slate-50 text-sm text-slate-500';c.textContent='Esperando escaneo…'}var i=$('qsIn');if(i)i.focus();try{rProductos()}catch(e){}}
window.qsGuardar=function(){
  var d=D(),p=d.productos.find(function(x){return x.id===window._qs.cur});if(!p)return;
  var np=+$('qsPrecio').value||0,old=+p.precio||0;
  if(np>0&&np<(+p.costo||0)&&!confirm('El precio ($'+np+') es menor al costo ($'+(+p.costo).toFixed(2)+'). ¿Guardar igual?'))return;
  p.precio=np;p.precioAuto=false;p.ubic=($('qsU2').value||'').trim();p.ubicacion=p.ubic;p.min=+$('qsMin').value||0;
  try{bit('Precio/percha por escáner',p.cod+' · $'+old+' → $'+np)}catch(e){}
  qsLog('✔ '+p.nom+' · $'+np+(p.ubic?' · '+p.ubic:''));saveSoon();beep(true);qsReset();
};
window.qsCrear=function(code){
  var d=D(),nom=($('qsNom').value||'').trim();if(!nom){tst('Escriba el nombre',true);return}
  var nid=nId(d.productos);
  d.productos.push({id:nid,cod:'PRD'+pad(nid,3),barcode:/^\d{8,14}$/.test(code)?code:'',codProveedor:code,nom:nom,categoria:'General',unidad:'UNIDAD',precio:+$('qsPrecioN').value||0,costo:+$('qsCosto').value||0,stock:0,min:0,iva:+$('qsIvaN').value,estado:'ACTIVO',ubic:($('qsUbic').value||'').trim(),notas:'Alta por escáner',movimientos:[]});
  qsLog('➕ Nuevo: '+nom+' ('+code+')');saveSoon();beep(true);qsReset();
};

/* ================= 4. INVENTARIO: toma física con reconteo ================= */
var MOTIVOS=['Inventario periódico','Cierre contable / anual','Rotación cíclica','Auditoría','Faltante o sobrante sospechoso','Ingreso de mercadería','Cambio de responsable de bodega'];
function tomas(){var d=D();if(!d)return[];d.tomas=d.tomas||[];return d.tomas}
function tfActiva(){return tomas().slice().reverse().find(function(t){return t.estado!=='APLICADA'&&t.estado!=='CANCELADA'})||null}
function tfNum(){return 'TF-'+pad(tomas().length+1,4)}
function tfEnRonda(t){return t.items.filter(function(it){return t.ronda===1||it.pend})}
function tfNombreEtapa(n){return {1:'Conteo inicial',2:'Reconteo',3:'Verificación'}[n]||('Etapa '+n)}
function tfMaxEtapas(){return 3}
function tfUlt(it){for(var i=it.c.length-1;i>=0;i--)if(it.c[i]!=null)return it.c[i];return null}
function tfVal(id,def){var el=$(id);if(!el)return def==null?'':def;if(el.type==='checkbox')return !!el.checked;return String(el.value||'').trim()}
function tfEstadoItem(it){
  /* Flujo profesional (máx. 3 conteos):
     1 Conteo inicial → 2 Reconteo (solo diferencias) → 3 Verificación (si C1≠C2) + justificación
     Estados: SIN_CONTAR | OK | RECONTAR | CONFIRMADA | DISCREPANTE | OK_HALLAZGO */
  if(it.hallazgo&&it.hallazgo.cantidad!=null){
    var finalAdj=r2((tfUlt(it)||0)+(+it.hallazgo.cantidad||0));
    if(Math.abs(finalAdj-it.teorico)<0.0001)return 'OK_HALLAZGO';
  }
  var c1=it.c[0], c2=it.c[1], c3=it.c[2];
  var u=tfUlt(it);
  if(u==null)return 'SIN_CONTAR';
  // Coincide con sistema
  if(Math.abs(u-it.teorico)<0.0001)return 'OK';
  // Dos conteos iguales (aunque difieran del sistema) → confirmada para ajuste
  if(c1!=null&&c2!=null&&Math.abs(c1-c2)<0.0001)return 'CONFIRMADA';
  if(c2!=null&&c3!=null&&Math.abs(c2-c3)<0.0001)return 'CONFIRMADA';
  if(c1!=null&&c3!=null&&c2==null&&Math.abs(c1-c3)<0.0001)return 'CONFIRMADA';
  // Ya pasó por 2+ conteos y siguen distintos
  var filled=[c1,c2,c3].filter(function(x){return x!=null}).length;
  if(filled>=2)return 'DISCREPANTE';
  return 'RECONTAR';
}
function tfObsRonda(it,r){
  it.obsR=it.obsR||['','',''];
  return it.obsR[r]||'';
}
function tfSetObsRonda(prodId,r,v){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  it.obsR=it.obsR||['','',''];
  it.obsR[r]=String(v||'').trim();
  // Mantener obs general = última observación no vacía
  for(var i=it.obsR.length-1;i>=0;i--){ if(it.obsR[i]){ it.obs=it.obsR[i]; break; } }
  saveSoon();
}
window.tfSetObsRonda=tfSetObsRonda;

function tfTipoProd(p){
  try{if(typeof tipoDe==='function')return tipoDe(p)}catch(e){}
  if(p.tipoInv)return String(p.tipoInv).toUpperCase();
  var c=String(p.categoria||p.cat||'').toUpperCase();
  if(/MATERIA/.test(c))return 'MATERIA_PRIMA';
  if(/INSUMO/.test(c))return 'INSUMO';
  if(/TERMINADO|PT\b/.test(c))return 'PRODUCTO_TERMINADO';
  if(/WIP|PROCESO/.test(c))return 'WIP';
  return 'MERCADERIA';
}
function tfEsServicio(p){
  var uni=String(p.unidad||'').toUpperCase();
  if(uni==='SERVICIO'||uni==='HORA'||uni==='HORAS'||uni==='SERV')return true;
  var cat=String(p.categoria||p.cat||'').toUpperCase();
  if(cat==='SERVICIOS'||cat==='SERVICIO')return true;
  var nom=String(p.nom||'').toUpperCase();
  if(/^SRV/.test(String(p.cod||''))&&/SERVICIO|CONSULTOR|ASESOR/.test(nom))return true;
  return false;
}
function tfMapItem(p){
  return{prodId:p.id,cod:p.cod||'',barcode:p.barcode||p.barras||p.codBarras||'',nom:p.nom||'',unidad:p.unidad||'u',
    teorico:+p.stock||0,costo:+p.costo||0,c:[null,null,null],por:[],pend:true,obs:'',obsR:['','',''],hallazgo:null,estado:'SIN_CONTAR',
    tipo:tfTipoProd(p),ubic:p.ubic||p.ubicacion||''};
}
window.tfIniciar=function(){
  try{
    var d=D();if(!d){tst('Entre a un cliente primero',true);return}
    var resp=tfVal('tfResp'),mot=tfVal('tfMotivo')||MOTIVOS[0],alc=tfVal('tfAlc'),ubf=norm(tfVal('tfUbi')),ciego=!!$('tfCiego')&&$('tfCiego').checked;
    if(!resp){tst('Indique el responsable del conteo',true);var el=$('tfResp');if(el)el.focus();return}

    /* Productos marcados en la lista de selección (si el usuario eligió ítems) */
    var picked=[];
    document.querySelectorAll('#tfPickList input[type=checkbox]:checked').forEach(function(cb){picked.push(String(cb.value))});

    var base=(d.productos||[]).filter(function(p){return (p.estado||'ACTIVO')!=='INACTIVO'&&!tfEsServicio(p)});
    var afterTipo=base.filter(function(p){return !alc||tfTipoProd(p)===alc});
    var afterUbi=afterTipo.filter(function(p){
      if(!ubf)return true;
      return norm(p.ubic||p.ubicacion||'').indexOf(ubf)>=0;
    });
    var pool=afterUbi;
    if(picked.length){
      pool=base.filter(function(p){return picked.indexOf(String(p.id))>=0});
    }
    var items=pool.map(tfMapItem);
    if(!items.length){
      var msg='No hay productos para contar.';
      if(picked.length)msg='Los ítems marcados no están disponibles.';
      else if(ubf&&afterTipo.length&&!afterUbi.length)
        msg='Ningún producto tiene la ubicación "'+tfVal('tfUbi')+'". Deje "Solo ubicación" vacío o asigne ubicación en Gestión de Producto.';
      else if(alc&&base.length&&!afterTipo.length)
        msg='No hay productos del tipo "'+alc+'". Pruebe Alcance = Todos.';
      else if(!base.length)
        msg='No hay productos activos (o solo hay servicios). Cree productos en Gestión de Producto.';
      tst(msg,true);return;
    }
    tomas().push({
      id:Date.now(),num:tfNum(),fecha:hoy(),hora:hora(),responsable:resp,motivo:mot,
      detalle:tfVal('tfDet'),alcance:(picked.length?('Selección '+picked.length+' ítems'):(alc||'Todos'))+(ubf&&!picked.length?' · '+ubf:''),ciego:ciego,
      estado:'CONTEO',ronda:1,rondas:[{n:1,por:resp,ini:hora()}],
      items:items,noEncontrados:[],creadaPor:user()
    });
    try{bit('Toma física iniciada',resp+' · '+mot+' · '+items.length+' ítems')}catch(e){}
    saveSoon();tfRender();
    setTimeout(function(){var s=$('tfScan');if(s){s.focus();s.select()}},80);
    tst('Toma física iniciada: '+items.length+' producto(s)');
  }catch(e){console.error(e);tst('Error al iniciar toma: '+(e.message||e),true)}
};
function tfScanFn(code){
  var t=tfActiva();if(!t||t.estado==='REVISION')return false;
  code=String(code||'').trim();if(!code)return true;
  var m=code.match(/^(\d+(?:[.,]\d+)?)\s*[*xX]\s*(.+)$/),qty=1;
  if(m){qty=+m[1].replace(',','.');code=m[2].trim()}
  var p=window.buscarProdPorCodigo?window.buscarProdPorCodigo(code):null;
  if(!p){
    var qn=norm(code);
    p=(D().productos||[]).find(function(x){return norm(x.nom)===qn||norm(x.cod)===qn});
  }
  var it=p&&t.items.find(function(x){return String(x.prodId)===String(p.id)});
  var info=$('tfLast');
  if(!p){
    beep(false);t.noEncontrados.push({code:code,ronda:t.ronda,qty:qty});
    if(info)info.innerHTML='<span class="text-red-600">✖ Código no registrado: '+esc(code)+'</span>';
    saveSoon();return true;
  }
  if(!it||(t.ronda>1&&!it.pend)){
    beep(false);
    if(info)info.innerHTML='<span class="text-amber-600">⚠ '+esc(p.nom)+' no está en esta ronda de reconteo</span>';
    return true;
  }
  var r=t.ronda-1;
  // Modo ítem por ítem: seleccionar el producto y poner foco en cantidad (no acumular a ciegas)
  window.tfItemActualId=it.prodId;
  if(qty && qty!==1){
    it.c[r]=r2((+it.c[r]||0)+qty);
  }
  beep(true);
  saveSoon();
  try{tfRender()}catch(e){}
  setTimeout(function(){
    var q=$('tfQItem');
    if(q){
      if(qty&&qty!==1)q.value=it.c[r];
      q.focus();q.select();
    }
    var info=$('tfLast');
    if(info)info.innerHTML='<span class="text-emerald-700">✔ '+esc(p.nom)+' seleccionado — ingrese cantidad y confirme</span>';
  },60);
  return true;
}
window.tfSet=function(prodId,v){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  it.c[t.ronda-1]=v===''||v==null?null:(+v||0);
  saveSoon();
};
window.tfSetObs=function(prodId,v){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  it.obs=String(v||'').trim();
  saveSoon();
};
window.tfSetHallazgo=function(prodId,cant,ubic){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  cant=+cant||0;
  if(cant<=0){it.hallazgo=null}
  else{it.hallazgo={cantidad:cant,ubicacion:String(ubic||'').trim(),fecha:hoy()}}
  it.estado=tfEstadoItem(it);
  if(it.estado==='OK_HALLAZGO')it.pend=false;
  saveSoon();
  try{tfRender()}catch(e){}
};
window.tfCerrarRonda=function(){
  var t=tfActiva();if(!t)return;
  var r=t.ronda-1,lista=tfEnRonda(t),sin=lista.filter(function(it){return it.c[r]==null});
  var sup=tfVal('tfRespR');if(sup)t.rondas[r].por=sup;
  // Observación de ronda obligatoria si hay diferencias grandes (se valida en revisión)
  if(sin.length){
    if(!confirm(sin.length+' producto(s) sin contar en esta etapa.\n\nAceptar = registrarlos en 0\nCancelar = seguir contando'))return;
    sin.forEach(function(it){it.c[r]=0});
  }
  t.rondas[r].fin=hora();
  t.items.forEach(function(it){
    it.estado=tfEstadoItem(it);
    // Solo recontamos ítems con diferencia vs sistema o entre conteos
    it.pend=(it.estado==='RECONTAR'||it.estado==='DISCREPANTE');
  });
  var pend=t.items.filter(function(it){return it.pend});
  var etapaNombre={1:'Conteo inicial',2:'Reconteo',3:'Verificación'};
  /* Flujo profesional máximo 3 etapas:
     1 Conteo → 2 Reconteo (solo diferencias) → 3 Verificación (si C1≠C2) → REVISIÓN */
  if(pend.length && t.ronda < 3){
    t.ronda++;
    t.estado='CONTEO';
    t.rondas.push({n:t.ronda,por:'',ini:hora(),tipo:etapaNombre[t.ronda]||('Etapa '+t.ronda)});
    if(t.ronda===2){
      tst('Conteo inicial cerrado. Reconteo de '+pend.length+' producto(s) con diferencia vs sistema.');
    } else {
      tst('Reconteo cerrado. Verificación de '+pend.length+' producto(s) donde los conteos no coinciden. Justifique cada diferencia.');
    }
  }else{
    t.estado='REVISION';
    // En verificación: exigir observación en discrepantes
    var sinObs=t.items.filter(function(it){
      return it.estado==='DISCREPANTE' && !(it.obsR&&it.obsR[2]) && !(it.obs&&String(it.obs).trim());
    });
    if(sinObs.length){
      tst('Hay '+sinObs.length+' diferencia(s) sin justificación. Complete la observación antes de aplicar ajustes.', true);
    } else {
      tst('Conteo finalizado. Revise diferencias, registre hallazgos o mermas y autorice el ajuste.');
    }
  }
  try{bit('Toma física · '+(etapaNombre[r+1]||('Ronda '+(r+1))),t.num+' · pendientes: '+pend.length)}catch(e){}
  saveSoon();tfRender();
  setTimeout(function(){var s=$('tfScan');if(s)s.focus()},80);
};
window.tfAplicar=function(){
  var t=tfActiva();if(!t||t.estado!=='REVISION')return;
  var sup=tfVal('tfSup');
  if(!sup){tst('Ingrese quién autoriza los ajustes (supervisor)',true);return}
  var d=D(),n=0,fal=0,sob=0,merma=0,hall=0;
  t.items.forEach(function(it){
    // Hallazgo en percha/otra ubicación: no mueve stock (ya estaba en el sistema)
    if(it.estado==='OK_HALLAZGO'||(it.hallazgo&&Math.abs(r2((tfUlt(it)||0)+(+it.hallazgo.cantidad||0)-it.teorico))<0.0001)){
      hall++;it.estado='OK_HALLAZGO';return;
    }
    if(it.estado!=='CONFIRMADA'&&it.estado!=='DISCREPANTE')return;
    // Solo CONFIRMADA (dos conteos iguales) o marcados explícitamente para merma
    if(it.estado==='DISCREPANTE'&&!it.forzarMerma)return;
    var final=tfUlt(it);if(final==null)return;
    var delta=r2(final-it.teorico);if(!delta)return;
    var p=d.productos.find(function(x){return x.id===it.prodId});if(!p)return;
    p.stock=Math.max(0,r2((+p.stock||0)+delta));
    p.movimientos=p.movimientos||[];
    var tipoMov=delta<0?'merma_toma':'sobrante_toma';
    p.movimientos.push({tipo:tipoMov,tomaId:t.id,cant:delta,fecha:hoy(),obs:it.obs||('Toma '+t.num)});
    if(typeof window.registrarKardex==='function'){
      try{window.registrarKardex(p.id,delta>0?'EN':'SA',Math.abs(delta),+p.costo||0,'Toma física '+t.num+(delta<0?' MERMA':' sobrante')+' (aut. '+sup+')'+(it.obs?' · '+it.obs:''),hoy())}catch(e){}
    }
    if(delta<0){fal+=Math.abs(delta)*it.costo;merma+=Math.abs(delta)}
    else sob+=delta*it.costo;
    n++;
  });
  var msg='Se ajustarán '+n+' producto(s).\nFaltante/merma: $'+r2(fal).toFixed(2)+' ('+r2(merma)+' uds)\nSobrante: $'+r2(sob).toFixed(2)+'\nHallazgos en percha (sin ajuste): '+hall;
  if(!confirm(msg+'\n\n¿Aplicar?'))return;
  t.estado='APLICADA';t.autoriza=sup;t.fechaAplicacion=hoy();
  t.valorFaltante=r2(fal);t.valorSobrante=r2(sob);t.unidadesMerma=r2(merma);t.hallazgos=hall;
  try{bit('Toma física aplicada',t.num+' · '+n+' ajustes · merma $'+r2(fal).toFixed(2)+' · autoriza '+sup)}catch(e){}
  try{sv()}catch(e){}
  tfRender();
  try{if(typeof rInventario==='function')rInventario()}catch(e){}
  try{if(typeof rProductos==='function')rProductos()}catch(e){}
  tst('Toma aplicada: '+n+' ajuste(s)'+(merma?' · merma '+r2(merma)+' uds':''));
};
window.tfCancelar=function(){
  var t=tfActiva();
  if(t&&confirm('¿Cancelar la toma '+t.num+'? No se ajustará el inventario.')){
    t.estado='CANCELADA';saveSoon();tfRender();tst('Toma cancelada');
  }
};
window.tfMarcarMerma=function(prodId){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  it.forzarMerma=true;it.estado='CONFIRMADA';it.pend=false;
  if(!it.obs)it.obs='Diferencia registrada como merma';
  saveSoon();tfRender();
};
window.tfCSV=function(id){
  var t=tomas().find(function(x){return String(x.id)===String(id)})||tfActiva();if(!t)return;
  var rows=[['Toma',t.num,t.fecha,t.responsable,t.motivo,t.alcance||'',t.estado||'',t.autoriza||''],
    ['Código','Producto','Sistema','1er Conteo','Reconteo','Verificación','Final','Hallazgo','Dif.','Costo','Valor dif.','Estado','Obs.']];
  t.items.forEach(function(it){
    var f=tfUlt(it),h=it.hallazgo?+it.hallazgo.cantidad:0,df=f==null?'':r2(f+h-it.teorico);
    rows.push([it.cod,it.nom,it.teorico]
      .concat([0,1,2].map(function(i){return it.c[i]==null?'':it.c[i]}))
      .concat([f==null?'':f,h||'',df,it.costo,df===''?'':r2(df*it.costo),it.estado||'',it.obs||'']));
  });
  var csv=rows.map(function(r){return r.map(function(c){return '"'+String(c==null?'':c).replace(/"/g,'""')+'"'}).join(',')}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=(t.num||'toma')+'_constatacion.csv';a.click();
  tst('CSV descargado');
};
window.tfExcel=function(id){
  var t=tomas().find(function(x){return String(x.id)===String(id)})||tfActiva();if(!t)return;
  var rows=[['CONSTANCIA DE TOMA FÍSICA'],['N°',t.num],['Fecha',t.fecha],['Responsable',t.responsable],['Motivo',t.motivo],['Alcance',t.alcance||''],['Estado',t.estado],['Autoriza',t.autoriza||''],[]];
  rows.push(['Código','Producto','Existencias','1er Conteo','Dif.1','Reconteo','Dif.2','Verificación','Dif.3','Final','Estado','Observaciones']);
  t.items.forEach(function(it){
    var f=tfUlt(it);
    var c1=it.c[0],c2=it.c[1],c3=it.c[2];
    var d1=c1==null?'':r2(c1-it.teorico),d2=c2==null?'':r2(c2-it.teorico),d3=c3==null?'':r2(c3-it.teorico);
    var obs=[(it.obsR&&it.obsR[0])||'',(it.obsR&&it.obsR[1])||'',(it.obsR&&it.obsR[2])||it.obs||''].filter(Boolean).join(' | ');
    rows.push([it.cod,it.nom,it.teorico,c1==null?'':c1,d1,c2==null?'':c2,d2,c3==null?'':c3,d3,f==null?'':f,it.estado||'',obs]);
  });
  var csv=rows.map(function(r){return r.map(function(c){return '"'+String(c==null?'':c).replace(/"/g,'""')+'"'}).join('\t')}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'application/vnd.ms-excel'}));a.download=(t.num||'toma')+'_constatacion.xls';a.click();
  tst('Excel descargado');
};
window.tfPDF=function(id){
  var t=tomas().find(function(x){return String(x.id)===String(id)})||tfActiva();if(!t){tst('Toma no encontrada',true);return}
  var cli=(window.activeCli&&activeCli.nombre)||'';
  var filas=(t.items||[]).map(function(it,idx){
    var f=tfUlt(it),h=it.hallazgo?+it.hallazgo.cantidad:0;
    var c1=it.c[0]!=null?it.c[0]:'—',c2=it.c[1]!=null?it.c[1]:'—',c3=it.c[2]!=null?it.c[2]:'—';
    var d1=it.c[0]==null?'—':r2(it.c[0]-it.teorico),d2=it.c[1]==null?'—':r2(it.c[1]-it.teorico),d3=it.c[2]==null?'—':r2(it.c[2]-it.teorico);
    var obs=[(it.obsR&&it.obsR[0])||'',(it.obsR&&it.obsR[1])||'',(it.obsR&&it.obsR[2])||it.obs||''].filter(Boolean).join(' · ');
    return '<tr><td style="border:1px solid #ccc;padding:3px;font-size:10px">'+(idx+1)+'</td><td style="border:1px solid #ccc;padding:3px;font-size:10px">'+esc(it.cod)+'</td><td style="border:1px solid #ccc;padding:3px;font-size:10px">'+esc(it.nom)+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+it.teorico+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+c1+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+d1+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+c2+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+d2+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+c3+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+d3+'</td><td style="border:1px solid #ccc;padding:3px;text-align:center;font-size:10px">'+(f==null?'—':f)+'</td><td style="border:1px solid #ccc;padding:3px;font-size:9px">'+esc(it.estado||'')+'</td><td style="border:1px solid #ccc;padding:3px;font-size:9px">'+esc(obs)+'</td></tr>';
  }).join('');
  var w=window.open('','_blank');if(!w){tst('Permita ventanas emergentes',true);return}
  w.document.write('<html><head><title>Constancia '+esc(t.num)+'</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif;font-size:12px;padding:16px}h1{font-size:16px;margin:0}.meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:10px 0;font-size:11px}.meta div{border:1px solid #ddd;padding:6px;border-radius:4px}table{border-collapse:collapse;width:100%}th{background:#1a3d5c;color:#fff;padding:5px 3px;font-size:9px}.firmas{display:flex;gap:40px;margin-top:36px}.firmas div{flex:1;border-top:1px solid #333;text-align:center;padding-top:6px;font-size:11px}@media print{.no-print{display:none}}</style></head><body>'+
    '<div class="no-print" style="margin-bottom:10px"><button onclick="window.print()" style="padding:8px 14px;background:#c9a227;border:none;border-radius:6px;font-weight:700">Imprimir / Guardar PDF</button></div>'+
    '<h1>CONSTANCIA DE TOMA FÍSICA DE INVENTARIO</h1><div style="color:#64748b;font-size:11px">'+esc(cli)+' · JAVTEFA ERP</div>'+
    '<div class="meta"><div><b>N° toma</b><br>'+esc(t.num)+'</div><div><b>Fecha</b><br>'+esc(t.fecha)+'</div><div><b>Estado</b><br>'+esc(t.estado||'')+'</div>'+
    '<div><b>Responsable</b><br>'+esc(t.responsable||'')+'</div><div><b>Motivo</b><br>'+esc(t.motivo||'')+'</div><div><b>Alcance</b><br>'+esc(t.alcance||'Todos')+'</div>'+
    '<div><b>Autoriza</b><br>'+esc(t.autoriza||'—')+'</div><div><b>Aplicación</b><br>'+esc(t.fechaAplicacion||'—')+'</div><div><b>Ítems</b><br>'+(t.items||[]).length+'</div></div>'+
    '<table><thead><tr><th>#</th><th>Código</th><th>Producto</th><th>Exist.</th><th>1er Conteo</th><th>Dif.1</th><th>Reconteo</th><th>Dif.2</th><th>Verif.</th><th>Dif.3</th><th>Final</th><th>Estado</th><th>Obs.</th></tr></thead><tbody>'+filas+'</tbody></table>'+
    '<div class="firmas"><div>'+esc(t.responsable||'')+'<br>Responsable del conteo</div><div>'+esc(t.autoriza||'________________')+'<br>Supervisor</div><div>________________<br>Auditoría</div></div>'+
    '<p style="margin-top:20px;font-size:9px;color:#64748b">Documento de respaldo · JAVTEFA ERP · '+new Date().toLocaleString()+'</p></body></html>');
  w.document.close();
};
window.tfVerHistorial=function(id){
  var t=tomas().find(function(x){return String(x.id)===String(id)});
  if(!t){tst('Toma no encontrada',true);return}
  var host=$('tfRoot');if(!host)return;
  var cli=(window.activeCli&&activeCli.nombre)||'';
  // Nivel 1: listado de ítems del levantamiento (resumen tipo tabla)
  var rows=(t.items||[]).map(function(it,idx){
    var f=tfUlt(it),h=it.hallazgo?+it.hallazgo.cantidad:0;
    var c1=it.c[0]!=null?it.c[0]:'—',c2=it.c[1]!=null?it.c[1]:'—',c3=it.c[2]!=null?it.c[2]:'—';
    var df=f==null?0:r2(f+h-it.teorico);
    var st=it.estado||(typeof tfEstadoItem==='function'?tfEstadoItem(it):'');
    var v=r2((f==null?0:f-it.teorico)*(+it.costo||0));
    return '<tr class="hover:bg-slate-50 cursor-pointer" onclick="tfVerItemHistorial(\''+t.id+'\',\''+it.prodId+'\')">'+
      '<td class="text-xs text-slate-400">'+(idx+1)+'</td>'+
      '<td class="font-mono text-xs font-semibold text-navy-800">'+esc(it.cod)+'</td>'+
      '<td class="text-xs">'+esc(it.nom)+'</td>'+
      '<td class="text-center font-semibold">'+it.teorico+'</td>'+
      '<td class="text-center">'+c1+'</td><td class="text-center">'+c2+'</td><td class="text-center">'+c3+'</td>'+
      '<td class="text-center font-semibold" style="color:'+(df<0?'#dc2626':df>0?'#047857':'#64748b')+'">'+df+'</td>'+
      '<td class="text-xs">$'+(Math.abs(v).toFixed(2))+'</td>'+
      '<td><span class="badge '+(BADGE[st]||'b-i')+'">'+st+'</span></td>'+
      '<td><button type="button" class="btn btn-o btn-sm" onclick="event.stopPropagation();tfVerItemHistorial(\''+t.id+'\',\''+it.prodId+'\')"><i class="fas fa-folder-open"></i></button></td></tr>';
  }).join('');
  host.innerHTML='<div class="flex flex-wrap justify-between items-start gap-2 mb-3"><div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-archive text-gold-500"></i> Historial · '+esc(t.num)+'</h3>'+
    '<p class="text-xs text-slate-500">'+esc(cli)+' · Seleccione un ítem para ver la ficha de constatación</p></div>'+
    '<div class="flex flex-wrap gap-1">'+
      '<button type="button" class="btn btn-o btn-sm" onclick="tfPDF(\''+t.id+'\')"><i class="fas fa-file-pdf"></i> PDF</button> '+
      '<button type="button" class="btn btn-o btn-sm" onclick="tfExcel(\''+t.id+'\')"><i class="fas fa-file-excel"></i> Excel</button> '+
      '<button type="button" class="btn btn-o btn-sm" onclick="tfCSV(\''+t.id+'\')"><i class="fas fa-file-csv"></i> CSV</button> '+
      '<button type="button" class="btn btn-n btn-sm" onclick="tfRender()"><i class="fas fa-arrow-left"></i> Volver</button></div></div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-xs">'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Responsable</span><div class="font-semibold">'+esc(t.responsable||'—')+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Motivo</span><div class="font-semibold">'+esc(t.motivo||'—')+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Alcance</span><div class="font-semibold">'+esc(t.alcance||'Todos')+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Fecha / Estado</span><div class="font-semibold">'+esc(t.fecha)+' · <span class="badge '+(t.estado==='APLICADA'?'b-ok':'b-w')+'">'+esc(t.estado||'')+'</span></div></div>'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Autoriza</span><div class="font-semibold">'+esc(t.autoriza||'—')+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-slate-50"><span class="lbl">Ítems</span><div class="font-semibold">'+(t.items||[]).length+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-red-50"><span class="lbl">Faltante</span><div class="font-semibold">$'+(t.valorFaltante!=null?r2(t.valorFaltante).toFixed(2):'0.00')+'</div></div>'+
    '<div class="p-2 border rounded-lg bg-emerald-50"><span class="lbl">Sobrante</span><div class="font-semibold">$'+(t.valorSobrante!=null?r2(t.valorSobrante).toFixed(2):'0.00')+'</div></div></div>'+
    (t.detalle?'<p class="text-xs mb-2"><b>Nota:</b> '+esc(t.detalle)+'</p>':'')+
    '<h4 class="font-semibold text-navy-800 text-sm mb-2">Ítems del levantamiento ('+(t.items||[]).length+') — clic para abrir ficha</h4>'+
    '<div class="tbl-wrap max-h-[28rem] overflow-y-auto"><table class="tbl text-xs"><thead><tr>'+
    '<th>#</th><th>Código</th><th>Producto</th><th>Sistema</th><th>Conteo</th><th>Reconteo</th><th>Verif.</th><th>Dif.</th><th>Valor</th><th>Estado</th><th></th>'+
    '</tr></thead><tbody>'+(rows||'<tr><td colspan="11" class="text-slate-400">Sin ítems</td></tr>')+'</tbody></table></div>';
};
window.tfVerItemHistorial=function(tomaId,prodId){
  var t=tomas().find(function(x){return String(x.id)===String(tomaId)});
  if(!t){tst('Toma no encontrada',true);return}
  var it=(t.items||[]).find(function(x){return String(x.prodId)===String(prodId)});
  if(!it){tst('Ítem no encontrado',true);return}
  var host=$('tfRoot');if(!host)return;
  var f=tfUlt(it),h=it.hallazgo?+it.hallazgo.cantidad:0;
  var c1=it.c[0],c2=it.c[1],c3=it.c[2];
  var o1=(it.obsR&&it.obsR[0])||'',o2=(it.obsR&&it.obsR[1])||'',o3=(it.obsR&&it.obsR[2])||it.obs||'';
  function cellDif(d){
    if(d==null)return '<span class="text-slate-400">—</span>';
    var col=d<0?'#dc2626':d>0?'#047857':'#64748b';
    return '<span style="color:'+col+';font-weight:700">'+d+'</span> <span class="badge '+(d<0?'b-e':d>0?'b-ok':'b-i')+'" style="font-size:10px">'+(d<0?'FALTANTE':d>0?'SOBRANTE':'OK')+'</span>';
  }
  function rowEtapa(label,cant,dif,obs,bg){
    return '<tr style="background:'+bg+'"><td class="text-[11px] font-semibold text-navy-800 uppercase" style="width:18%">'+label+'</td>'+
      '<td class="text-center font-bold" style="width:14%">'+it.teorico+'</td>'+
      '<td class="text-center font-bold" style="width:14%">'+(cant==null?'—':cant)+'</td>'+
      '<td style="width:18%">'+cellDif(dif)+'</td>'+
      '<td class="text-[11px] text-slate-600">'+(esc(obs)||'—')+'</td></tr>';
  }
  var d1=c1==null?null:r2(c1-it.teorico),d2=c2==null?null:r2(c2-it.teorico),d3=c3==null?null:r2(c3-it.teorico);
  var df=f==null?null:r2(f+h-it.teorico);
  var st=it.estado||(typeof tfEstadoItem==='function'?tfEstadoItem(it):'');
  var v=r2((f==null?0:f-it.teorico)*(+it.costo||0));
  host.innerHTML='<div class="flex flex-wrap justify-between items-center gap-2 mb-3">'+
    '<div><button type="button" class="btn btn-o btn-sm mb-1" onclick="tfVerHistorial(\''+t.id+'\')"><i class="fas fa-arrow-left"></i> Ítems de '+esc(t.num)+'</button>'+
    '<h3 class="font-bold text-navy-900"><span class="font-mono">'+esc(it.cod)+'</span> · '+esc(it.nom)+'</h3>'+
    '<p class="text-xs text-slate-500">Ficha de constatación · '+esc(t.num)+' · '+esc(t.fecha)+'</p></div>'+
    '<span class="badge '+(BADGE[st]||'b-i')+' text-sm">'+st+'</span></div>'+
    '<div class="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white mb-3">'+
    '<table class="w-full text-xs"><thead><tr class="bg-slate-100 text-slate-600">'+
    '<th class="text-left px-3 py-2">Etapa</th><th class="text-center px-2 py-2">Existencias</th><th class="text-center px-2 py-2">Contado</th><th class="text-left px-2 py-2">Diferencia</th><th class="text-left px-2 py-2">Observaciones</th></tr></thead><tbody>'+
    rowEtapa('1er Conteo',c1,d1,o1,'#fff')+
    rowEtapa('1er Reconteo',c2,d2,o2,'#f8fafc')+
    (c3!=null||st==='DISCREPANTE'?rowEtapa('Verificación',c3,d3,o3,'#fffbeb'):'')+
    rowEtapa('Ajuste final',f,df,it.obs||'','#ecfdf5')+
    '</tbody></table>'+
    '<div class="px-3 py-2 border-t bg-slate-50 text-xs text-slate-600">Valor diferencia: <b class="'+(v<0?'text-red-600':'text-emerald-700')+'">$'+Math.abs(v).toFixed(2)+'</b>'+(it.costo?' · Costo unit. $'+(+it.costo).toFixed(2):'')+
    (it.hallazgo?' · Hallazgo: '+it.hallazgo.cantidad+(it.hallazgo.ubicacion?' en '+it.hallazgo.ubicacion:'')+'':'')+'</div></div>'+
    '<div class="flex gap-2"><button type="button" class="btn btn-n btn-sm" onclick="tfVerHistorial(\''+t.id+'\')"><i class="fas fa-list"></i> Volver al listado</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="tfRender()"><i class="fas fa-home"></i> Inicio toma física</button></div>';
};
window.tfFiltrarHistorial=function(){
  var fd=(($('tfHDesde')||{}).value||'').trim(),fh=(($('tfHHasta')||{}).value||'').trim();
  var resp=(($('tfHResp')||{}).value||'').trim().toLowerCase(),est=(($('tfHEst')||{}).value||'').trim();
  var q=(($('tfHBuscar')||{}).value||'').trim().toLowerCase();
  document.querySelectorAll('#tfHistBody tr[data-hist]').forEach(function(tr){
    var d=tr.getAttribute('data-fecha')||'',r=(tr.getAttribute('data-resp')||'').toLowerCase();
    var e=tr.getAttribute('data-est')||'',txt=(tr.getAttribute('data-q')||'').toLowerCase();
    var ok=true;
    if(fd&&d<fd)ok=false;if(fh&&d>fh)ok=false;if(resp&&r.indexOf(resp)<0)ok=false;if(est&&e!==est)ok=false;if(q&&txt.indexOf(q)<0)ok=false;
    tr.style.display=ok?'':'none';
  });
};
var BADGE={OK:'b-ok',OK_HALLAZGO:'b-ok',CONFIRMADA:'b-w',RECONTAR:'b-e',DISCREPANTE:'b-e',SIN_CONTAR:'b-i'};
function tfRender(){
  var host=$('tfRoot');if(!host)return;
  host.dataset.ready='1';
  if(!D()){host.innerHTML='<p class="text-sm text-slate-500">Seleccione un cliente del despacho para gestionar la toma física.</p>';return}
  var t=tfActiva();
  if(!t){
    var histList=tomas().slice().reverse();
    var hist=histList.map(function(x){
      var nItems=(x.items||[]).length;
      return '<tr data-hist="1" data-fecha="'+esc(x.fecha||'')+'" data-resp="'+esc(x.responsable||'')+'" data-est="'+esc(x.estado||'')+'" data-q="'+esc((x.num+' '+(x.responsable||'')+' '+(x.motivo||'')+' '+(x.alcance||'')).toLowerCase())+'">'+
        '<td class="font-mono font-semibold"><button type="button" class="text-left text-navy-800 hover:underline" onclick="tfVerHistorial(\''+x.id+'\')">'+esc(x.num)+'</button></td>'+
        '<td>'+esc(x.fecha||'')+'</td><td>'+esc(x.responsable||'—')+'</td><td class="text-xs">'+esc(x.motivo||'—')+'</td>'+
        '<td class="text-xs">'+esc(x.alcance||'Todos')+'</td><td class="text-center">'+nItems+'</td>'+
        '<td><span class="badge '+(x.estado==='APLICADA'?'b-ok':x.estado==='CANCELADA'?'b-i':'b-w')+'">'+esc(x.estado||'')+'</span></td>'+
        '<td class="text-xs">'+(x.valorFaltante!=null?'<span class="text-red-600">−$'+r2(x.valorFaltante).toFixed(2)+'</span> / <span class="text-emerald-700">+$'+r2(x.valorSobrante||0).toFixed(2)+'</span>':'—')+'</td>'+
        '<td class="whitespace-nowrap">'+
          '<button type="button" class="btn btn-n btn-sm" title="Ver ficha" onclick="tfVerHistorial(\''+x.id+'\')"><i class="fas fa-folder-open"></i></button> '+
          '<button type="button" class="btn btn-o btn-sm" title="PDF" onclick="tfPDF(\''+x.id+'\')"><i class="fas fa-file-pdf"></i></button> '+
          '<button type="button" class="btn btn-o btn-sm" title="Excel" onclick="tfExcel(\''+x.id+'\')"><i class="fas fa-file-excel"></i></button> '+
          '<button type="button" class="btn btn-o btn-sm" title="CSV" onclick="tfCSV(\''+x.id+'\')"><i class="fas fa-file-csv"></i></button></td></tr>';
    }).join('');

    var prods=(D().productos||[]).filter(function(p){return (p.estado||'ACTIVO')!=='INACTIVO'&&!tfEsServicio(p)});
    var pickRows=prods.map(function(p){
      return '<label class="flex items-center gap-2 py-1 px-2 rounded hover:bg-slate-50 text-xs border-b border-slate-100">'+
        '<input type="checkbox" class="tf-pick" value="'+esc(String(p.id))+'">'+
        '<span class="font-mono font-semibold w-28 shrink-0">'+esc(p.cod||'—')+'</span>'+
        '<span class="flex-1 truncate">'+esc(p.nom||'')+'</span>'+
        '<span class="text-slate-500 shrink-0">Stock: <b>'+(+p.stock||0)+'</b></span>'+
        '<span class="text-[10px] text-slate-400 shrink-0">'+esc(p.ubic||p.ubicacion||'')+'</span></label>';
    }).join('')||'<p class="text-xs text-slate-400 p-2">No hay productos contables. Cree ítems en Gestión de Producto.</p>';
    host.innerHTML=dl('tfEmps')+
      '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2">'+
      '<div><label class="lbl">Responsable del conteo *</label><input id="tfResp" list="tfEmps" class="inp text-xs" value="'+esc(user())+'"></div>'+
      '<div><label class="lbl">Motivo</label><select id="tfMotivo" class="inp text-xs">'+opts(MOTIVOS,MOTIVOS[0])+'</select></div>'+
      '<div><label class="lbl">Alcance (si no marca ítems abajo)</label><select id="tfAlc" class="inp text-xs">'+opts([['','Todos los productos'],['MERCADERIA','Mercadería'],['MATERIA_PRIMA','Materia prima'],['INSUMO','Insumos'],['PRODUCTO_TERMINADO','Prod. terminado']],'')+'</select></div>'+
      '<div><label class="lbl">Solo ubicación (opcional)</label><input id="tfUbi" class="inp text-xs" placeholder="Vacío = todas las ubicaciones"></div>'+
      '<div><label class="lbl">Detalle / nota</label><input id="tfDet" class="inp text-xs" placeholder="Observación general"></div></div>'+
      '<label class="text-xs flex items-center gap-2 mb-2"><input type="checkbox" id="tfCiego" checked> Conteo a ciegas (no mostrar existencia del sistema en 1ª ronda)</label>'+
      '<div class="mb-2 p-2 rounded-lg border border-slate-200 bg-slate-50">'+
      '<div class="flex flex-wrap justify-between items-center gap-2 mb-1">'+
      '<p class="text-xs font-bold text-navy-800"><i class="fas fa-check-square text-gold-500"></i> Elegir productos a contar <span class="font-normal text-slate-500">(opcional — si no marca ninguno, usa Alcance)</span></p>'+
      '<div class="flex gap-1">'+
      '<button type="button" class="btn btn-o btn-sm" onclick="document.querySelectorAll(\'#tfPickList .tf-pick\').forEach(function(c){c.checked=true})">Todos</button>'+
      '<button type="button" class="btn btn-o btn-sm" onclick="document.querySelectorAll(\'#tfPickList .tf-pick\').forEach(function(c){c.checked=false})">Ninguno</button>'+
      '</div></div>'+
      '<input class="inp text-xs mb-1" placeholder="Filtrar lista…" oninput="var q=this.value.toLowerCase();document.querySelectorAll(\'#tfPickList label\').forEach(function(l){l.style.display=!q||l.textContent.toLowerCase().indexOf(q)>=0?\'\':\'none\'})">'+
      '<div id="tfPickList" class="max-h-48 overflow-y-auto bg-white rounded border border-slate-100">'+pickRows+'</div>'+
      '<p class="text-[10px] text-slate-500 mt-1">'+prods.length+' producto(s) disponibles · No incluya servicios</p></div>'+
      '<div class="flex flex-wrap gap-2 items-center">'+
      '<button type="button" class="btn btn-n btn-sm" onclick="tfIniciar()"><i class="fas fa-clipboard-list"></i> Iniciar toma física</button>'+
      '<span class="text-[11px] text-slate-500">Marque ítems o deje Alcance en Todos y ubicación vacía para contar todo el inventario.</span></div>'+
      '<div class="mt-4 border border-slate-200 rounded-xl overflow-hidden">'+
      '<div class="px-3 py-2 bg-navy-900 text-white flex flex-wrap justify-between items-center gap-2">'+
        '<span class="text-sm font-semibold"><i class="fas fa-history text-gold-400"></i> Historial de tomas físicas</span>'+
        '<span class="text-[11px] text-slate-300">'+histList.length+' registro(s) · Constancia de inventariado</span></div>'+
      '<div class="p-3 bg-slate-50 border-b border-slate-200"><div class="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">'+
        '<div><label class="lbl">Desde</label><input id="tfHDesde" type="date" class="inp text-xs" onchange="tfFiltrarHistorial()"></div>'+
        '<div><label class="lbl">Hasta</label><input id="tfHHasta" type="date" class="inp text-xs" onchange="tfFiltrarHistorial()"></div>'+
        '<div><label class="lbl">Encargado</label><input id="tfHResp" list="tfEmps" class="inp text-xs" placeholder="Nombre…" oninput="tfFiltrarHistorial()"></div>'+
        '<div><label class="lbl">Estado</label><select id="tfHEst" class="inp text-xs" onchange="tfFiltrarHistorial()"><option value="">Todos</option><option value="APLICADA">Aplicada</option><option value="CANCELADA">Cancelada</option><option value="REVISION">Revisión</option><option value="CONTEO">En conteo</option></select></div>'+
        '<div><label class="lbl">Buscar</label><input id="tfHBuscar" class="inp text-xs" placeholder="N°, motivo…" oninput="tfFiltrarHistorial()"></div></div></div>'+
      (hist
        ? '<div class="tbl-wrap"><table class="tbl text-xs"><thead><tr><th>N°</th><th>Fecha</th><th>Responsable</th><th>Motivo</th><th>Alcance</th><th>Ítems</th><th>Estado</th><th>Faltante / Sobrante</th><th>Acciones</th></tr></thead><tbody id="tfHistBody">'+hist+'</tbody></table></div>'
        : '<p class="text-sm text-slate-400 p-4 text-center">Aún no hay tomas. Al aplicar una quedará aquí como constancia.</p>')+
      '</div>';
    return;
  }
  var head='<div class="flex flex-wrap justify-between items-center gap-2 mb-2"><div><b>'+esc(t.num)+'</b> · '+esc(t.motivo)+' · '+esc(t.responsable)+
    ' <span class="badge b-w">'+(t.estado==='REVISION'?'REVISIÓN Y AJUSTE':tfNombreEtapa(t.ronda))+'</span></div>'+
    '<div class="flex gap-1"><button type="button" class="btn btn-o btn-sm" onclick="tfCSV()"><i class="fas fa-file-csv"></i></button>'+
    '<button type="button" class="btn btn-d btn-sm" onclick="tfCancelar()">Cancelar</button></div></div>';

  if(t.estado==='REVISION'){
    var fal=0,sob=0;
    /* Ficha profesional por producto (constatación física detallada) */
    var fichas=t.items.map(function(it){
      var f=tfUlt(it),h=it.hallazgo?+it.hallazgo.cantidad:0;
      var c1=it.c[0], c2=it.c[1], c3=it.c[2];
      var o1=(it.obsR&&it.obsR[0])||'', o2=(it.obsR&&it.obsR[1])||'', o3=(it.obsR&&it.obsR[2])||it.obs||'';
      var d1=c1==null?null:r2(c1-it.teorico);
      var d2=c2==null?null:r2(c2-it.teorico);
      var d3=c3==null?null:r2(c3-it.teorico);
      var df=f==null?0:r2(f+h-it.teorico);
      var v=r2((f==null?0:f-it.teorico)*it.costo);
      var st=it.estado||tfEstadoItem(it);
      if(st==='CONFIRMADA'||it.forzarMerma){if(v<0)fal+=-v;else sob+=v}
      // Ítems OK sin diferencia real: ficha compacta opcional
      function cellDif(d){
        if(d==null)return '<span class="text-slate-400">—</span>';
        var col=d<0?'#dc2626':d>0?'#047857':'#64748b';
        var lab=d<0?'FALTANTE':d>0?'SOBRANTE':'OK';
        return '<span style="color:'+col+';font-weight:700">'+d+'</span> <span class="badge '+(d<0?'b-e':d>0?'b-ok':'b-i')+'" style="font-size:10px">'+lab+'</span>';
      }
      function rowEtapa(label, cant, dif, obs, bg){
        return '<tr style="background:'+bg+'">'+
          '<td class="text-[11px] font-semibold text-navy-800 uppercase tracking-wide" style="width:18%">'+label+'</td>'+
          '<td class="text-center font-bold" style="width:14%">'+it.teorico+'</td>'+
          '<td class="text-center font-bold text-navy-900" style="width:14%">'+(cant==null?'—':cant)+'</td>'+
          '<td style="width:18%">'+cellDif(dif)+'</td>'+
          '<td class="text-[11px] text-slate-600">'+(esc(obs)||'<span class="text-slate-400">Sin observación</span>')+'</td></tr>';
      }
      var finalCant = f==null ? '—' : (h ? (f+' +'+h+' hall.') : f);
      var finalDif = f==null ? null : df;
      var finalObs = '';
      if(st==='OK_HALLAZGO') finalObs = 'Hallazgo en otra ubicación'+(it.hallazgo&&it.hallazgo.ubicacion?': '+it.hallazgo.ubicacion:'');
      else if(it.forzarMerma) finalObs = (it.obs||'Diferencia registrada como merma');
      else if(st==='CONFIRMADA') finalObs = (o3||o2||o1||'Conteos coincidentes — pendiente aplicar ajuste');
      else if(st==='DISCREPANTE') finalObs = (o3||o2||o1||'Conteos no coinciden — revise o marque merma');
      else finalObs = o3||o2||o1||it.obs||'';

      var acciones = '<div class="flex flex-wrap gap-1 mt-2">'+
        (st!=='OK'&&st!=='OK_HALLAZGO'?'<button type="button" class="btn btn-o btn-sm" onclick="tfPromptHallazgo('+it.prodId+')"><i class="fas fa-search-location"></i> Hallazgo</button> ':'')+
        (st==='DISCREPANTE'||st==='RECONTAR'||st==='CONFIRMADA'?'<button type="button" class="btn btn-d btn-sm" onclick="tfMarcarMerma('+it.prodId+')"><i class="fas fa-trash-alt"></i> Merma</button>':'')+
        '</div>';

      return '<div class="border border-slate-200 rounded-xl overflow-hidden mb-3 shadow-sm bg-white">'+
        '<div class="flex flex-wrap justify-between items-center gap-2 px-3 py-2 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">'+
          '<div><span class="font-mono text-xs font-bold text-navy-800">'+esc(it.cod)+'</span> · <span class="font-semibold text-sm">'+esc(it.nom)+'</span></div>'+
          '<span class="badge '+(BADGE[st]||'b-i')+'">'+st+'</span></div>'+
        '<div class="overflow-x-auto"><table class="w-full text-xs" style="border-collapse:collapse">'+
        '<thead><tr class="bg-slate-100 text-slate-600">'+
          '<th class="text-left px-3 py-1.5 font-semibold">Etapa</th>'+
          '<th class="text-center px-2 py-1.5 font-semibold">Existencias</th>'+
          '<th class="text-center px-2 py-1.5 font-semibold">Contado</th>'+
          '<th class="text-left px-2 py-1.5 font-semibold">Diferencia</th>'+
          '<th class="text-left px-2 py-1.5 font-semibold">Observaciones</th></tr></thead><tbody>'+
        rowEtapa('1er Conteo', c1, d1, o1, '#fff')+
        rowEtapa('1er Reconteo', c2, d2, o2, '#f8fafc')+
        (c3!=null||st==='DISCREPANTE'?rowEtapa('Verificación', c3, d3, o3, '#fffbeb'):'')+
        rowEtapa('Ajuste propuesto', finalCant===('—')?null:(typeof finalCant==='string'?f:finalCant), finalDif, finalObs, '#ecfdf5')+
        '</tbody></table></div>'+
        '<div class="px-3 py-2 border-t border-slate-100 flex flex-wrap justify-between items-center gap-2 bg-slate-50/50">'+
          '<span class="text-[11px] text-slate-500">Valor diferencia: <b class="'+(v<0?'text-red-600':'text-emerald-700')+'">$'+(Math.abs(v).toFixed(2))+'</b>'+(it.costo?' · Costo unit. $'+(+it.costo).toFixed(2):'')+'</span>'+
          acciones+
        '</div></div>';
    }).join('');

    var ok=t.items.filter(function(i){return i.estado==='OK'||i.estado==='OK_HALLAZGO'}).length;
    var nf=t.noEncontrados.length;
    host.innerHTML=head+
      '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs mb-3">'+
      '<div class="p-2 border rounded-lg bg-slate-50">Ítems <b>'+t.items.length+'</b></div>'+
      '<div class="p-2 border rounded-lg bg-emerald-50">Sin diferencia / hallazgo <b>'+ok+'</b></div>'+
      '<div class="p-2 border rounded-lg bg-red-50">Faltante a registrar <b>$'+r2(fal).toFixed(2)+'</b></div>'+
      '<div class="p-2 border rounded-lg bg-emerald-50">Sobrante a registrar <b>$'+r2(sob).toFixed(2)+'</b></div></div>'+
      '<div class="alert-b mb-3 show" style="display:block"><i class="fas fa-info-circle"></i> <b>Constatación física (ficha):</b> revise cada etapa. Si encontró unidades en otra percha use <b>Hallazgo</b>. Si confirma faltante use <b>Merma</b> y luego el supervisor aplica.</div>'+
      '<div class="max-h-[28rem] overflow-y-auto pr-1">'+(fichas||'<p class="text-slate-400 text-sm">Sin diferencias: inventario cuadrado.</p>')+'</div>'+
      (nf?'<p class="text-xs text-amber-700 mt-1">'+nf+' escaneo(s) de códigos no registrados.</p>':'')+
      '<p class="text-[11px] text-slate-500 mt-2"><b>Flujo:</b> 1) Conteo → 2) Reconteo de diferencias → 3) Verificación si no coinciden. Tras aplicar, el resumen queda en una sola línea por producto.</p>'+
      '<div class="flex flex-wrap gap-2 items-end mt-3 p-3 rounded-xl border border-gold-500/30 bg-amber-50/40">'+dl('tfEmps')+
      '<div><label class="lbl">Autoriza ajustes (supervisor) *</label><input id="tfSup" list="tfEmps" class="inp text-xs" placeholder="Nombre del supervisor"></div>'+
      '<button type="button" class="btn btn-g btn-sm" onclick="tfAplicar()"><i class="fas fa-check"></i> Aplicar ajustes / mermas</button></div>';
    return;
  }

  /* CONTEO / RECONTEO — modo ÍTEM POR ÍTEM */
  var lista=tfEnRonda(t),r=t.ronda-1;
  var hechos=lista.filter(function(i){return i.c[r]!=null}).length;
  var totalEtapa=lista.length;
  // Ítem actual
  var cur=null;
  if(window.tfItemActualId){
    cur=t.items.find(function(x){return String(x.prodId)===String(window.tfItemActualId)});
  }
  if(!cur){
    cur=window.tfPickNextItem?window.tfPickNextItem():lista.find(function(i){return i.c[r]==null})||lista[0]||null;
    if(cur)window.tfItemActualId=cur.prodId;
  }
  var sideList=lista.map(function(it){
    var done=it.c[r]!=null;
    var active=cur&&String(it.prodId)===String(cur.prodId);
    return '<button type="button" class="w-full text-left px-2 py-1.5 text-xs border-b border-slate-100 '+(active?'bg-amber-50 border-l-4 border-l-gold-500':'hover:bg-slate-50')+'" onclick="tfSetItemActual(\''+it.prodId+'\')">'+
      '<span class="font-mono font-semibold">'+(done?'✓ ':'○ ')+esc(it.cod)+'</span> '+
      '<span class="text-slate-600">'+(esc(it.nom).length>28?esc(it.nom).slice(0,28)+'…':esc(it.nom))+'</span>'+
      (done?' <span class="text-slate-400">('+it.c[r]+')</span>':'')+'</button>';
  }).join('');

  var card='';
  if(cur){
    var showSys=!(t.ciego&&t.ronda===1);
    var difPreview='';
    card='<div class="border-2 border-gold-500/40 rounded-xl p-4 bg-white shadow-sm">'+
      '<div class="flex flex-wrap justify-between items-start gap-2 mb-3">'+
        '<div><div class="text-[10px] uppercase tracking-wide text-slate-500 font-bold">Ítem en conteo</div>'+
        '<div class="font-mono text-sm font-bold text-navy-800">'+esc(cur.cod)+'</div>'+
        '<div class="text-lg font-semibold text-navy-900">'+esc(cur.nom)+'</div>'+
        (cur.ubic?'<div class="text-xs text-slate-500">Ubicación: '+esc(cur.ubic)+'</div>':'')+
        '</div>'+
        (showSys?'<div class="text-right"><div class="text-[10px] uppercase text-slate-500 font-bold">Existencia sistema</div><div class="text-2xl font-extrabold text-navy-900">'+cur.teorico+'</div></div>':
          '<div class="text-right"><span class="badge b-w">Conteo a ciegas</span></div>')+
      '</div>'+
      '<div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">'+
        '<div class="md:col-span-1"><label class="lbl">Cantidad contada *</label>'+
        '<input id="tfQItem" type="number" step="0.01" min="0" class="inp text-lg font-bold" value="'+(cur.c[r]==null?'':cur.c[r])+'" placeholder="0" autofocus></div>'+
        '<div class="md:col-span-2"><label class="lbl">Observación '+(t.ronda===3?'(obligatoria si difiere)':'de este ítem')+'</label>'+
        '<input id="tfObsItem" class="inp" value="'+esc((cur.obsR&&cur.obsR[r])||cur.obs||'')+'" placeholder="'+(t.ronda===3?'Justifique la diferencia':'Ej. percha B, dañado…')+'"></div>'+
      '</div>'+
      '<div class="flex flex-wrap gap-2">'+
        '<button type="button" class="btn btn-g" onclick="tfConfirmarItemActual()"><i class="fas fa-check"></i> Confirmar ítem y siguiente</button>'+
        '<button type="button" class="btn btn-o btn-sm" onclick="var n=tfPickNextItem();if(n)tfSetItemActual(n.prodId)"><i class="fas fa-forward"></i> Saltar al siguiente pendiente</button>'+
      '</div>'+
      '<p class="text-[11px] text-slate-500 mt-2">Al confirmar: si hay diferencia pasa a la siguiente etapa solo ese producto. No necesita contar todo para detectar faltantes.</p>'+
    '</div>';
  } else {
    card='<div class="p-6 text-center text-slate-500 border rounded-xl bg-slate-50">No hay ítems pendientes en esta etapa. Puede <b>cerrar '+tfNombreEtapa(t.ronda)+'</b>.</div>';
  }

  host.innerHTML=head+
    (t.ronda===2?'<div class="alert-b mb-2 show" style="display:block"><i class="fas fa-redo"></i> <b>Reconteo ítem a ítem</b>: solo productos con diferencia. Confirme cada uno.</div>':
      t.ronda===3?'<div class="alert-b mb-2 show" style="display:block;background:#fef2f2;border-color:#fca5a5;color:#991b1b"><i class="fas fa-user-shield"></i> <b>Verificación ítem a ítem</b>: justifique cada diferencia.</div>':
      '<div class="alert-b mb-2 show" style="display:block"><i class="fas fa-barcode"></i> <b>Conteo ítem por ítem</b>: escanee o elija un producto, cuente y confirme. Las diferencias se detectan al momento.</div>')+
    dl('tfEmps')+
    '<div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-2">'+
      '<div class="md:col-span-2"><label class="lbl">Escáner / buscar código</label>'+
      '<div class="flex gap-1"><input id="tfScan" class="inp" autocomplete="off" placeholder="Escanee o escriba código y Enter…">'+
      '<button type="button" class="btn btn-o btn-sm" title="Cámara" onclick="abrirCamaraScan(function(c){tfScanFn2(c)})"><i class="fas fa-camera"></i></button></div>'+
      '<div id="tfLast" class="text-xs mt-1 text-slate-500">Al escanear se selecciona ese ítem para contar</div></div>'+
      '<div><label class="lbl">Quién ejecuta '+tfNombreEtapa(t.ronda)+'</label>'+
      '<input id="tfRespR" list="tfEmps" class="inp text-xs" value="'+esc((t.rondas[r]||{}).por||t.responsable||'')+'"></div></div>'+
    '<div class="flex flex-wrap justify-between items-center gap-2 mb-2 text-xs">'+
      '<span class="text-slate-600">'+tfNombreEtapa(t.ronda)+': <b>'+hechos+'</b> / '+totalEtapa+' confirmados</span>'+
      '<div class="h-2 flex-1 max-w-xs bg-slate-200 rounded-full overflow-hidden mx-2"><div class="h-full bg-gold-500" style="width:'+(totalEtapa?Math.round(100*hechos/totalEtapa):0)+'%"></div></div>'+
      '<button type="button" class="btn btn-n btn-sm" onclick="tfCerrarRonda()"><i class="fas fa-flag-checkered"></i> Cerrar '+tfNombreEtapa(t.ronda)+'</button></div>'+
    '<div class="grid grid-cols-1 md:grid-cols-3 gap-3">'+
      '<div class="border rounded-xl overflow-hidden max-h-80 overflow-y-auto bg-white">'+
        '<div class="px-2 py-1.5 bg-slate-100 text-[10px] font-bold uppercase text-slate-600 sticky top-0">Productos de esta etapa</div>'+
        (sideList||'<p class="p-2 text-xs text-slate-400">Sin ítems</p>')+
      '</div>'+
      '<div class="md:col-span-2">'+card+'</div>'+
    '</div>';
  var s=$('tfScan');
  if(s&&!s._v102){
    s._v102=1;
    s.addEventListener('keydown',function(e){
      if(e.key==='Enter'){e.preventDefault();var c=s.value;s.value='';tfScanFn(c)}
    });
  }
  // Enter en cantidad confirma ítem
  var qi=$('tfQItem');
  if(qi&&!qi._ent){
    qi._ent=1;
    qi.addEventListener('keydown',function(e){
      if(e.key==='Enter'){e.preventDefault();tfConfirmarItemActual()}
    });
    try{qi.focus();qi.select()}catch(e){}
  }
}

window.tfPromptHallazgo=function(prodId){
  var t=tfActiva(),it=t&&t.items.find(function(x){return String(x.prodId)===String(prodId)});
  if(!it)return;
  var falt=Math.max(0,r2(it.teorico-(tfUlt(it)||0)));
  var cant=prompt('Unidades encontradas fuera de la zona contada (percha, otra bodega, etc.).\nSistema: '+it.teorico+' · Contado: '+(tfUlt(it)||0)+' · Faltante aparente: '+falt+'\n\nCantidad hallada:',String(falt||''));
  if(cant==null)return;
  var ubic=prompt('Ubicación del hallazgo (ej. Percha B-3 / zona de exhibición):',(it.hallazgo&&it.hallazgo.ubicacion)||'');
  if(ubic==null)ubic='';
  window.tfSetHallazgo(prodId,cant,ubic);
  if(+cant>0)tst('Hallazgo registrado: '+cant+' uds. Si completa el teórico, se marca OK sin ajuste de stock.');
};
window.tfScanFn2=function(c){tfScanFn(c)};
/* —— Toma física ÍTEM POR ÍTEM ——
   En lugar de contar todo y recién después ver diferencias,
   se trabaja producto a producto: conteo → (si difiere) reconteo → verificación. */
window.tfItemActualId=null;
window.tfPickNextItem=function(){
  var t=tfActiva();if(!t)return null;
  // Prioridad: sin contar en etapa actual, luego discrepantes incompletos
  var r=t.ronda-1;
  var pending=t.items.filter(function(it){
    if(it.itemDone)return false;
    return it.c[r]==null || it.estado==='RECONTAR' || it.estado==='DISCREPANTE';
  });
  if(!pending.length){
    // cualquiera sin itemDone
    pending=t.items.filter(function(it){return !it.itemDone});
  }
  return pending[0]||null;
};
window.tfSetItemActual=function(prodId){
  window.tfItemActualId=prodId;
  try{tfRender()}catch(e){}
  setTimeout(function(){var s=$('tfScan');if(s)s.focus()},80);
};
window.tfConfirmarItemActual=function(){
  var t=tfActiva();if(!t)return;
  var it=t.items.find(function(x){return String(x.prodId)===String(window.tfItemActualId)});
  if(!it){tst('Seleccione un producto',true);return}
  var r=t.ronda-1;
  var qEl=$('tfQItem');
  var v=qEl?qEl.value:'';
  if(v===''||v==null){tst('Ingrese la cantidad contada',true);if(qEl)qEl.focus();return}
  var cant=+v;
  if(isNaN(cant)||cant<0){tst('Cantidad inválida',true);return}
  it.c[r]=cant;
  var obsEl=$('tfObsItem');
  if(obsEl){
    it.obsR=it.obsR||['','',''];
    it.obsR[r]=String(obsEl.value||'').trim();
    if(it.obsR[r])it.obs=it.obsR[r];
  }
  it.estado=tfEstadoItem(it);

  // Lógica ítem por ítem según etapa
  if(t.ronda===1){
    // Conteo inicial: si cuadra con sistema → ítem listo; si no → queda para reconteo
    if(Math.abs(cant-it.teorico)<0.0001){
      it.itemDone=true;it.pend=false;it.estado='OK';
      tst('✓ '+it.nom+' cuadrado ('+cant+')');
    } else {
      it.itemDone=false;it.pend=true;it.estado='RECONTAR';
      tst('Diferencia en '+it.nom+': sistema '+it.teorico+' / contado '+cant+'. Pasará a reconteo.',true);
    }
  } else if(t.ronda===2){
    // Reconteo: si coincide con conteo1 → CONFIRMADA; si cuadra sistema → OK; si no → verificación
    var c1=it.c[0];
    if(Math.abs(cant-it.teorico)<0.0001){
      it.itemDone=true;it.pend=false;it.estado='OK';
      tst('✓ Reconteo cuadró con sistema');
    } else if(c1!=null&&Math.abs(cant-c1)<0.0001){
      it.itemDone=true;it.pend=false;it.estado='CONFIRMADA';
      tst('Conteos iguales ('+cant+') ≠ sistema ('+it.teorico+'). Queda CONFIRMADA para ajuste.');
    } else {
      it.itemDone=false;it.pend=true;it.estado='DISCREPANTE';
      tst('Reconteo no coincide. Pasará a verificación con justificación.',true);
    }
  } else {
    // Verificación (ronda 3): exigir observación si sigue difiriendo
    var obs=(it.obsR&&it.obsR[2])||it.obs||'';
    if(Math.abs(cant-it.teorico)>=0.0001 && String(obs).trim().length<3){
      tst('En verificación debe justificar la diferencia en Observación',true);return;
    }
    if(Math.abs(cant-it.teorico)<0.0001){it.estado='OK';it.pend=false}
    else {
      var prev=it.c[1]!=null?it.c[1]:it.c[0];
      it.estado=(prev!=null&&Math.abs(cant-prev)<0.0001)?'CONFIRMADA':'DISCREPANTE';
      it.pend=false;
    }
    it.itemDone=true;
    tst('Verificación registrada: '+it.estado);
  }
  saveSoon();
  // Siguiente ítem pendiente de ESTA etapa
  var next=null;
  var list=t.items.filter(function(x){
    if(t.ronda===1)return x.c[0]==null;
    if(t.ronda===2)return x.pend&&x.estado==='RECONTAR'&&x.c[1]==null;
    return x.pend&&x.estado==='DISCREPANTE'&&x.c[2]==null;
  });
  next=list[0]||null;
  window.tfItemActualId=next?next.prodId:null;
  // Si no quedan pendientes en etapa, avisar para cerrar etapa
  if(!next){
    var quedan=t.items.filter(function(x){
      if(t.ronda===1)return x.c[0]==null;
      if(t.ronda===2)return (x.estado==='RECONTAR'||x.pend)&&x.c[1]==null;
      return x.estado==='DISCREPANTE'&&x.c[2]==null;
    });
    if(!quedan.length){
      tst('Etapa completada. Puede cerrar '+((typeof tfNombreEtapa==='function'?tfNombreEtapa(t.ronda):'etapa'))+'.');
    }
  }
  tfRender();
  setTimeout(function(){var s=$('tfScan');if(s)s.focus()},80);
};

window.tfFiltrarLista=function(q){
  q=String(q||'').toLowerCase().trim();
  var rows=document.querySelectorAll('#tfTabla tbody tr');
  rows.forEach(function(tr){
    var hay=!q||(tr.getAttribute('data-q')||'').indexOf(q)>=0;
    tr.style.display=hay?'':'none';
  });
};

window.tfRender=tfRender;
function uiInventario(){
  try{
    var sec=$('sec-cInv');if(!sec)return;
    /* Ocultar producción en inventario (pertenece a Producción/Costos) */
    var prodBox=$('boxTransformInv');
    if(prodBox && prodBox.closest && prodBox.closest('#sec-cInv')) prodBox.style.display='none';
    /* Ocultar panel viejo de conteo físico (si existe) sin tocar el nuevo */
    var old=$('conteoFisicoRoot');
    if(old){
      var par=old.closest?old.closest('.panel'):old.parentNode;
      if(par&&par.id!=='tfPanelV102')par.style.display='none';
    }
    var panel=$('tfPanelV102');
    if(!panel){
      panel=document.createElement('div');
      panel.id='tfPanelV102';
      panel.className='panel mt-3';
      panel.innerHTML='<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-clipboard-check text-gold-500"></i> Toma física con reconteo <span class="text-[11px] font-normal text-slate-500">(escáner · manual · hallazgos en percha · merma)</span></h3><div id="tfRoot"></div>';
      sec.appendChild(panel);
      /* Solo renderizar al crear el panel; no en cada tick (eso borra lo que el usuario escribe) */
      if(D())tfRender();
    } else if(D() && $('tfRoot') && !$('tfRoot').dataset.ready){
      tfRender();
      if($('tfRoot'))$('tfRoot').dataset.ready='1';
    }
  }catch(e){console.warn('uiInventario',e)}
}

/* ================= 5. ARQUEO DE CAJA con controles ================= */
var ARQ_TIPOS=['Cierre de turno','Sorpresivo / de control','Apertura de caja','Cambio de responsable','Por novedad o faltante','Periódico programado'];
var ARQ_CAJAS=['Caja principal','Caja 2','Caja chica','Punto de venta'];
function arInfo(f){
  var d=D()||{},ven=0,cob=0,pag=0;
  (d.ventas||[]).forEach(function(v){if(v.fecha===f&&v.estado!=='ANULADA'&&/^efectivo$/i.test(String(v.pago||''))){ven+=v.esNotaCredito?-(+v.total||0):(+v.total||0)}});
  (d.cobros||[]).forEach(function(c){if(c.fecha===f&&/efectivo/i.test(String(c.pago||'')))cob+=+c.monto||0});
  (d.compras||[]).forEach(function(g){if(g.fecha===f&&/^efectivo$/i.test(String(g.pago||'')))pag+=(+g.netoPagar||+g.total||0)});
  return{ven:r2(ven),cob:r2(cob),pag:r2(pag)};
}
function uiArqueo(){
  var f=$('arFecha');if(!f||$('arExt')||!D())return;
  var g=f.closest('.grid');if(!g)return;
  g.insertAdjacentHTML('afterend','<div id="arExt" class="mb-3 p-3 rounded-lg bg-slate-50 border border-slate-200">'+dl('arEmps')+
  '<p class="text-xs font-bold text-navy-800 uppercase mb-2"><i class="fas fa-user-shield"></i> Control del arqueo</p>'+
  '<div class="grid grid-cols-2 md:grid-cols-4 gap-2"><div><label class="lbl">Caja</label><select id="arCaja" class="inp text-xs">'+opts(ARQ_CAJAS,'')+'</select></div>'+
  '<div><label class="lbl">Tipo de arqueo</label><select id="arTipo" class="inp text-xs">'+opts(ARQ_TIPOS,'')+'</select></div>'+
  '<div><label class="lbl">Hora</label><input id="arHora" type="time" class="inp text-xs" value="'+hora()+'"></div>'+
  '<div><label class="lbl">Motivo del arqueo *</label><input id="arMotivo" class="inp text-xs" placeholder="Ej. cierre del día, sospecha de faltante"></div>'+
  '<div><label class="lbl">Responsable de la caja *</label><input id="arResp" list="arEmps" class="inp text-xs" placeholder="Cajero/a"></div>'+
  '<div><label class="lbl">Quien realiza el arqueo *</label><input id="arEjec" list="arEmps" class="inp text-xs" value="'+esc(user())+'"></div>'+
  '<div><label class="lbl">Testigo (opcional)</label><input id="arTest" list="arEmps" class="inp text-xs"></div><div></div>'+
  '<div><label class="lbl">Fondo inicial / apertura $</label><input id="arFondo" type="number" step="0.01" value="0" class="inp text-xs" oninput="calcArqueo()"></div>'+
  '<div><label class="lbl">Cobros en efectivo (auto) $</label><input id="arCobros" type="number" step="0.01" value="0" class="inp text-xs" oninput="this.dataset.m=1;calcArqueo()"></div>'+
  '<div><label class="lbl">Pagos en efectivo desde caja (auto) $</label><input id="arPagos" type="number" step="0.01" value="0" class="inp text-xs" oninput="this.dataset.m=1;calcArqueo()"></div>'+
  '<div><label class="lbl">Retiros / vales / anticipos $</label><input id="arVales" type="number" step="0.01" value="0" class="inp text-xs" oninput="calcArqueo()"></div></div>'+
  '<div class="mt-2"><label class="lbl">Explicación de la diferencia (obligatoria si no cuadra)</label><textarea id="arExplic" class="inp text-xs" rows="2"></textarea></div>'+
  '<div class="flex flex-wrap gap-4 mt-2 text-xs"><label><input type="checkbox" id="arConfC"> Responsable de caja conforme</label><label><input type="checkbox" id="arConfS"> Quien arquea conforme</label></div>'+
  '<p class="text-[11px] text-slate-500 mt-2" id="arDetalle"></p></div>');
  var sp=$('arSistema')&&$('arSistema').parentNode;if(sp&&sp.firstChild&&sp.firstChild.nodeType===3)sp.firstChild.nodeValue='Esperado en caja: ';
  var th=$('arqueoTabla')&&$('arqueoTabla').parentNode.querySelector('thead');if(th)th.innerHTML='<tr><th>N°</th><th>Fecha/hora</th><th>Caja</th><th>Responsable</th><th>Arqueó</th><th>Motivo</th><th>Esperado</th><th>Contado</th><th>Dif.</th><th>Estado</th><th></th></tr>';
  window.calcArqueo();
}
window.calcArqueo=function(){
  var contado=0;document.querySelectorAll('#denomsBox input').forEach(function(i){contado+=(+i.value||0)*(+i.dataset.val||0)});contado=r2(contado);
  var fecha=($('arFecha')||{}).value||hoy(),inf=arInfo(fecha);
  var cob=$('arCobros'),pag=$('arPagos');if(cob&&!cob.dataset.m)cob.value=inf.cob;if(pag&&!pag.dataset.m)pag.value=inf.pag;
  var fondo=+(($('arFondo')||{}).value)||0,vales=+(($('arVales')||{}).value)||0;
  var esperado=r2(fondo+inf.ven+(+(cob&&cob.value)||0)-(+(pag&&pag.value)||0)-vales),dif=r2(contado-esperado);
  if($('arSistema'))$('arSistema').textContent=fM(esperado);if($('arContado'))$('arContado').textContent=fM(contado);
  var de=$('arDif');if(de){de.textContent=fM(dif);de.style.color=Math.abs(dif)<0.01?'#059669':'#dc2626'}
  if($('arDetalle'))$('arDetalle').textContent='Esperado = fondo $'+fondo.toFixed(2)+' + ventas efectivo $'+inf.ven.toFixed(2)+' + cobros $'+((+(cob&&cob.value))||0).toFixed(2)+' − pagos $'+((+(pag&&pag.value))||0).toFixed(2)+' − retiros/vales $'+vales.toFixed(2);
  return{sistema:esperado,contado:contado,dif:dif,ventas:inf.ven};
};
window.svArqueo=function(){
  var d=D();if(!d)return;var v=function(id){return (($(id)||{}).value||'').trim()};
  var fecha=v('arFecha');if(!fecha){tst('Fecha requerida',true);return}
  if(!v('arResp')||!v('arEjec')||!v('arMotivo')){tst('Complete: motivo, responsable de la caja y quien realiza el arqueo',true);return}
  var r=window.calcArqueo();
  if(Math.abs(r.dif)>=0.01&&v('arExplic').length<8){tst('La caja no cuadra: explique la diferencia',true);return}
  if(!$('arConfC').checked||!$('arConfS').checked){if(!confirm('Falta la conformidad de una de las partes. ¿Registrar igual?'))return}
  var denoms={};document.querySelectorAll('#denomsBox input').forEach(function(i){denoms[i.dataset.val]=+i.value||0});
  d.arqueos=d.arqueos||[];
  var est=Math.abs(r.dif)<0.01?'CUADRADO':(r.dif<0?'FALTANTE':'SOBRANTE');
  var a={id:nId(d.arqueos),num:'ARQ-'+pad(d.arqueos.length+1,4),fecha:fecha,hora:v('arHora'),caja:v('arCaja')||'Caja principal',tipo:v('arTipo'),motivo:v('arMotivo'),responsable:v('arResp'),arqueador:v('arEjec'),testigo:v('arTest'),
    fondo:+v('arFondo')||0,cobros:+v('arCobros')||0,pagos:+v('arPagos')||0,vales:+v('arVales')||0,ventasEfe:r.ventas,sistema:r.sistema,contado:r.contado,dif:r.dif,estadoArq:est,
    obs:v('arObs'),explicacion:v('arExplic'),confResp:$('arConfC').checked,confSup:$('arConfS').checked,denoms:denoms,creadoPor:user(),revisar:Math.abs(r.dif)>5};
  d.arqueos.push(a);
  try{bit('Arqueo '+a.num,a.caja+' · '+est+' · $'+r.dif.toFixed(2)+' · resp. '+a.responsable)}catch(e){}
  try{sv()}catch(e){}
  ['arObs','arExplic','arMotivo','arTest','arVales'].forEach(function(id){if($(id))$(id).value=id==='arVales'?0:''});['arConfC','arConfS'].forEach(function(id){$(id).checked=false});
  window.rArqueo();tst('Arqueo '+a.num+' registrado: '+est+(a.revisar?' · requiere revisión del supervisor':''),a.revisar);
};
window.rArqueo=function(){
  var tb=$('arqueoTabla');if(!tb||!D())return;
  tb.innerHTML=(D().arqueos||[]).slice().reverse().map(function(a){
    var c=a.estadoArq==='CUADRADO'?'b-ok':(a.estadoArq?'b-e':'b-i');
    return '<tr><td class="text-xs font-mono">'+esc(a.num||'—')+'</td><td>'+esc(a.fecha)+' '+esc(a.hora||'')+'</td><td>'+esc(a.caja||'—')+'</td><td>'+esc(a.responsable||'—')+'</td><td>'+esc(a.arqueador||'—')+'</td><td class="text-xs">'+esc(a.motivo||a.obs||'—')+'</td><td>'+fM(a.sistema)+'</td><td>'+fM(a.contado)+'</td><td style="color:'+(Math.abs(a.dif)<0.01?'#059669':'#dc2626')+'">'+fM(a.dif)+'</td><td><span class="badge '+c+'">'+esc(a.estadoArq||'—')+'</span>'+(a.revisar?' <span class="badge b-w">Revisar</span>':'')+'</td><td><button class="btn btn-o btn-sm" title="Acta imprimible" onclick="arActa(\''+a.id+'\')"><i class="fas fa-print"></i></button></td></tr>';
  }).join('')||'<tr><td colspan=11 class="text-slate-400 text-sm">Sin arqueos</td></tr>';
};
window.arActa=function(id){
  var a=(D().arqueos||[]).find(function(x){return String(x.id)===String(id)});if(!a)return;
  var den=Object.keys(a.denoms||{}).filter(function(k){return a.denoms[k]>0}).sort(function(x,y){return y-x}).map(function(k){return '<tr><td>$'+k+'</td><td>'+a.denoms[k]+'</td><td>$'+r2(k*a.denoms[k]).toFixed(2)+'</td></tr>'}).join('');
  var w=window.open('','_blank');if(!w){tst('Permita ventanas emergentes para imprimir el acta',true);return}
  w.document.write('<html><head><title>Acta '+esc(a.num)+'</title><style>body{font:13px Arial;padding:28px;color:#111}h2{margin:0}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #999;padding:5px;text-align:left}.f{display:flex;gap:40px;margin-top:70px}.f div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px}</style></head><body>'+
  '<h2>ACTA DE ARQUEO DE CAJA '+esc(a.num)+'</h2><p>'+esc((activeCli&&activeCli.nombre)||'')+'</p>'+
  '<table><tr><td>Fecha / hora</td><td>'+esc(a.fecha)+' '+esc(a.hora||'')+'</td><td>Caja</td><td>'+esc(a.caja)+'</td></tr><tr><td>Tipo</td><td>'+esc(a.tipo||'')+'</td><td>Motivo</td><td>'+esc(a.motivo||'')+'</td></tr><tr><td>Responsable de la caja</td><td>'+esc(a.responsable)+'</td><td>Realiza el arqueo</td><td>'+esc(a.arqueador)+'</td></tr><tr><td>Testigo</td><td>'+esc(a.testigo||'—')+'</td><td>Registrado por</td><td>'+esc(a.creadoPor||'')+'</td></tr></table>'+
  '<table><tr><th>Concepto</th><th>Valor</th></tr><tr><td>Fondo inicial</td><td>$'+(+a.fondo||0).toFixed(2)+'</td></tr><tr><td>(+) Ventas en efectivo</td><td>$'+(+a.ventasEfe||0).toFixed(2)+'</td></tr><tr><td>(+) Cobros en efectivo</td><td>$'+(+a.cobros||0).toFixed(2)+'</td></tr><tr><td>(−) Pagos en efectivo</td><td>$'+(+a.pagos||0).toFixed(2)+'</td></tr><tr><td>(−) Retiros / vales</td><td>$'+(+a.vales||0).toFixed(2)+'</td></tr><tr><th>Esperado</th><th>$'+(+a.sistema).toFixed(2)+'</th></tr><tr><th>Contado</th><th>$'+(+a.contado).toFixed(2)+'</th></tr><tr><th>Diferencia ('+esc(a.estadoArq||'')+')</th><th>$'+(+a.dif).toFixed(2)+'</th></tr></table>'+
  (den?'<table><tr><th>Denominación</th><th>Cantidad</th><th>Subtotal</th></tr>'+den+'</table>':'')+
  '<p><b>Explicación:</b> '+esc(a.explicacion||'—')+'</p><p><b>Observación:</b> '+esc(a.obs||'—')+'</p>'+
  '<div class="f"><div>'+esc(a.responsable)+'<br>Responsable de caja</div><div>'+esc(a.arqueador)+'<br>Quien arquea</div><div>'+esc(a.testigo||'Testigo')+'<br>Testigo</div></div></body></html>');
  w.document.close();w.focus();setTimeout(function(){w.print()},300);
};

/* ================= 6. Rutas del escáner por módulo + arranque ================= */
window.scanRoutes=window.scanRoutes||{};
window.scanRoutes['sec-cInv']=function(code){return tfScanFn(code)};
function uiProducto(){
  var b=document.querySelector('#sec-cProd button[onclick*="genCodAuto"]');
  if(b&&!$('btnQS')){b.insertAdjacentHTML('afterend','<button id="btnQS" type="button" class="btn btn-n btn-sm" onclick="abrirEscanerRapido()" title="Escanear para percha y precios"><i class="fas fa-barcode"></i> Escáner percha / precios</button>')}
  var s=document.querySelector('#sec-cFact.on')||null;
  if(s&&document.activeElement===document.body&&$('vScan'))$('vScan').focus();
}
function tick(){try{cdPanel();uiProducto();uiInventario();uiArqueo()}catch(e){}}
setInterval(tick,1300);document.addEventListener('DOMContentLoaded',tick);

/* Auto-poblar conceptos de retención y sugerir % */
(function(){
  function initRetUI(){
    try{
      if(typeof window.poblarSelectRetenciones==='function') window.poblarSelectRetenciones();
      if(typeof window.sugerirRetencionCompra==='function') window.sugerirRetencionCompra();
      if(typeof calcRetCompra==='function') calcRetCompra();
      var tg=document.getElementById('gTipoGasto');
      if(tg && !tg._retBound){
        tg._retBound=1;
        tg.addEventListener('change', function(){ if(typeof window.sugerirRetencionCompra==='function') window.sugerirRetencionCompra(); });
      }
      var pt=document.getElementById('gProvTipo');
      if(pt && !pt._retBound){
        pt._retBound=1;
        pt.addEventListener('change', function(){ if(typeof window.sugerirRetencionCompra==='function') window.sugerirRetencionCompra(); });
      }
    }catch(e){console.warn('initRetUI',e)}
  }
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(initRetUI, 400); });
  setInterval(function(){
    var s=document.getElementById('gRetConcepto');
    if(s && s.options.length<3 && typeof window.poblarSelectRetenciones==='function') window.poblarSelectRetenciones();
  }, 2500);
})();

console.log('JAVTEFA v10.3 · ATS · asientos auto · compras con detalle y liquidación · escáner percha/precios · toma física con reconteo · arqueo con controles');
})();


/* ===== JAVTEFA v10.4 · Análisis financieros · PE por giro · Capacitaciones Min. Trabajo ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var fMoney=function(n){try{return typeof fM==='function'?fM(n):('$'+r2(n).toFixed(2))}catch(e){return '$'+r2(n).toFixed(2)}};
var D=function(){return activeCli&&activeCli.contData};
var tst=function(m,e){try{toast(m,!!e)}catch(x){}};

/* ---------- Giro / modelo de negocio del cliente ---------- */
window.GIRO_MODELOS={
  PRODUCCION:{key:'PRODUCCION',label:'Producción / manufactura',pe:'unidades',hint:'Punto de equilibrio en unidades producidas y vendidas (fichas de costo).'},
  COMERCIO:{key:'COMERCIO',label:'Comercio / ferretería / tienda',pe:'ventas',hint:'No produce: PE sobre ventas y margen comercial (costo de mercadería).'},
  SERVICIOS:{key:'SERVICIOS',label:'Servicios profesionales',pe:'ingresos',hint:'PE sobre ingresos por servicio y costos fijos del período.'},
  TAXI:{key:'TAXI',label:'Taxi / transporte pasajeros',pe:'km_ingresos',hint:'PE por ingresos y km recorridos (costo variable por km).'},
  TRANSPORTE:{key:'TRANSPORTE',label:'Transporte de carga',pe:'km_ingresos',hint:'PE por fletes e ingresos vs costos por km/viaje.'},
  RESTAURANTE:{key:'RESTAURANTE',label:'Restaurante / alimentos',pe:'unidades',hint:'PE mixto: platos/servicio y costo de insumos.'},
  OTRO:{key:'OTRO',label:'Otro / general',pe:'ventas',hint:'Análisis genérico por ventas e ingresos.'}
};

window.detectarGiroCliente=function(c){
  c=c||activeCli;if(!c)return window.GIRO_MODELOS.OTRO;
  var t=String(c.actTipo||'').toUpperCase();
  var a=String(c.actividad||'').toUpperCase();
  var blob=((c.ciiu||'')+' '+(c.actSecundarias||'')+' '+(c.nombre||'')+' '+t+' '+a).toLowerCase();
  if(t==='TAXI'||/taxi|pasajer/.test(blob))return window.GIRO_MODELOS.TAXI;
  if(t==='TRANS_CARGA'||/transporte de carga|flete/.test(blob))return window.GIRO_MODELOS.TRANSPORTE;
  if(t==='RESTAURANTE'||a==='RESTAURANTE'||/restaura|alimento/.test(blob))return window.GIRO_MODELOS.RESTAURANTE;
  if(t==='SERV_PROF'||t==='SERVICIOS'||a==='SERVICIOS'||/consultor|asesor|servicio/.test(blob)&&!/ferreter|comercio|tienda/.test(blob))
    return window.GIRO_MODELOS.SERVICIOS;
  if(a==='CONFECCION'||a==='IMPORTADOR'||/confeccion|textil|prenda|taller|manufact|producci/.test(blob))
    return window.GIRO_MODELOS.PRODUCCION;
  if(a==='FERRETERIA'||a==='COMERCIO'||t==='COMERCIO'||/ferreter|comercio|tienda|almacen/.test(blob))
    return window.GIRO_MODELOS.COMERCIO;
  // Si tiene fichas de costo / MP → producción
  try{
    var d=c.contData||{};
    if((d.fichasCosto||[]).length||(d.productos||[]).some(function(p){return p.tipoInv==='MATERIA_PRIMA'||p.tipoInv==='PRODUCTO_TERMINADO'}))
      return window.GIRO_MODELOS.PRODUCCION;
  }catch(e){}
  return window.GIRO_MODELOS.COMERCIO;
};

/* ---------- Datos contables para ratios ---------- */
function afSaldo(nom){
  try{return typeof saldoCta==='function'?saldoCta(nom):0}catch(e){return 0}
}
function afTotales(){
  var d=D();if(!d)return null;
  var cat=d.catalogo||[];
  var act=0,pas=0,pat=0,ing=0,gas=0,cv=0;
  cat.forEach(function(a){
    var s=0;try{s=saldoCta(a.nom)}catch(e){}
    if(a.tipo==='Activo')act+=s;
    else if(a.tipo==='Pasivo')pas+=s;
    else if(a.tipo==='Patrimonio')pat+=s;
    else if(a.tipo==='Ingreso')ing+=-s; // ingresos suelen haber crédito
    else if(a.tipo==='Gasto')gas+=s;
  });
  // Heurísticas corrientes
  var ac=0,pc=0,inv=0,cxc=0,cxp=0,caja=0;
  cat.forEach(function(a){
    var s=0;try{s=saldoCta(a.nom)}catch(e){}
    var n=(a.nom||'').toLowerCase();
    if(a.tipo==='Activo'&&(/corriente|caja|banco|inventario|mercader|cliente|cuenta por cobrar|iva crédito|anticipo/.test(n)||a.grupo==='Corriente'))ac+=s;
    if(a.tipo==='Pasivo'&&(/corriente|proveedor|cuenta por pagar|iva por pagar|obligacion|sueldo|iess|préstamo corto|por pagar/.test(n)||a.grupo==='Corriente'))pc+=s;
    if(/inventario|mercader|materia prima|producto terminado/.test(n))inv+=Math.abs(s);
    if(/cliente|cuenta por cobrar|cxc/.test(n))cxc+=Math.abs(s);
    if(/proveedor|cuenta por pagar|cxp/.test(n))cxp+=Math.abs(s);
    if(/caja|banco|disponible/.test(n))caja+=Math.abs(s);
  });
  if(ac<0.01)ac=act*0.6; // fallback si catálogo no clasifica
  if(pc<0.01)pc=pas*0.5;
  // Ventas y compras reales del módulo
  var ventas=0,compras=0,costoVentas=0;
  (d.ventas||[]).forEach(function(v){if(v.estado!=='ANULADA')ventas+=+(v.total||0)});
  (d.compras||[]).forEach(function(g){if((g.clasificacion||'NEGOCIO')!=='PERSONAL')compras+=+(g.total||0)});
  try{costoVentas=Math.abs(saldoCta('Costo de Ventas')||0)}catch(e){}
  if(costoVentas<0.01)costoVentas=compras*0.7;
  var util=ing-gas;
  if(Math.abs(ing)<0.01&&ventas>0)ing=ventas;
  if(Math.abs(gas)<0.01&&compras>0)gas=compras;
  util=ing-gas;
  return{
    activo:r2(act),pasivo:r2(pas),patrimonio:r2(pat|| (act-pas)),
    activoCorriente:r2(ac),pasivoCorriente:r2(pc),inventario:r2(inv),
    cxc:r2(cxc),cxp:r2(cxp),caja:r2(caja),
    ingresos:r2(ing),gastos:r2(gas),utilidad:r2(util),
    ventas:r2(ventas),compras:r2(compras),costoVentas:r2(costoVentas)
  };
}

window.calcularRatiosFinancieros=function(){
  var t=afTotales();if(!t)return null;
  var safe=function(a,b){return Math.abs(b)>0.0001?r2(a/b):null};
  var ventasBase=t.ingresos||t.ventas||0;
  var ratios={
    liquidez:safe(t.activoCorriente,t.pasivoCorriente),
    pruebaAcida:safe(t.activoCorriente-t.inventario,t.pasivoCorriente),
    capitalTrabajo:r2(t.activoCorriente-t.pasivoCorriente),
    liquidezCaja:safe(t.caja,t.pasivoCorriente),
    rotInventarios:safe(t.costoVentas,(t.inventario||1)),
    diasInventario:null,
    rotCxc:safe(t.ventas,(t.cxc||1)),
    diasCobro:null,
    rotCxp:safe(t.compras,(t.cxp||1)),
    diasPago:null,
    cicloOperativo:null,
    cicloEfectivo:null,
    apalancamiento:safe(t.pasivo,(t.patrimonio||1)),
    endeudamiento:safe(t.pasivo,(t.activo||1)),
    autonomia:safe(t.patrimonio,(t.activo||1)),
    coberturaCaja:safe(t.caja,(t.gastos||1)),
    roa:safe(t.utilidad,(t.activo||1)),
    roe:safe(t.utilidad,(t.patrimonio||1)),
    margenNeto:safe(t.utilidad,(ventasBase||1)),
    margenBruto:safe((ventasBase-(t.costoVentas||0)),(ventasBase||1)),
    rotActivos:safe(t.ventas||t.ingresos,(t.activo||1)),
    ventasSobreCapital:safe(t.ventas||t.ingresos,(t.patrimonio||1)),
    gastoSobreVenta:safe(t.gastos,(ventasBase||1)),
    invSobreActivo:safe(t.inventario,(t.activo||1)),
    cxcSobreVentas:safe(t.cxc,(t.ventas||1))
  };
  if(ratios.rotInventarios)ratios.diasInventario=r2(360/ratios.rotInventarios);
  if(ratios.rotCxc)ratios.diasCobro=r2(360/ratios.rotCxc);
  if(ratios.rotCxp)ratios.diasPago=r2(360/ratios.rotCxp);
  if(ratios.diasInventario!=null&&ratios.diasCobro!=null)ratios.cicloOperativo=r2(ratios.diasInventario+ratios.diasCobro);
  if(ratios.cicloOperativo!=null&&ratios.diasPago!=null)ratios.cicloEfectivo=r2(ratios.cicloOperativo-ratios.diasPago);
  return{totales:t,ratios:ratios,generadoEn:new Date().toISOString()};
};

window.evaluarRatios=function(R){
  if(!R)return[];
  var r=R.ratios,t=R.totales||{},flags=[];
  function add(ok,tit,valor,interp,accion,sev){
    flags.push({ok:!!ok,tit:tit,valor:valor||'—',msg:interp,accion:accion||'',sev:sev||(ok?'ok':'warn')});
  }
  // Liquidez
  if(r.liquidez==null) add(false,'Liquidez corriente','—','No hay suficiente clasificación de activo/pasivo corriente en el catálogo.','Revise cuentas corrientes en Balance / catálogo.','warn');
  else if(r.liquidez<1) add(false,'Liquidez corriente',String(r.liquidez),'La empresa no cubre con activos corrientes sus deudas de corto plazo (ratio < 1). Riesgo de falta de pago inmediato.','Priorizar cobranza, diferir pagos no críticos y evitar nuevo endeudamiento corto.','danger');
  else if(r.liquidez<1.5) add(false,'Liquidez corriente',String(r.liquidez),'Liquidez justa (ideal 1.5–2.0). Puede cubrir obligaciones, pero con poco colchón.','Mejorar capital de trabajo: acelerar cobros y cuidar inventarios muertos.','warn');
  else if(r.liquidez<=2.5) add(true,'Liquidez corriente',String(r.liquidez),'Nivel saludable: puede atender obligaciones de corto plazo con margen razonable.','Mantener política de cobros y control de gastos operativos.','ok');
  else add(true,'Liquidez corriente',String(r.liquidez),'Liquidez holgada (>2.5). Puede indicar recursos ociosos (caja o inventarios altos).','Evaluar invertir excedentes o reducir stock innecesario para mejorar rentabilidad.','ok');

  if(r.pruebaAcida==null) add(false,'Prueba ácida','—','Sin datos de inventario/corriente para calcular.','Clasifique inventarios y cuentas corrientes.','warn');
  else if(r.pruebaAcida<0.8) add(false,'Prueba ácida',String(r.pruebaAcida),'Sin inventarios, la liquidez es débil. Dependencia alta de vender mercadería para pagar deudas.','No financiar gastos fijos solo con stock; reforzar caja y CxC.','danger');
  else if(r.pruebaAcida<1) add(false,'Prueba ácida',String(r.pruebaAcida),'Límite: apenas cubre pasivo corriente sin liquidar inventario.','Vigilar conversión de inventarios en efectivo.','warn');
  else add(true,'Prueba ácida',String(r.pruebaAcida),'Buena capacidad de pago inmediato sin depender del inventario.','Conservar este equilibrio.','ok');

  var ct=r.capitalTrabajo!=null?r.capitalTrabajo:r2((t.activoCorriente||0)-(t.pasivoCorriente||0));
  if(ct<0) add(false,'Capital de trabajo',fMoney(ct),'Capital de trabajo negativo: las deudas cortas superan los activos líquidos/operativos.','Plan de saneamiento: reestructurar pasivo corto a largo o inyectar capital.','danger');
  else if(ct===0) add(false,'Capital de trabajo',fMoney(ct),'Sin colchón operativo.','Construir reserva de capital de trabajo.','warn');
  else add(true,'Capital de trabajo',fMoney(ct),'Hay recursos para operar el ciclo de negocio (comprar–vender–cobrar).','Monitorear que no se erosione con retiros o compras excesivas.','ok');

  // Gestión
  if(r.diasCobro!=null&&r.diasPago!=null){
    if(r.diasCobro>r.diasPago+15) add(false,'Ciclo cobro vs pago',r.diasCobro+' / '+r.diasPago+' días','Cobra más lento de lo que paga a proveedores: tensiona la caja.','Negociar plazos con clientes o alargar pagos a proveedores con acuerdo.','danger');
    else if(r.diasCobro>r.diasPago) add(false,'Ciclo cobro vs pago',r.diasCobro+' / '+r.diasPago+' días','Cobra un poco más lento que paga; hay presión moderada de liquidez.','Acortar cartera vencida.','warn');
    else add(true,'Ciclo cobro vs pago',r.diasCobro+' / '+r.diasPago+' días','Buena gestión: cobra antes o en línea con los pagos a proveedores.','Mantener políticas de crédito y seguimiento de cartera.','ok');
  }
  if(r.diasInventario!=null){
    if(r.diasInventario>180) add(false,'Días de inventario',String(r.diasInventario),'Inventario muy lento (>6 meses). Riesgo de obsolescencia y capital inmovilizado.','Liquidar stock lento y revisar compras.','danger');
    else if(r.diasInventario>90) add(false,'Días de inventario',String(r.diasInventario),'Rotación moderada-baja. Capital atado en bodega.','Ajustar mínimos y promociones en ítems lentos.','warn');
    else if(r.diasInventario>0) add(true,'Días de inventario',String(r.diasInventario),'Rotación razonable del inventario.','Seguir con reposición según demanda.','ok');
  }

  // Solvencia
  if(r.apalancamiento!=null){
    if(r.apalancamiento>2) add(false,'Apalancamiento',String(r.apalancamiento),'Pasivo más del doble del patrimonio: alta dependencia de terceros y vulnerabilidad a tasas.','Reducir deuda o capitalizar la empresa.','danger');
    else if(r.apalancamiento>1) add(false,'Apalancamiento',String(r.apalancamiento),'Endeudamiento superior al patrimonio propio.','Evitar nueva deuda no productiva.','warn');
    else add(true,'Apalancamiento',String(r.apalancamiento),'Estructura financiera equilibrada (pasivo ≤ patrimonio).','Aprovechar capacidad de crédito solo si el ROI supera el costo.','ok');
  }
  if(r.endeudamiento!=null){
    if(r.endeudamiento>0.7) add(false,'Endeudamiento',String(r.endeudamiento),'Más del 70% de los activos está financiado con deuda.','Plan de desendeudamiento.','danger');
    else if(r.endeudamiento>0.6) add(false,'Endeudamiento',String(r.endeudamiento),'Endeudamiento elevado respecto al activo.','Cuidar nuevos pasivos.','warn');
    else add(true,'Endeudamiento',String(r.endeudamiento),'Nivel de deuda sobre activos aceptable.','Mantener disciplina de apalancamiento.','ok');
  }

  // Rentabilidad
  if(r.margenNeto!=null){
    if(r.margenNeto<0) add(false,'Margen neto',r2(r.margenNeto*100)+'%','La empresa pierde sobre las ventas.','Revisar precios, mermas y gastos fijos.','danger');
    else if(r.margenNeto<0.05) add(false,'Margen neto',r2(r.margenNeto*100)+'%','Margen muy bajo (<5%); poco margen de error.','Subir precios estratégicos o bajar costos variables.','warn');
    else if(r.margenNeto<0.1) add(false,'Margen neto',r2(r.margenNeto*100)+'%','Margen por debajo de la meta orientativa del 10%.','Optimizar mix de productos de mayor contribución.','warn');
    else add(true,'Margen neto',r2(r.margenNeto*100)+'%','Rentabilidad sobre ventas en rango saludable.','Proteger margen ante inflación de costos.','ok');
  }
  if(r.roe!=null){
    if(r.roe<0) add(false,'ROE',r2(r.roe*100)+'%','Destrucción de valor para el dueño (utilidad negativa sobre patrimonio).','Urgente plan de retorno a utilidad.','danger');
    else if(r.roe<0.05) add(false,'ROE',r2(r.roe*100)+'%','Retorno al patrimonio bajo (<5%): poco atractivo vs riesgo.','Mejorar utilidad o evaluar uso alternativo del capital.','danger');
    else if(r.roe<0.15) add(false,'ROE',r2(r.roe*100)+'%','ROE moderado; meta orientativa >15%.','Buscar eficiencia operativa y rotación de activos.','warn');
    else add(true,'ROE',r2(r.roe*100)+'%','Buen retorno sobre el capital aportado.','Sostener con reinversión selectiva.','ok');
  }
  if(r.roa!=null){
    if(r.roa<0) add(false,'ROA',r2(r.roa*100)+'%','Los activos no generan utilidad.','Revisar activos improductivos.','danger');
    else if(r.roa<0.05) add(false,'ROA',r2(r.roa*100)+'%','Baja productividad del activo.','Aumentar ventas o reducir activos ociosos.','warn');
    else add(true,'ROA',r2(r.roa*100)+'%','Los activos generan retorno positivo.','Continuar midiendo por línea de negocio.','ok');
  }
  if(r.rotActivos!=null){
    if(r.rotActivos<0.5) add(false,'Rotación de activos',String(r.rotActivos),'Poca generación de ventas por cada dólar de activo.','Activar capacidad instalada o reducir activos.','warn');
    else if(r.rotActivos<1) add(false,'Rotación de activos',String(r.rotActivos),'Rotación por debajo de 1.','Impulsar ventas sin ampliar activos en la misma proporción.','warn');
    else add(true,'Rotación de activos',String(r.rotActivos),'Uso eficiente de los activos para generar ventas.','Mantener.','ok');
  }
  if(r.margenBruto!=null){
    if(r.margenBruto<0.15) add(false,'Margen bruto',r2(r.margenBruto*100)+'%','Margen bruto bajo: el costo de ventas consume casi todo el ingreso.','Negociar compras o subir precios de líneas deficitarias.','danger');
    else if(r.margenBruto<0.3) add(false,'Margen bruto',r2(r.margenBruto*100)+'%','Margen bruto moderado.','Revisar mix de productos de mayor contribución.','warn');
    else add(true,'Margen bruto',r2(r.margenBruto*100)+'%','Buen margen sobre costo de ventas.','Proteger frente a alzas de proveedores.','ok');
  }
  if(r.cicloEfectivo!=null){
    if(r.cicloEfectivo>90) add(false,'Ciclo de efectivo',r.cicloEfectivo+' días','El efectivo tarda más de 90 días en recuperarse (inventario+cobro−pago).','Acelerar cobros y rotación de stock.','danger');
    else if(r.cicloEfectivo>45) add(false,'Ciclo de efectivo',r.cicloEfectivo+' días','Ciclo de caja largo: requiere más capital de trabajo.','Optimizar inventarios y plazos.','warn');
    else if(r.cicloEfectivo<0) add(true,'Ciclo de efectivo',r.cicloEfectivo+' días','Ciclo negativo: cobra o rota antes de pagar — favorable para caja.','Mantener sin abusar de proveedores.','ok');
    else add(true,'Ciclo de efectivo',r.cicloEfectivo+' días','Ciclo de conversión de efectivo razonable.','Seguir midiendo mensualmente.','ok');
  }
  if(r.autonomia!=null){
    if(r.autonomia<0.3) add(false,'Autonomía financiera',r2(r.autonomia*100)+'%','Patrimonio representa poco del activo (<30%).','Capitalizar o reducir deuda.','danger');
    else if(r.autonomia<0.4) add(false,'Autonomía financiera',r2(r.autonomia*100)+'%','Autonomía justa.','Evitar diluir más el patrimonio con deuda.','warn');
    else add(true,'Autonomía financiera',r2(r.autonomia*100)+'%','Buena proporción de recursos propios.','Mantener.','ok');
  }
  if(r.liquidezCaja!=null){
    if(r.liquidezCaja<0.1) add(false,'Liquidez de caja',String(r.liquidezCaja),'Caja muy baja frente al pasivo corriente.','Construir reserva de liquidez.','warn');
    else add(true,'Liquidez de caja',String(r.liquidezCaja),'Hay disponibilidad inmediata relativa al pasivo corto.','No mantener exceso ocioso sin rendimiento.','ok');
  }
  if(r.gastoSobreVenta!=null){
    if(r.gastoSobreVenta>0.9) add(false,'Gastos / Ventas',r2(r.gastoSobreVenta*100)+'%','Los gastos casi igualan o superan las ventas.','Recorte de gastos no esenciales.','danger');
    else if(r.gastoSobreVenta>0.7) add(false,'Gastos / Ventas',r2(r.gastoSobreVenta*100)+'%','Carga de gastos elevada sobre ventas.','Presupuesto de gastos por centro de costo.','warn');
    else add(true,'Gastos / Ventas',r2(r.gastoSobreVenta*100)+'%','Estructura de gastos controlada respecto a ventas.','Mantener disciplina presupuestaria.','ok');
  }
  return flags;
};

window.afDictamen=function(pack){
  var flags=window.evaluarRatios(pack)||[];
  var danger=flags.filter(function(f){return f.sev==='danger'}).length;
  var warn=flags.filter(function(f){return f.sev==='warn'||(!f.ok&&f.sev!=='ok'&&f.sev!=='danger')}).length;
  var ok=flags.filter(function(f){return f.ok}).length;
  var nivel,titulo,texto;
  if(danger>=2){nivel='danger';titulo='Situación financiera delicada';texto='Hay varias alertas críticas (liquidez, deuda o rentabilidad). Se recomienda priorizar caja, cobranzas y contención de gastos antes de expandir o endeudarse.';}
  else if(danger===1){nivel='danger';titulo='Atención prioritaria en un indicador clave';texto='Existe al menos un red flag. Corrija ese punto para no comprometer la operación o la solvencia.';}
  else if(warn>=3){nivel='warn';titulo='Estabilidad con puntos a mejorar';texto='La empresa opera, pero varios indicadores están por debajo de las metas orientativas. Hay margen de mejora en eficiencia y rentabilidad.';}
  else if(warn>=1){nivel='warn';titulo='Situación aceptable con observaciones';texto='En general estable. Atienda las observaciones para fortalecer liquidez, ciclo de caja o márgenes.';}
  else {nivel='ok';titulo='Lectura favorable';texto='Los indicadores principales se ubican en rangos saludables. Mantenga el control y use el excedente de forma productiva.';}
  var acciones=[];
  flags.filter(function(f){return !f.ok&&f.accion}).forEach(function(f){if(acciones.indexOf(f.accion)<0)acciones.push(f.accion)});
  return{nivel:nivel,titulo:titulo,texto:texto,ok:ok,warn:warn,danger:danger,acciones:acciones.slice(0,6),flags:flags};
};

/* ---------- PE según giro (comercio / taxi / producción) ---------- */
window.analizarPEPorGiro=function(opts){
  opts=opts||{};
  var giro=window.detectarGiroCliente(activeCli);
  var t=afTotales()||{ventas:0,compras:0,costoVentas:0,ingresos:0,gastos:0};
  var fijos=+opts.fijos||0;
  var ventas=+opts.ventas;if(!(ventas>0))ventas=t.ventas||t.ingresos||0;
  var cvuPct=+opts.cvuPct; // % costo variable sobre ventas
  if(!(cvuPct>0)){
    if(ventas>0&&(t.costoVentas||t.compras))cvuPct=Math.min(0.95,r2((t.costoVentas||t.compras*0.75)/ventas));
    else cvuPct=giro.key==='SERVICIOS'?0.25:(giro.key==='TAXI'||giro.key==='TRANSPORTE'?0.45:0.65);
  }
  var result={giro:giro,fijos:fijos,ventas:ventas,cvuPct:cvuPct};

  if(giro.pe==='unidades'&&opts.ficha){
    try{
      if(typeof window.analizarPuntoEquilibrio==='function'){
        var an=window.analizarPuntoEquilibrio(opts.ficha,{
          precio:+opts.precio||0,cantidad:+opts.cantidad||0,fijosPeriodo:fijos,
          usarFijosFicha:!!opts.usarFijosFicha,margenObjetivoPct:+opts.margenObjetivoPct||20
        });
        result.modo='produccion';result.analisis=an;return result;
      }
    }catch(e){}
  }

  // Comercio / servicios / genérico: PE en dólares de venta
  var margenContrib=1-cvuPct; // sobre 1 de venta
  var peVentas=null;
  if(margenContrib>0.001&&fijos>0)peVentas=r2(fijos/margenContrib);
  result.modo='ventas';
  result.peVentas=peVentas;
  result.margenContribPct=r2(margenContrib*100);
  result.utilidadProyectada=r2(ventas*margenContrib-fijos);
  result.alertas=[];
  if(fijos<=0)result.alertas.push({tipo:'warn',msg:'Indique costos fijos del período (arriendo, sueldos fijos, servicios, etc.).'});
  if(peVentas!=null){
    if(ventas>=peVentas)result.alertas.push({tipo:'ok',msg:'Con ventas $'+ventas.toFixed(2)+' supera el PE de $'+peVentas.toFixed(2)+'.'});
    else result.alertas.push({tipo:'danger',msg:'Ventas actuales $'+ventas.toFixed(2)+' están bajo el PE ($'+peVentas.toFixed(2)+'). Faltan $'+r2(peVentas-ventas).toFixed(2)+'.'});
  }

  // Taxi / transporte: km
  if(giro.pe==='km_ingresos'){
    var km=+opts.km||0;
    var costoKm=+opts.costoKm||0;
    var ingresoKm=+opts.ingresoKm||0;
    if(!(ingresoKm>0)&&km>0&&ventas>0)ingresoKm=r2(ventas/km);
    if(!(costoKm>0)&&km>0)costoKm=r2((ventas*cvuPct)/Math.max(km,1));
    var margenKm=r2(ingresoKm-costoKm);
    var peKm=null;
    if(margenKm>0.001&&fijos>0)peKm=Math.ceil(fijos/margenKm);
    result.modo='km';
    result.km=km;result.costoKm=costoKm;result.ingresoKm=ingresoKm;result.peKm=peKm;
    result.alertas=[];
    if(fijos<=0)result.alertas.push({tipo:'warn',msg:'Indique costos fijos del período (seguro, cuota, permiso, sueldo fijo).'});
    if(peKm!=null){
      if(km>=peKm)result.alertas.push({tipo:'ok',msg:'Con '+km+' km supera el PE de '+peKm+' km.'});
      else result.alertas.push({tipo:'danger',msg:'Km actuales ('+km+') bajo el PE ('+peKm+' km). Faltan '+(peKm-km)+' km o debe subir tarifa / bajar costo por km.'});
    } else if(margenKm<=0)result.alertas.push({tipo:'danger',msg:'Ingreso por km no cubre el costo variable por km.'});
  }
  return result;
};

/* ---------- UI Análisis financieros ---------- */
window.rAnalisisFinanciero=function(){
  var root=$('afRoot');
  if(!root){
    var sec=$('sec-cAnalisisFin');
    if(sec){root=document.createElement('div');root.id='afRoot';sec.appendChild(root)}
    else return;
  }
  if(!activeCli){root.innerHTML='<p class="text-slate-500 text-sm">Seleccione un cliente.</p>';return}
  try{
  try{if(typeof ensureCatalogoCompleto==='function')ensureCatalogoCompleto()}catch(e){}
  try{if(typeof repararAsientosOperativos==='function')repararAsientosOperativos()}catch(e){}
  var giro=window.detectarGiroCliente(activeCli);
  var pack=window.calcularRatiosFinancieros();
  var flags=window.evaluarRatios(pack)||[];
  var r=pack?pack.ratios:{};var t=pack?pack.totales:{};

  function ratioCard(tit,val,hint,good){
    var v=val==null?'—':(typeof val==='number'?(Math.abs(val)<=3&&tit.match(/ROA|ROE|Margen/)?(r2(val*100)+'%'):String(val)):'—');
    if(typeof val==='number'&&!tit.match(/ROA|ROE|Margen|días|\$|Capital/)&&Math.abs(val)>3)v=String(val);
    if(tit.indexOf('Capital')>=0||tit.indexOf('$')>=0)v=fMoney(val);
    if(tit.indexOf('días')>=0&&val!=null)v=val+' días';
    var border=good===false?'#fecaca':(good===true?'#bbf7d0':'#e2e8f0');
    return '<div class="p-3 rounded-xl border bg-white" style="border-color:'+border+'"><p class="text-[10px] uppercase text-slate-500 font-bold">'+esc(tit)+'</p><p class="text-lg font-extrabold text-navy-900">'+esc(v)+'</p><p class="text-[10px] text-slate-400 mt-1">'+esc(hint||'')+'</p></div>';
  }

  var peBox=afRenderPEBox(giro);

  root.innerHTML=
    '<div class="rep-hero mb-4"><h2><i class="fas fa-chart-pie text-gold-400"></i> Análisis financiero · '+esc(activeCli.nombre||'')+'</h2>'+
    '<p>Giro detectado: <b>'+esc(giro.label)+'</b> · '+esc(giro.hint)+'</p>'+
    '<p class="text-xs mt-1 opacity-80">Datos automáticos de Balance, Estado de resultados, ventas, compras e inventario. Ajuste el catálogo si un ratio queda en —.</p></div>'+

    '<div class="flex flex-wrap gap-2 mb-3">'+
    '<button type="button" class="btn btn-n btn-sm" onclick="rAnalisisFinanciero()"><i class="fas fa-sync"></i> Actualizar datos</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="afPrevisualizarInforme()"><i class="fas fa-eye"></i> Previsualizar informe</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cBG\')"><i class="fas fa-balance-scale"></i> Balance</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cER\')"><i class="fas fa-chart-line"></i> Estado resultados</button></div>'+
    '<div class="panel mb-4 border-l-4 border-l-amber-500">'+
    '<h3 class="font-semibold text-navy-800 text-sm mb-1"><i class="fas fa-clipboard-check text-amber-600"></i> Flujo de emisión del informe</h3>'+
    '<p class="text-xs text-slate-600 mb-2">1) Actualizar datos → 2) <b>Previsualizar</b> → 3) Revisar / anotar observaciones → 4) <b>Aprobar</b> → 5) Emitir PDF oficial. Sin aprobación no se comunica como informe final.</p>'+
    afRenderHistorial()+
    '</div>'+

    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-tint text-blue-500"></i> Ratios de liquidez</h3>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">'+
    ratioCard('Liquidez corriente',r.liquidez,'Activo corriente / Pasivo corriente (ideal 1.5–2.0)',r.liquidez!=null&&r.liquidez>=1.5)+
    ratioCard('Prueba ácida',r.pruebaAcida,'(AC − Inventario) / PC',r.pruebaAcida!=null&&r.pruebaAcida>=1)+
    ratioCard('Capital de trabajo $',r.capitalTrabajo?r.capitalTrabajo:pack&&pack.ratios? (pack.totales.activoCorriente-pack.totales.pasivoCorriente):null,'AC − PC',true)+
    ratioCard('Caja / bancos $',t.caja,'Disponibilidades',true)+
    '</div>'+

    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-sync text-amber-500"></i> Ratios de gestión</h3>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">'+
    ratioCard('Rotación inventarios',r.rotInventarios,'Costo ventas / Inventario promedio',r.rotInventarios!=null&&r.rotInventarios>0)+
    ratioCard('Días inventario',r.diasInventario,'360 / rotación',true)+
    ratioCard('Días cobro',r.diasCobro,'360 × CxC / Ventas',r.diasCobro!=null&&r.diasPago!=null?r.diasCobro<=r.diasPago:null)+
    ratioCard('Días pago',r.diasPago,'360 × CxP / Compras',true)+
    '</div>'+

    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-shield-alt text-purple-500"></i> Ratios de solvencia</h3>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">'+
    ratioCard('Apalancamiento',r.apalancamiento,'Pasivo / Patrimonio (<1 sano; >2 red flag)',r.apalancamiento!=null&&r.apalancamiento<1)+
    ratioCard('Endeudamiento',r.endeudamiento,'Pasivo / Activo',r.endeudamiento!=null&&r.endeudamiento<0.6)+
    ratioCard('Activo total $',t.activo,'',true)+
    ratioCard('Patrimonio $',t.patrimonio,'',true)+
    '</div>'+

    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-coins text-emerald-500"></i> Ratios de rentabilidad y eficiencia</h3>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">'+
    ratioCard('Margen bruto',r.margenBruto,'(Ventas − CMV) / Ventas',r.margenBruto!=null&&r.margenBruto>=0.3)+
    ratioCard('Margen neto',r.margenNeto,'Utilidad / Ventas (meta >10%)',r.margenNeto!=null&&r.margenNeto>0.1)+
    ratioCard('ROA',r.roa,'Utilidad / Activo',r.roa!=null&&r.roa>0.05)+
    ratioCard('ROE',r.roe,'Utilidad / Patrimonio (meta >15%)',r.roe!=null&&r.roe>0.15)+
    ratioCard('Rotación activos',r.rotActivos,'Ventas / Activo (meta >1)',r.rotActivos!=null&&r.rotActivos>1)+
    ratioCard('Gastos / Ventas',r.gastoSobreVenta,'Carga de gastos',r.gastoSobreVenta!=null&&r.gastoSobreVenta<=0.7)+
    ratioCard('Ciclo de efectivo',r.cicloEfectivo!=null?r.cicloEfectivo:null,'días (inv+cobro−pago)',r.cicloEfectivo!=null&&r.cicloEfectivo<=45)+
    ratioCard('Autonomía',r.autonomia,'Patrimonio / Activo',r.autonomia!=null&&r.autonomia>=0.4)+
    '</div>'+

    (function(){
      var d=window.afDictamen(pack);
      var bg=d.nivel==='danger'?'#fef2f2':(d.nivel==='warn'?'#fffbeb':'#ecfdf5');
      var bd=d.nivel==='danger'?'#fca5a5':(d.nivel==='warn'?'#fcd34d':'#6ee7b7');
      var tc=d.nivel==='danger'?'#991b1b':(d.nivel==='warn'?'#92400e':'#065f46');
      return '<div class="rounded-xl p-4 mb-4 border" style="background:'+bg+';border-color:'+bd+'">'+
        '<div class="flex flex-wrap justify-between gap-2 items-start mb-2">'+
        '<div><p class="text-[10px] uppercase font-bold" style="color:'+tc+'">Dictamen para toma de decisiones</p>'+
        '<h3 class="font-extrabold text-lg" style="color:'+tc+'">'+esc(d.titulo)+'</h3>'+
        '<p class="text-sm mt-1" style="color:'+tc+'">'+esc(d.texto)+'</p></div>'+
        '<div class="text-xs text-right"><span class="badge b-ok">'+d.ok+' ok</span> <span class="badge b-w">'+d.warn+' obs.</span> <span class="badge b-e">'+d.danger+' críticos</span></div></div>'+
        (d.acciones.length?'<p class="text-xs font-bold mt-2 mb-1" style="color:'+tc+'">Acciones recomendadas</p><ul class="text-xs list-disc pl-4" style="color:'+tc+'">'+d.acciones.map(function(a){return '<li>'+esc(a)+'</li>'}).join('')+'</ul>':'')+
        '</div>';
    })()+
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-clipboard-check text-gold-500"></i> Interpretación detallada por indicador</h3>'+
    '<div class="panel mb-4">'+flags.map(function(f){
      var col=f.sev==='danger'?'#b91c1c':(f.ok?'#047857':'#b45309');
      var ic=f.ok?'fa-check-circle':(f.sev==='danger'?'fa-exclamation-circle':'fa-exclamation-triangle');
      return '<div class="mb-3 pb-3 border-b border-slate-100 last:border-0">'+
        '<div class="flex gap-2 items-start text-sm"><i class="fas '+ic+'" style="color:'+col+';margin-top:3px"></i>'+
        '<div class="flex-1"><div class="flex flex-wrap justify-between gap-2"><b>'+esc(f.tit)+'</b>'+
        (f.valor?'<span class="font-mono text-xs font-bold" style="color:'+col+'">'+esc(f.valor)+'</span>':'')+'</div>'+
        '<div class="text-xs text-slate-600 mt-0.5">'+esc(f.msg)+'</div>'+
        (f.accion?'<div class="text-[11px] mt-1 font-medium" style="color:'+col+'"><i class="fas fa-arrow-right"></i> '+esc(f.accion)+'</div>':'')+
        '</div></div></div>';
    }).join('')+'</div>'+

    peBox+

    '<div class="panel text-xs text-slate-500"><b>Notas:</b> Los ratios dependen de que el catálogo y asientos estén al día (módulos Balance y Estado de resultados). '+
    'Giro del cliente según Tipo de actividad / Actividad comercial del despacho. '+
    'Puede forzar el modelo en el bloque de punto de equilibrio.</div>';
  try{if(typeof afCalcPE==='function')setTimeout(afCalcPE,30)}catch(e){}
  }catch(err){
    console.error('rAnalisisFinanciero',err);
    root.innerHTML='<div class="panel border border-red-200 bg-red-50 text-red-800 text-sm"><b>Error al generar el análisis:</b> '+esc(err&&err.message||err)+'<br><button type="button" class="btn btn-o btn-sm mt-2" onclick="rAnalisisFinanciero()">Reintentar</button></div>';
  }
};

function afRenderPEBox(giro){
  var t=afTotales()||{};
  var fijosDef=r2((t.gastos||0)*0.35);
  return '<div class="panel mb-4 border-l-4 border-l-gold-500">'+
    '<h3 class="font-semibold text-navy-800 mb-1"><i class="fas fa-balance-scale text-gold-500"></i> Punto de equilibrio según giro</h3>'+
    '<p class="text-xs text-slate-500 mb-3">Modelo: <b>'+esc(giro.label)+'</b> — '+esc(giro.hint)+'</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">'+
    '<div><label class="lbl">Forzar modelo</label><select id="afGiro" class="inp text-xs" onchange="afCalcPE()">'+
    Object.keys(window.GIRO_MODELOS).map(function(k){var g=window.GIRO_MODELOS[k];return '<option value="'+k+'"'+(g.key===giro.key?' selected':'')+'>'+esc(g.label)+'</option>'}).join('')+
    '</select></div>'+
    '<div><label class="lbl">Costos fijos del período $</label><input id="afFijos" type="number" step="0.01" class="inp text-xs" value="'+fijosDef+'" oninput="afCalcPE()"></div>'+
    '<div><label class="lbl">Ventas / ingresos del período $</label><input id="afVentas" type="number" step="0.01" class="inp text-xs" value="'+(t.ventas||t.ingresos||0)+'" oninput="afCalcPE()"></div>'+
    '<div><label class="lbl">% costo variable / ventas</label><input id="afCvuPct" type="number" step="0.1" class="inp text-xs" value="" placeholder="auto" oninput="afCalcPE()"></div>'+
    '</div>'+
    '<div id="afTaxiFields" class="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2 '+(giro.pe==='km_ingresos'?'':'hidden')+'">'+
    '<div><label class="lbl">Km recorridos del período</label><input id="afKm" type="number" step="1" class="inp text-xs" value="0" oninput="afCalcPE()"></div>'+
    '<div><label class="lbl">Ingreso promedio $/km</label><input id="afIngKm" type="number" step="0.01" class="inp text-xs" value="0" oninput="afCalcPE()"></div>'+
    '<div><label class="lbl">Costo variable $/km</label><input id="afCosKm" type="number" step="0.01" class="inp text-xs" value="0" oninput="afCalcPE()"></div>'+
    '</div>'+
    '<div id="afPEResult" class="text-sm"></div>'+
    '<p class="text-[10px] text-slate-400 mt-2">Comercio/ferretería: PE en dólares de venta. Producción: use también el módulo Producción/Costos con fichas. Taxi: PE en km e ingresos.</p></div>';
}

window.afCalcPE=function(){
  var box=$('afPEResult');if(!box)return;
  var key=($('afGiro')||{}).value||'COMERCIO';
  var giro=window.GIRO_MODELOS[key]||window.GIRO_MODELOS.COMERCIO;
  var taxi=$('afTaxiFields');if(taxi)taxi.classList.toggle('hidden',giro.pe!=='km_ingresos');
  var cvuRaw=($('afCvuPct')||{}).value;
  var res=window.analizarPEPorGiro({
    fijos:+(($('afFijos')||{}).value||0),
    ventas:+(($('afVentas')||{}).value||0),
    cvuPct:cvuRaw===''||cvuRaw==null?null:(+cvuRaw/100),
    km:+(($('afKm')||{}).value||0),
    ingresoKm:+(($('afIngKm')||{}).value||0),
    costoKm:+(($('afCosKm')||{}).value||0)
  });
  // Override giro if forced
  res.giro=giro;
  if(giro.pe==='km_ingresos'){
    var km=+(($('afKm')||{}).value||0),ing=+(($('afIngKm')||{}).value||0),cos=+(($('afCosKm')||{}).value||0),fijos=+(($('afFijos')||{}).value||0);
    var margen=r2(ing-cos),peKm=margen>0.001?Math.ceil(fijos/margen):null;
    res.modo='km';res.peKm=peKm;res.alertas=[];
    if(fijos<=0)res.alertas.push({tipo:'warn',msg:'Indique costos fijos.'});
    else if(margen<=0)res.alertas.push({tipo:'danger',msg:'Ingreso/km no cubre costo/km.'});
    else if(km>=peKm)res.alertas.push({tipo:'ok',msg:'PE = '+peKm+' km. Usted registra '+km+' km.'});
    else res.alertas.push({tipo:'danger',msg:'PE = '+peKm+' km. Faltan '+(peKm-km)+' km para equilibrar.'});
  }
  var html=res.alertas.map(function(a){
    var c=a.tipo==='ok'?'#047857':(a.tipo==='danger'?'#b91c1c':'#b45309');
    return '<div class="text-xs mb-1" style="color:'+c+'"><i class="fas fa-info-circle"></i> '+esc(a.msg)+'</div>';
  }).join('');
  if(res.modo==='ventas'||giro.pe==='ventas'||giro.pe==='ingresos'){
    html+='<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE en ventas</p><p class="font-bold">'+(res.peVentas!=null?fMoney(res.peVentas):'N/D')+'</p></div>'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Margen contribución</p><p class="font-bold">'+(res.margenContribPct!=null?res.margenContribPct+'%':'—')+'</p></div>'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Utilidad proyectada</p><p class="font-bold">'+(res.utilidadProyectada!=null?fMoney(res.utilidadProyectada):'—')+'</p></div>'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Modelo</p><p class="font-bold text-xs">'+esc(giro.label)+'</p></div></div>';
  }
  if(res.modo==='km'){
    html+='<div class="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE en kilómetros</p><p class="font-bold">'+(res.peKm!=null?res.peKm+' km':'N/D')+'</p></div>'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Margen $/km</p><p class="font-bold">'+fMoney((+(($('afIngKm')||{}).value||0))-(+(($('afCosKm')||{}).value||0)))+'</p></div>'+
      '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Modelo</p><p class="font-bold text-xs">'+esc(giro.label)+'</p></div></div>';
  }
  if(giro.key==='PRODUCCION'){
    html+='<p class="text-xs text-slate-600 mt-2"><i class="fas fa-industry"></i> Para PE en <b>unidades de producción</b> abra <button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cProduccion\')">Producción / Costos</button> y use la ficha de costo del producto terminado.</p>';
  }
  box.innerHTML=html;
};


/* ---------- Flujo: borrador → previsualización → aprobación → PDF oficial ---------- */
function afInformes(){
  var d=D();if(!d)return[];
  d.informesAF=d.informesAF||[];
  return d.informesAF;
}
function afUsuario(){
  try{return (typeof curUser!=='undefined'&&curUser)||(typeof roleUser==='function'&&roleUser())||'usuario'}catch(e){return 'usuario'}
}
function afSnapshot(){
  var pack=window.calcularRatiosFinancieros();
  var giro=window.detectarGiroCliente(activeCli);
  var dict=window.afDictamen(pack);
  return{
    id:Date.now(),
    num:'AF-'+String(afInformes().reduce(function(m,x){var n=parseInt(String(x.num||'').replace(/\D/g,''),10)||0;return n>m?n:m},0)+1).padStart(4,'0'),
    creadoEn:new Date().toISOString(),
    creadoPor:afUsuario(),
    periodoLabel:new Date().toLocaleDateString('es-EC',{month:'long',year:'numeric'}),
    cliente:{nombre:activeCli.nombre,ident:activeCli.ident},
    giro:giro,
    pack:pack,
    dictamen:dict,
    notasRevision:'',
    estado:'BORRADOR', // BORRADOR | EN_REVISION | APROBADO | EMITIDO | RECHAZADO
    historial:[{fh:new Date().toISOString(),user:afUsuario(),acc:'Borrador creado'}]
  };
}
function afRenderHistorial(){
  try{
    var list=afInformes().slice().reverse().slice(0,8);
    if(!list.length)return '<p class="text-[11px] text-slate-400">Aún no hay informes. Use <b>Previsualizar informe</b> para generar un borrador revisable.</p>';
    return '<div class="overflow-x-auto"><table class="tbl text-xs"><thead><tr><th>N°</th><th>Período</th><th>Estado</th><th>Creado por</th><th>Dictamen</th><th></th></tr></thead><tbody>'+
      list.map(function(inf){
        var badge=inf.estado==='APROBADO'||inf.estado==='EMITIDO'?'b-ok':(inf.estado==='RECHAZADO'?'b-e':(inf.estado==='EN_REVISION'?'b-w':'b-i'));
        return '<tr><td class="font-mono">'+esc(inf.num)+'</td><td>'+esc(inf.periodoLabel||'')+'</td>'+
          '<td><span class="badge '+badge+'">'+esc(inf.estado)+'</span></td>'+
          '<td>'+esc(inf.creadoPor||'')+'</td><td class="text-[11px]">'+esc((inf.dictamen&&inf.dictamen.titulo)||'')+'</td>'+
          '<td class="whitespace-nowrap">'+
          '<button type="button" class="btn btn-o btn-sm" onclick="afAbrirInforme(\''+inf.id+'\')"><i class="fas fa-eye"></i></button> '+
          (inf.estado==='APROBADO'||inf.estado==='EMITIDO'?'<button type="button" class="btn btn-g btn-sm" onclick="pdfAnalisisFinanciero(\''+inf.id+'\',true)"><i class="fas fa-file-pdf"></i></button>':'')+
          '</td></tr>';
      }).join('')+'</tbody></table></div>';
  }catch(e){return ''}
}

window.afPrevisualizarInforme=function(){
  if(!activeCli){tst('Seleccione un cliente',true);return}
  var L=afInformes(),per=new Date().toLocaleDateString('es-EC',{month:'long',year:'numeric'});
  var delPer=L.filter(function(x){return x.periodoLabel===per});
  var cur=delPer.filter(function(x){return x.estado==='APROBADO'||x.estado==='EMITIDO'}).pop()||delPer.pop();
  if(cur&&(cur.estado==='APROBADO'||cur.estado==='EMITIDO')){
    window._afActual=cur.id;afMostrarModalRevision(cur);
    tst('Ya existe el informe '+cur.num+' aprobado de '+per+'. Emita el PDF oficial desde aquí.');return;
  }
  if(cur){
    var s=afSnapshot();
    cur.pack=s.pack;cur.giro=s.giro;cur.dictamen=s.dictamen;cur.estado='EN_REVISION';
    cur.historial=cur.historial||[];cur.historial.push({fh:new Date().toISOString(),user:afUsuario(),acc:'Datos actualizados / reenviado a revisión'});
    var keep=L.filter(function(x){return x===cur||x.periodoLabel!==per||(x.estado!=='EN_REVISION'&&x.estado!=='BORRADOR')});
    L.length=0;keep.forEach(function(x){L.push(x)});
    try{sv()}catch(e){}
    window._afActual=cur.id;afMostrarModalRevision(cur);
    tst('Informe '+cur.num+' actualizado y listo para revisión');return;
  }
  var snap=afSnapshot();
  snap.estado='EN_REVISION';
  snap.historial.push({fh:new Date().toISOString(),user:afUsuario(),acc:'Enviado a revisión / previsualización'});
  L.push(snap);
  try{sv()}catch(e){}
  window._afActual=snap.id;
  afMostrarModalRevision(snap);
  tst('Borrador '+snap.num+' listo para revisión');
};

window.afAbrirInforme=function(id){
  var inf=afInformes().find(function(x){return String(x.id)===String(id)});
  if(!inf){tst('Informe no encontrado',true);return}
  window._afActual=inf.id;
  afMostrarModalRevision(inf);
};

function afMostrarModalRevision(inf){
  var old=$('modalAFRev');if(old)old.remove();
  var d=inf.dictamen||{},pack=inf.pack||{},r=(pack.ratios||{}),t=(pack.totales||{});
  var flags=d.flags||[];
  var puedeAprobar=inf.estado==='EN_REVISION'||inf.estado==='BORRADOR'||inf.estado==='RECHAZADO';
  var puedeEmitir=inf.estado==='APROBADO'||inf.estado==='EMITIDO';
  var pct=function(x){return x==null?'—':(r2(x*100).toFixed(2)+'%')};
  var html='<div class="modal-bg" id="modalAFRev"><div class="modal-box" style="max-width:920px;max-height:92vh;overflow:auto">'+
    '<div class="flex justify-between items-start gap-2 mb-3">'+
    '<div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-file-alt text-gold-500"></i> Previsualización · '+esc(inf.num)+'</h3>'+
    '<p class="text-xs text-slate-500">'+esc(inf.cliente&&inf.cliente.nombre)+' · '+esc(inf.periodoLabel)+' · Estado: <b>'+esc(inf.estado)+'</b></p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalAFRev\').remove()"><i class="fas fa-times"></i></button></div>'+

    '<div class="rounded-lg p-3 mb-3 text-sm" style="background:'+(d.nivel==='danger'?'#fef2f2':d.nivel==='warn'?'#fffbeb':'#ecfdf5')+'">'+
    '<b>'+esc(d.titulo||'')+'</b><p class="text-xs mt-1">'+esc(d.texto||'')+'</p>'+
    '<p class="text-[11px] mt-1">'+((d.ok||0)+' ok · '+(d.warn||0)+' obs. · '+(d.danger||0)+' críticos')+'</p></div>'+

    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-xs">'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Liquidez</p><b>'+(r.liquidez!=null?r.liquidez:'—')+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Margen neto</p><b>'+pct(r.margenNeto)+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">ROE</p><b>'+pct(r.roe)+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Endeudamiento</p><b>'+(r.endeudamiento!=null?r.endeudamiento:'—')+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Ciclo efectivo</p><b>'+(r.cicloEfectivo!=null?r.cicloEfectivo+' d':'—')+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Margen bruto</p><b>'+pct(r.margenBruto)+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Utilidad</p><b>'+fMoney(t.utilidad)+'</b></div>'+
    '<div class="p-2 border rounded"><p class="text-slate-500">Ventas</p><b>'+fMoney(t.ventas||t.ingresos)+'</b></div></div>'+

    '<p class="text-xs font-bold text-navy-800 mb-1">Hallazgos (revise antes de aprobar)</p>'+
    '<div class="max-h-40 overflow-y-auto mb-3 text-xs border rounded p-2 bg-slate-50">'+
    flags.map(function(f){return '<div class="mb-1"><b>'+esc(f.tit)+'</b> ('+esc(f.valor||'')+'): '+esc(f.msg)+'</div>'}).join('')+
    '</div>'+

    '<div class="mb-3"><label class="lbl">Observaciones del revisor (obligatorio si rechaza)</label>'+
    '<textarea id="afNotasRev" class="inp text-xs" rows="3" placeholder="Ej. Verificar inventario de tela; confirmar sueldos del trimestre…">'+esc(inf.notasRevision||'')+'</textarea></div>'+

    '<div class="mb-3"><label class="lbl">Comentario de gerencia / interesado (opcional, sale en PDF)</label>'+
    '<textarea id="afNotasGer" class="inp text-xs" rows="2" placeholder="Contexto de los 3 meses, metas, hechos relevantes…">'+esc(inf.notasGerencia||'')+'</textarea></div>'+

    '<div class="flex flex-wrap gap-2 justify-end border-t pt-3">'+
    '<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalAFRev\').remove()">Cerrar</button>'+
    '<button type="button" class="btn btn-o" onclick="afGuardarNotas(\''+inf.id+'\')"><i class="fas fa-save"></i> Guardar notas</button>'+
    (puedeAprobar?'<button type="button" class="btn btn-d" onclick="afRechazarInforme(\''+inf.id+'\')"><i class="fas fa-times"></i> Rechazar / corregir</button>':'')+
    (puedeAprobar?'<button type="button" class="btn btn-g" onclick="afAprobarInforme(\''+inf.id+'\')"><i class="fas fa-check"></i> Aprobar informe</button>':'')+
    (puedeEmitir?'<button type="button" class="btn btn-n" onclick="pdfAnalisisFinanciero(\''+inf.id+'\',true)"><i class="fas fa-file-pdf"></i> Emitir PDF oficial</button>':'')+
    (!puedeEmitir?'<button type="button" class="btn btn-o btn-sm" onclick="pdfAnalisisFinanciero(\''+inf.id+'\',false)" title="Marcado como BORRADOR"><i class="fas fa-print"></i> PDF borrador (agua)</button>':'')+
    '</div>'+
    '<p class="text-[10px] text-slate-400 mt-2">El PDF oficial solo debe emitirse tras <b>Aprobar</b>. El PDF borrador lleva marca de agua y no sustituye el informe aprobado.</p>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
}

window.afInformes=afInformes;window.afSnapshot=afSnapshot;window.afMostrarModalRevision=afMostrarModalRevision;
window.afGuardarNotas=function(id){
  var inf=afInformes().find(function(x){return String(x.id)===String(id)});if(!inf)return;
  inf.notasRevision=(($('afNotasRev')||{}).value||'').trim();
  inf.notasGerencia=(($('afNotasGer')||{}).value||'').trim();
  inf.historial=inf.historial||[];
  inf.historial.push({fh:new Date().toISOString(),user:afUsuario(),acc:'Notas actualizadas'});
  try{sv()}catch(e){}
  tst('Notas guardadas');
};

window.afAprobarInforme=function(id){
  var inf=afInformes().find(function(x){return String(x.id)===String(id)});if(!inf)return;
  inf.notasRevision=(($('afNotasRev')||{}).value||'').trim();
  inf.notasGerencia=(($('afNotasGer')||{}).value||'').trim();
  if(!confirm('¿Confirma que revisó las cifras e interpretaciones y aprueba el informe '+inf.num+' para emisión oficial?'))return;
  inf.estado='APROBADO';
  inf.aprobadoEn=new Date().toISOString();
  inf.aprobadoPor=afUsuario();
  inf.historial=inf.historial||[];
  inf.historial.push({fh:inf.aprobadoEn,user:inf.aprobadoPor,acc:'APROBADO'});
  try{sv()}catch(e){}
  tst('Informe '+inf.num+' APROBADO. Ya puede emitir el PDF oficial.');
  var m=$('modalAFRev');if(m)m.remove();
  afMostrarModalRevision(inf);
  try{rAnalisisFinanciero()}catch(e){}
};

window.afRechazarInforme=function(id){
  var inf=afInformes().find(function(x){return String(x.id)===String(id)});if(!inf)return;
  var notas=(($('afNotasRev')||{}).value||'').trim();
  if(notas.length<8){tst('Indique en observaciones qué debe corregirse antes de rechazar',true);return}
  inf.notasRevision=notas;
  inf.notasGerencia=(($('afNotasGer')||{}).value||'').trim();
  inf.estado='RECHAZADO';
  inf.historial=inf.historial||[];
  inf.historial.push({fh:new Date().toISOString(),user:afUsuario(),acc:'RECHAZADO: '+notas.slice(0,120)});
  try{sv()}catch(e){}
  tst('Informe rechazado. Corrija datos contables y genere una nueva previsualización.',true);
  var m=$('modalAFRev');if(m)m.remove();
  try{rAnalisisFinanciero()}catch(e){}
};

window.pdfAnalisisFinanciero=function(id,oficial){
  if(!activeCli){tst('Seleccione un cliente',true);return}
  var inf=null;
  if(id)inf=afInformes().find(function(x){return String(x.id)===String(id)});
  if(!inf&&window._afActual)inf=afInformes().find(function(x){return String(x.id)===String(window._afActual)});
  // Si piden oficial sin informe aprobado → forzar flujo
  if(oficial===true){
    if(!inf||(inf.estado!=='APROBADO'&&inf.estado!=='EMITIDO')){
      tst('Debe previsualizar y APROBAR el informe antes de emitir el PDF oficial.',true);
      if(!inf)window.afPrevisualizarInforme();
      else afMostrarModalRevision(inf);
      return;
    }
  }
  // Borrador: crear snapshot al vuelo si no hay
  if(!inf){
    inf=afSnapshot();
    inf.estado='BORRADOR';
    afInformes().push(inf);
  }
  var esOficial=oficial===true&&(inf.estado==='APROBADO'||inf.estado==='EMITIDO');
  var pack=inf.pack||window.calcularRatiosFinancieros();
  var giro=inf.giro||window.detectarGiroCliente(activeCli);
  var r=pack.ratios,t=pack.totales,d=inf.dictamen||window.afDictamen(pack);
  var fecha=new Date().toLocaleString('es-EC');
  var pct=function(x){return x==null?'—':(r2(x*100).toFixed(2)+'%')};
  var num=function(x){return x==null?'—':String(x)};

  try{
    var JsPDF=(window.jspdf&&window.jspdf.jsPDF)||window.jsPDF;
    if(!JsPDF)throw new Error('no jspdf');
    var doc=new JsPDF({unit:'mm',format:'a4'});
    var y=16, marginal=14, maxW=182;
    function ensure(space){if(y+space>280){doc.addPage();y=16}}
    function h1(txt){ensure(12);doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(12,30,51);doc.text(txt,marginal,y);y+=7}
    function p(txt,bold){ensure(8);doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(9);doc.setTextColor(30,41,59);
      var lines=doc.splitTextToSize(String(txt||''),maxW);doc.text(lines,marginal,y);y+=lines.length*4.2+1}
    function kv(rows){
      ensure(rows.length*6+4);doc.setFontSize(8.5);
      rows.forEach(function(row){
        doc.setFont('helvetica','bold');doc.setTextColor(51,78,104);doc.text(String(row[0]),marginal,y);
        doc.setFont('helvetica','normal');doc.setTextColor(15,23,42);
        var lines=doc.splitTextToSize(String(row[1]),110);doc.text(lines,marginal+70,y);y+=Math.max(5,lines.length*4);
      });y+=2;
    }
    function line(){doc.setDrawColor(226,232,240);doc.line(marginal,y,marginal+maxW,y);y+=4}

    doc.setFillColor(12,30,51);doc.rect(0,0,210,32,'F');
    doc.setTextColor(201,162,39);doc.setFont('helvetica','bold');doc.setFontSize(11);
    doc.text('JAVTEFACONSULTING · Análisis financiero '+(esOficial?'OFICIAL':'BORRADOR'),marginal,11);
    doc.setTextColor(255,255,255);doc.setFontSize(9);doc.setFont('helvetica','normal');
    doc.text((activeCli.nombre||'')+' · '+(activeCli.ident||'')+' · '+esc(inf.num),marginal,18);
    doc.text(fecha+(esOficial?' · Aprobado por '+(inf.aprobadoPor||''):' · NO ES INFORME FINAL'),marginal,25);
    y=40;

    if(!esOficial){
      doc.setTextColor(220,38,38);doc.setFont('helvetica','bold');doc.setFontSize(22);
      doc.text('BORRADOR — SIN APROBACIÓN',35,150,{angle:25});
      doc.setTextColor(30,41,59);doc.setFontSize(9);
    }

    h1('1. Control del informe');
    kv([
      ['Número',inf.num],
      ['Estado',inf.estado+(esOficial?' (emisión oficial)':' (previsualización)')],
      ['Período',inf.periodoLabel||'—'],
      ['Creado por',inf.creadoPor||'—'],
      ['Aprobado por',inf.aprobadoPor||(esOficial?'—':'Pendiente de aprobación')],
      ['Giro de negocio',giro.label||'—']
    ]);
    if(inf.notasGerencia){p('Comentario de gerencia / contexto:',true);p(inf.notasGerencia)}
    if(inf.notasRevision){p('Observaciones de revisión:',true);p(inf.notasRevision)}
    line();

    h1('2. Resumen ejecutivo');
    p('Dictamen: '+d.titulo,true);
    p(d.texto);
    p('Indicadores: '+(d.ok||0)+' en rango · '+(d.warn||0)+' con observación · '+(d.danger||0)+' críticos.');
    if(d.acciones&&d.acciones.length){p('Prioridades de acción:',true);d.acciones.forEach(function(a,i){p((i+1)+'. '+a)})}
    line();

    h1('3. Cifras base');
    kv([
      ['Activo total',fMoney(t.activo)],['Pasivo total',fMoney(t.pasivo)],['Patrimonio',fMoney(t.patrimonio)],
      ['Activo corriente (est.)',fMoney(t.activoCorriente)],['Pasivo corriente (est.)',fMoney(t.pasivoCorriente)],
      ['Inventarios',fMoney(t.inventario)],['CxC',fMoney(t.cxc)],['CxP',fMoney(t.cxp)],['Caja/bancos',fMoney(t.caja)],
      ['Ventas',fMoney(t.ventas)],['Ingresos contables',fMoney(t.ingresos)],['Gastos',fMoney(t.gastos)],
      ['Utilidad aprox.',fMoney(t.utilidad)],['Costo de ventas',fMoney(t.costoVentas)]
    ]);
    line();

    h1('4. Liquidez');
    kv([['Liquidez corriente',num(r.liquidez)],['Prueba ácida',num(r.pruebaAcida)],['Liquidez de caja',num(r.liquidezCaja)],['Capital de trabajo',fMoney(r.capitalTrabajo)]]);
    line();
    h1('5. Gestión y ciclo de caja');
    kv([['Días inventario',num(r.diasInventario)],['Días cobro',num(r.diasCobro)],['Días pago',num(r.diasPago)],['Ciclo operativo',num(r.cicloOperativo)],['Ciclo de efectivo',num(r.cicloEfectivo)]]);
    line();
    h1('6. Solvencia');
    kv([['Apalancamiento',num(r.apalancamiento)],['Endeudamiento',num(r.endeudamiento)],['Autonomía financiera',pct(r.autonomia)]]);
    line();
    h1('7. Rentabilidad y eficiencia');
    kv([['Margen bruto',pct(r.margenBruto)],['Margen neto',pct(r.margenNeto)],['ROA',pct(r.roa)],['ROE',pct(r.roe)],['Rotación activos',num(r.rotActivos)],['Gastos/Ventas',pct(r.gastoSobreVenta)]]);
    line();

    h1('8. Interpretación por indicador');
    (d.flags||[]).forEach(function(f,i){
      ensure(20);
      p((i+1)+'. '+f.tit+' · '+(f.valor||'—')+' · '+(f.ok?'CUMPLE':'OBSERVAR'),true);
      p(f.msg);if(f.accion)p('Acción: '+f.accion);
    });
    line();
    h1('9. Conclusión');
    p(d.titulo,true);p(d.texto);
    p(esOficial?'Documento oficial aprobado para comunicación a interesados.':'DOCUMENTO BORRADOR: no usar como informe final hasta su aprobación.');
    p('JAVTEFACONSULTING ERP · '+fecha);

    var fname=(esOficial?'AF_OFICIAL_':'AF_BORRADOR_')+inf.num+'_'+(activeCli.ident||'cli')+'.pdf';
    doc.save(fname);
    if(esOficial){
      inf.estado='EMITIDO';
      inf.emitidoEn=new Date().toISOString();
      inf.historial=inf.historial||[];
      inf.historial.push({fh:inf.emitidoEn,user:afUsuario(),acc:'PDF oficial emitido'});
      try{sv()}catch(e){}
      tst('PDF oficial '+inf.num+' emitido');
    }else tst('PDF borrador generado (con marca de agua)');
    return;
  }catch(e){console.warn(e);tst('Error al generar PDF: '+(e.message||e),true)}
};

/* ---------- Producción: banner de giro al entrar ---------- */
function uiGiroProduccion(){
  try{
    var sec=$('sec-cProduccion');if(!sec||!activeCli)return;
    var giro=window.detectarGiroCliente(activeCli);
    var b=$('prodGiroBanner');
    if(!b){
      b=document.createElement('div');b.id='prodGiroBanner';b.className='mb-3 p-3 rounded-lg border text-sm';
      sec.insertBefore(b,sec.firstChild.nextSibling);
    }
    var tip='';
    if(giro.key==='COMERCIO')tip='Este cliente es <b>comercio</b> (ej. ferretería): el punto de equilibrio se calcula sobre <b>ventas y margen</b>, no sobre unidades fabricadas. Use Análisis financieros o el bloque PE del mismo módulo.';
    else if(giro.key==='TAXI'||giro.key==='TRANSPORTE')tip='Giro <b>transporte</b>: equilibre por <b>ingresos y km</b> en Análisis financieros.';
    else if(giro.key==='SERVICIOS')tip='Giro <b>servicios</b>: PE por ingresos del período y costos fijos (no requiere ficha de producción).';
    else tip='Giro <b>producción</b>: use fichas de costo y PE en unidades en este módulo.';
    b.style.cssText='background:#f8fafc;border-color:#cbd5e1;color:#334e68';
    b.innerHTML='<div class="flex flex-wrap justify-between gap-2 items-start"><div><b><i class="fas fa-briefcase text-gold-500"></i> Giro: '+esc(giro.label)+'</b><div class="text-xs mt-1">'+tip+'</div></div>'+
      '<button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cAnalisisFin\')"><i class="fas fa-chart-pie"></i> Análisis financieros</button></div>';
  }catch(e){}
}

/* ---------- Min. Trabajo: capacitaciones ---------- */
window.uiMinTrabCapacitaciones=function(){
  try{
    var sec=$('sec-cMinTrab');if(!sec||!activeCli)return;
    var c=typeof _cump==='function'?_cump():(activeCli.contData&&activeCli.contData.cumplimiento);
    if(!c)return;
    c.minTrab=c.minTrab||{};
    c.minTrab.capacitaciones=c.minTrab.capacitaciones||[];
    var host=$('mtCapRoot');
    if(!host){
      var panel=document.createElement('div');
      panel.className='panel mt-3';
      panel.innerHTML='<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-chalkboard-teacher text-gold-500"></i> Capacitaciones (cumplimiento laboral)</h3>'+
        '<p class="text-xs text-slate-500 mb-2">SSO, prevención de riesgos, acoso laboral, inducción. Relación de cumplimiento ante Min. Trabajo / inspectorías.</p>'+
        '<div class="grid grid-cols-1 md:grid-cols-4 gap-2 mb-2">'+
        '<div class="md:col-span-2"><label class="lbl">Tema *</label><input id="mtCapTema" class="inp text-xs" placeholder="Ej. Seguridad y salud ocupacional"></div>'+
        '<div><label class="lbl">Fecha</label><input id="mtCapFecha" type="date" class="inp text-xs"></div>'+
        '<div><label class="lbl">Horas</label><input id="mtCapHoras" type="number" min="0" step="0.5" class="inp text-xs" value="2"></div>'+
        '<div><label class="lbl">Facilitador / entidad</label><input id="mtCapFac" class="inp text-xs"></div>'+
        '<div><label class="lbl">Asistentes</label><input id="mtCapAsist" type="number" min="0" class="inp text-xs" value="0"></div>'+
        '<div class="md:col-span-2"><label class="lbl">Evidencia / registro</label><input id="mtCapEvid" class="inp text-xs" placeholder="Acta, lista de asistencia, certificado"></div></div>'+
        '<button type="button" class="btn btn-n btn-sm mb-3" onclick="svCapacitacionMT()"><i class="fas fa-plus"></i> Registrar capacitación</button>'+
        '<div id="mtCapRoot"></div>'+
        '<div id="mtCapCumple" class="mt-2 text-xs"></div>';
      sec.appendChild(panel);
      host=$('mtCapRoot');
    }
    var list=c.minTrab.capacitaciones;
    host.innerHTML='<table class="tbl text-xs"><thead><tr><th>Fecha</th><th>Tema</th><th>Horas</th><th>Asistentes</th><th>Facilitador</th><th>Evidencia</th><th></th></tr></thead><tbody>'+
      (list.slice().reverse().map(function(x,idx){
        var i=list.length-1-idx;
        return '<tr><td>'+esc(x.fecha||'')+'</td><td>'+esc(x.tema||'')+'</td><td>'+esc(x.horas)+'</td><td>'+esc(x.asistentes)+'</td><td>'+esc(x.facilitador||'')+'</td><td>'+esc(x.evidencia||'')+'</td>'+
          '<td><button type="button" class="btn btn-o btn-sm" onclick="delCapacitacionMT('+i+')"><i class="fas fa-trash text-red-500"></i></button></td></tr>';
      }).join('')||'<tr><td colspan="7" class="text-slate-400">Sin capacitaciones registradas</td></tr>')+'</tbody></table>';
    var n=list.length,horas=list.reduce(function(s,x){return s+(+x.horas||0)},0);
    var trab=+(c.minTrab.trabajadores||0);
    var ok=n>=1&&(trab<=0||list.some(function(x){return +x.asistentes>=Math.min(trab,1)}));
    var box=$('mtCapCumple');
    if(box)box.innerHTML='<span class="badge '+(ok?'b-ok':'b-w')+'">'+(ok?'Cumplimiento capacitaciones: registrado':'Pendiente registrar capacitaciones del período')+'</span> · '+n+' evento(s) · '+horas+' h';
  }catch(e){console.warn('uiMinTrabCap',e)}
};
window.svCapacitacionMT=function(){
  if(!activeCli)return;
  var c=typeof _cump==='function'?_cump():null;if(!c){tst('Cumplimiento no disponible',true);return}
  c.minTrab=c.minTrab||{};c.minTrab.capacitaciones=c.minTrab.capacitaciones||[];
  var tema=(($('mtCapTema')||{}).value||'').trim();if(!tema){tst('Indique el tema',true);return}
  c.minTrab.capacitaciones.push({
    id:Date.now(),tema:tema,fecha:($('mtCapFecha')||{}).value||new Date().toISOString().slice(0,10),
    horas:+(($('mtCapHoras')||{}).value||0),facilitador:($('mtCapFac')||{}).value||'',
    asistentes:+(($('mtCapAsist')||{}).value||0),evidencia:($('mtCapEvid')||{}).value||''
  });
  try{sv()}catch(e){}
  ['mtCapTema','mtCapFac','mtCapEvid'].forEach(function(id){if($(id))$(id).value=''});
  window.uiMinTrabCapacitaciones();tst('Capacitación registrada');
};
window.delCapacitacionMT=function(i){
  var c=typeof _cump==='function'?_cump():null;if(!c||!c.minTrab||!c.minTrab.capacitaciones)return;
  c.minTrab.capacitaciones.splice(i,1);try{sv()}catch(e){}window.uiMinTrabCapacitaciones();
};

/* ---------- Hooks navCli ---------- */
var _navAF=window.navCli;
window.navCli=function(e,s){
  var r=typeof _navAF==='function'?_navAF.apply(this,arguments):undefined;
  setTimeout(function(){
    try{
      if(s==='cAnalisisFin')window.rAnalisisFinanciero();
      if(s==='cProduccion')uiGiroProduccion();
      if(s==='cMinTrab')window.uiMinTrabCapacitaciones();
    }catch(err){console.warn(err)}
  },60);
  return r;
};

setTimeout(function(){
  try{
    if($('sec-cAnalisisFin')&&$('sec-cAnalisisFin').classList.contains('on'))window.rAnalisisFinanciero();
  }catch(e){}
},500);

console.log('JAVTEFA v10.4.1 · AF con previsualización/aprobación · más ratios · PDF oficial');
})();

