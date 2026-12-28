/* js/parches/16-javtefa-v125-un-lapiz.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 37629-37774 id=javtefa-v125-un-lapiz ==== */
/* ===== JAVTEFA v10.25 · UN solo lápiz en facturación (solución definitiva) ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };

/* 1) Apagar TODAS las inyecciones conocidas */
window.uiEditVenta = function(){};
window.javtefaInyectarBtnEditarVentas = function(){};
try{ if(window.uiEditVenta) window.uiEditVenta._off = true; }catch(e){}

function ventaPorFila(tr){
  var d = null;
  try{ d = window.activeCli && window.activeCli.contData; }catch(e){}
  if(!d) try{ d = activeCli && activeCli.contData; }catch(e){}
  if(!d) return null;
  var ventas = d.ventas || [];
  // por onclick
  var html = tr.innerHTML || '';
  var m = /(?:delVenta|editarVenta|verFactura|previewVenta)\(\s*['"]?(\d+)['"]?\s*\)/.exec(html);
  if(m){
    var v = ventas.find(function(x){ return String(x.id)===String(m[1]); });
    if(v) return v;
  }
  // por número (2ª columna)
  var td = tr.children[1];
  if(td){
    var num = (td.textContent||'').trim();
    return ventas.find(function(x){ return String(x.num)===num; }) || null;
  }
  return null;
}

function htmlAcciones(v){
  if(!v) return '';
  var id = v.id;
  var parts = [];
  if(v.claveAcceso){
    parts.push('<button type="button" class="btn btn-o btn-sm" title="Copiar clave" data-v125="1" onclick="navigator.clipboard.writeText(\''+String(v.claveAcceso).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+'\');if(window.toast)toast(\'Clave copiada\')"><i class="fas fa-copy"></i></button>');
  }
  var verFn = (typeof window.verFactura==='function') ? 'verFactura' : 'previewVenta';
  parts.push('<button type="button" class="btn btn-o btn-sm" title="Ver" data-v125="1" onclick="'+verFn+'('+id+')"><i class="fas fa-eye"></i></button>');
  if(v.estado !== 'ANULADA'){
    parts.push('<button type="button" class="btn btn-o btn-sm" title="Editar venta" data-v125="1" data-edit="1" onclick="editarVenta('+id+')"><i class="fas fa-pen"></i></button>');
  }
  if(!v.esNotaCredito && v.estado!=='ANULADA' && v.tipoId!=='CONSUMIDOR_FINAL'){
    parts.push('<button type="button" class="btn btn-o btn-sm" title="Nota de crédito" data-v125="1" onclick="emitirNotaCredito('+id+')"><i class="fas fa-file-circle-minus"></i></button>');
  }
  parts.push('<button type="button" class="btn btn-d btn-sm" title="Eliminar" data-v125="1" onclick="delVenta('+id+')"><i class="fas fa-trash"></i></button>');
  return parts.join(' ');
}

/** Reemplaza la última celda de cada fila: un solo set de botones */
window.javtefaUnSoloLapiz = function(){
  var tb = $('ventasTabla');
  if(!tb) return 0;
  var n = 0;
  tb.querySelectorAll('tr').forEach(function(tr){
    if(!tr.children || tr.children.length < 2) return;
    var cell = tr.lastElementChild;
    if(!cell || cell.tagName !== 'TD') return;
    var v = ventaPorFila(tr);
    if(!v) return;
    var next = htmlAcciones(v);
    // Solo reescribir si hay más de un lápiz o botones sin marca v125
    var pens = cell.querySelectorAll('i.fa-pen, i.fa-edit, button[title*="Editar"]');
    var hasOld = cell.querySelectorAll('button:not([data-v125])').length > 0;
    if(pens.length !== 1 || hasOld || !cell.getAttribute('data-v125-clean')){
      cell.innerHTML = next;
      cell.className = 'whitespace-nowrap';
      cell.setAttribute('data-v125-clean', '1');
      n++;
    }
  });
  return n;
};

/* 2) Envolver rVentas */
(function(){
  var orig = window.rVentas;
  if(typeof orig !== 'function') return;
  window.rVentas = function(){
    var r = orig.apply(this, arguments);
    queueMicrotask(function(){ window.javtefaUnSoloLapiz(); });
    requestAnimationFrame(function(){ window.javtefaUnSoloLapiz(); });
    setTimeout(window.javtefaUnSoloLapiz, 30);
    setTimeout(window.javtefaUnSoloLapiz, 120);
    setTimeout(window.javtefaUnSoloLapiz, 350);
    setTimeout(window.javtefaUnSoloLapiz, 800);
    return r;
  };
})();

/* 3) MutationObserver: si algo vuelve a meter un segundo lápiz, se limpia al instante */
(function(){
  var obs = null;
  function watch(){
    var tb = $('ventasTabla');
    if(!tb) return;
    if(obs) try{ obs.disconnect(); }catch(e){}
    obs = new MutationObserver(function(){
      // evitar bucles: solo actuar si hay 2+ lápices
      var dirty = false;
      tb.querySelectorAll('tr').forEach(function(tr){
        var cell = tr.lastElementChild;
        if(!cell) return;
        var pens = cell.querySelectorAll('button[title*="Editar"], button[data-edit="1"], i.fa-pen, i.fa-edit');
        // contar botones que contienen pen
        var penBtns = 0;
        cell.querySelectorAll('button').forEach(function(b){
          if(/fa-pen|fa-edit/.test(b.innerHTML||'') || /Editar/i.test(b.getAttribute('title')||'')) penBtns++;
        });
        if(penBtns > 1) dirty = true;
      });
      if(dirty) window.javtefaUnSoloLapiz();
    });
    obs.observe(tb, { childList: true, subtree: true });
  }
  setTimeout(watch, 500);
  setInterval(function(){
    try{
      var tb = $('ventasTabla');
      if(tb && !tb._v125watching){ tb._v125watching = 1; watch(); }
      window.javtefaUnSoloLapiz();
    }catch(e){}
  }, 2000);
})();

/* 4) Al entrar a facturación */
var _nav = window.navCli;
if(typeof _nav === 'function'){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    if(s === 'cFact'){
      setTimeout(window.javtefaUnSoloLapiz, 50);
      setTimeout(window.javtefaUnSoloLapiz, 200);
      setTimeout(window.javtefaUnSoloLapiz, 600);
    }
    return r;
  };
}

setTimeout(window.javtefaUnSoloLapiz, 1000);
console.log('JAVTEFA v10.25 · un solo lápiz por venta (MutationObserver + override)');
})();
