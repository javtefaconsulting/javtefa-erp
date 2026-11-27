/* js/modulos-32-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 23713-24243 ==== */
/* ===== JAVTEFA ERP v9.0 · 10 MEJORAS INTEGRADAS =====
 1) Prorrateo automático MP/Insumo al clasificar compra
 2) Sincronización contable en cascada
 3) Kárdex valuado (promedio ponderado)
 4) Portal cliente solo lectura
 5) Checklist declaración F104/F103/ATS
 6) Alertas vencimientos 9º dígito RUC
 7) Órdenes producción con reserva de stock
 8) PDF unificados PDFX (hooks)
 9) Respaldo versionado por cliente
10) Panel salud del cliente (semáforo)
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };

function ensureCli(){
  if(!activeCli) return null;
  if(typeof ensure==='function') try{ ensure(activeCli); }catch(e){}
  var d = activeCli.contData;
  d.productos = d.productos || [];
  d.compras = d.compras || [];
  d.ventas = d.ventas || [];
  d.asientos = d.asientos || [];
  d.reservasStock = d.reservasStock || [];
  d.kardex = d.kardex || [];
  return d;
}

/* ========== 1. PRORRATEO MP AL IMPORTAR / CLASIFICAR ========== */
window.prorratearCompraInventario = function(g){
  if(!g || !activeCli) return null;
  var tipo = null;
  var tg = String(g.tipoGasto||'');
  if(/materia\s*prima/i.test(tg)) tipo = 'MATERIA_PRIMA';
  else if(/^insumo/i.test(tg) || /insumos?/i.test(tg)) tipo = 'INSUMO';
  else if(/inventario|mercader/i.test(tg)) tipo = 'MERCADERIA';
  else if(/producto\s*terminado/i.test(tg)) tipo = 'PRODUCTO_TERMINADO';
  else return null;

  var totalBase = r2((+g.base||0)+(+g.base0||0));
  if(totalBase <= 0) totalBase = r2(+g.total||0);

  // Pedir cantidad real si no está
  var cant = +g.cantInventario || +g.cantidadInv || 0;
  if(!(cant > 0)){
    var sug = 1;
    var msg = 'Prorrateo de inventario\n\nProveedor: '+(g.prov||'')+'\nTotal base: $'+totalBase.toFixed(2)+'\nTipo: '+tipo+'\n\nIngrese la CANTIDAD REAL (metros, rollos, unidades).\nEl costo unitario = total ÷ cantidad.';
    var inp = prompt(msg, String(sug));
    if(inp === null) return null;
    cant = +inp;
    if(!(cant > 0)){ toast('Cantidad inválida; no se prorrateó', true); return null; }
    g.cantInventario = cant;
  }
  var costoUnit = r2(totalBase / cant);
  g.costoUnitInv = costoUnit;
  g.tipoInv = tipo;

  var d = ensureCli();
  var cod = String(g.num || ('CMP-'+g.id)).replace(/\s/g,'').slice(0,40);
  var nom = (g.prov||'Compra')+' · '+(g.num||'');
  var p = d.productos.find(function(x){ return x.compraId===g.id || (x.cod===cod && x.tipoInv===tipo); });
  if(!p){
    p = {
      id: (typeof nId==='function'?nId(d.productos):Date.now()),
      cod: cod, nom: nom, tipoInv: tipo,
      cat: tipo==='MATERIA_PRIMA'?'Materia prima':(tipo==='INSUMO'?'Insumos':'Mercadería'),
      categoria: tipo==='MATERIA_PRIMA'?'Materia prima':(tipo==='INSUMO'?'Insumos':'General'),
      stock: 0, min: 0, costo: costoUnit, pvp: 0, precio: 0,
      iva: (+g.iva>0)?15:0, unidad: g.unidadInv||'UNIDAD', estado: 'ACTIVO',
      compraId: g.id, movimientos: []
    };
    d.productos.push(p);
  }
  // Evitar doble entrada
  if(!(p.movimientos||[]).some(function(m){ return m.compraId===g.id && m.tipo==='entrada_compra'; })){
    var antes = +p.stock||0;
    var costoAnt = +p.costo||0;
    // Promedio ponderado
    var nuevoStock = r2(antes + cant);
    var nuevoCosto = nuevoStock > 0 ? r2(((antes*costoAnt)+(cant*costoUnit))/nuevoStock) : costoUnit;
    p.stock = nuevoStock;
    p.costo = nuevoCosto;
    p.tipoInv = tipo;
    p.movimientos = p.movimientos||[];
    p.movimientos.push({ fecha: g.fecha, tipo: 'entrada_compra', antes: antes, despues: nuevoStock, cant: cant, costoUnit: costoUnit, motivo: 'Compra '+g.num, compraId: g.id });
    window.registrarKardex(p.id, 'EN', cant, costoUnit, 'Compra '+g.num, g.fecha);
  }
  g.inventarioAplicado = true;
  return p;
};

// Override setTipoGasto to use prorrateo
var _setTG90 = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, v){
  if(typeof _setTG90 === 'function') _setTG90.apply(this, arguments);
  try{
    var g = (activeCli.contData.compras||[]).find(function(x){ return x.id==id; });
    if(g && /materia\s*prima|insumo|inventario|mercader|producto\s*terminado/i.test(String(v||''))){
      // reset cant to force prompt if changing type
      if(!g.cantInventario) window.prorratearCompraInventario(g);
      else window.prorratearCompraInventario(g);
      if(typeof sv==='function') sv();
      window.syncCascada('compra');
    }
  }catch(e){ console.warn(e); }
};

/* ========== 2. SYNC CONTABILE EN CASCADA ========== */
window.syncCascada = function(origen){
  if(!activeCli) return;
  try{
    if(typeof repararAsientosOperativos === 'function') repararAsientosOperativos();
  }catch(e){}
  try{
    if(typeof ensureCatalogoCompleto === 'function') ensureCatalogoCompleto();
  }catch(e){}
  try{
    if(typeof pintarPanelSaludCliente === 'function') pintarPanelSaludCliente();
  }catch(e){}
  try{
    if(typeof rCliDash === 'function' && origen !== 'dash') {
      // soft refresh cards only if on dash
    }
  }catch(e){}
  if(typeof bitAudit === 'function') bitAudit('Sync cascada', origen||'manual');
};

window.syncCascadaTotal = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  window.syncCascada('manual');
  if(typeof sincronizarComprasProduccion === 'function') try{ sincronizarComprasProduccion(); }catch(e){}
  if(typeof rKardex === 'function') try{ rKardex(); }catch(e){}
  if(typeof rChecklistDeclaracion === 'function') try{ rChecklistDeclaracion(); }catch(e){}
  toast('Sincronización completa: asientos, inventario, producción, checklist');
};

/* ========== 3. KÁRDEX VALUADO (PROMEDIO) ========== */
window.registrarKardex = function(prodId, tipo, cant, costoUnit, glosa, fecha){
  var d = ensureCli();
  if(!d) return;
  var p = (d.productos||[]).find(function(x){ return String(x.id)===String(prodId); });
  if(!p) return;
  d.kardex = d.kardex || [];
  var antU = 0, antV = 0;
  // último saldo
  for(var i=d.kardex.length-1;i>=0;i--){
    if(String(d.kardex[i].prodId)===String(prodId)){
      antU = +d.kardex[i].saldoU||0;
      antV = +d.kardex[i].saldoV||0;
      break;
    }
  }
  if(antU===0 && antV===0 && p){
    // seed from product if first move already applied to stock - use previous stock
  }
  var enU = tipo==='EN' ? +cant : 0;
  var enV = tipo==='EN' ? r2(+cant * (+costoUnit||0)) : 0;
  var saU = tipo==='SA' ? +cant : 0;
  var saV = tipo==='SA' ? r2(+cant * (+costoUnit||p.costo||0)) : 0;
  var salU = r2(antU + enU - saU);
  var salV = r2(antV + enV - saV);
  if(salU < 0) salU = 0;
  if(salV < 0) salV = 0;
  var costoProm = salU > 0 ? r2(salV / salU) : (+costoUnit||+p.costo||0);
  d.kardex.push({
    id: Date.now()+Math.random(),
    fecha: fecha || new Date().toISOString().slice(0,10),
    prodId: p.id, cod: p.cod, nom: p.nom,
    tipo: tipo, cant: +cant, costoUnit: +costoUnit||costoProm,
    enU: enU, enV: enV, saU: saU, saV: saV,
    saldoU: salU, saldoV: salV, costoProm: costoProm,
    glosa: glosa||''
  });
  if(tipo==='EN' || tipo==='SA'){
    // keep product cost as average
    if(salU > 0) p.costo = costoProm;
  }
};

window.rKardex = function(){
  var root = $('kardexRoot');
  if(!root) return;
  if(!activeCli){ root.innerHTML = '<p class="text-slate-500">Seleccione cliente</p>'; return; }
  var d = ensureCli();
  var prods = d.productos||[];
  var opt = '<option value="">— Todos los productos —</option>'+prods.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.cod)+' — '+esc(p.nom)+'</option>';
  }).join('');
  var fil = ($('kxProd')||{}).value || '';
  var rows = (d.kardex||[]).filter(function(k){ return !fil || String(k.prodId)===String(fil); }).slice().reverse();

  root.innerHTML =
    '<div class="panel mb-3 flex flex-wrap gap-2 items-end">'+
    '<div><label class="lbl">Producto</label><select id="kxProd" class="inp" onchange="rKardex()">'+opt+'</select></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfKardex()"><i class="fas fa-file-pdf text-red-500"></i> PDF kárdex</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="rebuildKardexFromProductos()"><i class="fas fa-sync"></i> Reconstruir desde productos</button>'+
    '</div>'+
    '<div class="panel overflow-x-auto"><table class="tbl text-xs"><thead><tr>'+
    '<th>Fecha</th><th>Código</th><th>Producto</th><th>Tipo</th><th>Entra U</th><th>Entra $</th><th>Sale U</th><th>Sale $</th><th>Saldo U</th><th>Saldo $</th><th>Costo prom.</th><th>Glosa</th>'+
    '</tr></thead><tbody>'+
    (rows.length ? rows.map(function(k){
      return '<tr><td>'+esc(k.fecha)+'</td><td>'+esc(k.cod)+'</td><td>'+esc(k.nom)+'</td><td>'+esc(k.tipo)+'</td>'+
        '<td class="text-right">'+(k.enU||'')+'</td><td class="text-right">'+(k.enV?('$'+(+k.enV).toFixed(2)):'')+'</td>'+
        '<td class="text-right">'+(k.saU||'')+'</td><td class="text-right">'+(k.saV?('$'+(+k.saV).toFixed(2)):'')+'</td>'+
        '<td class="text-right font-semibold">'+((+k.saldoU)||0).toFixed(2)+'</td><td class="text-right font-semibold">$'+((+k.saldoV)||0).toFixed(2)+'</td>'+
        '<td class="text-right">$'+((+k.costoProm)||0).toFixed(4)+'</td><td>'+esc(k.glosa)+'</td></tr>';
    }).join('') : '<tr><td colspan="12" class="text-slate-400">Sin movimientos. Clasifique compras como Materia Prima/Insumo o reconstruya.</td></tr>')+
    '</tbody></table></div>';
  // restore filter
  if(fil && $('kxProd')) $('kxProd').value = fil;
};

window.rebuildKardexFromProductos = function(){
  if(!activeCli || !confirm('Reconstruir kárdex desde movimientos de productos?')) return;
  var d = ensureCli();
  d.kardex = [];
  (d.productos||[]).forEach(function(p){
    (p.movimientos||[]).forEach(function(m){
      var tipo = /entrada|en_|compra|produccion|wip/i.test(m.tipo||'') ? 'EN' : 'SA';
      if(/salida|consumo|venta|baja/i.test(m.tipo||'')) tipo = 'SA';
      window.registrarKardex(p.id, tipo, Math.abs(+m.cant||0), +m.costoUnit||+p.costo||0, m.motivo||m.tipo, m.fecha);
    });
  });
  if(typeof sv==='function') sv();
  toast('Kárdex reconstruido');
  window.rKardex();
};

window.pdfKardex = function(){
  if(!activeCli || typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var d = ensureCli();
  var doc = PDFX.nuevo({ titulo: 'Kárdex valuado', sub: 'Promedio ponderado', periodo: 'Corte '+new Date().toLocaleDateString('es-EC') });
  if(!doc) return;
  PDFX.contribuyente(doc);
  var body = (d.kardex||[]).slice(-200).map(function(k){
    return [k.fecha, k.cod, (k.nom||'').slice(0,28), k.tipo, String(k.enU||''), k.enV?('$'+(+k.enV).toFixed(2)):'', String(k.saU||''), k.saV?('$'+(+k.saV).toFixed(2)):'', ((+k.saldoU)||0).toFixed(2), '$'+((+k.saldoV)||0).toFixed(2)];
  });
  PDFX.tabla(doc, ['Fecha','Cód','Producto','T','En U','En $','Sa U','Sa $','Sal U','Sal $'], body, { fs: 7 });
  PDFX.firma(doc);
  PDFX.guardar(doc, 'kardex_'+(activeCli.ident||'')+'.pdf', 'PDF kárdex generado');
};

/* ========== 4. PORTAL CLIENTE ========== */
window.rPortalCliente = function(){
  var root = $('portalRoot');
  if(!root) return;
  if(!activeCli){ root.innerHTML = '<p class="text-slate-500">Seleccione cliente</p>'; return; }
  var d = ensureCli();
  var vt = r2((d.ventas||[]).filter(function(v){ return v.estado!=='ANULADA'; }).reduce(function(s,v){ return s+(+v.total||0); },0));
  var ct = r2((d.compras||[]).reduce(function(s,g){ return s+(+g.total||0); },0));
  var salud = typeof window.saludCliente === 'function' ? window.saludCliente() : { score: 0, color: 'ambar', items: [] };
  root.innerHTML =
    '<div class="panel mb-3 border-l-4 border-l-navy-700">'+
    '<h3 class="font-semibold text-navy-800 mb-1"><i class="fas fa-user-shield text-gold-500"></i> Vista del contribuyente (solo lectura)</h3>'+
    '<p class="text-xs text-slate-500 mb-2">'+esc(activeCli.nombre)+' · '+esc(activeCli.ident)+' · '+esc(activeCli.regimen||'')+'</p>'+
    '<p class="text-xs text-slate-600">'+(typeof mensajeConfianzaCliente==='function'?mensajeConfianzaCliente():'Información de control interno preparada por el despacho contable.')+'</p></div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
    '<div class="panel p-3"><p class="text-[10px] text-slate-500">VENTAS</p><p class="text-lg font-bold">$'+vt.toFixed(2)+'</p></div>'+
    '<div class="panel p-3"><p class="text-[10px] text-slate-500">COMPRAS</p><p class="text-lg font-bold">$'+ct.toFixed(2)+'</p></div>'+
    '<div class="panel p-3"><p class="text-[10px] text-slate-500">SALUD NORMATIVA</p><p class="text-lg font-bold" style="color:'+(salud.color==='verde'?'#047857':salud.color==='rojo'?'#b91c1c':'#b45309')+'">'+salud.score+'%</p></div>'+
    '<div class="panel p-3"><p class="text-[10px] text-slate-500">PRODUCTOS</p><p class="text-lg font-bold">'+(d.productos||[]).length+'</p></div></div>'+
    '<div class="panel mb-3"><h4 class="font-semibold text-sm mb-2">Próximos vencimientos SRI</h4><div id="portalVencimientos"></div></div>'+
    '<div class="panel"><h4 class="font-semibold text-sm mb-2">Estado de controles</h4>'+
    (salud.items||[]).map(function(i){
      return '<div class="text-xs mb-1"><i class="fas '+(i.ok?'fa-check text-emerald-600':'fa-times text-red-600')+'"></i> '+esc(i.txt)+'</div>';
    }).join('')+'</div>';
  try{ window.pintarVencimientosSri('portalVencimientos'); }catch(e){}
};

/* ========== 5. CHECKLIST DECLARACIÓN ========== */
window.rChecklistDeclaracion = function(){
  var root = $('checklistRoot');
  if(!root) return;
  if(!activeCli){ root.innerHTML = '<p class="text-slate-500">Seleccione cliente</p>'; return; }
  var d = ensureCli();
  var now = new Date();
  var am = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var items = [];

  var vs = (d.ventas||[]).filter(function(v){ return String(v.fecha||'').slice(0,7)===am && v.estado!=='ANULADA'; });
  var cs = (d.compras||[]).filter(function(g){ return String(g.fecha||'').slice(0,7)===am; });
  var ivaMal = vs.filter(function(v){ return Math.abs(r2((+v.base||0)+(+v.base0||0)+(+v.iva||0)) - r2(+v.total||0)) > 0.05; });
  items.push({ ok: ivaMal.length===0, txt: ivaMal.length?'ALTA':'OK', txt: ivaMal.length ? ivaMal.length+' ventas con base+IVA ≠ total' : 'Ventas: base+IVA = total' });
  items.push({ ok: true, nivel: 'OK', txt: 'Ventas del periodo: '+vs.length+' · Compras: '+cs.length });

  var retPend = (d.retenciones||[]).filter(function(r){ return String(r.fecha||'').slice(0,7)===am && r.pendienteValores; });
  items.push({ ok: retPend.length===0, nivel: retPend.length?'ALTA':'OK', txt: retPend.length ? retPend.length+' retenciones sin valores' : 'Retenciones con valores' });

  var banc = cs.filter(function(g){ return r2(g.total)>500 && /efectivo/i.test(String(g.pago||'')); });
  items.push({ ok: banc.length===0, nivel: banc.length?'MEDIA':'OK', txt: banc.length ? banc.length+' compras >$500 en efectivo (bancarización)' : 'Bancarización OK' });

  var cerrado = typeof periodoCerrado==='function' ? periodoCerrado(am) : false;
  items.push({ ok: cerrado, nivel: cerrado?'OK':'MEDIA', txt: cerrado ? 'Periodo '+am+' cerrado' : 'Periodo '+am+' aún abierto — cierre antes de declarar' });

  var asientos = (d.asientos||[]).filter(function(a){ return String(a.fecha||'').slice(0,7)===am; });
  var desc = asientos.filter(function(a){
    var td=0,th=0; (a.detalle||[]).forEach(function(l){ td+=+l.debe||0; th+=+l.haber||0; });
    return Math.abs(r2(td)-r2(th))>0.02;
  });
  items.push({ ok: desc.length===0, nivel: desc.length?'ALTA':'OK', txt: desc.length ? desc.length+' asientos descuadrados' : 'Asientos del periodo cuadrados' });

  items.push({ ok: true, nivel: 'INFO', txt: 'Exportar ATS / apoyo F104-F103 desde módulos SRI cuando los valores cuadren' });

  var okN = items.filter(function(i){ return i.ok || i.nivel==='INFO'; }).length;
  root.innerHTML =
    '<div class="panel mb-3"><div class="flex justify-between items-center mb-2">'+
    '<div><h3 class="font-semibold">Periodo '+am+'</h3><p class="text-xs text-slate-500">'+okN+'/'+items.length+' controles favorables</p></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfChecklistDeclaracion()"><i class="fas fa-file-pdf text-red-500"></i> PDF checklist</button></div>'+
    items.map(function(i){
      var c = i.ok ? '#047857' : (i.nivel==='ALTA'?'#b91c1c':'#b45309');
      return '<div class="text-sm mb-1 flex gap-2"><i class="fas '+(i.ok?'fa-check-circle':'fa-exclamation-circle')+'" style="color:'+c+'"></i><span>'+esc(i.txt)+'</span></div>';
    }).join('')+
    '<div class="mt-3 flex gap-2">'+
    '<button type="button" class="btn btn-n btn-sm" onclick="syncCascadaTotal()"><i class="fas fa-sync"></i> Sincronizar todo</button>'+
    '<button type="button" class="btn btn-g btn-sm" onclick="navCli(null,\'cCierre\')"><i class="fas fa-lock"></i> Ir a cierre de mes</button>'+
    '</div></div>';
  window._lastChecklist = items;
  window._lastChecklistPer = am;
};

window.pdfChecklistDeclaracion = function(){
  if(!activeCli || typeof PDFX==='undefined'){ toast('PDF no disponible', true); return; }
  var items = window._lastChecklist || [];
  var doc = PDFX.nuevo({ titulo: 'Checklist declaración mensual', sub: 'Pre-declaración SRI', periodo: window._lastChecklistPer||'' });
  if(!doc) return;
  PDFX.contribuyente(doc);
  PDFX.tabla(doc, ['Estado', 'Control'], items.map(function(i){ return [i.ok?'OK':'REVISAR', i.txt]; }));
  PDFX.firma(doc);
  PDFX.guardar(doc, 'checklist_'+(activeCli.ident||'')+'.pdf', 'PDF checklist generado');
};

/* ========== 6. VENCIMIENTOS 9º DÍGITO ========== */
window.diaVencimientoSri = function(ruc){
  var dig = String(ruc||'').replace(/\D/g,'');
  if(dig.length < 9) return 28;
  var d9 = +dig[8]; // 9º dígito (índice 8)
  // Tabla habitual SRI por 9º dígito (aproximación operativa)
  var map = {0:28,1:10,2:12,3:14,4:16,5:18,6:20,7:22,8:24,9:26};
  return map[d9] != null ? map[d9] : 28;
};

window.pintarVencimientosSri = function(elId){
  var el = $(elId || 'portalVencimientos');
  if(!el || !activeCli) return;
  var dia = window.diaVencimientoSri(activeCli.ident);
  var now = new Date();
  var y = now.getFullYear(), m = now.getMonth(); // 0-11 mes actual; vencimiento es del periodo anterior
  var venc = new Date(y, m, Math.min(dia, 28));
  if(now.getDate() > dia) venc = new Date(y, m+1, Math.min(dia, 28));
  var per = new Date(y, m-1, 1);
  var perTxt = per.toLocaleDateString('es-EC',{month:'long', year:'numeric'});
  el.innerHTML =
    '<p class="text-sm">9º dígito RUC → día de vencimiento orientativo: <b>'+dia+'</b></p>'+
    '<p class="text-sm mt-1">Próximo vencimiento IVA/retenciones (periodo <b>'+perTxt+'</b>): <b>'+venc.toLocaleDateString('es-EC')+'</b></p>'+
    '<p class="text-[11px] text-slate-500 mt-1">Confirme siempre en el calendario oficial del SRI según régimen y obligaciones del RUC.</p>';
};

/* ========== 7. RESERVA DE STOCK EN OP ========== */
var _crearOP = window.crearOrdenProduccion;
window.crearOrdenProduccion = function(){
  var d = ensureCli();
  if(!d) return;
  var fichaId = ($('opFicha')||{}).value;
  var cant = +(($('opCant')||{}).value||0);
  var ficha = (d.fichasCosto||[]).find(function(f){ return String(f.id)===String(fichaId); });
  if(!ficha || !(cant>0)){
    if(typeof _crearOP==='function') return _crearOP.apply(this, arguments);
    return;
  }
  // Reservar componentes
  d.reservasStock = d.reservasStock || [];
  var reservas = [];
  var ok = true;
  (ficha.componentes||[]).forEach(function(c){
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    var need = r2((+c.cant||0)*cant);
    var reservado = d.reservasStock.filter(function(r){ return r.prodId==c.prodId && r.estado==='ACTIVA'; }).reduce(function(s,r){ return s+(+r.cant||0); },0);
    var disponible = r2((p ? (+p.stock||0) : 0) - reservado);
    if(disponible < need){ ok = false; toast('Stock insuficiente (con reservas) de '+(p?p.nom:c.prodId)+': hay '+disponible+', necesita '+need, true); }
    else reservas.push({ prodId: c.prodId, cant: need, p: p });
  });
  if(!ok) return;

  if(typeof _crearOP === 'function') _crearOP.apply(this, arguments);

  // Registrar reservas ligadas a última orden
  var op = (d.ordenesProd||[])[(d.ordenesProd||[]).length-1];
  if(op){
    reservas.forEach(function(r){
      d.reservasStock.push({
        id: Date.now()+Math.random(),
        ordenId: op.id, prodId: r.prodId, cant: r.cant,
        estado: op.estado==='TERMINADA' ? 'CONSUMIDA' : 'ACTIVA',
        fecha: op.fecha
      });
      if(op.estado==='TERMINADA' && r.p){
        window.registrarKardex(r.prodId, 'SA', r.cant, +r.p.costo||0, 'OP#'+op.id+' consumo', op.fecha);
      }
    });
    if(op.ptId && op.estado==='TERMINADA'){
      var pt = (d.productos||[]).find(function(x){ return String(x.id)===String(op.ptId); });
      if(pt) window.registrarKardex(pt.id, 'EN', op.cant, +op.costoUnit||+pt.costo||0, 'OP#'+op.id+' PT', op.fecha);
    }
  }
  if(typeof sv==='function') sv();
};

/* ========== 9. RESPALDO VERSIONADO POR CLIENTE ========== */
window.respaldoClienteVersionado = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  try{
    var payload = {
      version: '9.0',
      fecha: new Date().toISOString(),
      cliente: { id: activeCli.id, nombre: activeCli.nombre, ident: activeCli.ident, regimen: activeCli.regimen },
      contData: activeCli.contData
    };
    var key = 'javtefa_bk_'+activeCli.ident+'_'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
    try{ localStorage.setItem(key, JSON.stringify(payload)); }catch(e){}
    // limpiar viejos del mismo cliente (dejar 10)
    var keys = (window.ERPStorage?ERPStorage.keys():Object.keys(localStorage)).filter(function(k){ return k.indexOf('javtefa_bk_'+activeCli.ident+'_')===0; }).sort();
    while(keys.length > 10){ localStorage.removeItem(keys.shift()); }
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'respaldo_'+activeCli.ident+'_'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a); a.click(); a.remove();
    if(typeof bitAudit==='function') bitAudit('Respaldo cliente', activeCli.ident);
    toast('Respaldo versionado descargado');
  }catch(e){ toast('Error al respaldar', true); }
};

/* ========== 10. PANEL SALUD CLIENTE ========== */
window.saludCliente = function(){
  if(!activeCli) return { score:0, color:'rojo', items:[] };
  var items = [];
  if(typeof checklistPreCierre === 'function'){
    var now = new Date();
    items = checklistPreCierre(now.getFullYear(), now.getMonth()+1) || [];
  }
  if(typeof window._lastChecklist === 'object' && window._lastChecklist && !items.length){
    items = window._lastChecklist;
  }
  // minimal if empty
  if(!items.length){
    var d = activeCli.contData||{};
    items.push({ ok: (d.ventas||[]).length>0, nivel:'MEDIA', txt: 'Ventas cargadas: '+(d.ventas||[]).length });
    items.push({ ok: (d.compras||[]).length>0, nivel:'MEDIA', txt: 'Compras cargadas: '+(d.compras||[]).length });
  }
  var ok = items.filter(function(i){ return i.ok; }).length;
  var alta = items.filter(function(i){ return !i.ok && i.nivel==='ALTA'; }).length;
  var score = items.length ? Math.round(ok/items.length*100) : 100;
  var color = alta ? 'rojo' : (score < 80 ? 'ambar' : 'verde');
  return { score: score, color: color, items: items, alta: alta, ok: ok, total: items.length };
};

window.pintarPanelSaludCliente = function(){
  if(!activeCli) return;
  var sec = $('sec-cDash');
  if(!sec) return;
  var s = window.saludCliente();
  var el = $('panelSaludV90');
  if(!el){
    el = document.createElement('div');
    el.id = 'panelSaludV90';
    el.className = 'panel mb-3';
    sec.insertBefore(el, sec.children[1]||null);
  }
  var col = s.color==='verde'?'#047857':(s.color==='rojo'?'#b91c1c':'#b45309');
  var bg = s.color==='verde'?'#ecfdf5':(s.color==='rojo'?'#fef2f2':'#fffbeb');
  el.style.borderLeft = '4px solid '+col;
  el.style.background = bg;
  el.innerHTML =
    '<div class="flex flex-wrap justify-between gap-2 items-center">'+
    '<div><h3 class="font-semibold text-sm text-navy-800"><i class="fas fa-heartbeat"></i> Salud del cliente</h3>'+
    '<p class="text-xs text-slate-600">'+s.ok+'/'+s.total+' controles OK · '+s.alta+' críticos</p></div>'+
    '<div class="text-2xl font-extrabold" style="color:'+col+'">'+s.score+'%</div></div>'+
    '<div class="mt-2 grid grid-cols-1 md:grid-cols-2 gap-1">'+
    s.items.slice(0,8).map(function(i){
      return '<div class="text-[11px]"><i class="fas '+(i.ok?'fa-check text-emerald-600':'fa-times text-red-600')+'"></i> '+esc(i.txt)+'</div>';
    }).join('')+'</div>'+
    '<div class="mt-2 flex flex-wrap gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cChecklist\')">Checklist declaración</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="respaldoClienteVersionado()"><i class="fas fa-download"></i> Respaldo cliente</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="syncCascadaTotal()"><i class="fas fa-sync"></i> Sync total</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="navCli(null,\'cPortal\')">Portal cliente</button>'+
    '</div>';
};

/* ========== HOOKS ========== */
var _nav90 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav90 === 'function' ? _nav90.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='cDash'){ window.pintarPanelSaludCliente(); window.pintarVencimientosSri && null; }
      if(s==='cKardex') window.rKardex();
      if(s==='cChecklist') window.rChecklistDeclaracion();
      if(s==='cPortal') window.rPortalCliente();
      if(s==='cProduccion' || s==='cComp') { /* keep */ }
    }catch(err){ console.warn(err); }
  }, 100);
  return r;
};

var _rDash90 = window.rCliDash;
window.rCliDash = function(){
  var r = typeof _rDash90 === 'function' ? _rDash90.apply(this, arguments) : undefined;
  setTimeout(function(){ try{ window.pintarPanelSaludCliente(); }catch(e){} }, 80);
  return r;
};

var _entrar90 = window.entrarCliente;
window.entrarCliente = function(){
  var r = typeof _entrar90 === 'function' ? _entrar90.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.pintarPanelSaludCliente();
      window.autoBackupConfianza && window.autoBackupConfianza();
    }catch(e){}
  }, 250);
  return r;
};

console.log('JAVTEFA ERP v9.0 · 10 mejoras integradas (prorrateo, sync, kárdex, portal, checklist, vencimientos, reservas, PDFX, respaldo, salud)');
})();
