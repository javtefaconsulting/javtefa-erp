/* js/modulos-40-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 27792-28292 ==== */
/* ========================================================================
   JAVTEFA v10.5.1 · Fix gráfico histórico completo · Detalle de ratios
   · Exportaciones unificadas al estilo Resumen Ejecutivo (PDFX)
   ======================================================================== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var fMoney=function(n){try{return typeof fM==='function'?fM(n):('$'+r2(n).toFixed(2))}catch(e){return '$'+r2(n).toFixed(2)}};
var tst=function(m,e){try{if(typeof toast==='function')toast(m,!!e)}catch(x){}};

/* ========== 1) GRÁFICO: todo el historial de movimientos (no solo un mes) ========== */
window.refrescarChartVentas12m = function(){
  if(!activeCli || !window.Chart) return;
  var d = activeCli.contData || {};
  var ctx = $('chartVentas');
  if(!ctx) return;
  try{
    if(typeof chartVentas !== 'undefined' && chartVentas) chartVentas.destroy();
    if(window.chartVentas) window.chartVentas.destroy();
  }catch(e){}

  // Recolectar todos los meses con actividad real
  var monthSet = {};
  function addYm(fecha){
    var s = String(fecha||'');
    if(s.length >= 7){ monthSet[s.slice(0,7)] = true; }
  }
  (d.ventas||[]).forEach(function(v){ if(v.estado!=='ANULADA') addYm(v.fecha); });
  (d.compras||[]).forEach(function(g){ addYm(g.fecha); });

  var keys = Object.keys(monthSet).sort();
  // Rango continuo: desde el primer movimiento hasta el mes actual (mín. 6 meses de contexto)
  var now = new Date();
  var endYm = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  var startYm;
  if(keys.length){
    startYm = keys[0];
  } else {
    var dt0 = new Date(); dt0.setMonth(dt0.getMonth()-11);
    startYm = dt0.getFullYear() + '-' + String(dt0.getMonth()+1).padStart(2,'0');
  }
  // Ampliar hasta mes actual
  if(endYm < startYm) endYm = startYm;

  // Construir lista continua de meses
  var labels = [], ventasM = [], comprasM = [], docsV = [], docsC = [];
  var parts = startYm.split('-');
  var y = +parts[0], m = +parts[1];
  var guard = 0;
  while(guard < 60){ // máx 5 años
    var ym = y + '-' + String(m).padStart(2,'0');
    labels.push(ym.slice(2)); // YY-MM
    var vv = (d.ventas||[]).filter(function(v){
      return v.estado !== 'ANULADA' && String(v.fecha||'').slice(0,7) === ym;
    });
    var cc = (d.compras||[]).filter(function(g){
      if(String(g.fecha||'').slice(0,7) !== ym) return false;
      var cl = (typeof clasifDe === 'function') ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
      return cl === 'NEGOCIO';
    });
    ventasM.push(r2(vv.reduce(function(s,v){ return s + (+v.total||0); }, 0)));
    comprasM.push(r2(cc.reduce(function(s,g){ return s + (+g.total||0); }, 0)));
    docsV.push(vv.length);
    docsC.push(cc.length);
    if(ym === endYm) break;
    m += 1; if(m > 12){ m = 1; y += 1; }
    guard++;
  }

  // Si hay demasiados meses, el gráfico se hace scrollable vía contenedor
  var host = ctx.parentElement;
  if(host){
    host.style.overflowX = labels.length > 14 ? 'auto' : 'visible';
    ctx.style.minWidth = labels.length > 14 ? (labels.length * 48) + 'px' : '100%';
  }

  window.chartVentas = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Ventas $',
          data: ventasM,
          backgroundColor: 'rgba(36,59,83,.85)',
          borderRadius: 3,
          docs: docsV
        },
        {
          label: 'Compras negocio $',
          data: comprasM,
          backgroundColor: 'rgba(201,162,39,.75)',
          borderRadius: 3,
          docs: docsC
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: true, position: 'top' },
        tooltip: {
          callbacks: {
            afterBody: function(items){
              try{
                var i = items[0].dataIndex;
                return 'Docs ventas: '+(docsV[i]||0)+' · Docs compras: '+(docsC[i]||0);
              }catch(e){ return ''; }
            },
            label: function(ctx){
              var v = ctx.parsed.y || 0;
              return ctx.dataset.label + ': $' + Number(v).toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2});
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(val){
              if(val >= 1000) return '$' + (val/1000).toFixed(val>=10000?0:1) + 'k';
              return '$' + val;
            }
          }
        },
        x: {
          ticks: { maxRotation: 45, minRotation: 0, autoSkip: labels.length > 18 }
        }
      }
    }
  });
};

// Reenganchar rCliDash para forzar gráfico histórico
(function(){
  var prev = window.rCliDash;
  window.rCliDash = function(){
    var r = typeof prev === 'function' ? prev.apply(this, arguments) : undefined;
    setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){ console.warn(e); } }, 80);
    return r;
  };
})();

/* ========== 2) DETALLE MINUCIOSO DE CADA RATIO (click para expandir) ========== */
window.AF_RATIO_DETAIL = {
  liquidez: {
    titulo:'Liquidez corriente',
    formula:'Activo corriente ÷ Pasivo corriente',
    ideal:'Ideal 1.5 – 2.0. Por debajo de 1.0 hay riesgo de no cubrir obligaciones de corto plazo.',
    interpretacion:'Mide la capacidad de pagar deudas de corto plazo con activos de corto plazo (caja, bancos, CxC, inventarios).',
    datos:['Activo corriente (caja, bancos, CxC, inventarios)','Pasivo corriente (proveedores, obligaciones < 1 año)'],
    acciones_bajo:['Acelerar cobranzas','Negociar plazos con proveedores','Evitar nuevo endeudamiento corto','Revisar inventario muerto'],
    acciones_alto:['Evaluar exceso de liquidez ociosa','Considerar inversión productiva o reducir pasivo costoso']
  },
  acida: {
    titulo:'Prueba ácida',
    formula:'(Activo corriente − Inventario) ÷ Pasivo corriente',
    ideal:'≥ 1.0 es saludable. Excluye inventario por ser menos líquido.',
    interpretacion:'Liquidez estricta sin depender de vender mercadería. Crítica en giros con stock lento.',
    datos:['Activo corriente','Inventarios','Pasivo corriente'],
    acciones_bajo:['No depender del inventario para pagar deudas','Priorizar caja y cobranzas','Reducir compras no esenciales'],
    acciones_alto:['Liquidez fina adecuada; mantener política de cobro']
  },
  capitalTrabajo: {
    titulo:'Capital de trabajo',
    formula:'Activo corriente − Pasivo corriente',
    ideal:'Positivo y estable. Negativo = desfinanciamiento operativo.',
    interpretacion:'Colchón en dólares para operar el día a día.',
    datos:['Activo corriente','Pasivo corriente'],
    acciones_bajo:['Inyectar capital o línea de crédito ordenada','Reducir ciclo de efectivo'],
    acciones_alto:['Capital holgado: evaluar rentabilidad del exceso']
  },
  caja: {
    titulo:'Caja / Bancos',
    formula:'Disponibilidades (caja + bancos)',
    ideal:'Suficiente para cubrir ≥ 1 mes de gastos fijos.',
    interpretacion:'Liquidez inmediata real.',
    datos:['Saldos de caja','Cuentas bancarias conciliadas'],
    acciones_bajo:['Plan de caja semanal','Cobrar prioritario','Diferir pagos no críticos'],
    acciones_alto:['Mantener y proyectar flujo a 30/60 días']
  },
  rotInv: {
    titulo:'Rotación de inventarios',
    formula:'Costo de ventas ÷ Inventario promedio',
    ideal:'Depende del giro. Alta = buen giro; muy alta puede ser quiebre de stock.',
    interpretacion:'Veces que el inventario se renueva en el período.',
    datos:['CMV / costo de ventas','Inventario inicial y final'],
    acciones_bajo:['Liquidar stock lento','Ajustar compras al ritmo de ventas'],
    acciones_alto:['Vigilar quiebres y puntos de reorden']
  },
  diasInv: {
    titulo:'Días de inventario',
    formula:'360 ÷ Rotación de inventarios',
    ideal:'Comercio rápido: 15–45 días. Textil/confección: suele ser mayor.',
    interpretacion:'Días promedio que la mercadería permanece en bodega.',
    datos:['Rotación de inventarios'],
    acciones_bajo:['Si es muy bajo: riesgo de desabastecer'],
    acciones_alto:['Reducir compras, promociones, depurar catálogo']
  },
  diasCobro: {
    titulo:'Días de cobro (CxC)',
    formula:'360 × CxC ÷ Ventas a crédito (o ventas)',
    ideal:'≤ plazo contractual (ej. 30 días).',
    interpretacion:'Demora promedio en cobrar a clientes.',
    datos:['Saldo CxC','Ventas del período'],
    acciones_bajo:['Política de cobro efectiva'],
    acciones_alto:['Gestión de cartera, cortes de crédito, acuerdos de pago']
  },
  diasPago: {
    titulo:'Días de pago (CxP)',
    formula:'360 × CxP ÷ Compras',
    ideal:'Alineado a plazos de proveedores sin dañar relación.',
    interpretacion:'Demora promedio en pagar a proveedores.',
    datos:['Saldo CxP','Compras del período'],
    acciones_bajo:['Si paga muy rápido: negociar más plazo para caja'],
    acciones_alto:['Evitar mora y recargos; priorizar críticos']
  },
  apalancamiento: {
    titulo:'Apalancamiento',
    formula:'Pasivo total ÷ Patrimonio',
    ideal:'< 1 sano; > 2 señal de alerta.',
    interpretacion:'Cuánta deuda hay por cada dólar de patrimonio.',
    datos:['Pasivo total','Patrimonio'],
    acciones_bajo:['Estructura conservadora'],
    acciones_alto:['No tomar más deuda corta; capitalizar la empresa']
  },
  endeudamiento: {
    titulo:'Endeudamiento',
    formula:'Pasivo total ÷ Activo total',
    ideal:'< 0.5 cómodo; > 0.7 presión alta.',
    interpretacion:'Porción de los activos financiada con terceros.',
    datos:['Pasivo total','Activo total'],
    acciones_bajo:['Margen para invertir con deuda controlada'],
    acciones_alto:['Desapalancar, vender activos ociosos, retener utilidades']
  },
  activoTotal: {
    titulo:'Activo total',
    formula:'Suma de activos del balance',
    ideal:'Coherente con el tamaño de operación.',
    interpretacion:'Base de recursos de la empresa.',
    datos:['Balance general'],
    acciones_bajo:['Evaluar subregistro de activos'],
    acciones_alto:['Productividad del activo (ROA)']
  },
  patrimonio: {
    titulo:'Patrimonio',
    formula:'Activo − Pasivo',
    ideal:'Creciente por utilidades retenidas.',
    interpretacion:'Participación de los dueños.',
    datos:['Balance'],
    acciones_bajo:['Capitalizar; evitar retiros excesivos'],
    acciones_alto:['Sólido; planificar dividendos vs reinversión']
  },
  margenBruto: {
    titulo:'Margen bruto',
    formula:'(Ventas − CMV) ÷ Ventas',
    ideal:'Depende del giro; textil/confección suele 20–40%.',
    interpretacion:'Rentabilidad después del costo directo.',
    datos:['Ventas','Costo de mercadería vendida'],
    acciones_bajo:['Revisar precios, mermas, costos de tela/hilo','Mejorar mix de productos'],
    acciones_alto:['Mantener y vigilar costos de reposición']
  },
  margenNeto: {
    titulo:'Margen neto',
    formula:'Utilidad neta ÷ Ventas',
    ideal:'Meta orientativa > 10% (varía por sector).',
    interpretacion:'Lo que queda tras todos los gastos e impuestos.',
    datos:['Utilidad','Ventas'],
    acciones_bajo:['Contener gastos operativos','Subir margen bruto'],
    acciones_alto:['Rentabilidad sana']
  },
  roa: {
    titulo:'ROA (Return on Assets)',
    formula:'Utilidad ÷ Activo total',
    ideal:'Positivo y creciente.',
    interpretacion:'Eficiencia para generar utilidad con los activos.',
    datos:['Utilidad','Activo total'],
    acciones_bajo:['Activos ociosos o baja rentabilidad operativa'],
    acciones_alto:['Buen uso del activo']
  },
  roe: {
    titulo:'ROE (Return on Equity)',
    formula:'Utilidad ÷ Patrimonio',
    ideal:'Meta orientativa > 15%.',
    interpretacion:'Retorno para el dueño.',
    datos:['Utilidad','Patrimonio'],
    acciones_bajo:['Mejorar utilidad o revisar capital ocioso'],
    acciones_alto:['Atractivo para socios']
  },
  rotActivos: {
    titulo:'Rotación de activos',
    formula:'Ventas ÷ Activo total',
    ideal:'> 1 en comercio es deseable.',
    interpretacion:'Cuántas veces las ventas cubren el activo.',
    datos:['Ventas','Activo total'],
    acciones_bajo:['Activo grande vs ventas bajas'],
    acciones_alto:['Operación eficiente']
  },
  gastosVentas: {
    titulo:'Gastos / Ventas',
    formula:'Gastos operativos ÷ Ventas',
    ideal:'Controlado y estable; alzas bruscas son alerta.',
    interpretacion:'Carga de gastos sobre la facturación.',
    datos:['Gastos','Ventas'],
    acciones_bajo:['Estructura liviana'],
    acciones_alto:['Recortar gastos no esenciales; revisar personal y fijos']
  },
  cicloEfectivo: {
    titulo:'Ciclo de efectivo',
    formula:'Días inventario + Días cobro − Días pago',
    ideal:'Lo más bajo posible (incluso negativo en retail fuerte).',
    interpretacion:'Días de caja atrapados en el ciclo operativo.',
    datos:['Días inv.','Días cobro','Días pago'],
    acciones_bajo:['Excelente conversión a caja'],
    acciones_alto:['Acelerar cobro y rotación; alargar pago sin dañar proveedores']
  },
  autonomia: {
    titulo:'Autonomía financiera',
    formula:'Patrimonio ÷ Activo total',
    ideal:'> 0.4 – 0.5 indica independencia de acreedores.',
    interpretacion:'Qué parte de los activos es de los dueños.',
    datos:['Patrimonio','Activo total'],
    acciones_bajo:['Más dependencia de deuda'],
    acciones_alto:['Estructura sólida']
  }
};

window.afAbrirDetalleRatio = function(key, valorMostrado){
  var meta = window.AF_RATIO_DETAIL[key];
  if(!meta){
    // fallback genérico
    meta = {
      titulo: key,
      formula: '—',
      ideal: 'Consulte el criterio del analista.',
      interpretacion: 'Indicador del tablero de análisis financiero.',
      datos: [],
      acciones_bajo: [],
      acciones_alto: []
    };
  }
  var old = $('modalRatioDet'); if(old) old.remove();
  var pack = null;
  try{
    if(typeof afPackActual === 'function') pack = afPackActual();
    else if(typeof afCalcularPack === 'function') pack = afCalcularPack();
  }catch(e){}
  var r = (pack && pack.ratios) || {};
  var t = (pack && pack.totales) || {};

  var html = '<div class="modal-bg" id="modalRatioDet" onclick="if(event.target.id===\'modalRatioDet\')this.remove()">'+
    '<div class="modal-box" style="max-width:640px;max-height:90vh;overflow:auto" onclick="event.stopPropagation()">'+
    '<div class="flex justify-between items-start gap-2 mb-3">'+
    '<div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-microscope text-gold-500"></i> '+esc(meta.titulo)+'</h3>'+
    '<p class="text-xs text-slate-500">Valor actual en tablero: <b>'+esc(String(valorMostrado!=null?valorMostrado:'—'))+'</b></p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalRatioDet\').remove()"><i class="fas fa-times"></i></button></div>'+

    '<div class="panel mb-3 border-l-4 border-l-navy-700">'+
    '<p class="text-xs text-slate-500 mb-1">Fórmula</p>'+
    '<p class="font-mono text-sm text-navy-900">'+esc(meta.formula)+'</p></div>'+

    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">'+
    '<div class="panel !mb-0"><p class="text-xs font-bold text-navy-800 mb-1">Interpretación</p><p class="text-xs text-slate-700">'+esc(meta.interpretacion)+'</p></div>'+
    '<div class="panel !mb-0"><p class="text-xs font-bold text-navy-800 mb-1">Rango / ideal</p><p class="text-xs text-slate-700">'+esc(meta.ideal)+'</p></div></div>'+

    (meta.datos && meta.datos.length ? '<div class="panel mb-3"><p class="text-xs font-bold text-navy-800 mb-1">Datos de origen en el ERP</p><ul class="text-xs list-disc pl-4">'+
      meta.datos.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>' : '')+

    '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">'+
    '<div class="panel !mb-0" style="background:#fef2f2"><p class="text-xs font-bold text-red-800 mb-1">Si el indicador está débil</p><ul class="text-xs list-disc pl-4 text-red-900">'+
      (meta.acciones_bajo||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>'+
    '<div class="panel !mb-0" style="background:#ecfdf5"><p class="text-xs font-bold text-emerald-800 mb-1">Si el indicador está sólido</p><ul class="text-xs list-disc pl-4 text-emerald-900">'+
      (meta.acciones_alto||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div></div>'+

    '<div class="panel mb-2"><p class="text-xs font-bold text-navy-800 mb-1">Cifras de apoyo (período del análisis)</p>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">'+
    '<div><span class="text-slate-500">Ventas</span><br><b>'+fMoney(t.ventas||t.ingresos||0)+'</b></div>'+
    '<div><span class="text-slate-500">Utilidad</span><br><b>'+fMoney(t.utilidad||0)+'</b></div>'+
    '<div><span class="text-slate-500">Activo</span><br><b>'+fMoney(t.activo||t.activoTotal||0)+'</b></div>'+
    '<div><span class="text-slate-500">Pasivo</span><br><b>'+fMoney(t.pasivo||t.pasivoTotal||0)+'</b></div>'+
    '</div></div>'+

    '<p class="text-[10px] text-slate-400">Análisis de apoyo gerencial. No sustituye dictamen de auditor ni estados financieros auditados.</p>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
};

/** Enlaza clicks a las tarjetas de ratios del análisis financiero */
window.afBindRatioClicks = function(){
  var sec = $('sec-cAnalisisFin');
  if(!sec) return;
  // Mapear por texto de etiqueta
  var map = [
    ['LIQUIDEZ CORRIENTE','liquidez'],
    ['PRUEBA ÁCIDA','acida'],
    ['PRUEBA ACIDA','acida'],
    ['CAPITAL DE TRABAJO','capitalTrabajo'],
    ['CAJA / BANCOS','caja'],
    ['CAJA/BANCOS','caja'],
    ['ROTACIÓN INVENTARIOS','rotInv'],
    ['ROTACION INVENTARIOS','rotInv'],
    ['DÍAS INVENTARIO','diasInv'],
    ['DIAS INVENTARIO','diasInv'],
    ['DÍAS COBRO','diasCobro'],
    ['DIAS COBRO','diasCobro'],
    ['DÍAS PAGO','diasPago'],
    ['DIAS PAGO','diasPago'],
    ['APALANCAMIENTO','apalancamiento'],
    ['ENDEUDAMIENTO','endeudamiento'],
    ['ACTIVO TOTAL','activoTotal'],
    ['PATRIMONIO','patrimonio'],
    ['MARGEN BRUTO','margenBruto'],
    ['MARGEN NETO','margenNeto'],
    ['ROA','roa'],
    ['ROE','roe'],
    ['ROTACIÓN ACTIVOS','rotActivos'],
    ['ROTACION ACTIVOS','rotActivos'],
    ['GASTOS / VENTAS','gastosVentas'],
    ['GASTOS/VENTAS','gastosVentas'],
    ['CICLO DE EFECTIVO','cicloEfectivo'],
    ['AUTONOMÍA','autonomia'],
    ['AUTONOMIA','autonomia']
  ];
  var cards = sec.querySelectorAll('.card-s, [class*="kpi"], .panel .grid > div');
  // Más robusto: buscar nodos que tengan un label en mayúsculas conocido
  var all = sec.querySelectorAll('div');
  all.forEach(function(el){
    if(el.dataset && el.dataset.ratioBound) return;
    var txt = (el.textContent || '').replace(/\s+/g,' ').trim();
    if(txt.length > 120) return; // solo tarjetas compactas
    for(var i=0;i<map.length;i++){
      var label = map[i][0], key = map[i][1];
      if(txt.toUpperCase().indexOf(label) === 0 || (el.querySelector && el.innerHTML && el.innerHTML.toUpperCase().indexOf(label)>=0 && el.children.length<=4)){
        // Verificar que el label esté en un hijo pequeño
        var lblEl = null;
        el.querySelectorAll('div,span,p,small,label').forEach(function(h){
          var t=(h.textContent||'').replace(/\s+/g,' ').trim().toUpperCase();
          if(t === label || t.indexOf(label)===0) lblEl = h;
        });
        if(!lblEl && txt.toUpperCase().indexOf(label)<0) continue;
        el.style.cursor = 'pointer';
        el.title = 'Clic para ver detalle del indicador';
        el.classList.add('hover:ring-2','hover:ring-gold-400');
        el.dataset.ratioBound = key;
        el.addEventListener('click', function(ev){
          ev.preventDefault();
          var num = '';
          var strong = this.querySelector('.num, b, strong') || this;
          // buscar primer número grande
          var m = (this.textContent||'').match(/-?\d[\d.,]*%?/);
          num = m ? m[0] : '';
          window.afAbrirDetalleRatio(this.dataset.ratioBound, num);
        });
        break;
      }
    }
  });
};

// Re-bind cuando se abre análisis financiero
(function(){
  var prev = window.navCli;
  window.navCli = function(e,s){
    var r = typeof prev === 'function' ? prev.apply(this, arguments) : undefined;
    if(s === 'cAnalisisFin'){
      setTimeout(function(){ try{ window.afBindRatioClicks(); }catch(err){ console.warn(err); } }, 200);
      setTimeout(function(){ try{ window.afBindRatioClicks(); }catch(err){} }, 600);
    }
    if(s === 'cDash'){
      setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(err){} }, 100);
    }
    return r;
  };
})();

// También tras render de análisis
(function(){
  if(typeof window.rAnalisisFinanciero === 'function'){
    var prev = window.rAnalisisFinanciero;
    window.rAnalisisFinanciero = function(){
      var r = prev.apply(this, arguments);
      setTimeout(function(){ try{ window.afBindRatioClicks(); }catch(e){} }, 150);
      return r;
    };
  }
})();

/* ========== 3) Recordatorio: todos los PDF deben usar PDFX ==========
   El motor PDFX ya aplica membrete navy/gold, bloque contribuyente, tablas y pie
   idénticos al Resumen Ejecutivo. Las exportaciones nuevas deben llamar:
   PDFX.nuevo({titulo, sub, periodo}) → contribuyente → seccion/tabla/kpis → firma → guardar
*/
console.log('JAVTEFA v10.5.1 · gráfico histórico completo · detalle ratios clic · estilo PDFX unificado');
})();
