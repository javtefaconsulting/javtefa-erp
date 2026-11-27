/* js/modulos-13-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 17685-18029 ==== */
/* ===== JAVTEFA v6.49.9 · Fix redondeo F104/508 · Login usuarios creados ===== */
(function(){
'use strict';

/** Redondeo contable a 2 decimales (evita 185.88 vs 185.81) */
function r2(x){
  var n = Number(x);
  if(!isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
window._r = r2;

/** ¿Compra a RISE / Negocio Popular? → casillero 508 */
function esRiseNP(g){
  if(!g) return false;
  var blob = [g.tipoDoc, g.tipoComprobante, g.regimenProv, g.provRegimen, g.prov, g.obs, g.notas, g.tipoGasto]
    .map(function(x){ return String(x||'').toLowerCase(); }).join(' ');
  if(/rise|negocio\s*popular|\bn\.?\s*popular\b|\brimpe\s*n\.?\s*p/.test(blob)) return true;
  // Nota de venta sin IVA de emisor popular
  if((+g.iva||0)===0 && /nota\s*de\s*venta|nv\b/.test(blob) && /popular|rise/.test(blob)) return true;
  return false;
}

/** Suma compras del período: redondeo POR LÍNEA antes de acumular */
window.sumComprasF104 = function(perOrDesde, hasta){
  if(!activeCli) return { c15:0, c0:0, ci:0, af15:0, af0:0, afi:0, rise:0, nC:0, nAF:0, nRise:0 };
  var d = activeCli.contData || {};
  var en;
  if(hasta){
    en = function(f){
      if(!f) return false;
      if(perOrDesde && f < perOrDesde) return false;
      if(hasta && f > hasta) return false;
      return true;
    };
  } else {
    var per = perOrDesde;
    en = function(f){ return String(f||'').startsWith(per); };
  }
  var c15=0, c0=0, ci=0, af15=0, af0=0, afi=0, rise=0, nC=0, nAF=0, nRise=0;
  (d.compras||[]).forEach(function(x){
    if(!en(x.fecha)) return;
    var cl = typeof clasifDe==='function' ? clasifDe(x) : (x.clasificacion||'NEGOCIO');
    if(cl !== 'NEGOCIO') return;
    nC++;
    // Redondear cada comprobante a 2 decimales (valores tal cual en Compras)
    var b15 = r2(x.base);
    var b0  = r2(x.base0);
    var iv  = r2(x.iva);
    // Si base/iva no cuadran con total, confiar en total y desglose guardado
    var tot = r2(x.total);
    if(tot > 0 && Math.abs(r2(b15+b0+iv) - tot) > 0.02){
      // mantener base/iva del registro (fuente de verdad del módulo Compras)
    }
    if(esRiseNP(x)){
      nRise++;
      // RISE/NP: base total de la adquisición (sin IVA o con tarifa especial)
      rise = r2(rise + b15 + b0);
      return;
    }
    if(typeof esActivoFijoCompra==='function' ? esActivoFijoCompra(x) : false){
      nAF++;
      af15 = r2(af15 + b15);
      af0  = r2(af0 + b0);
      afi  = r2(afi + iv);
    } else {
      c15 = r2(c15 + b15);
      c0  = r2(c0 + b0);
      ci  = r2(ci + iv);
    }
  });
  return {
    c15:r2(c15), c0:r2(c0), ci:r2(ci),
    af15:r2(af15), af0:r2(af0), afi:r2(afi),
    rise:r2(rise),
    nC:nC, nAF:nAF, nRise:nRise
  };
};

/** F104: 508 desde compras RISE/NP; sin arrastrar manual incorrecto; redondeo estricto */
var _f104CalcPrev = window.f104Calc;
window.f104Calc = function(per){
  if(!activeCli) return {};
  var d = activeCli.contData;
  var H = d.f104H || {};
  var M = Object.assign({}, (d.f104M || {})[per] || {});
  var prevPer = (function(){
    var p = String(per||'').split('-').map(Number);
    if(p.length < 2) return per;
    return p[1] === 1 ? (p[0]-1)+'-12' : p[0]+'-'+String(p[1]-1).padStart(2,'0');
  })();
  var P = H[prevPer] || {};
  var C = {};
  var en = function(f){ return String(f||'').startsWith(per); };
  var g = function(k){ return C[k] || 0; };
  // Solo respetar manual si el usuario lo digitó; casilleros de compras auto se recalculan
  var AUTO = {500:1,501:1,507:1,508:1,509:1,510:1,511:1,517:1,518:1,519:1,520:1,521:1,529:1,401:1,411:1,421:1,409:1,419:1,429:1};
  var S = function(k, v){
    var useMan = (M[k] != null && M[k] !== '' && !AUTO[k]);
    C[k] = r2(useMan ? +M[k] : v);
  };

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
  C['V0'] = r2(v0);
  S(409, g(401)+C['V0']); S(419, g(411)+C['V0']); S(429, g(421)+g(423)-g(424));
  S(431,0); S(441,0); S(443,0); S(453,0); S(434,0); S(444,0); S(454,0);
  S(482, g(429)); S(483, 0); S(486, 0); S(484, g(482)-g(486)); S(499, g(483)+g(484));
  S(111, nV); S(113, nA);

  var sc = sumComprasF104(per);
  S(500, sc.c15); S(510, sc.c15); S(520, sc.ci);
  S(501, sc.af15); S(511, sc.af15); S(521, sc.afi);
  S(502,0); S(512,0); S(522,0); S(526,0); S(527,0);
  S(503,0); S(513,0); S(523,0);
  S(504,0); S(514,0); S(524,0);
  S(505,0); S(515,0); S(525,0);
  S(506,0); S(516,0);
  S(507, r2(sc.c0 + sc.af0)); S(517, r2(sc.c0 + sc.af0));
  // 508 = RISE / Negocio Popular (desde compras, no valor manual desfasado)
  S(508, sc.rise); S(518, 0);
  S(509, r2(g(500)+g(501)+g(502)+g(503)+g(504)+g(505)+g(506)+g(507)+g(508)));
  S(519, r2(g(510)+g(511)+g(512)+g(513)+g(514)+g(515)+g(516)+g(517)+g(518)));
  S(529, r2(g(520)+g(521)+g(522)+g(523)+g(524)+g(525)+g(526)-g(527)));
  S(531,0); S(541,0); S(532,0); S(542,0); S(535,0); S(545,0); S(555,0);

  var fac = g(419) > 0 ? Math.min(1, g(411)/g(419)) : 1;
  C[563] = M[563] != null && M[563] !== '' ? +M[563] : Math.round(fac * 1e4) / 1e4;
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
  S(605, r2(P.c615||0)); S(606, r2(P.c617||0)); S(607, r2(P.c618||0)); S(608, r2(P.c619||0));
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
  S(615, r2(g(602) + rem[605])); S(617, r2(rem[606] + rem[609])); S(618, rem[607]); S(619, rem[608]);
  S(699, g(620)); S(801, 0); S(859, r2(g(699)+g(801))); S(898, 0); S(902, r2(g(859)-g(898)));
  C._M = M;
  C._meta = { nV:nV, nA:nA, nC:sc.nC, nAF:sc.nAF, nRise:sc.nRise, per:per, fac:C[563], rIva:rIva, rise:sc.rise };
  return C;
};
if(window.JAVTEFA) window.JAVTEFA.f104Calc = window.f104Calc;
if(typeof J !== 'undefined') J.f104Calc = window.f104Calc;

/** Limpiar override manual incorrecto de 508 al recalcular */
window.f104LimpiarManualCompras = function(per){
  if(!activeCli) return;
  var d = activeCli.contData;
  if(!d.f104M || !d.f104M[per]) return;
  [500,501,507,508,509,510,511,517,518,519,520,521,529].forEach(function(k){
    delete d.f104M[per][k];
  });
  if(typeof sv==='function') sv();
  if(typeof rF104Full==='function') rF104Full();
  toast('Casilleros de adquisiciones recalculados desde Compras');
};

/* ========== LOGIN ROBUSTO ========== */
function reloadUsersFromStorage(){
  try{
    var UK = (typeof window.UK!=='undefined'?window.UK:'jv5_users');
    var raw = localStorage.getItem(UK);
    if(raw){
      var arr = JSON.parse(raw);
      if(Array.isArray(arr) && typeof UserManager!=='undefined'){
        UserManager.users = arr;
      }
    }
  }catch(e){ console.warn('reload users', e); }
}

function findUserLoose(username){
  reloadUsersFromStorage();
  if(typeof UserManager==='undefined') return null;
  var u = String(username||'').trim().toLowerCase();
  return UserManager.users.find(function(x){
    return String(x.username||'').trim().toLowerCase() === u;
  }) || null;
}

window.doLogin = function(){
  var lu = document.getElementById('lu');
  var lp = document.getElementById('lp');
  var err = document.getElementById('lerr');
  var u = ((lu&&lu.value)||'').trim();
  var p = (lp&&lp.value)||'';
  if(err) err.textContent = '';
  if(!u || !p){ if(err) err.textContent = 'Ingrese usuario y contraseña'; return; }

  var user = findUserLoose(u);

  // Bypass demo admin solo si no hay usuario admin con otra clave
  if(!user && u.toLowerCase()==='admin' && p==='javtefa2026'){
    user = { username:'admin', password:'javtefa2026', fullName:'Administrador', role:'ADMIN', status:'active' };
  }

  if(!user){
    if(err) err.textContent = 'Usuario no encontrado';
    toast('Usuario no encontrado. Verifique el login creado en Perfil.', true);
    return;
  }
  if(String(user.password) !== String(p)){
    if(err) err.textContent = 'Contraseña incorrecta';
    toast('Contraseña incorrecta', true);
    return;
  }
  if(user.status && user.status !== 'active'){
    if(err) err.textContent = 'Usuario inactivo o bloqueado';
    toast('Usuario inactivo o bloqueado', true);
    return;
  }

  curUser = user.username;
  curRole = user.role || 'ADMIN';

  try{
    if(user.id && typeof UserManager!=='undefined'){
      user.lastLogin = new Date().toISOString();
      user.loginCount = (user.loginCount||0)+1;
      UserManager.save();
    }
  }catch(e){}

  try{
    sessionStorage.setItem('jv5_s','1');
    sessionStorage.setItem('jv5_u', curUser);
    sessionStorage.setItem('jv5_r', curRole);
  }catch(e){}

  document.getElementById('login').classList.add('hidden');
  var app = document.getElementById('app');
  app.classList.remove('hidden');
  app.classList.add('flex');

  var hu = document.getElementById('hdrUser');
  if(hu) hu.textContent = user.fullName || curUser;

  if(typeof ld==='function') ld();
  if((!db.clientes || !db.clientes.length) && curRole==='ADMIN' && typeof seed==='function'){
    try{ seed(); }catch(e){}
  } else if(typeof seedFirmaProv==='function'){
    try{ seedFirmaProv(); }catch(e){}
  }
  if(typeof initFirm==='function') initFirm();

  // CLIENT / OPERATOR → workspace del cliente
  if(curRole==='CLIENT' || curRole==='OPERATOR'){
    var cli = (db.clientes||[]).find(function(c){ return String(c.id)===String(user.clienteId); });
    if(!cli){
      toast('Usuario sin cliente vinculado. El administrador debe asignar un contribuyente.', true);
      if(err) err.textContent = 'Sin cliente vinculado';
      // igual dejar entrar al app para que admin pueda corregir si es error
    } else {
      activeCli = cli;
      if(typeof ensure==='function') ensure(activeCli);
      var nd = document.getElementById('navDespacho');
      var nc = document.getElementById('navCliente');
      if(nd){ nd.classList.add('hidden'); nd.classList.remove('flex'); }
      if(nc){ nc.classList.remove('hidden'); nc.classList.add('flex'); }
      var ws = document.getElementById('workspace');
      if(ws) ws.classList.remove('hidden');
      document.querySelectorAll('main > .sec').forEach(function(x){ x.classList.remove('on'); });
      var wn = document.getElementById('wsCliName'); if(wn) wn.textContent = activeCli.nombre;
      var wi = document.getElementById('wsCliId'); if(wi) wi.textContent = (activeCli.ident||'')+' · '+(activeCli.regimen||'');
      var hc = document.getElementById('hdrCli'); if(hc){ hc.classList.remove('hidden'); hc.textContent = activeCli.nombre; }
      if(typeof aplicarMenusPorRol==='function') aplicarMenusPorRol();
      if(typeof navCli==='function') navCli(null, 'cFact');
      toast('Bienvenido · '+(curRole==='CLIENT'?'Cliente':'Operador')+' · '+(activeCli.nombre||''));
      if(typeof bit==='function') bit('Login '+curRole, curUser+' → '+activeCli.ident);
      return;
    }
  }

  if(typeof aplicarMenusPorRol==='function') aplicarMenusPorRol();
  if(typeof bit==='function') bit('Login', curUser);
  toast('Bienvenido '+(user.fullName||curUser));
};

/** Asegurar que al guardar usuario la contraseña quede persistida */
var _svUsuario = window.svUsuario;
window.svUsuario = function(){
  if(typeof _svUsuario==='function'){
    try{ _svUsuario.apply(this, arguments); }catch(e){ console.warn(e); }
  }
  // Re-persistir lista
  try{
    if(typeof UserManager!=='undefined') UserManager.save();
    reloadUsersFromStorage();
  }catch(e){}
};

// Botón auxiliar en F104 para limpiar manuales de compras
setTimeout(function(){
  var tryBtn = function(){
    var box = document.getElementById('f104Full');
    if(!box || document.getElementById('btnF104SyncCompras')) return;
    var bar = box.querySelector('.flex.flex-wrap');
    if(!bar) return;
    var b = document.createElement('button');
    b.id = 'btnF104SyncCompras';
    b.className = 'btn btn-o btn-sm';
    b.innerHTML = '<i class="fas fa-link"></i> Sincronizar desde Compras';
    b.onclick = function(){
      var per = (document.getElementById('f104Per')||{}).value;
      if(!per){
        var n=new Date(); n.setMonth(n.getMonth()-1);
        per = n.toISOString().slice(0,7);
      }
      f104LimpiarManualCompras(per);
    };
    bar.appendChild(b);
  };
  var obs = new MutationObserver(tryBtn);
  obs.observe(document.body, {childList:true, subtree:true});
  tryBtn();
}, 1000);

console.log('JAVTEFA v6.49.9 OK — Redondeo F104/508 · Login usuarios');
})();
