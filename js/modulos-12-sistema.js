/* js/modulos-12-sistema.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 17359-17683 ==== */
/* ===== JAVTEFA v6.49.8 · Usuarios OPERATOR/CLIENT · Perfil profesional · Permisos Operaciones ===== */
(function(){
'use strict';

var OPS_MODS = ['cDash','cCal','cFact','cComp','cCart','cArq','cCierreCaja']; // solo Operaciones

function roleLabel(r){
  return ({ADMIN:'Admin',ACCOUNTANT:'Contador',CASHIER:'Cajero',OPERATOR:'Operador',CLIENT:'Cliente'})[r]||r;
}
function roleBadge(r){
  return ({
    ADMIN:'bg-blue-100 text-blue-800',
    ACCOUNTANT:'bg-emerald-100 text-emerald-800',
    CASHIER:'bg-amber-100 text-amber-800',
    OPERATOR:'bg-violet-100 text-violet-800',
    CLIENT:'bg-sky-100 text-sky-800'
  })[r]||'bg-slate-100 text-slate-700';
}

window.onUsrRolChange = function(){
  var rol = (document.getElementById('usrRol')||{}).value;
  var box = document.getElementById('usrCliBox');
  if(box) box.classList.toggle('hidden', rol !== 'CLIENT' && rol !== 'OPERATOR');
  // OPERATOR también puede vincularse a un cliente (trabaja en un contribuyente)
  if(rol === 'CLIENT' || rol === 'OPERATOR') fillUsrClientes();
  var desc = document.getElementById('usrPermDesc');
  if(desc){
    if(rol==='ADMIN') desc.textContent = 'Administrador: acceso total a despacho y todos los módulos del cliente.';
    else if(rol==='ACCOUNTANT') desc.textContent = 'Contador: contabilidad, SRI, reportes. Sin gestión de usuarios.';
    else if(rol==='CASHIER') desc.textContent = 'Cajero: facturación, caja, cartera y productos.';
    else if(rol==='OPERATOR') desc.textContent = 'Operador: solo menú Operaciones (resumen, facturación, compras, cartera, arqueo, cierre). Debe vincularse a un cliente.';
    else if(rol==='CLIENT') desc.textContent = 'Cliente: solo Operaciones de su contribuyente. Al login entra directo a ese cliente.';
  }
};

function fillUsrClientes(){
  var sel = document.getElementById('usrClienteId');
  if(!sel) return;
  var cur = sel.value;
  var list = (typeof db!=='undefined' && db.clientes) ? db.clientes : [];
  sel.innerHTML = '<option value="">— Seleccione contribuyente —</option>' +
    list.map(function(c){
      return '<option value="'+c.id+'">'+((c.nombre||'').slice(0,40))+' · '+(c.ident||'')+'</option>';
    }).join('');
  if(cur) sel.value = cur;
}

window.rUsuarios = function(){
  var term = ((document.getElementById('usrSearch')||{}).value||'').toLowerCase();
  var list = UserManager.search(term);
  var box = document.getElementById('usuariosList');
  if(!box) return;
  box.innerHTML = list.map(function(u){
    return '<div class="p-2 border rounded-lg cursor-pointer hover:bg-slate-50 text-sm" onclick="editUsuario(\''+u.id+'\')">'+
      '<div class="font-medium">'+(u.fullName||'')+'</div>'+
      '<div class="text-xs text-slate-500">@'+(u.username||'')+'</div>'+
      '<span class="badge '+roleBadge(u.role)+' mt-1">'+roleLabel(u.role)+'</span> '+
      '<span class="badge '+(u.status==='active'?'b-ok':u.status==='locked'?'b-e':'b-w')+' ml-1">'+(u.status||'')+'</span>'+
      (u.clienteId?'<div class="text-[10px] text-slate-400 mt-0.5">Cliente ID: '+u.clienteId+'</div>':'')+
    '</div>';
  }).join('') || '<p class="text-slate-400 text-xs">Sin usuarios. Pulse «Nuevo».</p>';
};

window.resetUsrForm = function(){
  var el = function(id){ return document.getElementById(id); };
  if(el('usrId')) el('usrId').value = '';
  ['usrNombre','usrUser','usrEmail','usrTel','usrPass','usrPass2','usrNotas'].forEach(function(id){
    if(el(id)) el(id).value = '';
  });
  if(el('usrRol')) el('usrRol').value = 'OPERATOR';
  if(el('usrEstado')) el('usrEstado').value = 'active';
  if(el('usrFormTitle')) el('usrFormTitle').textContent = 'Nuevo usuario';
  if(el('usrDelBtn')) el('usrDelBtn').classList.add('hidden');
  onUsrRolChange();
};

window.editUsuario = function(id){
  var u = UserManager.getById(id); if(!u) return;
  var el = function(i){ return document.getElementById(i); };
  el('usrId').value = u.id;
  el('usrNombre').value = u.fullName||'';
  el('usrUser').value = u.username||'';
  el('usrEmail').value = u.email||'';
  el('usrTel').value = u.phone||'';
  el('usrRol').value = u.role||'CASHIER';
  el('usrEstado').value = u.status||'active';
  el('usrNotas').value = u.notes||'';
  el('usrPass').value = ''; el('usrPass2').value = '';
  el('usrFormTitle').textContent = 'Editar usuario';
  el('usrDelBtn').classList.remove('hidden');
  onUsrRolChange();
  if(u.clienteId && el('usrClienteId')){
    fillUsrClientes();
    el('usrClienteId').value = String(u.clienteId);
  }
};

window.svUsuario = function(){
  // Admin soft-check: si es admin logueado, no pedir clave extra
  var isAdm = (typeof curRole!=='undefined' && curRole==='ADMIN') || (typeof esAdmin1==='function' && esAdmin1());
  if(!isAdm){
    if(typeof requerirAdmin==='function' && !requerirAdmin('gestionar usuarios')) return;
  }
  var id = (document.getElementById('usrId')||{}).value || '';
  var fullName = ((document.getElementById('usrNombre')||{}).value||'').trim();
  var username = ((document.getElementById('usrUser')||{}).value||'').trim();
  var pass = (document.getElementById('usrPass')||{}).value || '';
  var pass2 = (document.getElementById('usrPass2')||{}).value || '';
  var role = (document.getElementById('usrRol')||{}).value || 'OPERATOR';
  var status = (document.getElementById('usrEstado')||{}).value || 'active';
  var email = ((document.getElementById('usrEmail')||{}).value||'').trim();
  var phone = ((document.getElementById('usrTel')||{}).value||'').trim();
  var notes = ((document.getElementById('usrNotas')||{}).value||'').trim();
  var clienteId = (document.getElementById('usrClienteId')||{}).value || '';

  if(!fullName || !username){ toast('Nombre y usuario son obligatorios', true); return; }
  if((role==='CLIENT' || role==='OPERATOR') && !clienteId){
    toast('Seleccione el cliente/contribuyente vinculado', true); return;
  }
  if(!id && !pass){ toast('Indique una contraseña para el usuario nuevo', true); return; }
  if(pass && pass !== pass2){ toast('Las contraseñas no coinciden', true); return; }
  if(pass && pass.length < 4){ toast('Contraseña demasiado corta', true); return; }

  var existing = UserManager.users.find(function(x){ return x.username===username && x.id!==id; });
  if(existing){ toast('Ese nombre de usuario ya existe', true); return; }

  var data = {
    fullName: fullName, username: username, email: email, phone: phone,
    role: role, status: status, notes: notes,
    clienteId: (role==='CLIENT'||role==='OPERATOR') ? clienteId : null
  };
  if(pass) data.password = pass;

  try{
    if(id){ UserManager.update(id, data); toast('Usuario actualizado'); }
    else { data.password = pass; UserManager.add(data); toast('Usuario creado: '+username); }
    if(typeof bit==='function') bit('Usuario', username+' · '+role);
    rUsuarios();
    resetUsrForm();
  }catch(e){ toast('Error al guardar: '+e.message, true); }
};

window.delUsuario = function(){
  var id = (document.getElementById('usrId')||{}).value;
  if(!id) return;
  var u = UserManager.getById(id);
  if(u && u.username==='admin'){ toast('No se puede eliminar el admin principal', true); return; }
  if(!confirm('¿Eliminar usuario?')) return;
  UserManager.delete(id);
  toast('Usuario eliminado');
  rUsuarios();
  resetUsrForm();
};

/* ---- Permisos por rol ---- */
var _aplicarMenus = window.aplicarMenusPorRol;
window.aplicarMenusPorRol = function(){
  var role = curRole || 'ADMIN';

  if(role === 'OPERATOR' || role === 'CLIENT'){
    // Solo operaciones en menú cliente
    document.querySelectorAll('#navCliente .nav-a').forEach(function(a){
      var s = a.getAttribute('data-s') || '';
      a.style.display = OPS_MODS.indexOf(s) >= 0 ? '' : 'none';
    });
    document.querySelectorAll('#navCliente .seg-h, #navCliente .seg-c').forEach(function(el, i, arr){
      // mostrar solo el primer bloque Operaciones
    });
    // Recalcular segmentos
    document.querySelectorAll('#navCliente .seg-c').forEach(function(seg){
      var visible = [].some.call(seg.querySelectorAll('.nav-a'), function(a){ return a.style.display !== 'none'; });
      var h = seg.previousElementSibling;
      if(h && h.classList.contains('seg-h')) h.style.display = visible ? '' : 'none';
      seg.style.display = visible ? '' : 'none';
    });
    // Despacho oculto para CLIENT; OPERATOR tampoco ve despacho (trabaja en cliente)
    document.querySelectorAll('#navDespacho .nav-a').forEach(function(a){ a.style.display = 'none'; });
    var badge = document.querySelector('.hdr-badge');
    if(badge) badge.textContent = roleLabel(role);
    return;
  }

  if(typeof _aplicarMenus === 'function') _aplicarMenus();
  var badge = document.querySelector('.hdr-badge');
  if(badge) badge.textContent = roleLabel(role);
};

var _puede = window.puede;
window.puede = function(accion){
  var role = curRole || 'ADMIN';
  if(role === 'ADMIN') return true;
  if(role === 'OPERATOR' || role === 'CLIENT'){
    return ['venta','compra','caja','cartera','producto_lectura'].indexOf(accion) >= 0;
  }
  if(typeof _puede === 'function') return _puede(accion);
  return false;
};

/* ---- Login CLIENT / OPERATOR → workspace del cliente ---- */
var _doLogin = window.doLogin;
window.doLogin = function(){
  var u = ((document.getElementById('lu')||{}).value||'').trim();
  var p = (document.getElementById('lp')||{}).value || '';
  var user = null;
  try{ user = UserManager.find(u); }catch(e){}

  if(user && user.password === p && (user.role === 'CLIENT' || user.role === 'OPERATOR')){
    if(user.status !== 'active'){ toast('Usuario inactivo', true); return; }
    var cli = (db.clientes||[]).find(function(c){ return String(c.id)===String(user.clienteId); });
    if(!cli){ toast('Cliente vinculado no encontrado. Pida al administrador que lo asigne.', true); return; }

    curUser = user.username;
    curRole = user.role;
    user.lastLogin = new Date().toISOString();
    user.loginCount = (user.loginCount||0)+1;
    UserManager.save();

    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    var hu = document.getElementById('hdrUser');
    if(hu) hu.textContent = curUser + ' · ' + roleLabel(curRole);

    if(typeof ld==='function') ld();
    activeCli = cli;
    if(typeof ensure==='function') ensure(activeCli);

    var nd = document.getElementById('navDespacho');
    var nc = document.getElementById('navCliente');
    if(nd){ nd.classList.add('hidden'); nd.classList.remove('flex'); }
    if(nc){ nc.classList.remove('hidden'); nc.classList.add('flex'); }
    document.getElementById('workspace').classList.remove('hidden');
    document.querySelectorAll('main > .sec').forEach(function(x){ x.classList.remove('on'); });

    var wn = document.getElementById('wsCliName'); if(wn) wn.textContent = activeCli.nombre;
    var wi = document.getElementById('wsCliId'); if(wi) wi.textContent = (activeCli.ident||'')+' · '+(activeCli.regimen||'');
    var hc = document.getElementById('hdrCli'); if(hc){ hc.classList.remove('hidden'); hc.textContent = activeCli.nombre; }

    // Ocultar "Volver al Despacho" para estos roles
    document.querySelectorAll('button, a').forEach(function(el){
      var t = (el.textContent||'') + (el.getAttribute('onclick')||'');
      if(/volverDespacho|Volver al Despacho/i.test(t)) el.style.display = 'none';
    });

    aplicarMenusPorRol();
    if(typeof navCli==='function') navCli(null, 'cFact');
    toast('Bienvenido · ' + roleLabel(curRole) + ' · ' + (activeCli.nombre||''));
    if(typeof bit==='function') bit('Login '+curRole, user.username+' → '+activeCli.ident);
    return;
  }

  if(typeof _doLogin === 'function'){
    var r = _doLogin.apply(this, arguments);
    setTimeout(aplicarMenusPorRol, 200);
    return r;
  }
};

/* ---- Perfil profesional ---- */
window.svPerfil = function(){
  if(!db.perfil) db.perfil = {};
  var g = function(id){ return ((document.getElementById(id)||{}).value||'').trim(); };
  db.perfil.nombre = g('prNombre') || 'JavtefaConsulting';
  db.perfil.ruc = g('prRuc');
  db.perfil.email = g('prEmail');
  db.perfil.telefono = g('prTel');
  db.perfil.tel = g('prTel');
  db.perfil.direccion = g('prDir');
  db.perfil.dir = g('prDir');
  db.perfil.web = g('prWeb') || 'https://sites.google.com/view/javtefaconsulting1/inicio';
  db.perfil.slogan = g('prSlogan') || 'Contabilidad, Auditoría & Tributación';
  db.perfil.desc = g('prDesc');
  db.perfil.horario = g('prHorario');
  db.perfil.secIni = +(g('prSecIni')||1);
  if(typeof sv==='function') sv();
  toast('Perfil del despacho guardado');
  rPerfil();
};

window.rPerfil = function(){
  var p = (db && db.perfil) || {};
  var set = function(id,v){ var el=document.getElementById(id); if(el) el.value = v||''; };
  set('prNombre', p.nombre || 'JavtefaConsulting');
  set('prRuc', p.ruc || '1717171860');
  set('prEmail', p.email || 'javtefaconsulting@gmail.com');
  set('prTel', p.telefono || p.tel || '0987714252');
  set('prDir', p.direccion || p.dir || '10 de Agosto y Arenas, Edificio Casares, Quito');
  set('prWeb', p.web || 'https://sites.google.com/view/javtefaconsulting1/inicio');
  set('prSlogan', p.slogan || 'Contabilidad, Auditoría & Tributación');
  set('prDesc', p.desc || 'Firma de contadores públicos. Formalización, soluciones contables, tributarias y auditoría a su medida. Primera consulta orientativa.');
  set('prHorario', p.horario || 'Lunes a Viernes 8:00–17:00 · Sábados con cita previa');
  set('prSecIni', p.secIni || 1);

  var bn = document.getElementById('prBrandName'); if(bn) bn.textContent = p.nombre || 'JavtefaConsulting';
  var bs = document.getElementById('prBrandSlogan'); if(bs) bs.textContent = p.slogan || 'Contabilidad, Auditoría & Tributación';
  var bd = document.getElementById('prBrandDesc'); if(bd && (p.desc||'')) bd.textContent = p.desc;
  var wb = document.getElementById('prWebBtn');
  if(wb){ wb.href = p.web || 'https://sites.google.com/view/javtefaconsulting1/inicio'; }
};

var _navFirm = window.navFirm;
window.navFirm = function(e,s){
  var r = typeof _navFirm==='function' ? _navFirm.apply(this, arguments) : undefined;
  if(s==='perfil') setTimeout(function(){ rPerfil(); rUsuarios(); }, 40);
  return r;
};

// Defaults perfil
setTimeout(function(){
  if(typeof db!=='undefined' && db && !db.perfil){
    db.perfil = {
      nombre:'JavtefaConsulting', ruc:'1717171860',
      email:'javtefaconsulting@gmail.com', telefono:'0987714252',
      direccion:'10 de Agosto y Arenas, Edificio Casares, Quito',
      web:'https://sites.google.com/view/javtefaconsulting1/inicio',
      slogan:'Contabilidad, Auditoría & Tributación',
      desc:'Firma especializada en formalización, soluciones contables, tributarias y auditoría a su medida.',
      horario:'Lun–Vie 8:00–17:00 · Sáb con cita', secIni:1
    };
  }
}, 600);

console.log('JAVTEFA v6.49.8 OK — Roles OPERATOR/CLIENT · Perfil profesional web');
})();
