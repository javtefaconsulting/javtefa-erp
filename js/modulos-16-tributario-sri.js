/* js/modulos-16-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 18515-18645 ==== */
/* ===== JAVTEFA v6.49.16 · Formularios SRI: 507 = total IVA 0 (185.81) ===== */
(function(){
'use strict';

function r2(x){
  var n = Number(x);
  if(!isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** sumPeriodo: misma lógica que IVA mensual para cBase0 (cas. 507) */
window.sumPeriodo = function(desde, hasta){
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
    var b = r2(g.base), b0 = r2(g.base0), iv = r2(g.iva), tot = r2(g.total);
    if(!tot) tot = r2(b + b0 + iv);

    // IVA 0 → tarifa 0% (cas. 507): usar TOTAL del comprobante
    if(iv === 0){
      var m0 = tot > 0 ? tot : r2(b + b0);
      cBase0 = r2(cBase0 + m0);
      cTot = r2(cTot + m0);
      // alinear registro
      if(r2(g.base0) !== m0 || r2(g.base) !== 0){
        g.base = 0; g.base0 = m0; g.iva = 0; g.total = m0;
      }
      return;
    }

    // Gravadas: no inventar IVA desde base si ya viene en el comprobante
    cBase = r2(cBase + b);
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

/** renderFormSRI: usar f104Calc si hay período mensual, para 507 idéntico a IVA mensual */
var _renderFormSRI16 = window.renderFormSRI;
window.renderFormSRI = function(){
  if(typeof _renderFormSRI16 === 'function'){
    try{ _renderFormSRI16.apply(this, arguments); }catch(e){ console.warn(e); }
  }
  // Refuerzo: si el HTML tiene 507 con valor, asegurar cBase0 correcto en pantalla
  try{
    var box = document.getElementById('sriFormContent');
    if(!box) return;
    var desde = (document.getElementById('sriDesde')||{}).value;
    var hasta = (document.getElementById('sriHasta')||{}).value;
    var s = sumPeriodo(desde, hasta);
    // Solo corregir celdas de texto que digan el casillero 507 (no tocar estructura)
    box.querySelectorAll('tr').forEach(function(tr){
      var tds = tr.querySelectorAll('td');
      if(tds.length < 3) return;
      var cas = (tds[0].textContent||'').trim();
      if(cas === '507'){
        // columna valor (base) — normalmente la 3ª
        for(var i=2;i<tds.length;i++){
          if(tds[i].querySelector('input')) continue;
          var txt = (tds[i].textContent||'').replace(/[^0-9.,-]/g,'');
          if(txt === '' || /[\d]/.test(txt)){
            // primera celda numérica después del concepto
            if(i === 2 || (tds[1] && /adquisic|tarifa\s*0/i.test(tds[1].textContent||''))){
              tds[i].textContent = (typeof fM==='function' ? fM(s.cBase0) : s.cBase0.toFixed(2));
              break;
            }
          }
        }
      }
    });
  }catch(e){}
};

console.log('JAVTEFA v6.49.16 OK — Formularios SRI 507 = total IVA0');
})();
