/* js/parches/09-javtefa-v117-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 35571-35701 id=javtefa-v117-patch ==== */
/* ===== JAVTEFA v10.17 · 4 iconos en ventas + código en previsualización ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){}};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function fM(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); }

/** Inserta botón Editar si falta (4to icono) */
window.javtefaInyectarBtnEditarVentas = function(){
  var tb = $('ventasTabla');
  if(!tb || !activeCli) return;
  var rows = tb.querySelectorAll('tr');
  rows.forEach(function(tr){
    var cell = tr.querySelector('td:last-child');
    if(!cell) return;
    // Ya tiene editar?
    if(/editarVenta\s*\(/.test(cell.innerHTML)) return;
    var delBtn = cell.querySelector('button[onclick*="delVenta"]');
    var m = delBtn && /delVenta\(([^)]+)\)/.exec(delBtn.getAttribute('onclick')||'');
    if(!m){
      // intentar desde preview
      var prevBtn = cell.querySelector('button[onclick*="previewVenta"]');
      m = prevBtn && /previewVenta\(([^)]+)\)/.exec(prevBtn.getAttribute('onclick')||'');
    }
    if(!m) return;
    var id = m[1];
    var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(id); });
    if(!v || v.estado==='ANULADA') return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-o btn-sm';
    btn.title = 'Editar venta / códigos de producto';
    btn.innerHTML = '<i class="fas fa-pen"></i>';
    btn.setAttribute('onclick', 'editarVenta('+id+')');
    // Insertar antes del eliminar (último)
    if(delBtn) cell.insertBefore(btn, delBtn);
    else cell.appendChild(btn);
    // espacio
    if(delBtn) cell.insertBefore(document.createTextNode(' '), delBtn);
  });
};

(function(){
  var prev = window.rVentas;
  if(typeof prev==='function' && !prev._v117){
    window.rVentas = function(){
      var r = prev.apply(this, arguments);
      try{ window.javtefaInyectarBtnEditarVentas(); }catch(e){}
      return r;
    };
    window.rVentas._v117 = true;
  }
})();

/** Previsualización con columna CÓDIGO */
window.previewVenta = function(id){
  if(!activeCli) return;
  var v = (activeCli.contData.ventas||[]).find(function(x){ return String(x.id)===String(id); });
  if(!v){ T('Venta no encontrada', true); return; }
  var num = v.num||'';
  try{
    if(typeof isTipoComprobante==='function' && isTipoComprobante(num) && v.claveAcceso){
      var pc = parseClaveAcceso(v.claveAcceso);
      if(pc) num = pc.num;
    }
  }catch(e){}

  var old = $('modalPrevVenta'); if(old) old.remove();

  var lineas = (v.lineas||[]).map(function(l){
    var cod = l.cod || l.codigo || l.codigoPrincipal || '';
    var nom = l.nom || l.desc || l.descripcion || '';
    var cant = l.cant || l.cantidad || 1;
    var punit = +(l.pvp||l.precio||l.punit||0);
    var tot = +(l.total||l.tot|| (cant*punit)) || 0;
    return '<tr>'+
      '<td class="font-mono text-[10px]">'+esc(cod)+'</td>'+
      '<td>'+esc(nom)+'</td>'+
      '<td class="text-right">'+cant+'</td>'+
      '<td class="text-right">'+fM(punit)+'</td>'+
      '<td class="text-right">'+fM(tot)+'</td></tr>';
  }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin detalle de líneas (importe XML para ver códigos)</td></tr>';

  var html =
    '<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevVenta">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
    '<h3 class="font-bold text-navy-900">Comprobante '+esc(num)+'</h3>'+
    '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="text-xs space-y-1 mb-3">'+
    '<div><b>Fecha:</b> '+esc(v.fecha)+'</div>'+
    '<div><b>Cliente:</b> '+esc(v.cliente||'')+' · '+esc(v.ident||'')+'</div>'+
    '<div><b>Clave acceso:</b> <span class="font-mono break-all">'+(v.claveAcceso||'—')+'</span></div>'+
    '<div><b>N° Autorización:</b> <span class="font-mono">'+(v.nroAuth||v.claveAcceso||'—')+'</span></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-2">'+
    '<div class="card-s"><div class="num text-sm">'+fM((+v.base||0)+(+v.base0||0))+'</div><div class="lbl">Base</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.iva)+'</div><div class="lbl">IVA</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.total)+'</div><div class="lbl">Total</div></div>'+
    '</div></div>'+
    '<table class="tbl text-xs"><thead><tr>'+
    '<th>Código</th><th>Detalle</th><th>Cant</th><th>P.Unit</th><th>Total</th>'+
    '</tr></thead><tbody>'+lineas+'</tbody></table>'+
    '<div class="flex justify-end gap-2 mt-3">'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove();editarVenta('+v.id+')"><i class="fas fa-pen"></i> Editar</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i> Cerrar</button>'+
    '</div></div></div>';

  document.body.insertAdjacentHTML('beforeend', html);
};

// Al entrar a facturación, refrescar botones
(function(){
  var prevNav = window.navCli;
  if(typeof prevNav==='function' && !prevNav._v117){
    window.navCli = function(e,s){
      var r = prevNav.apply(this, arguments);
      if(s==='cFact') setTimeout(function(){
        try{ if(typeof window.rVentas==='function') window.rVentas(); }catch(err){}
        try{ window.javtefaInyectarBtnEditarVentas(); }catch(err){}
      }, 100);
      return r;
    };
    window.navCli._v117 = true;
  }
})();

console.log('JAVTEFA v10.17 · 4 iconos ventas (copiar/ver/editar/eliminar) + código en preview');
})();
