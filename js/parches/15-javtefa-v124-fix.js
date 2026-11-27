/* js/parches/15-javtefa-v124-fix.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 37485-37627 id=javtefa-v124-fix ==== */
/* ===== JAVTEFA v10.24 · Botones venta limpios + versión + aviso multi-navegador ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };

/* Forzar badge de versión */
setTimeout(function(){
  try{
    document.querySelectorAll('span, div, header *').forEach(function(el){
      if(el.childNodes.length===1 && el.textContent && /ERP v10\.\d+/.test(el.textContent) && el.textContent.length<40){
        el.textContent = el.textContent.replace(/ERP v10\.\d+/, 'ERP v10.25');
      }
    });
    if(document.title) document.title = document.title.replace(/v10\.\d+/, 'v10.24');
  }catch(e){}
}, 800);

/** Columna de acciones de ventas: exactamente Ver · Editar · NC(opcional) · Eliminar */
function renderAccionesVenta(v){
  if(!v) return '';
  var id = v.id;
  var html = '';
  // copiar clave si existe
  if(v.claveAcceso){
    html += '<button type="button" class="btn btn-o btn-sm" title="Copiar clave de acceso" onclick="navigator.clipboard.writeText(\''+String(v.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i></button> ';
  }
  html += '<button type="button" class="btn btn-o btn-sm" title="Ver" onclick="(typeof verFactura===\'function\'?verFactura:'+(typeof previewVenta==='function'?'previewVenta':'verFactura')+')('+id+')"><i class="fas fa-eye"></i></button> ';
  if(v.estado !== 'ANULADA'){
    html += '<button type="button" class="btn btn-o btn-sm v124-edit" title="Editar venta" onclick="editarVenta('+id+')"><i class="fas fa-pen"></i></button> ';
  }
  if(!v.esNotaCredito && v.estado!=='ANULADA' && v.tipoId!=='CONSUMIDOR_FINAL'){
    html += '<button type="button" class="btn btn-o btn-sm" title="Nota de crédito" onclick="emitirNotaCredito('+id+')"><i class="fas fa-file-circle-minus"></i></button> ';
  }
  html += '<button type="button" class="btn btn-d btn-sm" title="Eliminar" onclick="delVenta('+id+')"><i class="fas fa-trash"></i></button>';
  return html;
}

function limpiarYUnificarAccionesVentas(){
  var tb = $('ventasTabla');
  if(!tb || !window.activeCli) return;
  var ventas = (window.activeCli.contData && window.activeCli.contData.ventas) || [];
  tb.querySelectorAll('tr').forEach(function(tr){
    var cell = tr.querySelector('td:last-child');
    if(!cell) return;
    // localizar id de la venta
    var id = null;
    var m = /(?:delVenta|editarVenta|verFactura|previewVenta)\((\d+)\)/.exec(cell.innerHTML);
    if(m) id = m[1];
    if(!id){
      // por número de factura (columna 2)
      var numTd = tr.children[1];
      if(numTd){
        var num = (numTd.textContent||'').trim();
        var v = ventas.find(function(x){ return String(x.num)===num; });
        if(v) id = v.id;
      }
    }
    if(!id) return;
    var v = ventas.find(function(x){ return String(x.id)===String(id); });
    if(!v) return;
    cell.className = 'whitespace-nowrap';
    cell.innerHTML = renderAccionesVenta(v);
  });
}

/* Anular inyecciones viejas que duplican el lápiz */
window.uiEditVenta = function(){ /* no-op: rVentas unifica */ };
window.javtefaInyectarBtnEditarVentas = function(){ limpiarYUnificarAccionesVentas(); };

var _rV = window.rVentas;
if(typeof _rV === 'function'){
  window.rVentas = function(){
    var r = _rV.apply(this, arguments);
    // inmediatamente y con retraso (por si otras inyecciones corren después)
    setTimeout(limpiarYUnificarAccionesVentas, 0);
    setTimeout(limpiarYUnificarAccionesVentas, 100);
    setTimeout(limpiarYUnificarAccionesVentas, 400);
    setTimeout(limpiarYUnificarAccionesVentas, 1000);
    return r;
  };
}

/* Intervalo corto solo en facturación para aplastar duplicados residuales */
setInterval(function(){
  try{
    var sec = $('sec-cFact');
    if(sec && sec.classList.contains('active')) limpiarYUnificarAccionesVentas();
  }catch(e){}
}, 1500);

/* ========== Multi-navegador / multi-equipo ==========
 * IndexedDB y localStorage son POR ORIGEN y POR NAVEGADOR.
 * Chrome ≠ Edge ≠ Firefox; no se sincronizan solos.
 * Solución: exportar respaldo en uno e importar en el otro.
 */
window.javtefaAvisoAlmacenamiento = function(){
  var box = $('jav24StoreHint');
  if(box) return;
  var host = document.querySelector('#sec-cFact .panel') || document.querySelector('header') || document.body;
  box = document.createElement('div');
  box.id = 'jav24StoreHint';
  box.className = 'text-xs rounded-lg border p-2 mb-2';
  box.style.cssText = 'background:#fff7ed;border-color:#fdba74;color:#9a3412;max-width:920px';
  box.innerHTML = '<b><i class="fas fa-info-circle"></i> Datos de este navegador</b>: el ERP guarda en <b>este navegador</b> (IndexedDB). '+
    'Si abre el mismo archivo HTML en <b>otro navegador o PC</b>, verá otra base de datos vacía o antigua. '+
    'Para llevar los datos: <button type="button" class="btn btn-o btn-sm" onclick="(window.ERPStorage&&ERPStorage.exportBackup)?ERPStorage.exportBackup():(typeof exportarBackup===\'function\'&&exportarBackup())"><i class="fas fa-download"></i> Descargar respaldo</button> '+
    'y en el otro navegador use <b>Copia de seguridad → Restaurar</b>. '+
    '<span class="text-slate-600">Use siempre el mismo archivo <code>JAVTEFA_ERP_v10.24.html</code> y el mismo navegador para no “perder” pantallas nuevas.</span>';
  try{
    var sec = $('sec-cFact');
    if(sec){
      var first = sec.querySelector('.panel') || sec.firstElementChild;
      if(first) first.parentNode.insertBefore(box, first);
      else sec.insertBefore(box, sec.firstChild);
    }
  }catch(e){}
};

var _nav = window.navCli;
if(typeof _nav === 'function' && !_nav._v124){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    setTimeout(function(){
      if(s === 'cFact'){
        limpiarYUnificarAccionesVentas();
        window.javtefaAvisoAlmacenamiento();
      }
    }, 200);
    return r;
  };
  window.navCli._v124 = true;
}

setTimeout(function(){
  limpiarYUnificarAccionesVentas();
  try{ window.javtefaAvisoAlmacenamiento(); }catch(e){}
}, 1200);

console.log('JAVTEFA v10.24 · acciones venta unificadas · aviso multi-navegador');
})();
