/* js/modulos-30-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 22775-23314 ==== */
/* ===== JAVTEFA ERP v9.0 · PE CORREGIDO · EDITAR · TOTALES · PDF =====
   BUGFIX PE:
   - Costos fijos del periodo NO se multiplican otra vez por cantidad
   - precioMin = CVU + Fijos/Q  → al subir Q, el precio mínimo BAJA
   - Fijos de ficha (luz, arriendo…) se tratan como TOTAL DEL PERIODO por defecto
   - Variables = materiales + MO directa + costos variables (por unidad)
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

window.desgloseFicha = function(ficha){
  if(!ficha || !activeCli) return { materiales:0, cvuExtra:0, fijosFicha:0, cvu:0 };
  var d = activeCli.contData;
  var materiales = 0;
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var cu = p ? (+p.costo||0) : (+c.costoUnit||0);
    materiales += (+c.cant||0) * cu;
  });
  materiales = r2(materiales);
  var cvuExtra = r2((+ficha.moDirecta||0) + (+ficha.costosVariables||0) + (+ficha.manoObra||0));
  // Estos se interpretan como FIJOS DEL PERIODO (no por unidad), salvo que el usuario diga lo contrario
  var fijosFicha = r2(
    (+ficha.moIndirecta||0)+(+ficha.servLuz||0)+(+ficha.servAgua||0)+(+ficha.servOtros||0)+
    (+ficha.arriendo||0)+(+ficha.costosFijos||0)+(+ficha.depreciacion||0)+(+ficha.otrosFab||0)+(+ficha.cif||0)
  );
  var cvu = r2(materiales + cvuExtra);
  return { materiales: materiales, cvuExtra: cvuExtra, fijosFicha: fijosFicha, cvu: cvu, costoUnitFicha: r2(cvu + fijosFicha) };
};

window.analizarPuntoEquilibrio = function(ficha, opts){
  opts = opts || {};
  var dsg = window.desgloseFicha(ficha);
  var precio = +opts.precio || 0;
  var cant = Math.max(0, +opts.cantidad || 0);
  var cvu = dsg.cvu;

  // Fijos del periodo: manual + (opcional) fijos cargados en la ficha UNA sola vez
  var fijosManual = +opts.fijosPeriodo || 0;
  var fijosFicha = dsg.fijosFicha;
  var fijosPeriodo = r2(fijosManual + (opts.usarFijosFicha !== false ? fijosFicha : 0));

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

  // Clave: al aumentar Q, Fixed/Q baja → precio mínimo baja
  var precioMinPE = cant > 0 ? r2(cvu + fijosPeriodo / cant) : r2(cvu + fijosPeriodo);
  var margenObj = Math.min(0.95, Math.max(0, (+opts.margenObjetivoPct || 20) / 100));
  // Precio para margen sobre ventas: U = I - C; U/I = m → I - C = m*I → I*(1-m)=C → I = C/(1-m) → P = C/(Q*(1-m))
  var precioObjetivo = cant > 0
    ? r2(costoTotal / (cant * (1 - margenObj)))
    : r2((cvu + fijosPeriodo) / (1 - margenObj));

  // Cantidad para lograr utilidad objetivo en $ (opcional) o margen
  // Para margen m: (P*Q - CVU*Q - F)/ (P*Q) = m → Q*(P-CVU) = F + m*P*Q → Q*(P-CVU-m*P)=F → Q = F / (P*(1-m)-CVU)
  var cantParaMargen = null;
  var den = precio * (1 - margenObj) - cvu;
  if(den > 0.0001 && fijosPeriodo >= 0){
    cantParaMargen = Math.ceil(fijosPeriodo / den);
  }

  var alertas = [];
  var nivel = 'ok';
  if(precio <= 0){
    alertas.push({ tipo:'warn', msg:'Indique precio de venta para calcular el punto de equilibrio.' });
    nivel = 'warn';
  } else if(margenUnit <= 0){
    alertas.push({ tipo:'danger', msg:'Precio $'+precio.toFixed(2)+' ≤ costo variable $'+cvu.toFixed(2)+'. Suba el precio al menos a $'+(cvu+0.01).toFixed(2)+' antes de pensar en fijos.' });
    nivel = 'danger';
  } else {
    if(peUnidades != null && cant > 0 && cant < peUnidades){
      alertas.push({ tipo:'danger', msg:'Con '+cant+' u. NO llega al PE ('+peUnidades+' u.). Faltan '+(peUnidades-cant)+' u. o suba el precio (mín. para empatar con '+cant+' u.: $'+precioMinPE.toFixed(2)+').' });
      nivel = 'danger';
    } else if(peUnidades != null && cant >= peUnidades && utilidad >= 0){
      alertas.push({ tipo:'ok', msg:'Sobre el PE. Utilidad proyectada $'+utilidad.toFixed(2)+' ('+margenPct+'%).' });
    }
    if(utilidad < 0 && cant > 0 && margenUnit > 0){
      alertas.push({ tipo:'danger', msg:'Pérdida $'+Math.abs(utilidad).toFixed(2)+'. Precio mínimo a '+cant+' u.: $'+precioMinPE.toFixed(2)+'.' });
      nivel = 'danger';
    } else if(utilidad >= 0 && margenPct < (+opts.margenObjetivoPct||20) && cant > 0){
      alertas.push({ tipo:'warn', msg:'Margen '+margenPct+'% < objetivo. Precio sugerido $'+precioObjetivo.toFixed(2)+' o producir ~'+(cantParaMargen||'—')+' u. al precio actual.' });
      if(nivel==='ok') nivel = 'warn';
    }
    if(peUnidades != null){
      alertas.push({ tipo:'info', msg:'PE: '+peUnidades+' unidades (ingresos $'+(peIngresos||0).toFixed(2)+'). Fórmula: Fijos $'+fijosPeriodo.toFixed(2)+' ÷ (Precio − CVU) $'+margenUnit.toFixed(2)+'.' });
    }
    // Explicar comportamiento correcto
    if(cant >= 2){
      var pMin2 = r2(cvu + fijosPeriodo / Math.max(1, Math.floor(cant/2)));
      alertas.push({ tipo:'info', msg:'A más volumen, menor precio mínimo: a '+Math.floor(cant/2)+' u. necesitaría $'+pMin2.toFixed(2)+'; a '+cant+' u. necesita $'+precioMinPE.toFixed(2)+'.' });
    }
  }

  return {
    dsg: dsg, precio: precio, cant: cant, fijosPeriodo: fijosPeriodo, cvu: cvu,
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
    var dsg = window.desgloseFicha(f);
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' · CVU $'+dsg.cvu.toFixed(2)+' · Fijos ficha $'+dsg.fijosFicha.toFixed(2)+'</option>';
  }).join('');

  host.innerHTML =
    '<div class="panel border-l-4 border-l-navy-700 mb-4">'+
    '<div class="flex flex-wrap justify-between gap-2 mb-2">'+
    '<div><h3 class="font-semibold text-navy-800"><i class="fas fa-balance-scale text-gold-500"></i> Punto de equilibrio y proyección</h3>'+
    '<p class="text-[11px] text-slate-500">Fijos del periodo se dividen entre más unidades al producir más → el precio mínimo baja. CVU es solo materiales + variables por unidad.</p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfPuntoEquilibrio()"><i class="fas fa-file-pdf text-red-500"></i> PDF proyección</button>'+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-2">'+
    '<div class="md:col-span-2"><label class="lbl">Ficha</label><select id="peFicha" class="inp" onchange="recalcPE()">'+optF+'</select></div>'+
    '<div><label class="lbl">Cant. fabricar</label><input id="peCant" type="number" min="1" class="inp" value="100" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Precio venta $/u</label><input id="pePrecio" type="number" step="0.01" class="inp" value="0" oninput="recalcPE()"></div>'+
    '<div><label class="lbl">Fijos extra periodo $</label><input id="peFijos" type="number" step="0.01" class="inp" value="0" oninput="recalcPE()" title="Además de los fijos de la ficha"></div>'+
    '<div><label class="lbl">Margen objetivo %</label><input id="peMargen" type="number" class="inp" value="20" oninput="recalcPE()"></div>'+
    '</div>'+
    '<label class="flex items-center gap-2 text-xs mb-3"><input type="checkbox" id="peUsarFijosFicha" checked onchange="recalcPE()"> Incluir fijos de la ficha (luz, arriendo, MO indirecta…) como <b>total del periodo</b> (no se multiplican por cantidad)</label>'+
    '<div id="peResultado"></div>'+
    '<canvas id="peChart" height="120" class="mt-3 w-full max-w-2xl"></canvas>'+
    '</div>';
  window.recalcPE();
};

window._peChart = null;
window.recalcPE = function(){
  var box = $('peResultado');
  if(!box || !activeCli) return;
  var fid = ($('peFicha')||{}).value;
  if(!fid){ box.innerHTML = '<p class="text-slate-400 text-xs">Seleccione una ficha.</p>'; return; }
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fid); });
  if(!ficha) return;

  var precio = +(($('pePrecio')||{}).value||0);
  if(precio <= 0 && ficha.ptId){
    var pt = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(ficha.ptId); });
    if(pt && (+pt.pvp||+pt.precio||0)>0){ precio = +pt.pvp||+pt.precio; if($('pePrecio')) $('pePrecio').value = precio; }
  }

  var an = window.analizarPuntoEquilibrio(ficha, {
    precio: precio,
    cantidad: +(($('peCant')||{}).value||0),
    fijosPeriodo: ($('peFijos')||{}).value,
    usarFijosFicha: !!($('peUsarFijosFicha')||{}).checked,
    margenObjetivoPct: +(($('peMargen')||{}).value||20)
  });
  window._lastPE = an;
  window._lastPEFichaId = fid;
  window._lastPEFicha = ficha;

  var col = an.nivel==='danger'?'#b91c1c':(an.nivel==='warn'?'#b45309':'#047857');
  var bg = an.nivel==='danger'?'#fef2f2':(an.nivel==='warn'?'#fffbeb':'#ecfdf5');
  var alertHtml = an.alertas.map(function(a){
    var ic = a.tipo==='danger'?'fa-exclamation-triangle':(a.tipo==='warn'?'fa-exclamation-circle':(a.tipo==='ok'?'fa-check-circle':'fa-info-circle'));
    var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':(a.tipo==='ok'?'#047857':'#1e40af'));
    return '<div class="flex gap-2 text-xs mb-1"><i class="fas '+ic+'" style="color:'+c+'"></i><span>'+esc(a.msg)+'</span></div>';
  }).join('');

  box.innerHTML =
    '<div class="rounded-lg p-3 mb-3" style="background:'+bg+';border:1px solid '+col+'33"><p class="font-semibold text-sm mb-1" style="color:'+col+'">Diagnóstico</p>'+alertHtml+'</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2 text-sm">'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">CVU (variable/u)</p><p class="font-bold">$'+an.cvu.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Fijos periodo</p><p class="font-bold">$'+an.fijosPeriodo.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">PE unidades</p><p class="font-bold">'+(an.peUnidades!=null?an.peUnidades:'N/D')+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Precio mín. @ '+an.cant+' u.</p><p class="font-bold">$'+an.precioMinPE.toFixed(2)+'</p></div>'+
    '<div class="p-2 bg-slate-50 rounded border"><p class="text-[10px] text-slate-500">Utilidad</p><p class="font-bold" style="color:'+(an.utilidad>=0?'#047857':'#b91c1c')+'">$'+an.utilidad.toFixed(2)+'</p></div>'+
    '</div>'+
    '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs mb-2">'+
    '<div class="p-2 border rounded"><b>Precio para margen '+(($('peMargen')||{}).value||20)+'%</b><br>$'+an.precioObjetivo.toFixed(2)+'/u</div>'+
    '<div class="p-2 border rounded"><b>Cant. para ese margen al precio actual</b><br>'+(an.cantParaMargen!=null?an.cantParaMargen+' u.':'N/D (suba precio)')+'</div>'+
    '<div class="p-2 border rounded"><b>Materiales $'+an.dsg.materiales.toFixed(2)+'</b> + var. $'+an.dsg.cvuExtra.toFixed(2)+' · Fijos ficha $'+an.dsg.fijosFicha.toFixed(2)+'</div>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioMin()">Precio mínimo</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="peAplicarPrecioObj()">Precio objetivo</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="peSugerirCantidad()">Cantidad = PE</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="peEnviarAOrden()">Enviar a orden</button>'+
    '</div>';

  // Gráfico costos vs ingresos
  try{
    var ctx = $('peChart');
    if(ctx && window.Chart){
      if(window._peChart){ window._peChart.destroy(); window._peChart = null; }
      var maxQ = Math.max(an.cant||0, an.peUnidades||0, 10) * 1.5;
      var labels = [], dataIng = [], dataCost = [], dataPE = [];
      var steps = 8;
      for(var i=0;i<=steps;i++){
        var q = Math.round(maxQ * i / steps) || (i===0?0:1);
        labels.push(String(q));
        dataIng.push(r2(precio * q));
        dataCost.push(r2(an.cvu * q + an.fijosPeriodo));
        dataPE.push(an.peUnidades!=null && q >= an.peUnidades ? r2(precio * an.peUnidades) : null);
      }
      window._peChart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            { label: 'Ingresos', data: dataIng, borderColor: '#047857', backgroundColor: 'transparent', tension: 0.1 },
            { label: 'Costos totales', data: dataCost, borderColor: '#b91c1c', backgroundColor: 'transparent', tension: 0.1 }
          ]
        },
        options: {
          responsive: true,
          plugins: {
            title: { display: true, text: 'Ingresos vs costos por volumen (cruce ≈ punto de equilibrio)' },
            legend: { position: 'bottom' }
          },
          scales: { x: { title: { display: true, text: 'Unidades' } }, y: { beginAtZero: true } }
        }
      });
    }
  }catch(e){ console.warn(e); }
};

window.peAplicarPrecioMin = function(){ if(window._lastPE && $('pePrecio')){ $('pePrecio').value = window._lastPE.precioMinPE; window.recalcPE(); } };
window.peAplicarPrecioObj = function(){ if(window._lastPE && $('pePrecio')){ $('pePrecio').value = window._lastPE.precioObjetivo; window.recalcPE(); } };
window.peSugerirCantidad = function(){
  if(!window._lastPE || window._lastPE.peUnidades==null){ toast('PE no calculable', true); return; }
  if($('peCant')){ $('peCant').value = window._lastPE.peUnidades; window.recalcPE(); }
};
window.peEnviarAOrden = function(){
  var cant = +(($('peCant')||{}).value||0);
  var fid = ($('peFicha')||{}).value;
  if($('opCant')) $('opCant').value = cant||1;
  if($('opFicha') && fid) $('opFicha').value = fid;
  if(window._lastPE && window._lastPE.nivel==='danger'){
    if(!confirm('El plan no cubre costos. ¿Enviar de todos modos a la orden?')) return;
  }
  toast('Cantidad enviada a orden de producción');
};

/* ===== EDITAR FICHA ===== */
window.editarFichaCosto = function(id){
  if(!activeCli) return;
  var f = (activeCli.contData.fichasCosto||[]).find(function(x){ return String(x.id)===String(id); });
  if(!f){ toast('Ficha no encontrada', true); return; }
  if($('fcPtId') && f.ptId) $('fcPtId').value = f.ptId;
  if($('fcNombre')) $('fcNombre').value = f.nombre || f.ptNom || '';
  (window.RUBROS_COSTO||[]).forEach(function(r){
    if($('fc_'+r.k)) $('fc_'+r.k).value = +(f[r.k]||0);
  });
  var tb = $('fcCompRows');
  if(tb){
    tb.innerHTML = '';
    (f.componentes||[]).forEach(function(c){
      window.addFcRow(c.tipo||'MATERIA_PRIMA');
      var tr = tb.lastElementChild;
      if(tr){
        var sel = tr.querySelector('.fc-prod');
        var cant = tr.querySelector('.fc-cant');
        var tipo = tr.querySelector('.fc-tipo');
        if(tipo){ tipo.value = c.tipo||'MATERIA_PRIMA'; if(sel) sel.innerHTML = window._optsTipo(tipo.value); }
        if(sel) sel.value = c.prodId;
        if(cant) cant.value = c.cant;
      }
    });
    if(!(f.componentes||[]).length){ window.addFcRow('MATERIA_PRIMA'); window.addFcRow('INSUMO'); }
  }
  window._editFichaId = f.id;
  toast('Ficha cargada para editar. Guarde para actualizar.');
  try{ $('fcNombre').scrollIntoView({behavior:'smooth', block:'center'}); }catch(e){}
};

var _guardarFicha = window.guardarFichaCosto;
window.guardarFichaCosto = function(){
  // If editing, temporarily ensure update by same pt / id
  var editId = window._editFichaId;
  if(editId && activeCli){
    var d = activeCli.contData;
    d.fichasCosto = d.fichasCosto || [];
    // call original then fix id
    if(typeof _guardarFicha === 'function') _guardarFicha();
    // Re-find last saved and force id if duplicate by name
    var nombre = (($('fcNombre')||{}).value||'').trim();
    var f = d.fichasCosto.find(function(x){ return String(x.id)===String(editId); });
    if(!f){
      // original may have pushed new - merge into editId
      var last = d.fichasCosto[d.fichasCosto.length-1];
      if(last){
        var copy = Object.assign({}, last, { id: editId });
        d.fichasCosto = d.fichasCosto.filter(function(x){ return String(x.id)!==String(last.id) && String(x.id)!==String(editId); });
        d.fichasCosto.push(copy);
        if(typeof sv==='function') sv();
      }
    }
    window._editFichaId = null;
    if(typeof rProduccion==='function') rProduccion();
    return;
  }
  if(typeof _guardarFicha === 'function') return _guardarFicha.apply(this, arguments);
};

window.eliminarFichaCosto = function(id){
  if(!activeCli || !confirm('¿Eliminar esta ficha de costo?')) return;
  activeCli.contData.fichasCosto = (activeCli.contData.fichasCosto||[]).filter(function(f){ return String(f.id)!==String(id); });
  if(typeof sv==='function') sv();
  toast('Ficha eliminada');
  if(typeof rProduccion==='function') rProduccion();
};

/* ===== EDITAR / ANULAR ORDEN ===== */
window.anularOrdenProduccion = function(id){
  if(!activeCli || !confirm('¿Anular esta orden? Se intentará revertir el stock de PT/WIP (no se regeneran MP consumidos automáticamente).')) return;
  var d = activeCli.contData;
  var op = (d.ordenesProd||[]).find(function(o){ return String(o.id)===String(id); });
  if(!op) return;
  if(op.estado === 'ANULADA'){ toast('Ya está anulada', true); return; }
  // Revert PT or WIP stock
  if(op.estado === 'TERMINADA' && op.ptId){
    var pt = (d.productos||[]).find(function(x){ return String(x.id)===String(op.ptId); });
    if(pt){ pt.stock = r2(Math.max(0, (+pt.stock||0) - (+op.cant||0))); }
  }
  if(op.estado === 'EN_PROCESO' && op.wipId){
    var wip = (d.productos||[]).find(function(x){ return String(x.id)===String(op.wipId); });
    if(wip){ wip.stock = r2(Math.max(0, (+wip.stock||0) - (+op.cant||0))); }
  }
  op.estado = 'ANULADA';
  op.fechaAnulacion = new Date().toISOString().slice(0,10);
  if(typeof bitAudit==='function') bitAudit('Anuló OP', 'OP#'+id);
  if(typeof sv==='function') sv();
  toast('Orden anulada');
  if(typeof rProduccion==='function') rProduccion();
};

window.editarOrdenCantidad = function(id){
  if(!activeCli) return;
  var op = (activeCli.contData.ordenesProd||[]).find(function(o){ return String(o.id)===String(id); });
  if(!op || op.estado==='ANULADA'){ toast('No editable', true); return; }
  var n = prompt('Nueva cantidad (solo registro; no re-consume MP). Para recalcular costos anule y cree otra orden.', op.cant);
  if(n===null) return;
  n = +n;
  if(!(n>0)){ toast('Cantidad inválida', true); return; }
  var old = op.cant;
  op.cant = n;
  op.costoTotal = r2((+op.costoUnit||0)*n);
  op.editado = new Date().toISOString();
  op.cantAnterior = old;
  if(typeof sv==='function') sv();
  toast('Cantidad actualizada '+old+' → '+n+' (revise stock manualmente si hace falta)');
  if(typeof rProduccion==='function') rProduccion();
};

/* ===== TOTALES ===== */
window.totalesProduccion = function(){
  if(!activeCli) return { fichas:0, ordenes:0, ordenesActivas:0, costoOrdenes:0, cantTerminada:0 };
  var d = activeCli.contData;
  var ops = d.ordenesProd||[];
  var activas = ops.filter(function(o){ return o.estado!=='ANULADA'; });
  return {
    fichas: (d.fichasCosto||[]).length,
    ordenes: ops.length,
    ordenesActivas: activas.length,
    costoOrdenes: r2(activas.reduce(function(s,o){ return s+(+o.costoTotal||0); },0)),
    cantTerminada: activas.filter(function(o){ return o.estado==='TERMINADA'; }).reduce(function(s,o){ return s+(+o.cant||0); },0)
  };
};

/* ===== PDF ===== */
window.pdfPuntoEquilibrio = function(){
  if(!window._lastPE){ toast('Calcule primero una proyección', true); return; }
  var an = window._lastPE;
  var ficha = window._lastPEFicha || {};
  try{
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if(!jsPDF){ toast('jsPDF no disponible', true); return; }
    var doc = new jsPDF();
    var y = 16;
    doc.setFontSize(14);
    doc.text('Proyección de producción y punto de equilibrio', 14, y); y+=8;
    doc.setFontSize(10);
    doc.text('Cliente: '+(activeCli?activeCli.nombre:''), 14, y); y+=6;
    doc.text('Ficha: '+(ficha.nombre||ficha.ptNom||''), 14, y); y+=6;
    doc.text('Generado: '+new Date().toLocaleString('es-EC'), 14, y); y+=10;
    doc.text('Cantidad planificada: '+an.cant+' u.', 14, y); y+=6;
    doc.text('Precio venta: $'+an.precio.toFixed(2), 14, y); y+=6;
    doc.text('Costo variable unitario (CVU): $'+an.cvu.toFixed(2), 14, y); y+=6;
    doc.text('Fijos del periodo: $'+an.fijosPeriodo.toFixed(2), 14, y); y+=6;
    doc.text('Punto de equilibrio: '+(an.peUnidades!=null?an.peUnidades+' u.':'N/D'), 14, y); y+=6;
    doc.text('Precio mínimo @ cantidad: $'+an.precioMinPE.toFixed(2), 14, y); y+=6;
    doc.text('Precio objetivo (margen): $'+an.precioObjetivo.toFixed(2), 14, y); y+=6;
    doc.text('Utilidad proyectada: $'+an.utilidad.toFixed(2)+' ('+an.margenPct+'%)', 14, y); y+=10;
    doc.setFontSize(11);
    doc.text('Alertas / recomendaciones:', 14, y); y+=6;
    doc.setFontSize(9);
    (an.alertas||[]).forEach(function(a){
      var lines = doc.splitTextToSize('• '+a.msg, 180);
      doc.text(lines, 14, y);
      y += lines.length * 5 + 2;
      if(y > 270){ doc.addPage(); y = 20; }
    });
    y += 6;
    doc.setFontSize(8);
    doc.text('Fórmula PE = Fijos ÷ (Precio − CVU). Precio mín. = CVU + Fijos/Cantidad (baja al producir más).', 14, y);
    y += 10;
    // Mini chart as table of points
    doc.setFontSize(10);
    doc.text('Tabla ingresos vs costos', 14, y); y+=6;
    doc.setFontSize(8);
    doc.text('Unidades', 14, y); doc.text('Ingresos', 50, y); doc.text('Costos', 90, y); y+=5;
    var maxQ = Math.max(an.cant||0, an.peUnidades||0, 10) * 1.2;
    for(var i=0;i<=5;i++){
      var q = Math.round(maxQ * i / 5);
      doc.text(String(q), 14, y);
      doc.text('$'+r2(an.precio*q).toFixed(2), 50, y);
      doc.text('$'+r2(an.cvu*q+an.fijosPeriodo).toFixed(2), 90, y);
      y+=5;
    }
    // Try chart image
    try{
      var canvas = $('peChart');
      if(canvas){
        var img = canvas.toDataURL('image/png', 1.0);
        if(y > 180){ doc.addPage(); y = 20; }
        doc.addImage(img, 'PNG', 14, y, 180, 70);
      }
    }catch(e){}
    doc.save('proyeccion_PE_'+(ficha.nombre||'ficha').replace(/\s+/g,'_')+'.pdf');
    toast('PDF generado');
  }catch(e){ console.warn(e); toast('No se pudo generar PDF', true); }
};

window.pdfProduccionResumen = function(){
  if(!activeCli) return;
  var t = window.totalesProduccion();
  var d = activeCli.contData;
  try{
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if(!jsPDF){ toast('jsPDF no disponible', true); return; }
    var doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('Resumen de producción — '+(activeCli.nombre||''), 14, 16);
    doc.setFontSize(10);
    doc.text('Fichas: '+t.fichas+' · Órdenes activas: '+t.ordenesActivas+' · Cant. terminada: '+t.cantTerminada+' · Costo órdenes: $'+t.costoOrdenes.toFixed(2), 14, 24);
    var y = 34;
    doc.text('Fichas de costo', 14, y); y+=6;
    (d.fichasCosto||[]).forEach(function(f){
      doc.text('- '+(f.nombre||f.ptNom)+' · $'+(+f.costoUnit||0).toFixed(2)+'/u · '+(f.componentes||[]).length+' comp.', 16, y);
      y+=5; if(y>270){ doc.addPage(); y=20; }
    });
    y+=4; doc.text('Órdenes', 14, y); y+=6;
    (d.ordenesProd||[]).forEach(function(o){
      doc.text('- '+o.fecha+' · '+(o.fichaNom||'')+' · x'+o.cant+' · $'+(+o.costoTotal||0).toFixed(2)+' · '+o.estado, 16, y);
      y+=5; if(y>270){ doc.addPage(); y=20; }
    });
    doc.save('produccion_'+(activeCli.ident||'cliente')+'.pdf');
    toast('PDF resumen generado');
  }catch(e){ toast('Error PDF', true); }
};

/* Patch rProduccion lists with edit buttons + totals */
var _rProd87 = window.rProduccion;
window.rProduccion = function(){
  if(typeof _rProd87 === 'function') _rProd87.apply(this, arguments);
  setTimeout(function(){
    try{
      var root = $('prodCostRoot');
      if(!root || !activeCli) return;
      // PE host first
      var host = $('pePanelHost');
      if(!host){ host = document.createElement('div'); host.id = 'pePanelHost'; root.insertBefore(host, root.firstChild); }
      window.pintarPanelPE();

      // Totals bar
      var t = window.totalesProduccion();
      var bar = $('prodTotalesBar');
      if(!bar){ bar = document.createElement('div'); bar.id = 'prodTotalesBar'; bar.className = 'panel mb-3'; root.appendChild(bar); }
      bar.innerHTML = '<div class="flex flex-wrap justify-between gap-2 items-center">'+
        '<div class="text-sm"><b>Totales:</b> '+t.fichas+' fichas · '+t.ordenesActivas+' órdenes activas · '+t.cantTerminada+' u. terminadas · costo órdenes <b>$'+t.costoOrdenes.toFixed(2)+'</b></div>'+
        '<button type="button" class="btn btn-o btn-sm" onclick="pdfProduccionResumen()"><i class="fas fa-file-pdf text-red-500"></i> PDF resumen producción</button></div>';

      // Enhance fichas table if present — inject edit buttons via list rebuild note
      var d = activeCli.contData;
      var fichasBox = null;
      root.querySelectorAll('h4,h3').forEach(function(h){
        if(/Fichas registradas/i.test(h.textContent)) fichasBox = h.parentElement;
      });
      if(fichasBox && (d.fichasCosto||[]).length){
        var html = '<h4 class="font-semibold text-sm mb-1">Fichas registradas</h4><table class="tbl text-xs"><thead><tr><th>Ficha</th><th>Comp.</th><th>Costo/u</th><th></th></tr></thead><tbody>'+
          d.fichasCosto.map(function(f){
            return '<tr><td>'+esc(f.nombre||f.ptNom)+'</td><td>'+(f.componentes||[]).length+'</td><td>$'+(+f.costoUnit||0).toFixed(2)+'</td>'+
              '<td class="text-right whitespace-nowrap">'+
              '<button type="button" class="btn btn-o btn-sm" onclick="editarFichaCosto('+f.id+')" title="Editar"><i class="fas fa-edit"></i></button> '+
              '<button type="button" class="btn btn-d btn-sm" onclick="eliminarFichaCosto('+f.id+')" title="Eliminar"><i class="fas fa-trash"></i></button></td></tr>';
          }).join('')+'</tbody></table>';
        // replace last part - find table parent
        var tables = fichasBox.querySelectorAll('table');
        if(tables.length){ fichasBox.innerHTML = html; }
      }

      // Ordenes edit/anular
      root.querySelectorAll('h4,h3').forEach(function(h){
        if(/^Órdenes$/i.test(h.textContent.trim()) || /Órdenes$/i.test(h.textContent.trim())){
          var parent = h.parentElement;
          var ops = (activeCli.contData.ordenesProd||[]).slice().reverse();
          parent.innerHTML = '<h4 class="font-semibold text-sm mb-1">Órdenes</h4>'+
            (ops.length ? '<table class="tbl text-xs"><thead><tr><th>Fecha</th><th>Ficha</th><th>Cant</th><th>Costo</th><th>Estado</th><th></th></tr></thead><tbody>'+
            ops.map(function(o){
              var btns = '';
              if(o.estado==='EN_PROCESO') btns += '<button class="btn btn-g btn-sm" onclick="terminarWIP('+o.id+')">Terminar</button> ';
              if(o.estado!=='ANULADA'){
                btns += '<button class="btn btn-o btn-sm" onclick="editarOrdenCantidad('+o.id+')" title="Editar cant."><i class="fas fa-edit"></i></button> ';
                btns += '<button class="btn btn-d btn-sm" onclick="anularOrdenProduccion('+o.id+')" title="Anular"><i class="fas fa-ban"></i></button>';
              }
              return '<tr><td>'+esc(o.fecha)+'</td><td>'+esc(o.fichaNom)+'</td><td>'+o.cant+'</td><td>$'+(+o.costoTotal||0).toFixed(2)+'</td><td>'+esc(o.estado)+'</td><td class="text-right whitespace-nowrap">'+btns+'</td></tr>';
            }).join('')+'</tbody></table>' : '<p class="text-xs text-slate-400">Sin órdenes</p>');
        }
      });
    }catch(e){ console.warn(e); }
  }, 80);
};

console.log('JAVTEFA ERP v9.0 · PE corregido (precio baja con más volumen) · editar · totales · PDF');
})();
