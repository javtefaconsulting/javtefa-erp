/* js/modulos-10-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 16909-17083 ==== */
/* ===== JAVTEFA v6.49.3 · Resumen ejecutivo: Inventario + Activo Fijo + desglose compras ===== */
(function(){
'use strict';
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x||0).toFixed(2); };
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };

function esAF(g){
  if(typeof esActivoFijoCompra === 'function') return esActivoFijoCompra(g);
  var t = String((g&&g.tipoGasto)||'').toLowerCase();
  return /activo\s*fijo|ppe|propiedad\s*planta|planta\s*y\s*equipo/.test(t);
}
function esInv(g){
  var t = String((g&&g.tipoGasto)||'').toLowerCase();
  return /inventario|mercader|stock/.test(t) && !esAF(g);
}
function cl(g){
  if(typeof clasifDe === 'function') return clasifDe(g);
  if(g.gastoPersonal || g.clasificacion==='PERSONAL') return 'PERSONAL';
  if(g.clasificacion==='REVISAR') return 'REVISAR';
  return 'NEGOCIO';
}

window.genPDFResumen = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  var d = activeCli.contData || {};
  var V = (d.ventas||[]).filter(function(v){ return v.estado !== 'ANULADA'; });
  var allC = d.compras || [];
  var Cn = allC.filter(function(g){ return cl(g)==='NEGOCIO'; });
  var Cp = allC.filter(function(g){ return cl(g)==='PERSONAL'; });
  var Cr = allC.filter(function(g){ return cl(g)==='REVISAR'; });
  var Caf = Cn.filter(esAF);
  var Cinv = Cn.filter(esInv);
  var Cgas = Cn.filter(function(g){ return !esAF(g) && !esInv(g); });

  var T = function(a){ return a.reduce(function(s,x){ return s+(+x.total||0); }, 0); };
  var Tb = function(a){ return a.reduce(function(s,x){ return s+(+x.base||0)+(+x.base0||0); }, 0); };
  var Ti = function(a){ return a.reduce(function(s,x){ return s+(+x.iva||0); }, 0); };

  // Inventario de productos (catálogo)
  var prods = (d.productos||[]).filter(function(p){ return (p.estado||'ACTIVO') !== 'INACTIVO'; });
  var stockUnid = prods.reduce(function(s,p){ return s+(+p.stock||0); }, 0);
  var stockVal = prods.reduce(function(s,p){
    var costo = +(p.costo||p.pvp||0);
    return s + (+p.stock||0) * costo;
  }, 0);

  // Saldos contables si existen
  var saldoInv = 0, saldoAF = 0;
  try{
    if(typeof saldoCta === 'function'){
      saldoInv = Math.abs(+saldoCta('Inventario')||0);
      saldoAF = Math.abs(+saldoCta('Propiedad Planta y Equipo')||0);
    }
  }catch(e){}

  var doc = PDFX.nuevo({
    titulo: 'Resumen ejecutivo',
    sub: 'Actividad del contribuyente',
    periodo: 'Corte '+new Date().toLocaleDateString('es-EC')
  });
  if(!doc) return;

  PDFX.contribuyente(doc);

  // KPIs principales
  PDFX.kpis(doc, [
    {v: fm(T(V)), l: 'Ventas'},
    {v: fm(T(Cn)), l: 'Compras negocio'},
    {v: fm(T(Cp)), l: 'Gasto personal', color:[100,116,139]},
    {v: fm(T(Caf)), l: 'Activos fijos', color:[217,119,6]}
  ]);

  // Volumen general
  PDFX.seccion(doc, 'Volumen de información');
  PDFX.tabla(doc, ['Concepto','Cantidad','Valor'], [
    ['Ventas emitidas (no anuladas)', String(V.length), fm(T(V))],
    ['Compras de negocio (contabilidad)', String(Cn.length), fm(T(Cn))],
    ['Compras — gasto personal', String(Cp.length), fm(T(Cp))],
    ['Compras — por revisar', String(Cr.length), fm(T(Cr))],
    ['Asientos contables', String((d.asientos||[]).length), '']
  ], {cols:{1:{halign:'center'}, 2:{halign:'right'}}});

  // Desglose compras de negocio por tipo (Inventario / Activo Fijo / Gastos)
  PDFX.seccion(doc, 'Desglose de compras de negocio');
  PDFX.tabla(doc, ['Tipo de gasto / cuenta','Docs','Base','IVA','Total'], [
    ['Inventario / mercadería', String(Cinv.length), fm(Tb(Cinv)), fm(Ti(Cinv)), fm(T(Cinv))],
    ['Activo fijo (PPE)', String(Caf.length), fm(Tb(Caf)), fm(Ti(Caf)), fm(T(Caf))],
    ['Gastos operativos y otros', String(Cgas.length), fm(Tb(Cgas)), fm(Ti(Cgas)), fm(T(Cgas))],
    ['TOTAL NEGOCIO', String(Cn.length), fm(Tb(Cn)), fm(Ti(Cn)), fm(T(Cn))]
  ], {cols:{1:{halign:'center'}, 2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'right'}}});

  // Detalle de activos fijos adquiridos
  if(Caf.length){
    PDFX.seccion(doc, 'Detalle de activos fijos adquiridos');
    var rowsAF = Caf.slice().sort(function(a,b){ return String(b.fecha).localeCompare(String(a.fecha)); }).map(function(g){
      return [g.fecha||'', (g.prov||'').slice(0,28), g.num||'', fm(g.base||0), fm(g.iva||0), fm(g.total||0)];
    });
    PDFX.tabla(doc, ['Fecha','Proveedor','N° Comp.','Base','IVA','Total'], rowsAF, {
      foot: ['','','Total AF', fm(Tb(Caf)), fm(Ti(Caf)), fm(T(Caf))],
      cols:{3:{halign:'right'},4:{halign:'right'},5:{halign:'right'}}
    });
  }

  // Detalle compras de inventario (top)
  if(Cinv.length){
    PDFX.seccion(doc, 'Compras de inventario / mercadería');
    var rowsInv = Cinv.slice().sort(function(a,b){ return String(b.fecha).localeCompare(String(a.fecha)); }).slice(0,25).map(function(g){
      return [g.fecha||'', (g.prov||'').slice(0,28), g.num||'', fm(g.base||0), fm(g.iva||0), fm(g.total||0)];
    });
    PDFX.tabla(doc, ['Fecha','Proveedor','N° Comp.','Base','IVA','Total'], rowsInv, {
      foot: ['','','Total inventario', fm(Tb(Cinv)), fm(Ti(Cinv)), fm(T(Cinv))],
      cols:{3:{halign:'right'},4:{halign:'right'},5:{halign:'right'}}
    });
  }

  // Inventario de productos (catálogo / stock)
  PDFX.seccion(doc, 'Inventario de productos (catálogo)');
  if(prods.length){
    PDFX.tabla(doc, ['Concepto','Cantidad','Valor estimado'], [
      ['Productos activos en catálogo', String(prods.length), ''],
      ['Unidades en stock', String(stockUnid), ''],
      ['Valor stock (a costo/PVP)', '', fm(stockVal)]
    ], {cols:{1:{halign:'center'}, 2:{halign:'right'}}});
    // Top productos con stock
    var topP = prods.filter(function(p){ return (+p.stock||0) > 0; })
      .sort(function(a,b){ return (+b.stock||0)-(+a.stock||0); }).slice(0,15)
      .map(function(p){
        var c = +(p.costo||p.pvp||0);
        return [p.cod||'', (p.nom||'').slice(0,32), String(+p.stock||0), fm(c), fm((+p.stock||0)*c)];
      });
    if(topP.length){
      PDFX.tabla(doc, ['Código','Producto','Stock','Costo/u','Valor'], topP, {
        cols:{2:{halign:'center'},3:{halign:'right'},4:{halign:'right'}}
      });
    }
  } else {
    PDFX.tabla(doc, ['Concepto','Cantidad','Valor'], [
      ['Productos en catálogo', '0', ''],
      ['Compras de inventario registradas (tipo gasto)', String(Cinv.length), fm(T(Cinv))],
      ['Nota', '—', 'Registre productos en Gestión de Producto para control de stock unitario']
    ], {cols:{1:{halign:'center'}, 2:{halign:'right'}}});
  }

  // Saldos contables de referencia
  if(saldoInv || saldoAF || Cinv.length || Caf.length){
    PDFX.seccion(doc, 'Saldos contables de referencia');
    PDFX.tabla(doc, ['Cuenta','Saldo contable','Compras del ejercicio (total)'], [
      ['Inventario', fm(saldoInv), fm(T(Cinv))],
      ['Propiedad Planta y Equipo (Activo Fijo)', fm(saldoAF), fm(T(Caf))]
    ], {cols:{1:{halign:'right'}, 2:{halign:'right'}}});
  }

  // Gasto personal por categoría si hay
  if(Cp.length){
    var cats = {};
    Cp.forEach(function(g){
      var k = g.catPersonal || 'SIN CATEGORÍA';
      cats[k] = (cats[k]||0) + (+g.total||0);
    });
    var rowsCat = Object.keys(cats).sort().map(function(k){ return [k, fm(cats[k])]; });
    PDFX.seccion(doc, 'Gasto personal por categoría SRI');
    PDFX.tabla(doc, ['Categoría','Total'], rowsCat, {
      foot: ['Total personal', fm(T(Cp))],
      cols:{1:{halign:'right'}}
    });
  }

  PDFX.firma(doc, 'Elaborado por', 'Contribuyente / Representante');
  PDFX.guardar(doc, 'resumen_'+activeCli.ident+'.pdf', 'PDF resumen ejecutivo generado');
};

console.log('JAVTEFA v6.49.3 OK — Resumen ejecutivo con Inventario + Activo Fijo');
})();
