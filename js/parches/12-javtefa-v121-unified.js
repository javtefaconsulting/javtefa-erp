/* js/parches/12-javtefa-v121-unified.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 36216-36560 id=javtefa-v121-unified ==== */
/* ===== JAVTEFA v10.21 · UNIFICADO =====
 * Base: v10.19 (JAV_INV + JAV_PB + precios + kárdex + toma física)
 * Añade: etiquetas de barras, reparación histórica de kárdex, botones operativos
 * NO vuelve a descontar stock (respeta salidaVenta / invAplicado)
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast || window.tst)(m, !!err); }catch(e){} };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
var r2 = function(n){ return Math.round((+n||0)*100)/100; };

function D(){
  try{
    if(typeof window.activeCli !== 'undefined' && window.activeCli && window.activeCli.contData) return window.activeCli.contData;
  }catch(e){}
  try{ if(typeof activeCli !== 'undefined' && activeCli && activeCli.contData) return activeCli.contData; }catch(e){}
  return null;
}

/* ---------- CSS etiquetas ---------- */
(function(){
  if($('javtefa-v121-css')) return;
  var s = document.createElement('style');
  s.id = 'javtefa-v121-css';
  s.textContent =
    '.bc-preview{display:inline-block;background:#fff;padding:6px 8px;border:1px solid #e2e8f0;border-radius:8px;margin-top:6px}'+
    '.bc-label{page-break-inside:avoid;display:inline-block;width:52mm;text-align:center;padding:3mm 2mm;border:1px dashed #94a3b8;margin:2mm;vertical-align:top}'+
    '.bc-label .bc-name{font-size:10px;line-height:1.15;margin-top:2px;max-height:26px;overflow:hidden}'+
    '.bc-label .bc-cod{font-size:9px;font-family:ui-monospace,monospace;color:#334155}'+
    '.bc-label .bc-price{font-size:12px;font-weight:700;margin-top:2px}'+
    '#jav21Ops{background:#f0f9ff;border-color:#7dd3fc}';
  document.head.appendChild(s);
})();

/* ---------- Códigos de barras: preview + impresión ---------- */
window.cargarJsBarcode = function(cb){
  if(window.JsBarcode){ if(cb) cb(); return; }
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js';
  s.onload = function(){ if(cb) cb(); };
  s.onerror = function(){ T('No se pudo cargar JsBarcode', true); };
  document.head.appendChild(s);
};

window.dibujarBarcode = function(el, value, opts){
  if(!el || !value) return;
  opts = opts || {};
  window.cargarJsBarcode(function(){
    try{
      window.JsBarcode(el, String(value), {
        format: opts.format || 'EAN13',
        width: opts.width || 1.4,
        height: opts.height || 40,
        displayValue: opts.displayValue !== false,
        fontSize: opts.fontSize || 12,
        margin: 4,
        background: '#ffffff'
      });
    }catch(e){
      try{
        window.JsBarcode(el, String(value), {
          format: 'CODE128', width: 1.2, height: opts.height || 40,
          displayValue: true, fontSize: 11, margin: 4
        });
      }catch(e2){ console.warn(e2); }
    }
  });
};

window.previewBarcodeProducto = function(){
  var bc = ($('prBarcode') || {}).value || '';
  var host = $('prBarcodePreview');
  if(!host){
    var inp = $('prBarcode');
    if(!inp || !inp.parentElement) return;
    host = document.createElement('div');
    host.id = 'prBarcodePreview';
    host.className = 'bc-preview';
    host.innerHTML = '<svg id="prBarcodeSvg"></svg><div class="text-[10px] text-slate-500 mt-1">Vista previa EAN-13 / CODE128 · use Imprimir etiqueta para perchado</div>';
    inp.parentElement.appendChild(host);
  }
  var svg = $('prBarcodeSvg');
  if(!svg) return;
  if(!bc){ svg.innerHTML = ''; return; }
  window.dibujarBarcode(svg, bc, { height: 48, width: 1.5 });
};

window.imprimirEtiquetasBarras = function(prodIds, copias){
  var d = D();
  if(!d){ T('Seleccione un cliente', true); return; }
  copias = Math.max(1, Math.min(50, +copias || 1));
  var prods = d.productos || [];
  var list = [];
  if(prodIds && prodIds.length){
    prodIds.forEach(function(id){
      var p = prods.find(function(x){ return String(x.id) === String(id); });
      if(p) list.push(p);
    });
  } else {
    list = prods.filter(function(p){ return (p.estado || 'ACTIVO') !== 'INACTIVO' && (p.barcode || p.cod); });
  }
  if(!list.length){ T('No hay productos para etiquetar', true); return; }

  window.cargarJsBarcode(function(){
    var w = window.open('', '_blank', 'width=820,height=640');
    if(!w){ T('Permita ventanas emergentes para imprimir', true); return; }
    var html = '<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas · códigos de barras</title>'+
      '<style>body{font-family:system-ui,sans-serif;margin:8px}'+
      '.bc-label{page-break-inside:avoid;display:inline-block;width:52mm;text-align:center;padding:3mm 2mm;border:1px dashed #94a3b8;margin:2mm;vertical-align:top}'+
      '.bc-name{font-size:10px;line-height:1.15;margin-top:2px;max-height:26px;overflow:hidden}'+
      '.bc-cod{font-size:9px;font-family:ui-monospace,monospace;color:#334155}'+
      '.bc-price{font-size:12px;font-weight:700;margin-top:2px}'+
      '@media print{body{margin:0}.bc-label{border:1px solid #ccc}}</style></head><body>';
    list.forEach(function(p){
      for(var i = 0; i < copias; i++){
        var val = p.barcode || p.cod || '';
        var pv = (+p.precio > 0) ? +p.precio : (+p.pvp || 0);
        html += '<div class="bc-label"><svg class="bc-svg" data-val="'+esc(val)+'"></svg>'+
          '<div class="bc-cod">'+esc(p.cod || '')+'</div>'+
          '<div class="bc-name">'+esc(p.nom || '')+'</div>'+
          (pv > 0 ? '<div class="bc-price">$'+pv.toFixed(2)+'</div>' : '')+
          '</div>';
      }
    });
    html += '<script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>'+
      '<script>document.querySelectorAll(".bc-svg").forEach(function(svg){var v=svg.getAttribute("data-val");if(!v)return;try{JsBarcode(svg,v,{format:"EAN13",width:1.3,height:36,displayValue:true,fontSize:11,margin:2});}catch(e){try{JsBarcode(svg,v,{format:"CODE128",width:1.1,height:36,displayValue:true,fontSize:10,margin:2});}catch(e2){}}});setTimeout(function(){window.focus();window.print();},400);<\/script></body></html>';
    w.document.write(html);
    w.document.close();
  });
};

/* ---------- Reparar kárdex histórico (solo movimientos faltantes, NO toca stock) ---------- */
window.repararKardexHistoricoVentas = function(){
  var d = D();
  if(!d){ T('Seleccione un cliente', true); return; }
  if(typeof window.registrarKardex !== 'function'){ T('registrarKardex no disponible', true); return; }
  if(!confirm('Registrar en kárdex las SALIDAS de ventas que falten?\n\nNo modifica el stock actual (solo completa el historial del kárdex).')) return;

  d.kardex = d.kardex || [];
  var nSa = 0, nLink = 0;

  function findProd(l){
    if(!l) return null;
    if(l.prodId != null && l.prodId !== ''){
      var p = (d.productos || []).find(function(x){ return String(x.id) === String(l.prodId); });
      if(p) return p;
    }
    var cod = String(l.cod || l.codigo || l.codigoPrincipal || '').trim().toLowerCase();
    if(cod){
      var p2 = (d.productos || []).find(function(x){ return String(x.cod || '').toLowerCase() === cod; });
      if(p2) return p2;
    }
    var nom = String(l.nom || l.desc || l.descripcion || '').trim().toLowerCase();
    if(nom){
      var p3 = (d.productos || []).find(function(x){ return String(x.nom || '').toLowerCase() === nom; });
      if(p3) return p3;
    }
    return null;
  }

  var ventas = (d.ventas || []).slice().sort(function(a, b){
    return String(a.fecha || '').localeCompare(String(b.fecha || '')) || ((a.id || 0) - (b.id || 0));
  });

  ventas.forEach(function(v){
    if(v.estado === 'ANULADA' || v.esNotaCredito || v.codDoc === '04') return;
    var num = v.num || ('V' + v.id);
    (v.lineas || []).forEach(function(l){
      var p = findProd(l);
      if(!p) return;
      if(l.prodId == null || l.prodId === ''){ l.prodId = p.id; nLink++; }
      if(!l.cod) l.cod = p.cod;
      var cant = +l.cant || +l.cantidad || 0;
      if(cant <= 0) return;
      var ya = d.kardex.some(function(k){
        return k.tipo === 'SA' && String(k.prodId) === String(p.id) &&
          String(k.glosa || '').indexOf(String(num)) >= 0 &&
          Math.abs((+k.saU || +k.cant || 0) - cant) < 0.0001;
      });
      if(ya) return;
      try{
        window.registrarKardex(p.id, 'SA', cant, +p.costo || 0, 'Venta ' + num + (v.cliente ? ' · ' + v.cliente : ''), v.fecha);
        nSa++;
      }catch(e){ console.warn(e); }
      // precio de catálogo si faltaba
      var pu = +(l.precio != null ? l.precio : l.punit) || 0;
      if(pu > 0 && !(+p.precio > 0)){
        p.precio = r2(pu);
        if(!(+p.pvp > 0)) p.pvp = r2(pu);
      }
    });
    // marcar invAplicado sin volver a descontar stock (ya estaba en existencia)
    if(v.invAplicado == null && window.JAV_INV && typeof window.JAV_INV.stampAplicado === 'function'){
      try{ window.JAV_INV.stampAplicado(v); }catch(e){}
    } else if(v.invAplicado == null){
      var m = {};
      (v.lineas || []).forEach(function(l){
        if(l.prodId != null && l.prodId !== ''){
          var k = String(l.prodId);
          m[k] = r2((m[k] || 0) + (+l.cant || 0));
        }
      });
      v.invAplicado = m;
    }
  });

  try{ if(typeof sv === 'function') sv(); }catch(e){}
  try{ if(typeof window.rKardex === 'function') window.rKardex(); }catch(e){}
  T('Kárdex histórico: ' + nSa + ' salida(s) registradas' + (nLink ? ' · ' + nLink + ' línea(s) vinculadas por código' : ''));
};

/* ---------- Botones operativos en Inventario / Producto / Kárdex ---------- */
function ensureOpsInv(){
  if($('jav21Ops')) return;
  var sec = $('sec-cInv');
  if(!sec) return;
  var bar = sec.querySelector('.panel .flex') || sec.querySelector('.panel');
  if(!bar) return;
  var box = document.createElement('div');
  box.id = 'jav21Ops';
  box.className = 'flex flex-wrap gap-2 mb-2 p-2 rounded-lg border text-xs';
  box.innerHTML =
    '<button type="button" class="btn btn-n btn-sm" onclick="(function(){var n=prompt(\'Copias por producto\',\'1\');if(n==null)return;imprimirEtiquetasBarras(null,+n||1)})()"><i class="fas fa-barcode"></i> Etiquetas barras</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="(function(){if(window.JAV_INV&&JAV_INV.completarPrecios){var d=D();var n=JAV_INV.completarPrecios(d,false);try{sv()}catch(e){}try{rInventario()}catch(e){}T(n?(\'Precios sugeridos: \'+n):\'Catálogo de precios al día\')}else T(\'Módulo precios no cargado\',true)})()"><i class="fas fa-tags"></i> Completar P.VENTA</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="(function(){if(window.JAV_INV&&JAV_INV.conciliarKardex)JAV_INV.conciliarKardex();else T(\'Conciliar no disponible\',true)})()"><i class="fas fa-balance-scale"></i> Conciliar kárdex</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="repararKardexHistoricoVentas()"><i class="fas fa-history"></i> Reparar salidas históricas</button>';
  if(bar.classList && bar.classList.contains('flex')) bar.parentElement.insertBefore(box, bar);
  else bar.insertBefore(box, bar.firstChild);
}

function ensureOpsKardex(){
  var root = $('kardexRoot');
  if(!root || $('btnRepararKx')) return;
  var panel = root.querySelector('.panel') || root.firstElementChild;
  if(!panel) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.id = 'btnRepararKx';
  b.className = 'btn btn-o btn-sm';
  b.innerHTML = '<i class="fas fa-history"></i> Reparar salidas históricas';
  b.onclick = function(){ window.repararKardexHistoricoVentas(); };
  panel.appendChild(b);

  if(!$('btnEtiquetasKx')){
    var b2 = document.createElement('button');
    b2.type = 'button';
    b2.id = 'btnEtiquetasKx';
    b2.className = 'btn btn-n btn-sm';
    b2.innerHTML = '<i class="fas fa-barcode"></i> Etiquetas';
    b2.onclick = function(){
      var n = prompt('Copias por producto', '1');
      if(n == null) return;
      window.imprimirEtiquetasBarras(null, +n || 1);
    };
    panel.appendChild(b2);
  }
}

function ensureOpsProd(){
  if($('btnEtiquetaProd')) return;
  var inp = $('prBarcode');
  if(!inp || !inp.parentElement) return;
  var row = inp.closest('.flex') || inp.parentElement;
  var b = document.createElement('button');
  b.type = 'button';
  b.id = 'btnEtiquetaProd';
  b.className = 'btn btn-n btn-sm';
  b.title = 'Imprimir etiqueta de este producto';
  b.innerHTML = '<i class="fas fa-print"></i>';
  b.onclick = function(){
    var id = ($('prEditId') || {}).value;
    if(!id){
      var cod = ($('prCod') || {}).value;
      var d = D();
      var p = d && (d.productos || []).find(function(x){ return String(x.cod) === String(cod); });
      if(p) id = p.id;
    }
    if(!id){ T('Guarde o seleccione un producto', true); return; }
    var n = prompt('Copias de etiqueta:', '1');
    if(n == null) return;
    window.imprimirEtiquetasBarras([id], +n || 1);
  };
  row.appendChild(b);
  setTimeout(window.previewBarcodeProducto, 80);
}

document.addEventListener('input', function(e){
  if(e.target && e.target.id === 'prBarcode') window.previewBarcodeProducto();
});

var _genBC = window.genSoloBarcode;
if(typeof _genBC === 'function' && !_genBC._v121){
  window.genSoloBarcode = function(){
    var r = _genBC.apply(this, arguments);
    setTimeout(window.previewBarcodeProducto, 40);
    return r;
  };
  window.genSoloBarcode._v121 = true;
}

/* ---------- Nav hooks ---------- */
var _nav = window.navCli;
if(typeof _nav === 'function' && !_nav._v121){
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    setTimeout(function(){
      try{
        if(s === 'cInv'){ ensureOpsInv(); if(typeof window.tfRender === 'function' && $('tfRoot')) window.tfRender(); }
        if(s === 'cProd'){ ensureOpsProd(); window.previewBarcodeProducto(); }
        if(s === 'cKardex'){ ensureOpsKardex(); }
        if(s === 'cFact'){
          // asegurar precios sugeridos al facturar
          var d = D();
          if(d && window.JAV_INV && typeof window.JAV_INV.completarPrecios === 'function'){
            window.JAV_INV.completarPrecios(d, false);
          }
        }
      }catch(err){ console.warn(err); }
    }, 180);
    return r;
  };
  window.navCli._v121 = true;
}

/* ---------- Arranque: normalizar precios sin tocar stock ---------- */
setTimeout(function(){
  try{
    var d = D();
    if(d && window.JAV_INV){
      if(typeof window.JAV_INV.normalizar === 'function') window.JAV_INV.normalizar();
      else if(typeof window.JAV_INV.completarPrecios === 'function') window.JAV_INV.completarPrecios(d, false);
    }
  }catch(e){}
  try{
    var badge = document.querySelector('.badge, [class*="Admin"]');
    // title
    if(document.title && document.title.indexOf('JAVTEFA') >= 0) document.title = 'JAVTEFA ERP v10.21';
  }catch(e){}
}, 1200);

console.log('JAVTEFA v10.21 UNIFICADO · JAV_INV + buscador + toma física + etiquetas barras + reparar kárdex histórico');
})();
