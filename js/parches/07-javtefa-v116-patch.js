/* js/parches/07-javtefa-v116-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 35291-35527 id=javtefa-v116-patch ==== */
/* ===== JAVTEFA v10.16 · F104 arrastre automático real 605→615 + limpieza UI =====
 * Problema: 605 editable (f104M) pisaba el arrastre; f104H no se auto-guardaba.
 * Solución: 605 siempre desde mes anterior (salvo semilla); auto-save 615 en cada cálculo;
 * cadena automática al cambiar de mes / cargar IVA.
 */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var T=function(m,err){try{(window.toast||window.tst)(m,!!err)}catch(e){}};
var r2=function(n){return Math.round((+n||0)*100)/100};

function prevPeriod(p){
  var a=String(p||'').split('-').map(Number);
  if(a[1]===1) return (a[0]-1)+'-12';
  return a[0]+'-'+String(a[1]-1).padStart(2,'0');
}
function nextPeriod(p){
  var a=String(p||'').split('-').map(Number);
  if(a[1]===12) return (a[0]+1)+'-01';
  return a[0]+'-'+String(a[1]+1).padStart(2,'0');
}

/** Guardar saldos de salida (615-619) del período calculado */
window.f104AutoSaveSaldo = function(per, C){
  if(!activeCli || !C || !per) return;
  var d=activeCli.contData;
  d.f104H = d.f104H || {};
  d.f104H[per] = {
    c615: r2(C[615]||0),
    c617: r2(C[617]||0),
    c618: r2(C[618]||0),
    c619: r2(C[619]||0)
  };
};

/**
 * 605 NO debe ser override manual del mes si ya hay historial del mes anterior.
 * Solo f104M[605] aplica cuando NO existe P.c615 (semilla inicial).
 * Tras calcular, siempre auto-guarda 615.
 */
(function(){
  var prev = window.f104Calc;
  if(typeof prev !== 'function') return;
  if(prev._v116) return;

  window.f104Calc = function(per){
    if(!activeCli) return prev.apply(this, arguments);
    var d = activeCli.contData;
    d.f104H = d.f104H || {};
    d.f104M = d.f104M || {};
    var pp = prevPeriod(per);
    var P = d.f104H[pp] || {};

    // Si el usuario escribió 605 en este mes pero YA hay saldo del mes anterior,
    // ignorar el 605 manual (era el error: se repetía 100.33 en febrero).
    if(P.c615 != null && d.f104M[per] && d.f104M[per][605] != null){
      // conservar semilla solo si es el mismo valor que el arrastre (ruido); si difiere, borrar override
      if(r2(d.f104M[per][605]) !== r2(P.c615)){
        // Si el override parece ser "arrastre olvidado" (usuario pegó 100.33 otra vez), quitarlo
        delete d.f104M[per][605];
      }
    }

    // Semilla: si NO hay historial del mes anterior pero sí f104M[605], convertirlo a f104H del mes anterior
    if((P.c615 == null || P.c615 === '') && d.f104M[per] && d.f104M[per][605] != null){
      d.f104H[pp] = Object.assign({}, d.f104H[pp]||{}, { c615: r2(d.f104M[per][605]) });
    }

    var C = prev.apply(this, arguments);

    // Forzar 605 desde historial (por si S() lo pisó con M)
    P = d.f104H[pp] || {};
    if(P.c615 != null && P.c615 !== ''){
      C[605] = r2(P.c615);
      // Recalcular remanentes 615 con el 605 correcto
      var g = function(k){ return +C[k]||0; };
      var use = Math.max(g(601)-g(603)-g(604), 0);
      var rem605 = 0;
      // Orden de aplicación: 605,606,607,608,609
      [605,606,607,608,609].forEach(function(k){
        var t = Math.min(use, g(k));
        if(k===605) rem605 = r2(g(k)-t);
        use = r2(use-t);
      });
      C[615] = r2(g(602) + rem605);
      // subtotal / a pagar con 605 correcto
      var sub = r2(g(601)-g(602)-g(603)-g(604)-g(605)-g(606)-g(607)-g(608)-g(609)+g(610)+g(611)+g(612)+g(613)+g(614));
      C[620] = Math.max(sub, 0);
      C[699] = C[620];
      C[859] = r2(g(699)+g(801));
      C[902] = r2(g(859)-g(898));
    }

    // Auto-guardar salida para el mes siguiente
    window.f104AutoSaveSaldo(per, C);
    return C;
  };
  window.f104Calc._v116 = true;
})();

/** Cadena completa: recalcula mes a mes y guarda 615 */
window.f104CadenaAutomatica = function(desdePer, hastaPer){
  if(!activeCli){ T('Seleccione cliente', true); return; }
  if(typeof window.f104Calc !== 'function'){ T('Motor F104 no disponible', true); return; }
  var d = activeCli.contData;
  d.f104H = d.f104H || {};
  var per = desdePer, n=0, logs=[], guard=0;
  while(guard++ < 60){
    var C = window.f104Calc(per);
    logs.push(per + ': 605=' + r2(C[605]||0).toFixed(2) + ' · 601=' + r2(C[601]||0).toFixed(2) + ' · 615=' + r2(C[615]||0).toFixed(2));
    n++;
    if(per === hastaPer) break;
    per = nextPeriod(per);
  }
  if(typeof sv==='function') sv();
  T('Cadena F104: '+n+' mes(es). Ene→Feb el 615 pasa al 605 automáticamente.');
  console.log('[F104 cadena]', logs);
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
  try{ if(typeof cargarIva==='function') cargarIva(); }catch(e){}
  return logs;
};

window.f104SetSaldoInicial = function(periodo, valor){
  if(!activeCli){ T('Seleccione cliente', true); return; }
  var d=activeCli.contData;
  d.f104H = d.f104H||{};
  var val=r2(+valor||0);
  d.f104H[periodo] = Object.assign({}, d.f104H[periodo]||{}, { c615: val, c617:0, c618:0, c619:0 });
  // Limpiar overrides 605 de meses posteriores para que tomen el arrastre
  d.f104M = d.f104M||{};
  Object.keys(d.f104M).forEach(function(per){
    if(per > periodo && d.f104M[per] && d.f104M[per][605]!=null){
      delete d.f104M[per][605];
    }
  });
  if(typeof sv==='function') sv();
  T('Saldo inicial $'+val.toFixed(2)+' en '+periodo+' (615). Use «Calcular cadena».');
};

window.f104Guardar = function(){
  if(!activeCli) return;
  var per = ($('f104Per')||{}).value || ($('ivaAnio')&&$('ivaMes') ? ($('ivaAnio').value+'-'+String($('ivaMes').value).padStart(2,'0')) : null);
  if(!per){
    // try month from IVA selectors
    var mes = $('ivaMes'), anio=$('ivaAnio');
    if(mes && anio) per = anio.value + '-' + String(mes.value).padStart(2,'0');
  }
  if(!per) per = new Date().toISOString().slice(0,7);
  var C = window.f104Calc(per);
  window.f104AutoSaveSaldo(per, C);
  if(typeof sv==='function') sv();
  if(typeof bit==='function') bit('Guardó saldos F104', per);
  T('Saldos 615-619 de '+per+' guardados → pasan al 605 del mes siguiente');
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
};

/** Al cambiar período IVA, recalcular y arrastrar */
(function(){
  var prevCargar = window.cargarIva;
  if(typeof prevCargar==='function' && !prevCargar._v116){
    window.cargarIva = function(){
      var r = prevCargar.apply(this, arguments);
      try{
        var mes=$('ivaMes'), anio=$('ivaAnio');
        if(mes && anio && typeof window.f104Calc==='function'){
          var per = anio.value + '-' + String(mes.value).padStart(2,'0');
          // recalcular este mes (auto-save 615) y asegurar 605 desde anterior
          window.f104Calc(per);
          if(typeof sv==='function') sv();
        }
      }catch(e){ console.warn(e); }
      setTimeout(function(){ try{ window.javtefaInyectarF104Cadena(); }catch(e){} }, 150);
      return r;
    };
    window.cargarIva._v116 = true;
  }
})();

window.javtefaInyectarF104Cadena = function(){
  var host = $('f104Full') || $('sec-cIva');
  if(!host) return;
  var box = $('f104CadenaBox');
  if(!box){
    box = document.createElement('div');
    box.id = 'f104CadenaBox';
    box.className = 'panel mt-3 border-l-4 border-l-amber-500';
    host.appendChild(box);
  }
  var hoy = new Date().toISOString().slice(0,7);
  box.innerHTML =
    '<h4 class="font-semibold text-navy-800 mb-2"><i class="fas fa-link text-amber-600"></i> Arrastre automático de crédito tributario (605 → 615)</h4>'+
    '<p class="text-xs text-slate-600 mb-2">El <b>615</b> de un mes se convierte en el <b>605</b> del siguiente. Si en 2025 quedó <b>$100.33</b>, regístrelo en dic/2025 y calcule la cadena.</p>'+
    '<div class="flex flex-wrap gap-2 items-end">'+
    '<div><label class="lbl">Saldo período (ej. 2025-12)</label><input id="f104SeedPer" type="month" class="inp" value="2025-12"></div>'+
    '<div><label class="lbl">Valor crédito</label><input id="f104SeedVal" type="number" step="0.01" class="inp" style="width:120px" value="100.33"></div>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="f104SetSaldoInicial(document.getElementById(\'f104SeedPer\').value,+document.getElementById(\'f104SeedVal\').value)"><i class="fas fa-seedling"></i> Registrar saldo inicial</button>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2 items-end mt-2">'+
    '<div><label class="lbl">Cadena desde</label><input id="f104CadDesde" type="month" class="inp" value="2026-01"></div>'+
    '<div><label class="lbl">Hasta</label><input id="f104CadHasta" type="month" class="inp" value="'+hoy+'"></div>'+
    '<button type="button" class="btn btn-n btn-sm" onclick="f104CadenaAutomatica(document.getElementById(\'f104CadDesde\').value,document.getElementById(\'f104CadHasta\').value)"><i class="fas fa-calculator"></i> Calcular cadena automática</button>'+
    '<button type="button" class="btn btn-o btn-sm" onclick="f104Guardar()"><i class="fas fa-save"></i> Guardar mes actual</button>'+
    '</div>'+
    '<p class="text-[11px] text-slate-500 mt-2">Ej.: dic/25 615=100.33 → ene/26 605=100.33 − IVA 3.66 → 615=96.67 → feb/26 605=<b>96.67</b> − IVA 4.34 → 615=92.33.</p>';
};

(function(){
  var prevNav = window.navCli;
  if(typeof prevNav==='function' && !prevNav._v116){
    window.navCli = function(e,s){
      var r = prevNav.apply(this, arguments);
      if(s==='cIva') setTimeout(function(){ try{ window.javtefaInyectarF104Cadena(); }catch(err){} }, 250);
      return r;
    };
    window.navCli._v116 = true;
  }
})();

// Quitar restos de texto basura visibles en el DOM (scripts rotos previos)
(function(){
  try{
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    var bad = [];
    while(walker.nextNode()){
      var t = walker.currentNode.nodeValue || '';
      if(t.indexOf('bloque reparado')>=0 || t.indexOf("w.document.close")>=0 || t.indexOf("JAVTEFA v9.8")>=0){
        bad.push(walker.currentNode);
      }
    }
    bad.forEach(function(n){ n.nodeValue = ''; });
  }catch(e){}
})();

console.log('JAVTEFA v10.16 · F104 arrastre auto 605→615 · HTML corrupto reparado');
})();
