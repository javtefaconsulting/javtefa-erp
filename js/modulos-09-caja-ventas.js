/* js/modulos-09-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 16713-16907 ==== */
/* ===== JAVTEFA v6.49.2 · Filtro compras totales correctos · Casilleros 111/113/115 sin $ ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x||0).toFixed(2); };

/** Clasificación robusta: PERSONAL / REVISAR / NEGOCIO */
window.clasifDe = function(g){
  if(!g) return 'REVISAR';
  if(g.clasificacion === 'PERSONAL' || g.gastoPersonal === true) return 'PERSONAL';
  if(g.clasificacion === 'REVISAR') return 'REVISAR';
  if(g.clasificacion === 'NEGOCIO') return 'NEGOCIO';
  // Sin clasificación explícita: importados sin decidir → REVISAR; resto NEGOCIO
  if(g.importado && !g.clasificacion) return 'REVISAR';
  if((g.tipoGasto||'').indexOf('Personal') >= 0) return 'PERSONAL';
  return 'NEGOCIO';
};
window.clOf = window.clasifDe;

/** Totales del listado filtrado (siempre sobre la lista visible) */
window.rCompras = function(){
  if(!activeCli) return;
  var desde = ($('gFDesde')||{}).value || '';
  var hasta = ($('gFHasta')||{}).value || '';
  var filtro = ($('gFiltroTipo')||{}).value || window._gFiltroExtra || '';
  var all = (activeCli.contData.compras || []).slice().reverse();
  var list = all.slice();

  if(desde) list = list.filter(function(g){ return g.fecha >= desde; });
  if(hasta) list = list.filter(function(g){ return g.fecha <= hasta; });
  if(filtro === 'personal') list = list.filter(function(g){ return clasifDe(g) === 'PERSONAL'; });
  if(filtro === 'negocio')  list = list.filter(function(g){ return clasifDe(g) === 'NEGOCIO'; });
  if(filtro === 'revisar')  list = list.filter(function(g){ return clasifDe(g) === 'REVISAR'; });
  if(filtro === 'cedula')   list = list.filter(function(g){ return String(g.provIdent||'').replace(/\D/g,'').length === 10; });
  if(filtro === 'ruc')      list = list.filter(function(g){ return String(g.provIdent||'').replace(/\D/g,'').length === 13; });

  // Sumas SOLO del listado filtrado (lo que se ve en pantalla)
  function sumCl(c){
    return list.filter(function(g){ return clasifDe(g) === c; })
               .reduce(function(s,g){ return s + (+g.total || 0); }, 0);
  }
  var totN = sumCl('NEGOCIO');
  var totP = sumCl('PERSONAL');
  var totR = sumCl('REVISAR');
  var totAll = list.reduce(function(s,g){ return s + (+g.total || 0); }, 0);

  var gc = $('gCount');
  if(gc){
    gc.innerHTML =
      '<b>'+list.length+'</b> filtradas · '+
      '<span class="text-emerald-700">Negocio '+fm(totN)+'</span> · '+
      '<span class="text-slate-600">Personal '+fm(totP)+'</span> · '+
      '<span class="text-amber-700">Por verificar '+fm(totR)+'</span>'+
      (list.length !== all.length ? ' <span class="text-[10px] text-slate-400">(de '+all.length+' total)</span>' : '');
  }

  // Resaltar filtro rápido activo
  try{
    document.querySelectorAll('#gQuickFilters [data-qf]').forEach(function(b){
      var on = (b.getAttribute('data-qf')||'') === (filtro||'');
      b.className = on ? 'btn btn-n btn-sm py-0.5 px-2 text-[11px]' : 'btn btn-o btn-sm py-0.5 px-2 text-[11px]';
    });
  }catch(e){}

  var tb = $('comprasTabla');
  if(!tb) return;

  // Preferir render rico si hay helpers de fila
  var hasSel = typeof window.selClasif === 'function' || typeof window._selClasif === 'function';
  tb.innerHTML = list.map(function(g){
    var cl = clasifDe(g);
    var hasXml = !!(g.xmlRaw || (g.lineas && g.lineas.length));
    var clasifCell;
    if(typeof window.selClasif === 'function'){
      clasifCell = selClasif(g);
    } else if(typeof window._selClasif === 'function'){
      clasifCell = _selClasif(g);
    } else {
      clasifCell =
        '<select class="inp text-[11px] py-0.5" onchange="setClasifCompra('+g.id+',this.value)">'+
        '<option value="NEGOCIO"'+(cl==='NEGOCIO'?' selected':'')+'>Negocio</option>'+
        '<option value="PERSONAL"'+(cl==='PERSONAL'?' selected':'')+'>Personal</option>'+
        '<option value="REVISAR"'+(cl==='REVISAR'?' selected':'')+'>Por verificar</option>'+
        '</select>';
    }
    var tipoCell = (typeof window.selTipo === 'function') ? selTipo(g) : ('<span class="text-xs">'+(g.tipoGasto||'—')+'</span>');
    var catCell = (typeof window.selCat === 'function') ? selCat(g) : (typeof window._selCat === 'function' ? _selCat(g) : '—');
    return '<tr class="hover:bg-slate-50" ondblclick="typeof previewCompra===\'function\'&&previewCompra('+g.id+')">'+
      '<td class="text-xs whitespace-nowrap">'+(g.fecha||'—')+'</td>'+
      '<td class="text-xs">'+(g.prov||'—')+(g.importado?' <span class="badge b-i">Imp</span>':'')+'</td>'+
      '<td class="text-xs font-mono">'+(g.provIdent||'—')+'</td>'+
      '<td class="text-xs font-mono">'+(g.num||'—')+'</td>'+
      '<td>'+clasifCell+'</td>'+
      '<td>'+tipoCell+'</td>'+
      '<td class="text-xs">'+catCell+'</td>'+
      '<td class="text-right text-xs">'+fm(g.base||0)+'</td>'+
      '<td class="text-right text-xs">'+fm(g.iva||0)+'</td>'+
      '<td class="text-right text-xs font-semibold">'+fm(g.total||0)+'</td>'+
      '<td class="text-xs">'+(g.pago||'—')+'</td>'+
      '<td class="whitespace-nowrap">'+
        '<button class="btn btn-o btn-sm" title="Previsualizar" onclick="event.stopPropagation();previewCompra('+g.id+')"><i class="fas fa-eye"></i></button> '+
        '<button class="btn btn-o btn-sm" title="XML/RIDE" onclick="event.stopPropagation();typeof adjuntarXmlCompra===\'function\'&&adjuntarXmlCompra('+g.id+')"><i class="fas fa-file-code"></i></button> '+
        '<button class="btn btn-d btn-sm" title="Eliminar" onclick="event.stopPropagation();if(confirm(\'¿Eliminar?\'))delCompra('+g.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('') || '<tr><td colspan="12" class="text-slate-400 text-sm">Sin compras con el filtro actual</td></tr>';
};

window.setFiltroCompra = function(v){
  var sel = $('gFiltroTipo');
  if(sel){
    if(v && ![].some.call(sel.options, function(o){ return o.value === v; })){
      var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o);
    }
    sel.value = v || '';
  }
  window._gFiltroExtra = v || '';
  rCompras();
};

/* ---- F104: casilleros de CANTIDAD (111, 113, 115, 117, 119) sin signo $ ---- */
var COUNT_CAS = {111:1, 113:1, 115:1, 117:1, 119:1};

var _rF104 = window.rF104Full;
window.rF104Full = function(){
  if(!activeCli || !$('sec-cIva')) return;
  var box = $('f104Full');
  if(!box){
    box = document.createElement('div');
    box.id = 'f104Full';
    box.className = 'panel mt-4';
    $('sec-cIva').appendChild(box);
  }
  var perEl = $('f104Per');
  var per = (perEl && perEl.value) || (function(){
    var n = new Date(); n.setMonth(n.getMonth()-1);
    return n.toISOString().slice(0,7);
  })();
  var C = typeof f104Calc === 'function' ? f104Calc(per) : {};
  var meta = C._meta || {};

  function fmtVal(k){
    if(k == null) return '';
    var v = C[k];
    if(v == null || typeof v !== 'number') return '';
    if(k === 563) return Number(v).toFixed(4);
    // Casilleros de cantidad: entero sin $
    if(COUNT_CAS[k] || (k >= 111 && k <= 119)) return String(Math.round(v));
    return fm(v);
  }
  function cell(k){
    if(k == null) return '<td></td><td></td>';
    if(k === 'V0') return '<td class="font-mono text-[10px]">—</td><td class="text-right">'+fm(C['V0']||0)+'</td>';
    var isMan = (window.F104_MAN||[]).indexOf(+k) >= 0 && !COUNT_CAS[k];
    var val = C[k]; if(val == null) val = 0;
    var isCount = !!COUNT_CAS[k] || (k >= 111 && k <= 119);
    if(isMan){
      return '<td class="font-mono text-[10px]">'+k+'</td><td class="text-right"><input type="number" step="0.01" class="inp text-xs text-right w-24" value="'+(C._M&&C._M[k]!=null?C._M[k]:'')+'" placeholder="'+fmtVal(k)+'" onchange="f104Set(\''+per+'\','+k+',this.value)"></td>';
    }
    var hl = (+k===501||+k===511||+k===521) ? ' font-bold text-amber-800' : '';
    // Cantidades: sin formato monetario, alineadas al centro-derecha
    if(isCount){
      return '<td class="font-mono text-[10px]">'+k+'</td><td class="text-right font-semibold">'+(Math.round(+val||0))+' <span class="text-[10px] text-slate-400 font-normal">doc.</span></td>';
    }
    return '<td class="font-mono text-[10px]">'+k+'</td><td class="text-right'+hl+'">'+fm(val)+'</td>';
  }

  box.innerHTML =
    '<h3 class="font-bold text-navy-900 mb-2">Formulario 104 · casilleros SRI (cálculo en línea)</h3>'+
    '<div class="flex flex-wrap gap-2 items-end mb-3">'+
    '<div><label class="lbl">Período fiscal</label><input id="f104Per" type="month" class="inp" value="'+per+'" onchange="rF104Full()"></div>'+
    '<button class="btn btn-n btn-sm" onclick="rF104Full()"><i class="fas fa-sync"></i> Recalcular</button>'+
    (meta.nAF ? '<span class="badge b-w text-xs">'+meta.nAF+' Activo(s) Fijo → cas. 501</span>' : '')+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">'+
    '<div class="card-s"><div class="num text-base">'+fm(C[401])+'</div><div class="lbl">401 Ventas</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fm(C[500])+'</div><div class="lbl">500 Compras</div></div>'+
    '<div class="card-s" style="border-top-color:#d97706"><div class="num text-base text-amber-800">'+fm(C[501])+'</div><div class="lbl">501 Activos fijos</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fm(C[564])+'</div><div class="lbl">564 Crédito trib.</div></div>'+
    '<div class="card-s" style="border-top-color:#dc2626"><div class="num text-base">'+fm(C[902])+'</div><div class="lbl">902 A pagar</div></div></div>'+
    '<div style="overflow-x:auto"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th>Cas.</th><th class="text-right">Bruto</th><th>Cas.</th><th class="text-right">Neto</th><th>Cas.</th><th class="text-right">Impuesto / Cant.</th></tr></thead><tbody>'+
    (window.F104_ROWS||[]).map(function(r){
      if(r[0]==='h') return '<tr><td colspan="7" class="font-bold text-white" style="background:#0c1e33">'+r[1]+'</td></tr>';
      if(r[0]==='T') return '<tr class="bg-amber-50 font-bold"><td>'+r[1]+'</td>'+cell(r[2])+cell(r[3])+cell(r[4])+'</tr>';
      var hl = (r[2]===501||r[3]===511||r[4]===521) ? ' class="bg-amber-50/60"' : '';
      return '<tr'+hl+'><td>'+r[1]+'</td>'+cell(r[2])+cell(r[3])+cell(r[4])+'</tr>';
    }).join('')+
    '</tbody></table></div>'+
    '<p class="text-[10px] text-slate-500 mt-2">Casilleros <b>111, 113, 115</b> = cantidad de comprobantes (sin $). Casillero <b>501</b> = Activo Fijo.</p>';
};

console.log('JAVTEFA v6.49.2 OK — Filtro compras totales correctos · 111/113/115 sin $');
})();
