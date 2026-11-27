/* js/modulos-20-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 19205-19405 ==== */
/* ===== JAVTEFA v6.53 · RETENCIONES: ISD como concepto propio, TXT sin valores, completar valores del RIDE ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function normH(h){return String(h||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function nm(x){if(x==null)return 0;var s=String(x).replace(/[^\d,.\-]/g,'');if(!s)return 0;var lc=s.lastIndexOf(','),ld=s.lastIndexOf('.');
  if(lc>=0&&ld>=0){s=lc>ld?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'')}else if(lc>=0){s=/,\d{1,2}$/.test(s)?s.replace(',','.'):s.replace(/,/g,'')}
  var n=parseFloat(s);return isNaN(n)?0:n}
function fechaISO(s){s=String(s||'').trim();var m;if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/)))return m[1]+'-'+m[2]+'-'+m[3];
  if((m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/)))return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);return ''}
function modal(id,html){var o=$(id);if(o)o.remove();var m=document.createElement('div');m.id=id;
  m.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto';
  m.innerHTML='<div style="background:#fff;border-radius:12px;max-width:820px;width:100%;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.35)">'+html+'</div>';document.body.appendChild(m);return m}

/* ---------- Normalización: ISD separado de Renta + asiento correcto ---------- */
function repostRet(r){
  var d=activeCli.contData;
  d.asientos=(d.asientos||[]).filter(function(a){return a.id!==r.asientoId&&a.ref!=='ret-'+r.id&&a.origen!=='ret-'+r.id});
  var tot=r2((+r.retIva||0)+(+r.retRenta||0)+(+r.retIsd||0));if(tot<=0||typeof postAsiento!=='function')return;
  var L=[],cxc=r2((+r.retIva||0)+(+r.retRenta||0));
  L.push({cuenta:'Retención IVA a Favor',debe:+r.retIva||0,haber:0});
  L.push({cuenta:'Retención Renta a Favor',debe:+r.retRenta||0,haber:0});
  if(+r.retIsd>0)L.push({cuenta:r.isdTrat==='GASTO'?'Gasto ISD':'Crédito Tributario ISD',debe:r.retIsd,haber:0});
  if(cxc>0)L.push({cuenta:'Cuentas por Cobrar',debe:0,haber:cxc});
  if(+r.retIsd>0)L.push({cuenta:'Bancos',debe:0,haber:r.retIsd});
  try{var id=postAsiento(r.fecha,'Retención recibida '+(r.num||r.contraparte||''),L.filter(function(l){return l.debe||l.haber}),'ret-'+r.id);if(id)r.asientoId=id}catch(e){console.warn(e)}
}
function normalizarRet(){
  if(!activeCli||!activeCli.contData)return;var d=activeCli.contData,ch=false;d.retenciones=d.retenciones||[];
  d.retenciones.forEach(function(r){
    if(r._v653)return;
    var isd=+r.retIsd||0;
    if(!isd&&/ISD/i.test(r.impuesto||'')&&!r._isdSep){isd=+r.retRenta||0;r.retRenta=0;if(!r.baseIsd)r.baseIsd=+r.base||0}
    else if(isd>0&&!r._isdSep){r.retRenta=r2(Math.max(0,(+r.retRenta||0)-isd))}
    r.retIsd=r2(isd);r._isdSep=true;
    r.totalRet=r2((+r.retIva||0)+(+r.retRenta||0)+r.retIsd);
    r.pendienteValores=r.totalRet<=0;
    var rec=/recibida/i.test(r.tipo||'');
    if(rec&&(r.retIsd>0||r._rep)){repostRet(r)}
    r._rep=false;r._v653=true;ch=true;
  });
  if(ch){try{sv()}catch(e){}}
}
window._normalizarRet=normalizarRet;

/* ---------- XML: el código 6 de la Tabla 19 es ISD ---------- */
var _prx=window.parseRetencionXmlSRI;
window.parseRetencionXmlSRI=function(text){
  var rec=_prx(text),iva=0,renta=0,isd=0,bI=0,bR=0,bS=0;
  (rec.detalles||[]).forEach(function(x){
    var c=String(x.cod||''),cr=String(x.codRet||'');
    if(c==='6'||/isd/i.test(c+cr)||cr==='4580'){isd+=+x.valor||0;bS+=+x.base||0}
    else if(c==='2'){iva+=+x.valor||0;bI+=+x.base||0}
    else{renta+=+x.valor||0;bR+=+x.base||0}
  });
  if(rec.detalles&&rec.detalles.length){
    rec.retIva=r2(iva);rec.retRenta=r2(renta);rec.retIsd=r2(isd);rec.baseIva=r2(bI);rec.baseRenta=r2(bR);rec.baseIsd=r2(bS);
    rec.totalRet=r2(iva+renta+isd);rec.base=r2(bI||bR||bS||rec.base);
    rec.impuesto=(isd&&!iva&&!renta)?'ISD':(iva&&renta?'AMBOS':(iva?'IVA':(renta?'RENTA':'ISD')));
  }
  rec._isdSep=true;rec._v653=false;rec._rep=true;rec.pendienteValores=false;
  return rec;
};

/* ---------- TXT de retenciones recibidas (formato real del SRI) ---------- */
window.importarTxtRetenciones=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=$('retTxtFile');if(!inp||!inp.files||!inp.files.length){toast('Seleccione TXT/CSV de retenciones',true);return}
  try{ensure(activeCli)}catch(e){}
  var text=await window._leerTxtVarios(inp);
  var lines=text.split(/\r?\n/).map(function(l){return l.trim()}).filter(Boolean);
  if(!lines.length){toast('Archivo vacío',true);return}
  var sep='\t';if((lines[0].match(/\t/g)||[]).length<2){if((lines[0].match(/;/g)||[]).length>=3)sep=';';else if((lines[0].match(/,/g)||[]).length>=3)sep=','}
  var rows=lines.map(function(l){return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')})});
  var H=rows[0].map(normH);
  function ix(fn){for(var i=0;i<H.length;i++){if(fn(H[i]))return i}return -1}
  var C={clave:ix(function(h){return /clave/.test(h)}),serie:ix(function(h){return /^serie/.test(h)}),
    fecha:ix(function(h){return /fecha emision/.test(h)}),rucE:ix(function(h){return /^ruc emisor/.test(h)}),
    raz:ix(function(h){return /razon social emisor/.test(h)}),tipo:ix(function(h){return /^tipo comprobante|^comprobante$/.test(h)}),
    rec:ix(function(h){return /identificacion receptor/.test(h)}),sin:ix(function(h){return /valor sin impuestos/.test(h)}),
    iva:ix(function(h){return h==='iva'}),tot:ix(function(h){return /^importe total/.test(h)}),mod:ix(function(h){return /documento modificado/.test(h)})};
  if(C.fecha<0)C.fecha=ix(function(h){return /^fecha/.test(h)&&!/autoriz/.test(h)});
  var nuevas=0,exist=0,otras=0,pend=0,conVal=0,cli=String(activeCli.ident||'').replace(/\D/g,'').slice(0,10);
  var L=activeCli.contData.retenciones=activeCli.contData.retenciones||[];
  for(var r=1;r<rows.length;r++){
    var p=rows[r];if(!p||p.length<3)continue;
    var tipoTxt=C.tipo>=0?p[C.tipo]:'Retención';
    if(!/retenci/i.test(tipoTxt)){otras++;continue}
    var clave=C.clave>=0?p[C.clave].replace(/\D/g,''):'',num=C.serie>=0?p[C.serie]:'',fecha=fechaISO(C.fecha>=0?p[C.fecha]:'');
    var ex=L.find(function(x){return(clave&&x.claveAcceso===clave)||(num&&x.num===num&&x.fecha===fecha)});
    var tot=C.tot>=0?nm(p[C.tot]):0;
    if(ex){exist++;if(!ex.contraparte&&C.raz>=0)ex.contraparte=p[C.raz];if(!ex.ident&&C.rucE>=0)ex.ident=p[C.rucE];continue}
    var rec={id:typeof nId==='function'?nId(L):Date.now()+r,fecha:fecha||new Date().toISOString().slice(0,10),num:num,claveAcceso:clave,nroAuth:clave,
      contraparte:C.raz>=0?p[C.raz]:'Agente de retención',ident:C.rucE>=0?p[C.rucE]:'',identReceptor:C.rec>=0?p[C.rec]:'',
      tipo:'Retención recibida (sobre venta)',impuesto:'',base:0,retIva:0,retRenta:0,retIsd:0,totalRet:0,
      docSustento:C.mod>=0?p[C.mod]:'',origen:'TXT',pendienteValores:true,_v653:true,_isdSep:true};
    if(tot>0){rec.totalTxt=tot;conVal++}
    L.push(rec);nuevas++;pend++;
  }
  sv();rRet();
  var msg='TXT retenciones: '+nuevas+' nuevas · '+exist+' ya existían · '+otras+' filas que no son retenciones omitidas';
  if(pend)msg+=' · ⚠ '+pend+' SIN VALORES: el TXT del SRI no trae base ni valor retenido. Cargue el XML o use ✎ para completar desde el RIDE.';
  var st=$('retImpStatus');if(st)st.textContent=msg;
  toast(nuevas?('Importadas '+nuevas+' retenciones · '+pend+' requieren completar valores'):'Sin retenciones nuevas',!nuevas&&!exist);
  inp.value='';
};

/* ---------- Tabla de retenciones con ISD, pendientes y edición de valores ---------- */
window.rRet=function(){
  if(typeof ensureRet==='function'&&!ensureRet())return;
  normalizarRet();
  var desde=($('retDesde')||{}).value||'',hasta=($('retHasta')||{}).value||'';
  var list=(activeCli.contData.retenciones||[]).slice().reverse();
  if(desde||hasta)list=list.filter(function(r){return(!desde||r.fecha>=desde)&&(!hasta||r.fecha<=hasta)});
  var tot=list.reduce(function(s,r){return s+(+r.totalRet||0)},0),pend=list.filter(function(r){return r.pendienteValores}).length;
  var rc=$('retCount');if(rc)rc.textContent=list.length+' · Total retenido '+fM(tot)+(pend?' · '+pend+' sin valores':'');
  var tb=$('retTabla');if(!tb)return;
  tb.innerHTML=list.map(function(r){
    var tip=/recibida/i.test(r.tipo||'')?'Recibida':'Emitida';
    var badge=r.pendienteValores?' <span class="badge" style="background:#fee2e2;color:#b91c1c">Sin valores</span>':'';
    return '<tr'+(r.pendienteValores?' style="background:#fffbeb"':'')+'><td class="text-xs whitespace-nowrap">'+(r.fecha||'—')+'</td>'+
      '<td class="text-xs">'+tip+(r.origen==='IMPORT'||r.origen==='XML'||r.origen==='TXT'?' <span class="badge b-i">Imp</span>':'')+badge+'</td>'+
      '<td class="text-xs font-mono">'+esc(r.num||r.numComp||'—')+'</td>'+
      '<td class="text-xs">'+esc(r.contraparte||'—')+(r.ident?'<div class="text-[10px] text-slate-400 font-mono">'+esc(r.ident)+'</div>':'')+'</td>'+
      '<td class="text-xs">'+esc(r.impuesto||'—')+'</td><td class="text-right text-xs">'+fM(r.base||(+r.baseIsd||0))+'</td>'+
      '<td class="text-right text-xs">'+fM(r.retIva||0)+'</td>'+
      '<td class="text-right text-xs">'+fM(r.retRenta||0)+((+r.retIsd>0)?'<div class="text-[10px]" style="color:#b45309">ISD '+fM(r.retIsd)+'</div>':'')+'</td>'+
      '<td class="whitespace-nowrap"><button class="btn btn-o btn-sm" title="Completar / editar valores" onclick="_retEditar('+r.id+')"><i class="fas fa-pen"></i></button> '+
      '<button class="btn btn-o btn-sm" onclick="previewRetencion('+r.id+')"><i class="fas fa-eye"></i></button> '+
      '<button class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar?\'))delRetencion('+r.id+')"><i class="fas fa-trash"></i></button></td></tr>';
  }).join('')||'<tr><td colspan="9" class="text-slate-400 text-sm">Sin retenciones. Registre manualmente o importe XML/TXT del SRI.</td></tr>';
};

/* ---------- Modal: completar / editar valores (hasta 3 líneas: IVA, Renta, ISD) ---------- */
var PCT={IVA:[10,20,30,50,70,100],RENTA:[0,1,1.75,2,2.75,3,5,8,10],ISD:[5]};
window._retEditar=function(id){
  var r=(activeCli.contData.retenciones||[]).find(function(x){return x.id==id});if(!r)return;
  var lns=[];
  if(+r.retIsd>0||/ISD/i.test(r.impuesto||''))lns.push({imp:'ISD',base:r.baseIsd||r.base||'',pct:5,val:r.retIsd||''});
  if(+r.retIva>0)lns.push({imp:'IVA',base:r.baseIva||r.base||'',pct:'',val:r.retIva});
  if(+r.retRenta>0)lns.push({imp:'RENTA',base:r.baseRenta||r.base||'',pct:'',val:r.retRenta});
  if(!lns.length)lns.push({imp:'ISD',base:'',pct:5,val:''});
  while(lns.length<3)lns.push({imp:'',base:'',pct:'',val:''});
  var rowsH=lns.map(function(l,i){
    return '<tr><td><select id="rl'+i+'i" class="inp text-xs" onchange="_retAuto('+i+',true)"><option value="">—</option>'+['IVA','RENTA','ISD'].map(function(o){return'<option value="'+o+'"'+(l.imp===o?' selected':'')+'>'+(o==='ISD'?'ISD':o==='IVA'?'IVA':'Renta')+'</option>'}).join('')+'</select></td>'+
      '<td><input id="rl'+i+'b" type="number" step="0.01" class="inp text-xs" value="'+(l.base||'')+'" oninput="_retAuto('+i+')"></td>'+
      '<td><input id="rl'+i+'p" type="number" step="0.01" class="inp text-xs" style="width:80px" value="'+(l.pct||'')+'" oninput="_retAuto('+i+')"></td>'+
      '<td><input id="rl'+i+'v" type="number" step="0.01" class="inp text-xs" value="'+(l.val||'')+'"></td></tr>'}).join('');
  modal('retModal','<h3 class="font-bold text-navy-900 mb-1"><i class="fas fa-pen"></i> Valores de la retención '+esc(r.num||'')+'</h3>'+
    '<p class="text-xs text-slate-600 mb-2">'+esc(r.contraparte||'')+' · copie los datos de la tabla del RIDE (Base imponible, Impuesto, Porcentaje, Valor retenido). El valor se calcula solo, pero puede corregirlo para que coincida exactamente con el comprobante.</p>'+
    '<div class="grid gap-2 mb-2" style="grid-template-columns:1fr 1fr 1fr"><div><label class="lbl">Fecha emisión</label><input id="rtmF" type="date" class="inp text-xs" value="'+esc(r.fecha||'')+'"></div>'+
    '<div><label class="lbl">Doc. sustento / referencia</label><input id="rtmD" class="inp text-xs" value="'+esc(r.docSustento||'')+'"></div>'+
    '<div><label class="lbl">ISD: tratamiento contable</label><select id="rtmT" class="inp text-xs"><option value="CREDITO"'+(r.isdTrat!=='GASTO'?' selected':'')+'>Crédito tributario (renta)</option><option value="GASTO"'+(r.isdTrat==='GASTO'?' selected':'')+'>Gasto deducible</option></select></div></div>'+
    '<table class="tbl text-xs"><thead><tr><th>Impuesto</th><th>Base imponible</th><th>% retención</th><th>Valor retenido</th></tr></thead><tbody>'+rowsH+'</tbody></table>'+
    '<p class="text-[10px] text-slate-500 mt-2">El ISD retenido por instituciones financieras (código 6, Tabla 19 ficha técnica SRI) <b>no es retención de renta</b>: el ERP lo lleva en «Crédito Tributario ISD» (o «Gasto ISD») y lo muestra aparte en los formularios de renta. Confirme con su contador cuál tratamiento aplica según el origen del pago.</p>'+
    '<div class="flex gap-2 mt-3"><button class="btn btn-g btn-sm" onclick="_retGuardar('+JSON.stringify(r.id)+')"><i class="fas fa-save"></i> Guardar valores</button><button class="btn btn-o btn-sm" onclick="document.getElementById(\'retModal\').remove()">Cancelar</button></div>');
};
window._retAuto=function(i,cambioImp){
  var imp=$('rl'+i+'i').value;if(cambioImp&&imp==='ISD'&&!$('rl'+i+'p').value)$('rl'+i+'p').value=5;
  var b=parseFloat($('rl'+i+'b').value)||0,p=parseFloat($('rl'+i+'p').value)||0;if(b>0&&p>0)$('rl'+i+'v').value=r2(b*p/100).toFixed(2);
};
window._retGuardar=function(id){
  var r=(activeCli.contData.retenciones||[]).find(function(x){return x.id==id});if(!r)return;
  var iva=0,renta=0,isd=0,bI=0,bR=0,bS=0,det=[];
  for(var i=0;i<3;i++){
    var imp=$('rl'+i+'i').value,b=parseFloat($('rl'+i+'b').value)||0,p=parseFloat($('rl'+i+'p').value)||0,v=parseFloat($('rl'+i+'v').value)||0;
    if(!imp||(!b&&!v))continue;if(!v&&b&&p)v=r2(b*p/100);
    det.push({imp:imp,base:b,porc:p,valor:v});
    if(imp==='IVA'){iva+=v;bI+=b}else if(imp==='ISD'){isd+=v;bS+=b}else{renta+=v;bR+=b}
  }
  if(!det.length){toast('Ingrese al menos una línea con base y valor',true);return}
  r.retIva=r2(iva);r.retRenta=r2(renta);r.retIsd=r2(isd);r.baseIva=r2(bI);r.baseRenta=r2(bR);r.baseIsd=r2(bS);
  r.base=r2(bI||bR||bS);r.impuesto=(isd&&!iva&&!renta)?'ISD':(iva&&renta?'AMBOS':(iva?'IVA':(renta?'RENTA':'ISD')));
  r.detalles=det;r.fecha=$('rtmF').value||r.fecha;r.docSustento=$('rtmD').value||r.docSustento;r.isdTrat=$('rtmT').value;
  r._isdSep=true;r._v653=false;r._rep=true;r.origen=r.origen==='TXT'?'TXT+MANUAL':(r.origen||'MANUAL');
  normalizarRet();
  if(typeof bit==='function')bit('Valores de retención',(r.num||'')+' · '+fM(r.totalRet));
  sv();$('retModal').remove();rRet();toast('Valores guardados · total retenido '+fM(r.totalRet));
};

/* ---------- Resúmenes y formularios: ISD aparte de la renta ---------- */
var _sp=window.sumPeriodo;
window.sumPeriodo=function(desde,hasta){
  normalizarRet();
  var s=_sp.apply(this,arguments),d0=desde,h0=hasta;
  if(!d0&&!h0){var n=new Date();d0=new Date(n.getFullYear(),n.getMonth(),1).toISOString().slice(0,10);h0=n.toISOString().slice(0,10)}
  var bI=0,vI=0;
  (activeCli.contData.retenciones||[]).forEach(function(r){
    if(!/recibida/i.test(r.tipo||'')||!(+r.retIsd>0))return;
    if((d0&&r.fecha<d0)||(h0&&r.fecha>h0))return;
    bI+=+r.baseIsd||0;vI+=+r.retIsd||0;
  });
  s.baseIsdRec=r2(bI);s.retIsdRec=r2(vI);return s;
};
console.log('JAVTEFA v6.53 OK — retenciones ISD');
})();

