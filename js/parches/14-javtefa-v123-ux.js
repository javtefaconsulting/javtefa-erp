/* js/parches/14-javtefa-v123-ux.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 37047-37483 id=javtefa-v123-ux ==== */
/* ===== JAVTEFA v10.23 · UX: un solo editar venta · buscador kárdex · baja sin inputs apilados + editar/eliminar baja ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
var r2 = function(n){ return Math.round((+n||0)*100)/100; };
function D(){
  try{ if(window.activeCli && window.activeCli.contData) return window.activeCli.contData; }catch(e){}
  try{ if(typeof activeCli!=='undefined' && activeCli && activeCli.contData) return activeCli.contData; }catch(e){}
  return null;
}

/* ========== 1) Un solo botón "Editar venta" ========== */
function limpiarBotonesEditarDuplicados(){
  var tb = $('ventasTabla');
  if(!tb) return;
  tb.querySelectorAll('tr').forEach(function(tr){
    var cell = tr.querySelector('td:last-child');
    if(!cell) return;
    var pens = cell.querySelectorAll('button[title*="Editar"], button.v101-edit, button[onclick*="editarVenta"]');
    // también botones con solo icono pen sin title claro
    var allBtn = cell.querySelectorAll('button.btn-o');
    var editBtns = [];
    allBtn.forEach(function(b){
      var oc = b.getAttribute('onclick')||'';
      var ti = b.getAttribute('title')||'';
      var html = b.innerHTML||'';
      if(/editarVenta/i.test(oc) || /Editar venta/i.test(ti) || (b.classList.contains('v101-edit')) ||
         (/fa-pen|fa-edit/.test(html) && !/Nota|crédito|cliente|Completar/i.test(ti+oc+html))){
        editBtns.push(b);
      }
    });
    // dejar solo el primero
    for(var i = 1; i < editBtns.length; i++){
      try{ editBtns[i].remove(); }catch(e){}
    }
  });
}

// Desactivar inyección duplicada de v10.1
if(typeof window.uiEditVenta === 'function'){
  window.uiEditVenta = function(){ limpiarBotonesEditarDuplicados(); };
}

// Tras rVentas e inyecciones: limpiar
var _rV = window.rVentas;
if(typeof _rV === 'function' && !_rV._v123){
  window.rVentas = function(){
    var r = _rV.apply(this, arguments);
    setTimeout(function(){
      try{
        if(typeof window.javtefaInyectarBtnEditarVentas === 'function') window.javtefaInyectarBtnEditarVentas();
      }catch(e){}
      limpiarBotonesEditarDuplicados();
    }, 50);
    setTimeout(limpiarBotonesEditarDuplicados, 400);
    return r;
  };
  window.rVentas._v123 = true;
}

// La inyección original: marcar y no duplicar
var _iny = window.javtefaInyectarBtnEditarVentas;
if(typeof _iny === 'function' && !_iny._v123){
  window.javtefaInyectarBtnEditarVentas = function(){
    var tb = $('ventasTabla');
    if(!tb || !D()) return;
    tb.querySelectorAll('tr').forEach(function(tr){
      var cell = tr.querySelector('td:last-child');
      if(!cell) return;
      if(cell.querySelector('.v123-edit, .v101-edit, button[onclick*="editarVenta"]')) return;
      var delBtn = cell.querySelector('button[onclick*="delVenta"]');
      var m = delBtn && /delVenta\(([^)]+)\)/.exec(delBtn.getAttribute('onclick')||'');
      if(!m){
        var prevBtn = cell.querySelector('button[onclick*="verFactura"], button[onclick*="previewVenta"]');
        m = prevBtn && /(verFactura|previewVenta)\(([^)]+)\)/.exec(prevBtn.getAttribute('onclick')||'');
        if(m) m = [m[0], m[2]];
      }
      if(!m) return;
      var id = m[1];
      var v = (D().ventas||[]).find(function(x){ return String(x.id)===String(id); });
      if(!v || v.estado==='ANULADA') return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-o btn-sm v123-edit';
      btn.title = 'Editar venta';
      btn.innerHTML = '<i class="fas fa-pen"></i>';
      btn.onclick = function(ev){ ev.stopPropagation(); window.editarVenta(id); };
      if(delBtn) cell.insertBefore(btn, delBtn);
      else cell.appendChild(btn);
    });
    limpiarBotonesEditarDuplicados();
  };
  window.javtefaInyectarBtnEditarVentas._v123 = true;
}

/* ========== 2) Kárdex: buscador tipo facturación (no lista completa) ========== */
var _kxFiltro = { id: '', label: '' };

window.rKardex = function(){
  var root = $('kardexRoot');
  if(!root) return;
  var d = D();
  if(!d){ root.innerHTML = '<p class="text-slate-500">Seleccione cliente</p>'; return; }

  var fil = _kxFiltro.id || '';
  var rows = (d.kardex||[]).filter(function(k){ return !fil || String(k.prodId)===String(fil); }).slice().reverse();

  root.innerHTML =
    '<div class="panel mb-3 flex flex-wrap gap-2 items-end">'+
    '<div style="min-width:280px;flex:1;max-width:420px">'+
      '<label class="lbl">Buscar producto</label>'+
      '<input id="kxSearch" class="inp text-xs" autocomplete="off" placeholder="🔍 Código, barras o nombre… (vacío = todos)" value="'+esc(_kxFiltro.label)+'">'+
      '<input type="hidden" id="kxProd" value="'+esc(fil)+'">'+
    '</div>'+
    '<button type="button" class="btn btn-o btn-sm" id="kxClearFil" title="Ver todos"><i class="fas fa-times"></i> Todos</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="pdfKardex()"><i class="fas fa-file-pdf text-red-500"></i> PDF kárdex</button>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="rebuildKardexFromProductos()"><i class="fas fa-sync"></i> Reconstruir desde productos</button>'+
    (typeof window.repararKardexHistoricoVentas==='function'?'<button type="button" class="btn btn-o btn-sm" onclick="repararKardexHistoricoVentas()"><i class="fas fa-history"></i> Reparar salidas</button>':'')+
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
    }).join('') : '<tr><td colspan="12" class="text-slate-400">Sin movimientos'+(fil?' para el producto filtrado':'')+'.</td></tr>')+
    '</tbody></table></div>';

  var inp = $('kxSearch');
  if(inp && typeof window.javtefaAttachProdSearch === 'function'){
    window.javtefaAttachProdSearch(inp, function(p){
      _kxFiltro.id = String(p.id);
      _kxFiltro.label = (p.cod||'')+' — '+(p.nom||'');
      window.rKardex();
    }, { placeholder: '🔍 Código, barras o nombre…' });
  } else if(inp){
    // fallback: filtrar por texto al escribir
    inp.addEventListener('input', function(){
      var q = inp.value.trim().toLowerCase();
      if(!q){ _kxFiltro = {id:'', label:''}; window.rKardex(); return; }
      var p = (d.productos||[]).find(function(x){
        return String(x.cod||'').toLowerCase().indexOf(q)>=0 || String(x.nom||'').toLowerCase().indexOf(q)>=0;
      });
      if(p){ _kxFiltro = { id:String(p.id), label:(p.cod||'')+' — '+(p.nom||'') }; window.rKardex(); }
    });
  }
  var clr = $('kxClearFil');
  if(clr) clr.onclick = function(){ _kxFiltro = {id:'', label:''}; window.rKardex(); };
};

/* ========== 3) Baja: un solo buscador (sin apilar) + editar/eliminar ========== */
window.bjEditId = null;

function ensureBajaSearchOnce(){
  var sel = $('bjProd');
  if(!sel) return;
  // eliminar buscadores apilados previos
  var parent = sel.parentElement;
  if(!parent) return;
  parent.querySelectorAll('input.up-prod-search, input#bjProd_search, .bj-search-wrap').forEach(function(el){
    try{ el.remove(); }catch(e){}
  });
  // quitar wraps vacíos extra
  parent.querySelectorAll('div').forEach(function(div){
    if(div.querySelector && div.querySelector('#bjProd')) return;
    if(!div.querySelector('input') && !div.querySelector('select')) try{ div.remove(); }catch(e){}
  });

  sel.style.display = 'none';
  sel.dataset.upgraded = '1';

  var wrap = document.createElement('div');
  wrap.className = 'bj-search-wrap';
  wrap.style.cssText = 'position:relative;width:100%';
  var inp = document.createElement('input');
  inp.type = 'text';
  inp.id = 'bjProd_search';
  inp.className = 'inp text-xs up-prod-search';
  inp.autocomplete = 'off';
  inp.placeholder = '🔍 Buscar producto a dar de baja…';
  if(sel.value){
    var opt = sel.options[sel.selectedIndex];
    if(opt) inp.value = opt.textContent || '';
  }
  wrap.appendChild(inp);
  parent.insertBefore(wrap, sel);

  if(typeof window.javtefaAttachProdSearch === 'function'){
    window.javtefaAttachProdSearch(inp, function(p){
      // asegurar option
      var found = false;
      for(var i=0;i<sel.options.length;i++){
        if(String(sel.options[i].value)===String(p.id)){ found=true; break; }
      }
      if(!found){
        var o = document.createElement('option');
        o.value = p.id;
        o.textContent = (p.cod||'')+' — '+(p.nom||'')+' (stock: '+(+p.stock||0)+')';
        sel.appendChild(o);
      }
      sel.value = String(p.id);
      inp.value = (p.cod||'')+' — '+(p.nom||'')+' (stock: '+(+p.stock||0)+')';
    });
  }
}

// fillBajaProd: repoblar select y un solo search
var _fillB = window.fillBajaProd;
window.fillBajaProd = function(){
  var s = $('bjProd');
  if(s){
    s.dataset.upgraded = '';
    var d = D();
    if(d){
      s.innerHTML = (d.productos||[]).map(function(p){
        return '<option value="'+p.id+'">'+esc(p.cod||'')+' — '+esc(p.nom)+' (stock: '+(+p.stock||0)+')</option>';
      }).join('') || '<option value="">Sin productos</option>';
    }
  }
  // limpiar apilados y crear uno
  setTimeout(ensureBajaSearchOnce, 30);
};

window.svBaja = function(){
  var d = D();
  if(!d) return;
  var prodId = +(($('bjProd')||{}).value||0);
  var cant = +(($('bjCant')||{}).value||0);
  var fecha = ($('bjFecha')||{}).value || new Date().toISOString().slice(0,10);
  var motivo = ($('bjMotivo')||{}).value || 'Merma / deterioro';
  var obs = ($('bjObs')||{}).value || '';
  var p = (d.productos||[]).find(function(x){ return x.id===prodId || String(x.id)===String(prodId); });
  if(!p || cant<=0){ T('Seleccione producto y cantidad', true); return; }

  d.bajas = d.bajas || [];
  var editId = window.bjEditId;

  if(editId){
    // Editar baja existente: revertir anterior y aplicar nueva
    var old = d.bajas.find(function(x){ return x.id==editId; });
    if(!old){ window.bjEditId=null; }
    else {
      var pOld = (d.productos||[]).find(function(x){ return x.id==old.prodId; });
      if(pOld){
        var a0 = +pOld.stock||0;
        pOld.stock = r2(a0 + (+old.cant||0)); // devolver
        try{
          if(window.JAV_INV && JAV_INV.kardexAjuste) JAV_INV.kardexAjuste(pOld, a0, 'Reverso baja #'+old.id, fecha, 'baja_reverso');
        }catch(e){}
        (pOld.movimientos=pOld.movimientos||[]).push({fecha:fecha, tipo:'reverso_baja', antes:a0, despues:pOld.stock, cant:+old.cant, motivo:'Edición baja', usuario:(typeof curUser!=='undefined'?curUser:'')});
      }
      // quitar asiento viejo si hay ref
      try{
        if(old.asientoId && d.asientos) d.asientos = d.asientos.filter(function(a){ return a.id!==old.asientoId && a.ref!==('baja-'+old.id); });
      }catch(e){}
    }
  }

  if(cant > (+p.stock||0)){ T('Cantidad supera el stock disponible ('+p.stock+')', true); return; }
  var antes = +p.stock||0;
  p.stock = r2(antes - cant);
  try{
    if(window.JAV_INV && JAV_INV.kardexAjuste) JAV_INV.kardexAjuste(p, antes, 'Baja de inventario · '+motivo, fecha, 'baja');
    (p.movimientos=p.movimientos||[]).push({fecha:fecha, tipo:'baja', antes:antes, despues:p.stock, cant:cant, motivo:motivo, usuario:(typeof curUser!=='undefined'?curUser:'')});
  }catch(e){}
  var costo = r2(cant * (+p.costo||0));

  if(editId){
    var bx = d.bajas.find(function(x){ return x.id==editId; });
    if(bx){
      Object.assign(bx, { fecha:fecha, prodId:p.id, prodNom:p.nom, cant:cant, motivo:motivo, obs:obs, costo:costo, usuario:(typeof curUser!=='undefined'?curUser:'') });
    }
    window.bjEditId = null;
    var btn = document.querySelector('#sec-cBaja button.btn-n');
    if(btn) btn.innerHTML = '<i class="fas fa-box-open"></i> Registrar baja';
    T('Baja actualizada');
  } else {
    var nid = (typeof nId==='function') ? nId(d.bajas) : Date.now();
    var rec = { id:nid, fecha:fecha, prodId:p.id, prodNom:p.nom, cant:cant, motivo:motivo, obs:obs, costo:costo, usuario:(typeof curUser!=='undefined'?curUser:'') };
    d.bajas.push(rec);
    try{
      if(typeof postAsiento==='function'){
        rec.asientoId = postAsiento(fecha, 'Baja inventario: '+p.nom+' · '+motivo, [
          {cuenta:'Gasto Administrativo', debe:costo, haber:0},
          {cuenta:'Inventario', debe:0, haber:costo}
        ], 'baja-'+nid);
      }
    }catch(e){}
    T('Baja registrada · Stock actualizado');
  }

  try{ if(typeof bit==='function') bit('Baja inventario', p.nom+' x'+cant); }catch(e){}
  try{ if(typeof sv==='function') sv(); }catch(e){}
  window.rBajas();
  window.fillBajaProd();
  // limpiar form
  if($('bjCant')) $('bjCant').value = 1;
  if($('bjObs')) $('bjObs').value = '';
  if($('bjProd_search')) $('bjProd_search').value = '';
  if($('bjProd')) $('bjProd').value = '';
};

window.editarBaja = function(id){
  var d = D(); if(!d) return;
  var b = (d.bajas||[]).find(function(x){ return x.id==id; });
  if(!b){ T('Baja no encontrada', true); return; }
  window.bjEditId = id;
  if($('bjFecha')) $('bjFecha').value = b.fecha || '';
  if($('bjCant')) $('bjCant').value = b.cant || 1;
  if($('bjMotivo')) $('bjMotivo').value = b.motivo || 'Merma / deterioro';
  if($('bjObs')) $('bjObs').value = b.obs || '';
  // producto
  window.fillBajaProd();
  setTimeout(function(){
    if($('bjProd')) $('bjProd').value = String(b.prodId);
    var p = (d.productos||[]).find(function(x){ return x.id==b.prodId; });
    if($('bjProd_search') && p) $('bjProd_search').value = (p.cod||'')+' — '+(p.nom||'')+' (stock: '+(+p.stock||0)+')';
  }, 80);
  var btn = document.querySelector('#sec-cBaja button.btn-n');
  if(btn) btn.innerHTML = '<i class="fas fa-save"></i> Guardar cambios de baja';
  T('Editando baja #'+id+' · al guardar se revierte el stock anterior y aplica el nuevo');
  try{ document.getElementById('sec-cBaja').scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){}
};

window.eliminarBaja = function(id){
  var d = D(); if(!d) return;
  var b = (d.bajas||[]).find(function(x){ return x.id==id; });
  if(!b){ T('Baja no encontrada', true); return; }
  if(!confirm('¿Eliminar esta baja y devolver '+b.cant+' de «'+b.prodNom+'» al stock?')) return;
  var p = (d.productos||[]).find(function(x){ return x.id==b.prodId; });
  if(p){
    var a0 = +p.stock||0;
    p.stock = r2(a0 + (+b.cant||0));
    try{
      if(window.JAV_INV && JAV_INV.kardexAjuste) JAV_INV.kardexAjuste(p, a0, 'Eliminación baja #'+b.id, b.fecha||new Date().toISOString().slice(0,10), 'baja_elim');
    }catch(e){}
    (p.movimientos=p.movimientos||[]).push({fecha:new Date().toISOString().slice(0,10), tipo:'reverso_baja', antes:a0, despues:p.stock, cant:+b.cant, motivo:'Eliminación baja', usuario:(typeof curUser!=='undefined'?curUser:'')});
  }
  try{
    if(b.asientoId && d.asientos) d.asientos = d.asientos.filter(function(a){ return a.id!==b.asientoId && a.ref!==('baja-'+b.id); });
  }catch(e){}
  d.bajas = (d.bajas||[]).filter(function(x){ return x.id!=id; });
  if(window.bjEditId == id) window.bjEditId = null;
  try{ if(typeof sv==='function') sv(); }catch(e){}
  window.rBajas();
  window.fillBajaProd();
  T('Baja eliminada · stock devuelto');
};

window.rBajas = function(){
  var d = D(); if(!d) return;
  var tb = $('bajaTabla'); if(!tb) return;
  var list = (d.bajas||[]).slice().reverse();
  tb.innerHTML = list.map(function(b){
    return '<tr><td>'+esc(b.fecha)+'</td><td>'+esc(b.prodNom)+'</td><td>'+b.cant+'</td>'+
      '<td class="text-xs">'+esc(b.motivo)+'</td><td>'+(typeof fM==='function'?fM(b.costo):('$'+r2(b.costo).toFixed(2)))+'</td>'+
      '<td class="text-xs">'+esc(b.obs||'—')+'</td><td class="text-xs">'+esc(b.usuario||'')+'</td>'+
      '<td class="whitespace-nowrap">'+
        '<button type="button" class="btn btn-o btn-sm" title="Editar" onclick="editarBaja('+b.id+')"><i class="fas fa-pen"></i></button> '+
        '<button type="button" class="btn btn-d btn-sm" title="Eliminar y devolver stock" onclick="eliminarBaja('+b.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('') || '<tr><td colspan="8" class="text-slate-400 text-sm">Sin bajas registradas</td></tr>';
};

/* Nav: al entrar a baja / kárdex */
var _nav = window.navCli;
if(typeof _nav === 'function' && !_nav._v123){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    setTimeout(function(){
      try{
        if(s === 'cBaja'){
          window.fillBajaProd();
          window.rBajas();
          if($('bjFecha') && !$('bjFecha').value) $('bjFecha').value = new Date().toISOString().slice(0,10);
        }
        if(s === 'cKardex') window.rKardex();
        if(s === 'cFact') setTimeout(limpiarBotonesEditarDuplicados, 200);
      }catch(err){}
    }, 180);
    return r;
  };
  window.navCli._v123 = true;
}

// Desactivar upgrade select que apilaba inputs en baja
window.javtefaUpgradeProdSelect = function(selectId, opts){
  if(selectId === 'bjProd'){ ensureBajaSearchOnce(); return; }
  // otros selects: comportamiento anterior si existe
  var sel = $(selectId);
  if(!sel || sel.dataset.upgraded === '1') return;
  if(sel.tagName !== 'SELECT') return;
  sel.dataset.upgraded = '1';
  sel.style.display = 'none';
  var parent = sel.parentElement;
  if(!parent) return;
  parent.querySelectorAll('#'+selectId+'_search').forEach(function(x){ try{x.remove()}catch(e){} });
  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;flex:1;min-width:200px';
  var inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'inp text-xs up-prod-search';
  inp.id = selectId + '_search';
  inp.placeholder = (opts&&opts.placeholder) || '🔍 Buscar producto…';
  if(sel.value){
    var opt = sel.options[sel.selectedIndex];
    if(opt) inp.value = opt.textContent || '';
  }
  wrap.appendChild(inp);
  parent.insertBefore(wrap, sel);
  if(typeof window.javtefaAttachProdSearch === 'function'){
    window.javtefaAttachProdSearch(inp, function(p){
      var found = false;
      for(var i=0;i<sel.options.length;i++){ if(String(sel.options[i].value)===String(p.id)){ found=true; break; } }
      if(!found){
        var o = document.createElement('option');
        o.value = p.id;
        o.textContent = (p.cod||'')+' — '+(p.nom||'')+' (stock: '+(+p.stock||0)+')';
        sel.appendChild(o);
      }
      sel.value = String(p.id);
      inp.value = (p.cod||'')+' — '+(p.nom||'')+' (stock: '+(+p.stock||0)+')';
      try{ sel.dispatchEvent(new Event('change', {bubbles:true})); }catch(e){}
    });
  }
};

setTimeout(limpiarBotonesEditarDuplicados, 1500);
console.log('JAVTEFA v10.23 · editar venta único · kárdex con buscador · baja editable sin inputs apilados');
})();
