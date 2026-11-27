/* js/modulos-08-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 16344-16711 ==== */
/* ===== JAVTEFA v6.49.1 · Desglose Activo Fijo en F104 / IVA (cas. 500 vs 501) ===== */
(function(){
'use strict';
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x||0).toFixed(2); };
var $ = function(id){ return document.getElementById(id); };

/** Detecta si una compra es Activo Fijo (PPE) según tipoGasto / cuentaContable */
window.esActivoFijoCompra = function(g){
  if(!g) return false;
  var t = String(g.tipoGasto || g.cuentaContable || '').toLowerCase();
  if(/activo\s*fijo|ppe|propiedad\s*planta|planta\s*y\s*equipo|mueble|veh[ií]culo|maquinaria|equipo\s*de\s*c[oó]mputo/.test(t)) return true;
  // etiqueta antigua
  if(/activo\s*\/\s*inventario/.test(t) && /fijo|ppe/.test(t)) return true;
  return false;
};

/** Separa compras del período en: normales 15%, AF 15%, tarifa 0% (todas) */
window.sumComprasF104 = function(perOrDesde, hasta){
  if(!activeCli) return { c15:0, c0:0, ci:0, af15:0, af0:0, afi:0, nC:0, nAF:0 };
  var d = activeCli.contData || {};
  var en;
  if(hasta){
    // rango desde-hasta
    en = function(f){
      if(!f) return false;
      if(perOrDesde && f < perOrDesde) return false;
      if(hasta && f > hasta) return false;
      return true;
    };
  } else {
    var per = perOrDesde;
    en = function(f){ return String(f||'').startsWith(per); };
  }
  var c15=0, c0=0, ci=0, af15=0, af0=0, afi=0, nC=0, nAF=0;
  (d.compras||[]).forEach(function(x){
    if(!en(x.fecha)) return;
    var cl = typeof clasifDe==='function' ? clasifDe(x) : (x.clasificacion||'NEGOCIO');
    if(cl !== 'NEGOCIO') return;
    nC++;
    var b15 = +x.base || 0;
    var b0  = +x.base0 || 0;
    var iv  = +x.iva || 0;
    if(esActivoFijoCompra(x)){
      nAF++;
      af15 += b15; af0 += b0; afi += iv;
    } else {
      c15 += b15; c0 += b0; ci += iv;
    }
  });
  return {
    c15:_r(c15), c0:_r(c0), ci:_r(ci),
    af15:_r(af15), af0:_r(af0), afi:_r(afi),
    nC:nC, nAF:nAF
  };
};

/* ---- Motor F104: desglose 500 (excluye AF) + 501 (AF) ---- */
window.f104Calc = function(per){
  if(!activeCli) return {};
  var d = activeCli.contData;
  var H = d.f104H || {};
  var M = Object.assign({}, (d.f104M || {})[per] || {});
  var prevPer = (function(){
    var p = String(per||'').split('-').map(Number);
    if(p.length < 2) return per;
    return p[1] === 1 ? (p[0]-1)+'-12' : p[0]+'-'+String(p[1]-1).padStart(2,'0');
  })();
  var P = H[prevPer] || {};
  var C = {};
  var en = function(f){ return String(f||'').startsWith(per); };
  var g = function(k){ return C[k] || 0; };
  var S = function(k, v){ C[k] = _r(M[k] != null && M[k] !== '' ? +M[k] : v); };

  // Ventas
  var v15=0, v0=0, vi=0, nV=0, nA=0;
  (d.ventas||[]).forEach(function(v){
    if(!en(v.fecha)) return;
    if(v.estado === 'ANULADA'){ nA++; return; }
    nV++; v15 += +v.base || 0; v0 += +v.base0 || 0; vi += +v.iva || 0;
  });
  S(401, v15); S(411, v15); S(421, vi); S(423, 0); S(424, 0);
  C['V0'] = _r(v0);
  S(409, g(401)+C['V0']); S(419, g(411)+C['V0']); S(429, g(421)+g(423)-g(424));
  S(431,0); S(441,0); S(443,0); S(453,0); S(434,0); S(444,0); S(454,0);
  S(482, g(429)); S(483, 0); S(486, 0); S(484, g(482)-g(486)); S(499, g(483)+g(484));
  S(111, nV); S(113, nA);

  // Compras desglosadas
  var sc = sumComprasF104(per);
  // 500/510/520 = excluye activos fijos
  S(500, sc.c15); S(510, sc.c15); S(520, sc.ci);
  // 501/511/521 = activos fijos locales gravados tarifa ≠0 (con derecho a crédito)
  S(501, sc.af15); S(511, sc.af15); S(521, sc.afi);
  // Otras / sin crédito / importaciones
  S(502,0); S(512,0); S(522,0); S(526,0); S(527,0);
  S(503,0); S(513,0); S(523,0); // importaciones servicios
  S(504,0); S(514,0); S(524,0); // importaciones bienes
  S(505,0); S(515,0); S(525,0); // importaciones AF
  S(506,0); S(516,0);
  // 507/517 = tarifa 0% (incluye AF 0%)
  S(507, _r(sc.c0 + sc.af0)); S(517, _r(sc.c0 + sc.af0));
  S(508,0); S(518,0);
  // TOTALES: 509 = 500+501+502+503+504+505+506+507+508  (y análogos)
  S(509, g(500)+g(501)+g(502)+g(503)+g(504)+g(505)+g(506)+g(507)+g(508));
  S(519, g(510)+g(511)+g(512)+g(513)+g(514)+g(515)+g(516)+g(517)+g(518));
  // Impuesto generado compras: 520+521+522+523+524+525+526-527
  S(529, g(520)+g(521)+g(522)+g(523)+g(524)+g(525)+g(526)-g(527));
  S(531,0); S(541,0); S(532,0); S(542,0); S(535,0); S(545,0); S(555,0);

  var fac = g(419) > 0 ? Math.min(1, g(411)/g(419)) : 1;
  C[563] = M[563] != null && M[563] !== '' ? +M[563] : Math.round(fac * 1e4) / 1e4;
  // Crédito tributario: incluye IVA de compras normales + AF (520+521)
  var baseCred = g(520)+g(521)+g(523)+g(524)+g(525)+g(526)-g(527);
  S(564, _r(baseCred * C[563])); S(565, _r(baseCred - g(564)));
  S(115, sc.nC); S(117,0); S(119,0);

  var rIva = 0;
  (d.retenciones||[]).forEach(function(r){
    if(en(r.fecha) && /recibida/i.test(String(r.tipo||''))) rIva += +r.retIva || 0;
  });
  S(601, Math.max(g(499) - g(564), 0));
  S(602, Math.max(g(564) - g(499), 0));
  S(603, 0); S(604, 0);
  S(605, P.c615 || 0); S(606, P.c617 || 0); S(607, P.c618 || 0); S(608, P.c619 || 0);
  S(609, rIva); S(622, 0);
  [610,611,612,613,614,625].forEach(function(k){ S(k, 0); });
  var sub = _r(g(601)-g(602)-g(603)-g(604)-g(605)-g(606)-g(607)-g(608)-g(609)+g(610)+g(611)+g(612)+g(613)+g(614));
  C[620] = Math.max(sub, 0);
  var use = Math.max(g(601)-g(603)-g(604), 0);
  var rem = {};
  [605,606,607,608,609].forEach(function(k){
    var t = Math.min(use, g(k));
    rem[k] = _r(g(k) - t);
    use = _r(use - t);
  });
  S(615, g(602) + rem[605]); S(617, rem[606] + rem[609]); S(618, rem[607]); S(619, rem[608]);
  S(699, g(620)); S(801, 0); S(859, g(699)+g(801)); S(898, 0); S(902, g(859)-g(898));
  C._M = M;
  C._meta = { nV:nV, nA:nA, nC:sc.nC, nAF:sc.nAF, per:per, fac:C[563], rIva:rIva, af15:sc.af15, afi:sc.afi };
  return C;
};
if(window.JAVTEFA) window.JAVTEFA.f104Calc = window.f104Calc;
if(typeof J !== 'undefined') J.f104Calc = window.f104Calc;

/* ---- Filas F104 con casillero 501 ---- */
window.F104_ROWS = [
  ['h','VENTAS LOCALES'],
  ['t','Ventas gravadas tarifa diferente de cero (excluye AF)',401,411,421],
  ['t','Ventas gravadas tarifa 0%',null,'V0',null],
  ['t','IVA diferencia ventas/NC distinta tarifa (a pagar)',null,null,423],
  ['t','IVA diferencia ventas/NC distinta tarifa (a favor)',null,null,424],
  ['T','TOTAL VENTAS Y OTRAS OPERACIONES',409,419,429],
  ['t','Transferencias no objeto / exentas de IVA',431,441,null],
  ['t','Ingresos por reembolso como intermediario',434,444,454],
  ['h','LIQUIDACIÓN DEL IVA EN EL MES'],
  ['s','Total impuesto generado',null,null,482],
  ['s','Impuesto ventas netas liquidar meses anteriores',null,null,483],
  ['s','Mes a pagar IVA por ventas a crédito',null,null,486],
  ['s','Impuesto a liquidar en este mes',null,null,484],
  ['T','TOTAL IMPUESTO A LIQUIDAR EN ESTE MES',null,null,499],
  ['s','Comprobantes de venta emitidos',null,null,111],
  ['s','Comprobantes de venta anulados',null,null,113],
  ['h','COMPRAS / ADQUISICIONES'],
  ['t','Adquisiciones (excluye activos fijos) gravadas tarifa ≠0 — con crédito',500,510,520],
  ['t','Adquisiciones de ACTIVOS FIJOS gravadas tarifa ≠0 — con crédito',501,511,521],
  ['t','Otras adquisiciones gravadas sin derecho a crédito',502,512,522],
  ['t','Importaciones de servicios gravadas tarifa ≠0',503,513,523],
  ['t','Importaciones de bienes (excluye AF) gravadas tarifa ≠0',504,514,524],
  ['t','Importaciones de activos fijos gravadas tarifa ≠0',505,515,525],
  ['t','IVA diferencia adquisiciones/NC (ajuste +)',null,null,526],
  ['s','IVA diferencia adquisiciones/NC (ajuste −)',null,null,527],
  ['t','Importaciones de bienes gravados tarifa 0%',506,516,null],
  ['t','Adquisiciones (incluye AF) gravadas tarifa 0%',507,517,null],
  ['t','Adquisiciones a RISE / Negocios Populares',508,518,null],
  ['T','TOTAL ADQUISICIONES Y PAGOS',509,519,529],
  ['t','Adquisiciones no objeto de IVA',531,541,null],
  ['t','Adquisiciones exentas de IVA',532,542,null],
  ['s','Factor de proporcionalidad (563)',null,null,563],
  ['s','Crédito tributario aplicable (564) = (520+521+…)×factor',null,null,564],
  ['s','IVA no considerado como crédito (565)',null,null,565],
  ['s','Comprobantes recibidos por adquisiciones',null,null,115],
  ['h','RESUMEN IMPOSITIVO'],
  ['s','Impuesto causado (601)',null,null,601],
  ['s','Crédito tributario aplicable (602)',null,null,602],
  ['s','(−) Compensación medio electrónico / adultos mayores (603)',null,null,603],
  ['s','Saldo crédito mes anterior · adquisiciones (605)',null,null,605],
  ['s','Saldo crédito mes anterior · retenciones (606)',null,null,606],
  ['s','Saldo crédito mes anterior · compensación (607)',null,null,607],
  ['s','Saldo crédito mes anterior · zonas afectadas (608)',null,null,608],
  ['s','(−) Retenciones IVA que le efectuaron (609)',null,null,609],
  ['s','(+) Ajustes 610-614',null,null,610],
  ['s','Saldo crédito próximo mes · adquisiciones (615)',null,null,615],
  ['s','Saldo crédito próximo mes · retenciones (617)',null,null,617],
  ['T','SUBTOTAL A PAGAR (620)',null,null,620],
  ['T','TOTAL IMPUESTO A PAGAR (699)',null,null,699],
  ['T','TOTAL CONSOLIDADO (859)',null,null,859],
  ['s','Imputación al pago (898)',null,null,898],
  ['T','TOTAL IMPUESTO A PAGAR (902)',null,null,902]
];

/* ---- IVA Mensual: desglose AF en pantalla ---- */
var _cargarIva = window.cargarIva;
window.cargarIva = function(){
  if(!activeCli) return;
  if(typeof initIvaMes === 'function') initIvaMes();
  var mes = ($('ivaMes')||{}).value;
  var anio = ($('ivaAnio')||{}).value || '2026';
  var desde = ($('ivaDesde')||{}).value || '';
  var hasta = ($('ivaHasta')||{}).value || '';
  var mi = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].indexOf(mes)+1;
  var pref = anio+'-'+String(mi).padStart(2,'0');

  var b15=0, b0=0, ivaVStored=0, nV=0;
  (activeCli.contData.ventas||[]).forEach(function(v){
    if(!v.fecha || v.estado==='ANULADA') return;
    var ok = (desde||hasta) ? (typeof enRango==='function' ? enRango(v.fecha,desde,hasta) : true) : String(v.fecha).startsWith(pref);
    if(!ok) return;
    b15 += +(v.base!=null?v.base:(v.subtotal||0))||0;
    b0 += +(v.base0||0)||0;
    ivaVStored += +(v.iva||0)||0;
    nV++;
  });

  var sc;
  if(desde||hasta) sc = sumComprasF104(desde||'1900-01-01', hasta||'2999-12-31');
  else sc = sumComprasF104(pref);

  if(b15===0 && ivaVStored>0) b15 = _r(ivaVStored/0.15);

  var elV = $('ivaVentas'); if(elV) elV.value = b15.toFixed(2);
  // ivaCompras = solo 500 (excluye AF) — el AF se muestra aparte
  var elC = $('ivaCompras'); if(elC) elC.value = sc.c15.toFixed(2);
  var el0 = $('ivaVentas0'); if(el0) el0.value = b0.toFixed(2);

  // Campo / banner de Activo Fijo
  var afBox = $('ivaAFBox');
  if(!afBox){
    var sec = $('sec-cIva');
    var grid = sec && sec.querySelector('.grid');
    if(grid){
      afBox = document.createElement('div');
      afBox.id = 'ivaAFBox';
      afBox.className = 'md:col-span-2';
      // insert after compras field's parent if possible
      grid.parentNode.insertBefore(afBox, grid.nextSibling);
    }
  }
  if(afBox){
    afBox.innerHTML =
      '<div class="panel mt-2 mb-2 border-l-4 border-amber-500 bg-amber-50/40">'+
      '<h4 class="font-semibold text-sm text-navy-800 mb-2"><i class="fas fa-building text-amber-600"></i> Desglose adquisiciones (como F104 SRI)</h4>'+
      '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">'+
      '<div class="rounded-lg bg-white border p-2"><div class="text-[10px] text-slate-500 uppercase">500 · Compras (excl. AF)</div><div class="font-bold text-navy-900">'+fm(sc.c15)+'</div><div class="text-[10px] text-slate-400">IVA 520: '+fm(sc.ci)+'</div></div>'+
      '<div class="rounded-lg bg-white border border-amber-300 p-2"><div class="text-[10px] text-amber-700 uppercase font-semibold">501 · Activos fijos</div><div class="font-bold text-amber-900">'+fm(sc.af15)+'</div><div class="text-[10px] text-amber-600">IVA 521: '+fm(sc.afi)+' · '+sc.nAF+' doc.</div></div>'+
      '<div class="rounded-lg bg-white border p-2"><div class="text-[10px] text-slate-500 uppercase">507 · Tarifa 0%</div><div class="font-bold">'+fm(sc.c0+sc.af0)+'</div></div>'+
      '<div class="rounded-lg bg-white border p-2"><div class="text-[10px] text-slate-500 uppercase">509 · Total adquisiciones</div><div class="font-bold text-navy-900">'+fm(sc.c15+sc.af15+sc.c0+sc.af0)+'</div><div class="text-[10px]">IVA crédito 520+521: '+fm(sc.ci+sc.afi)+'</div></div>'+
      '</div>'+
      (sc.nAF===0
        ? '<p class="text-[10px] text-slate-500 mt-2">No hay compras marcadas como <b>Activo Fijo</b> en este período. En Compras, cambie el tipo de gasto a «Activo Fijo (PPE)» para que se desglosen aquí y en el casillero 501.</p>'
        : '<p class="text-[10px] text-emerald-700 mt-2"><i class="fas fa-check-circle"></i> '+sc.nAF+' compra(s) de activo fijo cruzadas al casillero <b>501 / 521</b> del F104.</p>')+
      '</div>';
  }

  if(typeof calcIva === 'function'){
    // Crédito = IVA compras normales + AF
    var _calcIva = calcIva;
    // override display once
    var v = +(($('ivaVentas')||{}).value)||0;
    var c = sc.c15; // base excl AF shown in field
    var v0 = +(($('ivaVentas0')||{}).value)||0;
    var ivaV = (ivaVStored>0 && Math.abs(v-b15)<0.005) ? _r(ivaVStored) : _r(v*0.15+1e-9);  /* IVA real de los comprobantes; evita 22.90*0.15=3.43 */
    var ivaC = _r(sc.ci + sc.afi); // crédito incluye AF
    var pagar = _r(ivaV - ivaC);
    var res = $('ivaRes');
    if(res){
      res.innerHTML =
        '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
        '<div class="card-s"><div class="num text-base">'+fm(ivaV)+'</div><div class="lbl">IVA generado</div></div>'+
        '<div class="card-s"><div class="num text-base">'+fm(ivaC)+'</div><div class="lbl">Crédito tributario (520+521)</div></div>'+
        '<div class="card-s" style="border-top-color:'+(pagar>=0?'#dc2626':'#059669')+'"><div class="num text-base">'+fm(Math.abs(pagar))+'</div><div class="lbl">'+(pagar>=0?'IVA a pagar':'Crédito a favor')+'</div></div>'+
        '<div class="card-s"><div class="num text-base">'+fm(v0)+'</div><div class="lbl">Ventas 0%</div></div></div>'+
        '<table class="tbl text-sm">'+
        '<tr><td>Base ventas 15% (401)</td><td class="text-right">'+fm(v)+'</td></tr>'+
        '<tr><td>Ventas 0% / exentas</td><td class="text-right">'+fm(v0)+'</td></tr>'+
        '<tr><td>IVA generado (421)</td><td class="text-right">'+fm(ivaV)+'</td></tr>'+
        '<tr><td>Base compras excl. AF (500)</td><td class="text-right">'+fm(sc.c15)+'</td></tr>'+
        '<tr class="bg-amber-50"><td><b>Base activos fijos (501)</b></td><td class="text-right font-bold">'+fm(sc.af15)+'</td></tr>'+
        '<tr><td>IVA crédito compras (520)</td><td class="text-right">'+fm(sc.ci)+'</td></tr>'+
        '<tr class="bg-amber-50"><td><b>IVA crédito activos fijos (521)</b></td><td class="text-right font-bold">'+fm(sc.afi)+'</td></tr>'+
        '<tr><td>Total crédito tributario (520+521)</td><td class="text-right font-semibold">'+fm(ivaC)+'</td></tr>'+
        '<tr class="bg-slate-100"><td class="font-bold">'+(pagar>=0?'IVA A PAGAR':'CRÉDITO A FAVOR')+'</td>'+
        '<td class="text-right font-bold" style="color:'+(pagar>=0?'#dc2626':'#059669')+'">'+fm(Math.abs(pagar))+'</td></tr></table>'+
        '<p class="text-xs text-slate-400 mt-2">Desglose alineado al F104 SRI · Activo Fijo = tipo de gasto «Activo Fijo» en Compras</p>';
    }
  }

  // Recalcular panel F104 completo
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
  toast('IVA actualizado · '+nV+' ventas · '+sc.nC+' compras ('+sc.nAF+' AF) · '+pref);
};

/* ---- rF104Full: usar F104_ROWS actualizado ---- */
window.rF104Full = function(){
  if(!activeCli || !$('sec-cIva')) return;
  var box = $('f104Full');
  if(!box){
    box = document.createElement('div');
    box.id = 'f104Full';
    box.className = 'panel mt-4';
    $('sec-cIva').appendChild(box);
  }
  var perEl = $('f104Per');
  var per = (perEl && perEl.value) || (function(){
    var n = new Date(); n.setMonth(n.getMonth()-1);
    return n.toISOString().slice(0,7);
  })();
  var C = f104Calc(per);
  var meta = C._meta || {};
  function cell(k){
    if(k==null) return '<td></td><td></td>';
    if(k==='V0') return '<td class="font-mono text-[10px]">—</td><td class="text-right">'+fm(C['V0']||0)+'</td>';
    var isMan = (window.F104_MAN||[]).indexOf(+k)>=0;
    var val = C[k];
    if(val==null) val = 0;
    if(isMan){
      return '<td class="font-mono text-[10px]">'+k+'</td><td class="text-right"><input type="number" step="0.01" class="inp text-xs text-right w-24" value="'+(C._M&&C._M[k]!=null?C._M[k]:'')+'" placeholder="'+fm(val)+'" onchange="f104Set(\''+per+'\','+k+',this.value)"></td>';
    }
    return '<td class="font-mono text-[10px]">'+k+'</td><td class="text-right'+(+k===501||+k===511||+k===521?' font-bold text-amber-800':'')+'">'+fm(val)+'</td>';
  }
  box.innerHTML =
    '<h3 class="font-bold text-navy-900 mb-2">Formulario 104 · casilleros SRI (cálculo en línea)</h3>'+
    '<div class="flex flex-wrap gap-2 items-end mb-3">'+
    '<div><label class="lbl">Período fiscal</label><input id="f104Per" type="month" class="inp" value="'+per+'" onchange="rF104Full()"></div>'+
    '<button class="btn btn-n btn-sm" onclick="rF104Full()"><i class="fas fa-sync"></i> Recalcular</button>'+
    (meta.nAF ? '<span class="badge b-w text-xs">'+meta.nAF+' Activo(s) Fijo → cas. 501</span>' : '')+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">'+
    '<div class="card-s"><div class="num text-base">'+fm(C[401])+'</div><div class="lbl">401 Ventas</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fm(C[500])+'</div><div class="lbl">500 Compras</div></div>'+
    '<div class="card-s" style="border-top-color:#d97706"><div class="num text-base text-amber-800">'+fm(C[501])+'</div><div class="lbl">501 Activos fijos</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fm(C[564])+'</div><div class="lbl">564 Crédito trib.</div></div>'+
    '<div class="card-s" style="border-top-color:#dc2626"><div class="num text-base">'+fm(C[902])+'</div><div class="lbl">902 A pagar</div></div></div>'+
    '<div style="overflow-x:auto"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th>Cas.</th><th class="text-right">Bruto</th><th>Cas.</th><th class="text-right">Neto</th><th>Cas.</th><th class="text-right">Impuesto</th></tr></thead><tbody>'+
    (window.F104_ROWS||[]).map(function(r){
      if(r[0]==='h') return '<tr><td colspan="7" class="font-bold text-white" style="background:#0c1e33">'+r[1]+'</td></tr>';
      if(r[0]==='T') return '<tr class="bg-amber-50 font-bold"><td>'+r[1]+'</td>'+cell(r[2])+cell(r[3])+cell(r[4])+'</tr>';
      var hl = (r[2]===501||r[3]===511||r[4]===521) ? ' class="bg-amber-50/60"' : '';
      return '<tr'+hl+'><td>'+r[1]+'</td>'+cell(r[2])+cell(r[3])+cell(r[4])+'</tr>';
    }).join('')+
    '</tbody></table></div>'+
    '<p class="text-[10px] text-slate-500 mt-2">Casillero <b>501</b> = compras con tipo de gasto «Activo Fijo». El IVA de AF (521) suma al crédito tributario junto con el 520.</p>';
};

/* Hook setTipoGastoCompra → refrescar IVA si está abierto */
var _setTipo = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, v){
  var r = typeof _setTipo==='function' ? _setTipo.apply(this, arguments) : undefined;
  try{
    if($('sec-cIva') && $('sec-cIva').classList.contains('on') && typeof cargarIva==='function') cargarIva();
  }catch(e){}
  return r;
};

console.log('JAVTEFA v6.49.1 OK — Activo Fijo → F104 cas. 501/511/521 · desglose IVA mensual');
})();
