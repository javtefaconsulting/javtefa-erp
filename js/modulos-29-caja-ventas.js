/* js/modulos-29-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 22473-22773 ==== */
/* ===== JAVTEFA ERP v9.0 · PUNTO DE EQUILIBRIO Y PROYECCIÓN DE PRODUCCIÓN =====
   - Clasifica costos fijos vs variables de la ficha
   - Calcula PE en unidades e ingresos
   - Proyecta utilidad/pérdida para N unidades
   - Recomienda precio mínimo y cantidad mínima
   - Alertas si el plan de producción no cubre costos
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

/** Rubros fijos por unidad en ficha (se tratan como fijos del lote al proyectar × cantidad planificada? 
    En ficha están "por unidad de PT". Para PE:
    - Costo variable unitario = componentes (MP+insumos) + moDirecta + costosVariables + serv proporcionales opcionales
    - Costo fijo del periodo = se ingresa aparte en el panel PE (arriendo mensual, etc.) 
      + opcionalmente rubros fijos de ficha × 0 si ya están prorrateados
    Mejor modelo:
    - CVU = materiales + MO directa + costos variables (de ficha, por u)
    - CFU periodo = arriendo + luz + agua + MO indirecta + depreciación + costos fijos + otros (ingreso manual del periodo o suma de ficha × unidades de referencia)
    
    Usaremos:
    - De ficha: materiales (auto), CVU extras (moDirecta, costosVariables)
    - Fijos del periodo: panel editable (puede autollenar desde ficha × unidades de referencia o valores mensuales del usuario)
*/

window.desgloseFicha = function(ficha){
  if(!ficha || !activeCli) return { materiales:0, cvuExtra:0, cfuUnit:0, cvu:0, cfu:0 };
  var d = activeCli.contData;
  var materiales = 0;
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var cu = p ? (+p.costo||0) : (+c.costoUnit||0);
    materiales += (+c.cant||0) * cu;
  });
  materiales = r2(materiales);
  // Variables por unidad
  var cvuExtra = r2(
    (+ficha.moDirecta||0) +
    (+ficha.costosVariables||0) +
    (+ficha.manoObra||0) // legacy
  );
  // Fijos "por unidad" en ficha (si el usuario los cargó prorrateados)
  var cfuUnit = r2(
    (+ficha.moIndirecta||0) +
    (+ficha.servLuz||0) +
    (+ficha.servAgua||0) +
    (+ficha.servOtros||0) +
    (+ficha.arriendo||0) +
    (+ficha.costosFijos||0) +
    (+ficha.depreciacion||0) +
    (+ficha.otrosFab||0) +
    (+ficha.cif||0) // legacy
  );
  var cvu = r2(materiales + cvuExtra);
  return { materiales: materiales, cvuExtra: cvuExtra, cfuUnit: cfuUnit, cvu: cvu, totalUnit: r2(cvu + cfuUnit) };
};

/**
 * @param ficha
 * @param opts { precio, cantidad, fijosPeriodo, margenObjetivoPct }
 * fijosPeriodo: costos fijos del mes/periodo (si 0, usa cfuUnit * cantidad como aproximación de fijos absorbidos)
 */
window.analizarPuntoEquilibrio = function(ficha, opts){
  opts = opts || {};
  var dsg = window.desgloseFicha(ficha);
  var precio = +opts.precio || 0;
  var cant = Math.max(0, +opts.cantidad || 0);
  var fijosPeriodo = opts.fijosPeriodo;
  if(fijosPeriodo == null || fijosPeriodo === ''){
    // Si no hay fijos de periodo, usar fijos unitarios de ficha * cantidad planificada como "fijos a recuperar en este lote"
    // Mejor: fijos del periodo independientes. Si el usuario no ingresa, estimamos fijos del lote = cfuUnit * cant
    fijosPeriodo = r2(dsg.cfuUnit * (cant || 1));
  } else {
    fijosPeriodo = +fijosPeriodo || 0;
  }
  // Si la ficha ya trae fijos unitarios y además se ingresan fijos de periodo, no doble contar:
  // Modelo limpio: CVU = materiales + variables; CFU = fijosPeriodo (panel); los cfuUnit de ficha se suman a CFU del lote si "usarFijosFicha"
  if(opts.usarFijosFicha && cant > 0){
    fijosPeriodo = r2(fijosPeriodo + dsg.cfuUnit * cant);
  } else if(opts.usarFijosFicha && !cant){
    fijosPeriodo = r2(fijosPeriodo + dsg.cfuUnit);
  }

  var cvu = dsg.cvu;
  var margenUnit = r2(precio - cvu);
  var peUnidades = null;
  var peIngresos = null;
  if(margenUnit > 0.0001){
    peUnidades = Math.ceil(fijosPeriodo / margenUnit);
    peIngresos = r2(peUnidades * precio);
  }

  var ingresos = r2(precio * cant);
  var costoVarTotal = r2(cvu * cant);
  var costoTotal = r2(costoVarTotal + fijosPeriodo);
  var utilidad = r2(ingresos - costoTotal);
  var margenContribucion = r2(ingresos - costoVarTotal);
  var margenPct = ingresos > 0 ? r2((utilidad / ingresos) * 100) : 0;

  // Precio mínimo para PE exacto a esa cantidad
  var precioMinPE = cant > 0 ? r2((costoVarTotal + fijosPeriodo) / cant) : r2(cvu);
  // Precio para margen objetivo
  var margenObj = (+opts.margenObjetivoPct || 20) / 100;
  var precioObjetivo = cant > 0
    ? r2((costoVarTotal + fijosPeriodo) / cant / Math.max(0.01, (1 - margenObj)))
    : r2(cvu / Math.max(0.01, (1 - margenObj)));

  var alertas = [];
  var nivel = 'ok'; // ok | warn | danger

  if(precio <= 0){
    alertas.push({ tipo:'warn', msg:'Indique un precio de venta proyectado para calcular el punto de equilibrio.' });
    nivel = 'warn';
  } else if(margenUnit <= 0){
    alertas.push({ tipo:'danger', msg:'El precio ($'+precio.toFixed(2)+') no cubre el costo variable unitario ($'+cvu.toFixed(2)+'). Cada unidad genera pérdida. Suba el precio al menos a $'+(cvu+0.01).toFixed(2)+'.' });
    nivel = 'danger';
  } else {
    if(peUnidades != null && cant > 0 && cant < peUnidades){
      alertas.push({ tipo:'danger', msg:'Con '+cant+' unidades NO alcanza el punto de equilibrio ('+peUnidades+' u.). Faltan '+(peUnidades-cant)+' unidades o debe subir el precio.' });
      nivel = 'danger';
    } else if(peUnidades != null && cant > 0 && cant < peUnidades * 1.1){
      alertas.push({ tipo:'warn', msg:'Está justo en el borde del PE ('+peUnidades+' u.). Cualquier imprevisto puede generar pérdida.' });
      if(nivel==='ok') nivel = 'warn';
    }
    if(utilidad < 0 && cant > 0){
      alertas.push({ tipo:'danger', msg:'Proyección: pérdida de $'+Math.abs(utilidad).toFixed(2)+'. Precio mínimo para empatar: $'+precioMinPE.toFixed(2)+'.' });
      nivel = 'danger';
    } else if(utilidad >= 0 && cant > 0 && margenPct < (+opts.margenObjetivoPct || 20)){
      alertas.push({ tipo:'warn', msg:'Utilidad positiva ($'+utilidad.toFixed(2)+') pero margen '+margenPct+'% < objetivo '+(+opts.margenObjetivoPct||20)+'%. Precio sugerido para el objetivo: $'+precioObjetivo.toFixed(2)+'.' });
      if(nivel==='ok') nivel = 'warn';
    } else if(utilidad > 0 && cant > 0){
      alertas.push({ tipo:'ok', msg:'Plan viable: utilidad proyectada $'+utilidad.toFixed(2)+' ('+margenPct+'% sobre ventas).' });
    }
    if(peUnidades != null){
      alertas.push({ tipo:'info', msg:'Punto de equilibrio: '+peUnidades+' unidades · ingresos $'+(peIngresos||0).toFixed(2)+'.' });
    }
  }

  return {
    dsg: dsg,
    precio: precio,
    cant: cant,
    fijosPeriodo: r2(fijosPeriodo),
    cvu: cvu,
    margenUnit: margenUnit,
    peUnidades: peUnidades,
    peIngresos: peIngresos,
    ingresos: ingresos,
    costoVarTotal: costoVarTotal,
    costoTotal: costoTotal,
    utilidad: utilidad,
    margenContribucion: margenContribucion,
    margenPct: margenPct,
    precioMinPE: precioMinPE,
    precioObjetivo: precioObjetivo,
    alertas: alertas,
    nivel: nivel
  };
};

window.pintarPanelPE = function(){
  var host = $('pePanelHost');
  if(!host || !activeCli) return;
  var d = activeCli.contData;
  var fichas = d.fichasCosto || [];
  var optF = '<option value="">— Elegir ficha —</option>'+fichas.map(function(f){
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' (costo ~$'+(+f.costoUnit||0).toFixed(2)+')</option>';
  }).join('');

  host.innerHTML =
    '<div class="panel border-l-4 border-l-navy-700 mb-4">'+
    '<h3 class="font-semibold text-navy-800 mb-1"><i class="fas fa-balance-scale text-gold-500"></i> Punto de equilibrio y proyección de producción</h3>'+
    '<p class="text-[11px] text-slate-500 mb-3">Simule cuántas prendas fabricar y a qué precio vender. El sistema le avisa si no cubre costos o si debe ajustar precio/cantidad.</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-3">'+
    '<div class="md:col-span-2"><label class="lbl">Ficha de costo</label><select id="peFicha" class="inp" onchange="recalcPE()">'+optF+'</select></div>'+
    '<div><label class="lbl">Cant. a fabricar</label><input id="peCant" type="number" min="1" class="inp" value="100" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Precio venta $ / u</label><input id="pePrecio" type="number" step="0.01" class="inp" value="0" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Costos fijos del periodo $</label><input id="peFijos" type="number" step="0.01" class="inp" value="0" oninput="recalcPE()" title="Arriendo, luz, sueldos fijos del mes. Si deja 0, se usan los fijos prorrateados de la ficha × cantidad."></div>'+
    '<div><label class="lbl">Margen objetivo %</label><input id="peMargen" type="number" step="1" class="inp" value="20" oninput="recalcPE()"></div>'+
    '</div>'+
    '<label class="flex items-center gap-2 text-xs text-slate-600 mb-3"><input type="checkbox" id="peUsarFijosFicha" checked onchange="recalcPE()"> Sumar fijos de la ficha (luz, arriendo, MO indirecta…) × cantidad al periodo</label>'+
    '<div id="peResultado" class="text-sm"></div>'+
    '</div>';
  window.recalcPE();
};

window.recalcPE = function(){
  var box = $('peResultado');
  if(!box || !activeCli) return;
  var fid = ($('peFicha')||{}).value;
  if(!fid){
    box.innerHTML = '<p class="text-slate-400 text-xs">Seleccione una ficha de costo para proyectar.</p>';
    return;
  }
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); });
  if(!ficha){ box.innerHTML = '<p class="text-red-600 text-xs">Ficha no encontrada</p>'; return; }

  // Autocompletar precio desde PT si está vacío o 0
  var precio = +(($('pePrecio')||{}).value||0);
  if(precio <= 0 && ficha.ptId){
    var pt = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(ficha.ptId); });
    if(pt && (+pt.pvp||+pt.precio||0) > 0){
      precio = +pt.pvp || +pt.precio;
      if($('pePrecio')) $('pePrecio').value = precio;
    }
  }

  var an = window.analizarPuntoEquilibrio(ficha, {
    precio: precio,
    cantidad: +(($('peCant')||{}).value||0),
    fijosPeriodo: ($('peFijos')||{}).value,
    usarFijosFicha: !!($('peUsarFijosFicha')||{}).checked,
    margenObjetivoPct: +(($('peMargen')||{}).value||20)
  });

  var col = an.nivel==='danger' ? '#b91c1c' : (an.nivel==='warn' ? '#b45309' : '#047857');
  var bg = an.nivel==='danger' ? '#fef2f2' : (an.nivel==='warn' ? '#fffbeb' : '#ecfdf5');

  var alertHtml = an.alertas.map(function(a){
    var ic = a.tipo==='danger'?'fa-exclamation-triangle':(a.tipo==='warn'?'fa-exclamation-circle':(a.tipo==='ok'?'fa-check-circle':'fa-info-circle'));
    var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':(a.tipo==='ok'?'#047857':'#1e40af'));
    return '<div class="flex gap-2 items-start text-xs mb-1"><i class="fas '+ic+'" style="color:'+c+';margin-top:2px"></i><span>'+esc(a.msg)+'</span></div>';
  }).join('');

  box.innerHTML =
    '<div class="rounded-lg p-3 mb-3" style="background:'+bg+';border:1px solid '+col+'33">'+
    '<p class="font-semibold text-sm mb-2" style="color:'+col+'">Diagnóstico del plan de producción</p>'+
    alertHtml+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">'+
    '<div class="p-2 rounded bg-slate-50 border"><p class="text-[10px] text-slate-500">Costo variable / u</p><p class="font-bold">$'+an.cvu.toFixed(2)+'</p><p class="text-[10px] text-slate-400">MP+insumos+MO directa+var.</p></div>'+
    '<div class="p-2 rounded bg-slate-50 border"><p class="text-[10px] text-slate-500">Fijos del análisis</p><p class="font-bold">$'+an.fijosPeriodo.toFixed(2)+'</p></div>'+
    '<div class="p-2 rounded bg-slate-50 border"><p class="text-[10px] text-slate-500">Punto equilibrio</p><p class="font-bold">'+(an.peUnidades!=null?an.peUnidades+' u.':'N/D')+'</p><p class="text-[10px]">'+(an.peIngresos!=null?'$'+an.peIngresos.toFixed(2):'—')+'</p></div>'+
    '<div class="p-2 rounded bg-slate-50 border"><p class="text-[10px] text-slate-500">Utilidad proyectada</p><p class="font-bold" style="color:'+(an.utilidad>=0?'#047857':'#b91c1c')+'">$'+an.utilidad.toFixed(2)+'</p><p class="text-[10px]">Margen '+an.margenPct+'%</p></div>'+
    '</div>'+
    '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">'+
    '<div class="p-2 border rounded"><b>Precio mínimo (empatar)</b><br>$'+an.precioMinPE.toFixed(2)+' / u<br><span class="text-slate-500">Para no perder con '+an.cant+' u.</span></div>'+
    '<div class="p-2 border rounded"><b>Precio para margen objetivo</b><br>$'+an.precioObjetivo.toFixed(2)+' / u<br><span class="text-slate-500">Objetivo '+(($('peMargen')||{}).value||20)+'% sobre ventas</span></div>'+
    '<div class="p-2 border rounded"><b>Desglose unitario ficha</b><br>Materiales $'+an.dsg.materiales.toFixed(2)+
    ' · Var. extra $'+an.dsg.cvuExtra.toFixed(2)+' · Fijos/u ficha $'+an.dsg.cfuUnit.toFixed(2)+'</div>'+
    '</div>'+
    '<div class="mt-3 flex flex-wrap gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioMin()"><i class="fas fa-tag"></i> Usar precio mínimo en simulación</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioObj()"><i class="fas fa-bullseye"></i> Usar precio objetivo</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="peSugerirCantidad()"><i class="fas fa-industry"></i> Sugerir cantidad = PE</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="peEnviarAOrden()"><i class="fas fa-arrow-right"></i> Enviar cantidad a orden de producción</button>'+
    '</div>';

  window._lastPE = an;
  window._lastPEFichaId = fid;
};

window.peAplicarPrecioMin = function(){
  if(!window._lastPE) return;
  if($('pePrecio')){ $('pePrecio').value = window._lastPE.precioMinPE; window.recalcPE(); }
};
window.peAplicarPrecioObj = function(){
  if(!window._lastPE) return;
  if($('pePrecio')){ $('pePrecio').value = window._lastPE.precioObjetivo; window.recalcPE(); }
};
window.peSugerirCantidad = function(){
  if(!window._lastPE || window._lastPE.peUnidades==null){ toast('No hay PE calculable (revise precio y costos)', true); return; }
  if($('peCant')){ $('peCant').value = window._lastPE.peUnidades; window.recalcPE(); }
};
window.peEnviarAOrden = function(){
  var cant = +(($('peCant')||{}).value||0);
  var fid = ($('peFicha')||{}).value;
  if($('opCant')) $('opCant').value = cant || 1;
  if($('opFicha') && fid) $('opFicha').value = fid;
  if(window._lastPE && window._lastPE.nivel==='danger'){
    if(!confirm('El análisis indica que este plan NO cubre costos o genera pérdida.\n\n¿Enviar de todos modos a la orden de producción?')) return;
  }
  toast('Cantidad '+(cant||1)+' cargada en orden de producción. Revise y ejecute.');
  try{ $('opCant') && $('opCant').scrollIntoView({ behavior:'smooth', block:'center' }); }catch(e){}
};

/** Integrar panel PE dentro de rProduccion */
var _rProdPE = window.rProduccion;
window.rProduccion = function(){
  if(typeof _rProdPE === 'function') _rProdPE.apply(this, arguments);
  setTimeout(function(){
    try{
      var root = $('prodCostRoot');
      if(!root) return;
      var host = $('pePanelHost');
      if(!host){
        host = document.createElement('div');
        host.id = 'pePanelHost';
        root.insertBefore(host, root.firstChild);
      }
      window.pintarPanelPE();
    }catch(e){ console.warn('PE', e); }
  }, 60);
};

console.log('JAVTEFA ERP v9.0 · Punto de equilibrio y proyección de producción');
})();
