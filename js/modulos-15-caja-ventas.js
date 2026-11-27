/* js/modulos-15-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 18270-18513 ==== */
/* ===== JAVTEFA v6.49.15 · 507 correcto sin distorsionar formulario · 605 editable ===== */
(function(){
'use strict';

function r2(x){
  var n = Number(x);
  if(!isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
window._r = r2;

function esRiseNP(g){
  var b = [g.tipoDoc,g.tipoComprobante,g.regimenProv,g.prov,g.obs,g.tipoGasto]
    .map(function(x){ return String(x||'').toLowerCase(); }).join(' ');
  return /rise|negocio\s*popular|\brimpe\s*n/.test(b);
}
function esAF(g){
  if(typeof esActivoFijoCompra==='function') return esActivoFijoCompra(g);
  return /activo\s*fijo|ppe|propiedad\s*planta/i.test(String((g&&g.tipoGasto)||''));
}

/**
 * Compras F104:
 * - IVA > 0 → 500/501 + 520/521
 * - IVA = 0 → 507 usa TOTAL del comprobante (luz 185.81)
 * - RISE/NP → 508
 */
window.sumComprasF104 = function(perOrDesde, hasta){
  if(!activeCli) return { c15:0,c0:0,ci:0,af15:0,af0:0,afi:0,rise:0,nC:0,nAF:0,nRise:0 };
  var d = activeCli.contData || {};
  var en = hasta
    ? function(f){ return !!f && (!perOrDesde||f>=perOrDesde) && (!hasta||f<=hasta); }
    : function(f){ return String(f||'').startsWith(String(perOrDesde||'')); };

  var c15=0,c0=0,ci=0,af15=0,af0=0,afi=0,rise=0,nC=0,nAF=0,nRise=0;

  (d.compras||[]).forEach(function(x){
    if(!en(x.fecha)) return;
    var cl = typeof clasifDe==='function' ? clasifDe(x) : (x.clasificacion||'NEGOCIO');
    if(cl !== 'NEGOCIO') return;
    nC++;

    var b15 = r2(x.base);
    var b0  = r2(x.base0);
    var iv  = r2(x.iva);
    var tot = r2(x.total);

    if(esRiseNP(x)){
      nRise++;
      rise = r2(rise + (tot > 0 ? tot : r2(b15+b0)));
      return;
    }

    // Tarifa 0% / exenta: el TOTAL del comprobante es la base 0%
    if(iv === 0){
      var m0 = tot > 0 ? tot : r2(b15 + b0);
      if(m0 <= 0) return;
      // Alinear registro (sin cambiar visual del F104)
      if(r2(x.base0) !== m0 || r2(x.base) !== 0){
        x.base = 0; x.base0 = m0; x.iva = 0; x.total = m0;
      }
      if(esAF(x)){ nAF++; af0 = r2(af0 + m0); }
      else c0 = r2(c0 + m0);
      return;
    }

    // Gravadas
    if(esAF(x)){
      nAF++;
      af15 = r2(af15 + b15);
      afi  = r2(afi + iv);
    } else {
      c15 = r2(c15 + b15);
      ci  = r2(ci + iv);
    }
  });

  return {
    c15:r2(c15), c0:r2(c0), ci:r2(ci),
    af15:r2(af15), af0:r2(af0), afi:r2(afi),
    rise:r2(rise), nC:nC, nAF:nAF, nRise:nRise
  };
};

window.f104Calc = function(per){
  if(!activeCli) return {};
  var d = activeCli.contData;

  // Limpiar overrides automáticos viejos (no tocar 605 manual)
  if(d.f104M && d.f104M[per]){
    [500,501,507,508,509,510,511,517,518,519,520,521,529].forEach(function(k){
      try{ delete d.f104M[per][k]; }catch(e){}
    });
  }

  var M = Object.assign({}, (d.f104M||{})[per]||{});
  var prevPer = (function(){
    var p = String(per||'').split('-').map(Number);
    if(p.length < 2) return per;
    return p[1] === 1 ? (p[0]-1)+'-12' : p[0]+'-'+String(p[1]-1).padStart(2,'0');
  })();
  var P = (d.f104H||{})[prevPer] || {};
  var C = {};
  var en = function(f){ return String(f||'').startsWith(per); };
  var g = function(k){ return C[k] || 0; };

  // Solo estos casilleros aceptan valor manual del usuario
  var MAN = {
    423:1,424:1,483:1,486:1,502:1,512:1,522:1,526:1,527:1,506:1,516:1,
    531:1,541:1,532:1,542:1,535:1,545:1,555:1,563:1,
    603:1,604:1,605:1,606:1,607:1,608:1,610:1,611:1,612:1,613:1,614:1,622:1,625:1,898:1
  };
  var S = function(k, v){
    if(MAN[k] && M[k] != null && M[k] !== ''){ C[k] = r2(+M[k]); return; }
    C[k] = r2(v);
  };

  // Ventas
  var v15=0, v0=0, vi=0, nV=0, nA=0;
  (d.ventas||[]).forEach(function(v){
    if(!en(v.fecha)) return;
    if(v.estado === 'ANULADA'){ nA++; return; }
    nV++;
    v15 = r2(v15 + r2(v.base));
    v0  = r2(v0  + r2(v.base0));
    vi  = r2(vi  + r2(v.iva));
  });
  S(401, v15); S(411, v15); S(421, vi); S(423, 0); S(424, 0);
  C.V0 = r2(v0);
  S(409, r2(g(401)+C.V0)); S(419, r2(g(411)+C.V0)); S(429, r2(g(421)+g(423)-g(424)));
  S(431,0); S(441,0); S(443,0); S(453,0); S(434,0); S(444,0); S(454,0);
  S(482, g(429)); S(483, 0); S(486, 0); S(484, r2(g(482)-g(486))); S(499, r2(g(483)+g(484)));
  S(111, nV); S(113, nA);

  // Compras
  var sc = sumComprasF104(per);
  S(500, sc.c15); S(510, sc.c15); S(520, sc.ci);
  S(501, sc.af15); S(511, sc.af15); S(521, sc.afi);
  S(502,0); S(512,0); S(522,0); S(526,0); S(527,0);
  S(503,0); S(513,0); S(523,0);
  S(504,0); S(514,0); S(524,0);
  S(505,0); S(515,0); S(525,0);
  S(506,0); S(516,0);
  // 507 / 517 = tarifa 0% exacta
  var v507 = r2(sc.c0 + sc.af0);
  S(507, v507); S(517, v507);
  S(508, sc.rise); S(518, 0);
  S(509, r2(g(500)+g(501)+g(502)+g(503)+g(504)+g(505)+g(506)+g(507)+g(508)));
  S(519, r2(g(510)+g(511)+g(512)+g(513)+g(514)+g(515)+g(516)+g(517)+g(518)));
  S(529, r2(g(520)+g(521)+g(522)+g(523)+g(524)+g(525)+g(526)-g(527)));
  S(531,0); S(541,0); S(532,0); S(542,0); S(535,0); S(545,0); S(555,0);

  var fac = g(419) > 0 ? Math.min(1, g(411)/g(419)) : 1;
  C[563] = (M[563] != null && M[563] !== '') ? +M[563] : Math.round(fac * 1e4) / 1e4;
  var baseCred = r2(g(520)+g(521)+g(523)+g(524)+g(525)+g(526)-g(527));
  S(564, r2(baseCred * C[563])); S(565, r2(baseCred - g(564)));
  S(115, sc.nC); S(117,0); S(119,0);

  var rIva = 0;
  (d.retenciones||[]).forEach(function(r){
    if(en(r.fecha) && /recibida/i.test(String(r.tipo||''))) rIva = r2(rIva + r2(r.retIva));
  });
  S(601, Math.max(r2(g(499) - g(564)), 0));
  S(602, Math.max(r2(g(564) - g(499)), 0));
  S(603, 0); S(604, 0);
  // 605-608: manual o arrastre desde mes anterior (615→605)
  S(605, r2(P.c615 || 0));
  S(606, r2(P.c617 || 0));
  S(607, r2(P.c618 || 0));
  S(608, r2(P.c619 || 0));
  S(609, rIva); S(622, 0);
  [610,611,612,613,614,625].forEach(function(k){ S(k, 0); });

  var sub = r2(g(601)-g(602)-g(603)-g(604)-g(605)-g(606)-g(607)-g(608)-g(609)+g(610)+g(611)+g(612)+g(613)+g(614));
  C[620] = Math.max(sub, 0);
  var use = Math.max(r2(g(601)-g(603)-g(604)), 0);
  var rem = {};
  [605,606,607,608,609].forEach(function(k){
    var t = Math.min(use, g(k));
    rem[k] = r2(g(k) - t);
    use = r2(use - t);
  });
  S(615, r2(g(602) + rem[605]));
  S(617, r2(rem[606] + rem[609]));
  S(618, rem[607]); S(619, rem[608]);
  S(699, g(620)); S(801, 0); S(859, r2(g(699)+g(801))); S(898, 0); S(902, r2(g(859)-g(898)));

  C._M = M;
  C._meta = { v507: v507, nC: sc.nC, prevPer: prevPer, arrastre605: P.c615 || 0 };
  return C;
};
if(window.JAVTEFA) window.JAVTEFA.f104Calc = window.f104Calc;
if(typeof J !== 'undefined') J.f104Calc = window.f104Calc;

// 605 editable en el formulario original
window.F104_MAN = (window.F104_MAN || []).slice();
[605,606,607,608,603,604].forEach(function(k){
  if(window.F104_MAN.indexOf(k) < 0) window.F104_MAN.push(k);
});

window.f104Set = function(per, k, v){
  if(!activeCli) return;
  var d = activeCli.contData;
  d.f104M = d.f104M || {};
  d.f104M[per] = d.f104M[per] || {};
  if(v === '' || v == null) delete d.f104M[per][k];
  else d.f104M[per][k] = r2(v);
  if(typeof sv === 'function') sv();
  if(typeof rF104Full === 'function') rF104Full();
};

window.f104Guardar = function(){
  if(!activeCli) return;
  var per = (document.getElementById('f104Per')||{}).value;
  if(!per) return;
  var C = f104Calc(per);
  var d = activeCli.contData;
  d.f104H = d.f104H || {};
  d.f104H[per] = { c615: C[615], c617: C[617], c618: C[618], c619: C[619] };
  if(typeof sv === 'function') sv();
  if(typeof bit === 'function') bit('Guardó saldos F104', per);
  toast('Saldos guardados. 615='+r2(C[615]).toFixed(2)+' se trasladará al 605 del mes siguiente');
};

// Operador/Cliente sin despacho (sin tocar layout F104)
function bloquearDespachoRol(){
  var role = (typeof curRole !== 'undefined' ? curRole : '') || '';
  if(role !== 'OPERATOR' && role !== 'CLIENT') return;
  var nd = document.getElementById('navDespacho');
  if(nd){ nd.classList.add('hidden'); nd.style.display = 'none'; }
  window.volverDespacho = function(){ toast('Solo puede operar en este contribuyente', true); };
  window.salirCliente = function(){ toast('Solo puede operar en este contribuyente', true); };
  window.entrarCliente = function(){ toast('Sin permiso para cambiar de cliente', true); };
}
var _ap = window.aplicarMenusPorRol;
window.aplicarMenusPorRol = function(){
  if(typeof _ap === 'function') _ap.apply(this, arguments);
  bloquearDespachoRol();
};

console.log('JAVTEFA v6.49.15 OK — 507=total IVA0 · formulario intacto · 605 editable');
})();
