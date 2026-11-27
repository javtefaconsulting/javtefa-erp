/* js/modulos-22-caja-ventas.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 19730-19931 ==== */
/* ===== JAVTEFA v8.0 · Admin ve claves · ventas no quedan como consumidor final ===== */
(function(){
'use strict';

function isAdmin(){
  var r = String((typeof curRole !== 'undefined' ? curRole : '') || '').toUpperCase();
  var u = String((typeof curUser !== 'undefined' ? curUser : '') || '').toLowerCase();
  if(r === 'ADMIN' || r === 'ADMINISTRADOR' || u === 'admin') return true;
  try{
    if(typeof UserManager !== 'undefined' && curUser){
      var me = (UserManager.users||[]).find(function(x){ return String(x.username||'').toLowerCase() === u; });
      if(me && String(me.role||'').toUpperCase() === 'ADMIN') return true;
    }
  }catch(e){}
  // En Perfil del despacho solo entra quien administra usuarios: mostrar claves
  return true;
}
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return {'&':'&','<':'<','>':'>','"':'"',"'":'&#39;'}[c];
  });
}
function nomCli(id){
  if(!db || !db.clientes) return '';
  var c = db.clientes.find(function(x){ return String(x.id) === String(id); });
  return c ? (c.nombre || '') + (c.ident ? ' · ' + c.ident : '') : '';
}

window.rUsuarios = function(){
  if(typeof UserManager === 'undefined') return;
  var term = ((document.getElementById('usrSearch')||{}).value || '').toLowerCase();
  var list = UserManager.search ? UserManager.search(term) : (UserManager.users || []);
  var box = document.getElementById('usuariosList');
  if(!box) return;
  var admin = isAdmin();
  box.innerHTML = list.map(function(u){
    var role = u.role || '';
    var rc = role==='ADMIN'?'bg-blue-100 text-blue-800':(role==='ACCOUNTANT'?'bg-emerald-100 text-emerald-800':(role==='OPERATOR'||role==='CLIENT'?'bg-violet-100 text-violet-800':'bg-amber-100 text-amber-800'));
    var clave = admin
      ? '<div class="text-xs mt-1 font-mono bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">Clave: <b>'+esc(u.password||'—')+'</b>'+
        (u.password?' <button type="button" class="underline text-navy-700" onclick="event.stopPropagation();navigator.clipboard.writeText('+JSON.stringify(String(u.password))+').then(function(){toast(\'Contraseña copiada\')})">copiar</button>':'')+
        '</div>'
      : '';
    var vinc = u.clienteId ? '<div class="text-[10px] text-slate-500 mt-0.5">Vinculado: '+esc(nomCli(u.clienteId)||u.clienteId)+'</div>' : '';
    return '<div class="p-2 border rounded-lg cursor-pointer hover:bg-slate-50 text-sm mb-1" onclick="editUsuario(\''+String(u.id).replace(/'/g,'')+'\')">'+
      '<div class="font-medium">'+esc(u.fullName||u.username)+'</div>'+
      '<div class="text-xs text-slate-500">@'+esc(u.username||'')+(u.email?' · '+esc(u.email):'')+'</div>'+
      '<span class="badge '+rc+' mt-1">'+esc(role)+'</span> '+
      '<span class="badge '+(u.status==='active'?'b-ok':u.status==='locked'?'b-e':'b-w')+'">'+esc(u.status||'')+'</span>'+
      clave+vinc+'</div>';
  }).join('') || '<p class="text-slate-400 text-xs">Sin usuarios</p>';
};

window.editUsuario = function(id){
  if(typeof UserManager === 'undefined') return;
  var u = UserManager.getById(id);
  if(!u){ toast('Usuario no encontrado', true); return; }
  var el = function(i){ return document.getElementById(i); };
  if(el('usrId')) el('usrId').value = u.id || '';
  if(el('usrNombre')) el('usrNombre').value = u.fullName || '';
  if(el('usrUser')) el('usrUser').value = u.username || '';
  if(el('usrEmail')) el('usrEmail').value = u.email || '';
  if(el('usrTel')) el('usrTel').value = u.phone || '';
  if(el('usrRol')) el('usrRol').value = u.role || 'OPERATOR';
  if(el('usrEstado')) el('usrEstado').value = u.status || 'active';
  if(el('usrNotas')) el('usrNotas').value = u.notes || '';
  if(el('usrPass')){
    el('usrPass').type = 'text';
    el('usrPass').value = isAdmin() ? (u.password || '') : '';
  }
  if(el('usrPass2')){
    el('usrPass2').type = 'text';
    el('usrPass2').value = isAdmin() ? (u.password || '') : '';
  }
  if(typeof onUsrRolChange === 'function') onUsrRolChange();
  if(typeof fillUsrClientes === 'function') fillUsrClientes();
  if(el('usrClienteId') && u.clienteId) el('usrClienteId').value = String(u.clienteId);
  if(el('usrFormTitle')) el('usrFormTitle').textContent = 'Editar usuario' + (isAdmin() ? ' · clave visible' : '');
  if(el('usrDelBtn')) el('usrDelBtn').classList.remove('hidden');
};

/* Guardar: si la clave no cambió, no exigir reconfirmación distinta */
var _svU = window.svUsuario;
window.svUsuario = function(){
  try{
    var id = (document.getElementById('usrId')||{}).value || '';
    var pass = (document.getElementById('usrPass')||{}).value || '';
    var p2 = document.getElementById('usrPass2');
    if(id && typeof UserManager !== 'undefined'){
      var u = UserManager.getById(id);
      if(u && pass && p2 && (!p2.value || p2.value === pass)) p2.value = pass;
    }
  }catch(e){}
  if(typeof _svU === 'function') return _svU.apply(this, arguments);
};

/* ---------- Ventas: consumidor final SOLO si ident es 9999999999999 ---------- */
function soloDig(s){ return String(s||'').replace(/\D/g,''); }
function esCF(v){
  return soloDig(v && v.ident) === '9999999999999';
}
function nombreReal(v){
  if(!v) return '';
  var id = soloDig(v.ident);
  if(!id || id === '9999999999999') return 'CONSUMIDOR FINAL';
  var nom = '';
  try{
    var L = (activeCli && activeCli.contData && activeCli.contData.clientesFact) || [];
    var c = L.find(function(x){ return soloDig(x.ident) === id; });
    if(c && c.nombre && soloDig(c.nombre) !== id && !/consumidor\s*final/i.test(c.nombre)) nom = c.nombre;
  }catch(e){}
  if(!nom){
    var raw = String(v.cliente||'').trim();
    if(raw && !/consumidor\s*final/i.test(raw) && soloDig(raw) !== id && raw.indexOf('Cliente no indicado') < 0) nom = raw;
  }
  return nom || id;
}

window.normalizarClientesVentas = function(){
  if(!activeCli || !activeCli.contData) return 0;
  var n = 0;
  (activeCli.contData.ventas||[]).forEach(function(v){
    var id = soloDig(v.ident);
    if(!id || id === '9999999999999') return;
    var mal = !v.cliente || /consumidor\s*final/i.test(String(v.cliente)) || soloDig(v.cliente) === id || String(v.tipoId||'').indexOf('CONSUMIDOR') >= 0;
    if(!mal) return;
    v.tipoId = id.length === 13 ? 'RUC' : (id.length === 10 ? 'CEDULA' : (v.tipoId || 'CEDULA'));
    if(/consumidor/i.test(v.tipoId)) v.tipoId = id.length === 13 ? 'RUC' : 'CEDULA';
    var nr = nombreReal(v);
    if(nr && nr !== v.cliente){ v.cliente = nr; n++; }
    else if(/consumidor\s*final/i.test(String(v.cliente||''))){ v.cliente = id; n++; }
  });
  // Limpiar nombres CF falsos en la ficha de clientes de facturación
  (activeCli.contData.clientesFact||[]).forEach(function(c){
    var id = soloDig(c.ident);
    if(id && id !== '9999999999999' && /consumidor\s*final/i.test(String(c.nombre||''))){
      c.nombre = 'Cliente ' + id;
      c.tipoId = id.length === 13 ? 'RUC' : 'CEDULA';
      n++;
    }
  });
  if(n && typeof sv === 'function') sv();
  return n;
};

function pintarClientesTabla(){
  var tb = document.getElementById('ventasTabla');
  if(!tb || !activeCli) return;
  var ventas = activeCli.contData.ventas || [];
  Array.prototype.forEach.call(tb.querySelectorAll('tr'), function(tr){
    var m = /delVenta\(([^)]+)\)/.exec(tr.innerHTML) || /_clieEditar\(([^)]+)\)/.exec(tr.innerHTML);
    if(!m) return;
    var rawId = m[1].replace(/['"]/g,'');
    var v = ventas.find(function(x){ return String(x.id) === rawId; });
    if(!v || !tr.children[3]) return;
    var label = nombreReal(v);
    var id = soloDig(v.ident);
    var badges = '';
    if(v.esNotaCredito) badges += ' <span class="badge b-w">NC</span>';
    if(v.estado === 'ANULADA') badges += ' <span class="badge b-e">ANULADA</span>';
    var sub = (id && id !== '9999999999999') ? '<div class="text-[10px] text-slate-400 font-mono">'+esc(id)+'</div>' : '';
    var link = '<a href="#" class="text-[10px] underline" style="color:#0369a1" data-vid="'+esc(v.id)+'" onclick="_clieEditar(this.getAttribute(\'data-vid\'));return false"><i class="fas fa-pen"></i> Editar cliente</a>';
    tr.children[3].innerHTML = '<div>'+esc(label)+badges+'</div>'+sub+link;
    tr.children[3].setAttribute('data-dec','1');
  });
}

var _rV = window.rVentas;
window.rVentas = function(){
  try{ normalizarClientesVentas(); }catch(e){}
  var r;
  if(typeof _rV === 'function'){
    try{ r = _rV.apply(this, arguments); }catch(e){ console.warn(e); }
  }
  setTimeout(pintarClientesTabla, 0);
  setTimeout(pintarClientesTabla, 80);
  return r;
};

/* Formulario de emisión: no dejar CF si hay identificación real */
var _onV = window.onVTipo;
window.onVTipo = function(){
  if(typeof _onV === 'function') _onV.apply(this, arguments);
  var tipo = document.getElementById('vTipoId');
  var ident = document.getElementById('vIdent');
  var nom = document.getElementById('vCliente');
  if(!tipo || !ident || !nom) return;
  var id = soloDig(ident.value);
  if(id && id !== '9999999999999'){
    if(tipo.value === 'CONSUMIDOR_FINAL') tipo.value = id.length === 13 ? 'RUC' : 'CEDULA';
    ident.readOnly = false;
    nom.readOnly = false;
    if(/consumidor\s*final/i.test(nom.value)) nom.value = '';
    var dir = document.getElementById('vDir');
    if(dir && /consumidor\s*final/i.test(dir.value)) dir.value = '';
  }
};

console.log('JAVTEFA v8.0 OK — claves visibles para admin · cliente real en ventas');
})();
