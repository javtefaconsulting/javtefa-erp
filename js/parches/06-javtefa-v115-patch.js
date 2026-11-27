/* js/parches/06-javtefa-v115-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 34926-35289 id=javtefa-v115-patch ==== */
/* ===== JAVTEFA v10.15 · Código en Editar venta (forzado) + arrastre F104 605→615 ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){try{alert(m)}catch(x){}}};
var r2=function(n){return Math.round((+n||0)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function D(){ return window.activeCli && activeCli.contData; }

/* ============================================================
 * 1) EDITAR VENTA — siempre con columna CÓDIGO (última definición gana)
 * ============================================================ */
window.editarVenta = function(id){
  var d = D();
  if(!d){ T('Sin cliente',true); return; }
  var v = (d.ventas||[]).find(function(x){ return String(x.id)===String(id); });
  if(!v){ T('Venta no encontrada',true); return; }
  if(v.estado==='ANULADA'){ T('Venta anulada',true); return; }

  var aut = /AUTORIZ/i.test(String(v.estadoFE||'')+' '+String(v.estadoSRI||'')+' '+String(v.nroAuth||'')+' '+String(v.claveAcceso||''));
  var lock = aut ? ' disabled' : '';

  var lineas = JSON.parse(JSON.stringify(v.lineas||[])).map(function(l){
    return {
      prodId: l.prodId||'',
      cod: l.cod||l.codigo||l.codigoPrincipal||'',
      nom: l.nom||l.desc||l.descripcion||'',
      cant: +(l.cant||l.cantidad||0),
      precio: +(l.precio||l.pvp||l.punit||0),
      iva: (l.iva===0||l.iva==='0') ? 0 : 1
    };
  });
  window._ev = { v:v, aut:aut, lineas:lineas };

  var old = $('modalEditVenta'); if(old) old.remove();
  var f = function(lab,k,val,t){
    return '<div><label class="lbl">'+lab+'</label><input id="ev_'+k+'" class="inp text-xs" type="'+(t||'text')+'" value="'+esc(val||'')+'"'+lock+'></div>';
  };

  var h =
  '<div class="modal-bg" id="modalEditVenta"><div class="modal-box" style="max-width:960px;max-height:92vh;overflow:auto">'+
  '<div class="flex justify-between items-start mb-2">'+
  '<h3 class="font-bold text-navy-900 text-lg"><i class="fas fa-pen"></i> Editar venta '+esc(v.num)+'</h3>'+
  '<button type="button" class="btn btn-o btn-sm" onclick="document.getElementById(\'modalEditVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
  (aut?'<div class="alert-b mb-2 text-xs"><i class="fas fa-lock"></i> Autorizada SRI: montos bloqueados. <b>Puede asignar códigos de producto</b> para inventario.</div>':'')+
  '<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">'+
  f('Fecha','fecha',v.fecha,'date')+f('Cliente','cliente',v.cliente)+f('Identificación','ident',v.ident)+f('Email','email',v.email)+
  f('Dirección','dir',v.dir)+f('Teléfono','tel',v.tel)+
  '<div class="md:col-span-2"><label class="lbl">Observación</label><input id="ev_obs" class="inp text-xs" value="'+esc(v.obs||v.observacion||'')+'"></div></div>'+
  /* ===== TABLA CON CÓDIGO ===== */
  '<div class="tbl-wrap mb-2 overflow-x-auto"><table class="tbl text-xs"><thead><tr>'+
  '<th style="min-width:100px">Código</th><th>Descripción</th><th>Cant.</th><th>P. unit.</th><th>IVA</th><th>Total</th><th></th>'+
  '</tr></thead><tbody id="evBody"></tbody></table></div>'+
  '<div class="flex flex-wrap gap-2 mb-2">'+
  '<button type="button" class="btn btn-o btn-sm" onclick="evAdd()"><i class="fas fa-plus"></i> Línea</button>'+
  '<input id="evScan" class="inp text-xs" style="width:220px" placeholder="Escanear código + Enter" '+
  'onkeydown="if(event.key===\'Enter\'){event.preventDefault();evScan(this.value);this.value=\'\'}">'+
  '<button type="button" class="btn btn-n btn-sm" onclick="evMatchAll()"><i class="fas fa-link"></i> Emparejar códigos</button>'+
  '</div>'+
  '<div class="p-3 rounded-lg bg-slate-50 border mb-3">'+
  '<p class="text-xs font-bold text-slate-700 mb-2"><i class="fas fa-university"></i> Cobro y bancarización</p>'+
  '<div class="grid grid-cols-2 md:grid-cols-5 gap-2">'+
  '<div><label class="lbl">Forma de pago</label><select id="ev_pago" class="inp text-xs">'+
  ['Efectivo','Transferencia','Cheque','Tarjeta','Crédito'].map(function(x){
    return '<option'+(String(v.pago||'').toLowerCase().indexOf(x.toLowerCase().slice(0,4))>=0?' selected':'')+'>'+x+'</option>';
  }).join('')+'</select></div>'+
  '<div><label class="lbl">Institución</label><input id="ev_inst" class="inp text-xs" value="'+esc(v.instFinanciera||'')+'"></div>'+
  '<div><label class="lbl">Tipo documento</label><input id="ev_tipo" class="inp text-xs" value="'+esc(v.tipoDocPago||'')+'"></div>'+
  '<div><label class="lbl">N° transferencia / cheque</label><input id="ev_ref" class="inp text-xs" value="'+esc(v.refBanc||v.comprobanteBancario||'')+'"></div>'+
  '<div><label class="lbl">Fecha movimiento</label><input id="ev_fb" type="date" class="inp text-xs" value="'+(v.fechaBanc||v.fecha||'')+'"></div>'+
  '</div></div>'+
  '<div class="flex justify-between items-center border-t pt-3">'+
  '<b>Total: $<span id="evTot">0.00</span></b>'+
  '<div class="flex gap-2">'+
  '<button type="button" class="btn btn-o" onclick="document.getElementById(\'modalEditVenta\').remove()">Cancelar</button>'+
  '<button type="button" class="btn btn-g" onclick="evGuardar()"><i class="fas fa-save"></i> Guardar cambios</button>'+
  '</div></div></div></div>';

  document.body.insertAdjacentHTML('beforeend', h);
  window.evRender();
};

window.evCalc = function(){
  var np = typeof esNegocioPopular==='function' && esNegocioPopular();
  var b=0,b0=0,iva=0;
  (window._ev.lineas||[]).forEach(function(l){
    var s=r2((+l.cant||0)*(+l.precio||0));
    l.sub=s;
    if(np||!+l.iva){ b0+=s; l.tot=s; }
    else { b+=s; iva=r2(iva+s*0.15); l.tot=r2(s*1.15); }
  });
  return {base:r2(b),base0:r2(b0),iva:r2(iva),total:r2(b+b0+iva)};
};

window.evRender = function(){
  var e=window._ev;
  if(!e||!$('evBody')) return;
  $('evBody').innerHTML = e.lineas.map(function(l,i){
    return '<tr>'+
      '<td><input class="inp text-xs" style="min-width:90px" value="'+esc(l.cod||'')+'" placeholder="código" '+
      'onchange="evSetCod('+i+',this.value)" title="Código de producto"></td>'+
      '<td><input class="inp text-xs" value="'+esc(l.nom||'')+'" oninput="evSet('+i+',\'nom\',this.value)"'+(e.aut?' disabled':'')+'></td>'+
      '<td><input type="number" step="0.01" class="inp text-xs" style="width:72px" value="'+(+l.cant||0)+'" oninput="evSet('+i+',\'cant\',this.value)"'+(e.aut?' disabled':'')+'></td>'+
      '<td><input type="number" step="0.01" class="inp text-xs" style="width:80px" value="'+(+l.precio||0)+'" oninput="evSet('+i+',\'precio\',this.value)"'+(e.aut?' disabled':'')+'></td>'+
      '<td><select class="inp text-xs" onchange="evSet('+i+',\'iva\',this.value)"'+(e.aut?' disabled':'')+'>'+
      '<option value="1"'+(+l.iva?' selected':'')+'>15%</option><option value="0"'+(+l.iva?'':' selected')+'>0%</option></select></td>'+
      '<td id="evT'+i+'" class="font-semibold"></td>'+
      '<td>'+(e.aut?'':'<button type="button" class="btn btn-o btn-sm" onclick="evDel('+i+')"><i class="fas fa-trash text-red-500"></i></button>')+'</td></tr>';
  }).join('');
  window.evUpd();
};

window.evUpd = function(){
  var t=window.evCalc();
  (window._ev.lineas||[]).forEach(function(l,i){ var c=$('evT'+i); if(c) c.textContent='$'+(+l.tot||0).toFixed(2); });
  if($('evTot')) $('evTot').textContent = t.total.toFixed(2);
};

window.evSet = function(i,k,v){
  var l=window._ev.lineas[i];
  if(k==='nom'||k==='cod') l[k]=v; else l[k]=+v;
  window.evUpd();
};

window.evSetCod = function(i,code){
  var l=window._ev.lineas[i];
  l.cod=String(code||'').trim();
  var p = (typeof window.javtefaFindProd==='function' && window.javtefaFindProd(l.cod))
       || (typeof window.buscarProdPorCodigo==='function' && window.buscarProdPorCodigo(l.cod))
       || null;
  if(p){
    l.prodId=p.id; l.cod=p.cod||l.cod;
    if(!l.nom) l.nom=p.nom;
    if(!l.precio) l.precio=+p.precio||+p.pvp||0;
    T('Emparejado: '+p.cod+' — '+p.nom);
  } else {
    l.prodId='';
    if(l.cod) T('Sin producto para «'+l.cod+'»', true);
  }
  window.evRender();
};

window.evMatchAll = function(){
  var n=0;
  (window._ev.lineas||[]).forEach(function(l){
    var p = (typeof window.javtefaFindProd==='function' && window.javtefaFindProd(l.cod||l.nom))
         || (typeof window.javtefaMatchProducto==='function' && window.javtefaMatchProducto(l))
         || null;
    if(p){ l.prodId=p.id; l.cod=l.cod||p.cod; n++; }
  });
  window.evRender();
  T(n?'Emparejadas '+n+' línea(s)':'Ninguna coincidencia', !n);
};

window.evAdd = function(){ window._ev.lineas.push({cod:'',nom:'',cant:1,precio:0,iva:1,prodId:''}); window.evRender(); };
window.evDel = function(i){ window._ev.lineas.splice(i,1); window.evRender(); };
window.evScan = function(c){
  var p = (typeof window.buscarProdPorCodigo==='function' && window.buscarProdPorCodigo(c))
       || (typeof window.javtefaFindProd==='function' && window.javtefaFindProd(c));
  if(!p){ T('Producto no encontrado: '+c, true); return; }
  var ya = window._ev.lineas.find(function(l){ return String(l.prodId)===String(p.id); });
  if(ya) ya.cant=(+ya.cant||0)+1;
  else window._ev.lineas.push({prodId:p.id,cod:p.cod,nom:p.nom,cant:1,precio:+p.precio||+p.pvp||0,iva:1});
  window.evRender();
};

/* Mantener evGuardar de v10.13 si existe; si no, fallback simple */
if(typeof window.evGuardar!=='function' || !window.evGuardar._v113){
  var _evG = window.evGuardar;
  window.evGuardar = function(){
    // Preferir lógica con stock si existe javtefaAplicarStockVenta
    if(typeof window.javtefaResolverLineas==='function' && typeof window.javtefaAplicarStockVenta==='function'){
      var e=window._ev, v=e.v, d=D();
      if(!d) return;
      try{
        var rows=$('evBody')?$('evBody').querySelectorAll('tr'):[];
        rows.forEach(function(tr,i){
          if(!e.lineas[i]) return;
          var inputs=tr.querySelectorAll('input');
          if(inputs[0]) e.lineas[i].cod=inputs[0].value.trim();
          if(inputs[1]&&!e.aut) e.lineas[i].nom=inputs[1].value.trim();
          if(inputs[2]&&!e.aut) e.lineas[i].cant=+inputs[2].value||0;
          if(inputs[3]&&!e.aut) e.lineas[i].precio=+inputs[3].value||0;
        });
      }catch(err){}
      window.javtefaResolverLineas(e.lineas);
      var t=e.aut?{base:v.base,base0:v.base0,iva:v.iva,total:v.total}:window.evCalc();
      if(!e.aut){
        v.lineas=e.lineas; v.base=t.base; v.base0=t.base0; v.iva=t.iva; v.total=t.total;
        ['fecha','cliente','ident','email','dir','tel'].forEach(function(k){ var el=$('ev_'+k); if(el) v[k]=el.value.trim(); });
      } else {
        e.lineas.forEach(function(l,i){
          if(!v.lineas[i]) v.lineas[i]={};
          v.lineas[i].prodId=l.prodId; v.lineas[i].cod=l.cod;
          if(l.nom) v.lineas[i].nom=l.nom;
        });
      }
      var stockR=window.javtefaAplicarStockVenta(v,{force:true});
      v.obs=$('ev_obs')?$('ev_obs').value:v.obs;
      v.pago=$('ev_pago')?$('ev_pago').value:v.pago;
      v.instFinanciera=$('ev_inst')?$('ev_inst').value:'';
      v.tipoDocPago=$('ev_tipo')?$('ev_tipo').value:'';
      v.refBanc=$('ev_ref')?$('ev_ref').value.trim():'';
      v.fechaBanc=$('ev_fb')?$('ev_fb').value:v.fecha;
      if(typeof sv==='function') sv();
      if($('modalEditVenta')) $('modalEditVenta').remove();
      ['rVentas','rKardex','rProductos','rInventario'].forEach(function(fn){ try{ if(typeof window[fn]==='function') window[fn](); }catch(x){} });
      T(stockR.matched?'Venta guardada · stock OK':'Venta guardada');
      return;
    }
    if(typeof _evG==='function') return _evG.apply(this,arguments);
  };
}

/* ============================================================
 * 2) F104 — arrastre automático 605 → 615 entre meses
 * ============================================================ */
function prevPeriod(p){
  var parts=String(p).split('-').map(Number);
  var y=parts[0], m=parts[1];
  if(m===1) return (y-1)+'-12';
  return y+'-'+String(m-1).padStart(2,'0');
}
function nextPeriod(p){
  var parts=String(p).split('-').map(Number);
  var y=parts[0], m=parts[1];
  if(m===12) return (y+1)+'-01';
  return y+'-'+String(m+1).padStart(2,'0');
}

/** Sembrar saldo de crédito de un período (ej. dic-2025 → 100.33 en c615) */
window.f104SetSaldoInicial = function(periodo, valor605o615){
  if(!activeCli){ T('Seleccione cliente',true); return; }
  var d=activeCli.contData;
  d.f104H = d.f104H||{};
  var val=r2(+valor605o615||0);
  // Guardamos como c615 del período indicado (= lo que pasa al 605 del mes siguiente)
  d.f104H[periodo] = Object.assign({}, d.f104H[periodo]||{}, { c615: val, c617: (d.f104H[periodo]||{}).c617||0, c618:0, c619:0 });
  if(typeof sv==='function') sv();
  T('Saldo $'+val.toFixed(2)+' guardado en '+periodo+' (cas. 615). El mes siguiente lo tomará en 605.');
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
};

/** Recalcular y guardar saldos 615-619 de un rango de meses (cadena automática) */
window.f104CadenaAutomatica = function(desdePer, hastaPer){
  if(!activeCli){ T('Seleccione cliente',true); return; }
  if(typeof window.f104Calc!=='function'){ T('Motor F104 no disponible',true); return; }
  var d=activeCli.contData;
  d.f104H = d.f104H||{};
  var per = desdePer;
  var guard=0, n=0;
  var logs=[];
  while(guard++<48){
    var C = window.f104Calc(per);
    d.f104H[per] = {
      c615: r2(C[615]||0),
      c617: r2(C[617]||0),
      c618: r2(C[618]||0),
      c619: r2(C[619]||0)
    };
    logs.push(per+': 605→'+(C[605]||0).toFixed(2)+' · 615→'+(C[615]||0).toFixed(2));
    n++;
    if(per===hastaPer) break;
    per = nextPeriod(per);
  }
  if(typeof sv==='function') sv();
  if(typeof bit==='function') bit('F104 cadena automática', desdePer+' → '+hastaPer+' ('+n+' meses)');
  T('Cadena F104: '+n+' mes(es) recalculados. Saldos 615 guardados para el mes siguiente.');
  console.log('[F104 cadena]', logs);
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
  try{ if(typeof cargarIva==='function') cargarIva(); }catch(e){}
  return logs;
};

/** Al calcular F104, auto-guardar el 615 del mes actual (para que el siguiente lo tome) */
(function(){
  var prevGuardar = window.f104Guardar;
  window.f104Guardar = function(){
    if(typeof prevGuardar==='function') prevGuardar.apply(this,arguments);
    else {
      if(!activeCli) return;
      var per = ($('f104Per')||{}).value || new Date().toISOString().slice(0,7);
      var C = window.f104Calc(per);
      var d=activeCli.contData; d.f104H=d.f104H||{};
      d.f104H[per]={ c615:r2(C[615]||0), c617:r2(C[617]||0), c618:r2(C[618]||0), c619:r2(C[619]||0) };
      if(typeof sv==='function') sv();
      T('Saldos 615-619 guardados para '+per);
    }
  };

  // Envolver f104Calc para asegurar lectura de mes anterior
  var prevCalc = window.f104Calc;
  if(typeof prevCalc==='function' && !prevCalc._v115){
    window.f104Calc = function(per){
      var d = activeCli && activeCli.contData;
      if(d){
        d.f104H = d.f104H||{};
        // Si el mes anterior no tiene historial pero el usuario cargó f104M[prev].605, usarlo
        var pp = prevPeriod(per);
        if(!d.f104H[pp] || d.f104H[pp].c615==null){
          var Mprev = (d.f104M||{})[pp]||{};
          if(Mprev[615]!=null || Mprev[605]!=null){
            d.f104H[pp] = Object.assign({}, d.f104H[pp]||{}, {
              c615: r2(Mprev[615]!=null ? Mprev[615] : Mprev[605]||0)
            });
          }
        }
      }
      return prevCalc.apply(this, arguments);
    };
    window.f104Calc._v115 = true;
  }
})();

/** UI en módulo IVA / F104 */
window.javtefaInyectarF104Cadena = function(){
  if($('f104CadenaBox')) return;
  var host = $('f104Full') || $('sec-cIva') || $('ivaRes');
  if(!host) return;
  var box = document.createElement('div');
  box.id = 'f104CadenaBox';
  box.className = 'panel mt-3 border-l-4 border-l-amber-500';
  box.innerHTML =
    '<h4 class="font-semibold text-navy-800 mb-2"><i class="fas fa-link text-amber-600"></i> Arrastre de crédito tributario (605 → 615)</h4>'+
    '<p class="text-xs text-slate-600 mb-2">Si en 2025 quedó <b>$100.33</b> a favor (cas. 605 / 615), indíquelo como saldo del último mes de 2025. Luego genere la cadena hasta el mes actual: cada 615 pasa al 605 del mes siguiente y el cálculo se actualiza solo.</p>'+
    '<div class="flex flex-wrap gap-2 items-end">'+
    '<div><label class="lbl">Saldo a favor del período</label><input id="f104SeedPer" type="month" class="inp" value="2025-12"></div>'+
    '<div><label class="lbl">Valor (cas. 615 / crédito)</label><input id="f104SeedVal" type="number" step="0.01" class="inp" style="width:120px" value="100.33"></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="f104SetSaldoInicial(document.getElementById(\'f104SeedPer\').value,+document.getElementById(\'f104SeedVal\').value)"><i class="fas fa-seedling"></i> Registrar saldo inicial</button>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2 items-end mt-2">'+
    '<div><label class="lbl">Cadena desde</label><input id="f104CadDesde" type="month" class="inp" value="2026-01"></div>'+
    '<div><label class="lbl">Hasta</label><input id="f104CadHasta" type="month" class="inp" value="'+new Date().toISOString().slice(0,7)+'"></div>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="f104CadenaAutomatica(document.getElementById(\'f104CadDesde\').value,document.getElementById(\'f104CadHasta\').value)"><i class="fas fa-calculator"></i> Calcular cadena automática</button>'+
    '</div>'+
    '<p class="text-[11px] text-slate-500 mt-2">Ejemplo: saldo dic/2025 = 100.33 → ene/2026 cas.605 = 100.33 → se usa contra el IVA del mes → sobrante va a 615 → feb/2026 cas.605, y así sucesivamente.</p>';
  host.appendChild(box);
};

(function(){
  var prevNav = window.navCli;
  if(typeof prevNav==='function' && !prevNav._v115){
    window.navCli = function(e,s){
      var r = prevNav.apply(this, arguments);
      if(s==='cIva') setTimeout(function(){ try{ window.javtefaInyectarF104Cadena(); }catch(err){} }, 200);
      return r;
    };
    window.navCli._v115 = true;
  }
  var prevCargar = window.cargarIva;
  if(typeof prevCargar==='function' && !prevCargar._v115){
    window.cargarIva = function(){
      var r = prevCargar.apply(this, arguments);
      setTimeout(function(){ try{ window.javtefaInyectarF104Cadena(); }catch(e){} }, 150);
      return r;
    };
    window.cargarIva._v115 = true;
  }
})();

console.log('JAVTEFA v10.15 · Código en editar venta + F104 cadena 605→615');
})();
