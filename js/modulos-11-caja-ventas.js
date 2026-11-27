/* js/modulos-11-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 17085-17357 ==== */
/* ===== JAVTEFA v6.49.4 · Informes PDF específicos por módulo (no unificar en resumen) ===== */
(function(){
'use strict';
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x||0).toFixed(2); };
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
function cl(g){
  if(typeof clasifDe==='function') return clasifDe(g);
  if(g.gastoPersonal||g.clasificacion==='PERSONAL') return 'PERSONAL';
  if(g.clasificacion==='REVISAR') return 'REVISAR';
  return 'NEGOCIO';
}
function esAF(g){
  if(typeof esActivoFijoCompra==='function') return esActivoFijoCompra(g);
  return /activo\s*fijo|ppe|propiedad\s*planta/i.test(String((g&&g.tipoGasto)||''));
}
function esInv(g){
  return /inventario|mercader|stock/i.test(String((g&&g.tipoGasto)||'')) && !esAF(g);
}

/* ---- INVENTARIO DE PRODUCTOS (Kárdex) — específico ---- */
window.expProductosPDF = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  if(typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var d = activeCli.contData || {};
  var P = (d.productos||[]).slice();
  var doc = PDFX.nuevo({
    titulo: 'Inventario de productos',
    sub: 'Kárdex resumido',
    orient: 'l',
    periodo: 'Corte '+new Date().toLocaleDateString('es-EC')
  });
  if(!doc) return;
  PDFX.contribuyente(doc);

  var val = 0, bajo = 0;
  P.forEach(function(p){
    val += (+p.stock||0)*(+p.costo||0);
    if(p.min!=null && (+p.stock||0) <= (+p.min||0)) bajo++;
  });
  PDFX.kpis(doc, [
    {v: P.length, l: 'Productos'},
    {v: bajo, l: 'Bajo mínimo', color:[220,38,38]},
    {v: fm(val), l: 'Valor del inventario (costo)'}
  ]);

  if(P.length){
    var body = P.map(function(p){
      return [
        p.cod||'', p.barcode||'', p.nom||'', p.categoria||'',
        String(+p.stock||0), fm(p.precio||p.pvp||0), fm(p.costo||0),
        fm((+p.stock||0)*(+p.costo||0)),
        p.iva ? '15%' : '0%',
        p.estado||'ACTIVO'
      ];
    });
    PDFX.tabla(doc,
      ['Código','Barras','Producto','Categoría','Stock','P. venta','Costo','Valor stock','IVA','Estado'],
      body,
      {fs:8, cols:{4:{halign:'right'},5:{halign:'right'},6:{halign:'right'},7:{halign:'right'}}}
    );
  } else {
    PDFX.texto(doc, 'No hay productos en el catálogo. A continuación se listan las compras clasificadas como Inventario.', {s:9, c:[100,116,139]});
  }

  // Compras de inventario (siempre, como apoyo)
  var Cinv = (d.compras||[]).filter(function(g){ return cl(g)==='NEGOCIO' && esInv(g); });
  if(Cinv.length){
    PDFX.seccion(doc, 'Compras registradas como Inventario / mercadería');
    var rows = Cinv.slice().sort(function(a,b){ return String(b.fecha).localeCompare(String(a.fecha)); }).map(function(g){
      return [g.fecha||'', (g.prov||'').slice(0,30), g.num||'', fm(g.base||0), fm(g.iva||0), fm(g.total||0)];
    });
    var tB = Cinv.reduce(function(s,g){return s+(+g.base||0);},0);
    var tI = Cinv.reduce(function(s,g){return s+(+g.iva||0);},0);
    var tT = Cinv.reduce(function(s,g){return s+(+g.total||0);},0);
    PDFX.tabla(doc, ['Fecha','Proveedor','N° Comp.','Base','IVA','Total'], rows, {
      foot: ['','','Total', fm(tB), fm(tI), fm(tT)],
      cols:{3:{halign:'right'},4:{halign:'right'},5:{halign:'right'}}
    });
  }

  // Activos fijos en el mismo reporte de apoyo
  var Caf = (d.compras||[]).filter(function(g){ return cl(g)==='NEGOCIO' && esAF(g); });
  if(Caf.length){
    PDFX.seccion(doc, 'Compras registradas como Activo Fijo (PPE)');
    var rowsAF = Caf.slice().sort(function(a,b){ return String(b.fecha).localeCompare(String(a.fecha)); }).map(function(g){
      return [g.fecha||'', (g.prov||'').slice(0,30), g.num||'', fm(g.base||0), fm(g.iva||0), fm(g.total||0)];
    });
    var aB = Caf.reduce(function(s,g){return s+(+g.base||0);},0);
    var aI = Caf.reduce(function(s,g){return s+(+g.iva||0);},0);
    var aT = Caf.reduce(function(s,g){return s+(+g.total||0);},0);
    PDFX.tabla(doc, ['Fecha','Proveedor','N° Comp.','Base','IVA','Total'], rowsAF, {
      foot: ['','','Total AF', fm(aB), fm(aI), fm(aT)],
      cols:{3:{halign:'right'},4:{halign:'right'},5:{halign:'right'}}
    });
  }

  PDFX.guardar(doc, 'inventario_'+activeCli.ident+'.pdf', 'PDF inventario generado');
};

/* ---- CIERRE DE CAJA — específico ---- */
window.pdfCierreCaja = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  if(typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var g = function(id){ return +(document.getElementById(id)||{}).value || 0; };
  var fecha = (document.getElementById('ccFecha')||{}).value || new Date().toISOString().slice(0,10);
  var cajero = (document.getElementById('ccCajero')||{}).value || (typeof curUser!=='undefined'?curUser:'—');
  var obs = (document.getElementById('ccObs')||{}).value || '—';
  var d = window._cc || {};

  // Recalcular desde ventas del día si _cc vacío
  var ventasDia = (activeCli.contData.ventas||[]).filter(function(v){
    return v.fecha===fecha && v.estado!=='ANULADA';
  });
  var efec = d.efec, tarj = d.tarj, cred = d.cred;
  if(efec==null){
    efec=0; tarj=0; cred=0;
    ventasDia.forEach(function(v){
      var p = String(v.pago||'').toLowerCase();
      if(/efectivo|cash/.test(p)) efec += +v.total||0;
      else if(/tarjeta|transf|banco/.test(p)) tarj += +v.total||0;
      else if(/cr[eé]dito/.test(p)) cred += +v.total||0;
      else efec += +v.total||0;
    });
  }

  var teorico = g('ccTeorico') || _r((g('ccInicial')||0) + efec - g('ccEgresos'));
  var contado = g('ccEfectivo') || g('ccContado') || 0;
  var dif = g('ccDiff');
  if(!dif && (contado||teorico)) dif = _r(contado - teorico);

  var doc = PDFX.nuevo({
    titulo: 'Cierre de caja',
    sub: 'Cajero: '+cajero,
    periodo: fecha
  });
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc, [
    {v: fm(teorico), l: 'Saldo teórico'},
    {v: fm(contado), l: 'Efectivo contado'},
    {v: fm(dif), l: 'Diferencia', color: Math.abs(dif)<0.01 ? [5,150,105] : [220,38,38]}
  ]);
  PDFX.seccion(doc, 'Detalle');
  PDFX.tabla(doc, ['Concepto','Valor'], [
    ['Saldo inicial', fm(g('ccInicial'))],
    ['Ventas en efectivo', fm(efec)],
    ['Tarjeta / transferencias', fm(tarj)],
    ['Ventas a crédito', fm(cred)],
    ['Egresos de caja', fm(g('ccEgresos'))],
    ['Retiros / vales', fm(g('ccVales'))],
    ['Caja / tipo de cierre', ((document.getElementById('ccCaja')||{}).value||'—')+' · '+((document.getElementById('ccTipo')||{}).value||'—')],
    ['Motivo', (document.getElementById('ccMotivo')||{}).value||'—'],
    ['Responsable de caja', (document.getElementById('ccResp')||{}).value||'—'],
    ['Quien cierra / supervisor', (document.getElementById('ccSup')||{}).value||'—'],
    ['Testigo', (document.getElementById('ccTest')||{}).value||'—'],
    ['Explicación de la diferencia', (document.getElementById('ccExplic')||{}).value||'—'],
    ['Conformidades', ((document.getElementById('ccConfC')||{}).checked?'Responsable ✓':'Responsable ✗')+' · '+((document.getElementById('ccConfS')||{}).checked?'Supervisor ✓':'Supervisor ✗')],
    ['Observación', obs]
  ], {cols:{1:{halign:'right'}}});
  PDFX.firma(doc, 'Cajero', 'Supervisor');
  PDFX.guardar(doc, 'cierre_caja_'+activeCli.ident+'_'+fecha+'.pdf', 'PDF cierre de caja generado');
};

/* ---- COMPRAS — específico con desglose Inventario / AF ---- */
window.pdfCompras = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  if(typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var desde = (document.getElementById('gFDesde')||{}).value || '';
  var hasta = (document.getElementById('gFHasta')||{}).value || '';
  var filtro = (document.getElementById('gFiltroTipo')||{}).value || '';
  var L = (activeCli.contData.compras||[]).slice();
  if(desde) L = L.filter(function(g){ return g.fecha>=desde; });
  if(hasta) L = L.filter(function(g){ return g.fecha<=hasta; });
  if(filtro==='personal') L = L.filter(function(g){ return cl(g)==='PERSONAL'; });
  if(filtro==='negocio')  L = L.filter(function(g){ return cl(g)==='NEGOCIO'; });
  if(filtro==='revisar')  L = L.filter(function(g){ return cl(g)==='REVISAR'; });

  var T = function(c){ return L.filter(function(g){ return cl(g)===c; }).reduce(function(a,g){ return a+(+g.total||0); }, 0); };
  var Laf = L.filter(function(g){ return cl(g)==='NEGOCIO' && esAF(g); });
  var Linv = L.filter(function(g){ return cl(g)==='NEGOCIO' && esInv(g); });
  var N = {NEGOCIO:'Negocio', PERSONAL:'Personal', REVISAR:'Por revisar'};

  var doc = PDFX.nuevo({
    titulo: 'Registro de compras y gastos',
    sub: 'Clasificación negocio / personal / tipo de gasto',
    orient: 'l',
    periodo: (desde||'inicio')+' a '+(hasta||'hoy')
  });
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc, [
    {v: fm(T('NEGOCIO')), l: 'Negocio', color:[5,150,105]},
    {v: fm(T('PERSONAL')), l: 'Gasto personal', color:[100,116,139]},
    {v: fm(Linv.reduce(function(s,g){return s+(+g.total||0);},0)), l: 'Inventario'},
    {v: fm(Laf.reduce(function(s,g){return s+(+g.total||0);},0)), l: 'Activo fijo', color:[217,119,6]}
  ]);
  PDFX.tabla(doc,
    ['Fecha','Proveedor','RUC','N° Comp.','Clasif.','Tipo gasto','Base','IVA','Total'],
    L.map(function(g){
      return [
        g.fecha||'', (g.prov||'').slice(0,24), g.provIdent||'', g.num||'',
        N[cl(g)]||cl(g), g.tipoGasto||'',
        fm((+g.base||0)+(+g.base0||0)), fm(g.iva||0), fm(g.total||0)
      ];
    }),
    {fs:7.5, cols:{6:{halign:'right'},7:{halign:'right'},8:{halign:'right'}}}
  );
  PDFX.guardar(doc, 'compras_'+activeCli.ident+'.pdf', 'PDF compras generado');
};

/* ---- VENTAS — específico ---- */
window.pdfVentas = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  if(typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var desde = (document.getElementById('vFDesde')||{}).value || '';
  var hasta = (document.getElementById('vFHasta')||{}).value || '';
  var L = (activeCli.contData.ventas||[]).filter(function(v){ return v.estado!=='ANULADA'; });
  if(desde) L = L.filter(function(v){ return v.fecha>=desde; });
  if(hasta) L = L.filter(function(v){ return v.fecha<=hasta; });
  var tot = L.reduce(function(s,v){ return s+(+v.total||0); }, 0);
  var iva = L.reduce(function(s,v){ return s+(+v.iva||0); }, 0);
  var base = L.reduce(function(s,v){ return s+(+v.base||0)+(+v.base0||0); }, 0);

  var doc = PDFX.nuevo({
    titulo: 'Registro de ventas',
    sub: 'Comprobantes emitidos',
    orient: 'l',
    periodo: (desde||'inicio')+' a '+(hasta||'hoy')
  });
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc, [
    {v: String(L.length), l: 'Comprobantes'},
    {v: fm(base), l: 'Base'},
    {v: fm(iva), l: 'IVA'},
    {v: fm(tot), l: 'Total'}
  ]);
  PDFX.tabla(doc,
    ['Fecha','Cliente','Ident.','N°','Pago','Base','IVA','Total'],
    L.map(function(v){
      return [v.fecha||'', (v.cliente||'').slice(0,28), v.ident||'', v.num||'', v.pago||'',
        fm((+v.base||0)+(+v.base0||0)), fm(v.iva||0), fm(v.total||0)];
    }),
    {fs:8, cols:{5:{halign:'right'},6:{halign:'right'},7:{halign:'right'}}}
  );
  PDFX.guardar(doc, 'ventas_'+activeCli.ident+'.pdf', 'PDF ventas generado');
};

/* ---- ARQUEO — mantener específico ---- */
var _pdfArqueoOrig = window.pdfArqueo;
window.pdfArqueo = function(){
  if(typeof _pdfArqueoOrig === 'function'){
    try{ return _pdfArqueoOrig.apply(this, arguments); }catch(e){ console.warn(e); }
  }
  // Fallback mínimo
  if(!activeCli) return;
  var fecha = (document.getElementById('arFecha')||{}).value || new Date().toISOString().slice(0,10);
  var r = typeof calcArqueo==='function' ? calcArqueo() : {sistema:0,contado:0,dif:0};
  var doc = PDFX.nuevo({titulo:'Arqueo de caja', sub:'Conteo físico', periodo:fecha});
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc, [
    {v:fm(r.sistema), l:'Saldo teórico'},
    {v:fm(r.contado), l:'Saldo físico'},
    {v:fm(r.dif), l:'Diferencia', color: Math.abs(r.dif)<0.01?[5,150,105]:[220,38,38]}
  ]);
  PDFX.guardar(doc, 'arqueo_'+activeCli.ident+'_'+fecha+'.pdf', 'PDF arqueo generado');
};

console.log('JAVTEFA v6.49.4 OK — PDF por módulo: inventario, cierre caja, compras, ventas (independientes del resumen)');
})();
