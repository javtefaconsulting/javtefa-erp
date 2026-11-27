/* js/modulos-36-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 25128-25484 ==== */
/* ===== v9.4 · Modal desglose MP/Insumos + Márgenes contribución/bruto ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

/* ---------- Modal desglose inventario (reemplaza prompt) ---------- */
window.abrirModalDesgloseCompra = function(g, tipo, onOk){
  if(!g) return;
  var totalBase = r2((+g.base||0)+(+g.base0||0));
  if(totalBase <= 0) totalBase = r2(+g.total||0);
  var lineasPrev = (g.desgloseInv && g.desgloseInv.length) ? g.desgloseInv.slice() : [];
  if(!lineasPrev.length && g.lineas && g.lineas.length){
    lineasPrev = g.lineas.map(function(ln){
      return {
        nombre: ln.descripcion || ln.nombre || g.prov || 'Ítem',
        cant: +ln.cant || +ln.cantidad || 1,
        unidad: ln.unidad || 'UNIDAD',
        costoUnit: +ln.precio || +ln.precioUnitario || 0
      };
    });
  }
  if(!lineasPrev.length){
    lineasPrev = [{ nombre: (g.prov||'Compra')+' · '+(g.num||''), cant: +g.cantInventario || 1, unidad: g.unidadInv || 'm', costoUnit: 0 }];
  }

  var old = document.getElementById('modalDesgloseInv');
  if(old) old.remove();

  var html =
    '<div class="modal-bg" id="modalDesgloseInv">'+
    '<div class="modal-box" style="max-width:820px">'+
    '<div class="flex justify-between items-start gap-2 mb-3">'+
    '<div><h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-layer-group text-gold-500"></i> Desglose de inventario</h3>'+
    '<p class="text-xs text-slate-500 mt-1">Clasifique la compra en ítems reales (metros, rollos, botones…). El costo unitario = importe del ítem ÷ cantidad.</p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalDesgloseInv\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-xs">'+
    '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Proveedor</p><b>'+esc(g.prov||'—')+'</b></div>'+
    '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Comprobante</p><b>'+esc(g.num||'—')+'</b></div>'+
    '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Tipo inventario</p><b id="mdiTipo">'+esc(tipo)+'</b></div>'+
    '<div class="p-2 bg-slate-50 border rounded"><p class="text-slate-500">Base factura $</p><b id="mdiBase">'+totalBase.toFixed(2)+'</b></div></div>'+
    '<div class="mb-2"><label class="lbl">Tipo de ítem</label><select id="mdiTipoSel" class="inp" style="max-width:280px">'+
    '<option value="MATERIA_PRIMA"'+(tipo==='MATERIA_PRIMA'?' selected':'')+'>Materia prima (tela, rollos)</option>'+
    '<option value="INSUMO"'+(tipo==='INSUMO'?' selected':'')+'>Insumo (hilo, botón, elástico)</option>'+
    '<option value="MERCADERIA"'+(tipo==='MERCADERIA'?' selected':'')+'>Mercadería / inventario venta</option>'+
    '<option value="PRODUCTO_TERMINADO"'+(tipo==='PRODUCTO_TERMINADO'?' selected':'')+'>Producto terminado</option>'+
    '</select></div>'+
    '<div class="tbl-wrap mb-2"><table class="tbl text-xs" id="mdiTabla"><thead><tr>'+
    '<th style="width:32%">Descripción</th><th style="width:14%">Cantidad</th><th style="width:14%">Unidad</th>'+
    '<th style="width:16%">Importe $</th><th style="width:14%">Costo / u</th><th></th></tr></thead><tbody id="mdiBody"></tbody></table></div>'+
    '<div class="flex flex-wrap gap-2 mb-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="mdiAddRow()"><i class="fas fa-plus"></i> Agregar ítem</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="mdiRepartirBase()"><i class="fas fa-divide"></i> Repartir base en filas</button>'+
    '<span class="text-xs text-slate-500 self-center">Suma importes: $<b id="mdiSuma">0.00</b> · Diferencia vs factura: $<b id="mdiDiff">0.00</b></span></div>'+
    '<div class="flex flex-wrap gap-2 justify-end border-t pt-3">'+
    '<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalDesgloseInv\').remove()">Cancelar</button>'+
    '<button type="button" class="btn btn-g" id="mdiBtnOk"><i class="fas fa-check"></i> Aplicar al inventario</button></div>'+
    '<p class="text-[11px] text-slate-400 mt-2">Ejemplo: factura $1.200 → 100 m de tela → costo/u = $12. En la ficha use 1,2 m por prenda, no los 100 m.</p>'+
    '</div></div>';

  document.body.insertAdjacentHTML('beforeend', html);
  window._mdiG = g;
  window._mdiBase = totalBase;
  window._mdiOnOk = onOk;
  window._mdiRows = lineasPrev.map(function(r){
    return {
      nombre: r.nombre || r.descripcion || 'Ítem',
      cant: +r.cant || 1,
      unidad: r.unidad || 'm',
      importe: r.importe != null ? +r.importe : r2((+r.cant||1) * (+r.costoUnit||0))
    };
  });
  // Si importes en 0, repartir base en primera fila
  var sum0 = window._mdiRows.reduce(function(a,r){ return a+(+r.importe||0); },0);
  if(sum0 <= 0 && window._mdiRows.length){
    window._mdiRows[0].importe = totalBase;
  }
  window.mdiRender();
  $('mdiBtnOk').onclick = function(){ window.mdiConfirmar(); };
};

window.mdiAddRow = function(){
  window._mdiRows = window._mdiRows || [];
  window._mdiRows.push({ nombre:'', cant:1, unidad:'m', importe:0 });
  window.mdiRender();
};

window.mdiDelRow = function(i){
  window._mdiRows.splice(i,1);
  if(!window._mdiRows.length) window._mdiRows.push({ nombre:'', cant:1, unidad:'m', importe:0 });
  window.mdiRender();
};

window.mdiRepartirBase = function(){
  var rows = window._mdiRows || [];
  var n = Math.max(1, rows.length);
  var base = window._mdiBase || 0;
  var each = r2(base / n);
  var acc = 0;
  rows.forEach(function(r,i){
    if(i === n-1) r.importe = r2(base - acc);
    else { r.importe = each; acc = r2(acc + each); }
  });
  window.mdiRender();
};

window.mdiSyncFromDom = function(){
  var body = $('mdiBody');
  if(!body) return;
  var rows = [];
  body.querySelectorAll('tr').forEach(function(tr){
    var inp = tr.querySelectorAll('input,select');
    if(inp.length < 4) return;
    rows.push({
      nombre: inp[0].value,
      cant: +inp[1].value || 0,
      unidad: inp[2].value,
      importe: +inp[3].value || 0
    });
  });
  window._mdiRows = rows;
};

window.mdiRender = function(){
  var body = $('mdiBody');
  if(!body) return;
  var rows = window._mdiRows || [];
  body.innerHTML = rows.map(function(r,i){
    var cu = (+r.cant > 0) ? r2((+r.importe||0)/(+r.cant)) : 0;
    return '<tr>'+
      '<td><input class="inp text-xs" value="'+esc(r.nombre)+'" oninput="mdiSyncFromDom();mdiTotales()" placeholder="Ej. Tela polar azul"></td>'+
      '<td><input type="number" step="0.001" min="0" class="inp text-xs" value="'+r.cant+'" oninput="mdiSyncFromDom();mdiTotales()"></td>'+
      '<td><select class="inp text-xs" onchange="mdiSyncFromDom()">'+
      ['m','rollo','kg','u','par','yd','cm'].map(function(u){
        return '<option value="'+u+'"'+(r.unidad===u?' selected':'')+'>'+u+'</option>';
      }).join('')+'</select></td>'+
      '<td><input type="number" step="0.01" min="0" class="inp text-xs" value="'+r.importe+'" oninput="mdiSyncFromDom();mdiTotales()"></td>'+
      '<td class="font-semibold mdi-cu">$'+cu.toFixed(4)+'</td>'+
      '<td><button type="button" class="btn btn-o btn-sm" onclick="mdiDelRow('+i+')"><i class="fas fa-trash text-red-500"></i></button></td></tr>';
  }).join('');
  window.mdiTotales();
};

window.mdiTotales = function(){
  window.mdiSyncFromDom();
  var rows = window._mdiRows || [];
  var suma = r2(rows.reduce(function(a,r){ return a+(+r.importe||0); },0));
  var base = window._mdiBase || 0;
  if($('mdiSuma')) $('mdiSuma').textContent = suma.toFixed(2);
  if($('mdiDiff')){
    var d = r2(base - suma);
    $('mdiDiff').textContent = d.toFixed(2);
    $('mdiDiff').style.color = Math.abs(d) < 0.05 ? '#047857' : '#b45309';
  }
  // actualizar costo/u visibles
  var body = $('mdiBody');
  if(body){
    body.querySelectorAll('tr').forEach(function(tr,i){
      var r = rows[i]; if(!r) return;
      var cu = (+r.cant > 0) ? r2((+r.importe||0)/(+r.cant)) : 0;
      var cell = tr.querySelector('.mdi-cu');
      if(cell) cell.textContent = '$'+cu.toFixed(4);
    });
  }
};

window.mdiConfirmar = function(){
  window.mdiSyncFromDom();
  var rows = (window._mdiRows || []).filter(function(r){ return (+r.cant||0) > 0; });
  if(!rows.length){ toast('Ingrese al menos un ítem con cantidad > 0', true); return; }
  var tipo = ($('mdiTipoSel')||{}).value || 'MATERIA_PRIMA';
  var g = window._mdiG;
  if(!g) return;

  g.desgloseInv = rows.map(function(r){
    return {
      nombre: r.nombre || 'Ítem',
      cant: +r.cant,
      unidad: r.unidad || 'u',
      importe: r2(+r.importe||0),
      costoUnit: (+r.cant > 0) ? r2((+r.importe||0)/(+r.cant)) : 0
    };
  });
  // total cantidad (suma) y costo promedio para compatibilidad legacy
  var cantTot = r2(g.desgloseInv.reduce(function(a,r){ return a+r.cant; },0));
  var impTot = r2(g.desgloseInv.reduce(function(a,r){ return a+r.importe; },0));
  g.cantInventario = cantTot;
  g.costoUnitInv = cantTot > 0 ? r2(impTot / cantTot) : 0;
  g.unidadInv = g.desgloseInv[0].unidad;
  g.tipoInv = tipo;
  if(/MATERIA_PRIMA/i.test(tipo)) g.tipoGasto = 'Materia Prima';
  else if(/INSUMO/i.test(tipo)) g.tipoGasto = 'Insumo';
  else if(/PRODUCTO_TERMINADO/i.test(tipo)) g.tipoGasto = 'Producto Terminado';
  else g.tipoGasto = 'Inventario / Mercadería';

  var m = document.getElementById('modalDesgloseInv');
  if(m) m.remove();

  if(typeof window._mdiOnOk === 'function') window._mdiOnOk(g, tipo, g.desgloseInv);
  else window.aplicarDesgloseAlInventario(g, tipo, g.desgloseInv);
};

window.aplicarDesgloseAlInventario = function(g, tipo, desglose){
  if(!activeCli || !g) return;
  var d = activeCli.contData;
  d.productos = d.productos || [];
  desglose = desglose || g.desgloseInv || [];
  var created = 0;
  desglose.forEach(function(row, idx){
    var cod = String((g.num||('CMP-'+g.id))+'-'+idx).replace(/\s/g,'').slice(0,40);
    var nom = (row.nombre || g.prov || 'Ítem').slice(0,120);
    var p = d.productos.find(function(x){
      return x.compraId===g.id && x.cod===cod;
    });
    if(!p){
      p = {
        id: (typeof nId==='function'?nId(d.productos):Date.now()+idx),
        cod: cod, nom: nom, tipoInv: tipo,
        cat: tipo==='MATERIA_PRIMA'?'Materia prima':(tipo==='INSUMO'?'Insumos':(tipo==='PRODUCTO_TERMINADO'?'Producto terminado':'Mercadería')),
        categoria: tipo==='MATERIA_PRIMA'?'Materia prima':(tipo==='INSUMO'?'Insumos':'General'),
        stock: 0, min: 0, costo: row.costoUnit, pvp: 0, precio: 0,
        iva: (+g.iva>0)?15:0, unidad: row.unidad||'UNIDAD', estado: 'ACTIVO',
        compraId: g.id, movimientos: []
      };
      d.productos.push(p);
      created++;
    }
    // evitar doble entrada
    if((p.movimientos||[]).some(function(m){ return m.compraId===g.id && m.tipo==='entrada_compra'; })) return;
    var antes = +p.stock||0;
    var costoAnt = +p.costo||0;
    var cant = +row.cant||0;
    var cu = +row.costoUnit||0;
    var nuevoStock = r2(antes + cant);
    var nuevoCosto = nuevoStock > 0 ? r2(((antes*costoAnt)+(cant*cu))/nuevoStock) : cu;
    p.stock = nuevoStock;
    p.costo = nuevoCosto;
    p.tipoInv = tipo;
    p.unidad = row.unidad || p.unidad;
    p.movimientos = p.movimientos || [];
    p.movimientos.push({ tipo:'entrada_compra', compraId:g.id, cant:cant, costoUnit:cu, fecha: g.fecha||new Date().toISOString().slice(0,10) });
    if(typeof window.registrarKardex === 'function'){
      try{ window.registrarKardex(p.id, 'EN', cant, cu, 'Compra '+(g.num||g.id)+' desglose', g.fecha); }catch(e){}
    }
  });
  if(typeof sv === 'function') sv();
  toast('Desglose aplicado: '+desglose.length+' ítem(s) → inventario ('+tipo+')');
  try{ if(typeof rGastos==='function') rGastos(); }catch(e){}
  try{ if(typeof rProductos==='function') rProductos(); }catch(e){}
};

/* Override prorrateo: modal en lugar de prompt */
window.prorratearCompraInventario = function(g){
  if(!g || !activeCli) return null;
  var tipo = null;
  var tg = String(g.tipoGasto||'');
  if(/materia\s*prima/i.test(tg)) tipo = 'MATERIA_PRIMA';
  else if(/^insumo/i.test(tg) || /insumos?/i.test(tg)) tipo = 'INSUMO';
  else if(/inventario|mercader/i.test(tg)) tipo = 'MERCADERIA';
  else if(/producto\s*terminado/i.test(tg)) tipo = 'PRODUCTO_TERMINADO';
  else return null;

  // Si ya tiene desglose, reabrir para editar
  window.abrirModalDesgloseCompra(g, tipo, function(gg, tp, des){
    window.aplicarDesgloseAlInventario(gg, tp, des);
  });
  return true;
};

/* Botón en compras para abrir desglose manual */
window.abrirDesgloseDesdeCompra = function(id){
  if(!activeCli) return;
  var g = (activeCli.contData.gastos||[]).find(function(x){ return String(x.id)===String(id); });
  if(!g){ toast('Compra no encontrada', true); return; }
  var tipo = g.tipoInv || 'MATERIA_PRIMA';
  if(/insumo/i.test(g.tipoGasto||'')) tipo = 'INSUMO';
  if(/materia/i.test(g.tipoGasto||'')) tipo = 'MATERIA_PRIMA';
  window.abrirModalDesgloseCompra(g, tipo, function(gg, tp, des){
    window.aplicarDesgloseAlInventario(gg, tp, des);
  });
};

/* ---------- Márgenes en PE ---------- */
var _anPE = window.analizarPuntoEquilibrio;
window.analizarPuntoEquilibrio = function(ficha, opts){
  var an = typeof _anPE === 'function' ? _anPE.apply(this, arguments) : {};
  if(!an) an = {};
  var precio = +an.precio || 0;
  var cvu = +an.cvu || 0;
  var cant = +an.cant || 0;
  var ingresos = +an.ingresos || r2(precio * cant);
  var costoVar = +an.costoVarTotal != null ? +an.costoVarTotal : r2(cvu * cant);
  var costoTotal = +an.costoTotal || r2(costoVar + (+an.fijosPeriodo||0));
  // Margen de contribución unitario y total
  an.mcUnit = r2(precio - cvu);
  an.mcTotal = r2(ingresos - costoVar);
  an.mcPct = precio > 0 ? r2((an.mcUnit / precio) * 100) : 0;
  // Margen bruto (después de costo total de producción del lote/periodo)
  an.mbTotal = r2(ingresos - costoTotal);
  an.mbPct = ingresos > 0 ? r2((an.mbTotal / ingresos) * 100) : 0;
  // Ratio MC / fijos (cobertura)
  an.coberturaFijos = (+an.fijosPeriodo > 0 && an.mcUnit > 0) ? r2(an.mcTotal / an.fijosPeriodo) : null;

  an.alertas = an.alertas || [];
  if(an.mcUnit <= 0 && precio > 0){
    an.alertas.push({ tipo:'danger', msg:'Margen de contribución ≤ 0: cada prenda vendida empeora el resultado. Suba precio o baje CVU.' });
  } else if(an.mcPct > 0 && an.mcPct < 15){
    an.alertas.push({ tipo:'warn', msg:'MC '+an.mcPct+'% es bajo (<15%). Difícil absorber fijos y generar utilidad.' });
  } else if(an.mcPct >= 30){
    an.alertas.push({ tipo:'ok', msg:'MC '+an.mcPct+'% sólido. Contribución total $'+an.mcTotal.toFixed(2)+'.' });
  }
  if(an.mbPct < 0){
    an.alertas.push({ tipo:'danger', msg:'Margen bruto negativo ('+an.mbPct+'%). El lote no cubre costos totales.' });
  } else if(an.mbPct > 0 && an.mbPct < (+opts.margenObjetivoPct || 20)){
    an.alertas.push({ tipo:'warn', msg:'Margen bruto '+an.mbPct+'% bajo el objetivo. Precio sugerido $'+(an.precioObjetivo||0).toFixed(2)+'.' });
  }
  // Recomendaciones con desglose de ficha
  var dsg = an.dsg || (typeof window.desgloseFicha==='function' ? window.desgloseFicha(ficha||{}) : null);
  if(dsg){
    if(dsg.materiales > 0 && precio > 0 && dsg.materiales / precio > 0.6){
      an.alertas.push({ tipo:'info', msg:'Materiales son '+r2(dsg.materiales/precio*100)+'% del precio. Busque eficiencia de corte o proveedor alterno.' });
    }
    if(dsg.cvuExtra > 0){
      an.alertas.push({ tipo:'info', msg:'Variables extra (MO directa etc.): $'+dsg.cvuExtra.toFixed(2)+'/u · Fijos ficha $'+dsg.fijosFicha.toFixed(2)+'.' });
    }
  }
  return an;
};

var _recalc = window.recalcPE;
window.recalcPE = function(){
  if(typeof _recalc === 'function') _recalc.apply(this, arguments);
  setTimeout(function(){
    try{
      var an = window._lastPE;
      var box = $('peResultado');
      if(!an || !box) return;
      if(box.querySelector('.pe-margenes')) return;
      var html =
        '<div class="pe-margenes grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 mt-2 text-sm">'+
        '<div class="p-2 rounded border border-emerald-100 bg-emerald-50"><p class="text-[10px] text-slate-500">Margen contribución / u</p><p class="font-bold text-emerald-800">$'+(an.mcUnit||0).toFixed(2)+' <span class="text-xs">('+(an.mcPct||0)+'%)</span></p></div>'+
        '<div class="p-2 rounded border border-emerald-100 bg-emerald-50"><p class="text-[10px] text-slate-500">MC total (ingresos − var.)</p><p class="font-bold text-emerald-800">$'+(an.mcTotal||0).toFixed(2)+'</p></div>'+
        '<div class="p-2 rounded border border-sky-100 bg-sky-50"><p class="text-[10px] text-slate-500">Margen bruto</p><p class="font-bold text-sky-900">$'+(an.mbTotal||0).toFixed(2)+' <span class="text-xs">('+(an.mbPct||0)+'%)</span></p></div>'+
        '<div class="p-2 rounded border border-slate-200 bg-slate-50"><p class="text-[10px] text-slate-500">Cobertura de fijos (MC/fijos)</p><p class="font-bold">'+(an.coberturaFijos!=null?an.coberturaFijos+'×':'—')+'</p></div>'+
        '</div>';
      var kpi = box.querySelector('.grid.grid-cols-2.md\\:grid-cols-5') || box.querySelector('.grid');
      if(kpi && kpi.parentNode) kpi.insertAdjacentHTML('afterend', html);
      else box.insertAdjacentHTML('afterbegin', html);
    }catch(e){}
  }, 20);
};

console.log('JAVTEFA ERP v9.4 · Modal desglose MP + márgenes contribución/bruto');
})();
