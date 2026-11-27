/* js/parches/03-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 34037-34440 ==== */
/* ========================================================================
   JAVTEFA v10.5.2 · PDF Análisis Financiero con PDFX (mismo estilo resumen)
   · Ratios clicables con detalle minucioso (inyección en ratioCard)
   ======================================================================== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var fMoney=function(n){try{return typeof fM==='function'?fM(n):('$'+r2(+n||0).toFixed(2))}catch(e){return '$'+r2(+n||0).toFixed(2)}};
var tst=function(m,e){try{if(typeof toast==='function')toast(m,!!e)}catch(x){}};

/* ---- Mapa título → clave detalle ---- */
window.AF_RATIO_KEY_MAP = {
  'liquidez corriente':'liquidez',
  'prueba ácida':'acida',
  'prueba acida':'acida',
  'liquidez de caja':'caja',
  'capital de trabajo':'capitalTrabajo',
  'capital de trabajo $':'capitalTrabajo',
  'caja / bancos $':'caja',
  'caja / bancos':'caja',
  'caja/bancos $':'caja',
  'rotación inventarios':'rotInv',
  'rotacion inventarios':'rotInv',
  'días inventario':'diasInv',
  'dias inventario':'diasInv',
  'días cobro':'diasCobro',
  'dias cobro':'diasCobro',
  'días pago':'diasPago',
  'dias pago':'diasPago',
  'apalancamiento':'apalancamiento',
  'endeudamiento':'endeudamiento',
  'activo total $':'activoTotal',
  'activo total':'activoTotal',
  'patrimonio $':'patrimonio',
  'patrimonio':'patrimonio',
  'margen bruto':'margenBruto',
  'margen neto':'margenNeto',
  'roa':'roa',
  'roe':'roe',
  'rotación activos':'rotActivos',
  'rotacion activos':'rotActivos',
  'gastos / ventas':'gastosVentas',
  'gastos/ventas':'gastosVentas',
  'ciclo de efectivo':'cicloEfectivo',
  'autonomía':'autonomia',
  'autonomia':'autonomia'
};

/* Asegurar catálogo de detalle (por si el patch anterior no cargó) */
if(!window.AF_RATIO_DETAIL){
  window.AF_RATIO_DETAIL = {
    liquidez:{titulo:'Liquidez corriente',formula:'Activo corriente ÷ Pasivo corriente',ideal:'Ideal 1.5–2.0. <1 riesgo de no cubrir corto plazo.',interpretacion:'Capacidad de pagar deudas de corto plazo con activos corrientes.',datos:['Activo corriente','Pasivo corriente'],acciones_bajo:['Acelerar cobranzas','Negociar plazos proveedores','Evitar deuda corta'],acciones_alto:['Evaluar liquidez ociosa']},
    acida:{titulo:'Prueba ácida',formula:'(AC − Inventario) ÷ PC',ideal:'≥1.0',interpretacion:'Liquidez sin depender del inventario.',datos:['AC','Inventario','PC'],acciones_bajo:['Reforzar caja y CxC'],acciones_alto:['Mantener']},
    capitalTrabajo:{titulo:'Capital de trabajo',formula:'AC − PC',ideal:'Positivo',interpretacion:'Colchón operativo.',datos:['AC','PC'],acciones_bajo:['Inyectar capital'],acciones_alto:['Monitorear erosión']},
    caja:{titulo:'Caja / Bancos',formula:'Disponibilidades',ideal:'≥ 1 mes de gastos fijos',interpretacion:'Liquidez inmediata.',datos:['Caja','Bancos'],acciones_bajo:['Plan de caja'],acciones_alto:['Proyectar flujo']},
    rotInv:{titulo:'Rotación inventarios',formula:'CMV ÷ Inventario promedio',ideal:'Según giro',interpretacion:'Veces que rota el stock.',datos:['CMV','Inventario'],acciones_bajo:['Liquidar stock lento'],acciones_alto:['Vigilar quiebres']},
    diasInv:{titulo:'Días inventario',formula:'360 ÷ Rotación',ideal:'15–45 comercio; mayor en textil',interpretacion:'Días en bodega.',datos:['Rotación'],acciones_bajo:['Riesgo desabastecer'],acciones_alto:['Depurar catálogo']},
    diasCobro:{titulo:'Días cobro',formula:'360 × CxC ÷ Ventas',ideal:'≤ plazo contractual',interpretacion:'Demora en cobrar.',datos:['CxC','Ventas'],acciones_bajo:['OK'],acciones_alto:['Gestión de cartera']},
    diasPago:{titulo:'Días pago',formula:'360 × CxP ÷ Compras',ideal:'Alineado a proveedores',interpretacion:'Demora en pagar.',datos:['CxP','Compras'],acciones_bajo:['Negociar más plazo'],acciones_alto:['Evitar mora']},
    apalancamiento:{titulo:'Apalancamiento',formula:'Pasivo ÷ Patrimonio',ideal:'<1 sano; >2 alerta',interpretacion:'Deuda por cada $ de patrimonio.',datos:['Pasivo','Patrimonio'],acciones_bajo:['Conservador'],acciones_alto:['No más deuda corta']},
    endeudamiento:{titulo:'Endeudamiento',formula:'Pasivo ÷ Activo',ideal:'<0.5 cómodo',interpretacion:'Activos financiados por terceros.',datos:['Pasivo','Activo'],acciones_bajo:['Margen para invertir'],acciones_alto:['Desapalancar']},
    activoTotal:{titulo:'Activo total',formula:'Suma activos',ideal:'Coherente con operación',interpretacion:'Base de recursos.',datos:['Balance'],acciones_bajo:['Subregistro?'],acciones_alto:['Ver ROA']},
    patrimonio:{titulo:'Patrimonio',formula:'Activo − Pasivo',ideal:'Creciente',interpretacion:'Participación dueños.',datos:['Balance'],acciones_bajo:['Capitalizar'],acciones_alto:['Planificar dividendos']},
    margenBruto:{titulo:'Margen bruto',formula:'(Ventas−CMV)/Ventas',ideal:'20–40% textil orientativo',interpretacion:'Tras costo directo.',datos:['Ventas','CMV'],acciones_bajo:['Precios, mermas, costos'],acciones_alto:['Mantener']},
    margenNeto:{titulo:'Margen neto',formula:'Utilidad/Ventas',ideal:'>10% orientativo',interpretacion:'Tras todos los gastos.',datos:['Utilidad','Ventas'],acciones_bajo:['Contener gastos'],acciones_alto:['Sano']},
    roa:{titulo:'ROA',formula:'Utilidad/Activo',ideal:'Positivo creciente',interpretacion:'Eficiencia del activo.',datos:['Utilidad','Activo'],acciones_bajo:['Activos ociosos'],acciones_alto:['Buen uso']},
    roe:{titulo:'ROE',formula:'Utilidad/Patrimonio',ideal:'>15% orientativo',interpretacion:'Retorno del dueño.',datos:['Utilidad','Patrimonio'],acciones_bajo:['Plan retorno a utilidad'],acciones_alto:['Atractivo']},
    rotActivos:{titulo:'Rotación activos',formula:'Ventas/Activo',ideal:'>1 comercio',interpretacion:'Ventas vs activo.',datos:['Ventas','Activo'],acciones_bajo:['Impulsar ventas'],acciones_alto:['Eficiente']},
    gastosVentas:{titulo:'Gastos/Ventas',formula:'Gastos/Ventas',ideal:'Controlado',interpretacion:'Carga de gastos.',datos:['Gastos','Ventas'],acciones_bajo:['Liviana'],acciones_alto:['Recortar no esenciales']},
    cicloEfectivo:{titulo:'Ciclo de efectivo',formula:'Días inv+cobro−pago',ideal:'Lo más bajo posible',interpretacion:'Días de caja atrapados.',datos:['Días inv','cobro','pago'],acciones_bajo:['Excelente'],acciones_alto:['Acelerar cobro']},
    autonomia:{titulo:'Autonomía',formula:'Patrimonio/Activo',ideal:'>0.4–0.5',interpretacion:'Independencia de acreedores.',datos:['Patrimonio','Activo'],acciones_bajo:['Más deuda'],acciones_alto:['Sólido']}
  };
}

window.afAbrirDetalleRatio = function(key, valorMostrado){
  var meta = (window.AF_RATIO_DETAIL||{})[key] || {
    titulo:key, formula:'—', ideal:'—', interpretacion:'Indicador del tablero.', datos:[], acciones_bajo:[], acciones_alto:[]
  };
  var old=$('modalRatioDet'); if(old) old.remove();
  var pack=null;
  try{
    if(window._afLastPack) pack=window._afLastPack;
    else if(typeof window.calcularRatiosFinancieros==='function') pack=window.calcularRatiosFinancieros();
  }catch(e){}
  var t=(pack&&pack.totales)||{};
  var html='<div class="modal-bg" id="modalRatioDet" style="z-index:9999" onclick="if(event.target.id===\'modalRatioDet\')this.remove()">'+
    '<div class="modal-box" style="max-width:680px;max-height:92vh;overflow:auto" onclick="event.stopPropagation()">'+
    '<div class="flex justify-between items-start gap-2 mb-3 border-b pb-2">'+
    '<div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-microscope text-gold-500"></i> '+esc(meta.titulo)+'</h3>'+
    '<p class="text-xs text-slate-500">Valor en tablero: <b class="text-navy-900 text-base">'+esc(String(valorMostrado!=null?valorMostrado:'—'))+'</b></p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalRatioDet\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="panel mb-3 border-l-4 border-l-navy-700"><p class="text-[10px] uppercase text-slate-500 font-bold mb-1">Fórmula</p>'+
    '<p class="font-mono text-sm text-navy-900">'+esc(meta.formula)+'</p></div>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">'+
    '<div class="panel !mb-0"><p class="text-xs font-bold text-navy-800 mb-1">Interpretación</p><p class="text-xs text-slate-700 leading-relaxed">'+esc(meta.interpretacion)+'</p></div>'+
    '<div class="panel !mb-0"><p class="text-xs font-bold text-navy-800 mb-1">Rango / ideal</p><p class="text-xs text-slate-700 leading-relaxed">'+esc(meta.ideal)+'</p></div></div>'+
    (meta.datos&&meta.datos.length?'<div class="panel mb-3"><p class="text-xs font-bold text-navy-800 mb-1">Datos de origen en el ERP</p><ul class="text-xs list-disc pl-5 space-y-0.5">'+meta.datos.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>':'')+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">'+
    '<div class="rounded-xl p-3 border border-red-200 bg-red-50"><p class="text-xs font-bold text-red-800 mb-1">Si el indicador está débil</p><ul class="text-xs list-disc pl-4 text-red-900 space-y-0.5">'+(meta.acciones_bajo||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>'+
    '<div class="rounded-xl p-3 border border-emerald-200 bg-emerald-50"><p class="text-xs font-bold text-emerald-800 mb-1">Si el indicador está sólido</p><ul class="text-xs list-disc pl-4 text-emerald-900 space-y-0.5">'+(meta.acciones_alto||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div></div>'+
    '<div class="panel mb-2"><p class="text-xs font-bold text-navy-800 mb-2">Cifras de apoyo del período</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">'+
    '<div class="bg-slate-50 rounded p-2"><span class="text-slate-500">Ventas</span><br><b>'+fMoney(t.ventas||t.ingresos||0)+'</b></div>'+
    '<div class="bg-slate-50 rounded p-2"><span class="text-slate-500">Utilidad</span><br><b>'+fMoney(t.utilidad||0)+'</b></div>'+
    '<div class="bg-slate-50 rounded p-2"><span class="text-slate-500">Activo</span><br><b>'+fMoney(t.activo||t.activoTotal||0)+'</b></div>'+
    '<div class="bg-slate-50 rounded p-2"><span class="text-slate-500">Pasivo</span><br><b>'+fMoney(Math.abs(t.pasivo||t.pasivoTotal||0))+'</b></div>'+
    '</div></div>'+
    '<p class="text-[10px] text-slate-400">Análisis de apoyo gerencial · JAVTEFACONSULTING ERP. No sustituye dictamen de auditor.</p>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
};

/* ---- Parchear rAnalisisFinanciero: cards clicables + guardar pack ---- */
(function(){
  var prev = window.rAnalisisFinanciero;
  if(typeof prev !== 'function') return;
  window.rAnalisisFinanciero = function(){
    var r = prev.apply(this, arguments);
    try{
      // Guardar pack para el modal
      if(typeof window.calcularRatiosFinancieros==='function'){
        window._afLastPack = window.calcularRatiosFinancieros();
      }
    }catch(e){}
    setTimeout(function(){ window.afMakeRatioCardsClickable(); }, 50);
    setTimeout(function(){ window.afMakeRatioCardsClickable(); }, 300);
    return r;
  };
})();

window.afMakeRatioCardsClickable = function(){
  var root = $('afRoot') || $('sec-cAnalisisFin');
  if(!root) return;
  // Cada tarjeta generada por ratioCard es: div.p-3.rounded-xl.border con un p uppercase del título
  var cards = root.querySelectorAll('div.p-3.rounded-xl.border, div.rounded-xl.border.bg-white');
  cards.forEach(function(card){
    if(card.dataset.ratioKey) return;
    var titleEl = card.querySelector('p.text-\\[10px\\], p.uppercase, p[class*="uppercase"]');
    if(!titleEl){
      // buscar primer p
      titleEl = card.querySelector('p');
    }
    if(!titleEl) return;
    var tit = (titleEl.textContent||'').replace(/\s+/g,' ').trim().toLowerCase();
    var key = window.AF_RATIO_KEY_MAP[tit];
    if(!key){
      // fuzzy
      for(var k in window.AF_RATIO_KEY_MAP){
        if(tit.indexOf(k)>=0 || k.indexOf(tit)>=0){ key=window.AF_RATIO_KEY_MAP[k]; break; }
      }
    }
    if(!key) return;
    card.dataset.ratioKey = key;
    card.style.cursor = 'pointer';
    card.style.transition = 'box-shadow .15s, transform .15s';
    card.title = 'Clic para ver detalle completo del indicador';
    card.addEventListener('mouseenter', function(){ this.style.boxShadow='0 0 0 2px #c9a227'; this.style.transform='translateY(-1px)'; });
    card.addEventListener('mouseleave', function(){ this.style.boxShadow=''; this.style.transform=''; });
    card.addEventListener('click', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      var valEl = this.querySelector('p.text-lg, p.font-extrabold, p[class*="extrabold"]');
      var val = valEl ? (valEl.textContent||'').trim() : '';
      window.afAbrirDetalleRatio(this.dataset.ratioKey, val);
    });
  });
};

/* ---- PDF Análisis Financiero con motor PDFX (mismo estilo del resumen) ---- */
window.pdfAnalisisFinanciero = function(id, oficial){
  if(!activeCli){ tst('Seleccione un cliente', true); return; }
  if(typeof PDFX === 'undefined'){ tst('Motor PDFX no disponible', true); return; }

  var inf=null;
  if(id) inf=(typeof afInformes==='function'?afInformes():[]).find(function(x){return String(x.id)===String(id)});
  if(!inf && window._afActual) inf=(typeof afInformes==='function'?afInformes():[]).find(function(x){return String(x.id)===String(window._afActual)});

  if(oficial===true){
    if(!inf || (inf.estado!=='APROBADO' && inf.estado!=='EMITIDO')){
      tst('Debe previsualizar y APROBAR el informe antes de emitir el PDF oficial.', true);
      if(!inf && typeof window.afPrevisualizarInforme==='function') window.afPrevisualizarInforme();
      else if(inf && typeof afMostrarModalRevision==='function') afMostrarModalRevision(inf);
      return;
    }
  }
  if(!inf){
    if(typeof afSnapshot==='function'){
      inf=afSnapshot();
      inf.estado='BORRADOR';
      if(typeof afInformes==='function') afInformes().push(inf);
    } else {
      tst('No hay informe para emitir', true); return;
    }
  }

  var esOficial = oficial===true && (inf.estado==='APROBADO'||inf.estado==='EMITIDO');
  var pack = inf.pack || (typeof window.calcularRatiosFinancieros==='function' ? window.calcularRatiosFinancieros() : null);
  if(!pack){ tst('Sin datos de ratios', true); return; }
  var giro = inf.giro || (typeof window.detectarGiroCliente==='function' ? window.detectarGiroCliente(activeCli) : {label:'—'});
  var r = pack.ratios||{}, t = pack.totales||{};
  var d = inf.dictamen || (typeof window.afDictamen==='function' ? window.afDictamen(pack) : {titulo:'—',texto:'',acciones:[]});
  var pct = function(x){ return x==null?'—':(r2((+x)*100).toFixed(2)+'%'); };
  var num = function(x){ return x==null?'—':String(x); };
  var absM = function(x){ return fMoney(Math.abs(+x||0)); };

  var doc = PDFX.nuevo({
    titulo: esOficial ? 'Análisis financiero OFICIAL' : 'Análisis financiero (BORRADOR)',
    sub: (activeCli.nombre||'')+' · '+(activeCli.ident||'')+' · '+(inf.num||''),
    periodo: (inf.periodoLabel||'') + (esOficial?' · EMITIDO':' · BORRADOR')
  });
  if(!doc) return;

  // Marca de agua borrador
  if(!esOficial){
    try{
      var total = doc.getNumberOfPages ? doc.getNumberOfPages() : 1;
      // se aplicará al final en más páginas; por ahora en página 1
      doc.setTextColor(220,220,220);
      doc.setFont('helvetica','bold');
      doc.setFontSize(48);
      doc.text('BORRADOR', 105, 160, {align:'center', angle:35});
      doc.setTextColor(0,0,0);
    }catch(e){}
  }

  PDFX.contribuyente(doc);

  PDFX.seccion(doc, '1. Control del informe');
  PDFX.tabla(doc, ['Campo','Valor'], [
    ['Número', inf.num||'—'],
    ['Estado', esOficial ? 'EMITIDO (emisión oficial)' : (inf.estado||'BORRADOR')],
    ['Período', inf.periodoLabel||'—'],
    ['Creado por', inf.creadoPor||'—'],
    ['Aprobado por', inf.aprobadoPor||(esOficial?'—':'Pendiente')],
    ['Giro de negocio', (giro&&giro.label)||'—']
  ]);

  PDFX.seccion(doc, '2. Resumen ejecutivo / Dictamen');
  PDFX.kpis(doc, [
    {v: String(d.ok||0), l: 'OK', color: PDFX.C.gold},
    {v: String(d.warn||0), l: 'Observaciones', color: [245,158,11]},
    {v: String(d.danger||0), l: 'Críticos', color: [220,38,38]}
  ]);
  // texto dictamen
  var x = doc._x;
  doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(...PDFX.C.navy);
  doc.text(String(d.titulo||'Dictamen'), x.m, x.y); x.y += 6;
  doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(51,65,85);
  var lines = doc.splitTextToSize(String(d.texto||''), x.w - 2*x.m);
  doc.text(lines, x.m, x.y); x.y += lines.length*4.2 + 3;
  if((d.acciones||[]).length){
    doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(...PDFX.C.navy);
    doc.text('Prioridades de acción:', x.m, x.y); x.y += 5;
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(30,41,59);
    (d.acciones||[]).forEach(function(a,i){
      if(x.y > x.h - 30) PDFX.pagina(doc);
      var ln = doc.splitTextToSize((i+1)+'. '+a, x.w - 2*x.m - 2);
      doc.text(ln, x.m, x.y); x.y += ln.length*4 + 1;
    });
    x.y += 2;
  }
  doc.setTextColor(0,0,0);

  PDFX.seccion(doc, '3. Cifras base');
  PDFX.tabla(doc, ['Concepto','Valor'], [
    ['Activo total', absM(t.activo||t.activoTotal)],
    ['Pasivo total', absM(t.pasivo||t.pasivoTotal)],
    ['Patrimonio', fMoney(t.patrimonio)],
    ['Activo corriente (est.)', absM(t.activoCorriente)],
    ['Pasivo corriente (est.)', absM(t.pasivoCorriente)],
    ['Inventarios', fMoney(t.inventarios||t.inventario||0)],
    ['CxC', fMoney(t.cxc||0)],
    ['CxP', fMoney(t.cxp||0)],
    ['Caja/bancos', fMoney(t.caja||0)],
    ['Ventas', fMoney(t.ventas||t.ingresos||0)],
    ['Ingresos contables', fMoney(t.ingresos||0)],
    ['Gastos', fMoney(t.gastos||0)],
    ['Utilidad aprox.', fMoney(t.utilidad||0)],
    ['Costo de ventas', fMoney(t.cmv||t.costoVentas||0)]
  ], {cols:{1:{halign:'right'}}});

  PDFX.seccion(doc, '4. Liquidez');
  PDFX.tabla(doc, ['Indicador','Valor'], [
    ['Liquidez corriente', num(r.liquidez)],
    ['Prueba ácida', num(r.acida||r.pruebaAcida)],
    ['Liquidez de caja', num(r.liquidezCaja)],
    ['Capital de trabajo', fMoney(t.capitalTrabajo!=null?t.capitalTrabajo:((t.activoCorriente||0)-(t.pasivoCorriente||0)))]
  ], {cols:{1:{halign:'right'}}});

  PDFX.seccion(doc, '5. Gestión y ciclo de caja');
  PDFX.tabla(doc, ['Indicador','Valor'], [
    ['Días inventario', num(r.diasInventario)],
    ['Días cobro', num(r.diasCobro)],
    ['Días pago', num(r.diasPago)],
    ['Ciclo operativo', num(r.cicloOperativo)],
    ['Ciclo de efectivo', num(r.cicloEfectivo)]
  ], {cols:{1:{halign:'right'}}});

  PDFX.seccion(doc, '6. Solvencia');
  PDFX.tabla(doc, ['Indicador','Valor'], [
    ['Apalancamiento', num(r.apalancamiento)],
    ['Endeudamiento', num(r.endeudamiento)],
    ['Autonomía financiera', pct(r.autonomia)]
  ], {cols:{1:{halign:'right'}}});

  PDFX.seccion(doc, '7. Rentabilidad y eficiencia');
  PDFX.tabla(doc, ['Indicador','Valor'], [
    ['Margen bruto', pct(r.margenBruto)],
    ['Margen neto', pct(r.margenNeto)],
    ['ROA', pct(r.roa)],
    ['ROE', pct(r.roe)],
    ['Rotación activos', num(r.rotActivos)],
    ['Gastos / Ventas', pct(r.gastoSobreVenta)]
  ], {cols:{1:{halign:'right'}}});

  // Interpretación por indicador (flags)
  var flags = (d.flags || (typeof window.evaluarRatios==='function' ? window.evaluarRatios(pack) : [])) || [];
  if(flags.length){
    PDFX.seccion(doc, '8. Interpretación por indicador');
    flags.forEach(function(f, idx){
      if(doc._x.y > doc._x.h - 40) PDFX.pagina(doc);
      var sev = (f.sev||f.nivel||'').toUpperCase();
      var label = (sev==='DANGER'||sev==='CRITICO')?'CRÍTICO':(sev==='WARN'||sev==='OBSERVAR')?'OBSERVAR':'CUMPLE';
      var titulo = (idx+1)+'. '+(f.tit||f.titulo||'Indicador')+' · '+(f.valor||'')+' · '+label;
      doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(...PDFX.C.navy);
      doc.text(titulo, doc._x.m, doc._x.y); doc._x.y += 4.5;
      doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(51,65,85);
      var msg = doc.splitTextToSize(String(f.msg||f.texto||''), doc._x.w - 2*doc._x.m);
      doc.text(msg, doc._x.m, doc._x.y); doc._x.y += msg.length*3.8 + 1;
      if(f.accion){
        doc.setFont('helvetica','italic'); doc.setFontSize(8); doc.setTextColor(71,85,105);
        var ac = doc.splitTextToSize('Acción: '+f.accion, doc._x.w - 2*doc._x.m);
        doc.text(ac, doc._x.m, doc._x.y); doc._x.y += ac.length*3.8 + 3;
      } else doc._x.y += 2;
      doc.setTextColor(0,0,0);
    });
  }

  PDFX.seccion(doc, '9. Conclusión');
  doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(...PDFX.C.navy);
  doc.text(String(d.titulo||''), doc._x.m, doc._x.y); doc._x.y += 6;
  doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(51,65,85);
  var concl = doc.splitTextToSize(String(d.texto||''), doc._x.w - 2*doc._x.m);
  doc.text(concl, doc._x.m, doc._x.y); doc._x.y += concl.length*4.2 + 4;
  if(esOficial){
    doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(...PDFX.C.navy);
    doc.text('Documento oficial aprobado para comunicación a interesados.', doc._x.m, doc._x.y);
    doc._x.y += 6;
  } else {
    doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(180,83,9);
    doc.text('BORRADOR — No constituye informe oficial hasta su aprobación y emisión.', doc._x.m, doc._x.y);
    doc._x.y += 6;
  }
  doc.setTextColor(0,0,0);

  if(inf.notasGerencia){
    PDFX.seccion(doc, 'Notas de gerencia');
    doc.setFont('helvetica','normal'); doc.setFontSize(9);
    var ng = doc.splitTextToSize(String(inf.notasGerencia), doc._x.w - 2*doc._x.m);
    doc.text(ng, doc._x.m, doc._x.y); doc._x.y += ng.length*4.2 + 4;
  }
  if(inf.notasRevision){
    PDFX.seccion(doc, 'Observaciones del revisor');
    doc.setFont('helvetica','normal'); doc.setFontSize(9);
    var nr = doc.splitTextToSize(String(inf.notasRevision), doc._x.w - 2*doc._x.m);
    doc.text(nr, doc._x.m, doc._x.y); doc._x.y += nr.length*4.2 + 4;
  }

  PDFX.firma(doc, 'Elaborado por', esOficial ? 'Aprobado / Interesado' : 'Pendiente de aprobación');

  // Marcar emitido
  if(esOficial){
    inf.estado = 'EMITIDO';
    inf.emitidoEn = new Date().toISOString();
    inf.historial = inf.historial || [];
    inf.historial.push({fh:new Date().toISOString(), user:(typeof curUser!=='undefined'?curUser:'admin'), acc:'PDF oficial emitido'});
    try{ if(typeof sv==='function') sv(); }catch(e){}
  }

  var fname = (esOficial?'AF_OFICIAL_':'AF_BORRADOR_')+(inf.num||'AF')+'_'+(activeCli.ident||'')+'.pdf';
  PDFX.guardar(doc, fname, esOficial ? 'PDF oficial de análisis financiero generado' : 'PDF borrador generado');
};

// Delegación global por si el DOM se re-renderiza
document.addEventListener('click', function(ev){
  var el = ev.target;
  while(el && el !== document.body){
    if(el.dataset && el.dataset.ratioKey){
      ev.preventDefault();
      var valEl = el.querySelector('p.text-lg, p.font-extrabold');
      var val = valEl ? (valEl.textContent||'').trim() : '';
      window.afAbrirDetalleRatio(el.dataset.ratioKey, val);
      return;
    }
    el = el.parentElement;
  }
}, true);

console.log('JAVTEFA v10.5.2 · PDF AF con PDFX · ratios clicables con detalle');
})();
