/* js/parches/21-javtefa-v125-inv-filtro-cogs.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 38489-38965 id=javtefa-v125-inv-filtro-cogs ==== */
/* ===== JAVTEFA v10.25.5 · Filtro inventario por id + Costo de ventas automático =====
 * 1) Al elegir producto en buscador, la tabla filtra por id (no por el texto "cod — nombre").
 * 2) Asientos de Costo de Ventas (Dr Costo de Ventas / Cr Inventario) se generan/reparan
 *    para cada venta con productos y costo > 0, y se mantienen al emitir nuevas ventas.
 */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var T = function(m, err){ try{ (window.toast||window.tst)(m, !!err); }catch(e){} };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){
  return String(s==null?'':s).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
};
function D(){ try{ return activeCli && activeCli.contData; }catch(e){ return null; } }

window._invFiltroProd = window._invFiltroProd || { id: '', label: '' };

/* ========== 1) Inventario: filtrar por producto seleccionado ========== */
var _rInv = window.rInventario;
window.rInventario = function(){
  if(!activeCli) return;
  // Si hay id seleccionado, filtrar solo ese producto (ignorar texto del label)
  if(window._invFiltroProd && window._invFiltroProd.id){
    var d = D();
    if(!d) return;
    var p = (d.productos||[]).find(function(x){ return String(x.id)===String(window._invFiltroProd.id); });
    var list = p && (p.estado||'ACTIVO')!=='INACTIVO' ? [p] : [];
    // reutilizar render vía temporal: setear invBuscar a código solo durante el filtro texto no
    // Render directo de la tabla
    var valor = list.reduce(function(s,x){ return s+(+x.stock||0)*(+x.costo||0); },0);
    var bajos = list.filter(function(x){ return (+x.stock||0)<=(+x.min||0); }).length;
    var hint = $('invHint');
    if(hint){
      var tot = (d.productos||[]).filter(function(x){ return (x.estado||'ACTIVO')!=='INACTIVO'; }).length;
      hint.textContent = 'Mostrando '+list.length+' de '+tot+' ítems.';
    }
    var k = $('invKpis');
    if(k && list.length){
      // dejar KPIs del original si existe, o simples
      try{
        if(typeof _rInv === 'function'){
          // no llamar original con texto malo
        }
      }catch(e){}
    }
    var tb = $('invTabla');
    if(!tb) return;
    if(!list.length){
      tb.innerHTML = '<tr><td colspan="13" class="text-slate-400 text-sm">Sin resultados</td></tr>';
      return;
    }
    var tipoDe = window.tipoDe || function(x){ return String(x.tipoInv||x.tipo||'MERCADERIA').toUpperCase(); };
    var labelTipo = window.labelTipo || function(t){ return t; };
    var fM = window.fM || function(n){ return '$'+(+n||0).toFixed(2); };
    tb.innerHTML = list.map(function(p){
      var st = +p.stock||0, mn = +p.min||0, res = +p.reservado||0;
      var disp = r2(st - res);
      var badge = st<=0?'b-e':st<=mn?'b-w':'b-ok';
      var txt = st<=0?'Sin stock':st<=mn?'Bajo':'OK';
      var ti = tipoDe(p);
      return '<tr class="'+(st<=mn?'bg-red-50':'')+'">'+
        '<td class="font-mono text-xs">'+(p.cod||'—')+'</td><td>'+esc(p.nom||'—')+'</td>'+
        '<td><span class="badge b-i">'+esc(labelTipo(ti))+'</span></td>'+
        '<td class="text-xs">'+(p.categoria||p.cat||'—')+'</td><td class="text-xs">'+(p.unidad||'u')+'</td>'+
        '<td class="font-semibold '+(st<=mn?'stock-low':'')+'">'+st+'</td>'+
        '<td class="text-xs">'+(res||'—')+'</td><td class="text-xs">'+disp+'</td><td>'+mn+'</td>'+
        '<td>'+fM(p.costo)+'</td><td>'+fM(p.precio)+'</td><td>'+fM(st*(+p.costo||0))+'</td>'+
        '<td><span class="badge '+badge+'">'+txt+'</span></td></tr>';
    }).join('');
    // KPIs filtrados
    if(k){
      k.innerHTML =
        '<div class="card-s"><div class="num">'+list.length+'</div><div class="lbl">Ítems</div></div>'+
        '<div class="card-s"><div class="num">'+fM(valor)+'</div><div class="lbl">Valor filtrado</div></div>'+
        '<div class="card-s" style="border-top-color:#dc2626"><div class="num">'+bajos+'</div><div class="lbl">Bajo mín.</div></div>';
    }
    return;
  }
  // Sin filtro por id → comportamiento original
  if(typeof _rInv === 'function') return _rInv.apply(this, arguments);
};

/* Al elegir en picker, setear id y refrescar (sin depender del texto) */
var _attach = window.javtefaAttachProdSearch;
if(typeof _attach === 'function'){
  // re-wire inv on boot via javtefaInvBuscadorTipoKardex
}

window.javtefaInvBuscadorTipoKardex = function(){
  var inp = $('invBuscar');
  if(!inp) return;
  if(!$('invClearFil')){
    var clr = document.createElement('button');
    clr.type = 'button';
    clr.id = 'invClearFil';
    clr.className = 'btn btn-o btn-sm';
    clr.innerHTML = '<i class="fas fa-times"></i> Todos';
    clr.onclick = function(){
      window._invFiltroProd = { id: '', label: '' };
      inp.value = '';
      if(typeof window.rInventario === 'function') window.rInventario();
      try{ inp.focus(); }catch(e){}
    };
    if(inp.parentElement) inp.parentElement.appendChild(clr);
  }
  if(!inp._kxStyle){
    inp._kxStyle = true;
    inp.placeholder = '🔍 Código, barras o nombre…';
    if(typeof window.javtefaAttachProdSearch === 'function'){
      window.javtefaAttachProdSearch(inp, function(p){
        window._invFiltroProd = { id: String(p.id), label: (p.cod||'')+' — '+(p.nom||'') };
        inp.value = window._invFiltroProd.label;
        window.rInventario(); // filtra por id
        T((p.nom||p.cod)+' · stock '+(+p.stock||0));
      });
    }
  }
  // escribir encima limpia id
  if(!inp._typeOverFixed){
    inp._typeOverFixed = true;
    inp.addEventListener('focus', function(){
      if(window._invFiltroProd && window._invFiltroProd.id){
        try{ setTimeout(function(){ inp.select(); }, 10); }catch(e){}
      }
    });
    inp.addEventListener('keydown', function(ev){
      var k = ev.key || '';
      if(!(k.length===1 || k==='Backspace' || k==='Delete')) return;
      if(window._invFiltroProd && window._invFiltroProd.id){
        window._invFiltroProd = { id: '', label: '' };
      }
    });
    inp.addEventListener('input', function(){
      if(!String(inp.value||'').trim()){
        window._invFiltroProd = { id: '', label: '' };
        if(typeof window.rInventario==='function') window.rInventario();
      }
    });
  }
};

/* ========== 2) Costo de ventas automático ========== */
function costoDeLinea(l, prods){
  var cu = (l.costoUnit != null && +l.costoUnit > 0) ? +l.costoUnit : 0;
  var p = null;
  if(l.prodId) p = prods.find(function(x){ return String(x.id)===String(l.prodId); });
  if(!p && (l.cod||l.codigo)){
    var c = String(l.cod||l.codigo).toLowerCase();
    p = prods.find(function(x){ return String(x.cod||'').toLowerCase()===c; });
    if(p && !l.prodId) l.prodId = p.id;
  }
  if(!cu && p) cu = +p.costo || 0;
  return { cant: +l.cant || +l.cantidad || 0, cu: cu, p: p };
}

/** Costo total de una venta según productos */
window.calcularCostoVenta = function(v){
  var d = D(); if(!d || !v) return 0;
  var prods = d.productos || [];
  var tot = 0;
  (v.lineas||[]).forEach(function(l){
    var x = costoDeLinea(l, prods);
    if(x.cant > 0 && x.cu > 0) tot += x.cant * x.cu;
  });
  // fallback: invAplicado / invCostoU
  if(tot <= 0 && v.invAplicado){
    Object.keys(v.invAplicado).forEach(function(k){
      var cant = +v.invAplicado[k] || 0;
      var cu = (v.invCostoU && +v.invCostoU[k]) || 0;
      if(!cu){
        var p = prods.find(function(x){ return String(x.id)===String(k); });
        cu = p ? (+p.costo||0) : 0;
      }
      tot += cant * cu;
    });
  }
  return r2(tot);
};

/** Crea o actualiza asiento cogs-{ventaId} */
window.asegurarAsientoCostoVenta = function(v){
  var d = D();
  if(!d || !v || v.estado==='ANULADA' || v.esNotaCredito || v.codDoc==='04') return false;
  if(typeof postAsiento !== 'function') return false;
  var costo = window.calcularCostoVenta(v);
  var ref = 'cogs-'+v.id;
  d.asientos = d.asientos || [];
  var exist = d.asientos.find(function(a){ return a.ref === ref; });
  if(costo <= 0){
    // sin costo: quitar asiento vacío si hubiera
    if(exist) d.asientos = d.asientos.filter(function(a){ return a.ref !== ref; });
    return false;
  }
  var detalle = [
    { cuenta: 'Costo de Ventas', debe: costo, haber: 0 },
    { cuenta: 'Inventario', debe: 0, haber: costo }
  ];
  if(exist){
    exist.detalle = detalle;
    exist.fecha = v.fecha || exist.fecha;
    exist.glosa = exist.glosa || ('Costo venta '+(v.num||v.id));
    return true;
  }
  postAsiento(v.fecha || new Date().toISOString().slice(0,10),
    'Costo venta '+(v.num||v.id)+(v.cliente?' · '+v.cliente:''),
    detalle, ref);
  return true;
};

/** Repara COGS de todas las ventas del cliente */
window.repararAsientosCostoVentas = function(silent){
  var d = D();
  if(!d){ if(!silent) T('Seleccione cliente', true); return 0; }
  var n = 0;
  (d.ventas||[]).forEach(function(v){
    if(window.asegurarAsientoCostoVenta(v)) n++;
  });
  if(typeof sv === 'function') try{ sv(); }catch(e){}
  if(!silent) T(n ? ('Costo de ventas: '+n+' asiento(s) generados/actualizados') : 'No hay costos pendientes (revise costo unitario en productos)');
  try{ if(typeof rDiario === 'function') rDiario(); }catch(e){}
  try{ if(typeof rER === 'function') rER(); }catch(e){}
  return n;
};

/* Tras registrar venta: asegurar COGS */
(function(){
  var prev = window.svVenta;
  if(typeof prev !== 'function') return;
  window.svVenta = function(){
    var r = prev.apply(this, arguments);
    try{
      var list = (D() && D().ventas) || [];
      var last = list[list.length-1];
      if(last) window.asegurarAsientoCostoVenta(last);
      if(typeof sv === 'function') sv();
    }catch(e){ console.warn(e); }
    return r;
  };
})();

/* Al abrir Libro Diario / ER: auto-reparar COGS faltantes */
(function(){
  var _nav = window.navCli;
  if(typeof _nav !== 'function') return;
  window.navCli = function(e, s){
    var r = _nav.apply(this, arguments);
    if(s === 'cDiario' || s === 'cER' || s === 'cBG'){
      setTimeout(function(){
        try{ window.repararAsientosCostoVentas(true); }catch(err){}
        try{ if(s==='cDiario' && typeof rDiario==='function') rDiario(); }catch(err){}
        try{ if(s==='cER' && typeof rER==='function') rER(); }catch(err){}
      }, 120);
    }
    if(s === 'cInv'){
      setTimeout(function(){ try{ window.javtefaInvBuscadorTipoKardex(); }catch(e){} }, 80);
    }
    return r;
  };
})();

/* Botón en Libro Diario */
function injectBtnCogsDiario(){
  var sec = $('sec-cDiario');
  if(!sec || $('btnRepararCogs')) return;
  var bar = sec.querySelector('.panel .flex') || sec.querySelector('.panel');
  if(!bar) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.id = 'btnRepararCogs';
  b.className = 'btn btn-n btn-sm';
  b.innerHTML = '<i class="fas fa-calculator"></i> Generar costo de ventas';
  b.title = 'Crea/actualiza asientos Dr Costo de Ventas / Cr Inventario por cada factura con productos';
  b.onclick = function(){ window.repararAsientosCostoVentas(false); };
  bar.appendChild(b);
}

var _rDi = window.rDiario;
if(typeof _rDi === 'function'){
  window.rDiario = function(){
    var r = _rDi.apply(this, arguments);
    setTimeout(injectBtnCogsDiario, 50);
    return r;
  };
}

setTimeout(function(){
  try{ window.javtefaInvBuscadorTipoKardex(); }catch(e){}
  try{ injectBtnCogsDiario(); }catch(e){}
}, 800);

console.log('JAVTEFA v10.25.5 · inv filtro por id · costo de ventas automático');
})();

/* ===== JAVTEFA v10.26 · CIIU → giro · Costos y punto de equilibrio por giro (comercio / transporte) ===== */
(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var m$=function(n){return isFinite(n)&&n!=null?'$'+(+n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'};
var nf=function(n,d){return isFinite(n)&&n!=null?(+n).toLocaleString('en-US',{maximumFractionDigits:d||0}):'—'};

/* ---------- 1. CIIU → giro (prefijo más largo gana) ---------- */
var SEC=function(n){n=+n;return n<=3?'A':n<=9?'B':n<=33?'C':n<=43?'F':n<=47?'G':n<=53?'H':n<=56?'I':'S'};
var MAP=[['H4923','TRANSPORTE'],['H492','TAXI'],['H49','TRANSPORTE'],['H5','TRANSPORTE'],['G','COMERCIO'],['I56','RESTAURANTE'],['I','SERVICIOS'],['C','PRODUCCION'],['A','PRODUCCION'],['B','PRODUCCION'],['F','PRODUCCION']];
var TIPO_SEL={COMERCIO:'COMERCIO',TAXI:'TAXI',TRANSPORTE:'TRANS_CARGA',RESTAURANTE:'RESTAURANTE',SERVICIOS:'SERVICIOS'};
window.ciiuAGiro=function(s){
  s=String(s||'').toUpperCase();var m=s.match(/([A-Z])\s*(\d{2,4})/),code;
  if(m)code=m[1]+m[2];else{m=s.match(/(\d{2,4})/);if(!m)return null;code=SEC(m[1].slice(0,2))+m[1]}
  var best=null,bl=0;MAP.forEach(function(p){if(code.indexOf(p[0])===0&&p[0].length>bl){best=p[1];bl=p[0].length}});
  return best||'SERVICIOS';
};
function giroCiiu(c){
  var l=(c&&c.ciiuList&&c.ciiuList.length)?c.ciiuList:[c&&c.ciiu];
  for(var i=0;i<l.length;i++){var k=window.ciiuAGiro(l[i]);if(k)return k}
  return null;
}
var _dg=window.detectarGiroCliente;
window.detectarGiroCliente=function(c){
  c=c||activeCli;
  if(c&&!c.actTipo){var k=giroCiiu(c);if(k&&window.GIRO_MODELOS[k])return window.GIRO_MODELOS[k]}
  return _dg?_dg(c):window.GIRO_MODELOS.OTRO;
};

/* Ficha del contribuyente: al digitar el CIIU principal se detecta el giro y se sugiere el tipo de actividad */
var SUG=[['G4752.01','Ferretería, pinturas y vidrio'],['G4711.01','Tienda / abarrotes (alimentos)'],['G4771.01','Prendas de vestir'],['G4741.01','Computadoras y equipos'],['G4772.01','Farmacia / productos médicos'],['H4921.01','Transporte de pasajeros urbano'],['H4922.01','Transporte de pasajeros (taxi / interurbano)'],['H4923.01','Transporte de carga por carretera'],['I5610.01','Restaurantes'],['M6920.01','Contabilidad y auditoría'],['C1410.01','Confección de prendas'],['F4100.01','Construcción de edificios'],['A0111.01','Cultivo agrícola']];
var dl=document.createElement('datalist');dl.id='ciiuSug';
dl.innerHTML=SUG.map(function(s){return '<option value="'+s[0]+' · '+s[1]+'"></option>'}).join('');
document.body.appendChild(dl);
var _ac=window.addCiiuRow;
window.addCiiuRow=function(){var r=_ac&&_ac.apply(this,arguments);var a=document.querySelectorAll('#ciiuList .ciiu-inp');if(a.length)a[a.length-1].setAttribute('list','ciiuSug');return r};
document.addEventListener('input',function(e){
  var t=e.target;if(!t||!t.classList||!t.classList.contains('ciiu-inp'))return;
  if(t!==document.querySelector('#ciiuList .ciiu-inp'))return;
  var k=window.ciiuAGiro(t.value),box=$('ciiuHint');
  if(!box){box=document.createElement('div');box.id='ciiuHint';box.className='text-[11px] mt-1 text-navy-800';$('ciiuList').parentNode.appendChild(box)}
  if(!k){box.innerHTML='';return}
  var g=window.GIRO_MODELOS[k];
  box.innerHTML='<i class="fas fa-route"></i> Giro detectado: <b>'+esc(g.label)+'</b> · '+esc(g.hint)+' <span class="text-slate-500">(el módulo de costos se adaptará a este giro)</span>';
  var sel=$('cActTipo');if(sel&&TIPO_SEL[k]&&(!sel.value||sel.dataset.auto==='1')){sel.value=TIPO_SEL[k];sel.dataset.auto='1'}
});
document.addEventListener('change',function(e){if(e.target&&e.target.id==='cActTipo')e.target.dataset.auto='0'});

/* ---------- 2. Menú y módulo según giro ---------- */
function modoProd(){var g=window.detectarGiroCliente(activeCli).key;return !!(activeCli&&(activeCli.usaProduccion||g==='PRODUCCION'||g==='RESTAURANTE'))}
var NAVL={COMERCIO:['fa-balance-scale','Costos y equilibrio','Punto de equilibrio por ventas, ticket, merma y gastos · giro comercial sin producción'],SERVICIOS:['fa-balance-scale','Costos y equilibrio','Punto de equilibrio por ingresos y costos fijos · giro de servicios'],OTRO:['fa-balance-scale','Costos y equilibrio','Punto de equilibrio por ventas y costos fijos'],TAXI:['fa-route','Costos por km y equilibrio','Punto de equilibrio por km, viajes e ingreso diario · transporte'],TRANSPORTE:['fa-truck','Costos por km y equilibrio','Punto de equilibrio por km, viajes e ingreso diario · transporte']};
window.adaptarNavGiro=function(){
  try{
    var a=document.querySelector('a[data-s="cProduccion"]');if(!a)return;
    var l=(activeCli&&!modoProd())?NAVL[window.detectarGiroCliente(activeCli).key]||NAVL.OTRO:null;
    a.innerHTML=l?'<i class="fas '+l[0]+'"></i> '+l[1]:'<i class="fas fa-industry"></i> Producción / Costos';
    var h=document.querySelector('#sec-cProduccion .page-title'),s=document.querySelector('#sec-cProduccion .page-sub');
    if(h)h.textContent=l?l[1]:'Producción / Costos de producción';
    if(s)s.textContent=l?l[2]:'Materia prima · Insumos · Producto en proceso (WIP) · Producto terminado · Fichas de costo automatizadas';
  }catch(e){}
};
var _n=window.navCli;window.navCli=function(e,s){var r=_n.apply(this,arguments);window.adaptarNavGiro();return r};
var _en=window.entrarCliente;if(_en)window.entrarCliente=function(){var r=_en.apply(this,arguments);setTimeout(window.adaptarNavGiro,250);return r};
var _rp=window.rProduccion;
window.rProduccion=function(){if(activeCli&&!modoProd()){window.rCostosGiro();return}return _rp&&_rp.apply(this,arguments)};
window.cgActivarProd=function(){if(!activeCli)return;activeCli.usaProduccion=true;cgSave();window.adaptarNavGiro();window.rProduccion()};

/* ---------- 3. Motores de cálculo ---------- */
// Comercio: margen contribución = margen bruto − merma − otros variables (todo en % de ventas)
window.cgCalcCom=function(c,ov){
  c=Object.assign({},c,ov||{});var cm=(c.margen-c.merma-c.gvar)/100,F=c.fijos,V=c.ventas,dias=c.dias||26,ok=cm>0.0001;
  var pe=ok?F/cm:null;
  return{cm:cm,pe:pe,peDia:ok?pe/dias:null,peTk:(ok&&c.ticket>0)?pe/dias/c.ticket:null,util:V*cm-F,
    ms:(ok&&V>0&&pe!=null)?(V-pe)/V:null,mermaMax:V>0?(c.margen-c.gvar-F/V*100):null,fijoMax:V*cm,
    ventaObj:ok?(F+(+c.utilObj||0))/cm:null};
};
// Transporte: contribución por km = ingreso/km − costo variable/km
window.cgCalcTr=function(c,ov){
  c=Object.assign({},c,ov||{});var km=c.kmDia*c.dias,ing=c.tarifaKm,F=c.fijos;
  var vBase=c.combustible/Math.max(c.rend,0.1)+c.mant+c.otros,vKm=vBase+ing*c.comision/100,cmKm=ing-vKm,ok=cmKm>0.0001;
  var pe=ok?F/cmKm:null;
  return{km:km,vKm:vKm,cmKm:cmKm,peKm:pe,peKmDia:ok?pe/c.dias:null,peViajes:(ok&&c.kmViaje>0)?pe/c.kmViaje:null,
    peIngDia:ok?pe*ing/c.dias:null,peIngMes:ok?pe*ing:null,ingMes:km*ing,util:km*cmKm-F,ms:(ok&&km>0)?(km-pe)/km:null,
    tarifaMin:km>0?(F/km+vBase)/(1-c.comision/100):null,viajesMes:c.kmViaje>0?km/c.kmViaje:null};
};

/* ---------- 4. Datos del ERP (ventas sin IVA, margen, gastos) ---------- */
function erpStats(){
  var d=activeCli.contData||{},by={},n=0,tot=0;
  (d.ventas||[]).forEach(function(v){if(v.estado==='ANULADA')return;var b=+v.subtotal||+v.base||((+v.total||0)/1.15);var f=String(v.fecha||v.date||'').slice(0,7);by[f]=(by[f]||0)+b;n++;tot+=b});
  var ms=Object.keys(by).filter(Boolean).sort(),o={ventasMes:ms.length?by[ms[ms.length-1]]:0,ticket:n?tot/n:0,meses:ms.length};
  try{var p=window.calcularRatiosFinancieros(),t=p&&p.totales||{};
    if(tot>0&&t.costoVentas>0){var m=(1-t.costoVentas/tot)*100;if(m>3&&m<95)o.margen=m}
    var ox=(t.gastos-t.costoVentas)/Math.max(1,ms.length);if(ox>0)o.fijos=ox}catch(e){}
  return o;
}

/* ---------- 5. Interfaz ---------- */
var COM_DEF={fijos:0,margen:30,merma:1.5,gvar:2,ventas:0,dias:26,ticket:0,utilObj:0};
var TAXI_DEF={fijos:600,kmDia:150,dias:26,tarifaKm:0.55,combustible:2.8,rend:35,mant:0.04,otros:0,comision:0,kmViaje:6};
var CARGA_DEF={fijos:1500,kmDia:200,dias:22,tarifaKm:1.2,combustible:1.8,rend:12,mant:0.12,otros:0.05,comision:0,kmViaje:120};
var FLD={
  COMERCIO:[['fijos','Costos fijos del mes ($)','Arriendo, sueldos, servicios, IESS'],['margen','Margen bruto (%)','(Venta − costo de mercadería) / venta'],['merma','Merma / pérdida (% de ventas)','Rotura, caducidad, robo, diferencias de inventario'],['gvar','Otros costos variables (% de ventas)','Comisión de tarjeta, fletes, empaque'],['ventas','Ventas del mes sin IVA ($)','Actual o proyectada'],['dias','Días de atención al mes',''],['ticket','Ticket promedio por venta ($)','Valor medio de cada venta'],['utilObj','Utilidad deseada del mes ($)','Para calcular la venta objetivo']],
  TRANSPORTE:[['fijos','Costos fijos del mes ($)','Cuota, seguro, permisos, conductor, GPS'],['kmDia','Km recorridos al día',''],['dias','Días trabajados al mes',''],['tarifaKm','Ingreso por km ($)','Tarifa o flete ÷ km'],['kmViaje','Km por viaje / carrera',''],['combustible','Precio combustible ($/gal)','Valor referencial: ajústelo'],['rend','Rendimiento (km/gal)',''],['mant','Mantenimiento + llantas ($/km)',''],['otros','Peajes y otros ($/km)',''],['comision','Comisión sobre ingresos (%)','App o cooperativa']]
};
var _t=null;
function cgSave(){clearTimeout(_t);_t=setTimeout(function(){try{localStorage.setItem(SK,JSON.stringify(db))}catch(e){}},500)}
function kpi(t,v,s,bad){return '<div class="p-3 rounded-xl border bg-white" style="border-color:'+(bad?'#fecaca':'#e2e8f0')+'"><p class="text-[10px] uppercase text-slate-500 font-bold">'+esc(t)+'</p><p class="text-lg font-extrabold text-navy-900">'+v+'</p><p class="text-[10px] text-slate-400 mt-1">'+esc(s||'')+'</p></div>'}
function tbl(h,rows){return '<div class="overflow-x-auto mb-3"><table class="tbl"><thead><tr>'+h.map(function(x){return '<th>'+x+'</th>'}).join('')+'</tr></thead><tbody>'+rows.map(function(r){return '<tr'+(r.hl?' style="font-weight:700;background:#f1f5f9"':'')+'>'+r.c.map(function(x){return '<td>'+x+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table></div>'}
function verdict(lv,msg){var m={ok:['#ecfdf5','#6ee7b7','#065f46'],warn:['#fffbeb','#fcd34d','#92400e'],danger:['#fef2f2','#fca5a5','#991b1b']}[lv];return '<div class="rounded-xl p-3 mb-3 border text-sm" style="background:'+m[0]+';border-color:'+m[1]+';color:'+m[2]+'">'+msg+'</div>'}
var LV=[0.6,0.8,1,1.2,1.4];

function outCom(c){
  var o=window.cgCalcCom(c),V=c.ventas,base=V>0?V:(o.pe||0),h='';
  if(o.pe==null)h+=verdict('danger','El margen bruto no cubre merma y otros costos variables (margen de contribución ≤ 0). Revise precios, merma o costos.');
  else if(!(c.fijos>0))h+=verdict('warn','Ingrese los costos fijos del mes para calcular el punto de equilibrio.');
  else if(!(V>0))h+=verdict('warn','Ingrese las ventas del mes para medir el margen de seguridad.');
  else if(V>=o.pe)h+=verdict('ok','Ventas de '+m$(V)+' superan el equilibrio ('+m$(o.pe)+') por '+nf(o.ms*100,1)+'%. Utilidad estimada: <b>'+m$(o.util)+'</b>. Merma máxima tolerable: <b>'+nf(o.mermaMax,1)+'%</b> de ventas.');
  else h+=verdict('danger','Ventas de '+m$(V)+' están bajo el equilibrio ('+m$(o.pe)+'). Faltan <b>'+m$(o.pe-V)+'</b> al mes ('+m$((o.pe-V)/(c.dias||26))+' por día). Pérdida estimada: '+m$(-o.util)+'.');
  h+='<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">'+
    kpi('Equilibrio mensual',m$(o.pe),'Costos fijos ÷ margen de contribución ('+nf(o.cm*100,1)+'%)')+
    kpi('Equilibrio por día',m$(o.peDia),'Venta diaria mínima ('+(c.dias||26)+' días)')+
    kpi('Ventas/día (tickets)',o.peTk==null?'—':nf(Math.ceil(o.peTk)),'Número de ventas diarias para equilibrio')+
    kpi('Margen de seguridad',o.ms==null?'—':nf(o.ms*100,1)+'%','Cuánto pueden caer las ventas',o.ms!=null&&o.ms<0)+
    kpi('Utilidad estimada',m$(o.util),'Ventas × margen − fijos',o.util<0)+
    kpi('Merma máxima',o.mermaMax==null?'—':nf(o.mermaMax,1)+'%','Merma que lleva la utilidad a 0')+
    kpi('Gasto fijo máximo',m$(o.fijoMax),'Fijos que soporta el nivel de ventas')+
    kpi('Venta para utilidad deseada',m$(o.ventaObj),'Con la utilidad objetivo indicada')+'</div>';
  h+='<h4 class="font-semibold text-sm mb-1">Por nivel de ingresos y número de ventas</h4>'+tbl(['Nivel','Ventas mes','Ventas/día','Tickets/día','Utilidad'],LV.map(function(k){var v=base*k,x=window.cgCalcCom(c,{ventas:v});return{hl:k===1,c:[nf(k*100)+'%',m$(v),m$(v/(c.dias||26)),c.ticket>0?nf(v/(c.dias||26)/c.ticket,1):'—',m$(x.util)]}}));
  h+='<h4 class="font-semibold text-sm mb-1">Por nivel de merma</h4>'+tbl(['Merma','Equilibrio mes','Equilibrio/día','Utilidad al nivel actual'],[0,1,2,3,5,8].concat([c.merma]).filter(function(v,i,a){return a.indexOf(v)===i}).sort(function(a,b){return a-b}).map(function(m){var x=window.cgCalcCom(c,{merma:m});return{hl:m===c.merma,c:[nf(m,1)+'%',m$(x.pe),m$(x.peDia),m$(x.util)]}}));
  h+='<h4 class="font-semibold text-sm mb-1">Por nivel de gastos fijos</h4>'+tbl(['Gastos fijos','Equilibrio mes','Equilibrio/día','Utilidad al nivel actual'],[0.8,0.9,1,1.1,1.2].map(function(k){var x=window.cgCalcCom(c,{fijos:c.fijos*k});return{hl:k===1,c:[m$(c.fijos*k)+' ('+nf(k*100)+'%)',m$(x.pe),m$(x.peDia),m$(x.util)]}}));
  return h;
}
function outTr(c,taxi){
  var o=window.cgCalcTr(c),h='',st=erpStats();
  if(o.peKm==null)h+=verdict('danger','El ingreso por km ('+m$(c.tarifaKm)+') no cubre el costo variable por km ('+m$(o.vKm)+'). Tarifa mínima sugerida: '+m$(o.tarifaMin)+' por km.');
  else if(!(c.fijos>0))h+=verdict('warn','Ingrese los costos fijos del mes para calcular el equilibrio.');
  else if(o.km>=o.peKm)h+=verdict('ok','Con '+nf(o.km)+' km/mes supera el equilibrio ('+nf(o.peKm)+' km) por '+nf(o.ms*100,1)+'%. Utilidad estimada: <b>'+m$(o.util)+'</b>.');
  else h+=verdict('danger','Con '+nf(o.km)+' km/mes está bajo el equilibrio ('+nf(o.peKm)+' km). Faltan '+nf(o.peKm-o.km)+' km al mes o subir la tarifa a '+m$(o.tarifaMin)+' por km.');
  if(st.ventasMes>0&&o.peIngMes!=null)h+='<p class="text-xs mb-2 text-slate-600">Ingreso real del último mes en el ERP: <b>'+m$(st.ventasMes)+'</b> frente a un equilibrio de <b>'+m$(o.peIngMes)+'</b> '+(st.ventasMes>=o.peIngMes?'(cubierto)':'(no cubierto)')+'.</p>';
  h+='<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">'+
    kpi('Equilibrio en km/mes',nf(o.peKm),'Fijos ÷ contribución por km ('+m$(o.cmKm)+')')+
    kpi('Equilibrio en km/día',nf(o.peKmDia,1),'Con '+c.dias+' días trabajados')+
    kpi(taxi?'Carreras/mes':'Viajes/mes',o.peViajes==null?'—':nf(Math.ceil(o.peViajes)),'Para llegar al equilibrio')+
    kpi('Ingreso diario mínimo',m$(o.peIngDia),'Equilibrio ÷ días trabajados')+
    kpi('Costo variable por km',m$(o.vKm),'Combustible + mantenimiento + otros')+
    kpi('Tarifa mínima por km',m$(o.tarifaMin),'Cubre fijos y variables al km actual')+
    kpi('Utilidad estimada',m$(o.util),nf(o.km)+' km/mes × contribución − fijos',o.util<0)+
    kpi('Margen de seguridad',o.ms==null?'—':nf(o.ms*100,1)+'%','Cuánto pueden caer los km',o.ms!=null&&o.ms<0)+'</div>';
  h+='<h4 class="font-semibold text-sm mb-1">Por nivel de km (ingresos)</h4>'+tbl(['Nivel','Km/mes','Km/día',taxi?'Carreras':'Viajes','Ingreso mes','Utilidad'],LV.map(function(k){var x=window.cgCalcTr(c,{kmDia:c.kmDia*k});return{hl:k===1,c:[nf(k*100)+'%',nf(x.km),nf(c.kmDia*k),nf(x.viajesMes),m$(x.ingMes),m$(x.util)]}}));
  h+='<h4 class="font-semibold text-sm mb-1">Por precio del combustible</h4>'+tbl(['Combustible','Costo var./km','Equilibrio km/mes','Utilidad'],[0,0.1,0.2,0.3].map(function(k){var x=window.cgCalcTr(c,{combustible:c.combustible*(1+k)});return{hl:k===0,c:[m$(c.combustible*(1+k))+(k?' (+'+nf(k*100)+'%)':''),m$(x.vKm),nf(x.peKm),m$(x.util)]}}));
  return h;
}

window.rCostosGiro=function(){
  var root=$('prodCostRoot');if(!root)return;
  if(!activeCli){root.innerHTML='<p class="text-slate-500">Seleccione cliente</p>';return}
  var g=window.detectarGiroCliente(activeCli),tr=g.key==='TAXI'||g.key==='TRANSPORTE',key=tr?'TRANSPORTE':'COMERCIO',taxi=g.key==='TAXI';
  var d=activeCli.contData;d.cfgGiro=d.cfgGiro||{};var cfg=d.cfgGiro[key];
  if(!cfg){
    var st=erpStats();cfg=Object.assign({},tr?(taxi?TAXI_DEF:CARGA_DEF):COM_DEF);
    if(!tr){if(st.ventasMes)cfg.ventas=r2(st.ventasMes);if(st.ticket)cfg.ticket=r2(st.ticket);if(st.margen)cfg.margen=r2(st.margen);if(st.fijos)cfg.fijos=r2(st.fijos)}
    d.cfgGiro[key]=cfg;
  }
  var inputs=FLD[key].map(function(f){return '<div><label class="lbl">'+esc(f[1])+'</label><input type="number" step="0.01" min="0" class="inp" data-cg="'+f[0]+'" value="'+(+cfg[f[0]]||0)+'">'+(f[2]?'<p class="text-[10px] text-slate-400">'+esc(f[2])+'</p>':'')+'</div>'}).join('');
  var ciiu=(activeCli.ciiu||'').split('·')[0].trim();
  root.innerHTML='<div class="panel mb-3 border-l-4 border-l-gold-500"><p class="text-xs text-slate-700"><i class="fas fa-route text-gold-500"></i> Giro según CIIU'+(ciiu?' <b>'+esc(ciiu)+'</b>':'')+': <b>'+esc(g.label)+'</b>. '+(tr?'No hay compras ni lotes: el análisis se mide por km, viajes e ingreso diario.':'Sin producción ni importaciones: el análisis se mide por ventas, número de ventas, merma y gastos.')+' Los valores de ventas, margen y gastos se sugieren desde el ERP; los demás son <b>referenciales y editables</b>.</p>'+
    '<button type="button" class="btn btn-o btn-sm mt-2" onclick="cgActivarProd()"><i class="fas fa-industry"></i> Este cliente también transforma o produce: activar módulo de producción</button></div>'+
    '<div class="panel mb-3"><h3 class="font-semibold text-navy-800 text-sm mb-2"><i class="fas fa-sliders-h text-gold-500"></i> Datos del análisis</h3><div class="grid grid-cols-2 md:grid-cols-4 gap-2">'+inputs+'</div></div>'+
    '<div id="cgOut"></div><p class="text-[10px] text-slate-400">Análisis gerencial referencial basado en los datos ingresados; no sustituye una evaluación contable o financiera completa.</p>';
  var draw=function(){var c=d.cfgGiro[key];$('cgOut').innerHTML=tr?outTr(c,taxi):outCom(c)};
  root.oninput=function(e){var k=e.target&&e.target.getAttribute&&e.target.getAttribute('data-cg');if(!k)return;d.cfgGiro[key][k]=parseFloat(e.target.value)||0;draw();cgSave()};
  draw();
};

setTimeout(window.adaptarNavGiro,600);
console.log('JAVTEFA v10.26 · CIIU→giro · Costos y equilibrio por giro (comercio / transporte)');
})();
