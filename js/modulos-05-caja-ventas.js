/* js/modulos-05-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 14865-15315 ==== */
/* ===== V6.47 · Activo Fijo vs Inventario · Preview detalle · Situación Inicial · Cruce contable ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var _r = function(x){ return Math.round((+x+Number.EPSILON)*100)/100; };
var f = function(x){ return typeof fM==='function' ? fM(x) : (+x||0).toFixed(2); };

/* ---- Catálogo: asegurar cuentas de activo ---- */
function ensureCuentasActivo(){
  if(!activeCli) return;
  if(typeof ensure==='function') ensure(activeCli);
  if(typeof ensureCatalogoCompleto==='function') try{ ensureCatalogoCompleto(); }catch(e){}
  var cat = activeCli.contData.catalogo = activeCli.contData.catalogo || [];
  var needed = [
    {cod:'1.1.04', nom:'Inventario', tipo:'Activo'},
    {cod:'1.2.01', nom:'Propiedad Planta y Equipo', tipo:'Activo'},
    {cod:'1.2.02', nom:'Depreciación Acumulada PPE', tipo:'Activo'}
  ];
  needed.forEach(function(n){
    if(!cat.some(function(c){ return c.nom===n.nom; })) cat.push(n);
  });
}

/* ---- Mapeo tipo gasto → cuenta contable (cruce a Balance) ---- */
window.ctaGasto = function(t){
  t = String(t||'');
  var tl = t.toLowerCase();
  if(/activo\s*fijo|ppe|propiedad|planta|equipo|mueble|veh[ií]culo|maquin/.test(tl)) return 'Propiedad Planta y Equipo';
  if(/inventario|mercader|stock|activo\s*\/\s*inventario/.test(tl)) return 'Inventario';
  if(tl.indexOf('administrativo')>=0) return 'Gasto Administrativo';
  if(tl.indexOf('ventas')>=0 && tl.indexOf('costo')<0) return 'Gasto de Ventas';
  if(tl.indexOf('financiero')>=0) return 'Gasto Financiero';
  if(tl.indexOf('corriente')>=0) return 'Gasto Corriente';
  if(tl.indexOf('costo')>=0) return 'Costo de Ventas';
  if(tl.indexOf('sueldo')>=0 || tl.indexOf('personal s')>=0) return 'Gasto Sueldos';
  if(tl.indexOf('deprec')>=0) return 'Depreciación';
  if(tl.indexOf('activo')>=0) return 'Propiedad Planta y Equipo'; // genérico → AF
  return 'Gasto Operativo';
};

/* ---- Contabilizar compra con cruce correcto ---- */
window.contabilizarCompra = function(g){
  if(!g || !activeCli) return;
  ensureCuentasActivo();
  var hab = g.pago==='Crédito' ? 'Cuentas por Pagar' : (g.pago==='Efectivo' ? 'Caja' : 'Bancos');
  var cta = ctaGasto(g.tipoGasto);
  var base = _r((+g.base||0)+(+g.base0||0));
  var iva = _r(+g.iva||0);
  var total = _r(+g.total|| (base+iva));
  var L = [{cuenta:cta, debe:base, haber:0}];
  if(iva>0) L.push({cuenta:'IVA Compras (Crédito Tributario)', debe:iva, haber:0});
  L.push({cuenta:hab, debe:0, haber:total});
  if(typeof quitarAsientoCompra==='function') quitarAsientoCompra(g);
  if(typeof postAsiento==='function'){
    g.asientoId = postAsiento(g.fecha, 'Compra '+ (g.num||'') +' · '+ (g.prov||'') +' ['+cta+']', L, 'compra-'+g.id);
  }
  g.cuentaContable = cta;
};

/* ---- Tipos de gasto actualizados ---- */
window.TIPOS_GASTO_V47 = [
  'Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero',
  'Gasto Corriente','Costo de Ventas','Activo Fijo','Inventario','Gasto Personal SRI'
];

window.setTipoGastoCompra = function(id, v){
  if(!activeCli) return;
  var g = activeCli.contData.compras.find(function(x){ return x.id==id || String(x.id)===String(id); });
  if(!g) return;
  g.tipoGasto = v || 'Gasto Operativo';
  if((v||'').indexOf('Personal')>=0){
    g.clasificacion = 'PERSONAL'; g.gastoPersonal = true;
    try{ if(typeof quitarAsientoCompra==='function') quitarAsientoCompra(g); }catch(e){}
  } else {
    if(g.clasificacion==='PERSONAL' || g.gastoPersonal){
      g.clasificacion = 'NEGOCIO'; g.gastoPersonal = false; g.catPersonal = null;
    }
    if(g.clasificacion==='NEGOCIO' || !g.clasificacion){
      g.clasificacion = 'NEGOCIO';
      try{ contabilizarCompra(g); }catch(e){ console.warn(e); }
    }
  }
  if(typeof bit==='function') bit('Tipo gasto', (g.num||'')+' → '+v+' → '+ctaGasto(v));
  if(typeof sv==='function') sv();
  if(typeof rCompras==='function') rCompras();
  try{ if(typeof rBG==='function') rBG(); if(typeof rDiario==='function') rDiario(); }catch(e){}
  toast('Contabilizado en: '+ctaGasto(v));
};

/* ---- Preview compra CON DETALLE de líneas ---- */
window.previewCompra = function(id){
  if(!activeCli) return;
  var g = (activeCli.contData.compras||[]).find(function(x){ return x.id==id || String(x.id)===String(id); });
  if(!g){ toast('Compra no encontrada', true); return; }
  var c = typeof clasifDe==='function' ? clasifDe(g) : (g.clasificacion||'REVISAR');
  var lineasArr = g.lineas || [];
  // Si no hay líneas pero hay XML, intentar re-parsear
  if((!lineasArr || !lineasArr.length) && g.xmlRaw){
    try{
      var rec = typeof parseFacturaXmlSRI==='function' ? parseFacturaXmlSRI(g.xmlRaw) : null;
      if(rec && rec.lineas && rec.lineas.length){
        g.lineas = rec.lineas; lineasArr = rec.lineas;
        if(rec.base!=null && !g.base){ g.base=rec.base; g.base0=rec.base0; g.iva=rec.iva; g.total=rec.total; }
      }
    }catch(e){}
  }
  var lineasHtml = (lineasArr||[]).map(function(l, i){
    var cant = +(l.cant||l.cantidad||1);
    var pvp = +(l.pvp||l.precio||l.precioUnitario||0);
    var tot = +(l.total||l.precioTotalSinImpuesto||(cant*pvp));
    var cod = l.codigo||l.codigoPrincipal||'';
    var nom = l.nom||l.desc||l.descripcion||'Ítem';
    return '<tr class="border-b border-slate-100">'+
      '<td class="py-1.5 px-2 text-slate-400 text-[10px]">'+(i+1)+'</td>'+
      '<td class="py-1.5 px-2"><div class="text-xs text-navy-900 font-medium">'+nom+'</div>'+
        (cod?'<div class="text-[10px] text-slate-400 font-mono">'+cod+'</div>':'')+'</td>'+
      '<td class="py-1.5 px-2 text-right text-xs">'+cant+'</td>'+
      '<td class="py-1.5 px-2 text-right text-xs">'+f(pvp)+'</td>'+
      '<td class="py-1.5 px-2 text-right text-xs font-semibold">'+f(tot)+'</td></tr>';
  }).join('');
  if(!lineasHtml){
    // Detalle sintético desde totales
    var b15 = +g.base||0, b0 = +g.base0||0;
    lineasHtml = '';
    if(b15>0) lineasHtml += '<tr class="border-b border-slate-100"><td class="py-1.5 px-2 text-[10px] text-slate-400">1</td><td class="py-1.5 px-2 text-xs">Adquisición gravada 15%</td><td class="py-1.5 px-2 text-right text-xs">1</td><td class="py-1.5 px-2 text-right text-xs">'+f(b15)+'</td><td class="py-1.5 px-2 text-right text-xs font-semibold">'+f(b15)+'</td></tr>';
    if(b0>0) lineasHtml += '<tr class="border-b border-slate-100"><td class="py-1.5 px-2 text-[10px] text-slate-400">2</td><td class="py-1.5 px-2 text-xs">Adquisición tarifa 0% / exenta</td><td class="py-1.5 px-2 text-right text-xs">1</td><td class="py-1.5 px-2 text-right text-xs">'+f(b0)+'</td><td class="py-1.5 px-2 text-right text-xs font-semibold">'+f(b0)+'</td></tr>';
    if(!lineasHtml) lineasHtml = '<tr><td colspan="5" class="py-4 text-center text-slate-400 text-sm">Sin detalle de productos.<br><span class="text-xs">Cargue el <b>XML/RIDE</b> del SRI para ver descripción, cantidad y P.Unit.</span></td></tr>';
  }
  var subtotal = (lineasArr||[]).reduce(function(s,l){
    return s+(+(l.total||l.precioTotalSinImpuesto||((l.cant||1)*(l.pvp||l.precio||0)))||0);
  }, 0);
  if(!subtotal) subtotal = (+g.base||0)+(+g.base0||0);
  var badge = c==='PERSONAL'
    ? '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">PERSONAL'+(g.catPersonal?' · '+g.catPersonal:'')+'</span>'
    : (c==='REVISAR'
      ? '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">POR VERIFICAR</span>'
      : '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">NEGOCIO</span>');
  var ctaActual = g.cuentaContable || ctaGasto(g.tipoGasto);
  var tipos = window.TIPOS_GASTO_V47;
  var tipoOpts = tipos.map(function(t){
    return '<option value="'+t+'"'+((g.tipoGasto||'')===t?' selected':'')+'>'+t+'</option>';
  }).join('');
  if(g.tipoGasto && tipos.indexOf(g.tipoGasto)<0){
    tipoOpts = '<option value="'+g.tipoGasto+'" selected>'+g.tipoGasto+'</option>'+tipoOpts;
  }
  var catOpts = ['VIVIENDA','EDUCACION','SALUD','VESTIMENTA','ALIMENTACION','TURISMO'].map(function(cat){
    return '<option value="'+cat+'"'+(g.catPersonal===cat?' selected':'')+'>'+cat+'</option>';
  }).join('');

  var html =
  '<div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" style="background:rgba(15,23,42,.6);backdrop-filter:blur(3px)" id="modalPrevCompra" onclick="if(event.target===this)this.remove()">'+
    '<div class="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[94vh] overflow-auto">'+
      '<div class="px-5 pt-5 pb-3 border-b border-slate-100">'+
        '<div class="flex justify-between items-start gap-3">'+
          '<div><div class="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-0.5">Comprobante de compra</div>'+
            '<h3 class="text-lg font-extrabold text-navy-900 tracking-tight">Factura '+(g.num||'—')+'</h3>'+
            '<div class="mt-1 flex flex-wrap gap-1">'+badge+
              '<span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Cuenta: '+ctaActual+'</span></div>'+
          '</div>'+
          '<button type="button" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center" onclick="document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-times"></i></button>'+
        '</div></div>'+
      '<div class="px-5 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-b border-slate-100 bg-slate-50/80">'+
        '<div><div class="text-[10px] font-bold text-slate-400 uppercase mb-1">Proveedor</div>'+
          '<div class="font-semibold text-navy-900">'+(g.prov||'—')+'</div>'+
          '<div class="font-mono text-slate-600">'+(g.provIdent||'')+'</div></div>'+
        '<div><div class="text-[10px] font-bold text-slate-400 uppercase mb-1">Documento</div>'+
          '<div><span class="text-slate-500">Fecha:</span> <b>'+(g.fecha||'—')+'</b></div>'+
          '<div><span class="text-slate-500">Pago:</span> '+(g.pago||'—')+'</div>'+
          '<div class="font-mono text-[10px] break-all text-slate-700 mt-1">'+(g.claveAcceso||'—')+'</div></div>'+
      '</div>'+
      '<div class="px-5 py-3 grid grid-cols-3 gap-2">'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm"><div class="text-lg font-extrabold text-navy-900">'+f((+g.base||0)+(+g.base0||0))+'</div><div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Base</div></div>'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm"><div class="text-lg font-extrabold text-navy-900">'+f(g.iva)+'</div><div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">IVA</div></div>'+
        '<div class="rounded-xl border-2 border-amber-500 bg-amber-50/50 p-3 text-center shadow-sm"><div class="text-lg font-extrabold text-navy-900">'+f(g.total)+'</div><div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Total</div></div>'+
      '</div>'+
      /* DETALLE PRODUCTOS */
      '<div class="px-5 pb-2">'+
        '<div class="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">Detalle de productos / servicios</div>'+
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
              '<tr class="bg-slate-50 border-t"><td colspan="4" class="py-2 px-2 text-right text-[11px] text-slate-500">Subtotal ítems</td><td class="py-2 px-2 text-right text-xs font-semibold">'+f(subtotal)+'</td></tr>'+
              '<tr class="bg-slate-50"><td colspan="4" class="py-1 px-2 text-right text-[11px] text-slate-500">IVA</td><td class="py-1 px-2 text-right text-xs">'+f(g.iva)+'</td></tr>'+
              '<tr class="bg-navy-900 text-white"><td colspan="4" class="py-2 px-2 text-right text-[11px] font-bold">TOTAL</td><td class="py-2 px-2 text-right text-sm font-extrabold">'+f(g.total)+'</td></tr>'+
            '</tfoot></table></div></div>'+
      '<div class="px-5 py-3">'+
        '<div class="rounded-xl border border-slate-200 bg-slate-50 p-3">'+
          '<p class="text-xs font-bold text-navy-800 mb-2"><i class="fas fa-tags text-gold-500"></i> Clasificar · afecta Balance y Diario</p>'+
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">'+
            '<div><label class="lbl">Clasificación</label><select id="pvCl" class="inp text-xs">'+
              '<option value="NEGOCIO"'+(c==='NEGOCIO'?' selected':'')+'>Negocio (contabilidad)</option>'+
              '<option value="PERSONAL"'+(c==='PERSONAL'?' selected':'')+'>Gasto personal</option>'+
              '<option value="REVISAR"'+(c==='REVISAR'?' selected':'')+'>Por verificar</option></select></div>'+
            '<div><label class="lbl">Tipo / cuenta</label><select id="pvTipo" class="inp text-xs">'+tipoOpts+'</select></div>'+
            '<div id="pvCatW" class="'+(c==='PERSONAL'?'':'hidden')+'"><label class="lbl">Cat. personal</label><select id="pvCat" class="inp text-xs bg-amber-50"><option value="">—</option>'+catOpts+'</select></div>'+
          '</div>'+
          '<p class="text-[10px] text-slate-500 mt-1">Activo Fijo → PPE en Balance · Inventario → cuenta Inventario · Gastos → Estado de Resultados</p>'+
          '<button type="button" class="btn btn-n btn-sm mt-2" onclick="'+
            'var t=document.getElementById(\'pvCl\').value;'+
            'var tg=document.getElementById(\'pvTipo\').value;'+
            'if(typeof setClasifCompra===\'function\')setClasifCompra('+g.id+',t);'+
            'setTipoGastoCompra('+g.id+',tg);'+
            'if(t===\'PERSONAL\'){var cat=document.getElementById(\'pvCat\').value;if(cat&&typeof setCatCompra===\'function\')setCatCompra('+g.id+',cat)}'+
            'document.getElementById(\'modalPrevCompra\').remove()'+
          '"><i class="fas fa-check"></i> Aplicar y contabilizar</button>'+
        '</div></div>'+
      '<div class="px-5 pb-5 flex flex-wrap gap-2">'+
        (g.claveAcceso?'<button type="button" class="btn btn-o btn-sm" onclick="navigator.clipboard.writeText(\''+String(g.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i> Copiar clave</button>':'')+
        '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove();adjuntarXmlCompra('+g.id+')"><i class="fas fa-file-code"></i> '+(g.xmlRaw||lineasArr.length?'Actualizar XML':'Cargar XML/RIDE')+'</button>'+
        '<button type="button" class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar?\')){if(typeof delCompra===\'function\')delCompra('+g.id+');document.getElementById(\'modalPrevCompra\').remove()}"><i class="fas fa-trash"></i> Eliminar</button>'+
      '</div></div></div>';
  // quitar modal previo
  var old = document.getElementById('modalPrevCompra'); if(old) old.remove();
  document.body.insertAdjacentHTML('beforeend', html);
  var cl = document.getElementById('pvCl');
  if(cl) cl.addEventListener('change', function(){
    var w = document.getElementById('pvCatW'); if(w) w.classList.toggle('hidden', cl.value!=='PERSONAL');
  });
};

/* Mejorar adjuntarXmlCompra para guardar líneas siempre */
window.adjuntarXmlCompra = function(id){
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xml,text/xml,application/xml';
  inp.onchange = async function(){
    if(!inp.files||!inp.files[0]) return;
    try{
      var text = await inp.files[0].text();
      var g = activeCli.contData.compras.find(function(x){ return x.id==id||String(x.id)===String(id); });
      if(!g) return;
      g.xmlRaw = text;
      var rec = typeof parseFacturaXmlSRI==='function' ? parseFacturaXmlSRI(text) : null;
      if(rec){
        if(rec.lineas && rec.lineas.length) g.lineas = rec.lineas;
        if(rec.claveAcceso) g.claveAcceso = rec.claveAcceso;
        if(rec.base!=null){ g.base=rec.base; g.base0=rec.base0||0; g.iva=rec.iva; g.total=rec.total; }
        if(rec.num) g.num = rec.num;
      }
      if(typeof sv==='function') sv();
      if(typeof rCompras==='function') rCompras();
      toast('XML cargado · '+(g.lineas&&g.lineas.length ? g.lineas.length+' ítems' : 'sin líneas'));
      previewCompra(id);
    }catch(e){ toast('No se pudo leer el XML', true); console.warn(e); }
  };
  inp.click();
};

/* ---- Situación Inicial: inputs editables y cruce con Balance ---- */
window.rSituacionInicial = function(){
  if(!activeCli) return;
  ensureCuentasActivo();
  var si = activeCli.contData.situacionInicial = activeCli.contData.situacionInicial || { fecha:'', ejercicio:String(new Date().getFullYear()), saldos:{}, historial:[] };
  var cat = activeCli.contData.catalogo || [];
  var fechaEl = $('siFecha');
  if(fechaEl && !fechaEl.value) fechaEl.value = si.fecha || (new Date().getFullYear()+'-01-01');
  var ejEl = $('siEjercicio');
  if(ejEl && !ejEl.value) ejEl.value = si.ejercicio || String(new Date().getFullYear());

  function renderGrupo(tipo, containerId, totId){
    var box = $(containerId); if(!box) return 0;
    var cuentas = cat.filter(function(c){ return c.tipo===tipo; });
    var tot = 0;
    if(!cuentas.length){
      box.innerHTML = '<p class="text-xs text-amber-700">Sin cuentas de tipo '+tipo+'. Vaya a Catálogo de Cuentas.</p>';
      return 0;
    }
    box.innerHTML = cuentas.map(function(c){
      var val = +(si.saldos[c.nom]||0);
      tot += val;
      return '<div class="flex items-center gap-2 mb-1.5">'+
        '<label class="text-xs flex-1 truncate" title="'+c.cod+' '+c.nom+'"><span class="text-slate-400 font-mono text-[10px]">'+c.cod+'</span> '+c.nom+'</label>'+
        '<input type="number" step="0.01" min="0" class="inp text-xs text-right si-saldo" data-cta="'+c.nom.replace(/"/g,'&quot;')+'" data-tipo="'+tipo+'" value="'+(val||'')+'" placeholder="0.00" style="width:110px" oninput="recalcSitIni()" onchange="recalcSitIni()">'+
        '</div>';
    }).join('');
    var tEl = $(totId); if(tEl) tEl.textContent = f(tot);
    return tot;
  }
  var ta = renderGrupo('Activo','siActivos','siTotAct');
  var tp = renderGrupo('Pasivo','siPasivos','siTotPas');
  var tpat = renderGrupo('Patrimonio','siPatrimonio','siTotPat');
  var cuadre = $('siCuadre');
  if(cuadre){
    var ok = Math.abs(ta-(tp+tpat))<0.02;
    cuadre.innerHTML = ok
      ? '<span class="text-emerald-700"><i class="fas fa-check-circle"></i> Cuadra: Activo '+f(ta)+' = Pasivo+Pat. '+f(tp+tpat)+'</span>'
      : '<span class="text-red-600"><i class="fas fa-exclamation-triangle"></i> No cuadra · Dif. '+f(ta-tp-tpat)+'</span>';
  }
  // Evolución
  var evo = $('siEvolucion');
  if(evo){
    evo.innerHTML = cat.filter(function(c){ return c.tipo==='Activo'||c.tipo==='Pasivo'||c.tipo==='Patrimonio'; }).map(function(c){
      var ini = +(si.saldos[c.nom]||0);
      var act = 0;
      try{
        if(typeof saldoCta==='function'){
          var raw = saldoCta(c.nom);
          act = c.tipo==='Activo' ? raw : Math.abs(raw);
        }
      }catch(e){}
      var var_ = act - ini;
      var pct = ini ? ((var_/Math.abs(ini))*100).toFixed(1)+'%' : (act?'n/a':'—');
      return '<tr><td class="text-xs">'+c.nom+'</td>'+
        '<td class="text-right">'+f(ini)+'</td><td class="text-right">'+f(act)+'</td>'+
        '<td class="text-right '+(var_>0.005?'text-emerald-600':(var_<-0.005?'text-red-600':''))+'">'+f(var_)+'</td>'+
        '<td class="text-right text-xs">'+pct+'</td></tr>';
    }).join('') || '<tr><td colspan="5" class="text-slate-400">Guarde la apertura para ver evolución</td></tr>';
  }
  var hist = $('siHistorial');
  if(hist){
    var h = si.historial||[];
    hist.innerHTML = h.slice().reverse().map(function(x,i){
      return '<tr><td>'+x.fecha+'</td><td>'+x.ejercicio+'</td><td class="text-right">'+f(x.totAct)+'</td>'+
        '<td class="text-right">'+f(x.totPas)+'</td><td class="text-right">'+f(x.totPat)+'</td>'+
        '<td><button class="btn btn-o btn-sm" onclick="cargarSitIniHist('+i+')">Cargar</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="text-slate-400 text-sm">Sin aperturas guardadas aún</td></tr>';
  }
};

window.recalcSitIni = function(){
  var ta=0,tp=0,tpat=0;
  document.querySelectorAll('.si-saldo').forEach(function(inp){
    var v = +inp.value || 0;
    var t = inp.getAttribute('data-tipo');
    if(t==='Activo') ta+=v; else if(t==='Pasivo') tp+=v; else tpat+=v;
  });
  if($('siTotAct')) $('siTotAct').textContent = f(ta);
  if($('siTotPas')) $('siTotPas').textContent = f(tp);
  if($('siTotPat')) $('siTotPat').textContent = f(tpat);
  var cuadre = $('siCuadre');
  if(cuadre){
    var ok = Math.abs(ta-(tp+tpat))<0.02;
    cuadre.innerHTML = ok
      ? '<span class="text-emerald-700"><i class="fas fa-check-circle"></i> Cuadra · Activo '+f(ta)+' = '+f(tp+tpat)+'</span>'
      : '<span class="text-red-600"><i class="fas fa-exclamation-triangle"></i> Diferencia: '+f(ta-tp-tpat)+' — ajuste valores hasta que cuadre</span>';
  }
};

window.svSituacionInicial = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  ensureCuentasActivo();
  var si = activeCli.contData.situacionInicial = activeCli.contData.situacionInicial || {saldos:{}, historial:[]};
  var fecha = ($('siFecha')&&$('siFecha').value) || (new Date().getFullYear()+'-01-01');
  var ejercicio = ($('siEjercicio')&&$('siEjercicio').value) || String(new Date().getFullYear());
  var saldos = {}, ta=0, tp=0, tpat=0;
  var lineasDebe = [], lineasHaber = [];
  document.querySelectorAll('.si-saldo').forEach(function(inp){
    var cta = inp.getAttribute('data-cta');
    var tipo = inp.getAttribute('data-tipo');
    var v = _r(+inp.value || 0);
    saldos[cta] = v;
    if(v <= 0) return;
    if(tipo==='Activo'){ ta+=v; lineasDebe.push({cuenta:cta, debe:v, haber:0}); }
    else if(tipo==='Pasivo'){ tp+=v; lineasHaber.push({cuenta:cta, debe:0, haber:v}); }
    else { tpat+=v; lineasHaber.push({cuenta:cta, debe:0, haber:v}); }
  });
  if(ta===0 && tp===0 && tpat===0){ toast('Ingrese al menos un saldo', true); return; }
  if(Math.abs(ta-(tp+tpat)) >= 0.02){
    if(!confirm('No cuadra (dif. '+_r(ta-tp-tpat)+').\nActivo '+ta+' vs Pasivo+Pat '+_r(tp+tpat)+'.\n¿Guardar de todos modos?')) return;
  }
  si.fecha = fecha; si.ejercicio = ejercicio; si.saldos = saldos;
  // Quitar asiento apertura anterior
  if(si.asientoId){
    activeCli.contData.asientos = (activeCli.contData.asientos||[]).filter(function(a){ return a.id !== si.asientoId; });
  }
  // También limpiar otros asientos de apertura del mismo ejercicio
  activeCli.contData.asientos = (activeCli.contData.asientos||[]).filter(function(a){
    return !(a.ref && String(a.ref).indexOf('apertura-'+ejercicio)===0) && !(a.glosa && /ASIENTO DE APERTURA/i.test(a.glosa) && String(a.fecha||'').startsWith(ejercicio));
  });
  var lineas = lineasDebe.concat(lineasHaber);
  if(lineas.length && typeof postAsiento==='function'){
    si.asientoId = postAsiento(fecha, 'ASIENTO DE APERTURA · Situación inicial '+ejercicio, lineas, 'apertura-'+ejercicio);
  }
  si.historial = si.historial || [];
  si.historial.push({ fecha:fecha, ejercicio:ejercicio, totAct:ta, totPas:tp, totPat:tpat, saldos:Object.assign({},saldos) });
  if(typeof sv==='function') sv();
  if(typeof bit==='function') bit('Situación inicial', ejercicio+' Act '+ta);
  toast('Apertura guardada · se refleja en Balance y Diario');
  rSituacionInicial();
  try{ if(typeof rBG==='function') rBG(); if(typeof rDiario==='function') rDiario(); if(typeof rMayor==='function') rMayor(); }catch(e){}
};

/* ---- Recontabilizar compras existentes mal mapeadas ---- */
window.repararCruceComprasActivo = function(){
  if(!activeCli) return;
  ensureCuentasActivo();
  var n = 0;
  (activeCli.contData.compras||[]).forEach(function(g){
    var cl = typeof clasifDe==='function' ? clasifDe(g) : g.clasificacion;
    if(cl !== 'NEGOCIO') return;
    var tg = g.tipoGasto || '';
    // Migrar "Activo / Inventario" genérico → preguntar no, default Inventario si era ese texto
    if(/activo\s*\/\s*inventario/i.test(tg)){
      g.tipoGasto = 'Inventario';
      tg = 'Inventario';
    }
    var cta = ctaGasto(tg);
    if(g.cuentaContable !== cta || !g.asientoId){
      try{ contabilizarCompra(g); n++; }catch(e){}
    }
  });
  if(typeof sv==='function') sv();
  toast(n ? ('Recontabilizadas '+n+' compras → Balance actualizado') : 'Cruce de compras ya estaba al día');
  try{ if(typeof rBG==='function') rBG(); if(typeof rCompras==='function') rCompras(); }catch(e){}
};

/* Actualizar selects en rCompras */
var _selTipoOld = typeof selTipo === 'function' ? selTipo : null;
window.selTipo = function(g){
  var cur = g.tipoGasto || 'Gasto Operativo';
  // migrar etiqueta antigua
  if(/activo\s*\/\s*inventario/i.test(cur)) cur = 'Inventario';
  var opts = window.TIPOS_GASTO_V47.map(function(t){
    return '<option value="'+t+'"'+(cur===t?' selected':'')+'>'+t+'</option>';
  }).join('');
  if(cur && window.TIPOS_GASTO_V47.indexOf(cur)<0)
    opts = '<option value="'+cur+'" selected>'+cur+'</option>'+opts;
  return '<select class="inp text-xs" style="min-width:150px" onchange="setTipoGastoCompra('+g.id+',this.value)" title="Define la cuenta del Balance/ER">'+opts+'</select>';
};

// Hook nav + auto reparar al abrir compras/BG
var _nav47 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav47==='function' ? _nav47.apply(this, arguments) : undefined;
  if(s==='cSitIni') setTimeout(function(){ try{ rSituacionInicial(); }catch(err){ console.error(err);} }, 50);
  if(s==='cComp') setTimeout(function(){
    // asegurar opciones del select de alta
    var sel = document.getElementById('gTipoGasto');
    if(sel && !sel.querySelector('option[value="Activo Fijo"]')){
      var html = '';
      window.TIPOS_GASTO_V47.forEach(function(t){
        html += '<option value="'+t+'">'+t+(t==='Activo Fijo'?' (PPE)':'')+'</option>';
      });
      sel.innerHTML = html;
    }
  }, 60);
  if(s==='cBG') setTimeout(function(){ try{ repararCruceComprasActivo(); }catch(e){} }, 80);
  return r;
};

console.log('JAVTEFA v6.48 OK — Activo Fijo/Inventario · Preview detalle · Situación Inicial editable · Cruce Balance');
})();
