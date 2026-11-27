/* js/modulos-06-contabilidad.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 15318-15808 ==== */
/* ===== V6.48 · FIX DEFINITIVO Situación Inicial + Cruce compras Activo Fijo/Inventario ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x || 0).toFixed(2); };

/* ========== CTA GASTO (fuente única de verdad) ========== */
window.ctaGasto = function(t){
  var tl = String(t || '').toLowerCase();
  if(/activo\s*fijo|ppe|propiedad|planta|equipo|mueble|veh[ií]culo|maquin/.test(tl))
    return 'Propiedad Planta y Equipo';
  if(/inventario|mercader|stock|activo\s*\/\s*inventario/.test(tl))
    return 'Inventario';
  if(tl.indexOf('administrativo') >= 0) return 'Gasto Administrativo';
  if(tl.indexOf('ventas') >= 0 && tl.indexOf('costo') < 0) return 'Gasto de Ventas';
  if(tl.indexOf('financiero') >= 0) return 'Gasto Financiero';
  if(tl.indexOf('corriente') >= 0) return 'Gasto Corriente';
  if(tl.indexOf('costo') >= 0) return 'Costo de Ventas';
  if(tl.indexOf('sueldo') >= 0) return 'Gasto Sueldos';
  if(tl.indexOf('deprec') >= 0) return 'Depreciación';
  if(tl.indexOf('activo') >= 0) return 'Propiedad Planta y Equipo';
  return 'Gasto Operativo';
};

function ensureCuentasAF(){
  if(!activeCli) return;
  if(typeof ensure === 'function') ensure(activeCli);
  if(typeof ensureCatalogoCompleto === 'function') try{ ensureCatalogoCompleto(); }catch(e){}
  var cat = activeCli.contData.catalogo = activeCli.contData.catalogo || [];
  [
    {cod:'1.1.04', nom:'Inventario', tipo:'Activo'},
    {cod:'1.2.01', nom:'Propiedad Planta y Equipo', tipo:'Activo'},
    {cod:'1.2.02', nom:'Depreciación Acumulada PPE', tipo:'Activo'},
    {cod:'3.1.01', nom:'Capital Social', tipo:'Patrimonio'},
    {cod:'1.1.01', nom:'Caja', tipo:'Activo'},
    {cod:'1.1.02', nom:'Bancos', tipo:'Activo'},
    {cod:'1.1.03', nom:'Cuentas por Cobrar', tipo:'Activo'},
    {cod:'2.1.01', nom:'Cuentas por Pagar', tipo:'Pasivo'}
  ].forEach(function(n){
    if(!cat.some(function(c){ return c.nom === n.nom; })) cat.push(Object.assign({}, n));
  });
}

/* ========== CONTABILIZAR COMPRA (actualiza asiento existente) ========== */
window.contabilizarCompra = function(g){
  if(!g || !activeCli) return null;
  ensureCuentasAF();
  var cta = ctaGasto(g.tipoGasto);
  var hab = (g.pago === 'Crédito') ? 'Cuentas por Pagar' : (g.pago === 'Efectivo' ? 'Caja' : 'Bancos');
  var base = _r((+g.base || 0) + (+g.base0 || 0));
  var iva = _r(+g.iva || 0);
  var total = _r(+g.total || (base + iva));
  var retI = _r(+g.retIva || 0);
  var retR = _r(+g.retRenta || 0);
  var neto = _r(total - retI - retR);
  var L = [{ cuenta: cta, debe: base, haber: 0 }];
  if(iva > 0) L.push({ cuenta: 'IVA Compras (Crédito Tributario)', debe: iva, haber: 0 });
  if(retI > 0) L.push({ cuenta: 'Retención IVA por Pagar', debe: 0, haber: retI });
  if(retR > 0) L.push({ cuenta: 'Retención Renta por Pagar', debe: 0, haber: retR });
  L.push({ cuenta: hab, debe: 0, haber: neto > 0 ? neto : total });

  var ref = 'compra-' + g.id;
  // Eliminar asiento anterior por id o por ref
  activeCli.contData.asientos = (activeCli.contData.asientos || []).filter(function(a){
    return a.id !== g.asientoId && a.ref !== ref;
  });
  g.asientoId = null;
  if(typeof postAsiento === 'function'){
    g.asientoId = postAsiento(g.fecha, 'Compra ' + (g.num || '') + ' · ' + (g.prov || '') + ' [' + cta + ']', L, ref);
  }
  g.cuentaContable = cta;
  return g.asientoId;
};

window.quitarAsientoCompra = function(g){
  if(!g || !activeCli) return;
  var ref = 'compra-' + g.id;
  activeCli.contData.asientos = (activeCli.contData.asientos || []).filter(function(a){
    return a.id !== g.asientoId && a.ref !== ref;
  });
  g.asientoId = null;
};

/* ========== SET TIPO GASTO → recontabiliza SIEMPRE ========== */
window.setTipoGastoCompra = function(id, v){
  if(!activeCli) return;
  var g = (activeCli.contData.compras || []).find(function(x){ return x.id == id || String(x.id) === String(id); });
  if(!g) return;
  // Migrar etiqueta antigua
  if(/activo\s*\/\s*inventario/i.test(v || '')) v = 'Inventario';
  g.tipoGasto = v || 'Gasto Operativo';
  if((v || '').indexOf('Personal') >= 0){
    g.clasificacion = 'PERSONAL';
    g.gastoPersonal = true;
    quitarAsientoCompra(g);
  } else {
    if(g.clasificacion === 'PERSONAL' || g.gastoPersonal){
      g.clasificacion = 'NEGOCIO';
      g.gastoPersonal = false;
      g.catPersonal = null;
    }
    if((g.clasificacion || 'NEGOCIO') === 'NEGOCIO'){
      g.clasificacion = 'NEGOCIO';
      contabilizarCompra(g);
    }
  }
  if(typeof bit === 'function') bit('Tipo gasto', (g.num || '') + ' → ' + v + ' → ' + ctaGasto(v));
  if(typeof sv === 'function') sv();
  if(typeof rCompras === 'function') rCompras();
  try{
    if(typeof rBG === 'function') rBG();
    if(typeof rDiario === 'function') rDiario();
    if(typeof rMayor === 'function') rMayor();
  }catch(e){}
  toast('✓ Contabilizado en: ' + ctaGasto(v));
};

/* ========== REPARAR ASIENTOS: usa ctaGasto y ACTUALIZA cuentas erróneas ========== */
var _repararOrig = window.repararAsientosOperativos || (typeof repararAsientosOperativos === 'function' ? repararAsientosOperativos : null);
window.repararAsientosOperativos = function(){
  if(!activeCli) return 0;
  ensureCuentasAF();
  var d = activeCli.contData;
  if(!d.asientos) d.asientos = [];
  var n = 0;

  // Ventas (delegar parcialmente a original o recrear faltantes)
  var refs = {};
  d.asientos.forEach(function(a){ if(a.ref) refs[a.ref] = a; });

  (d.ventas || []).forEach(function(v){
    if(v.estado === 'ANULADA' || v.esNotaCredito || v.codDoc === '04') return;
    var ref = 'venta-' + v.id;
    if(refs[ref]) return;
    var total = +v.total || 0, base = +(v.base || 0) + +(v.base0 || 0), iva = +v.iva || 0;
    if(total <= 0 && base <= 0) return;
    var cta = 'Caja';
    var p = (v.pago || '').toUpperCase();
    if(p.indexOf('CRÉDITO') >= 0 || p.indexOf('CREDITO') >= 0) cta = 'Cuentas por Cobrar';
    else if(p.indexOf('TRANSF') >= 0 || p.indexOf('TARJETA') >= 0 || p.indexOf('BANCO') >= 0) cta = 'Bancos';
    if(typeof postAsiento === 'function'){
      postAsiento(v.fecha, 'Venta ' + (v.num || '') + ' - ' + (v.cliente || ''), [
        { cuenta: cta, debe: Math.abs(total), haber: 0 },
        { cuenta: 'Ventas', debe: 0, haber: Math.abs(base) || Math.abs(total - iva) }
      ].concat(iva ? [{ cuenta: 'IVA por Pagar', debe: 0, haber: Math.abs(iva) }] : []), ref);
      n++;
    }
  });

  // Compras: crear faltantes O corregir cuenta si tipo cambió
  (d.compras || []).forEach(function(g){
    var cl = typeof clasifDe === 'function' ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
    if(cl === 'PERSONAL' || cl === 'REVISAR'){
      // no debe tener asiento de negocio
      if(g.asientoId || refs['compra-' + g.id]){
        quitarAsientoCompra(g);
        n++;
      }
      return;
    }
    var ref = 'compra-' + g.id;
    var ctaCorrecta = ctaGasto(g.tipoGasto);
    var asiento = refs[ref] || (g.asientoId && d.asientos.find(function(a){ return a.id === g.asientoId; }));
    if(asiento){
      // Verificar si la cuenta de debe principal es correcta
      var lineas = asiento.detalle || [];
      var ctaActual = '';
      for(var i = 0; i < lineas.length; i++){
        if(+lineas[i].debe > 0 && lineas[i].cuenta !== 'IVA Compras (Crédito Tributario)'){
          ctaActual = lineas[i].cuenta;
          break;
        }
      }
      if(ctaActual && ctaActual !== ctaCorrecta){
        // Recontabilizar con cuenta correcta
        contabilizarCompra(g);
        n++;
      } else {
        g.asientoId = asiento.id;
        g.cuentaContable = ctaCorrecta;
      }
    } else {
      // Crear
      contabilizarCompra(g);
      n++;
    }
  });

  if(n && typeof sv === 'function') sv();
  if(n && typeof bit === 'function') bit('Reparó asientos', n + ' actualizados');
  return n;
};

/* También alias global */
if(typeof repararAsientosOperativos !== 'undefined'){
  // keep window version as primary
}

window.repararCruceComprasActivo = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  ensureCuentasAF();
  var n = 0;
  (activeCli.contData.compras || []).forEach(function(g){
    var cl = typeof clasifDe === 'function' ? clasifDe(g) : g.clasificacion;
    if(cl !== 'NEGOCIO') return;
    var tg = g.tipoGasto || '';
    if(/activo\s*\/\s*inventario/i.test(tg)){ g.tipoGasto = 'Inventario'; tg = 'Inventario'; }
    try{ contabilizarCompra(g); n++; }catch(e){ console.warn(e); }
  });
  if(typeof sv === 'function') sv();
  toast(n ? ('✓ ' + n + ' compras recontabilizadas → Balance actualizado') : 'Sin compras de negocio');
  try{ if(typeof rBG === 'function') rBG(); if(typeof rCompras === 'function') rCompras(); if(typeof rDiario === 'function') rDiario(); }catch(e){}
};

/* ========== SITUACIÓN INICIAL — editable y funcional ========== */
window.rSituacionInicial = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  ensureCuentasAF();
  var d = activeCli.contData;
  d.situacionInicial = d.situacionInicial || { fecha: '', ejercicio: String(new Date().getFullYear()), saldos: {}, historial: [] };
  var si = d.situacionInicial;
  if(!si.saldos) si.saldos = {};
  var cat = d.catalogo || [];

  var fechaEl = $('siFecha');
  if(fechaEl){
    fechaEl.removeAttribute('readonly');
    fechaEl.disabled = false;
    if(!fechaEl.value) fechaEl.value = si.fecha || (new Date().getFullYear() + '-01-01');
  }
  var ejEl = $('siEjercicio');
  if(ejEl){
    ejEl.removeAttribute('readonly');
    ejEl.disabled = false;
    if(!ejEl.value) ejEl.value = si.ejercicio || String(new Date().getFullYear());
  }

  function renderGrupo(tipo, containerId, totId){
    var box = $(containerId);
    if(!box) return 0;
    var cuentas = cat.filter(function(c){ return c.tipo === tipo; });
    var tot = 0;
    if(!cuentas.length){
      box.innerHTML = '<p class="text-xs text-amber-700 p-2">No hay cuentas de tipo <b>' + tipo + '</b>. Vaya a Catálogo de Cuentas y agregue algunas.</p>';
      return 0;
    }
    box.innerHTML = cuentas.map(function(c, idx){
      var val = +(si.saldos[c.nom] || 0);
      tot += val;
      var idInp = 'siInp_' + tipo + '_' + idx;
      return '<div class="flex items-center gap-2 mb-2">' +
        '<div class="flex-1 min-w-0"><div class="text-[10px] text-slate-400 font-mono">' + c.cod + '</div>' +
        '<div class="text-xs text-navy-900 truncate" title="' + c.nom + '">' + c.nom + '</div></div>' +
        '<input type="number" id="' + idInp + '" step="0.01" min="0" inputmode="decimal" ' +
        'class="inp text-sm text-right si-saldo" style="width:120px;min-width:120px" ' +
        'data-cta="' + String(c.nom).replace(/"/g, '&quot;') + '" data-tipo="' + tipo + '" ' +
        'value="' + (val > 0 ? val : '') + '" placeholder="0.00">' +
        '</div>';
    }).join('');
    // Bind events (más fiable que oninput inline)
    box.querySelectorAll('.si-saldo').forEach(function(inp){
      inp.addEventListener('input', window.recalcSitIni);
      inp.addEventListener('change', window.recalcSitIni);
      // Permitir edición inmediata
      inp.readOnly = false;
      inp.disabled = false;
    });
    var tEl = $(totId);
    if(tEl) tEl.textContent = fm(tot);
    return tot;
  }

  var ta = renderGrupo('Activo', 'siActivos', 'siTotAct');
  var tp = renderGrupo('Pasivo', 'siPasivos', 'siTotPas');
  var tpat = renderGrupo('Patrimonio', 'siPatrimonio', 'siTotPat');
  updateCuadre(ta, tp, tpat);
  renderEvolucion(si, cat);
  renderHistorial(si);

  // Botón reparar cruce visible
  var sec = $('sec-cSitIni');
  if(sec && !document.getElementById('btnRepararCruceSI')){
    var bar = document.createElement('div');
    bar.className = 'panel mt-2';
    bar.innerHTML = '<button type="button" id="btnRepararCruceSI" class="btn btn-o btn-sm" onclick="repararCruceComprasActivo()">' +
      '<i class="fas fa-link"></i> Recontabilizar compras (Activo Fijo / Inventario → Balance)</button>' +
      '<p class="text-[10px] text-slate-500 mt-1">Si cambió el tipo de una compra a Activo Fijo o Inventario, pulse aquí para actualizar el Balance.</p>';
    sec.appendChild(bar);
  }
};

function updateCuadre(ta, tp, tpat){
  var cuadre = $('siCuadre');
  if(!cuadre) return;
  var ok = Math.abs(ta - (tp + tpat)) < 0.02;
  cuadre.innerHTML = ok
    ? '<span class="text-emerald-700 font-semibold"><i class="fas fa-check-circle"></i> Cuadra: Activo ' + fm(ta) + ' = Pasivo+Patrimonio ' + fm(tp + tpat) + '</span>'
    : '<span class="text-red-600 font-semibold"><i class="fas fa-exclamation-triangle"></i> No cuadra · Diferencia ' + fm(ta - tp - tpat) +
      ' (Activo ' + fm(ta) + ' vs ' + fm(tp + tpat) + ')</span>';
}

window.recalcSitIni = function(){
  var ta = 0, tp = 0, tpat = 0;
  document.querySelectorAll('#sec-cSitIni .si-saldo').forEach(function(inp){
    var v = parseFloat(inp.value);
    if(isNaN(v)) v = 0;
    var t = inp.getAttribute('data-tipo');
    if(t === 'Activo') ta += v;
    else if(t === 'Pasivo') tp += v;
    else tpat += v;
  });
  if($('siTotAct')) $('siTotAct').textContent = fm(ta);
  if($('siTotPas')) $('siTotPas').textContent = fm(tp);
  if($('siTotPat')) $('siTotPat').textContent = fm(tpat);
  updateCuadre(ta, tp, tpat);
};

function renderEvolucion(si, cat){
  var evo = $('siEvolucion');
  if(!evo) return;
  evo.innerHTML = cat.filter(function(c){
    return c.tipo === 'Activo' || c.tipo === 'Pasivo' || c.tipo === 'Patrimonio';
  }).map(function(c){
    var ini = +(si.saldos[c.nom] || 0);
    var act = 0;
    try{
      if(typeof saldoCta === 'function'){
        var raw = saldoCta(c.nom);
        act = c.tipo === 'Activo' ? raw : Math.abs(raw);
      }
    }catch(e){}
    var dif = act - ini;
    var pct = ini ? ((dif / Math.abs(ini)) * 100).toFixed(1) + '%' : (act ? 'n/a' : '—');
    return '<tr><td class="text-xs">' + c.nom + '</td>' +
      '<td class="text-right">' + fm(ini) + '</td>' +
      '<td class="text-right">' + fm(act) + '</td>' +
      '<td class="text-right ' + (dif > 0.005 ? 'text-emerald-600' : (dif < -0.005 ? 'text-red-600' : '')) + '">' + fm(dif) + '</td>' +
      '<td class="text-right text-xs">' + pct + '</td></tr>';
  }).join('') || '<tr><td colspan="5" class="text-slate-400 text-sm">Guarde la apertura para ver la evolución</td></tr>';
}

function renderHistorial(si){
  var hist = $('siHistorial');
  if(!hist) return;
  var h = si.historial || [];
  hist.innerHTML = h.slice().reverse().map(function(x, i){
    return '<tr><td>' + x.fecha + '</td><td>' + x.ejercicio + '</td>' +
      '<td class="text-right">' + fm(x.totAct) + '</td>' +
      '<td class="text-right">' + fm(x.totPas) + '</td>' +
      '<td class="text-right">' + fm(x.totPat) + '</td>' +
      '<td><button type="button" class="btn btn-o btn-sm" onclick="cargarSitIniHist(' + i + ')">Cargar</button></td></tr>';
  }).join('') || '<tr><td colspan="6" class="text-slate-400 text-sm">Aún no hay aperturas guardadas</td></tr>';
}

window.svSituacionInicial = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  ensureCuentasAF();
  var d = activeCli.contData;
  var si = d.situacionInicial = d.situacionInicial || { saldos: {}, historial: [] };
  var fecha = ($('siFecha') && $('siFecha').value) || (new Date().getFullYear() + '-01-01');
  var ejercicio = ($('siEjercicio') && $('siEjercicio').value) || String(new Date().getFullYear());
  var saldos = {};
  var ta = 0, tp = 0, tpat = 0;
  var lineasDebe = [], lineasHaber = [];

  document.querySelectorAll('#sec-cSitIni .si-saldo').forEach(function(inp){
    var cta = inp.getAttribute('data-cta');
    var tipo = inp.getAttribute('data-tipo');
    var v = _r(parseFloat(inp.value) || 0);
    saldos[cta] = v;
    if(v <= 0) return;
    if(tipo === 'Activo'){
      ta += v;
      lineasDebe.push({ cuenta: cta, debe: v, haber: 0 });
    } else if(tipo === 'Pasivo'){
      tp += v;
      lineasHaber.push({ cuenta: cta, debe: 0, haber: v });
    } else {
      tpat += v;
      lineasHaber.push({ cuenta: cta, debe: 0, haber: v });
    }
  });

  if(ta === 0 && tp === 0 && tpat === 0){
    toast('Ingrese al menos un saldo mayor a cero', true);
    return;
  }
  if(Math.abs(ta - (tp + tpat)) >= 0.02){
    if(!confirm('El balance no cuadra.\nActivo: ' + ta.toFixed(2) + '\nPasivo+Patrimonio: ' + (tp + tpat).toFixed(2) +
      '\nDiferencia: ' + (ta - tp - tpat).toFixed(2) + '\n\n¿Guardar de todos modos?')) return;
  }

  si.fecha = fecha;
  si.ejercicio = ejercicio;
  si.saldos = saldos;

  // Quitar asientos de apertura previos del ejercicio
  d.asientos = (d.asientos || []).filter(function(a){
    if(si.asientoId && a.id === si.asientoId) return false;
    if(a.ref && String(a.ref).indexOf('apertura-') === 0) return false;
    if(a.glosa && /ASIENTO DE APERTURA/i.test(a.glosa)) return false;
    return true;
  });

  var lineas = lineasDebe.concat(lineasHaber);
  if(lineas.length && typeof postAsiento === 'function'){
    si.asientoId = postAsiento(fecha, 'ASIENTO DE APERTURA · Situación inicial ' + ejercicio, lineas, 'apertura-' + ejercicio);
  }

  si.historial = si.historial || [];
  si.historial.push({
    fecha: fecha, ejercicio: ejercicio,
    totAct: ta, totPas: tp, totPat: tpat,
    saldos: Object.assign({}, saldos)
  });

  if(typeof sv === 'function') sv();
  if(typeof bit === 'function') bit('Situación inicial', ejercicio + ' Act=' + ta);
  toast('✓ Apertura guardada · visible en Balance y Diario');
  rSituacionInicial();
  try{
    if(typeof rBG === 'function') rBG();
    if(typeof rDiario === 'function') rDiario();
    if(typeof rMayor === 'function') rMayor();
  }catch(e){}
};

window.cargarPlantillaSitIni = function(){
  document.querySelectorAll('#sec-cSitIni .si-saldo').forEach(function(inp){
    var cta = (inp.getAttribute('data-cta') || '').toLowerCase();
    if(cta.indexOf('caja') >= 0) inp.value = '500';
    else if(cta.indexOf('banco') >= 0) inp.value = '2500';
    else if(cta.indexOf('inventario') >= 0) inp.value = '1500';
    else if(cta.indexOf('capital') >= 0) inp.value = '4500';
    else inp.value = '';
  });
  recalcSitIni();
  toast('Plantilla de ejemplo cargada — ajuste a sus valores reales y pulse Guardar');
};

window.cargarSitIniHist = function(idxRev){
  if(!activeCli || !activeCli.contData.situacionInicial) return;
  var h = activeCli.contData.situacionInicial.historial || [];
  var x = h[h.length - 1 - idxRev];
  if(!x) return;
  activeCli.contData.situacionInicial.saldos = Object.assign({}, x.saldos || {});
  activeCli.contData.situacionInicial.fecha = x.fecha;
  activeCli.contData.situacionInicial.ejercicio = x.ejercicio;
  if($('siFecha')) $('siFecha').value = x.fecha || '';
  if($('siEjercicio')) $('siEjercicio').value = x.ejercicio || '';
  rSituacionInicial();
  toast('Cargada apertura ' + x.ejercicio + ' — pulse Guardar para reaplicar el asiento');
};

/* ========== NAV HOOK ========== */
var _nav48 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav48 === 'function' ? _nav48.apply(this, arguments) : undefined;
  if(s === 'cSitIni'){
    setTimeout(function(){
      try{ rSituacionInicial(); }catch(err){ console.error('rSituacionInicial', err); toast('Error al cargar Situación Inicial', true); }
    }, 30);
  }
  if(s === 'cBG' || s === 'cDiario' || s === 'cMayor'){
    setTimeout(function(){
      try{ window.repararAsientosOperativos(); }catch(err){}
      if(s === 'cBG' && typeof rBG === 'function') try{ rBG(); }catch(e){}
    }, 40);
  }
  if(s === 'cComp'){
    setTimeout(function(){
      var sel = document.getElementById('gTipoGasto');
      if(sel){
        var need = ['Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero','Gasto Corriente','Costo de Ventas','Activo Fijo','Inventario','Gasto Personal SRI'];
        var hasAF = !!sel.querySelector('option[value="Activo Fijo"]');
        if(!hasAF){
          sel.innerHTML = need.map(function(t){
            return '<option value="' + t + '">' + t + (t === 'Activo Fijo' ? ' (PPE)' : (t === 'Inventario' ? ' / Mercadería' : '')) + '</option>';
          }).join('');
        }
      }
    }, 50);
  }
  return r;
};

console.log('JAVTEFA v6.48 OK — Situación Inicial editable · Cruce Activo Fijo/Inventario · repararAsientos corregido');
})();
