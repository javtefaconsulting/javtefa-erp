/* js/modulos-26-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 21199-21574 ==== */
/* ===== JAVTEFA ERP v9.0 · PROVEEDORES NEGOCIO + INSUMOS / MP SEPARADOS ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };

/** Clasificación segura de compra */
function clCompra(g){
  if(typeof clasifDe === 'function') return clasifDe(g);
  if(typeof clOf === 'function') return clOf(g);
  if(g.gastoPersonal || g.clasificacion === 'PERSONAL') return 'PERSONAL';
  if(g.clasificacion === 'REVISAR') return 'REVISAR';
  return g.clasificacion || 'NEGOCIO';
}

/** Override reforzado: solo proveedores de compras NEGOCIO */
window.fillProdProvSel = function(){
  var s = $('prProvId');
  if(!s || !activeCli) return;
  var cur = s.value;
  var d = activeCli.contData;
  var map = {};
  (d.compras || []).forEach(function(g){
    if(clCompra(g) !== 'NEGOCIO') return;
    var ident = String(g.provIdent || g.ruc || '').replace(/\D/g, '');
    var nom = String(g.prov || g.proveedor || '').trim();
    if(!nom && !ident) return;
    var key = ident || nom.toUpperCase();
    if(!map[key]) map[key] = { id: 'c-' + key, nombre: nom || ident, ident: ident };
  });
  (d.proveedores || []).forEach(function(p){
    var ident = String(p.ident || p.ruc || '').replace(/\D/g, '');
    var key = ident || String(p.nombre || '').toUpperCase();
    var tiene = (d.compras || []).some(function(g){
      if(clCompra(g) !== 'NEGOCIO') return false;
      var gi = String(g.provIdent || '').replace(/\D/g, '');
      return (ident && gi === ident) || (p.id && String(g.provId) === String(p.id)) ||
        (String(g.prov || '').toUpperCase() === String(p.nombre || '').toUpperCase());
    });
    if(tiene) map[key] = { id: p.id, nombre: p.nombre, ident: ident || p.ident || '' };
  });
  var list = Object.values(map).sort(function(a, b){ return String(a.nombre).localeCompare(String(b.nombre), 'es'); });
  s.innerHTML = '<option value="">— Sin proveedor (solo negocio) —</option>' + list.map(function(p){
    return '<option value="' + p.id + '">' + (p.nombre || '') + (p.ident ? ' (' + p.ident + ')' : '') + '</option>';
  }).join('');
  if(cur) s.value = cur;
  var parent = s.parentElement;
  if(parent){
    var h = parent.querySelector('[data-hint-prov]');
    if(!h){ h = document.createElement('p'); h.setAttribute('data-hint-prov', '1'); h.className = 'text-[10px] text-emerald-700 mt-0.5'; parent.appendChild(h); }
    h.innerHTML = '<i class="fas fa-filter"></i> Solo proveedores de compras <b>clasificadas como Negocio</b> (' + list.length + '). Gasto personal excluido.';
  }
};

/* ========== TIPOS DE ÍTEM: INSUMO / MP vs VENTA ========== */
window.TIPO_ITEM_OPTS = [
  { v: 'MERCADERIA', n: 'Mercadería (compra-venta)' },
  { v: 'MATERIA_PRIMA', n: 'Materia prima / Insumo (no se vende directo)' },
  { v: 'PRODUCTO_TERMINADO', n: 'Producto terminado (producción)' },
  { v: 'SERVICIO', n: 'Servicio (sin stock)' }
];

window.inyectarTipoItemProducto = function(){
  if($('prTipoInv')) return;
  var cat = $('prCat');
  if(!cat || !cat.parentElement) return;
  var wrap = document.createElement('div');
  wrap.innerHTML =
    '<label class="lbl">Tipo de ítem *</label>' +
    '<select id="prTipoInv" class="inp" onchange="onTipoInvChange()">' +
    window.TIPO_ITEM_OPTS.map(function(o){ return '<option value="'+o.v+'">'+o.n+'</option>'; }).join('') +
    '</select>' +
    '<p class="text-[10px] text-slate-500 mt-0.5" id="prTipoInvHint">Define si afecta inventario de venta o solo insumos de producción.</p>';
  // Insert before category or after
  cat.parentElement.parentElement.insertBefore(wrap, cat.parentElement);
};

window.onTipoInvChange = function(){
  var t = ($('prTipoInv') || {}).value || 'MERCADERIA';
  var hint = $('prTipoInvHint');
  if(!hint) return;
  if(t === 'MATERIA_PRIMA'){
    hint.innerHTML = '<b class="text-amber-700">Insumo / MP:</b> no cuenta como inventario de venta. Se consume al transformar a producto terminado o se puede vender el sobrante.';
    if($('prCat') && !$('prCat').value) $('prCat').value = 'Insumos';
  } else if(t === 'PRODUCTO_TERMINADO'){
    hint.innerHTML = '<b class="text-emerald-700">Producto terminado:</b> resultado de producción. Sí forma parte del inventario vendible y del costo de ventas.';
  } else if(t === 'SERVICIO'){
    hint.innerHTML = 'Servicio: no mueve stock.';
  } else {
    hint.innerHTML = 'Mercadería: entra por compra negocio y sale por venta.';
  }
};

/* Al guardar producto, persistir tipoInv */
var _svProd = window.svProducto;
window.svProducto = function(){
  var r = typeof _svProd === 'function' ? _svProd.apply(this, arguments) : undefined;
  try{
    var editId = ($('prEditId') || {}).value;
    var t = ($('prTipoInv') || {}).value || 'MERCADERIA';
    if(activeCli && editId){
      var p = (activeCli.contData.productos || []).find(function(x){ return String(x.id) === String(editId); });
      if(p){ p.tipoInv = t; if(typeof sv === 'function') sv(); }
    } else if(activeCli){
      // último producto por código
      var cod = ($('prCod') || {}).value;
      var p2 = (activeCli.contData.productos || []).find(function(x){ return x.cod === cod; });
      if(p2){ p2.tipoInv = t; if(typeof sv === 'function') sv(); }
    }
  }catch(e){}
  return r;
};

var _editProd = window.editProd;
window.editProd = function(id){
  var r = typeof _editProd === 'function' ? _editProd.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.inyectarTipoItemProducto();
      var p = (activeCli.contData.productos || []).find(function(x){ return String(x.id) === String(id); });
      if(p && $('prTipoInv')){
        $('prTipoInv').value = p.tipoInv || (p.cat === 'Insumos' ? 'MATERIA_PRIMA' : 'MERCADERIA');
        window.onTipoInvChange();
      }
      window.fillProdProvSel();
    }catch(e){}
  }, 50);
  return r;
};

var _resetProd = window.resetProdForm;
window.resetProdForm = function(){
  var r = typeof _resetProd === 'function' ? _resetProd.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.inyectarTipoItemProducto();
      if($('prTipoInv')){ $('prTipoInv').value = 'MERCADERIA'; window.onTipoInvChange(); }
      window.fillProdProvSel();
    }catch(e){}
  }, 30);
  return r;
};

/* ========== KPIs: separar valor insumos vs inventario vendible ========== */
window.resumenInventarioSeparado = function(){
  if(!activeCli) return { vendible: 0, insumos: 0, pt: 0, nVend: 0, nIns: 0, nPt: 0 };
  var vendible = 0, insumos = 0, pt = 0, nVend = 0, nIns = 0, nPt = 0;
  (activeCli.contData.productos || []).forEach(function(p){
    if((p.estado || 'ACTIVO') === 'INACTIVO') return;
    var val = r2((+p.stock || 0) * (+p.costo || 0));
    var t = p.tipoInv || (String(p.cat || p.categoria || '') === 'Insumos' ? 'MATERIA_PRIMA' : 'MERCADERIA');
    if(t === 'MATERIA_PRIMA' || t === 'INSUMO'){ insumos += val; nIns++; }
    else if(t === 'PRODUCTO_TERMINADO'){ pt += val; vendible += val; nPt++; }
    else if(t === 'SERVICIO'){ /* skip */ }
    else { vendible += val; nVend++; }
  });
  return { vendible: r2(vendible), insumos: r2(insumos), pt: r2(pt), nVend: nVend, nIns: nIns, nPt: nPt };
};

window.pintarKpisInventarioSeparado = function(){
  var sec = $('sec-cProd');
  if(!sec || !activeCli) return;
  var r = window.resumenInventarioSeparado();
  var box = $('kpiInvSeparado');
  if(!box){
    box = document.createElement('div');
    box.id = 'kpiInvSeparado';
    box.className = 'grid grid-cols-2 md:grid-cols-4 gap-3 mb-3';
    var cards = sec.querySelector('.grid');
    if(cards && cards.parentElement) cards.parentElement.insertBefore(box, cards.nextSibling);
    else sec.insertBefore(box, sec.children[1]);
  }
  box.innerHTML =
    '<div class="panel p-3 border-l-4 border-l-emerald-600"><p class="text-[10px] text-slate-500 uppercase">Inventario vendible</p><p class="text-lg font-bold text-emerald-800">$' + r.vendible.toFixed(2) + '</p><p class="text-[10px] text-slate-500">' + r.nVend + ' mercadería + ' + r.nPt + ' PT</p></div>' +
    '<div class="panel p-3 border-l-4 border-l-amber-500"><p class="text-[10px] text-slate-500 uppercase">Insumos / Materia prima</p><p class="text-lg font-bold text-amber-800">$' + r.insumos.toFixed(2) + '</p><p class="text-[10px] text-slate-500">' + r.nIns + ' ítems · no es stock de venta</p></div>' +
    '<div class="panel p-3 border-l-4 border-l-navy-700"><p class="text-[10px] text-slate-500 uppercase">Producto terminado</p><p class="text-lg font-bold text-navy-800">$' + r.pt.toFixed(2) + '</p><p class="text-[10px] text-slate-500">Resultado de producción</p></div>' +
    '<div class="panel p-3 border-l-4 border-l-slate-400"><p class="text-[10px] text-slate-500 uppercase">Total control</p><p class="text-lg font-bold">$' + (r.vendible + r.insumos).toFixed(2) + '</p><p class="text-[10px] text-slate-500">Vendible + insumos</p></div>';
};

/* ========== PRODUCCIÓN: consumo MP + sobrante vendible ========== */
/**
 * Caso: 20 rollos tela $10.000
 * - Consume 15 → produce N prendas (PT)
 * - 5 rollos pueden quedar como MP o venderse como mercadería
 */
window.producirDesdeMP = function(){
  if(!activeCli) return;
  var mpId = ($('trMP') || {}).value;
  var cantMP = +(($('trCantMP') || {}).value || 0);
  var cantPT = +(($('trCantPT') || {}).value || 0);
  var ptNom = ($('trPTNom') || {}).value || 'Producto terminado';
  var ptCod = ($('trPTCod') || {}).value || '';
  var talla = ($('trTalla') || {}).value || '';
  var color = ($('trColor') || {}).value || '';
  var venderSobrante = ($('trVenderSobrante') || {}).checked;
  var cantSobrante = +(($('trCantSobrante') || {}).value || 0);

  if(!mpId || cantMP <= 0){ toast('Indique materia prima y cantidad a consumir', true); return; }
  if(cantPT <= 0){ toast('Indique cantidad de producto terminado a producir', true); return; }

  var d = activeCli.contData;
  var mp = (d.productos || []).find(function(x){ return String(x.id) === String(mpId); });
  if(!mp){ toast('Materia prima no encontrada', true); return; }
  if((+mp.stock || 0) < cantMP + (venderSobrante ? cantSobrante : 0)){
    toast('Stock MP insuficiente. Disponible: ' + mp.stock, true); return;
  }

  // Costo unitario MP
  var costoMP = +mp.costo || 0;
  var costoConsumido = r2(costoMP * cantMP);
  var costoUnitPT = r2(costoConsumido / cantPT);

  // Baja MP por consumo producción
  var antes = +mp.stock;
  mp.stock = r2(antes - cantMP);
  mp.tipoInv = 'MATERIA_PRIMA';
  mp.movimientos = mp.movimientos || [];
  mp.movimientos.push({
    fecha: new Date().toISOString().slice(0, 10),
    tipo: 'consumo_produccion',
    antes: antes, despues: mp.stock, cant: cantMP,
    motivo: 'Producción → ' + ptNom, costo: costoConsumido
  });

  // Alta PT
  var cod = ptCod || ('PT-' + Date.now().toString().slice(-6));
  var nom = ptNom;
  if(talla) nom += ' Talla ' + talla;
  if(color) nom += ' ' + color;
  var pt = (d.productos || []).find(function(x){ return x.cod === cod; });
  if(!pt){
    pt = {
      id: (typeof nId === 'function' ? nId(d.productos) : Date.now()),
      cod: cod, nom: nom, tipoInv: 'PRODUCTO_TERMINADO', cat: 'Producto terminado',
      stock: 0, min: 0, costo: costoUnitPT, pvp: r2(costoUnitPT * 1.4), precio: r2(costoUnitPT * 1.4),
      iva: 15, estado: 'ACTIVO', talla: talla, color: color, unidad: 'UNIDAD', movimientos: []
    };
    d.productos.push(pt);
  }
  var a2 = +pt.stock;
  pt.stock = r2(a2 + cantPT);
  pt.costo = costoUnitPT;
  pt.tipoInv = 'PRODUCTO_TERMINADO';
  pt.movimientos.push({
    fecha: new Date().toISOString().slice(0, 10),
    tipo: 'entrada_produccion',
    antes: a2, despues: pt.stock, cant: cantPT,
    motivo: 'Desde MP ' + mp.cod + ' · costo unit. $' + costoUnitPT, costo: costoConsumido
  });

  // Asiento contable simplificado: Inventario PT / Inventario MP (o Costo producción)
  try{
    if(typeof postAsiento === 'function'){
      postAsiento(
        new Date().toISOString().slice(0, 10),
        'Producción ' + cantPT + ' ' + pt.nom + ' desde ' + mp.cod,
        [
          { cuenta: 'Inventario', debe: costoConsumido, haber: 0 },
          { cuenta: 'Inventario', debe: 0, haber: costoConsumido }
        ],
        'prod-' + pt.id + '-' + Date.now()
      );
    }
  }catch(e){}

  // Sobrante: opcional reclasificar a mercadería vendible (mismos rollos restantes)
  if(venderSobrante && cantSobrante > 0){
    // Los rollos sobrantes siguen siendo el mismo ítem MP pero se pueden vender:
    // marcamos flag permiteVentaSobrante
    mp.permiteVentaSobrante = true;
    mp.notas = (mp.notas || '') + ' | Sobrante habilitado para venta (' + cantSobrante + ' u.)';
    // No movemos stock extra: el sobrante ya quedó en mp.stock tras el consumo
  }

  if(typeof bitAudit === 'function') bitAudit('Producción', cantMP + ' ' + mp.cod + ' → ' + cantPT + ' ' + pt.cod + ' · costo $' + costoConsumido);
  if(typeof sv === 'function') sv();
  if(typeof rProductos === 'function') rProductos();
  if(typeof rInventario === 'function') rInventario();
  window.pintarKpisInventarioSeparado();
  window.inyectarUIProduccion();
  toast('Producción OK: ' + cantPT + ' ' + pt.nom + ' · costo unit. $' + costoUnitPT.toFixed(2) + ' · ganancia se verá al vender');
};

window.inyectarUIProduccion = function(){
  // Solo en módulo Producción / Costos — NO en Inventario / Stock
  var sec = $('sec-cProd') || $('sec-cCostos') || document.querySelector('[id*="sec-cProd"]');
  if(!sec) {
    // Si el panel quedó en inventario por versiones anteriores, ocultarlo
    var orphan = $('boxTransformInv');
    if(orphan && orphan.closest && orphan.closest('#sec-cInv')) orphan.style.display = 'none';
    return;
  }
  var box = $('boxTransformInv');
  if(!box){
    box = document.createElement('div');
    box.id = 'boxTransformInv';
    box.className = 'panel mb-3 border-l-4 border-l-gold-500';
    var first = sec.querySelector('.panel');
    if(first) sec.insertBefore(box, first);
    else sec.appendChild(box);
  } else {
    // Mover a producción si estaba en inventario
    if(box.parentNode !== sec){
      try{ sec.insertBefore(box, sec.querySelector('.panel') || null); }catch(e){ sec.appendChild(box); }
    }
    box.style.display = '';
  }
  var mps = ((activeCli && activeCli.contData.productos) || []).filter(function(p){
    var t = p.tipoInv || (p.cat === 'Insumos' ? 'MATERIA_PRIMA' : '');
    return (t === 'MATERIA_PRIMA' || t === 'INSUMO' || /materia|tela|insumo|rollo/i.test(p.nom || '')) && (+p.stock || 0) > 0;
  });
  var opts = mps.map(function(p){
    return '<option value="'+p.id+'">'+p.cod+' — '+p.nom+' (stock '+p.stock+' · costo $'+(+p.costo||0).toFixed(2)+')</option>';
  }).join('') || '<option value="">Sin materia prima con stock</option>';

  box.innerHTML =
    '<h3 class="font-semibold text-navy-800 text-sm mb-1"><i class="fas fa-industry text-gold-500"></i> Producción: materia prima → producto terminado</h3>' +
    '<p class="text-[11px] text-slate-600 mb-2">Ejemplo: 20 rollos de tela ($10.000). Consume 15 → confecciona prendas. Los 5 restantes quedan como insumo (o se habilitan para venta). La <b>ganancia</b> se calcula al vender el producto terminado (PVP − costo de producción).</p>' +
    '<div class="grid grid-cols-2 md:grid-cols-3 gap-2">' +
    '<div class="md:col-span-2"><label class="lbl">Materia prima / insumo</label><select id="trMP" class="inp">'+opts+'</select></div>' +
    '<div><label class="lbl">Cant. a consumir (producción)</label><input id="trCantMP" type="number" step="0.01" class="inp" value="1"></div>' +
    '<div><label class="lbl">Nombre producto terminado</label><input id="trPTNom" class="inp" placeholder="Camiseta / Prenda"></div>' +
    '<div><label class="lbl">Código PT</label><input id="trPTCod" class="inp" placeholder="PT-XL-AZUL"></div>' +
    '<div><label class="lbl">Cant. producida</label><input id="trCantPT" type="number" step="1" class="inp" value="1"></div>' +
    '<div><label class="lbl">Talla</label><input id="trTalla" class="inp" placeholder="XL"></div>' +
    '<div><label class="lbl">Color</label><input id="trColor" class="inp" placeholder="Azul"></div>' +
    '</div>' +
    '<div class="mt-2 p-2 bg-slate-50 rounded border border-slate-200 text-xs">' +
    '<label class="flex items-center gap-2"><input type="checkbox" id="trVenderSobrante"> Habilitar sobrante de MP para venta directa (ej. vender rollos de tela no usados)</label>' +
    '<div class="mt-1 max-w-[140px]"><label class="lbl">Cant. sobrante ref.</label><input id="trCantSobrante" type="number" step="0.01" class="inp" value="0"></div>' +
    '</div>' +
    '<button class="btn btn-g btn-sm mt-2" onclick="producirDesdeMP()"><i class="fas fa-cogs"></i> Registrar producción</button>' +
    '<p class="text-[10px] text-slate-500 mt-2"><b>Cómo ve la ganancia:</b> Costo PT = (costo MP consumido) ÷ cantidad producida. Al facturar el PT, utilidad = PVP − costo PT. Los insumos no se mezclan con el valor de inventario de venta.</p>';
};

/* Marcar automáticamente categoría Insumos como MATERIA_PRIMA al listar */
var _rProd = window.rProductos;
window.rProductos = function(){
  try{
    if(activeCli){
      (activeCli.contData.productos || []).forEach(function(p){
        if(!p.tipoInv && (p.cat === 'Insumos' || p.categoria === 'Insumos')) p.tipoInv = 'MATERIA_PRIMA';
      });
    }
  }catch(e){}
  var r = typeof _rProd === 'function' ? _rProd.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.inyectarTipoItemProducto();
      window.fillProdProvSel();
      window.pintarKpisInventarioSeparado();
    }catch(e){}
  }, 80);
  return r;
};

var _nav83 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav83 === 'function' ? _nav83.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cProd' || s === 'cInv'){
        window.inyectarTipoItemProducto();
        window.fillProdProvSel();
        window.pintarKpisInventarioSeparado();
        window.inyectarUIProduccion();
      }
    }catch(err){ console.warn(err); }
  }, 100);
  return r;
};

console.log('JAVTEFA ERP v9.0 · Proveedores solo negocio · Insumos/MP separados · Producción');
})();
