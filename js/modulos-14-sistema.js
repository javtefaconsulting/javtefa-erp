/* js/modulos-14-sistema.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 18031-18268 ==== */
/* ===== JAVTEFA v6.49.10 · Login garantizado + reset usuarios ===== */
(function(){
'use strict';

var USERS_KEY = 'jv5_users';

var DEMO_USERS = [
  {id:'USR-001',username:'admin',password:'javtefa2026',fullName:'Administrador',email:'',phone:'',role:'ADMIN',status:'active',notes:'Usuario principal',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0},
  {id:'USR-002',username:'contador',password:'contador123',fullName:'Contador',email:'',phone:'',role:'ACCOUNTANT',status:'active',notes:'',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0},
  {id:'USR-003',username:'cajero',password:'cajero123',fullName:'Cajero',email:'',phone:'',role:'CASHIER',status:'active',notes:'',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0}
];

/** Credenciales siempre válidas (emergencia / demo) */
var FALLBACK = {
  admin: { password:'javtefa2026', role:'ADMIN', fullName:'Administrador' },
  contador: { password:'contador123', role:'ACCOUNTANT', fullName:'Contador' },
  cajero: { password:'cajero123', role:'CASHIER', fullName:'Cajero' }
};

function ensureUserManager(){
  if(typeof UserManager === 'undefined'){
    window.UserManager = {
      users: DEMO_USERS.slice(),
      save: function(){ try{ localStorage.setItem(USERS_KEY, JSON.stringify(this.users)); }catch(e){} },
      find: function(u){ var n=String(u||'').toLowerCase(); return this.users.find(function(x){ return String(x.username||'').toLowerCase()===n && x.status!=='inactive' && x.status!=='locked'; }); },
      getById: function(id){ return this.users.find(function(x){ return x.id===id; }); },
      add: function(u){ u.id='USR-'+String(this.users.length+1).padStart(3,'0'); u.createdAt=new Date().toISOString(); u.lastLogin=null; u.loginCount=0; this.users.push(u); this.save(); return u.id; },
      update: function(id,data){ var u=this.getById(id); if(!u) return false; Object.assign(u,data); this.save(); return true; },
      delete: function(id){ var i=this.users.findIndex(function(x){ return x.id===id; }); if(i<0) return false; this.users.splice(i,1); this.save(); return true; },
      search: function(term){ term=String(term||'').toLowerCase(); return this.users.filter(function(u){ return !term || String(u.fullName||'').toLowerCase().indexOf(term)>=0 || String(u.username||'').toLowerCase().indexOf(term)>=0; }); }
    };
  }
  // Cargar desde storage si hay datos
  try{
    var raw = localStorage.getItem(USERS_KEY);
    if(raw){
      var arr = JSON.parse(raw);
      if(Array.isArray(arr) && arr.length){
        // Sanear: password siempre string
        arr.forEach(function(u){
          if(u.password == null) u.password = '';
          else u.password = String(u.password);
          if(!u.status) u.status = 'active';
        });
        UserManager.users = arr;
      }
    } else {
      UserManager.users = DEMO_USERS.map(function(u){ return Object.assign({}, u); });
      UserManager.save();
    }
  }catch(e){
    UserManager.users = DEMO_USERS.map(function(u){ return Object.assign({}, u); });
  }
  // Si admin no tiene password, restaurar demo
  var adm = UserManager.users.find(function(x){ return String(x.username||'').toLowerCase()==='admin'; });
  if(adm && (!adm.password || adm.password==='')){
    adm.password = 'javtefa2026';
    adm.status = 'active';
    UserManager.save();
  }
}

window.resetLoginUsuariosDemo = function(){
  if(!confirm('¿Restablecer usuarios de acceso a:\nadmin / javtefa2026\ncontador / contador123\ncajero / cajero123\n\nSe mantienen otros usuarios creados si existen, y se corrige admin.')) return;
  ensureUserManager();
  var byUser = {};
  UserManager.users.forEach(function(u){ byUser[String(u.username||'').toLowerCase()] = u; });
  // Forzar demo passwords en los tres básicos
  ['admin','contador','cajero'].forEach(function(name, i){
    var demo = DEMO_USERS[i];
    if(byUser[name]){
      byUser[name].password = demo.password;
      byUser[name].status = 'active';
      byUser[name].role = demo.role;
      if(!byUser[name].fullName) byUser[name].fullName = demo.fullName;
    } else {
      UserManager.users.push(Object.assign({}, demo));
    }
  });
  UserManager.save();
  toast('Usuarios restablecidos. Use admin / javtefa2026');
  var lu = document.getElementById('lu'); if(lu) lu.value = 'admin';
  var lp = document.getElementById('lp'); if(lp) lp.value = '';
  var err = document.getElementById('lerr'); if(err) err.textContent = '';
};

function openApp(user){
  curUser = user.username;
  curRole = user.role || 'ADMIN';
  try{
    sessionStorage.setItem('jv5_s','1');
    sessionStorage.setItem('jv5_u', curUser);
    sessionStorage.setItem('jv5_r', curRole);
  }catch(e){}

  var login = document.getElementById('login');
  var app = document.getElementById('app');
  if(login) login.classList.add('hidden');
  if(app){ app.classList.remove('hidden'); app.classList.add('flex'); }

  var hu = document.getElementById('hdrUser');
  if(hu) hu.textContent = user.fullName || curUser;

  try{ if(typeof ld==='function') ld(); }catch(e){}
  try{
    if((!db || !db.clientes || !db.clientes.length) && curRole==='ADMIN' && typeof seed==='function') seed();
    else if(typeof seedFirmaProv==='function') seedFirmaProv();
  }catch(e){}
  try{ if(typeof initFirm==='function') initFirm(); }catch(e){}
  try{ if(typeof aplicarMenusPorRol==='function') aplicarMenusPorRol(); }catch(e){}

  // Cliente / Operador → workspace
  if((curRole==='CLIENT' || curRole==='OPERATOR') && user.clienteId){
    var cli = (db && db.clientes || []).find(function(c){ return String(c.id)===String(user.clienteId); });
    if(cli){
      activeCli = cli;
      try{ if(typeof ensure==='function') ensure(activeCli); }catch(e){}
      var nd = document.getElementById('navDespacho');
      var nc = document.getElementById('navCliente');
      if(nd){ nd.classList.add('hidden'); nd.classList.remove('flex'); }
      if(nc){ nc.classList.remove('hidden'); nc.classList.add('flex'); }
      var ws = document.getElementById('workspace');
      if(ws) ws.classList.remove('hidden');
      document.querySelectorAll('main > .sec').forEach(function(x){ x.classList.remove('on'); });
      var wn = document.getElementById('wsCliName'); if(wn) wn.textContent = activeCli.nombre;
      var wi = document.getElementById('wsCliId'); if(wi) wi.textContent = (activeCli.ident||'')+' · '+(activeCli.regimen||'');
      var hc = document.getElementById('hdrCli'); if(hc){ hc.classList.remove('hidden'); hc.textContent = activeCli.nombre; }
      try{ if(typeof aplicarMenusPorRol==='function') aplicarMenusPorRol(); }catch(e){}
      try{ if(typeof navCli==='function') navCli(null,'cFact'); }catch(e){}
      toast('Bienvenido · '+(curRole==='CLIENT'?'Cliente':'Operador')+' · '+(activeCli.nombre||''));
      try{ if(typeof bit==='function') bit('Login '+curRole, curUser); }catch(e){}
      return;
    }
  }

  toast('Bienvenido '+(user.fullName||curUser));
  try{ if(typeof bit==='function') bit('Login', curUser); }catch(e){}
}

window.doLogin = function(){
  ensureUserManager();

  var lu = document.getElementById('lu');
  var lp = document.getElementById('lp');
  var err = document.getElementById('lerr');
  var u = String((lu && lu.value) || '').trim();
  var p = String((lp && lp.value) || ''); // no trim middle, but trim ends
  p = p.trim();

  if(err) err.textContent = '';
  if(!u || !p){
    if(err) err.textContent = 'Ingrese usuario y contraseña';
    return;
  }

  var uname = u.toLowerCase();
  var user = UserManager.users.find(function(x){
    return String(x.username||'').trim().toLowerCase() === uname;
  });

  // 1) Fallback demo siempre (aunque exista usuario con otra clave)
  var fb = FALLBACK[uname];
  if(fb && p === fb.password){
    if(!user){
      user = {
        id: 'USR-FB-'+uname,
        username: uname === 'admin' ? 'admin' : uname,
        password: fb.password,
        fullName: fb.fullName,
        role: fb.role,
        status: 'active'
      };
      // persistir admin demo si no existe
      UserManager.users.push(user);
      UserManager.save();
    } else {
      // Alinear password almacenada con la demo usada
      user.password = fb.password;
      user.status = 'active';
      if(!user.role) user.role = fb.role;
      UserManager.save();
    }
    openApp(user);
    return;
  }

  // 2) Usuario en lista
  if(!user){
    if(err) err.textContent = 'Usuario no encontrado';
    toast('Usuario no encontrado', true);
    return;
  }

  var stored = String(user.password == null ? '' : user.password).trim();
  if(stored !== p){
    // Si es admin y la clave guardada está vacía/rara, ofrecer hint
    if(uname==='admin'){
      if(err) err.textContent = 'Contraseña incorrecta. Pruebe javtefa2026 o pulse «Restablecer usuarios de acceso».';
    } else {
      if(err) err.textContent = 'Contraseña incorrecta';
    }
    toast('Contraseña incorrecta', true);
    return;
  }

  if(user.status === 'inactive' || user.status === 'locked'){
    if(err) err.textContent = 'Usuario inactivo o bloqueado';
    toast('Usuario inactivo o bloqueado', true);
    return;
  }

  try{
    user.lastLogin = new Date().toISOString();
    user.loginCount = (user.loginCount||0)+1;
    UserManager.save();
  }catch(e){}

  openApp(user);
};

// Enter key
document.addEventListener('keydown', function(e){
  if(e.key==='Enter'){
    var login = document.getElementById('login');
    if(login && !login.classList.contains('hidden')){
      e.preventDefault();
      doLogin();
    }
  }
});

// Al cargar, asegurar UserManager sano
try{ ensureUserManager(); }catch(e){}

console.log('JAVTEFA v6.49.10 OK — Login admin/javtefa2026 garantizado');
})();
