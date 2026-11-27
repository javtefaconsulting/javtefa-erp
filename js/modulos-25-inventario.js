/* js/modulos-25-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 20775-21197 ==== */
/* ===== JAVTEFA ERP v9.0 · OPERATIVO DESPACHO CONTABLE =====
   Enfoque: despacho usa el ERP con clientes (no se vende).
   Objetivos:
   1) Import TXT/XML SRI = valores EXACTOS (cero estimaciones)
   2) Dashboard gráfico 12 meses con datos reales
   3) F104 completo: multas, intereses, casilleros 600+ bloqueados con arrastre
   4) Inventario automático: compra negocio → stock; venta → baja stock
      Clasificación materia prima / producto terminado / mercadería
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };

/* ========== 1. POLÍTICA: CERO ESTIMACIONES EN IMPORTACIÓN ========== */
/** Nunca inventar IVA. Si el archivo no trae IVA, dejar 0 y marcar pendiente. */
window.calcMontosExactos = function(total, sin, iva, b0){
  var out = { base:0, base0:0, iva:0, total:0, estimado:false, fuente:'', pendienteIva:false };
  if(total==null && sin!=null && iva!=null) total = r2(sin + iva + (b0||0));
  if(total==null && sin!=null) total = sin;
  if(total==null) return null;
  out.total = r2(total);
  if(iva != null){
    out.iva = r2(iva);
    if(out.iva > 0){
      out.base = sin != null ? r2(sin) : r2(out.total - out.iva - (b0||0));
      out.base0 = r2(Math.max(0, out.total - out.base - out.iva));
    } else {
      out.base = 0;
      out.base0 = sin != null ? r2(sin) : out.total;
    }
    out.fuente = 'columna exacta del archivo';
  } else if(sin != null){
    var d = r2(out.total - sin);
    if(d > 0.004){ out.base = r2(sin); out.iva = d; out.fuente = 'total − valor sin impuestos (exacto)'; }
    else { out.base0 = out.total; out.fuente = 'solo total/base (IVA 0 en archivo)'; }
  } else {
    // SOLO total: NO estimar. Dejar IVA 0 y marcar pendiente de XML.
    out.base0 = out.total;
    out.iva = 0;
    out.pendienteIva = true;
    out.fuente = 'SOLO TOTAL EN ARCHIVO — complete con XML autorizado (sin estimación)';
  }
  return out;
};

// Sobrescribir calcMontos del importador si existe
var _cm = window.calcMontos;
window.calcMontos = function(total, sin, iva, b0, fecha){
  return window.calcMontosExactos(total, sin, iva, b0);
};

/** Al importar, rechazar guardar con ivaEstimado=true salvo confirmación explícita */
window.forzarExactitudImport = function(){
  if(!activeCli || !activeCli.contData) return 0;
  var n = 0;
  (activeCli.contData.ventas||[]).forEach(function(v){
    if(v.ivaEstimado){
      // No recalcular: dejar marcado para que el contador cargue XML
      v.pendienteIvaExacto = true;
      n++;
    }
  });
  return n;
};

/* ========== 2. DASHBOARD: GRÁFICO 12 MESES ========== */
window.refrescarChartVentas12m = function(){
  if(!activeCli || !window.Chart) return;
  var d = activeCli.contData;
  var ctx = $('chartVentas');
  if(!ctx) return;
  try{
    if(typeof chartVentas !== 'undefined' && chartVentas) chartVentas.destroy();
  }catch(e){}
  var labels = [], ventasM = [], comprasM = [];
  for(var i = 11; i >= 0; i--){
    var dt = new Date();
    dt.setDate(1);
    dt.setMonth(dt.getMonth() - i);
    var ym = dt.getFullYear() + '-' + String(dt.getMonth()+1).padStart(2,'0');
    labels.push(ym.slice(2));
    ventasM.push(r2((d.ventas||[]).filter(function(v){
      return v.estado !== 'ANULADA' && String(v.fecha||'').slice(0,7) === ym;
    }).reduce(function(s,v){ return s + (+v.total||0); }, 0)));
    comprasM.push(r2((d.compras||[]).filter(function(g){
      if(String(g.fecha||'').slice(0,7) !== ym) return false;
      var cl = (typeof clasifDe === 'function') ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
      return cl === 'NEGOCIO';
    }).reduce(function(s,g){ return s + (+g.total||0); }, 0)));
  }
  window.chartVentas = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'Ventas $', data: ventasM, backgroundColor: 'rgba(36,59,83,.82)', borderRadius: 3 },
        { label: 'Compras negocio $', data: comprasM, backgroundColor: 'rgba(201,162,39,.72)', borderRadius: 3 }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: true, position: 'top' } },
      scales: { y: { beginAtZero: true } }
    }
  });
};

var _rCliDash = window.rCliDash;
window.rCliDash = function(){
  var r = typeof _rCliDash === 'function' ? _rCliDash.apply(this, arguments) : undefined;
  setTimeout(function(){ try{ window.refrescarChartVentas12m(); }catch(e){ console.warn(e); } }, 50);
  return r;
};

/* ========== 3. F104: MULTAS, INTERESES, CASILLEROS 600+ BLOQUEADOS ========== */
/**
 * Casilleros de arrastre (saldos del mes anterior) deben ser de SOLO LECTURA
 * y llenarse automáticamente desde el cierre del periodo previo.
 * Multas e intereses: casilleros editables manuales (el SRI los calcula en línea;
 * el contador los copia del portal cuando existan).
 */
window.F104_CASILLEROS_ARRASTRE = [605,606,607,608,609,610,611,612,613,614,615,616,617,618,619];
window.F104_CASILLEROS_MULTA_INTERES = [
  { cod: 890, nom: 'Multas' },
  { cod: 897, nom: 'Intereses' },
  { cod: 898, nom: 'Total multas e intereses' },
  { cod: 902, nom: 'Total a pagar (incl. multas/intereses)' }
];

window.f104AplicarArrastreBloqueado = function(per){
  if(!activeCli || !window.f104Calc) return;
  try{
    var C = window.f104Calc(per);
    // Bloquear inputs de arrastre en el DOM si existen
    window.F104_CASILLEROS_ARRASTRE.forEach(function(cod){
      var el = document.querySelector('[data-f104="'+cod+'"], #f104_'+cod+', input[name="c'+cod+'"]');
      if(el){
        el.readOnly = true;
        el.disabled = false;
        el.classList.add('bg-slate-50');
        el.title = 'Casillero de arrastre: se completa automáticamente desde el periodo anterior. No editable.';
        if(C[cod] != null) el.value = r2(C[cod]);
      }
    });
  }catch(e){ console.warn('arrastre', e); }
};

window.f104InyectarMultasIntereses = function(){
  var box = $('f104Box') || document.querySelector('#sec-cFormSRI .panel') || $('ivaRes');
  if(!box || $('f104MultasBox')) return;
  var per = ($('f104Per')||{}).value || ($('ivaMes')&&$('ivaAnio') ? ($('ivaAnio').value+'-'+String($('ivaMes').value).padStart(2,'0')) : '');
  var d = activeCli && activeCli.contData;
  var M = (d && d.f104M && d.f104M[per]) || {};
  var div = document.createElement('div');
  div.id = 'f104MultasBox';
  div.className = 'mt-4 p-3 rounded-lg border border-amber-200 bg-amber-50';
  div.innerHTML =
    '<h4 class="font-semibold text-sm text-navy-800 mb-2"><i class="fas fa-gavel text-amber-600"></i> Multas e intereses (casilleros SRI)</h4>' +
    '<p class="text-[11px] text-slate-600 mb-2">Si en el portal del SRI aparecen multas o intereses (p. ej. declaración tardía de mayo), cópielos aquí. No se calculan solos: el SRI los determina. Quedan registrados para el total a pagar y para entregas al cliente.</p>' +
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2">' +
    '<div><label class="lbl">890 Multas $</label><input id="f104_890" type="number" step="0.01" class="inp" value="'+(M[890]||0)+'" onchange="f104SetManual(\'890\',this.value)"></div>' +
    '<div><label class="lbl">897 Intereses $</label><input id="f104_897" type="number" step="0.01" class="inp" value="'+(M[897]||0)+'" onchange="f104SetManual(\'897\',this.value)"></div>' +
    '<div><label class="lbl">898 Total multa+interés</label><input id="f104_898" type="number" step="0.01" class="inp bg-slate-50" readonly value="'+r2((+M[890]||0)+(+M[897]||0))+'"></div>' +
    '<div><label class="lbl">Observación</label><input id="f104_multaObs" class="inp" placeholder="Ej. declaración mayo fuera de plazo" value="'+(M.multaObs||'')+'" onchange="f104SetManual(\'multaObs\',this.value)"></div>' +
    '</div>';
  box.appendChild(div);
};

window.f104SetManual = function(k, v){
  if(!activeCli) return;
  var per = ($('f104Per')||{}).value;
  if(!per){
    var m = ($('ivaMes')||{}).value, a = ($('ivaAnio')||{}).value;
    if(m && a) per = a + '-' + String(m).padStart(2,'0');
  }
  if(!per){ toast('Seleccione periodo F104', true); return; }
  var d = activeCli.contData;
  d.f104M = d.f104M || {};
  d.f104M[per] = d.f104M[per] || {};
  if(k === 'multaObs') d.f104M[per].multaObs = v;
  else d.f104M[per][k] = +v || 0;
  d.f104M[per][898] = r2((+d.f104M[per][890]||0) + (+d.f104M[per][897]||0));
  var el = $('f104_898'); if(el) el.value = d.f104M[per][898];
  if(typeof sv === 'function') sv();
  if(typeof bitAudit === 'function') bitAudit('F104 multa/interés', per + ' · ' + k + '=' + v);
};

// Hook al render F104
var _rF104 = window.rF104Full;
window.rF104Full = function(){
  var r = typeof _rF104 === 'function' ? _rF104.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      var per = ($('f104Per')||{}).value;
      if(per) window.f104AplicarArrastreBloqueado(per);
      window.f104InyectarMultasIntereses();
    }catch(e){}
  }, 80);
  return r;
};

var _cargarIva = window.cargarIva;
window.cargarIva = function(){
  var r = typeof _cargarIva === 'function' ? _cargarIva.apply(this, arguments) : undefined;
  setTimeout(function(){ try{ window.f104InyectarMultasIntereses(); }catch(e){} }, 100);
  return r;
};

/* ========== 4. INVENTARIO AUTOMÁTICO ========== */
/**
 * Tipos de ítem:
 * - MERCADERIA: compra-venta directa (comercio)
 * - MATERIA_PRIMA: insumo (tela, etc.) — no se vende directo
 * - PRODUCTO_TERMINADO: resultado de transformación (100 prendas XL azul)
 * - SERVICIO: no afecta stock
 */
window.ensureProductoFromCompra = function(g){
  if(!activeCli || !g) return null;
  var cl = (typeof clasifDe === 'function') ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
  if(cl !== 'NEGOCIO') return null;
  var tipoG = String(g.tipoGasto || '');
  // Solo si es inventario / mercadería / materia prima
  var esInv = /inventario|mercader|materia\s*prima|producto|activo\s*roto|costo\s*de\s*venta/i.test(tipoG)
    || g.afectaInventario === true;
  if(!esInv && !/inventario|mercader/i.test(tipoG)) {
    // Por defecto compras de comercio pueden marcarse
    if(!g.lineas || !g.lineas.length) return null;
  }
  var d = activeCli.contData;
  d.productos = d.productos || [];

  // Si la compra trae líneas (XML), crear/actualizar por cada línea
  var lineas = g.lineas && g.lineas.length ? g.lineas : [{
    descripcion: (g.prov || 'Compra') + ' · ' + (g.num || ''),
    cant: 1,
    precio: r2((+g.base||0) + (+g.base0||0)) || r2(g.total),
    codigo: g.num || ('C'+g.id)
  }];

  var created = [];
  lineas.forEach(function(ln, idx){
    var cod = String(ln.codigo || ln.codPrincipal || ('CMP-'+g.id+'-'+idx)).slice(0, 32);
    var nom = String(ln.descripcion || ln.nombre || 'Ítem compra '+g.num).slice(0, 120);
    var cant = +ln.cant || +ln.cantidad || 1;
    var costo = +ln.precio || +ln.precioUnitario || r2(((+g.base||0)+(+g.base0||0)) / (cant || 1));
    var tipoInv = g.tipoInventario || 'MERCADERIA';
    if(/materia|tela|insumo|mp/i.test(nom + tipoG)) tipoInv = 'MATERIA_PRIMA';
    if(/terminado|prenda|pt\b/i.test(nom + tipoG)) tipoInv = 'PRODUCTO_TERMINADO';

    var p = d.productos.find(function(x){ return x.cod === cod || (x.nom === nom && x.tipoInv === tipoInv); });
    if(!p){
      p = {
        id: (typeof nId === 'function') ? nId(d.productos) : Date.now()+idx,
        cod: cod,
        nom: nom,
        tipoInv: tipoInv,
        stock: 0,
        min: 0,
        costo: costo,
        pvp: r2(costo * 1.3),
        iva: (+g.iva > 0) ? 15 : 0,
        estado: 'ACTIVO',
        movimientos: []
      };
      d.productos.push(p);
    }
    var antes = +p.stock || 0;
    p.stock = r2(antes + cant);
    p.costo = costo; // último costo
    p.movimientos = p.movimientos || [];
    p.movimientos.push({
      fecha: g.fecha,
      tipo: 'entrada_compra',
      antes: antes,
      despues: p.stock,
      cant: cant,
      motivo: 'Compra '+g.num+' · '+g.prov,
      compraId: g.id,
      usuario: (typeof curUser !== 'undefined' ? curUser : 'sistema')
    });
    g.inventarioAplicado = true;
    created.push(p);
  });
  return created;
};

/** Al clasificar compra como NEGOCIO + tipo Inventario → entra stock */
var _setClasif = window.setClasifCompra;
window.setClasifCompra = function(id, val){
  var r = typeof _setClasif === 'function' ? _setClasif.apply(this, arguments) : undefined;
  try{
    var g = (activeCli.contData.compras||[]).find(function(x){ return x.id == id; });
    if(g && val === 'NEGOCIO'){
      var tg = String(g.tipoGasto||'');
      if(/inventario|mercader|materia/i.test(tg) || g.afectaInventario){
        window.ensureProductoFromCompra(g);
        if(typeof sv === 'function') sv();
        if(typeof rInventario === 'function') rInventario();
        if(typeof toast === 'function') toast('Inventario actualizado por compra '+g.num);
      }
    }
  }catch(e){ console.warn(e); }
  return r;
};

var _setTipo = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, val){
  var r = typeof _setTipo === 'function' ? _setTipo.apply(this, arguments) : undefined;
  try{
    var g = (activeCli.contData.compras||[]).find(function(x){ return x.id == id; });
    if(g && /inventario|mercader|materia/i.test(String(val||''))){
      g.afectaInventario = true;
      if((typeof clasifDe === 'function' ? clasifDe(g) : g.clasificacion) === 'NEGOCIO'){
        window.ensureProductoFromCompra(g);
        if(typeof sv === 'function') sv();
        if(typeof toast === 'function') toast('Stock incrementado desde compra');
      }
    }
  }catch(e){}
  return r;
};

/** Transformación: materia prima → producto terminado */
window.transformarInventario = function(mpId, cantMP, ptNom, ptCod, cantPT, talla, color){
  if(!activeCli) return;
  var d = activeCli.contData;
  var mp = (d.productos||[]).find(function(x){ return x.id == mpId; });
  if(!mp){ toast('Materia prima no encontrada', true); return; }
  if((+mp.stock||0) < cantMP){ toast('Stock insuficiente de '+mp.nom, true); return; }
  var antes = +mp.stock;
  mp.stock = r2(antes - cantMP);
  mp.movimientos = mp.movimientos || [];
  mp.movimientos.push({ fecha: new Date().toISOString().slice(0,10), tipo: 'salida_transformacion', antes: antes, despues: mp.stock, cant: cantMP, motivo: 'Transformación a PT' });

  var cod = ptCod || ('PT-'+Date.now().toString().slice(-6));
  var nom = ptNom || ('Producto terminado');
  if(talla) nom += ' Talla '+talla;
  if(color) nom += ' '+color;
  var pt = (d.productos||[]).find(function(x){ return x.cod === cod; });
  if(!pt){
    pt = { id: (typeof nId==='function'?nId(d.productos):Date.now()), cod: cod, nom: nom, tipoInv: 'PRODUCTO_TERMINADO',
      stock: 0, min: 0, costo: r2((+mp.costo||0) * cantMP / (cantPT||1)), pvp: 0, iva: 15, estado: 'ACTIVO',
      talla: talla||'', color: color||'', movimientos: [] };
    d.productos.push(pt);
  }
  var a2 = +pt.stock;
  pt.stock = r2(a2 + (+cantPT||0));
  pt.movimientos.push({ fecha: new Date().toISOString().slice(0,10), tipo: 'entrada_produccion', antes: a2, despues: pt.stock, cant: +cantPT, motivo: 'Desde MP '+mp.cod });
  if(typeof bitAudit === 'function') bitAudit('Transformación inventario', mp.cod+' → '+pt.cod+' x'+cantPT);
  if(typeof sv === 'function') sv();
  if(typeof rInventario === 'function') rInventario();
  if(typeof rProductos === 'function') rProductos();
  toast('Transformación registrada: '+cantPT+' '+pt.nom);
};

/** UI rápida de transformación en inventario */
window.inyectarUITransformacion = function(){
  var sec = $('sec-cInv') || $('sec-cProd');
  if(!sec || $('boxTransformInv')) return;
  var box = document.createElement('div');
  box.id = 'boxTransformInv';
  box.className = 'panel mb-3 border-l-4 border-l-gold-500';
  var opts = ((activeCli && activeCli.contData.productos) || [])
    .filter(function(p){ return (p.tipoInv === 'MATERIA_PRIMA' || /materia|tela|insumo/i.test(p.nom||'')) && p.stock > 0; })
    .map(function(p){ return '<option value="'+p.id+'">'+p.cod+' — '+p.nom+' (stock '+p.stock+')</option>'; }).join('');
  box.innerHTML =
    '<h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-industry text-gold-500"></i> Transformación: materia prima → producto terminado</h3>' +
    '<p class="text-[11px] text-slate-500 mb-2">Ejemplo: tela (MP) → 100 prendas talla XL color azul (PT). Baja stock de MP y sube stock de PT automáticamente.</p>' +
    '<div class="grid grid-cols-2 md:grid-cols-3 gap-2">' +
    '<div class="md:col-span-2"><label class="lbl">Materia prima</label><select id="trMP" class="inp">'+(opts||'<option value="">Sin MP con stock</option>')+'</select></div>' +
    '<div><label class="lbl">Cant. MP a consumir</label><input id="trCantMP" type="number" step="0.01" class="inp" value="1"></div>' +
    '<div><label class="lbl">Nombre producto terminado</label><input id="trPTNom" class="inp" placeholder="Camiseta"></div>' +
    '<div><label class="lbl">Código PT</label><input id="trPTCod" class="inp" placeholder="PT-XL-AZUL"></div>' +
    '<div><label class="lbl">Cant. PT producida</label><input id="trCantPT" type="number" step="1" class="inp" value="1"></div>' +
    '<div><label class="lbl">Talla</label><input id="trTalla" class="inp" placeholder="XL"></div>' +
    '<div><label class="lbl">Color</label><input id="trColor" class="inp" placeholder="Azul"></div>' +
    '</div>' +
    '<button class="btn btn-g btn-sm mt-2" onclick="transformarInventario($(\'trMP\').value,+$(\'trCantMP\').value,$(\'trPTNom\').value,$(\'trPTCod\').value,+$(\'trCantPT\').value,$(\'trTalla\').value,$(\'trColor\').value)"><i class="fas fa-cogs"></i> Registrar transformación</button>';
  var firstPanel = sec.querySelector('.panel');
  if(firstPanel) sec.insertBefore(box, firstPanel);
  else sec.appendChild(box);
};

/* Botón en compras: “Aplicar a inventario” */
window.aplicarCompraAInventario = function(id){
  var g = (activeCli.contData.compras||[]).find(function(x){ return x.id == id; });
  if(!g) return;
  g.afectaInventario = true;
  g.tipoGasto = g.tipoGasto && /inventario/i.test(g.tipoGasto) ? g.tipoGasto : 'Inventario / Mercadería';
  if((typeof clasifDe === 'function' ? clasifDe(g) : g.clasificacion) !== 'NEGOCIO'){
    g.clasificacion = 'NEGOCIO';
    g.gastoPersonal = false;
  }
  var list = window.ensureProductoFromCompra(g);
  if(typeof contabilizarCompra === 'function') try{ contabilizarCompra(g); }catch(e){}
  if(typeof sv === 'function') sv();
  if(typeof rCompras === 'function') rCompras();
  toast(list && list.length ? ('Inventario: +'+list.length+' ítem(s)') : 'Sin líneas para inventario');
};

/* ========== HOOKS NAVEGACIÓN ========== */
var _nav82 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav82 === 'function' ? _nav82.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cDash') window.refrescarChartVentas12m();
      if(s === 'cInv' || s === 'cProd') window.inyectarUITransformacion();
      if(s === 'cFormSRI' || s === 'cIva'){
        window.f104InyectarMultasIntereses();
        var per = ($('f104Per')||{}).value;
        if(per) window.f104AplicarArrastreBloqueado(per);
      }
    }catch(err){ console.warn(err); }
  }, 120);
  return r;
};

console.log('JAVTEFA ERP v9.0 · Operativo despacho: exactitud import · chart 12m · F104 multas · inventario MP/PT');
})();
