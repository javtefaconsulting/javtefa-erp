/* js/modulos-27-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 21576-22002 ==== */
/* ===== JAVTEFA ERP v9.0 · MÓDULO PRODUCCIÓN / COSTOS =====
   Clasificación:
   - MATERIA_PRIMA: tela, rollos (base del producto)
   - INSUMO: hilos, elástico, botones (complementos)
   - WIP: producto en proceso (confección incompleta)
   - PRODUCTO_TERMINADO: prenda lista para venta
   - MERCADERIA / SERVICIO: como antes
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

function ensureProdData(){
  if(!activeCli) return null;
  if(typeof ensure === 'function') try{ ensure(activeCli); }catch(e){}
  var d = activeCli.contData;
  d.productos = d.productos || [];
  d.fichasCosto = d.fichasCosto || [];
  d.ordenesProd = d.ordenesProd || [];
  return d;
}

function tipoDe(p){
  if(!p) return 'MERCADERIA';
  if(p.tipoInv) return p.tipoInv;
  var c = String(p.cat || p.categoria || '');
  if(/insumo/i.test(c)) return 'INSUMO';
  if(/materia|tela/i.test(c + ' ' + (p.nom||''))) return 'MATERIA_PRIMA';
  if(/proceso|wip/i.test(c)) return 'WIP';
  if(/terminado|prenda/i.test(c)) return 'PRODUCTO_TERMINADO';
  return 'MERCADERIA';
}

function prodsPorTipo(t){
  var d = ensureProdData();
  if(!d) return [];
  return (d.productos||[]).filter(function(p){
    return (p.estado||'ACTIVO')!=='INACTIVO' && tipoDe(p)===t;
  });
}

function optsProd(tipo, selected){
  return prodsPorTipo(tipo).map(function(p){
    return '<option value="'+p.id+'"'+(String(selected)===String(p.id)?' selected':'')+'>'+
      esc(p.cod)+' — '+esc(p.nom)+' (stock '+((+p.stock)||0)+' · $'+(+(p.costo||0)).toFixed(2)+')</option>';
  }).join('');
}

/* Actualizar tipos en Gestión de Producto */
window.TIPO_ITEM_OPTS = [
  { v:'MATERIA_PRIMA', n:'Materia prima (tela, rollos, base)' },
  { v:'INSUMO', n:'Insumo (hilo, elástico, botones…)' },
  { v:'WIP', n:'Producto en proceso (WIP)' },
  { v:'PRODUCTO_TERMINADO', n:'Producto terminado (prenda lista)' },
  { v:'MERCADERIA', n:'Mercadería (compra-venta)' },
  { v:'SERVICIO', n:'Servicio (sin stock)' }
];

window.resumenProduccion = function(){
  var d = ensureProdData();
  if(!d) return { mp:0, ins:0, wip:0, pt:0, nMp:0, nIns:0, nWip:0, nPt:0 };
  var o = { mp:0, ins:0, wip:0, pt:0, nMp:0, nIns:0, nWip:0, nPt:0 };
  (d.productos||[]).forEach(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO') return;
    var val = r2((+p.stock||0)*(+p.costo||0));
    var t = tipoDe(p);
    if(t==='MATERIA_PRIMA'){ o.mp+=val; o.nMp++; }
    else if(t==='INSUMO'){ o.ins+=val; o.nIns++; }
    else if(t==='WIP'){ o.wip+=val; o.nWip++; }
    else if(t==='PRODUCTO_TERMINADO'){ o.pt+=val; o.nPt++; }
  });
  o.mp=r2(o.mp); o.ins=r2(o.ins); o.wip=r2(o.wip); o.pt=r2(o.pt);
  return o;
};

/** Ficha de costo (BOM): componentes para 1 unidad de PT */
window.calcCostoFicha = function(ficha){
  var d = ensureProdData();
  if(!d || !ficha) return 0;
  var total = 0;
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var costo = p ? (+p.costo||0) : (+c.costoUnit||0);
    total += (+c.cant||0) * costo;
  });
  total += (+ficha.manoObra||0) + (+ficha.cif||0); // costo indirecto fabricación opcional
  return r2(total);
};

window.guardarFichaCosto = function(){
  var d = ensureProdData();
  if(!d){ toast('Seleccione cliente', true); return; }
  var ptId = ($('fcPtId')||{}).value;
  var nombre = ($('fcNombre')||{}).value || '';
  var mano = +(($('fcMano')||{}).value||0);
  var cif = +(($('fcCif')||{}).value||0);
  if(!ptId && !nombre){ toast('Indique producto terminado o nombre de ficha', true); return; }

  var comps = [];
  document.querySelectorAll('#fcCompRows tr[data-row]').forEach(function(tr){
    var pid = tr.querySelector('.fc-prod')?.value;
    var cant = +tr.querySelector('.fc-cant')?.value || 0;
    var tipo = tr.querySelector('.fc-tipo')?.value || 'MATERIA_PRIMA';
    if(pid && cant>0) comps.push({ prodId: pid, cant: cant, tipo: tipo });
  });
  if(!comps.length){ toast('Agregue al menos un componente (MP o insumo)', true); return; }

  var pt = (d.productos||[]).find(function(x){ return String(x.id)===String(ptId); });
  var ficha = {
    id: (typeof nId==='function'?nId(d.fichasCosto):Date.now()),
    ptId: ptId || null,
    ptCod: pt ? pt.cod : '',
    ptNom: pt ? pt.nom : nombre,
    nombre: nombre || (pt ? pt.nom : 'Ficha'),
    componentes: comps,
    manoObra: mano,
    cif: cif,
    costoUnit: 0,
    actualizado: new Date().toISOString()
  };
  ficha.costoUnit = window.calcCostoFicha(ficha);

  // Si hay PT, actualizar su costo estándar
  if(pt){
    pt.tipoInv = 'PRODUCTO_TERMINADO';
    pt.costo = ficha.costoUnit;
    pt.fichaCostoId = ficha.id;
  }

  var exist = d.fichasCosto.findIndex(function(f){ return String(f.ptId)===String(ptId) && ptId; });
  if(exist>=0) d.fichasCosto[exist] = Object.assign(d.fichasCosto[exist], ficha, { id: d.fichasCosto[exist].id });
  else d.fichasCosto.push(ficha);

  if(typeof bitAudit==='function') bitAudit('Ficha costo', ficha.ptNom+' · $'+ficha.costoUnit);
  if(typeof sv==='function') sv();
  toast('Ficha de costo guardada · Costo unitario $'+ficha.costoUnit.toFixed(2));
  window.rProduccion();
};

window.addFcRow = function(tipo){
  var tb = $('fcCompRows');
  if(!tb) return;
  var tr = document.createElement('tr');
  tr.setAttribute('data-row','1');
  var t = tipo || 'MATERIA_PRIMA';
  tr.innerHTML =
    '<td><select class="inp text-xs fc-tipo" onchange="var s=this.closest(\'tr\').querySelector(\'.fc-prod\');s.innerHTML=window._optsTipo(this.value)">'+
    '<option value="MATERIA_PRIMA"'+(t==='MATERIA_PRIMA'?' selected':'')+'>Materia prima</option>'+
    '<option value="INSUMO"'+(t==='INSUMO'?' selected':'')+'>Insumo</option></select></td>'+
    '<td><select class="inp text-xs fc-prod">'+window._optsTipo(t)+'</select></td>'+
    '<td><input type="number" step="0.0001" class="inp text-xs fc-cant" value="1" style="width:90px"></td>'+
    '<td><button type="button" class="btn btn-o btn-sm" onclick="this.closest(\'tr\').remove()"><i class="fas fa-times"></i></button></td>';
  tb.appendChild(tr);
};
window._optsTipo = function(t){
  var list = prodsPorTipo(t);
  if(!list.length) return '<option value="">Sin ítems tipo '+t+'</option>';
  return '<option value="">— Elegir —</option>'+list.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.cod)+' — '+esc(p.nom)+' ($'+(+p.costo||0).toFixed(2)+')</option>';
  }).join('');
};

/** Orden de producción */
window.crearOrdenProduccion = function(){
  var d = ensureProdData();
  if(!d) return;
  var fichaId = ($('opFicha')||{}).value;
  var cant = +(($('opCant')||{}).value||0);
  var modo = ($('opModo')||{}).value || 'TERMINADO'; // TERMINADO | WIP
  if(!fichaId){ toast('Seleccione ficha de costo', true); return; }
  if(cant<=0){ toast('Cantidad inválida', true); return; }

  var ficha = d.fichasCosto.find(function(f){ return String(f.id)===String(fichaId); });
  if(!ficha){ toast('Ficha no encontrada', true); return; }

  // Verificar stock de componentes
  var faltantes = [];
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var need = r2((+c.cant||0)*cant);
    if(!p || (+p.stock||0) < need){
      faltantes.push((p?p.nom:c.prodId)+' (necesita '+need+', hay '+(p?p.stock:0)+')');
    }
  });
  if(faltantes.length){
    toast('Stock insuficiente: '+faltantes[0]+(faltantes.length>1?' (+'+(faltantes.length-1)+')':''), true);
    return;
  }

  var costoTotal = r2(window.calcCostoFicha(ficha) * cant);
  var costoUnit = r2(costoTotal / cant);

  // Consumir componentes
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    if(!p) return;
    var need = r2((+c.cant||0)*cant);
    var antes = +p.stock||0;
    p.stock = r2(antes - need);
    p.movimientos = p.movimientos||[];
    p.movimientos.push({
      fecha: new Date().toISOString().slice(0,10),
      tipo: 'consumo_produccion',
      antes: antes, despues: p.stock, cant: need,
      motivo: 'OP ficha '+ficha.nombre+' x'+cant
    });
  });

  var orden = {
    id: (typeof nId==='function'?nId(d.ordenesProd):Date.now()),
    fecha: new Date().toISOString().slice(0,10),
    fichaId: ficha.id,
    fichaNom: ficha.nombre || ficha.ptNom,
    ptId: ficha.ptId,
    cant: cant,
    costoUnit: costoUnit,
    costoTotal: costoTotal,
    estado: modo === 'WIP' ? 'EN_PROCESO' : 'TERMINADA',
    usuario: (typeof curUser!=='undefined'?curUser:'sistema')
  };

  if(modo === 'WIP'){
    // Crear o sumar WIP
    var wipCod = 'WIP-'+(ficha.ptCod||ficha.id);
    var wip = (d.productos||[]).find(function(x){ return x.cod===wipCod || (x.tipoInv==='WIP' && x.fichaCostoId===ficha.id); });
    if(!wip){
      wip = {
        id: (typeof nId==='function'?nId(d.productos):Date.now()+1),
        cod: wipCod, nom: 'En proceso: '+(ficha.ptNom||ficha.nombre),
        tipoInv: 'WIP', cat: 'En proceso', stock: 0, min: 0,
        costo: costoUnit, pvp: 0, iva: 0, estado: 'ACTIVO',
        fichaCostoId: ficha.id, movimientos: []
      };
      d.productos.push(wip);
    }
    var a = +wip.stock||0;
    wip.stock = r2(a + cant);
    wip.costo = costoUnit;
    wip.movimientos.push({ fecha: orden.fecha, tipo: 'entrada_wip', antes: a, despues: wip.stock, cant: cant, motivo: 'OP #'+orden.id });
    orden.wipId = wip.id;
  } else {
    // Producto terminado
    var pt = ficha.ptId ? (d.productos||[]).find(function(x){ return String(x.id)===String(ficha.ptId); }) : null;
    if(!pt){
      pt = {
        id: (typeof nId==='function'?nId(d.productos):Date.now()+2),
        cod: ficha.ptCod || ('PT-'+orden.id), nom: ficha.ptNom || ficha.nombre,
        tipoInv: 'PRODUCTO_TERMINADO', cat: 'Producto terminado',
        stock: 0, min: 0, costo: costoUnit, pvp: r2(costoUnit*1.4), precio: r2(costoUnit*1.4),
        iva: 15, estado: 'ACTIVO', fichaCostoId: ficha.id, movimientos: []
      };
      d.productos.push(pt);
      ficha.ptId = pt.id;
    }
    var a2 = +pt.stock||0;
    pt.stock = r2(a2 + cant);
    pt.costo = costoUnit;
    pt.tipoInv = 'PRODUCTO_TERMINADO';
    pt.movimientos = pt.movimientos||[];
    pt.movimientos.push({ fecha: orden.fecha, tipo: 'entrada_produccion', antes: a2, despues: pt.stock, cant: cant, motivo: 'OP #'+orden.id, costo: costoTotal });
    orden.ptId = pt.id;
  }

  // Asiento: el valor se mantiene en inventario (MP/Insumo → WIP o PT)
  try{
    if(typeof postAsiento==='function'){
      postAsiento(orden.fecha, 'Producción OP#'+orden.id+' '+orden.fichaNom+' x'+cant, [
        { cuenta: 'Inventario', debe: costoTotal, haber: 0 },
        { cuenta: 'Inventario', debe: 0, haber: costoTotal }
      ], 'op-'+orden.id);
    }
  }catch(e){}

  d.ordenesProd.push(orden);
  if(typeof bitAudit==='function') bitAudit('Orden producción', 'OP#'+orden.id+' '+orden.estado+' x'+cant+' · $'+costoTotal);
  if(typeof sv==='function') sv();
  toast((modo==='WIP'?'En proceso':'Terminado')+': '+cant+' u. · costo unit. $'+costoUnit.toFixed(2));
  window.rProduccion();
};

/** Terminar WIP → PT */
window.terminarWIP = function(ordenId){
  var d = ensureProdData();
  if(!d) return;
  var op = d.ordenesProd.find(function(o){ return String(o.id)===String(ordenId); });
  if(!op || op.estado!=='EN_PROCESO'){ toast('Orden no está en proceso', true); return; }
  var wip = (d.productos||[]).find(function(x){ return String(x.id)===String(op.wipId); });
  if(!wip || (+wip.stock||0) < op.cant){ toast('WIP insuficiente', true); return; }

  var antes = +wip.stock;
  wip.stock = r2(antes - op.cant);
  wip.movimientos.push({ fecha: new Date().toISOString().slice(0,10), tipo: 'salida_wip', antes: antes, despues: wip.stock, cant: op.cant, motivo: 'Terminación OP#'+op.id });

  var ficha = d.fichasCosto.find(function(f){ return String(f.id)===String(op.fichaId); });
  var pt = op.ptId ? (d.productos||[]).find(function(x){ return String(x.id)===String(op.ptId); }) : null;
  if(!pt && ficha && ficha.ptId) pt = (d.productos||[]).find(function(x){ return String(x.id)===String(ficha.ptId); });
  if(!pt){
    pt = {
      id: (typeof nId==='function'?nId(d.productos):Date.now()),
      cod: (ficha&&ficha.ptCod)||('PT-'+op.id), nom: (ficha&&ficha.ptNom)||op.fichaNom,
      tipoInv: 'PRODUCTO_TERMINADO', cat: 'Producto terminado', stock: 0, min: 0,
      costo: op.costoUnit, pvp: r2(op.costoUnit*1.4), iva: 15, estado: 'ACTIVO', movimientos: []
    };
    d.productos.push(pt);
  }
  var a2 = +pt.stock||0;
  pt.stock = r2(a2 + op.cant);
  pt.costo = op.costoUnit;
  pt.tipoInv = 'PRODUCTO_TERMINADO';
  pt.movimientos.push({ fecha: new Date().toISOString().slice(0,10), tipo: 'entrada_produccion', antes: a2, despues: pt.stock, cant: op.cant, motivo: 'Terminación OP#'+op.id });

  op.estado = 'TERMINADA';
  op.ptId = pt.id;
  op.fechaFin = new Date().toISOString().slice(0,10);
  if(typeof sv==='function') sv();
  toast('OP#'+op.id+' terminada → '+pt.nom);
  window.rProduccion();
};

window.rProduccion = function(){
  var root = $('prodCostRoot');
  if(!root) return;
  if(!activeCli){ root.innerHTML = '<p class="text-slate-500 text-sm">Seleccione un cliente del despacho.</p>'; return; }
  var d = ensureProdData();
  var r = window.resumenProduccion();
  var fichas = d.fichasCosto || [];
  var ordenes = (d.ordenesProd || []).slice().reverse();

  var pts = prodsPorTipo('PRODUCTO_TERMINADO');
  var optPt = '<option value="">— Nuevo / elegir PT —</option>'+pts.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.cod)+' — '+esc(p.nom)+'</option>';
  }).join('');
  var optFichas = '<option value="">— Ficha de costo —</option>'+fichas.map(function(f){
    return '<option value="'+f.id+'">'+esc(f.nombre||f.ptNom)+' ($'+(+f.costoUnit||0).toFixed(2)+'/u)</option>';
  }).join('');

  root.innerHTML =
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'+
    '<div class="panel p-3 border-l-4 border-l-blue-600"><p class="text-[10px] text-slate-500 uppercase">Materia prima</p><p class="text-lg font-bold">$'+r.mp.toFixed(2)+'</p><p class="text-[10px]">'+r.nMp+' ítems</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-amber-500"><p class="text-[10px] text-slate-500 uppercase">Insumos</p><p class="text-lg font-bold">$'+r.ins.toFixed(2)+'</p><p class="text-[10px]">'+r.nIns+' ítems (hilo, botones…)</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-purple-600"><p class="text-[10px] text-slate-500 uppercase">En proceso (WIP)</p><p class="text-lg font-bold">$'+r.wip.toFixed(2)+'</p><p class="text-[10px]">'+r.nWip+' ítems</p></div>'+
    '<div class="panel p-3 border-l-4 border-l-emerald-600"><p class="text-[10px] text-slate-500 uppercase">Producto terminado</p><p class="text-lg font-bold">$'+r.pt.toFixed(2)+'</p><p class="text-[10px]">'+r.nPt+' ítems listos para venta</p></div>'+
    '</div>'+

    '<div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">'+
    // Ficha de costo
    '<div class="panel">'+
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-clipboard-list text-gold-500"></i> Ficha de costo (receta / BOM)</h3>'+
    '<p class="text-[11px] text-slate-500 mb-2">Define cuánta <b>materia prima</b> e <b>insumos</b> lleva 1 unidad de producto terminado. El costo unitario se calcula solo.</p>'+
    '<div class="space-y-2">'+
    '<div><label class="lbl">Producto terminado</label><select id="fcPtId" class="inp">'+optPt+'</select></div>'+
    '<div><label class="lbl">Nombre ficha (si PT nuevo)</label><input id="fcNombre" class="inp" placeholder="Ej. Camiseta XL azul"></div>'+
    '<div class="grid grid-cols-2 gap-2">'+
    '<div><label class="lbl">Mano de obra / u $</label><input id="fcMano" type="number" step="0.01" class="inp" value="0"></div>'+
    '<div><label class="lbl">CIF / gastos fab. / u $</label><input id="fcCif" type="number" step="0.01" class="inp" value="0"></div>'+
    '</div>'+
    '<table class="tbl text-xs mt-2"><thead><tr><th>Tipo</th><th>Componente</th><th>Cant.</th><th></th></tr></thead><tbody id="fcCompRows"></tbody></table>'+
    '<div class="flex gap-2 mt-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="addFcRow(\'MATERIA_PRIMA\')"><i class="fas fa-plus"></i> Materia prima</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="addFcRow(\'INSUMO\')"><i class="fas fa-plus"></i> Insumo</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="guardarFichaCosto()"><i class="fas fa-save"></i> Guardar ficha</button>'+
    '</div></div></div>'+

    // Orden producción
    '<div class="panel">'+
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-industry text-gold-500"></i> Orden de producción</h3>'+
    '<p class="text-[11px] text-slate-500 mb-2">Consume MP + insumos según la ficha. Puede dejar <b>en proceso</b> o terminar directo a <b>producto terminado</b>.</p>'+
    '<div class="space-y-2">'+
    '<div><label class="lbl">Ficha de costo</label><select id="opFicha" class="inp">'+optFichas+'</select></div>'+
    '<div class="grid grid-cols-2 gap-2">'+
    '<div><label class="lbl">Cantidad a producir</label><input id="opCant" type="number" step="1" class="inp" value="1"></div>'+
    '<div><label class="lbl">Resultado</label><select id="opModo" class="inp"><option value="TERMINADO">Producto terminado</option><option value="WIP">Dejar en proceso (WIP)</option></select></div>'+
    '</div>'+
    '<button type="button" class="btn btn-g mt-2" onclick="crearOrdenProduccion()"><i class="fas fa-cogs"></i> Ejecutar producción</button>'+
    '<p class="text-[10px] text-slate-500 mt-2"><b>Ganancia:</b> se ve al vender el PT (precio venta − costo de ficha). Los insumos y la MP no se mezclan con el inventario de mercadería comprada para reventa.</p>'+
    '</div></div></div>'+

    // Listas
    '<div class="panel mb-4"><h3 class="font-semibold text-navy-800 mb-2">Fichas de costo registradas</h3>'+
    (fichas.length ? '<table class="tbl text-xs"><thead><tr><th>Ficha</th><th>PT</th><th>Componentes</th><th>Costo/u</th></tr></thead><tbody>'+
      fichas.map(function(f){
        return '<tr><td>'+esc(f.nombre||f.ptNom)+'</td><td>'+esc(f.ptCod||'—')+'</td><td>'+(f.componentes||[]).length+'</td><td class="font-semibold">$'+(+f.costoUnit||0).toFixed(2)+'</td></tr>';
      }).join('')+'</tbody></table>' : '<p class="text-sm text-slate-400">Aún no hay fichas. Cree productos tipo Materia prima e Insumo en Gestión de Producto, luego armema la ficha aquí.</p>')+
    '</div>'+

    '<div class="panel"><h3 class="font-semibold text-navy-800 mb-2">Órdenes de producción</h3>'+
    (ordenes.length ? '<table class="tbl text-xs"><thead><tr><th>Fecha</th><th>Ficha</th><th>Cant.</th><th>Costo/u</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>'+
      ordenes.map(function(o){
        var btn = o.estado==='EN_PROCESO' ? '<button class="btn btn-g btn-sm" onclick="terminarWIP('+o.id+')">Terminar</button>' : '—';
        var est = o.estado==='EN_PROCESO' ? '<span class="text-purple-700 font-semibold">En proceso</span>' : '<span class="text-emerald-700">Terminada</span>';
        return '<tr><td>'+esc(o.fecha)+'</td><td>'+esc(o.fichaNom)+'</td><td>'+o.cant+'</td><td>$'+(+o.costoUnit||0).toFixed(2)+'</td><td>$'+(+o.costoTotal||0).toFixed(2)+'</td><td>'+est+'</td><td>'+btn+'</td></tr>';
      }).join('')+'</tbody></table>' : '<p class="text-sm text-slate-400">Sin órdenes aún.</p>')+
    '</div>';

  // Una fila inicial en ficha
  setTimeout(function(){ if($('fcCompRows') && !$('fcCompRows').children.length) window.addFcRow('MATERIA_PRIMA'); }, 30);
};

/* Hook navegación */
var _nav84 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav84 === 'function' ? _nav84.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cProduccion'){
        document.querySelectorAll('#navCliente .nav-a').forEach(function(a){ a.classList.toggle('on', a.getAttribute('data-s')===s); });
        document.querySelectorAll('#mainCliente .sec').forEach(function(sec){ sec.classList.remove('on'); });
        var sec = $('sec-cProduccion');
        if(sec) sec.classList.add('on');
        window.rProduccion();
      }
    }catch(err){ console.warn(err); }
  }, 60);
  return r;
};

// Asegurar que el mapa de navCli tenga cProduccion si se usa objeto handlers
try{
  if(typeof window._navHandlers === 'object') window._navHandlers.cProduccion = window.rProduccion;
}catch(e){}

console.log('JAVTEFA ERP v9.0 · Módulo Producción / Costos (MP · Insumos · WIP · PT)');
})();
