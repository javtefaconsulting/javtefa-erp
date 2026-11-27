/* js/parches/19-javtefa-v125-inv-buscador-etiquetas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 38056-38316 id=javtefa-v125-inv-buscador-etiquetas ==== */
/* ===== JAVTEFA v10.25.3 · Buscador inventario = estilo kárdex · Etiquetas solo del producto elegido =====
 * 1) invBuscar usa el mismo dropdown de productos (código + nombre + Stk) con ↑↓ Enter.
 * 2) Al elegir un producto, la tabla muestra solo ese ítem.
 * 3) Etiquetas barras imprime SOLO el producto seleccionado (o el filtrado),
 *    sugiriendo como copias el stock actual (ej. 18 vasos → 18 etiquetas).
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };
var esc = function(s){
  return String(s==null?'':s).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
};

window._invFiltroProd = window._invFiltroProd || { id: '', label: '' };

function D(){
  try{ return activeCli && activeCli.contData; }catch(e){ return null; }
}

/** Filtrar listado de inventario respetando producto elegido + texto */
var _rInvOrig = window.rInventario;
window.rInventario = function(){
  // Si hay producto seleccionado por el picker, forzar el buscador a su etiqueta
  var inp = $('invBuscar');
  if(inp && window._invFiltroProd.id && window._invFiltroProd.label){
    if(inp.value !== window._invFiltroProd.label){
      // no reescribir mientras escribe texto libre distinto
      if(!inp._typingFree) inp.value = window._invFiltroProd.label;
    }
  }
  if(typeof _rInvOrig === 'function'){
    var r = _rInvOrig.apply(this, arguments);
    // post-filtro por id exacto si está seleccionado
    try{
      if(window._invFiltroProd.id){
        var tb = $('invTabla');
        if(tb){
          var d = D();
          var p = (d && d.productos || []).find(function(x){ return String(x.id)===String(window._invFiltroProd.id); });
          if(p && typeof window.renderInvFila === 'function'){
            // leave table as rendered; rInventario already filtered by text
          }
          // Re-render minimal: only selected product if the full list is long
          if(p && typeof _rInvOrig === 'function'){
            // Force invBuscar text to match and call filter path via q
            // Some rInventario versions only use text search — ensure text contains code
            if(inp && !String(inp.value||'').toLowerCase().includes(String(p.cod||'').toLowerCase())){
              inp.value = (p.cod||'')+' — '+(p.nom||'');
              inp._typingFree = false;
              return _rInvOrig.apply(this, arguments);
            }
          }
        }
      }
    }catch(e){}
    return r;
  }
};

/** Activar buscador tipo kárdex en Inventario */
window.javtefaInvBuscadorTipoKardex = function(){
  var inp = $('invBuscar');
  if(!inp) return;
  if(inp._kxStyle) return;
  inp._kxStyle = true;
  inp.setAttribute('autocomplete', 'off');
  inp.placeholder = '🔍 Código, barras o nombre… (elige de la lista)';

  // Botón limpiar al lado
  if(!$('invClearFil')){
    var clr = document.createElement('button');
    clr.type = 'button';
    clr.id = 'invClearFil';
    clr.className = 'btn btn-o btn-sm';
    clr.title = 'Quitar filtro de producto';
    clr.innerHTML = '<i class="fas fa-times"></i> Todos';
    clr.onclick = function(){
      window._invFiltroProd = { id: '', label: '' };
      inp._typingFree = false;
      inp.value = '';
      if(typeof window.rInventario === 'function') window.rInventario();
    };
    var parent = inp.parentElement;
    if(parent) parent.appendChild(clr);
  }

  if(typeof window.javtefaAttachProdSearch === 'function'){
    window.javtefaAttachProdSearch(inp, function(p){
      window._invFiltroProd = {
        id: String(p.id),
        label: (p.cod||'')+' — '+(p.nom||'')
      };
      inp._typingFree = false;
      inp.value = window._invFiltroProd.label;
      // Filtrar tabla: poner código en buscador para rInventario clásico
      // Mejor: setear solo el código para match preciso
      inp.value = p.cod || p.nom || '';
      if(typeof window.rInventario === 'function') window.rInventario();
      // Restaurar etiqueta legible en el input
      setTimeout(function(){
        inp.value = window._invFiltroProd.label;
      }, 30);
      T('Producto: '+(p.nom||p.cod)+' · stock '+(+p.stock||0));
    }, { placeholder: '🔍 Código, barras o nombre…' });
  }

  // Si escribe a mano sin elegir, limpiar id y filtrar por texto
  inp.addEventListener('input', function(){
    if(inp._suppress) return;
    // si el valor no coincide con el label seleccionado, es texto libre
    if(window._invFiltroProd.label && inp.value !== window._invFiltroProd.label){
      window._invFiltroProd = { id: '', label: '' };
      inp._typingFree = true;
    }
  });
};

/** Elegir producto para etiquetas (modal rápido si no hay selección) */
window.elegirProductoParaEtiquetas = function(cb){
  var d = D();
  if(!d){ T('Seleccione cliente', true); return; }
  var old = $('modalEtiquetaProd'); if(old) old.remove();
  var html =
    '<div class="fixed inset-0 z-[70] flex items-center justify-center p-4" style="background:rgba(15,23,42,.5)" id="modalEtiquetaProd" onclick="if(event.target===this)this.remove()">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-md w-full p-4">'+
    '<div class="flex justify-between items-start mb-2">'+
    '<h3 class="font-bold text-navy-900"><i class="fas fa-barcode text-amber-500"></i> Etiquetas de un producto</h3>'+
    '<button type="button" class="btn btn-d btn-sm" onclick="document.getElementById(\'modalEtiquetaProd\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<p class="text-xs text-slate-500 mb-2">Busque y elija el producto. Las copias se proponen según el stock.</p>'+
    '<label class="lbl">Producto</label>'+
    '<input id="etqProdSearch" class="inp text-xs mb-2" autocomplete="off" placeholder="🔍 Código, barras o nombre…">'+
    '<input type="hidden" id="etqProdId" value="">'+
    '<div class="grid grid-cols-2 gap-2 mb-3">'+
    '<div><label class="lbl">Stock</label><input id="etqStock" class="inp text-xs" readonly value="—"></div>'+
    '<div><label class="lbl">Copias a imprimir</label><input id="etqCopias" type="number" min="1" max="200" class="inp text-xs" value="1"></div>'+
    '</div>'+
    '<div class="flex justify-end gap-2">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalEtiquetaProd\').remove()">Cancelar</button>'+
    '<button type="button" class="btn btn-n btn-sm" id="etqOk"><i class="fas fa-print"></i> Imprimir</button>'+
    '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);

  var search = $('etqProdSearch');
  var hid = $('etqProdId');
  var st = $('etqStock');
  var cp = $('etqCopias');

  function setProd(p){
    if(!p) return;
    hid.value = p.id;
    search.value = (p.cod||'')+' — '+(p.nom||'');
    var stock = Math.max(0, Math.round(+p.stock||0));
    st.value = String(stock);
    cp.value = String(Math.max(1, stock || 1));
  }

  // preseleccionar filtro de inventario si existe
  if(window._invFiltroProd.id){
    var pre = (d.productos||[]).find(function(x){ return String(x.id)===String(window._invFiltroProd.id); });
    if(pre) setProd(pre);
  }

  if(typeof window.javtefaAttachProdSearch === 'function'){
    window.javtefaAttachProdSearch(search, function(p){ setProd(p); }, { placeholder: '🔍 Código, barras o nombre…' });
  }

  $('etqOk').onclick = function(){
    var id = hid.value;
    if(!id){ T('Seleccione un producto de la lista', true); return; }
    var n = Math.max(1, Math.min(200, +cp.value || 1));
    document.getElementById('modalEtiquetaProd').remove();
    if(typeof cb === 'function') cb([id], n);
    else if(typeof window.imprimirEtiquetasBarras === 'function') window.imprimirEtiquetasBarras([id], n);
  };
};

/** Override etiquetas: nunca imprimir todo el catálogo por accidente */
var _impEt = window.imprimirEtiquetasBarras;
window.imprimirEtiquetasBarras = function(prodIds, copias){
  // Si ya vienen ids explícitos, respetar
  if(prodIds && prodIds.length){
    if(typeof _impEt === 'function') return _impEt.call(this, prodIds, copias);
    return;
  }
  // Si hay producto filtrado en inventario, usar ese
  if(window._invFiltroProd && window._invFiltroProd.id){
    var d = D();
    var p = d && (d.productos||[]).find(function(x){ return String(x.id)===String(window._invFiltroProd.id); });
    var sug = p ? Math.max(1, Math.round(+p.stock||1)) : (copias||1);
    if(copias == null || copias === 1){
      var n = prompt('Producto: '+(window._invFiltroProd.label||'')+'\n¿Cuántas etiquetas? (stock: '+sug+')', String(sug));
      if(n == null) return;
      copias = Math.max(1, Math.min(200, +n||sug));
    }
    if(typeof _impEt === 'function') return _impEt.call(this, [window._invFiltroProd.id], copias);
    return;
  }
  // Sin selección: abrir selector (no imprimir todo)
  window.elegirProductoParaEtiquetas(function(ids, n){
    if(typeof _impEt === 'function') _impEt.call(window, ids, n);
  });
};

/** Botón Etiquetas barras del inventario */
window.javtefaWireEtiquetasInv = function(){
  // Re-wire botones conocidos
  ['btnEtiquetasInv', 'btnEtiquetasBarras'].forEach(function(id){
    var b = $(id);
    if(!b || b._etqWire) return;
    b._etqWire = true;
    b.title = 'Imprime etiquetas del producto seleccionado en el buscador (o elija uno)';
    b.onclick = function(ev){
      if(ev){ ev.preventDefault(); ev.stopPropagation(); }
      window.imprimirEtiquetasBarras(null, null);
    };
  });
  // Cualquier botón con texto Etiquetas barras en inventario
  document.querySelectorAll('#sec-cInv button').forEach(function(b){
    if(b._etqWire) return;
    var t = (b.textContent||'') + (b.innerHTML||'');
    if(/Etiquetas\s*barras|fa-barcode/i.test(t) && /etiqueta/i.test(t)){
      b._etqWire = true;
      b.onclick = function(ev){
        if(ev){ ev.preventDefault(); ev.stopPropagation(); }
        window.imprimirEtiquetasBarras(null, null);
      };
    }
  });
};

/** Arranque al entrar a inventario */
function bootInv(){
  try{
    window.javtefaInvBuscadorTipoKardex();
    window.javtefaWireEtiquetasInv();
  }catch(e){ console.warn(e); }
}

var _nav = window.navCli;
if(typeof _nav === 'function'){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    if(s === 'cInv'){
      setTimeout(bootInv, 80);
      setTimeout(bootInv, 300);
      setTimeout(bootInv, 800);
    }
    return r;
  };
}

setTimeout(bootInv, 600);
setTimeout(bootInv, 1500);

console.log('JAVTEFA v10.25.3 · inventario buscador tipo kárdex · etiquetas solo producto elegido');
})();
