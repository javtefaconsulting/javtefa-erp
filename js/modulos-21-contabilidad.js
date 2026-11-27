/* js/modulos-21-contabilidad.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 19407-19728 ==== */
/* ===== JAVTEFA v7.01 · Trazabilidad contable compras → Mayor · Cruce clientes ventas ===== */
(function(){
'use strict';

function r2(x){
  var n = Number(x);
  if(!isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clOf(g){
  if(typeof clasifDe === 'function') return clasifDe(g);
  if(g.gastoPersonal || g.clasificacion === 'PERSONAL') return 'PERSONAL';
  if(g.clasificacion === 'REVISAR') return 'REVISAR';
  return 'NEGOCIO';
}

function ctaGastoSafe(g){
  var tg = String((g && g.tipoGasto) || '');
  if(typeof ctaGasto === 'function'){
    try{
      var c = ctaGasto(tg);
      if(c) return c;
    }catch(e){}
  }
  if(/activo\s*fijo|ppe|propiedad|planta|equipo/i.test(tg)) return 'Propiedad Planta y Equipo';
  if(/inventario|mercader/i.test(tg)) return 'Inventario';
  if(/administrativo/i.test(tg)) return 'Gasto Administrativo';
  if(/ventas/i.test(tg) && !/costo/i.test(tg)) return 'Gasto de Ventas';
  if(/financiero/i.test(tg)) return 'Gasto Financiero';
  if(/corriente/i.test(tg)) return 'Gasto Corriente';
  if(/costo/i.test(tg)) return 'Costo de Ventas';
  return 'Gasto Operativo';
}

function montosCompra(g){
  var base = r2(g.base);
  var base0 = r2(g.base0);
  var iva = r2(g.iva);
  var total = r2(g.total);
  // Luz / 0%: solo total
  if(iva === 0 && total > 0 && base === 0 && base0 === 0){
    base0 = total;
  }
  if(iva === 0 && total > 0 && r2(base + base0) === 0){
    base0 = total;
  }
  if(total === 0) total = r2(base + base0 + iva);
  // Si hay IVA y base 0, reconstruir base desde total-iva (no al revés con /0.15 si total existe)
  if(iva > 0 && base === 0 && total > iva){
    base = r2(total - iva - base0);
  }
  var debeGasto = r2(base + base0);
  if(debeGasto === 0 && total > 0) debeGasto = r2(total - iva);
  return { base: base, base0: base0, iva: iva, total: total, debeGasto: debeGasto };
}

/** Contabiliza una compra de negocio con montos correctos */
window.contabilizarCompra = function(g){
  if(!activeCli || !g) return null;
  if(clOf(g) !== 'NEGOCIO') return null;

  var m = montosCompra(g);
  // Persistir desglose normalizado
  g.base = m.base;
  g.base0 = m.base0;
  g.iva = m.iva;
  g.total = m.total;

  var ref = 'compra-' + g.id;
  // Quitar asiento previo (por id o ref)
  var d = activeCli.contData;
  d.asientos = (d.asientos || []).filter(function(a){
    return a.id !== g.asientoId && a.ref !== ref;
  });
  g.asientoId = null;

  if(m.total <= 0 && m.debeGasto <= 0) return null;

  var cuenta = ctaGastoSafe(g);
  var hab = g.pago === 'Crédito' ? 'Cuentas por Pagar' : (g.pago === 'Efectivo' ? 'Caja' : 'Bancos');
  var retI = r2(g.retIva);
  var retR = r2(g.retRenta);
  var neto = r2(m.total - retI - retR);
  if(neto < 0) neto = m.total;

  var L = [{ cuenta: cuenta, debe: m.debeGasto, haber: 0 }];
  if(m.iva > 0) L.push({ cuenta: 'IVA Compras (Crédito Tributario)', debe: m.iva, haber: 0 });
  if(retI > 0) L.push({ cuenta: 'Retención IVA por Pagar', debe: 0, haber: retI });
  if(retR > 0) L.push({ cuenta: 'Retención Renta por Pagar', debe: 0, haber: retR });
  L.push({ cuenta: hab, debe: 0, haber: neto });

  // Cuadre de centavos
  var td = 0, th = 0;
  L.forEach(function(l){ td = r2(td + (+l.debe||0)); th = r2(th + (+l.haber||0)); });
  if(td !== th){
    L[L.length - 1].haber = r2((+L[L.length - 1].haber || 0) + (td - th));
  }

  if(typeof postAsiento === 'function'){
    g.asientoId = postAsiento(g.fecha, 'Compra ' + (g.num || '') + ' · ' + (g.prov || ''), L, ref);
  }
  return g.asientoId;
};

/**
 * Repara TODOS los asientos operativos faltantes o rotos.
 * - Compras NEGOCIO sin asiento o con debe=0 → recrear
 * - Ventas sin asiento → recrear
 */
window.repararAsientosOperativos = function(){
  if(!activeCli) return 0;
  try{ if(typeof ensure === 'function') ensure(activeCli); }catch(e){}
  try{ if(typeof ensureCatalogoCompleto === 'function') ensureCatalogoCompleto(); }catch(e){}

  var d = activeCli.contData;
  d.asientos = d.asientos || [];
  var n = 0;

  // Índice de refs existentes
  var byRef = {};
  d.asientos.forEach(function(a){ if(a.ref) byRef[a.ref] = a; });

  // --- COMPRAS ---
  (d.compras || []).forEach(function(g){
    if(clOf(g) !== 'NEGOCIO') return;
    var ref = 'compra-' + g.id;
    var m = montosCompra(g);
    if(m.total <= 0 && m.debeGasto <= 0) return;

    var exist = byRef[ref] || (g.asientoId ? d.asientos.find(function(a){ return a.id === g.asientoId; }) : null);
    var broken = false;
    if(exist){
      var sumDebe = 0;
      (exist.detalle || []).forEach(function(l){ sumDebe += +l.debe || 0; });
      if(sumDebe < 0.01 && m.total > 0) broken = true;
    }
    if(!exist || broken){
      try{
        contabilizarCompra(g);
        n++;
        byRef[ref] = d.asientos.find(function(a){ return a.ref === ref; });
      }catch(e){ console.warn('compra asiento', e); }
    } else if(!g.asientoId && exist){
      g.asientoId = exist.id;
    }
  });

  // --- VENTAS (si no tienen asiento) ---
  (d.ventas || []).forEach(function(v){
    if(v.estado === 'ANULADA') return;
    var ref = 'venta-' + v.id;
    if(byRef[ref]) {
      if(!v.asientoId) v.asientoId = byRef[ref].id;
      return;
    }
    var tot = r2(v.total);
    var base = r2((+v.base || 0) + (+v.base0 || 0));
    var iva = r2(v.iva);
    if(tot <= 0 && base <= 0) return;
    if(tot <= 0) tot = r2(base + iva);
    var cta = 'Cuentas por Cobrar';
    var pago = String(v.pago || '').toLowerCase();
    if(/efectivo|cash/.test(pago)) cta = 'Caja';
    else if(/banco|transf|tarjeta/.test(pago)) cta = 'Bancos';
    var L = [
      { cuenta: cta, debe: tot, haber: 0 },
      { cuenta: 'Ventas', debe: 0, haber: base || r2(tot - iva) }
    ];
    if(iva > 0) L.push({ cuenta: 'IVA por Pagar', debe: 0, haber: iva });
    try{
      if(typeof postAsiento === 'function'){
        v.asientoId = postAsiento(v.fecha, 'Venta ' + (v.num || '') + ' - ' + (v.cliente || ''), L, ref);
        n++;
      }
    }catch(e){ console.warn('venta asiento', e); }
  });

  if(n){
    try{ if(typeof sv === 'function') sv(); }catch(e){}
    try{ if(typeof bit === 'function') bit('Reparó asientos', n + ' generados'); }catch(e){}
  }
  return n;
};

window.refrescarContabilidad = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  try{ if(typeof ensureCatalogoCompleto === 'function') ensureCatalogoCompleto(); }catch(e){}
  var n = repararAsientosOperativos();
  try{ if(typeof fillMayor === 'function') fillMayor(); }catch(e){}
  try{ if(typeof rDiario === 'function') rDiario(); }catch(e){}
  try{ if(typeof rMayor === 'function') rMayor(); }catch(e){}
  try{ if(typeof rPlan === 'function') rPlan(); }catch(e){}
  try{ if(typeof rBG === 'function') rBG(); }catch(e){}
  var nc = (activeCli.contData.compras || []).filter(function(g){ return clOf(g) === 'NEGOCIO'; }).length;
  var na = (activeCli.contData.asientos || []).filter(function(a){ return String(a.ref || '').indexOf('compra-') === 0; }).length;
  toast('Contabilidad sincronizada · ' + n + ' asientos nuevos/reparados · compras negocio ' + nc + ' · asientos compra ' + na);
};

/* ========== CRUCE CLIENTES (ventas) ========== */
window.asegurarClienteFact = function(ident, nombre, extra){
  if(!activeCli) return;
  ident = String(ident || '').replace(/\D/g, '');
  if(!ident || ident === '9999999999999') return;
  var L = activeCli.contData.clientesFact = activeCli.contData.clientesFact || [];
  var c = L.find(function(x){ return String(x.ident || '').replace(/\D/g, '') === ident; });
  var nom = String(nombre || '').trim();
  // No usar solo el número como nombre
  if(nom && nom.replace(/\D/g, '') === ident) nom = '';
  if(c){
    if(nom && (!c.nombre || c.nombre.replace(/\D/g, '') === ident)) c.nombre = nom;
    if(extra){
      if(extra.dir && !c.dir) c.dir = extra.dir;
      if(extra.email && !c.email) c.email = extra.email;
      if(extra.tel && !c.tel) c.tel = extra.tel;
      if(extra.tipoId && !c.tipoId) c.tipoId = extra.tipoId;
    }
  } else {
    L.push({
      ident: ident,
      tipoId: (extra && extra.tipoId) || (ident.length === 13 ? 'RUC' : 'CEDULA'),
      nombre: nom || ('Cliente ' + ident),
      dir: (extra && extra.dir) || '',
      email: (extra && extra.email) || '',
      tel: (extra && extra.tel) || ''
    });
  }
};

window.nombreClienteFact = function(ident){
  if(!activeCli || !ident) return '';
  var id = String(ident).replace(/\D/g, '');
  var c = (activeCli.contData.clientesFact || []).find(function(x){
    return String(x.ident || '').replace(/\D/g, '') === id;
  });
  if(c && c.nombre && c.nombre.replace(/\D/g, '') !== id) return c.nombre;
  return '';
};

/** Tras importar ventas, cruzar cliente */
var _impVentaHooks = window.registrarVentaImportada || window.importarTxtVentas;
// Hook en rVentas: mostrar nombre cruzado
var _rVentas = window.rVentas;
window.rVentas = function(){
  try{
    (activeCli && activeCli.contData && activeCli.contData.ventas || []).forEach(function(v){
      var id = String(v.ident || '').replace(/\D/g, '');
      if(!id) return;
      asegurarClienteFact(id, v.cliente, {});
      var nom = nombreClienteFact(id);
      if(nom && (!v.cliente || String(v.cliente).replace(/\D/g, '') === id)){
        v.cliente = nom;
      }
    });
  }catch(e){}
  if(typeof _rVentas === 'function') return _rVentas.apply(this, arguments);
};

/** Al abrir Libro Diario / Mayor, auto-sincronizar */
var _navCli = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navCli === 'function' ? _navCli.apply(this, arguments) : undefined;
  if(s === 'cDiario' || s === 'cMayor' || s === 'cBG' || s === 'cER'){
    setTimeout(function(){
      try{
        var n = repararAsientosOperativos();
        if(s === 'cDiario' && typeof rDiario === 'function') rDiario();
        if(s === 'cMayor'){
          if(typeof fillMayor === 'function') fillMayor();
          if(typeof rMayor === 'function') rMayor();
        }
        if(s === 'cBG' && typeof rBG === 'function') rBG();
        if(s === 'cER' && typeof rER === 'function') rER();
        if(n > 0) toast('Se generaron ' + n + ' asientos faltantes desde compras/ventas');
      }catch(err){ console.warn(err); }
    }, 60);
  }
  if(s === 'cFact'){
    setTimeout(function(){ try{ if(typeof rVentas === 'function') rVentas(); }catch(e){} }, 40);
  }
  if(s === 'cComp'){
    setTimeout(function(){
      try{
        // Asegurar asientos de compras al ver el módulo
        repararAsientosOperativos();
      }catch(e){}
    }, 40);
  }
  return r;
};

// Botón extra en diario si falta
setTimeout(function(){
  try{
    var obs = new MutationObserver(function(){
      var p = document.querySelector('#sec-cDiario .panel');
      if(p && !document.getElementById('btnSyncConta2')){
        var b = document.createElement('button');
        b.id = 'btnSyncConta2';
        b.className = 'btn btn-g btn-sm mt-2 ml-2';
        b.innerHTML = '<i class="fas fa-link"></i> Regenerar asientos desde compras/ventas';
        b.onclick = function(){ refrescarContabilidad(); };
        p.appendChild(b);
      }
      var pm = document.querySelector('#sec-cMayor .panel');
      if(pm && !document.getElementById('btnSyncMayor')){
        var b2 = document.createElement('button');
        b2.id = 'btnSyncMayor';
        b2.className = 'btn btn-g btn-sm mt-2';
        b2.innerHTML = '<i class="fas fa-link"></i> Sincronizar compras → Mayor';
        b2.onclick = function(){ refrescarContabilidad(); };
        pm.appendChild(b2);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }catch(e){}
}, 800);

console.log('JAVTEFA v7.01 OK — asientos compras→Mayor · cruce clientes ventas');
})();
