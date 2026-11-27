/* js/modulos-31-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 23316-23711 ==== */
/* ===== JAVTEFA ERP v9.0 · PRODUCCIÓN: PE CLARO · PDFX · EDITAR · SYNC ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

/** PE con modo "proyecto" para el caso mental: costo total 10000, precio 10 → PE 1000 */
window.analizarPuntoEquilibrio = function(ficha, opts){
  opts = opts || {};
  var dsg = typeof window.desgloseFicha === 'function' ? window.desgloseFicha(ficha) : { materiales:0, cvuExtra:0, fijosFicha:0, cvu:0 };
  var precio = +opts.precio || 0;
  var cant = Math.max(0, +opts.cantidad || 0);
  var modo = opts.modo || 'estandar'; // estandar | proyecto

  var cvu, fijosPeriodo;
  if(modo === 'proyecto'){
    // Todo el costo del proyecto se recupera con el volumen; CVU marginal = 0 (o solo materiales unitarios si se pide)
    var inv = +opts.inversionProyecto;
    if(!(inv > 0)){
      // Inversión = (materiales+var+fijos ficha) como total de referencia del proyecto
      inv = r2((dsg.cvu || 0) + (dsg.fijosFicha || 0));
      // Si la ficha tiene costoUnit, usarlo como inversión de 1 u. de referencia ampliada
      if((+ficha.costoUnit || 0) > inv) inv = +ficha.costoUnit;
    }
    cvu = opts.incluirMaterialesEnProyecto ? (dsg.materiales || 0) : 0;
    fijosPeriodo = r2(inv + (+opts.fijosPeriodo || 0));
  } else {
    cvu = dsg.cvu || 0;
    fijosPeriodo = r2((+opts.fijosPeriodo || 0) + (opts.usarFijosFicha !== false ? (dsg.fijosFicha || 0) : 0));
  }

  var margenUnit = r2(precio - cvu);
  var peUnidades = null, peIngresos = null;
  if(margenUnit > 0.0001){
    peUnidades = Math.ceil(fijosPeriodo / margenUnit);
    if(peUnidades < 0) peUnidades = 0;
    peIngresos = r2(peUnidades * precio);
  }

  var ingresos = r2(precio * cant);
  var costoVarTotal = r2(cvu * cant);
  var costoTotal = r2(costoVarTotal + fijosPeriodo);
  var utilidad = r2(ingresos - costoTotal);
  var margenPct = ingresos > 0 ? r2((utilidad / ingresos) * 100) : 0;

  // CRÍTICO: precio mínimo BAJA al subir cantidad
  var precioMinPE = cant > 0 ? r2(cvu + fijosPeriodo / cant) : r2(cvu + fijosPeriodo);
  var margenObj = Math.min(0.95, Math.max(0, (+opts.margenObjetivoPct || 20) / 100));
  var precioObjetivo = cant > 0
    ? r2(costoTotal / (cant * (1 - margenObj)))
    : r2((cvu + fijosPeriodo) / Math.max(0.01, (1 - margenObj)));

  var cantParaMargen = null;
  var den = precio * (1 - margenObj) - cvu;
  if(den > 0.0001) cantParaMargen = Math.ceil(fijosPeriodo / den);

  var alertas = [], nivel = 'ok';
  if(precio <= 0){
    alertas.push({ tipo:'warn', msg:'Indique precio de venta.' });
    nivel = 'warn';
  } else if(margenUnit <= 0){
    alertas.push({ tipo:'danger', msg:'Precio $'+precio.toFixed(2)+' no supera CVU $'+cvu.toFixed(2)+'.' });
    nivel = 'danger';
  } else {
    if(peUnidades != null && cant > 0 && cant < peUnidades){
      alertas.push({ tipo:'danger', msg:'Con '+cant+' u. no llega al PE de '+peUnidades+' u. Faltan '+(peUnidades-cant)+' u. Precio mín. a esta cantidad: $'+precioMinPE.toFixed(2)+'.' });
      nivel = 'danger';
    } else if(utilidad >= 0 && cant > 0){
      alertas.push({ tipo:'ok', msg:'Utilidad proyectada $'+utilidad.toFixed(2)+' ('+margenPct+'%).' });
    }
    if(utilidad < 0 && cant > 0){
      alertas.push({ tipo:'danger', msg:'Pérdida $'+Math.abs(utilidad).toFixed(2)+'.' });
      nivel = 'danger';
    }
    if(margenPct < (+opts.margenObjetivoPct||20) && utilidad >= 0 && cant > 0){
      alertas.push({ tipo:'warn', msg:'Margen bajo el objetivo. Precio para '+(($('peMargen')||{}).value||20)+'%: $'+precioObjetivo.toFixed(2)+' · o cantidad ≈ '+(cantParaMargen||'—')+' u.' });
      if(nivel==='ok') nivel = 'warn';
    }
    if(peUnidades != null){
      alertas.push({ tipo:'info', msg:'PE = Fijos $'+fijosPeriodo.toFixed(2)+' ÷ (P − CVU) $'+margenUnit.toFixed(2)+' = '+peUnidades+' u. · Ejemplo: si Fijos=10000 y P=10 y CVU=0 → PE=1000 u.' });
    }
    if(cant >= 2 && fijosPeriodo > 0){
      var pHalf = r2(cvu + fijosPeriodo / Math.max(1, Math.floor(cant/2)));
      alertas.push({ tipo:'info', msg:'A más volumen, menor precio mínimo: a '+Math.floor(cant/2)+' u. → $'+pHalf.toFixed(2)+'; a '+cant+' u. → $'+precioMinPE.toFixed(2)+'.' });
    }
  }

  return {
    dsg: dsg, modo: modo, precio: precio, cant: cant, fijosPeriodo: r2(fijosPeriodo), cvu: r2(cvu),
    margenUnit: margenUnit, peUnidades: peUnidades, peIngresos: peIngresos,
    ingresos: ingresos, costoVarTotal: costoVarTotal, costoTotal: costoTotal,
    utilidad: utilidad, margenPct: margenPct, precioMinPE: precioMinPE,
    precioObjetivo: precioObjetivo, cantParaMargen: cantParaMargen,
    alertas: alertas, nivel: nivel
  };
};

window.pintarPanelPE = function(){
  var host = $('pePanelHost');
  if(!host || !activeCli) return;
  var fichas = activeCli.contData.fichasCosto || [];
  var optF = '<option value="">— Elegir ficha —</option>'+fichas.map(function(f){
    var dsg = typeof desgloseFicha==='function' ? desgloseFicha(f) : {cvu:0,fijosFicha:0};
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' · CVU $'+(dsg.cvu||0).toFixed(2)+' · Fijos $'+(dsg.fijosFicha||0).toFixed(2)+'</option>';
  }).join('');

  host.innerHTML =
    '<div class="panel border-l-4 border-l-navy-700 mb-4">'+
    '<div class="flex flex-wrap justify-between gap-2 mb-2">'+
    '<div><h3 class="font-semibold text-navy-800"><i class="fas fa-balance-scale text-gold-500"></i> Punto de equilibrio y proyección</h3>'+
    '<p class="text-[11px] text-slate-500"><b>Modo estándar:</b> CVU = materiales+variables; fijos una vez. <b>Modo proyecto:</b> invierte un total (ej. $10.000) y PE = Inversión÷Precio (ej. $10 → 1.000 u.). Al subir cantidad, el precio mínimo <b>baja</b>.</p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfPuntoEquilibrio()"><i class="fas fa-file-pdf text-red-500"></i> PDF proyección</button>'+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-2 mb-2">'+
    '<div class="md:col-span-2"><label class="lbl">Ficha</label><select id="peFicha" class="inp" onchange="recalcPE()">'+optF+'</select></div>'+
    '<div><label class="lbl">Modo</label><select id="peModo" class="inp" onchange="recalcPE()"><option value="estandar">Estándar (CVU+fijos)</option><option value="proyecto">Proyecto (inversión total)</option></select></div>'+
    '<div><label class="lbl">Cant. fabricar</label><input id="peCant" type="number" min="1" class="inp" value="1000" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Precio venta $/u</label><input id="pePrecio" type="number" step="0.01" class="inp" value="10" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Inversión / fijos $</label><input id="peFijos" type="number" step="0.01" class="inp" value="10000" oninput="recalcPE()" title="En modo proyecto: costo total a recuperar. En estándar: fijos extra del periodo."></div>'+
    '<div><label class="lbl">Margen objetivo %</label><input id="peMargen" type="number" class="inp" value="20" oninput="recalcPE()"></div>'+
    '</div>'+
    '<label class="flex items-center gap-2 text-xs mb-2"><input type="checkbox" id="peUsarFijosFicha" checked onchange="recalcPE()"> (Modo estándar) sumar fijos de la ficha como total del periodo</label>'+
    '<div id="peResultado"></div>'+
    '<canvas id="peChart" height="120" class="mt-3 w-full max-w-2xl"></canvas>'+
    '</div>';
  window.recalcPE();
};

window.recalcPE = function(){
  var box = $('peResultado');
  if(!box || !activeCli) return;
  var fid = ($('peFicha')||{}).value;
  var modo = ($('peModo')||{}).value || 'estandar';
  var ficha = fid ? (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); }) : { componentes:[], costoUnit:0 };
  if(!ficha) ficha = { componentes:[], costoUnit:0 };

  var an = window.analizarPuntoEquilibrio(ficha, {
    modo: modo,
    precio: +(($('pePrecio')||{}).value||0),
    cantidad: +(($('peCant')||{}).value||0),
    fijosPeriodo: 0,
    inversionProyecto: modo==='proyecto' ? +(($('peFijos')||{}).value||0) : undefined,
    usarFijosFicha: modo==='estandar' ? !!($('peUsarFijosFicha')||{}).checked : false,
    // en estándar peFijos es extra
    margenObjetivoPct: +(($('peMargen')||{}).value||20)
  });
  // In estándar, peFijos es extra de periodo
  if(modo === 'estandar'){
    an = window.analizarPuntoEquilibrio(ficha, {
      modo: 'estandar',
      precio: +(($('pePrecio')||{}).value||0),
      cantidad: +(($('peCant')||{}).value||0),
      fijosPeriodo: +(($('peFijos')||{}).value||0),
      usarFijosFicha: !!($('peUsarFijosFicha')||{}).checked,
      margenObjetivoPct: +(($('peMargen')||{}).value||20)
    });
  }

  window._lastPE = an;
  window._lastPEFichaId = fid;
  window._lastPEFicha = ficha;

  var col = an.nivel==='danger'?'#b91c1c':(an.nivel==='warn'?'#b45309':'#047857');
  var bg = an.nivel==='danger'?'#fef2f2':(an.nivel==='warn'?'#fffbeb':'#ecfdf5');
  var alertHtml = (an.alertas||[]).map(function(a){
    var ic = a.tipo==='danger'?'fa-exclamation-triangle':(a.tipo==='warn'?'fa-exclamation-circle':(a.tipo==='ok'?'fa-check-circle':'fa-info-circle'));
    var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':(a.tipo==='ok'?'#047857':'#1e40af'));
    return '<div class="flex gap-2 text-xs mb-1"><i class="fas '+ic+'" style="color:'+c+'"></i><span>'+esc(a.msg)+'</span></div>';
  }).join('');

  box.innerHTML =
    '<div class="rounded-lg p-3 mb-3" style="background:'+bg+';border:1px solid '+col+'33"><p class="font-semibold text-sm mb-1" style="color:'+col+'">Diagnóstico ('+(an.modo==='proyecto'?'modo proyecto':'modo estándar')+')</p>'+alertHtml+'</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2 text-sm">'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">CVU</p><p class="font-bold">$'+an.cvu.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Fijos / inversión</p><p class="font-bold">$'+an.fijosPeriodo.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE unidades</p><p class="font-bold">'+(an.peUnidades!=null?an.peUnidades:'N/D')+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Precio mín. @ '+an.cant+' u.</p><p class="font-bold">$'+an.precioMinPE.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Utilidad</p><p class="font-bold" style="color:'+(an.utilidad>=0?'#047857':'#b91c1c')+'">$'+an.utilidad.toFixed(2)+'</p></div>'+
    '</div>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs mb-2">'+
    '<div class="p-2 border rounded"><b>Precio para margen '+(($('peMargen')||{}).value||20)+'%</b> a '+an.cant+' u.: <b>$'+an.precioObjetivo.toFixed(2)+'</b><br><span class="text-slate-500">Si sube la cantidad, este precio objetivo baja (más unidades reparten los fijos).</span></div>'+
    '<div class="p-2 border rounded"><b>Cantidad para ese margen</b> al precio actual: <b>'+(an.cantParaMargen!=null?an.cantParaMargen+' u.':'N/D')+'</b></div>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioMin()">Precio mínimo</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioObj()">Precio objetivo</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="peSugerirCantidad()">Cantidad = PE</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="peEnviarAOrden()">Enviar a orden</button>'+
    '</div>';

  try{
    var ctx = $('peChart');
    if(ctx && window.Chart){
      if(window._peChart){ try{ window._peChart.destroy(); }catch(e){} window._peChart = null; }
      var maxQ = Math.max(an.cant||0, an.peUnidades||0, 10) * 1.5;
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
          { label: 'Ingresos', data: dataIng, borderColor: '#047857', tension: 0.1, backgroundColor: 'transparent' },
          { label: 'Costos totales', data: dataCost, borderColor: '#b91c1c', tension: 0.1, backgroundColor: 'transparent' }
        ]},
        options: { responsive: true, plugins: { title: { display: true, text: 'Ingresos vs costos (cruce ≈ PE)' }, legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }
      });
    }
  }catch(e){}
};

/* ===== PDF con formato PDFX del ERP ===== */
window.pdfPuntoEquilibrio = function(){
  if(!window._lastPE){ toast('Calcule primero la proyección', true); return; }
  if(typeof PDFX === 'undefined'){ toast('Motor PDFX no disponible', true); return; }
  var an = window._lastPE;
  var ficha = window._lastPEFicha || {};
  var doc = PDFX.nuevo({
    titulo: 'Proyección y punto de equilibrio',
    sub: 'Producción / Costos',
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
  PDFX.seccion(doc, 'Parámetros del análisis ('+(an.modo==='proyecto'?'modo proyecto':'modo estándar')+')');
  PDFX.tabla(doc, ['Concepto', 'Valor'], [
    ['Modo', an.modo === 'proyecto' ? 'Proyecto (inversión total)' : 'Estándar (CVU + fijos)'],
    ['Costo variable unitario (CVU)', '$'+an.cvu.toFixed(2)],
    ['Fijos / inversión del periodo', '$'+an.fijosPeriodo.toFixed(2)],
    ['Margen de contribución / u', '$'+an.margenUnit.toFixed(2)],
    ['Punto de equilibrio (unidades)', an.peUnidades != null ? String(an.peUnidades) : 'N/D'],
    ['Ingresos en el PE', an.peIngresos != null ? '$'+an.peIngresos.toFixed(2) : '—'],
    ['Precio mínimo a la cantidad planificada', '$'+an.precioMinPE.toFixed(2)],
    ['Precio para margen objetivo', '$'+an.precioObjetivo.toFixed(2)],
    ['Ingresos proyectados', '$'+an.ingresos.toFixed(2)],
    ['Costos totales proyectados', '$'+an.costoTotal.toFixed(2)],
    ['Utilidad proyectada', '$'+an.utilidad.toFixed(2)+' ('+an.margenPct+'%)']
  ], { cols: { 1: { halign: 'right' } } });
  PDFX.seccion(doc, 'Recomendaciones');
  var rec = (an.alertas||[]).map(function(a){ return ['• '+a.msg]; });
  if(rec.length) PDFX.tabla(doc, ['Mensaje'], rec);
  else PDFX.texto(doc, 'Sin alertas adicionales.', { s: 9 });
  PDFX.texto(doc, 'Fórmula: PE = Fijos ÷ (Precio − CVU). Precio mínimo = CVU + Fijos/Cantidad (disminuye al aumentar la cantidad). Documento de control interno.', { s: 7.5, c: [100,116,139] });
  // chart image
  try{
    var canvas = $('peChart');
    if(canvas && doc._x.y < doc._x.h - 80){
      PDFX.seccion(doc, 'Gráfico ingresos vs costos');
      var img = canvas.toDataURL('image/png', 1.0);
      doc.addImage(img, 'PNG', doc._x.m, doc._x.y, doc._x.w - 2*doc._x.m, 55);
      doc._x.y += 60;
    }
  }catch(e){}
  PDFX.firma(doc);
  PDFX.guardar(doc, 'PE_'+(ficha.nombre||'proyeccion')+'_'+(activeCli&&activeCli.ident||'')+'.pdf', 'PDF proyección PE generado');
};

window.pdfProduccionResumen = function(){
  if(!activeCli || typeof PDFX === 'undefined'){ toast('PDF no disponible', true); return; }
  var d = activeCli.contData;
  var t = typeof totalesProduccion === 'function' ? totalesProduccion() : { fichas:0, ordenesActivas:0, cantTerminada:0, costoOrdenes:0 };
  var doc = PDFX.nuevo({
    titulo: 'Resumen de producción',
    sub: 'Fichas de costo · Órdenes · Inventario de fabricación',
    periodo: 'Corte '+new Date().toLocaleDateString('es-EC')
  });
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc, [
    { v: t.fichas, l: 'Fichas de costo' },
    { v: t.ordenesActivas, l: 'Órdenes activas' },
    { v: t.cantTerminada, l: 'Unidades terminadas' },
    { v: '$'+t.costoOrdenes.toFixed(2), l: 'Costo órdenes' }
  ]);
  PDFX.seccion(doc, 'Fichas de costo');
  var bodyF = (d.fichasCosto||[]).map(function(f){
    return [f.nombre||f.ptNom||'—', String((f.componentes||[]).length), '$'+(+f.costoUnit||0).toFixed(2)];
  });
  if(bodyF.length) PDFX.tabla(doc, ['Ficha', 'Componentes', 'Costo/u'], bodyF, { cols: { 2: { halign: 'right' } } });
  else PDFX.texto(doc, 'Sin fichas registradas.', { s: 9 });
  PDFX.seccion(doc, 'Órdenes de producción');
  var bodyO = (d.ordenesProd||[]).map(function(o){
    return [o.fecha||'', o.fichaNom||'', String(o.cant||0), '$'+(+o.costoTotal||0).toFixed(2), o.estado||''];
  });
  if(bodyO.length) PDFX.tabla(doc, ['Fecha', 'Ficha', 'Cant.', 'Costo', 'Estado'], bodyO, { cols: { 2: { halign: 'right' }, 3: { halign: 'right' } } });
  else PDFX.texto(doc, 'Sin órdenes.', { s: 9 });
  PDFX.firma(doc);
  PDFX.guardar(doc, 'produccion_'+(activeCli.ident||'cliente')+'.pdf', 'PDF resumen producción generado');
};

/* ===== Edición completa de orden: reconsiderar cantidad con recálculo de costo ===== */
window.editarOrdenProduccion = function(id){
  if(!activeCli) return;
  var d = activeCli.contData;
  var op = (d.ordenesProd||[]).find(function(o){ return String(o.id)===String(id); });
  if(!op){ toast('Orden no encontrada', true); return; }
  if(op.estado === 'ANULADA'){ toast('Orden anulada: no editable', true); return; }

  var nuevaCant = prompt('Reconsiderar orden #'+op.id+'\nFicha: '+(op.fichaNom||'')+'\nCantidad actual: '+op.cant+'\n\nNueva cantidad:', op.cant);
  if(nuevaCant === null) return;
  nuevaCant = +nuevaCant;
  if(!(nuevaCant > 0)){ toast('Cantidad inválida', true); return; }

  var ficha = (d.fichasCosto||[]).find(function(f){ return String(f.id)===String(op.fichaId); });
  var costoUnit = +op.costoUnit || (ficha && typeof calcCostoFicha==='function' ? calcCostoFicha(ficha) : 0);
  if(ficha && typeof calcCostoFicha==='function') costoUnit = calcCostoFicha(ficha);

  var delta = nuevaCant - (+op.cant || 0);
  // Ajustar stock PT o WIP
  if(op.estado === 'TERMINADA' && op.ptId){
    var pt = (d.productos||[]).find(function(x){ return String(x.id)===String(op.ptId); });
    if(pt){
      pt.stock = r2((+pt.stock||0) + delta);
      if(pt.stock < 0){ toast('Stock PT quedaría negativo; anule y cree otra orden', true); return; }
      pt.costo = costoUnit;
    }
  }
  if(op.estado === 'EN_PROCESO' && op.wipId){
    var wip = (d.productos||[]).find(function(x){ return String(x.id)===String(op.wipId); });
    if(wip){
      wip.stock = r2((+wip.stock||0) + delta);
      if(wip.stock < 0){ toast('Stock WIP insuficiente', true); return; }
      wip.costo = costoUnit;
    }
  }

  op.cantAnterior = op.cant;
  op.cant = nuevaCant;
  op.costoUnit = costoUnit;
  op.costoTotal = r2(costoUnit * nuevaCant);
  op.editado = new Date().toISOString();
  op.editadoPor = (typeof curUser !== 'undefined' ? curUser : '');

  // Asiento de ajuste simplificado
  try{
    if(typeof postAsiento === 'function' && delta !== 0 && costoUnit > 0){
      var monto = r2(Math.abs(delta) * costoUnit);
      var fecha = new Date().toISOString().slice(0,10);
      if(delta > 0){
        postAsiento(fecha, 'Ajuste OP#'+op.id+' +'+delta+' u.', [
          { cuenta: 'Inventario', debe: monto, haber: 0 },
          { cuenta: 'Inventario', debe: 0, haber: monto }
        ], 'op-adj-'+op.id+'-'+Date.now());
      }
    }
  }catch(e){}

  if(typeof bitAudit === 'function') bitAudit('Editó OP', 'OP#'+op.id+' '+op.cantAnterior+'→'+nuevaCant);
  if(typeof sv === 'function') sv();
  toast('Orden actualizada: '+op.cantAnterior+' → '+nuevaCant+' u. · costo $'+op.costoTotal.toFixed(2));
  if(typeof rProduccion === 'function') rProduccion();
  if(typeof rProductos === 'function') rProductos();
  if(typeof repararAsientosOperativos === 'function') try{ repararAsientosOperativos(); }catch(e){}
};

/** Sync: al cambiar tipo gasto en compras, refrescar producción si está abierta */
var _setTG88 = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, v){
  if(typeof _setTG88 === 'function') _setTG88.apply(this, arguments);
  setTimeout(function(){
    try{
      if(typeof rProduccion === 'function' && $('prodCostRoot')) rProduccion();
      if(typeof repararAsientosOperativos === 'function') repararAsientosOperativos();
    }catch(e){}
  }, 100);
};

/* Reforzar botones de órdenes en UI */
var _rProd88 = window.rProduccion;
window.rProduccion = function(){
  if(typeof _rProd88 === 'function') _rProd88.apply(this, arguments);
  setTimeout(function(){
    try{
      // Reemplazar onclick editarOrdenCantidad por editarOrdenProduccion
      document.querySelectorAll('[onclick*="editarOrdenCantidad"]').forEach(function(btn){
        var m = String(btn.getAttribute('onclick')).match(/editarOrdenCantidad\((\d+)\)/);
        if(m) btn.setAttribute('onclick', 'editarOrdenProduccion('+m[1]+')');
      });
    }catch(e){}
  }, 120);
};

console.log('JAVTEFA ERP v9.0 · PE modo proyecto · PDFX · editar órdenes · sync');
})();
