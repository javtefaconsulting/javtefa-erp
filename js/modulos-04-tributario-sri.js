/* js/modulos-04-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 14176-14862 ==== */
/* ===== V6.46 · FIX XML/TXT retenciones+ventas · Preview · Situación Inicial ===== */
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var _r = function(x){ return Math.round((+x+Number.EPSILON)*100)/100; };

/* ---------- Helpers XML robustos ---------- */
function xmlGetText(root, tags){
  if(!root) return '';
  for(var i=0;i<tags.length;i++){
    var els = root.getElementsByTagName ? root.getElementsByTagName(tags[i]) : [];
    if(els && els.length && els[0].textContent) return els[0].textContent.trim();
  }
  return '';
}
function xmlNum(s){
  if(s==null||s==='') return 0;
  s = String(s).trim().replace(/[$]/g,'').replace(/\s/g,'');
  if(/,\d{2}$/.test(s) && s.indexOf('.')>=0) s = s.replace(/\./g,'').replace(',','.');
  else if(/,\d{2}$/.test(s)) s = s.replace(',','.');
  else s = s.replace(/,/g,'');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}
function unwrapXmlComprobante(text){
  var xmlStr = text;
  // CDATA dentro de autorizacion
  var cdata = text.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  if(cdata) xmlStr = cdata[1];
  // A veces el XML viene escapado
  if(xmlStr.indexOf('&lt;factura')>=0 || xmlStr.indexOf('&lt;comprobanteRetencion')>=0){
    var ta = document.createElement('textarea');
    ta.innerHTML = xmlStr;
    xmlStr = ta.value;
  }
  var doc = new DOMParser().parseFromString(xmlStr, 'text/xml');
  // Si es autorizacion, buscar factura / retencion interna
  var auth = doc.getElementsByTagName('autorizacion')[0];
  if(auth){
    var comp = auth.getElementsByTagName('comprobante')[0];
    if(comp && comp.textContent && (comp.textContent.indexOf('<factura')>=0 || comp.textContent.indexOf('<comprobanteRetencion')>=0 || comp.textContent.indexOf('&lt;factura')>=0)){
      var inner = comp.textContent.trim();
      if(inner.indexOf('&lt;')>=0){ var t2=document.createElement('textarea'); t2.innerHTML=inner; inner=t2.value; }
      doc = new DOMParser().parseFromString(inner, 'text/xml');
    }
  }
  return doc;
}
function parseFechaFlex(s){
  if(!s) return new Date().toISOString().slice(0,10);
  s = String(s).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0,10);
  var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m) return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  if(/^\d{8}$/.test(s)) return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
  return s.slice(0,10);
}
/** Códigos IVA SRI: 0=0%, 2=12%, 3=14%, 4=15%, 5=5%, 6=no objeto, 7=exento, 8=diferenciado */
function esIvaGravado(codPct){
  return ['2','3','4','5','8','10'].indexOf(String(codPct)) >= 0;
}
function esIvaCero(codPct){
  return ['0','6','7'].indexOf(String(codPct)) >= 0;
}

/* ---------- Parser factura XML robusto (arregla ceros) ---------- */
window.parseFacturaXmlSRIRobusto = function(text){
  var doc = unwrapXmlComprobante(text);
  var root = doc.getElementsByTagName('factura')[0] || doc.documentElement;
  var infoT = root.getElementsByTagName('infoTributaria')[0] || root;
  var infoF = root.getElementsByTagName('infoFactura')[0] || root;
  var ruc = xmlGetText(infoT, ['ruc']);
  var razon = xmlGetText(infoT, ['razonSocial','nombreComercial']);
  var estab = xmlGetText(infoT, ['estab']) || '001';
  var pto = xmlGetText(infoT, ['ptoEmi']) || '001';
  var sec = xmlGetText(infoT, ['secuencial']) || '';
  var clave = xmlGetText(infoT, ['claveAcceso']) || xmlGetText(doc, ['claveAcceso']);
  var fecha = parseFechaFlex(xmlGetText(infoF, ['fechaEmision']));
  var total = xmlNum(xmlGetText(infoF, ['importeTotal']));
  var totalSin = xmlNum(xmlGetText(infoF, ['totalSinImpuestos']));
  var cliente = xmlGetText(infoF, ['razonSocialComprador']);
  var ident = xmlGetText(infoF, ['identificacionComprador']);
  var base15=0, base0=0, iva=0;
  // totalConImpuestos / totalImpuesto
  var impuestos = root.getElementsByTagName('totalImpuesto');
  if(!impuestos.length) impuestos = doc.getElementsByTagName('totalImpuesto');
  for(var i=0;i<impuestos.length;i++){
    var it = impuestos[i];
    var cod = xmlGetText(it, ['codigo']); // 2 = IVA
    var codPct = xmlGetText(it, ['codigoPorcentaje']);
    var base = xmlNum(xmlGetText(it, ['baseImponible']));
    var val = xmlNum(xmlGetText(it, ['valor']));
    if(cod === '2' || cod === '' || !cod){
      if(esIvaGravado(codPct) || (val>0 && !esIvaCero(codPct))){
        base15 += base; iva += val;
      } else {
        base0 += base;
      }
    }
  }
  // Fallback desde detalles si totales vacíos
  if(base15===0 && base0===0){
    var dets = root.getElementsByTagName('detalle');
    for(var d=0;d<dets.length;d++){
      var det = dets[d];
      var totLin = xmlNum(xmlGetText(det, ['precioTotalSinImpuesto']));
      var imps = det.getElementsByTagName('impuesto');
      var tieneIva = false;
      for(var j=0;j<imps.length;j++){
        var cp = xmlGetText(imps[j], ['codigoPorcentaje']);
        var iv = xmlNum(xmlGetText(imps[j], ['valor']));
        if(esIvaGravado(cp) || iv>0){ tieneIva=true; iva+=iv; }
      }
      if(tieneIva) base15 += totLin; else base0 += totLin;
    }
  }
  if(base15===0 && base0===0 && totalSin>0){
    if(iva>0) base15 = totalSin; else base0 = totalSin;
  }
  if(iva===0 && base15>0) iva = _r(base15 * 0.15);
  if(!total) total = _r(base15 + base0 + iva);
  if(base15===0 && base0===0 && total>0){
    // último recurso: derivar de total e iva
    if(iva>0){ base15 = _r(total - iva); }
    else base0 = total;
  }
  var lineas = [];
  var dets2 = root.getElementsByTagName('detalle');
  for(var k=0;k<dets2.length;k++){
    var dd = dets2[k];
    var cant = xmlNum(xmlGetText(dd, ['cantidad'])) || 1;
    var pvp = xmlNum(xmlGetText(dd, ['precioUnitario']));
    var totL = xmlNum(xmlGetText(dd, ['precioTotalSinImpuesto'])) || _r(cant*pvp);
    lineas.push({
      nom: xmlGetText(dd, ['descripcion']) || 'Ítem',
      cant: cant, pvp: pvp, precio: pvp, total: totL,
      codigo: xmlGetText(dd, ['codigoPrincipal']) || ''
    });
  }
  var num = estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  return {
    fecha: fecha, prov: razon||'Proveedor XML', provIdent: ruc,
    provTipo: (ruc||'').length===13?'RUC':'CEDULA',
    cliente: cliente||'Cliente', ident: ident||'',
    tipoId: ident==='9999999999999'?'CONSUMIDOR_FINAL':((ident||'').length===13?'RUC':'CEDULA'),
    num: num, estab: estab, ptoEmi: pto, codDoc: '01',
    claveAcceso: clave||'', nroAuth: clave||'',
    base: _r(base15), base0: _r(base0), iva: _r(iva), total: _r(total),
    lineas: lineas, origen: 'XML_SRI',
    idReceptor: ident, tipoDoc: 'Factura'
  };
};

// Override parseFacturaXmlSRI
var _oldParse = window.parseFacturaXmlSRI;
window.parseFacturaXmlSRI = function(xmlStr){
  try {
    var rec = parseFacturaXmlSRIRobusto(xmlStr);
    // Si robusto dio ceros, intentar el original
    if((!rec.base && !rec.base0 && !rec.iva && !rec.total) && typeof _oldParse === 'function'){
      try {
        var old = _oldParse(xmlStr);
        if(old && (old.base || old.total)) return old;
      } catch(e){}
    }
    return rec;
  } catch(e){
    if(typeof _oldParse === 'function') return _oldParse(xmlStr);
    throw e;
  }
};

/* ---------- Preview + import ventas XML ---------- */
window._xmlVentasPendientes = null;

window.previsualizarXmlVentasSRI = async function(){
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('impXmlEmitidos');
  if(!inp || !inp.files || !inp.files.length){ toast('Seleccione uno o más XML', true); return; }
  var rows = [];
  var list = [];
  for(var i=0;i<inp.files.length;i++){
    try{
      var text = await inp.files[i].text();
      var rec = parseFacturaXmlSRI(text);
      rec._fileName = inp.files[i].name;
      rec.xmlRaw = text;
      list.push(rec);
      var ok = (rec.total>0 || rec.base>0 || rec.iva>0);
      rows.push('<tr class="'+(ok?'':'bg-red-50')+'">'+
        '<td class="text-xs">'+rec._fileName+'</td>'+
        '<td class="text-xs font-mono">'+(rec.num||'—')+'</td>'+
        '<td class="text-xs">'+(rec.fecha||'')+'</td>'+
        '<td class="text-xs">'+(rec.cliente||rec.prov||'')+'</td>'+
        '<td class="text-right">'+((window.fM?fM(rec.base):rec.base.toFixed(2)))+'</td>'+
        '<td class="text-right">'+((window.fM?fM(rec.base0):rec.base0.toFixed(2)))+'</td>'+
        '<td class="text-right">'+((window.fM?fM(rec.iva):rec.iva.toFixed(2)))+'</td>'+
        '<td class="text-right font-semibold">'+((window.fM?fM(rec.total):rec.total.toFixed(2)))+'</td>'+
        '<td>'+(ok?'<span class="badge b-ok">OK</span>':'<span class="badge b-e">Ceros</span>')+'</td></tr>');
    }catch(err){
      rows.push('<tr class="bg-red-50"><td colspan="9" class="text-xs text-red-700">Error: '+inp.files[i].name+' — '+err.message+'</td></tr>');
    }
  }
  window._xmlVentasPendientes = list;
  var box = $('impXmlPreviewBox');
  if(box){
    box.classList.remove('hidden');
    box.innerHTML = '<div class="p-3 rounded-lg border border-sky-200 bg-white">'+
      '<p class="text-xs font-bold text-navy-800 mb-2"><i class="fas fa-eye"></i> Previsualización ('+list.length+' archivo(s)) — revise bases e IVA antes de confirmar</p>'+
      '<div class="overflow-x-auto max-h-56 overflow-y-auto"><table class="tbl text-xs"><thead><tr>'+
      '<th>Archivo</th><th>N°</th><th>Fecha</th><th>Cliente</th><th>Base 15%</th><th>Base 0%</th><th>IVA</th><th>Total</th><th></th></tr></thead><tbody>'+
      rows.join('')+'</tbody></table></div>'+
      '<div class="flex gap-2 mt-3">'+
      '<button class="btn btn-g btn-sm" onclick="confirmarImportXmlVentas()"><i class="fas fa-check"></i> Confirmar e importar</button>'+
      '<button class="btn btn-o btn-sm" onclick="document.getElementById(\'impXmlPreviewBox\').classList.add(\'hidden\');window._xmlVentasPendientes=null">Cancelar</button>'+
      '</div>'+
      '<p class="text-[10px] text-slate-500 mt-2">Si aparecen ceros, el XML puede estar incompleto: use el TXT de «Comprobantes emitidos» del SRI.</p></div>';
  }
  toast('Previsualización lista — confirme para importar');
};

window.confirmarImportXmlVentas = function(){
  if(!activeCli || !window._xmlVentasPendientes){ toast('Nada que importar', true); return; }
  if(typeof ensure==='function') ensure(activeCli);
  var n=0, skip=0, zero=0;
  window._xmlVentasPendientes.forEach(function(rec){
    var clave = rec.claveAcceso || '';
    var num = rec.num || '';
    if((activeCli.contData.ventas||[]).some(function(v){ return (clave && v.claveAcceso===clave) || v.num===num; })){ skip++; return; }
    if(!rec.total && !rec.base && !rec.iva){ zero++; }
    var ventaId = typeof nId==='function' ? nId(activeCli.contData.ventas) : Date.now()+n;
    activeCli.contData.ventas.push({
      id: ventaId, fecha: rec.fecha, cliente: rec.cliente||'Cliente', ident: rec.ident||'',
      tipoId: rec.tipoId||'CEDULA', num: num, estab: rec.estab||'001', ptoEmi: rec.ptoEmi||'001', codDoc:'01',
      base: rec.base, base0: rec.base0, iva: rec.iva, total: rec.total,
      pago: 'Importado SRI', cobrado: rec.total, lineas: rec.lineas||[],
      estado: 'EMITIDA', claveAcceso: clave, nroAuth: rec.nroAuth||clave, origenImport: 'XML_SRI'
    });
    try{
      if(typeof postAsiento==='function' && rec.total>0){
        postAsiento(rec.fecha, 'Venta XML SRI '+num, [
          {cuenta:'Caja', debe:rec.total, haber:0},
          {cuenta:'Ventas', debe:0, haber:_r(rec.base+rec.base0)},
          {cuenta:'IVA por Pagar', debe:0, haber:rec.iva}
        ].filter(function(l){ return l.debe||l.haber; }), 'venta-'+ventaId);
      }
    }catch(e){}
    n++;
  });
  if(typeof sv==='function') sv();
  if(typeof rVentas==='function') rVentas();
  window._xmlVentasPendientes = null;
  var box = $('impXmlPreviewBox'); if(box) box.classList.add('hidden');
  var st = $('impEmitStatus');
  if(st) st.textContent = 'XML: '+n+' importadas · '+skip+' duplicadas · '+zero+' con valores en cero';
  toast(n ? ('Importadas '+n+' ventas'+(zero?' ('+zero+' con ceros)':'')) : 'Sin nuevas ventas', !n);
  if(typeof bit==='function') bit('Importó XML ventas', n+'');
};

// importarXmlVentasSRI: si se pide directo, primero parsea robusto
var _impXmlV = window.importarXmlVentasSRI;
window.importarXmlVentasSRI = async function(directo){
  // Por defecto previsualizar
  if(!directo){
    return previsualizarXmlVentasSRI();
  }
  // Carga directa con parser robusto
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('impXmlEmitidos');
  if(!inp||!inp.files||!inp.files.length){ toast('Seleccione XML', true); return; }
  window._xmlVentasPendientes = [];
  for(var i=0;i<inp.files.length;i++){
    try{
      var text = await inp.files[i].text();
      var rec = parseFacturaXmlSRI(text);
      rec.xmlRaw = text;
      window._xmlVentasPendientes.push(rec);
    }catch(e){ console.warn(e); }
  }
  confirmarImportXmlVentas();
};

/* ---------- Retenciones: parser + import + preview robustos ---------- */
window.parseRetencionXmlSRI = function(text){
  var doc = unwrapXmlComprobante(text);
  var root = doc.getElementsByTagName('comprobanteRetencion')[0] || doc.documentElement;
  var infoT = root.getElementsByTagName('infoTributaria')[0] || root;
  var infoR = root.getElementsByTagName('infoCompRetencion')[0] || root;
  var clave = xmlGetText(infoT, ['claveAcceso']) || xmlGetText(doc, ['claveAcceso']);
  var fecha = parseFechaFlex(xmlGetText(infoR, ['fechaEmision']) || xmlGetText(root, ['fechaEmision']));
  var estab = xmlGetText(infoT, ['estab']) || '001';
  var pto = xmlGetText(infoT, ['ptoEmi']) || '001';
  var sec = xmlGetText(infoT, ['secuencial']) || '';
  var num = estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  var emisor = xmlGetText(infoT, ['razonSocial']);
  var rucEmisor = xmlGetText(infoT, ['ruc']);
  var sujeto = xmlGetText(infoR, ['razonSocialSujetoRetenido','razonSocialComprador']);
  var idSujeto = xmlGetText(infoR, ['identificacionSujetoRetenido','identificacionComprador']);
  var periodo = xmlGetText(infoR, ['periodoFiscal']);
  var retIva=0, retRenta=0, retIsd=0, baseIva=0, baseRenta=0, baseIsd=0;
  var detalles = [];
  var imps = root.getElementsByTagName('impuesto');
  if(!imps.length) imps = doc.getElementsByTagName('impuesto');
  if(!imps.length) imps = root.getElementsByTagName('retencion');
  for(var i=0;i<imps.length;i++){
    var node = imps[i];
    var cod = xmlGetText(node, ['codigo','codigoImpuesto']);
    var codRet = xmlGetText(node, ['codigoRetencion']);
    var base = xmlNum(xmlGetText(node, ['baseImponible']));
    var porc = xmlNum(xmlGetText(node, ['porcentajeRetener','porcentaje']));
    var val = xmlNum(xmlGetText(node, ['valorRetenido','valor']));
    var esIsd = /isd/i.test(codRet+cod) || (porc===5 && /isd|divisas/i.test(text.slice(0,800)));
    if(cod==='2' || /iva/i.test(codRet)){ retIva+=val; baseIva+=base; }
    else if(esIsd || codRet==='ISD'){ retIsd+=val; baseIsd+=base; }
    else { retRenta+=val; baseRenta+=base; }
    detalles.push({cod:cod, codRet:codRet, base:base, porc:porc, valor:val});
  }
  var docNum = xmlGetText(root, ['numDocSustento','numeroDocSustento']);
  var base = baseIva || baseRenta || baseIsd || detalles.reduce(function(s,d){return s+d.base;},0);
  var tipo = 'Retención recibida (sobre venta)';
  try{
    var rucCli = (activeCli && (activeCli.ident||activeCli.ruc||'')) || '';
    if(rucCli && rucEmisor && String(rucEmisor).indexOf(String(rucCli).slice(0,10))===0)
      tipo = 'Retención emitida (sobre compra)';
  }catch(e){}
  var impuesto = retIsd && !retIva && !retRenta ? 'ISD' : (retIva && retRenta ? 'AMBOS' : (retIva ? 'IVA' : 'RENTA'));
  return {
    fecha:fecha, num:num, claveAcceso:clave, nroAuth:clave,
    emisor:emisor, rucEmisor:rucEmisor,
    contraparte: sujeto||emisor, ident: idSujeto||rucEmisor,
    tipo:tipo, impuesto:impuesto, periodo:periodo,
    base:base, baseIva:baseIva, baseRenta:baseRenta, baseIsd:baseIsd,
    retIva:retIva, retRenta:retRenta+retIsd, retIsd:retIsd,
    totalRet: _r(retIva+retRenta+retIsd),
    docSustento:docNum, detalles:detalles, xmlRaw:text, origen:'XML'
  };
};

function registrarRetImportadaFix(rec){
  if(!activeCli) return {ok:false, msg:'Sin cliente'};
  try{ if(typeof ensure==='function') ensure(activeCli); }catch(e){}
  if(!activeCli.contData.retenciones) activeCli.contData.retenciones = [];
  var existe = activeCli.contData.retenciones.find(function(r){
    return (rec.claveAcceso && r.claveAcceso===rec.claveAcceso) ||
      (r.num===rec.num && r.fecha===rec.fecha && r.ident===rec.ident);
  });
  if(existe){
    Object.keys(rec).forEach(function(k){ if(rec[k]!=null) existe[k]=rec[k]; });
    return {ok:true, updated:true};
  }
  var id = typeof nId==='function' ? nId(activeCli.contData.retenciones) : Date.now();
  rec.id = id;
  activeCli.contData.retenciones.push(rec);
  try{
    if(typeof postAsiento==='function' && rec.totalRet>0){
      var recibida = /recibida/i.test(rec.tipo||'');
      if(recibida){
        postAsiento(rec.fecha, 'Retención recibida importada '+(rec.num||''), [
          {cuenta:'Retención IVA a Favor', debe:rec.retIva||0, haber:0},
          {cuenta:'Retención Renta a Favor', debe:rec.retRenta||0, haber:0},
          {cuenta:'Cuentas por Cobrar', debe:0, haber:rec.totalRet}
        ].filter(function(l){return l.debe||l.haber;}), 'ret-'+id);
      } else {
        postAsiento(rec.fecha, 'Retención emitida importada '+(rec.num||''), [
          {cuenta:'Cuentas por Pagar', debe:rec.totalRet, haber:0},
          {cuenta:'Retención IVA por Pagar', debe:0, haber:rec.retIva||0},
          {cuenta:'Retención Renta por Pagar', debe:0, haber:rec.retRenta||0}
        ].filter(function(l){return l.debe||l.haber;}), 'ret-'+id);
      }
    }
  }catch(e){}
  return {ok:true};
}

window.importarXmlRetenciones = async function(fileList){
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('retXmlFiles');
  var files = fileList && fileList.length ? fileList : (inp && inp.files);
  if(!files || !files.length){ toast('Seleccione XML de retención', true); return; }
  var ok=0, upd=0, err=0;
  for(var i=0;i<files.length;i++){
    try{
      var text = await files[i].text();
      var rec = parseRetencionXmlSRI(text);
      var r = registrarRetImportadaFix(rec);
      if(r.ok && r.updated) upd++;
      else if(r.ok) ok++;
      else err++;
    }catch(e){ err++; console.warn(e); }
  }
  if(typeof sv==='function') sv();
  if(typeof rRet==='function') rRet();
  var st = $('retImpStatus');
  if(st) st.textContent = 'XML: '+ok+' nuevas · '+upd+' actualizadas · '+err+' errores';
  if(typeof bit==='function') bit('Importó XML retenciones', (ok+upd)+'');
  toast(ok||upd ? ('Retenciones: '+ok+' nuevas, '+upd+' actualizadas') : 'No se importaron', !(ok||upd));
  if(inp) inp.value = '';
};
window._retXmlDrop = function(ev){
  var files = ev.dataTransfer && ev.dataTransfer.files;
  if(!files||!files.length) return;
  var xmls = [].filter.call(files, function(f){ return /\.xml$/i.test(f.name) || (f.type&&f.type.indexOf('xml')>=0); });
  if(!xmls.length){ toast('Suelte archivos .xml', true); return; }
  importarXmlRetenciones(xmls);
};

window.previsualizarXmlRetenciones = async function(){
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('retXmlFiles');
  // Also allow selecting via a temp input if none selected
  if(!inp || !inp.files || !inp.files.length){
    toast('Seleccione XML en el recuadro de retenciones (clic en el área de arrastre)', true);
    if(inp) inp.click();
    return;
  }
  var rows = [], list = [];
  for(var i=0;i<inp.files.length;i++){
    try{
      var text = await inp.files[i].text();
      var rec = parseRetencionXmlSRI(text);
      rec._fileName = inp.files[i].name;
      list.push(rec);
      rows.push('<tr><td class="text-xs">'+rec._fileName+'</td><td class="text-xs font-mono">'+(rec.num||'')+'</td>'+
        '<td class="text-xs">'+(rec.fecha||'')+'</td><td class="text-xs">'+(rec.contraparte||'')+'</td>'+
        '<td class="text-right">'+(window.fM?fM(rec.base):rec.base)+'</td>'+
        '<td class="text-right">'+(window.fM?fM(rec.retIva):rec.retIva)+'</td>'+
        '<td class="text-right">'+(window.fM?fM(rec.retRenta):rec.retRenta)+'</td>'+
        '<td class="text-right font-semibold">'+(window.fM?fM(rec.totalRet):rec.totalRet)+'</td>'+
        '<td class="text-xs">'+((rec.tipo||'').indexOf('recibida')>=0?'Recibida':'Emitida')+'</td></tr>');
    }catch(e){
      rows.push('<tr class="bg-red-50"><td colspan="9" class="text-xs">Error '+inp.files[i].name+': '+e.message+'</td></tr>');
    }
  }
  window._xmlRetPendientes = list;
  var st = $('retImpStatus');
  if(st){
    st.innerHTML = '<div class="mt-2 p-2 border rounded-lg bg-white overflow-x-auto">'+
      '<p class="text-xs font-bold mb-1">Previsualización retenciones ('+list.length+')</p>'+
      '<table class="tbl text-xs"><thead><tr><th>Archivo</th><th>N°</th><th>Fecha</th><th>Contraparte</th><th>Base</th><th>Ret IVA</th><th>Ret Renta</th><th>Total</th><th>Tipo</th></tr></thead><tbody>'+
      rows.join('')+'</tbody></table>'+
      '<button class="btn btn-g btn-sm mt-2" onclick="confirmarImportXmlRet()"><i class="fas fa-check"></i> Confirmar importación</button> '+
      '<button class="btn btn-o btn-sm mt-2" onclick="window._xmlRetPendientes=null;document.getElementById(\'retImpStatus\').textContent=\'\'">Cancelar</button></div>';
  }
};

window.confirmarImportXmlRet = function(){
  if(!window._xmlRetPendientes) return;
  var ok=0, upd=0;
  window._xmlRetPendientes.forEach(function(rec){
    var r = registrarRetImportadaFix(rec);
    if(r.ok && r.updated) upd++; else if(r.ok) ok++;
  });
  window._xmlRetPendientes = null;
  if(typeof sv==='function') sv();
  if(typeof rRet==='function') rRet();
  var st = $('retImpStatus');
  if(st) st.textContent = 'Importadas: '+ok+' nuevas · '+upd+' actualizadas';
  toast('Retenciones importadas: '+(ok+upd));
};

window.importarTxtRetenciones = async function(){
  if(!activeCli){ toast('Entre a un cliente primero', true); return; }
  var inp = $('retTxtFile');
  if(!inp || !inp.files || !inp.files[0]){ toast('Seleccione TXT/CSV de retenciones', true); return; }
  var text = await window._leerTxtVarios(inp);
  var lines = text.split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  if(!lines.length){ toast('Archivo vacío', true); return; }
  var sep = '\t';
  if((lines[0].match(/;/g)||[]).length>=3) sep=';';
  else if((lines[0].match(/,/g)||[]).length>=3) sep=',';
  var rows = lines.map(function(l){ return l.split(sep).map(function(c){ return c.trim().replace(/^"|"$/g,''); }); });
  var head = rows[0].map(function(h){ return h.toLowerCase(); });
  var isHead = /fecha|clave|ruc|base|reten|comprobante/.test(head.join(' '));
  var start = isHead ? 1 : 0;
  function col(names){
    for(var i=0;i<names.length;i++){
      var j = head.findIndex(function(h){ return h.indexOf(names[i])>=0; });
      if(j>=0) return j;
    }
    return -1;
  }
  var iF = isHead ? col(['fecha']) : 0;
  var iClave = isHead ? col(['clave','acceso','autoriz']) : -1;
  var iNum = isHead ? col(['secuencial','numero','nro','comprobante']) : -1;
  var iNom = isHead ? col(['razon','nombre','sujeto','contraparte']) : -1;
  var iIdent = isHead ? col(['ruc','cedula','identif']) : -1;
  var iBase = isHead ? col(['base']) : -1;
  var iVal = isHead ? col(['valor reten','retenido','valor']) : -1;
  var iImp = isHead ? col(['impuesto','concepto']) : -1;
  var ok = 0;
  for(var r=start;r<rows.length;r++){
    var p = rows[r]; if(!p||!p.length) continue;
    var clave = iClave>=0 ? p[iClave] : (p.find(function(x){ return /^\d{49}$/.test(x); })||'');
    var fecha = parseFechaFlex(iF>=0 ? p[iF] : p[0]);
    var num = iNum>=0 ? p[iNum] : '';
    var nom = iNom>=0 ? p[iNom] : 'Contraparte';
    var ident = iIdent>=0 ? p[iIdent] : '';
    var base = iBase>=0 ? xmlNum(p[iBase]) : 0;
    var val = iVal>=0 ? xmlNum(p[iVal]) : 0;
    var imp = (iImp>=0 ? p[iImp] : '').toUpperCase();
    if(!clave && !num && !val) continue;
    var rec = {
      fecha:fecha, num:num, claveAcceso:clave, nroAuth:clave,
      contraparte:nom, ident:ident, tipo:'Retención recibida (sobre venta)',
      impuesto: /ISD/.test(imp)?'ISD':(/IVA/.test(imp)?'IVA':'RENTA'),
      base: base||val, retIva: /IVA/.test(imp)?val:0, retRenta: !/IVA/.test(imp)?val:0,
      totalRet: val||0, origen:'TXT'
    };
    var res = registrarRetImportadaFix(rec);
    if(res.ok) ok++;
  }
  if(typeof sv==='function') sv();
  if(typeof rRet==='function') rRet();
  var st = $('retImpStatus');
  if(st) st.textContent = 'TXT: '+ok+' retenciones procesadas';
  toast(ok ? ('Importadas/actualizadas '+ok+' retenciones') : 'Sin filas nuevas', !ok);
};

/* ---------- SITUACIÓN INICIAL ---------- */
window.rSituacionInicial = function(){
  if(!activeCli) return;
  if(typeof ensure==='function') ensure(activeCli);
  if(!activeCli.contData.situacionInicial) activeCli.contData.situacionInicial = { fecha:'', ejercicio:'2026', saldos:{}, historial:[] };
  var si = activeCli.contData.situacionInicial;
  var cat = activeCli.contData.catalogo || (typeof CAT!=='undefined'?CAT:[]);
  var fechaEl = $('siFecha');
  if(fechaEl && !fechaEl.value) fechaEl.value = si.fecha || (new Date().getFullYear()+'-01-01');
  var ejEl = $('siEjercicio');
  if(ejEl && !ejEl.value) ejEl.value = si.ejercicio || String(new Date().getFullYear());

  function renderGrupo(tipo, containerId, totId){
    var box = $(containerId); if(!box) return 0;
    var cuentas = cat.filter(function(c){ return c.tipo===tipo; });
    var tot = 0;
    box.innerHTML = cuentas.map(function(c){
      var val = +(si.saldos[c.nom]||0);
      tot += val;
      return '<div class="flex items-center gap-2"><label class="text-xs flex-1 truncate" title="'+c.nom+'">'+c.cod+' '+c.nom+'</label>'+
        '<input type="number" step="0.01" class="inp text-xs si-saldo" data-cta="'+c.nom+'" data-tipo="'+tipo+'" value="'+val+'" style="width:100px" oninput="recalcSitIni()"></div>';
    }).join('') || '<p class="text-xs text-slate-400">Sin cuentas</p>';
    var tEl = $(totId); if(tEl) tEl.textContent = (window.fM?fM(tot):tot.toFixed(2));
    return tot;
  }
  var ta = renderGrupo('Activo','siActivos','siTotAct');
  var tp = renderGrupo('Pasivo','siPasivos','siTotPas');
  var tpat = renderGrupo('Patrimonio','siPatrimonio','siTotPat');
  var cuadre = $('siCuadre');
  if(cuadre){
    var ok = Math.abs(ta - (tp+tpat)) < 0.02;
    cuadre.innerHTML = ok
      ? '<span class="text-emerald-700"><i class="fas fa-check-circle"></i> Cuadra: Activo '+ (window.fM?fM(ta):ta.toFixed(2)) +' = Pasivo+Pat. '+(window.fM?fM(tp+tpat):(tp+tpat).toFixed(2))+'</span>'
      : '<span class="text-red-600"><i class="fas fa-exclamation-triangle"></i> No cuadra: Activo '+(window.fM?fM(ta):ta.toFixed(2))+' ≠ Pasivo+Pat. '+(window.fM?fM(tp+tpat):(tp+tpat).toFixed(2))+' (dif. '+(window.fM?fM(ta-tp-tpat):(ta-tp-tpat).toFixed(2))+')</span>';
  }
  // Evolución
  var evo = $('siEvolucion');
  if(evo){
    evo.innerHTML = cat.filter(function(c){ return c.tipo==='Activo'||c.tipo==='Pasivo'||c.tipo==='Patrimonio'; }).map(function(c){
      var ini = +(si.saldos[c.nom]||0);
      var act = 0;
      try{ act = typeof saldoCta==='function' ? Math.abs(saldoCta(c.nom)) : 0; }catch(e){}
      // Para pasivo/patrimonio saldoCta suele ser negativo en debe-haber
      if(c.tipo!=='Activo' && typeof saldoCta==='function'){
        try{ act = Math.abs(saldoCta(c.nom)); }catch(e){}
      }
      var var_ = act - ini;
      var pct = ini ? ((var_/ini)*100).toFixed(1)+'%' : (act?'—':'0%');
      return '<tr><td class="text-xs">'+c.nom+'</td>'+
        '<td class="text-right">'+(window.fM?fM(ini):ini.toFixed(2))+'</td>'+
        '<td class="text-right">'+(window.fM?fM(act):act.toFixed(2))+'</td>'+
        '<td class="text-right '+(var_>0?'text-emerald-600':(var_<0?'text-red-600':''))+'">'+(window.fM?fM(var_):var_.toFixed(2))+'</td>'+
        '<td class="text-right text-xs">'+pct+'</td></tr>';
    }).join('') || '<tr><td colspan="5" class="text-slate-400">Sin datos</td></tr>';
  }
  // Historial
  var hist = $('siHistorial');
  if(hist){
    var h = si.historial || [];
    hist.innerHTML = h.slice().reverse().map(function(x,i){
      return '<tr><td>'+x.fecha+'</td><td>'+x.ejercicio+'</td>'+
        '<td class="text-right">'+(window.fM?fM(x.totAct):x.totAct)+'</td>'+
        '<td class="text-right">'+(window.fM?fM(x.totPas):x.totPas)+'</td>'+
        '<td class="text-right">'+(window.fM?fM(x.totPat):x.totPat)+'</td>'+
        '<td><button class="btn btn-o btn-sm" onclick="cargarSitIniHist('+i+')">Ver</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="text-slate-400 text-sm">Sin aperturas guardadas</td></tr>';
  }
};

window.recalcSitIni = function(){
  var ta=0, tp=0, tpat=0;
  document.querySelectorAll('.si-saldo').forEach(function(inp){
    var v = +inp.value || 0;
    var t = inp.getAttribute('data-tipo');
    if(t==='Activo') ta+=v; else if(t==='Pasivo') tp+=v; else tpat+=v;
  });
  if($('siTotAct')) $('siTotAct').textContent = window.fM?fM(ta):ta.toFixed(2);
  if($('siTotPas')) $('siTotPas').textContent = window.fM?fM(tp):tp.toFixed(2);
  if($('siTotPat')) $('siTotPat').textContent = window.fM?fM(tpat):tpat.toFixed(2);
  var cuadre = $('siCuadre');
  if(cuadre){
    var ok = Math.abs(ta-(tp+tpat))<0.02;
    cuadre.innerHTML = ok
      ? '<span class="text-emerald-700"><i class="fas fa-check-circle"></i> Cuadra</span>'
      : '<span class="text-red-600"><i class="fas fa-exclamation-triangle"></i> Diferencia: '+(window.fM?fM(ta-tp-tpat):(ta-tp-tpat).toFixed(2))+'</span>';
  }
};

window.svSituacionInicial = function(){
  if(!activeCli){ toast('Seleccione cliente', true); return; }
  if(typeof ensure==='function') ensure(activeCli);
  var si = activeCli.contData.situacionInicial = activeCli.contData.situacionInicial || {saldos:{}, historial:[]};
  var fecha = ($('siFecha')&&$('siFecha').value) || new Date().toISOString().slice(0,10);
  var ejercicio = ($('siEjercicio')&&$('siEjercicio').value) || String(new Date().getFullYear());
  var saldos = {};
  var ta=0, tp=0, tpat=0;
  var lineasDebe = [], lineasHaber = [];
  document.querySelectorAll('.si-saldo').forEach(function(inp){
    var cta = inp.getAttribute('data-cta');
    var tipo = inp.getAttribute('data-tipo');
    var v = _r(+inp.value || 0);
    saldos[cta] = v;
    if(v<=0) return;
    if(tipo==='Activo'){ ta+=v; lineasDebe.push({cuenta:cta, debe:v, haber:0}); }
    else if(tipo==='Pasivo'){ tp+=v; lineasHaber.push({cuenta:cta, debe:0, haber:v}); }
    else { tpat+=v; lineasHaber.push({cuenta:cta, debe:0, haber:v}); }
  });
  if(Math.abs(ta-(tp+tpat))>=0.02){
    if(!confirm('El asiento no cuadra (dif. '+_r(ta-tp-tpat)+'). ¿Guardar de todos modos?')) return;
  }
  si.fecha = fecha; si.ejercicio = ejercicio; si.saldos = saldos;
  // Eliminar asiento de apertura anterior del mismo ejercicio
  if(si.asientoId){
    activeCli.contData.asientos = (activeCli.contData.asientos||[]).filter(function(a){ return a.id!==si.asientoId; });
  }
  var lineas = lineasDebe.concat(lineasHaber);
  if(lineas.length && typeof postAsiento==='function'){
    si.asientoId = postAsiento(fecha, 'ASIENTO DE APERTURA · Situación inicial '+ejercicio, lineas, 'apertura-'+ejercicio);
  }
  si.historial = si.historial || [];
  si.historial.push({ fecha:fecha, ejercicio:ejercicio, totAct:ta, totPas:tp, totPat:tpat, saldos:Object.assign({},saldos) });
  if(typeof sv==='function') sv();
  if(typeof bit==='function') bit('Situación inicial', ejercicio+' · Act '+ta);
  toast('Situación inicial guardada · asiento de apertura generado');
  rSituacionInicial();
  try{ if(typeof rBG==='function') rBG(); if(typeof rDiario==='function') rDiario(); }catch(e){}
};

window.cargarPlantillaSitIni = function(){
  document.querySelectorAll('.si-saldo').forEach(function(inp){
    var cta = (inp.getAttribute('data-cta')||'').toLowerCase();
    if(cta.indexOf('caja')>=0) inp.value = '500';
    else if(cta.indexOf('banco')>=0) inp.value = '2000';
    else if(cta.indexOf('inventario')>=0) inp.value = '1500';
    else if(cta.indexOf('capital')>=0) inp.value = '4000';
    else inp.value = '0';
  });
  recalcSitIni();
  toast('Plantilla de ejemplo cargada — ajuste los valores reales');
};

window.cargarSitIniHist = function(idxRev){
  if(!activeCli||!activeCli.contData.situacionInicial) return;
  var h = activeCli.contData.situacionInicial.historial||[];
  var x = h[h.length-1-idxRev];
  if(!x) return;
  activeCli.contData.situacionInicial.saldos = Object.assign({}, x.saldos||{});
  activeCli.contData.situacionInicial.fecha = x.fecha;
  activeCli.contData.situacionInicial.ejercicio = x.ejercicio;
  rSituacionInicial();
  toast('Cargada apertura '+x.ejercicio);
};

// Hook nav
var _nav = window.navCli;
window.navCli = function(e, s){
  var r = typeof _nav==='function' ? _nav.apply(this, arguments) : undefined;
  if(s==='cSitIni') setTimeout(function(){ try{ rSituacionInicial(); }catch(err){ console.error(err);} }, 40);
  if(s==='cRet') setTimeout(function(){
    var f=$('rtFecha'); if(f&&!f.value) f.value=new Date().toISOString().slice(0,10);
    try{ if(typeof rRet==='function') rRet(); }catch(err){}
  }, 30);
  return r;
};

console.log('JAVTEFA v6.48 OK — XML robusto · Preview ventas/retenciones · Situación Inicial');
})();
