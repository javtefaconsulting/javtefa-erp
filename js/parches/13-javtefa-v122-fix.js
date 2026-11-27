/* js/parches/13-javtefa-v122-fix.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 36562-37045 id=javtefa-v122-fix ==== */
/* ===== JAVTEFA v10.22 · Fix doble inventario en compras + buscador universal de productos =====
 * 1) ensureProductoFromCompra idempotente (no multiplica stock al reclicar "Aplicar y contabilizar")
 * 2) setClasif + setTipo no aplican inventario dos veces en el mismo clic
 * 3) Buscador tipo facturación (JAV_PB) en Baja de inventarios y selects de producto
 */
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
function norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim(); }

/* ========== 1) Inventario desde compra: UNA sola vez por compra+producto ========== */
window.ensureProductoFromCompra = function(g){
  if(!g || !D()) return null;
  var d = D();
  var cl = (typeof clasifDe === 'function') ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
  if(cl !== 'NEGOCIO') return null;

  var tipoG = String(g.tipoGasto || '');
  var esInv = /inventario|mercader|materia\s*prima|producto|costo\s*de\s*venta/i.test(tipoG)
    || g.afectaInventario === true;
  // Si no es tipo inventario y no hay líneas detalladas, no tocar stock
  if(!esInv && !(g.lineas && g.lineas.length)) return null;
  // Si el usuario eligió tipo Inventario / mercadería → sí aplicar
  if(!esInv && g.lineas && g.lineas.length){
    // solo aplicar si tipoGasto sugiere inventario
    if(!/inventario|mercader|materia|producto/i.test(tipoG) && !g.afectaInventario) return null;
  }

  d.productos = d.productos || [];
  d.kardex = d.kardex || [];

  // Ya aplicada completamente esta compra
  if(g.inventarioAplicado || g._invAplicado){
    // Verificar si realmente hay movimientos; si no, permitir reintento limpio
    var hasMov = (d.productos||[]).some(function(p){
      return (p.movimientos||[]).some(function(m){ return String(m.compraId)===String(g.id) && /entrada/i.test(String(m.tipo||'')); });
    });
    if(hasMov){
      T('Esta compra ya cargó inventario (no se duplica stock)', false);
      return null;
    }
  }

  var lineas = (g.lineas && g.lineas.length) ? g.lineas : [{
    descripcion: (g.prov || 'Compra') + ' · ' + (g.num || ''),
    cant: 1,
    precio: r2((+g.base||0)+(+g.base0||0)) || r2(g.total),
    codigo: g.num || ('C'+g.id)
  }];

  var created = [];
  var nAdd = 0;

  lineas.forEach(function(ln, idx){
    var cod = String(ln.codigo || ln.cod || ln.codigoPrincipal || ln.codPrincipal || ('CMP-'+g.id+'-'+idx)).slice(0, 32);
    var nom = String(ln.descripcion || ln.nom || ln.nombre || ln.desc || ('Ítem compra '+g.num)).slice(0, 120);
    var cant = +ln.cant || +ln.cantidad || 1;
    if(cant <= 0) return;
    var costo = +ln.precio || +ln.pvp || +ln.precioUnitario || +ln.punit || r2(((+g.base||0)+(+g.base0||0)) / Math.max(cant,1));
    var tipoInv = g.tipoInventario || 'MERCADERIA';
    if(/materia|tela|insumo|mp/i.test(nom + tipoG)) tipoInv = 'MATERIA_PRIMA';
    if(/terminado|prenda|pt\b/i.test(nom + tipoG)) tipoInv = 'PRODUCTO_TERMINADO';

    // Buscar producto existente
    var p = d.productos.find(function(x){ return String(x.cod||'') === cod; });
    if(!p) p = d.productos.find(function(x){ return norm(x.nom) === norm(nom) && (x.tipoInv||'MERCADERIA') === tipoInv; });

    if(!p){
      p = {
        id: (typeof nId === 'function') ? nId(d.productos) : (Date.now()+idx),
        cod: cod,
        nom: nom,
        tipoInv: tipoInv,
        stock: 0,
        min: 0,
        costo: costo,
        precio: 0,
        pvp: 0,
        iva: (+g.iva > 0) ? 15 : 0,
        estado: 'ACTIVO',
        movimientos: []
      };
      d.productos.push(p);
    }

    // ¿Ya entró esta compra para este producto?
    p.movimientos = p.movimientos || [];
    var yaMov = p.movimientos.some(function(m){
      return String(m.compraId) === String(g.id) && /entrada/i.test(String(m.tipo||''));
    });
    var yaKx = (d.kardex||[]).some(function(k){
      return String(k.prodId) === String(p.id) && k.tipo === 'EN' &&
        (String(k.glosa||'').indexOf(String(g.num||g.id)) >= 0) &&
        Math.abs((+k.enU||+k.cant||0) - cant) < 0.0001;
    });
    if(yaMov || yaKx){
      // no sumar de nuevo
      return;
    }

    var antes = +p.stock || 0;
    p.stock = r2(antes + cant);
    if(costo > 0) p.costo = costo;
    p.movimientos.push({
      fecha: g.fecha,
      tipo: 'entrada_compra',
      antes: antes,
      despues: p.stock,
      cant: cant,
      costoUnit: costo,
      motivo: 'Compra '+(g.num||g.id)+' · '+(g.prov||''),
      compraId: g.id,
      usuario: (typeof curUser !== 'undefined' ? curUser : 'sistema')
    });
    if(typeof window.registrarKardex === 'function'){
      try{
        window.registrarKardex(p.id, 'EN', cant, costo || +p.costo || 0, 'Compra '+(g.num||g.id)+(g.prov?' · '+g.prov:''), g.fecha);
      }catch(e){ console.warn(e); }
    }
    nAdd++;
    created.push(p);
  });

  if(nAdd > 0){
    g.inventarioAplicado = true;
    g._invAplicado = true;
    T('Inventario: +'+nAdd+' línea(s) desde compra '+(g.num||''));
  } else if(g.inventarioAplicado || g._invAplicado){
    T('Inventario de esta compra ya estaba registrado');
  }
  return created;
};

/* Evitar doble llamada setClasif + setTipo en el mismo clic */
var _invLock = {};
function aplicarInvSeguro(g, reason){
  if(!g) return;
  var key = String(g.id);
  var now = Date.now();
  if(_invLock[key] && (now - _invLock[key]) < 1500) return; // ventana anti-doble
  _invLock[key] = now;
  try{ window.ensureProductoFromCompra(g); }catch(e){ console.warn(e); }
  try{ if(typeof sv==='function') sv(); }catch(e){}
  try{ if(typeof rInventario==='function') rInventario(); }catch(e){}
  try{ if(typeof rKardex==='function') rKardex(); }catch(e){}
}

// Re-envolver setClasif / setTipo sin duplicar
(function(){
  var _sc = window.setClasifCompra;
  window.setClasifCompra = function(id, val){
    var r = typeof _sc === 'function' ? _sc.apply(this, arguments) : undefined;
    try{
      var g = (D().compras||[]).find(function(x){ return x.id==id || String(x.id)===String(id); });
      if(g && val === 'NEGOCIO'){
        var tg = String(g.tipoGasto||'');
        if(/inventario|mercader|materia|producto|costo\s*de\s*venta/i.test(tg) || g.afectaInventario){
          aplicarInvSeguro(g, 'clasif');
        }
      }
    }catch(e){ console.warn(e); }
    return r;
  };

  var _st = window.setTipoGastoCompra;
  window.setTipoGastoCompra = function(id, val){
    var r = typeof _st === 'function' ? _st.apply(this, arguments) : undefined;
    try{
      var g = (D().compras||[]).find(function(x){ return x.id==id || String(x.id)===String(id); });
      if(g && /inventario|mercader|materia|producto|costo\s*de\s*venta/i.test(String(val||''))){
        g.afectaInventario = true;
        g.tipoGasto = val;
        if((typeof clasifDe==='function' ? clasifDe(g) : g.clasificacion) === 'NEGOCIO'){
          aplicarInvSeguro(g, 'tipo');
        }
      }
    }catch(e){}
    return r;
  };
})();

/* Utilidad: corregir stock inflado por aplicaciones repetidas de UNA compra
 * Resta las entradas duplicadas de movimientos con el mismo compraId */
window.repararStockComprasDuplicadas = function(){
  var d = D();
  if(!d){ T('Seleccione cliente', true); return; }
  if(!confirm('Detectar y corregir entradas de compra duplicadas en stock y kárdex?\n\nSe conservará UNA entrada por compra+producto y se ajustará el stock.')) return;

  var nFix = 0;
  (d.productos||[]).forEach(function(p){
    var movs = p.movimientos || [];
    var byCompra = {};
    movs.forEach(function(m, idx){
      if(!m.compraId || !/entrada/i.test(String(m.tipo||''))) return;
      var k = String(m.compraId);
      if(!byCompra[k]) byCompra[k] = [];
      byCompra[k].push({ m: m, idx: idx });
    });
    Object.keys(byCompra).forEach(function(cid){
      var arr = byCompra[cid];
      if(arr.length <= 1) return;
      // conservar el primero, anular el resto restando stock
      for(var i = 1; i < arr.length; i++){
        var m = arr[i].m;
        var cant = +m.cant || 0;
        if(cant > 0){
          p.stock = Math.max(0, r2((+p.stock||0) - cant));
          m._anulado = true;
          m.tipo = 'entrada_compra_duplicada_anulada';
          nFix++;
          // marcar kardex duplicado si existe
          (d.kardex||[]).forEach(function(k){
            if(String(k.prodId)===String(p.id) && k.tipo==='EN' &&
               String(k.glosa||'').indexOf(String(cid))>=0 &&
               Math.abs((+k.enU||+k.cant||0)-cant)<0.0001 && !k._dupFix){
              // no borramos filas históricas; usuario puede reconstruir
            }
          });
        }
      }
    });
    // limpiar movimientos anulados
    p.movimientos = movs.filter(function(m){ return !m._anulado; });
  });

  // Marcar compras que tienen al menos un movimiento válido
  (d.compras||[]).forEach(function(g){
    var ok = (d.productos||[]).some(function(p){
      return (p.movimientos||[]).some(function(m){ return String(m.compraId)===String(g.id) && /entrada/i.test(String(m.tipo||'')); });
    });
    if(ok){ g.inventarioAplicado = true; g._invAplicado = true; }
  });

  try{ if(typeof sv==='function') sv(); }catch(e){}
  try{ if(typeof rInventario==='function') rInventario(); }catch(e){}
  T(nFix ? ('Corregidas '+nFix+' entrada(s) duplicada(s). Revise kárdex y use Conciliar si hace falta.') : 'No se encontraron duplicados de compra en movimientos');
};

/* ========== 2) Buscador universal de productos (estilo facturación) ========== */
var UP = { input: null, box: null, items: [], sel: 0, onPick: null, total: 0 };

function upBox(){
  if(UP.box) return UP.box;
  var b = document.createElement('div');
  b.id = 'upProdBox';
  b.style.cssText = 'position:fixed;z-index:100000;display:none;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 32px rgba(15,23,42,.22);overflow:auto;font-size:12px;max-height:320px';
  b.addEventListener('mousedown', function(e){ e.preventDefault(); });
  b.addEventListener('click', function(e){
    var it = e.target.closest && e.target.closest('.up-it');
    if(it) upPick(+it.getAttribute('data-k'));
  });
  document.body.appendChild(b);
  UP.box = b;
  return b;
}

function upBuscar(q){
  var d = D(); if(!d) return [];
  var qn = norm(q), toks = qn.split(/\s+/).filter(Boolean), out = [];
  (d.productos||[]).forEach(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO') return;
    var cod = norm(p.cod), bar = norm(p.barcode||p.barras||p.codBarras), nom = norm(p.nom);
    var hay = cod+' '+bar+' '+nom+' '+norm(p.categoria);
    var sc;
    if(!toks.length) sc = 5;
    else {
      if(!toks.every(function(t){ return hay.indexOf(t)>=0; })) return;
      if(qn && (qn===cod || qn===bar)) sc = 0;
      else if(cod.indexOf(qn)===0 || (bar && bar.indexOf(qn)===0)) sc = 1;
      else if(nom.indexOf(qn)===0) sc = 2;
      else sc = 3;
    }
    out.push({ p: p, sc: sc });
  });
  out.sort(function(a,b){ return a.sc-b.sc || ((+b.p.stock>0)-(+a.p.stock>0)) || String(a.p.nom).localeCompare(String(b.p.nom),'es'); });
  return out;
}

function upRender(q){
  var b = upBox(), all = upBuscar(q);
  UP.total = all.length;
  UP.items = all.slice(0, 40);
  if(UP.sel >= UP.items.length) UP.sel = Math.max(0, UP.items.length-1);
  if(!UP.items.length){
    b.innerHTML = '<div style="padding:8px 10px;color:#64748b;font-size:11px">Sin coincidencias para «'+esc(q)+'»</div>';
  } else {
    b.innerHTML = UP.items.map(function(it, k){
      var p = it.p, st = +p.stock||0;
      return '<div class="up-it'+(k===UP.sel?' up-sel':'')+'" data-k="'+k+'" style="display:flex;justify-content:space-between;gap:10px;padding:7px 10px;cursor:pointer;border-bottom:1px solid #f1f5f9'+(k===UP.sel?';background:#eff6ff':'')+'">'+
        '<div><span style="font-family:ui-monospace,monospace;color:#0c1e33">'+esc(p.cod||'')+'</span> '+esc(p.nom||'')+'</div>'+
        '<div style="white-space:nowrap;color:'+(st>0?'#475569':'#dc2626')+'">Stk '+st+'</div></div>';
    }).join('') +
    '<div style="padding:6px 10px;color:#64748b;font-size:11px;background:#f8fafc;position:sticky;bottom:0">'+(UP.total>40?'40 de '+UP.total+' · siga escribiendo':'')+' ↑↓ Enter · Esc</div>';
  }
  b.style.display = 'block';
  upPos();
}

function upPos(){
  if(!UP.input || !UP.box || UP.box.style.display==='none') return;
  var r = UP.input.getBoundingClientRect(), b = UP.box, vw = window.innerWidth, vh = window.innerHeight;
  var w = Math.min(Math.max(r.width, 360), vw-16);
  var left = Math.min(Math.max(8, r.left), vw-w-8);
  b.style.width = w+'px';
  b.style.left = left+'px';
  var below = vh-r.bottom-8, above = r.top-8;
  if(below < 180 && above > below){
    b.style.top = 'auto';
    b.style.bottom = (vh-r.top+4)+'px';
    b.style.maxHeight = Math.min(320, above)+'px';
  } else {
    b.style.bottom = 'auto';
    b.style.top = (r.bottom+4)+'px';
    b.style.maxHeight = Math.max(120, Math.min(320, below))+'px';
  }
}

function upClose(){
  if(UP.box) UP.box.style.display = 'none';
  UP.input = null;
}

function upPick(k){
  var it = UP.items[k];
  if(!it) return;
  var p = it.p;
  var cb = UP.onPick;
  upClose();
  if(typeof cb === 'function') cb(p);
}

window.addEventListener('scroll', upPos, true);
window.addEventListener('resize', upPos);
document.addEventListener('click', function(e){
  if(e.target && (e.target.classList.contains('up-prod-search') || (e.target.closest && e.target.closest('#upProdBox')))) return;
  upClose();
});

/** Adjunta buscador a un input; onPick(producto) */
window.javtefaAttachProdSearch = function(input, onPick, opts){
  if(!input) return;
  opts = opts || {};
  input.classList.add('up-prod-search');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  if(!input.placeholder) input.placeholder = opts.placeholder || '🔍 Buscar por código, barras o nombre…';
  input.addEventListener('focus', function(){
    UP.input = input; UP.onPick = onPick; UP.sel = 0;
    try{ input.select(); }catch(e){}
    upRender(input.value || '');
  });
  input.addEventListener('input', function(){
    UP.input = input; UP.onPick = onPick; UP.sel = 0;
    upRender(input.value || '');
  });
  input.addEventListener('keydown', function(ev){
    var open = UP.box && UP.box.style.display !== 'none';
    if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
      ev.preventDefault();
      if(!open){ UP.input=input; UP.onPick=onPick; UP.sel=0; upRender(input.value||''); return; }
      if(!UP.items.length) return;
      UP.sel = (UP.sel + (ev.key==='ArrowDown'?1:-1) + UP.items.length) % UP.items.length;
      upRender(input.value||'');
    } else if(ev.key === 'Enter'){
      ev.preventDefault();
      if(open && UP.items.length) upPick(UP.sel);
    } else if(ev.key === 'Escape'){
      upClose(); input.blur();
    }
  });
};

/** Reemplaza un <select id="..."> de productos por buscador + hidden value */
window.javtefaUpgradeProdSelect = function(selectId, opts){
  var sel = $(selectId);
  if(!sel || sel.dataset.upgraded === '1') return;
  opts = opts || {};
  sel.dataset.upgraded = '1';
  sel.style.display = 'none';

  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;flex:1;min-width:200px';
  var inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'inp text-xs up-prod-search';
  inp.id = selectId + '_search';
  inp.placeholder = opts.placeholder || '🔍 Buscar producto…';
  // label actual
  if(sel.value){
    var opt = sel.options[sel.selectedIndex];
    if(opt) inp.value = opt.textContent || '';
  }
  wrap.appendChild(inp);
  sel.parentNode.insertBefore(wrap, sel);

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
    try{ sel.dispatchEvent(new Event('change', {bubbles:true})); }catch(e){}
    if(typeof opts.onPick === 'function') opts.onPick(p);
  });
};

/* Baja de inventarios: upgrade al entrar */
function upgradeBaja(){
  try{
    if(typeof fillBajaProd === 'function') fillBajaProd();
    window.javtefaUpgradeProdSelect('bjProd', { placeholder: '🔍 Buscar producto a dar de baja…' });
  }catch(e){}
}

/* Otros selects comunes de producto */
function upgradeAllProdSelects(){
  ['bjProd','prCompProd','tfProd','opProd','mpProd','grProd'].forEach(function(id){
    if($(id) && $(id).tagName === 'SELECT'){
      try{ window.javtefaUpgradeProdSelect(id); }catch(e){}
    }
  });
}

var _nav = window.navCli;
if(typeof _nav === 'function' && !_nav._v122){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    setTimeout(function(){
      try{
        if(s === 'cBaja') upgradeBaja();
        if(s === 'cInv'){
          // botón reparar duplicados
          if(!$('btnFixDupInv')){
            var bar = document.querySelector('#sec-cInv .panel .flex') || $('jav21Ops');
            if(bar){
              var b = document.createElement('button');
              b.type = 'button'; b.id = 'btnFixDupInv'; b.className = 'btn btn-d btn-sm';
              b.innerHTML = '<i class="fas fa-eraser"></i> Corregir stock duplicado';
              b.title = 'Quita entradas de compra repetidas que inflaron el stock';
              b.onclick = function(){ window.repararStockComprasDuplicadas(); };
              bar.appendChild(b);
            }
          }
        }
        upgradeAllProdSelects();
      }catch(err){}
    }, 200);
    return r;
  };
  window.navCli._v122 = true;
}

// fillBajaProd después de upgrade
var _fillB = window.fillBajaProd;
if(typeof _fillB === 'function' && !_fillB._v122){
  window.fillBajaProd = function(){
    var r = _fillB.apply(this, arguments);
    var sel = $('bjProd');
    if(sel){ sel.dataset.upgraded = ''; try{ window.javtefaUpgradeProdSelect('bjProd'); }catch(e){} }
    return r;
  };
  window.fillBajaProd._v122 = true;
}

console.log('JAVTEFA v10.22 · inventario compra idempotente · buscador productos universal · reparar duplicados');
})();
