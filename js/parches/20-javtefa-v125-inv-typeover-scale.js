/* js/parches/20-javtefa-v125-inv-typeover-scale.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 38318-38487 id=javtefa-v125-inv-typeover-scale ==== */
/* ===== JAVTEFA v10.25.4 · Escribir encima del producto + UI al 90% =====
 * 1) Tras elegir un producto en inventario, se puede borrar/escribir encima
 *    sin pulsar "Todos": al tipear se limpia el filtro id y reabre el dropdown.
 * 2) Escala visual ~90% para trabajar cómodo a zoom del navegador 100%.
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };

/* ---- Escala UI ~90% (solo área de trabajo, no login) ---- */
(function(){
  if(document.getElementById('javUiScale90')) return;
  var st = document.createElement('style');
  st.id = 'javUiScale90';
  st.textContent = [
    '/* Compactar interfaz ≈ vista al 90% */',
    'html{font-size:90% !important;}',
    'body{font-size:0.925rem;}',
    /* tablas e inputs un poco más densos */
    '.tbl th,.tbl td{padding-top:0.35rem !important;padding-bottom:0.35rem !important;}',
    '.inp{padding-top:0.35rem !important;padding-bottom:0.35rem !important;min-height:auto;}',
    '.btn{padding-top:0.3rem !important;padding-bottom:0.3rem !important;}',
    '.panel{padding:0.85rem !important;}',
    '.card-s .num{font-size:1.15rem !important;}',
    '.page-title{font-size:1.15rem !important;}',
    /* sidebar un poco más estrecha si aplica */
    '#navCliente, #sidebar, .sidebar{font-size:0.9rem;}',
    /* evitar que el header ocupe de más */
    'header, .topbar, .hdr{min-height:auto;}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* ---- Buscador inventario: permitir escribir encima ---- */
function wireInvTypeOver(){
  var inp = $('invBuscar');
  if(!inp || inp._typeOverFixed) return;
  inp._typeOverFixed = true;
  inp.setAttribute('autocomplete', 'off');

  // Al enfocar con producto ya elegido: seleccionar todo para poder sobrescribir
  inp.addEventListener('focus', function(){
    if(window._invFiltroProd && window._invFiltroProd.id){
      try{ setTimeout(function(){ inp.select(); }, 10); }catch(e){}
    }
  });

  // Cualquier tecla de escritura limpia el id y deja filtrar libremente
  inp.addEventListener('keydown', function(ev){
    var k = ev.key || '';
    // teclas que modifican el texto
    var editing = k.length === 1 || k === 'Backspace' || k === 'Delete' || k === 'Cut';
    if(!editing) return;
    if(window._invFiltroProd && window._invFiltroProd.id){
      window._invFiltroProd = { id: '', label: '' };
      inp._typingFree = true;
      // no restaurar el label
    }
  });

  inp.addEventListener('input', function(){
    // si el usuario borra todo, mostrar todos
    if(!String(inp.value||'').trim()){
      window._invFiltroProd = { id: '', label: '' };
      inp._typingFree = false;
      if(typeof window.rInventario === 'function') window.rInventario();
    } else if(window._invFiltroProd && window._invFiltroProd.id){
      // texto cambió respecto al label → modo libre
      if(inp.value !== window._invFiltroProd.label){
        window._invFiltroProd = { id: '', label: '' };
        inp._typingFree = true;
      }
    }
  });

  // Clic / doble clic: seleccionar todo para reemplazar rápido
  inp.addEventListener('dblclick', function(){
    try{ inp.select(); }catch(e){}
  });
}

/* Anular el override de rInventario que REESCRIBÍA el valor del input */
(function(){
  var prev = window.rInventario;
  if(typeof prev !== 'function') return;
  // Si ya envuelto por nuestro fix anterior, re-envolver sin forzar label
  window.rInventario = function(){
    var inp = $('invBuscar');
    // NUNCA forzar el label de vuelta mientras el usuario escribe
    // (el bug era: if(!_typingFree) inp.value = label)
    if(typeof prev === 'function') return prev.apply(this, arguments);
  };
})();

/** Re-adjuntar picker sin bloquear escritura */
window.javtefaInvBuscadorTipoKardex = function(){
  var inp = $('invBuscar');
  if(!inp) return;

  // botón Todos
  if(!$('invClearFil')){
    var clr = document.createElement('button');
    clr.type = 'button';
    clr.id = 'invClearFil';
    clr.className = 'btn btn-o btn-sm';
    clr.title = 'Quitar filtro y ver todos';
    clr.innerHTML = '<i class="fas fa-times"></i> Todos';
    clr.onclick = function(){
      window._invFiltroProd = { id: '', label: '' };
      inp._typingFree = false;
      inp.value = '';
      if(typeof window.rInventario === 'function') window.rInventario();
      try{ inp.focus(); }catch(e){}
    };
    var parent = inp.parentElement;
    if(parent) parent.appendChild(clr);
  }

  if(!inp._kxStyle){
    inp._kxStyle = true;
    inp.placeholder = '🔍 Código, barras o nombre… (elige o escribe encima)';
    if(typeof window.javtefaAttachProdSearch === 'function'){
      window.javtefaAttachProdSearch(inp, function(p){
        window._invFiltroProd = {
          id: String(p.id),
          label: (p.cod||'')+' — '+(p.nom||'')
        };
        inp._typingFree = false;
        // Filtrar por código (preciso)
        inp.value = p.cod || p.nom || '';
        if(typeof window.rInventario === 'function') window.rInventario();
        // Mostrar etiqueta legible sin bloquear sobrescritura futura
        setTimeout(function(){
          if(window._invFiltroProd && window._invFiltroProd.id === String(p.id)){
            inp.value = window._invFiltroProd.label;
          }
        }, 40);
        T('Producto: '+(p.nom||p.cod)+' · stock '+(+p.stock||0));
      }, { placeholder: '🔍 Código, barras o nombre…' });
    }
  }

  wireInvTypeOver();
};

function boot(){
  try{ window.javtefaInvBuscadorTipoKardex(); }catch(e){}
  try{ if(typeof window.javtefaWireEtiquetasInv === 'function') window.javtefaWireEtiquetasInv(); }catch(e){}
}

var _nav = window.navCli;
if(typeof _nav === 'function'){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    if(s === 'cInv'){
      setTimeout(boot, 50);
      setTimeout(boot, 250);
    }
    return r;
  };
}

setTimeout(boot, 400);
setTimeout(boot, 1200);

console.log('JAVTEFA v10.25.4 · escribir encima en buscador inv · UI 90%');
})();
