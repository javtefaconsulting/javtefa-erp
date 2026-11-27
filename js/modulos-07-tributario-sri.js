/* js/modulos-07-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 15810-16342 ==== */
/* ===== JAVTEFA ERP v6.49 · Fixes: formularios SRI PDF · ISD→Renta · Oblig.Cont · Preview TXT · Anti-dup compras · Mes cerrado ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var _r = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var fm = function(x){ return typeof fM === 'function' ? fM(x) : (+x||0).toFixed(2); };

/* ========== 1. OBLIGADO A LLEVAR CONTABILIDAD — respeta checkbox del cliente ========== */
window.validarObligadoContabilidad = function(cli){
  if(!cli) return { obligado: false, motivos: [], regimenSugerido: '', declaraIva: true, ivaFrecuencia: 'mensual' };
  var motivos = [];
  var id = String(cli.ident||'').replace(/\D/g,'');
  // Sociedades (3er dígito RUC 6-9) siempre obligadas
  if(id.length===13 && +id[2]>=6){
    motivos.push('Sociedad (siempre obligada)');
    return { obligado: true, motivos: motivos, regimenSugerido: 'Régimen General', declaraIva: true, ivaFrecuencia: 'mensual' };
  }
  // Flag manual del cliente (ficha)
  if(cli.obligadoContabilidad === true || cli.obligCont === true){
    motivos.push('Marcado manualmente como obligado en ficha del cliente');
  }
  // Umbral de ingresos (si se configuró)
  var NORM = window.NORM || {};
  var umbral = (NORM.OBLIG_CONT && NORM.OBLIG_CONT.ingresos) || 300000;
  var ing = +(cli.ingAnt || cli.ingProy || 0);
  if(ing > umbral){
    motivos.push('Ingresos brutos > US$'+umbral.toLocaleString());
  }
  var regimen = cli.regimen || '';
  // NO marcar obligado solo por "Régimen General" — PN puede estar en RG sin estar obligada a contabilidad
  var obligado = motivos.length > 0;
  // Sugerir régimen si no hay
  if(!regimen){
    var RIMPE_NP = (NORM.RIMPE_NP)||20000, RIMPE_EMP = (NORM.RIMPE_EMP)||300000;
    if(ing > 0 && ing <= RIMPE_NP) regimen = 'RIMPE Negocio Popular';
    else if(ing > RIMPE_NP && ing <= RIMPE_EMP) regimen = 'RIMPE Emprendedor';
    else if(ing > RIMPE_EMP) regimen = 'Régimen General';
    else regimen = cli.regimen || 'Persona Natural';
  }
  return {
    obligado: obligado,
    motivos: motivos,
    regimenSugerido: regimen || cli.regimen || '',
    declaraIva: !/negocio popular/i.test(regimen || cli.regimen || ''),
    ivaFrecuencia: /rimpe emprendedor/i.test(regimen || cli.regimen || '') ? 'semestral' : 'mensual'
  };
};

// Banner normativo actualizado
window.mostrarBannerNormativo = function(){
  if(!activeCli) return;
  var val = validarObligadoContabilidad(activeCli);
  var box = document.getElementById('cliNormBanner');
  if(!box){
    var sec = document.getElementById('sec-cDash');
    if(!sec) return;
    box = document.createElement('div');
    box.id = 'cliNormBanner';
    sec.insertBefore(box, sec.querySelector('.grid') || sec.firstChild);
  }
  var color = val.obligado ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900';
  box.className = 'mb-3 p-3 rounded-xl border text-xs leading-relaxed ' + color;
  box.innerHTML = '<b><i class="fas fa-scale-balanced"></i> Perfil normativo</b> — Régimen: <b>' + (activeCli.regimen || val.regimenSugerido || '—') + '</b>' +
    (val.obligado
      ? ' · <span class="font-bold">Obligado a llevar contabilidad</span>'
      : ' · <span class="font-bold text-emerald-700">No obligado a llevar contabilidad formal</span>') +
    ' · IVA: ' + (val.declaraIva ? (val.ivaFrecuencia === 'semestral' ? 'semestral (RIMPE Emp.)' : 'mensual') : 'no declara (Negocio Popular)') +
    (val.motivos.length ? '<br><span class="text-[10px]">Motivos de obligación: ' + val.motivos.join('; ') + '</span>' : '') +
    '<br><span class="text-[10px]">El flag se toma de la ficha del cliente (checkbox «Obligado a llevar contabilidad»). Sociedades (3er dígito RUC ≥6) siempre obligadas.</span>';
};

/* ========== 2. MES CERRADO — bloqueo de modificaciones ========== */
window.mesEstaCerrado = function(fecha){
  if(!activeCli || !fecha) return false;
  var d = activeCli.contData || {};
  var cierres = d.cierres || d.cierresMes || [];
  var m = String(fecha).slice(0,7); // YYYY-MM
  return cierres.some(function(z){
    var zm = (z.mes && z.anio) ? (String(z.anio)+'-'+String(z.mes).padStart(2,'0')) : (z.periodo||z.per||'');
    if(zm.length===7 && zm === m) return true;
    // formato "9 2026" o similar
    if(z.mes && z.anio){
      var mm = String(+z.mes).padStart(2,'0');
      return (z.anio+'-'+mm) === m;
    }
    return false;
  });
};
window.bloquearSiCerrado = function(fecha, accion){
  if(mesEstaCerrado(fecha)){
    toast('Mes cerrado: no se puede '+(accion||'modificar')+' comprobantes de '+String(fecha).slice(0,7), true);
    return true;
  }
  return false;
};

/* ========== 3. ISD → cruce a formulario de Renta (casillero 851) y registro ========== */
window.sumIsdPeriodo = function(desde, hasta){
  if(!activeCli) return { base:0, isd:0, n:0 };
  var en = function(f){
    if(!f) return false;
    if(desde && f < desde) return false;
    if(hasta && f > hasta) return false;
    return true;
  };
  var base=0, isd=0, n=0;
  (activeCli.contData.retenciones||[]).forEach(function(r){
    if(!en(r.fecha)) return;
    var esIsd = (r.impuesto==='ISD') || (+r.retIsd > 0) || (/isd/i.test(String(r.impuesto||'')) && !r.retIva);
    if(!esIsd) return;
    n++;
    base += +(r.baseIsd || r.base || 0);
    isd += +(r.retIsd || r.retRenta || 0);
  });
  return { base:_r(base), isd:_r(isd), n:n };
};

// Mejorar guardado de retención ISD para que quede separado
var _svRetOrig = window.svRetencion || window.svRet;
window.svRetencion = window.svRet = function(){
  if(typeof _svRetOrig === 'function'){
    var r = _svRetOrig.apply(this, arguments);
    // Post-proceso: si impuesto es ISD, marcar retIsd
    try{
      var list = activeCli && activeCli.contData && activeCli.contData.retenciones;
      if(list && list.length){
        var last = list[list.length-1];
        if(last && last.impuesto==='ISD'){
          last.retIsd = last.retIsd || last.retRenta || 0;
          last.baseIsd = last.baseIsd || last.base || 0;
          if(typeof sv==='function') sv();
        }
      }
    }catch(e){}
    return r;
  }
};

/* ========== 4. FORMULARIOS SRI alineados a PDF oficiales ========== */
var _renderFormSRI = window.renderFormSRI;
window.renderFormSRI = function(){
  if(!activeCli) return;
  var formId = ($('sriFormSel')||{}).value;
  var desde = ($('sriDesde')||{}).value;
  var hasta = ($('sriHasta')||{}).value;
  if(!desde && !hasta){
    var now=new Date();
    desde = new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);
    hasta = now.toISOString().slice(0,10);
  }
  var s = typeof sumPeriodo==='function' ? sumPeriodo(desde,hasta) : {vBase:0,vBase0:0,vIva:0,vTot:0,cBase:0,cBase0:0,cIva:0,cTot:0,retIva:0,retRenta:0,retIvaRec:0,retRentaRec:0,ivaPagar:0,nVentas:0,nCompras:0};
  var isd = sumIsdPeriodo(desde, hasta);
  var reg = activeCli.regimen||'';
  var box = $('sriFormContent');
  if(!box){ if(typeof _renderFormSRI==='function') return _renderFormSRI.apply(this,arguments); return; }

  // --- F104: estructura como PDF SRI ---
  if(formId==='F104' || formId==='F104_SEM' || formId==='F104_SIM'){
    var ivaPagar = _r(s.vIva - s.cIva);
    var credito = Math.max(0, -ivaPagar);
    var aPagar = Math.max(0, ivaPagar);
    // Crédito tributario anterior (si hay en f104H)
    var per = (desde||'').slice(0,7);
    var H = (activeCli.contData.f104H||{})[per] || {};
    var ctAnt = +(H[615]||H.creditoAnterior||0);
    var html = '<div class="flex flex-wrap justify-between items-center mb-3 gap-2">'+
      '<div><h3 class="font-bold text-navy-900">Formulario 104 — Declaración de IVA</h3>'+
      '<p class="text-xs text-slate-500">Período: '+(desde||'…')+' → '+(hasta||'…')+' · Ventas: '+s.nVentas+' · Compras: '+s.nCompras+'</p>'+
      '<p class="text-[10px] text-slate-400">Estructura alineada al formulario oficial SRI (casilleros 401–902)</p></div>'+
      '<button class="btn btn-n btn-sm" onclick="actualizarConsultaSRI()"><i class="fas fa-sync"></i> Actualizar</button></div>';
    html += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'+
      '<div class="card-s"><div class="num text-base">'+fm(s.vBase)+'</div><div class="lbl">401 Ventas gravadas</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(s.vIva)+'</div><div class="lbl">421 IVA generado</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(s.cIva)+'</div><div class="lbl">520 Crédito IVA compras</div></div>'+
      '<div class="card-s" style="border-top-color:'+(aPagar>0?'#dc2626':'#059669')+'"><div class="num text-base">'+fm(aPagar||credito)+'</div><div class="lbl">'+(aPagar>0?'902 IVA a pagar':'Saldo a favor')+'</div></div></div>';
    html += '<h4 class="font-semibold text-navy-800 text-sm mb-2">RESUMEN DE VENTAS Y OTRAS OPERACIONES</h4>'+
      '<table class="tbl text-xs mb-4"><thead><tr><th>Cas.</th><th>Concepto</th><th class="text-right">Valor bruto</th><th class="text-right">Impuesto</th></tr></thead><tbody>'+
      '<tr><td class="font-mono">401</td><td>Ventas locales gravadas tarifa diferente de cero</td><td class="text-right">'+fm(s.vBase)+'</td><td class="text-right">'+fm(s.vIva)+'</td></tr>'+
      '<tr><td class="font-mono">402</td><td>Ventas de activos fijos gravadas tarifa diferente de cero</td><td class="text-right">0.00</td><td class="text-right">0.00</td></tr>'+
      '<tr><td class="font-mono">403</td><td>Ventas locales gravadas tarifa 0% (sin crédito)</td><td class="text-right">'+fm(s.vBase0)+'</td><td class="text-right">0.00</td></tr>'+
      '<tr><td class="font-mono">409</td><td class="font-bold">TOTAL VENTAS Y OTRAS OPERACIONES</td><td class="text-right font-bold">'+fm(s.vBase+s.vBase0)+'</td><td class="text-right font-bold">'+fm(s.vIva)+'</td></tr>'+
      '</tbody></table>';
    html += '<h4 class="font-semibold text-navy-800 text-sm mb-2">LIQUIDACIÓN DEL IVA EN EL MES</h4>'+
      '<table class="tbl text-xs mb-4"><tbody>'+
      '<tr><td class="font-mono">482</td><td>Total impuesto generado</td><td class="text-right">'+fm(s.vIva)+'</td></tr>'+
      '<tr><td class="font-mono">484</td><td>Impuesto a liquidar en este mes</td><td class="text-right">'+fm(s.vIva)+'</td></tr>'+
      '<tr><td class="font-mono">499</td><td class="font-bold">TOTAL IMPUESTO A LIQUIDAR</td><td class="text-right font-bold">'+fm(s.vIva)+'</td></tr>'+
      '</tbody></table>';
    html += '<h4 class="font-semibold text-navy-800 text-sm mb-2">RESUMEN DE ADQUISICIONES Y PAGOS</h4>'+
      '<table class="tbl text-xs mb-4"><thead><tr><th>Cas.</th><th>Concepto</th><th class="text-right">Base</th><th class="text-right">IVA</th></tr></thead><tbody>'+
      '<tr><td class="font-mono">500</td><td>Adquisiciones gravadas tarifa diferente de cero (con derecho a crédito)</td><td class="text-right">'+fm(s.cBase)+'</td><td class="text-right">'+fm(s.cIva)+'</td></tr>'+
      '<tr><td class="font-mono">507</td><td>Adquisiciones gravadas tarifa 0%</td><td class="text-right">'+fm(s.cBase0)+'</td><td class="text-right">0.00</td></tr>'+
      '<tr><td class="font-mono">509</td><td class="font-bold">TOTAL ADQUISICIONES Y PAGOS</td><td class="text-right font-bold">'+fm(s.cBase+s.cBase0)+'</td><td class="text-right font-bold">'+fm(s.cIva)+'</td></tr>'+
      '<tr><td class="font-mono">564</td><td>Crédito tributario aplicable en este período</td><td colspan="2" class="text-right">'+fm(s.cIva)+'</td></tr>'+
      '</tbody></table>';
    html += '<h4 class="font-semibold text-navy-800 text-sm mb-2">RESUMEN IMPOSITIVO</h4>'+
      '<table class="tbl text-xs mb-2"><tbody>'+
      '<tr><td class="font-mono">601</td><td>Impuesto causado</td><td class="text-right">'+fm(aPagar)+'</td></tr>'+
      '<tr><td class="font-mono">602</td><td>Crédito tributario aplicable</td><td class="text-right">'+fm(credito || s.cIva)+'</td></tr>'+
      '<tr><td class="font-mono">609</td><td>(-) Retenciones IVA que le practicaron</td><td class="text-right">'+fm(s.retIvaRec)+'</td></tr>'+
      '<tr><td class="font-mono">902</td><td class="font-bold">TOTAL IMPUESTO A PAGAR</td><td class="text-right font-bold">'+fm(Math.max(0, aPagar - s.retIvaRec))+'</td></tr>'+
      '</tbody></table>'+
      '<p class="text-[10px] text-slate-500">Datos calculados desde ventas/compras del ERP. Use «Conciliar con precarga SRI» en el motor F104 avanzado si necesita casilleros manuales.</p>';
    // Botón al motor avanzado si existe
    if(typeof window.rIva === 'function' || typeof window.renderF104 === 'function'){
      html += '<button class="btn btn-o btn-sm mt-2" onclick="navCli(null,\'cIva\')"><i class="fas fa-table"></i> Abrir IVA Mensual (casilleros editables)</button>';
    }
    box.innerHTML = html;
    return;
  }

  // --- F102: estructura como PDF Renta PN ---
  if(formId==='F102' || formId==='F102_RIMPE'){
    var utilidad = _r(s.vTot - s.cTot);
    var gp = typeof sumGastosPersonales==='function' ? sumGastosPersonales(desde,hasta) : {totalBase:0,soloCedula:0};
    var html2 = '<div class="flex flex-wrap justify-between items-center mb-3 gap-2">'+
      '<div><h3 class="font-bold text-navy-900">Formulario 102 — Impuesto a la Renta Personas Naturales'+( /rimpe/i.test(reg)?' (RIMPE)':'')+'</h3>'+
      '<p class="text-xs text-slate-500">Período: '+(desde||'…')+' → '+(hasta||'…')+'</p>'+
      '<p class="text-[10px] text-slate-400">Estructura alineada al formulario oficial SRI (casilleros 611–902)</p></div>'+
      '<button class="btn btn-n btn-sm" onclick="actualizarConsultaSRI()"><i class="fas fa-sync"></i> Actualizar</button></div>';
    html2 += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'+
      '<div class="card-s"><div class="num text-base">'+fm(s.vTot)+'</div><div class="lbl">611 Ingresos</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(s.cTot)+'</div><div class="lbl">631 Costos/gastos</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(s.retRentaRec)+'</div><div class="lbl">Ret. Renta recibidas</div></div>'+
      '<div class="card-s"><div class="num text-base">'+fm(isd.isd)+'</div><div class="lbl">851 Crédito ISD</div></div></div>';
    html2 += '<h4 class="font-semibold text-navy-800 text-sm mb-2">RENTAS GRAVADAS DE TRABAJO Y CAPITAL</h4>'+
      '<table class="tbl text-xs mb-4"><thead><tr><th>Cas.</th><th>Concepto</th><th class="text-right">Ingresos</th><th class="text-right">Costos/Gastos</th></tr></thead><tbody>'+
      '<tr><td class="font-mono">611</td><td>Actividad empresarial (incluye RIMPE)</td><td class="text-right">'+fm(s.vTot)+'</td><td class="text-right">'+fm(s.cTot)+'</td></tr>'+
      '<tr><td class="font-mono">612</td><td>Libre ejercicio profesional</td><td class="text-right">0.00</td><td class="text-right">0.00</td></tr>'+
      '<tr><td class="font-mono">659</td><td class="font-bold">SUBTOTAL ACTIVIDAD EMPRESARIAL Y NO EMPRESARIAL</td><td class="text-right font-bold">'+fm(s.vTot)+'</td><td class="text-right font-bold">'+fm(s.cTot)+'</td></tr>'+
      '</tbody></table>';
    html2 += '<h4 class="font-semibold text-navy-800 text-sm mb-2">RESUMEN IMPOSITIVO Y CRÉDITOS</h4>'+
      '<table class="tbl text-xs mb-2"><tbody>'+
      '<tr><td class="font-mono">832</td><td>Base imponible gravada (aprox.)</td><td class="text-right">'+fm(Math.max(0,utilidad))+'</td></tr>'+
      '<tr><td class="font-mono">845</td><td>Retenciones en la fuente (distintas a relación de dependencia)</td><td class="text-right">'+fm(s.retRentaRec)+'</td></tr>'+
      '<tr class="bg-amber-50"><td class="font-mono">851</td><td><b>Crédito tributario por ISD</b> en importaciones / salida de divisas<br><span class="text-[10px] text-slate-500">Cruce automático desde módulo Retenciones (impuesto ISD) · '+isd.n+' registro(s)</span></td><td class="text-right font-bold">'+fm(isd.isd)+'</td></tr>'+
      '<tr><td class="font-mono">855</td><td>Subtotal impuesto a pagar</td><td class="text-right">0.00</td></tr>'+
      '<tr><td class="font-mono">856</td><td>Subtotal saldo a favor</td><td class="text-right">'+fm(isd.isd + s.retRentaRec)+'</td></tr>'+
      '<tr><td class="font-mono">868</td><td class="font-bold">IMPUESTO A LA RENTA A PAGAR</td><td class="text-right font-bold">0.00</td></tr>'+
      '<tr><td class="font-mono">902</td><td class="font-bold">TOTAL IMPUESTO A PAGAR</td><td class="text-right font-bold">0.00</td></tr>'+
      '</tbody></table>';
    html2 += '<div class="panel mt-2 bg-slate-50"><p class="text-xs text-slate-600"><b>Gastos personales (GP):</b> base '+fm(gp.totalBase||0)+' · con cédula '+fm(gp.soloCedula||0)+
      ' · <a href="#" class="text-navy-700 underline" onclick="document.getElementById(\'sriFormSel\').value=\'GASTOS_PERSONALES\';renderFormSRI();return false">Ver detalle</a></p>'+
      '<p class="text-[10px] text-slate-500 mt-1">El crédito ISD (851) se alimenta al registrar retenciones con impuesto «ISD» en el módulo Retenciones. Al declarar renta anual, esa información ya estará cruzada.</p></div>';
    box.innerHTML = html2;
    return;
  }

  // --- ISD form mejorado ---
  if(formId==='ISD'){
    var isdAll = sumIsdPeriodo(desde, hasta);
    var html3 = '<h3 class="font-bold text-navy-900 mb-3">ISD — Impuesto a la Salida de Divisas</h3>'+
      '<div class="alert-b show mb-3">Registre retenciones ISD en el módulo <b>Retenciones</b> (impuesto = ISD). Se cruzan automáticamente al F102 casillero 851.</div>'+
      '<table class="tbl text-xs"><thead><tr><th>Concepto</th><th class="text-right">Monto período</th></tr></thead><tbody>'+
      '<tr><td>Base imponible ISD (egresos / importaciones)</td><td class="text-right">'+fm(isdAll.base)+'</td></tr>'+
      '<tr><td>ISD registrado (retenciones)</td><td class="text-right font-bold">'+fm(isdAll.isd)+'</td></tr>'+
      '<tr><td>Cantidad de registros</td><td class="text-right">'+isdAll.n+'</td></tr>'+
      '</tbody></table>'+
      '<button class="btn btn-n btn-sm mt-3" onclick="navCli(null,\'cRet\')"><i class="fas fa-hand-holding-usd"></i> Ir a Retenciones (registrar ISD)</button>'+
      '<button class="btn btn-o btn-sm mt-3 ml-2" onclick="document.getElementById(\'sriFormSel\').value=\'F102\';renderFormSRI()"><i class="fas fa-file-contract"></i> Ver en F102 (cas. 851)</button>';
    box.innerHTML = html3;
    return;
  }

  // Resto: delegar al original
  if(typeof _renderFormSRI === 'function') return _renderFormSRI.apply(this, arguments);
};

/* ========== 5. PREVIEW TXT en Facturación (ventas emitidas) ========== */
window.previsualizarTxtVentasSRI = async function(){
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('impTxtEmitidos');
  if(!inp || !inp.files || !inp.files.length){ toast('Seleccione archivo TXT/CSV', true); return; }
  var text = await inp.files[0].text();
  if(text.charCodeAt(0)===0xFEFF) text = text.slice(1);
  var lines = text.split(/\r?\n/).map(function(l){return l.trim()}).filter(function(l){return l && !l.startsWith('#')});
  if(!lines.length){ toast('Archivo vacío', true); return; }
  var sample = lines.slice(0,3).join('\n');
  var sep = '\t';
  if((sample.match(/\t/g)||[]).length>=2) sep='\t';
  else if((sample.match(/\|/g)||[]).length>=3) sep='|';
  else if((sample.match(/;/g)||[]).length>=3) sep=';';
  else if((sample.match(/,/g)||[]).length>=4) sep=',';
  function splitRow(l){
    if(sep===','){
      var out=[],cur='',q=false;
      for(var i=0;i<l.length;i++){ var ch=l[i]; if(ch==='"'){q=!q;continue;} if(ch===','&&!q){out.push(cur.trim());cur='';continue;} cur+=ch; }
      out.push(cur.trim()); return out;
    }
    return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')});
  }
  var rows = lines.map(splitRow);
  var header = rows[0].map(function(h){return String(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')});
  var isHead = /fecha|clave|ruc|cliente|total|secuencial|comprobante|autoriz|establecimiento|valor|importe|receptor/.test(header.join(' '));
  var start = isHead ? 1 : 0;
  var previewRows = [];
  var maxShow = Math.min(rows.length - start, 40);
  for(var r=start; r<start+maxShow; r++){
    var p = rows[r]; if(!p||p.length<2) continue;
    // detectar clave 49
    var clave='';
    for(var k=0;k<p.length;k++){ var dig=String(p[k]).replace(/\D/g,''); if(dig.length===49){clave=dig;break;} }
    var num = clave && typeof parseClaveAcceso==='function' ? (parseClaveAcceso(clave)||{}).num : '';
    if(!num){
      // buscar serie
      for(var j=0;j<p.length;j++){ if(/^\d{3}-\d{3}-\d{7,9}$/.test(String(p[j]))){num=p[j];break;} }
    }
    previewRows.push('<tr><td class="text-xs">'+(p[0]||'')+'</td><td class="text-xs font-mono">'+(num||clave.slice(0,15)||'—')+'</td>'+
      '<td class="text-xs max-w-[140px] truncate">'+(p[isHead?Math.min(3,p.length-1):1]||'')+'</td>'+
      '<td class="text-xs font-mono text-[10px]">'+(clave?clave.slice(0,20)+'…':'—')+'</td>'+
      '<td class="text-right text-xs">'+(p[p.length-1]||'')+'</td></tr>');
  }
  var box = $('impXmlPreviewBox');
  if(!box){
    // crear caja de preview cerca del import
    var parent = $('impEmitStatus') || $('impTxtEmitidos');
    if(parent){
      box = document.createElement('div');
      box.id = 'impXmlPreviewBox';
      parent.parentNode.insertBefore(box, parent.nextSibling);
    }
  }
  if(box){
    box.classList.remove('hidden');
    box.innerHTML = '<div class="p-3 rounded-lg border border-sky-200 bg-white mt-2">'+
      '<p class="text-xs font-bold text-navy-800 mb-2"><i class="fas fa-eye"></i> Previsualización TXT ('+(rows.length-start)+' filas, mostrando '+maxShow+')</p>'+
      '<div class="overflow-x-auto max-h-56 overflow-y-auto"><table class="tbl text-xs"><thead><tr><th>Col1/Fecha</th><th>N°</th><th>Cliente/dato</th><th>Clave</th><th>Últ.col</th></tr></thead><tbody>'+
      previewRows.join('')+'</tbody></table></div>'+
      '<div class="flex gap-2 mt-3">'+
      '<button class="btn btn-g btn-sm" onclick="importarTxtVentasSRI()"><i class="fas fa-check"></i> Confirmar e importar TXT</button>'+
      '<button class="btn btn-o btn-sm" onclick="document.getElementById(\'impXmlPreviewBox\').classList.add(\'hidden\')">Cancelar</button></div>'+
      '<p class="text-[10px] text-slate-500 mt-1">Revise que las columnas se vean correctas antes de importar. Si están mal alineadas, verifique el separador del archivo SRI.</p></div>';
  }
  toast('TXT previsualizado · '+(rows.length-start)+' filas');
};

// Añadir botón Preview TXT en la UI de facturación si no existe
function ensureTxtPreviewBtn(){
  var inp = $('impTxtEmitidos');
  if(!inp) return;
  if($('btnPrevTxtVentas')) return;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btnPrevTxtVentas';
  btn.className = 'btn btn-g btn-sm';
  btn.innerHTML = '<i class="fas fa-eye"></i> Previsualizar TXT';
  btn.onclick = function(){ previsualizarTxtVentasSRI(); };
  // insertar junto al botón Importar TXT
  var parent = inp.parentNode;
  if(parent){
    // buscar el botón importar
    var btns = parent.parentNode ? parent.parentNode.querySelectorAll('button') : [];
    var found = false;
    for(var i=0;i<btns.length;i++){
      if(/Importar TXT/i.test(btns[i].textContent||'')){
        btns[i].parentNode.insertBefore(btn, btns[i].nextSibling);
        found = true; break;
      }
    }
    if(!found) parent.appendChild(btn);
  }
}

/* ========== 6. COMPRAS: anti-duplicado + enriquecer con XML en vez de duplicar ========== */
window.registrarCompraImportada = function(rec, opts){
  if(!activeCli) return {ok:false, msg:'Sin cliente'};
  if(typeof ensure==='function') ensure(activeCli);
  var td = String(rec.tipoDoc||'Factura');
  if(/retenci/i.test(td)) return {ok:false, msg:'Omitida (comprobante de retención)'};
  if(/cr[eé]dito/i.test(td) && !/factura/i.test(td)) return {ok:false, msg:'Omitida (nota de crédito)'};

  // Bloqueo mes cerrado
  if(rec.fecha && mesEstaCerrado(rec.fecha)){
    return {ok:false, msg:'Mes cerrado: '+String(rec.fecha).slice(0,7)};
  }

  var compras = activeCli.contData.compras || [];
  var clave = String(rec.claveAcceso||'').replace(/\D/g,'');
  var num = String(rec.num||'').trim();
  var provIdent = String(rec.provIdent||'').replace(/\D/g,'');

  // Buscar existente por clave O por num+provIdent
  var existente = null;
  for(var i=0;i<compras.length;i++){
    var c = compras[i];
    if(clave && c.claveAcceso && String(c.claveAcceso).replace(/\D/g,'') === clave){ existente = c; break; }
    if(num && provIdent && String(c.num||'')===num && String(c.provIdent||'').replace(/\D/g,'')===provIdent){ existente = c; break; }
  }

  if(existente){
    // SINCRONIZAR con valores exactos del TXT del SRI (corrige centavos de importaciones anteriores)
    if(rec.exacto){
      var difer = (+existente.base!==+rec.base)||(+existente.base0!==+(rec.base0||0))||(+existente.iva!==+rec.iva)||(+existente.total!==+rec.total);
      existente.exacto = true;
      if(difer){
        existente.base = rec.base; existente.base0 = rec.base0||0; existente.iva = rec.iva; existente.total = rec.total;
        if(existente.asientoId && typeof contabilizarCompra==='function'){ try{ contabilizarCompra(existente); }catch(e){} }
        if(typeof sv==='function') sv();
        return {ok:false, msg:'Corregida con valores exactos del TXT', dup:true, resync:true, id:existente.id};
      }
    }
    // ENRIQUECER en lugar de duplicar (p.ej. TXT ya importado + XML después)
    var enriched = false;
    if(rec.lineas && rec.lineas.length && !(existente.lineas&&existente.lineas.length)){
      existente.lineas = rec.lineas; enriched = true;
    }
    if(rec.xmlRaw && !existente.xmlRaw){ existente.xmlRaw = rec.xmlRaw; enriched = true; }
    if(clave && !existente.claveAcceso){ existente.claveAcceso = clave; enriched = true; }
    if(rec.base != null && (+existente.base||0)===0 && +rec.base>0){
      existente.base = rec.base; existente.base0 = rec.base0||0; existente.iva = rec.iva||0; existente.total = rec.total||0; enriched = true;
    }
    if(rec.idReceptor && !existente.idReceptor){ existente.idReceptor = rec.idReceptor; enriched = true; }
    if(enriched && typeof sv==='function') sv();
    return {ok:false, msg:'Ya existe · enriquecido con detalle XML', dup:true, enriched:enriched, id:existente.id};
  }

  var base = rec.base||0, base0 = rec.base0||0, iva = rec.iva||0;
  var total = rec.total || _r(base+base0+iva);
  var k = typeof clasificarReceptor==='function' ? clasificarReceptor(rec.idReceptor) : {cl:'REVISAR', why:''};
  var c = {
    id: typeof nId==='function' ? nId(activeCli.contData.compras) : Date.now(),
    fecha: rec.fecha, prov: rec.prov, provTipo: rec.provTipo||'RUC', provIdent: provIdent,
    num: num, claveAcceso: clave,
    tipoGasto: k.cl==='PERSONAL' ? 'Gasto Personal SRI' : ((opts&&opts.tipoGasto)||'Gasto Operativo'),
    base: base, base0: base0, iva: iva, total: total,
    pago: (opts&&opts.pago)||'Crédito', asientoId: null,
    clasificacion: k.cl, motivoRev: k.why||'', idReceptor: rec.idReceptor||'',
    gastoPersonal: k.cl==='PERSONAL', catPersonal: null,
    origen: rec.origen||'IMPORT', importado: true, exacto: !!rec.exacto,
    lineas: rec.lineas||[], xmlRaw: rec.xmlRaw||null
  };
  activeCli.contData.compras.push(c);
  if(k.cl==='NEGOCIO' && typeof contabilizarCompra==='function') contabilizarCompra(c);
  if(window._impS) window._impS[k.cl] = (window._impS[k.cl]||0)+1;
  if(provIdent && !(activeCli.contData.proveedores||[]).some(function(p){return String(p.ident||'').replace(/\D/g,'')===provIdent;})){
    (activeCli.contData.proveedores = activeCli.contData.proveedores||[]).push({
      id: typeof nId==='function'?nId(activeCli.contData.proveedores):Date.now(),
      tipo: rec.provTipo||'RUC', ident: provIdent, nombre: rec.prov||'',
      nomComercial:'', tel:'', email:'', dir:'', agenteRetencion:false, obligadoContabilidad:false
    });
  }
  return {ok:true, num:num, id:c.id};
};

/* Hook: al adjuntar XML a compra existente, no crear otra */
var _impXmlRec = window.importarXmlFacturasRecibidas;
window.importarXmlFacturasRecibidas = async function(files){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  if(!files || !files.length){ toast('Sin archivos', true); return; }
  var ok=0, dup=0, enrich=0, err=0, cerrados=0;
  window._impS = {NEGOCIO:0, PERSONAL:0, REVISAR:0};
  for(var i=0;i<files.length;i++){
    try{
      var text = await files[i].text();
      var rec = typeof parseFacturaXmlSRI==='function' ? parseFacturaXmlSRI(text) : null;
      if(!rec){ err++; continue; }
      rec.xmlRaw = text;
      rec.origen = 'XML_SRI';
      var r = registrarCompraImportada(rec, {});
      if(r.ok) ok++;
      else if(r.dup){ dup++; if(r.enriched) enrich++; }
      else if(/cerrado/i.test(r.msg||'')) cerrados++;
      else err++;
    }catch(e){ err++; console.warn(e); }
  }
  if(typeof sv==='function') sv();
  if(typeof rCompras==='function') rCompras();
  var st = $('impXmlAutoStatus') || $('impFactResult');
  var msg = 'XML: '+ok+' nuevas · '+dup+' ya existían'+(enrich?' ('+enrich+' enriquecidas con detalle)':'')+(cerrados?' · '+cerrados+' mes cerrado':'')+(err?' · '+err+' error':'');
  if(st) st.textContent = msg;
  toast(msg, !ok && !enrich);
};

/* ========== 7. NAV: formularios abren el correcto + preview btn ========== */
var _nav49 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav49==='function' ? _nav49.apply(this, arguments) : undefined;
  if(s==='cFormSRI'){
    setTimeout(function(){
      try{
        if(typeof initFormSRI==='function') initFormSRI();
        // Si viene de IVA mensual, preferir F104; si de renta implícito F102
      }catch(err){}
    }, 40);
  }
  if(s==='cIva'){
    setTimeout(function(){
      // Asegurar enlace a formularios
      var sec = $('sec-cIva');
      if(sec && !$('btnAbrirF104')){
        var b = document.createElement('button');
        b.id = 'btnAbrirF104';
        b.className = 'btn btn-n btn-sm ml-2';
        b.innerHTML = '<i class="fas fa-file-contract"></i> Abrir Formulario 104';
        b.onclick = function(){
          navCli(null,'cFormSRI');
          setTimeout(function(){
            var sel = $('sriFormSel');
            if(sel){
              // elegir F104 si existe
              for(var i=0;i<sel.options.length;i++){
                if(/^F104/.test(sel.options[i].value)){ sel.value=sel.options[i].value; break; }
              }
              if(typeof renderFormSRI==='function') renderFormSRI();
            }
          }, 80);
        };
        var h = sec.querySelector('h2');
        if(h) h.appendChild(b);
      }
    }, 50);
  }
  if(s==='cFact'){
    setTimeout(ensureTxtPreviewBtn, 60);
  }
  if(s==='cDash'){
    setTimeout(function(){ try{ mostrarBannerNormativo(); }catch(e){} }, 50);
  }
  return r;
};

// También al entrar al cliente
var _entrar49 = window.entrarCliente;
window.entrarCliente = function(){
  var r = typeof _entrar49==='function' ? _entrar49.apply(this, arguments) : undefined;
  setTimeout(function(){ try{ mostrarBannerNormativo(); ensureTxtPreviewBtn(); }catch(e){} }, 250);
  return r;
};

console.log('JAVTEFA v6.49 OK — Formularios SRI PDF · ISD→F102.851 · Oblig.Cont respeta ficha · Preview TXT · Anti-dup compras · Mes cerrado');
})();
