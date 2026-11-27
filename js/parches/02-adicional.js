/* js/parches/02-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 33527-34033 ==== */
/* ========================================================================
   JAVTEFA v10.5 · SRI 2026 + Contabilidad profesional + Operación despacho
   + Cumplimiento integral + Roadmap
   ======================================================================== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var fMoney=function(n){try{return typeof fM==='function'?fM(n):('$'+r2(n).toFixed(2))}catch(e){return '$'+r2(n).toFixed(2)}};
var D=function(){return typeof activeCli!=='undefined'&&activeCli&&activeCli.contData};
var tst=function(m,e){try{if(typeof toast==='function')toast(m,!!e);else console.log(m)}catch(x){}};
var user=function(){try{return (typeof curUser!=='undefined'&&curUser)||'usuario'}catch(e){return 'usuario'}};
var hoy=function(){return new Date().toISOString().slice(0,10)};
var save=function(){try{if(typeof sv==='function')sv();else if(typeof saveSoon==='function')saveSoon();else if(typeof guardarTodoERP==='function')guardarTodoERP()}catch(e){}};

window.SRI2026={
  version:'10.5',
  transmisionInmediata:true,
  anularHastaDia:7,
  ivaGeneral:15,
  retencionDefaultSinEspecifico:3,
  rucProveedorSoftware:'',
  nombreProveedorSoftware:'JAVTEFACONSULTING ERP',
  fichaTecnica:'Esquema Off-line v2.34 (SRI 2026)',
  resoluciones:[
    'NAC-DGERCGC25-00000014/17 — transmisión inmediata y anulación',
    'NAC-DGERCGC26-00000027 — RUC proveedor software en info adicional',
    'NAC-DGERCGC26-00000009 — retenciones IR residual 3%',
    'NAC-DGERCGC22-00000024 — obligatoriedad FE / retenciones ATS'
  ]
};

window.SRI_DIA_9={1:10,2:12,3:14,4:16,5:18,6:20,7:22,8:24,9:26,0:28};
window.sriNovenoDigito=function(ident){
  var s=String(ident||'').replace(/\D/g,'');
  if(s.length>=10)return +s.charAt(8);
  return null;
};
window.sriFechaVenceMes=function(anio,mes,ident){
  var d9=window.sriNovenoDigito(ident);if(d9==null)d9=1;
  var dia=window.SRI_DIA_9[d9]||10;
  var m=+mes, y=+anio;
  m+=1;if(m>12){m=1;y+=1}
  var last=new Date(y,m,0).getDate();
  dia=Math.min(dia,last);
  return y+'-'+String(m).padStart(2,'0')+'-'+String(dia).padStart(2,'0');
};

window.FE_ESTADOS={
  BORRADOR:'BORRADOR',LISTO:'LISTO',EN_COLA:'EN_COLA',ENVIADO:'ENVIADO',
  AUTORIZADO:'AUTORIZADO',DEVUELTO:'DEVUELTO',RECHAZADO:'RECHAZADO',
  ANULADO:'ANULADO',NO_TRANSMITIBLE:'NO_TRANSMITIBLE'
};

function ensureFEStore(){
  var d=D();if(!d)return null;
  d.feCola=d.feCola||[];
  d.feConfig=d.feConfig||{
    ambiente:2,rucProveedor:'',nombreProveedor:window.SRI2026.nombreProveedorSoftware,
    transmisionInmediata:true,bloqueoFechaPasada:true,bloqueoAnulCF:true
  };
  d.periodosCerrados=d.periodosCerrados||[];
  d.cierreChecks=d.cierreChecks||{};
  d.inconsistenciasLog=d.inconsistenciasLog||[];
  d.cumplimientoEvidencias=d.cumplimientoEvidencias||[];
  return d;
}

window.feClaveAccesoDemo=function(fecha,tipo,ruc,estab,pto,sec){
  var f=String(fecha||hoy()).replace(/-/g,'');
  if(f.length===8)f=f.slice(6,8)+f.slice(4,6)+f.slice(0,4);
  var t=String(tipo||'01').padStart(2,'0');
  var ru=String(ruc||'9999999999999').replace(/\D/g,'').padStart(13,'0').slice(0,13);
  var serie=String(estab||'001').padStart(3,'0')+String(pto||'001').padStart(3,'0');
  var secu=String(sec||'1').replace(/\D/g,'').padStart(9,'0').slice(-9);
  var base=f+t+ru+'2'+serie+secu+'12345678'+'1';
  var suma=0,f2=2;
  for(var i=base.length-1;i>=0;i--){suma+=(+base.charAt(i))*f2;f2=f2===7?2:f2+1}
  var mod=11-(suma%11);if(mod===11)mod=0;if(mod===10)mod=1;
  return (base+String(mod)).slice(0,49);
};

window.feValidarEmision=function(doc){
  var errs=[],warns=[];
  var cfg=(ensureFEStore()&&D().feConfig)||{};
  var fecha=doc.fecha||hoy();
  if(cfg.bloqueoFechaPasada!==false && fecha!==hoy()){
    errs.push('SRI 2026: fecha de emisión debe ser la fecha corriente ('+hoy()+').');
  }
  if(!doc.identComprador&&doc.tipo!=='07')errs.push('Identificación del comprador requerida');
  if(doc.consumidorFinal){
    warns.push('Consumidor final: una vez autorizado no procede anulación ni NC libre (control SRI 2026).');
  }
  if(!(+doc.total>=0))errs.push('Total inválido');
  if(!doc.estab||!doc.ptoEmi)errs.push('Establecimiento y punto de emisión requeridos');
  var rucProv=(cfg.rucProveedor||'').replace(/\D/g,'');
  if(rucProv.length!==13)warns.push('Configure RUC del proveedor de software FE (13 dígitos) — info adicional obligatoria.');
  return{ok:!errs.length,errs:errs,warns:warns};
};

window.fePuedeAnular=function(doc){
  if(!doc)return{ok:false,msg:'Documento no encontrado'};
  if(doc.estadoFE===window.FE_ESTADOS.ANULADO)return{ok:false,msg:'Ya está anulado'};
  if(doc.consumidorFinal&&doc.estadoFE===window.FE_ESTADOS.AUTORIZADO)
    return{ok:false,msg:'SRI 2026: no se puede anular comprobante a consumidor final ya autorizado'};
  var fecha=doc.fecha||'';
  if(!fecha)return{ok:false,msg:'Sin fecha'};
  var p=fecha.split('-');
  var y=+p[0],m=+p[1];
  var limMes=m+1,limAnio=y;if(limMes>12){limMes=1;limAnio++}
  var lim=limAnio+'-'+String(limMes).padStart(2,'0')+'-'+String(window.SRI2026.anularHastaDia).padStart(2,'0');
  if(hoy()>lim)return{ok:false,msg:'Plazo de anulación vencido (hasta '+lim+')'};
  return{ok:true,msg:'Dentro de plazo hasta '+lim};
};

window.feEncolarDesdeVenta=function(ventaId){
  var d=ensureFEStore();if(!d){tst('Seleccione cliente',true);return}
  var v=(d.ventas||[]).find(function(x){return String(x.id)===String(ventaId)});
  if(!v){tst('Venta no encontrada',true);return}
  if(v.estado==='ANULADA'){tst('Venta anulada',true);return}
  var doc={
    id:'FE-'+(d.feCola.length+1)+'-'+Date.now(),
    ventaId:v.id,tipo:'01',fecha:v.fecha||hoy(),
    estab:v.estab||(activeCli&&activeCli.estab)||'001',
    ptoEmi:v.ptoEmi||(activeCli&&activeCli.ptoEmi)||'001',
    secuencial:v.secuencial||v.num||String(d.feCola.length+1),
    identComprador:v.clienteIdent||v.ident||'',
    nombreComprador:v.clienteNombre||v.cliente||'',
    consumidorFinal:/consumidor\s*final/i.test(String(v.clienteNombre||v.cliente||''))||String(v.clienteIdent||'')==='9999999999999',
    total:+v.total||0,iva:+v.iva||0,subtotal:+v.subtotal||+v.base||0,
    estadoFE:window.FE_ESTADOS.BORRADOR,createdAt:new Date().toISOString(),createdBy:user()
  };
  var val=window.feValidarEmision(doc);
  if(!val.ok){doc.estadoFE=window.FE_ESTADOS.NO_TRANSMITIBLE;doc.errores=val.errs}
  else{
    doc.estadoFE=window.FE_ESTADOS.EN_COLA;doc.warns=val.warns;
    doc.claveAcceso=window.feClaveAccesoDemo(doc.fecha,doc.tipo,activeCli&&activeCli.ident,doc.estab,doc.ptoEmi,doc.secuencial);
    doc.infoAdicional=[
      {nombre:'RUC Proveedor Sistema',valor:(d.feConfig.rucProveedor||'SIN_CONFIG')},
      {nombre:'Software',valor:d.feConfig.nombreProveedor||'JAVTEFA ERP'}
    ];
  }
  d.feCola.push(doc);save();
  try{window.rPanelSRI2026()}catch(e){}
  tst(doc.estadoFE===window.FE_ESTADOS.EN_COLA?'Comprobante en cola de transmisión inmediata':'No transmitible: '+((doc.errores||[])[0]||''),doc.estadoFE!==window.FE_ESTADOS.EN_COLA);
  return doc;
};

window.feSimularTransmision=function(feId){
  var d=ensureFEStore();if(!d)return;
  var doc=d.feCola.find(function(x){return String(x.id)===String(feId)});
  if(!doc)return;
  if(doc.estadoFE!==window.FE_ESTADOS.EN_COLA&&doc.estadoFE!==window.FE_ESTADOS.DEVUELTO){
    tst('Solo EN_COLA o DEVUELTO',true);return;
  }
  var val=window.feValidarEmision(doc);
  if(!val.ok){
    doc.estadoFE=window.FE_ESTADOS.RECHAZADO;doc.errores=val.errs;
    doc.respuestaSRI={fecha:new Date().toISOString(),msg:val.errs.join('; ')};
    save();try{window.rPanelSRI2026()}catch(e){};tst('Rechazo: '+val.errs[0],true);return;
  }
  doc.estadoFE=window.FE_ESTADOS.ENVIADO;doc.enviadoEn=new Date().toISOString();
  var ok=Math.random()>0.12;
  setTimeout(function(){
    if(ok){
      doc.estadoFE=window.FE_ESTADOS.AUTORIZADO;
      doc.autorizacion='AUTH-'+Date.now().toString().slice(-10);
      doc.autorizadoEn=new Date().toISOString();
      doc.respuestaSRI={estado:'AUTORIZADO',numeroAutorizacion:doc.autorizacion};
      var v=(d.ventas||[]).find(function(x){return String(x.id)===String(doc.ventaId)});
      if(v){v.estadoFE=doc.estadoFE;v.claveAcceso=doc.claveAcceso;v.autorizacion=doc.autorizacion}
      tst('Autorizado SRI (simulado): '+doc.autorizacion);
    }else{
      doc.estadoFE=window.FE_ESTADOS.DEVUELTO;
      doc.respuestaSRI={estado:'DEVUELTO',msg:'ERROR SIMULADO: reintente transmisión'};
      tst('Devuelto por SRI (simulado)',true);
    }
    save();try{window.rPanelSRI2026()}catch(e){}
  },500);
  save();try{window.rPanelSRI2026()}catch(e){}
  tst('Transmitiendo de forma inmediata…');
};

window.feAnular=function(feId){
  var d=ensureFEStore();if(!d)return;
  var doc=d.feCola.find(function(x){return String(x.id)===String(feId)});
  if(!doc)return;
  var p=window.fePuedeAnular(doc);
  if(!p.ok){tst(p.msg,true);return}
  if(!confirm('¿Anular '+doc.id+'?\n'+p.msg))return;
  doc.estadoFE=window.FE_ESTADOS.ANULADO;doc.anuladoEn=new Date().toISOString();doc.anuladoPor=user();
  var v=(d.ventas||[]).find(function(x){return String(x.id)===String(doc.ventaId)});
  if(v)v.estadoFE='ANULADO';
  save();try{window.rPanelSRI2026()}catch(e){};tst('Anulado dentro de plazo legal');
};

window.feTransmitirCola=function(){
  var d=ensureFEStore();if(!d)return;
  var pend=d.feCola.filter(function(x){return x.estadoFE===window.FE_ESTADOS.EN_COLA||x.estadoFE===window.FE_ESTADOS.DEVUELTO});
  if(!pend.length){tst('No hay pendientes en cola');return}
  pend.forEach(function(doc,i){setTimeout(function(){window.feSimularTransmision(doc.id)},i*650)});
};

window.feEncolarVentasMes=function(){
  var d=ensureFEStore();if(!d)return;
  var mes=hoy().slice(0,7),n=0;
  (d.ventas||[]).forEach(function(v){
    if(v.estado==='ANULADA')return;
    if((v.fecha||'').slice(0,7)!==mes)return;
    if(d.feCola.some(function(f){return String(f.ventaId)===String(v.id)}))return;
    window.feEncolarDesdeVenta(v.id);n++;
  });
  tst(n?('Encoladas '+n+' ventas del mes'):'No hay ventas nuevas del mes para encolar');
  try{window.rPanelSRI2026()}catch(e){}
};

window.RET_MATRIZ_2026=[
  {cod:'303',concepto:'Honorarios profesionales y dietas',pct:10,base:'renta'},
  {cod:'304',concepto:'Servicios predomina intelecto',pct:8,base:'renta'},
  {cod:'304A',concepto:'Servicios predomina mano de obra',pct:2,base:'renta'},
  {cod:'307',concepto:'Servicios entre sociedades',pct:2.75,base:'renta'},
  {cod:'309',concepto:'Servicios públicos',pct:1.75,base:'renta'},
  {cod:'310',concepto:'Transporte pasajeros',pct:1,base:'renta'},
  {cod:'312',concepto:'Transferencia bienes muebles corporales',pct:1.75,base:'renta'},
  {cod:'312A',concepto:'Bienes agrícolas / pecuarios / apícolas',pct:1,base:'renta'},
  {cod:'319',concepto:'Arrendamiento inmuebles',pct:8,base:'renta'},
  {cod:'320',concepto:'Arrendamiento muebles',pct:8,base:'renta'},
  {cod:'322',concepto:'Seguros y reaseguros (primas)',pct:1.75,base:'renta'},
  {cod:'323',concepto:'Rendimientos financieros',pct:2,base:'renta'},
  {cod:'325',concepto:'Pagos no contemplados (residual 2026)',pct:3,base:'renta'},
  {cod:'343',concepto:'Retención IVA 10%',pct:10,base:'iva'},
  {cod:'343A',concepto:'Retención IVA 20%',pct:20,base:'iva'},
  {cod:'3440',concepto:'Retención IVA 30%',pct:30,base:'iva'},
  {cod:'344',concepto:'Retención IVA 70%',pct:70,base:'iva'},
  {cod:'345',concepto:'Retención IVA 100%',pct:100,base:'iva'}
];

window.retSugerir2026=function(tipoGasto,tipoProv){
  var t=String(tipoGasto||'').toUpperCase();
  if(/HONOR|PROFES|DIETA/.test(t))return window.RET_MATRIZ_2026.find(function(x){return x.cod==='303'});
  if(/SERVICIO/.test(t)&&/SOCIEDAD|CIA|SA|LTDA/.test(String(tipoProv||'').toUpperCase()))return window.RET_MATRIZ_2026.find(function(x){return x.cod==='307'});
  if(/ARRIENDO|ARREND/.test(t))return window.RET_MATRIZ_2026.find(function(x){return x.cod==='319'});
  if(/BIEN|MERCADER|COMPRA|INVENTARIO/.test(t))return window.RET_MATRIZ_2026.find(function(x){return x.cod==='312'});
  return window.RET_MATRIZ_2026.find(function(x){return x.cod==='325'});
};

window.scanInconsistencias=function(){
  var d=ensureFEStore();if(!d)return[];
  var issues=[],mes=hoy().slice(0,7);
  (d.ventas||[]).forEach(function(v){
    if(v.estado==='ANULADA')return;
    if((v.fecha||'').slice(0,7)!==mes)return;
    var fe=d.feCola.find(function(f){return String(f.ventaId)===String(v.id)});
    if(!fe)issues.push({sev:'warn',mod:'FE',msg:'Venta '+(v.num||v.id)+' del '+v.fecha+' sin comprobante en cola FE'});
    else if(fe.estadoFE!==window.FE_ESTADOS.AUTORIZADO&&fe.estadoFE!==window.FE_ESTADOS.ANULADO)
      issues.push({sev:'danger',mod:'FE',msg:'Venta '+(v.num||v.id)+' con FE en estado '+fe.estadoFE});
  });
  var ivaVentas=0,ivaFE=0;
  (d.ventas||[]).forEach(function(v){if(v.estado!=='ANULADA'&&(v.fecha||'').slice(0,7)===mes)ivaVentas+=+v.iva||0});
  d.feCola.forEach(function(f){if(f.estadoFE===window.FE_ESTADOS.AUTORIZADO&&(f.fecha||'').slice(0,7)===mes)ivaFE+=+f.iva||0});
  if(Math.abs(ivaVentas-ivaFE)>0.05&&ivaVentas>0)
    issues.push({sev:'warn',mod:'IVA',msg:'IVA ventas mes ('+r2(ivaVentas)+') ≠ IVA FE autorizadas ('+r2(ivaFE)+')'});
  d.inconsistenciasLog=issues;
  return issues;
};

window.CIERRE_CHECKLIST=[
  {id:'ban',label:'Conciliación bancaria del mes revisada'},
  {id:'fe',label:'Comprobantes del mes AUTORIZADOS o ANULADOS (sin cola pendiente)'},
  {id:'ats',label:'ATS del mes generado y validado'},
  {id:'iva',label:'Liquidación IVA cuadrada vs FE'},
  {id:'ret',label:'Retenciones emitidas y recibidas registradas'},
  {id:'inv',label:'Inventario / kárdex cuadrado (si aplica)'},
  {id:'nom',label:'Nómina e IESS del mes contabilizados'},
  {id:'aj',label:'Ajustes y depreciaciones del mes'},
  {id:'bg',label:'Balance y Estado de resultados revisados'},
  {id:'bit',label:'Bitácora / evidencias de cierre guardadas'}
];
window.periodoKey=function(anio,mes){return anio+'-'+String(mes).padStart(2,'0')};
window.toggleCierreCheck=function(pid,cid){
  var d=ensureFEStore();if(!d)return;
  d.cierreChecks[pid]=d.cierreChecks[pid]||{};
  d.cierreChecks[pid][cid]=!d.cierreChecks[pid][cid];
  save();try{window.rPanelCierrePro()}catch(e){}
};
window.cerrarPeriodoContable=function(anio,mes){
  var d=ensureFEStore();if(!d)return;
  var pid=window.periodoKey(anio,mes);
  var checks=d.cierreChecks[pid]||{};
  var missing=window.CIERRE_CHECKLIST.filter(function(c){return !checks[c.id]});
  if(missing.length&&!confirm('Faltan '+missing.length+' ítems del checklist. ¿Cerrar de todos modos?'))return;
  var pend=(d.feCola||[]).filter(function(f){return (f.fecha||'').slice(0,7)===pid&&(f.estadoFE===window.FE_ESTADOS.EN_COLA||f.estadoFE===window.FE_ESTADOS.DEVUELTO||f.estadoFE===window.FE_ESTADOS.ENVIADO)});
  if(pend.length){tst('No se puede cerrar: '+pend.length+' FE pendientes de autorización',true);return}
  if(d.periodosCerrados.indexOf(pid)<0)d.periodosCerrados.push(pid);
  save();try{window.rPanelCierrePro()}catch(e){};tst('Período '+pid+' cerrado');
};
window.reabrirPeriodo=function(pid){
  var d=ensureFEStore();if(!d)return;
  if(!confirm('¿Reabrir período '+pid+'?'))return;
  d.periodosCerrados=(d.periodosCerrados||[]).filter(function(x){return x!==pid});
  save();try{window.rPanelCierrePro()}catch(e){};tst('Período reabierto');
};

window.generarObligacionesSRI2026=function(){
  var d=D();if(!d||!activeCli){tst('Seleccione cliente',true);return}
  d.obligaciones=d.obligaciones||[];
  var ident=activeCli.ident||'';
  var y=new Date().getFullYear(),m=new Date().getMonth()+1,added=0;
  for(var i=0;i<3;i++){
    var mm=m-i,yy=y;if(mm<=0){mm+=12;yy--}
    var vence=window.sriFechaVenceMes(yy,mm,ident);
    ['IVA mensual','Retenciones en la fuente','ATS (Anexo Transaccional)'].forEach(function(t){
      var tit=t+' período '+yy+'-'+String(mm).padStart(2,'0');
      if(!d.obligaciones.some(function(o){return o.titulo===tit})){
        d.obligaciones.push({id:Date.now()+Math.random(),titulo:tit,fecha:vence,tipo:'Tributario SRI',prioridad:'Alta',
          detalle:'Vencimiento 9º dígito RUC ('+window.sriNovenoDigito(ident)+') · SRI 2026',estado:'Pendiente',origen:'auto-sri2026'});
        added++;
      }
    });
  }
  save();
  try{if(typeof rCalendario==='function')rCalendario()}catch(e){}
  tst('Obligaciones SRI generadas: '+added+' (9º dígito: '+window.sriNovenoDigito(ident)+')');
};

window.ENTIDADES_CUMPLE=[
  {id:'SRI',nombre:'SRI',items:['FE transmisión inmediata','ATS mensual','IVA declarado','Retenciones','RDEP (si aplica)']},
  {id:'IESS',nombre:'IESS / Min. Trabajo',items:['Planillas','Aportes al día','Registros laborales','Capacitaciones SSO']},
  {id:'SCVS',nombre:'Superintendencia Compañías',items:['Estados financieros','Nómina administradores','Beneficiarios finales']},
  {id:'UAFE',nombre:'UAFE / PLA-FT',items:['Manual PLA/FT','Oficial de cumplimiento','Reportes de operaciones']}
];
window.svEvidenciaCumple=function(){
  var d=ensureFEStore();if(!d)return;
  var ent=($('evEntidad')||{}).value||'SRI';
  var item=($('evItem')||{}).value||'';
  if(!item){tst('Indique el ítem',true);return}
  d.cumplimientoEvidencias.push({id:Date.now(),entidad:ent,item:item,fecha:($('evFecha')||{}).value||hoy(),nota:($('evNota')||{}).value||'',usuario:user()});
  save();try{window.rPanelCumpleIntegral()}catch(e){};tst('Evidencia registrada');
};

window.ROADMAP_FASES=[
  {fase:1,titulo:'Estados FE + cola transmisión + RUC proveedor + anulación día 7',done:true},
  {fase:2,titulo:'Matriz retenciones 2026 + ATS + cruce FE↔IVA',done:true},
  {fase:3,titulo:'Panel inconsistencias + encolado ventas',done:true},
  {fase:4,titulo:'Cierre contable + checklist + bloqueo períodos',done:true},
  {fase:5,titulo:'Calendario obligaciones por 9º dígito RUC',done:true},
  {fase:6,titulo:'Backend real firma/envío SRI + multi-empresa DB',done:false}
];

window.svConfigFE2026=function(){
  var d=ensureFEStore();if(!d)return;
  d.feConfig.ambiente=+(($('feAmb')||{}).value||2);
  d.feConfig.rucProveedor=(($('feRucProv')||{}).value||'').replace(/\D/g,'');
  d.feConfig.nombreProveedor=(($('feNomProv')||{}).value||'').trim();
  d.feConfig.transmisionInmediata=!!$('feInmed')&&$('feInmed').checked;
  d.feConfig.bloqueoFechaPasada=!!$('feBloqFecha')&&$('feBloqFecha').checked;
  d.feConfig.bloqueoAnulCF=!!$('feBloqCF')&&$('feBloqCF').checked;
  window.SRI2026.rucProveedorSoftware=d.feConfig.rucProveedor;
  save();tst('Config FE 2026 guardada');window.rPanelSRI2026();
};

window.rPanelSRI2026=function(){
  var host=$('sri2026Root');
  if(!host){
    var sec=$('sec-cFormSRI');if(!sec)return;
    host=document.createElement('div');host.id='sri2026Root';
    sec.insertBefore(host,sec.firstChild);
  }
  if(!activeCli){host.innerHTML='<p class="text-slate-500 text-sm p-2">Seleccione un cliente.</p>';return}
  var d=ensureFEStore(),cfg=d.feConfig,cola=d.feCola||[],counts={};
  Object.keys(window.FE_ESTADOS).forEach(function(k){counts[window.FE_ESTADOS[k]]=0});
  cola.forEach(function(c){counts[c.estadoFE]=(counts[c.estadoFE]||0)+1});
  var issues=window.scanInconsistencias();
  var d9=window.sriNovenoDigito(activeCli.ident);
  var venceIva=window.sriFechaVenceMes(new Date().getFullYear(),new Date().getMonth()||12,activeCli.ident);

  host.innerHTML=
    '<div class="rep-hero mb-4"><h2><i class="fas fa-satellite-dish text-gold-400"></i> Centro SRI 2026 · Cumplimiento crítico</h2>'+
    '<p>Transmisión inmediata · Anulación hasta día '+window.SRI2026.anularHastaDia+' · RUC proveedor en info adicional · 9º dígito: <b>'+(d9!=null?d9:'—')+'</b></p>'+
    '<p class="text-[11px] mt-1 opacity-80">'+esc(window.SRI2026.fichaTecnica)+' · IVA '+window.SRI2026.ivaGeneral+'% · Retención residual '+window.SRI2026.retencionDefaultSinEspecifico+'%</p></div>'+
    '<div class="kpi-grid mb-4">'+
    '<div class="card-s kpi-accent"><div class="num">'+(counts.EN_COLA||0)+'</div><div class="lbl">En cola inmediata</div></div>'+
    '<div class="card-s kpi-green"><div class="num">'+(counts.AUTORIZADO||0)+'</div><div class="lbl">Autorizados</div></div>'+
    '<div class="card-s kpi-red"><div class="num">'+((counts.DEVUELTO||0)+(counts.RECHAZADO||0))+'</div><div class="lbl">Devueltos / rechazados</div></div>'+
    '<div class="card-s kpi-blue"><div class="num">'+issues.length+'</div><div class="lbl">Inconsistencias</div></div>'+
    '<div class="card-s kpi-purple"><div class="num" style="font-size:.95rem">'+esc(venceIva)+'</div><div class="lbl">Próx. venc. IVA/ATS</div></div></div>'+
    '<div class="panel mb-4 border-l-4 border-l-gold-500">'+
    '<h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-cog text-gold-500"></i> Configuración FE · SRI 2026</h3>'+
    '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">'+
    '<div><label class="lbl">Ambiente</label><select id="feAmb" class="inp text-xs"><option value="1"'+(cfg.ambiente==1?' selected':'')+'>1 — Pruebas</option><option value="2"'+(cfg.ambiente!=1?' selected':'')+'>2 — Producción</option></select></div>'+
    '<div><label class="lbl">RUC proveedor software *</label><input id="feRucProv" class="inp text-xs" maxlength="13" value="'+esc(cfg.rucProveedor||'')+'" placeholder="13 dígitos"></div>'+
    '<div><label class="lbl">Nombre software</label><input id="feNomProv" class="inp text-xs" value="'+esc(cfg.nombreProveedor||'')+'"></div></div>'+
    '<div class="flex flex-wrap gap-3 text-xs mb-2">'+
    '<label class="flex items-center gap-1"><input type="checkbox" id="feInmed"'+(cfg.transmisionInmediata!==false?' checked':'')+'> Transmisión inmediata</label>'+
    '<label class="flex items-center gap-1"><input type="checkbox" id="feBloqFecha"'+(cfg.bloqueoFechaPasada!==false?' checked':'')+'> Bloquear fecha pasada</label>'+
    '<label class="flex items-center gap-1"><input type="checkbox" id="feBloqCF"'+(cfg.bloqueoAnulCF!==false?' checked':'')+'> Restringir anulación consumidor final</label></div>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="svConfigFE2026()"><i class="fas fa-save"></i> Guardar config FE</button>'+
    '<p class="text-[10px] text-slate-500 mt-2">'+window.SRI2026.resoluciones.map(esc).join(' · ')+'</p></div>'+
    '<div class="panel mb-4"><div class="flex flex-wrap justify-between gap-2 mb-2">'+
    '<h3 class="font-semibold text-navy-800 text-sm"><i class="fas fa-list-ol"></i> Cola de comprobantes electrónicos</h3>'+
    '<div class="flex gap-2"><button type="button" class="btn btn-o btn-sm" onclick="feEncolarVentasMes()"><i class="fas fa-plus"></i> Encolar ventas del mes</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="feTransmitirCola()"><i class="fas fa-paper-plane"></i> Transmitir cola</button></div></div>'+
    '<div class="tbl-wrap"><table class="tbl text-xs"><thead><tr><th>ID</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Clave / Auth</th><th></th></tr></thead><tbody>'+
    (cola.slice().reverse().slice(0,50).map(function(c){
      var badge=c.estadoFE==='AUTORIZADO'?'b-ok':(c.estadoFE==='EN_COLA'||c.estadoFE==='ENVIADO'?'b-w':(c.estadoFE==='ANULADO'?'b-i':'b-e'));
      return '<tr><td class="font-mono">'+esc(c.id)+'</td><td>'+esc(c.fecha)+'</td><td>'+esc(c.nombreComprador||c.identComprador||'—')+'</td><td>'+fMoney(c.total)+'</td>'+
        '<td><span class="badge '+badge+'">'+esc(c.estadoFE)+'</span></td><td class="font-mono text-[10px]">'+esc(String(c.autorizacion||c.claveAcceso||'').slice(0,24))+'</td><td class="whitespace-nowrap">'+
        ((c.estadoFE==='EN_COLA'||c.estadoFE==='DEVUELTO')?'<button class="btn btn-g btn-sm" onclick="feSimularTransmision(\''+c.id+'\')"><i class="fas fa-bolt"></i></button> ':'')+
        (c.estadoFE!=='ANULADO'?'<button class="btn btn-o btn-sm" onclick="feAnular(\''+c.id+'\')"><i class="fas fa-ban"></i></button>':'')+'</td></tr>';
    }).join('')||'<tr><td colspan="7" class="text-slate-400">Sin comprobantes. Use “Encolar ventas del mes”.</td></tr>')+
    '</tbody></table></div></div>'+
    '<div class="panel mb-4"><h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-triangle-exclamation text-amber-500"></i> Inconsistencias FE · IVA · operación</h3>'+
    '<button type="button" class="btn btn-o btn-sm mb-2" onclick="rPanelSRI2026()"><i class="fas fa-sync"></i> Re-escanear</button>'+
    (issues.length?'<ul class="text-xs space-y-1">'+issues.map(function(i){return '<li class="'+(i.sev==='danger'?'text-red-700':'text-amber-700')+'"><b>['+esc(i.mod)+']</b> '+esc(i.msg)+'</li>'}).join('')+'</ul>':
      '<p class="text-xs text-emerald-700">Sin inconsistencias en el mes corriente.</p>')+'</div>'+
    '<div class="panel mb-4"><h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-percent text-gold-500"></i> Matriz retenciones IR/IVA 2026</h3>'+
    '<p class="text-[11px] text-slate-500 mb-2">Residual <b>3%</b> (cod. 325) si no hay porcentaje específico.</p>'+
    '<div class="tbl-wrap max-h-52 overflow-y-auto"><table class="tbl text-xs"><thead><tr><th>Código</th><th>Concepto</th><th>%</th><th>Base</th></tr></thead><tbody>'+
    window.RET_MATRIZ_2026.map(function(r){return '<tr><td class="font-mono">'+esc(r.cod)+'</td><td>'+esc(r.concepto)+'</td><td>'+r.pct+'%</td><td>'+esc(r.base)+'</td></tr>'}).join('')+
    '</tbody></table></div></div>'+
    '<div class="panel mb-4 border-l-4 border-l-navy-700"><h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-road"></i> Roadmap</h3>'+
    '<div class="space-y-1 text-xs">'+window.ROADMAP_FASES.map(function(f){
      return '<div class="flex gap-2 items-center"><span class="badge '+(f.done?'b-ok':'b-w')+'">Fase '+f.fase+'</span> '+esc(f.titulo)+' '+(f.done?'✓':'…')+'</div>';
    }).join('')+'</div>'+
    '<p class="text-[10px] text-slate-400 mt-2">Fase 6 requiere backend con firma real y web services SRI.</p></div>';
};

window.rPanelCierrePro=function(){
  var host=$('cierreProRoot');
  if(!host){var sec=$('sec-cCierre');if(!sec)return;host=document.createElement('div');host.id='cierreProRoot';sec.insertBefore(host,sec.firstChild)}
  if(!activeCli){host.innerHTML='';return}
  var d=ensureFEStore(),now=new Date(),anio=now.getFullYear(),mes=now.getMonth()+1;
  var prevMes=mes===1?12:mes-1,prevAnio=mes===1?anio-1:anio,pidPrev=window.periodoKey(prevAnio,prevMes);
  var checks=d.cierreChecks[pidPrev]||{},cerrado=(d.periodosCerrados||[]).indexOf(pidPrev)>=0;
  host.innerHTML='<div class="panel mb-4 border-l-4 border-l-gold-500"><h3 class="font-semibold text-navy-800 mb-1"><i class="fas fa-lock text-gold-500"></i> Cierre contable profesional</h3>'+
    '<p class="text-xs text-slate-500 mb-3">Checklist + bloqueo. Período: <b>'+pidPrev+'</b></p>'+
    '<div class="space-y-1 mb-3">'+window.CIERRE_CHECKLIST.map(function(c){
      return '<label class="flex items-center gap-2 text-sm"><input type="checkbox" '+(checks[c.id]?'checked':'')+' onchange="toggleCierreCheck(\''+pidPrev+'\',\''+c.id+'\')"> '+esc(c.label)+'</label>';
    }).join('')+'</div><div class="flex flex-wrap gap-2">'+
    (cerrado?'<span class="badge b-ok">CERRADO '+pidPrev+'</span><button class="btn btn-o btn-sm" onclick="reabrirPeriodo(\''+pidPrev+'\')">Reabrir</button>':
      '<button class="btn btn-n" onclick="cerrarPeriodoContable('+prevAnio+','+prevMes+')"><i class="fas fa-lock"></i> Cerrar '+pidPrev+'</button>')+
    '</div><p class="text-[10px] text-slate-400 mt-2">Cerrados: '+(d.periodosCerrados.length?d.periodosCerrados.map(esc).join(', '):'ninguno')+'</p></div>';
};

window.rPanelCumpleIntegral=function(){
  var host=$('cumpleIntRoot');
  if(!host){var sec=$('sec-cCumple');if(!sec)return;host=document.createElement('div');host.id='cumpleIntRoot';sec.insertBefore(host,sec.firstChild)}
  if(!activeCli){host.innerHTML='';return}
  var d=ensureFEStore(),evs=d.cumplimientoEvidencias||[];
  host.innerHTML='<div class="rep-hero mb-4"><h2><i class="fas fa-shield-halved text-gold-400"></i> Cumplimiento integral</h2><p>SRI · IESS · Supercias · UAFE</p></div>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">'+window.ENTIDADES_CUMPLE.map(function(e){
      var n=evs.filter(function(x){return x.entidad===e.id}).length;
      return '<div class="panel !mb-0"><h4 class="font-bold text-navy-900 text-sm">'+esc(e.nombre)+'</h4><ul class="text-xs text-slate-600 mt-1 list-disc pl-4">'+
        e.items.map(function(i){return '<li>'+esc(i)+'</li>'}).join('')+'</ul><p class="text-[11px] mt-2"><span class="badge '+(n?'b-ok':'b-w')+'">'+n+' evidencia(s)</span></p></div>';
    }).join('')+'</div>'+
    '<div class="panel mb-4"><h3 class="font-semibold text-sm mb-2">Registrar evidencia</h3>'+
    '<div class="grid grid-cols-1 md:grid-cols-4 gap-2 mb-2">'+
    '<div><label class="lbl">Entidad</label><select id="evEntidad" class="inp text-xs">'+window.ENTIDADES_CUMPLE.map(function(e){return '<option value="'+e.id+'">'+esc(e.nombre)+'</option>'}).join('')+'</select></div>'+
    '<div><label class="lbl">Ítem</label><input id="evItem" class="inp text-xs" placeholder="Ej. ATS validado"></div>'+
    '<div><label class="lbl">Fecha</label><input id="evFecha" type="date" class="inp text-xs" value="'+hoy()+'"></div>'+
    '<div><label class="lbl">Nota</label><input id="evNota" class="inp text-xs"></div></div>'+
    '<button class="btn btn-n btn-sm" onclick="svEvidenciaCumple()"><i class="fas fa-plus"></i> Guardar</button>'+
    '<div class="tbl-wrap mt-3"><table class="tbl text-xs"><thead><tr><th>Fecha</th><th>Entidad</th><th>Ítem</th><th>Nota</th><th>Usuario</th></tr></thead><tbody>'+
    (evs.slice().reverse().slice(0,25).map(function(e){return '<tr><td>'+esc(e.fecha)+'</td><td>'+esc(e.entidad)+'</td><td>'+esc(e.item)+'</td><td>'+esc(e.nota)+'</td><td>'+esc(e.usuario)+'</td></tr>'}).join('')||
      '<tr><td colspan="5" class="text-slate-400">Sin evidencias</td></tr>')+'</tbody></table></div></div>';
};

var _navV105=window.navCli;
window.navCli=function(e,s){
  var r=typeof _navV105==='function'?_navV105.apply(this,arguments):undefined;
  setTimeout(function(){
    try{
      if(s==='cFormSRI')window.rPanelSRI2026();
      if(s==='cCierre')window.rPanelCierrePro();
      if(s==='cCumple')window.rPanelCumpleIntegral();
      if(s==='cCal'&&!$('btnObligSRI2026')){
        var box=$('sec-cCal'),bar=box&&box.querySelector('.flex.flex-wrap');
        if(bar){var b=document.createElement('button');b.id='btnObligSRI2026';b.type='button';b.className='btn btn-g btn-sm';
          b.innerHTML='<i class="fas fa-calendar-check"></i> Vencimientos SRI 2026 (9º dígito)';
          b.onclick=function(){window.generarObligacionesSRI2026()};bar.appendChild(b)}
      }
      if(s==='cRet'&&!$('retHint2026')){
        var sec=$('sec-cRet');
        if(sec){var h=document.createElement('div');h.id='retHint2026';h.className='panel mb-3 border-l-4 border-l-amber-500 text-xs';
          h.innerHTML='<b>Retenciones 2026:</b> sin porcentaje específico → <b>3%</b> (cod. 325). Matriz en <button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cFormSRI\')">Formularios SRI</button>.';
          sec.insertBefore(h,sec.children[1]||sec.firstChild)}
      }
    }catch(err){console.warn(err)}
  },80);
  return r;
};

setInterval(function(){
  try{
    var sec=$('sec-cFact');if(!sec||$('btnFECola'))return;
    var b=document.createElement('button');b.id='btnFECola';b.type='button';b.className='btn btn-g btn-sm';
    b.innerHTML='<i class="fas fa-satellite-dish"></i> Cola FE SRI 2026';
    b.onclick=function(){if(typeof navCli==='function')navCli(null,'cFormSRI');setTimeout(function(){try{window.rPanelSRI2026()}catch(e){}},120)};
    var title=sec.querySelector('h2');if(title&&title.parentNode)title.parentNode.appendChild(b);else sec.insertBefore(b,sec.firstChild);
  }catch(e){}
},1800);

console.log('JAVTEFA v10.5 · SRI 2026 transmisión inmediata · cola FE · retenciones 3% · cierre · inconsistencias · roadmap');
})();
