/* js/parches/18-javtefa-v125-no-robar-foco.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 37915-38054 id=javtefa-v125-no-robar-foco ==== */
/* ===== JAVTEFA v10.25.2 · No robar foco del modal de comprobante =====
 * Causa: uiProducto() cada 1.3s hacía focus en #vScan si activeElement === body.
 * Al seleccionar/copiar un código en el modal, el foco caía en body y el tick
 * devolvía al usuario al campo "Escanear código de barras".
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };

function hayModalAbierto(){
  if($('modalPrevVenta')) return true;
  if($('modalEditVenta')) return true;
  if($('modalExtra') && !$('modalExtra').classList.contains('hidden')) return true;
  if(document.querySelector('.modal-bg:not(.hidden)')) return true;
  if(document.querySelector('[id^="modal"]:not(.hidden)')){
    var nodes = document.querySelectorAll('[id^="modal"]');
    for(var i=0;i<nodes.length;i++){
      var n = nodes[i];
      if(n.classList.contains('hidden')) continue;
      if(n.style && n.style.display === 'none') continue;
      // modales fixed overlay
      if(n.id === 'modalPrevVenta' || n.id === 'modalEditVenta' || /modal/i.test(n.id)){
        if(n.offsetParent !== null || n.querySelector('.bg-white, .modal-box')) return true;
      }
    }
  }
  // overlay fixed z-50 típico de preview
  if(document.querySelector('.fixed.inset-0.z-\\[60\\], .fixed.inset-0.z-50')) return true;
  var fixed = document.querySelectorAll('.fixed.inset-0');
  for(var j=0;j<fixed.length;j++){
    if(fixed[j].id === 'modalPrevVenta' || fixed[j].querySelector('h3') && /Comprobante/i.test(fixed[j].textContent||''))
      return true;
  }
  return false;
}

function haySeleccionTexto(){
  try{
    var s = window.getSelection && window.getSelection();
    return !!(s && String(s.toString()||'').length > 0);
  }catch(e){ return false; }
}

function focoEnModal(){
  var ae = document.activeElement;
  if(!ae) return false;
  if(ae.closest && (
    ae.closest('#modalPrevVenta') ||
    ae.closest('#modalEditVenta') ||
    ae.closest('#modalExtra') ||
    ae.closest('.modal-bg') ||
    ae.closest('.fixed.inset-0')
  )) return true;
  return false;
}

/** Parche: uiProducto ya no enfoca vScan si hay modal o selección */
var _uiProd = window.uiProducto;
window.uiProducto = function(){
  if(hayModalAbierto() || haySeleccionTexto() || focoEnModal()) return;
  if(typeof _uiProd === 'function'){
    try{ return _uiProd.apply(this, arguments); }catch(e){}
  }
  // fallback mínimo sin robar foco
  try{
    var b = document.querySelector('#sec-cProd button[onclick*="genCodAuto"]');
    if(b && !$('btnQS')){
      b.insertAdjacentHTML('afterend','<button id="btnQS" type="button" class="btn btn-n btn-sm" onclick="abrirEscanerRapido()" title="Escanear para percha y precios"><i class="fas fa-barcode"></i> Escáner percha / precios</button>');
    }
  }catch(e){}
};

/** Si el tick original sigue llamando focus directo, bloquear focus en vScan con modal */
(function(){
  var inp = null;
  function guard(){
    inp = $('vScan');
    if(!inp || inp._noSteal) return;
    inp._noSteal = true;
    var nativeFocus = inp.focus.bind(inp);
    inp.focus = function(){
      if(hayModalAbierto() || haySeleccionTexto() || focoEnModal()) return;
      return nativeFocus();
    };
  }
  setTimeout(guard, 500);
  setInterval(guard, 3000);
})();

/** Detector de pistola: no capturar teclas si hay modal o el usuario está seleccionando texto */
(function(){
  document.addEventListener('keydown', function(e){
    if(hayModalAbierto() || haySeleccionTexto() || focoEnModal()){
      // dejar pasar Ctrl+C / Cmd+C y selección normal
      return;
    }
  }, true);
})();

/** En el modal de comprobante: clic en código → copiar (sin cerrar ni enfocar escáner) */
document.addEventListener('click', function(e){
  var modal = $('modalPrevVenta');
  if(!modal) return;
  var td = e.target.closest && e.target.closest('#modalPrevVenta td.font-mono, #modalPrevVenta .font-mono');
  if(!td) return;
  // solo si parece código de producto (celda de tabla)
  var txt = (td.textContent||'').trim();
  if(!txt || txt.length < 3) return;
  // no interferir si el usuario está arrastrando para seleccionar
  if(haySeleccionTexto() && String(window.getSelection()).length > txt.length) return;
  try{
    e.preventDefault();
    e.stopPropagation();
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){
        if(window.toast) toast('Código copiado: '+txt);
      });
    } else {
      var r = document.createRange(); r.selectNodeContents(td);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      try{ document.execCommand('copy'); if(window.toast) toast('Código copiado: '+txt); }catch(err){}
    }
  }catch(err){}
}, true);

/** user-select habilitado en el modal (por si algún CSS lo bloquea) */
(function(){
  var style = document.createElement('style');
  style.id = 'jav-modal-select';
  style.textContent =
    '#modalPrevVenta, #modalPrevVenta * { user-select: text !important; -webkit-user-select: text !important; }'+
    '#modalPrevVenta td.font-mono { cursor: copy; }'+
    '#modalPrevVenta table { user-select: text !important; }';
  document.head.appendChild(style);
})();

console.log('JAVTEFA v10.25.2 · sin robar foco a vScan · copiar código en modal');
})();
