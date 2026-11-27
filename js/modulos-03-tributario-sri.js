/* js/modulos-03-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 13248-13504 ==== */
/* ===== V6.43 · Retenciones: import XML/TXT + preview + ISD ===== */
(function(){
function xt(doc,tags){
  for(var i=0;i<tags.length;i++){
    var el=doc.getElementsByTagName(tags[i])[0];
    if(el&&el.textContent)return el.textContent.trim();
  }
  return '';
}
function parseFechaRet(s){
  if(!s)return new Date().toISOString().slice(0,10);
  s=String(s).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
  var m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  if(/^\d{8}$/.test(s))return s.slice(4,8)+'-'+s.slice(2,4)+'-'+s.slice(0,2);
  return s.slice(0,10);
}
function parseNum(s){
  if(s==null||s==='')return 0;
  s=String(s).replace(/[^\d.,\-]/g,'').replace(/,/g,'.');
  var n=parseFloat(s);return isNaN(n)?0:n;
}

window.parseRetencionXmlSRI=function(text){
  var xmlStr=text;
  var cdata=text.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  if(cdata)xmlStr=cdata[1];
  var doc=new DOMParser().parseFromString(xmlStr,'text/xml');
  var clave=xt(doc,['claveAcceso']);
  var fecha=parseFechaRet(xt(doc,['fechaEmision']));
  var estab=xt(doc,['estab'])||'001';
  var pto=xt(doc,['ptoEmi'])||'001';
  var sec=xt(doc,['secuencial'])||'';
  var num=estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  // Emisor del comprobante de retención
  var emisor=xt(doc,['razonSocial']);
  var rucEmisor=xt(doc,['ruc']);
  // Sujeto retenido
  var sujeto=xt(doc,['razonSocialSujetoRetenido','razonSocialComprador']);
  var idSujeto=xt(doc,['identificacionSujetoRetenido','identificacionComprador']);
  var periodo=xt(doc,['periodoFiscal']);
  var retIva=0,retRenta=0,retIsd=0,baseIva=0,baseRenta=0,baseIsd=0;
  var detalles=[];
  var imps=doc.getElementsByTagName('impuesto');
  if(!imps.length)imps=doc.getElementsByTagName('retencion');
  for(var i=0;i<imps.length;i++){
    var node=imps[i];
    var cod=xt(node,['codigo','codigoImpuesto']); // 1 renta 2 iva
    var codRet=xt(node,['codigoRetencion']);
    var base=parseNum(xt(node,['baseImponible']));
    var porc=parseNum(xt(node,['porcentajeRetener','porcentaje']));
    var val=parseNum(xt(node,['valorRetenido','valor']));
    var nomImp=xt(node,['codigoPorcentaje'])||'';
    // ISD a veces codigo especial o nombre
    var esIsd=/isd/i.test(codRet+nomImp+xt(node,['codigo']))||porc===5&&/divisas|isd/i.test(text.slice(0,500));
    if(cod==='2'||/iva/i.test(codRet)){retIva+=val;baseIva+=base}
    else if(esIsd||codRet==='ISD'||cod==='ISD'){retIsd+=val;baseIsd+=base}
    else{retRenta+=val;baseRenta+=base}
    detalles.push({cod:cod,codRet:codRet,base:base,porc:porc,valor:val});
  }
  // Doc sustento
  var docNum=xt(doc,['numDocSustento','numeroDocSustento']);
  var base=baseIva||baseRenta||baseIsd||detalles.reduce(function(s,d){return s+d.base},0);
  // Tipo: si el RUC del emisor == cliente → emitida; si sujeto == cliente → recibida
  var tipo='Retención recibida (sobre venta)';
  try{
    var rucCli=(activeCli&& (activeCli.ident||activeCli.ruc||''))||'';
    if(rucCli&&rucEmisor&&String(rucEmisor).indexOf(String(rucCli).slice(0,10))===0)tipo='Retención emitida (sobre compra)';
  }catch(e){}
  var impuesto=retIsd&&!retIva&&!retRenta?'ISD':(retIva&&retRenta?'AMBOS':(retIva?'IVA':'RENTA'));
  return {
    fecha:fecha,num:num,claveAcceso:clave,nroAuth:clave,
    emisor:emisor,rucEmisor:rucEmisor,
    contraparte:sujeto||emisor,ident:idSujeto||rucEmisor,
    tipo:tipo,impuesto:impuesto,periodo:periodo,
    base:base,baseIva:baseIva,baseRenta:baseRenta,baseIsd:baseIsd,
    retIva:retIva,retRenta:retRenta+retIsd,retIsd:retIsd,
    totalRet:+(retIva+retRenta+retIsd).toFixed(2),
    docSustento:docNum,detalles:detalles,xmlRaw:text,origen:'XML'
  };
};

function registrarRetImportada(rec){
  if(!activeCli)return{ok:false,msg:'Sin cliente'};
  try{if(typeof ensure==='function')ensure(activeCli)}catch(e){}
  if(!activeCli.contData.retenciones)activeCli.contData.retenciones=[];
  var existe=activeCli.contData.retenciones.find(function(r){
    return (rec.claveAcceso&&r.claveAcceso===rec.claveAcceso)||
      (r.num===rec.num&&r.fecha===rec.fecha&&r.ident===rec.ident);
  });
  if(existe){
    // actualizar
    Object.keys(rec).forEach(function(k){if(rec[k]!=null)existe[k]=rec[k]});
    return{ok:true,updated:true};
  }
  var id=typeof nId==='function'?nId(activeCli.contData.retenciones):Date.now();
  rec.id=id;
  activeCli.contData.retenciones.push(rec);
  try{
    if(typeof postAsiento==='function'&&rec.totalRet>0){
      var recibida=/recibida/i.test(rec.tipo||'');
      if(recibida){
        postAsiento(rec.fecha,'Retención recibida importada '+(rec.num||''),[
          {cuenta:'Retenciones de IVA por recuperar',debe:rec.retIva||0,haber:0},
          {cuenta:'Retenciones de renta por recuperar',debe:rec.retRenta||0,haber:0},
          {cuenta:'Cuentas por cobrar',debe:0,haber:rec.totalRet}
        ].filter(function(l){return l.debe||l.haber}),'ret-'+id);
      }else{
        postAsiento(rec.fecha,'Retención emitida importada '+(rec.num||''),[
          {cuenta:'Cuentas por pagar',debe:rec.totalRet,haber:0},
          {cuenta:'Retenciones de IVA por pagar',debe:0,haber:rec.retIva||0},
          {cuenta:'Retenciones de renta por pagar',debe:0,haber:rec.retRenta||0}
        ].filter(function(l){return l.debe||l.haber}),'ret-'+id);
      }
    }
  }catch(e){}
  return{ok:true};
}

window.importarXmlRetenciones=async function(fileList){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=document.getElementById('retXmlFiles');
  var files=fileList&&fileList.length?fileList:(inp&&inp.files);
  if(!files||!files.length){toast('Seleccione XML de retención',true);return}
  var ok=0,upd=0,err=0;
  for(var i=0;i<files.length;i++){
    try{
      var text=await files[i].text();
      var rec=parseRetencionXmlSRI(text);
      var r=registrarRetImportada(rec);
      if(r.ok&&r.updated)upd++;
      else if(r.ok)ok++;
      else err++;
    }catch(e){err++;console.warn(e)}
  }
  sv();rRet();
  var st=document.getElementById('retImpStatus');
  if(st)st.textContent='XML: '+ok+' nuevas · '+upd+' actualizadas · '+err+' errores';
  bit('Importó XML retenciones',ok+upd+'');
  toast(ok||upd?('Retenciones: '+ok+' nuevas, '+upd+' actualizadas'):'No se importaron retenciones',!(ok||upd));
  if(inp)inp.value='';
};
window._retXmlDrop=function(ev){
  var files=ev.dataTransfer&&ev.dataTransfer.files;
  if(!files||!files.length)return;
  var xmls=[].filter.call(files,function(f){return /\.xml$/i.test(f.name)|| (f.type&&f.type.indexOf('xml')>=0)});
  if(!xmls.length){toast('Suelte archivos .xml',true);return}
  importarXmlRetenciones(xmls);
};

window.importarTxtRetenciones=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=document.getElementById('retTxtFile');
  if(!inp||!inp.files||!inp.files[0]){toast('Seleccione TXT/CSV',true);return}
  var text=await inp.files[0].text();
  var lines=text.split(/\r?\n/).map(function(l){return l.trim()}).filter(Boolean);
  if(!lines.length){toast('Archivo vacío',true);return}
  var sep='\t';
  if((lines[0].match(/;/g)||[]).length>=3)sep=';';
  else if((lines[0].match(/,/g)||[]).length>=3)sep=',';
  var rows=lines.map(function(l){return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')})});
  var head=rows[0].map(function(h){return h.toLowerCase()});
  var isHead=/fecha|clave|ruc|base|reten|comprobante/.test(head.join(' '));
  var start=isHead?1:0;
  function col(names){
    for(var i=0;i<names.length;i++){
      var j=head.findIndex(function(h){return h.indexOf(names[i])>=0});
      if(j>=0)return j;
    }
    return -1;
  }
  var iF=isHead?col(['fecha']):0;
  var iClave=isHead?col(['clave','acceso','autoriz']): -1;
  var iNum=isHead?col(['secuencial','numero','nro','comprobante']): -1;
  var iNom=isHead?col(['razon','nombre','sujeto','contraparte']): -1;
  var iIdent=isHead?col(['ruc','cedula','identif']): -1;
  var iBase=isHead?col(['base']): -1;
  var iVal=isHead?col(['valor reten','retenido','valor']): -1;
  var iImp=isHead?col(['impuesto','concepto']): -1;
  var ok=0;
  for(var r=start;r<rows.length;r++){
    var p=rows[r];if(!p||!p.length)continue;
    var clave=iClave>=0?p[iClave]:(p.find(function(x){return /^\d{49}$/.test(x)})||'');
    var fecha=parseFechaRet(iF>=0?p[iF]:p[0]);
    var num=iNum>=0?p[iNum]:'';
    var nom=iNom>=0?p[iNom]:'Contraparte';
    var ident=iIdent>=0?p[iIdent]:'';
    var base=iBase>=0?parseNum(p[iBase]):0;
    var val=iVal>=0?parseNum(p[iVal]):0;
    var imp=(iImp>=0?p[iImp]:'').toUpperCase();
    if(!clave&&!num&&!val)continue;
    var rec={
      fecha:fecha,num:num,claveAcceso:clave,nroAuth:clave,
      contraparte:nom,ident:ident,tipo:'Retención recibida (sobre venta)',
      impuesto:/ISD/.test(imp)?'ISD':(/IVA/.test(imp)?'IVA':'RENTA'),
      base:base||val,retIva:/IVA/.test(imp)?val:0,retRenta:!/IVA/.test(imp)?val:0,
      totalRet:val||0,origen:'TXT'
    };
    var res=registrarRetImportada(rec);
    if(res.ok)ok++;
  }
  sv();rRet();
  var st=document.getElementById('retImpStatus');
  if(st)st.textContent='TXT: '+ok+' retenciones procesadas';
  toast(ok?'Importadas/actualizadas '+ok+' retenciones':'Sin filas nuevas',!ok);
};

window.previewRetencion=function(id){
  if(!activeCli)return;
  var r=(activeCli.contData.retenciones||[]).find(function(x){return x.id==id||String(x.id)===String(id)});
  if(!r){toast('No encontrada',true);return}
  var tip=/recibida/i.test(r.tipo||'')?'RECIBIDA':'EMITIDA';
  var html='<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" id="modalPrevRet" onclick="if(event.target===this)this.remove()">'+
    '<div class="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
      '<div><div class="text-[10px] uppercase text-slate-400 font-bold">Comprobante de retención</div>'+
      '<h3 class="font-extrabold text-navy-900">'+(r.num||'—')+'</h3>'+
      '<span class="badge '+(tip==='RECIBIDA'?'b-i':'b-ok')+'">'+tip+'</span> '+
      '<span class="badge b-w">'+(r.impuesto||'')+'</span></div>'+
      '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevRet\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="text-xs space-y-1 mb-3">'+
      '<div><b>Fecha:</b> '+(r.fecha||'')+'</div>'+
      '<div><b>Contraparte:</b> '+(r.contraparte||'')+(r.ident?' · '+r.ident:'')+'</div>'+
      '<div><b>Doc. sustento:</b> '+(r.docSustento||'—')+'</div>'+
      '<div><b>Clave:</b> <span class="font-mono break-all text-[10px]">'+(r.claveAcceso||'—')+'</span></div>'+
    '</div>'+
    '<div class="grid grid-cols-3 gap-2 mb-3">'+
      '<div class="rounded-xl border-2 border-amber-400/70 p-3 text-center"><div class="text-lg font-extrabold">'+fM(r.base)+'</div><div class="text-[10px] text-slate-500">BASE</div></div>'+
      '<div class="rounded-xl border-2 border-amber-400/70 p-3 text-center"><div class="text-lg font-extrabold">'+fM(r.retIva)+'</div><div class="text-[10px] text-slate-500">RET. IVA</div></div>'+
      '<div class="rounded-xl border-2 border-amber-500 bg-amber-50/40 p-3 text-center"><div class="text-lg font-extrabold">'+fM(r.retRenta)+'</div><div class="text-[10px] text-slate-500">RENTA/ISD</div></div>'+
    '</div>'+
    '<div class="text-center font-bold text-navy-900 mb-3">Total retenido: '+fM(r.totalRet||((+r.retIva||0)+(+r.retRenta||0)))+'</div>'+
    (r.claveAcceso?'<button class="btn btn-o btn-sm" onclick="navigator.clipboard.writeText(\''+String(r.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i> Copiar clave</button> ':'')+
    '<button class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar?\')){delRetencion('+r.id+');document.getElementById(\'modalPrevRet\').remove()}"><i class="fas fa-trash"></i> Eliminar</button>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
};

// init fecha on nav
var _n=window.navCli;
window.navCli=function(e,s){
  var r=typeof _n==='function'?_n.apply(this,arguments):undefined;
  if(s==='cRet'){
    setTimeout(function(){
      var f=document.getElementById('rtFecha');
      if(f&&!f.value)f.value=new Date().toISOString().slice(0,10);
      try{syncRetPorc();rRet()}catch(err){}
    },30);
  }
  return r;
};

console.log('JAVTEFA v6.43 retenciones XML/TXT + ISD OK');
})();
;
/* ==== bloque original: lineas 13507-14173 ==== */
/* ===== V6.44+V6.45 · MOTOR NORMATIVO + MEJORAS SISTEMÁTICAS ECUADOR 2026 =====
 * 1. Motor F104 casilleros alineados SRI 2026
 * 2. Auto-clasificación compras por identificación receptor
 * 3. ATS exportación completa
 * 4. Namespace JAVTEFA para mantenimiento
 * 5. Validación cédula/RUC algoritmo oficial SRI
 * + Retenciones IR mar-2026, bancarización >$500, calendario automático
 */
(function(){
'use strict';
window.JAVTEFA = window.JAVTEFA || {};
var J = window.JAVTEFA;
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var $ = function(id){ return document.getElementById(id); };

var NORM = {
  IVA_TARIFA: 0.15,
  IVA_DESDE: '2024-04-01',
  BANCARIZACION_UMBRAL: 500,
  OBLIG_CONT: { ingresos: 300000, gastos: 240000, capital: 180000 },
  RIMPE_NP: 20000,
  RIMPE_EMP: 300000,
  RET_IR: {
    bienes_muebles: 2, servicios_mano_obra: 3, publicidad: 3, residual: 3,
    profesionales_sociedad: 5, profesionales_pn: 10, arrendamiento_pn: 10,
    transporte: 1, primarios: 1.75, default: 3
  },
  RET_IVA: { bienes: 30, servicios: 70, profesionales: 100, publico: 100 }
};
J.NORM = NORM;
J.version = '6.45';

/* ---- 5. VALIDACIÓN CÉDULA / RUC OFICIAL SRI ---- */
J.validarCedula = function(ced){
  ced = String(ced||'').replace(/\D/g,'');
  if(ced.length !== 10) return {ok:false, msg:'Cédula debe tener 10 dígitos'};
  var prov = +ced.substring(0,2);
  if(prov < 1 || prov > 24) return {ok:false, msg:'Código de provincia inválido (01-24)'};
  if(+ced[2] >= 6) return {ok:false, msg:'Tercer dígito inválido para cédula (0-5)'};
  var suma = 0;
  for(var i = 0; i < 9; i++){
    var v = +ced[i] * (i % 2 === 0 ? 2 : 1);
    if(v > 9) v -= 9;
    suma += v;
  }
  var digito = (10 - (suma % 10)) % 10;
  if(digito !== +ced[9]) return {ok:false, msg:'Dígito verificador incorrecto'};
  return {ok:true, msg:'Cédula válida'};
};
J.validarRuc = function(ruc){
  ruc = String(ruc||'').replace(/\D/g,'');
  if(ruc.length !== 13) return {ok:false, msg:'RUC debe tener 13 dígitos'};
  var tipo = +ruc[2];
  var base10 = ruc.substring(0,10);
  if(tipo >= 0 && tipo <= 5){
    var c = J.validarCedula(base10);
    if(!c.ok) return {ok:false, msg:'RUC persona natural: '+c.msg};
    return {ok:true, msg:'RUC persona natural válido', tipo:'PN'};
  }
  if(tipo === 9){
    var coef = [4,3,2,7,6,5,4,3,2];
    var suma = 0;
    for(var i = 0; i < 9; i++) suma += +ruc[i] * coef[i];
    var res = suma % 11;
    var digito = res === 0 ? 0 : 11 - res;
    if(digito === 10 || digito !== +ruc[9]) return {ok:false, msg:'Dígito verificador incorrecto (sociedad privada)'};
    return {ok:true, msg:'RUC sociedad privada válido', tipo:'SOC_PRIV'};
  }
  if(tipo === 6){
    var coef6 = [3,2,7,6,5,4,3,2];
    var suma6 = 0;
    for(var j = 0; j < 8; j++) suma6 += +ruc[j] * coef6[j];
    var res6 = suma6 % 11;
    var digito6 = res6 === 0 ? 0 : 11 - res6;
    if(digito6 === 10 || digito6 !== +ruc[8]) return {ok:false, msg:'Dígito verificador incorrecto (entidad pública)'};
    return {ok:true, msg:'RUC entidad pública válido', tipo:'PUBLICO'};
  }
  return {ok:false, msg:'Tipo de RUC no reconocido (3er dígito: '+tipo+')'};
};
J.validarIdentificacion = function(tipo, num){
  num = String(num||'').trim();
  if(!num) return {ok:false, msg:'Ingrese identificación'};
  var t = (tipo||'').toUpperCase();
  if(t.indexOf('CED') >= 0 || t === 'CÉDULA') return J.validarCedula(num);
  if(t.indexOf('RUC') >= 0) return J.validarRuc(num);
  if(t.indexOf('PAS') >= 0) return num.length >= 5 ? {ok:true, msg:'Pasaporte aceptado'} : {ok:false, msg:'Pasaporte demasiado corto'};
  var dig = num.replace(/\D/g,'');
  if(dig.length === 10) return J.validarCedula(dig);
  if(dig.length === 13) return J.validarRuc(dig);
  return {ok:false, msg:'Formato no reconocido'};
};
window.vId = function(t, n){
  var r = J.validarIdentificacion(t, n);
  return r.ok ? null : r.msg;
};
window.valCedRuc = function(){
  var err = $('cIdErr');
  if(!err) return;
  var r = J.validarIdentificacion($('cTipo') && $('cTipo').value, $('cIdent') && $('cIdent').value);
  err.textContent = r.ok ? (r.msg ? '✓ '+r.msg : '') : r.msg;
  err.className = r.ok ? 'text-emerald-600 text-xs' : 'text-red-500 text-xs';
};
window.valVIdent = function(){
  var err = $('vIdErr');
  var tipo = ($('vTipoId') && $('vTipoId').value) || 'CEDULA';
  var ident = (($('vIdent') && $('vIdent').value) || '').trim();
  // Consumidor final: siempre válido (13 nueves)
  if(tipo === 'CONSUMIDOR_FINAL' || ident === '9999999999999'){
    if(err) err.textContent = '';
    return true;
  }
  if(!err){
    // sin UI: validar igual
    if(typeof J !== 'undefined' && J.validarIdentificacion){
      var r0 = J.validarIdentificacion(tipo, ident);
      return !!(r0 && r0.ok);
    }
    return true;
  }
  if(typeof J !== 'undefined' && J.validarIdentificacion){
    var r = J.validarIdentificacion(tipo, ident);
    err.textContent = r.ok ? '' : (r.msg || 'Identificación inválida');
    return !!r.ok;
  }
  // fallback cédula/RUC básico
  if(tipo === 'CEDULA' || tipo === 'Cédula'){
    var ok = /^\d{10}$/.test(ident);
    err.textContent = ok ? '' : 'Cédula: 10 dígitos';
    return ok;
  }
  if(tipo === 'RUC'){
    var ok2 = /^\d{13}$/.test(ident);
    err.textContent = ok2 ? '' : 'RUC: 13 dígitos';
    return ok2;
  }
  err.textContent = '';
  return true;
};

/* ---- BANCARIZACIÓN ---- */
window.esBancarizable = function(totalConIva){ return (+totalConIva || 0) > NORM.BANCARIZACION_UMBRAL; };
window.checkBancAuto = function(montoId, alertId, pagoId){
  var monto = +(document.getElementById(montoId) && document.getElementById(montoId).value || 0);
  var alertEl = document.getElementById(alertId);
  var pagoEl = document.getElementById(pagoId);
  if(!alertEl) return;
  if(esBancarizable(monto)){
    alertEl.classList.add('show');
    alertEl.innerHTML = '<i class="fas fa-university"></i> <b>Bancarización obligatoria (2026):</b> Total > US$'+NORM.BANCARIZACION_UMBRAL+
      '. Para que el gasto sea <b>deducible</b> y genere <b>crédito IVA</b> debe pagarse por transferencia, tarjeta u otro medio del sistema financiero.';
    if(pagoEl && (pagoEl.value||'').toLowerCase().indexOf('efectivo')>=0){
      alertEl.innerHTML += ' <span class="text-red-700 font-bold">⚠ Pago en efectivo → NO DEDUCIBLE.</span>';
    }
  } else {
    alertEl.classList.remove('show');
  }
};
var _checkBanc = window.checkBanc;
window.checkBanc = function(montoId, alertId){
  checkBancAuto(montoId, alertId, montoId==='gBase'?'gPago':'vPago');
  if(typeof _checkBanc === 'function') try{ _checkBanc(montoId, alertId); }catch(e){}
};

window.sugerirRetRenta = function(tipoGasto, provIdent){
  var id = String(provIdent||'').replace(/\D/g,'');
  var esSociedad = id.length===13 && +id[2] >= 6;
  var t = (tipoGasto||'').toLowerCase();
  if(/profesional|honorario|consulta|asesor/.test(t)) return esSociedad ? NORM.RET_IR.profesionales_sociedad : NORM.RET_IR.profesionales_pn;
  if(/mano de obra|construc|limpieza|manten/.test(t)) return NORM.RET_IR.servicios_mano_obra;
  if(/publicidad|comunicac/.test(t)) return NORM.RET_IR.publicidad;
  if(/transporte|taxi|flete/.test(t)) return NORM.RET_IR.transporte;
  if(/arrend|alquiler|inmueble/.test(t)) return esSociedad ? 2 : NORM.RET_IR.arrendamiento_pn;
  if(/bien|mercader|producto|inventario|activo/.test(t)) return NORM.RET_IR.bienes_muebles;
  return NORM.RET_IR.default;
};

window.validarObligadoContabilidad = function(cli){
  if(!cli) return { obligado: false, motivos: [] };
  var motivos = [];
  var id = String(cli.ident||'').replace(/\D/g,'');
  if(id.length===13 && +id[2]>=6){ motivos.push('Sociedad (siempre obligada)'); return { obligado: true, motivos: motivos, regimenSugerido: 'Régimen General', declaraIva: true, ivaFrecuencia: 'mensual' }; }
  if(cli.obligCont || cli.cObligCont) motivos.push('Marcado manualmente como obligado');
  var ing = +(cli.ingAnt || cli.ingProy || 0);
  if(ing > NORM.OBLIG_CONT.ingresos) motivos.push('Ingresos brutos > US$'+NORM.OBLIG_CONT.ingresos.toLocaleString());
  var regimen = cli.regimen || '';
  if(ing > 0 && ing <= NORM.RIMPE_NP) regimen = regimen || 'RIMPE Negocio Popular';
  else if(ing > NORM.RIMPE_NP && ing <= NORM.RIMPE_EMP) regimen = regimen || 'RIMPE Emprendedor';
  else if(ing > NORM.RIMPE_EMP) regimen = regimen || 'Régimen General';
  return {
    obligado: motivos.length > 0 || /general|sociedad/i.test(regimen),
    motivos: motivos,
    regimenSugerido: regimen,
    declaraIva: !/negocio popular/i.test(regimen),
    ivaFrecuencia: /rimpe emprendedor/i.test(regimen) ? 'semestral' : 'mensual'
  };
};

window.generarObligacionesMesAuto = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  var mes = +(document.getElementById('calMes') && document.getElementById('calMes').value) || (new Date().getMonth()+1);
  var anio = +(document.getElementById('calAnio') && document.getElementById('calAnio').value) || new Date().getFullYear();
  if(!activeCli.contData.obligaciones) activeCli.contData.obligaciones = [];
  var dia = typeof diaVencIvaPorRuc === 'function' ? diaVencIvaPorRuc(activeCli.ident) : 28;
  var mLim = mes + 1, aLim = anio;
  if(mLim > 12){ mLim = 1; aLim++; }
  var fechaLim = aLim + '-' + String(mLim).padStart(2,'0') + '-' + String(Math.min(dia, 28)).padStart(2,'0');
  var val = validarObligadoContabilidad(activeCli);
  var items = [];
  if(val.declaraIva){
    if(val.ivaFrecuencia === 'semestral'){
      if(mes === 7 || mes === 1){
        items.push({ titulo: 'Declaración IVA semestral (F104A) RIMPE Emprendedor', tipo: 'Tributario SRI', fecha: fechaLim, prioridad: 'Alta',
          detalle: 'Período ' + (mes===7?'ene-jun':'jul-dic') + ' · ' + (val.regimenSugerido||'') });
      }
    } else {
      items.push({ titulo: 'Declaración IVA mensual (F104)', tipo: 'Tributario SRI', fecha: fechaLim, prioridad: 'Alta',
        detalle: 'Período ' + anio + '-' + String(mes).padStart(2,'0') + ' · Plazo día ' + dia });
    }
  }
  if(activeCli.agenteRet || activeCli.cAgenteRet){
    items.push({ titulo: 'Declaración retenciones (F103)', tipo: 'Tributario SRI', fecha: fechaLim, prioridad: 'Alta', detalle: 'Retenciones del período' });
  }
  items.push({ titulo: 'Planilla IESS / aportes', tipo: 'IESS', fecha: aLim + '-' + String(mLim).padStart(2,'0') + '-15', prioridad: 'Alta', detalle: 'Aportes del mes anterior' });
  if(val.obligado && /sociedad/i.test((val.motivos||[]).join(' '))){
    if(mes === 4 || mes === 5){
      items.push({ titulo: 'Estados financieros Super. Compañías', tipo: 'Formalización', fecha: aLim + '-05-31', prioridad: 'Media', detalle: 'Balance y resultados' });
    }
  }
  if(mes === 3 || mes === 4){
    items.push({ titulo: 'Declaración Impuesto a la Renta (F101/F102)', tipo: 'Tributario SRI', fecha: fechaLim, prioridad: 'Alta', detalle: 'Ejercicio ' + (anio-1) });
  }
  var added = 0;
  items.forEach(function(it){
    var exists = (activeCli.contData.obligaciones||[]).some(function(o){ return o.titulo === it.titulo && o.fecha === it.fecha; });
    if(!exists){
      it.id = typeof nId === 'function' ? nId(activeCli.contData.obligaciones) : Date.now() + Math.random();
      it.estado = 'PENDIENTE';
      activeCli.contData.obligaciones.push(it);
      added++;
    }
  });
  if(typeof sv === 'function') sv();
  if(typeof rCalendario === 'function') rCalendario();
  toast(added ? ('Generadas ' + added + ' obligaciones · ' + (val.regimenSugerido||'General')) : 'Sin nuevas obligaciones');
  if(typeof bit === 'function') bit('Generó obligaciones auto', added + '');
};
window.generarObligacionesMes = function(){ generarObligacionesMesAuto(); };

var _svCompra = window.svCompra;
window.svCompra = function(){
  var total = (+(document.getElementById('gBase') && document.getElementById('gBase').value || 0) * 1.15) + (+(document.getElementById('gBase0') && document.getElementById('gBase0').value || 0));
  var pago = (document.getElementById('gPago') && document.getElementById('gPago').value || '').toLowerCase();
  if(esBancarizable(total) && pago.indexOf('efectivo')>=0){
    if(!confirm('Total > US$'+NORM.BANCARIZACION_UMBRAL+' y pago en efectivo.\nNormativa 2026: NO deducible ni crédito IVA.\n¿Continuar?')) return;
  }
  var retPct = document.getElementById('gRetRentaPct');
  if(retPct && +retPct.value === 0 && (activeCli && (activeCli.agenteRet || activeCli.cAgenteRet))){
    var sug = sugerirRetRenta(document.getElementById('gTipoGasto') && document.getElementById('gTipoGasto').value, document.getElementById('gProvIdent') && document.getElementById('gProvIdent').value);
    if(sug > 0 && confirm('¿Aplicar retención IR sugerida del '+sug+'% (normativa 2026)?')){
      retPct.value = String(sug);
      if(typeof calcRetCompra === 'function') calcRetCompra();
    }
  }
  if(typeof _svCompra === 'function') return _svCompra.apply(this, arguments);
};

window.mostrarBannerNormativo = function(){
  if(!activeCli) return;
  var val = validarObligadoContabilidad(activeCli);
  var box = document.getElementById('cliNormBanner');
  if(!box){
    var sec = document.getElementById('sec-cDash');
    if(!sec) return;
    box = document.createElement('div');
    box.id = 'cliNormBanner';
    sec.insertBefore(box, sec.querySelector('.grid') || sec.firstChild);
  }
  var color = val.obligado ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900';
  box.className = 'mb-3 p-3 rounded-xl border text-xs leading-relaxed ' + color;
  box.innerHTML = '<b><i class="fas fa-scale-balanced"></i> Perfil normativo 2026</b> — <b>' + (val.regimenSugerido || activeCli.regimen || '—') + '</b>' +
    (val.obligado ? ' · <span class="font-bold">Obligado a llevar contabilidad</span>' : ' · No obligado a contabilidad formal') +
    ' · IVA: ' + (val.declaraIva ? (val.ivaFrecuencia === 'semestral' ? 'semestral (RIMPE Emp.)' : 'mensual') : 'no declara (Negocio Popular)') +
    (val.motivos.length ? '<br><span class="text-[10px]">Motivos: ' + val.motivos.join('; ') + '</span>' : '') +
    '<br><span class="text-[10px]">Bancarización >US$500 · Retenciones IR desde mar-2026 (NAC-DGERCGC26-00000009) · FE tiempo real desde ene-2026 · F104+pago desde jun-2026</span>';
};

var _entrar = window.entrarCliente;
window.entrarCliente = function(){
  var r = typeof _entrar === 'function' ? _entrar.apply(this, arguments) : undefined;
  setTimeout(function(){ try{ mostrarBannerNormativo(); }catch(e){} }, 200);
  return r;
};

/* ---- 2. AUTO-CLASIFICACIÓN POR RECEPTOR ---- */
J.clasificarPorReceptor = function(idReceptor, cliIdent){
  var rucCli = String(cliIdent || (activeCli && activeCli.ident) || '').replace(/\D/g,'');
  var id = String(idReceptor || '').replace(/\D/g,'');
  if(!id) return {cl:'REVISAR', why:'Sin identificación del receptor en el XML', auto:true};
  if(/^9{10,13}$/.test(id)) return {cl:'REVISAR', why:'Consumidor final: no sustenta costos ni crédito tributario', auto:true};
  if(id.length === 13 && id === rucCli) return {cl:'NEGOCIO', why:'Receptor = RUC del contribuyente', auto:true};
  var esPN = rucCli.length >= 10 && +rucCli[2] < 6;
  var cedCli = esPN ? rucCli.slice(0,10) : '';
  if(id.length === 10 && cedCli && id === cedCli) return {cl:'PERSONAL', why:'Receptor = cédula del contribuyente (gasto personal)', auto:true};
  if(id.length === 10 && rucCli.indexOf(id) === 0) return {cl:'PERSONAL', why:'Cédula del receptor coincide con base del RUC cliente', auto:true};
  return {cl:'REVISAR', why:'Receptor '+id+' no coincide con RUC/cédula del cliente ('+rucCli+')', auto:true};
};
window.clasificarReceptor = function(idRec){
  return J.clasificarPorReceptor(idRec, activeCli && activeCli.ident);
};

var _parseXml = window.parseFacturaXmlSRI;
window.parseFacturaXmlSRI = function(xmlStr){
  var rec;
  if(typeof _parseXml === 'function'){
    try { rec = _parseXml(xmlStr); } catch(e){ console.warn(e); }
  }
  if(!rec) rec = { origen:'XML_SRI', lineas:[], base:0, base0:0, iva:0, total:0 };
  try {
    var xmlWork = xmlStr;
    var cdata = xmlStr.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
    if(cdata) xmlWork = cdata[1];
    var doc = new DOMParser().parseFromString(xmlWork, 'text/xml');
    var tags = ['identificacionComprador','identificacionCompradore','idComprador','identificacionReceptor','rucComprador'];
    for(var ti = 0; ti < tags.length; ti++){
      var el = doc.getElementsByTagName(tags[ti])[0];
      if(el && el.textContent && el.textContent.trim()){
        rec.idReceptor = el.textContent.trim().replace(/\D/g,'');
        break;
      }
    }
    if(!rec.idReceptor){
      var infoF = doc.getElementsByTagName('infoFactura')[0];
      if(infoF){
        for(var tj = 0; tj < tags.length; tj++){
          var el2 = infoF.getElementsByTagName(tags[tj])[0];
          if(el2 && el2.textContent){ rec.idReceptor = el2.textContent.trim().replace(/\D/g,''); break; }
        }
      }
    }
  } catch(e){}
  return rec;
};

var _regComp = window.registrarCompraImportada;
window.registrarCompraImportada = function(rec, opts){
  if(!activeCli) return {ok:false, msg:'Sin cliente'};
  try { if(typeof ensure==='function') ensure(activeCli); } catch(e){}
  var cr = J.clasificarPorReceptor(rec.idReceptor, activeCli.ident);
  rec._clasifAuto = cr;
  var result = typeof _regComp === 'function' ? _regComp.call(this, rec, opts) : {ok:false, msg:'Sin registrador'};
  try {
    var compras = activeCli.contData.compras || [];
    var g = compras.find(function(c){
      return (rec.claveAcceso && c.claveAcceso === rec.claveAcceso) ||
        (c.num === rec.num && c.provIdent === rec.provIdent && c.fecha === rec.fecha);
    });
    if(g){
      g.clasificacion = cr.cl;
      g.motivoRev = cr.why || '';
      g.gastoPersonal = (cr.cl === 'PERSONAL');
      g.idReceptor = rec.idReceptor || g.idReceptor;
      if(cr.cl === 'PERSONAL' || cr.cl === 'REVISAR'){
        if(cr.cl === 'PERSONAL') g.tipoGasto = 'Gasto Personal SRI';
        if(g.asientoId){
          if(typeof quitarAsientoCompra === 'function') quitarAsientoCompra(g);
          else {
            activeCli.contData.asientos = (activeCli.contData.asientos||[]).filter(function(a){ return a.id !== g.asientoId; });
            g.asientoId = null;
          }
        }
      } else if(cr.cl === 'NEGOCIO' && !g.asientoId && typeof contabilizarCompra === 'function'){
        contabilizarCompra(g);
      }
      if(window._impS) window._impS[cr.cl] = (window._impS[cr.cl]||0) + 1;
    }
  } catch(e){ console.warn('Post-clasif', e); }
  return result;
};

/* ---- 1. MOTOR F104 SRI 2026 ---- */
J.f104Calc = function(per){
  if(!activeCli) return {};
  var d = activeCli.contData;
  var H = d.f104H || {};
  var M = Object.assign({}, (d.f104M || {})[per] || {});
  var prevPer = (function(){
    var p = per.split('-').map(Number);
    return p[1] === 1 ? (p[0]-1)+'-12' : p[0]+'-'+String(p[1]-1).padStart(2,'0');
  })();
  var P = H[prevPer] || {};
  var C = {};
  var en = function(f){ return String(f||'').startsWith(per); };
  var g = function(k){ return C[k] || 0; };
  var S = function(k, v){ C[k] = _r(M[k] != null && M[k] !== '' ? +M[k] : v); };

  var v15=0, v0=0, vi=0, nV=0, nA=0;
  (d.ventas||[]).forEach(function(v){
    if(!en(v.fecha)) return;
    if(v.estado === 'ANULADA'){ nA++; return; }
    nV++; v15 += +v.base || 0; v0 += +v.base0 || 0; vi += +v.iva || 0;
  });
  S(401, v15); S(411, v15); S(421, vi); S(423, 0); S(424, 0);
  C['V0'] = _r(v0);
  S(409, g(401)+C['V0']); S(419, g(411)+C['V0']); S(429, g(421)+g(423)-g(424));
  S(431,0); S(441,0); S(443,0); S(453,0); S(434,0); S(444,0); S(454,0);
  S(482, g(429)); S(483, 0); S(486, 0); S(484, g(482)-g(486)); S(499, g(483)+g(484));
  S(111, nV); S(113, nA);

  var c15=0, c0=0, ci=0, nC=0;
  (d.compras||[]).forEach(function(x){
    if(!en(x.fecha)) return;
    var cl = typeof clasifDe==='function' ? clasifDe(x) : (x.clasificacion||'NEGOCIO');
    if(cl !== 'NEGOCIO') return;
    nC++; c15 += +x.base || 0; c0 += +x.base0 || 0; ci += +x.iva || 0;
  });
  S(500, c15); S(510, c15); S(520, ci);
  S(502,0); S(512,0); S(522,0); S(526,0); S(527,0); S(506,0); S(516,0);
  S(507, c0); S(517, c0); S(508,0); S(518,0);
  S(509, g(500)+g(502)+g(507)+g(508)+g(506));
  S(519, g(510)+g(512)+g(517)+g(518)+g(516));
  S(529, g(520)+g(522)+g(526)-g(527));
  S(531,0); S(541,0); S(532,0); S(542,0); S(535,0); S(545,0); S(555,0);
  var fac = g(419) > 0 ? Math.min(1, g(411)/g(419)) : 1;
  C[563] = M[563] != null && M[563] !== '' ? +M[563] : Math.round(fac * 1e4) / 1e4;
  var baseCred = g(520)+g(526)-g(527);
  S(564, baseCred * C[563]); S(565, baseCred - g(564));
  S(115, nC); S(117,0); S(119,0);

  var rIva = 0;
  (d.retenciones||[]).forEach(function(r){
    if(en(r.fecha) && /recibida/i.test(String(r.tipo||''))) rIva += +r.retIva || 0;
  });
  S(601, Math.max(g(499) - g(564), 0));
  S(602, Math.max(g(564) - g(499), 0));
  S(603, 0); S(604, 0);
  S(605, P.c615 || 0); S(606, P.c617 || 0); S(607, P.c618 || 0); S(608, P.c619 || 0);
  S(609, rIva); S(622, 0);
  [610,611,612,613,614,625].forEach(function(k){ S(k, 0); });
  var sub = _r(g(601)-g(602)-g(603)-g(604)-g(605)-g(606)-g(607)-g(608)-g(609)+g(610)+g(611)+g(612)+g(613)+g(614));
  C[620] = Math.max(sub, 0);
  var use = Math.max(g(601)-g(603)-g(604), 0);
  var rem = {};
  [605,606,607,608,609].forEach(function(k){
    var t = Math.min(use, g(k));
    rem[k] = _r(g(k) - t);
    use = _r(use - t);
  });
  S(615, g(602) + rem[605]); S(617, rem[606] + rem[609]); S(618, rem[607]); S(619, rem[608]);
  S(699, g(620)); S(801, 0); S(859, g(699)+g(801)); S(898, 0); S(902, g(859)-g(898));
  C._M = M;
  C._meta = { nV:nV, nA:nA, nC:nC, per:per, fac:C[563], rIva:rIva };
  return C;
};
window.f104Calc = J.f104Calc;

var F104_ROWS = [
  ['h','VENTAS LOCALES'],
  ['t','Ventas gravadas tarifa diferente de cero (excluye AF)',401,411,421],
  ['t','Ventas gravadas tarifa 0%',null,'V0',null],
  ['t','IVA diferencia ventas/NC distinta tarifa (a pagar)',null,null,423],
  ['t','IVA diferencia ventas/NC distinta tarifa (a favor)',null,null,424],
  ['T','TOTAL VENTAS Y OTRAS OPERACIONES',409,419,429],
  ['t','Transferencias no objeto / exentas de IVA',431,441,null],
  ['t','Ingresos por reembolso como intermediario',434,444,454],
  ['h','LIQUIDACIÓN DEL IVA EN EL MES'],
  ['s','Total impuesto generado',null,null,482],
  ['s','Impuesto ventas netas liquidar meses anteriores',null,null,483],
  ['s','Mes a pagar IVA por ventas a crédito',null,null,486],
  ['s','Impuesto a liquidar en este mes',null,null,484],
  ['T','TOTAL IMPUESTO A LIQUIDAR EN ESTE MES',null,null,499],
  ['s','Comprobantes de venta emitidos',null,null,111],
  ['s','Comprobantes de venta anulados',null,null,113],
  ['h','COMPRAS / ADQUISICIONES'],
  ['t','Adquisiciones gravadas tarifa ≠0 (con derecho a crédito)',500,510,520],
  ['t','Otras adquisiciones gravadas sin derecho a crédito',502,512,522],
  ['t','IVA diferencia adquisiciones/NC (ajuste +)',null,null,526],
  ['s','IVA diferencia adquisiciones/NC (ajuste −)',null,null,527],
  ['t','Importaciones de bienes gravados tarifa 0%',506,516,null],
  ['t','Adquisiciones gravadas tarifa 0%',507,517,null],
  ['t','Adquisiciones a RISE / Negocios Populares',508,518,null],
  ['T','TOTAL ADQUISICIONES Y PAGOS',509,519,529],
  ['t','Adquisiciones no objeto de IVA',531,541,null],
  ['t','Adquisiciones exentas de IVA',532,542,null],
  ['s','Factor de proporcionalidad (563)',null,null,563],
  ['s','Crédito tributario aplicable (564)',null,null,564],
  ['s','IVA no considerado como crédito (565)',null,null,565],
  ['s','Comprobantes recibidos por adquisiciones',null,null,115],
  ['h','RESUMEN IMPOSITIVO'],
  ['s','Impuesto causado (601)',null,null,601],
  ['s','Crédito tributario aplicable (602)',null,null,602],
  ['s','(−) Compensación medio electrónico / adultos mayores (603)',null,null,603],
  ['s','Saldo crédito mes anterior · adquisiciones (605)',null,null,605],
  ['s','Saldo crédito mes anterior · retenciones (606)',null,null,606],
  ['s','Saldo crédito mes anterior · compensación (607)',null,null,607],
  ['s','Saldo crédito mes anterior · zonas afectadas (608)',null,null,608],
  ['s','(−) Retenciones IVA que le efectuaron (609)',null,null,609],
  ['s','(+) Ajustes 610-614',null,null,610],
  ['s','Saldo crédito próximo mes · adquisiciones (615)',null,null,615],
  ['s','Saldo crédito próximo mes · retenciones (617)',null,null,617],
  ['T','SUBTOTAL A PAGAR (620)',null,null,620],
  ['T','TOTAL IMPUESTO A PAGAR (699)',null,null,699],
  ['T','TOTAL CONSOLIDADO (859)',null,null,859],
  ['s','Imputación al pago (898)',null,null,898],
  ['T','TOTAL IMPUESTO A PAGAR (902)',null,null,902]
];
var F104_MAN = [423,424,434,444,454,431,441,443,453,483,486,502,512,522,526,527,506,516,508,518,531,541,532,542,535,545,555,563,603,604,605,606,607,608,610,611,612,613,614,622,625,117,119,898];

window.rF104Full = function(){
  if(!activeCli || !$('sec-cIva')) return;
  var box = $('f104Full');
  if(!box){
    box = document.createElement('div');
    box.id = 'f104Full';
    box.className = 'panel mt-4';
    $('sec-cIva').appendChild(box);
  }
  var per = ($('f104Per')||{}).value || (($('ivaAnio')&&$('ivaMes')) ? $('ivaAnio').value+'-'+String($('ivaMes').value).padStart(2,'0') : new Date(Date.now()-32*864e5).toISOString().slice(0,7));
  var C = J.f104Calc(per);
  var fmt = function(k){
    if(k == null) return '';
    if(typeof C[k] !== 'number') return '';
    if(k === 563) return C[k].toFixed(4);
    if(k >= 111 && k <= 119) return String(C[k]);
    return C[k].toFixed(2);
  };
  var cell = function(k){
    if(k == null) return '<td></td><td></td>';
    var man = F104_MAN.indexOf(k) >= 0;
    return '<td class="font-mono text-[10px] text-slate-400">'+(String(k).indexOf('V')===0?'*':k)+'</td>'+
      '<td class="text-right">'+(man
        ? '<input class="inp text-right" style="width:110px" value="'+(C._M[k]!=null?C._M[k]:'')+'" placeholder="'+fmt(k)+'" onchange="f104Set(\''+per+'\','+(typeof k==='string'?"'"+k+"'":k)+',this.value)">'
        : fmt(k))+'</td>';
  };
  box.innerHTML = '<h3 class="font-bold text-navy-900 mb-2"><i class="fas fa-file-invoice-dollar text-gold-500 mr-1"></i> Formulario 104 · Casilleros SRI 2026</h3>'+
    '<div class="flex flex-wrap gap-2 items-end mb-3">'+
    '<div><label class="lbl">Período fiscal</label><input id="f104Per" type="month" class="inp" value="'+per+'" onchange="rF104Full()"></div>'+
    '<button class="btn btn-o btn-sm" onclick="typeof f104Depurar===\'function\'&&f104Depurar()"><i class="fas fa-broom"></i> Depurar</button>'+
    '<button class="btn btn-o btn-sm" onclick="typeof f104Guardar===\'function\'&&f104Guardar()"><i class="fas fa-save"></i> Guardar saldos 615-619</button>'+
    '<button class="btn btn-n btn-sm" onclick="rF104Full()"><i class="fas fa-sync"></i> Recalcular</button></div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-xs">'+
    '<div class="card-s"><div class="num text-base">'+fmt(601)+'</div><div class="lbl">Impuesto causado</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fmt(602)+'</div><div class="lbl">Crédito tributario</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fmt(609)+'</div><div class="lbl">Ret. IVA recibidas</div></div>'+
    '<div class="card-s" style="border-top-color:#dc2626"><div class="num text-base">'+fmt(902)+'</div><div class="lbl">TOTAL A PAGAR</div></div></div>'+
    '<div style="overflow-x:auto"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th>Cas.</th><th class="text-right">Bruto</th><th>Cas.</th><th class="text-right">Neto</th><th>Cas.</th><th class="text-right">Impuesto</th></tr></thead><tbody>'+
    F104_ROWS.map(function(r){
      return r[0]==='h'
        ? '<tr><td colspan="7" class="font-bold text-white" style="background:#0c1e33">'+r[1]+'</td></tr>'
        : '<tr class="'+(r[0]==='T'?'bg-amber-50 font-bold':'')+'"><td>'+r[1]+'</td>'+cell(r[2])+cell(r[3])+cell(r[4])+'</tr>';
    }).join('')+
    '</tbody></table></div>'+
    '<p class="text-[10px] text-slate-500 mt-2">Casilleros editables = datos no inferibles. Desde jun-2026 F104 solo se considera presentada con pago total (NAC-DGERCGC26-00000016).</p>'+
    '<h4 class="font-bold text-sm mt-3">Conciliar con precarga SRI</h4>'+
    '<textarea id="f104Sri" class="inp w-full" rows="4" placeholder="401=4287.82&#10;421=643.17&#10;500=13991.73&#10;902=0"></textarea>'+
    '<button class="btn btn-o btn-sm mt-1" onclick="typeof f104Comparar===\'function\'&&f104Comparar()">Comparar</button><div id="f104Cmp" class="mt-2"></div>';
};

/* ---- 3. ATS COMPLETO ---- */
window.exportarATS = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  var desde = prompt('ATS desde (YYYY-MM-DD):', new Date().toISOString().slice(0,8)+'01');
  if(!desde) return;
  var hasta = prompt('ATS hasta (YYYY-MM-DD):', new Date().toISOString().slice(0,10));
  if(!hasta) return;
  var en = function(f){ return f && f >= desde && f <= hasta; };
  var esc = function(s){ return String(s||'').replace(/\|/g,'/').replace(/[\n\r]/g,' ').trim(); };
  var d = activeCli.contData;
  var V = (d.ventas||[]).filter(function(v){ return en(v.fecha) && v.estado !== 'ANULADA'; });
  var ventas = V.filter(function(v){ return !v.esNotaCredito && v.codDoc !== '04'; });
  var ncs = V.filter(function(v){ return v.esNotaCredito || v.codDoc === '04'; });
  var C = (d.compras||[]).filter(function(g){ return en(g.fecha) && (typeof clasifDe==='function'?clasifDe(g):g.clasificacion) === 'NEGOCIO'; });
  var R = (d.retenciones||[]).filter(function(r){ return en(r.fecha); });
  var anio = desde.slice(0,4), mes = desde.slice(5,7);
  var lines = [];
  lines.push(['ATS','1.0',esc(activeCli.ident),esc(activeCli.nombre),anio,mes,desde,hasta].join('|'));
  lines.push(['ID_INFORMANTE',esc(activeCli.ident),esc(activeCli.nombre),(activeCli.tipo||'RUC'),esc(activeCli.dir||''),esc(activeCli.tel||'')].join('|'));
  lines.push('--- VENTAS ---');
  lines.push(['TIPO','FECHA','TIPO_ID','IDENTIFICACION','RAZON_SOCIAL','TIPO_COMP','SERIE','SECUECIAL','CLAVE_ACCESO','BASE_15','BASE_0','BASE_NOOBJ','BASE_EXENTA','MONTO_IVA','MONTO_ICE','TOTAL','FORMA_PAGO'].join('|'));
  ventas.forEach(function(v){
    var tipoId = (v.tipoId||'').indexOf('RUC')>=0 || String(v.ident||'').length===13 ? '04' : ((v.tipoId||'').indexOf('CONS')>=0 ? '07' : '05');
    lines.push(['VTA',v.fecha,tipoId,esc(v.ident),esc(v.cliente),'18',
      esc((v.num||'').split('-').slice(0,2).join('')),esc((v.num||'').split('-').pop()),
      esc(v.claveAcceso||v.nroAuth||''),
      (+v.base||0).toFixed(2),(+v.base0||0).toFixed(2),'0.00','0.00',
      (+v.iva||0).toFixed(2),'0.00',(+v.total||0).toFixed(2),esc(v.pago||'01')].join('|'));
  });
  ncs.forEach(function(v){
    lines.push(['NC',v.fecha,'04',esc(v.ident),esc(v.cliente),'04',
      esc((v.num||'').split('-').slice(0,2).join('')),esc((v.num||'').split('-').pop()),
      esc(v.claveAcceso||''),
      Math.abs(+v.base||0).toFixed(2),Math.abs(+v.base0||0).toFixed(2),'0.00','0.00',
      Math.abs(+v.iva||0).toFixed(2),'0.00',Math.abs(+v.total||0).toFixed(2),''].join('|'));
  });
  lines.push('--- COMPRAS ---');
  lines.push(['TIPO','FECHA','TIPO_ID','IDENTIFICACION','RAZON_SOCIAL','TIPO_COMP','SERIE','SECUECIAL','CLAVE_ACCESO','BASE_15','BASE_0','MONTO_IVA','TOTAL','RET_RENTA','RET_IVA','FORMA_PAGO','CLASIF'].join('|'));
  C.forEach(function(g){
    var tipoId = String(g.provIdent||'').length===13 ? '04' : '05';
    lines.push(['CMP',g.fecha,tipoId,esc(g.provIdent),esc(g.prov),'01',
      esc((g.num||'').split('-').slice(0,2).join('')),esc((g.num||'').split('-').pop()),
      esc(g.claveAcceso||''),
      (+g.base||0).toFixed(2),(+g.base0||0).toFixed(2),(+g.iva||0).toFixed(2),(+g.total||0).toFixed(2),
      (+g.retRenta||0).toFixed(2),(+g.retIva||0).toFixed(2),esc(g.pago||''),'NEGOCIO'].join('|'));
  });
  lines.push('--- RETENCIONES ---');
  lines.push(['TIPO','FECHA','TIPO_ID','IDENTIFICACION','RAZON_SOCIAL','NUM_RET','CLAVE','BASE','RET_IVA','RET_RENTA','TOTAL_RET','DOC_SUSTENTO','TIPO_RET'].join('|'));
  R.forEach(function(r){
    var tipoId = String(r.ident||'').length===13 ? '04' : '05';
    lines.push(['RET',r.fecha,tipoId,esc(r.ident),esc(r.contraparte),
      esc(r.num||r.numComp||''),esc(r.claveAcceso||''),
      (+r.base||0).toFixed(2),(+r.retIva||0).toFixed(2),(+r.retRenta||0).toFixed(2),
      (+r.totalRet||((+r.retIva||0)+(+r.retRenta||0))).toFixed(2),
      esc(r.docSustento||''),/recibida/i.test(r.tipo||'')?'RECIBIDA':'EMITIDA'].join('|'));
  });
  lines.push('--- RESUMEN ---');
  lines.push(['CONCEPTO','CANTIDAD','BASE_15','BASE_0','IVA','TOTAL'].join('|'));
  var sum = function(arr, f){ return arr.reduce(function(s,x){ return s+(+x[f]||0); }, 0); };
  lines.push(['VENTAS',ventas.length,sum(ventas,'base').toFixed(2),sum(ventas,'base0').toFixed(2),sum(ventas,'iva').toFixed(2),sum(ventas,'total').toFixed(2)].join('|'));
  lines.push(['NC',ncs.length,sum(ncs,'base').toFixed(2),sum(ncs,'base0').toFixed(2),sum(ncs,'iva').toFixed(2),sum(ncs,'total').toFixed(2)].join('|'));
  lines.push(['COMPRAS',C.length,sum(C,'base').toFixed(2),sum(C,'base0').toFixed(2),sum(C,'iva').toFixed(2),sum(C,'total').toFixed(2)].join('|'));
  lines.push(['RETENCIONES',R.length,sum(R,'base').toFixed(2),'0.00',sum(R,'retIva').toFixed(2),R.reduce(function(s,r){return s+(+r.totalRet||(+r.retIva||0)+(+r.retRenta||0));},0).toFixed(2)].join('|'));
  lines.push(['GENERADO',new Date().toISOString(),'JAVTEFACONSULTING','v6.48','APOYO_DIMM','Validar en SRI en línea'].join('|'));
  var blob = new Blob([lines.join('\n')], {type:'text/plain;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ATS_'+activeCli.ident+'_'+desde+'_'+hasta+'.txt';
  a.click();
  if(typeof bit==='function') bit('Exportó ATS v6.48', desde+'..'+hasta);
  toast('ATS completo exportado ('+lines.length+' líneas)');
};

/* ---- 4. NAMESPACE ---- */
J.modulos = {
  validacion: 'JAVTEFA.validarCedula / validarRuc / validarIdentificacion',
  clasificacion: 'JAVTEFA.clasificarPorReceptor',
  f104: 'JAVTEFA.f104Calc / rF104Full',
  ats: 'exportarATS',
  normativa: 'NORM + calendario + bancarización'
};
J.help = function(){ console.table(J.modulos); return 'JAVTEFA v'+J.version; };

var _ci2 = window.cargarIva;
window.cargarIva = function(){
  if(typeof _ci2 === 'function') _ci2.apply(this, arguments);
  try { rF104Full(); } catch(e){ console.error(e); }
};

var _navC = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navC === 'function' ? _navC.apply(this, arguments) : undefined;
  if(s === 'cDash') setTimeout(function(){ try{ mostrarBannerNormativo(); }catch(err){} }, 50);
  if(s === 'cCal') setTimeout(function(){ try{ if(typeof mostrarInfoCalSri==='function') mostrarInfoCalSri(); }catch(err){} }, 50);
  if(s === 'cComp'){
    setTimeout(function(){
      var base = document.getElementById('gBase');
      if(base && !base._bancBound){
        base.addEventListener('input', function(){ checkBancAuto('gBase','gBanc','gPago'); });
        base._bancBound = true;
      }
    }, 80);
  }
  return r;
};

console.log('JAVTEFA v6.48 OK — F104 SRI2026 · Auto-clasif · ATS · Validación RUC/cédula · Normativa 2026');
})();
