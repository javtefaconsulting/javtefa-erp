/* js/modulos-34-general.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 24787-25070 ==== */
/* ===== v9.3 PE COHERENTE =====
 * Corrige: Proyecto/Lote con CVU=0 (utilidad falsa) vs Estándar con CVU real.
 * Los tres modos usan la misma base de costo de confección de la ficha.
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

window.sumaFicha = function(ficha){
  if(typeof window.calcCostoFicha === 'function') return r2(window.calcCostoFicha(ficha)||0);
  return r2(+ficha.costoUnit||0);
};

window.desgloseFicha = function(ficha){
  if(!ficha || !activeCli) return { materiales:0, cvuExtra:0, fijosFicha:0, cvu:0, costoUnitFicha:0 };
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

window.analizarPuntoEquilibrio = function(ficha, opts){
  opts = opts || {};
  ficha = ficha || {};
  var precio = +opts.precio || 0;
  var cant = Math.max(0, +opts.cantidad || 0);
  var modo = String(opts.modo || 'estandar').toLowerCase();
  if(modo !== 'proyecto' && modo !== 'lote') modo = 'estandar';

  var dsg = window.desgloseFicha(ficha);
  var suma = window.sumaFicha(ficha);
  var alcanceLote = (ficha.alcance || '').toUpperCase() === 'LOTE';

  var cvu = 0, fijos = 0, notaModo = '';

  if(modo === 'estandar'){
    cvu = dsg.cvu;
    fijos = r2((+opts.fijosPeriodo || 0) + (opts.usarFijosFicha !== false ? dsg.fijosFicha : 0));
    notaModo = 'Estándar: CVU $'+cvu.toFixed(2)+'/u (materiales+variables). Fijos del periodo $'+fijos.toFixed(2)+' una sola vez.';
  } else if(modo === 'lote'){
    if(alcanceLote){
      var totalLote = suma > 0 ? suma : dsg.costoUnitFicha;
      cvu = cant > 0 ? r2(totalLote / cant) : totalLote;
      fijos = r2(+opts.inversionProyecto || 0);
      notaModo = 'Lote (ficha total): $'+totalLote.toFixed(2)+' → $'+cvu.toFixed(2)+'/u a '+cant+' u.';
    } else {
      cvu = dsg.cvu > 0 ? dsg.cvu : r2(suma);
      fijos = r2((+opts.inversionProyecto || 0) + dsg.fijosFicha);
      notaModo = 'Lote (ficha unitaria): CVU $'+cvu.toFixed(2)+' × '+cant+' + fijos lote $'+fijos.toFixed(2)+'.';
    }
  } else {
    var inv = +opts.inversionProyecto;
    if(!(inv > 0)) inv = dsg.fijosFicha > 0 ? dsg.fijosFicha : 0;
    fijos = r2(inv);
    if(opts.ignorarCvuProyecto){
      cvu = 0;
      notaModo = 'Proyecto (solo capital): CVU ignorado. No usar solo para decidir confección.';
    } else {
      cvu = dsg.cvu > 0 ? dsg.cvu : 0;
      notaModo = 'Proyecto: inversión $'+fijos.toFixed(2)+' + CVU materiales $'+cvu.toFixed(2)+'/u (misma base que estándar/lote).';
    }
  }

  var margenUnit = r2(precio - cvu);
  var peUnidades = null;
  if(margenUnit > 0.0001) peUnidades = fijos <= 0 ? 0 : Math.ceil(fijos / margenUnit);

  var costoVarTotal = r2(cvu * cant);
  var costoTotal = r2(costoVarTotal + fijos);
  var ingresos = r2(precio * cant);
  var utilidad = r2(ingresos - costoTotal);
  var margenPct = ingresos > 0 ? r2(utilidad / ingresos * 100) : 0;
  var precioMinPE = cant > 0 ? r2(cvu + fijos / cant) : r2(cvu + fijos);
  var mObj = Math.min(0.95, Math.max(0, (+opts.margenObjetivoPct || 20) / 100));
  var precioObjetivo = cant > 0 ? r2(costoTotal / (cant * (1 - mObj))) : r2((cvu + fijos) / Math.max(0.01, (1 - mObj)));
  var cantParaMargen = null;
  var den = precio * (1 - mObj) - cvu;
  if(den > 0.0001) cantParaMargen = Math.ceil(fijos / den);

  var alertas = [], nivel = 'ok', score = 100;

  if(cvu > 0 && precio > 0 && cvu >= precio * 0.98){
    alertas.push({ tipo:'warn', msg:'CVU ($'+cvu.toFixed(2)+') ≈ precio ($'+precio.toFixed(2)+'). Revise prorrateo de MP (metros/u, no factura entera en 1 stock).' });
    score -= 25;
  }
  if(precio <= 0){
    alertas.push({ tipo:'warn', msg:'Indique precio de venta.' });
    nivel = 'warn'; score = Math.min(score, 40);
  } else if(margenUnit <= 0){
    alertas.push({ tipo:'danger', msg:'Precio $'+precio.toFixed(2)+' no cubre CVU $'+cvu.toFixed(2)+'. Suba precio ≥ $'+(cvu+0.01).toFixed(2)+' o baje costo de ficha.' });
    nivel = 'danger'; score = 10;
  } else {
    alertas.push({ tipo:'info', msg: notaModo });
    alertas.push({ tipo:'info', msg:'Costo total @'+cant+': $'+costoTotal.toFixed(2)+' (var $'+costoVarTotal.toFixed(2)+' + fijos $'+fijos.toFixed(2)+'). PE ≈ '+(peUnidades!=null?peUnidades:'N/D')+' u.' });
    if(cant > 0 && peUnidades != null && cant < peUnidades){
      alertas.push({ tipo:'danger', msg:'Con '+cant+' u. no alcanza PE '+peUnidades+'. Faltan '+(peUnidades-cant)+'.' });
      nivel = 'danger'; score = Math.min(score, 25);
    }
    if(cant > 0 && utilidad < 0){
      alertas.push({ tipo:'danger', msg:'Pérdida $'+Math.abs(utilidad).toFixed(2)+'. Precio mín $'+precioMinPE.toFixed(2)+'.' });
      nivel = 'danger'; score = Math.min(score, 20);
    } else if(cant > 0 && margenPct + 0.05 < (+opts.margenObjetivoPct || 20)){
      alertas.push({ tipo:'warn', msg:'Margen '+margenPct+'% < objetivo. Precio objetivo $'+precioObjetivo.toFixed(2)+' o cant ≈ '+(cantParaMargen||'—')+'.' });
      if(nivel === 'ok') nivel = 'warn';
      score = Math.min(score, 55);
    } else if(cant > 0){
      alertas.push({ tipo:'ok', msg:'Viable: utilidad $'+utilidad.toFixed(2)+' ('+margenPct+'%). Puede aceptar y ejecutar.' });
    }
    if(cant > 0) alertas.push({ tipo:'info', msg:'A más volumen baja el precio mín: @'+cant+' → $'+precioMinPE.toFixed(2)+' · margen $'+precioObjetivo.toFixed(2)+'.' });
  }

  var baseQ = Math.max(1, cant || peUnidades || 100);
  var escalas = [0.5, 1, 1.5, 2].map(function(f){
    var q = Math.max(1, Math.round(baseQ * f));
    var ct = r2(cvu * q + fijos);
    var ing = r2(precio * q);
    var ut = r2(ing - ct);
    return { q:q, pmin:r2(cvu + fijos/q), pobj:r2(ct/(q*(1-mObj))), utilidad:ut, margenPct: ing>0?r2(ut/ing*100):0 };
  });

  var favResumen = nivel==='danger' ? 'DESFAVORABLE — no ejecutar aún' : (nivel==='warn' ? 'ACEPTABLE con ajustes' : 'FAVORABLE — puede aceptar');
  if(nivel==='ok' && utilidad>0) score = Math.max(score, 80);
  if(nivel==='ok' && margenPct >= (+opts.margenObjetivoPct||20)) score = Math.max(score, 95);
  if(score < 0) score = 0;

  return {
    modo:modo, precio:precio, cant:cant, cvu:r2(cvu), fijosPeriodo:r2(fijos),
    peUnidades:peUnidades, ingresos:ingresos, costoVarTotal:costoVarTotal, costoTotal:costoTotal,
    utilidad:utilidad, margenPct:margenPct, precioMinPE:precioMinPE, precioObjetivo:precioObjetivo,
    cantParaMargen:cantParaMargen, margenUnit:margenUnit, alertas:alertas, nivel:nivel,
    escalas:escalas, dsg:dsg, sumaFicha:suma, notaModo:notaModo,
    margenObjetivoPct:+opts.margenObjetivoPct||20,
    favorabilidad:{ score:score, resumen:favResumen, nivel:nivel }
  };
};

window.pintarPanelPE = function(){
  var host = $('pePanelHost');
  if(!host || !activeCli) return;
  var fichas = activeCli.contData.fichasCosto || [];
  var optF = '<option value="">— Elegir ficha —</option>'+fichas.map(function(f){
    var dsg = window.desgloseFicha(f);
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' · CVU $'+(dsg.cvu||0).toFixed(2)+' · fijos $'+(dsg.fijosFicha||0).toFixed(2)+'</option>';
  }).join('');
  var plan = window._planProdAceptado;
  var planBanner = plan
    ? '<div class="mb-2 p-2 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"><b>Plan aceptado:</b> '+esc(plan.fichaNom)+' · '+plan.cant+' u. @ $'+(+plan.precio).toFixed(2)+
      ' <button type="button" class="btn btn-o btn-sm ml-2" onclick="window._planProdAceptado=null;pintarPanelPE();toast(\'Plan liberado\')">Liberar</button></div>'
    : '';

  host.innerHTML =
    '<div class="panel border-l-4 border-l-navy-700 mb-4">'+
    '<div class="flex flex-wrap justify-between gap-2 mb-2">'+
    '<div><h3 class="font-semibold text-navy-800"><i class="fas fa-balance-scale text-gold-500"></i> Proyección · PE · Favorabilidad</h3>'+
    '<p class="text-[11px] text-slate-500"><b>Estándar:</b> CVU/u + fijos del mes. <b>Lote:</b> costo de fabricar Q según ficha. <b>Proyecto:</b> inversión + materiales (misma base). Coherentes si la ficha está prorrateada.</p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfPuntoEquilibrio()"><i class="fas fa-file-pdf text-red-500"></i> PDF</button></div>'+
    planBanner+
    '<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-2 items-end">'+
    '<div class="lg:col-span-1 md:col-span-1 col-span-2"><label class="lbl">Ficha de costo</label><select id="peFicha" class="inp" onchange="peAlElegirFicha()">'+optF+'</select></div>'+
    '<div><label class="lbl">Modo</label><select id="peModo" class="inp" onchange="peAlElegirFicha()">'+
    '<option value="estandar">Estándar</option>'+
    '<option value="lote" selected>Lote / confección</option>'+
    '<option value="proyecto">Proyecto</option></select></div>'+
    '<div><label class="lbl">Cantidad</label><input id="peCant" type="number" min="1" class="inp" value="1000" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Precio $/u</label><input id="pePrecio" type="number" step="0.01" class="inp" value="15" oninput="recalcPE()"></div>'+
    '<div><label class="lbl" id="peFijosLbl">Fijos / inversión $</label><input id="peFijos" type="number" step="0.01" class="inp" value="0" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Margen obj. %</label><input id="peMargen" type="number" min="0" max="95" class="inp" value="20" oninput="recalcPE()"></div>'+
    '</div>'+
    '<label class="flex items-center gap-2 text-xs mb-1" id="peUsarFijosWrap"><input type="checkbox" id="peUsarFijosFicha" checked onchange="recalcPE()"> (Estándar) sumar fijos de ficha como total del periodo</label>'+
    '<label class="flex items-center gap-2 text-xs mb-2 hidden" id="peIgnorarCvuWrap"><input type="checkbox" id="peIgnorarCvu" onchange="recalcPE()"> (Proyecto) ignorar CVU — solo capital (no decidir confección con esto)</label>'+
    '<div id="peResultado"></div><canvas id="peChart" height="120" class="mt-3 w-full max-w-2xl"></canvas></div>';
  window.peAlElegirFicha();
};

window.peAlElegirFicha = function(){
  var fid = ($('peFicha')||{}).value;
  var modo = ($('peModo')||{}).value || 'lote';
  var wrapF = $('peUsarFijosWrap'), wrapI = $('peIgnorarCvuWrap'), lbl = $('peFijosLbl');
  if(wrapF) wrapF.style.display = (modo==='estandar') ? '' : 'none';
  if(wrapI) wrapI.classList.toggle('hidden', modo !== 'proyecto');
  if(lbl) lbl.textContent = modo==='estandar' ? 'Fijos periodo $' : (modo==='lote' ? 'Fijos extra lote $' : 'Inversión $');
  var ficha = fid && activeCli ? (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); }) : null;
  if(ficha && $('peFijos')){
    var dsg = window.desgloseFicha(ficha);
    // Nunca autollenar peFijos con el CVU completo (evita doble conteo y PE falso)
    $('peFijos').value = (dsg.fijosFicha || 0).toFixed(2);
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
    margenObjetivoPct: +(($('peMargen')||{}).value||20),
    usarFijosFicha: !!($('peUsarFijosFicha')||{}).checked,
    ignorarCvuProyecto: !!($('peIgnorarCvu')||{}).checked
  };
  if(modo === 'estandar') opts.fijosPeriodo = +(($('peFijos')||{}).value||0);
  else opts.inversionProyecto = +(($('peFijos')||{}).value||0);

  var an = window.analizarPuntoEquilibrio(ficha, opts);
  window._lastPE = an; window._lastPEFichaId = fid; window._lastPEFicha = ficha;

  var col = an.nivel==='danger'?'#b91c1c':(an.nivel==='warn'?'#b45309':'#047857');
  var bg = an.nivel==='danger'?'#fef2f2':(an.nivel==='warn'?'#fffbeb':'#ecfdf5');
  var fav = an.favorabilidad || {};
  var alertHtml = (an.alertas||[]).map(function(a){
    var ic = a.tipo==='danger'?'fa-exclamation-triangle':(a.tipo==='warn'?'fa-exclamation-circle':(a.tipo==='ok'?'fa-check-circle':'fa-info-circle'));
    var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':(a.tipo==='ok'?'#047857':'#1e40af'));
    return '<div class="flex gap-2 text-xs mb-1"><i class="fas '+ic+'" style="color:'+c+'"></i><span>'+esc(a.msg)+'</span></div>';
  }).join('');
  var rows = (an.escalas||[]).map(function(e){
    var uc = e.utilidad>=0?'#047857':'#b91c1c';
    return '<tr><td class="font-semibold">'+e.q+'</td><td>$'+e.pmin.toFixed(2)+'</td><td>$'+e.pobj.toFixed(2)+'</td><td style="color:'+uc+'">$'+e.utilidad.toFixed(2)+' ('+e.margenPct+'%)</td></tr>';
  }).join('');
  var modoLabel = an.modo==='estandar'?'Estándar':(an.modo==='lote'?'Lote':'Proyecto');

  box.innerHTML =
    '<div class="rounded-lg p-3 mb-3" style="background:'+bg+';border:1px solid '+col+'33">'+
    '<div class="flex flex-wrap justify-between gap-2 items-start mb-1">'+
    '<p class="font-semibold text-sm" style="color:'+col+'">Diagnóstico · '+modoLabel+' · '+esc(fav.resumen||'')+'</p>'+
    '<span class="text-xl font-extrabold" style="color:'+col+'">'+(fav.score!=null?fav.score:'—')+'%</span></div>'+alertHtml+'</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2 text-sm">'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">CVU / u</p><p class="font-bold">$'+an.cvu.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Fijos / inversión</p><p class="font-bold">$'+an.fijosPeriodo.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE unidades</p><p class="font-bold">'+(an.peUnidades!=null?an.peUnidades:'N/D')+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Precio mín @ '+an.cant+'</p><p class="font-bold">$'+an.precioMinPE.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Utilidad</p><p class="font-bold" style="color:'+(an.utilidad>=0?'#047857':'#b91c1c')+'">$'+an.utilidad.toFixed(2)+'</p></div></div>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs mb-2">'+
    '<div class="p-2 border rounded"><b>Precio margen '+an.margenObjetivoPct+'%</b> @'+an.cant+': <b>$'+an.precioObjetivo.toFixed(2)+'</b></div>'+
    '<div class="p-2 border rounded"><b>Cant. para margen</b> al precio actual: <b>'+(an.cantParaMargen!=null?an.cantParaMargen+" u.":"N/D")+'</b></div></div>'+
    '<p class="text-[11px] font-semibold text-navy-800 mb-1">Escenarios (misma fórmula en los 3 modos)</p>'+
    '<div class="overflow-x-auto mb-2"><table class="tbl text-xs"><thead><tr><th>Cantidad</th><th>Precio empatar</th><th>Precio margen</th><th>Utilidad</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="flex flex-wrap gap-2 mb-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioMin()"><i class="fas fa-arrow-down"></i> Precio mín</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioObj()"><i class="fas fa-bullseye"></i> Precio margen</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="peSugerirCantidad()"><i class="fas fa-industry"></i> Cantidad = PE</button></div>'+
    '<div class="flex flex-wrap gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">'+
    '<button type="button" class="btn btn-s btn-sm" onclick="peAceptarPlan()"><i class="fas fa-check"></i> Aceptar plan</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peReestructurar()"><i class="fas fa-sliders"></i> Reestructurar</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="peEjecutarDesdePlan()"><i class="fas fa-cogs"></i> Ejecutar → inventario</button>'+
    '<span class="text-[11px] text-slate-500 self-center">Ejecutar consume MP/insumos y registra PT o WIP.</span></div>';

  try{
    var ctx = $('peChart');
    if(ctx && window.Chart){
      if(window._peChart){ try{window._peChart.destroy();}catch(e){} window._peChart=null; }
      var maxQ = Math.max(an.cant||0, an.peUnidades||0, 10)*1.6;
      var labels=[], dataIng=[], dataCost=[];
      for(var i=0;i<=8;i++){ var q=Math.round(maxQ*i/8); labels.push(String(q)); dataIng.push(r2(an.precio*q)); dataCost.push(r2(an.cvu*q+an.fijosPeriodo)); }
      window._peChart = new Chart(ctx,{type:'line',data:{labels:labels,datasets:[
        {label:'Ingresos',data:dataIng,borderColor:'#047857',tension:0.15,backgroundColor:'transparent'},
        {label:'Costos totales',data:dataCost,borderColor:'#b91c1c',tension:0.15,backgroundColor:'transparent'}
      ]},options:{responsive:true,plugins:{title:{display:true,text:'Ingresos vs costos (cruce ≈ PE)'},legend:{position:'bottom'}},scales:{y:{beginAtZero:true}}}});
    }
  }catch(e){}
};

console.log('JAVTEFA ERP v9.3 · PE coherente aplicado sobre base v9.2');
})();
