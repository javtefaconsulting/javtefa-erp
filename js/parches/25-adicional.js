/* js/parches/25-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 39208-39453 ==== */
/* JAVTEFA · Fix desglose compra + casillero 507 en F104/Formularios
 * 1) Comprobante de compra: muestra BASE 15% / BASE 0% / IVA / TOTAL cuando hay desglose
 *    (igual que el PDF/RIDE del SRI: SUBTOTAL 15% + SUBTOTAL 0%).
 * 2) sumPeriodo: en facturas mixtas (IVA>0 y base0>0) suma base0 al cas. 507.
 * 3) Al abrir preview o calcular F104, aplica splitCompra si hace falta.
 */
(function(){
'use strict';
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}
function f(x){return typeof fM==='function'?fM(x):(r2(x).toFixed(2))}

/* ---- Asegurar desglose base/base0 en el registro ---- */
function asegurarDesglose(g){
  if(!g) return g;
  try{
    if(typeof window.splitCompraIVA==='function') window.splitCompraIVA(g);
    else if(typeof window.splitCompra==='function') window.splitCompra(g);
  }catch(e){}
  // Si aún no hay base0 pero el XML lo trae, parsear
  if((!g.base0||r2(g.base0)<=0) && g.xmlRaw && typeof parseFacturaXmlSRI==='function'){
    try{
      var rec=parseFacturaXmlSRI(g.xmlRaw);
      if(rec){
        if(rec.base!=null){g.base=r2(rec.base);g.base0=r2(rec.base0||0);g.iva=r2(rec.iva);g.total=r2(rec.total)}
        if(rec.lineas&&rec.lineas.length) g.lineas=rec.lineas;
      }
    }catch(e){}
  }
  return g;
}

/* ---- sumPeriodo: incluir base 0% de facturas mixtas ---- */
var _sumP = window.sumPeriodo;
window.sumPeriodo = function(desde, hasta){
  // Usar implementación propia que sí suma base0 en mixtas
  if(!activeCli){
    return {vBase:0,vBase0:0,vIva:0,vTot:0,cBase:0,cBase0:0,cIva:0,cTot:0,
      retIva:0,retRenta:0,retIvaRec:0,retRentaRec:0,ivaPagar:0,nVentas:0,nCompras:0};
  }
  var d = activeCli.contData || {};
  if(!desde && !hasta){
    var now = new Date();
    desde = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0,10);
    hasta = now.toISOString().slice(0,10);
  }
  var en = function(f){
    if(typeof enRango === 'function') return enRango(f, desde||'1900-01-01', hasta||'2999-12-31');
    if(!f) return false;
    if(desde && f < desde) return false;
    if(hasta && f > hasta) return false;
    return true;
  };
  var vBase=0,vBase0=0,vIva=0,vTot=0,cBase=0,cBase0=0,cIva=0,cTot=0;
  var retIva=0,retRenta=0,retIvaRec=0,retRentaRec=0,nVentas=0,nCompras=0;

  (d.ventas||[]).forEach(function(v){
    if(!en(v.fecha) || v.estado==='ANULADA') return;
    nVentas++;
    var b = r2(v.base), b0 = r2(v.base0), iv = r2(v.iva), tot = r2(v.total);
    if(!iv && b) iv = r2(b * 0.15);
    if(!tot) tot = r2(b + b0 + iv);
    vBase = r2(vBase + b);
    vBase0 = r2(vBase0 + b0);
    vIva = r2(vIva + iv);
    vTot = r2(vTot + tot);
  });

  (d.compras||[]).forEach(function(g){
    if(!en(g.fecha)) return;
    var cl = typeof clasifDe==='function' ? clasifDe(g) : (g.clasificacion||'NEGOCIO');
    if(cl !== 'NEGOCIO') return;
    nCompras++;
    asegurarDesglose(g);
    var b = r2(g.base), b0 = r2(g.base0), iv = r2(g.iva), tot = r2(g.total);
    if(!tot) tot = r2(b + b0 + iv);

    if(iv === 0){
      // Todo el comprobante es tarifa 0% → cas. 507
      var m0 = tot > 0 ? tot : r2(b + b0);
      if(m0 <= 0) return;
      cBase0 = r2(cBase0 + m0);
      cTot = r2(cTot + m0);
      if(r2(g.base0) !== m0 || r2(g.base) !== 0){
        g.base = 0; g.base0 = m0; g.iva = 0; g.total = m0;
      }
      return;
    }
    // Factura mixta o gravada: base 15% → 500; base 0% → 507
    cBase = r2(cBase + b);
    cBase0 = r2(cBase0 + b0);   // FIX: antes se omitía en mixtas
    cIva  = r2(cIva + iv);
    cTot  = r2(cTot + tot);
  });

  (d.retenciones||[]).forEach(function(r){
    if(!en(r.fecha)) return;
    if(String(r.tipo||'').toLowerCase().indexOf('recibida') >= 0){
      retIvaRec = r2(retIvaRec + r2(r.retIva));
      retRentaRec = r2(retRentaRec + r2(r.retRenta));
    } else {
      retIva = r2(retIva + r2(r.retIva));
      retRenta = r2(retRenta + r2(r.retRenta));
    }
  });

  return {
    vBase:vBase, vBase0:vBase0, vIva:vIva, vTot:vTot,
    cBase:cBase, cBase0:cBase0, cIva:cIva, cTot:cTot,
    retIva:retIva, retRenta:retRenta, retIvaRec:retIvaRec, retRentaRec:retRentaRec,
    ivaPagar: r2(vIva - cIva),
    nVentas:nVentas, nCompras:nCompras
  };
};

/* ---- Preview compra: cajas de montos con desglose como el PDF ---- */
var _prevCompra = window.previewCompra;
window.previewCompra = function(id){
  if(!activeCli) return;
  var g = (activeCli.contData.compras||[]).find(function(x){ return x.id==id || String(x.id)===String(id); });
  if(!g){ if(typeof toast==='function') toast('Compra no encontrada', true); return; }
  asegurarDesglose(g);
  // Llamar al preview original (construye el modal)
  if(typeof _prevCompra === 'function') _prevCompra.apply(this, arguments);
  // Reforzar las cajas de montos en el modal ya renderizado
  try{
    var modal = document.getElementById('modalPrevCompra');
    if(!modal) return;
    var b15 = r2(g.base), b0 = r2(g.base0), iv = r2(g.iva), tot = r2(g.total);
    var boxes = modal.querySelector('.px-5.py-3.grid.grid-cols-3, .px-5.py-3.grid');
    // Buscar el grid de 3 columnas con Base/IVA/Total
    var grids = modal.querySelectorAll('.grid');
    var target = null;
    grids.forEach(function(gr){
      var txt = (gr.textContent||'').toUpperCase();
      if(txt.indexOf('BASE')>=0 && txt.indexOf('IVA')>=0 && txt.indexOf('TOTAL')>=0 && gr.children.length>=3){
        target = gr;
      }
    });
    if(!target) return;
    if(b0 > 0.005){
      // 4 cajas: Base 15%, Base 0%, IVA, Total (como el RIDE)
      target.className = 'px-5 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2';
      target.innerHTML =
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(b15)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Base 15%</div></div>'+
        '<div class="rounded-xl border-2 border-sky-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(b0)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Base 0%</div></div>'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(iv)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">IVA</div></div>'+
        '<div class="rounded-xl border-2 border-amber-500 bg-amber-50/50 p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(tot)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Total</div></div>';
    } else {
      // Solo una base (sin desglose 0%)
      target.className = 'px-5 py-3 grid grid-cols-3 gap-2';
      target.innerHTML =
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(b15)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Base</div></div>'+
        '<div class="rounded-xl border-2 border-amber-400/70 bg-white p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(iv)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">IVA</div></div>'+
        '<div class="rounded-xl border-2 border-amber-500 bg-amber-50/50 p-3 text-center shadow-sm">'+
          '<div class="text-lg font-extrabold text-navy-900">'+f(tot)+'</div>'+
          '<div class="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Total</div></div>';
    }
    // Footer de la tabla: mostrar subtotal 15% / 0% si aplica
    var tfoot = modal.querySelector('tfoot');
    if(tfoot && b0 > 0.005){
      tfoot.innerHTML =
        '<tr class="bg-slate-50 border-t"><td colspan="4" class="py-1.5 px-2 text-right text-[11px] text-slate-500">Subtotal 15%</td><td class="py-1.5 px-2 text-right text-xs font-semibold">'+f(b15)+'</td></tr>'+
        '<tr class="bg-slate-50"><td colspan="4" class="py-1 px-2 text-right text-[11px] text-slate-500">Subtotal 0%</td><td class="py-1 px-2 text-right text-xs font-semibold">'+f(b0)+'</td></tr>'+
        '<tr class="bg-slate-50"><td colspan="4" class="py-1 px-2 text-right text-[11px] text-slate-500">Subtotal sin impuestos</td><td class="py-1 px-2 text-right text-xs">'+f(r2(b15+b0))+'</td></tr>'+
        '<tr class="bg-slate-50"><td colspan="4" class="py-1 px-2 text-right text-[11px] text-slate-500">IVA 15%</td><td class="py-1 px-2 text-right text-xs">'+f(iv)+'</td></tr>'+
        '<tr class="bg-navy-900 text-white"><td colspan="4" class="py-2 px-2 text-right text-[11px] font-bold">TOTAL</td><td class="py-2 px-2 text-right text-sm font-extrabold">'+f(tot)+'</td></tr>';
    }
    // Persistir si el desglose cambió
    if(typeof sv==='function') try{sv()}catch(e){}
  }catch(e){ console.warn('[JAV desglose compra]', e); }
};

/* ---- f104Calc: forzar aplicación de split antes de sumar ---- */
var _fc2 = window.f104Calc;
if(typeof _fc2 === 'function' && !_fc2._desglose){
  window.f104Calc = function(per){
    try{
      if(activeCli && activeCli.contData){
        (activeCli.contData.compras||[]).forEach(function(x){
          if(String(x.fecha||'').startsWith(String(per||''))) asegurarDesglose(x);
        });
      }
    }catch(e){}
    return _fc2.apply(this, arguments);
  };
  window.f104Calc._desglose = 1;
  // conservar flags previos
  if(_fc2._pn) window.f104Calc._pn = 1;
  if(_fc2._v115) window.f104Calc._v115 = true;
  if(_fc2._v116) window.f104Calc._v116 = true;
}

/* ---- Tras render Formulario SRI, forzar cas. 507 con cBase0 correcto ---- */
var _rfs = window.renderFormSRI;
window.renderFormSRI = function(){
  if(typeof _rfs === 'function'){
    try{ _rfs.apply(this, arguments); }catch(e){ console.warn(e); }
  }
  try{
    var desde = (document.getElementById('sriDesde')||{}).value;
    var hasta = (document.getElementById('sriHasta')||{}).value;
    var s = window.sumPeriodo(desde, hasta);
    var box = document.getElementById('sriFormContent');
    if(!box) return;
    box.querySelectorAll('tr').forEach(function(tr){
      var tds = tr.querySelectorAll('td');
      if(tds.length < 3) return;
      var cas = (tds[0].textContent||'').trim();
      if(cas === '507'){
        // primera celda de valor numérico
        for(var i=2;i<tds.length;i++){
          if(tds[i].querySelector('input')) continue;
          tds[i].textContent = (typeof fM==='function' ? fM(s.cBase0) : r2(s.cBase0).toFixed(2));
          break;
        }
      }
      if(cas === '509'){
        // TOTAL adquisiciones = base15 + base0
        var totAdq = r2(s.cBase + s.cBase0);
        for(var j=2;j<tds.length;j++){
          if(tds[j].querySelector('input')) continue;
          // primera columna de valor = base total
          tds[j].textContent = (typeof fM==='function' ? fM(totAdq) : totAdq.toFixed(2));
          break;
        }
      }
    });
  }catch(e){}
};

console.log('[JAVTEFA] Fix desglose compra + cas.507 F104 activo');
})();
;
/* ==== bloque original: lineas 39455-39802 ==== */
/* JAVTEFA · Anti-duplicados reforzado (TXT / XML / RIDE / ingreso manual)
 * - Clave de acceso normalizada (solo dígitos)
 * - Número de comprobante normalizado (solo dígitos, sin guiones)
 * - RUC/cédula proveedor solo dígitos
 * - Fecha YYYY-MM-DD
 * - Si ya existe: NO se crea otro registro; se avisa y opcionalmente se enriquece (XML/líneas)
 * - Al importar lotes: resumen visible de nuevas / duplicadas / actualizadas
 * - Botón para depurar duplicados ya cargados
 */
(function(){
'use strict';

function r2(x){ var n=Number(x); return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0; }
function digits(s){ return String(s==null?'':s).replace(/\D/g,''); }
function normFecha(s){
  s=String(s||'').trim();
  var m;
  if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1]+'-'+m[2]+'-'+m[3];
  if((m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/))) return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);
  if(/^\d{8}$/.test(s)) return s.slice(4,8)+'-'+s.slice(2,4)+'-'+s.slice(0,2);
  return s.slice(0,10);
}
function normNum(n){
  // Solo dígitos; si viene serie completa 040922000123383 se conserva
  return digits(n);
}
function claveOk(c){
  c=digits(c);
  return c.length>=40 ? c : ''; // clave acceso SRI 49; a veces llega autorización
}

/** Claves de deduplicación de una compra/registro */
function keysCompra(x){
  var clave = claveOk(x.claveAcceso||x.clave||x.nroAuth||'');
  var prov  = digits(x.provIdent||x.ruc||x.ident||'');
  var num   = normNum(x.num||x.numero||x.serie||'');
  var fecha = normFecha(x.fecha||'');
  var total = r2(x.total);
  var k = [];
  if(clave) k.push('CLAVE:'+clave);
  if(prov && num) k.push('PN:'+prov+'|'+num);
  if(prov && num && fecha) k.push('PNF:'+prov+'|'+num+'|'+fecha);
  // respaldo débil (solo si hay monto significativo)
  if(prov && fecha && total>0) k.push('PFT:'+prov+'|'+fecha+'|'+total.toFixed(2));
  return k;
}

/** Busca compra existente en el ERP */
window.buscarCompraDuplicada = function(rec){
  if(!activeCli || !activeCli.contData) return null;
  var list = activeCli.contData.compras || [];
  var ks = keysCompra(rec);
  if(!ks.length) return null;
  for(var i=0;i<list.length;i++){
    var c = list[i];
    var ck = keysCompra(c);
    for(var a=0;a<ks.length;a++){
      for(var b=0;b<ck.length;b++){
        if(ks[a]===ck[b]) return c;
      }
    }
  }
  return null;
};

/** Enriquecer registro existente sin duplicar */
function enriquecerCompra(existente, rec){
  var changed = false;
  if(rec.lineas && rec.lineas.length && !(existente.lineas&&existente.lineas.length)){
    existente.lineas = rec.lineas; changed = true;
  }
  if(rec.xmlRaw && !existente.xmlRaw){ existente.xmlRaw = rec.xmlRaw; changed = true; }
  if(rec.claveAcceso && !claveOk(existente.claveAcceso)){
    existente.claveAcceso = digits(rec.claveAcceso); changed = true;
  }
  // Valores exactos del SRI (TXT con columna valor sin impuestos)
  if(rec.exacto){
    if(r2(existente.base)!==r2(rec.base) || r2(existente.base0)!==r2(rec.base0||0) ||
       r2(existente.iva)!==r2(rec.iva) || r2(existente.total)!==r2(rec.total)){
      existente.base = r2(rec.base); existente.base0 = r2(rec.base0||0);
      existente.iva = r2(rec.iva); existente.total = r2(rec.total);
      existente.exacto = true; changed = true;
      try{
        if(existente.asientoId && typeof quitarAsientoCompra==='function') quitarAsientoCompra(existente);
        if(existente.clasificacion!=='PERSONAL' && typeof contabilizarCompra==='function') contabilizarCompra(existente);
      }catch(e){}
    }
  } else if(rec.base!=null && (!existente.base && !existente.total)){
    existente.base=r2(rec.base); existente.base0=r2(rec.base0||0);
    existente.iva=r2(rec.iva); existente.total=r2(rec.total); changed = true;
  }
  if(rec.prov && !existente.prov){ existente.prov = rec.prov; changed = true; }
  if(rec.pago && !existente.pago){ existente.pago = rec.pago; changed = true; }
  return changed;
}

/** Modal de alerta por duplicados */
function alertDuplicados(resumen){
  // resumen: { nuevas, dups, enrich, cerrados, errores, ejemplos:[{num,prov,motivo}] }
  try{
    var old = document.getElementById('modalDupCompras');
    if(old) old.remove();
    if(!resumen) return;
    var nDup = resumen.dups||0, nNew = resumen.nuevas||0, nEn = resumen.enrich||0;
    if(nDup===0 && nEn===0) return; // solo nuevas: no molestar
    var ej = (resumen.ejemplos||[]).slice(0,12).map(function(e){
      return '<li class="text-xs text-slate-700"><b>'+String(e.num||'—')+'</b> · '+(e.prov||'')+' · <span class="text-amber-700">'+String(e.motivo||'ya existe')+'</span></li>';
    }).join('');
    var html =
      '<div id="modalDupCompras" class="fixed inset-0 z-[99999] flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()">'+
      '<div class="bg-white rounded-xl shadow-2xl max-w-lg w-full p-5">'+
      '<div class="flex items-start gap-3 mb-3">'+
      '<div class="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-lg"><i class="fas fa-shield-alt"></i></div>'+
      '<div><h3 class="font-bold text-navy-900 text-base">Protección anti-duplicados</h3>'+
      '<p class="text-xs text-slate-500 mt-0.5">No se volvieron a cargar comprobantes que ya estaban en el ERP.</p></div>'+
      '<button class="ml-auto btn btn-d btn-sm" onclick="document.getElementById(\'modalDupCompras\').remove()"><i class="fas fa-times"></i></button>'+
      '</div>'+
      '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-center">'+
      '<div class="rounded-lg border p-2"><div class="text-lg font-extrabold text-emerald-700">'+nNew+'</div><div class="text-[10px] uppercase text-slate-500">Nuevas</div></div>'+
      '<div class="rounded-lg border p-2 border-amber-300 bg-amber-50"><div class="text-lg font-extrabold text-amber-800">'+nDup+'</div><div class="text-[10px] uppercase text-slate-500">Bloqueadas (dup)</div></div>'+
      '<div class="rounded-lg border p-2"><div class="text-lg font-extrabold text-sky-700">'+nEn+'</div><div class="text-[10px] uppercase text-slate-500">Enriquecidas</div></div>'+
      '<div class="rounded-lg border p-2"><div class="text-lg font-extrabold text-slate-600">'+(resumen.errores||0)+'</div><div class="text-[10px] uppercase text-slate-500">Errores / omitidas</div></div>'+
      '</div>'+
      (ej?'<p class="text-xs font-semibold text-slate-700 mb-1">Ejemplos bloqueados:</p><ul class="list-disc pl-5 mb-3 max-h-40 overflow-auto">'+ej+'</ul>':'')+
      '<p class="text-[11px] text-slate-500 mb-3">Criterio: misma <b>clave de acceso</b> SRI, o mismo <b>RUC emisor + N° comprobante</b> (ignorando guiones), o mismo proveedor+fecha+total.</p>'+
      '<div class="flex flex-wrap gap-2 justify-end">'+
      '<button class="btn btn-o btn-sm" onclick="if(typeof depurarComprasDuplicadas===\'function\'){depurarComprasDuplicadas();document.getElementById(\'modalDupCompras\').remove()}"><i class="fas fa-broom"></i> Limpiar duplicados ya cargados</button>'+
      '<button class="btn btn-n btn-sm" onclick="document.getElementById(\'modalDupCompras\').remove()">Entendido</button>'+
      '</div></div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }catch(e){ console.warn(e); }
}

/** Depurar duplicados ya existentes en el ERP */
window.depurarComprasDuplicadas = function(){
  if(!activeCli){ if(typeof toast==='function') toast('Seleccione un cliente',true); return; }
  var d = activeCli.contData;
  var list = d.compras || [];
  var seen = {}, removed = 0, kept = [];
  // Preferir conservar el que tenga XML/líneas/clave más completa
  var score = function(c){
    var s = 0;
    if(claveOk(c.claveAcceso)) s += 5;
    if(c.xmlRaw) s += 3;
    if(c.lineas && c.lineas.length) s += 2;
    if(c.exacto) s += 1;
    if(c.asientoId) s += 1;
    return s;
  };
  // Agrupar
  var groups = {};
  list.forEach(function(c){
    var ks = keysCompra(c);
    var primary = ks[0] || ('ID:'+c.id);
    // unir por cualquiera de las claves ya vistas
    var gkey = primary;
    for(var i=0;i<ks.length;i++){
      if(seen[ks[i]]){ gkey = seen[ks[i]]; break; }
    }
    ks.forEach(function(k){ seen[k] = gkey; });
    (groups[gkey] = groups[gkey] || []).push(c);
  });
  Object.keys(groups).forEach(function(gk){
    var arr = groups[gk];
    if(arr.length===1){ kept.push(arr[0]); return; }
    arr.sort(function(a,b){ return score(b)-score(a); });
    kept.push(arr[0]);
    for(var i=1;i<arr.length;i++){
      removed++;
      try{
        if(arr[i].asientoId){
          d.asientos = (d.asientos||[]).filter(function(a){ return a.id !== arr[i].asientoId; });
        }
      }catch(e){}
    }
  });
  d.compras = kept;
  if(typeof sv==='function') sv();
  if(typeof rCompras==='function') rCompras();
  if(typeof bit==='function') bit('Depuró compras duplicadas', removed+' eliminadas · quedan '+kept.length);
  if(typeof toast==='function') toast(removed ? (removed+' duplicado(s) eliminado(s). Quedan '+kept.length+' compras.') : 'No se encontraron duplicados', !removed);
  try{ if(typeof rF104Full==='function') rF104Full(); }catch(e){}
  return {removed:removed, total:kept.length};
};

/* ---- Override principal de registro importado ---- */
var _regPrev = window.registrarCompraImportada;
window.registrarCompraImportada = function(rec, opts){
  if(!activeCli) return {ok:false, msg:'Sin cliente'};
  if(!rec) return {ok:false, msg:'Sin datos'};
  try{ if(typeof ensure==='function') ensure(activeCli); }catch(e){}

  // Normalizar campos clave antes de cualquier match
  rec.claveAcceso = digits(rec.claveAcceso||rec.clave||'');
  rec.provIdent   = digits(rec.provIdent||'');
  rec.num         = String(rec.num||'').trim();
  rec.fecha       = normFecha(rec.fecha);

  var td = String(rec.tipoDoc||'Factura');
  if(/retenci/i.test(td)) return {ok:false, msg:'Omitida (comprobante de retención)'};
  if(/cr[eé]dito/i.test(td) && !/factura/i.test(td)) return {ok:false, msg:'Omitida (nota de crédito)'};

  if(rec.fecha && typeof mesEstaCerrado==='function' && mesEstaCerrado(rec.fecha)){
    return {ok:false, msg:'Mes cerrado: '+String(rec.fecha).slice(0,7), cerrado:true};
  }

  var existente = window.buscarCompraDuplicada(rec);
  if(existente){
    var en = enriquecerCompra(existente, rec);
    if(en && typeof sv==='function') try{sv()}catch(e){}
    return {
      ok: false,
      dup: true,
      updated: en,
      enrich: en,
      resync: !!(rec.exacto && en),
      msg: en
        ? ('Ya existía · se actualizó detalle: '+(rec.num||existente.num||''))
        : ('Duplicada (no se cargó de nuevo): '+(rec.num||existente.num||'')),
      id: existente.id
    };
  }

  // Delegar al registrador previo (crea el registro nuevo)
  if(typeof _regPrev === 'function'){
    var r = _regPrev.call(this, rec, opts||{});
    // Si el previo también detectó dup con otra lógica, respetar
    if(r && r.dup) return r;
    return r;
  }
  return {ok:false, msg:'Sin registrador de compras'};
};

/* ---- Envolver importadores masivos para mostrar alerta ---- */
function wrapImport(fnName){
  var prev = window[fnName];
  if(typeof prev !== 'function' || prev._antiDupWrap) return;
  window[fnName] = async function(){
    var before = (activeCli && activeCli.contData && activeCli.contData.compras) ? activeCli.contData.compras.length : 0;
    // Contadores vía monkey-patch temporal
    var stats = { nuevas:0, dups:0, enrich:0, errores:0, cerrados:0, ejemplos:[] };
    var _reg = window.registrarCompraImportada;
    window.registrarCompraImportada = function(rec, opts){
      var r = _reg.apply(this, arguments);
      if(r && r.ok && !r.dup) stats.nuevas++;
      else if(r && r.dup){
        stats.dups++;
        if(r.enrich || r.updated || r.resync) stats.enrich++;
        if(stats.ejemplos.length<20){
          stats.ejemplos.push({
            num: (rec&&rec.num)||'',
            prov: (rec&&(rec.prov||rec.provIdent))||'',
            motivo: r.msg||'ya existe'
          });
        }
      } else if(r && r.cerrado) stats.cerrados++;
      else if(r && !r.ok) stats.errores++;
      return r;
    };
    try{
      var out = await prev.apply(this, arguments);
      return out;
    } finally {
      window.registrarCompraImportada = _reg;
      var after = (activeCli && activeCli.contData && activeCli.contData.compras) ? activeCli.contData.compras.length : 0;
      // Ajuste por si el importador contaba distinto
      if(stats.nuevas===0 && after>before) stats.nuevas = after-before;
      if(stats.dups>0 || stats.enrich>0){
        setTimeout(function(){ alertDuplicados(stats); }, 200);
      } else if(stats.nuevas>0 && typeof toast==='function'){
        // toast ya lo suele mostrar el importador
      }
    }
  };
  window[fnName]._antiDupWrap = 1;
}

wrapImport('importarTxtFacturasRecibidas');
wrapImport('importarXmlFacturasRecibidas');
if(typeof window.importarXmlCompras==='function') wrapImport('importarXmlCompras');
if(typeof window.importarRideCompras==='function') wrapImport('importarRideCompras');

/* ---- Ingreso manual: también bloquear duplicados ---- */
var _svCompra = window.svCompra;
if(typeof _svCompra === 'function' && !_svCompra._antiDup){
  window.svCompra = function(){
    if(!activeCli) return;
    try{
      var num = (document.getElementById('gNum')||{}).value || '';
      var provIdent = (document.getElementById('gProvIdent')||{}).value || '';
      var fecha = (document.getElementById('gFecha')||{}).value || '';
      var total = 0;
      try{
        var base = +(document.getElementById('gBase')||{}).value||0;
        var base0 = +(document.getElementById('gBase0')||{}).value||0;
        var ivaEl = document.getElementById('gIva');
        var iva = ivaEl ? +ivaEl.value||0 : 0;
        total = r2(base+base0+iva);
      }catch(e){}
      var rec = { num:num, provIdent:provIdent, fecha:fecha, total:total, claveAcceso:'' };
      var dup = window.buscarCompraDuplicada(rec);
      if(dup){
        var msg = 'Ya existe una compra con el mismo número/proveedor'
          +(dup.num?(' (N° '+dup.num+')'):'')
          +(dup.fecha?(' del '+dup.fecha):'')
          +'.\n\nNo se guardará de nuevo para evitar duplicar información.'
          +'\n\nSi desea corregirla, elimínela primero o edite el registro existente.';
        if(typeof toast==='function') toast('Compra duplicada: no se guardó', true);
        alert(msg);
        return;
      }
    }catch(e){ console.warn(e); }
    return _svCompra.apply(this, arguments);
  };
  window.svCompra._antiDup = 1;
}

/* ---- Botón visible en panel de compras ---- */
function inyectarBtnDepurar(){
  try{
    var host = document.getElementById('sec-cComp') || document.getElementById('impFactResult');
    if(!host || document.getElementById('btnDepurarDupCompras')) return;
    var bar = host.querySelector('.flex.flex-wrap') || host;
    var b = document.createElement('button');
    b.id = 'btnDepurarDupCompras';
    b.type = 'button';
    b.className = 'btn btn-o btn-sm';
    b.innerHTML = '<i class="fas fa-clone"></i> Depurar duplicados';
    b.title = 'Elimina compras repetidas (misma clave o mismo RUC+número)';
    b.onclick = function(){
      if(!confirm('¿Eliminar compras duplicadas conservando la versión más completa (con XML/detalle)?')) return;
      window.depurarComprasDuplicadas();
    };
    bar.appendChild(b);
  }catch(e){}
}
document.addEventListener('DOMContentLoaded', function(){ setTimeout(inyectarBtnDepurar, 800); });
var _navDup = window.navCli;
window.navCli = function(e,s){
  var r = typeof _navDup==='function' ? _navDup.apply(this, arguments) : undefined;
  if(s==='cComp') setTimeout(inyectarBtnDepurar, 120);
  return r;
};

console.log('[JAVTEFA] Anti-duplicados reforzado activo (clave/num normalizados + alerta + depurar)');
})();
