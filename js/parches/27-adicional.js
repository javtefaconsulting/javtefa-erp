/* js/parches/27-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 39955-40224 ==== */
/* JAVTEFA · Validador F104 vs reglas SRI (Formulario 104 declaración IVA)
 * Cruza casilleros calculados con identidades oficiales y con ventas/compras fuente.
 * Referencia: estructura F104 SRI (cas. 401–902) y declaración del contribuyente.
 */
(function(){
'use strict';
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}
function fm(x){return typeof fM==='function'?fM(x):r2(x).toFixed(2)}
function eq(a,b,tol){return Math.abs(r2(a)-r2(b))<=(tol==null?0.02:tol)}

function perIva(){
  if(typeof window.f104PerTop==='function'){
    var t=window.f104PerTop(); if(t) return t;
  }
  var el=document.getElementById('f104Per');
  if(el&&el.value) return el.value;
  var mes=(document.getElementById('ivaMes')||{}).value||'';
  var anio=+((document.getElementById('ivaAnio')||{}).value)||new Date().getFullYear();
  var MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var MS2=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  var mi=MS.indexOf(String(mes).toLowerCase())+1;
  if(mi<1) mi=MS2.indexOf(mes)+1;
  if(mi<1){var n=parseInt(mes,10);if(n>=1&&n<=12)mi=n}
  if(mi<1) mi=new Date().getMonth()+1;
  return anio+'-'+String(mi).padStart(2,'0');
}

/**
 * Devuelve { ok, per, C, checks:[{id,ok,nivel,txt}], resumen }
 * nivel: 'ok' | 'warn' | 'error'
 */
window.validarF104SRI = function(per){
  per = per || perIva();
  var checks = [];
  var push = function(id, ok, txt, nivel){
    checks.push({id:id, ok:!!ok, txt:txt, nivel: ok?'ok':(nivel||'error')});
  };

  if(!activeCli){
    return {ok:false, per:per, C:{}, checks:[{id:'cli',ok:false,nivel:'error',txt:'Sin cliente activo'}], resumen:{errors:1,warns:0,oks:0}};
  }
  if(typeof window.f104Calc!=='function'){
    return {ok:false, per:per, C:{}, checks:[{id:'motor',ok:false,nivel:'error',txt:'Motor f104Calc no disponible'}], resumen:{errors:1,warns:0,oks:0}};
  }

  var C = window.f104Calc(per);
  var g = function(k){ return r2(C[k]||0); };

  /* ---- 1. Identidades aritméticas del formulario oficial ---- */
  // TOTAL VENTAS 409 = 401 + ventas 0% (V0) + otros (simplificado)
  var v0 = r2(C.V0||C[403]||0);
  push('409', eq(g(409), g(401)+v0),
    '409 TOTAL VENTAS = 401 + tarifa 0% → ERP '+fm(g(409))+' · esperado '+fm(g(401)+v0));

  push('429', eq(g(429), g(421)+g(423)-g(424)),
    '429 IVA ventas = 421+423−424 → '+fm(g(429))+' · esp. '+fm(g(421)+g(423)-g(424)));

  push('482', eq(g(482), g(429)),
    '482 impuesto generado = 429 → '+fm(g(482))+' / '+fm(g(429)));

  push('499', eq(g(499), g(483)+g(484)),
    '499 total a liquidar = 483+484 → '+fm(g(499))+' · esp. '+fm(g(483)+g(484)));

  // TOTAL ADQUISICIONES
  var sum509 = g(500)+g(501)+g(502)+g(503)+g(504)+g(505)+g(506)+g(507)+g(508);
  push('509', eq(g(509), sum509),
    '509 TOTAL ADQ. = 500+501+…+508 → '+fm(g(509))+' · esp. '+fm(sum509));

  var sum529 = g(520)+g(521)+g(522)+g(523)+g(524)+g(525)+g(526)-g(527);
  push('529', eq(g(529), sum529),
    '529 IVA crédito bruto = 520+521+…−527 → '+fm(g(529))+' · esp. '+fm(sum529));

  // Factor y crédito 564
  var fac = C[563]!=null ? +C[563] : 1;
  var baseCred = g(520)+g(521)+g(523)+g(524)+g(525)+g(526)-g(527);
  var esp564 = r2(baseCred * fac);
  push('564', eq(g(564), esp564),
    '564 crédito tributario = (520+521+…)×563 → '+fm(g(564))+' · esp. '+fm(esp564)+' (factor '+fac+')');

  push('601', eq(g(601), Math.max(g(499)-g(564),0)),
    '601 impuesto causado = max(499−564,0) → '+fm(g(601)));

  push('602', eq(g(602), Math.max(g(564)-g(499),0)),
    '602 crédito aplicable = max(564−499,0) → '+fm(g(602)));

  // 615 ≈ 602 + remanente 605 (si 601=0, 615 = 602+605)
  if(g(601)===0 && g(603)===0 && g(604)===0){
    var esp615 = r2(g(602)+g(605));
    push('615', eq(g(615), esp615, 0.05),
      '615 saldo próximo mes (sin impuesto causado) ≈ 602+605 → '+fm(g(615))+' · esp. '+fm(esp615));
  } else {
    push('615', true, '615 saldo crédito próximo mes = '+fm(g(615))+' (con liquidación parcial)', 'ok');
  }

  push('902', eq(g(902), Math.max(g(859)-g(898),0)) || eq(g(902), g(620)),
    '902 total a pagar → '+fm(g(902))+' (620='+fm(g(620))+', 859='+fm(g(859))+')');

  /* ---- 2. Coherencia IVA ↔ base (tarifa 15% desde abr/2024) ---- */
  var tasa = String(per) >= '2024-04' ? 0.15 : 0.12;
  if(g(401)>0){
    var ivaEsp = r2(g(401)*tasa);
    var okIvaV = eq(g(421), ivaEsp, Math.max(0.05, g(401)*0.002));
    push('ivaV', okIvaV,
      '421 IVA ventas vs 401×'+(tasa*100)+'% → '+fm(g(421))+' vs '+fm(ivaEsp),
      okIvaV?'ok':'warn');
  }
  if(g(500)>0){
    var ivaCEsp = r2(g(500)*tasa);
    var okIvaC = eq(g(520), ivaCEsp, Math.max(0.05, g(500)*0.002));
    push('ivaC', okIvaC,
      '520 IVA compras vs 500×'+(tasa*100)+'% → '+fm(g(520))+' vs '+fm(ivaCEsp)+' (facturas mixtas pueden diferir)',
      okIvaC?'ok':'warn');
  }

  /* ---- 3. Fuente: sumComprasF104 / ventas del período ---- */
  try{
    var sc = typeof window.sumComprasF104==='function' ? window.sumComprasF104(per) : null;
    if(sc){
      push('src500', eq(g(500), sc.c15),
        '500 ERP = sumComprasF104.c15 → '+fm(g(500))+' / '+fm(sc.c15));
      push('src501', eq(g(501), sc.af15),
        '501 AF = sumComprasF104.af15 → '+fm(g(501))+' / '+fm(sc.af15));
      push('src507', eq(g(507), r2(sc.c0+sc.af0)),
        '507 tarifa 0% = c0+af0 → '+fm(g(507))+' / '+fm(r2(sc.c0+sc.af0)));
      push('src520', eq(g(520), sc.ci),
        '520 IVA = sumComprasF104.ci → '+fm(g(520))+' / '+fm(sc.ci));
      if(sc.nRev>0){
        push('rev0', false,
          sc.nRev+' compra(s) con base 0% inferida (sin XML). Verifique con RIDE.',
          'warn');
      }
    }
  }catch(e){ push('src', false, 'No se pudo cruzar sumComprasF104: '+e.message, 'warn'); }

  // Ventas del período
  try{
    var v15=0,v0s=0,vi=0,nV=0,nA=0;
    (activeCli.contData.ventas||[]).forEach(function(v){
      if(String(v.fecha||'').slice(0,7)!==per) return;
      if(v.estado==='ANULADA'){ nA++; return; }
      nV++; v15=r2(v15+(+v.base||0)); v0s=r2(v0s+(+v.base0||0)); vi=r2(vi+(+v.iva||0));
    });
    push('src401', eq(g(401), v15), '401 = suma bases ventas período → '+fm(g(401))+' / '+fm(v15));
    push('src421', eq(g(421), vi), '421 = suma IVA ventas → '+fm(g(421))+' / '+fm(vi));
    push('src111', eq(g(111), nV), '111 comprobantes emitidos → '+g(111)+' / '+nV);
  }catch(e){}

  /* ---- 4. Duplicados y clasificación ---- */
  try{
    var seen={}, dups=0, pers=0, sinCl=0;
    (activeCli.contData.compras||[]).forEach(function(c){
      if(String(c.fecha||'').slice(0,7)!==per) return;
      var cl = typeof clasifDe==='function' ? clasifDe(c) : (c.clasificacion||'');
      if(cl==='PERSONAL') pers++;
      if(!cl || cl==='REVISAR') sinCl++;
      var k = (String(c.claveAcceso||'').replace(/\D/g,'')||'') ||
        [String(c.provIdent||'').replace(/\D/g,''), String(c.num||'').replace(/\D/g,''), c.fecha].join('|');
      if(k && k!=='||'){ if(seen[k]) dups++; else seen[k]=1; }
    });
    push('dups', dups===0, dups? (dups+' posible(s) compra(s) duplicada(s) en '+per) : 'Sin duplicados detectados en compras del período', dups?'error':'ok');
    push('clasif', sinCl===0, sinCl? (sinCl+' compra(s) sin clasificar (REVISAR) — no entran a 500/507') : 'Compras del período clasificadas', sinCl?'warn':'ok');
    if(pers>0) push('pers', true, pers+' compra(s) PERSONAL excluidas del F104 (correcto)', 'ok');
  }catch(e){}

  /* ---- 5. Reglas de negocio SRI frecuentes ---- */
  // Crédito 564 no debería superar IVA de compras con crédito si factor=1
  if(fac>=0.999 && g(564) > r2(baseCred+0.02)){
    push('564max', false, '564 ('+fm(g(564))+') supera base de crédito '+fm(baseCred), 'error');
  } else {
    push('564max', true, '564 no excede la base de crédito tributario', 'ok');
  }
  // Si hay solo crédito a favor, 902 debe ser 0
  if(g(601)===0 && g(602)>0){
    push('liq', g(902)===0 || g(902)<=0.01, 'Con crédito a favor (601=0, 602>0) el 902 a pagar debe ser 0 → '+fm(g(902)), g(902)>0.01?'warn':'ok');
  }

  var errors = checks.filter(function(c){return !c.ok && c.nivel==='error'}).length;
  var warns  = checks.filter(function(c){return !c.ok && c.nivel==='warn'}).length;
  var oks    = checks.filter(function(c){return c.ok}).length;

  return {
    ok: errors===0,
    per: per,
    C: C,
    checks: checks,
    resumen: {errors:errors, warns:warns, oks:oks,
      // Snapshot clave como en declaración SRI
      c401:g(401), c421:g(421), c500:g(500), c501:g(501), c507:g(507),
      c509:g(509), c520:g(520), c564:g(564), c601:g(601), c602:g(602),
      c605:g(605), c615:g(615), c902:g(902)
    }
  };
};

window.mostrarValidacionF104 = function(){
  var r = window.validarF104SRI();
  var old = document.getElementById('modalValidF104');
  if(old) old.remove();
  var s = r.resumen||{};
  var rows = (r.checks||[]).map(function(c){
    var col = c.ok ? '#059669' : (c.nivel==='warn' ? '#d97706' : '#dc2626');
    var icon = c.ok ? '✓' : (c.nivel==='warn' ? '!' : '✗');
    return '<tr><td style="color:'+col+';font-weight:700;width:28px">'+icon+'</td><td class="text-xs text-slate-700">'+c.txt+'</td></tr>';
  }).join('');
  var html =
    '<div id="modalValidF104" class="fixed inset-0 z-[99999] flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex items-start gap-3 mb-3">'+
    '<div class="w-10 h-10 rounded-full flex items-center justify-center text-lg '+(r.ok?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-800')+'"><i class="fas fa-clipboard-check"></i></div>'+
    '<div><h3 class="font-bold text-navy-900">Validación F104 SRI · '+r.per+'</h3>'+
    '<p class="text-xs text-slate-500">'+(r.ok?'Sin errores de estructura. ':'Hay inconsistencias. ')+
      (s.errors||0)+' error(es) · '+(s.warns||0)+' aviso(s) · '+(s.oks||0)+' OK</p></div>'+
    '<button class="ml-auto btn btn-d btn-sm" onclick="document.getElementById(\'modalValidF104\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3 text-center text-[10px]">'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c401)+'</div>401</div>'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c500)+'</div>500</div>'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c507)+'</div>507</div>'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c564)+'</div>564</div>'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c602)+'</div>602</div>'+
      '<div class="rounded border p-1.5"><div class="font-bold">'+fm(s.c902)+'</div>902</div>'+
    '</div>'+
    '<table class="w-full mb-3"><tbody>'+rows+'</tbody></table>'+
    '<p class="text-[11px] text-slate-500 mb-3">Identidades según Formulario 104 SRI (casilleros 401–902). '+
      'Compare con la declaración precargada del portal SRI usando el botón «Comparar» del F104 en línea.</p>'+
    '<div class="flex flex-wrap gap-2 justify-end">'+
    '<button class="btn btn-o btn-sm" onclick="if(typeof depurarComprasDuplicadas===\'function\')depurarComprasDuplicadas()"><i class="fas fa-broom"></i> Depurar duplicados</button>'+
    '<button class="btn btn-n btn-sm" onclick="document.getElementById(\'modalValidF104\').remove();if(typeof rF104Full===\'function\')rF104Full()"><i class="fas fa-sync"></i> Recalcular F104</button>'+
    '<button class="btn btn-g btn-sm" onclick="document.getElementById(\'modalValidF104\').remove()">Cerrar</button>'+
    '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
  if(typeof toast==='function'){
    toast(r.ok ? ('F104 '+r.per+': validación OK') : ('F104 '+r.per+': '+(s.errors||0)+' error(es), '+(s.warns||0)+' aviso(s)'), !r.ok);
  }
  return r;
};

/* Botón en IVA Mensual y en bloque F104 */
function inyectarBtnValidF104(){
  try{
    var hosts = [document.getElementById('sec-cIva'), document.getElementById('f104Full'), document.getElementById('ivaRes')];
    hosts.forEach(function(h){
      if(!h || h.querySelector('.btn-valid-f104')) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-o btn-sm btn-valid-f104 ml-2';
      b.innerHTML = '<i class="fas fa-clipboard-check"></i> Validar F104 SRI';
      b.onclick = function(){ window.mostrarValidacionF104(); };
      var bar = h.querySelector('.flex.flex-wrap') || h.querySelector('h2') || h.querySelector('h3') || h;
      if(bar) bar.appendChild(b);
    });
  }catch(e){}
}
document.addEventListener('DOMContentLoaded', function(){ setTimeout(inyectarBtnValidF104, 900); });
var _navVal = window.navCli;
window.navCli = function(e,s){
  var r = typeof _navVal==='function' ? _navVal.apply(this, arguments) : undefined;
  if(s==='cIva' || s==='cFormSRI') setTimeout(inyectarBtnValidF104, 150);
  return r;
};
var _rF104v = window.rF104Full;
window.rF104Full = function(){
  var r = typeof _rF104v==='function' ? _rF104v.apply(this, arguments) : undefined;
  setTimeout(inyectarBtnValidF104, 80);
  return r;
};

console.log('[JAVTEFA] Validador F104 SRI activo');
})();
