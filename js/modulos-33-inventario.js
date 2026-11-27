/* js/modulos-33-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 24245-24785 ==== */
/* ===== JAVTEFA ERP v9.2 · PRODUCCIÓN · PE UNIFICADO · FAVORABILIDAD · EJECUCIÓN =====
   Modos: estándar | proyecto | lote
   Flujo: proyectar → semáforo favorabilidad → aceptar / reestructurar → ejecutar → inventario
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

window._planProdAceptado = window._planProdAceptado || null;

window.sumaFicha = function(ficha){
  if(typeof window.calcCostoFicha === 'function') return r2(window.calcCostoFicha(ficha)||0);
  return r2(+ficha.costoUnit||0);
};

window.desgloseFicha = function(ficha){
  if(!ficha || !activeCli) return { materiales:0, cvuExtra:0, fijosFicha:0, cvu:0 };
  var d = activeCli.contData || {};
  var materiales = 0;
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var cu = p ? (+p.costo||0) : (+c.costoUnit||0);
    materiales += (+c.cant||0) * cu;
  });
  materiales = r2(materiales);
  var cvuExtra = r2((+ficha.moDirecta||0) + (+ficha.costosVariables||0) + (+ficha.manoObra||0));
  var fijosFicha = r2(
    (+ficha.moIndirecta||0)+(+ficha.servLuz||0)+(+ficha.servAgua||0)+(+ficha.servOtros||0)+
    (+ficha.arriendo||0)+(+ficha.costosFijos||0)+(+ficha.depreciacion||0)+(+ficha.otrosFab||0)+(+ficha.cif||0)
  );
  var cvu = r2(materiales + cvuExtra);
  return { materiales: materiales, cvuExtra: cvuExtra, fijosFicha: fijosFicha, cvu: cvu, costoUnitFicha: r2(cvu + fijosFicha) };
};

/**
 * Modos:
 *  - estandar: CVU (materiales+variables) + fijos de periodo (una vez). Precio mín baja al subir Q.
 *  - proyecto: inversión total a recuperar; CVU marginal 0 (o materiales si incluirMaterialesEnProyecto).
 *  - lote: igual concepto que proyecto pero orientado a un lote de confección; usa costo de ficha como inversión por defecto.
 */
window.analizarPuntoEquilibrio = function(ficha, opts){
  opts = opts || {};
  ficha = ficha || {};
  var precio = +opts.precio || 0;
  var cant = Math.max(0, +opts.cantidad || 0);
  var modoIn = String(opts.modo || 'estandar').toLowerCase();
  if(modoIn === 'lote') modoIn = 'lote';
  else if(modoIn === 'proyecto') modoIn = 'proyecto';
  else modoIn = 'estandar';

  var dsg = window.desgloseFicha(ficha);
  var suma = window.sumaFicha(ficha);
  var cvu, fijos, modo = modoIn;

  if(modo === 'proyecto' || modo === 'lote'){
    var inv = +opts.inversionProyecto;
    if(!(inv > 0)) inv = suma > 0 ? suma : r2((dsg.cvu||0) + (dsg.fijosFicha||0));
    if(opts.incluirMaterialesEnProyecto){
      cvu = r2(dsg.materiales || 0);
      // la inversión se interpreta como fijos + otros del lote; no restamos materiales del inv para no doble-contar de forma confusa
      fijos = r2(inv);
    } else {
      cvu = 0;
      fijos = r2(inv + (+opts.fijosPeriodo || 0));
    }
  } else {
    cvu = r2(dsg.cvu != null ? dsg.cvu : suma);
    fijos = r2((+opts.fijosPeriodo || 0) + (opts.usarFijosFicha !== false ? (+dsg.fijosFicha || 0) : 0));
    modo = 'estandar';
  }

  var margenUnit = r2(precio - cvu);
  var peUnidades = null, peIngresos = null;
  if(margenUnit > 0.0001){
    peUnidades = Math.ceil((fijos <= 0 ? 0 : fijos) / margenUnit);
    if(peUnidades < 0) peUnidades = 0;
    peIngresos = r2(peUnidades * precio);
  }

  var ingresos = r2(precio * cant);
  var costoVarTotal = r2(cvu * cant);
  var costoTotal = r2(costoVarTotal + fijos);
  var utilidad = r2(ingresos - costoTotal);
  var margenPct = ingresos > 0 ? r2((utilidad / ingresos) * 100) : 0;

  var precioMinPE = cant > 0 ? r2(cvu + fijos / cant) : r2(cvu + fijos);
  var mObj = Math.min(0.95, Math.max(0, (+opts.margenObjetivoPct || 20) / 100));
  var precioObjetivo = cant > 0
    ? r2(costoTotal / (cant * (1 - mObj)))
    : r2((cvu + fijos) / Math.max(0.01, (1 - mObj)));

  var cantParaMargen = null;
  var den = precio * (1 - mObj) - cvu;
  if(den > 0.0001) cantParaMargen = Math.ceil(fijos / den);

  // Escenarios de volumen (útil en lote/proyecto)
  var baseQ = Math.max(1, cant || peUnidades || 1000);
  var escalas = [0.5, 1, 1.5, 2].map(function(f){
    var q = Math.max(1, Math.round(baseQ * f));
    var ct = r2(cvu * q + fijos);
    var ing = r2(precio * q);
    return {
      q: q,
      pmin: r2(cvu + fijos / q),
      pobj: r2(ct / (q * (1 - mObj))),
      utilidad: r2(ing - ct),
      margenPct: ing > 0 ? r2((ing - ct) / ing * 100) : 0
    };
  });

  var alertas = [], nivel = 'ok';
  var margenObjPct = +opts.margenObjetivoPct || 20;
  if(precio <= 0){
    alertas.push({ tipo:'warn', msg:'Indique el precio de venta unitario.' });
    nivel = 'warn';
  } else if(margenUnit <= 0){
    alertas.push({ tipo:'danger', msg:'El precio $'+precio.toFixed(2)+' no cubre el CVU $'+cvu.toFixed(2)+'. Suba precio o baje costo variable.' });
    nivel = 'danger';
  } else {
    alertas.push({ tipo:'info', msg:'Costo a recuperar $'+fijos.toFixed(2)+' · PE = '+(peUnidades!=null?peUnidades+' u.':'N/D')+' a $'+precio.toFixed(2) });
    if(cant > 0 && peUnidades != null && cant < peUnidades){
      alertas.push({ tipo:'danger', msg:'Con '+cant+' u. no alcanza el PE de '+peUnidades+'. Faltan '+(peUnidades-cant)+' u. o suba el precio.' });
      nivel = 'danger';
    }
    if(cant > 0 && utilidad < 0){
      alertas.push({ tipo:'danger', msg:'Pérdida proyectada $'+Math.abs(utilidad).toFixed(2)+'. Precio mínimo de empatar: $'+precioMinPE.toFixed(2) });
      nivel = 'danger';
    } else if(cant > 0 && margenPct + 0.05 < margenObjPct){
      alertas.push({ tipo:'warn', msg:'Margen '+margenPct+'% < objetivo '+margenObjPct+'%. Precio para lograrlo: $'+precioObjetivo.toFixed(2)+' o produzca '+(cantParaMargen!=null?cantParaMargen:'?')+' u.' });
      if(nivel === 'ok') nivel = 'warn';
    } else if(cant > 0){
      alertas.push({ tipo:'ok', msg:'Plan favorable: utilidad $'+utilidad.toFixed(2)+' ('+margenPct+'%). Puede aceptar y ejecutar.' });
    }
    if(cant > 0){
      alertas.push({ tipo:'info', msg:'A más volumen el precio baja: @'+cant+' → mín $'+precioMinPE.toFixed(2)+' · margen $'+precioObjetivo.toFixed(2) });
    }
  }

  // Favorabilidad estructurada
  var favorabilidad = {
    nivel: nivel,
    aceptable: nivel === 'ok',
    reestructurar: nivel === 'warn',
    rechazar: nivel === 'danger',
    score: nivel === 'ok' ? 100 : (nivel === 'warn' ? 55 : 15),
    resumen: nivel === 'ok' ? 'FAVORABLE — aceptar plan'
      : (nivel === 'warn' ? 'CONDICIONAL — reestructurar precio/cantidad'
      : 'DESFAVORABLE — no ejecutar aún')
  };

  return {
    dsg: dsg, modo: modo, precio: precio, cant: cant,
    cvu: r2(cvu), fijosPeriodo: r2(fijos), margenUnit: margenUnit,
    peUnidades: peUnidades, peIngresos: peIngresos,
    ingresos: ingresos, costoVarTotal: costoVarTotal, costoTotal: costoTotal,
    utilidad: utilidad, margenPct: margenPct,
    precioMinPE: precioMinPE, precioObjetivo: precioObjetivo, cantParaMargen: cantParaMargen,
    alertas: alertas, nivel: nivel, favorabilidad: favorabilidad, escalas: escalas,
    sumaFicha: suma, margenObjetivoPct: margenObjPct
  };
};

window.pintarPanelPE = function(){
  var host = $('pePanelHost');
  if(!host){
    var root = $('prodCostRoot');
    if(!root) return;
    host = document.createElement('div');
    host.id = 'pePanelHost';
    root.insertBefore(host, root.firstChild);
  }
  if(!activeCli){
    host.innerHTML = '<div class="panel"><p class="text-slate-500 text-sm">Seleccione un cliente para proyectar producción.</p></div>';
    return;
  }
  var fichas = activeCli.contData.fichasCosto || [];
  var optF = '<option value="">— Elegir ficha (opcional) —</option>'+fichas.map(function(f){
    var dsg = window.desgloseFicha(f);
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' · CVU $'+(dsg.cvu||0).toFixed(2)+' · Σ $'+window.sumaFicha(f).toFixed(2)+'</option>';
  }).join('');

  var plan = window._planProdAceptado;
  var planBanner = plan
    ? '<div class="mb-3 p-3 rounded-lg border border-emerald-300 bg-emerald-50 text-sm"><b class="text-emerald-800"><i class="fas fa-check-circle"></i> Plan aceptado</b> · '+esc(plan.fichaNom||'Sin ficha')+' · '+plan.cant+' u. @ $'+Number(plan.precio).toFixed(2)+' · modo '+esc(plan.modo)+' · utilidad proy. $'+Number(plan.utilidad).toFixed(2)+
      ' <button type="button" class="btn btn-o btn-sm ml-2" onclick="window._planProdAceptado=null;pintarPanelPE();toast(\'Plan liberado — puede reestructurar\')">Liberar plan</button></div>'
    : '';

  host.innerHTML =
    '<div class="panel border-l-4 border-l-navy-700 mb-4">'+
    '<div class="flex flex-wrap justify-between gap-2 mb-2">'+
    '<div><h3 class="font-semibold text-navy-800"><i class="fas fa-balance-scale text-gold-500"></i> Proyección · Punto de equilibrio · Favorabilidad</h3>'+
    '<p class="text-[11px] text-slate-500"><b>Estándar:</b> CVU + fijos. <b>Proyecto:</b> inversión total (ej. $10.000 ÷ $10 = 1.000 u.). <b>Lote:</b> mismo criterio orientado a confección; a más prendas el precio recomendado <b>baja</b>. Decida antes de ejecutar.</p></div>'+
    '<div class="flex gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfPuntoEquilibrio && pdfPuntoEquilibrio()"><i class="fas fa-file-pdf text-red-500"></i> PDF</button>'+
    '</div></div>'+
    planBanner+
    '<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-2 mb-2">'+
    '<div class="md:col-span-2"><label class="lbl">Ficha de costo</label><select id="peFicha" class="inp" onchange="peAlElegirFicha()">'+optF+'</select></div>'+
    '<div><label class="lbl">Modo</label><select id="peModo" class="inp" onchange="peAlElegirFicha()">'+
    '<option value="estandar">Estándar (CVU+fijos)</option>'+
    '<option value="proyecto">Proyecto (inversión)</option>'+
    '<option value="lote" selected>Lote / confección</option>'+
    '</select></div>'+
    '<div><label class="lbl">Cantidad</label><input id="peCant" type="number" min="1" class="inp" value="1000" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Precio $/u</label><input id="pePrecio" type="number" step="0.01" class="inp" value="10" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Inversión / fijos $</label><input id="peFijos" type="number" step="0.01" class="inp" value="10000" oninput="recalcPE()" title="Proyecto/Lote: costo total del lote. Estándar: fijos extra del periodo."></div>'+
    '<div><label class="lbl">Margen obj. %</label><input id="peMargen" type="number" class="inp" value="20" oninput="recalcPE()"></div>'+
    '</div>'+
    '<label class="flex items-center gap-2 text-xs mb-2" id="peUsarFijosWrap"><input type="checkbox" id="peUsarFijosFicha" checked onchange="recalcPE()"> (Solo modo estándar) sumar fijos de la ficha como total del periodo</label>'+
    '<div id="peResultado"></div>'+
    '<canvas id="peChart" height="120" class="mt-3 w-full max-w-2xl"></canvas>'+
    '</div>';
  window.peAlElegirFicha();
};

window.peAlElegirFicha = function(){
  var fid = ($('peFicha')||{}).value;
  var modo = ($('peModo')||{}).value || 'lote';
  var wrap = $('peUsarFijosWrap');
  if(wrap) wrap.style.display = (modo === 'estandar') ? '' : 'none';
  var ficha = fid && activeCli ? (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); }) : null;
  if(ficha && (modo === 'lote' || modo === 'proyecto') && $('peFijos')){
    var s = window.sumaFicha(ficha);
    if(s > 0) $('peFijos').value = s.toFixed(2);
  }
  window.recalcPE();
};

window.recalcPE = function(){
  var box = $('peResultado');
  if(!box || !activeCli) return;
  var fid = ($('peFicha')||{}).value;
  var modo = ($('peModo')||{}).value || 'lote';
  var ficha = fid ? (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); }) : { componentes:[], costoUnit:0, nombre:'(sin ficha)' };
  if(!ficha) ficha = { componentes:[], costoUnit:0, nombre:'(sin ficha)' };

  var opts = {
    modo: modo,
    precio: +(($('pePrecio')||{}).value||0),
    cantidad: +(($('peCant')||{}).value||0),
    margenObjetivoPct: +(($('peMargen')||{}).value||20)
  };
  if(modo === 'estandar'){
    opts.fijosPeriodo = +(($('peFijos')||{}).value||0);
    opts.usarFijosFicha = !!($('peUsarFijosFicha')||{}).checked;
  } else {
    opts.inversionProyecto = +(($('peFijos')||{}).value||0);
    opts.fijosPeriodo = 0;
  }

  var an = window.analizarPuntoEquilibrio(ficha, opts);
  window._lastPE = an;
  window._lastPEFichaId = fid;
  window._lastPEFicha = ficha;

  var col = an.nivel==='danger'?'#b91c1c':(an.nivel==='warn'?'#b45309':'#047857');
  var bg = an.nivel==='danger'?'#fef2f2':(an.nivel==='warn'?'#fffbeb':'#ecfdf5');
  var fav = an.favorabilidad || {};
  var alertHtml = (an.alertas||[]).map(function(a){
    var ic = a.tipo==='danger'?'fa-exclamation-triangle':(a.tipo==='warn'?'fa-exclamation-circle':(a.tipo==='ok'?'fa-check-circle':'fa-info-circle'));
    var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':(a.tipo==='ok'?'#047857':'#1e40af'));
    return '<div class="flex gap-2 text-xs mb-1"><i class="fas '+ic+'" style="color:'+c+'"></i><span>'+esc(a.msg)+'</span></div>';
  }).join('');

  var rows = (an.escalas||[]).map(function(e){
    var uc = e.utilidad >= 0 ? '#047857' : '#b91c1c';
    return '<tr><td class="font-semibold">'+e.q+'</td><td>$'+e.pmin.toFixed(2)+'</td><td>$'+e.pobj.toFixed(2)+'</td><td style="color:'+uc+'">$'+e.utilidad.toFixed(2)+' ('+e.margenPct+'%)</td></tr>';
  }).join('');

  var modoLabel = an.modo === 'estandar' ? 'Estándar' : (an.modo === 'lote' ? 'Lote' : 'Proyecto');

  box.innerHTML =
    '<div class="rounded-lg p-3 mb-3" style="background:'+bg+';border:1px solid '+col+'33">'+
    '<div class="flex flex-wrap justify-between gap-2 items-start mb-1">'+
    '<p class="font-semibold text-sm" style="color:'+col+'">Diagnóstico · '+modoLabel+' · '+esc(fav.resumen||'')+'</p>'+
    '<span class="text-xl font-extrabold" style="color:'+col+'">'+(fav.score!=null?fav.score:'—')+'%</span></div>'+
    alertHtml+'</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2 text-sm">'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">CVU</p><p class="font-bold">$'+an.cvu.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Fijos / inversión</p><p class="font-bold">$'+an.fijosPeriodo.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE unidades</p><p class="font-bold">'+(an.peUnidades!=null?an.peUnidades:'N/D')+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Precio mín @ '+an.cant+'</p><p class="font-bold">$'+an.precioMinPE.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Utilidad</p><p class="font-bold" style="color:'+(an.utilidad>=0?'#047857':'#b91c1c')+'">$'+an.utilidad.toFixed(2)+'</p></div>'+
    '</div>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs mb-2">'+
    '<div class="p-2 border rounded"><b>Precio para margen '+an.margenObjetivoPct+'%</b> a '+an.cant+' u.: <b>$'+an.precioObjetivo.toFixed(2)+'</b></div>'+
    '<div class="p-2 border rounded"><b>Cantidad para ese margen</b> al precio actual: <b>'+(an.cantParaMargen!=null?an.cantParaMargen+' u.':'N/D')+'</b></div>'+
    '</div>'+
    '<p class="text-[11px] font-semibold text-navy-800 mb-1">Escenarios de volumen (precio fijo actual)</p>'+
    '<div class="overflow-x-auto mb-2"><table class="tbl text-xs"><thead><tr><th>Cantidad</th><th>Precio empatar</th><th>Precio margen</th><th>Utilidad</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="flex flex-wrap gap-2 mb-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioMin()"><i class="fas fa-arrow-down"></i> Usar precio mín</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioObj()"><i class="fas fa-bullseye"></i> Usar precio margen</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="peSugerirCantidad()"><i class="fas fa-industry"></i> Cantidad = PE</button>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">'+
    '<button type="button" class="btn btn-s btn-sm" onclick="peAceptarPlan()" '+(an.nivel==='danger'?'title="Plan en rojo: se puede forzar pero no es recomendable"':'')+'><i class="fas fa-check"></i> Aceptar plan</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peReestructurar()"><i class="fas fa-sliders"></i> Reestructurar</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="peEjecutarDesdePlan()"><i class="fas fa-cogs"></i> Ejecutar producción → inventario</button>'+
    '<span class="text-[11px] text-slate-500 self-center">Aceptar guarda el plan. Ejecutar crea la orden (consume MP/insumos y entra PT o WIP).</span>'+
    '</div>';

  try{
    var ctx = $('peChart');
    if(ctx && window.Chart){
      if(window._peChart){ try{ window._peChart.destroy(); }catch(e){} window._peChart = null; }
      var maxQ = Math.max(an.cant||0, an.peUnidades||0, 10) * 1.6;
      var labels = [], dataIng = [], dataCost = [];
      for(var i=0;i<=8;i++){
        var q = Math.round(maxQ * i / 8);
        labels.push(String(q));
        dataIng.push(r2(an.precio * q));
        dataCost.push(r2(an.cvu * q + an.fijosPeriodo));
      }
      window._peChart = new Chart(ctx, {
        type: 'line',
        data: { labels: labels, datasets: [
          { label: 'Ingresos', data: dataIng, borderColor: '#047857', tension: 0.15, backgroundColor: 'transparent' },
          { label: 'Costos totales', data: dataCost, borderColor: '#b91c1c', tension: 0.15, backgroundColor: 'transparent' }
        ]},
        options: { responsive: true, plugins: { title: { display: true, text: 'Ingresos vs costos (cruce ≈ PE)' }, legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }
      });
    }
  }catch(e){}
};

window.peAplicarPrecioMin = function(){
  if(!window._lastPE || !$('pePrecio')) return;
  $('pePrecio').value = window._lastPE.precioMinPE;
  window.recalcPE();
  toast('Precio mínimo aplicado: $'+window._lastPE.precioMinPE.toFixed(2));
};
window.peAplicarPrecioObj = function(){
  if(!window._lastPE || !$('pePrecio')) return;
  $('pePrecio').value = window._lastPE.precioObjetivo;
  window.recalcPE();
  toast('Precio objetivo (margen) aplicado: $'+window._lastPE.precioObjetivo.toFixed(2));
};
window.peSugerirCantidad = function(){
  if(!window._lastPE || window._lastPE.peUnidades==null || !$('peCant')) return;
  $('peCant').value = window._lastPE.peUnidades;
  window.recalcPE();
  toast('Cantidad = PE: '+window._lastPE.peUnidades+' u.');
};

window.peAceptarPlan = function(){
  if(!window._lastPE){ toast('Calcule primero la proyección', true); return; }
  var an = window._lastPE;
  if(an.nivel === 'danger' && !confirm('El plan está DESFAVORABLE (rojo). ¿Aceptarlo de todos modos?')) return;
  var ficha = window._lastPEFicha || {};
  window._planProdAceptado = {
    fecha: new Date().toISOString(),
    fichaId: window._lastPEFichaId || null,
    fichaNom: ficha.nombre || ficha.ptNom || '(sin ficha)',
    modo: an.modo,
    cant: an.cant,
    precio: an.precio,
    cvu: an.cvu,
    fijos: an.fijosPeriodo,
    peUnidades: an.peUnidades,
    utilidad: an.utilidad,
    margenPct: an.margenPct,
    precioMinPE: an.precioMinPE,
    precioObjetivo: an.precioObjetivo,
    nivel: an.nivel
  };
  if(typeof bitAudit === 'function') bitAudit('Plan producción aceptado', (window._planProdAceptado.fichaNom)+' x'+an.cant+' @ $'+an.precio);
  toast('Plan aceptado · listo para ejecutar');
  window.pintarPanelPE();
  // Precargar orden si existe UI
  try{
    if($('opFicha') && window._planProdAceptado.fichaId) $('opFicha').value = window._planProdAceptado.fichaId;
    if($('opCant')) $('opCant').value = window._planProdAceptado.cant;
  }catch(e){}
};

window.peReestructurar = function(){
  window._planProdAceptado = null;
  if(window._lastPE){
    if($('pePrecio')) $('pePrecio').value = window._lastPE.precioMinPE;
    if(window._lastPE.peUnidades != null && $('peCant')) $('peCant').value = window._lastPE.peUnidades;
  }
  window.recalcPE();
  toast('Reestructuración sugerida: precio mínimo y/o cantidad PE. Ajuste y vuelva a aceptar.');
};

window.peEjecutarDesdePlan = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  var plan = window._planProdAceptado;
  if(!plan){
    if(!confirm('No hay plan aceptado. ¿Ejecutar con los valores actuales del panel (sin aceptar)?')) return;
    if(!window._lastPE){ toast('Calcule la proyección primero', true); return; }
    plan = {
      fichaId: window._lastPEFichaId,
      cant: window._lastPE.cant,
      precio: window._lastPE.precio,
      modo: window._lastPE.modo
    };
  }
  if(!plan.fichaId){
    toast('Seleccione una ficha de costo en el panel (necesaria para consumir MP/insumos)', true);
    return;
  }
  // Precargar controles de orden y ejecutar
  try{
    if($('opFicha')) $('opFicha').value = plan.fichaId;
    if($('opCant')) $('opCant').value = plan.cant;
    if($('opModo') && !$('opModo').value) $('opModo').value = 'TERMINADO';
  }catch(e){}

  if(typeof window.crearOrdenProduccion !== 'function'){
    toast('Función crearOrdenProduccion no disponible', true);
    return;
  }
  // Validar que la ficha exista
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(plan.fichaId); });
  if(!ficha){ toast('Ficha no encontrada', true); return; }

  if(!confirm('Ejecutar producción?\n\nFicha: '+(ficha.nombre||ficha.ptNom)+'\nCantidad: '+plan.cant+'\n\nSe consumirá stock de componentes y se registrará PT o WIP en inventario.')) return;

  window.crearOrdenProduccion();
  // Registrar kárdex si existe
  try{
    var ops = activeCli.contData.ordenesProd || [];
    var op = ops[ops.length-1];
    if(op && typeof window.registrarKardex === 'function'){
      (ficha.componentes||[]).forEach(function(c){
        var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
        if(p) window.registrarKardex(p.id, 'SA', r2((+c.cant||0)*op.cant), +p.costo||0, 'OP#'+op.id+' consumo', op.fecha);
      });
      if(op.estado === 'TERMINADA' && op.ptId){
        var pt = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(op.ptId); });
        if(pt) window.registrarKardex(pt.id, 'EN', op.cant, +op.costoUnit||0, 'OP#'+op.id+' PT', op.fecha);
      }
    }
  }catch(e){ console.warn(e); }

  if(typeof bitAudit === 'function') bitAudit('Ejecutó producción desde plan', 'ficha '+(ficha.nombre||'')+' x'+plan.cant);
  toast('Producción ejecutada → revise Órdenes e Inventario / Kárdex');
  if(typeof rProduccion === 'function') rProduccion();
};

/* PDF proyección (compatible PDFX si existe) */
window.pdfPuntoEquilibrio = function(){
  if(!window._lastPE){ toast('Calcule primero la proyección', true); return; }
  var an = window._lastPE;
  var ficha = window._lastPEFicha || {};
  if(typeof PDFX !== 'undefined'){
    var doc = PDFX.nuevo({
      titulo: 'Proyección y punto de equilibrio',
      sub: 'Producción / Costos · Favorabilidad',
      periodo: 'Ficha: '+(ficha.nombre||ficha.ptNom||'—')+' · '+new Date().toLocaleDateString('es-EC')
    });
    if(!doc) return;
    PDFX.contribuyente(doc);
    PDFX.kpis(doc, [
      { v: an.cant, l: 'Cant. planificada' },
      { v: '$'+an.precio.toFixed(2), l: 'Precio / u' },
      { v: an.peUnidades != null ? an.peUnidades : 'N/D', l: 'PE unidades' },
      { v: '$'+an.utilidad.toFixed(2), l: 'Utilidad proy.', color: an.utilidad>=0 ? [4,120,87] : [185,28,28] }
    ]);
    PDFX.seccion(doc, 'Parámetros ('+an.modo+') · '+(an.favorabilidad&&an.favorabilidad.resumen||''));
    PDFX.tabla(doc, ['Concepto', 'Valor'], [
      ['Modo', an.modo],
      ['CVU', '$'+an.cvu.toFixed(2)],
      ['Fijos / inversión', '$'+an.fijosPeriodo.toFixed(2)],
      ['PE unidades', an.peUnidades != null ? String(an.peUnidades) : 'N/D'],
      ['Precio mínimo @ cant.', '$'+an.precioMinPE.toFixed(2)],
      ['Precio margen objetivo', '$'+an.precioObjetivo.toFixed(2)],
      ['Ingresos', '$'+an.ingresos.toFixed(2)],
      ['Costos totales', '$'+an.costoTotal.toFixed(2)],
      ['Utilidad', '$'+an.utilidad.toFixed(2)+' ('+an.margenPct+'%)']
    ], { cols: { 1: { halign: 'right' } } });
    PDFX.seccion(doc, 'Alertas');
    var rec = (an.alertas||[]).map(function(a){ return ['• '+a.msg]; });
    if(rec.length) PDFX.tabla(doc, ['Mensaje'], rec);
    try{
      var canvas = $('peChart');
      if(canvas && doc._x && doc._x.y < doc._x.h - 80){
        PDFX.seccion(doc, 'Gráfico ingresos vs costos');
        var img = canvas.toDataURL('image/png', 1.0);
        doc.addImage(img, 'PNG', doc._x.m, doc._x.y, doc._x.w - 2*doc._x.m, 55);
        doc._x.y += 60;
      }
    }catch(e){}
    PDFX.firma(doc);
    PDFX.guardar(doc, 'PE_'+(ficha.nombre||'proyeccion')+'_'+(activeCli&&activeCli.ident||'')+'.pdf', 'PDF proyección PE generado');
    return;
  }
  // Fallback jsPDF
  if(window.jspdf && window.jspdf.jsPDF){
    var doc2 = new window.jspdf.jsPDF();
    doc2.setFontSize(14); doc2.text('Proyección PE · '+(ficha.nombre||''), 14, 18);
    doc2.setFontSize(10);
    var y = 28;
    [['Modo', an.modo],['Cant', an.cant],['Precio', an.precio],['PE', an.peUnidades],['Utilidad', an.utilidad]].forEach(function(row){
      doc2.text(row[0]+': '+row[1], 14, y); y += 7;
    });
    doc2.save('PE_proyeccion.pdf');
    toast('PDF generado');
  } else {
    toast('Motor PDF no disponible', true);
  }
};

/* Hook: al pintar producción, montar panel PE primero */
var _rProdV92 = window.rProduccion;
window.rProduccion = function(){
  if(typeof _rProdV92 === 'function') _rProdV92.apply(this, arguments);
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
    }catch(e){ console.warn('PE v9.2', e); }
  }, 80);
};

var _navV92 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navV92 === 'function' ? _navV92.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cProduccion' && typeof rProduccion === 'function') rProduccion();
    }catch(err){}
  }, 100);
  return r;
};

console.log('JAVTEFA ERP v9.3 · PE coherente (estándar · proyecto · lote) · favorabilidad · aceptar → ejecutar → inventario');
})();
