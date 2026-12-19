/* js/modulos-02-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 12465-12781 ==== */
/* ===== V6.38 · Compras: 3 desplegables + preview RIDE completo ===== */
(function(){
var CATS_PERS=['VIVIENDA','EDUCACION','SALUD','VESTIMENTA','ALIMENTACION','TURISMO'];
var TIPOS_GASTO=['Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero','Gasto Corriente','Costo de Ventas','Activo Fijo','Materia Prima','Insumo','Inventario / Mercadería','Producto Terminado','Gasto Personal SRI'];

function clOf(g){
  if(typeof clasifDe==='function')return clasifDe(g);
  return g.clasificacion||(g.gastoPersonal?'PERSONAL':'REVISAR');
}

// Aprendizaje por cliente + RUC emisor desde la clasificación MANUAL (v2.2)
// Comercios mixtos (supermercados): NUNCA enseñan reglas, para que una compra puntual no marque como Personal futuras compras de insumos.
var MIXTOS_NO_APRENDER=['supermaxi','megamaxi','corporacion favorita','tuti','tiendas tuti','ttde','tia','tiendas industriales asociadas','aki','akipi','mi comisariato','el rosado'];
var RUCS_MIXTOS_NO_APRENDER=['0993133669001','0993152161001']; // Tuti (TTDE) + Tuti RUC real
function esMixtoNoAprender(g){
  var n=' '+String(g&&g.prov||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' ';
  if(RUCS_MIXTOS_NO_APRENDER.indexOf(String(g&&g.provIdent||'').replace(/\D/g,''))>=0)return true;
  return MIXTOS_NO_APRENDER.some(function(k){return n.indexOf(' '+k+' ')>=0});
}
function aprenderDe(g){
  try{
    if(window.__JV_SIN_APRENDER||!g||!g.provIdent)return;
    if(esMixtoNoAprender(g))return;
    var C=window.JAVTEFA_CLASIFICADOR;if(!C||typeof C.aprenderProveedor!=='function')return;
    var cl=clOf(g),cod=null;
    if(cl==='NEGOCIO')cod='GIRO_NEGOCIO';
    else if(cl==='PERSONAL'&&g.catPersonal)cod=g.catPersonal;   // Personal se aprende cuando ya tiene categoría
    if(!cod)return;
    (C.estadoReglas().cargado?Promise.resolve(true):C.cargarReglas()).then(function(ok){
      if(ok)C.aprenderProveedor(g.provIdent,{clasificacion:cl,rubro:cod,prov:g.prov,origen:'MANUAL_NATIVO'});
    });
  }catch(e){console.warn('aprenderDe',e)}
}

// Clasificación con impacto contable
window.setClasifCompra=function(id,val){
  if(!activeCli)return;
  var g=activeCli.contData.compras.find(function(x){return x.id==id||String(x.id)===String(id)});
  if(!g)return;
  try{if(typeof quitarAsientoCompra==='function')quitarAsientoCompra(g)}catch(e){}
  g.clasificacion=val;g.motivoRev='';
  if(val==='NEGOCIO'){
    g.gastoPersonal=false;g.catPersonal=null;
    if((g.tipoGasto||'').indexOf('Personal')>=0)g.tipoGasto='Gasto Operativo';
    try{if(typeof contabilizarCompra==='function')contabilizarCompra(g)}catch(e){}
  }else if(val==='PERSONAL'){
    g.gastoPersonal=true;g.tipoGasto='Gasto Personal SRI';
  }else{
    g.gastoPersonal=false;
  }
  if(val==='NEGOCIO'||val==='PERSONAL')aprenderDe(g);
  bit('Clasificó compra',(g.num||'')+' → '+val);
  sv();rCompras();
};

window.setCatCompra=function(id,v){
  if(!activeCli)return;
  var g=activeCli.contData.compras.find(function(x){return x.id==id||String(x.id)===String(id)});
  if(!g)return;
  g.catPersonal=v||null;
  if(v){
    g.clasificacion='PERSONAL';g.gastoPersonal=true;g.tipoGasto='Gasto Personal SRI';aprenderDe(g);
    try{if(typeof quitarAsientoCompra==='function')quitarAsientoCompra(g)}catch(e){}
  }
  sv();rCompras();
};

window.setTipoGastoCompra=function(id,v){
  if(!activeCli)return;
  var g=activeCli.contData.compras.find(function(x){return x.id==id||String(x.id)===String(id)});
  if(!g)return;
  g.tipoGasto=v||'Gasto Operativo';
  if((v||'').indexOf('Personal')>=0){
    g.clasificacion='PERSONAL';g.gastoPersonal=true;
    try{if(typeof quitarAsientoCompra==='function')quitarAsientoCompra(g)}catch(e){}
  }else if(g.clasificacion==='PERSONAL'||g.gastoPersonal){
    // cambió a gasto de negocio
    g.clasificacion='NEGOCIO';g.gastoPersonal=false;g.catPersonal=null;
    try{if(typeof quitarAsientoCompra==='function')quitarAsientoCompra(g)}catch(e){}
    try{if(typeof contabilizarCompra==='function')contabilizarCompra(g)}catch(e){}
  }else if(g.clasificacion==='NEGOCIO'){
    // solo cambia cuenta de gasto: recontabilizar
    try{if(typeof quitarAsientoCompra==='function')quitarAsientoCompra(g)}catch(e){}
    try{if(typeof contabilizarCompra==='function')contabilizarCompra(g)}catch(e){}
  }
  bit('Tipo gasto',(g.num||'')+' → '+v);
  sv();rCompras();
};

function selClasif(g){
  var c=clOf(g);
  function o(v,t){return '<option value="'+v+'"'+(c===v?' selected':'')+'>'+t+'</option>'}
  return '<select class="inp text-xs" style="min-width:148px" onchange="setClasifCompra('+g.id+',this.value)">'+
    o('NEGOCIO','Negocio (contabilidad)')+o('PERSONAL','Gasto personal')+o('REVISAR','Por verificar')+'</select>';
}
function selTipo(g){
  var cur=g.tipoGasto||'Gasto Operativo';
  var opts=TIPOS_GASTO.map(function(t){
    return '<option value="'+t+'"'+(cur===t?' selected':'')+'>'+t+'</option>';
  }).join('');
  // si tiene un valor raro, incluirlo
  if(cur&&TIPOS_GASTO.indexOf(cur)<0)opts='<option value="'+cur+'" selected>'+cur+'</option>'+opts;
  return '<select class="inp text-xs" style="min-width:140px" onchange="setTipoGastoCompra('+g.id+',this.value)">'+opts+'</select>';
}
function selCat(g){
  if(clOf(g)!=='PERSONAL')return '<span class="text-slate-400 text-xs">—</span>';
  var opts='<option value="">Sin clasificar</option>'+CATS_PERS.map(function(c){
    return '<option value="'+c+'"'+(g.catPersonal===c?' selected':'')+'>'+c+'</option>';
  }).join('');
  return '<select class="inp text-xs bg-amber-50" style="min-width:120px" onchange="setCatCompra('+g.id+',this.value)">'+opts+'</select>';
}

/* ===== Reclasificación en lote por proveedor (v2.2) ===== */
var LOTE_CAT={ALIMENTACION:'Alimentación',SALUD:'Salud',VESTIMENTA:'Vestimenta',VIVIENDA:'Vivienda',EDUCACION:'Educación',OTROS:'Otros (sin categoría)'};
function escL(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function c100(x){return Math.round((+x||0)*100)}
/* El botón «Reclasificar en lote» ahora es fijo en index.html (#btnReclasLote); ya no se inyecta por JS. */
function gruposProveedor(){ // respeta el rango de fechas visible en Compras
  var desde=(document.getElementById('gFDesde')||{}).value||'',hasta=(document.getElementById('gFHasta')||{}).value||'',m={};
  (activeCli.contData.compras||[]).forEach(function(g){
    if(desde&&g.fecha<desde)return;if(hasta&&g.fecha>hasta)return;
    var ruc=String(g.provIdent||'').replace(/\D/g,''),k=ruc||('N:'+String(g.prov||'').toLowerCase().trim()),c=clOf(g);
    var o=m[k]||(m[k]={ruc:ruc,prov:g.prov||'(sin nombre)',n:0,tot:0,cl:{},ids:[]});
    o.n++;o.tot+=c100(g.total);o.cl[c]=(o.cl[c]||0)+1;o.ids.push(g.id);
  });
  return Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.tot-a.tot});
}
function txtCl(o){
  var N={NEGOCIO:'Negocio',PERSONAL:'Personal',REVISAR:'Por verificar'};
  return Object.keys(o.cl).map(function(k){return (N[k]||k)+' '+o.cl[k]}).join(' · ');
}
function refrescarResumenCliente(){
  try{if(window.JVGraficoResumenPro&&typeof window.JVGraficoResumenPro.refrescar==='function')window.JVGraficoResumenPro.refrescar()}catch(e){}
  try{window.dispatchEvent(new CustomEvent('javtefa:compras-reclasificadas',{detail:{cliente:activeCli&&activeCli.id}}))}catch(e){}
}
function ejecutarLote(gr,sels,regla){
  var cd=activeCli.contData,res={fact:0,prov:0,omit:0,err:[]},a0=(cd.asientos||[]).length,aprender=[];
  var user=(typeof curUser!=='undefined'&&curUser)?String(curUser):'sistema';
  sels.forEach(function(s){
    var o=gr[s.i],hecho=0,personal=s.dest==='PERSONAL',otros=personal&&s.cat==='OTROS';
    var catErp=personal&&!otros?s.cat:null;
    var rubro=personal?(otros?'OTROS_PERSONAL':s.cat):(s.dest==='NEGOCIO'?'GIRO_NEGOCIO':'NO_DEDUCIBLE');
    o.ids.forEach(function(id){
      var g=cd.compras.find(function(x){return String(x.id)===String(id)});if(!g)return;
      if(clOf(g)===s.dest&&(!personal||(g.catPersonal||null)===catErp)){res.omit++;return}
      try{ // 1) revertir asiento vinculado ANTES de tocar la compra; si falla, la factura queda intacta
        if(typeof quitarAsientoCompra==='function'&&quitarAsientoCompra(g)===false)throw new Error('reversión rechazada');
      }catch(e){res.err.push((g.num||g.id)+': '+(e.message||e));return}
      g.clasificacion=s.dest;g.motivoRev='';
      if(s.dest==='NEGOCIO'){
        g.gastoPersonal=false;g.catPersonal=null;if((g.tipoGasto||'').indexOf('Personal')>=0)g.tipoGasto='Gasto Operativo';
        try{if(typeof contabilizarCompra==='function')contabilizarCompra(g)}catch(e){res.err.push((g.num||g.id)+': quedó SIN asiento ('+(e.message||e)+')')}
      }else if(personal){g.gastoPersonal=true;g.tipoGasto='Gasto Personal SRI';g.catPersonal=catErp}
      else{g.gastoPersonal=false;g.catPersonal=null}
      var prev=g.clasifV2||{},vinc=(prev.relacion==='TITULAR'||prev.relacion==='CARGA')&&prev.perfil!=='CONSUMIDOR_FINAL';
      var ded=s.dest==='NEGOCIO'?false:(personal&&!otros?(prev.deducibleGP===false?false:(vinc?true:null)):null); // Otros / Por verificar: por validar, fuera del anexo
      g.catPersonalV2=personal?rubro:null;
      g.clasifV2={rubro:rubro,perfil:prev.perfil||'MANUAL',relacion:prev.relacion||'MANUAL',receptorId:prev.receptorId||null,confianza:1,deducibleGP:ded,desglose:null,origen:'LOTE',version:'lote-1'};
      (g.clasifHistorialV2=g.clasifHistorialV2||[]).push({fecha:new Date().toISOString(),usuario:user,rubro:rubro,clasificacion:s.dest,origen:'LOTE'});
      hecho++;
    });
    res.fact+=hecho;if(hecho){res.prov++;bit('Reclasificación en lote',o.prov+' ('+(o.ruc||'s/RUC')+') · '+hecho+' factura(s) → '+s.dest+(personal?' · '+rubro:''))}
    if(regla&&(o.ruc.length===13||o.ruc.length===10))aprender.push({ruc:o.ruc,prov:o.prov,clasificacion:s.dest,rubro:rubro});
  });
  res.asientos=[a0,(cd.asientos||[]).length];
  sv();rCompras();refrescarResumenCliente();
  var C=window.JAVTEFA_CLASIFICADOR;
  if(aprender.length&&C&&typeof C.aprenderProveedor==='function'){
    (C.estadoReglas().cargado?Promise.resolve(true):C.cargarReglas()).then(function(ok){
      if(!ok){toast('Reglas del clasificador no cargadas: no se guardó la regla automática',true);return}
      var n=0;aprender.forEach(function(r){var x=C.aprenderProveedor(r.ruc,{clasificacion:r.clasificacion,rubro:r.rubro,prov:r.prov,origen:'LOTE'});if(x&&x.ok)n++;else console.warn('regla no guardada',r.ruc,x&&x.motivo)});
      toast('Reglas automáticas guardadas: '+n+' de '+aprender.length);
    });
  }
  return res;
}
window.abrirReclasLote=function(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  var old=document.getElementById('modalReclasLote');if(old)old.remove();
  var gr=gruposProveedor();
  var catOpts=Object.keys(LOTE_CAT).map(function(k){return '<option value="'+k+'">'+LOTE_CAT[k]+'</option>'}).join('');
  var rows=gr.map(function(o,i){
    return '<tr data-i="'+i+'" data-s="'+escL((o.prov+' '+o.ruc).toLowerCase())+'">'+
      '<td class="text-xs">'+escL(o.prov)+'</td><td class="text-xs font-mono">'+(escL(o.ruc)||'—')+'</td>'+
      '<td class="text-xs text-right">'+o.n+'</td><td class="text-xs text-right font-semibold">'+fM(o.tot/100)+'</td>'+
      '<td class="text-xs">'+escL(txtCl(o))+'</td>'+
      '<td><select class="inp text-xs lt-dest"><option value="">— sin cambio —</option><option value="PERSONAL">Gasto personal</option><option value="REVISAR">Por verificar</option><option value="NEGOCIO">Negocio (contabilidad)</option></select></td>'+
      '<td><select class="inp text-xs bg-amber-50 lt-cat hidden">'+catOpts+'</select></td></tr>';
  }).join('')||'<tr><td colspan="7" class="text-slate-400 text-sm">Sin compras en el rango de fechas</td></tr>';
  document.body.insertAdjacentHTML('beforeend',
  '<div class="fixed inset-0 z-50 flex items-center justify-center p-3" style="background:rgba(15,23,42,.6)" id="modalReclasLote">'+
    '<div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[94vh] overflow-auto" id="rlBox">'+
      '<div class="px-5 pt-5 pb-3 border-b border-slate-100"><div class="flex justify-between items-start gap-3"><div>'+
        '<h3 class="text-lg font-extrabold text-navy-900">⚡ Reclasificar en lote por proveedor</h3>'+
        '<p class="text-xs text-slate-500 mt-1">Cliente: <b>'+escL(activeCli.nombre||activeCli.razonSocial||'')+'</b>. Pasar a Personal o Por verificar revierte el asiento vinculado; volver a Negocio lo contabiliza. Ninguna factura se elimina.</p></div>'+
        '<button type="button" class="w-8 h-8 rounded-full bg-slate-100 text-slate-500" id="rlX"><i class="fas fa-times"></i></button></div>'+
        '<input type="text" id="rlBus" class="inp text-xs mt-2" placeholder="Buscar proveedor o RUC…"></div>'+
      '<div class="px-5 py-3 overflow-auto"><table class="w-full text-xs"><thead><tr class="bg-slate-50 text-slate-500 text-[10px] uppercase"><th class="p-2 text-left">Proveedor</th><th class="p-2 text-left">RUC emisor</th><th class="p-2 text-right">Cant.</th><th class="p-2 text-right">Total</th><th class="p-2 text-left">Clasificación actual</th><th class="p-2 text-left">Pasar a</th><th class="p-2 text-left">Categoría</th></tr></thead><tbody id="rlT">'+rows+'</tbody></table></div>'+
      '<div class="px-5 pb-5 flex flex-wrap items-center gap-3">'+
        '<label class="text-xs"><input type="checkbox" id="rlRegla" checked> Guardar regla automática para este cliente/proveedor</label>'+
        '<span class="flex-1"></span><button type="button" class="btn btn-o btn-sm" id="rlCan">Cancelar</button>'+
        '<button type="button" class="btn btn-n btn-sm" id="rlOk"><i class="fas fa-check"></i> Confirmar reclasificación</button></div>'+
    '</div></div>');
  var M=document.getElementById('modalReclasLote'),T=document.getElementById('rlT');
  function cerrar(){M.remove()}
  document.getElementById('rlX').onclick=cerrar;document.getElementById('rlCan').onclick=cerrar;
  M.addEventListener('click',function(e){if(e.target===M)cerrar()});
  document.getElementById('rlBus').addEventListener('input',function(){
    var q=this.value.toLowerCase().trim();
    Array.prototype.forEach.call(T.querySelectorAll('tr[data-i]'),function(tr){tr.style.display=!q||tr.getAttribute('data-s').indexOf(q)>=0?'':'none'});
  });
  T.addEventListener('change',function(e){
    if(!e.target.classList.contains('lt-dest'))return;
    e.target.closest('tr').querySelector('.lt-cat').classList.toggle('hidden',e.target.value!=='PERSONAL');
  });
  document.getElementById('rlOk').onclick=function(){
    var sels=[],nf=0;
    Array.prototype.forEach.call(T.querySelectorAll('tr[data-i]'),function(tr){
      var d=tr.querySelector('.lt-dest').value;if(!d)return;
      var i=+tr.getAttribute('data-i');sels.push({i:i,dest:d,cat:tr.querySelector('.lt-cat').value});nf+=gr[i].n;
    });
    if(!sels.length){toast('Elija al menos un proveedor y su destino',true);return}
    if(!confirm('¿Reclasificar '+sels.length+' proveedor(es) / hasta '+nf+' factura(s)?\nSe ajustarán los asientos vinculados; no se elimina ningún comprobante.'))return;
    var r=ejecutarLote(gr,sels,document.getElementById('rlRegla').checked);
    document.getElementById('rlBox').innerHTML='<div class="p-5 text-sm"><h3 class="font-extrabold text-navy-900 mb-2">Reclasificación terminada</h3>'+
      '<p>Proveedores: <b>'+r.prov+'</b> · Facturas cambiadas: <b>'+r.fact+'</b> · Ya estaban en destino: <b>'+r.omit+'</b></p>'+
      '<p>Asientos en el libro: '+r.asientos[0]+' → '+r.asientos[1]+'</p>'+
      (r.err.length?'<p class="mt-2 text-red-700 font-bold">Con observaciones ('+r.err.length+'):</p><ul class="text-xs text-red-700 list-disc pl-5">'+r.err.slice(0,15).map(function(x){return '<li>'+escL(x)+'</li>'}).join('')+'</ul>':'')+
      '<button type="button" class="btn btn-n btn-sm mt-3" onclick="document.getElementById(\'modalReclasLote\').remove()">Cerrar</button></div>';
  };
};

window.rCompras=function(){
  if(!activeCli)return;
  var desde=(document.getElementById('gFDesde')||{}).value||'';
  var hasta=(document.getElementById('gFHasta')||{}).value||'';
  var filtro=(document.getElementById('gFiltroTipo')||{}).value||'';
  var list=(activeCli.contData.compras||[]).slice().reverse();
  if(desde)list=list.filter(function(g){return g.fecha>=desde});
  if(hasta)list=list.filter(function(g){return g.fecha<=hasta});
  if(filtro==='personal')list=list.filter(function(g){return clOf(g)==='PERSONAL'});
  if(filtro==='negocio')list=list.filter(function(g){return clOf(g)==='NEGOCIO'});
  if(filtro==='revisar')list=list.filter(function(g){return clOf(g)==='REVISAR'});
  if(filtro==='cedula')list=list.filter(function(g){return String(g.provIdent||'').length===10});
  if(filtro==='ruc')list=list.filter(function(g){return String(g.provIdent||'').length===13});

  var sum=function(c){return fM(list.filter(function(g){return clOf(g)===c}).reduce(function(s,g){return s+(+g.total||0)},0))};
  var gc=document.getElementById('gCount');
  if(gc)gc.textContent=list.length+' · Negocio '+sum('NEGOCIO')+' · Personal '+sum('PERSONAL')+' · Por verificar '+sum('REVISAR');

  var tb=document.getElementById('comprasTabla');
  if(!tb)return;
  tb.innerHTML=list.map(function(g){
    var hasXml=!!(g.xmlRaw||(g.lineas&&g.lineas.length));
    return '<tr class="hover:bg-slate-50">'+
      '<td class="text-xs whitespace-nowrap">'+(g.fecha||'—')+'</td>'+
      '<td class="text-xs">'+(g.prov||'—')+(g.importado?' <span class="badge b-i">Imp</span>':'')+'</td>'+
      '<td class="text-xs font-mono">'+(g.provIdent||'—')+'</td>'+
      '<td class="text-xs font-mono">'+(g.num||'—')+'</td>'+
      '<td>'+selClasif(g)+'</td>'+
      '<td>'+selTipo(g)+'</td>'+
      '<td>'+selCat(g)+'</td>'+
      '<td class="text-right text-xs">'+fM(g.base||0)+'</td>'+
      '<td class="text-right text-xs">'+fM(g.iva||0)+'</td>'+
      '<td class="text-right text-xs font-semibold">'+fM(g.total||0)+'</td>'+
      '<td class="text-xs">'+(g.pago||'—')+'</td>'+
      '<td class="whitespace-nowrap">'+
        '<button class="btn btn-o btn-sm" title="Previsualizar comprobante" onclick="previewCompra('+g.id+')"><i class="fas fa-eye"></i></button> '+
        '<button class="btn btn-o btn-sm" title="Cargar/ver XML RIDE" onclick="adjuntarXmlCompra('+g.id+')"><i class="fas fa-file-code"></i></button> '+
        '<button class="btn btn-d btn-sm" title="Eliminar" onclick="if(confirm(\'¿Eliminar?\'))delCompra('+g.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('')||'<tr><td colspan="12" class="text-slate-400 text-sm">Sin compras</td></tr>';
};

/** Previsualización tipo facturación: totales + detalle de líneas */
window.previewCompra=function(id){
  if(!activeCli)return;
  var g=activeCli.contData.compras.find(function(x){return x.id==id||String(x.id)===String(id)});
  if(!g){toast('Compra no encontrada',true);return}
  var c=(typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'REVISAR'));
  var lineasArr=g.lineas||[];
  var lineasHtml=lineasArr.map(function(l,i){
    var cant=+(l.cant||l.cantidad||1);
    var pvp=+(l.pvp||l.precio||l.precioUnitario||0);
    var tot=+(l.total||l.precioTotalSinImpuesto||(cant*pvp));
    var cod=l.codigo||l.codigoPrincipal||'';
    return '<tr class="border-b border-slate-100">'+
      '<td class="py-1.5 pr-2 text-slate-400 text-[10px]">'+(i+1)+'</td>'+
      '<td class="py-1.5 pr-2">'+
        (cod?'<div class="text-[10px] text-slate-400 font-mono">'+cod+'</div>':'')+
        '<div class="text-xs text-navy-900">'+(l.nom||l.desc||l.descripcion||'Ítem')+'</div>'+
      '</td>'+
      '<td class="py-1.5 text-right text-xs">'+cant+'</td>'+
      '<td class="py-1.5 text-right text-xs">'+fM(pvp)+'</td>'+
      '<td class="py-1.5 text-right text-xs font-semibold">'+fM(tot)+'</td>'+
    '</tr>';
  }).join('');
  if(!lineasHtml){
    lineasHtml='<tr><td colspan="5" class="py-4 text-center text-slate-400 text-sm">Sin detalle de líneas.<br><span class="text-xs">Cargue el XML del SRI para ver los ítems como en el RIDE.</span></td></tr>';
  }
  var badge=c==='PERSONAL'
    ? '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">PERSONAL'+(g.catPersonal?' · '+g.catPersonal:'')+'</span>'
    : (c==='REVISAR'
      ? '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">POR VERIFICAR</span>'
      : '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">NEGOCIO</span>');
  var CATS=['VIVIENDA','EDUCACION','SALUD','VESTIMENTA','ALIMENTACION','TURISMO'];
  var TIPOS=['Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero','Gasto Corriente','Costo de Ventas','Activo Fijo','Inventario','Gasto Personal SRI'];
  var catOpts='<option value="">Sin clasificar</option>'+CATS.map(function(cat){
    return '<option value="'+cat+'"'+(g.catPersonal===cat?' selected':'')+'>'+cat+'</option>';
  }).join('');
  var tipoOpts=TIPOS.map(function(t){
    return '<option value="'+t+'"'+((g.tipoGasto||'')===t?' selected':'')+'>'+t+'</option>';
  }).join('');
  var subtotal=lineasArr.reduce(function(s,l){
    return s+(+(l.total||l.precioTotalSinImpuesto||((l.cant||1)*(l.pvp||l.precio||0)))||0);
  },0);
  if(!subtotal)subtotal=(+g.base||0)+(+g.base0||0);

  var html=
  '<div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" style="background:rgba(15,23,42,.6);backdrop-filter:blur(3px)" id="modalPrevCompra" onclick="if(event.target===this)this.remove()">'+
    '<div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[94vh] overflow-auto">'+
      /* Header factura */
      '<div class="px-5 pt-5 pb-3 border-b border-slate-100">'+
        '<div class="flex justify-between items-start gap-3">'+
          '<div>'+
            '<div class="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-0.5">Comprobante de compra</div>'+
            '<h3 class="text-lg font-extrabold text-navy-900 tracking-tight">Factura '+(g.num||'—')+'</h3>'+
            '<div class="mt-1">'+badge+'</div>'+
          '</div>'+
          '<button type="button" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center" onclick="document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-times"></i></button>'+
        '</div>'+
      '</div>'+
      /* Datos emisor / receptor style */
      '<div class="px-5 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-b border-slate-100 bg-slate-50/80">'+
        '<div>'+
          '<div class="text-[10px] font-bold text-slate-400 uppercase mb-1">Proveedor / Emisor</div>'+
          '<div class="font-semibold text-navy-900">'+(g.prov||'—')+'</div>'+
          '<div class="font-mono text-slate-600">'+(g.provIdent||'')+'</div>'+
          '<div class="text-slate-500">'+(g.provTipo||'')+'</div>'+
        '</div>'+
        '<div>'+
          '<div class="text-[10px] font-bold text-slate-400 uppercase mb-1">Documento</div>'+
          '<div><span class="text-slate-500">Fecha:</span> <b>'+(g.fecha||'—')+'</b></div>'+
          '<div><span class="text-slate-500">Pago:</span> '+(g.pago||'—')+'</div>'+
          '<div class="mt-1"><span class="text-slate-500">Clave acceso:</span></div>'+
          '<div class="font-mono text-[10px] break-all text-slate-700">'+(g.claveAcceso||'—')+'</div>'+
        '</div>'+
      '</div>'+
      /* Totales como factura */
      '<div class="px-5 py-3 grid grid-cols-3 gap-2">'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+fM((+g.base||0)+(+g.base0||0))+'</div>'+
          '<div class="text-[10px] font-bold uppercase tracking-wide text-slate-500 mt-0.5">Base</div>'+
        '</div>'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+fM(g.iva)+'</div>'+
          '<div class="text-[10px] font-bold uppercase tracking-wide text-slate-500 mt-0.5">IVA</div>'+
        '</div>'+
        '<div class="rounded-xl border-2 border-amber-500 bg-amber-50/50 p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+fM(g.total)+'</div>'+
          '<div class="text-[10px] font-bold uppercase tracking-wide text-slate-500 mt-0.5">Total</div>'+
        '</div>'+
      '</div>'+
      /* Detalle */
      '<div class="px-5 pb-2">'+
        '<div class="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Detalle</div>'+
        '<div class="rounded-xl border border-slate-200 overflow-hidden">'+
          '<table class="w-full text-xs">'+
            '<thead><tr class="bg-slate-50 text-slate-500 text-[10px] uppercase">'+
              '<th class="py-2 px-2 text-left w-6">#</th>'+
              '<th class="py-2 px-2 text-left">Descripción</th>'+
              '<th class="py-2 px-2 text-right">Cant</th>'+
              '<th class="py-2 px-2 text-right">P.Unit</th>'+
              '<th class="py-2 px-2 text-right">Total</th>'+
            '</tr></thead>'+
            '<tbody>'+lineasHtml+'</tbody>'+
            '<tfoot>'+
              '<tr class="bg-slate-50 border-t border-slate-200">'+
                '<td colspan="4" class="py-2 px-2 text-right text-[11px] text-slate-500">Subtotal ítems</td>'+
                '<td class="py-2 px-2 text-right text-xs font-semibold">'+fM(subtotal)+'</td>'+
              '</tr>'+
              '<tr class="bg-slate-50">'+
                '<td colspan="4" class="py-1 px-2 text-right text-[11px] text-slate-500">IVA</td>'+
                '<td class="py-1 px-2 text-right text-xs">'+fM(g.iva)+'</td>'+
              '</tr>'+
              '<tr class="bg-navy-900 text-white">'+
                '<td colspan="4" class="py-2 px-2 text-right text-[11px] font-bold">TOTAL</td>'+
                '<td class="py-2 px-2 text-right text-sm font-extrabold">'+fM(g.total)+'</td>'+
              '</tr>'+
            '</tfoot>'+
          '</table>'+
        '</div>'+
      '</div>'+
      /* Clasificar */
      '<div class="px-5 py-3">'+
        '<div class="rounded-xl border border-slate-200 bg-slate-50 p-3">'+
          '<p class="text-xs font-bold text-navy-800 mb-2"><i class="fas fa-tags text-gold-500"></i> Clasificar este comprobante</p>'+
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">'+
            '<div><label class="lbl">Clasificación</label><select id="pvCl" class="inp text-xs">'+
              '<option value="NEGOCIO"'+(c==='NEGOCIO'?' selected':'')+'>Negocio (contabilidad)</option>'+
              '<option value="PERSONAL"'+(c==='PERSONAL'?' selected':'')+'>Gasto personal</option>'+
              '<option value="REVISAR"'+(c==='REVISAR'?' selected':'')+'>Por verificar</option></select></div>'+
            '<div><label class="lbl">Tipo gasto</label><select id="pvTipo" class="inp text-xs">'+tipoOpts+'</select></div>'+
            '<div id="pvCatW" class="'+(c==='PERSONAL'?'':'hidden')+'"><label class="lbl">Cat. personal</label><select id="pvCat" class="inp text-xs bg-amber-50">'+catOpts+'</select></div>'+
          '</div>'+
          '<button type="button" class="btn btn-n btn-sm mt-2" onclick="'+
            'var t=document.getElementById(\'pvCl\').value;'+
            'var tg=document.getElementById(\'pvTipo\').value;'+
            'setClasifCompra('+g.id+',t);'+
            'setTipoGastoCompra('+g.id+',tg);'+
            'if(t===\'PERSONAL\'){var cat=document.getElementById(\'pvCat\').value;if(cat)setCatCompra('+g.id+',cat)}'+
            'document.getElementById(\'modalPrevCompra\').remove()'+
          '"><i class="fas fa-check"></i> Aplicar clasificación</button>'+
        '</div>'+
      '</div>'+
      /* Footer actions */
      '<div class="px-5 pb-5 flex flex-wrap gap-2">'+
        (g.claveAcceso?'<button type="button" class="btn btn-o btn-sm" onclick="navigator.clipboard.writeText(\''+String(g.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i> Copiar clave</button>':'')+
        '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove();adjuntarXmlCompra('+g.id+')"><i class="fas fa-file-code"></i> '+(g.xmlRaw||lineasArr.length?'Actualizar XML':'Cargar XML/RIDE')+'</button>'+
        '<button type="button" class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar este comprobante?\')){delCompra('+g.id+');document.getElementById(\'modalPrevCompra\').remove()}"><i class="fas fa-trash"></i> Eliminar</button>'+
      '</div>'+
    '</div>'+
  '</div>';
  document.body.insertAdjacentHTML('beforeend',html);
  var cl=document.getElementById('pvCl');
  if(cl)cl.addEventListener('change',function(){
    var w=document.getElementById('pvCatW');if(w)w.classList.toggle('hidden',cl.value!=='PERSONAL');
  });
};

window.adjuntarXmlCompra=function(id){
  var inp=document.createElement('input');inp.type='file';inp.accept='.xml,text/xml,application/xml';
  inp.onchange=async function(){
    if(!inp.files||!inp.files[0])return;
    try{
      var text=await inp.files[0].text();
      var g=activeCli.contData.compras.find(function(x){return x.id==id||String(x.id)===String(id)});
      if(!g)return;
      g.xmlRaw=text;
      try{
        if(typeof parseFacturaXmlSRI==='function'){
          var rec=parseFacturaXmlSRI(text);
          if(rec.lineas&&rec.lineas.length)g.lineas=rec.lineas;
          if(rec.claveAcceso)g.claveAcceso=rec.claveAcceso;
          if(rec.base!=null){g.base=rec.base;g.base0=rec.base0||0;g.iva=rec.iva;g.total=rec.total}
          if(rec.num)g.num=rec.num;
        }
      }catch(e){console.warn(e)}
      sv();rCompras();toast('XML/RIDE cargado');previewCompra(id);
    }catch(e){toast('No se pudo leer el XML',true)}
  };
  inp.click();
};

document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){var m=document.getElementById('modalPrevCompra');if(m)m.remove()}
});

console.log('JAVTEFA v6.39 preview compra tipo factura OK');
})();
;
/* ==== bloque original: lineas 12784-13245 ==== */
/* ===== V6.41 · Conciliación bancaria AUTOMÁTICA ===== */
(function(){
function parseNum(s){
  if(s==null||s==='')return 0;
  s=String(s).trim().replace(/[$]/g,'').replace(/\s/g,'');
  // 1.234,56 vs 1,234.56
  if(/,\d{2}$/.test(s)&&s.indexOf('.')>=0)s=s.replace(/\./g,'').replace(',','.');
  else if(/,\d{2}$/.test(s))s=s.replace(',','.');
  else s=s.replace(/,/g,'');
  var n=parseFloat(s);return isNaN(n)?0:n;
}
function parseFechaFlex(s){
  if(!s)return '';
  s=String(s).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
  var m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if(m){
    var y=m[3].length===2?'20'+m[3]:m[3];
    return y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  }
  if(/^\d{8}$/.test(s))return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
  return s.slice(0,10);
}
function daysBetween(a,b){
  var d1=new Date(a+'T12:00:00'),d2=new Date(b+'T12:00:00');
  return Math.abs((d1-d2)/864e5);
}
function detectSep(line){
  if((line.match(/\t/g)||[]).length>=2)return '\t';
  if((line.match(/;/g)||[]).length>=2)return ';';
  if((line.match(/\|/g)||[]).length>=2)return '|';
  return ',';
}

/** Parse extracto CSV/TXT → [{fecha,desc,debito,credito,monto,saldo}] */
window.parseExtractoBanco=function(text){
  var lines=text.split(/\r?\n/).map(function(l){return l.trim()}).filter(Boolean);
  if(!lines.length)return[];
  var sep=detectSep(lines[0]);
  var rows=lines.map(function(l){return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')})});
  var head=rows[0].map(function(h){return h.toLowerCase()});
  var isHead=/fecha|date|descrip|detalle|debito|crédito|credito|cargo|abono|monto|valor|saldo|referencia/.test(head.join(' '));
  var start=isHead?1:0;
  function col(names){
    for(var i=0;i<names.length;i++){
      var j=head.findIndex(function(h){return h.indexOf(names[i])>=0});
      if(j>=0)return j;
    }
    return -1;
  }
  var iF=isHead?col(['fecha','date','f.']):-1;
  var iD=isHead?col(['descrip','detalle','concepto','referencia','glosa','movimiento']):-1;
  var iDeb=isHead?col(['debito','débito','cargo','retiro','egreso','salida']):-1;
  var iCred=isHead?col(['credito','crédito','abono','deposito','depósito','ingreso','entrada']):-1;
  var iMonto=isHead?col(['monto','valor','importe','amount']):-1;
  var iSaldo=isHead?col(['saldo','balance']):-1;

  var out=[];
  for(var r=start;r<rows.length;r++){
    var p=rows[r];if(!p||!p.length)continue;
    var fecha='',desc='',deb=0,cred=0,saldo=null;
    if(isHead){
      fecha=parseFechaFlex(iF>=0?p[iF]:'');
      desc=iD>=0?p[iD]:(p[1]||'');
      deb=iDeb>=0?parseNum(p[iDeb]):0;
      cred=iCred>=0?parseNum(p[iCred]):0;
      if(!deb&&!cred&&iMonto>=0){
        var m=parseNum(p[iMonto]);
        if(m<0)deb=Math.abs(m);else cred=m;
      }
      if(iSaldo>=0)saldo=parseNum(p[iSaldo]);
    }else{
      // heurística: buscar fecha y números
      for(var k=0;k<p.length;k++){
        if(!fecha&&(/\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(p[k])||/^\d{4}-\d{2}-\d{2}/.test(p[k])))fecha=parseFechaFlex(p[k]);
      }
      var nums=[];
      for(var k=0;k<p.length;k++){
        var n=parseNum(p[k]);
        if(n&&String(p[k]).match(/\d/))nums.push({k:k,n:n});
      }
      desc=p.filter(function(x,i){return i>0&&!/^\d+([.,]\d+)?$/.test(x.replace(/\s/g,''))}).slice(0,3).join(' ')||p[1]||'';
      if(nums.length>=2){deb=nums[0].n>0&&nums[1].n>=0?nums[0].n:0;cred=nums.length>1?nums[1].n:0;}
      else if(nums.length===1){if(nums[0].n<0)deb=Math.abs(nums[0].n);else cred=nums[0].n;}
      if(nums.length)saldo=nums[nums.length-1].n;
    }
    if(!fecha&&!deb&&!cred)continue;
    out.push({fecha:fecha||'',desc:desc||'',debito:deb,credito:cred,monto:cred-deb,saldo:saldo,matched:null,matchLabel:'',tipoMatch:''});
  }
  return out;
};

/** Candidatos ERP: ventas cobradas, compras pagadas, asientos banco */
function candidatosERP(){
  if(!activeCli)return[];
  var d=activeCli.contData,list=[];
  (d.ventas||[]).forEach(function(v){
    if(v.estado==='ANULADA')return;
    var mon=+(v.cobrado||v.total||0);
    if(mon<=0)return;
    list.push({tipo:'VENTA',id:v.id,fecha:v.fecha,monto:mon,desc:(v.cliente||'')+' · '+(v.num||''),dir:'IN'});
  });
  (d.compras||[]).forEach(function(g){
    if((typeof clasifDe==='function'?clasifDe(g):g.clasificacion)==='PERSONAL')return;
    var mon=+(g.total||0);
    if(mon<=0)return;
    var pago=(g.pago||'').toLowerCase();
    // pagos bancarios o todos como posible egreso
    list.push({tipo:'COMPRA',id:g.id,fecha:g.fecha,monto:mon,desc:(g.prov||'')+' · '+(g.num||''),dir:'OUT'});
  });
  (d.asientos||[]).forEach(function(a){
    (a.detalle||a.lineas||[]).forEach(function(l){
      var cta=(l.cuenta||l.nom||'').toLowerCase();
      if(cta.indexOf('banco')<0&&cta.indexOf('caja ahorros')<0&&cta.indexOf('cta cte')<0)return;
      var debe=+(l.debe||0),haber=+(l.haber||0);
      if(debe>0)list.push({tipo:'ASIENTO',id:a.id,fecha:a.fecha,monto:debe,desc:(a.glosa||a.desc||'Asiento')+' (debe)',dir:'IN'});
      if(haber>0)list.push({tipo:'ASIENTO',id:a.id,fecha:a.fecha,monto:haber,desc:(a.glosa||a.desc||'Asiento')+' (haber)',dir:'OUT'});
    });
  });
  // arqueos / cierres si existen
  (d.arqueos||d.cierresCaja||[]).forEach(function(x){
    var mon=+(x.total||x.efectivo||x.deposito||0);
    if(mon>0)list.push({tipo:'CAJA',id:x.id,fecha:x.fecha,monto:mon,desc:'Depósito/cierre caja',dir:'IN'});
  });
  return list;
}

/** Normaliza texto bancario para comparar */
function normTxt(s){
  return String(s||'').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9\s]/g,' ')
    .replace(/\b(pago|transferencia|transf|deposito|dep|comision|iva|banco|cuenta|pago\s*servicios|spi|bce)\b/g,' ')
    .replace(/\s+/g,' ').trim();
}
/** Extrae posibles referencias: secuencial factura, RUC/cédula, nros largos */
function extraerRefs(s){
  s=String(s||'');
  var refs=new Set();
  // factura 001-001-000000123 o 000000123
  (s.match(/\b\d{3}-\d{3}-\d{6,9}\b/g)||[]).forEach(function(x){refs.add(x);refs.add(x.replace(/\D/g,'').slice(-9))});
  (s.match(/\b\d{6,9}\b/g)||[]).forEach(function(x){refs.add(x)});
  // RUC 13 / cédula 10
  (s.match(/\b\d{13}\b/g)||[]).forEach(function(x){refs.add(x)});
  (s.match(/\b\d{10}\b/g)||[]).forEach(function(x){refs.add(x)});
  // clave acceso trozos
  (s.match(/\b\d{20,49}\b/g)||[]).forEach(function(x){refs.add(x.slice(-9));refs.add(x.slice(24,39))});
  return refs;
}
/** Similitud de tokens 0..1 */
function simTokens(a,b){
  a=normTxt(a);b=normTxt(b);
  if(!a||!b)return 0;
  if(a===b)return 1;
  if(a.indexOf(b)>=0||b.indexOf(a)>=0)return 0.85;
  var ta=a.split(' ').filter(function(t){return t.length>2});
  var tb=b.split(' ').filter(function(t){return t.length>2});
  if(!ta.length||!tb.length)return 0;
  var inter=0;
  ta.forEach(function(t){if(tb.indexOf(t)>=0)inter++});
  return inter/(Math.max(ta.length,tb.length));
}
function scoreMatch(mov,c,tolD,tolM){
  var dir=mov.credito>0?'IN':(mov.debito>0?'OUT':'');
  var monto=mov.credito>0?mov.credito:mov.debito;
  if(!monto||!mov.fecha)return null;
  if(dir&&c.dir&&c.dir!==dir)return null;
  var dd=daysBetween(mov.fecha,c.fecha);
  if(dd>tolD)return null;
  var dm=Math.abs(monto-c.monto);
  // tolerancia relativa 0.1% además de absoluta
  var tol=Math.max(tolM, c.monto*0.001);
  if(dm>tol)return null;

  // score base 0..100 (mayor = mejor)
  var score=0;
  // monto exacto
  if(dm<0.005)score+=50;
  else if(dm<=0.05)score+=40;
  else if(dm<=tolM)score+=25;
  else score+=15;
  // fecha
  if(dd===0)score+=25;
  else if(dd===1)score+=18;
  else if(dd<=3)score+=10;
  else score+=Math.max(0,8-dd);

  // referencias numéricas compartidas
  var refsM=extraerRefs(mov.desc);
  var refsC=extraerRefs(c.desc+(c.num||'')+(c.ident||''));
  var refHit=0;
  refsM.forEach(function(r){if(refsC.has(r)&&String(r).length>=6)refHit++});
  if(refHit)score+=30+Math.min(refHit,3)*5;

  // texto
  var sim=simTokens(mov.desc,c.desc);
  score+=Math.round(sim*20);

  // tipo preferido: asiento banco > venta/compra
  if(c.tipo==='ASIENTO')score+=3;
  if(c.tipo==='VENTA'&&dir==='IN')score+=2;
  if(c.tipo==='COMPRA'&&dir==='OUT')score+=2;

  // penalizar montos muy distintos en % aunque pasen tol
  if(c.monto>0)score-=Math.min(15,(dm/c.monto)*100);

  return {score:score,dd:dd,dm:dm,sim:sim,refHit:refHit};
}

/**
 * Emparejamiento global: ordena pares por score y asigna sin reutilizar candidatos.
 * Evita que un movimiento "robe" el match de otro con mejor afinidad.
 */
window.conciliarExtractoAuto=function(extracto){
  var tolD=+(document.getElementById('cnTolDias')||{}).value||3;
  var tolM=+(document.getElementById('cnTolMonto')||{}).value||0.05;
  var cands=candidatosERP();
  // enriquecer candidatos con num/ident si existen en origen
  cands=cands.map(function(c){
    try{
      if(c.tipo==='VENTA'){
        var v=(activeCli.contData.ventas||[]).find(function(x){return x.id===c.id});
        if(v){c.num=v.num;c.ident=v.ident;c.desc=(v.cliente||'')+' '+(v.num||'')+' '+(v.ident||'')}
      }
      if(c.tipo==='COMPRA'){
        var g=(activeCli.contData.compras||[]).find(function(x){return x.id===c.id});
        if(g){c.num=g.num;c.ident=g.provIdent;c.desc=(g.prov||'')+' '+(g.num||'')+' '+(g.provIdent||'')+' '+(g.claveAcceso||'')}
      }
    }catch(e){}
    return c;
  });

  extracto.forEach(function(m){m.matched=null;m.matchLabel='';m.tipoMatch='';m.conf=0;m.matchScore=0});

  // Generar todos los pares viables
  var pairs=[];
  extracto.forEach(function(mov,mi){
    var monto=mov.credito>0?mov.credito:mov.debito;
    if(!monto||!mov.fecha)return;
    cands.forEach(function(c,ci){
      var sc=scoreMatch(mov,c,tolD,tolM);
      if(sc&&sc.score>=35){ // umbral mínimo de confianza
        pairs.push({mi:mi,ci:ci,mov:mov,c:c,sc:sc});
      }
    });
  });
  // Ordenar por score descendente
  pairs.sort(function(a,b){return b.sc.score-a.sc.score});

  var usedM={},usedC={};
  pairs.forEach(function(p){
    if(usedM[p.mi]||usedC[p.c.tipo+':'+p.c.id])return;
    // umbrales por nivel
    var conf=p.sc.score>=75?'ALTA':(p.sc.score>=55?'MEDIA':'BAJA');
    if(conf==='BAJA'&&p.sc.refHit<1&&p.sc.sim<0.3&&p.sc.dd>1)return; // demasiado débil
    usedM[p.mi]=1;
    usedC[p.c.tipo+':'+p.c.id]=1;
    var mov=p.mov;
    mov.matched=p.c;
    mov.tipoMatch='MATCH';
    mov.conf=conf;
    mov.matchScore=Math.round(p.sc.score);
    mov.matchLabel=p.c.tipo+' · '+p.c.desc+' · '+fM(p.c.monto)+
      ' · '+conf+' ('+mov.matchScore+'%)'+
      (p.sc.dd?' · ±'+p.sc.dd+'d':'')+
      (p.sc.refHit?' · ref✓':'');
  });

  extracto.forEach(function(mov){
    if(mov.matched)return;
    var dir=mov.credito>0?'IN':(mov.debito>0?'OUT':'');
    // comisiones bancarias típicas
    var d=normTxt(mov.desc);
    if(/comision|cargo por|mantenimiento|impuesto.*salida|isd/.test(d)&&mov.debito>0){
      mov.tipoMatch='COMISION';
      mov.matchLabel='Posible comisión / cargo bancario';
      return;
    }
    if(/interes|rendimiento|acredita/.test(d)&&mov.credito>0){
      mov.tipoMatch='INTERES';
      mov.matchLabel='Posible interés / rendimiento';
      return;
    }
    mov.tipoMatch=dir==='IN'?'TRANSITO':'PENDIENTE';
    mov.matchLabel=dir==='IN'?'Sin match → depósito en tránsito?':'Sin match → cheque/egreso pendiente?';
  });
  return extracto;
};

window.importarExtractoBanco=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=document.getElementById('cnExtFile');
  if(!inp||!inp.files||!inp.files[0]){toast('Seleccione archivo de extracto',true);return}
  var text=await inp.files[0].text();
  var extracto=parseExtractoBanco(text);
  if(!extracto.length){toast('No se leyeron movimientos del extracto',true);return}
  extracto=conciliarExtractoAuto(extracto);
  // guardar en memoria cliente
  ensure(activeCli);
  activeCli.contData.extractoBancario=extracto;
  activeCli.contData.extractoBancarioMeta={
    archivo:inp.files[0].name,
    fecha:new Date().toISOString(),
    n:extracto.length
  };
  // saldo banco = último saldo del extracto si existe
  var lastSaldo=null;
  for(var i=extracto.length-1;i>=0;i--){
    if(extracto[i].saldo!=null&&!isNaN(extracto[i].saldo)){lastSaldo=extracto[i].saldo;break}
  }
  if(lastSaldo!=null&&document.getElementById('cnSaldoBanco')){
    document.getElementById('cnSaldoBanco').value=lastSaldo.toFixed(2);
  }
  // fecha extracto = última fecha
  var lastF=extracto[extracto.length-1].fecha;
  if(lastF&&document.getElementById('cnFecha'))document.getElementById('cnFecha').value=lastF;

  renderExtractoTabla(extracto);
  try{calcConcB()}catch(e){}
  sv();
  var nM=extracto.filter(function(x){return x.tipoMatch==='MATCH'}).length;
  var nA=extracto.filter(function(x){return x.tipoMatch==='MATCH'&&x.conf==='ALTA'}).length;
  var nT=extracto.filter(function(x){return x.tipoMatch==='TRANSITO'}).length;
  var nP=extracto.filter(function(x){return x.tipoMatch==='PENDIENTE'}).length;
  var nCo=extracto.filter(function(x){return x.tipoMatch==='COMISION'}).length;
  var nIn=extracto.filter(function(x){return x.tipoMatch==='INTERES'}).length;
  var box=document.getElementById('cnAutoResumen');
  if(box)box.innerHTML='<div class="p-3 rounded-lg bg-slate-50 border text-xs">'+
    '<b>'+extracto.length+'</b> movimientos · '+
    '<span class="text-emerald-700 font-semibold">'+nM+' emparejados</span> ('+nA+' alta conf.) · '+
    '<span class="text-sky-700">'+nT+' tránsito</span> · '+
    '<span class="text-amber-700">'+nP+' pendientes</span> · '+
    '<span class="text-slate-600">'+nCo+' comisiones</span> · '+
    '<span class="text-slate-600">'+nIn+' intereses</span>'+
    (lastSaldo!=null?' · Saldo extracto: <b>'+fM(lastSaldo)+'</b>':'')+
    '</div>';
  bit('Importó extracto bancario',inp.files[0].name+' · '+nM+' matches');
  toast('Extracto: '+nM+' emparejados de '+extracto.length);
};

window.renderExtractoTabla=function(extracto){
  var tb=document.getElementById('cnExtTabla');
  if(!tb)return;
  extracto=extracto||(activeCli&&activeCli.contData.extractoBancario)||[];
  tb.innerHTML=extracto.map(function(m,i){
    var badge=m.tipoMatch==='MATCH'
      ?('<span class="badge '+(m.conf==='ALTA'?'b-ok':(m.conf==='MEDIA'?'b-i':'b-w'))+'">Match '+(m.conf||'')+(m.matchScore?' '+m.matchScore:'')+'</span>')
      :(m.tipoMatch==='COMISION'?'<span class="badge b-w">Comisión</span>'
      :(m.tipoMatch==='INTERES'?'<span class="badge b-i">Interés</span>'
      :(m.tipoMatch==='TRANSITO'?'<span class="badge b-i">Tránsito</span>'
      :'<span class="badge b-w">Pendiente</span>')));
    return '<tr>'+
      '<td class="whitespace-nowrap">'+(m.fecha||'—')+'</td>'+
      '<td class="max-w-[180px] truncate" title="'+(m.desc||'')+'">'+(m.desc||'—')+'</td>'+
      '<td class="text-right">'+(m.debito?fM(m.debito):'—')+'</td>'+
      '<td class="text-right">'+(m.credito?fM(m.credito):'—')+'</td>'+
      '<td>'+badge+'</td>'+
      '<td class="text-[10px] text-slate-600">'+(m.matchLabel||'')+'</td>'+
      '<td><button class="btn btn-o btn-sm" title="Forzar tránsito" onclick="marcarMovExtracto('+i+',\'TRANSITO\')">T</button> '+
          '<button class="btn btn-o btn-sm" title="Forzar pendiente" onclick="marcarMovExtracto('+i+',\'PENDIENTE\')">P</button></td>'+
    '</tr>';
  }).join('')||'<tr><td colspan="7" class="text-slate-400">Sin extracto cargado</td></tr>';
};

window.marcarMovExtracto=function(i,tipo){
  if(!activeCli||!activeCli.contData.extractoBancario)return;
  var m=activeCli.contData.extractoBancario[i];
  if(!m)return;
  m.tipoMatch=tipo;m.matched=null;
  m.matchLabel=tipo==='TRANSITO'?'Marcado tránsito':'Marcado pendiente';
  renderExtractoTabla(activeCli.contData.extractoBancario);
  sv();
};

/** Llena depósitos en tránsito y cheques pendientes desde el extracto */
window.aplicarSugerenciasConcB=function(){
  if(!activeCli)return;
  var ext=activeCli.contData.extractoBancario||[];
  if(!ext.length){toast('Importe primero un extracto',true);return}
  var depsBox=document.getElementById('cnDepsBox');
  var cheqBox=document.getElementById('cnCheqBox');
  if(depsBox)depsBox.innerHTML='';
  if(cheqBox)cheqBox.innerHTML='';

  // Créditos del extracto sin match = ya están en banco pero no en libros? 
  // Convención clásica:
  // - Depósitos en tránsito: en LIBROS (cobros) pero NO en extracto aún → candidatos ERP IN sin match
  // - Cheques pendientes: en LIBROS (pagos) pero NO cobrados en banco → candidatos OUT sin match
  // También: movimientos extracto sin match pueden ser comisiones (débito) o intereses (crédito)

  var tolD=+(document.getElementById('cnTolDias')||{}).value||3;
  var tolM=+(document.getElementById('cnTolMonto')||{}).value||0.05;
  var matchedIds={};
  ext.forEach(function(m){if(m.matched)matchedIds[m.matched.tipo+':'+m.matched.id]=1});

  var cands=candidatosERP();
  var nDep=0,nCheq=0,nCom=0,nInt=0;

  // ERP sin match
  cands.forEach(function(c){
    if(matchedIds[c.tipo+':'+c.id])return;
    var id='auto_'+c.tipo+'_'+c.id;
    if(c.dir==='IN'&&depsBox){
      depsBox.insertAdjacentHTML('beforeend',
        '<div class="grid grid-cols-4 gap-2 items-center" data-row="'+id+'">'+
        '<input type="date" class="inp text-xs" value="'+(c.fecha||'')+'">'+
        '<input class="inp text-xs" value="'+String(c.desc||'Depósito').replace(/"/g,'&quot;')+'">'+
        '<input type="number" step="0.01" class="inp text-xs" value="'+c.monto.toFixed(2)+'" oninput="calcConcB()">'+
        '<button type="button" class="btn btn-d btn-sm" onclick="this.parentElement.remove();calcConcB()"><i class="fas fa-times"></i></button></div>');
      nDep++;
    }
    if(c.dir==='OUT'&&cheqBox){
      cheqBox.insertAdjacentHTML('beforeend',
        '<div class="grid grid-cols-4 gap-2 items-center" data-row="'+id+'">'+
        '<input type="date" class="inp text-xs" value="'+(c.fecha||'')+'">'+
        '<input class="inp text-xs" value="'+String(c.desc||'Cheque/pago').replace(/"/g,'&quot;')+'">'+
        '<input type="number" step="0.01" class="inp text-xs" value="'+c.monto.toFixed(2)+'" oninput="calcConcB()">'+
        '<button type="button" class="btn btn-d btn-sm" onclick="this.parentElement.remove();calcConcB()"><i class="fas fa-times"></i></button></div>');
      nCheq++;
    }
  });

  // Extracto: comisiones / intereses detectados + otros sin match
  var debExtra=0,credExtra=0;
  ext.forEach(function(m){
    if(m.tipoMatch==='MATCH')return;
    if(m.tipoMatch==='COMISION'||(m.debito>0&&m.tipoMatch!=='PENDIENTE'))debExtra+=m.debito;
    else if(m.tipoMatch==='INTERES')credExtra+=m.credito;
    else if(m.tipoMatch==='TRANSITO'){/* no sumar a otros créditos: van a depósitos si aplica */}
    else if(m.debito>0)debExtra+=m.debito;
    else if(m.credito>0&&m.tipoMatch!=='TRANSITO')credExtra+=m.credito;
  });
  var oDeb=document.getElementById('cnOtrosDeb');
  var oCred=document.getElementById('cnOtrosCred');
  if(oDeb&&debExtra){oDeb.value=debExtra.toFixed(2);nCom++}
  if(oCred&&credExtra){oCred.value=credExtra.toFixed(2);nInt++}

  calcConcB();
  toast('Sugerencias: '+nDep+' depósitos tránsito · '+nCheq+' cheques/pagos · comisiones/intereses del extracto');
  bit('Aplicó sugerencias conciliación',nDep+' dep · '+nCheq+' cheq');
};

// Al abrir módulo, mostrar extracto guardado
var _navC=window.navCli;
window.navCli=function(e,s){
  var r=typeof _navC==='function'?_navC.apply(this,arguments):undefined;
  if(s==='cConcB'){
    setTimeout(function(){
      try{
        rConcB();
        if(activeCli&&activeCli.contData.extractoBancario)
          renderExtractoTabla(activeCli.contData.extractoBancario);
      }catch(err){}
    },40);
  }
  return r;
};

console.log('JAVTEFA v6.42 matching bancario mejorado OK');
})();
