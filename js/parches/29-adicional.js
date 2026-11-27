/* js/parches/29-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 40500-40713 ==== */
/* JAVTEFA · Integrar horas de capacitación con nómina
 * - Al liquidar: muestra horas NORMATIVA / EMPRESA del mes de pago
 * - Al guardar nómina: guarda el desglose en el registro
 * - Historial y vista previa del rol incluyen las horas
 * Las horas de capacitación NO modifican el neto (registro de cumplimiento / control interno).
 */
(function(){
'use strict';
function $(id){return document.getElementById(id)}
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}

/** Capacitaciones del empleado en el mes de fechaPago (YYYY-MM-DD) */
window.capHorasNomina = function(empId, fechaPago){
  var out = { horasNorm:0, horasEmp:0, horasTotal:0, n:0, items:[], pref:'' };
  if(!activeCli || !empId) return out;
  var pref = String(fechaPago||'').slice(0,7);
  out.pref = pref;
  var list = (activeCli.contData && activeCli.contData.capacitaciones) || [];
  list.forEach(function(c){
    if(String(c.empId)!==String(empId)) return;
    if(String(c.fecha||'').slice(0,7)!==pref) return;
    if(c.estado==='CANCELADA') return;
    var h = +c.horas || 0;
    out.n++;
    out.horasTotal = r2(out.horasTotal + h);
    if(c.tipo==='NORMATIVA') out.horasNorm = r2(out.horasNorm + h);
    else out.horasEmp = r2(out.horasEmp + h);
    out.items.push({
      id:c.id, fecha:c.fecha, tipo:c.tipo, categoria:c.categoria,
      tema:c.tema, horas:h, estado:c.estado
    });
  });
  return out;
};

function asegurarBoxCapNomina(){
  var host = $('payContratoInfo') && $('payContratoInfo').closest
    ? ($('payContratoInfo').closest('.panel') || $('payContratoInfo').parentElement)
    : null;
  // Prefer place after derechos info / before summary
  var after = $('nNeto') && $('nNeto').closest('div');
  var parent = null;
  if($('nNeto')){
    parent = $('nNeto').parentElement && $('nNeto').parentElement.parentElement;
  }
  if(!parent){
    var panel = document.querySelector('#sec-cNom .panel.lg\\:col-span-2') || document.querySelector('#sec-cNom .panel');
    parent = panel;
  }
  if(!parent) return null;
  var box = $('payCapInfo');
  if(!box){
    box = document.createElement('div');
    box.id = 'payCapInfo';
    box.className = 'mt-3 p-3 rounded-lg border border-indigo-200 bg-indigo-50/50 text-xs text-slate-700';
    // insert before action buttons if possible
    var btns = parent.querySelector('.flex.flex-wrap.gap-2.mt-4');
    if(btns) parent.insertBefore(box, btns);
    else parent.appendChild(box);
  }
  return box;
}

function pintarCapEnNomina(){
  var empId = ($('payEmp')||{}).value;
  var fecha = ($('payFecha')||{}).value || new Date().toISOString().slice(0,10);
  var box = asegurarBoxCapNomina();
  if(!box) return null;
  if(!empId){
    box.innerHTML = '<span class="text-slate-400">Seleccione empleado para ver capacitaciones del período.</span>';
    return null;
  }
  var cap = window.capHorasNomina(empId, fecha);
  if(!cap.n){
    box.innerHTML =
      '<div class="flex items-start gap-2">'+
      '<i class="fas fa-chalkboard-user text-indigo-600 mt-0.5"></i>'+
      '<div><b>Capacitaciones '+cap.pref+'</b>: ninguna registrada para este empleado. '+
      '<button type="button" class="underline text-indigo-700" onclick="navCli(null,\'cCapacit\')">Registrar en Capacitaciones</button></div></div>';
    return cap;
  }
  var lis = cap.items.map(function(it){
    var badge = it.tipo==='NORMATIVA' ? '<span class="badge b-w">Normativa</span>' : '<span class="badge b-i">Empresa</span>';
    return '<li class="flex justify-between gap-2"><span>'+badge+' '+(it.tema||'')+' <span class="text-slate-400">('+it.fecha+')</span></span><span class="font-semibold">'+it.horas+' h</span></li>';
  }).join('');
  box.innerHTML =
    '<div class="flex items-start gap-2 mb-1">'+
    '<i class="fas fa-chalkboard-user text-indigo-600 mt-0.5"></i>'+
    '<div class="flex-1"><div class="font-semibold text-navy-900">Capacitaciones del período <span class="text-slate-500 font-normal">('+cap.pref+')</span></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-1 mb-2">'+
    '<div class="rounded bg-white border p-1.5 text-center"><div class="text-[10px] text-slate-500">Normativa</div><div class="font-bold">'+cap.horasNorm+' h</div></div>'+
    '<div class="rounded bg-white border p-1.5 text-center"><div class="text-[10px] text-slate-500">Empresa</div><div class="font-bold">'+cap.horasEmp+' h</div></div>'+
    '<div class="rounded bg-white border p-1.5 text-center"><div class="text-[10px] text-slate-500">Total</div><div class="font-bold text-indigo-800">'+cap.horasTotal+' h</div></div>'+
    '</div><ul class="space-y-0.5 text-[11px]">'+lis+'</ul>'+
    '<p class="text-[10px] text-slate-500 mt-1">Informativo / cumplimiento. No altera el neto a pagar.</p></div></div>';
  return cap;
}

// Hook calcNomina
var _calc = window.calcNomina;
window.calcNomina = function(){
  var r = typeof _calc==='function' ? _calc.apply(this, arguments) : undefined;
  try{ pintarCapEnNomina(); }catch(e){ console.warn('cap-nomina', e); }
  return r;
};

// Hook cargarDatosNomina
var _cargar = window.cargarDatosNomina;
window.cargarDatosNomina = function(){
  var r = typeof _cargar==='function' ? _cargar.apply(this, arguments) : undefined;
  try{ pintarCapEnNomina(); }catch(e){}
  return r;
};

// Hook guardarNomina: añadir horas de capacitación al registro
var _guardar = window.guardarNomina;
window.guardarNomina = function(){
  // Intercept by wrapping: call original but patch last push
  if(!activeCli){ if(typeof _guardar==='function') return _guardar.apply(this, arguments); return; }
  var empId = ($('payEmp')||{}).value;
  var fecha = ($('payFecha')||{}).value || new Date().toISOString().slice(0,10);
  var cap = window.capHorasNomina(empId, fecha);
  var before = (activeCli.contData.nominas||[]).length;
  var r = typeof _guardar==='function' ? _guardar.apply(this, arguments) : undefined;
  try{
    var list = activeCli.contData.nominas||[];
    if(list.length > before){
      var last = list[list.length-1];
      last.capHorasNorm = cap.horasNorm;
      last.capHorasEmp = cap.horasEmp;
      last.capHorasTotal = cap.horasTotal;
      last.capDetalle = cap.items;
      last.capPeriodo = cap.pref;
      if(typeof sv==='function') sv();
      if(typeof rNom==='function') rNom();
      if(cap.n && typeof toast==='function'){
        toast('Nómina con '+cap.horasTotal+' h de capacitación ('+cap.pref+')');
      }
    }
  }catch(e){ console.warn(e); }
  return r;
};

// Hook historial en rNom
var _rNom = window.rNom;
window.rNom = function(){
  var r = typeof _rNom==='function' ? _rNom.apply(this, arguments) : undefined;
  try{
    var hist = $('histNomina');
    if(!hist || !activeCli) return r;
    // Enrich rows: if already has text, append cap hours as title/badge
    var nominas = (activeCli.contData.nominas||[]).slice().reverse();
    // Only rewrite if we can safely
    if(nominas.length && hist.querySelectorAll('tr').length){
      var rows = hist.querySelectorAll('tr');
      nominas.forEach(function(n, i){
        if(!rows[i]) return;
        var ht = n.capHorasTotal;
        if(ht==null && n.empleadoId && n.fecha){
          var c = window.capHorasNomina(n.empleadoId, n.fecha);
          ht = c.horasTotal;
        }
        if(ht && +ht>0){
          var td = rows[i].querySelector('td:nth-child(2)') || rows[i].cells[1];
          if(td && !td.querySelector('.cap-badge')){
            var sp = document.createElement('span');
            sp.className = 'cap-badge badge b-i ml-1';
            sp.title = 'Capacitación del período: '+(n.capHorasNorm||0)+' h normativa + '+(n.capHorasEmp||0)+' h empresa';
            sp.textContent = ht+' h cap.';
            td.appendChild(sp);
          }
        }
      });
    }
    // Asegurar box en panel al abrir nómina
    pintarCapEnNomina();
  }catch(e){}
  return r;
};

// Hook previewRol
var _prev = window.previewRol;
window.previewRol = function(){
  var r = typeof _prev==='function' ? _prev.apply(this, arguments) : undefined;
  try{
    var empId = ($('payEmp')||{}).value;
    var fecha = ($('payFecha')||{}).value || new Date().toISOString().slice(0,10);
    var cap = window.capHorasNomina(empId, fecha);
    var body = $('modalExtraBody');
    if(body && cap && cap.n){
      var extra = document.createElement('div');
      extra.className = 'mt-3 p-2 rounded border border-indigo-200 bg-indigo-50 text-xs';
      extra.innerHTML = '<b>Capacitaciones '+cap.pref+':</b> '+
        cap.horasNorm+' h normativa · '+cap.horasEmp+' h empresa · <b>Total '+cap.horasTotal+' h</b>'+
        '<ul class="mt-1">'+cap.items.map(function(it){
          return '<li>'+it.fecha+' — '+(it.tipo==='NORMATIVA'?'[N]':'[E]')+' '+(it.tema||'')+' ('+it.horas+' h)</li>';
        }).join('')+'</ul>';
      body.appendChild(extra);
    }
  }catch(e){}
  return r;
};

// Al cambiar fecha de pago, refrescar
document.addEventListener('change', function(ev){
  if(ev.target && ev.target.id==='payFecha'){
    try{ if(typeof calcNomina==='function') calcNomina(); }catch(e){}
  }
}, true);

console.log('[JAVTEFA] Capacitaciones ↔ Nómina integradas');
})();
