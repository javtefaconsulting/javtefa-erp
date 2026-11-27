/* js/modulos-38-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 26126-26839 ==== */
/* ============================================================================
 * JAVTEFA ERP v10.2 — Cuatro bloques
 * A) Cumplimiento y datos
 * B) Inventario y producción
 * C) Multi-cliente (despacho)
 * D) Técnica y continuidad
 * ============================================================================ */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
var fM = function(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); };
var toast = window.toast || function(m,e){ console.log(m); };
var bit = function(a,b){ try{ if(typeof bitAudit==='function') bitAudit(a,b); else if(typeof window.bit==='function') window.bit(a,b); }catch(e){} };
var sv = function(){ try{ if(typeof window.sv==='function') window.sv(); }catch(e){} };

function mesAnioDeFecha(f){
  f = String(f||'');
  if(f.length < 7) return null;
  return { anio: +f.slice(0,4), mes: +f.slice(5,7) };
}
function periodoCerrado(anio, mes){
  if(!activeCli) return false;
  var cierres = activeCli.contData.cierres || [];
  var nombres = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  return cierres.some(function(z){
    if(+z.anio !== +anio) return false;
    if(+z.mes === +mes) return true;
    if(String(z.mesNom||z.mes||'').toLowerCase() === String(nombres[mes]||'').toLowerCase()) return true;
    return false;
  });
}
window.periodoCerrado = periodoCerrado;

function clCompra(g){
  if(typeof clasifDe==='function') return clasifDe(g);
  if(typeof clOf==='function') return clOf(g);
  if(g.gastoPersonal || g.clasificacion==='PERSONAL') return 'PERSONAL';
  return g.clasificacion || 'NEGOCIO';
}
function tipoDe(p){
  var t = String((p&&p.tipoInv)||'').toUpperCase();
  if(t) return t;
  var c = String((p&&(p.cat||p.categoria))||'');
  if(/materia/i.test(c)) return 'MATERIA_PRIMA';
  if(/insumo/i.test(c)) return 'INSUMO';
  if(/proceso|wip/i.test(c)) return 'WIP';
  if(/terminad/i.test(c)) return 'PRODUCTO_TERMINADO';
  return 'MERCADERIA';
}

/* ========== A1 · Conciliación SRI vs ERP ========== */
window.conciliarSRI = function(opts){
  opts = opts || {};
  if(!activeCli){ toast('Seleccione cliente', true); return null; }
  var d = activeCli.contData;
  var mes = +opts.mes || (new Date().getMonth()+1);
  var anio = +opts.anio || new Date().getFullYear();
  var gastos = (d.gastos||[]).filter(function(g){
    var m = mesAnioDeFecha(g.fecha); return m && m.mes===mes && m.anio===anio;
  });
  var ventas = (d.ventas||d.facturas||[]).filter(function(v){
    var m = mesAnioDeFecha(v.fecha); return m && m.mes===mes && m.anio===anio;
  });
  var ret = (d.retenciones||[]).filter(function(r){
    var m = mesAnioDeFecha(r.fecha); return m && m.mes===mes && m.anio===anio;
  });

  // Duplicados por clave num+ident
  function dups(arr, keyFn){
    var seen = {}, dup = [];
    arr.forEach(function(x){
      var k = keyFn(x);
      if(!k) return;
      if(seen[k]) dup.push(x);
      else seen[k] = x;
    });
    return dup;
  }
  var dupG = dups(gastos, function(g){ return String(g.num||'')+'|'+String(g.provIdent||''); });
  var dupV = dups(ventas, function(v){ return String(v.num||v.secuencial||'')+'|'+String(v.cliIdent||v.ruc||''); });

  var sinClasif = gastos.filter(function(g){ return !g.tipoGasto && clCompra(g)==='NEGOCIO'; });
  var personales = gastos.filter(function(g){ return clCompra(g)==='PERSONAL'; });
  var sumBaseG = r2(gastos.reduce(function(s,g){ return s+(+g.base||0)+(+g.base0||0); },0));
  var sumIvaG = r2(gastos.reduce(function(s,g){ return s+(+g.iva||0); },0));
  var sumBaseV = r2(ventas.reduce(function(s,v){ return s+(+v.base||0)+(+v.subtotal||0); },0));
  var sumIvaV = r2(ventas.reduce(function(s,v){ return s+(+v.iva||0); },0));
  var sumRet = r2(ret.reduce(function(s,r){ return s+(+r.valor||+r.monto||0); },0));

  var logImp = (d.logImportSRI||[]).filter(function(l){
    var m = mesAnioDeFecha(l.fecha||l.periodo); return !m || (m.mes===mes && m.anio===anio);
  });

  var resultado = {
    mes: mes, anio: anio,
    nCompras: gastos.length, nVentas: ventas.length, nRet: ret.length,
    sumBaseG: sumBaseG, sumIvaG: sumIvaG, sumBaseV: sumBaseV, sumIvaV: sumIvaV, sumRet: sumRet,
    dupCompras: dupG, dupVentas: dupV,
    sinClasif: sinClasif, personales: personales,
    logImport: logImp,
    alertas: []
  };
  if(dupG.length) resultado.alertas.push({ tipo:'danger', msg: dupG.length+' compras duplicadas (mismo num+RUC)' });
  if(dupV.length) resultado.alertas.push({ tipo:'danger', msg: dupV.length+' ventas duplicadas' });
  if(sinClasif.length) resultado.alertas.push({ tipo:'warn', msg: sinClasif.length+' compras negocio sin tipo de gasto' });
  if(!gastos.length && !ventas.length) resultado.alertas.push({ tipo:'info', msg: 'Sin movimientos en el periodo — verifique importación SRI' });

  window._lastConciliacionSRI = resultado;
  return resultado;
};

window.pintarConciliacionSRI = function(hostId){
  var host = $(hostId||'conciliacionSRIRoot');
  if(!host) return;
  var mes = +(($('concMes')||{}).value|| (new Date().getMonth()+1));
  var anio = +(($('concAnio')||{}).value|| new Date().getFullYear());
  var r = window.conciliarSRI({ mes: mes, anio: anio });
  if(!r){ host.innerHTML = ''; return; }
  host.innerHTML =
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 text-sm">'+
    '<div class="p-2 border rounded bg-slate-50"><p class="text-[10px] text-slate-500">Compras</p><b>'+r.nCompras+'</b> · base '+fM(r.sumBaseG)+'</div>'+
    '<div class="p-2 border rounded bg-slate-50"><p class="text-[10px] text-slate-500">Ventas</p><b>'+r.nVentas+'</b> · base '+fM(r.sumBaseV)+'</div>'+
    '<div class="p-2 border rounded bg-slate-50"><p class="text-[10px] text-slate-500">IVA compras / ventas</p><b>'+fM(r.sumIvaG)+' / '+fM(r.sumIvaV)+'</b></div>'+
    '<div class="p-2 border rounded bg-slate-50"><p class="text-[10px] text-slate-500">Retenciones</p><b>'+r.nRet+' · '+fM(r.sumRet)+'</b></div></div>'+
    (r.alertas.length ? r.alertas.map(function(a){
      var c = a.tipo==='danger'?'#b91c1c':(a.tipo==='warn'?'#b45309':'#1e40af');
      return '<div class="text-xs mb-1" style="color:'+c+'">• '+esc(a.msg)+'</div>';
    }).join('') : '<div class="text-xs text-emerald-700">✓ Sin alertas de duplicados/clasificación</div>')+
    '<p class="text-[11px] text-slate-500 mt-2">Personales: '+r.personales.length+' · Sin tipo gasto: '+r.sinClasif.length+' · Logs import: '+r.logImport.length+'</p>'+
    '<button type="button" class="btn btn-o btn-sm mt-2" onclick="exportarConciliacionCSV()"><i class="fas fa-file-csv"></i> Exportar hallazgos CSV</button>';
};

window.exportarConciliacionCSV = function(){
  var r = window._lastConciliacionSRI || window.conciliarSRI({});
  if(!r || !activeCli) return;
  var rows = [['tipo','num','ident','fecha','detalle']];
  (r.dupCompras||[]).forEach(function(g){ rows.push(['DUP_COMPRA', g.num||'', g.provIdent||'', g.fecha||'', g.prov||'']); });
  (r.dupVentas||[]).forEach(function(v){ rows.push(['DUP_VENTA', v.num||v.secuencial||'', v.cliIdent||'', v.fecha||'', v.cliente||'']); });
  (r.sinClasif||[]).forEach(function(g){ rows.push(['SIN_TIPO', g.num||'', g.provIdent||'', g.fecha||'', g.prov||'']); });
  var csv = rows.map(function(row){ return row.map(function(c){ return '"'+String(c).replace(/"/g,'""')+'"'; }).join(','); }).join('\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download = 'conciliacion_SRI_'+(activeCli.ident||'')+'_'+r.anio+'-'+r.mes+'.csv';
  a.click();
};

/* ========== A2 · Calendario 9º dígito ========== */
window.novenoDigitoRUC = function(ruc){
  var s = String(ruc||'').replace(/\D/g,'');
  if(s.length < 10) return null;
  return +s.charAt(8); // 9º dígito (índice 8)
};
window.diaIvaPorNoveno = function(d9){
  // Regla habitual SRI: rangos por 9º dígito → día de vencimiento mes siguiente
  if(d9==null || isNaN(d9)) return 28;
  if(d9 <= 1) return 10;
  if(d9 <= 3) return 12;
  if(d9 <= 5) return 14;
  if(d9 <= 7) return 16;
  if(d9 <= 9) return 18;
  return 28;
};
window.vencimientosClienteMes = function(anio, mes){
  if(!activeCli) return [];
  var ruc = activeCli.ident || activeCli.ruc || '';
  var d9 = window.novenoDigitoRUC(ruc);
  var dia = window.diaIvaPorNoveno(d9);
  // mes de vencimiento = mes siguiente al periodo
  var vm = mes + 1, va = anio;
  if(vm > 12){ vm = 1; va++; }
  var iva = va+'-'+String(vm).padStart(2,'0')+'-'+String(dia).padStart(2,'0');
  return [
    { obl: 'IVA mensual (formulario)', periodo: anio+'-'+String(mes).padStart(2,'0'), vence: iva, d9: d9 },
    { obl: 'Retenciones (si aplica)', periodo: anio+'-'+String(mes).padStart(2,'0'), vence: iva, d9: d9 },
    { obl: 'Anexos / ATS (según obligación)', periodo: anio+'-'+String(mes).padStart(2,'0'), vence: iva, d9: d9 }
  ];
};
window.alertasVencimientoProximos = function(dias){
  dias = dias || 5;
  if(!activeCli) return [];
  var now = new Date();
  var mes = now.getMonth()+1, anio = now.getFullYear();
  // periodo a declarar suele ser mes anterior
  var pm = mes - 1, pa = anio;
  if(pm < 1){ pm = 12; pa--; }
  var list = window.vencimientosClienteMes(pa, pm);
  var out = [];
  list.forEach(function(v){
    var d = new Date(v.vence+'T12:00:00');
    var diff = Math.ceil((d - now) / 86400000);
    if(diff >= 0 && diff <= dias) out.push(Object.assign({}, v, { dias: diff }));
  });
  return out;
};

/* ========== A3 · Bloqueo periodo cerrado ========== */
window.assertPeriodoEditable = function(fecha, accion){
  var m = mesAnioDeFecha(fecha);
  if(!m) return true;
  if(periodoCerrado(m.anio, m.mes)){
    toast('Periodo '+m.mes+'/'+m.anio+' cerrado. No se puede '+ (accion||'editar'), true);
    return false;
  }
  return true;
};

function wrapBloqueoFecha(fnName, fechaGetter){
  var prev = window[fnName];
  if(typeof prev !== 'function') return;
  window[fnName] = function(){
    try{
      var f = typeof fechaGetter==='function' ? fechaGetter.apply(this, arguments) : null;
      if(f && !window.assertPeriodoEditable(f, fnName)) return;
    }catch(e){}
    return prev.apply(this, arguments);
  };
}

// Hooks comunes
setTimeout(function(){
  wrapBloqueoFecha('svGasto', function(){ return ($('gFecha')&&$('gFecha').value) || ($('gcFecha')&&$('gcFecha').value); });
  wrapBloqueoFecha('svVenta', function(){ return ($('vFecha')&&$('vFecha').value); });
  wrapBloqueoFecha('guardarVenta', function(){ return ($('vFecha')&&$('vFecha').value); });
  wrapBloqueoFecha('svCompra', function(){ return ($('gFecha')&&$('gFecha').value); });
  wrapBloqueoFecha('setTipoGastoCompra', function(id){
    var g = activeCli && (activeCli.contData.gastos||[]).find(function(x){ return String(x.id)===String(id); });
    return g && g.fecha;
  });
  wrapBloqueoFecha('aplicarDesgloseAlInventario', function(g){ return g && g.fecha; });
  wrapBloqueoFecha('crearOrdenProduccion', function(){ return new Date().toISOString().slice(0,10); });
}, 100);

/* ========== A4 · Anexo gastos personales ========== */
window.resumenGastosPersonales = function(mes, anio){
  if(!activeCli) return { total:0, porCat:{}, list:[] };
  mes = +mes || (new Date().getMonth()+1);
  anio = +anio || new Date().getFullYear();
  var cats = { VIVIENDA:0, EDUCACION:0, SALUD:0, VESTIMENTA:0, ALIMENTACION:0, TURISMO:0, OTROS:0 };
  var list = [];
  (activeCli.contData.gastos||[]).forEach(function(g){
    if(clCompra(g)!=='PERSONAL') return;
    var m = mesAnioDeFecha(g.fecha);
    if(!m || m.mes!==mes || m.anio!==anio) return;
    var cat = String(g.catPersonal||g.categoriaPersonal||'OTROS').toUpperCase();
    if(!cats.hasOwnProperty(cat)) cat = 'OTROS';
    var mon = r2((+g.base||0)+(+g.base0||0)+(+g.total||0) ? ((+g.base||0)+(+g.base0||0) || +g.total||0) : 0);
    if(!(mon>0)) mon = r2(+g.total||0);
    cats[cat] = r2(cats[cat] + mon);
    list.push(g);
  });
  var total = r2(Object.keys(cats).reduce(function(s,k){ return s+cats[k]; },0));
  return { total: total, porCat: cats, list: list, mes: mes, anio: anio };
};

window.exportarAnexoGastosPersonales = function(){
  var r = window.resumenGastosPersonales();
  if(!activeCli) return;
  var rows = [['categoria','valor']];
  Object.keys(r.porCat).forEach(function(k){ rows.push([k, r.porCat[k].toFixed(2)]); });
  rows.push(['TOTAL', r.total.toFixed(2)]);
  var csv = rows.map(function(row){ return row.join(','); }).join('\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download = 'anexo_gastos_personales_'+(activeCli.ident||'')+'.csv';
  a.click();
  toast('Anexo gastos personales exportado');
};

/* ========== B5 · Conteo físico ========== */
window.iniciarConteoFisico = function(){
  if(!activeCli) return;
  var d = activeCli.contData;
  d.conteos = d.conteos || [];
  var items = (d.productos||[]).filter(function(p){ return (p.estado||'ACTIVO')!=='INACTIVO'; }).map(function(p){
    return { prodId: p.id, cod: p.cod, nom: p.nom, teorico: +p.stock||0, fisico: null, costo: +p.costo||0 };
  });
  var conteo = { id: Date.now(), fecha: new Date().toISOString().slice(0,10), estado: 'ABIERTO', items: items };
  d.conteos.push(conteo);
  window._conteoActivo = conteo;
  sv();
  window.pintarConteoFisico();
  toast('Conteo físico iniciado: '+items.length+' ítems');
};

window.pintarConteoFisico = function(){
  /* Desactivado: usar toma física v10.2 (tfRender) */
  try{if(typeof window.tfRender==='function'&&$('tfRoot'))window.tfRender()}catch(e){}
  return;
  var host = $('conteoFisicoRoot');
  if(!host || !activeCli) return;
  var c = window._conteoActivo || (activeCli.contData.conteos||[]).slice(-1)[0];
  if(!c){
    host.innerHTML = '<button type="button" class="btn btn-n btn-sm" onclick="iniciarConteoFisico()"><i class="fas fa-clipboard-list"></i> Iniciar conteo físico</button>';
    return;
  }
  host.innerHTML =
    '<div class="flex flex-wrap justify-between gap-2 mb-2"><div><b>Conteo '+esc(c.fecha)+'</b> · <span class="badge '+(c.estado==='ABIERTO'?'b-w':'b-ok')+'">'+c.estado+'</span></div>'+
    '<div class="flex gap-2"><button class="btn btn-o btn-sm" onclick="iniciarConteoFisico()">Nuevo</button>'+
    (c.estado==='ABIERTO'?'<button class="btn btn-g btn-sm" onclick="aplicarAjustesConteo()">Aplicar diferencias</button>':'')+'</div></div>'+
    '<div class="tbl-wrap max-h-64 overflow-y-auto"><table class="tbl text-xs"><thead><tr><th>Código</th><th>Producto</th><th>Teórico</th><th>Físico</th><th>Dif.</th></tr></thead><tbody>'+
    (c.items||[]).map(function(it,i){
      var fis = it.fisico==null?'':it.fisico;
      var dif = it.fisico==null?'—': r2((+it.fisico||0)-(+it.teorico||0));
      return '<tr><td>'+esc(it.cod)+'</td><td>'+esc(it.nom)+'</td><td>'+it.teorico+'</td>'+
        '<td><input type="number" step="0.01" class="inp text-xs" style="max-width:90px" value="'+fis+'" '+(c.estado!=='ABIERTO'?'disabled':'')+
        ' onchange="actualizarLineaConteo('+i+',this.value)"></td><td>'+dif+'</td></tr>';
    }).join('')+'</tbody></table></div>';
};

window.actualizarLineaConteo = function(i, val){
  var c = window._conteoActivo || (activeCli&&(activeCli.contData.conteos||[]).slice(-1)[0]);
  if(!c || !c.items[i]) return;
  c.items[i].fisico = val===''||val==null ? null : +val;
  sv();
};

window.aplicarAjustesConteo = function(){
  if(!activeCli) return;
  var c = window._conteoActivo || (activeCli.contData.conteos||[]).slice(-1)[0];
  if(!c || c.estado!=='ABIERTO') return;
  if(!confirm('¿Aplicar diferencias de conteo a stock y kárdex?')) return;
  var n = 0;
  (c.items||[]).forEach(function(it){
    if(it.fisico==null) return;
    var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(it.prodId); });
    if(!p) return;
    var dif = r2((+it.fisico||0) - (+p.stock||0));
    if(Math.abs(dif) < 1e-9) return;
    p.stock = +it.fisico;
    p.movimientos = p.movimientos||[];
    p.movimientos.push({ tipo:'ajuste_conteo', cant: dif, fecha: c.fecha, conteoId: c.id });
    if(typeof window.registrarKardex==='function'){
      try{ window.registrarKardex(p.id, dif>=0?'EN':'SA', Math.abs(dif), +p.costo||0, 'Ajuste conteo #'+c.id, c.fecha); }catch(e){}
    }
    n++;
  });
  c.estado = 'APLICADO';
  bit('Conteo físico aplicado', n+' ajustes');
  sv();
  toast('Conteo aplicado: '+n+' productos ajustados');
  window.pintarConteoFisico();
  if(typeof rInventario==='function') rInventario();
};

/* ========== B6 · Merma estándar vs real ========== */
window.mermaDeFicha = function(ficha){
  return r2(+ficha.mermaPct || +ficha.merma || 0);
};
window.compararMermaOrden = function(op){
  if(!activeCli || !op) return null;
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(op.fichaId); });
  if(!ficha) return null;
  var std = window.mermaDeFicha(ficha);
  var real = r2(+op.mermaRealPct || +op.mermaReal || 0);
  return { estandar: std, real: real, desvio: r2(real - std) };
};

/* ========== B7 · Orden de corte (teórico) ========== */
window.simularOrdenCorte = function(fichaId, cant){
  if(!activeCli) return null;
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(fichaId); });
  if(!ficha) return null;
  cant = +cant || 0;
  var lineas = (ficha.componentes||[]).map(function(c){
    var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var need = r2((+c.cant||0)*cant);
    var merma = window.mermaDeFicha(ficha);
    var needM = r2(need * (1 + merma/100));
    var stock = p ? (+p.stock||0) : 0;
    var res = p ? (+p.reservado||0) : 0;
    return {
      prodId: c.prodId, nom: p?p.nom:'?', unidad: p?p.unidad:'u',
      teorico: need, conMerma: needM, disponible: r2(stock-res), ok: (stock-res) >= needM - 1e-6
    };
  });
  return { ficha: ficha, cant: cant, lineas: lineas, ok: lineas.every(function(l){ return l.ok; }) };
};

/* ========== B8 · Costeo real vs estándar ========== */
window.costeoRealVsEstandar = function(op){
  if(!op) return null;
  var std = r2(+op.costoUnit||0);
  var real = r2(+op.costoRealUnit || +op.costoUnit || 0);
  return {
    estandar: std, real: real, desvio: r2(real-std),
    desvioPct: std>0 ? r2((real-std)/std*100) : 0,
    totalStd: r2(std*(+op.cant||0)), totalReal: r2(real*(+op.cant||0))
  };
};

/* ========== C9 · Plantillas sector ========== */
window.PLANTILLAS_SECTOR = {
  TEXTIL: { label:'Textil / confección', tipos:['MATERIA_PRIMA','INSUMO','WIP','PRODUCTO_TERMINADO'], cats:['Tela','Hilos','Botones','Prendas'] },
  COMERCIO: { label:'Comercio', tipos:['MERCADERIA'], cats:['General','Importado'] },
  SERVICIOS: { label:'Servicios', tipos:['SERVICIO'], cats:['Servicios'] }
};
window.aplicarPlantillaSector = function(cli, sector){
  var p = window.PLANTILLAS_SECTOR[sector];
  if(!cli || !p) return;
  cli.sector = sector;
  cli.contData = cli.contData || {};
  cli.contData.metaSector = p;
  bit('Plantilla sector', (cli.nombre||'')+' → '+p.label);
};

/* ========== C10 · Comparativo clientes ========== */
window.rComparativoClientes = function(){
  window.ensureSeccionDespacho('sec-comparativo', 'Comparativo clientes', function(root){
    var db = window.db || window.DB || {};
    var clientes = db.clientes || window.clientes || [];
    if(!clientes.length && window.getClientes) clientes = window.getClientes();
    // fallback: search global
    try{ if(!clientes.length && typeof loadDB==='function'){ /* noop */ } }catch(e){}
    var list = [];
    try{
      var raw = localStorage.getItem(typeof SK!=='undefined'?SK:'javtefa_erp');
      if(raw){
        var parsed = JSON.parse(raw);
        clientes = parsed.clientes || clientes;
      }
    }catch(e){}
    (clientes||[]).forEach(function(c){
      var d = c.contData||{};
      var prods = d.productos||[];
      var valor = prods.reduce(function(s,p){ return s+(+p.stock||0)*(+p.costo||0); },0);
      var bajos = prods.filter(function(p){ return (+p.stock||0)<=(+p.min||0); }).length;
      var gastos = (d.gastos||[]).length;
      var fichas = (d.fichasCosto||[]).length;
      list.push({ nom: c.nombre||c.razon||'—', ident: c.ident||'', valor: valor, bajos: bajos, gastos: gastos, fichas: fichas, nProd: prods.length });
    });
    root.innerHTML = '<div class="panel"><table class="tbl text-xs"><thead><tr><th>Cliente</th><th>RUC</th><th>Productos</th><th>Valor inv.</th><th>Bajo mín.</th><th>Compras</th><th>Fichas</th></tr></thead><tbody>'+
      (list.map(function(x){
        return '<tr><td>'+esc(x.nom)+'</td><td class="font-mono">'+esc(x.ident)+'</td><td>'+x.nProd+'</td><td>'+fM(x.valor)+'</td><td class="'+(x.bajos?'text-red-600 font-semibold':'')+'">'+x.bajos+'</td><td>'+x.gastos+'</td><td>'+x.fichas+'</td></tr>';
      }).join('') || '<tr><td colspan="7" class="text-slate-400">Sin clientes</td></tr>')+
      '</tbody></table></div>';
  });
};

/* ========== C11 · Export pack cliente ========== */
window.exportarPackCliente = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  var pack = {
    version: '9.7',
    exportado: new Date().toISOString(),
    cliente: { nombre: activeCli.nombre, ident: activeCli.ident, email: activeCli.email },
    contData: activeCli.contData,
    conciliacion: window.conciliarSRI({}),
    vencimientos: window.vencimientosClienteMes(new Date().getFullYear(), new Date().getMonth()+1),
    gastosPersonales: window.resumenGastosPersonales()
  };
  var blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pack_'+(activeCli.ident||activeCli.nombre||'cliente').replace(/\s+/g,'_')+'_'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  // CSV inventario paralelo
  try{ if(typeof invExportarCSV==='function') invExportarCSV(); }catch(e){}
  bit('Exportó pack cliente', activeCli.nombre||'');
  toast('Pack del cliente descargado (JSON + CSV inventario si aplica)');
};

/* ========== C12 · Solo lectura ========== */
window.modoSoloLectura = false;
window.setModoSoloLectura = function(on){
  window.modoSoloLectura = !!on;
  document.body.classList.toggle('solo-lectura', window.modoSoloLectura);
  toast(window.modoSoloLectura ? 'Modo solo lectura activo' : 'Modo edición activo');
};
document.addEventListener('click', function(e){
  if(!window.modoSoloLectura) return;
  var t = e.target.closest('button, .btn');
  if(!t) return;
  var ok = /navCli|navFirm|rInventario|pdf|export|Buscar|Limpiar|toggle|Volver|Salir|doLogout|setModoSoloLectura|exportarPack/i.test(t.getAttribute('onclick')||t.id||'');
  if(!ok && !t.closest('#navCliente') && !t.closest('#navDespacho') && !t.closest('header')){
    e.preventDefault(); e.stopPropagation();
    toast('Modo solo lectura: no se permiten cambios', true);
  }
}, true);

/* ========== D13 · Export/Import JSON completo ========== */
window.exportarJSONCliente = function(){
  if(!activeCli) return;
  var data = { v:9.7, cliente: activeCli, ts: new Date().toISOString() };
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download = 'cliente_'+(activeCli.ident||'x')+'.json';
  a.click();
};
window.importarJSONCliente = function(file){
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    try{
      var data = JSON.parse(reader.result);
      var cli = data.cliente || data;
      if(!cli || !cli.contData){ toast('JSON inválido', true); return; }
      if(!confirm('¿Importar/reemplazar datos de '+(cli.nombre||'cliente')+'?')) return;
      if(activeCli && String(activeCli.ident)===String(cli.ident)){
        activeCli.contData = cli.contData;
        Object.keys(cli).forEach(function(k){ if(k!=='contData') activeCli[k]=cli[k]; });
      }
      sv();
      toast('Cliente importado');
      bit('Importó JSON cliente', cli.nombre||'');
    }catch(e){ toast('Error leyendo JSON', true); }
  };
  reader.readAsText(file);
};

/* ========== D14 · Índice de integridad ========== */
window.evaluarIntegridad = function(){
  var issues = [];
  if(!activeCli){
    // despacho-wide
    try{
      var raw = localStorage.getItem(typeof SK!=='undefined'?SK:'javtefa_erp');
      var parsed = raw ? JSON.parse(raw) : {};
      (parsed.clientes||[]).forEach(function(c){
        var sub = window._integridadDeCliente(c);
        sub.forEach(function(i){ issues.push(Object.assign({ cliente: c.nombre }, i)); });
      });
    }catch(e){}
    return issues;
  }
  return window._integridadDeCliente(activeCli);
};
window._integridadDeCliente = function(cli){
  var issues = [];
  if(!cli || !cli.contData) return issues;
  var d = cli.contData;
  (d.productos||[]).forEach(function(p){
    if((+p.stock||0) < -0.001) issues.push({ nivel:'danger', area:'inventario', msg: 'Stock negativo: '+(p.nom||p.cod) });
    if(!p.tipoInv) issues.push({ nivel:'info', area:'inventario', msg: 'Sin tipoInv: '+(p.nom||p.cod) });
  });
  (d.asientos||d.diario||[]).forEach(function(a){
    var debe = 0, haber = 0;
    (a.lineas||a.detalle||[]).forEach(function(l){ debe += +l.debe||0; haber += +l.haber||0; });
    if(a.debe!=null) debe = +a.debe; if(a.haber!=null) haber = +a.haber;
    if(Math.abs(debe-haber) > 0.02 && (debe||haber)) issues.push({ nivel:'danger', area:'contabilidad', msg: 'Asiento descuadrado: '+(a.glosa||a.ref||a.id||'') });
  });
  (d.fichasCosto||[]).forEach(function(f){
    var cvu = (typeof desgloseFicha==='function') ? (desgloseFicha(f).cvu||0) : (+f.costoUnit||0);
    var pt = (d.productos||[]).find(function(p){ return String(p.id)===String(f.ptId); });
    var precio = pt ? (+pt.precio||+pt.pvp||0) : 0;
    if(cvu>0 && precio>0 && cvu>=precio*0.95) issues.push({ nivel:'warn', area:'costos', msg: 'CVU≈precio en ficha '+(f.nombre||'') });
  });
  return issues;
};

window.rIntegridadDespacho = function(){
  window.ensureSeccionDespacho('sec-integridad', 'Integridad ERP', function(root){
    var issues = window.evaluarIntegridad();
    root.innerHTML =
      '<div class="panel"><div class="flex justify-between mb-2"><b>Hallazgos: '+issues.length+'</b>'+
      '<button class="btn btn-o btn-sm" onclick="rIntegridadDespacho()"><i class="fas fa-sync"></i></button></div>'+
      (issues.length ? '<table class="tbl text-xs"><thead><tr><th>Nivel</th><th>Área</th><th>Cliente</th><th>Detalle</th></tr></thead><tbody>'+
        issues.map(function(i){
          return '<tr><td><span class="badge '+(i.nivel==='danger'?'b-e':(i.nivel==='warn'?'b-w':'b-i'))+'">'+i.nivel+'</span></td>'+
            '<td>'+esc(i.area)+'</td><td>'+esc(i.cliente|| (activeCli&&activeCli.nombre)||'—')+'</td><td>'+esc(i.msg)+'</td></tr>';
        }).join('')+'</tbody></table>' : '<p class="text-sm text-emerald-700">Sin hallazgos de integridad</p>')+
      '<div class="mt-3 flex flex-wrap gap-2">'+
      '<button class="btn btn-n btn-sm" onclick="exportarPackCliente()"><i class="fas fa-file-archive"></i> Pack cliente activo</button>'+
      '<button class="btn btn-o btn-sm" onclick="exportarJSONCliente()"><i class="fas fa-download"></i> JSON cliente</button>'+
      '<label class="btn btn-o btn-sm cursor-pointer"><i class="fas fa-upload"></i> Importar JSON<input type="file" accept="application/json" class="hidden" onchange="importarJSONCliente(this.files[0])"></label>'+
      '<button class="btn btn-o btn-sm" onclick="setModoSoloLectura(!window.modoSoloLectura)"><i class="fas fa-eye"></i> Solo lectura</button>'+
      '<button class="btn btn-o btn-sm" onclick="smokeTestERP()"><i class="fas fa-vial"></i> Prueba de humo</button></div></div>';
  });
};

/* ========== D15 · Smoke test ========== */
window.smokeTestERP = function(){
  var tests = [];
  function ok(n, pass, detail){ tests.push({ n:n, pass:!!pass, detail: detail||'' }); }
  ok('localStorage', (function(){ try{ localStorage.setItem('_t','1'); localStorage.removeItem('_t'); return true; }catch(e){ return false; } })());
  ok('activeCli opcional', true, activeCli ? activeCli.nombre : 'sin cliente');
  ok('rInventario', typeof window.rInventario==='function');
  ok('analizarPuntoEquilibrio', typeof window.analizarPuntoEquilibrio==='function');
  ok('abrirModalDesgloseCompra', typeof window.abrirModalDesgloseCompra==='function');
  ok('conciliarSRI', typeof window.conciliarSRI==='function');
  ok('periodoCerrado', typeof window.periodoCerrado==='function');
  ok('Chart.js', !!window.Chart);
  ok('jsPDF', !!(window.jspdf||window.jsPDF));
  var failed = tests.filter(function(t){ return !t.pass; });
  console.table(tests);
  toast(failed.length ? ('Smoke test: '+failed.length+' fallos') : ('Smoke test OK · '+tests.length+' checks'));
  return tests;
};

/* ========== UI helpers secciones despacho ========== */
window.ensureSeccionDespacho = function(secId, titulo, renderer){
  var main = $('mainDespacho') || document.querySelector('#app main') || $('app');
  var sec = $(secId);
  if(!sec){
    sec = document.createElement('section');
    sec.id = secId;
    sec.className = 'sec content-wrap';
    sec.innerHTML = '<h2 class="page-title text-xl text-navy-900 mb-1">'+esc(titulo)+'</h2><div class="sec-body"></div>';
    // Prefer insert into visible content area
    var host = document.getElementById('mainContent') || document.querySelector('#app .flex-1') || main;
    if(host) host.appendChild(sec);
  }
  document.querySelectorAll('#app .sec').forEach(function(s){ s.classList.remove('on'); });
  sec.classList.add('on');
  var body = sec.querySelector('.sec-body') || sec;
  if(typeof renderer==='function') renderer(body);
};

var _navFirm = window.navFirm;
window.navFirm = function(e, s){
  var r = typeof _navFirm==='function' ? _navFirm.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='integridad') window.rIntegridadDespacho();
      if(s==='comparativo') window.rComparativoClientes();
    }catch(err){}
  }, 50);
  return r;
};

/* ========== Panel en cliente: cumplimiento + conteo ========== */
var _navCli = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navCli==='function' ? _navCli.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='cInv'){
        if(typeof rInventario==='function') rInventario();
        /* Toma física v10.2: panel nuevo (no el conteo antiguo) */
        try{
          var sec = $('sec-cInv');
          if(sec && !$('tfPanelV102')){
            var box = document.createElement('div');
            box.id = 'tfPanelV102';
            box.className = 'panel mt-3';
            box.innerHTML = '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-clipboard-check text-gold-500"></i> Toma física con reconteo</h3><div id="tfRoot"></div>';
            sec.appendChild(box);
          }
          if(typeof window.tfRender==='function') window.tfRender();
        }catch(e){console.warn(e)}
      }
      if(s==='cResumen' || s==='cDashCli' || s==='cCumple' || s==='cOblig'){
        var sec2 = document.querySelector('#mainCliente .sec.on') || $('sec-cResumen');
        if(sec2 && !$('panelCumpleDatos')){
          var p = document.createElement('div');
          p.id = 'panelCumpleDatos';
          p.className = 'panel mb-3';
          var now = new Date();
          var mes = now.getMonth()+1, anio = now.getFullYear();
          var venc = window.alertasVencimientoProximos(10);
          var gp = window.resumenGastosPersonales(mes, anio);
          p.innerHTML =
            '<div class="flex flex-wrap justify-between gap-2 mb-2"><b class="text-navy-900"><i class="fas fa-scale-balanced text-gold-500"></i> Cumplimiento y datos</b>'+
            '<div class="flex gap-2">'+
            '<button class="btn btn-o btn-sm" onclick="pintarConciliacionSRI(\'conciliacionSRIRoot\')">Conciliar SRI</button>'+
            '<button class="btn btn-o btn-sm" onclick="exportarAnexoGastosPersonales()">Anexo personales</button>'+
            '<button class="btn btn-n btn-sm" onclick="exportarPackCliente()">Pack cliente</button></div></div>'+
            '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 text-xs">'+
            '<div class="p-2 border rounded"><p class="text-slate-500">9º dígito RUC</p><b>'+(window.novenoDigitoRUC(activeCli&&activeCli.ident))+'</b></div>'+
            '<div class="p-2 border rounded"><p class="text-slate-500">Gastos personales mes</p><b>'+fM(gp.total)+'</b></div>'+
            '<div class="p-2 border rounded"><p class="text-slate-500">Vencimientos ≤10 días</p><b>'+venc.length+'</b></div>'+
            '<div class="p-2 border rounded"><p class="text-slate-500">Periodo actual cerrado</p><b>'+(periodoCerrado(anio,mes)?'Sí':'No')+'</b></div></div>'+
            (venc.length? '<div class="text-xs text-amber-800 mb-2">'+venc.map(function(v){ return '• '+esc(v.obl)+' vence '+v.vence+' ('+v.dias+'d)'; }).join('<br>')+'</div>':'')+
            '<div class="flex flex-wrap gap-2 mb-2 items-end">'+
            '<div><label class="lbl">Mes</label><input id="concMes" type="number" min="1" max="12" class="inp" style="width:70px" value="'+mes+'"></div>'+
            '<div><label class="lbl">Año</label><input id="concAnio" type="number" class="inp" style="width:90px" value="'+anio+'"></div></div>'+
            '<div id="conciliacionSRIRoot"></div>';
          sec2.insertBefore(p, sec2.firstChild);
          window.pintarConciliacionSRI('conciliacionSRIRoot');
        }
      }
      if(s==='cProduccion'){
        var root = $('prodCostRoot')||$('sec-cProduccion');
        if(root && !$('panelCorteCosteo')){
          var box = document.createElement('div');
          box.id = 'panelCorteCosteo';
          box.className = 'panel mb-3';
          box.innerHTML = '<b class="text-sm">Corte teórico y costeo</b>'+
            '<p class="text-[11px] text-slate-500 mb-2">Simule consumo con merma antes de ejecutar. Compare costo estándar vs real en órdenes terminadas.</p>'+
            '<div class="flex flex-wrap gap-2 items-end">'+
            '<div><label class="lbl">Ficha id / select PE</label><input id="corteFichaId" class="inp" placeholder="id ficha" style="width:120px"></div>'+
            '<div><label class="lbl">Cantidad</label><input id="corteCant" type="number" class="inp" value="10" style="width:90px"></div>'+
            '<button class="btn btn-n btn-sm" onclick="uiSimularCorte()">Simular corte</button></div>'+
            '<div id="corteResult" class="text-xs mt-2"></div>';
          root.appendChild(box);
        }
      }
    }catch(err){ console.warn(err); }
  }, 120);
  return r;
};

window.uiSimularCorte = function(){
  var fid = ($('corteFichaId')||{}).value || (window._lastPEFichaId||'');
  var cant = +(($('corteCant')||{}).value||0);
  var sim = window.simularOrdenCorte(fid, cant);
  var box = $('corteResult');
  if(!box) return;
  if(!sim){ box.innerHTML = '<span class="text-red-600">Ficha no encontrada</span>'; return; }
  box.innerHTML = '<p class="'+(sim.ok?'text-emerald-700':'text-red-600')+'">'+(sim.ok?'Stock suficiente':'Falta material')+'</p>'+
    '<table class="tbl text-xs"><thead><tr><th>Insumo</th><th>Teórico</th><th>+Merma</th><th>Disponible</th><th>OK</th></tr></thead><tbody>'+
    sim.lineas.map(function(l){
      return '<tr><td>'+esc(l.nom)+'</td><td>'+l.teorico+'</td><td>'+l.conMerma+'</td><td>'+l.disponible+'</td><td>'+(l.ok?'✓':'✗')+'</td></tr>';
    }).join('')+'</tbody></table>';
};

// Smoke test solo manual (botón en Integridad) — no ejecutar en login
// setTimeout(function(){ try{ window.smokeTestERP(); }catch(e){} }, 1500);

console.log('JAVTEFA ERP v10.2 · Cumplimiento · Inventario/Prod · Multi-cliente · Técnica');
})();
