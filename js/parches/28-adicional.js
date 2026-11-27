/* js/parches/28-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 40226-40498 ==== */
/* JAVTEFA · Capacitaciones RH + Config FE P1 (proveedor / RUC software) */
(function(){
'use strict';
function $(id){return document.getElementById(id)}
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}
function fm(x){return typeof fM==='function'?fM(x):r2(x).toFixed(2)}
function today(){return new Date().toISOString().slice(0,10)}

function ensureCap(){
  if(!activeCli)return;
  if(typeof ensure==='function')ensure(activeCli);
  if(!activeCli.contData)activeCli.contData={};
  if(!Array.isArray(activeCli.contData.capacitaciones))activeCli.contData.capacitaciones=[];
}

function fillCapEmpSelects(){
  if(!activeCli)return;
  var emps=(activeCli.contData.empleados||[]).filter(function(e){return (e.estado||'ACTIVO')==='ACTIVO'});
  var opts='<option value="">— Seleccionar —</option>'+emps.map(function(e){
    return '<option value="'+e.id+'">'+(e.nom||'')+(e.cedula?' ('+e.cedula+')':'')+'</option>';
  }).join('');
  var sel=$('capEmp'); if(sel) sel.innerHTML=opts||'<option value="">Sin empleados</option>';
  var f=$('capFiltroEmp');
  if(f){
    var cur=f.value;
    f.innerHTML='<option value="">Todos los empleados</option>'+emps.map(function(e){
      return '<option value="'+e.id+'">'+(e.nom||'')+'</option>';
    }).join('');
    f.value=cur;
  }
}

window.onCapTipo=function(){
  var t=($('capTipo')||{}).value;
  var cat=$('capCategoria');
  if(!cat)return;
  // Sugerir categorías según tipo
  if(t==='EMPRESA'){
    if(['SST','IESS','MINTRAB','UAFE','SRI','NIIF','INEN','PROTECCION_DATOS'].indexOf(cat.value)>=0){
      cat.value='TECNICA';
    }
  }
};

window.resetCapForm=function(){
  if($('capEditId'))$('capEditId').value='';
  if($('capTema'))$('capTema').value='';
  if($('capFecha'))$('capFecha').value=today();
  if($('capHoras'))$('capHoras').value='2';
  if($('capInstructor'))$('capInstructor').value='';
  if($('capCosto'))$('capCosto').value='0';
  if($('capObs'))$('capObs').value='';
  if($('capVigencia'))$('capVigencia').value='';
  if($('capEstado'))$('capEstado').value='REALIZADA';
  if($('capTipo'))$('capTipo').value='NORMATIVA';
  if($('capBtnTxt'))$('capBtnTxt').textContent='Guardar capacitación';
  if($('capBtnCancel'))$('capBtnCancel').classList.add('hidden');
};

window.svCapacitacion=function(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  ensureCap();
  var empId=($('capEmp')||{}).value;
  var tema=(($('capTema')||{}).value||'').trim();
  var fecha=($('capFecha')||{}).value;
  if(!empId){toast('Seleccione empleado',true);return}
  if(!tema){toast('Ingrese el tema de la capacitación',true);return}
  if(!fecha){toast('Ingrese la fecha',true);return}
  var emps=activeCli.contData.empleados||[];
  var emp=emps.find(function(e){return String(e.id)===String(empId)});
  var data={
    empId:+empId||empId,
    empNombre:emp?(emp.nom||''):'',
    empCedula:emp?(emp.cedula||''):'',
    tipo:($('capTipo')||{}).value||'NORMATIVA',
    categoria:($('capCategoria')||{}).value||'OTRA',
    tema:tema,
    fecha:fecha,
    horas:+(($('capHoras')||{}).value)||0,
    modalidad:($('capModalidad')||{}).value||'PRESENCIAL',
    instructor:(($('capInstructor')||{}).value||'').trim(),
    costo:r2(($('capCosto')||{}).value||0),
    estado:($('capEstado')||{}).value||'REALIZADA',
    vigencia:($('capVigencia')||{}).value||'',
    obs:(($('capObs')||{}).value||'').trim()
  };
  var editId=(($('capEditId')||{}).value||'').trim();
  var list=activeCli.contData.capacitaciones;
  if(editId){
    var row=list.find(function(x){return String(x.id)===String(editId)});
    if(row){Object.assign(row,data);bit('Editó capacitación',tema)}
    else{data.id=typeof nId==='function'?nId(list):Date.now();list.push(data)}
  }else{
    data.id=typeof nId==='function'?nId(list):Date.now();
    list.push(data);
    bit('Capacitación',(data.tipo==='NORMATIVA'?'Normativa':'Empresa')+' · '+tema);
  }
  if(typeof sv==='function')sv();
  resetCapForm();
  rCapacitaciones();
  toast('Capacitación guardada');
};

window.editCapacitacion=function(id){
  ensureCap();
  var row=(activeCli.contData.capacitaciones||[]).find(function(x){return String(x.id)===String(id)});
  if(!row)return;
  fillCapEmpSelects();
  if($('capEditId'))$('capEditId').value=row.id;
  if($('capEmp'))$('capEmp').value=row.empId;
  if($('capTipo'))$('capTipo').value=row.tipo||'NORMATIVA';
  if($('capCategoria'))$('capCategoria').value=row.categoria||'OTRA';
  if($('capTema'))$('capTema').value=row.tema||'';
  if($('capFecha'))$('capFecha').value=row.fecha||'';
  if($('capHoras'))$('capHoras').value=row.horas||0;
  if($('capModalidad'))$('capModalidad').value=row.modalidad||'PRESENCIAL';
  if($('capInstructor'))$('capInstructor').value=row.instructor||'';
  if($('capCosto'))$('capCosto').value=row.costo||0;
  if($('capEstado'))$('capEstado').value=row.estado||'REALIZADA';
  if($('capVigencia'))$('capVigencia').value=row.vigencia||'';
  if($('capObs'))$('capObs').value=row.obs||'';
  if($('capBtnTxt'))$('capBtnTxt').textContent='Actualizar capacitación';
  if($('capBtnCancel'))$('capBtnCancel').classList.remove('hidden');
  try{window.scrollTo({top:0,behavior:'smooth'})}catch(e){}
};

window.delCapacitacion=function(id){
  if(!confirm('¿Eliminar esta capacitación?'))return;
  ensureCap();
  activeCli.contData.capacitaciones=(activeCli.contData.capacitaciones||[]).filter(function(x){return String(x.id)!==String(id)});
  if(typeof sv==='function')sv();
  rCapacitaciones();
  toast('Eliminada');
};

window.rCapacitaciones=function(){
  if(!activeCli)return;
  ensureCap();
  fillCapEmpSelects();
  var list=activeCli.contData.capacitaciones||[];
  var ft=($('capFiltroTipo')||{}).value||'';
  var fe=($('capFiltroEmp')||{}).value||'';
  var filtered=list.filter(function(c){
    if(ft&&c.tipo!==ft)return false;
    if(fe&&String(c.empId)!==String(fe))return false;
    return true;
  }).slice().sort(function(a,b){return String(b.fecha||'').localeCompare(String(a.fecha||''))});

  var nNorm=list.filter(function(c){return c.tipo==='NORMATIVA'}).length;
  var nEmp=list.filter(function(c){return c.tipo==='EMPRESA'}).length;
  var nVen=list.filter(function(c){
    if(!c.vigencia)return false;
    return c.vigencia < today() && c.estado!=='CANCELADA';
  }).length;
  var horas=list.filter(function(c){return c.estado==='REALIZADA'}).reduce(function(s,c){return s+(+c.horas||0)},0);
  var k=$('capKpis');
  if(k)k.innerHTML=
    '<div class="card-s"><div class="num">'+nNorm+'</div><div class="lbl">Normativas</div></div>'+
    '<div class="card-s"><div class="num">'+nEmp+'</div><div class="lbl">De la empresa</div></div>'+
    '<div class="card-s"><div class="num">'+horas+'</div><div class="lbl">Horas realizadas</div></div>'+
    '<div class="card-s"><div class="num '+(nVen?'text-amber-700':'')+'">'+nVen+'</div><div class="lbl">Vencidas / renovar</div></div>';

  var catLabel={SST:'SST',IESS:'IESS',MINTRAB:'Min. Trabajo',UAFE:'UAFE',SRI:'SRI',NIIF:'NIIF',INEN:'INEN',PROTECCION_DATOS:'Prot. datos',INDUCCION:'Inducción',TECNICA:'Técnica',SOFT:'Soft skills',OTRA:'Otra'};
  var tb=$('capTabla');
  if(!tb)return;
  if(!filtered.length){tb.innerHTML='<tr><td colspan="10" class="text-slate-400 text-sm">Sin capacitaciones registradas</td></tr>';return}
  tb.innerHTML=filtered.map(function(c){
    var tipoBadge=c.tipo==='NORMATIVA'
      ?'<span class="badge b-w">Normativa</span>'
      :'<span class="badge b-i">Empresa</span>';
    var est=c.estado||'';
    var estCls=est==='REALIZADA'?'b-ok':(est==='VENCIDA'||(c.vigencia&&c.vigencia<today())?'b-e':'b-w');
    var vig=c.vigencia||'—';
    if(c.vigencia&&c.vigencia<today()&&est!=='CANCELADA') vig='<span class="text-red-600 font-semibold">'+c.vigencia+'</span>';
    return '<tr>'+
      '<td>'+(c.fecha||'')+'</td>'+
      '<td>'+(c.empNombre||'')+'</td>'+
      '<td>'+tipoBadge+'</td>'+
      '<td>'+(catLabel[c.categoria]||c.categoria||'')+'</td>'+
      '<td class="font-medium">'+(c.tema||'')+'</td>'+
      '<td>'+(c.horas||0)+'</td>'+
      '<td>'+(c.modalidad||'')+'</td>'+
      '<td><span class="badge '+estCls+'">'+est+'</span></td>'+
      '<td>'+vig+'</td>'+
      '<td class="whitespace-nowrap">'+
        '<button class="btn btn-o btn-sm" onclick="editCapacitacion('+JSON.stringify(String(c.id))+')"><i class="fas fa-edit"></i></button> '+
        '<button class="btn btn-d btn-sm" onclick="delCapacitacion('+JSON.stringify(String(c.id))+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('');
};

/* ---- FE P1: panel de configuración proveedor ---- */
window.guardarConfigFEP1=function(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  if(!activeCli.contData)activeCli.contData={};
  var fe=activeCli.contData.feConfig=activeCli.contData.feConfig||{};
  fe.rucProveedor=(($('feRucProv')||{}).value||'').replace(/\D/g,'').slice(0,13);
  fe.proveedorApiUrl=(($('feApiUrl')||{}).value||'').trim();
  fe.proveedorApiKey=(($('feApiKey')||{}).value||'').trim();
  fe.ambienteDefault=(($('feAmbDef')||{}).value||'2');
  if(fe.rucProveedor) window.RUC_PROVEEDOR_SOFTWARE_DEFAULT=fe.rucProveedor;
  if(typeof cfg==='function'){
    try{
      var c=cfg();
      if(c&&c.fe){c.fe.proveedorApiUrl=fe.proveedorApiUrl;c.fe.proveedorApiKey=fe.proveedorApiKey;c.fe.ambienteDefault=fe.ambienteDefault}
    }catch(e){}
  }
  if(typeof sv==='function')sv();
  toast('Configuración FE guardada');
};
window.cargarConfigFEP1=function(){
  if(!activeCli)return;
  var fe=(activeCli.contData&&activeCli.contData.feConfig)||{};
  if($('feRucProv'))$('feRucProv').value=fe.rucProveedor||window.RUC_PROVEEDOR_SOFTWARE_DEFAULT||'';
  if($('feApiUrl'))$('feApiUrl').value=fe.proveedorApiUrl||'';
  if($('feApiKey'))$('feApiKey').value=fe.proveedorApiKey||'';
  if($('feAmbDef'))$('feAmbDef').value=fe.ambienteDefault||'2';
};
function inyectarPanelFEP1(){
  var sec=$('sec-cFact');
  if(!sec||$('panelFEP1'))return;
  var div=document.createElement('div');
  div.id='panelFEP1';
  div.className='panel mb-4 border-l-4 border-sky-500';
  div.innerHTML=
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-plug text-sky-600 mr-1"></i> Configuración FE · Prioridad 1 (proveedor SRI)</h3>'+
    '<p class="text-[11px] text-slate-500 mb-3">Res. NAC-DGERCGC26-00000027: el RUC del proveedor de software debe ir en información adicional del comprobante. '+
    'La transmisión inmediata se hace vía API del facturador autorizado (no sustituye al WS del SRI).</p>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">'+
    '<div><label class="lbl">RUC proveedor sistema FE *</label><input id="feRucProv" class="inp font-mono" maxlength="13" placeholder="13 dígitos"></div>'+
    '<div><label class="lbl">Ambiente por defecto</label><select id="feAmbDef" class="inp"><option value="1">1 · Pruebas</option><option value="2">2 · Producción</option></select></div>'+
    '<div class="md:col-span-2"><label class="lbl">URL API facturador (opcional)</label><input id="feApiUrl" class="inp font-mono text-xs" placeholder="https://api.su-facturador.com/v1/comprobantes"></div>'+
    '<div class="md:col-span-2"><label class="lbl">API Key (opcional)</label><input id="feApiKey" class="inp font-mono text-xs" type="password" placeholder="Bearer / X-Api-Key"></div>'+
    '</div>'+
    '<button class="btn btn-n btn-sm mt-3" onclick="guardarConfigFEP1()"><i class="fas fa-save"></i> Guardar config FE</button>';
  var title=sec.querySelector('h2')||sec.firstChild;
  if(title&&title.nextSibling)sec.insertBefore(div, title.nextSibling.nextSibling||title.nextSibling);
  else sec.insertBefore(div, sec.firstChild);
  cargarConfigFEP1();
}

// Hook navegación
var _nav = window.navCli;
window.navCli = function(e,s){
  var r = typeof _nav==='function' ? _nav.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='cCapacit'){ resetCapForm(); rCapacitaciones(); }
      if(s==='cFact'){ inyectarPanelFEP1(); cargarConfigFEP1(); }
      if(s==='cNom'){ /* keep */ }
    }catch(err){console.warn(err)}
  }, 60);
  return r;
};

// Override infoAdicionalSRI to use client config
var _infoAd = window.infoAdicionalSRI;
window.infoAdicionalSRI = function(){
  var ruc = window.RUC_PROVEEDOR_SOFTWARE_DEFAULT || '1790000000001';
  try{
    if(activeCli&&activeCli.contData&&activeCli.contData.feConfig&&activeCli.contData.feConfig.rucProveedor)
      ruc = activeCli.contData.feConfig.rucProveedor;
  }catch(e){}
  return [
    { nombre: 'RUC Proveedor Sistema FE', valor: ruc },
    { nombre: 'ERP', valor: 'JAVTEFACONSULTING' }
  ];
};

console.log('[JAVTEFA] Capacitaciones RH + FE P1 config OK');
})();
