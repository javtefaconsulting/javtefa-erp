/* js/modulos-24-contabilidad.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 20298-20773 ==== */
/* ===== JAVTEFA ERP v9.0 · MÓDULO CONFIANZA DEL CONTRIBUYENTE =====
   Implementación priorizada de las 10 recomendaciones de control interno,
   trazabilidad y cumplimiento normativo Ecuador 2026.
   Orden de prioridad (impacto en confianza + riesgo normativo):
   1. Bitácora inalterable con hash y antes/después
   2. Cierre de mes bloqueado + checklist pre-cierre
   3. Panel de salud normativa (semáforo)
   4. Roles, doble validación y periodos protegidos
   5. Respaldo automático y paquete de auditoría
   6. Portal de transparencia del cliente
   7. Automatización contable reforzada y documentada
   8. Seguridad de la información y LOPDP
   9. Documentación / evidencia de cumplimiento (PDF)
  10. Mensaje de confianza visible al contribuyente
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };
var esc = function(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]}); };

/* ========== 1. BITÁCORA INALTERABLE ========== */
function hashSimple(str){
  var h = 2166136261;
  for(var i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}
window.bitAudit = function(accion, detalle, extra){
  try{
    if(typeof db === 'undefined' || !db) return;
    db.bitacora = db.bitacora || [];
    var prev = db.bitacora.length ? (db.bitacora[db.bitacora.length-1].hash || '') : 'GENESIS';
    var entry = {
      id: Date.now() + Math.random().toString(36).slice(2,7),
      fh: new Date().toISOString(),
      usuario: (typeof curUser !== 'undefined' ? curUser : 'sistema'),
      rol: (typeof curRole !== 'undefined' ? curRole : ''),
      accion: String(accion || ''),
      detalle: String(detalle || ''),
      clienteId: (typeof activeCli !== 'undefined' && activeCli) ? activeCli.id : null,
      clienteNombre: (typeof activeCli !== 'undefined' && activeCli) ? activeCli.nombre : null,
      before: extra && extra.before ? extra.before : null,
      after: extra && extra.after ? extra.after : null,
      motivo: extra && extra.motivo ? extra.motivo : '',
      prevHash: prev
    };
    entry.hash = hashSimple(prev + entry.fh + entry.usuario + entry.accion + entry.detalle + JSON.stringify(entry.before) + JSON.stringify(entry.after));
    db.bitacora.push(entry);
    // Mantener tamaño razonable
    if(db.bitacora.length > 5000) db.bitacora = db.bitacora.slice(-4000);
    if(typeof sv === 'function') try{ sv(); }catch(e){}
  }catch(e){ console.warn('bitAudit', e); }
};
// Envolver bit() existente
var _bitOrig = window.bit;
window.bit = function(accion, detalle){
  window.bitAudit(accion, detalle);
  if(typeof _bitOrig === 'function') return _bitOrig.apply(this, arguments);
};

window.verificarIntegridadBitacora = function(){
  if(!db || !db.bitacora || !db.bitacora.length) return { ok: true, msg: 'Sin registros' };
  var prev = 'GENESIS', rotos = 0;
  db.bitacora.forEach(function(e, i){
    if(e.prevHash && e.prevHash !== prev) rotos++;
    var h = hashSimple((e.prevHash||prev) + e.fh + e.usuario + e.accion + e.detalle + JSON.stringify(e.before) + JSON.stringify(e.after));
    if(e.hash && e.hash !== h) rotos++;
    prev = e.hash || prev;
  });
  return { ok: rotos === 0, rotos: rotos, total: db.bitacora.length };
};

/* ========== 2. CIERRE DE MES BLOQUEADO + CHECKLIST ========== */
window.periodoCerrado = function(anioMes){
  if(!activeCli || !activeCli.contData) return false;
  var L = activeCli.contData.cierres || [];
  return L.some(function(c){ return c.periodo === anioMes && c.bloqueado !== false; });
};
window.protegerPeriodoCerrado = function(fecha){
  if(!fecha) return true;
  var am = String(fecha).slice(0,7);
  if(window.periodoCerrado(am)){
    if(typeof toast === 'function') toast('Periodo ' + am + ' está CERRADO. No se permiten cambios. Solicite reapertura al administrador.', true);
    return false;
  }
  return true;
};
window.checklistPreCierre = function(anio, mes){
  if(!activeCli) return [];
  var am = anio + '-' + String(mes).padStart(2,'0');
  var d = activeCli.contData;
  var items = [];
  var vs = (d.ventas||[]).filter(function(v){ return String(v.fecha||'').slice(0,7)===am && v.estado!=='ANULADA'; });
  var cs = (d.compras||[]).filter(function(g){ return String(g.fecha||'').slice(0,7)===am; });
  var as = (d.asientos||[]).filter(function(a){ return String(a.fecha||'').slice(0,7)===am; });
  // 1. Asientos descuadrados
  var desc = as.filter(function(a){
    var td=0,th=0; (a.detalle||[]).forEach(function(l){ td+=+l.debe||0; th+=+l.haber||0; });
    return Math.abs(r2(td)-r2(th)) > 0.02;
  });
  items.push({ id:'cuadre', ok: desc.length===0, nivel: desc.length?'ALTA':'OK', txt: desc.length ? desc.length+' asiento(s) descuadrado(s)' : 'Todos los asientos cuadran' });
  // 2. Ventas sin clave / ambiente pruebas
  var sinClave = vs.filter(function(v){ return !String(v.claveAcceso||v.nroAuth||'').replace(/\D/g,'').length; });
  items.push({ id:'clave', ok: sinClave.length===0, nivel: sinClave.length?'MEDIA':'OK', txt: sinClave.length ? sinClave.length+' venta(s) sin clave de acceso' : 'Ventas con clave de acceso' });
  // 3. IVA cuadre en ventas
  var ivaMal = vs.filter(function(v){
    var b=+v.base||0, b0=+v.base0||0, iv=+v.iva||0, t=+v.total||0;
    return Math.abs(r2(b+b0+iv)-r2(t)) > 0.02;
  });
  items.push({ id:'iva', ok: ivaMal.length===0, nivel: ivaMal.length?'ALTA':'OK', txt: ivaMal.length ? ivaMal.length+' venta(s) con base+IVA ≠ total' : 'IVA de ventas cuadra' });
  // 4. Retenciones pendientes de valores
  var retPend = (d.retenciones||[]).filter(function(r){ return String(r.fecha||'').slice(0,7)===am && r.pendienteValores; });
  items.push({ id:'ret', ok: retPend.length===0, nivel: retPend.length?'ALTA':'OK', txt: retPend.length ? retPend.length+' retención(es) sin valores' : 'Retenciones con valores' });
  // 5. Compras por clasificar
  var rev = cs.filter(function(g){ return g.clasificacion==='REVISAR' || (!g.clasificacion && !g.gastoPersonal); });
  items.push({ id:'clasif', ok: rev.length===0, nivel: rev.length?'MEDIA':'OK', txt: rev.length ? rev.length+' compra(s) pendientes de clasificar' : 'Compras clasificadas' });
  // 6. Bancarización
  var banc = cs.filter(function(g){ return r2(g.total)>500 && /efectivo/i.test(String(g.pago||'')); });
  items.push({ id:'banc', ok: banc.length===0, nivel: banc.length?'MEDIA':'OK', txt: banc.length ? banc.length+' compra(s) >$500 en efectivo (bancarización)' : 'Bancarización OK' });
  // 7. Asientos de compras/ventas generados
  var sinAsientoV = vs.filter(function(v){ return !v.asientoId; });
  var sinAsientoC = cs.filter(function(g){
    var cl = (typeof clasifDe==='function') ? clasifDe(g) : (g.clasificacion||'NEGOCIO');
    return cl==='NEGOCIO' && !g.asientoId && r2(g.total)>0;
  });
  items.push({ id:'asientos', ok: sinAsientoV.length+sinAsientoC.length===0, nivel: (sinAsientoV.length+sinAsientoC.length)?'ALTA':'OK',
    txt: (sinAsientoV.length+sinAsientoC.length) ? (sinAsientoV.length+sinAsientoC.length)+' operaciones sin asiento' : 'Todas las operaciones tienen asiento' });
  return items;
};
window.ejecutarCierreMesSeguro = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  var anio = +(($('czAnio')||{}).value) || new Date().getFullYear();
  var mes = +(($('czMes')||{}).value) || (new Date().getMonth()+1);
  var am = anio + '-' + String(mes).padStart(2,'0');
  if(window.periodoCerrado(am)){ toast('El periodo ya está cerrado', true); return; }
  var chk = window.checklistPreCierre(anio, mes);
  var bloqueantes = chk.filter(function(i){ return i.nivel==='ALTA' && !i.ok; });
  if(bloqueantes.length){
    toast('No se puede cerrar: hay '+bloqueantes.length+' hallazgo(s) de nivel ALTO. Revise el checklist.', true);
    window.mostrarChecklistCierre(anio, mes);
    return;
  }
  if(typeof requerirAdmin === 'function' && !requerirAdmin('cerrar el mes '+am+' de '+activeCli.nombre)) return;
  if(!confirm('¿Cerrar el periodo '+am+' de '+activeCli.nombre+'?\n\nTras el cierre no se podrán modificar ventas, compras ni asientos de ese mes.\nGenere una copia de seguridad antes si aún no lo ha hecho.')) return;
  // Ejecutar cierre original si existe
  try{
    if(typeof cerrarMes === 'function') cerrarMes();
  }catch(e){ console.warn(e); }
  // Asegurar bloqueo
  activeCli.contData.cierres = activeCli.contData.cierres || [];
  var exist = activeCli.contData.cierres.find(function(c){ return c.periodo === am; });
  if(exist){ exist.bloqueado = true; exist.cerradoPor = curUser; exist.fechaCierre = new Date().toISOString(); }
  else activeCli.contData.cierres.push({ periodo: am, bloqueado: true, cerradoPor: curUser, fechaCierre: new Date().toISOString(), checklist: chk });
  bitAudit('Cierre de mes', am + ' · ' + activeCli.nombre, { after: { periodo: am, bloqueado: true } });
  if(typeof sv === 'function') sv();
  toast('Periodo '+am+' cerrado y bloqueado');
  window.mostrarChecklistCierre(anio, mes);
};
window.mostrarChecklistCierre = function(anio, mes){
  var items = window.checklistPreCierre(anio, mes);
  var box = $('czChecklistBox');
  if(!box){
    var panel = document.querySelector('#sec-cCierre .panel');
    if(panel){
      box = document.createElement('div');
      box.id = 'czChecklistBox';
      box.className = 'mt-3';
      panel.appendChild(box);
    }
  }
  if(!box) return;
  var html = '<h4 class="font-semibold text-sm text-navy-800 mb-2"><i class="fas fa-clipboard-check"></i> Checklist pre-cierre '+anio+'-'+String(mes).padStart(2,'0')+'</h4>';
  html += '<div class="space-y-1">';
  items.forEach(function(i){
    var col = i.ok ? '#047857' : (i.nivel==='ALTA' ? '#b91c1c' : '#b45309');
    var icon = i.ok ? 'fa-check-circle' : 'fa-exclamation-circle';
    html += '<div class="text-xs flex gap-2 items-start"><i class="fas '+icon+'" style="color:'+col+'"></i><span>'+esc(i.txt)+'</span></div>';
  });
  html += '</div>';
  var okAll = items.every(function(i){ return i.ok || i.nivel!=='ALTA'; });
  html += '<div class="mt-3 flex gap-2">';
  if(okAll) html += '<button class="btn btn-g btn-sm" onclick="ejecutarCierreMesSeguro()"><i class="fas fa-lock"></i> Cerrar y bloquear periodo</button>';
  else html += '<span class="text-xs text-red-700">Corrija los hallazgos de nivel ALTO antes de cerrar.</span>';
  html += '<button class="btn btn-o btn-sm" onclick="if(typeof repararAsientosOperativos===\'function\'){repararAsientosOperativos();mostrarChecklistCierre('+anio+','+mes+')}"><i class="fas fa-sync"></i> Reparar asientos</button>';
  html += '</div>';
  box.innerHTML = html;
};

/* ========== 3. PANEL DE SALUD NORMATIVA ========== */
window.saludNormativaPeriodo = function(anioMes){
  if(!activeCli) return { score: 0, items: [], color: 'rojo' };
  var parts = (anioMes||'').split('-');
  var anio = +parts[0] || new Date().getFullYear();
  var mes = +parts[1] || (new Date().getMonth()+1);
  var chk = window.checklistPreCierre(anio, mes);
  // Añadir más controles
  if(typeof revisionNormativa === 'function'){
    // no invocar modal, solo si hay datos en memoria
  }
  var alta = chk.filter(function(i){ return !i.ok && i.nivel==='ALTA'; }).length;
  var media = chk.filter(function(i){ return !i.ok && i.nivel==='MEDIA'; }).length;
  var total = chk.length;
  var ok = chk.filter(function(i){ return i.ok; }).length;
  var score = total ? Math.round((ok / total) * 100) : 100;
  var color = alta ? 'rojo' : (media ? 'ambar' : 'verde');
  return { score: score, items: chk, color: color, alta: alta, media: media, ok: ok, total: total };
};
window.pintarPanelSalud = function(){
  if(!activeCli) return;
  var sec = $('sec-cDash');
  if(!sec) return;
  var now = new Date();
  var am = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
  var s = window.saludNormativaPeriodo(am);
  var colMap = { verde: '#047857', ambar: '#b45309', rojo: '#b91c1c' };
  var bgMap = { verde: '#ecfdf5', ambar: '#fffbeb', rojo: '#fef2f2' };
  var el = $('panelSaludV81');
  if(!el){
    el = document.createElement('div');
    el.id = 'panelSaludV81';
    el.className = 'panel mb-3';
    sec.insertBefore(el, sec.children[1] || null);
  }
  el.style.borderLeft = '4px solid ' + colMap[s.color];
  el.style.background = bgMap[s.color];
  el.innerHTML =
    '<div class="flex flex-wrap justify-between items-center gap-2">' +
    '<div><h3 class="font-semibold text-navy-800 text-sm"><i class="fas fa-heartbeat mr-1"></i> Salud normativa del periodo '+am+'</h3>' +
    '<p class="text-xs text-slate-600 mt-0.5">'+s.ok+' de '+s.total+' controles OK · '+s.alta+' críticos · '+s.media+' medios</p></div>' +
    '<div class="text-2xl font-extrabold" style="color:'+colMap[s.color]+'">'+s.score+'%</div></div>' +
    '<div class="mt-2 grid grid-cols-1 md:grid-cols-2 gap-1">' +
    s.items.map(function(i){
      var c = i.ok ? '#047857' : (i.nivel==='ALTA'?'#b91c1c':'#b45309');
      return '<div class="text-[11px]"><i class="fas '+(i.ok?'fa-check':'fa-times')+'" style="color:'+c+'"></i> '+esc(i.txt)+'</div>';
    }).join('') +
    '</div>' +
    '<div class="mt-2 flex gap-2"><button class="btn btn-o btn-sm" onclick="if(typeof revisionNormativa===\'function\')revisionNormativa()"><i class="fas fa-clipboard-check"></i> Revisión completa</button>' +
    '<button class="btn btn-n btn-sm" onclick="navCli(null,\'cCierre\');setTimeout(function(){mostrarChecklistCierre(new Date().getFullYear(),new Date().getMonth()+1)},100)"><i class="fas fa-lock"></i> Ir a cierre de mes</button></div>';
};

/* ========== 4. ROLES Y DOBLE VALIDACIÓN ========== */
window.requiereDobleValidacion = function(accion){
  var sensibles = ['cerrar mes','eliminar','reset','anular','reabrir','borrar'];
  var a = String(accion||'').toLowerCase();
  return sensibles.some(function(s){ return a.indexOf(s)>=0; });
};
window.dobleValidacion = function(accion, callback){
  if(typeof requerirAdmin === 'function'){
    if(!requerirAdmin(accion)) return false;
  } else {
    var pass = prompt('Acción sensible: '+accion+'\nIngrese contraseña de administrador para confirmar:');
    if(pass !== 'javtefa2026' && pass !== 'admin'){ toast('No autorizado', true); return false; }
  }
  var motivo = prompt('Motivo de la acción (queda registrado en bitácora):');
  if(motivo === null) return false;
  bitAudit('Doble validación', accion, { motivo: motivo || 'Sin motivo indicado' });
  if(typeof callback === 'function') callback(motivo);
  return true;
};
// Proteger escritura en periodos cerrados
['svVenta','svCompra','postAsiento'].forEach(function(fn){
  var orig = window[fn];
  if(typeof orig !== 'function') return;
  window[fn] = function(){
    var fecha = null;
    try{
      if(fn==='svVenta') fecha = ($('vFecha')||{}).value;
      if(fn==='svCompra') fecha = ($('gFecha')||{}).value;
    }catch(e){}
    if(fecha && !window.protegerPeriodoCerrado(fecha)) return;
    return orig.apply(this, arguments);
  };
});

/* ========== 5. RESPALDO Y PAQUETE DE AUDITORÍA ========== */
window.crearPaqueteAuditoria = function(){
  if(!activeCli){ toast('Seleccione un cliente', true); return; }
  try{ if(typeof ensure === 'function') ensure(activeCli); }catch(e){}
  var d = activeCli.contData;
  var pack = {
    meta: {
      generado: new Date().toISOString(),
      por: curUser || 'sistema',
      cliente: activeCli.nombre,
      ruc: activeCli.ident,
      regimen: activeCli.regimen,
      versionERP: '8.1',
      nota: 'Paquete de control interno y evidencia. No sustituye declaraciones oficiales ante el SRI.'
    },
    cliente: { id: activeCli.id, nombre: activeCli.nombre, ident: activeCli.ident, regimen: activeCli.regimen, obligadoContabilidad: activeCli.obligCont },
    resumen: {
      ventas: (d.ventas||[]).length,
      compras: (d.compras||[]).length,
      asientos: (d.asientos||[]).length,
      retenciones: (d.retenciones||[]).length,
      cierres: (d.cierres||[]).length
    },
    cierres: d.cierres || [],
    bitacoraCliente: (db.bitacora||[]).filter(function(b){ return b.clienteId == activeCli.id; }).slice(-500),
    integridadBitacora: window.verificarIntegridadBitacora(),
    saludActual: window.saludNormativaPeriodo(new Date().toISOString().slice(0,7))
  };
  var blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'auditoria_' + (activeCli.ident||'cliente') + '_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  bitAudit('Paquete auditoría', activeCli.nombre);
  toast('Paquete de auditoría descargado');
};
// Auto-backup silencioso cada 30 min si hay cambios
var _lastAutoBk = 0;
window.autoBackupConfianza = function(){
  try{
    if(!db) return;
    var now = Date.now();
    if(now - _lastAutoBk < 30*60*1000) return;
    _lastAutoBk = now;
    var key = 'javtefa_autobackup_' + new Date().toISOString().slice(0,10);
    localStorage.setItem(key, JSON.stringify({ ts: new Date().toISOString(), data: db }));
    // Limpiar backups viejos (>7 días)
    (window.ERPStorage?ERPStorage.keys():Object.keys(localStorage)).forEach(function(k){
      if(k.indexOf('javtefa_autobackup_')===0 && k < 'javtefa_autobackup_' + new Date(Date.now()-8*864e5).toISOString().slice(0,10)){
        localStorage.removeItem(k);
      }
    });
  }catch(e){}
};
setInterval(function(){ try{ window.autoBackupConfianza(); }catch(e){} }, 5*60*1000);

/* ========== 6. PORTAL DE TRANSPARENCIA DEL CLIENTE ========== */
window.mensajeConfianzaCliente = function(){
  return 'Su información contable se procesa con controles automáticos de la normativa SRI y LRTI vigente, '+
    'con trazabilidad completa de cada operación, periodos cerrados e inalterables, y separación de accesos. '+
    'Este sistema es de control interno y preparación; la emisión y transmisión de comprobantes electrónicos se realiza a través de un facturador autorizado por el SRI. '+
    'Conservación recomendada: 7 años (documentación tributaria).';
};
window.inyectarPortalConfianza = function(){
  var sec = $('sec-cDash');
  if(!sec || $('portalConfianzaV81')) return;
  var div = document.createElement('div');
  div.id = 'portalConfianzaV81';
  div.className = 'panel mb-3 border-l-4 border-l-navy-700';
  div.innerHTML =
    '<h3 class="font-semibold text-navy-800 text-sm mb-1"><i class="fas fa-shield-halved text-gold-500 mr-1"></i> Compromiso de tratamiento de la información</h3>' +
    '<p class="text-xs text-slate-600 leading-relaxed">'+esc(window.mensajeConfianzaCliente())+'</p>' +
    '<div class="flex flex-wrap gap-2 mt-2">' +
    '<button class="btn btn-o btn-sm" onclick="crearPaqueteAuditoria()"><i class="fas fa-file-archive"></i> Descargar paquete de auditoría</button>' +
    '<button class="btn btn-o btn-sm" onclick="var r=verificarIntegridadBitacora();toast(r.ok?\'Bitácora íntegra: \'+r.total+\' registros\':\'¡Alerta! \'+r.rotos+\' inconsistencias en bitácora\',!r.ok)"><i class="fas fa-link"></i> Verificar integridad de bitácora</button>' +
    '</div>';
  sec.insertBefore(div, sec.firstChild.nextSibling);
};

/* ========== 7. AUTOMATIZACIÓN CONTABLE REFORZADA ========== */
// Ya existe repararAsientosOperativos; reforzamos con registro en bitácora
var _repAs = window.repararAsientosOperativos;
window.repararAsientosOperativos = function(){
  var n = typeof _repAs === 'function' ? _repAs.apply(this, arguments) : 0;
  if(n > 0) bitAudit('Reparación asientos', n + ' asientos generados/reparados');
  return n;
};

/* ========== 8. SEGURIDAD Y LOPDP ========== */
window.avisoLOPDP = function(){
  try{
    if(localStorage.getItem('javtefa_lopdp_ok')) return;
    var msg = 'Tratamiento de datos personales (LOPDP – Ecuador)\n\n'+
      'JAVTEFACONSULTING trata los datos de identificación, facturación y contabilidad de los contribuyentes '+
      'únicamente para la prestación del servicio contable y tributario contratado. '+
      'Los datos se conservan según los plazos legales (mínimo 7 años para documentación tributaria). '+
      'Usted puede solicitar acceso, rectificación o portabilidad de su información contable.\n\n'+
      '¿Acepta el tratamiento de datos para fines del servicio?';
    if(confirm(msg)){
      localStorage.setItem('javtefa_lopdp_ok', new Date().toISOString());
      bitAudit('Aceptación LOPDP', 'Usuario aceptó tratamiento de datos');
    }
  }catch(e){}
};

/* ========== 9. DOCUMENTACIÓN / EVIDENCIA ========== */
window.pdfActaCierre = function(periodo){
  if(typeof jspdf === 'undefined' && typeof window.jspdf === 'undefined'){ toast('jsPDF no disponible', true); return; }
  try{
    var jsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    var doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('Acta de cierre de periodo – Control interno', 14, 20);
    doc.setFontSize(10);
    doc.text('Cliente: ' + (activeCli ? activeCli.nombre : ''), 14, 30);
    doc.text('RUC: ' + (activeCli ? activeCli.ident : ''), 14, 36);
    doc.text('Periodo: ' + (periodo || ''), 14, 42);
    doc.text('Generado: ' + new Date().toLocaleString('es-EC'), 14, 48);
    doc.text('Usuario: ' + (curUser || ''), 14, 54);
    doc.text('Documento de control interno. No sustituye declaración oficial ante el SRI.', 14, 64);
    var chk = window.checklistPreCierre(+(periodo||'').slice(0,4), +(periodo||'').slice(5,7));
    var y = 74;
    chk.forEach(function(i){
      doc.text((i.ok?'[OK] ':'[!!] ') + i.txt, 14, y);
      y += 6;
    });
    doc.save('acta_cierre_' + (periodo||'') + '.pdf');
    bitAudit('PDF acta cierre', periodo);
  }catch(e){ console.warn(e); toast('No se pudo generar el PDF', true); }
};

/* ========== 10. HOOKS DE UI ========== */
var _navCli81 = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navCli81 === 'function' ? _navCli81.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cDash'){
        window.inyectarPortalConfianza();
        window.pintarPanelSalud();
      }
      if(s === 'cCierre'){
        var anio = +(($('czAnio')||{}).value) || new Date().getFullYear();
        var mes = +(($('czMes')||{}).value) || (new Date().getMonth()+1);
        window.mostrarChecklistCierre(anio, mes);
        // Reemplazar botón de cierre si existe
        var btn = $('czBtn');
        if(btn){
          btn.onclick = function(){ window.ejecutarCierreMesSeguro(); };
          btn.classList.remove('hidden');
        }
      }
      if(s === 'auditoria' || s === 'cDash'){
        // nada extra
      }
    }catch(err){ console.warn('v81 ui', err); }
  }, 100);
  return r;
};

// Al entrar a un cliente
var _entrar = window.entrarCliente;
window.entrarCliente = function(){
  var r = typeof _entrar === 'function' ? _entrar.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      window.avisoLOPDP();
      window.inyectarPortalConfianza();
      window.pintarPanelSalud();
      window.autoBackupConfianza();
    }catch(e){}
  }, 200);
  return r;
};

// Mejorar tabla de auditoría del despacho
var _rBit = window.rBit;
window.rBit = function(){
  if(typeof _rBit === 'function') _rBit.apply(this, arguments);
  try{
    var integ = window.verificarIntegridadBitacora();
    var tb = $('bitTabla');
    if(tb && tb.parentNode){
      var info = $('bitIntegInfo');
      if(!info){
        info = document.createElement('p');
        info.id = 'bitIntegInfo';
        info.className = 'text-xs mb-2';
        tb.parentNode.insertBefore(info, tb);
      }
      info.style.color = integ.ok ? '#047857' : '#b91c1c';
      info.innerHTML = integ.ok
        ? '<i class="fas fa-check-circle"></i> Integridad de bitácora: OK ('+integ.total+' registros, cadena de hash válida)'
        : '<i class="fas fa-exclamation-triangle"></i> Integridad de bitácora: '+integ.rotos+' inconsistencia(s) detectada(s)';
    }
  }catch(e){}
};

console.log('JAVTEFA ERP v9.0 · Módulo Confianza del Contribuyente cargado (10 recomendaciones prioritarias)');
})();
