/* js/parches/05-javtefa-v108-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 34643-34924 id=javtefa-v108-patch ==== */
/* ===== JAVTEFA v10.8 · Fix gráfico por cliente + eliminar facturas no transmitidas ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){try{alert(m)}catch(x){}}};
var r2=function(n){return Math.round((+n||0)*100)/100};

/* ---------- 1. GRÁFICO: destruir bien y refrescar siempre al cambiar de cliente ---------- */
function destroyChartVentas(){
  try{
    if(typeof chartVentas!=='undefined' && chartVentas){ chartVentas.destroy(); chartVentas=null; }
  }catch(e){}
  try{
    if(window.chartVentas){ window.chartVentas.destroy(); window.chartVentas=null; }
  }catch(e){}
  try{
    var ctx=$('chartVentas');
    if(ctx && typeof Chart!=='undefined' && Chart.getChart){
      var existing=Chart.getChart(ctx);
      if(existing) existing.destroy();
    }
    if(ctx){
      var w=ctx.width, h=ctx.height;
      ctx.width=1; ctx.height=1; ctx.width=w; ctx.height=h;
      var c=ctx.getContext && ctx.getContext('2d');
      if(c) c.clearRect(0,0,ctx.width,ctx.height);
    }
  }catch(e){}
}

window.refrescarChartVentas12m = function(){
  if(!window.activeCli || !window.Chart) return;
  var d = window.activeCli.contData || {};
  var ctx = $('chartVentas');
  if(!ctx) return;
  destroyChartVentas();

  var monthSet = {};
  function addYm(fecha){
    var ym = String(fecha||'').slice(0,7);
    if(/^\d{4}-\d{2}$/.test(ym)) monthSet[ym]=1;
  }
  (d.ventas||[]).forEach(function(v){ if(v.estado!=='ANULADA') addYm(v.fecha); });
  (d.compras||[]).forEach(function(g){
    var cl = (typeof clasifDe==='function') ? clasifDe(g) : (g.clasificacion||'NEGOCIO');
    if(cl==='NEGOCIO') addYm(g.fecha);
  });
  var keys = Object.keys(monthSet).sort();
  var now = new Date();
  var endYm = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var startYm;
  if(keys.length){
    startYm = keys[0];
  } else {
    var dt0 = new Date(); dt0.setMonth(dt0.getMonth()-11);
    startYm = dt0.getFullYear()+'-'+String(dt0.getMonth()+1).padStart(2,'0');
  }
  if(endYm < startYm) endYm = startYm;

  var labels=[], ventasM=[], comprasM=[], docsV=[], docsC=[];
  var parts=startYm.split('-'), y=+parts[0], m=+parts[1], guard=0;
  while(guard<60){
    var ym = y+'-'+String(m).padStart(2,'0');
    labels.push(ym.slice(2));
    var vv=(d.ventas||[]).filter(function(v){ return v.estado!=='ANULADA' && String(v.fecha||'').slice(0,7)===ym; });
    var cc=(d.compras||[]).filter(function(g){
      if(String(g.fecha||'').slice(0,7)!==ym) return false;
      var cl=(typeof clasifDe==='function')?clasifDe(g):(g.clasificacion||'NEGOCIO');
      return cl==='NEGOCIO';
    });
    ventasM.push(r2(vv.reduce(function(s,v){ return s+(+v.total||0); },0)));
    comprasM.push(r2(cc.reduce(function(s,g){ return s+(+g.total||0); },0)));
    docsV.push(vv.length); docsC.push(cc.length);
    if(ym===endYm) break;
    m+=1; if(m>12){ m=1; y+=1; }
    guard++;
  }

  var host=ctx.parentElement;
  if(host){
    host.style.overflowX = labels.length>14 ? 'auto' : 'visible';
    ctx.style.minWidth = labels.length>14 ? (labels.length*48)+'px' : '100%';
  }

  ctx.dataset.cliId = String(window.activeCli.id||'');

  window.chartVentas = new Chart(ctx, {
    type:'bar',
    data:{
      labels:labels,
      datasets:[
        { label:'Ventas $', data:ventasM, backgroundColor:'rgba(36,59,83,.85)', borderRadius:3, docs:docsV },
        { label:'Compras negocio $', data:comprasM, backgroundColor:'rgba(201,162,39,.75)', borderRadius:3, docs:docsC }
      ]
    },
    options:{
      responsive:true,
      maintainAspectRatio:true,
      animation:false,
      interaction:{ mode:'index', intersect:false },
      plugins:{
        legend:{ display:true, position:'top' },
        tooltip:{
          callbacks:{
            afterBody:function(items){
              try{
                var i=items[0].dataIndex;
                return 'Docs ventas: '+(docsV[i]||0)+' · Docs compras: '+(docsC[i]||0);
              }catch(e){ return ''; }
            }
          }
        }
      },
      scales:{
        y:{ beginAtZero:true },
        x:{ ticks:{ maxRotation:45, minRotation:0, autoSkip: labels.length>18 } }
      }
    }
  });
  try{ chartVentas = window.chartVentas; }catch(e){}
};

(function(){
  var prevEnter = window.entrarCliente;
  if(typeof prevEnter==='function' && !prevEnter._v108){
    window.entrarCliente = function(){
      destroyChartVentas();
      var r = prevEnter.apply(this, arguments);
      setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){} }, 30);
      setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){} }, 200);
      setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){} }, 500);
      return r;
    };
    window.entrarCliente._v108 = true;
  }
  var prevNav = window.navCli;
  if(typeof prevNav==='function' && !prevNav._v108){
    window.navCli = function(e,s){
      var r = prevNav.apply(this, arguments);
      if(s==='cDash'){
        setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(err){} }, 60);
        setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(err){} }, 250);
      }
      return r;
    };
    window.navCli._v108 = true;
  }
  var prevDash = window.rCliDash;
  window.rCliDash = function(){
    var r = typeof prevDash==='function' ? prevDash.apply(this, arguments) : undefined;
    setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){} }, 40);
    return r;
  };
})();

/* ---------- 2. FACTURACIÓN: eliminar solo si NO se transmitió al SRI ---------- */
window.ventaTransmitidaSRI = function(v){
  if(!v) return false;
  var est = String(v.estadoFE||v.estado||'').toUpperCase();
  if(est==='AUTORIZADO' || est==='AUTORIZADA' || est==='ENVIADO_SRI' || est==='ENVIADA') return true;
  if(v.autorizacion || v.numAutorizacion) return true;
  if(v.claveAcceso && String(v.claveAcceso).length===49 && (v.enviadoSRI || v.transmitido || v.estadoFE)) return true;
  if(v.anulacionSRIPendiente) return true;
  return false;
};

window.delVenta = function(id){
  if(!window.activeCli) return;
  var d = activeCli.contData;
  var v = (d.ventas||[]).find(function(x){ return String(x.id)===String(id); });
  if(!v){ T('Venta no encontrada', true); return; }
  if(v.estado==='ANULADA'){ T('Ya está anulada', true); return; }

  var transmitida = window.ventaTransmitidaSRI(v);

  if(!transmitida){
    var msg = 'Esta factura NO está autorizada/transmitida al SRI.\n\n'+
      'N° '+ (v.num||'') +' · '+ (v.cliente||'') +' · '+ (typeof fM==='function'?fM(v.total):v.total) +'\n\n'+
      'Puede ELIMINARLA del ERP (corrige error de registro) o ANULARLA internamente.\n\n'+
      '¿Eliminar definitivamente del sistema?';
    if(!confirm(msg)) return;
    if(window.JAV_INV&&JAV_INV.devolverVenta) JAV_INV.devolverVenta(v,'Eliminación de venta');
    else (v.lineas||[]).forEach(function(l){
      if(l.prodId){
        var p=(d.productos||[]).find(function(x){ return String(x.id)===String(l.prodId); });
        if(p) p.stock = +((+p.stock||0)+(+l.cant||0)).toFixed(2);
      }
    });
    d.asientos = (d.asientos||[]).filter(function(a){
      return a.ref!==('venta-'+id) && a.ref!==('cogs-'+id) && a.ref!==('anul-'+id);
    });
    d.ventas = (d.ventas||[]).filter(function(x){ return String(x.id)!==String(id); });
    try{
      var parts=String(v.num||'').split('-');
      if(parts.length===3){
        var k=parts[0]+'-'+parts[1];
        var sec=+parts[2];
        var m=d.secMap||{};
        if(m[k]===sec) m[k]=Math.max(1, sec-1);
        d.secMap=m;
        if(k==='001-001' && d.secFact===sec) d.secFact=Math.max(1, sec-1);
      }
    }catch(e){}
    if(typeof bit==='function') bit('Eliminó venta (no transmitida SRI)', v.num||id);
    if(typeof sv==='function') sv();
    if(typeof rVentas==='function') rVentas();
    if(typeof rCliDash==='function') try{ rCliDash(); }catch(e){}
    T('Factura '+ (v.num||'') +' eliminada del ERP. Puede emitirla correctamente en el Facturador SRI.');
    return;
  }

  if(v.tipoId==='CONSUMIDOR_FINAL'){
    T('Facturas a consumidor final autorizadas no se pueden anular ni acreditar con NC (norma SRI).', true);
    return;
  }
  var f=new Date(v.fecha+'T12:00:00');
  var lim=new Date(f.getFullYear(), f.getMonth()+1, 7, 23, 59, 59);
  while([0,6].includes(lim.getDay())) lim.setDate(lim.getDate()+1);
  var fueraPlazo = new Date() > lim;
  if(fueraPlazo){
    T('Venció el plazo de anulación en línea (hasta el día 7 del mes siguiente). Use Nota de Crédito (hasta 12 meses).', true);
    return;
  }
  if(!confirm('Esta factura ya tiene respaldo SRI.\n\n¿Está segura de ANULARLA?\n(Si sustenta devolución de impuestos o es negociable, NO anule.)')) return;
  var m=(prompt('Motivo de la anulación (obligatorio):')||'').trim();
  if(!m) return;
  var hoy=new Date().toISOString().slice(0,10);
  if(window.JAV_INV&&JAV_INV.devolverVenta) JAV_INV.devolverVenta(v,'Anulación de venta');
  else (v.lineas||[]).forEach(function(l){
    if(l.prodId){
      var p=(d.productos||[]).find(function(x){ return String(x.id)===String(l.prodId); });
      if(p) p.stock=+((+p.stock||0)+(+l.cant||0)).toFixed(2);
    }
  });
  (d.asientos||[]).filter(function(a){ return a.ref==='venta-'+id || a.ref==='cogs-'+id; }).forEach(function(a){
    if(typeof postAsiento==='function'){
      postAsiento(hoy,'ANULACIÓN '+a.glosa, a.detalle.map(function(l){ return {cuenta:l.cuenta, debe:l.haber, haber:l.debe}; }), 'anul-'+id);
    }
  });
  v.estado='ANULADA';
  v.motivoAnul=m;
  v.fechaAnul=hoy;
  v.anulacionSRIPendiente=true;
  if(typeof bit==='function') bit('Anuló venta', (v.num||'')+' · '+m);
  if(typeof sv==='function') sv();
  if(typeof rVentas==='function') rVentas();
  T('Anulada en el ERP. Regístrela también en SRI en línea (Anulación). El comprobante se conserva 7 años.');
};

(function(){
  var prevR = window.rVentas;
  if(typeof prevR!=='function') return;
  window.rVentas = function(){
    var r = prevR.apply(this, arguments);
    try{
      var tbl = $('ventasTabla');
      if(!tbl || !activeCli) return r;
      var rows = tbl.querySelectorAll('tr');
      rows.forEach(function(tr){
        var btn = tr.querySelector('button.btn-d[onclick*="delVenta"]');
        if(!btn) return;
        var m = /delVenta\(([^)]+)\)/.exec(btn.getAttribute('onclick')||'');
        if(!m) return;
        var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(m[1]); });
        if(!v || v.estado==='ANULADA') return;
        if(window.ventaTransmitidaSRI(v)){
          btn.title = 'Anular (ya tiene respaldo SRI)';
          btn.innerHTML = '<i class="fas fa-ban"></i>';
        } else {
          btn.title = 'Eliminar (no transmitida al SRI — corrige error de registro)';
          btn.innerHTML = '<i class="fas fa-trash"></i>';
        }
      });
    }catch(e){}
    return r;
  };
})();

console.log('JAVTEFA v10.8 · gráfico por cliente + eliminar facturas no transmitidas');
})();
