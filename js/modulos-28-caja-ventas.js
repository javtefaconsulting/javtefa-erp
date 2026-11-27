/* js/modulos-28-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 22004-22471 ==== */
/* ===== JAVTEFA ERP v9.0 · INTEGRACIÓN COMPRAS ↔ PRODUCCIÓN (10+ mejoras) =====
 1) Tipo gasto: Materia Prima / Insumo / Mercadería (no solo "Inventario")
 2) Al clasificar compra → crea/actualiza producto con tipoInv correcto
 3) Categorías de producto sin duplicados + MP/Insumo/WIP/PT
 4) Ficha de costo con rubros detallados (MO directa/indirecta, fijos, variables, servicios)
 5) Sincronización automática compras→stock producción
 6) Listados MP/Insumo en ficha siempre desde productos reales
 7) Orden de producción usable cuando hay ficha + stock
 8) KPIs producción leen tipoInv correctamente (Insumos cat + MATERIA_PRIMA)
 9) Botón "Sincronizar compras a producción"
10) Contabilización sugerida por tipo (Inventario MP vs Insumo vs Gasto)
11) Proveedor habitual solo negocio (ya)
12) Al guardar ficha, crea PT si no existe
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

window.TIPOS_GASTO = [
  'Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero','Gasto Corriente',
  'Costo de Ventas','Activo Fijo',
  'Materia Prima','Insumo','Inventario / Mercadería','Producto Terminado',
  'Gasto Personal SRI'
];

window.CATEGORIAS_PROD = [
  'General','Materia prima','Insumos','Producto terminado','En proceso','Mercadería',
  'Alimentos','Bebidas','Servicios','Tecnología','Oficina','Limpieza','Otros'
];

function mapTipoGastoToInv(tipoG){
  var t = String(tipoG||'');
  if(/materia\s*prima/i.test(t)) return 'MATERIA_PRIMA';
  if(/^insumo/i.test(t) || /insumos?/i.test(t)) return 'INSUMO';
  if(/producto\s*terminado/i.test(t)) return 'PRODUCTO_TERMINADO';
  if(/inventario|mercader/i.test(t)) return 'MERCADERIA';
  return null;
}

function clCompra(g){
  if(typeof clasifDe==='function') return clasifDe(g);
  if(typeof clOf==='function') return clOf(g);
  if(g.gastoPersonal || g.clasificacion==='PERSONAL') return 'PERSONAL';
  if(g.clasificacion==='REVISAR') return 'REVISAR';
  return g.clasificacion || 'NEGOCIO';
}

/** Crea o actualiza producto desde una compra de negocio */
window.syncCompraAProducto = function(g, tipoInvForzado){
  if(!activeCli || !g) return null;
  if(clCompra(g) !== 'NEGOCIO') return null;
  var tipoInv = tipoInvForzado || mapTipoGastoToInv(g.tipoGasto) || g.tipoInv;
  if(!tipoInv) return null;

  var d = activeCli.contData;
  d.productos = d.productos || [];

  var ident = String(g.provIdent||'').replace(/\D/g,'');
  var num = String(g.num||g.secuencial||'');
  var cod = String(g.codProducto || (num ? num.replace(/\s/g,'') : ('CMP-'+g.id))).slice(0,40);
  var nom = String(g.descripcionProd || g.prov || 'Compra') + (num ? ' · '+num : '');
  nom = nom.slice(0,120);

  // Buscar por código de comprobante o por proveedor+num
  var p = d.productos.find(function(x){
    return x.cod === cod || (x.compraId && String(x.compraId)===String(g.id));
  });

  var cant = 1;
  var base = r2((+g.base||0)+(+g.base0||0));
  if(g.lineas && g.lineas.length){
    // multi-línea: crear un producto por línea
    var created = [];
    g.lineas.forEach(function(ln, idx){
      var c2 = String(ln.codigo||ln.codPrincipal||(cod+'-'+idx)).slice(0,40);
      var n2 = String(ln.descripcion||ln.nombre||nom).slice(0,120);
      var q = +ln.cant || +ln.cantidad || 1;
      var costoU = +ln.precio || +ln.precioUnitario || r2(base / Math.max(1, g.lineas.length));
      var p2 = d.productos.find(function(x){ return x.cod===c2; });
      if(!p2){
        p2 = {
          id: (typeof nId==='function'?nId(d.productos):Date.now()+idx),
          cod: c2, nom: n2, tipoInv: tipoInv,
          cat: tipoInv==='MATERIA_PRIMA'?'Materia prima':(tipoInv==='INSUMO'?'Insumos':(tipoInv==='PRODUCTO_TERMINADO'?'Producto terminado':'Mercadería')),
          categoria: tipoInv==='MATERIA_PRIMA'?'Materia prima':(tipoInv==='INSUMO'?'Insumos':'General'),
          stock: 0, min: 0, costo: costoU, pvp: 0, precio: 0,
          iva: (+g.iva>0)?15:0, unidad: ln.unidad||'UNIDAD', estado: 'ACTIVO',
          compraId: g.id, movimientos: []
        };
        d.productos.push(p2);
      }
      var antes = +p2.stock||0;
      // Solo sumar stock si no se aplicó ya esta compra
      if(!p2.movimientos.some(function(m){ return m.compraId===g.id; })){
        p2.stock = r2(antes + q);
        p2.costo = costoU;
        p2.tipoInv = tipoInv;
        p2.movimientos.push({ fecha: g.fecha, tipo: 'entrada_compra', antes: antes, despues: p2.stock, cant: q, motivo: 'Compra '+num, compraId: g.id });
      }
      created.push(p2);
    });
    g.inventarioAplicado = true;
    g.tipoInv = tipoInv;
    return created;
  }

  if(!p){
    p = {
      id: (typeof nId==='function'?nId(d.productos):Date.now()),
      cod: cod, nom: nom, tipoInv: tipoInv,
      cat: tipoInv==='MATERIA_PRIMA'?'Materia prima':(tipoInv==='INSUMO'?'Insumos':(tipoInv==='PRODUCTO_TERMINADO'?'Producto terminado':'Mercadería')),
      categoria: tipoInv==='MATERIA_PRIMA'?'Materia prima':(tipoInv==='INSUMO'?'Insumos':'General'),
      stock: 0, min: 0, costo: base, pvp: 0, precio: 0,
      iva: (+g.iva>0)?15:0, unidad: 'UNIDAD', estado: 'ACTIVO',
      compraId: g.id, movimientos: []
    };
    d.productos.push(p);
  }
  if(!p.movimientos) p.movimientos = [];
  if(!p.movimientos.some(function(m){ return m.compraId===g.id; })){
    var antes = +p.stock||0;
    p.stock = r2(antes + cant);
    p.costo = base; // costo total del documento como costo del lote (1 unidad lógica)
    p.tipoInv = tipoInv;
    p.movimientos.push({ fecha: g.fecha, tipo: 'entrada_compra', antes: antes, despues: p.stock, cant: cant, motivo: 'Compra '+num+' · '+g.prov, compraId: g.id });
  }
  g.inventarioAplicado = true;
  g.tipoInv = tipoInv;
  return p;
};

window.sincronizarComprasProduccion = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  var n = 0;
  (activeCli.contData.compras||[]).forEach(function(g){
    if(clCompra(g)!=='NEGOCIO') return;
    var t = mapTipoGastoToInv(g.tipoGasto);
    if(!t) return;
    var r = window.syncCompraAProducto(g, t);
    if(r) n++;
  });
  if(typeof sv==='function') sv();
  toast('Sincronizadas '+n+' compras → producción/inventario');
  if(typeof rProductos==='function') rProductos();
  if(typeof rProduccion==='function') rProduccion();
};

/** Override setTipoGastoCompra */
var _setTG = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, v){
  if(typeof _setTG === 'function') _setTG.apply(this, arguments);
  else {
    var g = (activeCli.contData.compras||[]).find(function(x){ return x.id==id; });
    if(g){ g.tipoGasto = v||'Gasto Operativo'; if(typeof sv==='function') sv(); }
  }
  try{
    var g2 = (activeCli.contData.compras||[]).find(function(x){ return x.id==id; });
    if(!g2) return;
    var t = mapTipoGastoToInv(v);
    if(t && clCompra(g2)==='NEGOCIO'){
      window.syncCompraAProducto(g2, t);
      if(typeof sv==='function') sv();
      toast('Compra → '+(t==='MATERIA_PRIMA'?'Materia prima':t==='INSUMO'?'Insumo':t)+' en producción/inventario');
    }
    // Refresh tipo select options if list was old
  }catch(e){ console.warn(e); }
};

/** Fix category select */
window.fillProdCategorias = function(){
  var sel = $('prCat');
  if(!sel) return;
  var cur = sel.value;
  var opts = window.CATEGORIAS_PROD;
  // unique
  var seen = {};
  opts = opts.filter(function(o){ if(seen[o]) return false; seen[o]=1; return true; });
  sel.innerHTML = opts.map(function(o){ return '<option value="'+o+'">'+o+'</option>'; }).join('');
  if(cur && opts.indexOf(cur)>=0) sel.value = cur;
  else if(cur){ sel.innerHTML += '<option value="'+esc(cur)+'">'+esc(cur)+'</option>'; sel.value = cur; }
};

/** tipo de ítem al cambiar categoría */
window.syncCatToTipoInv = function(){
  var cat = ($('prCat')||{}).value||'';
  var ti = $('prTipoInv');
  if(!ti) return;
  if(/materia\s*prima/i.test(cat)) ti.value = 'MATERIA_PRIMA';
  else if(/^insumos?$/i.test(cat)) ti.value = 'INSUMO';
  else if(/terminado/i.test(cat)) ti.value = 'PRODUCTO_TERMINADO';
  else if(/proceso|wip/i.test(cat)) ti.value = 'WIP';
  else if(/servicio/i.test(cat)) ti.value = 'SERVICIO';
  if(typeof onTipoInvChange==='function') onTipoInvChange();
};

/* ========== FICHA DE COSTO DETALLADA ========== */
window.RUBROS_COSTO = [
  { k:'moDirecta', n:'Mano de obra directa' },
  { k:'moIndirecta', n:'Mano de obra indirecta' },
  { k:'servLuz', n:'Servicios básicos — energía eléctrica' },
  { k:'servAgua', n:'Servicios básicos — agua potable' },
  { k:'servOtros', n:'Otros servicios básicos' },
  { k:'arriendo', n:'Arriendo / alquiler local' },
  { k:'costosFijos', n:'Otros costos fijos' },
  { k:'costosVariables', n:'Costos variables' },
  { k:'depreciacion', n:'Depreciación maquinaria' },
  { k:'otrosFab', n:'Otros gastos de fabricación' }
];

window.calcCostoFicha = function(ficha){
  var d = activeCli && activeCli.contData;
  if(!ficha) return 0;
  var total = 0;
  (ficha.componentes||[]).forEach(function(c){
    var p = d && (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var costo = p ? (+p.costo||0) : (+c.costoUnit||0);
    total += (+c.cant||0) * costo;
  });
  window.RUBROS_COSTO.forEach(function(r){
    total += +(ficha[r.k]||0);
  });
  // legacy
  total += (+ficha.manoObra||0) + (+ficha.cif||0);
  return r2(total);
};

window.guardarFichaCosto = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  var d = activeCli.contData;
  d.fichasCosto = d.fichasCosto || [];
  d.productos = d.productos || [];

  var ptId = ($('fcPtId')||{}).value;
  var nombre = (($('fcNombre')||{}).value||'').trim();
  if(!ptId && !nombre){ toast('Indique nombre de ficha o PT', true); return; }

  var comps = [];
  document.querySelectorAll('#fcCompRows tr[data-row]').forEach(function(tr){
    var pid = tr.querySelector('.fc-prod') && tr.querySelector('.fc-prod').value;
    var cant = +(tr.querySelector('.fc-cant') && tr.querySelector('.fc-cant').value) || 0;
    var tipo = (tr.querySelector('.fc-tipo') && tr.querySelector('.fc-tipo').value) || 'MATERIA_PRIMA';
    if(pid && cant>0) comps.push({ prodId: pid, cant: cant, tipo: tipo });
  });
  if(!comps.length){
    toast('Agregue materia prima o insumos. Si no aparecen, clasifique compras como «Materia Prima» o «Insumo» y pulse Sincronizar.', true);
    return;
  }

  var ficha = {
    id: (typeof nId==='function'?nId(d.fichasCosto):Date.now()),
    ptId: ptId || null,
    ptNom: nombre,
    nombre: nombre || 'Ficha',
    componentes: comps,
    actualizado: new Date().toISOString()
  };
  window.RUBROS_COSTO.forEach(function(r){
    ficha[r.k] = +(($('fc_'+r.k)||{}).value||0);
  });

  // Crear PT si no existe
  var pt = ptId ? d.productos.find(function(x){ return String(x.id)===String(ptId); }) : null;
  if(!pt){
    pt = {
      id: (typeof nId==='function'?nId(d.productos):Date.now()+1),
      cod: 'PT-'+Date.now().toString().slice(-6),
      nom: nombre || 'Producto terminado',
      tipoInv: 'PRODUCTO_TERMINADO', cat: 'Producto terminado', categoria: 'Producto terminado',
      stock: 0, min: 0, costo: 0, pvp: 0, precio: 0, iva: 15, unidad: 'UNIDAD', estado: 'ACTIVO', movimientos: []
    };
    d.productos.push(pt);
    ficha.ptId = pt.id;
    ficha.ptCod = pt.cod;
    ficha.ptNom = pt.nom;
  } else {
    ficha.ptCod = pt.cod;
    ficha.ptNom = pt.nom;
    pt.tipoInv = 'PRODUCTO_TERMINADO';
  }
  ficha.nombre = ficha.nombre || ficha.ptNom;
  ficha.costoUnit = window.calcCostoFicha(ficha);
  pt.costo = ficha.costoUnit;
  pt.fichaCostoId = ficha.id;

  var ix = d.fichasCosto.findIndex(function(f){ return f.ptId && String(f.ptId)===String(ficha.ptId); });
  if(ix>=0) d.fichasCosto[ix] = Object.assign({}, d.fichasCosto[ix], ficha, { id: d.fichasCosto[ix].id });
  else d.fichasCosto.push(ficha);

  if(typeof sv==='function') sv();
  if(typeof bitAudit==='function') bitAudit('Ficha costo', ficha.nombre+' · $'+ficha.costoUnit);
  toast('Ficha guardada · Costo unitario $'+ficha.costoUnit.toFixed(2));
  window.rProduccion();
};

window._optsTipo = function(t){
  if(!activeCli) return '<option value="">Sin cliente</option>';
  var list = (activeCli.contData.productos||[]).filter(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO') return false;
    var ti = p.tipoInv || (p.cat==='Insumos'||p.categoria==='Insumos'?'INSUMO':(p.cat==='Materia prima'||p.categoria==='Materia prima'?'MATERIA_PRIMA':''));
    if(t==='MATERIA_PRIMA') return ti==='MATERIA_PRIMA' || /materia\s*prima/i.test(p.cat||p.categoria||'');
    if(t==='INSUMO') return ti==='INSUMO' || /^insumos?$/i.test(p.cat||p.categoria||'');
    return ti===t;
  });
  if(!list.length) return '<option value="">Sin ítems — clasifique compras como '+(t==='INSUMO'?'Insumo':'Materia Prima')+'</option>';
  return '<option value="">— Elegir —</option>'+list.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.cod)+' — '+esc(p.nom)+' (stock '+(+p.stock||0)+' · $'+(+p.costo||0).toFixed(2)+')</option>';
  }).join('');
};

window.addFcRow = function(tipo){
  var tb = $('fcCompRows');
  if(!tb) return;
  var t = tipo || 'MATERIA_PRIMA';
  var tr = document.createElement('tr');
  tr.setAttribute('data-row','1');
  tr.innerHTML =
    '<td><select class="inp text-xs fc-tipo" onchange="var s=this.closest(\'tr\').querySelector(\'.fc-prod\');s.innerHTML=window._optsTipo(this.value)">'+
    '<option value="MATERIA_PRIMA"'+(t==='MATERIA_PRIMA'?' selected':'')+'>Materia prima</option>'+
    '<option value="INSUMO"'+(t==='INSUMO'?' selected':'')+'>Insumo</option></select></td>'+
    '<td><select class="inp text-xs fc-prod">'+window._optsTipo(t)+'</select></td>'+
    '<td><input type="number" step="0.0001" class="inp text-xs fc-cant" value="1" style="width:90px"></td>'+
    '<td><button type="button" class="btn btn-o btn-sm" onclick="this.closest(\'tr\').remove()"><i class="fas fa-times"></i></button></td>';
  tb.appendChild(tr);
};

/** Reescribir UI de producción con rubros detallados */
window.rProduccion = function(){
  var root = $('prodCostRoot');
  if(!root) return;
  if(!activeCli){ root.innerHTML = '<p class="text-slate-500">Seleccione cliente</p>'; return; }
  var d = activeCli.contData;
  d.fichasCosto = d.fichasCosto || [];
  d.ordenesProd = d.ordenesProd || [];
  d.productos = d.productos || [];

  // Auto-hint: count
  var nMp = d.productos.filter(function(p){ return (p.tipoInv==='MATERIA_PRIMA'||/materia\s*prima/i.test(p.cat||p.categoria||'')) && (p.estado||'ACTIVO')!=='INACTIVO'; }).length;
  var nIns = d.productos.filter(function(p){ return (p.tipoInv==='INSUMO'||/^insumos?$/i.test(p.cat||p.categoria||'')) && (p.estado||'ACTIVO')!=='INACTIVO'; }).length;
  var nPt = d.productos.filter(function(p){ return p.tipoInv==='PRODUCTO_TERMINADO'||/terminado/i.test(p.cat||''); }).length;
  var nWip = d.productos.filter(function(p){ return p.tipoInv==='WIP'; }).length;

  function valTipo(t){
    return r2(d.productos.filter(function(p){
      if((p.estado||'ACTIVO')==='INACTIVO') return false;
      var ti = p.tipoInv||'';
      if(t==='MATERIA_PRIMA') return ti==='MATERIA_PRIMA'||/materia\s*prima/i.test(p.cat||p.categoria||'');
      if(t==='INSUMO') return ti==='INSUMO'||/^insumos?$/i.test(p.cat||p.categoria||'');
      return ti===t;
    }).reduce(function(s,p){ return s+(+p.stock||0)*(+p.costo||0); },0));
  }

  var pts = d.productos.filter(function(p){ return p.tipoInv==='PRODUCTO_TERMINADO'||/terminado/i.test(p.cat||''); });
  var optPt = '<option value="">— Crear PT al guardar ficha —</option>'+pts.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.cod)+' — '+esc(p.nom)+'</option>';
  }).join('');
  var fichas = d.fichasCosto;
  var optFichas = '<option value="">— Ficha de costo —</option>'+fichas.map(function(f){
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' ($'+(+f.costoUnit||0).toFixed(2)+'/u)</option>';
  }).join('');

  var rubrosHtml = window.RUBROS_COSTO.map(function(r){
    return '<div><label class="lbl">'+r.n+' $</label><input id="fc_'+r.k+'" type="number" step="0.01" class="inp" value="0"></div>';
  }).join('');

  root.innerHTML =
    '<div class="mb-3 flex flex-wrap gap-2">'+
    '<button type="button" class="btn btn-n btn-sm" onclick="sincronizarComprasProduccion()"><i class="fas fa-sync"></i> Sincronizar compras → MP / Insumos</button>'+
    '<span class="text-xs text-slate-500 self-center">En Compras use tipo gasto <b>Materia Prima</b> o <b>Insumo</b> (ya no solo «Inventario»).</span></div>'+

    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'+
    '<div class="panel p-3 border-l-4 border-l-blue-600"><p class="text-[10px] uppercase text-slate-500">Materia prima</p><p class="text-lg font-bold">$'+valTipo('MATERIA_PRIMA').toFixed(2)+'</p><p class="text-[10px]">'+nMp+' ítems</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-amber-500"><p class="text-[10px] uppercase text-slate-500">Insumos</p><p class="text-lg font-bold">$'+valTipo('INSUMO').toFixed(2)+'</p><p class="text-[10px]">'+nIns+' ítems</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-purple-600"><p class="text-[10px] uppercase text-slate-500">En proceso (WIP)</p><p class="text-lg font-bold">$'+valTipo('WIP').toFixed(2)+'</p><p class="text-[10px]">'+nWip+' ítems</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-emerald-600"><p class="text-[10px] uppercase text-slate-500">Producto terminado</p><p class="text-lg font-bold">$'+valTipo('PRODUCTO_TERMINADO').toFixed(2)+'</p><p class="text-[10px]">'+nPt+' ítems</p></div>'+
    '</div>'+

    (nMp+nIns===0 ? '<div class="panel mb-3 bg-amber-50 border border-amber-200 text-sm text-amber-900"><i class="fas fa-info-circle"></i> <b>No hay materia prima ni insumos.</b> Vaya a <b>Compras</b>, en tipo gasto elija <b>Materia Prima</b> (tela) o <b>Insumo</b> (hilos, botones) y pulse el botón de sincronizar arriba.</div>' : '')+

    '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">'+
    '<div class="panel">'+
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-clipboard-list text-gold-500"></i> Ficha de costo (receta)</h3>'+
    '<div class="space-y-2">'+
    '<div><label class="lbl">Producto terminado</label><select id="fcPtId" class="inp">'+optPt+'</select></div>'+
    '<div><label class="lbl">Nombre ficha / PT nuevo</label><input id="fcNombre" class="inp" placeholder="Ej. Poncho XL"></div>'+
    '<p class="text-[11px] font-semibold text-navy-800 mt-2">Componentes (MP e insumos)</p>'+
    '<table class="tbl text-xs"><thead><tr><th>Tipo</th><th>Componente</th><th>Cant.</th><th></th></tr></thead><tbody id="fcCompRows"></tbody></table>'+
    '<div class="flex gap-2 mt-1">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="addFcRow(\'MATERIA_PRIMA\')">+ Materia prima</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="addFcRow(\'INSUMO\')">+ Insumo</button></div>'+
    '<p class="text-[11px] font-semibold text-navy-800 mt-3">Costos de fabricación (por unidad de PT)</p>'+
    '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">'+rubrosHtml+'</div>'+
    '<button type="button" class="btn btn-g mt-3" onclick="guardarFichaCosto()"><i class="fas fa-save"></i> Guardar ficha de costo</button>'+
    '</div></div>'+

    '<div class="panel">'+
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-industry text-gold-500"></i> Orden de producción</h3>'+
    '<div class="space-y-2">'+
    '<div><label class="lbl">Ficha de costo</label><select id="opFicha" class="inp">'+optFichas+'</select></div>'+
    '<div class="grid grid-cols-2 gap-2">'+
    '<div><label class="lbl">Cantidad</label><input id="opCant" type="number" class="inp" value="1" min="1"></div>'+
    '<div><label class="lbl">Resultado</label><select id="opModo" class="inp"><option value="TERMINADO">Producto terminado</option><option value="WIP">En proceso (WIP)</option></select></div>'+
    '</div>'+
    '<button type="button" class="btn btn-g mt-2" onclick="crearOrdenProduccion()"><i class="fas fa-cogs"></i> Ejecutar producción</button>'+
    '</div>'+
    '<div class="mt-4"><h4 class="font-semibold text-sm mb-1">Fichas registradas</h4>'+
    (fichas.length?'<table class="tbl text-xs"><thead><tr><th>Ficha</th><th>Comp.</th><th>Costo/u</th></tr></thead><tbody>'+
      fichas.map(function(f){ return '<tr><td>'+esc(f.nombre||f.ptNom)+'</td><td>'+(f.componentes||[]).length+'</td><td>$'+(+f.costoUnit||0).toFixed(2)+'</td></tr>'; }).join('')+
      '</tbody></table>':'<p class="text-xs text-slate-400">Sin fichas aún</p>')+
    '</div>'+
    '<div class="mt-4"><h4 class="font-semibold text-sm mb-1">Órdenes</h4>'+
    ((d.ordenesProd||[]).length?'<table class="tbl text-xs"><thead><tr><th>Fecha</th><th>Ficha</th><th>Cant</th><th>Estado</th><th></th></tr></thead><tbody>'+
      d.ordenesProd.slice().reverse().map(function(o){
        var btn=o.estado==='EN_PROCESO'?'<button class="btn btn-g btn-sm" onclick="terminarWIP('+o.id+')">Terminar</button>':'—';
        return '<tr><td>'+esc(o.fecha)+'</td><td>'+esc(o.fichaNom)+'</td><td>'+o.cant+'</td><td>'+esc(o.estado)+'</td><td>'+btn+'</td></tr>';
      }).join('')+'</tbody></table>':'<p class="text-xs text-slate-400">Sin órdenes</p>')+
    '</div></div></div>';

  setTimeout(function(){
    if($('fcCompRows') && !$('fcCompRows').children.length){
      window.addFcRow('MATERIA_PRIMA');
      window.addFcRow('INSUMO');
    }
  }, 40);
};

/** Fix selTipo to use new TIPOS_GASTO */
window.selTipo = function(g){
  var cur = g.tipoGasto || 'Gasto Operativo';
  var opts = (window.TIPOS_GASTO||[]).map(function(t){
    return '<option value="'+t+'"'+(cur===t?' selected':'')+'>'+t+'</option>';
  }).join('');
  if(cur && (window.TIPOS_GASTO||[]).indexOf(cur)<0) opts = '<option value="'+esc(cur)+'" selected>'+esc(cur)+'</option>'+opts;
  return '<select class="inp text-xs" style="min-width:150px" onchange="setTipoGastoCompra('+g.id+',this.value)">'+opts+'</select>';
};

/* Hooks */
var _rProd85 = window.rProductos;
window.rProductos = function(){
  var r = typeof _rProd85==='function' ? _rProd85.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.fillProdCategorias();
      var cat = $('prCat');
      if(cat && !cat._boundCat){ cat._boundCat=1; cat.addEventListener('change', window.syncCatToTipoInv); }
    }catch(e){}
  }, 60);
  return r;
};

var _nav85 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav85==='function' ? _nav85.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='cProduccion' && typeof rProduccion==='function') rProduccion();
      if(s==='cProd'){ fillProdCategorias(); if(typeof fillProdProvSel==='function') fillProdProvSel(); }
      if(s==='cComp' && typeof rCompras==='function') rCompras();
    }catch(err){}
  }, 80);
  return r;
};

console.log('JAVTEFA ERP v9.0 · Compras↔Producción integrada · Rubros de costo detallados');
})();
