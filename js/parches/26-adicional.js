/* js/parches/26-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 39804-39953 ==== */
/* JAVTEFA · Unificar Casilleros orientación F104 con Desglose adquisiciones / f104Calc
 * El panel "Casilleros orientación F104" leía ivaCompras del input o sumaba TODAS las
 * compras del mes (incl. personales y posibles dup). Por eso salía $504.34 vs $169.26.
 * Ahora usa el mismo motor que el desglose (sumComprasF104) y f104Calc.
 */
(function(){
'use strict';
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}
function fm(x){return typeof fM==='function'?fM(x):r2(x).toFixed(2)}

function periodoIvaActual(){
  var mes=(document.getElementById('ivaMes')||{}).value||'';
  var anio=+((document.getElementById('ivaAnio')||{}).value)||new Date().getFullYear();
  var MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var MS2=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  var mi=MS.indexOf(String(mes).toLowerCase())+1;
  if(mi<1) mi=MS2.indexOf(mes)+1;
  if(mi<1){ var n=parseInt(mes,10); if(n>=1&&n<=12) mi=n; }
  if(mi<1) mi=new Date().getMonth()+1;
  return anio+'-'+String(mi).padStart(2,'0');
}

window.pintarCasillerosIva = function(){
  var box=document.getElementById('ivaRes');
  if(!box||!activeCli) return;

  var per = periodoIvaActual();
  var baseV=0, base0=0, ivaV=0, baseC=0, baseC0=0, ivaC=0, af15=0, afi=0;

  // 1) Preferir f104Calc (misma fuente que Formulario 104 inferior)
  try{
    if(typeof window.f104Calc==='function'){
      var C = window.f104Calc(per);
      if(C){
        baseV = r2(C[401]||0);
        ivaV  = r2(C[421]||C[429]||0);
        base0 = r2(C['V0']||C[403]||0);
        // 500 + 501 (compras gravadas + AF) para "base compras" orientativa
        baseC = r2((C[500]||0)+(C[501]||0));
        baseC0 = r2(C[507]||0);
        ivaC  = r2(C[520]||0) + r2(C[521]||0); // crédito IVA compras
        af15  = r2(C[501]||0);
        afi   = r2(C[521]||0);
      }
    }
  }catch(e){ console.warn('pintarCasilleros f104Calc', e); }

  // 2) Refuerzo con sumComprasF104 (el del desglose correcto)
  try{
    if(typeof window.sumComprasF104==='function'){
      var sc = window.sumComprasF104(per);
      if(sc){
        baseC = r2((sc.c15||0)+(sc.af15||0));
        baseC0 = r2((sc.c0||0)+(sc.af0||0));
        ivaC  = r2((sc.ci||0)+(sc.afi||0));
        af15  = r2(sc.af15||0);
        afi   = r2(sc.afi||0);
      }
    }
  }catch(e){ console.warn('pintarCasilleros sumCompras', e); }

  // 3) Ventas: si f104 no trajo, sumar solo del período
  if(baseV===0 && ivaV===0){
    try{
      (activeCli.contData.ventas||[]).forEach(function(v){
        if(String(v.fecha||'').slice(0,7)!==per || v.estado==='ANULADA') return;
        baseV = r2(baseV + (+v.base||0));
        base0 = r2(base0 + (+v.base0||0));
        ivaV  = r2(ivaV + (+v.iva||0));
      });
    }catch(e){}
  }

  // Sincronizar inputs auto del encabezado con los mismos números
  try{
    var elV=document.getElementById('ivaVentas'); if(elV) elV.value = baseV.toFixed(2);
    var elC=document.getElementById('ivaCompras'); if(elC) elC.value = r2(baseC - af15).toFixed(2); // solo 500 excl AF
    var el0=document.getElementById('ivaVentas0'); if(el0) el0.value = base0.toFixed(2);
  }catch(e){}

  var generado = ivaV;
  var credito  = ivaC;
  // Liquidación del mes (sin arrastre 605 del mes anterior en este panel orientativo)
  var liquida  = generado;
  var aPagar   = r2(Math.max(0, generado - credito));
  var aFavor   = r2(Math.max(0, credito - generado));

  // Crédito arrastre (605 oficial = saldo mes anterior) si f104Calc lo tiene
  var c605 = 0, c602 = aFavor, c601 = generado;
  try{
    if(typeof window.f104Calc==='function'){
      var Cx = window.f104Calc(per);
      if(Cx){
        c601 = r2(Cx[601]!=null ? Cx[601] : generado);
        c602 = r2(Cx[602]!=null ? Cx[602] : aFavor);
        c605 = r2(Cx[605]||0);
        // Si hay arrastre, el "a favor" orientativo del mes actual es 602 del motor
        aFavor = c602;
        aPagar = r2(Cx[902]!=null ? Cx[902] : aPagar);
        if(Cx[601]!=null) liquida = r2(Cx[601]);
      }
    }
  }catch(e){}

  box.innerHTML =
    '<div class="mb-3 p-3 rounded-lg border border-sky-200 bg-sky-50 text-xs text-sky-900">'+
      '<b>Casilleros orientación F104 (IVA)</b> — mismos valores que el desglose de adquisiciones y el Formulario 104 del período <b>'+per+'</b>. '+
      'Verifique en el formulario oficial del SRI.</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
      '<div class="card-s"><div class="num text-base">'+fm(baseV)+'</div><div class="lbl">401 — Base imponible ventas 15%</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(generado)+'</div><div class="lbl">429 — IVA generado ventas</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(baseC)+'</div><div class="lbl">500/501 — Base compras</div></div>'+
      '<div class="card-s"><div class="num text-base text-emerald-700">'+fm(credito)+'</div><div class="lbl">520/521 — Crédito tributario IVA compras</div></div>'+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
      '<div class="card-s"><div class="num text-base">'+fm(base0)+'</div><div class="lbl">Ventas tarifa 0% / no objeto</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(baseC0)+'</div><div class="lbl">507 — Compras tarifa 0%</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(liquida)+'</div><div class="lbl">601 — IVA liquidación del mes</div></div>'+
      '<div class="card-s"><div class="num text-base '+(aPagar>0?'text-red-600':'')+'">'+fm(aPagar)+'</div><div class="lbl">902 — IVA a pagar</div></div>'+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
      '<div class="card-s"><div class="num text-base text-emerald-700">'+fm(c602)+'</div><div class="lbl">602 — Crédito tributario aplicable</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(c605)+'</div><div class="lbl">605 — Arrastre crédito mes anterior</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(r2(baseC+baseC0))+'</div><div class="lbl">509 — Total adquisiciones</div></div>'+
      '<div class="card-s"><div class="num text-base text-emerald-700">'+fm(aFavor)+'</div><div class="lbl">Saldo crédito a favor (mes)</div></div>'+
    '</div>'+
    '<p class="text-[11px] text-slate-500">Fuente: <code>f104Calc</code> + <code>sumComprasF104</code> (solo compras <b>NEGOCIO</b>, excluye personales). '+
      'Si el desglose superior y estos casilleros coinciden, la automatización está alineada.</p>';
};

// Re-enganchar calcIva / cargarIva para que siempre repinten con la lógica unificada
(function(){
  var _c = window.calcIva;
  window.calcIva = function(){
    var r = typeof _c==='function' ? _c.apply(this, arguments) : undefined;
    try{ window.pintarCasillerosIva(); }catch(e){}
    return r;
  };
  var _l = window.cargarIva;
  window.cargarIva = function(){
    var r = typeof _l==='function' ? _l.apply(this, arguments) : undefined;
    try{ window.pintarCasillerosIva(); }catch(e){}
    return r;
  };
})();

console.log('[JAVTEFA] Casilleros orientación F104 unificados con desglose/f104Calc');
})();
