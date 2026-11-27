/* js/modulos-37-inventario.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 25487-26123 ==== */
/* ============================================================================
 * JAVTEFA ERP v9.6 — 20 recomendaciones en 3 bloques
 * B1 (1-8)  Datos confiables SRI + inventario
 * B2 (9-15) Confección y costos
 * B3 (16-20) Despacho multi-cliente
 * ============================================================================ */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
var fM = function(x){ return (typeof window.fM==='function') ? window.fM(x) : ('$'+(+x||0).toFixed(2)); };
var toast = window.toast || function(m){ try{ console.log(m); }catch(e){} };
var bit = function(a,b){ try{ if(typeof bitAudit==='function') bitAudit(a,b); else if(typeof window.bit==='function') window.bit(a,b); }catch(e){} };
var sv = function(){ try{ if(typeof window.sv==='function') window.sv(); }catch(e){} };

function tipoDe(p){
  var t = String((p&&p.tipoInv)||'').toUpperCase();
  if(t) return t;
  var c = String((p&&(p.cat||p.categoria))||'');
  if(/materia/i.test(c)) return 'MATERIA_PRIMA';
  if(/insumo/i.test(c)) return 'INSUMO';
  if(/proceso|wip/i.test(c)) return 'WIP';
  if(/terminad/i.test(c)) return 'PRODUCTO_TERMINADO';
  return 'MERCADERIA';
}
function labelTipo(t){
  return ({MATERIA_PRIMA:'Materia prima',INSUMO:'Insumo',WIP:'En proceso',PRODUCTO_TERMINADO:'Prod. terminado',MERCADERIA:'Mercadería'}[t]||t||'—');
}
function clCompra(g){
  if(typeof clasifDe==='function') return clasifDe(g);
  if(typeof clOf==='function') return clOf(g);
  if(g.gastoPersonal || g.clasificacion==='PERSONAL') return 'PERSONAL';
  return g.clasificacion || 'NEGOCIO';
}
function roleUser(){
  try{
    var u = (window.user && (user.rol||user.role||user.user)) || ($('hdrUser')&&$('hdrUser').textContent) || '';
    return String(u).toLowerCase();
  }catch(e){ return ''; }
}
function isCajero(){ return /cajero/.test(roleUser()); }
function isAdmin(){ return /admin/.test(roleUser()) || !roleUser(); }

/* ========== B1 · 1 Doble carga de stock ========== */
window.yaCargoInventarioCompra = function(g, cod){
  if(!activeCli || !g) return false;
  var d = activeCli.contData;
  var prods = d.productos||[];
  for(var i=0;i<prods.length;i++){
    var p = prods[i];
    if(p.compraId && String(p.compraId)!==String(g.id)) continue;
    if(cod && p.cod !== cod) continue;
    if((p.movimientos||[]).some(function(m){ return m.compraId===g.id && m.tipo==='entrada_compra'; })) return true;
  }
  if((d.kardex||[]).some(function(k){ return k.compraId===g.id && (k.tipo==='EN'||k.tipo==='entrada'); })) return true;
  return !!g._invAplicado;
};

/* ========== B1 · 2 Cuadre desglose vs base ========== */
var _mdiConfirmar = window.mdiConfirmar;
window.mdiConfirmar = function(){
  try{
    if(typeof window.mdiSyncFromDom==='function') window.mdiSyncFromDom();
    var rows = (window._mdiRows||[]).filter(function(r){ return (+r.cant||0)>0; });
    var suma = r2(rows.reduce(function(a,r){ return a+(+r.importe||0); },0));
    var base = r2(window._mdiBase||0);
    var diff = r2(base - suma);
    if(Math.abs(diff) >= 0.05){
      var ok = confirm('La suma de importes ($'+suma.toFixed(2)+') no cuadra con la base de factura ($'+base.toFixed(2)+').\nDiferencia: $'+diff.toFixed(2)+'.\n\n¿Registrar justificación y continuar?');
      if(!ok) return;
      var just = prompt('Justificación del descuadre (obligatoria, queda en bitácora):','');
      if(!just || !String(just).trim()){ toast('Debe indicar justificación o cuadre los importes', true); return; }
      if(window._mdiG){
        window._mdiG.desgloseJustificacion = String(just).trim();
        window._mdiG.desgloseDiff = diff;
      }
      bit('Desglose con diferencia', 'diff $'+diff.toFixed(2)+' · '+just);
    }
  }catch(e){}
  if(typeof _mdiConfirmar==='function') return _mdiConfirmar.apply(this, arguments);
};

var _aplicarDesg = window.aplicarDesgloseAlInventario;
window.aplicarDesgloseAlInventario = function(g, tipo, desglose){
  if(!g) return;
  if(isCajero()){ toast('El rol cajero no puede aplicar desglose a inventario', true); return; }
  desglose = desglose || g.desgloseInv || [];
  // Evitar doble carga global
  if(g._invAplicado && !(desglose.length && confirm('Esta compra ya tiene inventario aplicado. ¿Reabrir solo para ítems nuevos (sin duplicar existentes)?'))){
    toast('Inventario ya aplicado para esta compra', true); return;
  }
  // Filtrar filas ya cargadas
  var nuevos = [];
  desglose.forEach(function(row, idx){
    var cod = String((g.num||('CMP-'+g.id))+'-'+idx).replace(/\s/g,'').slice(0,40);
    if(window.yaCargoInventarioCompra(g, cod)) return;
    nuevos.push(row);
  });
  if(!nuevos.length && g._invAplicado){ toast('No hay ítems nuevos que cargar', true); return; }
  if(typeof _aplicarDesg==='function'){
    var prev = g.desgloseInv;
    if(nuevos.length && nuevos.length < desglose.length) g.desgloseInv = nuevos;
    _aplicarDesg(g, tipo, nuevos.length?nuevos:desglose);
    g.desgloseInv = prev || desglose;
  }
  g._invAplicado = true;
  g.tipoInv = tipo;
  bit('Aplicó desglose inventario', (g.num||g.id)+' · '+tipo+' · '+(desglose.length)+' ítems');
  sv();
};

/* ========== B1 · 5 Sync compra → asiento (hook ligero) ========== */
window.postAsientoDesgloseCompra = function(g, tipo, desglose){
  if(!activeCli || !g || typeof window.postAsiento!=='function' && typeof window.addAsiento!=='function') return;
  try{
    var total = r2((desglose||[]).reduce(function(a,r){ return a+(+r.importe||0); },0));
    if(total<=0) total = r2((+g.base||0)+(+g.base0||0));
    var cta = tipo==='MATERIA_PRIMA'?'Inventario materia prima':(tipo==='INSUMO'?'Inventario insumos':(tipo==='PRODUCTO_TERMINADO'?'Inventario PT':'Inventario mercaderías'));
    // No duplicar
    var asientos = activeCli.contData.asientos||activeCli.contData.diario||[];
    if(asientos.some(function(a){ return a.ref==='desglose-'+g.id || a.origen==='desglose-'+g.id; })) return;
    if(typeof window.postAsiento==='function'){
      window.postAsiento([
        { cuenta: cta, debe: total, haber: 0 },
        { cuenta: 'Cuentas por pagar / Caja', debe: 0, haber: total }
      ], 'desglose-'+g.id, g.fecha);
    }
  }catch(e){ console.warn('postAsientoDesglose', e); }
};

var _ap2 = window.aplicarDesgloseAlInventario;
window.aplicarDesgloseAlInventario = function(g, tipo, desglose){
  var r = _ap2.apply(this, arguments);
  try{ window.postAsientoDesgloseCompra(g, tipo, desglose||g.desgloseInv); }catch(e){}
  return r;
};

/* ========== B1 · 8 Bitácora cambio tipo gasto ========== */
var _setTipo = window.setTipoGastoCompra;
window.setTipoGastoCompra = function(id, v){
  if(isCajero()){ toast('Cajero no puede cambiar tipo de gasto a inventario', true); return; }
  var g = activeCli && (activeCli.contData.gastos||[]).find(function(x){ return String(x.id)===String(id); });
  var prev = g && g.tipoGasto;
  var r = typeof _setTipo==='function' ? _setTipo.apply(this, arguments) : undefined;
  if(g && prev !== v){
    bit('Cambio tipo gasto', 'Compra '+(g.num||id)+': '+(prev||'—')+' → '+v);
    g._histTipoGasto = g._histTipoGasto||[];
    g._histTipoGasto.push({ fecha: new Date().toISOString(), de: prev, a: v, user: roleUser() });
    sv();
  }
  return r;
};

/* ========== B1 · 6 Checklist pre-cierre SRI ========== */
window.checklistPreCierreSRI = function(mes, anio){
  if(!activeCli) return [];
  var d = activeCli.contData;
  var checks = [];
  var gastos = (d.gastos||[]).filter(function(g){
    var f = String(g.fecha||'');
    return f.slice(0,4)==String(anio) && (+f.slice(5,7)===+mes);
  });
  var ventas = (d.ventas||d.facturas||[]).filter(function(v){
    var f = String(v.fecha||'');
    return f.slice(0,4)==String(anio) && (+f.slice(5,7)===+mes);
  });
  checks.push({ ok: true, txt: 'Compras del periodo: '+gastos.length });
  checks.push({ ok: true, txt: 'Ventas del periodo: '+ventas.length });
  var pers = gastos.filter(function(g){ return clCompra(g)==='PERSONAL'; });
  checks.push({ ok: true, txt: pers.length+' compra(s) personales (excluir del costo negocio)' });
  var sinTipo = gastos.filter(function(g){ return clCompra(g)==='NEGOCIO' && !g.tipoGasto; });
  checks.push({ ok: !sinTipo.length, txt: sinTipo.length? (sinTipo.length+' compras negocio sin tipo de gasto'):'Todas las compras negocio tienen tipo' });
  var invSinDesg = gastos.filter(function(g){
    if(clCompra(g)!=='NEGOCIO') return false;
    if(!/materia|insumo|inventario|mercader|producto\s*terminado/i.test(String(g.tipoGasto||''))) return false;
    return !(g.desgloseInv&&g.desgloseInv.length) && !(+g.cantInventario>0);
  });
  checks.push({ ok: !invSinDesg.length, txt: invSinDesg.length? (invSinDesg.length+' compras inventario sin desglose'):'Inventario de compras desglosado' });
  var ret = (d.retenciones||[]).filter(function(r){
    var f = String(r.fecha||'');
    return f.slice(0,4)==String(anio) && (+f.slice(5,7)===+mes);
  });
  checks.push({ ok: true, txt: 'Retenciones del mes: '+ret.length });
  var valorInv = (d.productos||[]).reduce(function(s,p){ return s+(+p.stock||0)*(+p.costo||0); },0);
  checks.push({ ok: valorInv>=0, txt: 'Inventario valorizado: '+fM(valorInv) });
  return checks;
};

var _verPre = window.verificarPreCierre;
window.verificarPreCierre = function(){
  var r = typeof _verPre==='function' ? _verPre.apply(this, arguments) : undefined;
  try{
    var mes = new Date().getMonth()+1, anio = new Date().getFullYear();
    try{
      if(window._cz){ mes = +window._cz.mes || mes; anio = +window._cz.anio || anio; }
    }catch(e){}
    var extra = window.checklistPreCierreSRI(mes, anio);
    var box = $('czChecklist') || $('czEstado');
    if(box && extra.length){
      var html = '<div class="mt-2 text-xs border-t pt-2"><b>Checklist SRI / inventario</b><ul class="mt-1 space-y-0.5">'+
        extra.map(function(c){ return '<li class="'+(c.ok?'text-emerald-700':'text-red-600')+'">'+(c.ok?'✓':'✗')+' '+esc(c.txt)+'</li>'; }).join('')+
        '</ul></div>';
      if($('czChecklist')) $('czChecklist').insertAdjacentHTML('beforeend', html);
      else box.insertAdjacentHTML('afterend', html);
    }
  }catch(e){}
  return r;
};

/* ========== B1 · 7 Tolerancia centavos import SRI ========== */
window.cuadreCentavos = function(a, b, tol){
  tol = tol==null ? 0.01 : tol;
  return Math.abs(r2(a)-r2(b)) <= tol;
};

/* ========== B2 · 9 Inventario filtros (override completo) ========== */
window.invLimpiarFiltros = function(){
  ['invBuscar','invTipo','invFiltro'].forEach(function(id){ if($(id)) $(id).value=''; });
  if($('invOrden')) $('invOrden').value='nom';
  window.rInventario();
};

window.rInventario = function(){
  if(!activeCli) return;
  var list = (activeCli.contData.productos||[]).slice().filter(function(p){ return (p.estado||'ACTIVO')!=='INACTIVO'; });
  var q = (($('invBuscar')||{}).value||'').toLowerCase().trim();
  var f = ($('invFiltro')||{}).value||'';
  var tipo = (($('invTipo')||{}).value||'').toUpperCase();
  var orden = ($('invOrden')||{}).value||'nom';
  if(q){
    list = list.filter(function(p){
      var blob = [p.nom,p.cod,p.cat,p.categoria,p.proveedor,p.prov,p.unidad,tipoDe(p),labelTipo(tipoDe(p))].join(' ').toLowerCase();
      return q.split(/\s+/).every(function(tok){ return blob.indexOf(tok)>=0; });
    });
  }
  if(tipo) list = list.filter(function(p){ return tipoDe(p)===tipo; });
  if(f==='bajo') list = list.filter(function(p){ return (+p.stock||0)<=(+p.min||0) && (+p.stock||0)>0; });
  if(f==='cero') list = list.filter(function(p){ return (+p.stock||0)<=0; });
  if(f==='ok') list = list.filter(function(p){ return (+p.stock||0)>(+p.min||0); });
  list.sort(function(a,b){
    var va=(+a.stock||0)*(+a.costo||0), vb=(+b.stock||0)*(+b.costo||0);
    if(orden==='cod') return String(a.cod||'').localeCompare(String(b.cod||''));
    if(orden==='stock_desc') return (+b.stock||0)-(+a.stock||0);
    if(orden==='valor_desc') return vb-va;
    return String(a.nom||'').localeCompare(String(b.nom||''),'es');
  });
  var valor = list.reduce(function(s,p){ return s+(+p.stock||0)*(+p.costo||0); },0);
  var bajos = list.filter(function(p){ return (+p.stock||0)<=(+p.min||0); }).length;
  var k = $('invKpis');
  if(k){
    var groups = {};
    (activeCli.contData.productos||[]).forEach(function(p){
      if((p.estado||'ACTIVO')==='INACTIVO') return;
      var t = tipoDe(p);
      groups[t] = (groups[t]||0) + (+p.stock||0)*(+p.costo||0);
    });
    k.innerHTML =
      '<div class="card-s"><div class="num">'+list.length+'</div><div class="lbl">Ítems</div></div>'+
      '<div class="card-s"><div class="num">'+fM(valor)+'</div><div class="lbl">Valor filtrado</div></div>'+
      '<div class="card-s" style="border-top-color:#dc2626"><div class="num">'+bajos+'</div><div class="lbl">Bajo mín.</div></div>'+
      '<div class="card-s"><div class="num">'+fM(groups.MATERIA_PRIMA||0)+'</div><div class="lbl">Valor MP</div></div>'+
      '<div class="card-s"><div class="num">'+fM(groups.INSUMO||0)+'</div><div class="lbl">Valor insumos</div></div>'+
      '<div class="card-s"><div class="num">'+fM((groups.PRODUCTO_TERMINADO||0)+(groups.MERCADERIA||0))+'</div><div class="lbl">Valor PT/Merc</div></div>';
    var vt = $('invValPorTipo');
    if(vt){
      vt.innerHTML = ['MATERIA_PRIMA','INSUMO','WIP','PRODUCTO_TERMINADO','MERCADERIA'].map(function(t){
        return '<div class="p-2 rounded border bg-white"><p class="text-[10px] text-slate-500">'+labelTipo(t)+'</p><p class="font-bold">'+fM(groups[t]||0)+'</p></div>';
      }).join('');
    }
  }
  var hint = $('invHint');
  if(hint){
    var tot = (activeCli.contData.productos||[]).filter(function(p){ return (p.estado||'ACTIVO')!=='INACTIVO'; }).length;
    hint.textContent = 'Mostrando '+list.length+' de '+tot+' ítems.';
  }
  var tb = $('invTabla');
  if(!tb) return;
  tb.innerHTML = list.map(function(p){
    var st = +p.stock||0, mn = +p.min||0, res = +p.reservado||0;
    var disp = r2(st - res);
    var badge = st<=0?'b-e':st<=mn?'b-w':'b-ok';
    var txt = st<=0?'Sin stock':st<=mn?'Bajo':'OK';
    var ti = tipoDe(p);
    return '<tr class="'+(st<=mn?'bg-red-50':'')+'">'+
      '<td class="font-mono text-xs">'+(p.cod||'—')+'</td><td>'+esc(p.nom||'—')+'</td>'+
      '<td><span class="badge b-i">'+labelTipo(ti)+'</span></td>'+
      '<td class="text-xs">'+(p.categoria||p.cat||'—')+'</td><td class="text-xs">'+(p.unidad||'u')+'</td>'+
      '<td class="font-semibold '+(st<=mn?'stock-low':'')+'">'+st+'</td>'+
      '<td class="text-xs">'+(res||'—')+'</td><td class="text-xs">'+disp+'</td><td>'+mn+'</td>'+
      '<td>'+fM(p.costo)+'</td><td>'+fM(p.precio)+'</td><td>'+fM(st*(+p.costo||0))+'</td>'+
      '<td><span class="badge '+badge+'">'+txt+'</span></td></tr>';
  }).join('') || '<tr><td colspan="13" class="text-slate-400 text-sm">Sin resultados</td></tr>';
  try{ window.pintarRecoOps && window.pintarRecoOps('invRecoBar'); }catch(e){}
};

window.invFijarMinimosRapidos = function(){
  if(!activeCli) return;
  var def = prompt('Mínimo por defecto para ítems sin mínimo:','5');
  if(def===null) return;
  var n = +def, c = 0;
  (activeCli.contData.productos||[]).forEach(function(p){
    if((+p.min||0)>0) return;
    var t = tipoDe(p);
    if(t==='WIP') return;
    p.min = n; c++;
  });
  sv(); toast('Mínimo '+n+' en '+c+' ítems'); window.rInventario();
};
window.invClasificarSinTipo = function(){
  if(!activeCli) return;
  var c=0;
  (activeCli.contData.productos||[]).forEach(function(p){
    if(p.tipoInv) return;
    p.tipoInv = tipoDe(p); c++;
  });
  sv(); toast(c?'Clasificados '+c:'Todos tenían tipo'); window.rInventario();
};
window.invExportarCSV = function(){
  if(!activeCli) return;
  var rows = [['codigo','nombre','tipo','categoria','unidad','stock','reservado','min','costo','pvp','valor']];
  (activeCli.contData.productos||[]).forEach(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO') return;
    var st=+p.stock||0;
    rows.push([p.cod||'',p.nom||'',tipoDe(p),p.categoria||p.cat||'',p.unidad||'u',st,+p.reservado||0,+p.min||0,+p.costo||0,+p.precio||0,r2(st*(+p.costo||0))]);
  });
  var csv = rows.map(function(r){ return r.map(function(c){ return '"'+String(c).replace(/"/g,'""')+'"'; }).join(','); }).join('\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download = 'inventario_'+(activeCli.ident||'cli')+'.csv';
  a.click();
};

/* ========== B2 · 3 Ficha solo MP/Insumo + 4 validación consumo ========== */
window.productosParaFicha = function(){
  if(!activeCli) return [];
  return (activeCli.contData.productos||[]).filter(function(p){
    if((p.estado||'ACTIVO')==='INACTIVO') return false;
    var t = tipoDe(p);
    return t==='MATERIA_PRIMA' || t==='INSUMO';
  });
};

var _addFc = window.addFcRow;
window.addFcRow = function(tipo){
  var r = typeof _addFc==='function' ? _addFc.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      var allow = window.productosParaFicha();
      var ids = {};
      allow.forEach(function(p){ ids[String(p.id)] = p; });
      document.querySelectorAll('#fcCompRows select, #fcCompRows .fc-prod, select.fc-prod').forEach(function(sel){
        if(sel.tagName!=='SELECT') return;
        var cur = sel.value;
        // rebuild options if too many non-MP
        var opts = sel.querySelectorAll('option');
        if(opts.length > allow.length + 2){
          var html = '<option value="">— MP / Insumo —</option>';
          allow.forEach(function(p){
            html += '<option value="'+p.id+'">'+esc(p.nom)+' ('+labelTipo(tipoDe(p))+') stock '+(+p.stock||0)+' '+(p.unidad||'')+'</option>';
          });
          sel.innerHTML = html;
          if(cur && ids[String(cur)]) sel.value = cur;
        }
      });
    }catch(e){}
  }, 50);
  return r;
};

var _guardarFicha = window.guardarFichaCosto;
window.guardarFichaCosto = function(){
  try{
    var comps = [];
    document.querySelectorAll('#fcCompRows tr').forEach(function(tr){
      var sel = tr.querySelector('select');
      var cantInp = tr.querySelector('input[type="number"], .fc-cant');
      if(!sel) return;
      var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(sel.value); });
      if(!p) return;
      var cant = cantInp ? +cantInp.value : 0;
      var t = tipoDe(p);
      if(t!=='MATERIA_PRIMA' && t!=='INSUMO'){
        toast('La ficha solo admite Materia prima o Insumo: '+p.nom, true);
        throw new Error('ficha-tipo');
      }
      if(cant > 0 && (+p.stock||0) > 0 && cant >= (+p.stock)*0.95){
        var ok = confirm('El consumo de "'+p.nom+'" ('+cant+') es casi todo el stock ('+p.stock+'). ¿Es consumo por prenda o cargó el rollo completo por error?');
        if(!ok) throw new Error('ficha-cant');
      }
      comps.push({ prodId: p.id, cant: cant });
    });
  }catch(e){
    if(e && (e.message==='ficha-tipo'||e.message==='ficha-cant')) return;
  }
  if(typeof _guardarFicha==='function') return _guardarFicha.apply(this, arguments);
};

/* ========== B2 · 11 Reservas al aceptar plan PE ========== */
window.reservarStockPlan = function(plan){
  if(!activeCli || !plan || !plan.fichaId) return false;
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(plan.fichaId); });
  if(!ficha) return false;
  var cant = +plan.cant||0;
  var faltan = [];
  (ficha.componentes||[]).forEach(function(c){
    var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    if(!p) return;
    var need = r2((+c.cant||0)*cant);
    var disp = r2((+p.stock||0) - (+p.reservado||0));
    if(need > disp + 1e-6) faltan.push(p.nom+' (need '+need+', disp '+disp+')');
  });
  if(faltan.length){
    toast('Stock insuficiente para reservar:\n'+faltan.slice(0,4).join('\n'), true);
    return false;
  }
  (ficha.componentes||[]).forEach(function(c){
    var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    if(!p) return;
    p.reservado = r2((+p.reservado||0) + (+c.cant||0)*cant);
  });
  plan.reservado = true;
  bit('Reservó stock plan PE', (plan.fichaNom||'')+' x'+cant);
  sv();
  return true;
};

window.liberarReservaPlan = function(plan){
  if(!activeCli || !plan || !plan.reservado || !plan.fichaId) return;
  var ficha = (activeCli.contData.fichasCosto||[]).find(function(f){ return String(f.id)===String(plan.fichaId); });
  if(!ficha) return;
  var cant = +plan.cant||0;
  (ficha.componentes||[]).forEach(function(c){
    var p = (activeCli.contData.productos||[]).find(function(x){ return String(x.id)===String(c.prodId); });
    if(!p) return;
    p.reservado = Math.max(0, r2((+p.reservado||0) - (+c.cant||0)*cant));
  });
  plan.reservado = false;
  sv();
};

var _aceptar = window.peAceptarPlan;
window.peAceptarPlan = function(){
  if(typeof _aceptar==='function') _aceptar.apply(this, arguments);
  try{
    var plan = window._planProdAceptado;
    if(plan && plan.fichaId){
      if(!window.reservarStockPlan(plan)){
        // plan aceptado pero sin reserva
        toast('Plan aceptado sin reserva de stock (revise existencias)');
      } else {
        toast('Plan aceptado y stock reservado');
      }
      // historial planes
      if(activeCli){
        activeCli.contData.planesPE = activeCli.contData.planesPE || [];
        activeCli.contData.planesPE.push(Object.assign({}, plan));
        sv();
      }
    }
  }catch(e){}
};

var _reest = window.peReestructurar;
window.peReestructurar = function(){
  try{ if(window._planProdAceptado) window.liberarReservaPlan(window._planProdAceptado); }catch(e){}
  if(typeof _reest==='function') return _reest.apply(this, arguments);
};

/* ========== B2 · 12 WIP en listados ========== */
window.valorInventarioWIP = function(){
  if(!activeCli) return 0;
  var s = 0;
  (activeCli.contData.productos||[]).forEach(function(p){
    if(tipoDe(p)==='WIP') s += (+p.stock||0)*(+p.costo||0);
  });
  (activeCli.contData.ordenesProd||[]).forEach(function(o){
    if(o.estado==='EN_PROCESO') s += (+o.costoTotal||0);
  });
  return r2(s);
};

/* ========== B2 · 15 Proveedor habitual solo negocio ========== */
window.proveedoresHabitualesNegocio = function(){
  if(!activeCli) return [];
  var map = {};
  (activeCli.contData.gastos||[]).forEach(function(g){
    if(clCompra(g)!=='NEGOCIO') return;
    var k = String(g.provIdent||g.prov||'').trim();
    if(!k) return;
    if(!map[k]) map[k] = { ident: g.provIdent, nombre: g.prov, n:0 };
    map[k].n++;
  });
  return Object.keys(map).map(function(k){ return map[k]; }).sort(function(a,b){ return b.n-a.n; });
};

var _fillProv = window.fillProdProvSel;
window.fillProdProvSel = function(){
  if(typeof _fillProv==='function') _fillProv.apply(this, arguments);
  setTimeout(function(){
    try{
      var sel = $('prProvHab') || $('prProveedor') || document.querySelector('#prodForm select[id*="rov"]');
      if(!sel) return;
      var list = window.proveedoresHabitualesNegocio();
      if(!list.length) return;
      var cur = sel.value;
      var html = '<option value="">— Proveedor habitual (solo negocio) —</option>';
      list.forEach(function(p){
        html += '<option value="'+esc(p.nombre||p.ident)+'">'+esc(p.nombre||p.ident)+' ('+p.n+')</option>';
      });
      sel.innerHTML = html;
      if(cur) sel.value = cur;
    }catch(e){}
  }, 40);
};

/* ========== B3 · 16 Panel salud / recomendaciones unificado ========== */
window.pintarRecoOps = function(hostId){
  var host = $(hostId);
  if(!host || !activeCli) return;
  var rec = [];
  var prods = activeCli.contData.productos||[];
  var gastos = activeCli.contData.gastos||[];
  var fichas = activeCli.contData.fichasCosto||[];
  var invSin = gastos.filter(function(g){
    if(clCompra(g)!=='NEGOCIO') return false;
    if(!/materia|insumo|inventario|mercader/i.test(String(g.tipoGasto||''))) return false;
    return !(g.desgloseInv&&g.desgloseInv.length) && !(+g.cantInventario>0) && !g._invAplicado;
  });
  if(invSin.length) rec.push({n:'danger',t:'R1 Desglose',m:invSin.length+' compras inventario sin desglose'});
  var bajos = prods.filter(function(p){ return (+p.stock||0)<=(+p.min||0); });
  if(bajos.length) rec.push({n:'warn',t:'R4 Stock',m:bajos.length+' ítems bajo mínimo'});
  var sinTipo = prods.filter(function(p){ return !p.tipoInv && (p.estado||'ACTIVO')!=='INACTIVO'; });
  if(sinTipo.length) rec.push({n:'info',t:'R3 Tipos',m:sinTipo.length+' productos sin tipoInv'});
  var fv = fichas.filter(function(f){ return !(f.componentes&&f.componentes.length); });
  if(fv.length) rec.push({n:'warn',t:'R2 Fichas',m:fv.length+' fichas sin componentes'});
  var wip = (activeCli.contData.ordenesProd||[]).filter(function(o){ return o.estado==='EN_PROCESO'; });
  if(wip.length) rec.push({n:'info',t:'R10 WIP',m:wip.length+' órdenes en proceso · valor ~'+fM(window.valorInventarioWIP())});
  var lastBk = localStorage.getItem('javtefa_last_backup_'+(activeCli.ident||''));
  if(!lastBk || Date.now()-Number(lastBk)>86400000) rec.push({n:'warn',t:'R8 Respaldo',m:'Sin respaldo reciente (>24h)'});

  if(!rec.length){
    host.innerHTML = '<div class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"><i class="fas fa-check-circle"></i> Operación en buen estado · sin alertas prioritarias</div>';
    return;
  }
  host.innerHTML = '<div class="panel py-2 mb-0 border-l-4 border-l-gold-500"><b class="text-sm text-navy-900"><i class="fas fa-lightbulb text-gold-500"></i> Alertas operativas</b>'+
    '<div class="mt-1 space-y-1">'+rec.map(function(r){
      var c = r.n==='danger'?'#b91c1c':(r.n==='warn'?'#b45309':'#1e40af');
      return '<div class="text-xs" style="color:'+c+'"><b>'+esc(r.t)+'</b> — '+esc(r.m)+'</div>';
    }).join('')+'</div></div>';
};

/* ========== B3 · 19 Respaldo al guardar ========== */
var _guardar = window.guardarTodoERP;
window.guardarTodoERP = function(){
  var r = typeof _guardar==='function' ? _guardar.apply(this, arguments) : undefined;
  try{
    if(activeCli){
      localStorage.setItem('javtefa_last_backup_'+(activeCli.ident||activeCli.id||''), String(Date.now()));
      var key = 'javtefa_versions_'+(activeCli.ident||'x');
      var arr = [];
      try{ arr = JSON.parse(localStorage.getItem(key)||'[]'); }catch(e){}
      arr.unshift({ ts: new Date().toISOString(), nProd:(activeCli.contData.productos||[]).length, nGastos:(activeCli.contData.gastos||[]).length, nFichas:(activeCli.contData.fichasCosto||[]).length });
      localStorage.setItem(key, JSON.stringify(arr.slice(0,20)));
    }
  }catch(e){}
  return r;
};

/* ========== B3 · 20 Roles: cajero restringido ========== */
var _cerrarMes = window.cerrarMes;
window.cerrarMes = function(){
  if(isCajero()){ toast('Cajero no puede ejecutar cierre de periodo', true); return; }
  if(typeof _cerrarMes==='function') return _cerrarMes.apply(this, arguments);
};

/* ========== B3 · 17 Log import SRI (helper) ========== */
window.registrarLogImportSRI = function(entrada){
  if(!activeCli) return;
  activeCli.contData.logImportSRI = activeCli.contData.logImportSRI || [];
  activeCli.contData.logImportSRI.unshift(Object.assign({ fecha: new Date().toISOString() }, entrada||{}));
  activeCli.contData.logImportSRI = activeCli.contData.logImportSRI.slice(0, 200);
  sv();
};

/* ========== B2 · Guía producción ========== */
var _rProd = window.rProduccion;
window.rProduccion = function(){
  if(typeof _rProd==='function') _rProd.apply(this, arguments);
  setTimeout(function(){
    try{
      var root = $('prodCostRoot') || $('sec-cProduccion');
      if(!root) return;
      if(!$('prodFlujoGuia')){
        var g = document.createElement('div');
        g.id = 'prodFlujoGuia';
        g.className = 'panel mb-3';
        g.innerHTML = '<p class="text-sm font-semibold mb-1"><i class="fas fa-route text-gold-500"></i> Flujo confección</p>'+
          '<p class="text-xs text-slate-600">1) Compra → desglose MP/Insumo · 2) Ficha por prenda · 3) PE (MC/margen bruto) · 4) Aceptar plan (reserva stock) · 5) Ejecutar → WIP/PT · 6) Terminar WIP</p>';
        root.insertBefore(g, root.firstChild);
      }
      if(!$('prodRecoBar')){
        var h = document.createElement('div'); h.id='prodRecoBar'; root.insertBefore(h, root.firstChild.nextSibling);
      }
      window.pintarRecoOps('prodRecoBar');
      // historial planes
      var planes = activeCli.contData.planesPE||[];
      if(planes.length && !$('histPlanesPE')){
        var hp = document.createElement('div');
        hp.id = 'histPlanesPE';
        hp.className = 'panel text-xs';
        hp.innerHTML = '<b>Planes PE aceptados</b><table class="tbl mt-1"><thead><tr><th>Fecha</th><th>Ficha</th><th>Cant</th><th>Precio</th><th>Utilidad</th><th>Nivel</th></tr></thead><tbody>'+
          planes.slice(-10).reverse().map(function(p){
            return '<tr><td>'+esc(String(p.fecha||'').slice(0,16))+'</td><td>'+esc(p.fichaNom)+'</td><td>'+p.cant+'</td><td>$'+(+p.precio||0).toFixed(2)+'</td><td>$'+(+p.utilidad||0).toFixed(2)+'</td><td>'+esc(p.nivel)+'</td></tr>';
          }).join('')+'</tbody></table>';
        root.appendChild(hp);
      }
    }catch(e){}
  }, 100);
};

var _nav = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav==='function' ? _nav.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s==='cInv') window.rInventario();
      if(s==='cProduccion' && typeof rProduccion==='function') rProduccion();
    }catch(err){}
  }, 80);
  return r;
};

console.log('JAVTEFA ERP v9.6 · Bloques 1-8 · 9-15 · 16-20 implementados');
})();
