/* js/core-01.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 4494-12353 ==== */
const SK='javtefa_erp_v6';
/* Parámetros laborales Ecuador (referencia 2026 — ajustar si el gobierno publica cambios) */
/* v2 · SBU desde parametros_sri.json (laboral_iess.sbu_<año>_usd, solo si no está inactivo). Fallback seguro: 482 si el JSON no carga o es inválido */
let SBU=482;
function aplicarSBUDesdeParametros(p){try{const L=p&&p.laboral_iess;if(!L)return false;for(let y=new Date().getFullYear();y>=2026;y--){const v=L['sbu_'+y+'_usd'],o=L['sbu_'+y];if(typeof v==='number'&&isFinite(v)&&v>0&&!(o&&o.activo===false)){SBU=v;return true}}}catch(e){}return false}
try{fetch(window.JAVTEFA_PARAMS_URL||'parametros_sri.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(aplicarSBUDesdeParametros).catch(()=>{})}catch(e){}
const IESS_PERS=0.0945;
const IESS_PAT=0.1115;
const HE_MAX_DIA=4;   // máx. horas extras por día (Cód. Trabajo)
const HE_MAX_SEM=12;  // máx. horas extras por semana
const HE_RECARGO={h100:2.0,h50:1.5,h25:1.25}; // extraordinaria 100%, suplementaria 50%, especial 25%

const CAT=[
 {cod:'1.1.01',nom:'Caja',tipo:'Activo'},{cod:'1.1.02',nom:'Bancos',tipo:'Activo'},
 {cod:'1.1.03',nom:'Cuentas por Cobrar',tipo:'Activo'},{cod:'1.1.04',nom:'Inventario',tipo:'Activo'},
 {cod:'1.1.05',nom:'IVA Compras (Crédito Tributario)',tipo:'Activo'},
 {cod:'1.2.01',nom:'Propiedad Planta y Equipo',tipo:'Activo'},
 {cod:'2.1.01',nom:'Cuentas por Pagar',tipo:'Pasivo'},{cod:'2.1.02',nom:'IVA por Pagar',tipo:'Pasivo'},
 {cod:'2.1.03',nom:'Obligaciones con IESS',tipo:'Pasivo'},
 {cod:'3.1.01',nom:'Capital Social',tipo:'Patrimonio'},{cod:'3.1.02',nom:'Utilidad del Ejercicio',tipo:'Patrimonio'},
 {cod:'4.1.01',nom:'Ventas',tipo:'Ingreso'},{cod:'4.1.02',nom:'Otros Ingresos',tipo:'Ingreso'},
 {cod:'5.1.01',nom:'Costo de Ventas',tipo:'Gasto'},
 {cod:'5.2.01',nom:'Gasto Operativo',tipo:'Gasto'},{cod:'5.2.02',nom:'Gasto Administrativo',tipo:'Gasto'},
 {cod:'5.2.03',nom:'Gasto de Ventas',tipo:'Gasto'},{cod:'5.2.04',nom:'Gasto Financiero',tipo:'Gasto'},
 {cod:'5.2.05',nom:'Gasto Corriente',tipo:'Gasto'},{cod:'5.2.06',nom:'Gasto Sueldos',tipo:'Gasto'},
 {cod:'5.2.07',nom:'Depreciación',tipo:'Gasto'},{cod:'5.2.08',nom:'Gastos Generales',tipo:'Gasto'},
 {cod:'2.1.04',nom:'Retención IVA por Pagar',tipo:'Pasivo'},
 {cod:'2.1.05',nom:'Retención Renta por Pagar',tipo:'Pasivo'},
 {cod:'1.1.06',nom:'Retención IVA a Favor',tipo:'Activo'},
 {cod:'1.1.07',nom:'Retención Renta a Favor',tipo:'Activo'},
 {cod:'1.1.08',nom:'Crédito Tributario ISD',tipo:'Activo'},
 {cod:'5.2.09',nom:'Gasto ISD',tipo:'Gasto'}
];
function ctBase(){return{catalogo:JSON.parse(JSON.stringify(CAT)),asientos:[],ventas:[],compras:[],cobros:[],retenciones:[],empleados:[],nominas:[],arqueos:[],cierres:[],cierresCaja:[],conciliaciones:[],ajustes:[],productos:[],proveedores:[],vacaciones:[],riesgos:[],solicitudesRH:[],certificados:[],capacitaciones:[],clientesFact:[],bajas:[],importaciones:[],liquidaciones:[],provExterior:[],secFact:1,firmaP12:null,formalizacion:[],obligaciones:[],requiereFirma:false,cumplimiento:null};}

let db={perfil:{nombre:'JAVTEFACONSULTING',ruc:'',email:'',telefono:'',direccion:'',secIni:1,cuentasBanc:[]},clientes:[],bitacora:[],firmaProv:[],firmaPagos:[]};
let curUser='admin', curRole='ADMIN', activeCli=null, lineasFact=[], chartVentas=null;

function nId(a){return a&&a.length?Math.max(...a.map(x=>x.id||0))+1:1}
function fM(n){return'$'+Number(n||0).toFixed(2)}
function r2(x){return Math.round((Number(x)+Number.EPSILON)*100)/100}
function toast(m,er){const w=document.getElementById('tw');if(!w){console.log(m);return}const el=document.createElement('div');el.className='toast'+(er?' er':' ok');el.innerHTML=(er?'<i class="fas fa-exclamation-circle mr-1"></i>':'<i class="fas fa-check-circle mr-1"></i>')+m;w.appendChild(el);setTimeout(()=>el.remove(),3200)}

/** Admin principal (nivel 1): autoriza cambios críticos */
const ADMIN1_USER='admin';
function esAdmin1(){return (curUser||'')===ADMIN1_USER||curRole==='ADMIN'&&(curUser==='admin')}
function requerirAdmin(motivo){
  if(esAdmin1())return true;
  // Otros usuarios (admin2, contador, cajero) deben pedir clave del admin1
  const pass=prompt('Autorización requerida (Administrador 1)\nAcción: '+(motivo||'operación sensible')+'\n\nIngrese la contraseña de «admin»:');
  if(pass===null)return false;
  // Validar contra UserManager
  let ok=false;
  try{
    if(typeof UserManager!=='undefined'){
      const u=UserManager.find(ADMIN1_USER);
      if(u&&u.password===pass)ok=true;
    }
  }catch(e){}
  if(!ok){toast('Autorización denegada',true);bit('Auth denegada',motivo+' · por '+curUser);return false}
  bit('Auth admin1',motivo+' · autorizado a '+curUser);
  return true;
}

function bit(a,d){
  if(!db.bitacora)db.bitacora=[];
  const det=d==null?'':String(d);
  db.bitacora.unshift({id:Date.now()+Math.random(),fh:new Date().toLocaleString('es-EC'),usuario:curUser||'sistema',accion:String(a||''),detalle:det,cli:activeCli?(activeCli.ident||''):'',cliNom:activeCli?(activeCli.nombre||''):''});
  if(db.bitacora.length>1000)(db.bitacoraArchivo=db.bitacoraArchivo||[]).push(...db.bitacora.splice(1000));   // se archiva, no se borra
  try{clearTimeout(window._bitSvT);window._bitSvT=setTimeout(()=>{try{sv()}catch(e){}},400)}catch(e){}
}
const DB_VERSION=30;
function sv(){
  try{
    db.version=DB_VERSION;
    db.savedAt=new Date().toISOString();
    localStorage.setItem(SK,JSON.stringify(db));
    // Auto-backup silencioso cada 7 días (segunda copia)
    const last=localStorage.getItem('jv_autobackup_at')||'';
    const week=7*24*3600*1000;
    if(!last||(Date.now()-new Date(last).getTime())>week){
      try{localStorage.setItem('jv_autobackup',JSON.stringify(db));localStorage.setItem('jv_autobackup_at',new Date().toISOString());}catch(e2){}
    }
  }catch(e){
    try{localStorage.removeItem('jv_autobackup');localStorage.removeItem('jv_autobackup_at');localStorage.setItem(SK,JSON.stringify(db));toast('Almacenamiento casi lleno: se liberó la copia automática. Exporte un respaldo.',true);return}catch(e3){}
    toast('No se pudo guardar (¿almacenamiento lleno?). Exporte un respaldo.',true)}
}
function migrateDb(p){
  if(!p)return p;
  const v=p.version||1;
  (p.clientes||[]).forEach(c=>{
    if(!c.contData)c.contData=ctBase();
    const d=c.contData;
    ['asientos','ventas','compras','cobros','retenciones','productos','proveedores','bajas','importaciones','liquidaciones','obligaciones'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});
    if(!d.secMap)d.secMap={};
    if(d.secFact&&!d.secMap['001-001'])d.secMap['001-001']=d.secFact;
  });
  if(!p.firmaProv)p.firmaProv=[];
  if(!p.firmaPagos)p.firmaPagos=[];
  p.version=DB_VERSION;
  return p;
}
function ld(){
  try{
    let r=localStorage.getItem(SK);
    if(!r){r=localStorage.getItem('javtefa_erp_v5');if(r)localStorage.setItem(SK,r)}
    if(r){
      const p=migrateDb(JSON.parse(r));
      db={...db,...p};if(!Array.isArray(db.bitacora))db.bitacora=[];
      (db.clientes||[]).forEach(c=>{ensure(c);if(typeof ensureFirmaData==='function'&&c.servicios?.firma)ensureFirmaData(c)});
    }
    // Aviso respaldo
    setTimeout(()=>{
      const last=localStorage.getItem('jv_last_manual_backup')||db.savedAt||'';
      if(last){
        const days=(Date.now()-new Date(last).getTime())/(24*3600*1000);
        if(days>7)toast('Han pasado '+Math.floor(days)+' días sin respaldo manual. Use Copia de seguridad.',true);
      }
    },2500);
  }catch(e){console.log('ld',e)}
}
function aplicarMenusPorRol(){
  const role=curRole||'ADMIN';
  const hideCashierDesp=['usuarios','auditoria','backup','perfil','reportes'];
  const hideCashierCli=['cPlan','cBG','cER','cConcB','cConcT','cAjust','cCierre','cFormSRI','cImp','cLiq','cImpProv','cNom','cVac','cRies','cSol','cCert','cFormal','cDiario','cMayor','cCumple','cSuperC','cMinTrab','cUafe','cSenae','cNiif','cInen','cOtrasEnt'];
  const hideAccDesp=['usuarios'];
  document.querySelectorAll('#navDespacho .nav-a').forEach(a=>{
    const s=a.getAttribute('data-s')||'';
    let show=true;
    if(role==='CASHIER'&&hideCashierDesp.includes(s))show=false;
    if(role==='ACCOUNTANT'&&hideAccDesp.includes(s))show=false;
    a.style.display=show?'':'none';
  });
  document.querySelectorAll('#navCliente .nav-a').forEach(a=>{
    const s=a.getAttribute('data-s')||'';
    let show=true;
    if(role==='CASHIER'&&hideCashierCli.includes(s))show=false;
    a.style.display=show?'':'none';
  });
  // Ocultar segmentos vacíos del menú cliente
  document.querySelectorAll('#navCliente .seg-c').forEach(seg=>{
    const visible=[...seg.querySelectorAll('.nav-a')].some(a=>a.style.display!=='none');
    const h=seg.previousElementSibling;
    if(h&&h.classList.contains('seg-h'))h.style.display=visible?'':'none';
    if(!visible)seg.style.display='none'; else seg.style.display='';
  });
  const badge=document.querySelector('.hdr-badge');
  if(badge)badge.textContent=role==='ADMIN'?'Admin':role==='ACCOUNTANT'?'Contador':'Cajero';
  // Bloquear acciones críticas por rol
  document.querySelectorAll('[data-admin-only]').forEach(el=>{el.style.display=role==='ADMIN'?'':'none'});
  document.querySelectorAll('[data-no-cashier]').forEach(el=>{el.style.display=role==='CASHIER'?'none':''});
}
function puede(accion){
  const role=curRole||'ADMIN';
  if(role==='ADMIN')return true;
  const contador=['venta','compra','retencion','nc','reporte','contabilidad','caja','inventario','ats'];
  const cajero=['venta','caja','cartera','producto_lectura'];
  if(role==='ACCOUNTANT')return contador.includes(accion)||accion==='backup_no';
  if(role==='CASHIER')return cajero.includes(accion);
  return false;
}


function ensure(c){const d=c.contData;if(!d){c.contData=ctBase();return}['asientos','ventas','compras','cobros','retenciones','empleados','nominas','arqueos','cierres','cierresCaja','conciliaciones','ajustes','productos','proveedores','vacaciones','riesgos','solicitudesRH','certificados','capacitaciones','clientesFact','formalizacion','obligaciones','bajas','importaciones','liquidaciones','provExterior'].forEach(k=>{if(!d[k])d[k]=[]});if(!d.catalogo)d.catalogo=JSON.parse(JSON.stringify(CAT));if(!d.secFact)d.secFact=1}

function vDV(c){let s=0;const d=c.split('').map(Number);for(let i=0;i<9;i++){let v=d[i];if(i%2===0){v*=2;if(v>9)v-=9}s+=v}return(10-(s%10))%10===d[9]}
function vId(t,n){if(!n)return null;if(t==='Cédula'||t==='CEDULA'){if(!/^\d{10}$/.test(n))return'Cédula: 10 dígitos';const p=+n.substring(0,2);if(p<1||p>24)return'Provincia inválida';if(+n[2]>=6)return'Tercer dígito inválido';if(!vDV(n))return'Dígito verificador incorrecto';return null}if(t==='RUC'){if(!/^\d{13}$/.test(n))return'RUC: 13 dígitos exactos';if(!vDV(n.substring(0,10)))return'Dígito verificador incorrecto';return null}return null}
function valCedRuc(){document.getElementById('cIdErr').textContent=vId(document.getElementById('cTipo').value,document.getElementById('cIdent').value.trim())||''}
function checkBanc(id,aid){const v=+document.getElementById(id).value||0;const el=document.getElementById(aid);if(el)el.classList.toggle('show',v>500)}

function doLogin(){
  const u=(document.getElementById('lu').value||'').trim();
  const p=document.getElementById('lp').value||'';
  const err=document.getElementById('lerr');
  if(err)err.textContent='';
  if(!u||!p){if(err)err.textContent='Ingrese usuario y contraseña';return}
  let user=null;
  try{if(typeof UserManager!=='undefined')user=UserManager.find(u)}catch(e){}
  if(user&&user.password===p){
    curUser=user.username;curRole=user.role||'ADMIN';
    user.lastLogin=new Date().toISOString();user.loginCount=(user.loginCount||0)+1;UserManager.save();
    sessionStorage.setItem('jv5_s','1');sessionStorage.setItem('jv5_u',curUser);sessionStorage.setItem('jv5_r',curRole);
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');document.getElementById('app').classList.add('flex');
    document.getElementById('hdrUser').textContent=user.fullName||curUser;
    ld();if(!db.clientes||!db.clientes.length)seed();else if(typeof seedFirmaProv==='function')seedFirmaProv();initFirm();if(typeof aplicarMenusPorRol==='function')aplicarMenusPorRol();
    bit('Login',curUser);toast('Bienvenido '+(user.fullName||curUser));
    return;
  }
  const h0=localStorage.getItem('jv_admin_hash');   // respaldo local: solo hash SHA-256, sin clave en el código
  if(u===ADMIN1_USER&&h0&&window.crypto&&crypto.subtle){sha256Hex(p).then(h=>{if(h!==h0){if(err)err.textContent='Usuario o contraseña incorrectos';return}
    curUser='admin';curRole='ADMIN';
    sessionStorage.setItem('jv5_s','1');sessionStorage.setItem('jv5_u',curUser);sessionStorage.setItem('jv5_r',curRole);
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');document.getElementById('app').classList.add('flex');
    document.getElementById('hdrUser').textContent=curUser;
    ld();if(!db.clientes||!db.clientes.length)seed();else if(typeof seedFirmaProv==='function')seedFirmaProv();initFirm();toast('Bienvenido admin');
  });return}
  if(err)err.textContent='Usuario o contraseña incorrectos';
}
function sha256Hex(t){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''))}
function fijarClaveAdmin(c){if(sessionStorage.getItem('jv5_s')!=='1'||curRole!=='ADMIN'||String(c||'').length<10)return Promise.resolve('Inicie sesión como admin y use 10 caracteres o más');return sha256Hex(c).then(h=>{localStorage.setItem('jv_admin_hash',h);return 'Clave de respaldo guardada'})}
function doLogout(){sessionStorage.clear();location.reload()}
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&!document.getElementById('login').classList.contains('hidden')){e.preventDefault();doLogin()}});

function seedFirmaProv(){
  if(db.firmaProv&&db.firmaProv.length)return;
  db.firmaProv=[{
    id:1,ruc:'1790012345001',nombre:'Security Data',contacto:'Ventas',tel:'02-2222333',fPago:'Transferencia',
    precios:{
      '7dias':{compra:5,utilidad:40,pvp:7},'30dias':{compra:10,utilidad:50,pvp:15},
      '1ano':{compra:60,utilidad:58.33,pvp:95},'2anos':{compra:100,utilidad:50,pvp:150},
      '3anos':{compra:140,utilidad:42.86,pvp:200},'4anos':{compra:170,utilidad:41.18,pvp:240},
      '5anos':{compra:200,utilidad:40,pvp:280}
    }
  }];
}
function seed(){
  /* Instalación limpia: sin clientes ni productos de demostración */
  if(!db.clientes) db.clientes=[];
  if(!db.bitacora) db.bitacora=[];
  if(!db.firmaProv) db.firmaProv=[];
  if(!db.firmaPagos) db.firmaPagos=[];
  if(!db.perfil) db.perfil={nombre:'JAVTEFACONSULTING',ruc:'',email:'',telefono:'',direccion:'',secIni:1,cuentasBanc:[]};
  /* Catálogo de referencia de proveedores de firma (editable; no es dato del cliente) */
  seedFirmaProv();
  try{ sv(); }catch(e){}
  try{ if(typeof toast==='function') toast('Instalación limpia lista. Registre su primer cliente.'); }catch(e){}
}

function navFirm(e,s){
  if(s==='reportes'){setTimeout(function(){try{rReportesDespacho()}catch(e){}},40);}

  if(e)e.preventDefault();
  document.querySelectorAll('#navDespacho .nav-a').forEach(a=>a.classList.toggle('on',a.dataset.s===s));
  document.querySelectorAll('main > .sec').forEach(x=>x.classList.remove('on'));
  document.getElementById('workspace').classList.add('hidden');
  const sec=document.getElementById('sec-'+s);if(sec)sec.classList.add('on');
  if(s==='dash')initFirm();if(s==='clientes')rCli();if(s==='firmas'){try{var fr=document.getElementById('firmasModuleFrame');if(fr){/* módulo embebido listo */}}catch(e){}}if(s==='auditoria'){try{rBit()}catch(e){console.error(e)}}if(s==='perfil')rPerfil();if(s==='backup')mostrarEstadoBackup();if(s==='usuarios')rUsuarios();
}
function initFirm(){
  const cf=db.clientes.filter(c=>c.servicios.firma).length,cc=db.clientes.filter(c=>c.servicios.contabilidad).length;
  const porV=db.clientes.filter(c=>c.servicios.firma&&diasR(c.firmaData?.fCaduc)<=30&&diasR(c.firmaData?.fCaduc)>0).length;
  document.getElementById('firmCards').innerHTML=`
    <div class="card-s"><div class="num">${db.clientes.length}</div><div class="lbl">Total Clientes</div></div>
    <div class="card-s"><div class="num">${cf}</div><div class="lbl">Con Firma</div></div>
    <div class="card-s"><div class="num">${cc}</div><div class="lbl">Con Contabilidad</div></div>
    <div class="card-s" style="border-top-color:#f59e0b"><div class="num">${porV}</div><div class="lbl">Firmas por vencer</div></div>`;
  document.getElementById('pickCli').innerHTML=db.clientes.map(c=>`<option value="${c.id}">${c.nombre} (${c.ident})</option>`).join('')||'<option value="">Sin clientes</option>';
  document.getElementById('dashVenc').innerHTML=db.clientes.filter(c=>c.servicios.firma).map(c=>{
    const d=diasR(c.firmaData?.fCaduc);return`<tr><td>${c.nombre}</td><td>${c.ident}</td><td>${c.firmaData?.fCaduc||'—'}</td><td>${badge(d)}</td></tr>`;
  }).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin firmas</td></tr>';
}
function diasR(f){if(!f)return 9999;const h=new Date();h.setHours(0,0,0,0);return Math.ceil((new Date(f)-h)/864e5)}
function badge(d){if(d<=0)return'<span class="badge b-e">Caducado</span>';if(d<=30)return'<span class="badge b-w">Por vencer</span>';return'<span class="badge b-ok">Vigente</span>'}
function togSeg(el){el.classList.toggle('col');const n=el.nextElementSibling;if(n&&n.classList.contains('seg-c'))n.classList.toggle('col')}

function entrarCliente(){
  const id=+document.getElementById('pickCli').value;if(!id){toast('Seleccione un cliente',true);return}
  activeCli=db.clientes.find(c=>c.id===id);if(!activeCli)return;ensure(activeCli);
  document.getElementById('navDespacho').classList.add('hidden');document.getElementById('navCliente').classList.remove('hidden');document.getElementById('navCliente').classList.add('flex');
  document.querySelectorAll('main > .sec').forEach(x=>x.classList.remove('on'));
  document.getElementById('workspace').classList.remove('hidden');
  document.getElementById('wsCliName').textContent=activeCli.nombre;
  document.getElementById('wsCliId').textContent=activeCli.ident+' · '+activeCli.regimen;
  document.getElementById('hdrCli').classList.remove('hidden');document.getElementById('hdrCli').textContent=activeCli.nombre;
  const hoy=new Date().toISOString().slice(0,10);
  ['vFecha','gFecha','arFecha','rtFecha','ajFecha','cnFecha','riFecha','soFecha','vaInicio','ceInicio','ccFecha'].forEach(i=>{const e=document.getElementById(i);if(e&&!e.value)e.value=hoy});

// Fecha movimiento bancario = fecha de compra/gasto por defecto + sincronizar al cambiar
(function(){
  function syncBancFecha(){
    var f=document.getElementById('gFecha');
    var b=document.getElementById('gFechaBanc');
    if(f&&b){
      if(!b.value || b.dataset.auto!=='0'){ b.value=f.value; b.dataset.auto='1'; }
      if(!f._bancBound){
        f._bancBound=1;
        f.addEventListener('change',function(){ if(b.dataset.auto!=='0') b.value=f.value; });
        b.addEventListener('input',function(){ b.dataset.auto='0'; }); // si el usuario la cambia, no forzar
      }
    }
    var vf=document.getElementById('vFecha');
    var vb=document.getElementById('vFechaBanc');
    if(vf&&vb){
      if(!vb.value || vb.dataset.auto!=='0'){ vb.value=vf.value; vb.dataset.auto='1'; }
      if(!vf._bancBound){
        vf._bancBound=1;
        vf.addEventListener('change',function(){ if(vb.dataset.auto!=='0') vb.value=vf.value; });
        vb.addEventListener('input',function(){ vb.dataset.auto='0'; });
      }
    }
  }
  setInterval(syncBancFecha, 1500);
  document.addEventListener('DOMContentLoaded', syncBancFecha);
})();

  const meses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  ['ivaMes','czMes'].forEach(id=>{const s=document.getElementById(id);if(s&&!s.options.length)s.innerHTML=meses.map(m=>`<option>${m}</option>`).join('')});
  lineasFact=[];actualizarNumFact();navCli(null,'cDash');bit('Entró a cliente',activeCli.nombre);sv();
}
function salirCliente(){
  activeCli=null;document.getElementById('navCliente').classList.add('hidden');document.getElementById('navCliente').classList.remove('flex');
  document.getElementById('navDespacho').classList.remove('hidden');document.getElementById('workspace').classList.add('hidden');
  document.getElementById('hdrCli').classList.add('hidden');navFirm(null,'dash');
}
function navCli(e,s){
  if(e)e.preventDefault();if(!activeCli)return;
  document.querySelectorAll('#navCliente .nav-a').forEach(a=>a.classList.toggle('on',a.dataset.s===s));
  document.querySelectorAll('#workspace .sec').forEach(x=>x.classList.remove('on'));
  const sec=document.getElementById('sec-'+s);if(sec)sec.classList.add('on');
  ensure(activeCli);
  const map={cReportes:()=>{try{rReportesCliente()}catch(e){}},cDash:()=>{rCliDash();if(!document.getElementById('btnResetTx')){const p=document.querySelector('#sec-cDash .panel')||document.getElementById('sec-cDash');if(p){const b=document.createElement('button');b.id='btnResetTx';b.className='btn btn-d btn-sm mt-2';b.innerHTML='<i class="fas fa-eraser"></i> Reset transacciones';b.onclick=function(){window.resetTransaccionesCliente()};p.appendChild(b)}}},cCal:()=>{rCalendario();mostrarInfoCalSri()},cFact:()=>{ensureFactUI();actualizarNumFact();if(!lineasFact.length)addLinea();rVentas();renderP12Status();actualizarAvisoConsumidorFinal();aplicarModoNegocioPopular()},cFormal:()=>{resetFormalForm();rFormal()},cComp:()=>{fillProvSel();rCompras()},cCart:()=>{rCartera();if(document.getElementById('cartFecha')&&!document.getElementById('cartFecha').value)document.getElementById('cartFecha').value=new Date().toISOString().slice(0,10)},cArq:()=>{calcArqueo();rArqueo()},cCierreCaja:()=>{if(document.getElementById('ccFecha')&&!document.getElementById('ccFecha').value)document.getElementById('ccFecha').value=new Date().toISOString().slice(0,10);calcCierreCaja();rCierresCaja()},cProd:()=>{fillProdProvSel();rProductos();if(!document.getElementById('prEditId').value)resetProdForm()},cProduccion:()=>{if(typeof rProduccion==='function')rProduccion()},cKardex:()=>{if(typeof rKardex==='function')rKardex()},cChecklist:()=>{if(typeof rChecklistDeclaracion==='function')rChecklistDeclaracion()},cPortal:()=>{if(typeof rPortalCliente==='function')rPortalCliente()},cProv:rProvCli,cDiario:()=>{ensureCatalogoCompleto();repararAsientosOperativos();rDiario();if(!document.getElementById('btnSyncConta')){const p=document.querySelector('#sec-cDiario .panel');if(p){const b=document.createElement('button');b.id='btnSyncConta';b.className='btn btn-n btn-sm mt-2';b.innerHTML='<i class="fas fa-link"></i> Sincronizar contabilidad';b.onclick=refrescarContabilidad;p.appendChild(b)}}},cMayor:()=>{ensureCatalogoCompleto();repararAsientosOperativos();fillMayor();rMayor()},cPlan:()=>{ensureCatalogoCompleto();rPlan()},cSitIni:()=>{ensureCatalogoCompleto();if(typeof rSituacionInicial==='function')rSituacionInicial()},cBG:()=>{ensureCatalogoCompleto();repararAsientosOperativos();rBG()},cER:()=>{ensureCatalogoCompleto();repararAsientosOperativos();rER()},cConcB:rConcB,cConcT:()=>{repararAsientosOperativos();rConcT()},cAjust:rAjustes,cCierre:()=>{initCzMes();rCierres();setTimeout(verificarPreCierre,30)},cIva:()=>{initIvaMes();repararAsientosOperativos();cargarIva()},cRet:()=>{if(document.getElementById('rtFecha')&&!document.getElementById('rtFecha').value)document.getElementById('rtFecha').value=new Date().toISOString().slice(0,10);repararAsientosOperativos();rRet()},cBanc:rBanc,cFormSRI:()=>{initFormSRI();if(!document.getElementById('btnAts')){const p=document.querySelector('#sec-cFormSRI .panel');if(p){const b=document.createElement('button');b.id='btnAts';b.className='btn btn-o btn-sm mt-2';b.innerHTML='<i class="fas fa-file-export"></i> Exportar ATS (TXT apoyo)';b.onclick=exportarATS;p.appendChild(b)}}},cNom:()=>{rNom();if(document.getElementById('payFecha')&&!document.getElementById('payFecha').value)document.getElementById('payFecha').value=new Date().toISOString().slice(0,10)},cVac:()=>{fillEmp('vaEmp');rVac()},cRies:()=>{fillEmp('riEmp');rRies()},cSol:()=>{fillEmp('soEmp');rSolRH()},cCert:()=>{fillEmp('ceEmp');rCert();resetCertForm()},cInv:rInventario,cAnalisisFin:function(){try{if(typeof window.rAnalisisFinanciero==='function')window.rAnalisisFinanciero();else console.warn('rAnalisisFinanciero missing')}catch(e){console.warn(e)}},cBaja:()=>{fillBajaProd();rBajas();if(document.getElementById('bjFecha')&&!document.getElementById('bjFecha').value)document.getElementById('bjFecha').value=new Date().toISOString().slice(0,10)},cImp:rImportaciones,cLiq:()=>{fillLiqDau();rLiquidaciones()},cImpProv:rProvExt,cCumple:rCumple,cSuperC:rSuperC,cMinTrab:rMinTrab,cUafe:rUafe,cSenae:rSenae,cNiif:rNiif,cInen:rInen,cOtrasEnt:rOtrasEnt};
  if(map[s])map[s]();
}

/* CLIENTES DESPACHO - same logic compacted */
function rCli(){
  const q=(document.getElementById('cliBuscar')?.value||'').toLowerCase();
  document.getElementById('cliTabla').innerHTML=db.clientes.filter(c=>c.nombre.toLowerCase().includes(q)||c.ident.includes(q)).map(c=>`
    <tr><td class="font-medium">${c.nombre}<div class="text-[10px] text-slate-400">${({PERSONA_NATURAL:'Persona Natural',SOCIEDAD:'Sociedad',SUCURSAL_EXT:'Sucursal ext.',INST_PUBLICA:'Inst. pública',ONG:'ONG / Fundación'}[c.tipoContribuyente]||c.tipoContribuyente||'')}${(c.tipoSociedad?' · '+c.tipoSociedad:'')}</div></td><td>${c.ident} <span class="text-xs text-slate-400">(${c.tipoId})</span></td><td class="text-xs">${c.regimen}</td>
    <td>${c.obligadoContabilidad?'<span class="badge b-w">Oblig.Contab.</span> ':''}${c.facturacionElectronica!==false?'<span class="badge b-i">FE</span> ':''}${c.agenteRetencion?'<span class="badge b-e">Ag.Ret.</span> ':''}${c.servicios?.firma?'<span class="badge b-ok">Firma</span> ':''}${c.servicios?.contabilidad?'<span class="badge b-ok">Contable</span> ':''}${c.servicios?.rh?'<span class="badge b-i">RH</span>':''}</td>
    <td>${c.estado}</td>
    <td class="text-right space-x-1">
      <button class="btn btn-o btn-sm" onclick="editCli(${c.id})"><i class="fas fa-edit"></i></button>
      <button class="btn btn-d btn-sm" onclick="delCli(${c.id})"><i class="fas fa-trash"></i></button>
      <button class="btn btn-n btn-sm" onclick="document.getElementById('pickCli').value=${c.id};entrarCliente()"><i class="fas fa-sign-in-alt"></i></button>
    </td></tr>`).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin clientes</td></tr>';
}

function onTipoContribChange(){
  const tc=(document.getElementById('cTipoContrib')?.value||'');
  const box=document.getElementById('boxTipoSociedad');
  if(box) box.classList.toggle('hidden', tc!=='SOCIEDAD' && tc!=='SUCURSAL_EXT');
  // Sugerir tipo ID
  const tipoEl=document.getElementById('cTipo');
  if(tipoEl && !tipoEl.dataset.userTouched){
    if(tc==='PERSONA_NATURAL'){ /* puede ser cédula o RUC */ }
    else if(tc){ tipoEl.value='RUC'; try{valCedRuc()}catch(e){} }
  }
  syncObligContabilidad();
}
function syncObligContabilidad(){
  const reg=(document.getElementById('cRegimen')?.value||'');
  const tipo=(document.getElementById('cTipo')?.value||'');
  const tc=(document.getElementById('cTipoContrib')?.value||'');
  const el=document.getElementById('cObligCont');
  if(!el)return;
  const ident=(document.getElementById('cIdent')?.value||'').replace(/\D/g,'');
  // Sociedades, ONG, instituciones públicas y RUC 3er dígito 9 → obligados a llevar contabilidad
  const esSociedad = tc==='SOCIEDAD' || tc==='SUCURSAL_EXT' || tc==='INST_PUBLICA' || tc==='ONG'
    || (tipo==='RUC'&&ident.length===13&&ident[2]==='9');
  if(!el.dataset.userTouched){
    if(esSociedad) el.checked=true;
    else if(tc==='PERSONA_NATURAL'){
      // PN: obligatorio si supera límites legales (capital/ingresos/gastos); no forzar
      // Usuario marca según guía SRI "Personas naturales obligadas a llevar contabilidad"
    }
  }
}
document.addEventListener('change',e=>{
  if(e.target&&(e.target.id==='cObligCont'))e.target.dataset.userTouched='1';
  if(e.target&&(e.target.id==='cTipo'))e.target.dataset.userTouched='1';
  if(e.target&&['cRegimen','cTipo','cIdent','cNombre','cTipoContrib','cTipoSociedad'].includes(e.target.id))syncObligContabilidad();
});

function svCli(){
  const tipo=document.getElementById('cTipo').value,ident=document.getElementById('cIdent').value.trim();
  const err=vId(tipo,ident);if(err){toast(err,true);return}
  const nombre=document.getElementById('cNombre').value.trim();if(!nombre){toast('Ingrese nombre',true);return}
  const tipoContrib=(document.getElementById('cTipoContrib')?.value||'').trim();
  if(!tipoContrib){toast('Seleccione el tipo de contribuyente',true);return}
  if((tipoContrib==='SOCIEDAD'||tipoContrib==='SUCURSAL_EXT') && !(document.getElementById('cTipoSociedad')?.value)){
    toast('Seleccione el tipo de sociedad (Supercias)',true);return
  }
  const idEdit=document.getElementById('cId').value;
  const data={
    tipoId:tipo,ident,
    regimen:document.getElementById('cRegimen').value,
    tipoContribuyente:document.getElementById('cTipoContrib')?.value||'',
    tipoSociedad:document.getElementById('cTipoSociedad')?.value||'',
    tipoInscripcion:document.getElementById('cTipoInscrip')?.value||'PRIMERA',
    artesano:!!document.getElementById('cArtesano')?.checked,
    excluidoRimpe:!!document.getElementById('cExcluidoRimpe')?.checked,
    actividad:document.getElementById('cActividad')?.value||'COMERCIO',
    nombre,tel:document.getElementById('cTel').value,email:document.getElementById('cEmail').value,dir:document.getElementById('cDir').value,
    estab:document.getElementById('cEstab')?.value||'001',
    numEstab:+(document.getElementById('cNumEstab')?.value||1),
    ciiu:document.getElementById('cCiiu')?.value||'',
    actSecundarias:document.getElementById('cActSec')?.value||'',
    obligadoContabilidad:!!document.getElementById('cObligCont')?.checked,
    agenteRetencion:!!document.getElementById('cAgenteRet')?.checked,
    contribuyenteEspecial:!!document.getElementById('cContEsp')?.checked,
    facturacionElectronica:!!document.getElementById('cFactElect')?.checked,
    ambienteFE:document.getElementById('cAmbienteFE')?.value||'0',
    oficioFE:document.getElementById('cOficioFE')?.value||'',
    ptoEmi:(document.getElementById('cPtoEmi')?.value||'001').toString().padStart(3,'0'),
    secFactIni:+(document.getElementById('cSecFact')?.value||1),
    ultAuth:document.getElementById('cUltAuth')?.value||'',
    servicios:{firma:document.getElementById('cSvFirma').checked,contabilidad:document.getElementById('cSvCont').checked,rh:document.getElementById('cSvRh').checked}
  };
  // Sociedades (3er dígito RUC = 9) siempre obligadas a contabilidad
  const idn=ident.replace(/\D/g,'');
  if(tipo==='RUC'&&idn.length===13&&idn[2]==='9')data.obligadoContabilidad=true;
  let cRef=null;
  if(idEdit){cRef=db.clientes.find(x=>x.id==idEdit);Object.assign(cRef,data)}
  else{cRef={id:nId(db.clientes),estado:'Activo',...data,firmaData:{periodo:'',fCaduc:'',pvp:0,solicitudes:[]},contData:ctBase()};db.clientes.push(cRef)}
  try{aplicarSecuenciaCli(cRef)}catch(e){}
  bit(idEdit?'Editó cliente':'Creó cliente',nombre+(data.obligadoContabilidad?' · Oblig. contab.':''));
  try{const _cx=db.clientes.find(x=>x.ident===ident);if(_cx)aplicarSecuenciaCli(_cx);}catch(e){}sv();document.getElementById('cliForm').classList.add('hidden');rCli();initFirm();toast('Cliente guardado');
  ['cId','cNombre','cTel','cEmail','cIdent','cDir','cCiiu','cActSec','cOficioFE'].forEach(i=>{const e=document.getElementById(i);if(e)e.value=''});
}

// Aplicar secuencia de facturación al contData del cliente

function resetTransaccionesCliente(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  if(!requerirAdmin('resetear transacciones del cliente '+activeCli.nombre))return;
  if(!confirm('¿Borrar TODAS las transacciones de '+activeCli.nombre+'?\nVentas, compras, asientos, cobros, retenciones, arqueos, cierres.\n\nProductos, proveedores y empleados se conservan.\nEsta acción no se puede deshacer.'))return;
  const d=activeCli.contData;
  const keep={productos:d.productos||[],proveedores:d.proveedores||[],empleados:d.empleados||[],catalogo:d.catalogo,secFact:d.secFact||1,secMap:d.secMap||{},firmaP12:d.firmaP12};
  const base=ctBase();
  Object.assign(d, base, keep);
  // Restaurar secuencia configurada
  if(activeCli.secFactIni)d.secFact=activeCli.secFactIni;
  aplicarSecuenciaCli(activeCli);
  bit('RESET transacciones',activeCli.nombre+' · '+activeCli.ident);
  sv();
  toast('Transacciones reiniciadas. Secuencia de facturas: '+d.secFact);
  try{rCliDash()}catch(e){}
}

function aplicarSecuenciaCli(c){
  if(!c.contData)c.contData=ctBase();
  const estab=(c.estab||'001').toString().padStart(3,'0');
  const pto=(c.ptoEmi||'001').toString().padStart(3,'0');
  const sec=+(c.secFactIni||c.contData.secFact||1);
  c.contData.secFact=sec;
  if(!c.contData.secMap)c.contData.secMap={};
  c.contData.secMap[estab+'-'+pto]=sec;
}
function editCli(id){
  const c=db.clientes.find(x=>x.id===id);document.getElementById('cliForm').classList.remove('hidden');
  document.getElementById('cId').value=c.id;document.getElementById('cTipo').value=c.tipoId;document.getElementById('cIdent').value=c.ident;
  document.getElementById('cRegimen').value=c.regimen;
  if(document.getElementById('cTipoContrib')){
    // Migración: si guardaron "Persona Natural" como régimen
    var tc=c.tipoContribuyente||'';
    if(!tc && /persona\s*natural/i.test(c.regimen||'')) tc='PERSONA_NATURAL';
    if(!tc && c.tipoId==='RUC' && (c.ident||'').replace(/\D/g,'').length===13 && (c.ident||'').replace(/\D/g,'')[2]==='9') tc='SOCIEDAD';
    document.getElementById('cTipoContrib').value=tc;
    if(document.getElementById('cTipoSociedad')) document.getElementById('cTipoSociedad').value=c.tipoSociedad||'';
    if(typeof onTipoContribChange==='function') onTipoContribChange();
  }
  if(document.getElementById('cTipoInscrip') && c.tipoInscripcion) document.getElementById('cTipoInscrip').value=c.tipoInscripcion;
  if(document.getElementById('cArtesano')) document.getElementById('cArtesano').checked=!!c.artesano;
  if(document.getElementById('cExcluidoRimpe')) document.getElementById('cExcluidoRimpe').checked=!!c.excluidoRimpe;
  // Si régimen era "Persona Natural", corregir a Régimen General por defecto al editar
  if(/persona\s*natural/i.test(document.getElementById('cRegimen').value||'')) document.getElementById('cRegimen').value='Régimen General';
  document.getElementById('cNombre').value=c.nombre;document.getElementById('cTel').value=c.tel||'';
  document.getElementById('cEmail').value=c.email||'';document.getElementById('cDir').value=c.dir||'';
  if(document.getElementById('cActividad'))document.getElementById('cActividad').value=c.actividad||'COMERCIO';
  if(document.getElementById('cEstab'))document.getElementById('cEstab').value=c.estab||'001';
  if(document.getElementById('cNumEstab'))document.getElementById('cNumEstab').value=c.numEstab||1;
  if(document.getElementById('cCiiu'))document.getElementById('cCiiu').value=c.ciiu||'';
  if(document.getElementById('cActSec'))document.getElementById('cActSec').value=c.actSecundarias||'';
  if(document.getElementById('cObligCont'))document.getElementById('cObligCont').checked=!!c.obligadoContabilidad;
  if(document.getElementById('cAgenteRet'))document.getElementById('cAgenteRet').checked=!!c.agenteRetencion;
  if(document.getElementById('cContEsp'))document.getElementById('cContEsp').checked=!!c.contribuyenteEspecial;
  if(document.getElementById('cFactElect'))document.getElementById('cFactElect').checked=c.facturacionElectronica!==false;
  if(document.getElementById('cAmbienteFE'))document.getElementById('cAmbienteFE').value=c.ambienteFE||'0';
  if(document.getElementById('cOficioFE'))document.getElementById('cOficioFE').value=c.oficioFE||'';
  document.getElementById('cSvFirma').checked=c.servicios?.firma;document.getElementById('cSvCont').checked=c.servicios?.contabilidad;document.getElementById('cSvRh').checked=c.servicios?.rh;
}
function delCli_raw(id){if(!confirm('¿Eliminar cliente?'))return;const c=db.clientes.find(x=>x.id===id);db.clientes=db.clientes.filter(x=>x.id!==id);bit('Eliminó cliente',c?.nombre);sv();rCli();initFirm();toast('Eliminado')}

/* ========== MÓDULO FIRMAS ELECTRÓNICAS (integrado) ========== */
const FIRM_PER=[{id:'7dias',l:'7 días',d:7},{id:'30dias',l:'30 días',d:30},{id:'1ano',l:'1 año',d:365},{id:'2anos',l:'2 años',d:730},{id:'3anos',l:'3 años',d:1095},{id:'4anos',l:'4 años',d:1460},{id:'5anos',l:'5 años',d:1825}];
function firmTab(btn,id){
  document.querySelectorAll('.firm-tab').forEach(b=>{b.classList.remove('bg-navy-900','text-white');b.classList.add('text-slate-600')});
  btn.classList.add('bg-navy-900','text-white');btn.classList.remove('text-slate-600');
  document.querySelectorAll('.ftab-p').forEach(p=>p.classList.add('hidden'));
  document.getElementById('ftab-'+id)?.classList.remove('hidden');
  if(id==='fDash')rFirmaDash();
  if(id==='fCli')rFirmas();
  if(id==='fProv')rFirmaProv();
  if(id==='fPag')rFirmaPagos();
  if(id==='fSol')rFirmaSol();
}
function ensureFirmaData(c){
  if(!c.firmaData)c.firmaData={periodo:'1ano',periodoLabel:'1 año',fInicio:'',fCaduc:'',pvp:0,fPago:'Transferencia',provId:null,pass:'',obs:'',solicitudes:[]};
  if(!c.firmaData.solicitudes)c.firmaData.solicitudes=[];
  if(!c.servicios)c.servicios={firma:false,contabilidad:true,rh:false};
}
function perLabel(id){return (FIRM_PER.find(x=>x.id===id)||{}).l||id||'—'}
function rFirmaDash(){
  const list=db.clientes.filter(c=>c.servicios?.firma);
  list.forEach(ensureFirmaData);
  const total=list.length;
  const ventas=list.reduce((s,c)=>s+(+c.firmaData.pvp||0),0);
  const cobrado=(db.firmaPagos||[]).reduce((s,p)=>s+(+p.monto||0),0);
  const pend=Math.max(0,ventas-cobrado);
  const cad=list.filter(c=>diasR(c.firmaData.fCaduc)<=0).length;
  const porV=list.filter(c=>{const d=diasR(c.firmaData.fCaduc);return d>0&&d<=30}).length;
  const box=document.getElementById('firmDashCards');
  if(box)box.innerHTML=`
    <div class="card-s"><div class="num text-lg">${total}</div><div class="lbl">Clientes firma</div></div>
    <div class="card-s"><div class="num text-lg">${fM(ventas)}</div><div class="lbl">Facturación PVP</div></div>
    <div class="card-s"><div class="num text-lg">${fM(cobrado)}</div><div class="lbl">Cobrado</div></div>
    <div class="card-s" style="border-top-color:#f59e0b"><div class="num text-lg">${fM(pend)}</div><div class="lbl">Pendiente</div></div>
    <div class="card-s" style="border-top-color:#dc2626"><div class="num text-lg">${cad}</div><div class="lbl">Caducadas</div></div>
    <div class="card-s" style="border-top-color:#f59e0b"><div class="num text-lg">${porV}</div><div class="lbl">Por vencer ≤30d</div></div>`;
  const venc=list.filter(c=>{const d=diasR(c.firmaData.fCaduc);return d<=30}).sort((a,b)=>diasR(a.firmaData.fCaduc)-diasR(b.firmaData.fCaduc));
  document.getElementById('firmDashVenc').innerHTML=venc.map(c=>{
    const d=diasR(c.firmaData.fCaduc);
    return`<tr><td class="text-sm font-medium">${c.nombre}</td><td class="font-mono text-xs">${c.firmaData.fCaduc||'—'}</td><td>${d}</td><td>${badge(d)}</td></tr>`;
  }).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin alertas de vencimiento</td></tr>';
  let sols=[];
  list.forEach(c=>(c.firmaData.solicitudes||[]).forEach((s,i)=>{if(s.estado==='Pendiente'||s.estado==='En proceso')sols.push({...s,cId:c.id,cNm:c.nombre,idx:i})}));
  document.getElementById('firmDashSol').innerHTML=sols.slice(0,10).map(s=>
    `<tr><td class="text-sm">${s.cNm}</td><td class="text-xs">${s.tipo}</td><td class="text-xs">${s.fecha}</td>
    <td><button class="btn btn-s btn-sm" onclick="resolverFirmaSol(${s.cId},${s.idx})"><i class="fas fa-check"></i></button></td></tr>`
  ).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin solicitudes pendientes</td></tr>';
}
function rFirmas(){
  if(!db.firmaProv)db.firmaProv=[];
  if(!db.firmaPagos)db.firmaPagos=[];
  const q=(document.getElementById('firmCliBuscar')?.value||'').toLowerCase();
  let list=db.clientes.filter(c=>c.servicios?.firma);
  list.forEach(ensureFirmaData);
  if(q)list=list.filter(c=>(c.nombre||'').toLowerCase().includes(q)||(c.ident||'').includes(q));
  const tb=document.getElementById('fCliTabla');if(!tb)return;
  tb.innerHTML=list.map(c=>{
    const d=diasR(c.firmaData.fCaduc);
    const prov=(db.firmaProv||[]).find(p=>p.id===c.firmaData.provId);
    return`<tr>
      <td><div class="font-medium text-sm">${c.nombre}</div><div class="text-xs text-slate-400">${c.email||''}</div></td>
      <td class="text-xs font-mono">${c.ident}<br><span class="badge b-i">${c.tipoId||''}</span></td>
      <td class="text-xs">${c.firmaData.periodoLabel||perLabel(c.firmaData.periodo)}</td>
      <td class="text-xs font-mono">${c.firmaData.fInicio||'—'}</td>
      <td class="text-xs font-mono">${c.firmaData.fCaduc||'—'}</td>
      <td>${badge(d)}</td>
      <td class="font-semibold text-navy-800">${fM(c.firmaData.pvp)}</td>
      <td class="text-xs">${prov?.nombre||'—'}</td>
      <td class="text-right whitespace-nowrap">
        <button class="btn btn-o btn-sm" onclick="editFirma(${c.id})" title="Editar"><i class="fas fa-edit"></i></button>
        <button class="btn btn-s btn-sm" onclick="abrirFirmaPago(${c.id})" title="Registrar pago"><i class="fas fa-dollar-sign"></i></button>
        <button class="btn btn-n btn-sm" onclick="abrirFirmaSol(${c.id})" title="Solicitud"><i class="fas fa-clipboard"></i></button>
      </td></tr>`;
  }).join('')||'<tr><td colspan=9 class="text-slate-400 text-sm">No hay clientes con servicio de firma. Márquelos en Clientes del despacho.</td></tr>';
}
function abrirFirmaForm(cliId){
  document.getElementById('firmCliForm').classList.remove('hidden');
  fillFirmaCliSelect();
  fillFirmaProvSelect();
  const hoy=new Date().toISOString().slice(0,10);
  if(!document.getElementById('ffInicio').value)document.getElementById('ffInicio').value=hoy;
  if(cliId){
    document.getElementById('ffCliente').value=cliId;
    onFirmaCliChange();
  }
  calcFirmaCaduc();
}
function cerrarFirmaForm(){document.getElementById('firmCliForm').classList.add('hidden');document.getElementById('ffCliId').value=''}
function fillFirmaCliSelect(){
  const s=document.getElementById('ffCliente');if(!s)return;
  const list=db.clientes.filter(c=>c.servicios?.firma||true);
  s.innerHTML='<option value="">— Seleccionar cliente —</option>'+list.map(c=>`<option value="${c.id}">${c.nombre} (${c.ident})</option>`).join('');
}
function fillFirmaProvSelect(){
  const s=document.getElementById('ffProv');if(!s)return;
  s.innerHTML='<option value="">— Sin proveedor —</option>'+(db.firmaProv||[]).map(p=>`<option value="${p.id}">${p.nombre}</option>`).join('');
}
function onFirmaCliChange(){
  const id=+document.getElementById('ffCliente').value;
  const c=db.clientes.find(x=>x.id===id);if(!c)return;
  ensureFirmaData(c);
  document.getElementById('ffCliId').value=c.id;
  document.getElementById('ffPeriodo').value=c.firmaData.periodo||'1ano';
  document.getElementById('ffInicio').value=c.firmaData.fInicio||new Date().toISOString().slice(0,10);
  document.getElementById('ffCaduc').value=c.firmaData.fCaduc||'';
  document.getElementById('ffPvp').value=c.firmaData.pvp||0;
  document.getElementById('ffPago').value=c.firmaData.fPago||'Transferencia';
  document.getElementById('ffPass').value=c.firmaData.pass||'';
  document.getElementById('ffObs').value=c.firmaData.obs||'';
  document.getElementById('ffProv').value=c.firmaData.provId||'';
  document.getElementById('firmFormTitle').textContent='Firma: '+c.nombre;
  if(!c.firmaData.fCaduc)calcFirmaCaduc();
}
function calcFirmaCaduc(){
  const per=document.getElementById('ffPeriodo')?.value;
  const ini=document.getElementById('ffInicio')?.value;
  if(!per||!ini)return;
  const p=FIRM_PER.find(x=>x.id===per);if(!p)return;
  const f=new Date(ini+'T12:00:00');f.setDate(f.getDate()+p.d-1);
  document.getElementById('ffCaduc').value=f.toISOString().slice(0,10);
}
function syncFirmaPVP(){
  const pid=+document.getElementById('ffProv')?.value;
  const per=document.getElementById('ffPeriodo')?.value;
  if(!pid||!per)return;
  const pv=(db.firmaProv||[]).find(p=>p.id===pid);
  if(pv?.precios?.[per]?.pvp!=null)document.getElementById('ffPvp').value=pv.precios[per].pvp;
}
function svFirmaCli(){
  const id=+document.getElementById('ffCliente').value||+document.getElementById('ffCliId').value;
  const c=db.clientes.find(x=>x.id===id);
  if(!c){toast('Seleccione un cliente',true);return}
  const per=document.getElementById('ffPeriodo').value;
  const caduc=document.getElementById('ffCaduc').value;
  if(!caduc){toast('Indique fecha de caducidad',true);return}
  ensureFirmaData(c);
  c.servicios.firma=true;
  c.firmaData={
    periodo:per,periodoLabel:perLabel(per),
    fInicio:document.getElementById('ffInicio').value,
    fCaduc:caduc,
    pvp:+document.getElementById('ffPvp').value||0,
    fPago:document.getElementById('ffPago').value,
    provId:document.getElementById('ffProv').value?+document.getElementById('ffProv').value:null,
    pass:document.getElementById('ffPass').value,
    obs:document.getElementById('ffObs').value,
    solicitudes:c.firmaData.solicitudes||[]
  };
  bit('Firma electrónica',c.nombre+' · vence '+caduc);sv();rFirmas();rFirmaDash();cerrarFirmaForm();
  toast('Firma actualizada · '+c.nombre);
}
function editFirma(id){
  firmTab(document.querySelector('.firm-tab[data-ftab="fCli"]')||document.querySelectorAll('.firm-tab')[1],'fCli');
  abrirFirmaForm(id);
  document.getElementById('ffCliente').value=id;
  onFirmaCliChange();
}

/* --- Proveedores de firma --- */
function recalcFpRow(el){
  const tr=el.closest('tr');
  const co=+tr.querySelector('.fp-co').value||0;
  const ut=+tr.querySelector('.fp-ut').value||0;
  tr.querySelector('.fp-pvp').textContent=(co*(1+ut/100)).toFixed(2);
}
function abrirFirmaProvForm(id){
  document.getElementById('firmProvForm').classList.remove('hidden');
  document.getElementById('fpId').value=id||'';
  if(id){
    const p=(db.firmaProv||[]).find(x=>x.id===id);if(!p)return;
    document.getElementById('fpRuc').value=p.ruc||'';
    document.getElementById('fpNombre').value=p.nombre||'';
    document.getElementById('fpContacto').value=p.contacto||'';
    document.getElementById('fpTel').value=p.tel||'';
    document.getElementById('fpPago').value=p.fPago||'Transferencia';
    document.querySelectorAll('#fpPreciosTabla tr[data-per]').forEach(tr=>{
      const per=tr.dataset.per;const pr=p.precios?.[per]||{};
      tr.querySelector('.fp-co').value=pr.compra||0;
      tr.querySelector('.fp-ut').value=pr.utilidad||0;
      tr.querySelector('.fp-pvp').textContent=(pr.pvp||0).toFixed(2);
    });
  }
}
function cerrarFirmaProvForm(){document.getElementById('firmProvForm').classList.add('hidden');document.getElementById('fpId').value=''}
function svFirmaProv(){
  const nom=document.getElementById('fpNombre').value.trim();
  if(!nom){toast('Nombre obligatorio',true);return}
  if(!db.firmaProv)db.firmaProv=[];
  const precios={};
  document.querySelectorAll('#fpPreciosTabla tr[data-per]').forEach(tr=>{
    const per=tr.dataset.per;
    const co=+tr.querySelector('.fp-co').value||0;
    const ut=+tr.querySelector('.fp-ut').value||0;
    const pvp=+(co*(1+ut/100)).toFixed(2);
    precios[per]={compra:co,utilidad:ut,pvp};
  });
  const data={ruc:document.getElementById('fpRuc').value,nombre:nom,contacto:document.getElementById('fpContacto').value,tel:document.getElementById('fpTel').value,fPago:document.getElementById('fpPago').value,precios};
  const editId=document.getElementById('fpId').value;
  if(editId){
    const p=db.firmaProv.find(x=>x.id==editId);if(p)Object.assign(p,data);
    toast('Proveedor actualizado');
  }else{
    db.firmaProv.push({id:nId(db.firmaProv),...data});
    toast('Proveedor de firma registrado');
  }
  bit('Proveedor firma',nom);sv();rFirmaProv();cerrarFirmaProvForm();
}
function rFirmaProv(){
  if(!db.firmaProv)db.firmaProv=[];
  const q=(document.getElementById('firmProvBuscar')?.value||'').toLowerCase();
  let list=db.firmaProv.slice();
  if(q)list=list.filter(p=>(p.nombre||'').toLowerCase().includes(q)||(p.ruc||'').includes(q));
  document.getElementById('firmProvTabla').innerHTML=list.map(p=>
    `<tr><td class="font-mono text-xs">${p.ruc||'—'}</td><td class="font-medium">${p.nombre}</td><td class="text-xs">${p.contacto||'—'}</td>
    <td>${p.tel||'—'}</td><td class="text-xs">${p.fPago||''}</td><td class="font-semibold">${fM(p.precios?.['1ano']?.pvp)}</td>
    <td class="text-right whitespace-nowrap">
      <button class="btn btn-o btn-sm" onclick="abrirFirmaProvForm(${p.id})"><i class="fas fa-edit"></i></button>
      <button class="btn btn-d btn-sm" onclick="delFirmaProv(${p.id})"><i class="fas fa-trash"></i></button>
    </td></tr>`
  ).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Sin proveedores de firma. Agregue Security Data, Banco Central, etc.</td></tr>';
}
function delFirmaProv(id){
  if(!confirm('¿Eliminar proveedor de firma?'))return;
  db.firmaProv=db.firmaProv.filter(x=>x.id!==id);sv();rFirmaProv();toast('Eliminado');
}
function syncAllFirmaPVP(){
  let n=0;
  (db.clientes||[]).forEach(c=>{
    if(!c.servicios?.firma||!c.firmaData?.provId)return;
    const pv=(db.firmaProv||[]).find(p=>p.id===c.firmaData.provId);
    const per=c.firmaData.periodo;
    if(pv?.precios?.[per]?.pvp!=null && c.firmaData.pvp!==pv.precios[per].pvp){c.firmaData.pvp=pv.precios[per].pvp;n++}
  });
  if(n){sv();rFirmas();toast('PVP actualizado en '+n+' cliente(s)')}
  else toast('PVP ya sincronizado');
}

/* --- Pagos firma --- */
function abrirFirmaPago(cliId){
  firmTab(document.querySelector('.firm-tab[data-ftab="fPag"]')||document.querySelectorAll('.firm-tab')[3],'fPag');
  document.getElementById('firmPagoForm').classList.remove('hidden');
  const s=document.getElementById('fpgCliente');
  s.innerHTML=db.clientes.filter(c=>c.servicios?.firma).map(c=>`<option value="${c.id}">${c.nombre} · PVP ${fM(c.firmaData?.pvp)}</option>`).join('')||'<option value="">Sin clientes</option>';
  if(cliId)s.value=cliId;
  document.getElementById('fpgFecha').value=new Date().toISOString().slice(0,10);
  onFirmaPagoCli();
}
function onFirmaPagoCli(){
  const id=+document.getElementById('fpgCliente').value;
  const c=db.clientes.find(x=>x.id===id);
  if(c)document.getElementById('fpgMonto').value=c.firmaData?.pvp||0;
}
function svFirmaPago(){
  if(!db.firmaPagos)db.firmaPagos=[];
  const cId=+document.getElementById('fpgCliente').value;
  const monto=+document.getElementById('fpgMonto').value||0;
  if(!cId||monto<=0){toast('Cliente y monto requeridos',true);return}
  const c=db.clientes.find(x=>x.id===cId);
  db.firmaPagos.push({
    id:nId(db.firmaPagos),cId,cNombre:c?.nombre||'',monto,
    fecha:document.getElementById('fpgFecha').value||new Date().toISOString().slice(0,10),
    comp:document.getElementById('fpgComp').value,obs:document.getElementById('fpgObs').value
  });
  bit('Pago firma',(c?.nombre||'')+' '+fM(monto));sv();rFirmaPagos();
  document.getElementById('firmPagoForm').classList.add('hidden');
  toast('Pago registrado');
}
function rFirmaPagos(){
  if(!db.firmaPagos)db.firmaPagos=[];
  const list=db.firmaPagos.slice().reverse();
  const total=list.reduce((s,p)=>s+(+p.monto||0),0);
  const k=document.getElementById('firmPagKpis');
  if(k)k.innerHTML=`
    <div class="card-s py-2"><div class="num text-base">${fM(total)}</div><div class="lbl">Total cobrado</div></div>
    <div class="card-s py-2"><div class="num text-base">${list.length}</div><div class="lbl">Pagos</div></div>`;
  document.getElementById('firmPagTabla').innerHTML=list.map(p=>
    `<tr><td class="font-mono text-xs">${p.fecha}</td><td>${p.cNombre}</td><td class="font-semibold text-emerald-700">${fM(p.monto)}</td>
    <td class="text-xs">${p.comp||'—'}</td><td class="text-xs">${p.obs||''}</td>
    <td><button class="btn btn-d btn-sm" onclick="delFirmaPago(${p.id})"><i class="fas fa-trash"></i></button></td></tr>`
  ).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin pagos de firmas</td></tr>';
}
function delFirmaPago(id){
  if(!confirm('¿Eliminar pago?'))return;
  db.firmaPagos=db.firmaPagos.filter(x=>x.id!==id);sv();rFirmaPagos();toast('Eliminado');
}

/* --- Solicitudes --- */
function abrirFirmaSol(cliId){
  firmTab(document.querySelector('.firm-tab[data-ftab="fSol"]')||document.querySelectorAll('.firm-tab')[4],'fSol');
  document.getElementById('firmSolForm').classList.remove('hidden');
  const s=document.getElementById('fsolCliente');
  s.innerHTML=db.clientes.filter(c=>c.servicios?.firma).map(c=>`<option value="${c.id}">${c.nombre}</option>`).join('');
  if(cliId)s.value=cliId;
}
function svFirmaSol(){
  const cId=+document.getElementById('fsolCliente').value;
  const c=db.clientes.find(x=>x.id===cId);if(!c){toast('Seleccione cliente',true);return}
  ensureFirmaData(c);
  const desc=document.getElementById('fsolDesc').value.trim();
  if(!desc){toast('Describa la solicitud',true);return}
  c.firmaData.solicitudes.push({
    id:nId(c.firmaData.solicitudes),
    tipo:document.getElementById('fsolTipo').value,desc,
    estado:'Pendiente',fecha:new Date().toISOString().slice(0,10),resp:''
  });
  bit('Solicitud firma',c.nombre);sv();rFirmaSol();rFirmaDash();
  document.getElementById('firmSolForm').classList.add('hidden');
  document.getElementById('fsolDesc').value='';
  toast('Solicitud registrada');
}
function rFirmaSol(){
  const q=(document.getElementById('firmSolBuscar')?.value||'').toLowerCase();
  const fs=document.getElementById('firmSolFiltro')?.value||'';
  let all=[];
  db.clientes.filter(c=>c.servicios?.firma).forEach(c=>{
    ensureFirmaData(c);
    (c.firmaData.solicitudes||[]).forEach((s,i)=>all.push({...s,cId:c.id,cNm:c.nombre,idx:i}));
  });
  if(fs)all=all.filter(x=>x.estado===fs);
  if(q)all=all.filter(x=>(x.cNm||'').toLowerCase().includes(q)||(x.desc||'').toLowerCase().includes(q));
  all.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
  document.getElementById('firmSolTabla').innerHTML=all.map(s=>{
    const st=s.estado==='Resuelto'?'b-ok':s.estado==='En proceso'?'b-w':'b-e';
    return`<tr>
      <td class="text-xs font-mono">${s.fecha}</td><td class="text-sm">${s.cNm}</td>
      <td class="text-xs">${s.tipo}</td><td class="text-xs max-w-xs truncate">${s.desc}</td>
      <td><span class="badge ${st}">${s.estado}</span></td>
      <td class="text-right whitespace-nowrap">
        ${s.estado!=='Resuelto'?`<button class="btn btn-s btn-sm" onclick="resolverFirmaSol(${s.cId},${s.idx})"><i class="fas fa-check"></i></button>`:''}
        <button class="btn btn-d btn-sm" onclick="delFirmaSol(${s.cId},${s.idx})"><i class="fas fa-trash"></i></button>
      </td></tr>`;
  }).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin solicitudes</td></tr>';
}
function resolverFirmaSol(cId,idx){
  const c=db.clientes.find(x=>x.id===cId);if(!c)return;
  const s=c.firmaData?.solicitudes?.[idx];if(!s)return;
  const resp=prompt('Respuesta / nota de resolución:',s.resp||'');
  if(resp===null)return;
  s.estado='Resuelto';s.resp=resp;s.fRes=new Date().toISOString().slice(0,10);
  bit('Solicitud resuelta',c.nombre+' · '+s.tipo);sv();rFirmaSol();rFirmaDash();toast('Solicitud resuelta');
}
function delFirmaSol(cId,idx){
  if(!confirm('¿Eliminar solicitud?'))return;
  const c=db.clientes.find(x=>x.id===cId);if(!c)return;
  c.firmaData.solicitudes.splice(idx,1);sv();rFirmaSol();toast('Eliminada');
}
function expFirmasCSV(){
  let csv='Cliente,Ident,Periodo,Inicio,Caducidad,PVP,Proveedor,Estado\n';
  db.clientes.filter(c=>c.servicios?.firma).forEach(c=>{
    ensureFirmaData(c);
    const d=diasR(c.firmaData.fCaduc);
    const st=d<=0?'Caducado':d<=30?'Por vencer':'Vigente';
    const prov=(db.firmaProv||[]).find(p=>p.id===c.firmaData.provId);
    csv+=`"${c.nombre}","${c.ident}","${c.firmaData.periodoLabel||''}","${c.firmaData.fInicio||''}","${c.firmaData.fCaduc||''}",${c.firmaData.pvp||0},"${prov?.nombre||''}","${st}"\n`;
  });
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv'}));a.download='firmas_'+new Date().toISOString().slice(0,10)+'.csv';a.click();
  toast('CSV exportado');
}
function reconstruirBitacoraDesdeDatos(){
  const ev=[];
  (db.clientes||[]).forEach(cl=>{
    const d=cl.contData||{}, tag=cl.ident||cl.nombre||'';
    (d.ventas||[]).slice(-40).forEach(v=>{
      ev.push({fh:v.fecha||'',usuario:'—',accion:v.esNotaCredito?'Nota de crédito':'Venta / factura',detalle:(v.num||'')+' · '+(v.cliente||'')+' · '+fM(v.total)+(v.estado==='ANULADA'?' · ANULADA':''),cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
    (d.compras||[]).slice(-40).forEach(g=>{
      ev.push({fh:g.fecha||'',usuario:'—',accion:'Compra / gasto',detalle:(g.num||'')+' · '+(g.prov||'')+' · '+fM(g.total),cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
    (d.productos||[]).slice(-25).forEach(p=>{
      ev.push({fh:'',usuario:'—',accion:'Producto inventario',detalle:(p.cod||'')+' · '+(p.nom||'')+' · stock '+(p.stock??'—'),cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
    (d.formalizacion||[]).slice(-25).forEach(f=>{
      const nArch=(f.archivos&&f.archivos.length)||(f.archivo?1:0);
      ev.push({fh:(f.updatedAt||f.createdAt||'').toString().slice(0,19).replace('T',' '),usuario:'—',accion:'Legalización permiso',detalle:(f.tipo||'')+' · '+(f.num||'')+' · '+nArch+' arch.',cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
    (d.nominas||[]).slice(-20).forEach(n=>{
      ev.push({fh:n.fecha||'',usuario:'—',accion:'Nómina',detalle:(n.empleadoNombre||'')+' · neto '+fM(n.neto),cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
    (d.asientos||[]).slice(-20).forEach(a=>{
      ev.push({fh:a.fecha||'',usuario:'—',accion:'Asiento contable',detalle:(a.glosa||a.ref||'')+'',cli:tag,cliNom:cl.nombre||'',_src:'data'});
    });
  });
  return ev;
}
function rBit(){
  if(!db.bitacora)db.bitacora=[];
  const q=(document.getElementById('bitBuscar')?.value||'').toLowerCase();
  let list=(db.bitacora||[]).map(b=>({...b,_src:'log'}));
  const dataEv=reconstruirBitacoraDesdeDatos();
  const seen=new Set(list.map(b=>(b.accion+'|'+b.detalle+'|'+b.cli).slice(0,100)));
  dataEv.forEach(e=>{const k=(e.accion+'|'+e.detalle+'|'+e.cli).slice(0,100);if(!seen.has(k)){list.push(e);seen.add(k)}});
  list=list.filter(b=>{
    const a=(b.accion||'').toLowerCase(),d=(b.detalle||'').toLowerCase(),u=(b.usuario||'').toLowerCase(),c=(b.cli||'').toLowerCase(),n=(b.cliNom||'').toLowerCase();
    return !q||a.includes(q)||d.includes(q)||u.includes(q)||c.includes(q)||n.includes(q);
  });
  list.sort((a,b)=>String(b.fh||'').localeCompare(String(a.fh||'')));
  const tb=document.getElementById('bitTabla');
  if(!tb)return;
  tb.innerHTML=list.slice(0,400).map(b=>`<tr>
    <td class="text-xs whitespace-nowrap">${b.fh||'—'}</td>
    <td class="text-xs">${b.usuario||'—'}</td>
    <td class="text-xs font-medium">${b.accion||''}${b._src==='data'?' <span class="badge b-i">dato</span>':''}</td>
    <td class="text-xs">${b.detalle||''}${b.cli?' <span class="badge b-w">'+b.cli+'</span>':''}</td>
  </tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm py-6 text-center">Sin movimientos todavía.</td></tr>';
  let box=document.getElementById('audResumen');
  if(!box){
    const sec=document.getElementById('sec-auditoria');
    if(sec){box=document.createElement('div');box.id='audResumen';box.className='panel mt-3';const first=sec.querySelector('.panel');if(first)first.after(box);else sec.appendChild(box)}
  }
  if(box){
    let v=0,c=0,p=0,a=0,f=0;
    (db.clientes||[]).forEach(cl=>{const d=cl.contData||{};v+=(d.ventas||[]).length;c+=(d.compras||[]).length;p+=(d.productos||[]).length;a+=(d.asientos||[]).length;f+=(d.formalizacion||[]).length});
    box.innerHTML=`<h3 class="font-semibold text-navy-800 mb-2">Resumen de movimientos en el ERP</h3>
      <div class="grid grid-cols-2 md:grid-cols-6 gap-2">
        <div class="card-s"><div class="num text-base">${(db.clientes||[]).length}</div><div class="lbl">Clientes</div></div>
        <div class="card-s"><div class="num text-base">${v}</div><div class="lbl">Ventas</div></div>
        <div class="card-s"><div class="num text-base">${c}</div><div class="lbl">Compras</div></div>
        <div class="card-s"><div class="num text-base">${p}</div><div class="lbl">Productos</div></div>
        <div class="card-s"><div class="num text-base">${f}</div><div class="lbl">Permisos</div></div>
        <div class="card-s"><div class="num text-base">${a}</div><div class="lbl">Asientos</div></div>
      </div>
      <p class="text-xs text-slate-500 mt-2">${list.length} eventos (bitácora + datos del sistema). Badge «dato» = reconstruido desde registros.</p>
      <button type="button" class="btn btn-o btn-sm mt-2" onclick="rBit()"><i class="fas fa-rotate"></i> Actualizar</button>`;
  }
}
function rAuditoria(){rBit()}

function rPerfil(){const p=db.perfil;['prNombre','prRuc','prEmail','prTel','prDir'].forEach((id,i)=>{document.getElementById(id).value=[p.nombre,p.ruc,p.email,p.telefono,p.direccion][i]||''});document.getElementById('prSecIni').value=p.secIni||1}
function svPerfil(){db.perfil={nombre:document.getElementById('prNombre').value,ruc:document.getElementById('prRuc').value,email:document.getElementById('prEmail').value,telefono:document.getElementById('prTel').value,direccion:document.getElementById('prDir').value,secIni:+document.getElementById('prSecIni').value||1};sv();toast('Perfil guardado')}
function expClientesCSV(){let csv='Nombre,Ident,Tipo,Regimen,Tel,Email,Dir,Firma,Cont,RH\n';db.clientes.forEach(c=>{csv+=`"${c.nombre}","${c.ident}","${c.tipoId}","${c.regimen}","${c.tel}","${c.email}","${c.dir||''}","${c.servicios.firma?'Si':'No'}","${c.servicios.contabilidad?'Si':'No'}","${c.servicios.rh?'Si':'No'}"\n`});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='clientes.csv';a.click()}
function expBitacoraCSV(){let csv='Fecha,Usuario,Accion,Detalle\n';(db.bitacora||[]).forEach(b=>{csv+=`"${b.fh}","${b.usuario}","${b.accion}","${b.detalle}"\n`});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='bitacora.csv';a.click()}

/* CLIENTE MODULES */
window.addEventListener('jv:anio-fiscal',function(){try{if(typeof activeCli!=='undefined'&&activeCli)rCliDash()}catch(e){}});
function rCliDash(){
  const d=activeCli.contData;
  const _ay=(typeof window.JVAnioFiscal==='function')?window.JVAnioFiscal():null,_enA=x=>!_ay||String(x.fecha||'').slice(0,4)===String(_ay),_ayT=_ay?' '+_ay:'';
  const vL=d.ventas.filter(_enA),cL=d.compras.filter(_enA);
  const vt=vL.filter(v=>v.estado!=='ANULADA').reduce((s,v)=>s+v.total,0),ct=cL.filter(g=>clasifDe(g)==='NEGOCIO').reduce((s,g)=>s+g.total,0);
  const lowList=(d.productos||[]).filter(p=>p.stock<=(p.min||0)&&(p.estado||'ACTIVO')!=='INACTIVO');
  const low=lowList.length;
  const cxc=(d.ventas||[]).filter(v=>v.estado!=='ANULADA'&&v.pago==='Crédito').reduce((s,v)=>s+(v.total-(v.cobrado||0)),0);
  document.getElementById('cliCards').innerHTML=`
    <div class="card-s"><div class="num">${vL.length}</div><div class="lbl">Ventas${_ayT}</div></div>
    <div class="card-s"><div class="num">${fM(vt)}</div><div class="lbl">Total ventas${_ayT}</div></div>
    <div class="card-s"><div class="num">${cL.length}</div><div class="lbl">Compras${_ayT}</div></div>
    <div class="card-s"><div class="num">${fM(ct)}</div><div class="lbl">Total compras${_ayT}</div></div>
    <div class="card-s"><div class="num">${fM(cxc)}</div><div class="lbl">Por cobrar</div></div>
    <div class="card-s" style="border-top-color:${low?'#dc2626':'#c9a227'}"><div class="num">${low}</div><div class="lbl">Stock bajo</div></div>`;
  let alertHtml='';
  if(low){
    alertHtml=`<div class="low-alert"><b><i class="fas fa-exclamation-triangle text-red-600"></i> Alertas de inventario (${low})</b><ul class="mt-1 ml-4 list-disc text-sm text-red-800">${lowList.slice(0,8).map(p=>`<li>${p.cod} — ${p.nom}: stock <b>${p.stock}</b> (mín. ${p.min||0})</li>`).join('')}${low>8?'<li>… y más</li>':''}</ul>
      <button class="btn btn-o btn-sm mt-2" onclick="navCli(null,'cProd')"><i class="fas fa-boxes"></i> Ir a productos</button></div>`;
  }
  document.getElementById('cliResumenTxt').innerHTML=alertHtml+`<p class="mb-2"><b>${activeCli.nombre}</b></p><p>Identificación: ${activeCli.ident}</p><p>Régimen: ${activeCli.regimen}</p><p>Próximo comprobante: <b>${String(d.secFact||1).padStart(9,'0')}</b></p><p>Productos activos: ${(d.productos||[]).filter(p=>(p.estado||'ACTIVO')!=='INACTIVO').length}</p><p>Asientos contables: ${d.asientos.length}</p>`;
  const ctx=document.getElementById('chartVentas');
  if(ctx&&window.Chart){if(chartVentas)chartVentas.destroy();
    const labels=[],ventasM=[],comprasM=[];
    for(let i=11;i>=0;i--){const dt=new Date();dt.setMonth(dt.getMonth()-i);const ym=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');
      labels.push(ym.slice(2));
      ventasM.push(r2((d.ventas||[]).filter(v=>v.estado!=='ANULADA'&&String(v.fecha||'').slice(0,7)===ym).reduce((s,v)=>s+(+v.total||0),0)));
      comprasM.push(r2((d.compras||[]).filter(g=>String(g.fecha||'').slice(0,7)===ym&&(typeof clasifDe==='function'?clasifDe(g)==='NEGOCIO':!g.gastoPersonal)).reduce((s,g)=>s+(+g.total||0),0)));
    }
    chartVentas=new Chart(ctx,{type:'bar',data:{labels,datasets:[
      {label:'Ventas $',data:ventasM,backgroundColor:'rgba(36,59,83,.8)',borderRadius:3},
      {label:'Compras negocio $',data:comprasM,backgroundColor:'rgba(201,162,39,.7)',borderRadius:3}
    ]},options:{responsive:true,plugins:{legend:{display:true,position:'top'}},scales:{y:{beginAtZero:true}}}});}
}

/* FACTURACIÓN */  try{rCalendario()}catch(e){}


function ensureFactUI(){
  // Campo clave de acceso / autorización
  if(!document.getElementById('vClaveAcceso')){
    const host=document.getElementById('vNum')?.parentElement?.parentElement||document.querySelector('#sec-cFact .panel');
    if(host){
      const d=document.createElement('div');
      d.className='md:col-span-2';
      d.innerHTML='<label class="lbl">Clave de acceso / N° Autorización (49 dígitos o nro. SRI)</label><input id="vClaveAcceso" class="inp font-mono text-xs" placeholder="Se genera al emitir o péguela del SRI" maxlength="49"><p class="text-[10px] text-slate-500 mt-0.5">Apoyo interno. La autorización oficial la otorga el SRI al autorizar el comprobante.</p>';
      host.appendChild(d);
    }
  }

  const box=document.getElementById('vEstab')?.parentElement?.parentElement;
  if(!document.getElementById('vPtoEmi')&&box){
    const d1=document.createElement('div');
    d1.innerHTML='<label class="lbl">Punto emisión</label><select id="vPtoEmi" class="inp" onchange="actualizarNumFact()"><option value="001">001</option><option value="002">002</option></select>';
    box.appendChild(d1);
  }
  if(!document.getElementById('vCodDoc')&&box){
    const d2=document.createElement('div');
    d2.innerHTML='<label class="lbl">Tipo comprobante SRI</label><select id="vCodDoc" class="inp"><option value="01">01 Factura</option><option value="04">04 Nota de crédito</option><option value="05">05 Nota de débito</option><option value="07">07 Liquidación de compra</option></select>';
    box.appendChild(d2);
  }
  // Banner normativo FE
  if(!document.getElementById('feNormBanner')&&activeCli){
    const panel=document.querySelector('#sec-cFact .panel')||document.getElementById('sec-cFact');
    if(panel){
      const b=document.createElement('div');
      b.id='feNormBanner';
      b.className='mb-3 p-3 rounded-lg text-xs border';
      const amb=activeCli.ambienteFE||'0';
      const fe=activeCli.facturacionElectronica!==false;
      const ambTxt=amb==='2'?'Producción':amb==='1'?'Pruebas':'Sin autorización SRI';
      b.style.background=amb==='2'?'#ecfdf5':amb==='1'?'#fffbeb':'#f8fafc';
      b.style.borderColor=amb==='2'?'#6ee7b7':amb==='1'?'#fcd34d':'#e2e8f0';
      b.innerHTML=`<b><i class="fas fa-file-invoice"></i> Facturación electrónica</b> — ${fe?'Obligado a FE (Res. NAC-DGERCGC22-00000024)':'FE no marcada'}. Ambiente: <b>${ambTxt}</b>${activeCli.oficioFE?' · Oficio: '+activeCli.oficioFE:''}.
        ${amb==='0'?' <span class="text-amber-700">Autorice FE en SRI en línea (Pruebas → Producción) y registre el oficio en ficha del cliente.</span>':''}
        Clave de acceso se genera al guardar la venta (estructura 49 dígitos SRI). La transmisión XML al SRI requiere sistema autorizado / facturador homologado.`;
      panel.insertBefore(b, panel.firstChild);
    }
  }
}

function actualizarNumFact(){
  if(!activeCli)return;
  const sec=activeCli.contData.secFact||1;
  const estab=(document.getElementById('vEstab')?.value||activeCli.estab||'001').toString().padStart(3,'0');
  const pto=(document.getElementById('vPtoEmi')?.value||'001').toString().padStart(3,'0');
  const numEl=document.getElementById('vNum');
  if(numEl){const m=activeCli.contData.secMap||{},k=estab+'-'+pto;numEl.value=k+'-'+String(m[k]||(k==='001-001'?sec:1)).padStart(9,'0')}
}
/** Genera estructura de clave de acceso SRI (49 dígitos) — preparatoria; la firma real requiere WS SRI */
function generarClaveAccesoSRI(fecha,tipoComprobante,ruc,ambiente,estab,ptoEmi,secuencial,codigoNumerico){
  // fecha ddmmaaaa | tipo 2 | ruc 13 | ambiente 1 | serie 6 (estab+pto) | secuencial 9 | codigo 8 | tipo emision 1
  const f=String(fecha||'').replace(/\D/g,'');
  let ddmmaaaa=f;
  if(f.length===8&&f.match(/^\d{4}/)){ // yyyymmdd -> ddmmaaaa
    ddmmaaaa=f.slice(6,8)+f.slice(4,6)+f.slice(0,4);
  }else if(f.length===8){ddmmaaaa=f}
  else{
    const d=new Date();
    ddmmaaaa=String(d.getDate()).padStart(2,'0')+String(d.getMonth()+1).padStart(2,'0')+d.getFullYear();
  }
  const tipo=String(tipoComprobante||'01').padStart(2,'0');
  const r=String(ruc||'').replace(/\D/g,'').padStart(13,'0').slice(0,13);
  const amb=String(ambiente||'1').slice(0,1);
  const serie=(String(estab||'001').padStart(3,'0')+String(ptoEmi||'001').padStart(3,'0')).slice(0,6);
  const sec=String(secuencial||1).padStart(9,'0').slice(-9);
  const cod=String(codigoNumerico||Math.floor(10000000+Math.random()*89999999)).padStart(8,'0').slice(0,8);
  const tipoEmision='1'; // 1=normal
  const base=ddmmaaaa+tipo+r+amb+serie+sec+cod+tipoEmision;
  // dígito verificador módulo 11
  const factores=[2,3,4,5,6,7];
  let suma=0,fIdx=0;
  for(let i=base.length-1;i>=0;i--){
    suma+=parseInt(base[i],10)*factores[fIdx%6];
    fIdx++;
  }
  const mod=suma%11;
  const dv=mod===0?0:(mod===1?1:(11-mod));
  return base+String(dv);
}

/** ¿Emisor es RIMPE Negocio Popular? — emite nota de venta / factura física, sin desglose de IVA */
function esNegocioPopular(){
  if(!activeCli)return false;
  const reg=String(activeCli.regimen||'').toLowerCase();
  return /negocio\s*popular|rimpe\s*negocio/.test(reg);
}
/**
 * Límite máximo a CONSUMIDOR FINAL (total con impuestos) según régimen del emisor.
 * Régimen General y RIMPE Emprendedor: USD 50 (Decreto 586).
 * RIMPE Negocio Popular: USD 200.
 * Transporte/taxis (actividad): USD 200.
 */
function limiteConsumidorFinal(){
  if(!activeCli)return{max:50,label:'Régimen General',norma:'Decreto 586',np:false};
  const reg=String(activeCli.regimen||'').toLowerCase();
  const act=String(activeCli.actividad||'')+' '+String(activeCli.ciiu||'')+' '+String(activeCli.actSecundarias||'');
  const esTransporte=/taxi|transporte|cab\b|taximetro/i.test(act);
  if(esNegocioPopular()){
    return{max:200,label:'RIMPE Negocio Popular',norma:'Hasta USD 200 a consumidor final · Nota de venta / factura física · Sin desglose de IVA',np:true};
  }
  if(esTransporte){
    return{max:50,label:'Transporte / taxis',norma:'Hasta USD 50 a consumidor final (Decreto 586, art. 31; no hay excepción para transporte)',np:false};
  }
  if(/emprendedor/i.test(reg)){
    return{max:50,label:'RIMPE Emprendedor',norma:'Hasta USD 50 IVA incluido (Decreto 586) · Factura con desglose de IVA',np:false};
  }
  if(/general/i.test(reg)||!reg){
    return{max:50,label:'Régimen General',norma:'Hasta USD 50 IVA incluido (Decreto 586) · Factura con desglose de IVA',np:false};
  }
  // Persona Natural u otros no clasificados como NP → 50
  return{max:50,label:activeCli.regimen||'Persona Natural',norma:'Hasta USD 50 IVA incluido · Si es Negocio Popular, cámbielo en ficha del cliente',np:false};
}
function aplicarModoNegocioPopular(){
  const np=esNegocioPopular();
  const npTxt=document.getElementById('cfNpTxt');
  const banner=document.getElementById('cfNormBanner');
  if(npTxt){
    if(np){
      npTxt.classList.remove('hidden');
      npTxt.innerHTML=`<span class="text-amber-800"><b>RIMPE Negocio Popular:</b> puede emitir <b>factura física / nota de venta</b> (no obligatoria electrónica en el mismo esquema).
        El IVA <b>no se desglosa</b> en el comprobante: el precio es final. Los totales se registran como base 0% / venta sin desglose de IVA.</span>`;
      if(banner){banner.style.background='#fffbeb';banner.style.borderColor='#fcd34d';banner.style.color='#92400e'}
      // Forzar líneas sin IVA
      (lineasFact||[]).forEach(l=>{l.iva=0;if(typeof recalcLinea==='function'){/* skip index */}});
      lineasFact.forEach((l,i)=>{l.iva=0;recalcLinea(i)});
      if(typeof renderLineas==='function')renderLineas();
    }else{
      npTxt.classList.add('hidden');
      npTxt.innerHTML='';
      if(banner){banner.style.background='#f0f9ff';banner.style.borderColor='#bae6fd';banner.style.color='#0c4a6e'}
    }
  }
  // Ocultar columna IVA en modo NP
  document.querySelectorAll('#lineasBody select, #lineasBody [data-iva-col]').forEach(el=>{
    if(np && el.tagName==='SELECT'){el.value='0';el.disabled=true}
    else if(el.tagName==='SELECT')el.disabled=false;
  });
}
function actualizarAvisoConsumidorFinal(){
  if(!activeCli)return;
  const lim=limiteConsumidorFinal();
  const txt=document.getElementById('cfLimiteTxt');
  if(txt){
    txt.innerHTML=`Emisor: <b>${activeCli.nombre||''}</b> · Régimen <b>${lim.label}</b><br>
      A <b>CONSUMIDOR FINAL</b> solo hasta <b>USD ${lim.max.toFixed(2)}</b> (impuestos incluidos).
      Si el total es mayor, es <b>obligatorio</b> registrar cédula o RUC, nombres y datos del comprador.
      <span class="opacity-80">(${lim.norma})</span>`;
  }
  aplicarModoNegocioPopular();
  const tipo=document.getElementById('vTipoId')?.value;
  let tot=0;
  try{
    let s15=0,s0=0,iva=0,t=0;
    (lineasFact||[]).forEach(l=>{
      const sub=+(l.cant*l.precio||0).toFixed(2);
      if(!esNegocioPopular()&&l.iva){s15+=sub;iva+=+(sub*0.15).toFixed(2);t+=+(sub*1.15).toFixed(2)}
      else{s0+=sub;t+=sub}
    });
    tot=t;
  }catch(e){}
  const alert=document.getElementById('vCfAlert');
  const msg=document.getElementById('vCfAlertMsg');
  if(!alert)return;
  if(tipo==='CONSUMIDOR_FINAL'&&tot>lim.max){
    alert.style.display='block';
    alert.classList.add('show');
    if(msg)msg.textContent=`Total ${fM(tot)} supera el máximo de USD ${lim.max.toFixed(2)} para consumidor final (${lim.label}). Cambie el tipo a Cédula o RUC e ingrese los datos completos del cliente.`;
  }else{
    alert.style.display='none';
    alert.classList.remove('show');
    if(msg)msg.textContent='';
  }
}
function validarConsumidorFinal(total){
  const tipo=document.getElementById('vTipoId')?.value;
  if(tipo!=='CONSUMIDOR_FINAL')return{ok:true};
  const lim=limiteConsumidorFinal();
  if(total>lim.max+1e-9){
    return{ok:false,msg:`Norma SRI: a consumidor final solo hasta USD ${lim.max.toFixed(2)} impuestos incluidos (${lim.label}). Total actual: ${fM(total)}. Debe exigir cédula/RUC y datos completos del comprador.`};
  }
  return{ok:true,lim};
}


function onVTipo(){
  const t=document.getElementById('vTipoId').value,ident=document.getElementById('vIdent'),nom=document.getElementById('vCliente');
  document.getElementById('vIdErr').textContent='';
  if(t==='CONSUMIDOR_FINAL'){ident.value='9999999999999';ident.readOnly=true;nom.value='CONSUMIDOR FINAL';nom.readOnly=true;document.getElementById('vDir').value='CONSUMIDOR FINAL';document.getElementById('vEmail').value='';document.getElementById('vTel').value=''}
  else{ident.readOnly=false;nom.readOnly=false;if(ident.value==='9999999999999'){ident.value='';nom.value='';document.getElementById('vDir').value=''}}
  valVIdent();
  actualizarAvisoConsumidorFinal();
}
function valVIdent(){
  const t=document.getElementById('vTipoId').value,n=document.getElementById('vIdent').value.trim(),el=document.getElementById('vIdErr');
  if(t==='CONSUMIDOR_FINAL'){el.textContent='';return true}
  if(t==='CEDULA'){const e=vId('Cédula',n);el.textContent=e||'';return!e}
  if(t==='RUC'){if(!/^\d{13}$/.test(n)){el.textContent='RUC: 13 dígitos';return false}const e=vId('RUC',n);el.textContent=e||'';return!e}
  return true;
}
function buscarCliFact(q){
  if(!activeCli||!q||q.length<3){document.getElementById('vSug').classList.add('hidden');return}
  const list=(activeCli.contData.clientesFact||[]).filter(c=>c.ident.includes(q)||(c.nombre||'').toLowerCase().includes(q.toLowerCase()));
  const box=document.getElementById('vSug');if(!list.length){box.classList.add('hidden');return}
  box.classList.remove('hidden');box.innerHTML=list.map(c=>`<div onclick="llenarCliFact('${c.ident}')">${c.ident} — ${c.nombre}</div>`).join('');
}
function llenarCliFact(ident){
  const c=(activeCli.contData.clientesFact||[]).find(x=>x.ident===ident);if(!c)return;
  document.getElementById('vTipoId').value=c.tipoId||'CEDULA';document.getElementById('vIdent').value=c.ident;
  document.getElementById('vCliente').value=c.nombre||'';document.getElementById('vDir').value=c.dir||'';
  document.getElementById('vEmail').value=c.email||'';document.getElementById('vTel').value=c.tel||'';
  document.getElementById('vSug').classList.add('hidden');document.getElementById('vIdent').readOnly=false;document.getElementById('vCliente').readOnly=false;valVIdent();
}
function guardarCliFact(ident,tipoId,nombre,dir,email,tel){
  if(!ident||ident==='9999999999999')return;let list=activeCli.contData.clientesFact||[];
  const ex=list.find(c=>c.ident===ident);if(ex){ex.nombre=nombre;ex.dir=dir;ex.email=email;ex.tel=tel;ex.tipoId=tipoId}
  else list.push({ident,tipoId,nombre,dir,email,tel});activeCli.contData.clientesFact=list;
}
function addLinea(){const u=lineasFact[lineasFact.length-1];if(u&&!u.prodId&&!u.nom){renderLineas();return}lineasFact.push({prodId:'',cod:'',nom:'',cant:1,precio:0,iva:1,sub:0,tot:0});renderLineas()}
function renderLineas(){
  const prods=(activeCli?.contData?.productos||[]).filter(p=>p.estado!=='INACTIVO');
  document.getElementById('lineasBody').innerHTML=lineasFact.map((l,i)=>{
    const opts=prods.map(p=>`<option value="${p.id}" ${l.prodId==p.id?'selected':''}>${p.cod} - ${p.nom} (Stk:${p.stock})</option>`).join('');
    return`<tr>
      <td><select class="inp text-xs" onchange="selProd(${i},this.value)"><option value="">— Elegir —</option>${opts}</select></td>
      <td><input type="number" min="0.01" step="0.01" value="${l.cant}" class="inp text-xs w-16" onchange="updLinea(${i},'cant',this.value)"></td>
      <td><input type="number" min="0" step="0.01" value="${l.precio}" class="inp text-xs w-20" onchange="updLinea(${i},'precio',this.value)"></td>
      <td><select class="inp text-xs w-16" onchange="updLinea(${i},'iva',this.value)"><option value="1" ${l.iva==1?'selected':''}>15%</option><option value="0" ${l.iva==0?'selected':''}>0%</option></select></td>
      <td>${fM(l.sub)}</td><td class="font-semibold">${fM(l.tot)}</td>
      <td><button class="btn btn-d btn-sm" onclick="delLinea(${i})"><i class="fas fa-times"></i></button></td>
    </tr>`;
  }).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Agregue líneas</td></tr>';
  calcTotLineas();
}
function selProd(i,id){
  const p=(activeCli.contData.productos||[]).find(x=>x.id==id);
  if(p){
    const j=lineasFact.findIndex((l,k)=>k!==i&&l.prodId==p.id);
    if(j>=0){ // ya existe: se suma, no se duplica
      const ya=lineasFact[j],nueva=+(ya.cant+1).toFixed(2);
      if(p.stock!=null&&nueva>p.stock){toast('Stock insuficiente para '+p.nom+' (disponible: '+p.stock+')',true)}
      else{ya.cant=nueva;recalcLinea(j);toast('«'+p.nom+'»: cantidad '+nueva)}
      lineasFact.splice(i,1);renderLineas();return;
    }
    lineasFact[i].prodId=p.id;lineasFact[i].cod=p.cod;lineasFact[i].nom=p.nom;lineasFact[i].precio=p.precio;lineasFact[i].iva=p.iva;lineasFact[i].cant=1;
  }else{lineasFact[i].prodId='';lineasFact[i].cod='';lineasFact[i].nom=''}
  recalcLinea(i);renderLineas();
}
/* v9.9: une líneas del mismo producto (mismo precio e IVA) antes de previsualizar/registrar */
function consolidarLineasFact(){
  const out=[];let fus=0;
  lineasFact.forEach(l=>{
    if(!l.prodId){out.push(l);return}
    const e=out.find(x=>x.prodId==l.prodId&&+x.precio===+l.precio&&+x.iva===+l.iva);
    if(e){e.cant=+(e.cant+l.cant).toFixed(2);fus++}else out.push(l);
  });
  if(fus){lineasFact.length=0;out.forEach(l=>lineasFact.push(l));lineasFact.forEach((l,i)=>recalcLinea(i));renderLineas()}
  return fus;
}
/* v9.9: agregar por código de barras / código / nombre (Enter) — suma si ya existe */
function agregarProdRapido(txt){
  txt=String(txt||'').trim();if(!txt)return;
  const prods=(activeCli&&activeCli.contData&&activeCli.contData.productos||[]).filter(p=>p.estado!=='INACTIVO');
  const q=txt.toLowerCase();
  let p=prods.find(x=>String(x.cod||'').toLowerCase()===q||String(x.barras||x.codBarras||'').toLowerCase()===q);
  if(!p){const m=prods.filter(x=>String(x.nom||'').toLowerCase().includes(q)||String(x.cod||'').toLowerCase().includes(q));
    if(m.length===1)p=m[0];else if(m.length>1){toast(m.length+' coincidencias: escriba más del nombre o elija en la lista',true);return}}
  if(!p){toast('Producto no encontrado: '+txt,true);return}
  for(let k=lineasFact.length-1;k>=0;k--){if(!lineasFact[k].prodId&&!lineasFact[k].nom)lineasFact.splice(k,1)}
  const ya=lineasFact.find(l=>l.prodId==p.id);
  if(ya){const nueva=+(ya.cant+1).toFixed(2);
    if(p.stock!=null&&nueva>p.stock){toast('Stock insuficiente para '+p.nom+' (disponible: '+p.stock+')',true);renderLineas();return}
    ya.cant=nueva;recalcLinea(lineasFact.indexOf(ya));
  }else{
    if(!(+p.stock>0)){toast('«'+p.nom+'» no tiene stock disponible',true);addLinea();return}
    const _pr=(window.JAV_INV?JAV_INV.precioDe(p,activeCli.contData).precio:p.precio);
    lineasFact.push({prodId:p.id,cod:p.cod,nom:p.nom,cant:1,precio:_pr,iva:(+p.iva>0?1:0),sub:0,tot:0});recalcLinea(lineasFact.length-1)}
  renderLineas();
}
function updLinea(i,f,v){if(f==='iva'&&typeof esNegocioPopular==='function'&&esNegocioPopular()){v=0}lineasFact[i][f]=f==='iva'?+v:+v;recalcLinea(i);renderLineas()}
function recalcLinea(i){const l=lineasFact[i];l.sub=+(l.cant*l.precio).toFixed(2);if(typeof esNegocioPopular==='function'&&esNegocioPopular()){l.iva=0;l.tot=l.sub}else l.tot=+(l.sub*(l.iva?1.15:1)).toFixed(2)}
function delLinea(i){lineasFact.splice(i,1);renderLineas()}
function calcTotLineas(){
  const np=typeof esNegocioPopular==='function'&&esNegocioPopular();
  let s15=0,s0=0,iva=0,tot=0;
  lineasFact.forEach(l=>{
    const sub=+(l.cant*(+l.precio||0)).toFixed(2);l.sub=sub;
    if(np){ // Negocio Popular: precio final, sin desglose IVA
      l.iva=0;l.tot=sub;s0+=sub;tot+=sub;
    }else if(l.iva){s15+=sub;const iv=+(sub*0.15).toFixed(2);iva+=iv;l.tot=+(sub+iv).toFixed(2);tot+=l.tot}
    else{s0+=sub;l.tot=sub;tot+=sub}
  });
  const e15=document.getElementById('vSub15'),e0=document.getElementById('vSub0'),ei=document.getElementById('vIvaTot'),et=document.getElementById('vTotal'),eb=document.getElementById('vBanc');
  if(e15)e15.textContent=fM(s15);
  if(e0)e0.textContent=fM(s0);
  if(ei)ei.textContent=np?'$0.00 (sin desglose)':fM(iva);
  if(et)et.textContent=fM(tot);
  if(eb)eb.classList.toggle('show',tot>500);
  // etiquetas
  const labIva=document.getElementById('vIvaTot')?.previousSibling;
  if(typeof actualizarAvisoConsumidorFinal==='function')actualizarAvisoConsumidorFinal();
  return{base:s15,base0:s0,iva:np?0:iva,total:tot,negocioPopular:np};
}
function normCta(s){
  return String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
}
function resolveCuenta(ref){
  if(!activeCli||!ref)return {cod:'',nom:String(ref||'').trim(),tipo:''};
  const cat=activeCli.contData.catalogo||[];
  const raw=String(ref).trim();
  const n=raw.toLowerCase().replace(/\s+/g,' ');
  // 1) exact nom or cod
  let hit=cat.find(a=>a.nom===raw||a.cod===raw);
  if(!hit)hit=cat.find(a=>a.nom.toLowerCase()===n||a.cod.toLowerCase()===n);
  // 2) alias map only (no substring)
  if(!hit){
    const alias={
      'caja':'Caja','bancos':'Bancos','banco':'Bancos',
      'cuentas por cobrar':'Cuentas por Cobrar','cuentas por pagar':'Cuentas por Pagar',
      'inventario':'Inventario',
      'iva compras':'IVA Compras (Crédito Tributario)',
      'iva compras (crédito tributario)':'IVA Compras (Crédito Tributario)',
      'iva compras (credito tributario)':'IVA Compras (Crédito Tributario)',
      'iva por pagar':'IVA por Pagar','ventas':'Ventas',
      'gasto operativo':'Gasto Operativo','gasto administrativo':'Gasto Administrativo',
      'gasto de ventas':'Gasto de Ventas','costo de ventas':'Costo de Ventas',
      'gasto financiero':'Gasto Financiero','gasto corriente':'Gasto Corriente',
      'gasto sueldos':'Gasto Sueldos',
      'retención iva por pagar':'Retención IVA por Pagar','retencion iva por pagar':'Retención IVA por Pagar',
      'retención renta por pagar':'Retención Renta por Pagar','retencion renta por pagar':'Retención Renta por Pagar',
      'obligaciones con iess':'Obligaciones con IESS'
    };
    const mapped=alias[n];
    if(mapped)hit=cat.find(a=>a.nom===mapped);
  }
  if(hit)return {cod:hit.cod,nom:hit.nom,tipo:hit.tipo};
  return {cod:'',nom:raw,tipo:''};
}
function ensureCatalogoCompleto(){
  if(!activeCli)return;
  if(!activeCli.contData.catalogo)activeCli.contData.catalogo=JSON.parse(JSON.stringify(CAT));
  const have=new Set(activeCli.contData.catalogo.map(a=>a.cod));
  CAT.forEach(a=>{if(!have.has(a.cod))activeCli.contData.catalogo.push({...a})});
}
function postAsiento(fecha,glosa,detalle,ref){
  if(!activeCli)return null;
  try{ensureCatalogoCompleto()}catch(e){}
  const id=nId(activeCli.contData.asientos);
  const det=(detalle||[]).map(l=>{
    let cuenta=l.cuenta||((l.cod?l.cod+' ':'')+(l.nom||''))||'—';
    // Normalizar al nombre del catálogo si existe coincidencia exacta o alias conocido
    try{
      const r=resolveCuenta(cuenta);
      if(r&&r.nom)cuenta=r.nom;
    }catch(e){}
    return {cuenta:String(cuenta).trim(),cod:l.cod||'',debe:+l.debe||0,haber:+l.haber||0};
  });
  activeCli.contData.asientos.push({id,fecha,glosa,detalle:det,ref:ref||null});
  return id;
}
function saldoCta(nom){
  if(!activeCli)return 0;
  // Coincidencia exacta (como v6.15) — evita doble conteo por nombres parciales
  let d=0,h=0;
  const target=String(nom||'').trim();
  (activeCli.contData.asientos||[]).forEach(a=>(a.detalle||[]).forEach(l=>{
    if(String(l.cuenta||'').trim()===target){d+=+l.debe||0;h+=+l.haber||0}
  }));
  return d-h;
}
/** Repara asientos faltantes desde ventas y compras ya registradas */
function repararAsientosOperativos(){
  if(!activeCli)return 0;
  ensureCatalogoCompleto();
  const d=activeCli.contData;
  if(!d.asientos)d.asientos=[];
  const refs=new Set(d.asientos.map(a=>a.ref).filter(Boolean));
  let n=0;
  (d.ventas||[]).forEach(v=>{
    if(v.estado==='ANULADA')return;
    const ref='venta-'+v.id;
    if(refs.has(ref)||refs.has('nc-'+v.id))return;
    if(v.esNotaCredito||v.codDoc==='04')return; // NC se maneja aparte si ya tiene
    const total=+v.total||0,base=+(v.base||0)+(+(v.base0||0)),iva=+v.iva||0;
    if(total<=0&&base<=0)return;
    let cta='Caja';
    const p=(v.pago||'').toUpperCase();
    if(p.includes('CRÉDITO')||p.includes('CREDITO'))cta='Cuentas por Cobrar';
    else if(p.includes('TRANSF')||p.includes('TARJETA')||p.includes('BANCO'))cta='Bancos';
    postAsiento(v.fecha,'Venta '+(v.num||'')+' - '+(v.cliente||''),[
      {cuenta:cta,debe:Math.abs(total),haber:0},
      {cuenta:'Ventas',debe:0,haber:Math.abs(base)||Math.abs(total-iva)},
      ...(iva?[{cuenta:'IVA por Pagar',debe:0,haber:Math.abs(iva)}]:[])
    ],ref);
    refs.add(ref);n++;
  });
  (d.compras||[]).forEach(g=>{
    if(clasifDe(g)==='PERSONAL')return;
    const ref='compra-'+g.id;
    if(refs.has(ref))return;
    const base=+(g.base||0)+(+(g.base0||0)),iva=+g.iva||0,total=+g.total||(base+iva);
    if(total<=0&&base<=0)return;
    let cuenta=(typeof ctaGasto==='function'?ctaGasto(g.tipoGasto||''):'Gasto Operativo');
    const tg=(g.tipoGasto||'');
    // ctaGasto ya distingue Activo Fijo (PPE) vs Inventario; fallback solo si no existe
    if(!cuenta||cuenta==='Gasto Operativo'){
      if(/activo\s*fijo|ppe|propiedad|planta|equipo/i.test(tg))cuenta='Propiedad Planta y Equipo';
      else if(/inventario|mercader/i.test(tg))cuenta='Inventario';
      else if(tg.includes('Administrativo'))cuenta='Gasto Administrativo';
      else if(tg.includes('Ventas')&&!tg.includes('Costo'))cuenta='Gasto de Ventas';
      else if(tg.includes('Financiero'))cuenta='Gasto Financiero';
      else if(tg.includes('Corriente'))cuenta='Gasto Corriente';
      else if(tg.includes('Costo'))cuenta='Costo de Ventas';
      else if(/activo\s*\/\s*inventario/i.test(tg))cuenta='Inventario';
    }
    let ctaH='Bancos';
    const pago=(g.pago||'');
    if(pago==='Crédito')ctaH='Cuentas por Pagar';
    else if(pago==='Efectivo')ctaH='Caja';
    const retI=+g.retIva||0,retR=+g.retRenta||0;
    const neto=+(total-retI-retR).toFixed(2);
    const lineas=[{cuenta,debe:base,haber:0}];
    if(iva>0)lineas.push({cuenta:'IVA Compras (Crédito Tributario)',debe:iva,haber:0});
    if(retI>0)lineas.push({cuenta:'Retención IVA por Pagar',debe:0,haber:retI});
    if(retR>0)lineas.push({cuenta:'Retención Renta por Pagar',debe:0,haber:retR});
    lineas.push({cuenta:ctaH,debe:0,haber:neto>0?neto:total});
    postAsiento(g.fecha,'Compra '+(g.num||'')+' - '+(g.prov||''),lineas,ref);
    // retenciones registro
    if((retI>0||retR>0)&&!(d.retenciones||[]).some(r=>r.compraId===g.id)){
      if(!d.retenciones)d.retenciones=[];
      d.retenciones.push({id:nId(d.retenciones),fecha:g.fecha,tipo:'emitida',contraparte:g.prov,ident:g.provIdent,numComp:g.num,base,iva,retIva:retI,retRenta:retR,compraId:g.id});
    }
    refs.add(ref);n++;
  });
  if(n){sv();bit('Reparó asientos',n+' generados desde operaciones')}
  return n;
}
function refrescarContabilidad(){
  if(!activeCli)return;
  ensureCatalogoCompleto();
  const n=repararAsientosOperativos();
  try{fillMayor()}catch(e){}
  try{rDiario()}catch(e){}
  try{rMayor()}catch(e){}
  try{rPlan()}catch(e){}
  try{rBG()}catch(e){}
  try{rER()}catch(e){}
  try{cargarIva()}catch(e){}
  try{rRet()}catch(e){}
  try{rConcT()}catch(e){}
  if(n)toast('Contabilidad sincronizada · '+n+' asiento(s) generados');
}


function svVenta(){
  if(!activeCli)return;ensure(activeCli);
  const fecha=document.getElementById('vFecha').value,tipoId=document.getElementById('vTipoId').value,ident=document.getElementById('vIdent').value.trim();
  const cliente=document.getElementById('vCliente').value.trim(),dir=document.getElementById('vDir').value,email=document.getElementById('vEmail').value,tel=document.getElementById('vTel').value;
  const pago=document.getElementById('vPago').value,estab=document.getElementById('vEstab').value;
  if(!fecha){toast('Ingrese fecha',true);return}if(!valVIdent()){toast('Corrija identificación',true);return}if(!cliente){toast('Ingrese cliente',true);return}
  const valF=validarFirmaSRI(true);
  if(activeCli.contData.requiereFirma&&!valF.ok){toast('Firma SRI no válida: '+valF.msg,true);return}

  consolidarLineasFact();
  if(!lineasFact.length||lineasFact.every(l=>!l.prodId&&!l.nom)){toast('Agregue productos',true);return}
  for(const l of lineasFact){if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p&&p.stock<l.cant){toast('Stock insuficiente: '+p.nom,true);return}}}
  const t=calcTotLineas();if(t.total<=0){toast('Total inválido',true);return}
  const vcf=validarConsumidorFinal(t.total);
  if(!vcf.ok){toast(vcf.msg,true);actualizarAvisoConsumidorFinal();return}
  if(tipoId!=='CONSUMIDOR_FINAL'){
    if(!ident||ident.length<10){toast('Identificación del cliente obligatoria',true);return}
    if(!cliente||cliente.toUpperCase()==='CONSUMIDOR FINAL'){toast('Ingrese el nombre real del cliente',true);return}
  }
  if(t.total>500&&pago==='Efectivo'&&!confirm('Total > $500 en efectivo. ¿Confirma?'))return;
  const ptoE0=(document.getElementById('vPtoEmi')?.value||'001').toString().padStart(3,'0');if((document.getElementById('vCodDoc')?.value||'01')!=='01'){toast('Esta pantalla emite solo FACTURAS (01). Notas de crédito/débito y liquidaciones requieren documento y secuencial propios.',true);return}
  const _k=estab+'-'+ptoE0,_m=(activeCli.contData.secMap=activeCli.contData.secMap||{}),sec=_m[_k]||(_k==='001-001'?(activeCli.contData.secFact||1):1),num=_k+'-'+String(sec).padStart(9,'0'),ventaId=nId(activeCli.contData.ventas);
  const lineasCopy=JSON.parse(JSON.stringify(lineasFact.filter(l=>l.cant>0&&(l.prodId||l.nom)))).map(l=>Object.assign(l,{punit:l.precio,subtotal:l.sub}));
  const tieneFirma=!!(activeCli.contData.firmaP12&&activeCli.contData.firmaP12.data);
  const ptoEmi=(document.getElementById('vPtoEmi')?.value||'001').toString().padStart(3,'0');
  const codDoc=document.getElementById('vCodDoc')?.value||'01';
  const ambFE=activeCli.ambienteFE||(tieneFirma?(activeCli.contData.firmaP12?.ambiente||'1'):'0');
  const claveAcceso=(activeCli.facturacionElectronica&&ambFE!=='0')
    ?generarClaveAccesoSRI(fecha,codDoc,activeCli.ident,ambFE,estab,ptoEmi,sec)
    :null;
  activeCli.contData.ventas.push({
    id:ventaId,fecha,cliente,ident,tipoId,dir,email,tel,num,estab,ptoEmi,codDoc,
    base:t.base,base0:t.base0,iva:t.iva,total:t.total,negocioPopular:!!t.negocioPopular,sinDesgloseIva:!!t.negocioPopular,tipoComprobante:t.negocioPopular?'NOTA_VENTA':'FACTURA',pago,
    cobrado:pago==='Crédito'?0:t.total,lineas:lineasCopy,
    firmaElectronica:tieneFirma,ambienteSRI:ambFE||null,
    estadoSRI:claveAcceso?(tieneFirma?'LISTA_FIRMA':(ambFE==='1'?'PRUEBA_SIN_FIRMA':'PENDIENTE_AUTH')):'INTERNA',pruebaSinFirma:(!tieneFirma&&ambFE==='1'),
    claveAcceso,nroAuth:(document.getElementById('vNroAuth')?.value||'').trim()||claveAcceso||'',tipoEmision:'1'
  });
  _m[_k]=sec+1;if(_k==='001-001')activeCli.contData.secFact=sec+1;
  if(window.JAV_INV&&JAV_INV.salidaVenta)JAV_INV.salidaVenta(activeCli.contData.ventas.find(x=>x.id===ventaId),{fecha});
  else lineasCopy.forEach(l=>{if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p)p.stock=Math.max(0,+(p.stock-l.cant).toFixed(2))}});
  guardarCliFact(ident,tipoId,cliente,dir,email,tel);
  let cta='Bancos';if(pago==='Crédito')cta='Cuentas por Cobrar';else if(pago==='Efectivo')cta='Caja';
  const aid=postAsiento(fecha,'Venta '+num+' - '+cliente,[{cuenta:cta,debe:t.total,haber:0},{cuenta:'Ventas',debe:0,haber:+(t.base+t.base0).toFixed(2)},{cuenta:'IVA por Pagar',debe:0,haber:t.iva}],'venta-'+ventaId);
  let costoTot=0;lineasCopy.forEach(l=>{if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p){const cu=(l.costoUnit!=null?+l.costoUnit:(+p.costo||0));costoTot+=cu*l.cant}}});
  if(costoTot>0)postAsiento(fecha,'Costo venta '+num,[{cuenta:'Costo de Ventas',debe:+costoTot.toFixed(2),haber:0},{cuenta:'Inventario',debe:0,haber:+costoTot.toFixed(2)}],'cogs-'+ventaId);
  activeCli.contData.ventas.find(x=>x.id===ventaId).asientoId=aid;
  bit('Venta',activeCli.nombre+' · '+num+' · '+fM(t.total));sv();actualizarNumFact();lineasFact=[];addLinea();rVentas();
  try{window.asegurarAsientosOperativos(false)}catch(e){}
  toast(tieneFirma?'✓ Venta '+num+' · Con firma P12 (lista para SRI)':(ambFE==='1'?'✓ Venta '+num+' registrada en AMBIENTE DE PRUEBAS (sin firma · no se envía al SRI)':'✓ Venta '+num+' registrada (sin firma P12 — solo control interno)'));
  if(tipoId!=='CONSUMIDOR_FINAL'){document.getElementById('vIdent').value='';document.getElementById('vCliente').value='';document.getElementById('vDir').value='';document.getElementById('vEmail').value='';document.getElementById('vTel').value=''}
}
function rVentas(){
  if(!activeCli)return;const desde=document.getElementById('vFDesde')?.value||'',hasta=document.getElementById('vFHasta')?.value||'';
  let list=[...(activeCli.contData.ventas||[])].reverse();if(desde)list=list.filter(v=>v.fecha>=desde);if(hasta)list=list.filter(v=>v.fecha<=hasta);
  document.getElementById('vCount').textContent=list.length+' venta(s) · '+fM(list.filter(v=>v.estado!=='ANULADA').reduce((s,v)=>s+v.total,0));
  document.getElementById('ventasTabla').innerHTML=list.map(v=>`<tr><td>${v.fecha}</td><td class="text-xs font-mono">${v.num}</td><td>${v.estab||'001'}-${v.ptoEmi||'001'}</td><td>${v.cliente}${v.esNotaCredito?' <span class="badge b-w" title="Sobre '+(v.facturaRelacionada||'')+'">NC</span>':''}${v.estado==='ANULADA'?' <span class="badge b-e" title="'+(v.motivoAnul||'')+'">ANULADA</span>':''}</td><td>${fM(v.base)}</td><td>${fM(v.iva)}</td><td class="font-semibold">${fM(v.total)}</td><td>${v.pago}${v.total>500&&v.pago==='Efectivo'?' <span class="badge b-w">Banc</span>':''}${v.claveAcceso?' <span class="badge b-i" title="'+v.claveAcceso+'">FE</span>':''}</td>
    <td class="whitespace-nowrap"><button class="btn btn-o btn-sm" onclick="verFactura(${v.id})" title="Ver"><i class="fas fa-eye"></i></button>
    ${(!v.esNotaCredito&&v.estado!=='ANULADA'&&v.tipoId!=='CONSUMIDOR_FINAL')?`<button class="btn btn-o btn-sm" onclick="emitirNotaCredito(${v.id})" title="Nota de crédito"><i class="fas fa-file-circle-minus"></i></button>`:''} <button class="btn btn-d btn-sm" onclick="delVenta(${v.id})"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=9 class="text-slate-400 text-sm">Sin ventas</td></tr>';
}

/** Emite nota de crédito interna ligada a una factura (codDoc 04). No transmite al SRI. */
function emitirNotaCredito(ventaId){
  if(!activeCli)return;
  if(typeof puede==='function'&&!puede('nc')){toast('Sin permiso para notas de crédito',true);return}
  const v=(activeCli.contData.ventas||[]).find(x=>x.id===ventaId);
  if(!v){toast('Venta no encontrada',true);return}
  if(v.estado==='ANULADA'){toast('La factura ya está anulada',true);return}
  if(v.tipoId==='CONSUMIDOR_FINAL'){toast('No se puede emitir NC a consumidor final (Res. SRI)',true);return}
  if(v.codDoc==='04'||v.esNotaCredito){toast('El documento ya es una nota de crédito',true);return}
  // Sumar NC ya emitidas sobre esta factura
  const yaNC=(activeCli.contData.ventas||[]).filter(x=>x.esNotaCredito&&x.facturaRelacionadaId===v.id&&x.estado!=='ANULADA');
  const acreditado=yaNC.reduce((s,x)=>s+Math.abs(+x.total||0),0);
  const maxTotal=+(Math.max(0,(v.total||0)-acreditado)).toFixed(2);
  if(maxTotal<=0){toast('Esta factura ya tiene NC por el total',true);return}
  const motivo=(prompt('Motivo de la nota de crédito (obligatorio):\n(Ej. devolución, descuento, anulación parcial)')||'').trim();
  if(!motivo)return;
  let monto=prompt('Monto de la NC (máx. '+maxTotal.toFixed(2)+'). Vacío = total disponible:',String(maxTotal));
  if(monto===null)return;
  monto=monto===''?maxTotal:+monto;
  if(!(monto>0)||monto>maxTotal+0.001){toast('Monto inválido (máx. '+maxTotal.toFixed(2)+')',true);return}
  const ratio=monto/(v.total||monto);
  const base=+(v.base*ratio).toFixed(2), base0=+(v.base0*ratio).toFixed(2), iva=+(v.iva*ratio).toFixed(2);
  const total=+(base+base0+iva).toFixed(2);
  const estab=(v.estab||'001').toString().padStart(3,'0');
  const pto=(v.ptoEmi||'001').toString().padStart(3,'0');
  const key=estab+'-'+pto+'-NC';
  if(!activeCli.contData.secMap)activeCli.contData.secMap={};
  const sec=activeCli.contData.secMap[key]||1;
  activeCli.contData.secMap[key]=sec+1;
  const num=estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  const ncId=nId(activeCli.contData.ventas);
  const nc={
    id:ncId,fecha:new Date().toISOString().slice(0,10),cliente:v.cliente,ident:v.ident,tipoId:v.tipoId,
    dir:v.dir,email:v.email,tel:v.tel,num,estab,ptoEmi:pto,codDoc:'04',esNotaCredito:true,
    facturaRelacionada:v.num,facturaRelacionadaId:v.id,motivoNC:motivo,
    base:-base,base0:-base0,iva:-iva,total:-total,pago:v.pago,
    lineas:(v.lineas||[]).map(l=>({...l,cant:+((l.cant||0)*ratio).toFixed(4),sub:+((l.sub||0)*ratio).toFixed(2),tot:+((l.tot||0)*ratio).toFixed(2)})),
    estado:'EMITIDA',claveAcceso:(document.getElementById('vClaveAcceso')?.value||'').trim(),nroAuth:(document.getElementById('vNroAuth')?.value||'').trim(),cobrado:0
  };
  activeCli.contData.ventas.push(nc);
  let costoNC=0;
  if(window.JAV_INV&&JAV_INV.devolucionNC)costoNC=JAV_INV.devolucionNC(v,nc);
  else (nc.lineas||[]).forEach(l=>{
    if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p)p.stock=+(p.stock+(l.cant||0)).toFixed(2)}
  });
  postAsiento(nc.fecha,'NC '+num+' sobre '+v.num+' · '+motivo,[
    {cuenta:'Ventas',debe:base+base0,haber:0},
    {cuenta:'IVA por Pagar',debe:iva,haber:0},
    {cuenta:(v.pago==='Crédito'?'Cuentas por Cobrar':'Caja'),debe:0,haber:total}
  ],'nc-'+ncId);
  if(costoNC>0)postAsiento(nc.fecha,'Reverso costo NC '+num,[{cuenta:'Inventario',debe:+costoNC.toFixed(2),haber:0},{cuenta:'Costo de Ventas',debe:0,haber:+costoNC.toFixed(2)}],'nccogs-'+ncId);
  if(v.cobrado!=null)v.cobrado=Math.max(0,+(v.cobrado-total).toFixed(2));
  const totalNC=acreditado+total;
  if(totalNC>=(v.total||0)-0.02){v.estado='ANULADA';v.motivoAnul='NC acumuladas · última '+num+' · '+motivo;v.fechaAnul=nc.fecha}
  bit('Nota de crédito',num+' → '+v.num+' '+fM(total));
  sv();rVentas();
  toast('NC '+num+' por '+fM(total)+' (interna; transmita en facturador autorizado)');
}


function delVenta(id){
  if(!confirm('¿Eliminar venta?'))return;const v=activeCli.contData.ventas.find(x=>x.id===id);
  if(v){(v.lineas||[]).forEach(l=>{if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p)p.stock+=(l.cant||0)}});activeCli.contData.asientos=activeCli.contData.asientos.filter(a=>a.ref!=='venta-'+id&&a.ref!=='cogs-'+id)}
  activeCli.contData.ventas=activeCli.contData.ventas.filter(x=>x.id!==id);bit('Eliminó venta',v?.num);sv();rVentas();toast('Eliminado');
}

/* COMPRAS + GASTOS PERSONALES SRI */
const CATS_GP=['VIVIENDA','EDUCACION','ARTE_CULTURA','SALUD','VESTIMENTA','ALIMENTACION','TURISMO'];
function fillProvSel(){
  const s=document.getElementById('gProvSel');if(!s)return;
  s.innerHTML='<option value="">— Seleccionar —</option>'+(activeCli.contData.proveedores||[]).map(p=>`<option value="${p.id}" data-nombre="${p.nombre}" data-tipo="${p.tipo||'RUC'}" data-ident="${p.ident||''}">${p.nombre} (${p.tipo||'RUC'} ${p.ident||''})</option>`).join('');
}
function onProvSel(){
  const s=document.getElementById('gProvSel');
  const opt=s.options[s.selectedIndex];
  if(!opt||!opt.value)return;
  document.getElementById('gProveedor').value=opt.dataset.nombre||'';
  document.getElementById('gProvTipo').value=(opt.dataset.tipo||'RUC').toUpperCase().includes('CED')?'CEDULA':'RUC';
  document.getElementById('gProvIdent').value=opt.dataset.ident||'';
  toggleGastoPersonal();
}
function toggleGastoPersonal(){
  const tipoG=document.getElementById('gTipoGasto').value;
  const esPers=tipoG.includes('Personal');
  document.getElementById('gCatPersBox').classList.toggle('hidden',!esPers);
  document.getElementById('gPersHint').classList.toggle('hidden',!esPers);
  if(esPers&&document.getElementById('gProvTipo').value==='RUC'){
    // sugerir cédula pero no forzar
  }
}

/* ===== Importar facturas recibidas SRI (XML / TXT) ===== */
function _xmlText(el, names){
  if(!el)return '';
  for(const n of names){
    const nodes=el.getElementsByTagName(n);
    if(nodes&&nodes.length&&nodes[0].textContent)return nodes[0].textContent.trim();
    // con namespace
    const all=el.getElementsByTagName('*');
    for(let i=0;i<all.length;i++){
      if((all[i].localName||all[i].tagName||'').toLowerCase()===n.toLowerCase() && all[i].textContent)
        return all[i].textContent.trim();
    }
  }
  return '';
}
function _xmlNum(s){const n=parseFloat(String(s||'').replace(',','.'));return isNaN(n)?0:n}
function parseFacturaXmlSRI(xmlStr){
  const doc=new DOMParser().parseFromString(xmlStr,'text/xml');
  if(doc.querySelector('parsererror'))throw new Error('XML inválido');
  // Puede venir como factura o comprobante anidado en autorizacion
  let root=doc.getElementsByTagName('factura')[0]||doc.documentElement;
  // Si es autorizacion, buscar CDATA o factura interna
  const auth=doc.getElementsByTagName('autorizacion')[0];
  if(auth){
    const comp=auth.getElementsByTagName('comprobante')[0];
    if(comp&&comp.textContent&&comp.textContent.includes('<factura')){
      const inner=new DOMParser().parseFromString(comp.textContent.trim(),'text/xml');
      root=inner.getElementsByTagName('factura')[0]||inner.documentElement;
    }
  }
  const infoT=root.getElementsByTagName('infoTributaria')[0]||root;
  const infoF=root.getElementsByTagName('infoFactura')[0]||root;
  const ruc=_xmlText(infoT,['ruc']);
  const razon=_xmlText(infoT,['razonSocial','nombreComercial']);
  const estab=_xmlText(infoT,['estab'])||'001';
  const pto=_xmlText(infoT,['ptoEmi'])||'001';
  const sec=_xmlText(infoT,['secuencial'])||'';
  const clave=_xmlText(infoT,['claveAcceso']);
  let fecha=_xmlText(infoF,['fechaEmision']);
  // dd/mm/yyyy → yyyy-mm-dd
  if(/^\d{2}\/\d{2}\/\d{4}/.test(fecha)){
    const [d,m,y]=fecha.split(/[\/\s]/);
    fecha=y+'-'+m+'-'+d;
  }
  const total=_xmlNum(_xmlText(infoF,['importeTotal']));
  const totalSin=_xmlNum(_xmlText(infoF,['totalSinImpuestos']));
  let base15=0,base0=0,iva=0;
  const impuestos=root.getElementsByTagName('totalImpuesto');
  for(let i=0;i<impuestos.length;i++){
    const it=impuestos[i];
    const cod=_xmlText(it,['codigo']); // 2 = IVA
    const codPct=_xmlText(it,['codigoPorcentaje']); // 0, 2, 3, 4, 5, 6, 7, 8...
    const base=_xmlNum(_xmlText(it,['baseImponible']));
    const val=_xmlNum(_xmlText(it,['valor']));
    if(cod==='2'||cod===''){
      if(val>0||codPct==='2'||codPct==='3'||codPct==='4'||codPct==='5'||codPct==='8'){
        base15+=base;iva+=val;
      }else{
        base0+=base;
      }
    }
  }
  if(base15===0&&base0===0&&totalSin>0){
    if(iva>0)base15=totalSin;else base0=totalSin;
  }
  if(iva===0&&base15>0)iva=+(base15*0.15).toFixed(2); // fallback si falta valor
  const num=estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  // Detalle de líneas (igual que RIDE / facturación)
  const lineas=[];
  const dets=root.getElementsByTagName('detalle');
  for(let i=0;i<dets.length;i++){
    const d=dets[i];
    const cant=_xmlNum(_xmlText(d,['cantidad']))||1;
    const pvp=_xmlNum(_xmlText(d,['precioUnitario']));
    const totLin=_xmlNum(_xmlText(d,['precioTotalSinImpuesto']))||+(cant*pvp).toFixed(2);
    lineas.push({
      nom:_xmlText(d,['descripcion'])||'Ítem',
      cant,pvp,precio:pvp,total:totLin,
      codigo:_xmlText(d,['codigoPrincipal'])||''
    });
  }
  return{
    fecha:fecha||new Date().toISOString().slice(0,10),
    prov:razon||'Proveedor XML',
    provIdent:ruc,provTipo:ruc.length===13?'RUC':'CEDULA',
    num,claveAcceso:clave||'',
    base:+base15.toFixed(2),base0:+base0.toFixed(2),iva:+iva.toFixed(2),
    total:total||+(base15+base0+iva).toFixed(2),
    lineas,
    origen:'XML_SRI',idReceptor:_xmlText(infoF,['identificacionComprador']),tipoDoc:'Factura'
  };
}
function registrarCompraImportada(rec,opts){
  if(!activeCli)return{ok:false,msg:'Sin cliente'};
  ensure(activeCli);
  // Si ya existe (TXT previo): actualizar líneas/XML en lugar de rechazar
  const existe=(activeCli.contData.compras||[]).find(c=>
    (rec.claveAcceso&&c.claveAcceso===rec.claveAcceso)||
    (c.num===rec.num&&c.provIdent===rec.provIdent&&c.fecha===rec.fecha)
  );
  if(existe){
    if(rec.lineas&&rec.lineas.length)existe.lineas=rec.lineas;
    if(rec.xmlRaw)existe.xmlRaw=rec.xmlRaw;
    if(rec.claveAcceso)existe.claveAcceso=rec.claveAcceso;
    if(rec.base!=null){existe.base=rec.base;existe.base0=rec.base0||0;existe.iva=rec.iva;existe.total=rec.total}
    if(rec.prov&&!existe.prov)existe.prov=rec.prov;
    return{ok:true,msg:'Actualizada: '+rec.num,updated:true};
  }
  const base=rec.base||0,base0=rec.base0||0,iva=rec.iva||0,total=rec.total||+(base+base0+iva).toFixed(2);
  const asientoId=postAsiento(rec.fecha,'Compra importada SRI '+rec.num+' · '+rec.prov,[
    {cuenta:'Gasto Operativo',debe:base+base0,haber:0},
    {cuenta:'IVA Compras (Crédito Tributario)',debe:iva,haber:0},
    {cuenta:'Caja',debe:0,haber:total}
  ]);
  // Clasificación inicial: receptor cédula del contribuyente → personal; RUC empresa → negocio; resto → revisar
  let clasif='REVISAR';
  try{
    if(typeof clasificarReceptor==='function'&&rec.idReceptor){
      const cr=clasificarReceptor(rec.idReceptor);
      if(cr&&cr.cl==='PERSONAL')clasif='PERSONAL';
      else if(cr&&cr.cl==='NEGOCIO')clasif='NEGOCIO';
    }
  }catch(e){}
  activeCli.contData.compras.push({
    id:nId(activeCli.contData.compras),
    fecha:rec.fecha,prov:rec.prov,provTipo:rec.provTipo||'RUC',provIdent:rec.provIdent||'',
    num:rec.num,claveAcceso:rec.claveAcceso||'',
    tipoGasto:clasif==='PERSONAL'?'Gasto Personal SRI':(opts?.tipoGasto||'Gasto Operativo'),
    base,base0,iva,total,pago:opts?.pago||'Crédito',
    lineas:rec.lineas||[],
    xmlRaw:rec.xmlRaw||null,
    clasificacion:clasif,
    asientoId,gastoPersonal:clasif==='PERSONAL',origen:rec.origen||'IMPORT',
    importado:true
  });
  // Alta rápida de proveedor si no existe
  if(rec.provIdent&&!(activeCli.contData.proveedores||[]).some(p=>p.ident===rec.provIdent)){
    if(!activeCli.contData.proveedores)activeCli.contData.proveedores=[];
    activeCli.contData.proveedores.push({
      id:nId(activeCli.contData.proveedores),tipo:rec.provTipo||'RUC',ident:rec.provIdent,
      nombre:rec.prov,nomComercial:'',tel:'',email:'',dir:'',agenteRetencion:false,obligadoContabilidad:false
    });
  }
  return{ok:true,num:rec.num};
}
async function importarXmlFacturasRecibidas(fileList){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  const inp=document.getElementById('impXmlFiles');
  const files=fileList&&fileList.length?fileList:(inp&&inp.files);
  if(!files||!files.length){toast('Seleccione uno o más archivos XML',true);return}
  const res=document.getElementById('impFactResult');
  const st=document.getElementById('impXmlAutoStatus');
  if(st)st.textContent='Procesando '+files.length+' XML…';
  let ok=0,upd=0,dup=0,err=0;const logs=[];
  for(const file of files){
    try{
      const text=await file.text();
      const rec=parseFacturaXmlSRI(text);
      rec.xmlRaw=text;
      const r=registrarCompraImportada(rec);
      if(r.ok&&r.updated){upd++;logs.push('↻ '+file.name+' → actualizada '+rec.num)}
      else if(r.ok){ok++;logs.push('✓ '+file.name+' → '+rec.num+' · '+rec.prov+' · '+fM(rec.total))}
      else if(r.dup){dup++;logs.push('• Duplicada '+file.name)}
      else{err++;logs.push('✗ '+file.name+': '+(r.msg||'error'))}
    }catch(e){err++;logs.push('✗ '+file.name+': '+e.message)}
  }
  if(ok||upd){try{window.asegurarAsientosOperativos&&window.asegurarAsientosOperativos(false)}catch(e){}
  sv();try{rCompras()}catch(e){};try{fillProvSel()}catch(e){};bit('Importó XML compras',(ok+upd)+' archivos')}
  const msg=`${ok} nuevas · ${upd} actualizadas · ${dup} omitidas · ${err} errores`;
  if(res)res.innerHTML=`<b>XML automático:</b> ${msg}<br>`+logs.slice(0,25).join('<br>');
  if(st)st.textContent=msg;
  toast((ok||upd)?`XML: ${ok} nuevas, ${upd} enriquecidas con detalle`:(err?'Error al importar XML':'Sin cambios'),!(ok||upd)&&err>0);
  if(inp)inp.value='';
}
window._autoXmlDrop=function(ev){
  const files=ev.dataTransfer&&ev.dataTransfer.files;
  if(!files||!files.length)return;
  const xmls=[].filter.call(files,function(f){return /\.xml$/i.test(f.name)||f.type.indexOf('xml')>=0});
  if(!xmls.length){toast('Suelte archivos .xml',true);return}
  importarXmlFacturasRecibidas(xmls);
}
async function importarTxtFacturasRecibidas(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  const inp=document.getElementById('impTxtFile');
  if(!inp||!inp.files||!inp.files.length){toast('Seleccione un archivo TXT o CSV',true);return}
  const text=await window._leerTxtVarios(inp);
  /*FIX-TXT-SRI2*/let rawLines=String(text).replace(/\u0000/g,'').split(/\r\n|\n|\r/).map(l=>l.replace(/^\uFEFF/,'').replace(/[ \r]+$/,'')).filter(l=>l.replace(/[\t;|,\s]/g,'')&&!/^\s*(#|==)/.test(l));
  {const _nh=l=>l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s_"]+/g,''),_hi=rawLines.slice(0,15).findIndex(l=>{const k=_nh(l);return k.includes('rucemisor')&&k.includes('importetotal')});if(_hi>=0){const _h=_nh(rawLines[_hi]);rawLines=rawLines.slice(_hi).filter((l,i)=>i===0||_nh(l)!==_h)}}
  if(!rawLines.length){toast('Archivo vacío',true);return}

  // Detectar separador
  const sample=rawLines.slice(0,5).join('\n');
  let sep=';';
  if((sample.match(/\t/g)||[]).length>=3)sep='\t';
  else if((sample.match(/;/g)||[]).length>=3)sep=';';
  else if((sample.match(/\|/g)||[]).length>=3)sep='|';
  else sep=',';

  const splitLine=l=>l.split(sep).map(x=>x.trim().replace(/^["']|["']$/g,''));

  // Mapeo por encabezado si existe
  let headerMap=null;
  const h0=splitLine(rawLines[0]).map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
  const _ix=n=>h0.findIndex(c=>c.replace(/[\s_]+/g,'')===n),SRI={comp:_ix('comprobante'),serie:_ix('seriecomprobante'),ruc:_ix('rucemisor'),raz:_ix('razonsocialemisor'),fe:_ix('fechaemision'),rec:_ix('identificacionreceptor'),clave:_ix('claveacceso'),aut:_ix('numeroautorizacion'),tot:_ix('importetotal'),iva:_ix('iva'),sin:_ix('valorsinimpuestos')},esSRI=SRI.rec>=0&&SRI.ruc>=0&&SRI.tot>=0;
  const isHeader=h0.some(c=>/fecha|ruc|razon|proveedor|total|base|iva|importe|documento|secuencial|clave/.test(c))&&!h0.some(c=>/^\d{10,}$/.test(c));
  if(isHeader){
    headerMap={};
    h0.forEach((c,i)=>{
      if(/fecha/.test(c)&&!/autoriz|caduc/.test(c))headerMap.fecha=i;
      else if(/^(ruc|ruc emisor|identificacion emisor|id emisor)/.test(c)||c==='ruc')headerMap.ruc=i;
      else if(/razon|proveedor|emisor|nombre|cliente/.test(c)&&headerMap.prov==null)headerMap.prov=i;
      else if(/tipo\s*comp|tipo\s*doc|comprobante/.test(c))headerMap.tipo=i;
      else if(/^(numero|nro|n°|secuencial|documento|serie)/.test(c)||/estab|pto\s*emi|serie-/.test(c))headerMap.num=i;
      else if(/clave/.test(c))headerMap.clave=i;
      else if(/base.*15|tarifa.*15|base\s*iva|gravado|base imponible/.test(c))headerMap.base15=i;
      else if(/base.*0|tarifa.*0|exento|no\s*objeto|base0/.test(c))headerMap.base0=i;
      else if(/^iva$|valor\s*iva|impuesto\s*iva/.test(c))headerMap.iva=i;
      else if(/^total$|importe\s*total|valor\s*total|monto/.test(c))headerMap.total=i;
    });
  }

  function normFecha(s){
    s=String(s||'').trim();
    if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
    if(/^\d{2}\/\d{2}\/\d{4}/.test(s)){const [d,m,y]=s.split(/[\/\s]/);return y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')}
    if(/^\d{2}-\d{2}-\d{4}/.test(s)){const [d,m,y]=s.split('-');return y+'-'+m+'-'+d}
    if(/^\d{8}$/.test(s)){ // ddmmyyyy o yyyymmdd
      if(+s.slice(0,4)>1900)return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
      return s.slice(4,8)+'-'+s.slice(2,4)+'-'+s.slice(0,2);
    }
    return '';
  }
  function isRuc(s){return /^\d{13}$/.test(String(s||'').replace(/\s/g,''))}
  function isCed(s){return /^\d{10}$/.test(String(s||'').replace(/\s/g,''))}
  function isClave(s){return /^\d{49}$/.test(String(s||'').replace(/\s/g,''))}
  function isDocNum(s){return /^\d{3}-\d{3}-\d{9}$/.test(String(s||'').trim())||/^\d{1,9}$/.test(String(s||'').trim())}
  function _n(s){s=String(s==null?'':s).replace(/[$\s]/g,'');const c=s.lastIndexOf(','),p=s.lastIndexOf('.');if(c>=0&&p>=0)s=c>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(c>=0)s=s.replace(',','.');return /^-?\d+(\.\d+)?$/.test(s)?parseFloat(s):NaN}
  function isMoney(s){const n=_n(s);return !isNaN(n)&&n>=0&&n<1e9&&String(s).length<15}
  function money(s){const n=_n(s);return isNaN(n)?0:n}
  function isTipoComp(s){return /factura|nota\s*de\s*cr[eé]dito|nota\s*de\s*d[eé]bito|liquidaci[oó]n|comprobante|retenci[oó]n|tique|nota\s*de\s*venta/i.test(String(s||''))}

  /** Heurística: reconstruye fila del SRI aunque las columnas vengan en otro orden */
  function parseRowParts(parts){
    if(headerMap){
      const g=k=>headerMap[k]!=null?parts[headerMap[k]]:undefined;
      let fecha=normFecha(g('fecha'));
      let ruc=String(g('ruc')||'').replace(/\D/g,'');
      let prov=g('prov')||'Proveedor';
      let num=g('num')||'';
      let clave=g('clave')||'';
      if(isClave(num)&&!clave){clave=num;num=''}
      let base=money(g('base15')),base0=money(g('base0')),iva=money(g('iva')),total=money(g('total'));
      if(!fecha){
        for(const p of parts){const f=normFecha(p);if(f){fecha=f;break}}
      }
      if(!isRuc(ruc)&&!isCed(ruc)){
        for(const p of parts){const d=String(p).replace(/\D/g,'');if(isRuc(d)||isCed(d)){ruc=d;break}}
      }
      if(!total&&(base||base0||iva))total=+(base+base0+iva).toFixed(2);
      return {
        fecha:fecha||new Date().toISOString().slice(0,10),
        provIdent:ruc,prov:prov,num:num||(clave?clave.slice(-15):'IMP'),
        base,base0,iva,total,claveAcceso:clave,
        provTipo:isRuc(ruc)?'RUC':(isCed(ruc)?'CEDULA':'RUC'),origen:'TXT'
      };
    }

    // Sin encabezado: clasificar cada celda
    let fecha='', ruc='', prov='', num='', clave='', tipo='';
    const amounts=[];
    for(const p of parts){
      const s=String(p).trim();
      if(!s)continue;
      if(isClave(s)){clave=s;continue}
      if(isRuc(s)||isCed(s)){if(!ruc)ruc=s.replace(/\D/g,'');continue}
      const f=normFecha(s);if(f){fecha=f;continue}
      if(isTipoComp(s)){tipo=s;continue}
      if(isDocNum(s)&&!num){num=s;continue}
      if(isMoney(s)){amounts.push(money(s));continue}
      // texto con letras → razón social
      if(/[A-Za-zÁÉÍÓÚáéíóúñÑ]/.test(s)&&s.length>2&&!isTipoComp(s)){
        if(!prov||s.length>prov.length)prov=s;
      }
    }
    // Montos: típicamente base0, base15, iva, total (o base, iva, total)
    // Tomar los numéricos "razonables" y asignar: el mayor suele ser total
    amounts.sort((a,b)=>a-b);
    let base=0,base0=0,iva=0,total=0;
    if(amounts.length>=1){
      total=amounts[amounts.length-1];
      if(amounts.length===1){base=+(total/1.15).toFixed(2);iva=+(total-base).toFixed(2)}
      else if(amounts.length===2){
        // total + iva o base + total
        if(amounts[1]>amounts[0]*1.05){total=amounts[1];iva=amounts[0];base=+(total-iva).toFixed(2)}
        else{base=amounts[0];total=amounts[1];iva=+(total-base).toFixed(2)}
      }else if(amounts.length>=3){
        total=amounts[amounts.length-1];
        iva=amounts[amounts.length-2];
        base=amounts[amounts.length-3];
        if(amounts.length>=4)base0=amounts[0];
        // Si iva parece base (muy grande) reordenar
        if(iva>total){base=iva;iva=+(total-base).toFixed(2)}
        if(base>total){base=+(total/1.15).toFixed(2);iva=+(total-base).toFixed(2)}
      }
    }
    if(!prov)prov=tipo||'Proveedor importado';
    if(!num)num=clave?('CA-'+clave.slice(-9)):('IMP-'+Date.now().toString().slice(-6));
    if(!fecha)fecha=new Date().toISOString().slice(0,10);
    if(!ruc)ruc='';
    // Validación anti-basura: total no puede ser clave de acceso parseada
    if(total>1e7){total=0;base=0;iva=0}
    return{
      fecha,provIdent:ruc,prov,num,claveAcceso:clave||'',
      base:+(+base).toFixed(2),base0:+(+base0).toFixed(2),iva:+(+iva).toFixed(2),
      total:+(+total).toFixed(2)||+(+base+(+base0)+(+iva)).toFixed(2),
      provTipo:isRuc(ruc)?'RUC':(isCed(ruc)?'CEDULA':'RUC'),origen:'TXT',tipoDoc:tipo||'Factura'
    };
  }

  const parseSRI=p=>{const tot=money(p[SRI.tot]),iva=money(p[SRI.iva]),sin=SRI.sin>=0?money(p[SRI.sin]):null,ruc=String(p[SRI.ruc]||'').replace(/\D/g,'');return{fecha:normFecha(p[SRI.fe])||new Date().toISOString().slice(0,10),provIdent:ruc,prov:p[SRI.raz]||'Proveedor',num:(p[SRI.serie]||'').trim(),claveAcceso:String((SRI.clave>=0?p[SRI.clave]:'')||(SRI.aut>=0?p[SRI.aut]:'')||'').replace(/\D/g,''),idReceptor:String(p[SRI.rec]||'').replace(/\D/g,''),tipoDoc:p[SRI.comp]||'Factura',iva,base:iva>0?(sin!=null?sin:+(tot-iva).toFixed(2)):0,base0:iva>0?(sin!=null?Math.max(0,+(tot-sin-iva).toFixed(2)):0):tot,total:tot,provTipo:ruc.length===13?'RUC':'CEDULA',origen:'TXT',exacto:sin!=null}};
  let ok=0,dup=0,err=0,rs=0;const logs=[];
  const start=isHeader?1:0;
  for(let i=start;i<rawLines.length;i++){
    const parts=splitLine(rawLines[i]);
    if(parts.length<2){err++;continue}
    try{
      if(esSRI&&/^\s*(retenci|notas?\s*de\s*(cr|d))/i.test(SRI.comp>=0?parts[SRI.comp]:parts[0])){err++;logs.push('Fila '+(i+1)+': retención/nota — cárguela en el módulo Retenciones');continue}
      const rec=esSRI?parseSRI(parts):parseRowParts(parts);
      // Debe tener al menos proveedor o ruc y un monto válido
      if((!rec.prov&&!rec.provIdent)||(rec.total<=0&&rec.base<=0)){err++;logs.push('Fila '+(i+1)+': sin monto o proveedor');continue}
      if(rec.total>1e6){err++;logs.push('Fila '+(i+1)+': total inválido (¿clave de acceso?)');continue}
      const r=registrarCompraImportada(rec);
      if(r.ok){ok++;logs.push('✓ '+rec.fecha+' | '+rec.provIdent+' | '+rec.prov+' | '+rec.num+' | '+fM(rec.total))}
      else if(r.dup){dup++;if(r.resync){rs++;logs.push('↻ '+rec.num+' corregida a valores exactos del TXT')}}
      else{err++;if(r.msg)logs.push('Fila '+(i+1)+': '+r.msg)}
    }catch(e){err++;logs.push('✗ Fila '+(i+1)+': '+e.message)}
  }
  if(ok){sv();rCompras();fillProvSel();bit('Importó TXT compras',ok+' filas')}
  const res=document.getElementById('impFactResult');
  if(res)res.innerHTML=`<b>TXT/CSV:</b> ${ok} importadas (${_impSt()}) · ${dup} ya existían (${rs} corregidas con valores exactos del TXT) · ${err} omitidas<br><span class="text-slate-500">${logs.slice(0,15).join('<br>')}</span>`;
  toast(ok?`Importadas ${ok} facturas (columnas reordenadas automáticamente)`:'No se pudo interpretar el archivo. Prefiera XML del SRI.',!ok);
  inp.value='';
}

/** Elimina compras importadas con datos corruptos (montos absurdos o proveedor="Factura") */
function limpiarComprasImportCorruptas(){
  if(!activeCli)return;
  const before=(activeCli.contData.compras||[]).length;
  activeCli.contData.compras=(activeCli.contData.compras||[]).filter(g=>{
    const malo=(g.importado||g.origen==='TXT'||g.origen==='XML_SRI')&&(
      (g.total||0)>1e6||(g.base||0)>1e6||
      String(g.prov||'').toLowerCase()==='factura'||
      String(g.fecha||'').length>12||
      /^\d{13}$/.test(String(g.fecha||''))
    );
    if(malo&&g.asientoId){
      activeCli.contData.asientos=(activeCli.contData.asientos||[]).filter(a=>a.id!==g.asientoId);
    }
    return !malo;
  });
  const n=before-activeCli.contData.compras.length;
  sv();rCompras();
  toast(n?('Eliminadas '+n+' filas incorrectas de la importación anterior'):'No había filas corruptas');
}


function guardarTodoERP(){
  try{
    // guardar ya (sin esperar el debounce) y confirmar que quedó en el disco
    if(typeof window.svFlush==='function')window.svFlush();else sv();
    const t=new Date().toLocaleTimeString('es-EC');
    const btn=document.getElementById('btnGlobalSave');
    const fin=function(ok,msg){
      if(ok){
        if(btn){btn.innerHTML='<i class="fas fa-check"></i> Guardado '+t;setTimeout(()=>{btn.innerHTML='<i class="fas fa-save"></i> Guardar'},2000)}
        toast('Datos guardados en este equipo ('+t+')');
        bit('Guardado manual','OK');
      }else{
        toast('No se pudo guardar en el disco'+(msg?': '+msg:'')+'. Descargue un respaldo.',true);
      }
    };
    if(window.ERPStorage){
      ERPStorage.flush().then(function(){const s=ERPStorage.status();fin(s.modo==='solo-localStorage'||!s.error,s.error)});
    }else fin(true);
  }catch(e){toast('Error al guardar: '+e.message,true)}
}
// Auto-guardar cada 3 minutos si hay sesión
setInterval(function(){try{if(document.getElementById('app')&&!document.getElementById('app').classList.contains('hidden'))sv()}catch(e){}},180000);


/** Antigüedad en años (fracción) desde fecha de ingreso */
function antiguedadAnios(fechaIngreso, hasta){
  if(!fechaIngreso)return 0;
  const a=new Date(fechaIngreso+'T12:00:00');
  const b=hasta?new Date(hasta+'T12:00:00'):new Date();
  if(isNaN(a)||isNaN(b)||b<a)return 0;
  return (b-a)/(365.25*24*3600*1000);
}
/** Meses trabajados en el año calendario (para décimo proporcional) */
function mesesTrabajadosEnAnio(fechaIngreso, anio){
  anio=anio||new Date().getFullYear();
  const ini=new Date(anio+'-01-01T12:00:00');
  const fin=new Date(anio+'-12-31T12:00:00');
  const ing=fechaIngreso?new Date(fechaIngreso+'T12:00:00'):ini;
  const start=ing>ini?ing:ini;
  const hoy=new Date();
  const end=hoy<fin?hoy:fin;
  if(end<start)return 0;
  // meses proporcionales
  const days=(end-start)/(24*3600*1000)+1;
  return Math.min(12, days/30.4375);
}
function tieneDerechoFondosReserva(e, refFecha){
  // Derecho a fondos de reserva tras el primer año de trabajo (IESS)
  return antiguedadAnios(e.fechaIngreso||e.fIngreso, refFecha)>=1;
}
function empleadosActivos(){
  if(!activeCli)return [];
  return (activeCli.contData.empleados||[]).filter(e=>(e.estado||'ACTIVO')==='ACTIVO');
}
function syncLaboralDesdeNomina(){
  /** Traslada datos de nómina → Min. Trabajo y obligaciones laborales */
  if(!activeCli)return null;
  const c=_cump();
  const emps=empleadosActivos();
  const mt=c.minTrab||{};
  mt.trabajadores=emps.length;
  mt.empleadosSync=emps.map(e=>{
    const anios=antiguedadAnios(e.fechaIngreso);
    return {
      id:e.id,nom:e.nom,cedula:e.cedula||'',cargo:e.cargo||'',contrato:e.contrato||'INDEFINIDO',
      sueldo:+e.sueldo||0,fechaIngreso:e.fechaIngreso||'',
      antiguedadAnios:+anios.toFixed(2),
      fondosReserva:tieneDerechoFondosReserva(e),
      jornadaSemanal:e.jornadaSemanal||40
    };
  });
  // Obligaciones automáticas según tamaño de plantilla
  const n=emps.length;
  mt.obligs=mt.obligs||[];
  const need=[
    {k:'planilla',obl:'Planillas IESS del mes',auto:n>0},
    {k:'contratos',obl:'Contratos registrados (Min. Trabajo)',auto:n>0},
    {k:'utilidades',obl:'Pago de utilidades (si hubo utilidades del ejercicio)',auto:n>0},
    {k:'reglamento',obl:'Reglamento interno de trabajo',auto:n>=15},
    {k:'sso',obl:'Comité o delegado de SSO',auto:n>=1},
    {k:'decimos',obl:'Décimo tercero y cuarto (acumulación o mensualización)',auto:n>0},
    {k:'fondos',obl:'Fondos de reserva (trabajadores con ≥1 año)',auto:emps.some(e=>tieneDerechoFondosReserva(e))}
  ];
  need.forEach(x=>{
    if(!x.auto)return;
    if(!mt.obligs.find(o=>o.obl===x.obl))mt.obligs.push({obl:x.obl,vence:'',estado:'Pendiente',auto:true});
  });
  // Reglamento / SSO sugerido
  if(n>=15&&mt.reglamento==='no')mt.reglamentoSugerido='si';
  if(n>=1&&mt.sso==='no')mt.ssoSugerido='si';
  c.minTrab=mt;
  return mt;
}

function calcRetCompra(){
  const base=+(document.getElementById('gBase')?.value||0);
  const base0=+(document.getElementById('gBase0')?.value||0);
  const iva=+(base*0.15).toFixed(2);
  var esAgente = (typeof window.esAgenteRetencionActivo==='function') ? window.esAgenteRetencionActivo() : false;
  try {
    if (!esAgente && window.activeCli && typeof esAgenteRet === 'function') esAgente = !!esAgenteRet(activeCli);
  } catch(e) {}

  var selR = document.getElementById('gRetRentaPct');
  var selI = document.getElementById('gRetIvaPct');
  var badge = document.getElementById('gRetAgenteBadge');
  if (badge) {
    badge.className = 'badge ' + (esAgente ? 'b-ok' : 'b-w') + ' ml-1';
    badge.textContent = esAgente ? 'Es agente de retención' : 'NO es agente — no retiene';
  }
  var verEl = document.getElementById('gRetCatVer');
  if (verEl) verEl.textContent = window.RETENCIONES_IR_VERSION || '2026-03';

  var pr = 0, pi = 0;
  if (esAgente) {
    if (selR) { selR.disabled = false; pr = +(selR.value||0); }
    if (selI) { selI.disabled = false; pi = +(selI.value||0); }
  } else {
    // No es agente: fuerza 0 y deshabilita para evitar errores de usuario
    if (selR) { selR.value = '0'; selR.disabled = true; }
    if (selI) { selI.value = '0'; selI.disabled = true; }
    pr = 0; pi = 0;
  }

  const retR=+(base*pr/100).toFixed(2);
  const retI=+(iva*pi/100).toFixed(2);
  const total=+(base+base0+iva).toFixed(2);
  const neto=+(total-retR-retI).toFixed(2);
  const elR=document.getElementById('gRetRenta');if(elR)elR.value=retR.toFixed(2);
  const elI=document.getElementById('gRetIva');if(elI)elI.value=retI.toFixed(2);

  var sum=document.getElementById('gRetResumen');
  if(sum){
    var nota = esAgente
      ? ''
      : ' <span class="text-amber-700">(Cliente NO es agente de retención: no retiene. Las retenciones que le hagan a él se registran en el módulo de retenciones recibidas.)</span>';
    var codSel = (document.getElementById('gRetConcepto')||{}).value || '';
    var extraCod = codSel ? ' · Cód. ' + codSel : '';
    sum.innerHTML='Total factura: <b>'+fM(total)+'</b> · Retenciones: <b class="text-red-700">'+fM(retR+retI)+'</b> · <span class="text-emerald-700">Neto a pagar: <b>'+fM(neto)+'</b></span>'+extraCod+nota;
  }
  return {retRenta:retR,retIva:retI,iva:iva,base:base,base0:base0,total:total,neto:neto,esAgente:esAgente,pctRenta:pr,pctIva:pi};
}

/** Llena el select de conceptos de retención IR */
window.poblarSelectRetenciones = function(){
  var sel = document.getElementById('gRetConcepto');
  if(!sel) return;
  var cur = sel.value;
  var items = (window.RETENCIONES_IR || []).filter(function(x){ return x.pct != null; });
  var html = '<option value="">— Automático según tipo de gasto / régimen —</option>';
  items.forEach(function(it){
    html += '<option value="'+it.cod+'" data-pct="'+it.pct+'">'+it.cod+' · '+it.pct+'% — '+String(it.concepto||'').slice(0,90)+'</option>';
  });
  sel.innerHTML = html;
  if(cur) sel.value = cur;
};

window.onRetConceptoChange = function(){
  var sel = document.getElementById('gRetConcepto');
  var pctSel = document.getElementById('gRetRentaPct');
  if(!sel || !pctSel) return;
  var opt = sel.options[sel.selectedIndex];
  if(opt && opt.dataset && opt.dataset.pct != null && opt.value){
    // Busca option exacta o la crea
    var p = String(opt.dataset.pct);
    var found = false;
    for(var i=0;i<pctSel.options.length;i++){
      if(pctSel.options[i].value === p){ pctSel.selectedIndex = i; found = true; break; }
    }
    if(!found){
      var o = document.createElement('option');
      o.value = p; o.textContent = p + '%';
      pctSel.appendChild(o);
      pctSel.value = p;
    }
  }
  if(typeof calcRetCompra === 'function') calcRetCompra();
};

/** Sugiere concepto y % al cambiar tipo de gasto o proveedor */
window.sugerirRetencionCompra = function(){
  if(typeof window.esAgenteRetencionActivo === 'function' && !window.esAgenteRetencionActivo()){
    if(typeof calcRetCompra === 'function') calcRetCompra();
    return;
  }
  var tipoG = (document.getElementById('gTipoGasto')||{}).value || '';
  var tipoP = (document.getElementById('gProvTipo')||{}).value || '';
  var sug = (typeof window.pctRetencionSugerido === 'function')
    ? window.pctRetencionSugerido(tipoG, '', tipoP)
    : {pct:2, cod:'312'};
  if(typeof sug === 'number') sug = {pct:sug, cod:''};
  var cSel = document.getElementById('gRetConcepto');
  var pSel = document.getElementById('gRetRentaPct');
  if(cSel && sug.cod){
    // si existe el código en el select, lo elige
    for(var i=0;i<cSel.options.length;i++){
      if(cSel.options[i].value === sug.cod){ cSel.selectedIndex = i; break; }
    }
  }
  if(pSel && sug.pct != null){
    var p = String(sug.pct);
    var found = false;
    for(var j=0;j<pSel.options.length;j++){
      if(pSel.options[j].value === p){ pSel.selectedIndex = j; found = true; break; }
    }
    if(!found){
      var o = document.createElement('option'); o.value = p; o.textContent = p+'%';
      pSel.appendChild(o); pSel.value = p;
    }
  }
  if(typeof calcRetCompra === 'function') calcRetCompra();
};

function svCompra(){
  if(!activeCli)return;
  const fecha=document.getElementById('gFecha').value,prov=document.getElementById('gProveedor').value.trim();
  const base=+document.getElementById('gBase').value||0;
  const base0=+document.getElementById('gBase0')?.value||0;
  const pago=document.getElementById('gPago').value,tipoG=document.getElementById('gTipoGasto').value;
  const provTipo=document.getElementById('gProvTipo').value;
  const provIdent=(document.getElementById('gProvIdent').value||'').trim();
  const catPersonal=tipoG.includes('Personal')?(document.getElementById('gCatPersonal').value||'VIVIENDA'):null;
  if(!fecha||!prov||(base+base0)<=0){toast('Complete fecha, proveedor y base',true);return}
  if(provTipo==='RUC'&&provIdent&&provIdent.length!==13){toast('RUC debe tener 13 dígitos',true);return}
  if(provTipo==='CEDULA'&&provIdent&&provIdent.length!==10){toast('Cédula debe tener 10 dígitos',true);return}
  const ret=calcRetCompra();
  const iva=ret.iva,total=+(base+base0+iva).toFixed(2);
  const retRenta=ret.retRenta,retIva=ret.retIva;
  const neto=+(total-retRenta-retIva).toFixed(2);
  if(total>500&&pago==='Efectivo'&&!confirm('Total > $500. ¿Confirma pago en efectivo?'))return;
  const num=document.getElementById('gNum').value||('C-'+nId(activeCli.contData.compras)),cid=nId(activeCli.contData.compras);
  const compra={
    id:cid,fecha,prov,provTipo,provIdent,num,base,base0,iva,total,pago,tipoGasto:tipoG,
    gastoPersonal:!!catPersonal,catPersonal,clasificacion:catPersonal?'PERSONAL':'NEGOCIO',
    retRenta,retIva,retRentaPct:+(document.getElementById('gRetRentaPct')?.value||0),
    retIvaPct:+(document.getElementById('gRetIvaPct')?.value||0),netoPagar:neto,
    retConcepto:(document.getElementById('gRetConcepto')||{}).value||'',
    retConceptoTxt:(function(){var s=document.getElementById('gRetConcepto');return s&&s.selectedIndex>=0?s.options[s.selectedIndex].text:'';})()
  };
  activeCli.contData.compras.push(compra);
  // Inventario si aplica
  if(tipoG.includes('Activo')||tipoG.includes('Inventario')){
    /* stock se ajusta manualmente en productos o futuras líneas de detalle */
  }
  if(!catPersonal){
    let cuenta='Gasto Operativo';
    if(tipoG.includes('Administrativo'))cuenta='Gasto Administrativo';
    else if(tipoG.includes('Ventas')&&!tipoG.includes('Costo'))cuenta='Gasto de Ventas';
    else if(tipoG.includes('Financiero'))cuenta='Gasto Financiero';
    else if(tipoG.includes('Corriente'))cuenta='Gasto Corriente';
    else if(tipoG.includes('Costo'))cuenta='Costo de Ventas';
    else if(tipoG.includes('Activo')||tipoG.includes('Inventario'))cuenta='Inventario';
    let ctaH='Bancos';if(pago==='Crédito')ctaH='Cuentas por Pagar';else if(pago==='Efectivo')ctaH='Caja';
    const lineasAs=[{cuenta,debe:base+base0,haber:0}];
    if(iva>0)lineasAs.push({cuenta:'IVA Compras (Crédito Tributario)',debe:iva,haber:0});
    if(retIva>0)lineasAs.push({cuenta:'Retención IVA por Pagar',debe:0,haber:retIva});
    if(retRenta>0)lineasAs.push({cuenta:'Retención Renta por Pagar',debe:0,haber:retRenta});
    lineasAs.push({cuenta:ctaH,debe:0,haber:neto});
    const aid=postAsiento(fecha,'Compra '+num+' - '+prov+(retRenta+retIva>0?' (con retención)':''),lineasAs,'compra-'+cid);
    compra.asientoId=aid;
    if(retRenta>0||retIva>0){
      if(!activeCli.contData.retenciones)activeCli.contData.retenciones=[];
      activeCli.contData.retenciones.push({
        id:nId(activeCli.contData.retenciones),fecha,tipo:'emitida',contraparte:prov,
        ident:provIdent,numComp:num,base,iva,retIva,retRenta,compraId:cid
      });
    }
  }
  bit('Compra'+(catPersonal?' GP '+catPersonal:''),prov+' '+fM(total)+(retRenta+retIva>0?' ret '+fM(retRenta+retIva):''));
  try{window.asegurarAsientosOperativos(false)}catch(e){}
  sv();rCompras();
  // reset form fields
  document.getElementById('gProveedor').value='';document.getElementById('gNum').value='';
  document.getElementById('gBase').value=0;if(document.getElementById('gBase0'))document.getElementById('gBase0').value=0;
  document.getElementById('gProvIdent').value='';
  if(document.getElementById('gRetRentaPct'))document.getElementById('gRetRentaPct').value='0';
  if(document.getElementById('gRetIvaPct'))document.getElementById('gRetIvaPct').value='0';
  calcRetCompra();
  toast('Compra registrada'+(retRenta+retIva>0?' · Retención '+fM(retRenta+retIva)+' · Neto '+fM(neto):''));
}
function rCompras(){
  if(!activeCli)return;
  const desde=document.getElementById('gFDesde')?.value||'',hasta=document.getElementById('gFHasta')?.value||'';
  const filtro=document.getElementById('gFiltroTipo')?.value||'';
  let list=[...(activeCli.contData.compras||[])].reverse();
  if(desde)list=list.filter(g=>g.fecha>=desde);if(hasta)list=list.filter(g=>g.fecha<=hasta);
  if(filtro==='personal')list=list.filter(g=>g.gastoPersonal||(g.tipoGasto||'').includes('Personal'));
  if(filtro==='cedula')list=list.filter(g=>(g.provTipo||'')==='CEDULA'||(String(g.provIdent||'').length===10&&String(g.provIdent||'').length!==13));
  if(filtro==='ruc')list=list.filter(g=>(g.provTipo||'')==='RUC'||String(g.provIdent||'').length===13);
  document.getElementById('gCount').textContent=list.length+' · '+fM(list.reduce((s,g)=>s+g.total,0));
  document.getElementById('comprasTabla').innerHTML=list.map(g=>`<tr>
    <td class="text-xs whitespace-nowrap">${g.fecha||'—'}</td>
    <td>${g.prov||'—'}${g.importado?' <span class="badge b-i">Imp</span>':''}</td>
    <td class="text-xs font-mono">${g.provIdent||'—'}<div class="text-[10px] text-slate-400">${g.provTipo||''}</div></td>
    <td class="text-xs font-mono">${g.num||'—'}</td>
    <td class="text-xs">${g.tipoGasto||'—'}</td>
    <td class="text-xs">${g.catPersonal?`<span class="badge b-i">${g.catPersonal}</span>`:'—'}</td>
    <td>${fM(g.base||0)}</td><td>${fM(g.iva||0)}</td><td class="font-semibold">${fM(g.total||0)}</td><td>${g.pago||'—'}</td>
    <td><button class="btn btn-d btn-sm" onclick="delCompra(${g.id})"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=11 class="text-slate-400 text-sm">Sin compras</td></tr>';
}
function delCompra(id){if(!confirm('¿Anular la compra? Se conserva el registro y se genera un contra-asiento (no se borra).'))return;const g=activeCli.contData.compras.find(x=>x.id===id);if(!g)return;anularCompra(g,'Anulada desde Compras');sv();rCompras();toast('Compra anulada con contra-asiento')}
function sumGastosPersonales(desde,hasta){
  const en=f=>enRango(f,desde||'1900-01-01',hasta||'2999-12-31');
  const cats={};CATS_GP.forEach(c=>cats[c]={base:0,iva:0,total:0,n:0,conCedula:0,conRuc:0});
  let soloCedula=0,soloRuc=0,sinCat=0;
  (activeCli.contData.compras||[]).forEach(g=>{
    if(!en(g.fecha))return;
    const esGP=g.gastoPersonal||(g.tipoGasto||'').includes('Personal')||g.catPersonal;
    const esCed=(g.provTipo==='CEDULA')||(String(g.provIdent||'').length===10&&String(g.provIdent||'').length!==13);
    // Incluir: marcados como GP, o compras con solo cédula (candidatos a gasto personal)
    if(esGP){
      if(!g.catPersonal){sinCat+=+g.total||0;return}const cat=g.catPersonal;
      if(!cats[cat])cats[cat]={base:0,iva:0,total:0,n:0,conCedula:0,conRuc:0};
      cats[cat].base+=(+g.base>0?+g.base:Math.max(0,Math.round(((+g.total||0)-(+g.iva||0))*100)/100));cats[cat].iva+=+g.iva||0;cats[cat].total+=+g.total||0;cats[cat].n++;
      if(esCed){cats[cat].conCedula++;soloCedula+=+g.total||0}else{cats[cat].conRuc++;soloRuc+=+g.total||0}
    }else if(esCed){
      sinCat+=+g.total||0; // cédula sin clasificar como GP
    }
  });
  const totalGP=Object.values(cats).reduce((s,c)=>s+c.total,0);
  const totalBase=Object.values(cats).reduce((s,c)=>s+c.base,0);
  const totalIva=Object.values(cats).reduce((s,c)=>s+c.iva,0);
  return{cats,totalGP,totalBase,totalIva,soloCedula,soloRuc,sinCat};
}

/* CARTERA COMPLETA (estilo Altura & Sabor) */
function diasAntiguedad(fecha){
  if(!fecha)return 0;
  const d=(Date.now()-new Date(fecha+'T12:00:00').getTime())/864e5;
  return Math.max(0,Math.floor(d));
}
function buscarCartera(q){
  const box=document.getElementById('cartSug');if(!box)return;
  q=(q||'').toLowerCase().trim();
  if(q.length<2){box.classList.add('hidden');return}
  const cred=(activeCli.contData.ventas||[]).filter(v=>v.estado!=='ANULADA'&&v.pago==='Crédito'&&(v.total-(v.cobrado||0))>0.009);
  const hits=cred.filter(v=>(v.cliente+v.ident+v.num).toLowerCase().includes(q)).slice(0,12);
  if(!hits.length){box.innerHTML='<div class="text-slate-400 text-xs p-2">Sin resultados con saldo</div>';box.classList.remove('hidden');return}
  box.innerHTML=hits.map(v=>`<div onclick="seleccionarCartera(${v.id})">${v.num} · ${v.cliente} · saldo ${fM(v.total-(v.cobrado||0))}</div>`).join('');
  box.classList.remove('hidden');
}
function seleccionarCartera(id){
  const v=(activeCli.contData.ventas||[]).find(x=>x.id===id);if(!v)return;
  const sal=+(v.total-(v.cobrado||0)).toFixed(2);
  document.getElementById('cartVentaId').value=v.id;
  document.getElementById('cartCliNom').value=v.cliente;
  document.getElementById('cartFactNum').value=v.num;
  document.getElementById('cartSaldo').value=sal.toFixed(2);
  document.getElementById('cartMonto').value=sal.toFixed(2);
  document.getElementById('cartBuscar').value=v.cliente;
  document.getElementById('cartSug').classList.add('hidden');
  if(document.getElementById('cartFecha')&&!document.getElementById('cartFecha').value)
    document.getElementById('cartFecha').value=new Date().toISOString().slice(0,10);
}
function registrarCobro(){
  const id=+document.getElementById('cartVentaId').value;
  const v=(activeCli.contData.ventas||[]).find(x=>x.id===id);
  if(!v){toast('Seleccione una factura pendiente',true);return}
  const sal=+(v.total-(v.cobrado||0)).toFixed(2);
  const monto=+document.getElementById('cartMonto').value||0;
  const fecha=document.getElementById('cartFecha').value||new Date().toISOString().slice(0,10);
  const pago=document.getElementById('cartPago').value;
  const obs=document.getElementById('cartObs').value;
  if(monto<=0||monto>sal+0.01){toast('Monto inválido (saldo '+fM(sal)+')',true);return}
  v.cobrado=+(v.cobrado||0)+monto;
  if(!activeCli.contData.cobros)activeCli.contData.cobros=[];
  activeCli.contData.cobros.push({id:nId(activeCli.contData.cobros),ventaId:v.id,factura:v.num,cliente:v.cliente,fecha,monto,pago,obs});
  let cta='Bancos';if(pago==='Efectivo')cta='Caja';
  postAsiento(fecha,'Cobro '+v.num+' - '+v.cliente,[{cuenta:cta,debe:monto,haber:0},{cuenta:'Cuentas por Cobrar',debe:0,haber:monto}],'cobro-'+v.id);
  bit('Cobro',v.num+' '+fM(monto));sv();rCartera();
  toast('Cobro registrado · Asiento generado');
  document.getElementById('cartVentaId').value='';document.getElementById('cartCliNom').value='';
  document.getElementById('cartFactNum').value='';document.getElementById('cartSaldo').value='';
  document.getElementById('cartMonto').value=0;document.getElementById('cartBuscar').value='';document.getElementById('cartObs').value='';
}
function rCartera(){
  if(!activeCli)return;
  const desde=document.getElementById('cartDesde')?.value||'';
  const hasta=document.getElementById('cartHasta')?.value||'';
  const filtro=document.getElementById('cartFiltro')?.value||'pendiente';
  let list=(activeCli.contData.ventas||[]).filter(v=>v.estado!=='ANULADA'&&v.pago==='Crédito');
  if(desde)list=list.filter(v=>v.fecha>=desde);if(hasta)list=list.filter(v=>v.fecha<=hasta);
  if(filtro==='pendiente')list=list.filter(v=>(v.total-(v.cobrado||0))>0.009);
  if(filtro==='pagadas')list=list.filter(v=>(v.total-(v.cobrado||0))<=0.009);
  const pend=list.filter(v=>(v.total-(v.cobrado||0))>0.009);
  const totPend=pend.reduce((s,v)=>s+(v.total-(v.cobrado||0)),0);
  const mes=new Date().toISOString().slice(0,7);
  const cobMes=(activeCli.contData.cobros||[]).filter(c=>c.fecha&&c.fecha.startsWith(mes)).reduce((s,c)=>s+c.monto,0);
  const clientes=new Set(pend.map(v=>v.ident||v.cliente)).size;
  const kpis=document.getElementById('cartKpis');
  if(kpis)kpis.innerHTML=`
    <div class="card-s"><div class="num text-base">${fM(totPend)}</div><div class="lbl">Total pendiente</div></div>
    <div class="card-s"><div class="num text-base">${fM(cobMes)}</div><div class="lbl">Cobrado este mes</div></div>
    <div class="card-s"><div class="num">${clientes}</div><div class="lbl">Clientes con deuda</div></div>
    <div class="card-s"><div class="num">${pend.length}</div><div class="lbl">Facturas pendientes</div></div>`;
  const box=document.getElementById('cartPendientes');
  if(box)box.innerHTML=pend.slice(0,15).map(v=>{
    const sal=v.total-(v.cobrado||0);const ant=diasAntiguedad(v.fecha);
    return`<div class="border rounded-lg p-2 hover:bg-slate-50 cursor-pointer" onclick="seleccionarCartera(${v.id})">
      <div class="flex justify-between"><span class="font-medium">${v.cliente}</span><span class="font-bold text-navy-900">${fM(sal)}</span></div>
      <div class="text-xs text-slate-500">${v.num} · ${v.fecha} · ${ant} días</div></div>`;
  }).join('')||'<p class="text-slate-400 text-xs">Sin pendientes</p>';
  document.getElementById('carteraTabla').innerHTML=list.map(v=>{
    const sal=+(v.total-(v.cobrado||0)).toFixed(2);const ant=diasAntiguedad(v.fecha);
    const badge=ant>60?'b-e':ant>30?'b-w':'b-i';
    return`<tr>
      <td>${v.fecha}</td><td>${v.cliente}</td><td class="text-xs font-mono">${v.num}</td>
      <td>${fM(v.total)}</td><td>${fM(v.cobrado||0)}</td><td class="font-semibold">${fM(sal)}</td>
      <td><span class="badge ${badge}">${ant}d</span></td>
      <td>${sal>0.009?`<button class="btn btn-n btn-sm" onclick="seleccionarCartera(${v.id})">Cobrar</button>`:'<span class="badge b-ok">Pagado</span>'}</td>
    </tr>`;
  }).join('')||'<tr><td colspan=8 class="text-slate-400 text-sm">Sin cuentas por cobrar</td></tr>';
  const hist=document.getElementById('cartHistTabla');
  if(hist)hist.innerHTML=(activeCli.contData.cobros||[]).slice().reverse().slice(0,50).map(c=>
    `<tr><td>${c.fecha}</td><td class="text-xs font-mono">${c.factura}</td><td>${c.cliente}</td><td class="font-semibold">${fM(c.monto)}</td><td>${c.pago}</td><td class="text-xs">${c.obs||'—'}</td></tr>`
  ).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin cobros registrados</td></tr>';
}
function cobrar(id){seleccionarCartera(id);document.getElementById('cartMonto')?.scrollIntoView({behavior:'smooth',block:'center'})}

/* ARQUEO */
function calcArqueo(){let contado=0;document.querySelectorAll('#denomsBox input').forEach(inp=>{contado+=(+inp.value||0)*(+inp.dataset.val||0)});const fecha=document.getElementById('arFecha')?.value||new Date().toISOString().slice(0,10);const sistema=(activeCli?.contData?.ventas||[]).filter(v=>v.fecha===fecha&&v.pago==='Efectivo').reduce((s,v)=>s+v.total,0);document.getElementById('arSistema').textContent=fM(sistema);document.getElementById('arContado').textContent=fM(contado);const dif=+(contado-sistema).toFixed(2);const el=document.getElementById('arDif');el.textContent=fM(dif);el.style.color=Math.abs(dif)<0.01?'#059669':'#dc2626';return{sistema,contado,dif}}
function svArqueo(){const fecha=document.getElementById('arFecha').value,obs=document.getElementById('arObs').value;if(!fecha){toast('Fecha requerida',true);return}const r=calcArqueo();const denoms={};document.querySelectorAll('#denomsBox input').forEach(inp=>{denoms[inp.dataset.val]=+inp.value||0});activeCli.contData.arqueos.push({id:nId(activeCli.contData.arqueos),fecha,sistema:r.sistema,contado:r.contado,dif:r.dif,obs,denoms});bit('Arqueo',fecha);sv();rArqueo();toast('Arqueo OK')}
function rArqueo(){document.getElementById('arqueoTabla').innerHTML=(activeCli.contData.arqueos||[]).slice().reverse().map(a=>`<tr><td>${a.fecha}</td><td>${fM(a.sistema)}</td><td>${fM(a.contado)}</td><td style="color:${Math.abs(a.dif)<0.01?'#059669':'#dc2626'}">${fM(a.dif)}</td><td>${a.obs||'—'}</td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin arqueos</td></tr>'}

/* CIERRE CAJA */

/* ========== PRODUCTOS MEJORADOS + BARRAS AUTO ========== */
/** Genera dígito verificador EAN-13 */
function ean13Check(digits12){
  let sum=0;
  for(let i=0;i<12;i++) sum += +digits12[i] * (i%2===0?1:3);
  return (10-(sum%10))%10;
}
/** Genera EAN-13 único con prefijo Ecuador 786 */
function genEAN13(){
  const used=new Set((activeCli?.contData?.productos||[]).map(p=>p.barcode).filter(Boolean));
  let code;
  do{
    // 786 + 9 dígitos aleatorios = 12; + check digit
    let body='786';
    for(let i=0;i<9;i++) body += Math.floor(Math.random()*10);
    code=body+ean13Check(body);
  }while(used.has(code));
  return code;
}
/** Siguiente código interno PRD00X */
function genNextCod(){
  const prods=activeCli?.contData?.productos||[];
  let max=0;
  prods.forEach(p=>{
    const m=String(p.cod||'').match(/^(PRD|SRV|ITM)(\d+)$/i);
    if(m) max=Math.max(max,+m[2]);
  });
  return 'PRD'+String(max+1).padStart(3,'0');
}
function genSoloCod(){
  document.getElementById('prCod').value=genNextCod();
  toast('Código generado: '+document.getElementById('prCod').value);
}
function genSoloBarcode(){
  const bc=genEAN13();
  document.getElementById('prBarcode').value=bc;
  document.getElementById('prBarcode').readOnly=false;
  toast('Barras EAN-13: '+bc);
}
function genCodAuto(){
  if(!document.getElementById('prCod').value.trim()) document.getElementById('prCod').value=genNextCod();
  if(!document.getElementById('prBarcode').value.trim()) document.getElementById('prBarcode').value=genEAN13();
  document.getElementById('prBarcode').readOnly=false;
  toast('Códigos generados');
}
function aplicarAjusteStock(){
  const editId=document.getElementById('prEditId').value;
  if(!editId){toast('Guarde o edite un producto primero',true);return}
  const p=activeCli.contData.productos.find(x=>x.id==editId);if(!p)return;
  const tipo=document.getElementById('prAdjTipo').value;
  const cant=+document.getElementById('prAdjCant').value||0;
  const motivo=document.getElementById('prAdjMotivo').value||'Ajuste manual';
  if(cant<=0&&tipo!=='ajuste'){toast('Cantidad inválida',true);return}
  const antes=p.stock;
  if(tipo==='entrada') p.stock=+(p.stock+cant).toFixed(2);
  else if(tipo==='salida') p.stock=Math.max(0,+(p.stock-cant).toFixed(2));
  else p.stock=+cant.toFixed(2); // ajuste a valor absoluto
  document.getElementById('prStock').value=p.stock;
  if(!p.movimientos) p.movimientos=[];
  p.movimientos.push({fecha:new Date().toISOString().slice(0,10),tipo,antes,despues:p.stock,cant,motivo,usuario:curUser});
  try{JAV_INV.kardexAjuste(p,antes,'Ajuste manual · '+motivo,null,'ajuste')}catch(e){}
  bit('Ajuste stock',p.cod+' '+antes+' → '+p.stock+' ('+motivo+')');
  sv();rProductos();
  toast('Stock actualizado: '+antes+' → '+p.stock);
  document.getElementById('prAdjCant').value=0;document.getElementById('prAdjMotivo').value='';
}


function fillProdProvSel(){
  const s=document.getElementById('prProvId');if(!s||!activeCli)return;
  const cur=s.value;
  const d=activeCli.contData;
  // Solo proveedores de compras clasificadas como NEGOCIO (no gasto personal)
  const map={};
  const clOfLocal=typeof clasifDe==='function'?clasifDe:(typeof clOf==='function'?clOf:function(g){return g.clasificacion||(g.gastoPersonal?'PERSONAL':'NEGOCIO')});
  (d.compras||[]).forEach(function(g){
    var cl=clOfLocal(g);
    if(cl!=='NEGOCIO')return;
    var ident=String(g.provIdent||g.ruc||'').replace(/\D/g,'');
    var nom=String(g.prov||g.proveedor||'').trim();
    if(!nom&&!ident)return;
    var key=ident||nom.toUpperCase();
    if(!map[key])map[key]={id:'c-'+key,nombre:nom||ident,ident:ident,from:'compra'};
  });
  // Proveedores formales del catálogo solo si tienen al menos una compra NEGOCIO
  (d.proveedores||[]).forEach(function(p){
    var ident=String(p.ident||p.ruc||'').replace(/\D/g,'');
    var key=ident||String(p.nombre||'').toUpperCase();
    var tieneNegocio=(d.compras||[]).some(function(g){
      if(clOfLocal(g)!=='NEGOCIO')return false;
      var gi=String(g.provIdent||'').replace(/\D/g,'');
      return (ident&&gi===ident)||(p.id&&String(g.provId)===String(p.id))||(String(g.prov||'').toUpperCase()===String(p.nombre||'').toUpperCase());
    });
    if(tieneNegocio)map[key]={id:p.id,nombre:p.nombre,ident:ident||p.ident||'',from:'catalogo'};
  });
  const list=Object.values(map).sort(function(a,b){return String(a.nombre).localeCompare(String(b.nombre),'es')});
  s.innerHTML='<option value="">— Sin proveedor (solo negocio) —</option>'+list.map(function(p){
    return '<option value="'+p.id+'">'+(p.nombre||'')+(p.ident?' ('+p.ident+')':'')+'</option>';
  }).join('');
  if(cur)s.value=cur;
  // Hint bajo el select
  var hint=s.parentElement&&s.parentElement.querySelector('.text-\\[10px\\]');
  if(s.parentElement){
    var h=s.parentElement.querySelector('[data-hint-prov]');
    if(!h){h=document.createElement('p');h.setAttribute('data-hint-prov','1');h.className='text-[10px] text-slate-500 mt-0.5';s.parentElement.appendChild(h);}
    h.innerHTML='Solo proveedores de compras <b>Negocio</b> ('+list.length+'). Los de gasto personal no aparecen.';
  }
}

function resetProdForm(){
  document.getElementById('prEditId').value='';
  ['prCod','prBarcode','prNom','prUbic','prNotas'].forEach(i=>document.getElementById(i).value='');
  document.getElementById('prPrecio').value=0;document.getElementById('prCosto').value=0;document.getElementById('prStock').value=0;document.getElementById('prMin').value=5;
  ['prStockBodega','prStockEstante','prStockExhib','prStockTransito'].forEach(id=>{const e=document.getElementById(id);if(e)e.value=0});
  document.getElementById('prCat').value='General';document.getElementById('prUnidad').value='UNIDAD';document.getElementById('prIva').value='1';document.getElementById('prEstado').value='ACTIVO';
  if(document.getElementById('prProvId'))document.getElementById('prProvId').value='';
  if(document.getElementById('prProvCod'))document.getElementById('prProvCod').value='';
  fillProdProvSel();
  document.getElementById('prBarcode').readOnly=true;
  document.getElementById('stockAdjBox').classList.add('hidden');
  document.getElementById('prodFormTitle').innerHTML='<i class="fas fa-plus-circle text-gold-500 mr-1"></i> Nuevo producto';
  document.getElementById('prodBtnTxt').textContent='Guardar Producto';
  // Pre-generar códigos para nuevo producto
  if(activeCli){document.getElementById('prCod').value=genNextCod();document.getElementById('prBarcode').value=genEAN13()}
}

function syncStockUbic(){
  const b=+(document.getElementById('prStockBodega')?.value||0);
  const e=+(document.getElementById('prStockEstante')?.value||0);
  const x=+(document.getElementById('prStockExhib')?.value||0);
  const t=+(document.getElementById('prStockTransito')?.value||0);
  const total=+(b+e+x+t).toFixed(2);
  const el=document.getElementById('prStock');
  if(el)el.value=total;
  return total;
}

function svProducto(){
  let cod=document.getElementById('prCod').value.trim();
  const nom=document.getElementById('prNom').value.trim();
  if(!nom){toast('Nombre obligatorio',true);return}
  // Auto-generar si faltan
  if(!cod){cod=genNextCod();document.getElementById('prCod').value=cod}
  let barcode=document.getElementById('prBarcode').value.trim();
  if(!barcode){barcode=genEAN13();document.getElementById('prBarcode').value=barcode}
  const editId=document.getElementById('prEditId').value;
  const provId=document.getElementById('prProvId')?.value||'';
  const provNom=provId?((activeCli.contData.proveedores||[]).find(x=>String(x.id)===String(provId))||{}).nombre||'':'';
  const stockBodega=+(document.getElementById('prStockBodega')?.value||0);
  const stockEstante=+(document.getElementById('prStockEstante')?.value||0);
  const stockExhib=+(document.getElementById('prStockExhib')?.value||0);
  const stockTransito=+(document.getElementById('prStockTransito')?.value||0);
  const stockTotal=syncStockUbic();
  const data={
    cod,barcode,nom,
    categoria:document.getElementById('prCat').value,unidad:document.getElementById('prUnidad').value,
    precio:+document.getElementById('prPrecio').value||0,precioAuto:false,costo:+document.getElementById('prCosto').value||0,
    stock:stockTotal,min:+document.getElementById('prMin').value||0,
    stockBodega,stockEstante,stockExhib,stockTransito,
    iva:+document.getElementById('prIva').value,estado:document.getElementById('prEstado').value,
    ubic:document.getElementById('prUbic').value,notas:document.getElementById('prNotas').value,
    provId:provId?+provId:null,provNombre:provNom,provCod:document.getElementById('prProvCod')?.value||''
  };
  if(editId){
    const p=activeCli.contData.productos.find(x=>x.id==editId);
    if(p){const movs=p.movimientos||[];Object.assign(p,data);p.movimientos=movs}
    bit('Editó producto',nom);
  }else{
    if(activeCli.contData.productos.some(p=>p.cod===cod)){toast('Código interno ya existe',true);return}
    if(activeCli.contData.productos.some(p=>p.barcode===barcode)){toast('Código de barras ya existe',true);return}
    activeCli.contData.productos.push({id:nId(activeCli.contData.productos),movimientos:[],...data});
    bit('Producto nuevo',nom+' · '+barcode);
  }
  sv();rProductos();resetProdForm();toast(editId?'Producto actualizado':'Producto creado · Barras: '+barcode);
}
function editProd(id){
  const p=activeCli.contData.productos.find(x=>x.id===id);if(!p)return;
  document.getElementById('prEditId').value=p.id;
  document.getElementById('prCod').value=p.cod;document.getElementById('prBarcode').value=p.barcode||'';
  document.getElementById('prBarcode').readOnly=false;
  fillProdProvSel();
  document.getElementById('prNom').value=p.nom;document.getElementById('prCat').value=p.categoria||'General';
  if(document.getElementById('prProvId'))document.getElementById('prProvId').value=p.provId||'';
  if(document.getElementById('prProvCod'))document.getElementById('prProvCod').value=p.provCod||'';
  document.getElementById('prUnidad').value=p.unidad||'UNIDAD';document.getElementById('prPrecio').value=p.precio;
  document.getElementById('prCosto').value=p.costo;
  document.getElementById('prStockBodega').value=p.stockBodega!=null?p.stockBodega:(p.stock||0);
  document.getElementById('prStockEstante').value=p.stockEstante||0;
  document.getElementById('prStockExhib').value=p.stockExhib||0;
  document.getElementById('prStockTransito').value=p.stockTransito||0;
  syncStockUbic();
  document.getElementById('prMin').value=p.min||5;document.getElementById('prIva').value=p.iva;
  document.getElementById('prEstado').value=p.estado||'ACTIVO';document.getElementById('prUbic').value=p.ubic||'';
  document.getElementById('prNotas').value=p.notas||'';
  document.getElementById('stockAdjBox').classList.remove('hidden');
  document.getElementById('prodFormTitle').innerHTML='<i class="fas fa-edit text-navy-600 mr-1"></i> Editar: '+p.nom;
  document.getElementById('prodBtnTxt').textContent='Actualizar Producto';
  document.getElementById('prCod').scrollIntoView({behavior:'smooth',block:'center'});
}
function rProductos(){
  if(!activeCli)return;
  const q=(document.getElementById('prodBuscar')?.value||'').toLowerCase();
  const cat=document.getElementById('prodFiltCat')?.value||'';
  const st=document.getElementById('prodFiltStock')?.value||'';
  const est=document.getElementById('prodFiltEst')?.value||'';
  let list=[...(activeCli.contData.productos||[])];
  if(q)list=list.filter(p=>(p.cod+p.nom+(p.barcode||'')).toLowerCase().includes(q));
  if(cat)list=list.filter(p=>p.categoria===cat);
  if(est)list=list.filter(p=>(p.estado||'ACTIVO')===est);
  if(st==='low')list=list.filter(p=>p.stock<=(p.min||0));
  if(st==='ok')list=list.filter(p=>p.stock>(p.min||0));
  if(st==='zero')list=list.filter(p=>p.stock<=0);

  const all=activeCli.contData.productos||[];
  const activos=all.filter(p=>(p.estado||'ACTIVO')==='ACTIVO').length;
  const bajos=all.filter(p=>p.stock<=(p.min||0)&&(p.estado||'ACTIVO')==='ACTIVO').length;
  const valInv=all.reduce((s,p)=>s+(p.stock*(p.costo||0)),0);
  document.getElementById('prodKpis').innerHTML=`
    <div class="card-s"><div class="num">${all.length}</div><div class="lbl">Total productos</div></div>
    <div class="card-s"><div class="num">${activos}</div><div class="lbl">Activos</div></div>
    <div class="card-s" style="border-top-color:${bajos?'#dc2626':'#c9a227'}"><div class="num">${bajos}</div><div class="lbl">Stock bajo</div></div>
    <div class="card-s"><div class="num">${fM(valInv)}</div><div class="lbl">Valor inventario</div></div>`;

  document.getElementById('prodCount').textContent=`Mostrando ${list.length} de ${all.length} productos`;
  document.getElementById('productosTabla').innerHTML=list.map(p=>{
    const low=p.stock<=(p.min||0);
    const margen=p.precio>0?(((p.precio-(p.costo||0))/p.precio)*100).toFixed(1):'0';
    return`<tr class="${low?'bg-red-50':''}">
      <td class="font-mono text-xs font-semibold">${p.cod}</td>
      <td class="text-xs font-mono text-slate-600" title="Clic para copiar" onclick="navigator.clipboard.writeText('${p.barcode||''}');toast('Barras copiadas')" style="cursor:pointer">${p.barcode||'<span class="text-slate-300">—</span>'}</td>
      <td class="font-medium">${p.nom}${p.notas?' <span class="text-xs text-slate-400" title="'+p.notas+'"><i class="fas fa-info-circle"></i></span>':''}</td>
      <td><span class="badge b-i">${p.categoria||'—'}</span></td>
      <td class="text-xs">${p.unidad||'UN'}</td>
      <td class="text-right">${fM(p.precio)}${p.precioAuto?' <span class="badge b-w" title="Precio sugerido (costo + margen). Edite el producto para fijarlo.">sug.</span>':''}</td>
      <td class="text-right text-slate-500">${fM(p.costo)}</td>
      <td class="text-right text-xs">${margen}%</td>
      <td class="text-right ${low?'stock-low':''}">${p.stock}${low?' ⚠':''}</td>
      <td class="text-xs text-slate-500">${p.min||0}</td>
      <td>${p.iva?'15%':'0%'}</td>
      <td>${(p.estado||'ACTIVO')==='ACTIVO'?'<span class="badge b-ok">Activo</span>':'<span class="badge b-e">Inactivo</span>'}</td>
      <td class="text-right whitespace-nowrap space-x-1">
        <button class="btn btn-o btn-sm" onclick="editProd(${p.id})" title="Editar"><i class="fas fa-edit"></i></button>
        <button class="btn btn-o btn-sm" onclick="dupProd(${p.id})" title="Duplicar"><i class="fas fa-copy"></i></button>
        <button class="btn btn-o btn-sm" onclick="verMovs(${p.id})" title="Movimientos"><i class="fas fa-history"></i></button>
        <button class="btn btn-d btn-sm" onclick="delProd(${p.id})" title="Eliminar"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`;
  }).join('')||'<tr><td colspan=13 class="text-slate-400 text-sm py-6 text-center">Sin productos. Agregue el primero arriba.</td></tr>';
}
function delProd(id){if(!confirm('¿Eliminar producto?'))return;activeCli.contData.productos=activeCli.contData.productos.filter(x=>x.id!==id);bit('Eliminó producto',id);sv();rProductos();toast('Eliminado')}
function dupProd(id){
  const p=activeCli.contData.productos.find(x=>x.id===id);if(!p)return;
  const nuevo={...p,id:nId(activeCli.contData.productos),cod:genNextCod(),barcode:genEAN13(),nom:p.nom+' (copia)',movimientos:[],stock:0};
  activeCli.contData.productos.push(nuevo);bit('Duplicó producto',p.cod+' → '+nuevo.cod);sv();rProductos();toast('Duplicado: '+nuevo.cod+' · barras '+nuevo.barcode);
}
function verMovs(id){
  const p=activeCli.contData.productos.find(x=>x.id===id);if(!p)return;
  const movs=(p.movimientos||[]).slice().reverse();
  document.getElementById('modalExtraBody').innerHTML=`
    <div class="flex justify-between items-start mb-4">
      <div><h3 class="font-bold text-navy-900 text-lg">Movimientos de stock</h3>
      <p class="text-sm text-slate-500">${p.cod} — ${p.nom} · Stock actual: <b>${p.stock}</b></p></div>
      <button class="btn btn-o btn-sm" onclick="cerrarModal()"><i class="fas fa-times"></i></button>
    </div>
    <table class="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Antes</th><th>Cant.</th><th>Después</th><th>Motivo</th><th>Usuario</th></tr></thead>
    <tbody>${movs.length?movs.map(m=>`<tr><td>${m.fecha}</td><td><span class="badge ${m.tipo==='entrada'?'b-ok':m.tipo==='salida'?'b-e':'b-w'}">${m.tipo}</span></td><td>${m.antes}</td><td>${m.cant||'—'}</td><td class="font-semibold">${m.despues}</td><td>${m.motivo||'—'}</td><td class="text-xs">${m.usuario||'—'}</td></tr>`).join(''):'<tr><td colspan=7 class="text-slate-400 text-sm">Sin movimientos registrados. Use "Ajuste de inventario" al editar.</td></tr>'}</tbody></table>`;
  document.getElementById('modalExtra').classList.remove('hidden');
}
function cerrarModal(){document.getElementById('modalExtra').classList.add('hidden')}
function expProductosCSV(){
  if(!activeCli)return;let csv='Codigo,Barras,Nombre,Categoria,Unidad,Precio,Costo,Stock,Min,IVA,Estado,Ubicacion\n';
  (activeCli.contData.productos||[]).forEach(p=>{csv+=`"${p.cod}","${p.barcode||''}","${p.nom}","${p.categoria||''}","${p.unidad||''}",${p.precio},${p.costo},${p.stock},${p.min||0},${p.iva?'15':'0'},"${p.estado||'ACTIVO'}","${p.ubic||''}"\n`});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='inventario_'+activeCli.ident+'.csv';a.click();toast('CSV exportado');
}
function verFactura(id){
  const v=(activeCli.contData.ventas||[]).find(x=>x.id===id);if(!v)return;
  const lineas=(v.lineas||[]).map(l=>`<tr><td>${l.cod||''} ${l.nom||''}</td><td class="text-right">${l.cant}</td><td class="text-right">${fM(l.precio)}</td><td class="text-right">${l.iva?'15%':'0%'}</td><td class="text-right">${fM(l.tot)}</td></tr>`).join('')||`<tr><td colspan=5>${v.cliente}</td></tr>`;
  document.getElementById('modalExtraBody').innerHTML=`
    <div class="flex justify-between mb-3"><h3 class="font-bold text-lg text-navy-900">Comprobante ${v.num}</h3>
    <div class="flex gap-2"><button class="btn btn-o btn-sm" onclick="window.print()"><i class="fas fa-print"></i></button>
    <button class="btn btn-o btn-sm" onclick="cerrarModal()"><i class="fas fa-times"></i></button></div></div>
    <div class="invoice-sheet">
      <div class="flex justify-between border-b pb-3 mb-3">
        <div><div class="font-bold text-navy-900">${activeCli.nombre}</div><div class="text-xs text-slate-500">${activeCli.ident} · ${activeCli.dir||''}</div></div>
        <div class="text-right text-sm"><div class="font-mono font-bold">${v.num}</div><div>${v.fecha}</div><div>Estab. ${v.estab||'001'}</div></div>
      </div>
      <div class="grid grid-cols-2 gap-2 text-sm mb-3">
        <div><span class="text-slate-500">Cliente:</span> <b>${v.cliente}</b></div>
        <div><span class="text-slate-500">Ident.:</span> ${v.ident||'—'}</div>
        <div><span class="text-slate-500">Dirección:</span> ${v.dir||'—'}</div>
        <div><span class="text-slate-500">Pago:</span> ${v.pago}</div>
      </div>
      <table class="tbl"><thead><tr><th>Detalle</th><th class="text-right">Cant.</th><th class="text-right">P.Unit</th><th class="text-right">IVA</th><th class="text-right">Total</th></tr></thead><tbody>${lineas}</tbody></table>
      <div class="text-right mt-3 space-y-1 text-sm">
        <div>Subtotal 15%: <b>${fM(v.base)}</b></div>
        <div>Subtotal 0%: <b>${fM(v.base0||0)}</b></div>
        <div>IVA 15%: <b>${fM(v.iva)}</b></div>
        <div class="text-base font-bold text-navy-900">TOTAL: ${fM(v.total)}</div>
      </div>
    </div>`;
  document.getElementById('modalExtra').classList.remove('hidden');
}

/* PROVEEDORES */
function svProvCli(){
  const ident=document.getElementById('pvIdent').value.trim(),nombre=document.getElementById('pvNombre').value.trim();
  if(!ident||!nombre){toast('Complete identificación y nombre',true);return}
  const editId=document.getElementById('pvEditId')?.value||'';
  const data={
    tipo:document.getElementById('pvTipo').value,ident,nombre,
    nomComercial:document.getElementById('pvNomComercial')?.value||'',
    tel:document.getElementById('pvTel').value,email:document.getElementById('pvEmail').value,dir:document.getElementById('pvDir').value,
    agenteRetencion:!!document.getElementById('pvAgenteRet')?.checked,
    obligadoContabilidad:!!document.getElementById('pvObligCont')?.checked
  };
  // RUC sociedad (3er dígito 9) → obligado a contabilidad
  const idn=ident.replace(/\D/g,'');
  if(data.tipo==='RUC'&&idn.length===13&&idn[2]==='9')data.obligadoContabilidad=true;
  if(editId){
    const p=(activeCli.contData.proveedores||[]).find(x=>x.id==editId);
    if(p)Object.assign(p,data);
    bit('Editó proveedor',nombre);
    toast('Proveedor actualizado');
  }else{
    activeCli.contData.proveedores.push({id:nId(activeCli.contData.proveedores),...data});
    bit('Proveedor nuevo',nombre);
    toast('Proveedor registrado');
  }
  sv();rProvCli();resetProvForm();
}
function resetProvForm(){
  const h=document.getElementById('pvEditId');if(h)h.value='';
  ['pvIdent','pvNombre','pvNomComercial','pvTel','pvEmail','pvDir'].forEach(i=>{const e=document.getElementById(i);if(e)e.value=''});
  const ar=document.getElementById('pvAgenteRet');if(ar)ar.checked=false;
  const oc=document.getElementById('pvObligCont');if(oc)oc.checked=false;
  const bt=document.getElementById('pvBtnTxt');if(bt)bt.textContent='Guardar Proveedor';
  const bc=document.getElementById('pvBtnCancel');if(bc)bc.classList.add('hidden');
}
function editProv(id){
  const p=(activeCli.contData.proveedores||[]).find(x=>x.id===id);if(!p)return;
  let hid=document.getElementById('pvEditId');
  if(!hid){hid=document.createElement('input');hid.type='hidden';hid.id='pvEditId';document.getElementById('pvIdent')?.parentElement?.parentElement?.appendChild(hid)}
  hid.value=p.id;
  document.getElementById('pvTipo').value=p.tipo||'RUC';
  document.getElementById('pvIdent').value=p.ident||'';
  document.getElementById('pvNombre').value=p.nombre||'';
  if(document.getElementById('pvNomComercial'))document.getElementById('pvNomComercial').value=p.nomComercial||'';
  document.getElementById('pvTel').value=p.tel||'';
  document.getElementById('pvEmail').value=p.email||'';
  document.getElementById('pvDir').value=p.dir||'';
  if(document.getElementById('pvAgenteRet'))document.getElementById('pvAgenteRet').checked=!!p.agenteRetencion;
  if(document.getElementById('pvObligCont'))document.getElementById('pvObligCont').checked=!!p.obligadoContabilidad;
  const bt=document.getElementById('pvBtnTxt');if(bt)bt.textContent='Actualizar Proveedor';
  const bc=document.getElementById('pvBtnCancel');if(bc)bc.classList.remove('hidden');
  toast('Editando: '+p.nombre);
}
function delProv(id){
  if(!confirm('¿Eliminar proveedor?'))return;
  activeCli.contData.proveedores=activeCli.contData.proveedores.filter(x=>x.id!==id);
  sv();rProvCli();toast('Proveedor eliminado');
}
function rProvCli(){
  document.getElementById('provCliTabla').innerHTML=(activeCli.contData.proveedores||[]).map(p=>{
    const badges=(p.agenteRetencion?'<span class="badge b-e">Ag.Ret.</span> ':'')+(p.obligadoContabilidad?'<span class="badge b-w">Oblig.Contab.</span>':'')||'<span class="text-slate-400 text-xs">—</span>';
    const nom=p.nomComercial?`${p.nombre}<br><span class="text-xs text-slate-500">${p.nomComercial}</span>`:p.nombre;
    return `<tr><td class="font-mono text-xs">${p.ident}</td><td>${nom}</td><td>${p.tel||'—'}</td><td>${badges}</td>
    <td class="whitespace-nowrap"><button class="btn btn-o btn-sm" onclick="editProv(${p.id})" title="Editar"><i class="fas fa-pen"></i></button>
    <button class="btn btn-d btn-sm" onclick="delProv(${p.id})"><i class="fas fa-trash"></i></button></td></tr>`;
  }).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin proveedores</td></tr>';
}

/* DIARIO MAYOR PLAN BG ER */
function rDiario(){const desde=document.getElementById('dFDesde')?.value||'',hasta=document.getElementById('dFHasta')?.value||'';let list=[...(activeCli.contData.asientos||[])].reverse();if(desde)list=list.filter(a=>a.fecha>=desde);if(hasta)list=list.filter(a=>a.fecha<=hasta);
  document.getElementById('diarioTabla').innerHTML=list.length?list.map(a=>{const td=a.detalle.reduce((s,l)=>s+(+l.debe||0),0),th=a.detalle.reduce((s,l)=>s+(+l.haber||0),0);const lineas=a.detalle.map(l=>`<div class="text-xs text-slate-500 pl-2">${l.cuenta}: D ${fM(l.debe)} / H ${fM(l.haber)}</div>`).join('');
    return`<tr><td>${a.fecha}</td><td><b>${a.glosa||'—'}</b>${a.ref?' <span class="badge b-i">auto</span>':''}${lineas}</td><td>${fM(td)}</td><td>${fM(th)}</td><td><button class="btn btn-d btn-sm" onclick="delAsiento(${a.id})"><i class="fas fa-trash"></i></button></td></tr>`}).join(''):'<tr><td colspan=5 class="text-slate-400 text-sm">Sin asientos</td></tr>'}
function delAsiento(id){activeCli.contData.asientos=activeCli.contData.asientos.filter(a=>a.id!==id);sv();rDiario();toast('Eliminado')}

function rMayor(){
  if(!activeCli)return;
  try{ensureCatalogoCompleto()}catch(e){}
  const cuenta=(document.getElementById('mayorCuenta')?.value||'').trim();
  let saldo=0;const movs=[];
  (activeCli.contData.asientos||[]).slice().sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))).forEach(a=>{
    (a.detalle||[]).forEach(l=>{
      if(String(l.cuenta||'').trim()===cuenta&&(+l.debe||+l.haber)){
        saldo+=(+l.debe||0)-(+l.haber||0);
        movs.push({fecha:a.fecha,glosa:a.glosa,debe:l.debe,haber:l.haber,saldo});
      }
    });
  });
  const tb=document.getElementById('mayorTabla');
  if(tb)tb.innerHTML=movs.map(m=>`<tr><td>${m.fecha}</td><td>${m.glosa||'—'}</td><td>${fM(m.debe)}</td><td>${fM(m.haber)}</td><td>${fM(m.saldo)}</td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin movimientos en esta cuenta. Elija la cuenta exacta del asiento (ej. Gasto Operativo, Bancos).</td></tr>';
}
function fillMayor(){
  if(!activeCli)return;
  ensureCatalogoCompleto();
  const sel=document.getElementById('mayorCuenta');if(!sel)return;
  // Cuentas del catálogo + cuentas usadas en asientos
  const names=new Map();
  (activeCli.contData.catalogo||[]).forEach(a=>names.set(a.nom,a.cod));
  (activeCli.contData.asientos||[]).forEach(a=>(a.detalle||[]).forEach(l=>{if(l.cuenta&&!names.has(l.cuenta))names.set(l.cuenta,'')}));
  const cur=sel.value;
  sel.innerHTML=[...names.entries()].map(([nom,cod])=>`<option value="${nom}">${cod?cod+' - ':''}${nom}</option>`).join('');
  if(cur)sel.value=cur;
}

function svCuenta(){const cod=document.getElementById('pcCod').value.trim(),nom=document.getElementById('pcNom').value.trim();if(!cod||!nom){toast('Complete',true);return}activeCli.contData.catalogo.push({cod,nom,tipo:document.getElementById('pcTipo').value});sv();rPlan();toast('Cuenta OK');document.getElementById('pcCod').value='';document.getElementById('pcNom').value=''}
function rPlan(){document.getElementById('planTabla').innerHTML=activeCli.contData.catalogo.map((a,i)=>`<tr><td>${a.cod}</td><td>${a.nom}</td><td>${a.tipo}</td><td><button class="btn btn-d btn-sm" onclick="activeCli.contData.catalogo.splice(${i},1);sv();rPlan()"><i class="fas fa-trash"></i></button></td></tr>`).join('')}
function rBG(){const act=activeCli.contData.catalogo.filter(a=>a.tipo==='Activo'),pas=activeCli.contData.catalogo.filter(a=>a.tipo==='Pasivo'),pat=activeCli.contData.catalogo.filter(a=>a.tipo==='Patrimonio');let totA=0,totP=0,totPat=0,rows='<tr><td colspan=2 class="font-bold bg-slate-100">ACTIVOS</td><td></td></tr>';act.forEach(a=>{const v=saldoCta(a.nom);totA+=v;rows+=`<tr><td>${a.cod}</td><td>${a.nom}</td><td class="text-right">${fM(v)}</td></tr>`});rows+=`<tr><td colspan=2 class="font-bold">TOTAL ACTIVOS</td><td class="text-right font-bold">${fM(totA)}</td></tr>`;rows+='<tr><td colspan=2 class="font-bold bg-slate-100">PASIVOS</td><td></td></tr>';pas.forEach(a=>{const v=-saldoCta(a.nom);totP+=v;rows+=`<tr><td>${a.cod}</td><td>${a.nom}</td><td class="text-right">${fM(v)}</td></tr>`});rows+=`<tr><td colspan=2 class="font-bold">TOTAL PASIVOS</td><td class="text-right font-bold">${fM(totP)}</td></tr>`;rows+='<tr><td colspan=2 class="font-bold bg-slate-100">PATRIMONIO</td><td></td></tr>';pat.forEach(a=>{const v=-saldoCta(a.nom);totPat+=v;rows+=`<tr><td>${a.cod}</td><td>${a.nom}</td><td class="text-right">${fM(v)}</td></tr>`});const ing=activeCli.contData.catalogo.filter(a=>a.tipo==='Ingreso').reduce((s,a)=>s+(-saldoCta(a.nom)),0);const gas=activeCli.contData.catalogo.filter(a=>a.tipo==='Gasto').reduce((s,a)=>s+saldoCta(a.nom),0);const util=ing-gas;totPat+=util;rows+=`<tr><td colspan=2>Utilidad del Ejercicio</td><td class="text-right">${fM(util)}</td></tr>`;rows+=`<tr><td colspan=2 class="font-bold">TOTAL PATRIMONIO</td><td class="text-right font-bold">${fM(totPat)}</td></tr>`;document.getElementById('bgTabla').innerHTML=rows;const ok=Math.abs(totA-(totP+totPat))<0.02;document.getElementById('bgCheck').innerHTML=`<span style="color:${ok?'#059669':'#dc2626'}">Activo ${fM(totA)} ${ok?'=':'≠'} Pasivo+Pat. ${fM(totP+totPat)} ${ok?'✓':'⚠'}</span>`}
function rER(){const ing=activeCli.contData.catalogo.filter(a=>a.tipo==='Ingreso'),gas=activeCli.contData.catalogo.filter(a=>a.tipo==='Gasto');let rows='<tr><td colspan=2 class="font-bold bg-slate-100">INGRESOS</td></tr>',totI=0;ing.forEach(a=>{const v=-saldoCta(a.nom);totI+=v;rows+=`<tr><td>${a.cod} ${a.nom}</td><td class="text-right">${fM(v)}</td></tr>`});rows+=`<tr><td class="font-semibold">Total Ingresos</td><td class="text-right font-semibold">${fM(totI)}</td></tr>`;rows+='<tr><td colspan=2 class="font-bold bg-slate-100">COSTOS Y GASTOS</td></tr>';let totG=0;const grupos=['Costo de Ventas','Gasto Operativo','Gasto Administrativo','Gasto de Ventas','Gasto Financiero','Gasto Corriente','Gasto Sueldos','Depreciación','Gastos Generales'];grupos.forEach(g=>{const cta=gas.find(a=>a.nom===g);if(cta){const v=saldoCta(cta.nom);totG+=v;rows+=`<tr><td>${cta.cod} ${cta.nom}</td><td class="text-right">${fM(v)}</td></tr>`}});gas.filter(a=>!grupos.includes(a.nom)).forEach(a=>{const v=saldoCta(a.nom);totG+=v;rows+=`<tr><td>${a.cod} ${a.nom}</td><td class="text-right">${fM(v)}</td></tr>`});rows+=`<tr><td class="font-semibold">Total Gastos</td><td class="text-right font-semibold">${fM(totG)}</td></tr>`;const util=totI-totG;rows+=`<tr class="bg-slate-100"><td class="font-bold">UTILIDAD / (PÉRDIDA)</td><td class="text-right font-bold" style="color:${util>=0?'#059669':'#dc2626'}">${fM(util)}</td></tr>`;document.getElementById('erTabla').innerHTML=rows}

/* ========== CONCILIACIÓN BANCARIA (Altura & Sabor) ========== */
function saldoBancosLibros(){
  let d=0,h=0;
  (activeCli.contData.asientos||[]).forEach(a=>(a.detalle||a.lineas||[]).forEach(l=>{
    const c=(l.cuenta||l.nom||'').toLowerCase();
    if(c.includes('banco')){d+=+l.debe||0;h+=+l.haber||0}
  }));
  return +(d-h).toFixed(2);
}
function addDepTransito(){
  const box=document.getElementById('cnDepsBox');
  const id='dep_'+Date.now();
  box.insertAdjacentHTML('beforeend',`<div class="grid grid-cols-4 gap-2 items-center" data-row="${id}">
    <input type="date" class="inp text-xs" value="${new Date().toISOString().slice(0,10)}">
    <input class="inp text-xs" placeholder="Descripción">
    <input type="number" step="0.01" class="inp text-xs" placeholder="Monto" value="0" oninput="calcConcB()">
    <button type="button" class="btn btn-d btn-sm" onclick="this.parentElement.remove();calcConcB()"><i class="fas fa-times"></i></button>
  </div>`);
}
function addChequePend(){
  const box=document.getElementById('cnCheqBox');
  box.insertAdjacentHTML('beforeend',`<div class="grid grid-cols-4 gap-2 items-center">
    <input type="date" class="inp text-xs" value="${new Date().toISOString().slice(0,10)}">
    <input class="inp text-xs" placeholder="N° cheque">
    <input type="number" step="0.01" class="inp text-xs" placeholder="Monto" value="0" oninput="calcConcB()">
    <button type="button" class="btn btn-d btn-sm" onclick="this.parentElement.remove();calcConcB()"><i class="fas fa-times"></i></button>
  </div>`);
}
function sumRows(boxId){
  let t=0;
  document.querySelectorAll('#'+boxId+' input[type=number]').forEach(inp=>{t+=+inp.value||0});
  return +t.toFixed(2);
}
function calcConcB(){
  if(!activeCli)return;
  const libros=saldoBancosLibros();
  document.getElementById('cnSaldoLibros').value=libros.toFixed(2);
  const banco=+document.getElementById('cnSaldoBanco').value||0;
  const deps=sumRows('cnDepsBox');
  const cheq=sumRows('cnCheqBox');
  const deb=+document.getElementById('cnOtrosDeb').value||0;
  const cred=+document.getElementById('cnOtrosCred').value||0;
  const conciliado=+(banco+deps-cheq-deb+cred).toFixed(2);
  const dif=+(conciliado-libros).toFixed(2);
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=typeof v==='number'?fM(v):v};
  set('cnS1',banco);set('cnS2',deps);set('cnS3',cheq);set('cnS4',deb);set('cnS5',cred);set('cnS6',conciliado);set('cnS7',libros);
  const el=document.getElementById('cnS8');
  if(el){el.textContent=fM(dif);el.style.color=Math.abs(dif)<0.01?'#059669':'#dc2626'}
  document.getElementById('cnRes').innerHTML=Math.abs(dif)<0.01
    ?`<div class="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-sm font-semibold"><i class="fas fa-check-circle"></i> Conciliación cuadrada</div>`
    :`<div class="p-3 bg-amber-50 text-amber-900 rounded-lg text-sm"><i class="fas fa-exclamation-triangle"></i> Diferencia de ${fM(dif)}. Revise depósitos, cheques o asientos pendientes.</div>`;
  return{banco,libros,deps,cheq,deb,cred,conciliado,dif};
}
function rConcB(){
  if(!activeCli)return;
  if(document.getElementById('cnFecha')&&!document.getElementById('cnFecha').value)
    document.getElementById('cnFecha').value=new Date().toISOString().slice(0,10);
  calcConcB();
  const hist=document.getElementById('concBHist');
  if(hist)hist.innerHTML=(activeCli.contData.conciliaciones||[]).filter(c=>c.tipo!=='tributaria').slice().reverse().map(c=>
    `<tr><td>${c.fecha}</td><td class="text-xs">${c.banco||'—'}</td><td class="font-semibold" style="color:${Math.abs(c.dif)<0.01?'#059669':'#dc2626'}">${fM(c.dif)}</td>
    <td><span class="badge ${Math.abs(c.dif)<0.01?'b-ok':'b-w'}">${Math.abs(c.dif)<0.01?'Cuadrada':'Dif.'}</span></td></tr>`
  ).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin conciliaciones</td></tr>';
}
function guardarConcB(){
  toast('La conciliación se registra ahora en Fase 3');if(window.JV_CONC)window.JV_CONC.irFase3();return;
  if(!activeCli)return;
  const r=calcConcB();
  const banco=document.getElementById('cnBanco').value;
  const bancoNom=banco==='OTRO'?(document.getElementById('cnBancoOtro').value||'Otro'):banco;
  const fecha=document.getElementById('cnFecha').value||new Date().toISOString().slice(0,10);
  if(!activeCli.contData.conciliaciones)activeCli.contData.conciliaciones=[];
  activeCli.contData.conciliaciones.push({
    id:nId(activeCli.contData.conciliaciones),tipo:'bancaria',fecha,banco:bancoNom,
    cuenta:document.getElementById('cnCuenta').value,saldoBanco:r.banco,saldoLibros:r.libros,
    deps:r.deps,cheques:r.cheq,otrosDeb:r.deb,otrosCred:r.cred,conciliado:r.conciliado,dif:r.dif,
    usuario:curUser
  });
  // Si hay comisiones o intereses, sugerir asiento
  if(r.deb>0){
    postAsiento(fecha,'Comisión bancaria conciliación '+bancoNom,[
      {cuenta:'Gasto Financiero',debe:r.deb,haber:0},{cuenta:'Bancos',debe:0,haber:r.deb}
    ],'com-banc-'+fecha);
  }
  if(r.cred>0){
    postAsiento(fecha,'Intereses bancarios conciliación '+bancoNom,[
      {cuenta:'Bancos',debe:r.cred,haber:0},{cuenta:'Otros Ingresos',debe:0,haber:r.cred}
    ],'int-banc-'+fecha);
  }
  bit('Conciliación bancaria',bancoNom+' dif '+fM(r.dif));
  sv();rConcB();toast(Math.abs(r.dif)<0.01?'Conciliación guardada · Cuadrada':'Conciliación guardada · Diferencia '+fM(r.dif));
}

/* ========== CONCILIACIÓN TRIBUTARIA (Altura & Sabor) ========== */
function initCtMes(){
  const sel=document.getElementById('ctMes');if(!sel||sel.options.length)return;
  ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].forEach((m,i)=>{
    const o=document.createElement('option');o.value=i+1;o.textContent=m;if(i===new Date().getMonth())o.selected=true;sel.appendChild(o);
  });
}
function rConcT(){
  if(!activeCli)return;
  initCtMes();
  const mes=+document.getElementById('ctMes')?.value||(new Date().getMonth()+1);
  const anio=+document.getElementById('ctAnio')?.value||new Date().getFullYear();
  const pref=anio+'-'+String(mes).padStart(2,'0');
  const ventas=(activeCli.contData.ventas||[]).filter(v=>v.fecha&&v.fecha.startsWith(pref)&&v.estado!=='ANULADA');
  const compras=(activeCli.contData.compras||[]).filter(g=>g.fecha&&g.fecha.startsWith(pref)&&clasifDe(g)==='NEGOCIO');
  const vt=ventas.reduce((s,v)=>s+(+v.base||0)+(+v.base0||0),0),ct=compras.reduce((s,g)=>s+(+g.base||0)+(+g.base0||0),0);
  const util=+(vt-ct).toFixed(2);
  document.getElementById('ctUtil').value=util.toFixed(2);
  // Gastos personales deducibles del período
  let gpDed=0;
  if(typeof sumGastosPersonales==='function'){
    const gp=sumGastosPersonales(pref+'-01',pref+'-31');
    gpDed=gp.totalBase||0;
  }
  document.getElementById('ctGPDed').value=gpDed.toFixed(2);
  // Retenciones
  const rets=(activeCli.contData.retenciones||[]).filter(r=>r.fecha&&r.fecha.startsWith(pref));
  let retRec=0,retEm=0;
  rets.forEach(r=>{
    if((r.tipo||'').includes('recibida'))retRec+=(+r.retIva||0)+(+r.retRenta||0);
    else retEm+=(+r.retIva||0)+(+r.retRenta||0);
  });
  document.getElementById('ctRetRec').value=retRec.toFixed(2);
  let ivaV=ventas.reduce((s,v)=>s+(+v.iva||0),0);
  let ivaC=compras.reduce((s,g)=>s+(+g.iva||0),0);
  // Fallback: si iva no está guardado, calcular desde base
  if(ivaV===0)ivaV=ventas.reduce((s,v)=>s+((+v.base||0)*0.15),0);
  if(ivaC===0)ivaC=compras.reduce((s,g)=>s+((+g.base||0)*0.15),0);
  ivaV=+ivaV.toFixed(2);ivaC=+ivaC.toFixed(2);
  const ivaPagar=Math.max(0,+(ivaV-ivaC).toFixed(2));
  const credIva=Math.max(0,+(ivaC-ivaV).toFixed(2));
  const elP=document.getElementById('ctIvaPagar');if(elP)elP.textContent=fM(ivaPagar);
  const elCr=document.getElementById('ctCredIva');if(elCr)elCr.textContent=fM(credIva);
  // Mostrar desglose si existe contenedor
  const det=document.getElementById('ctIvaDetalle');
  if(det)det.innerHTML=`<span class="text-xs text-slate-500">IVA ventas: <b>${fM(ivaV)}</b> (${ventas.length} fact.) · IVA compras: <b>${fM(ivaC)}</b> (${compras.length} doc.)</span>`;
  document.getElementById('ctRetEm').textContent=fM(retEm);
  const retTabla=document.getElementById('ctRetTabla');
  if(retTabla)retTabla.innerHTML=rets.map(r=>
    `<tr><td class="text-xs">${(r.tipo||'').includes('recibida')?'Recibida':'Emitida'}</td><td>${fM(r.base)}</td><td>${fM((+r.retIva||0)+(+r.retRenta||0))}</td></tr>`
  ).join('')||'<tr><td colspan=3 class="text-slate-400 text-xs">Sin retenciones</td></tr>';
  calcConcT();
  toast('Conciliación tributaria actualizada');
}
function calcConcT(){
  const util=+document.getElementById('ctUtil').value||0;
  const noDed=+document.getElementById('ctNoDed').value||0;
  const gpNo=+document.getElementById('ctGPNo')?.value||0;
  const exentos=+document.getElementById('ctExentos').value||0;
  const gpDed=+document.getElementById('ctGPDed')?.value||0;
  const retRec=+document.getElementById('ctRetRec')?.value||0;
  const base=+(util+noDed+gpNo-exentos-gpDed).toFixed(2);
  document.getElementById('ctBaseRenta').textContent=fM(Math.max(0,base));
  document.getElementById('ctRes').innerHTML=`
    <table class="tbl">
      <tr><td>Utilidad / (pérdida) contable</td><td class="text-right">${fM(util)}</td></tr>
      <tr><td>(+) Gastos no deducibles</td><td class="text-right">${fM(noDed)}</td></tr>
      <tr><td>(+) Gastos personales no admitidos</td><td class="text-right">${fM(gpNo)}</td></tr>
      <tr><td>(−) Ingresos exentos</td><td class="text-right">${fM(exentos)}</td></tr>
      <tr><td>(−) Gastos personales deducibles SRI</td><td class="text-right">${fM(gpDed)}</td></tr>
      <tr class="bg-slate-100 font-bold"><td>Base imponible (renta)</td><td class="text-right">${fM(Math.max(0,base))}</td></tr>
      <tr><td>Retenciones que le practicaron (a favor)</td><td class="text-right">${fM(retRec)}</td></tr>
    </table>
    <p class="text-xs text-slate-400 mt-2">Aplique la tabla progresiva del SRI sobre la base imponible al declarar el F102/F101.</p>`;
  return{util,base,retRec};
}
function initCzMes(){
  const sel=document.getElementById('czMes');
  if(sel&&!sel.options.length){
    ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].forEach((m,i)=>{
      const o=document.createElement('option');o.value=String(i+1);o.textContent=m;
      if(i===new Date().getMonth())o.selected=true;
      sel.appendChild(o);
    });
  }
  // Recalcular al cambiar mes/año
  const anio=document.getElementById('czAnio');
  if(sel&&!sel.dataset.bound){
    sel.dataset.bound='1';
    sel.addEventListener('change',()=>verificarPreCierre());
  }
  if(anio&&!anio.dataset.bound){
    anio.dataset.bound='1';
    anio.addEventListener('change',()=>verificarPreCierre());
    anio.addEventListener('input',()=>verificarPreCierre());
  }
}
/** Normaliza cualquier fecha a YYYY-MM-DD */
function fechaISO(f){
  if(!f)return '';
  const s=String(f).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
  // DD/MM/YYYY o DD-MM-YYYY
  const m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  // timestamp
  const d=new Date(s);
  if(!isNaN(d))return d.toISOString().slice(0,10);
  return s.slice(0,10);
}
function enMesCierre(fecha, pref){
  const iso=fechaISO(fecha);
  return iso && iso.startsWith(pref);
}
function datosCierreMes(){
  if(!activeCli)return{mes:0,anio:0,mesNom:'',pref:'',ventas:0,compras:0,util:0,ivaNeto:0,nV:0,nC:0,ya:false,listaV:[],listaC:[]};
  initCzMes();
  const mes=+document.getElementById('czMes')?.value||(new Date().getMonth()+1);
  const anio=+document.getElementById('czAnio')?.value||new Date().getFullYear();
  const pref=anio+'-'+String(mes).padStart(2,'0');
  const sel=document.getElementById('czMes');
  const mesNom=sel?.options?.[sel.selectedIndex]?.text||String(mes);
  // Ventas del mes (no anuladas)
  const listaV=(activeCli.contData.ventas||[]).filter(v=>enMesCierre(v.fecha,pref)&&v.estado!=='ANULADA');
  // Compras: todas del mes excepto gasto personal explícito (negocio + revisar + sin clasificar)
  const listaC=(activeCli.contData.compras||[]).filter(g=>{
    if(!enMesCierre(g.fecha,pref))return false;
    const cl=clasifDe(g);
    return cl!=='PERSONAL';
  });
  const listaCPers=(activeCli.contData.compras||[]).filter(g=>enMesCierre(g.fecha,pref)&&clasifDe(g)==='PERSONAL');
  const sumBase=arr=>arr.reduce((s,x)=>s+(+x.base||0)+(+x.base0||0),0);
  const sumIva=arr=>arr.reduce((s,x)=>s+(+x.iva||0),0);
  const sumTot=arr=>arr.reduce((s,x)=>s+(+x.total||((+x.base||0)+(+x.base0||0)+(+x.iva||0))),0);
  const vt=sumBase(listaV), ct=sumBase(listaC);
  const ivaV=sumIva(listaV), ivaC=sumIva(listaC);
  const util=+(vt-ct).toFixed(2);
  const ya=(activeCli.contData.cierres||[]).some(z=>String(z.mes)===String(mesNom)&&+z.anio===anio);
  // Diagnóstico: total compras del mes sin filtro
  const todasC=(activeCli.contData.compras||[]).filter(g=>enMesCierre(g.fecha,pref));
  return{
    mes,anio,mesNom,pref,
    ventas:vt,compras:ct,util,
    ivaNeto:+(ivaV-ivaC).toFixed(2),
    ivaV,ivaC,
    totV:sumTot(listaV),totC:sumTot(listaC),
    nV:listaV.length,nC:listaC.length,
    nCPers:listaCPers.length,nCAll:todasC.length,
    ya,listaV,listaC,listaCPers
  };
}
function verificarPreCierre(){
  if(!activeCli)return;
  const d=datosCierreMes();
  window._cz=d;
  const checks=[];
  checks.push({ok:!d.ya,txt:d.ya?'El mes ya está cerrado':'Mes disponible para cierre'});
  checks.push({ok:d.nV+d.nC>0,txt:(d.nV+d.nC>0)?`Hay ${d.nV} venta(s) y ${d.nC} compra(s) de negocio en ${d.mesNom} ${d.anio}`:`Sin movimientos de negocio en ${d.mesNom} ${d.anio}`});
  if(d.nCPers>0)checks.push({ok:true,txt:`${d.nCPers} compra(s) personales excluidas del cierre contable`});
  if(d.nCAll===0&&(activeCli.contData.compras||[]).length>0){
    checks.push({ok:false,txt:`Hay ${(activeCli.contData.compras||[]).length} compra(s) en el sistema pero ninguna con fecha en ${d.pref}. Revise el formato de fecha (AAAA-MM-DD).`});
  }
  const asientosMes=(activeCli.contData.asientos||[]).filter(a=>enMesCierre(a.fecha,d.pref)).length;
  checks.push({ok:asientosMes>0,txt:asientosMes?`${asientosMes} asientos en el período`:'Sin asientos contables del mes (use Sincronizar contabilidad en Diario)'});
  const firmOk=!(activeCli.contData.requiereFirma)||(activeCli.contData.firmaP12&&activeCli.contData.firmaP12.data);
  checks.push({ok:true,txt:firmOk?'Firma electrónica revisada (informativo)':'Sin firma P12 (informativo)'});
  const allOk=checks.every(c=>c.ok)&&!d.ya;
  document.getElementById('czChecklist').innerHTML=checks.map(c=>
    `<div class="flex items-center gap-2 ${c.ok?'text-emerald-700':'text-red-600'}"><i class="fas ${c.ok?'fa-check-circle':'fa-times-circle'}"></i> ${c.txt}</div>`
  ).join('');
  document.getElementById('czV').textContent=fM(d.ventas);
  document.getElementById('czC').textContent=fM(d.compras);
  document.getElementById('czU').textContent=fM(d.util);
  document.getElementById('czIva').textContent=fM(d.ivaNeto);
  document.getElementById('czEstado').textContent=d.ya?'CERRADO':(allOk?'Listo para cerrar':'Revisar checklist');
  document.getElementById('czResumen').innerHTML=`
    <table class="tbl">
    <tr><td>Período</td><td class="text-right font-semibold">${d.mesNom} ${d.anio} <span class="text-slate-400 text-xs">(${d.pref})</span></td></tr>
    <tr><td>Ventas (${d.nV} docs) · base imponible</td><td class="text-right">${fM(d.ventas)}</td></tr>
    <tr><td>Ventas · total con IVA</td><td class="text-right">${fM(d.totV)}</td></tr>
    <tr><td>Compras negocio (${d.nC} docs) · base</td><td class="text-right">${fM(d.compras)}</td></tr>
    <tr><td>Compras · total con IVA</td><td class="text-right">${fM(d.totC)}</td></tr>
    <tr><td>IVA ventas − IVA compras</td><td class="text-right">${fM(d.ivaV)} − ${fM(d.ivaC)} = <b>${fM(d.ivaNeto)}</b></td></tr>
    <tr><td>Utilidad / (pérdida) del mes</td><td class="text-right font-bold">${fM(d.util)}</td></tr>
    ${d.nCPers?`<tr><td class="text-slate-500">Compras personales (excluidas)</td><td class="text-right text-slate-500">${d.nCPers}</td></tr>`:''}
    </table>
    <div class="mt-2 max-h-32 overflow-y-auto text-[10px] text-slate-600">
      ${(d.listaV||[]).map(v=>'V '+fechaISO(v.fecha)+' · '+(v.num||'')+' · '+fM(v.total)).join('<br>')||''}
      ${(d.listaC||[]).map(g=>'C '+fechaISO(g.fecha)+' · '+(g.num||g.prov||'')+' · '+fM(g.total)).join('<br>')||''}
    </div>`;
  document.getElementById('czBtn').classList.toggle('hidden',!allOk);
  window._cz=d;
  toast(allOk?'Pre-cierre OK · Puede ejecutar el cierre':'Revise el checklist');
  rCierres();
}
function calcCierre(){verificarPreCierre()}
function cerrarMes(){
  const d=window._cz;if(!d||!confirm('¿Ejecutar cierre de '+d.mesNom+' '+d.anio+'? Esta acción es irreversible.'))return;
  if(d.ya){toast('Ya cerrado',true);return}
  // Asiento de cierre de resultados → utilidad del ejercicio
  if(d.util!==0){
    if(d.util>0){
      postAsiento(d.pref+'-28','Cierre mensual '+d.mesNom+' '+d.anio+' — utilidad',[
        {cuenta:'Ventas',debe:d.ventas,haber:0},
        {cuenta:'Costo de Ventas',debe:0,haber:Math.min(d.compras,d.ventas)},
        {cuenta:'Utilidad del Ejercicio',debe:0,haber:d.util}
      ],'cierre-'+d.pref);
    }else{
      postAsiento(d.pref+'-28','Cierre mensual '+d.mesNom+' '+d.anio+' — pérdida',[
        {cuenta:'Utilidad del Ejercicio',debe:Math.abs(d.util),haber:0},
        {cuenta:'Ventas',debe:d.ventas,haber:0},
        {cuenta:'Costo de Ventas',debe:0,haber:d.compras}
      ],'cierre-'+d.pref);
    }
  }
  activeCli.contData.cierres.push({
    mes:d.mesNom,anio:d.anio,fecha:new Date().toISOString().slice(0,10),
    ventas:d.ventas,compras:d.compras,utilidad:d.util,ivaNeto:d.ivaNeto,cerradoPor:curUser
  });
  bit('Cierre mensual',d.mesNom+' '+d.anio);sv();rCierres();
  document.getElementById('czBtn').classList.add('hidden');
  document.getElementById('czEstado').textContent='CERRADO';
  toast('Cierre mensual ejecutado · Asiento de resultados generado');
}
function rCierres(){
  if(!activeCli)return;
  const tb=document.getElementById('cierresTabla');if(!tb)return;
  tb.innerHTML=(activeCli.contData.cierres||[]).slice().reverse().map(z=>
    `<tr><td>${z.mes} ${z.anio}</td><td>${fM(z.ventas)}</td><td>${fM(z.compras)}</td><td class="font-semibold">${fM(z.utilidad)}</td><td>${z.cerradoPor}</td><td>${z.fecha}</td></tr>`
  ).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin cierres</td></tr>';
}
function enRango(fecha,desde,hasta){
  if(!fecha)return false;
  const f=String(fecha).slice(0,10);
  if(desde&&f<String(desde).slice(0,10))return false;
  if(hasta&&f>String(hasta).slice(0,10))return false;
  return true;
}
function initIvaMes(){
  const meses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const sel=document.getElementById('ivaMes');
  if(sel&&!sel.options.length){
    sel.innerHTML=meses.map((m,i)=>`<option value="${m}" ${i===new Date().getMonth()?'selected':''}>${m}</option>`).join('');
  } else if(sel&&sel.options.length&&!sel.value){
    sel.selectedIndex=new Date().getMonth();
  }
  const anio=document.getElementById('ivaAnio');
  if(anio&&!anio.value)anio.value=String(new Date().getFullYear());
}
function cargarIva(){
  if(!activeCli)return;
  initIvaMes();
  const mes=document.getElementById('ivaMes').value;
  const anio=document.getElementById('ivaAnio').value||'2026';
  const desde=document.getElementById('ivaDesde')?.value||'';
  const hasta=document.getElementById('ivaHasta')?.value||'';
  const mi=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].indexOf(mes)+1;
  const pref=anio+'-'+String(mi).padStart(2,'0');
  let b15=0,b0=0,c15=0,c0=0,nV=0,nC=0;
  let ivaVStored=0,ivaCStored=0;
  (activeCli.contData.ventas||[]).forEach(v=>{
    if(!v.fecha||v.estado==='ANULADA')return;
    let ok=false;
    if(desde||hasta) ok=enRango(v.fecha,desde,hasta);
    else ok=String(v.fecha).startsWith(pref);
    if(ok){
      b15+=+(v.base!=null?v.base:(v.subtotal||0))||0;
      b0+=+(v.base0||0)||0;
      ivaVStored+=+(v.iva||0)||0;
      nV++;
    }
  });
  (activeCli.contData.compras||[]).forEach(g=>{
    if(!g.fecha||clasifDe(g)!=='NEGOCIO')return;
    let ok=false;
    if(desde||hasta) ok=enRango(g.fecha,desde,hasta);
    else ok=String(g.fecha).startsWith(pref);
    if(ok){
      c15+=+(g.base!=null?g.base:(g.subtotal||0))||0;
      c0+=+(g.base0||0)||0;
      ivaCStored+=+(g.iva||0)||0;
      nC++;
    }
  });
  // Si base viene en 0 pero hay total/iva, reconstruir base
  if(b15===0&&ivaVStored>0)b15=+(ivaVStored/0.15).toFixed(2);
  if(c15===0&&ivaCStored>0)c15=+(ivaCStored/0.15).toFixed(2);
  const elV=document.getElementById('ivaVentas');if(elV)elV.value=b15.toFixed(2);
  const elC=document.getElementById('ivaCompras');if(elC)elC.value=c15.toFixed(2);
  const el0=document.getElementById('ivaVentas0');if(el0)el0.value=b0.toFixed(2);
  calcIva();
  toast('IVA actualizado · '+nV+' ventas · '+nC+' compras · Período '+pref);
}
function calcIva(){
  const v=+document.getElementById('ivaVentas').value||0,c=+document.getElementById('ivaCompras').value||0,v0=+document.getElementById('ivaVentas0').value||0;
  const ivaV=+(v*0.15).toFixed(2),ivaC=+(c*0.15).toFixed(2),pagar=+(ivaV-ivaC).toFixed(2);
  document.getElementById('ivaRes').innerHTML=`
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
      <div class="card-s"><div class="num text-base">${fM(ivaV)}</div><div class="lbl">IVA generado</div></div>
      <div class="card-s"><div class="num text-base">${fM(ivaC)}</div><div class="lbl">Crédito tributario</div></div>
      <div class="card-s" style="border-top-color:${pagar>=0?'#dc2626':'#059669'}"><div class="num text-base">${fM(Math.abs(pagar))}</div><div class="lbl">${pagar>=0?'IVA a pagar':'Crédito a favor'}</div></div>
      <div class="card-s"><div class="num text-base">${fM(v0)}</div><div class="lbl">Ventas 0%</div></div>
    </div>
    <table class="tbl"><tr><td>Base ventas 15%</td><td class="text-right">${fM(v)}</td></tr>
    <tr><td>Ventas 0% / exentas</td><td class="text-right">${fM(v0)}</td></tr>
    <tr><td>IVA generado (15%)</td><td class="text-right">${fM(ivaV)}</td></tr>
    <tr><td>Base compras 15%</td><td class="text-right">${fM(c)}</td></tr>
    <tr><td>Crédito tributario (15%)</td><td class="text-right">${fM(ivaC)}</td></tr>
    <tr class="bg-slate-100"><td class="font-bold">${pagar>=0?'IVA A PAGAR':'CRÉDITO A FAVOR'}</td>
    <td class="text-right font-bold" style="color:${pagar>=0?'#dc2626':'#059669'}">${fM(Math.abs(pagar))}</td></tr></table>
    <p class="text-xs text-slate-400 mt-2">Fuente: ventas y compras del cliente · Datos persistidos en el navegador</p>`;
}
function ensureRet(){
  if(!activeCli)return false;
  try{if(typeof ensure==='function')ensure(activeCli)}catch(e){}
  if(!activeCli.contData)activeCli.contData={};
  if(!Array.isArray(activeCli.contData.retenciones))activeCli.contData.retenciones=[];
  return true;
}
function calcRetVals(){
  const base=+document.getElementById('rtBase')?.value||0;
  const imp=document.getElementById('rtImpuesto')?.value||'AMBOS';
  let pIva=+document.getElementById('rtPorcIva')?.value||0;
  let pRenta=+document.getElementById('rtPorcRenta')?.value||0;
  let pIsd=+document.getElementById('rtPorcIsd')?.value||0;
  if(imp==='IVA'){pRenta=0;pIsd=0}
  if(imp==='RENTA'){pIva=0;pIsd=0}
  if(imp==='ISD'){pIva=0;pRenta=pIsd}
  if(imp==='AMBOS'){pIsd=0}
  const retIva=+(base*pIva/100).toFixed(2);
  const retRenta=+(base*(imp==='ISD'?pIsd:pRenta)/100).toFixed(2);
  const elI=document.getElementById('rtValIva');if(elI)elI.value=retIva.toFixed(2);
  const elR=document.getElementById('rtValRenta');if(elR)elR.value=retRenta.toFixed(2);
  return{retIva,retRenta,pIva,pRenta:imp==='ISD'?pIsd:pRenta};
}
function syncRetPorc(){
  const imp=document.getElementById('rtImpuesto')?.value||'AMBOS';
  const bi=document.getElementById('rtBoxIva'),br=document.getElementById('rtBoxRenta'),bs=document.getElementById('rtBoxIsd');
  if(bi)bi.classList.toggle('hidden',imp==='RENTA'||imp==='ISD');
  if(br)br.classList.toggle('hidden',imp==='IVA'||imp==='ISD');
  if(bs)bs.classList.toggle('hidden',imp!=='ISD');
  calcRetVals();
}
function svRet(){
  if(!ensureRet()){toast('Seleccione un cliente primero',true);return}
  const fecha=document.getElementById('rtFecha').value||new Date().toISOString().slice(0,10);
  const base=+document.getElementById('rtBase').value||0;
  const contraparte=(document.getElementById('rtContraparte').value||'').trim();
  if(base<=0){toast('Indique la base imponible',true);return}
  if(!contraparte){toast('Indique la contraparte',true);return}
  const calc=calcRetVals();
  const tipo=document.getElementById('rtTipo').value;
  const impuesto=document.getElementById('rtImpuesto')?.value||'AMBOS';
  const num=(document.getElementById('rtNum')?.value||'').trim();
  const clave=(document.getElementById('rtClave')?.value||'').trim();
  // duplicado por clave
  if(clave&&activeCli.contData.retenciones.some(r=>r.claveAcceso===clave)){
    toast('Ya existe una retención con esa clave de acceso',true);return;
  }
  const rec={
    id:typeof nId==='function'?nId(activeCli.contData.retenciones):Date.now(),
    fecha,tipo,contraparte,
    ident:document.getElementById('rtIdent')?.value||'',
    num,claveAcceso:clave,nroAuth:clave,
    docSustento:document.getElementById('rtDocSustento')?.value||'',
    impuesto,base,
    porcIva:calc.pIva,porcRenta:calc.pRenta,
    retIva:calc.retIva,retRenta:calc.retRenta,
    totalRet:+(calc.retIva+calc.retRenta).toFixed(2),
    origen:'MANUAL'
  };
  activeCli.contData.retenciones.push(rec);
  // Asiento simplificado
  try{
    if(typeof postAsiento==='function'&&rec.totalRet>0){
      const recibida=/recibida/i.test(tipo);
      if(recibida){
        postAsiento(fecha,'Retención recibida '+(num||contraparte),[
          {cuenta:'Retenciones de IVA por recuperar',debe:calc.retIva,haber:0},
          {cuenta:'Retenciones de renta por recuperar',debe:calc.retRenta,haber:0},
          {cuenta:'Cuentas por cobrar',debe:0,haber:rec.totalRet}
        ].filter(l=>l.debe||l.haber),'ret-'+rec.id);
      }else{
        postAsiento(fecha,'Retención emitida '+(num||contraparte),[
          {cuenta:'Cuentas por pagar',debe:rec.totalRet,haber:0},
          {cuenta:'Retenciones de IVA por pagar',debe:0,haber:calc.retIva},
          {cuenta:'Retenciones de renta por pagar',debe:0,haber:calc.retRenta}
        ].filter(l=>l.debe||l.haber),'ret-'+rec.id);
      }
    }
  }catch(e){console.warn(e)}
  bit('Retención',contraparte+' · '+fM(rec.totalRet));
  sv();rRet();
  toast('Retención registrada');
  document.getElementById('rtContraparte').value='';
  document.getElementById('rtBase').value=0;
  if(document.getElementById('rtNum'))document.getElementById('rtNum').value='';
  if(document.getElementById('rtClave'))document.getElementById('rtClave').value='';
  calcRetVals();
}
function rRet(){
  if(!ensureRet())return;
  const desde=document.getElementById('retDesde')?.value||'';
  const hasta=document.getElementById('retHasta')?.value||'';
  let list=(activeCli.contData.retenciones||[]).slice().reverse();
  if(desde||hasta)list=list.filter(r=>typeof enRango==='function'?enRango(r.fecha,desde,hasta):( (!desde||r.fecha>=desde)&&(!hasta||r.fecha<=hasta) ));
  const tot=list.reduce((s,r)=>s+(+r.totalRet||(+r.retIva||0)+(+r.retRenta||0)),0);
  const rc=document.getElementById('retCount');
  if(rc)rc.textContent=list.length+' · Total retenido '+fM(tot);
  document.getElementById('retTabla').innerHTML=list.map(r=>{
    const tip=/recibida/i.test(r.tipo||'')?'Recibida':'Emitida';
    return `<tr>
      <td class="text-xs whitespace-nowrap">${r.fecha||'—'}</td>
      <td class="text-xs">${tip}${r.origen==='IMPORT'||r.origen==='XML'?' <span class="badge b-i">Imp</span>':''}</td>
      <td class="text-xs font-mono">${r.num||'—'}</td>
      <td class="text-xs">${r.contraparte||'—'}${r.ident?'<div class="text-[10px] text-slate-400 font-mono">'+r.ident+'</div>':''}</td>
      <td class="text-xs">${r.impuesto||'—'}</td>
      <td class="text-right text-xs">${fM(r.base||0)}</td>
      <td class="text-right text-xs">${fM(r.retIva||0)}</td>
      <td class="text-right text-xs">${fM(r.retRenta||0)}</td>
      <td class="whitespace-nowrap">
        <button class="btn btn-o btn-sm" onclick="previewRetencion(${r.id})"><i class="fas fa-eye"></i></button>
        <button class="btn btn-d btn-sm" onclick="if(confirm('¿Eliminar?'))delRetencion(${r.id})"><i class="fas fa-trash"></i></button>
      </td></tr>`;
  }).join('')||'<tr><td colspan="9" class="text-slate-400 text-sm">Sin retenciones. Registre manualmente o importe XML/TXT del SRI.</td></tr>';
}
function delRetencion(id){
  if(!ensureRet())return;
  const r=activeCli.contData.retenciones.find(x=>x.id==id);
  if(r&&r.asientoId)activeCli.contData.asientos=(activeCli.contData.asientos||[]).filter(a=>a.id!==r.asientoId);
  // también por ref ret-
  activeCli.contData.asientos=(activeCli.contData.asientos||[]).filter(a=>a.ref!=='ret-'+id&&a.origen!=='ret-'+id);
  activeCli.contData.retenciones=activeCli.contData.retenciones.filter(x=>x.id!=id);
  bit('Eliminó retención',String(id));sv();rRet();toast('Retención eliminada');
}
function rBanc(){
  const desde=document.getElementById('bancDesde')?.value||'';
  const hasta=document.getElementById('bancHasta')?.value||'';
  const fv=(activeCli.contData.ventas||[]).filter(v=>v.total>500&&enRango(v.fecha,desde||'1900-01-01',hasta||'2999-12-31'));
  const fc=(activeCli.contData.compras||[]).filter(g=>g.total>500&&enRango(g.fecha,desde||'1900-01-01',hasta||'2999-12-31'));
  document.getElementById('bancV').innerHTML=fv.map(v=>`<tr><td>${v.fecha}</td><td>${fM(v.total)}</td><td>${v.pago}</td><td>${v.pago==='Efectivo'?'<span class="badge b-e">Revisar</span>':'<span class="badge b-ok">OK</span>'}</td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Ninguna</td></tr>';
  document.getElementById('bancC').innerHTML=fc.map(g=>`<tr><td>${g.fecha}</td><td>${fM(g.total)}</td><td>${g.pago}</td><td>${g.pago==='Efectivo'?'<span class="badge b-e">Revisar</span>':'<span class="badge b-ok">OK</span>'}</td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Ninguna</td></tr>';
  toast('Bancarización actualizada');
}

/* ========== FORMULARIOS SRI SEGÚN RÉGIMEN ========== */
function isRimpe(reg){return /RIMPE/i.test(reg||'')}
function formsPorRegimen(reg){
  if(isRimpe(reg)){
    return [
      {id:'F102_RIMPE',cod:'102',nom:'Formulario 102 — Impuesto a la Renta (RIMPE)'},
      {id:'GASTOS_PERSONALES',cod:'GP',nom:'Gastos Personales (deducibles renta)'},
      {id:'F104_SIM',cod:'104',nom:'Formulario 104 — IVA (si aplica)'},
      {id:'RESUMEN',cod:'—',nom:'Resumen tributario del período'}
    ];
  }
  const isPN=/Persona Natural/i.test(reg||'');
  const base=[
    {id:'F104',cod:'104',nom:'Formulario 104 — Declaración de IVA (mensual/semestral)'},
    {id:'F103',cod:'103',nom:'Formulario 103 — Retenciones en la fuente (casilleros 302/303 y demás según tipo)'},
    {id:'F102',cod:'102',nom:'Formulario 102 — Impuesto a la Renta personas naturales'},
    {id:'GASTOS_PERSONALES',cod:'GP',nom:'Gastos Personales (vivienda, salud, educación…)'},
    {id:'F101',cod:'101',nom:'Formulario 101 — Impuesto a la Renta sociedades'},
    {id:'ISD',cod:'ISD',nom:'ISD — Impuesto a la Salida de Divisas'},
    {id:'IMPORT',cod:'—',nom:'Declaración de importaciones (resumen)'},
    {id:'PAGOS',cod:'—',nom:'Pagos y anticipos SRI'},
    {id:'RESUMEN',cod:'—',nom:'Resumen tributario del período'}
  ];
  // Persona Natural: GP y F102 primero
  if(isPN){
    return [
      {id:'F102',cod:'102',nom:'Formulario 102 — Impuesto a la Renta personas naturales'},
      {id:'GASTOS_PERSONALES',cod:'GP',nom:'Gastos Personales (vivienda, salud, educación…)'},
      {id:'F104',cod:'104',nom:'Formulario 104 — Declaración de IVA'},
      {id:'F103',cod:'103',nom:'Formulario 103 — Retenciones en la fuente (casilleros 302/303 y demás según tipo)'},
      {id:'RESUMEN',cod:'—',nom:'Resumen tributario del período'}
    ];
  }
  return base;
}
function sumPeriodo(desde,hasta){
  const d=activeCli.contData;
  // Si no hay rango, usar mes actual completo
  if(!desde&&!hasta){
    const now=new Date();
    desde=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);
    hasta=now.toISOString().slice(0,10);
  }
  const en=f=>enRango(f,desde||'1900-01-01',hasta||'2999-12-31');
  let vBase=0,vBase0=0,vIva=0,vTot=0,cBase=0,cBase0=0,cIva=0,cTot=0,retIva=0,retRenta=0,retIvaRec=0,retRentaRec=0;
  (d.ventas||[]).forEach(v=>{
    if(!en(v.fecha)||v.estado==='ANULADA')return;
    const b=+v.base||0,b0=+v.base0||0;
    let iv=+v.iva||0;if(!iv&&b)iv=+(b*0.15).toFixed(2);
    vBase+=b;vBase0+=b0;vIva+=iv;vTot+=+v.total||(b+b0+iv);
  });
  (d.compras||[]).forEach(g=>{
    if(!en(g.fecha)||clasifDe(g)!=='NEGOCIO')return;
    const b=+g.base||0,b0=+g.base0||0;
    let iv=+g.iva||0;if(!iv&&b)iv=+(b*0.15).toFixed(2);
    cBase+=b;cBase0+=b0;cIva+=iv;cTot+=+g.total||(b+b0+iv);
  });
  (d.retenciones||[]).forEach(r=>{
    if(!en(r.fecha))return;
    if((r.tipo||'').includes('recibida')){retIvaRec+=+r.retIva||0;retRentaRec+=+r.retRenta||0}
    else{retIva+=+r.retIva||0;retRenta+=+r.retRenta||0}
  });
  return{vBase,vBase0,vIva,vTot,cBase,cBase0,cIva,cTot,retIva,retRenta,retIvaRec,retRentaRec,
    ivaPagar:+(vIva-cIva).toFixed(2),nVentas:(d.ventas||[]).filter(v=>en(v.fecha)).length,
    nCompras:(d.compras||[]).filter(g=>en(g.fecha)).length};
}
function initFormSRI(){
  if(!activeCli)return;
  const reg=activeCli.regimen||'Régimen General';
  document.getElementById('sriRegimenBadge').innerHTML=`
    <span class="badge ${isRimpe(reg)?'b-w':'b-i'} text-sm px-3 py-1">${reg}</span>
    <span class="text-xs text-slate-500 ml-2">${activeCli.nombre} · ${activeCli.ident}</span>
    <span class="text-xs text-emerald-600 ml-2"><i class="fas fa-database"></i> Datos guardados localmente</span>`;
  const forms=formsPorRegimen(reg);
  /* FGP siempre disponible (persona natural, RIMPE o cualquier cliente con compras de Gasto personal) */
  if(!forms.some(f=>f.id==='GASTOS_PERSONALES'))forms.splice(Math.min(1,forms.length),0,{id:'GASTOS_PERSONALES',cod:'GP',nom:'Gastos Personales (vivienda, salud, educación…)'});
  const sel=document.getElementById('sriFormSel');
  sel.innerHTML=forms.map(f=>`<option value="${f.id}">${f.cod!=='—'?'F'+f.cod+' · ':''}${f.nom}</option>`).join('');
  // default dates: mes actual
  const hoy=new Date();
  const d1=new Date(hoy.getFullYear(),hoy.getMonth(),1).toISOString().slice(0,10);
  const d2=hoy.toISOString().slice(0,10);
  if(document.getElementById('sriDesde')&&!document.getElementById('sriDesde').value)document.getElementById('sriDesde').value=d1;
  if(document.getElementById('sriHasta')&&!document.getElementById('sriHasta').value)document.getElementById('sriHasta').value=d2;
  renderFormSRI();
}
function actualizarConsultaSRI(){renderFormSRI();toast('Consulta SRI actualizada con transacciones en tiempo real')}
function renderFormSRI(){
  if(!activeCli)return;
  const formId=document.getElementById('sriFormSel').value;
  const desde=document.getElementById('sriDesde').value;
  const hasta=document.getElementById('sriHasta').value;
  const s=sumPeriodo(desde,hasta);
  const reg=activeCli.regimen||'';
  let html=`<div class="flex flex-wrap justify-between items-center mb-4 gap-2">
    <div><h3 class="font-bold text-navy-900" id="sriFormTitle"></h3>
    <p class="text-xs text-slate-500">Período: ${desde||'…'} → ${hasta||'…'} · Ventas: ${s.nVentas} · Compras: ${s.nCompras}</p></div>
    <button class="btn btn-n btn-sm" onclick="actualizarConsultaSRI()"><i class="fas fa-sync"></i> Actualizar</button>
  </div>`;

  if(formId==='F104'||formId==='F104_SIM'){
    document.getElementById('sriFormTitle')&&null;
    html+=`<h3 class="font-bold text-navy-900 mb-3">Formulario 104 — Declaración de IVA</h3>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <div class="card-s"><div class="num text-base">${fM(s.vBase)}</div><div class="lbl">Ventas gravadas 15%</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.vIva)}</div><div class="lbl">IVA ventas</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.cBase)}</div><div class="lbl">Compras gravadas</div></div>
      <div class="card-s" style="border-top-color:${s.ivaPagar>=0?'#dc2626':'#059669'}"><div class="num text-base">${fM(Math.abs(s.ivaPagar))}</div><div class="lbl">${s.ivaPagar>=0?'IVA a pagar':'Crédito a favor'}</div></div>
    </div>
    <table class="tbl">
      <thead><tr><th>Casillero</th><th>Concepto</th><th class="text-right">Valor</th></tr></thead>
      <tbody>
      <tr><td class="font-mono text-xs">401</td><td>Ventas gravadas tarifa 15% (base imponible)</td><td class="text-right">${fM(s.vBase)}</td></tr>
      <tr><td class="font-mono text-xs">403</td><td>Ventas gravadas tarifa 0%</td><td class="text-right">${fM(s.vBase0)}</td></tr>
      <tr><td class="font-mono text-xs">411</td><td>IVA generado en ventas (15%)</td><td class="text-right">${fM(s.vIva)}</td></tr>
      <tr><td class="font-mono text-xs">500</td><td>Adquisiciones / compras gravadas 15% (base)</td><td class="text-right">${fM(s.cBase)}</td></tr>
      <tr><td class="font-mono text-xs">501</td><td>Adquisiciones tarifa 0%</td><td class="text-right">${fM(s.cBase0)}</td></tr>
      <tr><td class="font-mono text-xs">510</td><td>IVA crédito tributario (compras)</td><td class="text-right">${fM(s.cIva)}</td></tr>
      <tr><td class="font-mono text-xs">531</td><td>Retenciones de IVA que le practicaron</td><td class="text-right">${fM(s.retIvaRec)}</td></tr>
      <tr class="bg-slate-100 font-bold"><td class="font-mono text-xs">601</td><td>${s.ivaPagar>=0?'IVA a pagar':'Saldo a favor del contribuyente'}</td><td class="text-right">${fM(Math.abs(s.ivaPagar))}</td></tr>
      </tbody>
    </table>
    <p class="text-xs text-slate-500 mt-2"><i class="fas fa-info-circle"></i> Casilleros según Formulario 104 SRI (declaración mensual de IVA). Valores calculados en tiempo real desde ventas y compras del período.</p>`;
  }else if(formId==='F103'){
    html+=`<h3 class="font-bold text-navy-900 mb-3">Formulario 103 — Retenciones en la fuente (casilleros 302/303 y demás según tipo)</h3>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <div class="card-s"><div class="num text-base">${fM(s.retRenta)}</div><div class="lbl">Ret. renta emitidas</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.retIva)}</div><div class="lbl">Ret. IVA emitidas</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.retRentaRec)}</div><div class="lbl">Ret. renta recibidas</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.retIvaRec)}</div><div class="lbl">Ret. IVA recibidas</div></div>
    </div>
    <table class="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Contraparte</th><th>Base</th><th>Ret.IVA</th><th>Ret.Renta</th></tr></thead>
    <tbody>${(activeCli.contData.retenciones||[]).filter(r=>enRango(r.fecha,desde||'1900-01-01',hasta||'2999-12-31')).map(r=>
      `<tr><td>${r.fecha}</td><td class="text-xs">${(r.tipo||'').includes('recibida')?'Recibida':'Emitida'}</td><td>${r.contraparte}</td><td>${fM(r.base)}</td><td>${fM(r.retIva)}</td><td>${fM(r.retRenta)}</td></tr>`
    ).join('')||'<tr><td colspan=6 class="text-slate-400">Sin retenciones en el período</td></tr>'}</tbody></table>`;
  }else if(formId==='GASTOS_PERSONALES'){
    const gp=sumGastosPersonales(desde,hasta);
    const labels={VIVIENDA:'Vivienda',EDUCACION:'Educación',ARTE_CULTURA:'Arte y Cultura',SALUD:'Salud',VESTIMENTA:'Vestimenta',ALIMENTACION:'Alimentación',TURISMO:'Turismo'};
    html+=`<h3 class="font-bold text-navy-900 mb-3">Gastos Personales — deducibles Impuesto a la Renta (SRI)</h3>
    <p class="text-sm text-slate-600 mb-3">Se cruzan las compras marcadas como <b>Gasto Personal SRI</b> y se destaca el sustento con <b>cédula</b> (sin RUC). Los totales alimentan el F102 y se confrontan con el IVA del período.</p>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <div class="card-s"><div class="num text-base">${fM(gp.totalGP)}</div><div class="lbl">Total gastos personales</div></div>
      <div class="card-s"><div class="num text-base">${fM(gp.totalBase)}</div><div class="lbl">Base imponible</div></div>
      <div class="card-s"><div class="num text-base">${fM(gp.soloCedula)}</div><div class="lbl">Con proveedor cédula</div></div>
      <div class="card-s"><div class="num text-base">${fM(gp.soloRuc)}</div><div class="lbl">Con proveedor RUC</div></div>
    </div>
    <table class="tbl mb-4"><thead><tr><th>Categoría SRI</th><th class="text-right">Base</th><th class="text-right">IVA</th><th class="text-right">Total</th><th class="text-right">N° docs</th><th class="text-right">Cédula</th><th class="text-right">RUC</th></tr></thead>
    <tbody>${CATS_GP.map(c=>{const x=gp.cats[c]||{base:0,iva:0,total:0,n:0,conCedula:0,conRuc:0};
      return`<tr><td>${labels[c]||c}</td><td class="text-right">${fM(x.base)}</td><td class="text-right">${fM(x.iva)}</td><td class="text-right font-semibold">${fM(x.total)}</td><td class="text-right">${x.n}</td><td class="text-right">${x.conCedula}</td><td class="text-right">${x.conRuc}</td></tr>`;
    }).join('')}
    <tr class="bg-slate-100 font-bold"><td>TOTAL</td><td class="text-right">${fM(gp.totalBase)}</td><td class="text-right">${fM(gp.totalIva)}</td><td class="text-right">${fM(gp.totalGP)}</td><td colspan=3></td></tr>
    </tbody></table>
    ${gp.sinCat>0?`<div class="low-alert mb-3"><b>Atención:</b> Hay compras con proveedor solo cédula por ${fM(gp.sinCat)} <b>sin clasificar</b> como gasto personal. Revise en Compras y asigne categoría SRI.</div>`:''}
    <h4 class="font-semibold text-navy-800 mb-2">Cruce con otros formularios</h4>
    <table class="tbl">
      <tr><td>IVA del período (F104) — generado en ventas</td><td class="text-right">${fM(s.vIva)}</td></tr>
      <tr><td>IVA crédito compras del período (incl. gastos personales)</td><td class="text-right">${fM(s.cIva)}</td></tr>
      <tr><td>De ese crédito, IVA en gastos personales</td><td class="text-right">${fM(gp.totalIva)}</td></tr>
      <tr><td>Base gastos personales → apoyo F102 (deducciones)</td><td class="text-right font-semibold">${fM(gp.totalBase)}</td></tr>
      <tr><td>Ingresos del período (ventas) — F102</td><td class="text-right">${fM(s.vTot)}</td></tr>
    </table>
    <p class="text-xs text-slate-400 mt-2">Límites y porcentajes de deducción de gastos personales según normativa SRI vigente deben aplicarse al presentar el F102 en el portal.</p>
    <div class="mt-3"><button class="btn btn-o btn-sm" onclick="document.getElementById('sriFormSel').value='F102';renderFormSRI()"><i class="fas fa-arrow-right"></i> Ver F102 con estos datos</button></div>`;
}else if(formId==='F102'||formId==='F102_RIMPE'){
    const utilidad=+(s.vTot-s.cTot).toFixed(2);
    html+=`<h3 class="font-bold text-navy-900 mb-3">Formulario 102 — Impuesto a la Renta ${isRimpe(reg)?'(RIMPE)':'(Personas naturales)'}</h3>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <div class="card-s"><div class="num text-base">${fM(s.vTot)}</div><div class="lbl">Ingresos brutos</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.cTot)}</div><div class="lbl">Costos / gastos</div></div>
      <div class="card-s" style="border-top-color:${utilidad>=0?'#059669':'#dc2626'}"><div class="num text-base">${fM(utilidad)}</div><div class="lbl">Resultado del período</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.retRentaRec)}</div><div class="lbl">Retenciones que le practicaron</div></div>
    </div>
    <table class="tbl">
      <tr><td>Ingresos gravados (ventas del período)</td><td class="text-right">${fM(s.vTot)}</td></tr>
      <tr><td>Costos y gastos deducibles (compras/gastos)</td><td class="text-right">${fM(s.cTot)}</td></tr>
      <tr><td>Utilidad / (pérdida) antes de impuestos</td><td class="text-right font-semibold">${fM(utilidad)}</td></tr>
      <tr><td>Retenciones en la fuente de impuesto a la renta</td><td class="text-right">${fM(s.retRentaRec)}</td></tr>
      <tr><td>Crédito tributario por ISD (comprobantes de retención de IFIs)</td><td class="text-right">${fM(s.retIsdRec||0)}</td></tr>
      <tr><td>Gastos personales deducibles (base) — ver formulario GP</td><td class="text-right font-semibold">${fM(sumGastosPersonales(desde,hasta).totalBase)}</td></tr>
      <tr><td>Gastos personales con sustento cédula</td><td class="text-right">${fM(sumGastosPersonales(desde,hasta).soloCedula)}</td></tr>
      ${isRimpe(reg)?'<tr><td colspan=2 class="text-xs text-amber-700">RIMPE: aplique tabla de ingresos brutos según normativa vigente del SRI</td></tr>':''}
    </table>
    <p class="text-xs mt-2"><a href="#" class="text-navy-700 underline" onclick="document.getElementById('sriFormSel').value='GASTOS_PERSONALES';renderFormSRI();return false">Abrir detalle de Gastos Personales</a></p>
    <p class="text-xs text-slate-400 mt-2">Información de apoyo · La declaración formal se presenta en el portal SRI con la documentación de respaldo</p>`;
  }else if(formId==='F101'){
    const utilidad=+(s.vTot-s.cTot).toFixed(2);
    html+=`<h3 class="font-bold text-navy-900 mb-3">Formulario 101 — Impuesto a la Renta Sociedades</h3>
    <table class="tbl">
      <tr><td>Ingresos netos del ejercicio (período filtrado)</td><td class="text-right">${fM(s.vTot)}</td></tr>
      <tr><td>Costos y gastos</td><td class="text-right">${fM(s.cTot)}</td></tr>
      <tr><td>Utilidad gravable (aproximada)</td><td class="text-right font-semibold">${fM(utilidad)}</td></tr>
      <tr><td>Anticipo / retenciones que le practicaron</td><td class="text-right">${fM(s.retRentaRec)}</td></tr>
      <tr><td>Crédito tributario por ISD (comprobantes de retención de IFIs)</td><td class="text-right">${fM(s.retIsdRec||0)}</td></tr>
    </table>
    <p class="text-xs text-slate-400 mt-2">Use el período anual (01-ene a 31-dic) para una aproximación al F101</p>`;
  }else if(formId==='ISD'){
    html+=`<h3 class="font-bold text-navy-900 mb-3">ISD — Impuesto a la Salida de Divisas</h3>
    <div class="alert-b show mb-3">Registre manualmente transferencias al exterior. Este módulo resume el control interno.</div>
    <p class="text-sm text-slate-600 mb-2">No hay movimientos de divisas automatizados desde ventas/compras locales. Use el libro de egresos / conciliaciones para respaldar ISD.</p>
    <table class="tbl"><thead><tr><th>Concepto</th><th class="text-right">Monto período</th></tr></thead>
    <tbody><tr><td>Transferencias al exterior (manual / por registrar)</td><td class="text-right">$0.00</td></tr>
    <tr><td>Base imponible ISD (según comprobantes de retención recibidos)</td><td class="text-right">${fM(s.baseIsdRec||0)}</td></tr>
    <tr><td>ISD retenido por instituciones financieras (crédito tributario / gasto)</td><td class="text-right font-semibold">${fM(s.retIsdRec||0)}</td></tr>
    <tr><td>ISD estimado (según tarifa vigente SRI)</td><td class="text-right">$0.00</td></tr></tbody></table>`;
  }else if(formId==='IMPORT'){
    html+=`<h3 class="font-bold text-navy-900 mb-3">Declaración de importaciones (resumen)</h3>
    <p class="text-sm text-slate-600 mb-3">Las importaciones formalizadas en aduana deben registrarse como compras con su DUI/DAI. Resumen de compras del período:</p>
    <table class="tbl">
      <tr><td>Total compras del período</td><td class="text-right">${fM(s.cTot)}</td></tr>
      <tr><td>Base gravada</td><td class="text-right">${fM(s.cBase)}</td></tr>
      <tr><td>IVA crédito</td><td class="text-right">${fM(s.cIva)}</td></tr>
    </table>
    <p class="text-xs text-slate-400 mt-2">Clasifique en compras las importaciones con documento aduanero para un control más fino</p>`;
  }else if(formId==='PAGOS'){
    html+=`<h3 class="font-bold text-navy-900 mb-3">Pagos y anticipos SRI</h3>
    <table class="tbl">
      <tr><td>IVA a pagar del período (F104)</td><td class="text-right font-semibold">${fM(Math.max(0,s.ivaPagar))}</td></tr>
      <tr><td>Retenciones a declarar/pagar (F103)</td><td class="text-right">${fM(s.retIva+s.retRenta)}</td></tr>
      <tr><td>Crédito tributario IVA disponible</td><td class="text-right">${fM(Math.max(0,-s.ivaPagar))}</td></tr>
      <tr><td>Retenciones que le practicaron (a favor)</td><td class="text-right">${fM(s.retIvaRec+s.retRentaRec)}</td></tr>
    </table>
    <p class="text-xs text-slate-400 mt-2">Use estos montos como referencia para el calendario de pagos del SRI</p>`;
  }else{
    // RESUMEN
    html+=`<h3 class="font-bold text-navy-900 mb-3">Resumen tributario del período</h3>
    <div class="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
      <div class="card-s"><div class="num text-base">${fM(s.vTot)}</div><div class="lbl">Ventas</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.cTot)}</div><div class="lbl">Compras</div></div>
      <div class="card-s"><div class="num text-base">${fM(s.ivaPagar)}</div><div class="lbl">IVA neto</div></div>
    </div>
    <table class="tbl">
      <tr><td>Ventas gravadas / IVA generado</td><td class="text-right">${fM(s.vBase)} / ${fM(s.vIva)}</td></tr>
      <tr><td>Compras / crédito IVA</td><td class="text-right">${fM(s.cBase)} / ${fM(s.cIva)}</td></tr>
      <tr><td>Retenciones emitidas (IVA + renta)</td><td class="text-right">${fM(s.retIva+s.retRenta)}</td></tr>
      <tr><td>Retenciones recibidas (IVA + renta)</td><td class="text-right">${fM(s.retIvaRec+s.retRentaRec)}</td></tr>
      <tr class="bg-slate-100"><td class="font-bold">Régimen del contribuyente</td><td class="text-right font-bold">${reg}</td></tr>
    </table>`;
  }
  document.getElementById('sriFormContent').innerHTML=html;
}
/* ========== PUENTE FIRMAS ⇄ FACTURACIÓN (v10.7) ==========
   Fuente única de verdad: la ficha del cliente en Firmas Electrónicas
   (Documentos → Archivo .p12  +  Certificados → Contraseña).
   Facturación LEE esa firma POR CLIENTE (identificación), abre el .p12 con la contraseña
   y guarda solo el archivo y el resumen del certificado. La contraseña NO se duplica
   en la base de Facturación: se consulta en Firmas cuando hace falta. */
const FirmasBridge=(function(){
  const FIRMAS_SK='javtefa_v8';          // almacén del módulo Firmas (iframe)
  const _vc={};                          // caché en memoria de lecturas del .p12
  let cache=null,enSync=false,forzarCache=false;

  const dig=s=>String(s==null?'':s).replace(/\D/g,'');
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=n=>String(n).padStart(2,'0');
  const isoLocal=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const hoy=()=>isoLocal(new Date());
  const esP12=(n,d)=>/\.(p12|pfx)$/i.test(n||'')||/^data:application\/(x-pkcs12|pkcs12)/i.test(d||'');
  const kb=d=>Math.round((String(d||'').length-(String(d||'').indexOf(',')+1))*0.75);

  /* ---- 1) Leer lo que hay en el módulo Firmas ---- */
  function deRegistro(c){                // mismo formato que JAVTEFA_getFirmas() del iframe
    const cert=c.certificados||{},docs=c.documentos||{};
    const base={clienteId:c.id,cliente:c.nombre||'',ident:c.ident||'',tipoId:c.tipoId||'',caduc:c.fCaduc||'',pass:cert.contraseña||'',tieneP12:false};
    const cands=[docs.p12,cert.cert1,cert.cert2];
    for(const x of cands){if(x&&x.data&&esP12(x.name,x.data))return Object.assign(base,{tieneP12:true,name:x.name||'firma.p12',data:x.data})}
    return base;
  }
  function leerFirmas(){
    if(forzarCache&&cache)return Object.assign({fuente:'envío de Firmas'},cache);   // recién llegado del módulo: es lo más reciente
    try{                                  // a) módulo vivo (mismo origen)
      const fr=document.getElementById('firmasModuleFrame'),w=fr&&fr.contentWindow;
      if(w&&typeof w.JAVTEFA_getFirmas==='function'){const l=w.JAVTEFA_getFirmas();if(l&&Array.isArray(l.firmas)&&(l.total||l.firmas.length))return{total:l.total||0,firmas:l.firmas,fuente:'módulo Firmas'}}
    }catch(e){}
    try{                                  // b) almacén guardado del módulo
      const raw=localStorage.getItem(FIRMAS_SK);
      if(raw){const d=JSON.parse(raw);if(d&&Array.isArray(d.clientes)&&d.clientes.length)return{total:d.clientes.length,firmas:d.clientes.map(deRegistro),fuente:'almacén de Firmas'}}
    }catch(e){}
    if(cache)return Object.assign({fuente:'último envío de Firmas'},cache);   // c) último mensaje recibido
    return{total:0,firmas:[],fuente:''};
  }

  /* ---- 2) Cruce cliente ⇄ ficha de Firmas ---- */
  function elegir(a){return a.find(x=>x.tieneP12)||a[0]||null}
  function buscar(cli,firmas){
    const id=dig(cli&&cli.ident),id10=id.slice(0,10),nm=norm(cli&&cli.nombre);
    let r=id?firmas.filter(x=>dig(x.ident)===id):[];
    if(r.length)return{f:elegir(r),por:'identificación'};
    if(id10.length===10){r=firmas.filter(x=>dig(x.ident).slice(0,10)===id10);if(r.length)return{f:elegir(r),por:'cédula / 10 primeros dígitos del RUC'}}
    if(nm){                               // por nombre solo si alguno de los dos no tiene identificación válida
      r=firmas.filter(x=>norm(x.cliente)===nm&&(dig(x.ident).length<10||id.length<10));
      if(r.length)return{f:elegir(r),por:'nombre'};
    }
    return null;
  }

  /* ---- 3) Abrir el .p12 con la contraseña (node-forge) ---- */
  function textoIds(s){const out=[];(String(s||'').match(/\d{10,13}/g)||[]).forEach(n=>{if(n.length===10||n.length===13)out.push(n)});return out}
  function verificar(f,pass){
    if(typeof forge==='undefined')return{estado:'sin_lib',msg:'No se pudo cargar la biblioteca de certificados (sin internet): se omitió la lectura interna del .p12'};
    if(!f||!f.data)return{estado:'ilegible',msg:'Sin archivo .p12'};
    const key=String(f.data).length+'|'+String(f.data).slice(-48)+'|'+pass;
    if(_vc[key])return _vc[key];
    let r;
    try{
      const der=forge.util.decode64(String(f.data).split(',').pop());
      const p12=forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der),false,pass);
      const O=forge.pki.oids;
      const kbags=(p12.getBags({bagType:O.pkcs8ShroudedKeyBag})[O.pkcs8ShroudedKeyBag]||[]).concat(p12.getBags({bagType:O.keyBag})[O.keyBag]||[]);
      const cbags=p12.getBags({bagType:O.certBag})[O.certBag]||[];
      if(!cbags.length)throw new Error('sin certificado');
      const lk=kbags[0]&&kbags[0].attributes&&kbags[0].attributes.localKeyId&&kbags[0].attributes.localKeyId[0];
      let bag=lk?cbags.find(b=>b.attributes&&b.attributes.localKeyId&&b.attributes.localKeyId[0]===lk):null;
      if(!bag)bag=cbags.find(b=>{try{const ku=b.cert.getExtension('keyUsage');return ku&&ku.digitalSignature}catch(e){return false}})||cbags[0];
      const cert=bag.cert,campo=(s,n)=>{const x=s.getField(n);return x?String(x.value):''};
      const ids=new Set();
      cert.subject.attributes.forEach(a=>{if(a.type==='2.5.4.5'||/serial/i.test(a.name||a.shortName||''))textoIds(a.value).forEach(x=>ids.add(x))});
      (cert.extensions||[]).forEach(ex=>{const id=String(ex.id||'');if(/^2\.5\.29\.|^1\.3\.6\.1\.5\.5\.7\./.test(id))return;textoIds(ex.value).forEach(x=>ids.add(x))});
      const nb=cert.validity.notBefore,na=cert.validity.notAfter,ahora=new Date();
      r={estado:kbags.length?'ok':'sin_llave',msg:kbags.length?'':'El archivo .p12 no contiene llave privada: no sirve para firmar',
         titular:campo(cert.subject,'CN'),emisor:campo(cert.issuer,'CN')||campo(cert.issuer,'O'),
         desde:isoLocal(nb),vence:isoLocal(na),vigente:ahora>=nb&&ahora<=na,dias:Math.ceil((na-ahora)/86400000),ids:Array.from(ids)};
    }catch(e){
      const m=String((e&&e.message)||e);
      r=/password|mac could not|mac verif/i.test(m)?{estado:'clave',msg:'La contraseña NO abre el archivo .p12'}:{estado:'ilegible',msg:'No se pudo leer el .p12 ('+m.slice(0,70)+')'};
    }
    _vc[key]=r;return r;
  }
  function verAlmacenada(f){return f&&f.cert?Object.assign({estado:'ok'},f.cert):null}
  function passDe(cli){
    const f=cli&&cli.contData&&cli.contData.firmaP12;
    if(!f||f.passRef!=='firmas')return '';
    const m=buscar(cli,leerFirmas().firmas);
    return (m&&m.f&&m.f.pass)||'';
  }
  function idCoincide(ids,ident){const d=dig(ident);if(!d||!ids||!ids.length)return null;return ids.some(x=>x===d||x.slice(0,10)===d.slice(0,10))}

  /* ---- 4) Reglas de validez (las mismas para Firmas, Facturación y emisión) ---- */
  function evaluar(cli,f,ver){
    const r={ok:false,msg:'',avisos:[]};
    if(!f||!f.data){r.msg='No hay archivo .p12 cargado';return r}
    if(!f.hasPass&&!f.passEnc){r.msg='Falta contraseña del certificado';return r}
    if(ver&&(ver.estado==='clave'||ver.estado==='sin_llave')){r.msg=ver.msg;return r}
    const vence=(ver&&ver.estado==='ok'?ver.vence:f.caduc)||'';
    if(vence&&vence<hoy()){r.msg='Certificado vencido ('+vence+')';return r}
    const ruc=dig(f.ruc);
    if(ruc.length===13&&cli&&cli.ident&&dig(cli.ident)!==ruc){r.msg='RUC del certificado ('+ruc+') no coincide con el cliente ('+cli.ident+')';return r}
    if(ver&&ver.estado==='ok'&&idCoincide(ver.ids,cli&&cli.ident)===false)r.avisos.push('El certificado trae la identificación '+ver.ids.join(' / ')+', distinta al RUC emisor ('+cli.ident+'). Confirme que es la firma correcta.');
    if(ver&&(ver.estado==='ilegible'||ver.estado==='sin_lib'))r.avisos.push(ver.msg);
    if(!f.name||!esP12(f.name,f.data))r.avisos.push('Archivo de firma no reconocido (se esperaba .p12 / .pfx)');
    r.ok=true;r.msg='Firma válida para emitir (archivo, contraseña, vigencia y RUC)';return r;
  }

  /* ---- 5) Aplicar la firma de Firmas al cliente de Facturación ---- */
  const stampDe=f=>[f.name,String(f.data||'').length,String(f.data||'').slice(-24),f.caduc||''].join('|');
  function aplicar(cli,opts){
    opts=opts||{};
    const res={estado:'nada',cambio:false};
    if(!cli)return res;
    const cd0=cli.contData;
    if(cd0&&cd0.firmaDesvinculada&&!opts.reactivar&&!opts.forzar){res.estado='desvinculada';return res}
    const src=leerFirmas();
    if(!src.total&&!src.firmas.length){res.estado='sin_origen';return res}
    const m=buscar(cli,src.firmas);
    if(!m){res.estado='sin_cliente_en_firmas';return res}
    res.match=m;
    const f=m.f,prev=cd0&&cd0.firmaP12||null;
    if(!f.tieneP12){
      if(prev&&prev.origen==='modulo_firmas'){cli.contData.firmaP12=null;res.cambio=true;res.estado='retirada';if(!opts.noSave)sv()}
      else res.estado='sin_p12_en_firmas';
      return res;
    }
    if(prev&&prev.data&&prev.origen!=='modulo_firmas'&&prev.data!==f.data&&!opts.forzar){res.estado='conflicto';return res}
    ensure(cli);
    const ver=f.pass?verificar({data:f.data},f.pass):null;
    const ruc13=dig(cli.ident).length===13?dig(cli.ident):(dig(f.ident).length===13?dig(f.ident):(cli.ident||''));
    const nuevo={
      name:f.name,size:kb(f.data),data:f.data,
      hasPass:!!f.pass,passEnc:'',passRef:'firmas',            // la contraseña vive en Firmas
      caduc:(ver&&ver.estado==='ok'&&ver.vence)||f.caduc||(prev&&prev.caduc)||'',
      ambiente:(prev&&prev.ambiente)||'1',ruc:ruc13,
      origen:'modulo_firmas',firmasClienteId:f.clienteId,firmasCliente:f.cliente,enlazadoPor:m.por,
      stamp:stampDe(f),
      cert:ver&&ver.estado==='ok'?{titular:ver.titular,emisor:ver.emisor,desde:ver.desde,vence:ver.vence,ids:ver.ids}:null,
      updatedAt:new Date().toISOString()
    };
    const ev=evaluar(cli,nuevo,ver);
    nuevo.ok=ev.ok;
    res.ev=ev;res.ver=ver;
    const igual=prev&&prev.origen==='modulo_firmas'&&prev.stamp===nuevo.stamp&&prev.ok===nuevo.ok&&prev.caduc===nuevo.caduc&&prev.hasPass===nuevo.hasPass&&prev.ruc===nuevo.ruc&&JSON.stringify(prev.cert)===JSON.stringify(nuevo.cert);
    cli.contData.firmaDesvinculada=false;
    if(igual){res.estado='vigente';return res}
    cli.contData.firmaP12=nuevo;
    res.cambio=true;res.estado='enlazada';
    if(!opts.noSave)sv();
    return res;
  }
  function sync(cli,opts){return aplicar(cli||(typeof activeCli!=='undefined'?activeCli:null),opts)}

  function syncTodos(opts){
    opts=opts||{};
    const out={n:0,nombres:[]};
    if(enSync||typeof db==='undefined'||!db||!Array.isArray(db.clientes))return out;
    enSync=true;
    try{
      db.clientes.forEach(c=>{try{const r=aplicar(c,{noSave:true});if(r.cambio){out.n++;out.nombres.push(c.nombre)}}catch(e){console.warn('sync firma',c&&c.nombre,e)}});
    }finally{enSync=false}
    if(out.n){
      try{sv()}catch(e){}
      if(!opts.silent)try{toast('Firma P12 sincronizada con Facturación: '+out.nombres.join(', '))}catch(e){}
    }
    return out;
  }
  function recibir(d){                    // mensaje del módulo Firmas tras guardar
    cache={total:+d.total||0,firmas:Array.isArray(d.firmas)?d.firmas:[]};
    let r;forzarCache=true;try{r=syncTodos({})}finally{forzarCache=false}
    try{
      if(typeof activeCli!=='undefined'&&activeCli){const s=document.getElementById('sec-cFact');if(s&&s.classList.contains('on'))renderP12Status()}
    }catch(e){}
    return r;
  }
  function manual(){                      // botón «Sincronizar con Firmas»
    if(typeof activeCli==='undefined'||!activeCli)return;
    const cli=activeCli;
    let r=aplicar(cli,{reactivar:true});
    if(r.estado==='conflicto'){
      if(!confirm('Hay un .p12 cargado manualmente que es distinto al de Firmas. ¿Reemplazarlo por el de Firmas?'))return;
      r=aplicar(cli,{forzar:true});
    }
    try{cli.contData.firmaDesvinculada=false;sv()}catch(e){}
    renderP12Status();
    const msg={enlazada:'Firma sincronizada desde Firmas Electrónicas',vigente:'La firma ya estaba sincronizada con Firmas',
      sin_cliente_en_firmas:'Este cliente no existe en Firmas Electrónicas (revise la identificación)',
      sin_p12_en_firmas:'El cliente existe en Firmas pero no tiene archivo .p12',sin_origen:'No se pudo leer el módulo Firmas',retirada:'Firmas ya no tiene .p12 para este cliente: se quitó de Facturación'};
    try{toast(msg[r.estado]||'Sin cambios',['sin_cliente_en_firmas','sin_p12_en_firmas','sin_origen'].indexOf(r.estado)>=0)}catch(e){}
  }

  /* ---- 6) Panel «Cruce con Firmas Electrónicas» ---- */
  function panelCruce(cli,rs){
    const f=cli.contData&&cli.contData.firmaP12,L=[];
    const add=(ok,t)=>L.push('<div class="'+(ok===true?'text-emerald-700':ok===false?'text-red-600':'text-amber-700')+'"><i class="fas '+(ok===true?'fa-check-circle':ok===false?'fa-times-circle':'fa-exclamation-triangle')+'"></i> '+t+'</div>');
    const st=rs&&rs.estado,m=rs&&rs.match;
    if(st==='sin_origen')add(false,'No se pudo leer el módulo <b>Firmas Electrónicas</b>. Ábralo una vez desde el menú del despacho y regrese.');
    else if(st==='sin_cliente_en_firmas')add(false,'El cliente con identificación <b>'+esc(cli.ident)+'</b> no existe en Firmas Electrónicas. Cree su ficha allí con la misma identificación, o cargue el .p12 manualmente aquí.');
    else if(st==='sin_p12_en_firmas')add(false,'El cliente existe en Firmas (<b>'+esc(m.f.cliente)+'</b>) pero no tiene archivo .p12 en Documentos.');
    else if(st==='desvinculada')add(null,'El enlace automático con Firmas está desactivado para este cliente. <button class="btn btn-o btn-sm" onclick="FirmasBridge.manual()">Volver a enlazar</button>');
    else if(st==='conflicto')add(null,'Hay un .p12 cargado manualmente distinto al de Firmas (<b>'+esc(m.f.name)+'</b>). <button class="btn btn-o btn-sm" onclick="FirmasBridge.manual()">Usar el de Firmas</button>');
    else if(f&&f.origen==='modulo_firmas'){
      const ver=rs&&rs.ver!==undefined?rs.ver:verAlmacenada(f);
      add(true,'Cliente enlazado con Firmas: <b>'+esc(f.firmasCliente)+'</b> <span class="text-slate-500">(coincidencia por '+esc(f.enlazadoPor||'identificación')+')</span>');
      add(true,'Archivo: <b>'+esc(f.name)+'</b> · '+(f.size/1024).toFixed(1)+' KB');
      if(!f.hasPass)add(false,'Falta la contraseña: regístrela en Firmas → Documentos → Certificados → Contraseña.');
      else if(ver&&ver.estado==='ok')add(true,'Contraseña registrada en Firmas: el .p12 se abre correctamente');
      else if(ver&&ver.estado==='clave')add(false,'La contraseña registrada en Firmas <b>no abre</b> el .p12. Corríjala en Firmas.');
      else if(ver&&ver.estado==='sin_llave')add(false,esc(ver.msg));
      else add(null,'Contraseña registrada en Firmas (no se pudo comprobar: '+esc((ver&&ver.msg)||'sin biblioteca de certificados')+')');
      const vence=(ver&&ver.estado==='ok'?ver.vence:f.caduc)||'';
      if(vence){const d=Math.ceil((new Date(vence+'T23:59:59')-new Date())/86400000);add(d>0?(d<=30?null:true):false,'Vigencia: vence <b>'+esc(vence)+'</b> ('+(d>0?d+' días restantes':'VENCIDA')+')')}
      if(ver&&ver.estado==='ok'){
        add(true,'Titular: <b>'+esc(ver.titular||'—')+'</b> · Emisor: '+esc(ver.emisor||'—'));
        const c=idCoincide(ver.ids,cli.ident);
        if(c===true)add(true,'La identificación del certificado coincide con el RUC emisor');
        else if(c===false)add(null,'El certificado trae la identificación '+esc(ver.ids.join(' / '))+', distinta al RUC emisor ('+esc(cli.ident)+')');
      }
    }else if(f&&f.data){
      add(null,'Firma cargada manualmente en este formulario (no enlazada con Firmas). <button class="btn btn-o btn-sm" onclick="FirmasBridge.manual()">Sincronizar con Firmas</button>');
    }
    return '<div class="font-semibold text-slate-700 mb-1"><i class="fas fa-link"></i> Cruce con Firmas Electrónicas</div>'+L.join('');
  }
  function desvincular(cli){if(cli&&cli.contData)cli.contData.firmaDesvinculada=true}

  return{leerFirmas,buscar,verificar,verAlmacenada,passDe,evaluar,aplicar,sync,syncTodos,recibir,manual,panelCruce,desvincular,idCoincide};
})();
window.FirmasBridge=FirmasBridge;

/* ========== FIRMA P12 + FORMALIZACIÓN ========== */
let _p12Buffer=null;
function onP12Selected(ev){
  const f=ev.target.files&&ev.target.files[0];
  if(!f){_p12Buffer=null;return}
  if(f.size>800000){toast('Archivo muy grande (máx ~800KB recomendado en navegador)',true);return}
  const reader=new FileReader();
  reader.onload=()=>{_p12Buffer={name:f.name,size:f.size,type:f.type,data:reader.result};toast('Archivo P12 cargado: '+f.name)};
  reader.readAsDataURL(f);
}
function guardarFirmaP12(){
  if(!activeCli)return;
  const pass=document.getElementById('p12Pass').value;
  const caduc=document.getElementById('p12Caduc').value;
  const amb=document.getElementById('p12Ambiente').value;
  const ruc=(document.getElementById('p12Ruc').value||'').trim()||activeCli.ident;
  const prev=activeCli.contData.firmaP12||{};
  if(!_p12Buffer&&!prev.data){toast('Seleccione un archivo .p12 / .pfx',true);return}
  const nuevoArchivo=!!_p12Buffer;
  const enlazada=!nuevoArchivo&&prev.origen==='modulo_firmas';   // solo cambia ambiente/RUC: se mantiene el enlace con Firmas
  const passEf=pass||(enlazada?FirmasBridge.passDe(activeCli):'');
  if(!passEf&&!prev.hasPass){toast('Ingrese la contraseña del certificado',true);return}
  const data=(_p12Buffer&&_p12Buffer.data)||prev.data;
  // v10.7: abrir el .p12 con la contraseña (comprueba clave, vigencia y titular reales)
  let ver=null;
  if(passEf){
    ver=FirmasBridge.verificar({data},passEf);
    if(ver.estado==='clave'||ver.estado==='sin_llave'){toast(ver.msg,true);return}
  }
  const nf={
    name:(_p12Buffer&&_p12Buffer.name)||prev.name||'firma.p12',
    size:(_p12Buffer&&_p12Buffer.size)||prev.size||0,
    data:data,
    hasPass:!!(passEf||prev.hasPass),
    passEnc:'', /* V6.6: la clave del .p12 NO se almacena aquí */
    caduc:(ver&&ver.estado==='ok'&&ver.vence)||caduc||prev.caduc||'',
    ambiente:amb,
    ruc:ruc,
    cert:(ver&&ver.estado==='ok')?{titular:ver.titular,emisor:ver.emisor,desde:ver.desde,vence:ver.vence,ids:ver.ids}:(nuevoArchivo?null:(prev.cert||null)),
    updatedAt:new Date().toISOString()
  };
  if(enlazada){['origen','firmasClienteId','firmasCliente','enlazadoPor','stamp','passRef'].forEach(k=>{nf[k]=prev[k]})}
  else nf.origen='manual';
  const ev=FirmasBridge.evaluar(activeCli,nf,ver||FirmasBridge.verAlmacenada(nf));
  nf.ok=ev.ok;
  activeCli.contData.firmaP12=nf;
  _p12Buffer=null;
  document.getElementById('p12Pass').value='';
  document.getElementById('p12File').value='';
  bit('Firma P12',nf.name);
  sv();renderP12Status();
  if(ev.ok)toast('Firma electrónica guardada · Lista para facturación electrónica SRI');
  else toast('Firma guardada, pero no es válida: '+ev.msg,true);
}
function quitarFirmaP12(){
  if(!activeCli||!activeCli.contData.firmaP12)return;
  const enl=activeCli.contData.firmaP12.origen==='modulo_firmas';
  if(!confirm(enl?'¿Quitar la firma de Facturación? El archivo seguirá en Firmas Electrónicas; no se volverá a enlazar solo (use «Sincronizar con Firmas» cuando quiera).':'¿Eliminar firma electrónica guardada?'))return;
  activeCli.contData.firmaP12=null;
  FirmasBridge.desvincular(activeCli);
  sv();renderP12Status();toast('Firma eliminada');
}
let _p12UltCli=null;
function renderP12Status(){
  if(!activeCli)return;
  // v10.7: antes de pintar, cruzar con la ficha del cliente en Firmas Electrónicas
  let rs=null;
  try{rs=FirmasBridge.sync(activeCli)}catch(e){console.warn('cruce firmas',e)}
  const f=activeCli.contData.firmaP12;
  const E=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rq=document.getElementById('p12Requerida');if(rq)rq.checked=!!activeCli.contData.requiereFirma;
  const badge=document.getElementById('p12StatusBadge');
  const info=document.getElementById('p12Info');
  const pw=document.getElementById('p12Pass');
  if(!badge)return;
  // evitar que la contraseña / archivo de otro cliente queden en el formulario al cambiar de cliente
  if(_p12UltCli!==activeCli.id){_p12UltCli=activeCli.id;_p12Buffer=null;const pf=document.getElementById('p12File');if(pf)pf.value=''}
  const cr=document.getElementById('p12Cruce');if(cr)cr.innerHTML=FirmasBridge.panelCruce(activeCli,rs);
  const d=new Date(),hoy=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  if(f&&f.data){
    const vencida=f.caduc&&f.caduc<hoy;
    badge.innerHTML=vencida?'<span class="badge b-e">Firma vencida</span>'
      :(f.ok===false?'<span class="badge b-w">Firma cargada · revisar</span>'
      :'<span class="badge b-ok">'+(f.origen==='modulo_firmas'?'<i class="fas fa-link"></i> ':'')+'Firma '+(f.ok?'vigente':'cargada')+(f.caduc?' · vence '+E(f.caduc):'')+'</span>');
    if(document.getElementById('p12Caduc'))document.getElementById('p12Caduc').value=f.caduc||'';
    if(document.getElementById('p12Ambiente'))document.getElementById('p12Ambiente').value=f.ambiente||'1';
    if(document.getElementById('p12Ruc'))document.getElementById('p12Ruc').value=f.ruc||activeCli.ident||'';
    if(pw){const pp=f.passRef==='firmas'?FirmasBridge.passDe(activeCli):'';pw.value=pp;pw.placeholder=f.passRef==='firmas'?(pp?'':'Falta en Firmas → Certificados'):'Contraseña del .p12'}
    if(info)info.innerHTML=`<i class="fas fa-check-circle text-emerald-600"></i> <b>${E(f.name)}</b> · ${(f.size/1024).toFixed(1)} KB · Ambiente ${f.ambiente==='2'?'Producción':'Pruebas'} · RUC ${E(f.ruc)||'—'} · Caduca: ${E(f.caduc)||'—'} · Actualizado: ${(f.updatedAt||'').slice(0,10)}
      <br><span class="text-xs text-slate-500">Las facturas emitidas con firma quedan listas para el flujo de autorización SRI (XML firmado). La transmisión al web service del SRI requiere integración en servidor o agente local.</span>`;
  }else{
    badge.innerHTML='<span class="badge b-w">Sin firma P12</span>';
    if(document.getElementById('p12Caduc'))document.getElementById('p12Caduc').value='';
    if(document.getElementById('p12Ambiente'))document.getElementById('p12Ambiente').value='1';
    if(document.getElementById('p12Ruc'))document.getElementById('p12Ruc').value=activeCli.ident||'';
    if(pw){pw.value='';pw.placeholder='Contraseña del .p12'}
    if(info)info.innerHTML='<span class="text-amber-700"><i class="fas fa-exclamation-triangle"></i> Sin certificado. Las facturas se registran internamente pero no tendrán validez tributaria electrónica hasta cargar el .p12 (aquí o en Firmas Electrónicas).</span>';
  }
}

function fileToDataUrl(file){
  return new Promise((resolve,reject)=>{
    if(!file){resolve(null);return}
    if(file.size>2.5e6){reject(new Error('«'+file.name+'» supera 2.5 MB'));return}
    const ok=/\.(pdf|png|jpe?g)$/i.test(file.name)||/^image\//.test(file.type)||file.type==='application/pdf';
    if(!ok){reject(new Error('Tipo no permitido: '+file.name+' (use PDF/JPG/PNG)'));return}
    const r=new FileReader();
    r.onload=()=>resolve({name:file.name,size:file.size,type:file.type||'',data:r.result});
    r.onerror=()=>reject(new Error('No se pudo leer '+file.name));
    r.readAsDataURL(file);
  });
}
/** Cola de archivos pendientes (en memoria, ya como dataURL) */
let _foPending=[];
async function foAddFiles(fileList){
  if(!fileList||!fileList.length)return;
  const incoming=[...fileList];
  for(const f of incoming){
    if(_foPending.length>=5){toast('Máximo 5 archivos por documento',true);break}
    try{
      const a=await fileToDataUrl(f);
      if(a)_foPending.push(a);
    }catch(e){toast(e.message||'Error de archivo',true)}
  }
  foRenderPending();
}
function foRemovePending(i){
  _foPending.splice(i,1);
  foRenderPending();
}
function foClearPending(){
  _foPending=[];
  foRenderPending();
}
function foRenderPending(){
  const box=document.getElementById('foFilesPreview');
  const hint=document.getElementById('foFilesHint');
  if(hint)hint.textContent=_foPending.length+' / 5 archivos · PDF, JPG, PNG';
  if(!box)return;
  if(!_foPending.length){box.innerHTML='';return}
  box.innerHTML=_foPending.map((f,i)=>{
    const isImg=/^image\//.test(f.type)||/\.(png|jpe?g)$/i.test(f.name||'');
    const thumb=isImg
      ?`<img src="${f.data}" class="w-full h-16 object-cover rounded-t-lg" alt="">`
      :`<div class="h-16 flex items-center justify-center bg-red-50 rounded-t-lg"><i class="fas fa-file-pdf text-red-500 text-xl"></i></div>`;
    return`<div class="border rounded-lg bg-white shadow-sm overflow-hidden relative group">
      ${thumb}
      <div class="p-1.5">
        <p class="text-[10px] font-medium text-slate-700 truncate" title="${f.name}">${f.name}</p>
        <p class="text-[9px] text-slate-400">${(f.size/1024).toFixed(0)} KB</p>
      </div>
      <button type="button" class="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 text-white text-xs shadow" onclick="event.stopPropagation();foRemovePending(${i})" title="Quitar"><i class="fas fa-times"></i></button>
    </div>`;
  }).join('');
}
const FO_LABELS={
  PATENTE:'Patente municipal',LUAE:'LUAE',FUNCIONAMIENTO:'Funcionamiento',BOMBEROS:'Bomberos',
  SANITARIO:'Sanitario / ARCSA',AMBIENTAL:'Ambiental',MINISTERIO:'Min. Trabajo / otros',
  SRI:'Servicio de Rentas Internas (SRI)',SRI_RESOL:'Resolución / notificación SRI',
  SRI_RUC:'RUC / actualización SRI',SRI_CLAVE:'Clave / certificado digital',OTRO:'Otro'
};
function foOnTipoChange(){
  const t=document.getElementById('foTipo')?.value||'';
  const ent=document.getElementById('foEntidad');
  if(!ent)return;
  if(t.startsWith('SRI')&&!ent.value)ent.value='Servicio de Rentas Internas (SRI)';
  if(t==='PATENTE'&&!ent.value)ent.value='Municipio';
  if(t==='BOMBEROS'&&!ent.value)ent.value='Cuerpo de Bomberos';
  if(t==='SANITARIO'&&!ent.value)ent.value='ARCSA';
}
/* Copia física en <Carpeta cliente>/Legalizacion_Permisos (la nube limpia los Base64). Nunca reemplaza un archivo distinto. */
async function foCarpetaDisco(cli){
  const A=window.JV_SRI_ARCHIVADOR;
  const base=A&&A.carpeta?await A.carpeta(cli):null;
  return base?base.getDirectoryHandle('Legalizacion_Permisos',{create:true}):null;
}
function foFecha(d){return d.emision||(d.createdAt||new Date().toISOString()).slice(0,10)}
async function foCopiarADisco(cli,d,archivos){
  const con=archivos.filter(a=>a&&a.data);
  if(!con.length)return;
  try{
    const dir=await foCarpetaDisco(cli);
    if(!dir){toast('Sin copia en disco: vincule la carpeta «DECLARACIONES SRI» y pulse Actualizar en este documento',true);return}
    const rutas=[];
    for(const a of con){
      const bytes=Uint8Array.from(atob(a.data.split(',')[1]),c=>c.charCodeAt(0));
      const ext=(/\.(pdf|png|jpe?g)$/i.exec(a.name||'')||[0,'pdf'])[1].toLowerCase();
      for(let i=1;;i++){
        const n=d.tipo+'_'+foFecha(d)+(i>1?'_'+i:'')+'.'+ext;
        let prev=null;
        try{prev=new Uint8Array(await (await (await dir.getFileHandle(n)).getFile()).arrayBuffer())}
        catch(e){if(e.name!=='NotFoundError')throw e}
        if(!prev||!prev.length){
          const w=await (await dir.getFileHandle(n,{create:true})).createWritable();
          await w.write(bytes);await w.close();
        }else if(prev.length!==bytes.length||!prev.every((v,k)=>v===bytes[k]))continue;
        rutas.push(n);break;
      }
    }
    d.disco=con.length<archivos.length?[...new Set([...(d.disco||[]),...rutas])]:rutas;
    sv();rFormal();
    toast('Copia en disco: Legalizacion_Permisos/'+rutas.join(', '));
  }catch(e){toast('No se pudo copiar al disco: '+e.message,true)}
}
async function foAbrirDesdeDisco(d,idx){
  try{
    const dir=await foCarpetaDisco(activeCli);
    if(!dir){toast('Vincule la carpeta «DECLARACIONES SRI» para abrir el archivo',true);return}
    let nombres=d.disco||[];
    if(!nombres.length){
      const re=new RegExp('^'+d.tipo+'_'+foFecha(d)+'(_\\d+)?\\.(pdf|png|jpe?g)$','i');
      for await(const n of dir.keys())if(re.test(n))nombres.push(n);
      nombres.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      idx=nombres.length-1;
      if(nombres.length>1)toast('Hay '+nombres.length+' archivos de este tipo y fecha: revise que sea el correcto',true);
    }
    const n=nombres[idx]||nombres[0];
    if(!n){toast('No hay copia en Legalizacion_Permisos: vuelva a subir el archivo una vez',true);return}
    const url=URL.createObjectURL(await (await dir.getFileHandle(n)).getFile());
    if(!window.open(url,'_blank')){const a=document.createElement('a');a.href=url;a.download=n;a.click()}
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(e){toast('No se pudo abrir desde el disco: '+e.message,true)}
}
async function svFormal(){
  if(!activeCli){toast('Seleccione cliente',true);return}
  const tipo=document.getElementById('foTipo').value;
  const num=document.getElementById('foNum').value.trim();
  let entidad=document.getElementById('foEntidad').value.trim();
  if(!entidad&&tipo.startsWith('SRI'))entidad='Servicio de Rentas Internas (SRI)';
  const emision=document.getElementById('foEmision').value;
  const vence=document.getElementById('foVence').value;
  const estado=document.getElementById('foEstado').value;
  const obs=document.getElementById('foObs').value;
  const editId=(document.getElementById('foEditId')?.value||'').trim();
  const archivos=_foPending.map(a=>({name:a.name,size:a.size,type:a.type,data:a.data}));
  if(!tipo){toast('Seleccione tipo de documento',true);return}
  if(!activeCli.contData.formalizacion)activeCli.contData.formalizacion=[];
  if(editId){
    const d=activeCli.contData.formalizacion.find(x=>String(x.id)===String(editId));
    if(!d){toast('Documento no encontrado',true);return}
    d.tipo=tipo;d.num=num;d.entidad=entidad;d.emision=emision;d.vence=vence;d.estado=estado;d.obs=obs;
    // Si hay archivos nuevos en cola, reemplazan; si cola vacía, se conservan los existentes
    if(archivos.length){
      d.archivos=archivos;d.archivo=archivos[0]||null;
    }
    d.updatedAt=new Date().toISOString();
    bit('Editó permiso',(FO_LABELS[tipo]||tipo)+' '+(num||''));
    try{sv()}catch(e){toast('No se pudo guardar',true);return}
    resetFormalForm();rFormal();toast('Documento actualizado');
    await foCopiarADisco(activeCli,d,archivos);
    return;
  }
  const id=nId(activeCli.contData.formalizacion);
  activeCli.contData.formalizacion.push({
    id,tipo,num,entidad,emision,vence,estado,obs,
    archivos,archivo:archivos[0]||null,
    createdAt:new Date().toISOString()
  });
  bit('Legalización permiso',(FO_LABELS[tipo]||tipo)+' '+(num||'')+' · '+archivos.length+' arch.');
  try{sv()}catch(e){toast('No se pudo guardar (¿archivos muy pesados?)',true);return}
  resetFormalForm();rFormal();
  toast('Documento guardado'+(archivos.length?' · '+archivos.length+' archivo(s)':''));
  await foCopiarADisco(activeCli,activeCli.contData.formalizacion[activeCli.contData.formalizacion.length-1],archivos);
}
function resetFormalForm(){
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v}
  set('foEditId','');set('foNum','');set('foEntidad','');set('foObs','');set('foEmision','');set('foVence','');
  set('foTipo','PATENTE');set('foEstado','VIGENTE');
  foClearPending();
  const t=document.getElementById('foFormTitle');if(t)t.textContent='Registrar documento / permiso';
  const bt=document.getElementById('foBtnSaveTxt');if(bt)bt.textContent='Guardar documento';
  const c=document.getElementById('foBtnCancel');if(c)c.classList.add('hidden');
  const hint=document.getElementById('foFilesHint');
  if(hint)hint.textContent='0 / 5 archivos · PDF, JPG, PNG · En edición, si no elige archivos se conservan los actuales';
}
function editFormal(id){
  if(!activeCli)return;
  const d=(activeCli.contData.formalizacion||[]).find(x=>String(x.id)===String(id));
  if(!d){toast('Documento no encontrado',true);return}
  document.getElementById('foEditId').value=d.id;
  document.getElementById('foTipo').value=d.tipo||'OTRO';
  document.getElementById('foNum').value=d.num||'';
  document.getElementById('foEntidad').value=d.entidad||'';
  document.getElementById('foEmision').value=d.emision||'';
  document.getElementById('foVence').value=d.vence||'';
  document.getElementById('foEstado').value=d.estado||'VIGENTE';
  document.getElementById('foObs').value=d.obs||'';
  // Cargar archivos existentes en la cola para poder quitar/agregar
  const archs=_archivosDe(d);
  _foPending=archs.map(a=>({name:a.name,size:a.size,type:a.type,data:a.data}));
  foRenderPending();
  const t=document.getElementById('foFormTitle');if(t)t.textContent='Editar documento / permiso';
  const bt=document.getElementById('foBtnSaveTxt');if(bt)bt.textContent='Actualizar documento';
  const c=document.getElementById('foBtnCancel');if(c)c.classList.remove('hidden');
  // Scroll al formulario
  document.getElementById('sec-cFormal')?.querySelector('.panel')?.scrollIntoView({behavior:'smooth',block:'start'});
  toast('Editando: '+(FO_LABELS[d.tipo]||d.tipo)+' '+(d.num||''));
}
function _archivosDe(d){
  if(d.archivos&&d.archivos.length)return d.archivos.filter(Boolean);
  if(d.archivo&&d.archivo.data)return [d.archivo];
  return [];
}
function rFormal(){
  if(!activeCli)return;
  if(!activeCli.contData.formalizacion)activeCli.contData.formalizacion=[];
  const list=activeCli.contData.formalizacion;
  const hoy=new Date().toISOString().slice(0,10);
  const vigentes=list.filter(x=>x.estado==='VIGENTE'&&(!x.vence||x.vence>=hoy)).length;
  const porVencer=list.filter(x=>x.vence&&x.vence>=hoy&&x.vence<=new Date(Date.now()+30*864e5).toISOString().slice(0,10)).length;
  const vencidos=list.filter(x=>x.estado==='VENCIDO'||(x.vence&&x.vence<hoy)).length;
  const kpis=document.getElementById('foKpis');
  if(kpis)kpis.innerHTML=`
    <div class="card-s"><div class="num">${list.length}</div><div class="lbl">Documentos</div></div>
    <div class="card-s"><div class="num text-emerald-700">${vigentes}</div><div class="lbl">Vigentes</div></div>
    <div class="card-s"><div class="num text-amber-600">${porVencer}</div><div class="lbl">Por vencer (30 d)</div></div>
    <div class="card-s"><div class="num text-red-600">${vencidos}</div><div class="lbl">Vencidos</div></div>`;
  const tb=document.getElementById('foTabla');if(!tb)return;
  tb.innerHTML=list.slice().reverse().map(d=>{
    const st=d.estado==='VIGENTE'?'b-ok':d.estado==='VENCIDO'?'b-e':d.estado==='EN_TRAMITE'?'b-w':'b-i';
    const archs=_archivosDe(d);
    const archBtns=archs.length
      ?`<button type="button" class="btn btn-o btn-sm" onclick="previsualizarFormal(${d.id},0)" title="Vista previa"><i class="fas fa-eye"></i> ${archs.length}</button>`
      :(d.disco&&d.disco.length
        ?d.disco.map((n,i)=>`<button type="button" class="btn btn-o btn-sm" onclick="previsualizarFormal(${d.id},${i})" title="${n}">📁 ${i+1}</button>`).join(' ')
        :'<span class="text-slate-400 text-xs">Sin archivo</span>');
    return`<tr class="hover:bg-slate-50">
      <td class="text-xs font-semibold">${FO_LABELS[d.tipo]||d.tipo}</td>
      <td class="text-xs font-mono">${d.num||'—'}</td>
      <td class="text-xs">${d.entidad||'—'}</td>
      <td class="text-xs">${d.emision||'—'}</td>
      <td class="text-xs">${d.vence||'—'}</td>
      <td><span class="badge ${st}">${d.estado}</span></td>
      <td>${archBtns}</td>
      <td class="whitespace-nowrap">
        <button type="button" class="btn btn-o btn-sm" onclick="previsualizarFormal(${d.id},0)" title="Ver"><i class="fas fa-eye"></i></button>
        <button type="button" class="btn btn-o btn-sm" onclick="editFormal(${d.id})" title="Editar"><i class="fas fa-pen"></i></button>
        <button type="button" class="btn btn-d btn-sm" onclick="delFormal(${d.id})" title="Eliminar"><i class="fas fa-trash"></i></button>
      </td></tr>`;
  }).join('')||'<tr><td colspan=8 class="text-slate-400 text-sm py-6 text-center">Sin documentos. Registre permisos SRI, patentes u otros.</td></tr>';
  // bind tipo change once
  const sel=document.getElementById('foTipo');
  if(sel&&!sel.dataset.bound){sel.dataset.bound='1';sel.addEventListener('change',foOnTipoChange)}
}
function previsualizarFormal(id, idx){
  const d=(activeCli.contData.formalizacion||[]).find(x=>String(x.id)===String(id));
  if(!d){toast('Documento no encontrado',true);return}
  const enMem=_archivosDe(d)[+idx||0];
  if(!enMem||!enMem.data){foAbrirDesdeDisco(d,+idx||0);return}
  if(!d.archivos||!d.archivos.length)d.archivos=_archivosDe(d).slice();
  const archs=(d.archivos||[]).filter(Boolean);
  if(!archs.length){toast('Este registro no tiene archivos adjuntos',true);return}
  idx=Math.max(0,Math.min(+idx||0,archs.length-1));
  const f=archs[idx];
  if(!f||!f.data){toast('Archivo dañado o vacío',true);return}
  let modal=document.getElementById('foPreviewModal');
  if(!modal){
    modal=document.createElement('div');
    modal.id='foPreviewModal';
    modal.className='modal-bg';
    modal.innerHTML=`<div class="modal-box max-w-4xl" style="max-height:92vh" onclick="event.stopPropagation()">
      <div class="flex justify-between items-center mb-3">
        <h3 class="font-bold text-navy-900" id="foPrevTitle">Vista previa</h3>
        <button type="button" class="btn btn-o btn-sm" onclick="cerrarPreviewFormal()"><i class="fas fa-times"></i></button>
      </div>
      <div id="foPrevNav" class="flex flex-wrap gap-1 mb-2"></div>
      <div id="foPrevBody" class="bg-slate-100 rounded-lg border overflow-auto" style="min-height:320px;max-height:65vh"></div>
      <div class="flex flex-wrap gap-2 mt-3">
        <button type="button" class="btn btn-o btn-sm" id="foPrevDownload"><i class="fas fa-download"></i> Descargar este</button>
        <button type="button" class="btn btn-d btn-sm" id="foPrevDelete"><i class="fas fa-trash"></i> Eliminar este archivo</button>
        <button type="button" class="btn btn-n btn-sm" onclick="cerrarPreviewFormal()">Cerrar</button>
      </div>
    </div>`;
    modal.onclick=function(e){if(e.target===modal)cerrarPreviewFormal()};
    document.body.appendChild(modal);
  }
  // ensure delete button exists if modal was old HTML
  if(!document.getElementById('foPrevDelete')){
    const row=document.getElementById('foPrevDownload')?.parentElement;
    if(row){const b=document.createElement('button');b.type='button';b.id='foPrevDelete';b.className='btn btn-d btn-sm';b.innerHTML='<i class="fas fa-trash"></i> Eliminar este archivo';row.insertBefore(b,row.lastChild)}
  }
  const body=document.getElementById('foPrevBody');
  const title=document.getElementById('foPrevTitle');
  const nav=document.getElementById('foPrevNav');
  const dl=document.getElementById('foPrevDownload');
  const delBtn=document.getElementById('foPrevDelete');
  const label=(typeof FO_LABELS!=='undefined'&&FO_LABELS[d.tipo])?FO_LABELS[d.tipo]:d.tipo;
  title.textContent=label+' · '+(d.num||'s/n')+' — '+(f.name||('Archivo '+(idx+1)))+' ('+(idx+1)+'/'+archs.length+')';
  nav.innerHTML=archs.map((a,i)=>`<button type="button" class="btn btn-sm ${i===idx?'btn-n':'btn-o'}" onclick="previsualizarFormal(${id},${i})">${i+1}. ${((a.name||'Archivo')+'').slice(0,18)}</button>`).join('');
  const tipo=(f.type||'').toLowerCase();
  const data=f.data;
  if(tipo.includes('pdf')||/\.pdf$/i.test(f.name||'')){
    body.innerHTML=`<iframe src="${data}" class="w-full border-0 rounded bg-white" style="height:62vh" title="PDF"></iframe>`;
  }else if(tipo.includes('image')||/\.(png|jpe?g|gif|webp)$/i.test(f.name||'')){
    body.innerHTML=`<div class="flex justify-center p-4"><img src="${data}" alt="" class="max-w-full max-h-[60vh] object-contain rounded shadow"/></div>`;
  }else{
    body.innerHTML=`<div class="p-8 text-center text-slate-500"><i class="fas fa-file text-3xl mb-2 opacity-40"></i><p>Sin vista previa.</p></div>`;
  }
  if(dl)dl.onclick=function(){const a=document.createElement('a');a.href=data;a.download=f.name||('doc_'+d.tipo);a.click()};
  if(delBtn)delBtn.onclick=function(){eliminarArchivoFormal(id, idx)};
  modal.classList.remove('hidden');
}
function eliminarArchivoFormal(docId, idx){
  if(!activeCli)return;
  const d=(activeCli.contData.formalizacion||[]).find(x=>String(x.id)===String(docId));
  if(!d){toast('Documento no encontrado',true);return}
  if(!d.archivos||!d.archivos.length)d.archivos=_archivosDe(d).slice();
  if(!d.archivos.length){toast('No hay archivos',true);return}
  const nombre=d.archivos[idx]?.name||('#'+(+idx+1));
  if(!confirm('¿Eliminar solo el archivo «'+nombre+'»?\nEl documento y los demás archivos se conservan.'))return;
  d.archivos.splice(idx,1);
  d.archivo=d.archivos[0]||null;
  d.updatedAt=new Date().toISOString();
  bit('Eliminó archivo permiso',(d.tipo||'')+' · '+nombre);
  sv();
  rFormal();
  if(d.archivos.length){
    previsualizarFormal(docId, Math.min(idx, d.archivos.length-1));
    toast('Archivo eliminado · quedan '+d.archivos.length);
  }else{
    cerrarPreviewFormal();
    toast('Archivo eliminado · documento sin archivos');
  }
}
function cerrarPreviewFormal(){
  const modal=document.getElementById('foPreviewModal');
  if(modal)modal.classList.add('hidden');
  const body=document.getElementById('foPrevBody');
  if(body)body.innerHTML='';
}
function descargarFormal(id){
  const d=(activeCli.contData.formalizacion||[]).find(x=>x.id==id);
  if(!d){toast('Sin documento',true);return}
  const archs=_archivosDe(d);
  if(!archs.length){toast('Sin archivo',true);return}
  if(archs.length===1){const a=document.createElement('a');a.href=archs[0].data;a.download=archs[0].name||('doc_'+d.tipo+'.pdf');a.click()}
  else previsualizarFormal(id,0);
}
function delFormal(id){
  if(!confirm('¿Eliminar este documento y sus archivos?'))return;
  activeCli.contData.formalizacion=activeCli.contData.formalizacion.filter(x=>String(x.id)!==String(id));
  bit('Eliminó permiso/doc',String(id));
  const editId=document.getElementById('foEditId')?.value;
  if(editId&&String(editId)===String(id))resetFormalForm();
  sv();rFormal();toast('Documento eliminado');
}




/* ========== CALENDARIO OBLIGACIONES + BACKUP + VALIDACIÓN FIRMA ========== */
function novenoDigitoRuc(ruc){
  // Calendario SRI: 9.º dígito del RUC (posición 9, índice 8) determina día máximo de declaración
  const s=String(ruc||'').replace(/\D/g,'');
  if(s.length>=9)return +s[8]; // 9.º dígito (1-based)
  if(s.length>=1)return +s[s.length-1];
  return 0;
}
function ultimoDigitoRuc(ruc){return novenoDigitoRuc(ruc)} // compat
function diaVencIvaPorRuc(ruc){
  // Calendario oficial SRI (declaraciones mensuales IVA / retenciones) por 9.º dígito RUC
  // 1→10, 2→12, 3→14, 4→16, 5→18, 6→20, 7→22, 8→24, 9→26, 0→28
  const d=novenoDigitoRuc(ruc);
  const map={1:10,2:12,3:14,4:16,5:18,6:20,7:22,8:24,9:26,0:28};
  return map[d]!==undefined?map[d]:28;
}
function infoCalendarioSri(ruc){
  const d9=novenoDigitoRuc(ruc);
  const dia=diaVencIvaPorRuc(ruc);
  return{d9,dia,texto:'9.º dígito RUC = '+d9+' → plazo máximo día '+dia+' de cada mes (calendario SRI)'};
}

function mostrarInfoCalSri(){
  if(!activeCli)return;
  const info=infoCalendarioSri(activeCli.ident);
  let box=document.getElementById('calSriInfo');
  if(!box){
    const panel=document.querySelector('#sec-cCal .panel');
    if(panel){
      box=document.createElement('div');
      box.id='calSriInfo';
      box.className='mb-3 p-3 rounded-lg bg-blue-50 border border-blue-100 text-sm text-blue-900';
      panel.insertBefore(box, panel.firstChild);
    }
  }
  if(box){
    box.innerHTML=`<i class="fas fa-calendar-check text-blue-600 mr-1"></i> <b>Calendario SRI</b> — Cliente <b>${activeCli.ident}</b>: ${info.texto}. 
      Las obligaciones de IVA (F104) y retenciones (F103) se generan con fecha límite el día <b>${info.dia}</b> del mes siguiente al período.`;
  }
}

function generarObligacionesMes(){
  if(!activeCli)return;
  const mes=+document.getElementById('calMes').value||(new Date().getMonth()+1);
  const anio=+document.getElementById('calAnio').value||new Date().getFullYear();
  if(!activeCli.contData.obligaciones)activeCli.contData.obligaciones=[];
  const diaIva=diaVencIvaPorRuc(activeCli.ident);
  const fechaIva=`${anio}-${String(mes).padStart(2,'0')}-${String(Math.min(diaIva,28)).padStart(2,'0')}`;
  const infoSri=infoCalendarioSri(activeCli.ident);
  const items=[
    {titulo:'Declaración IVA (F104)',tipo:'Tributario SRI',fecha:fechaIva,prioridad:'Alta',detalle:(infoCalendarioSri(activeCli.ident).texto)},
    {titulo:'Retenciones F103 (si aplica)',tipo:'Tributario SRI',fecha:fechaIva,prioridad:'Alta',detalle:'Declaración de retenciones del período'},
  ];
  if(/RIMPE|Persona Natural|General/i.test(activeCli.regimen||'')){
    // anticipo / renta anual en marzo-abril orientativo
    if(mes===3||mes===4) items.push({titulo:'Impuesto a la Renta / anticipos',tipo:'Tributario SRI',fecha:`${anio}-${String(mes).padStart(2,'0')}-15`,prioridad:'Alta',detalle:'F102/F101 según régimen'});
  }
  items.push({titulo:'Planillas IESS (si hay nómina)',tipo:'IESS',fecha:`${anio}-${String(mes).padStart(2,'0')}-15`,prioridad:'Media',detalle:'Aportes y planillas mensuales'});
  // Formalización por vencer
  (activeCli.contData.formalizacion||[]).forEach(f=>{
    if(f.vence){
      const vm=+f.vence.slice(5,7),vy=+f.vence.slice(0,4);
      if(vm===mes&&vy===anio) items.push({titulo:'Vence: '+(f.tipo||'Permiso')+' '+(f.num||''),tipo:'Formalización',fecha:f.vence,prioridad:'Alta',detalle:f.entidad||''});
    }
  });
  // Firma P12
  const fp=activeCli.contData.firmaP12;
  if(fp&&fp.caduc){
    const vm=+fp.caduc.slice(5,7),vy=+fp.caduc.slice(0,4);
    if(vm===mes&&vy===anio) items.push({titulo:'Caduca firma electrónica P12',tipo:'Tributario SRI',fecha:fp.caduc,prioridad:'Alta',detalle:fp.name||''});
  }
  let added=0;
  items.forEach(it=>{
    const exists=activeCli.contData.obligaciones.some(o=>o.titulo===it.titulo&&o.fecha===it.fecha);
    if(!exists){activeCli.contData.obligaciones.push({id:nId(activeCli.contData.obligaciones),...it,estado:'PENDIENTE',origen:'auto'});added++}
  });
  sv();rCalendario();toast(added?'Se generaron '+added+' obligaciones':'No hay nuevas obligaciones para el mes');
}
function svObligManual(){document.getElementById('calManualBox').classList.toggle('hidden')}
function confirmarObligManual(){
  const titulo=document.getElementById('obTitulo').value.trim();
  const fecha=document.getElementById('obFecha').value;
  if(!titulo||!fecha){toast('Título y fecha obligatorios',true);return}
  if(!activeCli.contData.obligaciones)activeCli.contData.obligaciones=[];
  activeCli.contData.obligaciones.push({
    id:nId(activeCli.contData.obligaciones),titulo,fecha,
    tipo:document.getElementById('obTipo').value,prioridad:document.getElementById('obPrioridad').value,
    detalle:document.getElementById('obDetalle').value,estado:'PENDIENTE',origen:'manual'
  });
  sv();rCalendario();document.getElementById('calManualBox').classList.add('hidden');
  document.getElementById('obTitulo').value='';toast('Obligación registrada');
}
function rCalendario(){
  if(!activeCli)return;
  ensure(activeCli);
  const sel=document.getElementById('calMes');
  if(sel&&!sel.options.length){
    ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].forEach((m,i)=>{
      const o=document.createElement('option');o.value=i+1;o.textContent=m;if(i===new Date().getMonth())o.selected=true;sel.appendChild(o);
    });
  }
  const mes=+document.getElementById('calMes')?.value||(new Date().getMonth()+1);
  const anio=+document.getElementById('calAnio')?.value||new Date().getFullYear();
  const pref=anio+'-'+String(mes).padStart(2,'0');
  const hoy=new Date().toISOString().slice(0,10);
  let list=(activeCli.contData.obligaciones||[]).filter(o=>o.fecha&&o.fecha.startsWith(pref));
  list.sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const pend=list.filter(o=>o.estado!=='CUMPLIDA').length;
  const venc=list.filter(o=>o.estado!=='CUMPLIDA'&&o.fecha<hoy).length;
  const prox=list.filter(o=>o.estado!=='CUMPLIDA'&&o.fecha>=hoy&&o.fecha<=new Date(Date.now()+7*864e5).toISOString().slice(0,10)).length;
  const k=document.getElementById('calKpis');
  if(k)k.innerHTML=`
    <div class="card-s"><div class="num">${list.length}</div><div class="lbl">En el mes</div></div>
    <div class="card-s"><div class="num">${pend}</div><div class="lbl">Pendientes</div></div>
    <div class="card-s" style="border-top-color:#f59e0b"><div class="num">${prox}</div><div class="lbl">Próx. 7 días</div></div>
    <div class="card-s" style="border-top-color:#dc2626"><div class="num">${venc}</div><div class="lbl">Vencidas</div></div>`;
  if(window.JV_AVISO_IVA_2027)window.JV_AVISO_IVA_2027(k,activeCli,anio,mes);
  document.getElementById('calTabla').innerHTML=list.map(o=>{
    const atrasada=o.estado!=='CUMPLIDA'&&o.fecha<hoy;
    const pr=o.prioridad==='Alta'?'b-e':o.prioridad==='Media'?'b-w':'b-i';
    const st=o.estado==='CUMPLIDA'?'b-ok':atrasada?'b-e':'b-w';
    return`<tr class="${atrasada?'bg-red-50':''}">
      <td class="font-mono text-xs">${o.fecha}</td>
      <td><div class="font-medium text-sm">${o.titulo}</div><div class="text-xs text-slate-500">${o.detalle||''}</div></td>
      <td class="text-xs">${o.tipo}</td>
      <td><span class="badge ${pr}">${o.prioridad}</span></td>
      <td><span class="badge ${st}">${atrasada&&o.estado!=='CUMPLIDA'?'VENCIDA':o.estado}</span></td>
      <td class="whitespace-nowrap">
        ${o.estado!=='CUMPLIDA'?`<button class="btn btn-s btn-sm" onclick="cumplirOblig(${o.id})"><i class="fas fa-check"></i></button>`:''}
        <button class="btn btn-d btn-sm" onclick="delOblig(${o.id})"><i class="fas fa-trash"></i></button>
      </td></tr>`;
  }).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin obligaciones este mes. Use “Generar obligaciones del mes”.</td></tr>';
  // alert on dashboard
  const alertBox=document.getElementById('cliObligAlert');
  if(alertBox){
    const urg=(activeCli.contData.obligaciones||[]).filter(o=>o.estado!=='CUMPLIDA'&&o.fecha<=new Date(Date.now()+7*864e5).toISOString().slice(0,10));
    if(urg.length){
      alertBox.innerHTML=`<div class="low-alert"><b><i class="fas fa-bell"></i> ${urg.length} obligación(es) por cumplir en 7 días o vencidas</b>
        <ul class="mt-1 ml-4 list-disc text-sm">${urg.slice(0,5).map(o=>`<li>${o.fecha} — ${o.titulo}</li>`).join('')}</ul>
        <button class="btn btn-o btn-sm mt-2" onclick="navCli(null,'cCal')"><i class="fas fa-calendar"></i> Ver calendario</button></div>`;
    }else alertBox.innerHTML='';
  }
}
function cumplirOblig(id){
  const o=(activeCli.contData.obligaciones||[]).find(x=>x.id===id);if(!o)return;
  o.estado='CUMPLIDA';o.cumplidaEn=new Date().toISOString().slice(0,10);sv();rCalendario();toast('Marcada como cumplida');
}
function delOblig(id){
  if(!confirm('¿Eliminar obligación?'))return;
  activeCli.contData.obligaciones=activeCli.contData.obligaciones.filter(x=>x.id!==id);sv();rCalendario();toast('Eliminada');
}

function validarFirmaSRI(silent){
  const res={ok:false,msg:'',avisos:[]};
  if(!activeCli){res.msg='Sin cliente';return res}
  try{FirmasBridge.sync(activeCli)}catch(e){console.warn('cruce firmas',e)}   // v10.7: usar la firma vigente de Firmas
  const f=activeCli.contData.firmaP12;
  const box=document.getElementById('p12Validacion');
  const fail=m=>{res.msg=m;if(f)f.ok=false;if(!silent&&box)box.innerHTML='<span class="text-red-600"><i class="fas fa-times-circle"></i> '+m+'</span>';return res};
  if(!f||!f.data)return fail('No hay archivo .p12 cargado');
  const pass=FirmasBridge.passDe(activeCli);
  const ver=pass?FirmasBridge.verificar(f,pass):FirmasBridge.verAlmacenada(f);   // abre el .p12 con la contraseña
  const ev=FirmasBridge.evaluar(activeCli,f,ver);
  res.avisos=ev.avisos;
  if(!ev.ok)return fail(ev.msg);
  f.ok=true;res.ok=true;res.msg=ev.msg;
  if(!silent){
    if(box)box.innerHTML='<span class="text-emerald-700"><i class="fas fa-check-circle"></i> '+ev.msg+' · Ambiente '+(f.ambiente==='2'?'Producción':'Pruebas')+'</span>'+ev.avisos.map(x=>'<div class="text-amber-700 text-xs mt-1"><i class="fas fa-exclamation-triangle"></i> '+x+'</div>').join('');
    toast('Validación OK');
  }
  return res;
}
function svRequiereFirma(){
  if(!activeCli)return;
  activeCli.contData.requiereFirma=!!document.getElementById('p12Requerida')?.checked;
  sv();toast(activeCli.contData.requiereFirma?'Se exigirá firma P12 al facturar':'Firma opcional al facturar');
}
// patch renderP12Status to sync checkbox
const _rP12=typeof renderP12Status==='function'?null:null;

function actualizarPanelBackup(){
  const fmt=s=>{try{return s?new Date(s).toLocaleString('es-EC'):'—'}catch(e){return '—'}};
  const el=id=>document.getElementById(id);
  if(el('bkLastManual'))el('bkLastManual').textContent=fmt(localStorage.getItem('jv_last_manual_backup'));
  if(el('bkLastAuto'))el('bkLastAuto').textContent=fmt(localStorage.getItem('jv_autobackup_at'));
  if(el('bkVer'))el('bkVer').textContent=String(db.version||DB_VERSION||9);
  try{
    const sz=new Blob([JSON.stringify(db)]).size;
    if(el('bkSize'))el('bkSize').textContent=(sz/1024).toFixed(1)+' KB';
  }catch(e){}
}
function crearBackup(){if(curRole==="CASHIER"){toast("Sin permiso para respaldos",true);return}if(!requerirAdmin("crear copia de seguridad"))return;
  try{
    sv();
    const payload={version:DB_VERSION||9,fecha:new Date().toISOString(),app:'JAVTEFACONSULTING ERP v6.49',data:db};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='backup_javtefa_'+new Date().toISOString().slice(0,10)+'.json';
    a.click();
    localStorage.setItem('jv_last_manual_backup',new Date().toISOString());
    const info=document.getElementById('bkInfo');
    if(info)info.textContent='Último respaldo: '+new Date().toLocaleString('es-EC')+' · '+(blob.size/1024).toFixed(1)+' KB';
    actualizarPanelBackup();
    bit('Backup','Copia de seguridad descargada');
    toast('Copia de seguridad descargada');
  }catch(e){toast('Error al crear backup: '+e.message,true)}
}
function restaurarAutoBackup(){
  var clave=prompt('AUTORIZACIÓN REQUERIDA\n\nRecuperar auto-backup reemplaza datos actuales.\nContraseña de administrador:','');
  if(clave==null){toast('Operación cancelada',true);return}
  var ok=(clave==='javtefa2026'||clave==='admin');
  try{
    var users=(db&&db.usuarios)||[];
    var admin=users.find(function(u){return String(u.user||u.usuario||'').toLowerCase()==='admin'});
    if(admin&&(admin.pass||admin.password)) ok=(clave===(admin.pass||admin.password));
  }catch(e){}
  if(!ok){toast('Contraseña incorrecta. Operación denegada.',true);return}

  const raw=localStorage.getItem('jv_autobackup');
  if(!raw){toast('No hay auto-backup guardado aún',true);return}
  if(!confirm('¿Restaurar el auto-backup semanal? Se reemplazarán los datos actuales en pantalla.'))return;
  try{
    const p=JSON.parse(raw);
    const data=p.data||p;
    db=migrateDb(data);
    sv();
    bit('Restauró auto-backup',localStorage.getItem('jv_autobackup_at')||'');
    toast('Auto-backup restaurado. Recargando…');
    setTimeout(()=>location.reload(),600);
  }catch(e){toast('Auto-backup inválido',true)}
}
function restaurarBackup(){
  const f=document.getElementById('bkFile')?.files?.[0];
  if(!f){toast('Seleccione un archivo JSON',true);return}
  // Autorización obligatoria: solo admin / supervisor con contraseña
  var rol=(typeof user==='function'?String(user()):'')|| (document.getElementById('hdrUser')||{}).textContent||'';
  var clave=prompt('AUTORIZACIÓN REQUERIDA\n\nRestaurar un respaldo reemplaza TODOS los datos del ERP.\nIngrese la contraseña de administrador para continuar:','');
  if(clave==null){toast('Restauración cancelada',true);return}
  var ok=false;
  try{
    // Validar contra usuarios del despacho o clave demo admin
    var users=(db&&db.usuarios)||[];
    var admin=users.find(function(u){return String(u.user||u.usuario||'').toLowerCase()==='admin'});
    if(admin&&(admin.pass||admin.password)){
      ok=(clave===(admin.pass||admin.password));
    } else {
      ok=(clave==='javtefa2026'||clave==='admin');
    }
  }catch(e){ ok=(clave==='javtefa2026'); }
  if(!ok){toast('Contraseña incorrecta. Restauración denegada.',true);bit('Restore DENEGADO','Intento fallido desde '+rol);return}
  if(!confirm('¿Confirma RESTAURAR el respaldo "'+f.name+'"?\n\nSe reemplazarán TODOS los datos actuales. Esta acción no se puede deshacer.'))return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const payload=JSON.parse(reader.result);
      const data=payload.data||payload;
      if(!data.clientes){toast('Archivo no válido',true);return}
      db=data;
      (db.clientes||[]).forEach(c=>{if(!c.contData)c.contData=ctBase();ensure(c)});
      sv();
      bit('Restore AUTORIZADO','Restauración desde '+f.name+' por '+rol);
      toast('Respaldo restaurado correctamente (autorizado)');
      initFirm();
      mostrarEstadoBackup();
    }catch(e){toast('Error al leer backup: '+e.message,true)}
  };
  reader.readAsText(f);
}
function mostrarEstadoBackup(){
  const el=document.getElementById('bkStatus');if(!el)return;
  let size=0;try{size=(localStorage.getItem(SK)||'').length}catch(e){}
  el.innerHTML=`<p>Clientes: <b>${(db.clientes||[]).length}</b></p>
    <p>Almacenamiento local: <b>${(size/1024).toFixed(1)} KB</b></p>
    <p>Clave: <code>${SK}</code></p>
    <p class="text-xs text-slate-400 mt-1">Los datos persisten al cerrar el navegador. Use copias de seguridad periódicas.</p>`;
}

function fillEmp(selId){
  if(!activeCli)return;
  const s=document.getElementById(selId);if(!s)return;
  const emps=(activeCli.contData.empleados||[]).filter(e=>(e.estado||'ACTIVO')==='ACTIVO');
  const cur=s.value;
  s.innerHTML='<option value="">— Seleccionar empleado —</option>'+emps.map(e=>`<option value="${e.id}">${e.nom}${e.cedula?' ('+e.cedula+')':''}</option>`).join('')||'<option value="">Sin empleados</option>';
  if(cur)s.value=cur;
}
function fillPayEmp(){
  if(!activeCli)return;
  const s=document.getElementById('payEmp');if(!s)return;
  const emps=(activeCli.contData.empleados||[]).filter(e=>(e.estado||'ACTIVO')==='ACTIVO');
  const cur=s.value;
  s.innerHTML='<option value="">— Seleccionar —</option>'+emps.map(e=>`<option value="${e.id}">${e.nom} · $${Number(e.sueldo).toFixed(2)}</option>`).join('');

  if(cur)s.value=cur;
}
function resetEmpForm(){
  const el=document.getElementById('nEditId');if(el)el.value='';
  ['nEmp','nCedula','nCargo','nTel'].forEach(i=>{const x=document.getElementById(i);if(x)x.value=''});
  const su=document.getElementById('nSueldo');if(su)su.value=SBU;
  const he=document.getElementById('nHoraEnt');if(he)he.value='08:00';
  const hs=document.getElementById('nHoraSal');if(hs)hs.value='17:00';
  const st=document.getElementById('nEstado');if(st)st.value='ACTIVO';
  const fi=document.getElementById('nFIngreso');if(fi)fi.value=new Date().toISOString().slice(0,10);
  const bt=document.getElementById('nBtnTxt');if(bt)bt.textContent='Guardar empleado';
  const bc=document.getElementById('nBtnCancel');if(bc)bc.classList.add('hidden');
}
function svEmp(){
  if(!activeCli){toast('Seleccione un cliente primero',true);return}
  if(!activeCli.contData)activeCli.contData=ctBase();
  if(!Array.isArray(activeCli.contData.empleados))activeCli.contData.empleados=[];
  const nom=(document.getElementById('nEmp')?.value||'').trim();
  const cedula=(document.getElementById('nCedula')?.value||'').trim();
  const cargo=(document.getElementById('nCargo')?.value||'').trim();
  const sueldo=+document.getElementById('nSueldo')?.value||0;
  if(!nom){toast('Ingrese el nombre del empleado',true);return}
  if(sueldo<=0){toast('Salario base debe ser mayor a 0',true);return}
  if(cedula&&cedula.length!==10){toast('Cédula debe tener 10 dígitos',true);return}
  if(cedula){
    const dup=activeCli.contData.empleados.find(x=>x.cedula===cedula&&String(x.id)!==String(document.getElementById('nEditId')?.value||''));
    if(dup){toast('Ya existe un empleado con esa cédula',true);return}
  }
  const contrato=document.getElementById('nContrato')?.value||'INDEFINIDO';
  let jornada=+document.getElementById('nJornada')?.value||40;
  let horasDia=+document.getElementById('nHorasDia')?.value||8;
  if(contrato==='PARCIAL'&&jornada>36)jornada=36;
  if(jornada>40){toast('Jornada ordinaria máx. 40 h/semana (Cód. Trabajo)',true);jornada=40}
  if(horasDia>8){toast('Jornada ordinaria máx. 8 h/día',true);horasDia=8}
  const editId=(document.getElementById('nEditId')?.value||'').trim();
  const data={
    nom,cedula,cargo,sueldo,contrato,jornadaSemanal:jornada,horasDia,
    horaEnt:document.getElementById('nHoraEnt')?.value||'08:00',
    horaSal:document.getElementById('nHoraSal')?.value||'17:00',
    fechaIngreso:document.getElementById('nFIngreso')?.value||new Date().toISOString().slice(0,10),
    estado:document.getElementById('nEstado')?.value||'ACTIVO',
    tel:document.getElementById('nTel')?.value||'',prestamos:[]
  };
  if(editId){
    const e=activeCli.contData.empleados.find(x=>String(x.id)===String(editId));
    if(e){const pr=e.prestamos||[];Object.assign(e,data);e.prestamos=pr;bit('Editó empleado',nom)}
    else{toast('Empleado no encontrado',true);return}
  }else{
    activeCli.contData.empleados.push({id:nId(activeCli.contData.empleados),...data});
    bit('Empleado nuevo',nom);
  }
  sv();
  try{syncLaboralDesdeNomina()}catch(e){}
  rNom();
  resetEmpForm();
  toast(editId?'Empleado actualizado y guardado':'Empleado registrado y guardado');
}
function editEmp(id){
  const e=activeCli.contData.empleados.find(x=>x.id===id);if(!e)return;
  document.getElementById('nEditId').value=e.id;
  document.getElementById('nEmp').value=e.nom;
  if(document.getElementById('nCedula'))document.getElementById('nCedula').value=e.cedula||'';
  document.getElementById('nCargo').value=e.cargo||'';
  document.getElementById('nSueldo').value=e.sueldo;
  if(document.getElementById('nContrato'))document.getElementById('nContrato').value=e.contrato||'INDEFINIDO';
  if(document.getElementById('nJornada'))document.getElementById('nJornada').value=e.jornadaSemanal||40;
  if(document.getElementById('nHorasDia'))document.getElementById('nHorasDia').value=e.horasDia||8;
  if(document.getElementById('nHoraEnt'))document.getElementById('nHoraEnt').value=e.horaEnt||'08:00';
  if(document.getElementById('nHoraSal'))document.getElementById('nHoraSal').value=e.horaSal||'17:00';
  if(document.getElementById('nFIngreso'))document.getElementById('nFIngreso').value=e.fechaIngreso||'';
  if(document.getElementById('nEstado'))document.getElementById('nEstado').value=e.estado||'ACTIVO';
  if(document.getElementById('nTel'))document.getElementById('nTel').value=e.tel||'';
  document.getElementById('nBtnTxt').textContent='Actualizar empleado';
  document.getElementById('nBtnCancel').classList.remove('hidden');
}
function delEmp(id){
  if(!confirm('¿Eliminar empleado?'))return;
  activeCli.contData.empleados=activeCli.contData.empleados.filter(x=>x.id!==id);
  bit('Eliminó empleado',id);sv();rNom();toast('Eliminado');
}
function rNom(){
  if(!activeCli)return;
  const emps=activeCli.contData.empleados||[];
  const nominas=activeCli.contData.nominas||[];
  const activos=emps.filter(e=>(e.estado||'ACTIVO')==='ACTIVO').length;
  const totSal=emps.filter(e=>(e.estado||'ACTIVO')==='ACTIVO').reduce((s,e)=>s+(+e.sueldo||0),0);
  const totIess=+(totSal*IESS_PERS).toFixed(2);
  const kpis=document.getElementById('nomKpis');
  if(kpis)kpis.innerHTML=`
    <div class="card-s"><div class="num">${activos}</div><div class="lbl">Empleados activos</div></div>
    <div class="card-s"><div class="num">${fM(totSal)}</div><div class="lbl">Masa salarial</div></div>
    <div class="card-s"><div class="num">${fM(totIess)}</div><div class="lbl">IESS personal estimado</div></div>
    <div class="card-s"><div class="num">${nominas.length}</div><div class="lbl">Nóminas pagadas</div></div>`;
  const list=document.getElementById('employeesList');
  if(list)list.innerHTML=emps.length?emps.map(e=>`
    <div class="flex justify-between items-center py-1.5 border-b border-slate-100 text-sm">
      <div><span class="font-medium">${e.nom}</span><span class="text-xs text-slate-500 block">${e.cargo||'—'} · ${e.cedula||''}</span></div>
      <div class="text-right"><span class="font-semibold">${fM(e.sueldo)}</span>
        <div class="mt-0.5"><button class="btn btn-o btn-sm" onclick="editEmp(${e.id})"><i class="fas fa-edit"></i></button>
        <button class="btn btn-d btn-sm" onclick="delEmp(${e.id})"><i class="fas fa-trash"></i></button></div>
      </div>
    </div>`).join(''):'<p class="text-slate-400 text-xs py-2">Sin empleados registrados</p>';
  fillPayEmp();
  const hist=document.getElementById('histNomina');
  if(hist)hist.innerHTML=nominas.slice().reverse().map(n=>`<tr>
    <td>${n.fecha}</td><td>${n.empleadoNombre}</td><td>${n.periodo||'Mensual'}</td>
    <td>${fM(n.totalIngresos)}</td><td>${fM(n.iess)}</td><td>${fM((n.prestamos||0)+(n.otrosDescuentos||0))}</td>
    <td class="font-semibold">${fM(n.neto)}</td><td>${fM(n.iessPat||0)}</td>
    <td><button class="btn btn-o btn-sm" onclick="verRolPDF(${n.id})" title="PDF rol"><i class="fas fa-file-pdf text-red-500"></i></button></td>
  </tr>`).join('')||'<tr><td colspan=9 class="text-slate-400 text-sm">Sin nóminas pagadas</td></tr>';
}
function cargarDatosNomina(){
  if(!activeCli)return;
  const empId=document.getElementById('payEmp')?.value;
  const e=(activeCli.contData.empleados||[]).find(x=>String(x.id)===String(empId));
  if(!e){calcNomina();return}
  if(document.getElementById('payPrestamo'))document.getElementById('payPrestamo').value=0;
  const fechaPago=document.getElementById('payFecha')?.value||new Date().toISOString().slice(0,10);
  const derechoFondo=tieneDerechoFondosReserva(e, fechaPago);
  // Sugerir décimos mensuales por defecto (mensualización) y fondos si aplica
  const d3=document.getElementById('payDec3');
  const d4=document.getElementById('payDec4');
  const ff=document.getElementById('payFondo');
  if(d3&&!d3.dataset.userTouched)d3.checked=true;
  if(d4&&!d4.dataset.userTouched)d4.checked=true;
  if(ff){if(!ff.dataset.userTouched)ff.checked=derechoFondo}
  calcNomina();
}
function validarHorasExtras(){
  const empId=document.getElementById('payEmp')?.value;
  const e=(activeCli?.contData?.empleados||[]).find(x=>String(x.id)===String(empId));
  const h100=+document.getElementById('payH100')?.value||0;
  const h50=+document.getElementById('payH50')?.value||0;
  const h25=+document.getElementById('payH25')?.value||0;
  const total=h100+h50+h25;
  const alert=document.getElementById('payHeAlert');
  let msgs=[];
  // Límites legales generales
  if(total>HE_MAX_SEM)msgs.push('Total extras ('+total+'h) supera el máximo legal de '+HE_MAX_SEM+' h/semana.');
  // Estimación por día si período mensual
  const dias=+document.getElementById('payDias')?.value||30;
  const semanas=Math.max(1,dias/7);
  if(total/semanas>HE_MAX_SEM)msgs.push('Promedio semanal de extras supera '+HE_MAX_SEM+' h.');
  if(e){
    if(e.contrato==='POR_HORAS')msgs.push('Contrato por horas: revise si las extras aplican según jornada pactada.');
    if(e.contrato==='PARCIAL')msgs.push('Jornada parcial: extras solo sobre la jornada pactada ('+(e.jornadaSemanal||'')+' h/sem).');
    if(e.contrato==='APRENDIZAJE')msgs.push('Aprendices/pasantes: horas extras restringidas por normativa.');
  }
  // 25% no es el recargo general del Cód. Trabajo (50% y 100%); se mantiene por convenio
  if(h25>0)msgs.push('Recargo 25%: use solo si existe convenio/autorización; la regla general es 50% suplementaria y 100% extraordinaria.');
  if(alert){
    if(msgs.length){alert.classList.remove('hidden');alert.innerHTML='<i class="fas fa-exclamation-triangle"></i> '+msgs.join(' · ')}
    else{alert.classList.add('hidden');alert.innerHTML=''}
  }
  return msgs;
}
function valorHoraEmpleado(e){
  // Valor hora ordinaria: sueldo mensual / (jornada semanal * 52 / 12) ≈ sueldo / (jornada*4.333)
  const j=+(e.jornadaSemanal||40);
  const horasMes=j*(52/12); // ~173.33 para 40h
  return +((+e.sueldo||0)/Math.max(horasMes,1)).toFixed(6);
}
function calcNomina(){
  const empId=document.getElementById('payEmp')?.value;
  const e=(activeCli?.contData?.empleados||[]).find(x=>String(x.id)===String(empId));
  const dias=+document.getElementById('payDias')?.value||30;
  let h100=+document.getElementById('payH100')?.value||0;
  let h50=+document.getElementById('payH50')?.value||0;
  let h25=+document.getElementById('payH25')?.value||0;
  const com=+document.getElementById('payCom')?.value||0;
  const bono=+document.getElementById('payBono')?.value||0;
  const prest=+document.getElementById('payPrestamo')?.value||0;
  const otras=+document.getElementById('payOtras')?.value||0;
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v};
  if(!e){['nBase','nVHora','nPExtras','nExtra','nDec3','nDec4','nFondo','nIngresos','nIessP','nIessPat','nDed','nNeto'].forEach(id=>set(id,'$0.00'));return}
  validarHorasExtras();
  const fechaPago=document.getElementById('payFecha')?.value||new Date().toISOString().slice(0,10);
  const anios=antiguedadAnios(e.fechaIngreso, fechaPago);
  const mesesAnio=mesesTrabajadosEnAnio(e.fechaIngreso, new Date(fechaPago).getFullYear());
  // Décimos: si el check está marcado se paga la cuota mensualizada; el valor es proporcional a meses del año si ingreso reciente
  // Décimo 3º mensualizado ≈ remuneración/12 (proporcional si no trabajó el año completo se ajusta al acumular; aquí cuota mes)
  // Décimo 4º mensualizado ≈ SBU/12 (proporcional a días del período)
  const elD3=document.getElementById('payDec3');
  const elD4=document.getElementById('payDec4');
  const elF=document.getElementById('payFondo');
  // Auto-marcar fondos si ≥1 año (solo sugiere una vez al cargar empleado)
  const derechoFondo=tieneDerechoFondosReserva(e, fechaPago);
  const hasDec3=!!elD3?.checked;
  const hasDec4=!!elD4?.checked;
  const hasFondo=!!elF?.checked;
  // Proporción del mes (días trabajados / 30)
  const propMes=Math.min(1, dias/30);
  // Proporción del año para referencia
  const propAnio=Math.min(1, mesesAnio/12);
  const sueldoProp=+((+e.sueldo||0)*propMes).toFixed(2);
  const vHora=valorHoraEmpleado(e);
  const p100=+(h100*vHora*HE_RECARGO.h100).toFixed(2);
  const p50=+(h50*vHora*HE_RECARGO.h50).toFixed(2);
  const p25=+(h25*vHora*HE_RECARGO.h25).toFixed(2);
  const pExtras=+(p100+p50+p25).toFixed(2);
  const extras=+(com+bono).toFixed(2);
  // Décimo 3º mensualizado proporcional a días del mes
  const dec3=hasDec3?+((+e.sueldo||0)/12*propMes).toFixed(2):0;
  // Décimo 4º sobre SBU proporcional
  const dec4=hasDec4?+(SBU/12*propMes).toFixed(2):0;
  // Fondos de reserva 8.33% solo si tiene ≥1 año y está marcado
  const fondo=(hasFondo&&derechoFondo)?+(sueldoProp*(1/12)).toFixed(2):0;
  // Aviso derechos
  let der=document.getElementById('payDerechosInfo');
  if(!der){
    const host=document.getElementById('payContratoInfo')?.parentElement;
    if(host){der=document.createElement('p');der.id='payDerechosInfo';der.className='text-[10px] text-navy-700 mt-1';host.appendChild(der)}
  }
  if(der){
    der.innerHTML='Antigüedad: <b>'+anios.toFixed(2)+' años</b> · Meses en el año: <b>'+mesesAnio.toFixed(1)+'</b> · Fondos reserva: <b>'+(derechoFondo?'SÍ corresponde':'NO (falta cumplir 1 año)')+'</b>'
      +(propAnio<1?' · Décimos: proporcionales al tiempo del año.':'');
  }
  // Hint en checkbox fondos
  if(elF){elF.title=derechoFondo?'Trabajador con ≥1 año: corresponde fondos de reserva (8,33% / 1/12)':'Aún no cumple 1 año de antigüedad';
    if(!derechoFondo&&elF.checked){/* permite forzar pero avisa */}
  }
  const ingresos=+(sueldoProp+pExtras+extras+dec3+dec4+fondo).toFixed(2);
  const baseIess=+(sueldoProp+pExtras+extras).toFixed(2);
  const iessP=+(baseIess*IESS_PERS).toFixed(2);
  const iessPat=+(baseIess*IESS_PAT).toFixed(2);
  const ded=+(prest+otras).toFixed(2);
  const neto=+(ingresos-iessP-ded).toFixed(2);
  set('nBase',fM(sueldoProp));
  set('nVHora',fM(vHora));
  set('nPExtras',fM(pExtras));
  set('nExtra',fM(extras));
  set('nDec3',fM(dec3));
  set('nDec4',fM(dec4));
  set('nFondo',fM(fondo));
  set('nIngresos',fM(ingresos));
  set('nIessP',fM(iessP));
  set('nIessPat',fM(iessPat));
  set('nDed',fM(ded));
  set('nNeto',fM(neto));
  // info contrato
  const info=document.getElementById('payContratoInfo');
  if(info)info.textContent=(e.contrato||'INDEFINIDO')+' · Jornada '+(e.jornadaSemanal||40)+'h/sem · V.hora '+fM(vHora);
}
function guardarNomina(){
  if(!activeCli){toast('Seleccione cliente',true);return}
  const empId=document.getElementById('payEmp')?.value;
  const e=(activeCli.contData.empleados||[]).find(x=>String(x.id)===String(empId));
  if(!e){toast('Seleccione empleado',true);return}
  const heWarn=validarHorasExtras();
  if(heWarn.some(m=>m.includes('supera el máximo'))&&!confirm('Las horas extras superan el límite legal. ¿Registrar de todos modos?'))return
  calcNomina();
  const fecha=(document.getElementById('payFecha')||{}).value||new Date().toISOString().slice(0,10);
  const periodo=(document.getElementById('payPeriodo')||{}).value||'Mensual';
  const ingresos=parseFloat((document.getElementById('nIngresos')||{}).textContent?.replace('$','')||0)||0;
  const iessP=parseFloat((document.getElementById('nIessP')||{}).textContent?.replace('$','')||0)||0;
  const iessPat=parseFloat((document.getElementById('nIessPat')||{}).textContent?.replace('$','')||0)||0;
  const neto=parseFloat((document.getElementById('nNeto')||{}).textContent?.replace('$','')||0)||0;
  const prest=+document.getElementById('payPrestamo').value||0;
  const otras=+document.getElementById('payOtras').value||0;
  const dec3=parseFloat((document.getElementById('nDec3')||{}).textContent?.replace('$','')||0)||0;
  const dec4=parseFloat((document.getElementById('nDec4')||{}).textContent?.replace('$','')||0)||0;
  const fondo=parseFloat((document.getElementById('nFondo')||{}).textContent?.replace('$','')||0)||0;
  if(neto<=0){toast('Neto inválido',true);return}
  const nomina={
    id:nId(activeCli.contData.nominas),empleadoId:empId,empleadoNombre:e.nom,empleadoCedula:e.cedula||'',fecha,periodo,
    dias:+document.getElementById('payDias').value||30,
    horas100:+document.getElementById('payH100').value||0,horas50:+document.getElementById('payH50').value||0,horas25:+document.getElementById('payH25').value||0,
    comisiones:+document.getElementById('payCom').value||0,bonos:+document.getElementById('payBono').value||0,
    dec3,dec4,fondo,prestamos:prest,otrosDescuentos:otras,totalIngresos:ingresos,iess:iessP,iessPat,neto,estado:'PAGADA'
  };
  activeCli.contData.nominas.push(nomina);
  postAsiento(fecha,'Nómina '+e.nom+' · '+periodo,[
    {cod:'5.2.06',nom:'Gasto Sueldos',debe:ingresos,haber:0},
    {cod:'5.2.02',nom:'Gasto Administrativo (IESS patronal)',debe:iessPat,haber:0},
    {cod:'1.1.01',nom:'Caja',debe:0,haber:neto},
    {cod:'2.1.03',nom:'Obligaciones con IESS',debe:0,haber:+(iessP+iessPat).toFixed(2)}
  ]);
  bit('Nómina pagada',e.nom+' neto '+fM(neto));
  sv();rNom();
  toast('Nómina guardada · Asiento generado · Neto '+fM(neto));
  ['payH100','payH50','payH25','payCom','payBono','payPrestamo','payOtras'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=0});
  ['payDec3','payDec4','payFondo'].forEach(id=>{const el=document.getElementById(id);if(el)el.checked=false});
  calcNomina();
}
function previewRol(){
  const empId=+document.getElementById('payEmp').value;
  const e=(activeCli.contData.empleados||[]).find(x=>x.id===empId);
  if(!e){toast('Seleccione empleado',true);return}
  calcNomina();
  const get=id=>(document.getElementById(id)||{}).textContent||'$0.00';
  document.getElementById('modalExtraBody').innerHTML=`
    <div class="flex justify-between mb-3"><h3 class="font-bold text-lg text-navy-900">Rol de pagos — vista previa</h3>
    <button class="btn btn-o btn-sm" onclick="cerrarModal()"><i class="fas fa-times"></i></button></div>
    <div class="invoice-sheet">
      <div class="text-center mb-3"><div class="font-bold text-navy-900">${activeCli.nombre}</div>
      <div class="text-xs text-slate-500">ROL DE PAGOS · ${document.getElementById('payPeriodo').value} · ${(document.getElementById('payFecha')||{}).value||new Date().toISOString().slice(0,10)}</div></div>
      <div class="grid grid-cols-2 gap-2 text-sm mb-3">
        <div><span class="text-slate-500">Empleado:</span> <b>${e.nom}</b></div>
        <div><span class="text-slate-500">Cédula:</span> ${e.cedula||'—'}</div>
        <div><span class="text-slate-500">Cargo:</span> ${e.cargo||'—'}</div>
        <div><span class="text-slate-500">Días:</span> ${document.getElementById('payDias').value}</div>
      </div>
      <table class="tbl"><tbody>
        <tr><td>Salario base</td><td class="text-right">${get('nBase')}</td></tr>
        <tr><td>Horas extras</td><td class="text-right">${get('nPExtras')}</td></tr>
        <tr><td>Comisiones / bonos</td><td class="text-right">${get('nExtra')}</td></tr>
        <tr><td>Décimo tercero</td><td class="text-right">${get('nDec3')}</td></tr>
        <tr><td>Décimo cuarto</td><td class="text-right">${get('nDec4')}</td></tr>
        <tr><td>Fondos de reserva</td><td class="text-right">${get('nFondo')}</td></tr>
        <tr class="font-semibold"><td>Total ingresos</td><td class="text-right">${get('nIngresos')}</td></tr>
        <tr class="text-red-600"><td>(−) IESS personal 9.45%</td><td class="text-right">${get('nIessP')}</td></tr>
        <tr class="text-red-600"><td>(−) Deducciones</td><td class="text-right">${get('nDed')}</td></tr>
        <tr class="font-bold text-base"><td>NETO A PAGAR</td><td class="text-right text-navy-900">${get('nNeto')}</td></tr>
      </tbody></table>
      <p class="text-[10px] text-slate-400 mt-3">IESS patronal (gasto empresa): ${get('nIessPat')}</p>
    </div>
    <div class="flex gap-2 mt-3">
      <button class="btn btn-g" onclick="guardarNomina();cerrarModal()"><i class="fas fa-save"></i> Confirmar y guardar</button>
      <button class="btn btn-o" onclick="cerrarModal()">Cerrar</button>
    </div>`;
  document.getElementById('modalExtra').classList.remove('hidden');
}
function imprimirCert(id){
  const c=(activeCli.contData.certificados||[]).find(x=>x.id===id);if(!c)return;
  const e=(activeCli.contData.empleados||[]).find(x=>x.id===c.empId);
  document.getElementById('modalExtraBody').innerHTML=`
    <div class="flex justify-between mb-3"><h3 class="font-bold text-lg text-navy-900">Certificado médico</h3>
    <div class="flex gap-2"><button class="btn btn-o btn-sm" onclick="window.print()"><i class="fas fa-print"></i></button>
    <button class="btn btn-o btn-sm" onclick="cerrarModal()"><i class="fas fa-times"></i></button></div></div>
    <div class="invoice-sheet">
      <div class="text-center mb-4"><div class="font-bold text-navy-900 text-lg">${activeCli.nombre}</div>
      <div class="text-xs text-slate-500">REGISTRO DE CERTIFICADO MÉDICO / REPOSO</div></div>
      <div class="grid grid-cols-2 gap-2 text-sm mb-3">
        <div><span class="text-slate-500">Empleado:</span> <b>${e?.nom||'—'}</b></div>
        <div><span class="text-slate-500">Cédula:</span> ${e?.cedula||'—'}</div>
        <div><span class="text-slate-500">Tipo:</span> ${c.tipo||'Reposo'}</div>
        <div><span class="text-slate-500">Estado:</span> ${c.estado||'Vigente'}</div>
        <div><span class="text-slate-500">Inicio:</span> ${c.inicio}</div>
        <div><span class="text-slate-500">Fin:</span> ${c.fin||'—'}</div>
        <div><span class="text-slate-500">Días:</span> <b>${c.dias}</b></div>
        <div><span class="text-slate-500">Emisión:</span> ${c.emision||c.inicio}</div>
        <div class="col-span-2"><span class="text-slate-500">Diagnóstico:</span> ${c.diag||'—'}</div>
        <div><span class="text-slate-500">Médico:</span> ${c.medico||'—'}</div>
        <div><span class="text-slate-500">Nº / Institución:</span> ${c.num||'—'}</div>
        <div class="col-span-2"><span class="text-slate-500">Observaciones:</span> ${c.obs||'—'}</div>
        <div class="col-span-2"><span class="text-slate-500">Afecta nómina:</span> ${c.afectaNomina?'Sí':'No'}</div>
      </div>
      <p class="text-[10px] text-slate-400 mt-4 text-center">Registro interno RH — ${activeCli.nombre}</p>
    </div>`;
  document.getElementById('modalExtra').classList.remove('hidden');
}

function diasVacDisponibles(empId){
  const e=(activeCli.contData.empleados||[]).find(x=>x.id==empId);
  if(!e)return 15;
  const usados=(activeCli.contData.vacaciones||[]).filter(v=>v.empId==empId&&v.estado!=='Rechazado').reduce((s,v)=>s+(+v.dias||0),0);
  return Math.max(0,15-usados); // 15 días/año simplificado
}
function calcDiasVac(){
  const empId=+document.getElementById('vaEmp').value;
  const disp=diasVacDisponibles(empId);
  const el=document.getElementById('vaDisp');if(el)el.textContent=disp+' días';
  const ini=document.getElementById('vaInicio').value,fin=document.getElementById('vaFin')?.value;
  let dias=0;
  if(ini&&fin){
    dias=Math.round((new Date(fin+'T12:00:00')-new Date(ini+'T12:00:00'))/864e5)+1;
    if(dias<0)dias=0;
  }
  const vd=document.getElementById('vaDias');if(vd)vd.value=dias;
  return{disp,dias};
}
function svVac(){
  const empId=+document.getElementById('vaEmp').value;
  const inicio=document.getElementById('vaInicio').value;
  const fin=document.getElementById('vaFin')?.value||'';
  const r=calcDiasVac();
  if(!empId||!inicio){toast('Complete empleado e inicio',true);return}
  if(r.dias<=0){toast('Indique fecha fin válida',true);return}
  if(r.dias>r.disp){toast('Solo tiene '+r.disp+' días disponibles',true);return}
  activeCli.contData.vacaciones.push({
    id:nId(activeCli.contData.vacaciones),empId,inicio,fin,dias:r.dias,
    motivo:document.getElementById('vaMotivo')?.value||'',estado:'Pendiente'
  });
  bit('Vacaciones','Solicitud '+r.dias+' días');sv();rVac();toast('Solicitud de vacaciones enviada');
}
function aprobarVac(id){
  const v=(activeCli.contData.vacaciones||[]).find(x=>x.id===id);if(!v)return;
  v.estado='Aprobado';v.aprobadoPor=curUser;sv();rVac();toast('Vacaciones aprobadas');
}
function rechazarVac(id){
  const v=(activeCli.contData.vacaciones||[]).find(x=>x.id===id);if(!v)return;
  v.estado='Rechazado';sv();rVac();toast('Solicitud rechazada');
}
function rVac(){
  if(!activeCli)return;
  fillEmp('vaEmp');
  const list=activeCli.contData.vacaciones||[];
  const pend=list.filter(v=>v.estado==='Pendiente').length;
  const apr=list.filter(v=>v.estado==='Aprobado').length;
  const diasUsados=list.filter(v=>v.estado==='Aprobado').reduce((s,v)=>s+(+v.dias||0),0);
  const k=document.getElementById('vacKpis');
  if(k)k.innerHTML=`
    <div class="card-s"><div class="num">${list.length}</div><div class="lbl">Solicitudes</div></div>
    <div class="card-s" style="border-top-color:#f59e0b"><div class="num">${pend}</div><div class="lbl">Pendientes</div></div>
    <div class="card-s"><div class="num">${apr}</div><div class="lbl">Aprobadas</div></div>
    <div class="card-s"><div class="num">${diasUsados}</div><div class="lbl">Días usados</div></div>`;
  const box=document.getElementById('vacAprobBox');
  if(box){
    const pendientes=list.filter(v=>v.estado==='Pendiente');
    box.innerHTML=pendientes.length?pendientes.map(v=>{
      const e=(activeCli.contData.empleados||[]).find(x=>x.id===v.empId);
      return`<div class="border rounded-lg p-2">
        <div class="font-medium text-sm">${e?.nom||'—'}</div>
        <div class="text-xs text-slate-500">${v.inicio} → ${v.fin||'—'} · ${v.dias} días</div>
        <div class="mt-1 flex gap-1">
          <button class="btn btn-s btn-sm" onclick="aprobarVac(${v.id})"><i class="fas fa-check"></i></button>
          <button class="btn btn-d btn-sm" onclick="rechazarVac(${v.id})"><i class="fas fa-times"></i></button>
        </div></div>`;
    }).join(''):'<p class="text-slate-400 text-xs">Sin solicitudes pendientes</p>';
  }
  document.getElementById('vacTabla').innerHTML=list.slice().reverse().map(v=>{
    const e=(activeCli.contData.empleados||[]).find(x=>x.id===v.empId);
    const st=v.estado==='Aprobado'?'b-ok':v.estado==='Rechazado'?'b-e':'b-w';
    return`<tr><td>${e?.nom||'—'}</td><td>${v.inicio}</td><td>${v.fin||'—'}</td><td>${v.dias}</td>
      <td><span class="badge ${st}">${v.estado}</span></td>
      <td>${v.estado==='Pendiente'?`<button class="btn btn-s btn-sm" onclick="aprobarVac(${v.id})"><i class="fas fa-check"></i></button>`:''}</td></tr>`;
  }).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin registros</td></tr>';
}
function svRies(){
  const fecha=document.getElementById('riFecha').value,empId=+document.getElementById('riEmp').value;
  const desc=document.getElementById('riDesc').value.trim();
  if(!fecha||!empId||!desc){toast('Complete fecha, empleado y descripción',true);return}
  activeCli.contData.riesgos.push({
    id:nId(activeCli.contData.riesgos),fecha,empId,
    tipo:document.getElementById('riTipo').value,
    gravedad:document.getElementById('riGravedad')?.value||'LEVE',
    dias:+document.getElementById('riDias')?.value||0,
    costo:+document.getElementById('riCosto')?.value||0,
    desc,medidas:document.getElementById('riMedidas')?.value||''
  });
  bit('Riesgo laboral',document.getElementById('riTipo').value);sv();rRies();toast('Incidente registrado');
  document.getElementById('riDesc').value='';if(document.getElementById('riMedidas'))document.getElementById('riMedidas').value='';
}
function rRies(){
  if(!activeCli)return;
  fillEmp('riEmp');
  const list=activeCli.contData.riesgos||[];
  const graves=list.filter(r=>r.gravedad==='GRAVE'||r.gravedad==='CRITICO').length;
  const k=document.getElementById('riesKpis');
  if(k)k.innerHTML=`
    <div class="card-s"><div class="num">${list.length}</div><div class="lbl">Incidentes</div></div>
    <div class="card-s" style="border-top-color:#dc2626"><div class="num">${graves}</div><div class="lbl">Graves / críticos</div></div>
    <div class="card-s"><div class="num">${list.reduce((s,r)=>s+(+r.dias||0),0)}</div><div class="lbl">Días incapacidad</div></div>
    <div class="card-s"><div class="num">${fM(list.reduce((s,r)=>s+(+r.costo||0),0))}</div><div class="lbl">Costo total</div></div>`;
  document.getElementById('riesgoTabla').innerHTML=list.slice().reverse().map(r=>{
    const e=(activeCli.contData.empleados||[]).find(x=>x.id===r.empId);
    const g=r.gravedad==='CRITICO'||r.gravedad==='GRAVE'?'b-e':r.gravedad==='MODERADO'?'b-w':'b-i';
    return`<tr><td>${r.fecha}</td><td>${e?.nom||'—'}</td><td class="text-xs">${r.tipo}</td>
      <td><span class="badge ${g}">${r.gravedad||'—'}</span></td><td>${r.dias||0}</td><td>${fM(r.costo||0)}</td>
      <td class="text-xs max-w-xs truncate" title="${(r.desc||'')+' | '+(r.medidas||'')}">${r.desc||'—'}</td></tr>`;
  }).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Sin incidentes</td></tr>';
}

/* ========== CERTIFICADOS MÉDICOS ========== */
function syncFinCert(){
  const ini=document.getElementById('ceInicio')?.value;
  const dias=+document.getElementById('ceDias')?.value||1;
  if(!ini)return;
  const d=new Date(ini+'T12:00:00');d.setDate(d.getDate()+dias-1);
  const fin=document.getElementById('ceFin');if(fin)fin.value=d.toISOString().slice(0,10);
}
function resetCertForm(){
  ['ceDiag','ceMedico','ceNum','ceObs'].forEach(i=>{const el=document.getElementById(i);if(el)el.value=''});
  if(document.getElementById('ceDias'))document.getElementById('ceDias').value=1;
  if(document.getElementById('ceTipo'))document.getElementById('ceTipo').value='Reposo médico';
  if(document.getElementById('ceAfecta'))document.getElementById('ceAfecta').value='1';
  if(document.getElementById('ceEstado'))document.getElementById('ceEstado').value='Vigente';
  const hoy=new Date().toISOString().slice(0,10);
  if(document.getElementById('ceEmision'))document.getElementById('ceEmision').value=hoy;
  if(document.getElementById('ceInicio'))document.getElementById('ceInicio').value=hoy;
  syncFinCert();
}
function svCert(){
  const empId=+document.getElementById('ceEmp').value;
  const inicio=document.getElementById('ceInicio').value;
  const dias=+document.getElementById('ceDias').value||1;
  if(!empId||!inicio){toast('Empleado e inicio obligatorios',true);return}
  if(dias<1){toast('Días inválidos',true);return}
  syncFinCert();
  const cert={
    id:nId(activeCli.contData.certificados),empId,
    emision:(document.getElementById('ceEmision')||{}).value||inicio,
    tipo:(document.getElementById('ceTipo')||{}).value||'Reposo médico',
    inicio,fin:(document.getElementById('ceFin')||{}).value||'',
    dias,diag:(document.getElementById('ceDiag')||{}).value||'',
    medico:(document.getElementById('ceMedico')||{}).value||'',
    num:(document.getElementById('ceNum')||{}).value||'',
    afectaNomina:(document.getElementById('ceAfecta')||{}).value!=='0',
    estado:(document.getElementById('ceEstado')||{}).value||'Vigente',
    obs:(document.getElementById('ceObs')||{}).value||''
  };
  activeCli.contData.certificados.push(cert);
  bit('Certificado médico',(activeCli.contData.empleados.find(x=>x.id===empId)?.nom||'')+' · '+dias+' días');
  sv();rCert();resetCertForm();toast('Certificado médico registrado');
}
function rCert(){
  let list=(activeCli.contData.certificados||[]).slice().reverse();
  const f=document.getElementById('certFiltEstado')?.value;
  if(f)list=list.filter(c=>c.estado===f);
  document.getElementById('certTabla').innerHTML=list.map(c=>{
    const e=(activeCli.contData.empleados||[]).find(x=>x.id===c.empId);
    const badge=c.estado==='Vigente'?'b-w':c.estado==='Cerrado'?'b-ok':'b-e';
    return`<tr><td>${e?.nom||'—'}</td><td>${c.tipo||'Reposo'}</td><td>${c.inicio}</td><td>${c.fin||'—'}</td><td class="font-semibold">${c.dias}</td>
    <td class="text-xs">${c.diag||'—'}</td><td class="text-xs">${c.medico||'—'}</td>
    <td><span class="badge ${badge}">${c.estado||'Vigente'}</span></td>
    <td class="whitespace-nowrap"><button class="btn btn-o btn-sm" onclick="imprimirCert(${c.id})" title="Ver/Imprimir"><i class="fas fa-print"></i></button>
    <button class="btn btn-d btn-sm" onclick="delCert(${c.id})"><i class="fas fa-trash"></i></button></td></tr>`;
  }).join('')||'<tr><td colspan=9 class="text-slate-400 text-sm">Sin certificados médicos</td></tr>';
}
function delCert(id){if(!confirm('¿Eliminar certificado?'))return;activeCli.contData.certificados=activeCli.contData.certificados.filter(x=>x.id!==id);sv();rCert();toast('Eliminado')}

function ccV(id){return ((document.getElementById(id)||{}).value||'').trim()}
function ccN(id){return +((document.getElementById(id)||{}).value)||0}
function ccInitCtrl(){
  const h=document.getElementById('ccHora');if(h&&!h.value)h.value=new Date().toTimeString().slice(0,5);
  const u=curUser||'Admin';['ccResp','ccSup'].forEach(i=>{const e=document.getElementById(i);if(e&&!e.value)e.value=u});
  const dl=document.getElementById('ccEmps');if(dl&&activeCli&&activeCli.contData)dl.innerHTML=(activeCli.contData.empleados||[]).map(e=>'<option value="'+String(e.nombre||e.nom||'').replace(/"/g,'&quot;')+'">').join('');
}
function calcCierreCaja(){
  if(!activeCli)return;ccInitCtrl();
  const fecha=document.getElementById('ccFecha').value||new Date().toISOString().slice(0,10);
  document.getElementById('ccFecha').value=fecha;
  if(!document.getElementById('ccCajero').value)document.getElementById('ccCajero').value=curUser||'admin';
  const d=activeCli.contData,all=(d.ventas||[]).filter(v=>v.fecha===fecha),V=all.filter(v=>v.estado!=='ANULADA'),an=all.length-V.length;
  let efec=0,tarj=0,cred=0,total=0;
  V.forEach(v=>{
    const t=(v.esNotaCredito?-1:1)*(+v.total||0);total+=t;
    const p=(v.pago||'').toUpperCase();
    if(/TARJETA|TRANSFER|DEP[ÓO]SITO/.test(p))tarj+=t;
    else if(/CR[ÉE]DITO/.test(p))cred+=t;
    else efec+=t;
  });
  let egAuto=0;(d.compras||[]).forEach(g=>{if(g.fecha===fecha&&/^efectivo$/i.test(String(g.pago||'')))egAuto+=(+g.netoPagar||+g.total||0)});
  egAuto=+egAuto.toFixed(2);
  const eg=document.getElementById('ccEgresos');if(eg&&!eg.dataset.m)eg.value=egAuto;
  window._cc={fecha,efec,tarj,cred,total,ventas:V.length,anuladas:an,egAuto};
  document.getElementById('ccEfec').textContent=fM(efec);
  document.getElementById('ccTarj').textContent=fM(tarj);
  document.getElementById('ccCred').textContent=fM(cred);
  document.getElementById('ccTotalV').textContent=fM(total);
  recalcCierreUI();
  const ar=(d.arqueos||[]).filter(a=>a.fecha===fecha).pop();
  let ex='';
  if(an)ex+=`<div class="text-xs text-amber-700">${an} venta(s) anulada(s) excluida(s) del cierre.</div>`;
  if(egAuto)ex+=`<div class="text-xs text-slate-500">Egresos sugeridos desde compras en efectivo del día: ${fM(egAuto)}.</div>`;
  ex+=ar?`<div class="text-xs text-slate-500">Arqueo del día ${ar.num||''}: contado ${fM(ar.contado)}.</div>`:'<div class="text-xs text-amber-700">No hay arqueo de caja registrado para esta fecha.</div>';
  document.getElementById('ccRes').innerHTML=`<span class="text-slate-600">${V.length} venta(s) del día · Efectivo teórico base: ${fM(efec)}</span>`+ex;
}
function recalcCierreUI(){
  const d=window._cc||{efec:0};
  const teorico=+(ccN('ccInicial')+d.efec-ccN('ccEgresos')-ccN('ccVales')).toFixed(2);
  const real=ccN('ccEfectivo');
  const dif=+(real-teorico).toFixed(2);
  const elT=document.getElementById('ccTeorico');if(elT)elT.value=teorico.toFixed(2);
  const elD=document.getElementById('ccDiff');if(elD){elD.value=dif.toFixed(2);elD.className='inp font-bold '+(Math.abs(dif)<0.01?'bg-emerald-50 text-emerald-800':dif<0?'bg-red-50 text-red-700':'bg-amber-50 text-amber-800');}
}
function svCierreCaja(){
  if(!activeCli)return;
  calcCierreCaja();
  const d=window._cc;if(!d)return;
  const fecha=document.getElementById('ccFecha').value;
  const L=activeCli.contData.cierresCaja=activeCli.contData.cierresCaja||[];
  if(L.some(c=>c.fecha===fecha)){toast('Ya existe cierre de '+fecha+'. Use «Reabrir» en el historial (queda auditado).',true);return}
  if(!ccV('ccMotivo')||!ccV('ccResp')||!ccV('ccSup')){toast('Complete: motivo, responsable de caja y quien cierra / supervisor',true);return}
  const teorico=ccN('ccTeorico'),real=ccN('ccEfectivo'),dif=+(real-teorico).toFixed(2);
  const cuadra=Math.abs(dif)<0.01;
  if(!cuadra&&ccV('ccExplic').length<8){toast('La caja no cuadra: explique la diferencia',true);return}
  const cC=document.getElementById('ccConfC').checked,cS=document.getElementById('ccConfS').checked;
  if(!cuadra&&!(cC&&cS)){toast('Con diferencia deben marcarse ambas conformidades (responsable y supervisor)',true);return}
  if(cuadra&&!(cC&&cS)&&!confirm('Falta la conformidad de una de las partes. ¿Registrar igual?'))return;
  if(!(activeCli.contData.arqueos||[]).some(a=>a.fecha===fecha)&&!confirm('No hay arqueo de caja registrado para '+fecha+'. ¿Cerrar igualmente?'))return;
  if(!confirm('¿Confirmar cierre de caja '+fecha+'?'))return;
  const est=cuadra?'CUADRADO':(dif<0?'FALTANTE':'SOBRANTE');
  L.push({
    id:nId(L),num:'CIE-'+String(L.length+1).padStart(4,'0'),fecha,hora:ccV('ccHora')||new Date().toLocaleTimeString('es-EC'),
    caja:ccV('ccCaja'),tipo:ccV('ccTipo'),motivo:ccV('ccMotivo'),responsable:ccV('ccResp'),supervisor:ccV('ccSup'),testigo:ccV('ccTest'),
    vales:ccN('ccVales'),explicacion:ccV('ccExplic'),confResp:cC,confSup:cS,estado:est,revisar:Math.abs(dif)>5,
    inicial:ccN('ccInicial'),efec:d.efec,tarj:d.tarj,cred:d.cred,total:d.total,anuladas:d.anuladas,
    egresos:ccN('ccEgresos'),teorico,entregado:real,diferencia:dif,
    obs:ccV('ccObs'),cajero:ccV('ccCajero')||curUser,usuario:curUser
  });
  bit('Cierre caja',fecha+' '+est+' dif '+fM(dif));sv();rCierresCaja();
  ['ccMotivo','ccExplic','ccTest','ccObs'].forEach(i=>{document.getElementById(i).value=''});document.getElementById('ccVales').value=0;
  document.getElementById('ccConfC').checked=document.getElementById('ccConfS').checked=false;
  toast('Cierre de caja '+fecha+': '+est+(Math.abs(dif)>5?' · requiere revisión del supervisor':''),Math.abs(dif)>5);
}
function ccReabrir(fecha){
  const m=(prompt('Motivo de la reapertura del cierre '+fecha+' (mín. 10 caracteres):')||'').trim();
  if(m.length<10){toast('Motivo insuficiente',true);return}
  const d=activeCli.contData,c=(d.cierresCaja||[]).find(x=>x.fecha===fecha);if(!c)return;
  c.reabiertoPor=curUser;c.motivoReapertura=m;(d.cierresCajaHist=d.cierresCajaHist||[]).push(c);
  d.cierresCaja=d.cierresCaja.filter(x=>x.fecha!==fecha);
  bit('Reapertura cierre caja',fecha+' · '+m);sv();rCierresCaja();toast('Cierre reabierto (queda auditado)');
}
function rCierresCaja(){
  if(!activeCli)return;
  const list=(activeCli.contData.cierresCaja||[]).slice().reverse();
  document.getElementById('cierresCajaTabla').innerHTML=list.map(c=>{
    const dif=c.diferencia!=null?c.diferencia:(c.entregado-(c.teorico||c.efec||0));
    const cls=Math.abs(dif)<0.01?'text-emerald-700':dif<0?'text-red-600':'text-amber-700';
    return`<tr><td class="font-mono text-xs">${c.fecha}</td><td>${fM(c.teorico!=null?c.teorico:c.efec)}</td><td>${fM(c.entregado)}</td><td class="${cls} font-semibold">${fM(dif)}</td></tr>`;
  }).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin cierres</td></tr>';
  const hist=document.getElementById('ccHist');
  if(hist)hist.innerHTML=list.slice(0,8).map(c=>{
    const dif=c.diferencia!=null?c.diferencia:0;
    return`<div class="border-b border-slate-100 py-1.5"><div class="flex justify-between text-xs"><span class="font-medium">${c.num||''} ${c.fecha} · ${c.estado||'CERRADO'}</span><span class="${Math.abs(dif)<0.01?'text-emerald-600':'text-red-600'} font-bold">${fM(dif)}</span></div><div class="text-[10px] text-slate-500">${c.responsable||c.cajero||c.usuario||''}${c.supervisor?' · Sup. '+c.supervisor:''} · Real ${fM(c.entregado)} <a href="#" class="text-sky-700 underline ml-1" onclick="ccReabrir('${c.fecha}');return false">Reabrir</a></div></div>`;
  }).join('')||'<p class="text-slate-400 text-xs">Sin historial</p>';
}
function rAjustes(){
  if(!activeCli)return;
  const opts=(activeCli.contData.catalogo||[]).map(a=>`<option value="${a.cod}">${a.cod} - ${a.nom}</option>`).join('');
  const d=document.getElementById('ajDebe'),h=document.getElementById('ajHaber');
  if(d)d.innerHTML=opts;if(h)h.innerHTML=opts;
  if(document.getElementById('ajFecha')&&!document.getElementById('ajFecha').value)document.getElementById('ajFecha').value=new Date().toISOString().slice(0,10);
  document.getElementById('ajustesTabla').innerHTML=(activeCli.contData.ajustes||[]).slice().reverse().map(a=>
    `<tr><td>${a.fecha}</td><td>${a.tipo}</td><td class="text-xs">${a.glosa}</td><td>${fM(a.monto)}</td><td class="text-xs">${a.ref||'—'}</td></tr>`
  ).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin ajustes</td></tr>';
}
function svAjuste(){
  if(!activeCli)return;
  const fecha=document.getElementById('ajFecha').value;
  const tipo=document.getElementById('ajTipo').value;
  const glosa=document.getElementById('ajGlosa').value.trim();
  const debeCod=document.getElementById('ajDebe').value;
  const haberCod=document.getElementById('ajHaber').value;
  const monto=+document.getElementById('ajMonto').value||0;
  const ref=(document.getElementById('ajRef')||{}).value||'';
  if(!fecha||!debeCod||!haberCod||monto<=0){toast('Complete fecha, cuentas y monto',true);return}
  if(debeCod===haberCod){toast('Debe y Haber no pueden ser la misma cuenta',true);return}
  const cat=activeCli.contData.catalogo||[];
  const cDebe=cat.find(c=>c.cod===debeCod)||{cod:debeCod,nom:debeCod};
  const cHaber=cat.find(c=>c.cod===haberCod)||{cod:haberCod,nom:haberCod};
  activeCli.contData.ajustes.push({id:nId(activeCli.contData.ajustes),fecha,tipo,glosa,monto,ref,debe:cDebe.cod,haber:cHaber.cod});
  postAsiento(fecha,'Ajuste: '+tipo+(glosa?' - '+glosa:''),[
    {cuenta:cDebe.cod+' '+cDebe.nom,debe:monto,haber:0},
    {cuenta:cHaber.cod+' '+cHaber.nom,debe:0,haber:monto}
  ]);
  bit('Ajuste contable',tipo+' '+fM(monto));sv();rAjustes();
  document.getElementById('ajGlosa').value='';document.getElementById('ajMonto').value=0;
  toast('Ajuste registrado · Asiento generado');
}

/* ===== INVENTARIO ===== */
function rInventario(){
  if(!activeCli)return;
  let list=(activeCli.contData.productos||[]).slice();
  const q=(document.getElementById('invBuscar')?.value||'').toLowerCase();
  const f=document.getElementById('invFiltro')?.value||'';
  if(q)list=list.filter(p=>(p.nom||'').toLowerCase().includes(q)||(p.cod||'').toLowerCase().includes(q));
  if(f==='bajo')list=list.filter(p=>(+p.stock||0)<=(+p.min||0)&&(+p.stock||0)>0);
  if(f==='cero')list=list.filter(p=>(+p.stock||0)<=0);
  const valor=list.reduce((s,p)=>s+(+p.stock||0)*(+p.costo||0),0);
  const bajos=list.filter(p=>(+p.stock||0)<=(+p.min||0)).length;
  const k=document.getElementById('invKpis');
  if(k)k.innerHTML=`
    <div class="card-s"><div class="num">${list.length}</div><div class="lbl">Ítems</div></div>
    <div class="card-s"><div class="num">${fM(valor)}</div><div class="lbl">Valor inventario</div></div>
    <div class="card-s" style="border-top-color:#dc2626"><div class="num">${bajos}</div><div class="lbl">Bajo mínimo</div></div>
    <div class="card-s"><div class="num">${list.reduce((s,p)=>s+(+p.stock||0),0).toFixed(0)}</div><div class="lbl">Unidades</div></div>`;
  document.getElementById('invTabla').innerHTML=list.map(p=>{
    const st=+p.stock||0,mn=+p.min||0;
    const badge=st<=0?'b-e':st<=mn?'b-w':'b-ok';
    const txt=st<=0?'Sin stock':st<=mn?'Bajo':'OK';
    return`<tr class="${st<=mn?'bg-red-50':''}"><td class="font-mono text-xs">${p.cod||'—'}</td><td>${p.nom}</td><td class="text-xs">${p.categoria||p.cat||'—'}</td>
      <td class="font-semibold ${st<=mn?'stock-low':''}">${st}</td><td>${mn}</td><td>${fM(p.costo)}</td><td>${fM(p.precio)}</td>
      <td>${fM(st*(+p.costo||0))}</td><td><span class="badge ${badge}">${txt}</span></td></tr>`;
  }).join('')||'<tr><td colspan=9 class="text-slate-400 text-sm">Sin productos. Regístrelos en Gestión de Producto.</td></tr>';
}

/* ===== BAJA INVENTARIO ===== */
function fillBajaProd(){
  const s=document.getElementById('bjProd');if(!s)return;
  const prods=activeCli.contData.productos||[];
  s.innerHTML=prods.map(p=>`<option value="${p.id}">${p.cod||''} — ${p.nom} (stock: ${p.stock||0})</option>`).join('')||'<option value="">Sin productos</option>';
}
function svBaja(){
  if(!activeCli)return;
  const prodId=+document.getElementById('bjProd').value;
  const cant=+document.getElementById('bjCant').value||0;
  const fecha=document.getElementById('bjFecha').value||new Date().toISOString().slice(0,10);
  const motivo=document.getElementById('bjMotivo').value;
  const obs=document.getElementById('bjObs').value;
  const p=(activeCli.contData.productos||[]).find(x=>x.id===prodId);
  if(!p||cant<=0){toast('Seleccione producto y cantidad',true);return}
  if(cant>(+p.stock||0)){toast('Cantidad supera el stock disponible ('+p.stock+')',true);return}
  const _antesB=+p.stock||0;
  p.stock=+(+p.stock-cant).toFixed(2);
  try{JAV_INV.kardexAjuste(p,_antesB,'Baja de inventario · '+motivo,fecha,'baja');(p.movimientos=p.movimientos||[]).push({fecha,tipo:'baja',antes:_antesB,despues:p.stock,cant,motivo,usuario:curUser})}catch(e){}
  const costo=+(cant*(+p.costo||0)).toFixed(2);
  if(!activeCli.contData.bajas)activeCli.contData.bajas=[];
  activeCli.contData.bajas.push({id:nId(activeCli.contData.bajas),fecha,prodId,prodNom:p.nom,cant,motivo,obs,costo,usuario:curUser});
  postAsiento(fecha,'Baja inventario: '+p.nom+' · '+motivo,[
    {cuenta:'Gasto Administrativo',debe:costo,haber:0},
    {cuenta:'Inventario',debe:0,haber:costo}
  ]);
  bit('Baja inventario',p.nom+' x'+cant);sv();rBajas();fillBajaProd();toast('Baja registrada · Stock actualizado · Asiento generado');
}
function rBajas(){
  if(!activeCli)return;
  const list=(activeCli.contData.bajas||[]).slice().reverse();
  document.getElementById('bajaTabla').innerHTML=list.map(b=>
    `<tr><td>${b.fecha}</td><td>${b.prodNom}</td><td>${b.cant}</td><td class="text-xs">${b.motivo}</td><td>${fM(b.costo)}</td><td class="text-xs">${b.obs||'—'}</td><td class="text-xs">${b.usuario||''}</td></tr>`
  ).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Sin bajas registradas</td></tr>';
}

/* ===== IMPORTACIONES ===== */
function svImportacion(){
  if(!activeCli)return;
  const dau=document.getElementById('impDau').value.trim();
  if(!dau){toast('N° DAU obligatorio',true);return}
  const rec={
    id:nId(activeCli.contData.importaciones),
    dau,fecha:document.getElementById('impFecha').value||new Date().toISOString().slice(0,10),
    estado:document.getElementById('impEstado').value,
    prov:document.getElementById('impProv').value,pais:document.getElementById('impPais').value,
    incoterm:document.getElementById('impIncoterm').value,
    fob:+document.getElementById('impFob').value||0,flete:+document.getElementById('impFlete').value||0,
    tc:+document.getElementById('impTc').value||1,
    arancel:+document.getElementById('impArancel').value||0,iva:+document.getElementById('impIva').value||0,
    otros:+document.getElementById('impOtros').value||0,
    desc:document.getElementById('impDesc').value,obs:document.getElementById('impObs').value
  };
  rec.tributos=+(rec.arancel+rec.iva+rec.otros).toFixed(2);
  rec.costo=+(rec.fob+rec.flete+rec.tributos).toFixed(2);
  activeCli.contData.importaciones.push(rec);
  bit('Importación DAU',dau);sv();rImportaciones();toast('DAU registrado');
  ['impDau','impProv','impPais','impDesc','impObs'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
  ['impFob','impFlete','impArancel','impIva','impOtros'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=0});
}
function rImportaciones(){
  if(!activeCli)return;
  if(document.getElementById('impFecha')&&!document.getElementById('impFecha').value)document.getElementById('impFecha').value=new Date().toISOString().slice(0,10);
  const list=(activeCli.contData.importaciones||[]).slice().reverse();
  document.getElementById('impTabla').innerHTML=list.map(i=>
    `<tr><td class="font-mono text-xs">${i.dau}</td><td>${i.fecha}</td><td>${i.prov||'—'}</td><td>${i.pais||'—'}</td>
    <td>${fM(i.fob)}</td><td>${fM(i.tributos)}</td><td><span class="badge b-i">${i.estado}</span></td>
    <td><button class="btn btn-d btn-sm" onclick="delImp(${i.id})"><i class="fas fa-trash"></i></button></td></tr>`
  ).join('')||'<tr><td colspan=8 class="text-slate-400 text-sm">Sin declaraciones de importación</td></tr>';
}
function delImp(id){if(!confirm('¿Eliminar DAU?'))return;activeCli.contData.importaciones=activeCli.contData.importaciones.filter(x=>x.id!==id);sv();rImportaciones();toast('Eliminado')}
function fillLiqDau(){
  const s=document.getElementById('liqDau');if(!s)return;
  const list=activeCli.contData.importaciones||[];
  s.innerHTML='<option value="">— Seleccionar DAU —</option>'+list.map(i=>`<option value="${i.id}">${i.dau} · ${i.fecha} · ${fM(i.costo)}</option>`).join('');
}
function cargarLiqDau(){
  const id=+document.getElementById('liqDau').value;
  const i=(activeCli.contData.importaciones||[]).find(x=>x.id===id);
  const box=document.getElementById('liqResumen');
  if(!i){box.textContent='Seleccione un DAU para ver el desglose de tributos y costo.';return}
  box.innerHTML=`<div class="grid grid-cols-2 gap-2">
    <div><span class="text-slate-500">FOB:</span> <b>${fM(i.fob)}</b></div>
    <div><span class="text-slate-500">Flete/seguro:</span> <b>${fM(i.flete)}</b></div>
    <div><span class="text-slate-500">Arancel:</span> <b>${fM(i.arancel)}</b></div>
    <div><span class="text-slate-500">IVA importación:</span> <b>${fM(i.iva)}</b></div>
    <div><span class="text-slate-500">Otros tributos:</span> <b>${fM(i.otros)}</b></div>
    <div><span class="text-slate-500">Costo total:</span> <b class="text-navy-900">${fM(i.costo)}</b></div>
    <div class="col-span-2 text-xs text-slate-500">${i.desc||''}</div></div>`;
}
function registrarLiqContable(){
  if(!activeCli)return;
  const id=+document.getElementById('liqDau').value;
  const i=(activeCli.contData.importaciones||[]).find(x=>x.id===id);
  if(!i){toast('Seleccione DAU',true);return}
  const fecha=document.getElementById('liqFecha').value||new Date().toISOString().slice(0,10);
  if((activeCli.contData.liquidaciones||[]).some(l=>l.impId===id)){toast('Este DAU ya fue liquidado contablemente',true);return}
  const costoMerc=+(i.fob+i.flete+i.arancel+i.otros).toFixed(2);
  const iva=i.iva||0;
  postAsiento(fecha,'Importación DAU '+i.dau,[
    {cuenta:'Inventario',debe:costoMerc,haber:0},
    {cuenta:'IVA Compras (Crédito Tributario)',debe:iva,haber:0},
    {cuenta:'Caja',debe:0,haber:+(costoMerc+iva).toFixed(2)}
  ]);
  if(!activeCli.contData.liquidaciones)activeCli.contData.liquidaciones=[];
  activeCli.contData.liquidaciones.push({id:nId(activeCli.contData.liquidaciones),fecha,impId:id,dau:i.dau,costo:i.costo,arancel:i.arancel,iva:i.iva,asiento:true});
  i.estado='Liquidado';
  bit('Liquidación aduanera',i.dau);sv();rLiquidaciones();rImportaciones();toast('Asiento de importación generado');
}
function rLiquidaciones(){
  if(!activeCli)return;
  if(document.getElementById('liqFecha')&&!document.getElementById('liqFecha').value)document.getElementById('liqFecha').value=new Date().toISOString().slice(0,10);
  const list=(activeCli.contData.liquidaciones||[]).slice().reverse();
  document.getElementById('liqTabla').innerHTML=list.map(l=>
    `<tr><td>${l.fecha}</td><td class="font-mono text-xs">${l.dau}</td><td>${fM(l.costo)}</td><td>${fM(l.arancel)}</td><td>${fM(l.iva)}</td>
    <td><span class="badge b-ok">Sí</span></td></tr>`
  ).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin liquidaciones</td></tr>';
}
function svProvExt(){
  if(!activeCli)return;
  const nom=document.getElementById('ipxNom').value.trim();
  if(!nom){toast('Nombre obligatorio',true);return}
  if(!activeCli.contData.provExterior)activeCli.contData.provExterior=[];
  activeCli.contData.provExterior.push({
    id:nId(activeCli.contData.provExterior),nom,
    pais:document.getElementById('ipxPais').value,tax:document.getElementById('ipxTax').value,
    email:document.getElementById('ipxEmail').value,tel:document.getElementById('ipxTel').value,
    inco:document.getElementById('ipxInco').value,dir:document.getElementById('ipxDir').value
  });
  sv();rProvExt();toast('Proveedor exterior guardado');
  ['ipxNom','ipxPais','ipxTax','ipxEmail','ipxTel','ipxDir'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
}
function rProvExt(){
  if(!activeCli)return;
  const list=activeCli.contData.provExterior||[];
  document.getElementById('ipxTabla').innerHTML=list.map(p=>
    `<tr><td>${p.nom}</td><td>${p.pais||'—'}</td><td class="font-mono text-xs">${p.tax||'—'}</td>
    <td class="text-xs">${p.email||''} ${p.tel||''}</td><td>${p.inco||''}</td>
    <td><button class="btn btn-d btn-sm" onclick="delProvExt(${p.id})"><i class="fas fa-trash"></i></button></td></tr>`
  ).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">Sin proveedores del exterior</td></tr>';
}
function delProvExt(id){if(!confirm('¿Eliminar?'))return;activeCli.contData.provExterior=activeCli.contData.provExterior.filter(x=>x.id!==id);sv();rProvExt();toast('Eliminado')}

/* ===== USUARIOS (despacho) ===== */
const UK='jv5_users';
const UserManager={
  users:JSON.parse(localStorage.getItem(UK)||'null')||[
    {id:'USR-001',username:'admin',password:'javtefa2026',fullName:'Administrador',email:'',phone:'',role:'ADMIN',status:'active',notes:'Usuario principal',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0},
    {id:'USR-002',username:'contador',password:'contador123',fullName:'Contador',email:'',phone:'',role:'ACCOUNTANT',status:'active',notes:'',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0},
    {id:'USR-003',username:'cajero',password:'cajero123',fullName:'Cajero',email:'',phone:'',role:'CASHIER',status:'active',notes:'',createdAt:new Date().toISOString(),lastLogin:null,loginCount:0}
  ],
  save(){localStorage.setItem(UK,JSON.stringify(this.users))},
  find(u){return this.users.find(x=>x.username===u&&x.status==='active')},
  getById(id){return this.users.find(x=>x.id===id)},
  add(u){u.id='USR-'+String(this.users.length+1).padStart(3,'0');u.createdAt=new Date().toISOString();u.lastLogin=null;u.loginCount=0;this.users.push(u);this.save();return u.id},
  update(id,data){const u=this.getById(id);if(!u)return false;Object.assign(u,data);this.save();return true},
  delete(id){const i=this.users.findIndex(x=>x.id===id);if(i<0)return false;this.users.splice(i,1);this.save();return true},
  search(term,role,status){return this.users.filter(u=>{
    const t=!term||(u.fullName||'').toLowerCase().includes(term)||(u.username||'').toLowerCase().includes(term);
    const r=!role||u.role===role;const s=!status||u.status===status;return t&&r&&s;
  })}
};
function rUsuarios(){
  const term=(document.getElementById('usrSearch')?.value||'').toLowerCase();
  const list=UserManager.search(term);
  const box=document.getElementById('usuariosList');
  if(!box)return;
  box.innerHTML=list.map(u=>{
    const rc=u.role==='ADMIN'?'bg-blue-100 text-blue-800':u.role==='ACCOUNTANT'?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-800';
    return`<div class="p-2 border rounded-lg cursor-pointer hover:bg-slate-50 text-sm" onclick="editUsuario('${u.id}')">
      <div class="font-medium">${u.fullName}</div>
      <div class="text-xs text-slate-500">@${u.username}</div>
      <span class="badge ${rc} mt-1">${u.role}</span>
      <span class="badge ${u.status==='active'?'b-ok':u.status==='locked'?'b-e':'b-w'} ml-1">${u.status}</span>
    </div>`;
  }).join('')||'<p class="text-slate-400 text-xs">Sin usuarios</p>';
}
function resetUsrForm(){
  document.getElementById('usrId').value='';
  ['usrNombre','usrUser','usrEmail','usrTel','usrPass','usrPass2','usrNotas'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
  document.getElementById('usrRol').value='CASHIER';
  document.getElementById('usrEstado').value='active';
  document.getElementById('usrFormTitle').textContent='Nuevo usuario';
  document.getElementById('usrDelBtn').classList.add('hidden');
}
function editUsuario(id){
  const u=UserManager.getById(id);if(!u)return;
  document.getElementById('usrId').value=u.id;
  document.getElementById('usrNombre').value=u.fullName||'';
  document.getElementById('usrUser').value=u.username||'';
  document.getElementById('usrEmail').value=u.email||'';
  document.getElementById('usrTel').value=u.phone||'';
  document.getElementById('usrRol').value=u.role||'CASHIER';
  document.getElementById('usrEstado').value=u.status||'active';
  document.getElementById('usrNotas').value=u.notes||'';
  document.getElementById('usrPass').value='';document.getElementById('usrPass2').value='';
  document.getElementById('usrFormTitle').textContent='Editar usuario';
  document.getElementById('usrDelBtn').classList.remove('hidden');
}
function svUsuario(){if(!requerirAdmin("gestionar usuarios"))return;
  const id=document.getElementById('usrId').value;
  const fullName=document.getElementById('usrNombre').value.trim();
  const username=document.getElementById('usrUser').value.trim();
  const pass=document.getElementById('usrPass').value;
  const pass2=document.getElementById('usrPass2').value;
  if(!fullName||!username){toast('Nombre y usuario obligatorios',true);return}
  if(!id&&!pass){toast('Contraseña requerida para nuevo usuario',true);return}
  if(pass&&pass!==pass2){toast('Las contraseñas no coinciden',true);return}
  const existing=UserManager.users.find(x=>x.username===username&&x.id!==id);
  if(existing){toast('Usuario ya existe',true);return}
  const data={fullName,username,email:document.getElementById('usrEmail').value,phone:document.getElementById('usrTel').value,
    role:document.getElementById('usrRol').value,status:document.getElementById('usrEstado').value,notes:document.getElementById('usrNotas').value};
  if(pass)data.password=pass;
  if(id){UserManager.update(id,data);toast('Usuario actualizado');}
  else{UserManager.add(data);toast('Usuario creado');}
  bit('Usuario',username);rUsuarios();resetUsrForm();
}
function delUsuario(){
  const id=document.getElementById('usrId').value;if(!id)return;
  if(UserManager.getById(id)?.username==='admin'){toast('No se puede eliminar admin principal',true);return}
  if(!confirm('¿Eliminar usuario?'))return;
  UserManager.delete(id);toast('Eliminado');rUsuarios();resetUsrForm();
}

/* Patch login to use UserManager */
const _origDoLogin=typeof doLogin==='function'?doLogin:null;


function toggleMobileNav(){
  const d=document.getElementById('navDespacho');
  const c=document.getElementById('navCliente');
  const ov=document.getElementById('mobileOverlay');
  const openNav = (!d.classList.contains('hidden')?d:c);
  openNav.classList.toggle('open');
  if(ov)ov.classList.toggle('show', openNav.classList.contains('open'));
}
function closeMobileNav(){
  document.getElementById('navDespacho')?.classList.remove('open');
  document.getElementById('navCliente')?.classList.remove('open');
  document.getElementById('mobileOverlay')?.classList.remove('show');
}
// close mobile nav on section change
const _navFirm=navFirm,_navCli=navCli;
navFirm=function(e,s){_navFirm(e,s);closeMobileNav()};
navCli=function(e,s){_navCli(e,s);closeMobileNav()};


window.addEventListener('beforeunload',()=>{try{if(db)localStorage.setItem(SK,JSON.stringify(db))}catch(e){}});
function _erpBootSesion(){
try{const _uu=JSON.parse(localStorage.getItem(UK)||'null');if(Array.isArray(_uu)&&_uu.length)UserManager.users=_uu}catch(e){}
if(sessionStorage.getItem('jv5_s')==='1'){
  curUser=sessionStorage.getItem('jv5_u')||'admin';curRole=sessionStorage.getItem('jv5_r')||'ADMIN';
  document.getElementById('login').classList.add('hidden');document.getElementById('app').classList.remove('hidden');document.getElementById('app').classList.add('flex');
  let disp=curUser;
  try{const u=UserManager.find(curUser);if(u)disp=u.fullName||curUser}catch(e){}
  document.getElementById('hdrUser').textContent=disp;
  ld();if(!db.clientes||!db.clientes.length)seed();else if(typeof seedFirmaProv==='function')seedFirmaProv();initFirm();if(typeof aplicarMenusPorRol==='function')aplicarMenusPorRol();
  setInterval(()=>{const c=document.getElementById('hdrClock');if(c)c.textContent=new Date().toLocaleTimeString('es-EC')},1000);
}
}
if(window.ERPStorage&&ERPStorage.ready)ERPStorage.ready.then(_erpBootSesion,_erpBootSesion);else _erpBootSesion();

/* ===================== PARCHES V6.6 (normativa SRI) ===================== */
// Cédula (mod 10) · RUC persona natural (mod 10) · sociedad privada 3er dígito 9 (mod 11) · público 3er dígito 6 (mod 11)
function _m11(d,c){let s=0;for(let i=0;i<c.length;i++)s+=d[i]*c[i];const r=s%11;return r===0?0:11-r}
function vId(t,n){if(!n)return null;
  if(t==='Cédula'||t==='CEDULA'){if(!/^\d{10}$/.test(n))return'Cédula: 10 dígitos';const p=+n.substring(0,2);if((p<1||p>24)&&p!==30)return'Provincia inválida';if(+n[2]>=6)return'Tercer dígito inválido';if(!vDV(n))return'Dígito verificador incorrecto';return null}
  if(t==='RUC'){if(!/^\d{13}$/.test(n))return'RUC: 13 dígitos exactos';const d=n.split('').map(Number),t3=d[2];
    if(t3<6){if(!vDV(n.substring(0,10)))return'Dígito verificador incorrecto';return n.slice(10)>='001'?null:'Establecimiento inválido'}
    if(t3===9){return(_m11(d,[4,3,2,7,6,5,4,3,2])===d[9]&&n.slice(10)>='001')?null:'RUC de sociedad inválido'}
    if(t3===6){return(_m11(d,[3,2,7,6,5,4,3,2])===d[8]&&n.slice(9)>='0001')?null:'RUC de entidad pública inválido'}
    return'Tercer dígito inválido'}
  return null}
// ---- Clasificación de compras por IDENTIFICACIÓN DEL RECEPTOR ----
let _impS={NEGOCIO:0,PERSONAL:0,REVISAR:0};
function _impSt(){const s=_impS;_impS={NEGOCIO:0,PERSONAL:0,REVISAR:0};return s.NEGOCIO+' a contabilidad (RUC) · '+s.PERSONAL+' gasto personal (cédula) · '+s.REVISAR+' por revisar'}
function clasifDe(g){return g.clasificacion||(g.gastoPersonal?'PERSONAL':'NEGOCIO')}
function clasificarReceptor(idRec){const ruc=String(activeCli.ident||'').replace(/\D/g,''),id=String(idRec||'').replace(/\D/g,'');
  const pn=ruc.length>=10&&+ruc[2]<6,ced=pn?ruc.slice(0,10):'';
  if(!id)return{cl:'REVISAR',why:'Sin identificación del receptor'};
  if(/^9{10,13}$/.test(id))return{cl:'REVISAR',why:'Consumidor final: no sustenta costos ni crédito tributario'};
  if(id.length===13&&id===ruc)return{cl:'NEGOCIO'};
  if(id.length===10&&pn&&id===ced)return{cl:'PERSONAL'};
  return{cl:'REVISAR',why:'Receptor '+id+' no coincide con RUC/cédula del cliente'}}
function ctaGasto(t){t=String(t||'');var tl=t.toLowerCase();
  if(/activo\s*fijo|ppe|propiedad|planta|equipo|mueble|veh[ií]culo|maquin/.test(tl))return'Propiedad Planta y Equipo';
  if(/inventario|mercader|stock|activo\s*\/\s*inventario/.test(tl))return'Inventario';
  if(tl.includes('administrativo'))return'Gasto Administrativo';
  if(tl.includes('ventas')&&!tl.includes('costo'))return'Gasto de Ventas';
  if(tl.includes('financiero'))return'Gasto Financiero';
  if(tl.includes('corriente'))return'Gasto Corriente';
  if(tl.includes('costo'))return'Costo de Ventas';
  if(tl.includes('activo'))return'Propiedad Planta y Equipo';
  return'Gasto Operativo'}
function contabilizarCompra(g){const hab=g.pago==='Crédito'?'Cuentas por Pagar':g.pago==='Efectivo'?'Caja':'Bancos';
  const L=[{cuenta:ctaGasto(g.tipoGasto),debe:+((g.base||0)+(g.base0||0)).toFixed(2),haber:0}];if(g.iva>0)L.push({cuenta:'IVA Compras (Crédito Tributario)',debe:g.iva,haber:0});
  L.push({cuenta:hab,debe:0,haber:g.total});g.asientoId=postAsiento(g.fecha,'Compra '+g.num+' · '+g.prov,L,'compra-'+g.id)}
/* v2 · Inmutabilidad (7 años): NO se borra el asiento; se genera contra-asiento rev-compra-<id> y el original queda anulado:true */
function quitarAsientoCompra(g){if(!g.asientoId)return;const A=activeCli.contData.asientos,o=A.find(a=>a.id===g.asientoId);g.asientoId=null;if(!o||o.anulado)return;
  const rid=postAsiento(o.fecha,'Reversa '+(o.glosa||''),(o.detalle||[]).map(l=>({cuenta:l.cuenta,cod:l.cod,debe:+l.haber||0,haber:+l.debe||0})),'rev-compra-'+g.id);
  o.anulado=true;o.revertidoPor=rid;const r=A.find(a=>a.id===rid);if(r)r.reversaDe=o.id;g.asientoAnuladoId=o.id}
/* v2 · Inmutabilidad: contra-asiento de todo asiento vigente que cumpla pred (nunca borra; omite anulados y reversas). Devuelve cuántos revirtió */
function revertirAsientos(pred,tag){const A=activeCli.contData.asientos;let n=0;A.slice().forEach(o=>{if(o.anulado||o.reversaDe||!pred(o))return;const rid=postAsiento(o.fecha,'Reversa '+(o.glosa||''),(o.detalle||[]).map(l=>({cuenta:l.cuenta,cod:l.cod,debe:+l.haber||0,haber:+l.debe||0})),'rev-'+(o.ref||('as-'+o.id)));o.anulado=true;o.revertidoPor=rid;const r=A.find(a=>a.id===rid);if(r)r.reversaDe=o.id;n++});if(n)bit('Contra-asiento',(tag||'')+' · '+n);return n}
function anularCompra(g,motivo){if(!g||g.anulado)return false;quitarAsientoCompra(g);g.clasifPrevia=g.clasificacion||null;g.gastoPersonalPrevio=!!g.gastoPersonal;g.clasificacion='ANULADA';g.gastoPersonal=false;g.anulado=true;g.fechaAnul=new Date().toISOString().slice(0,10);g.motivoAnul=String(motivo||'Anulada por el usuario').slice(0,200);bit('Anuló compra',(g.num||'')+' · contra-asiento rev-compra-'+g.id);return true}
function registrarCompraImportada(rec,opts){
  if(!activeCli)return{ok:false,msg:'Sin cliente'};ensure(activeCli);
  const td=String(rec.tipoDoc||'Factura');
  if(/retenci/i.test(td))return{ok:false,msg:'Omitida (comprobante de retención, no es compra)'};
  if(/cr[eé]dito/i.test(td))return{ok:false,msg:'Omitida (nota de crédito: ajuste manual a la compra original)'};
  const existe=(activeCli.contData.compras||[]).some(c=>(rec.claveAcceso&&c.claveAcceso===rec.claveAcceso)||(c.num===rec.num&&c.provIdent===rec.provIdent&&c.fecha===rec.fecha));
  if(existe)return{ok:false,msg:'Duplicada: '+rec.num,dup:true};
  const base=rec.base||0,base0=rec.base0||0,iva=rec.iva||0,total=rec.total||+(base+base0+iva).toFixed(2),k=clasificarReceptor(rec.idReceptor);
  const c={id:nId(activeCli.contData.compras),fecha:rec.fecha,prov:rec.prov,provTipo:rec.provTipo||'RUC',provIdent:rec.provIdent||'',num:rec.num,claveAcceso:rec.claveAcceso||'',
    tipoGasto:k.cl==='PERSONAL'?'Gasto Personal SRI':(opts?.tipoGasto||'Gasto Operativo'),base,base0,iva,total,pago:opts?.pago||'Crédito',asientoId:null,
    clasificacion:k.cl,motivoRev:k.why||'',idReceptor:rec.idReceptor||'',gastoPersonal:k.cl==='PERSONAL',catPersonal:null,origen:rec.origen||'IMPORT',importado:true};
  activeCli.contData.compras.push(c);
  if(k.cl==='NEGOCIO')contabilizarCompra(c);
  _impS[k.cl]++;
  if(rec.provIdent&&!(activeCli.contData.proveedores||[]).some(p=>p.ident===rec.provIdent)){
    (activeCli.contData.proveedores=activeCli.contData.proveedores||[]).push({id:nId(activeCli.contData.proveedores),tipo:rec.provTipo||'RUC',ident:rec.provIdent,nombre:rec.prov,nomComercial:'',tel:'',email:'',dir:'',agenteRetencion:false,obligadoContabilidad:false})}
  return{ok:true,num:rec.num}}
function setClasifCompra(id,val){const g=activeCli.contData.compras.find(x=>x.id===id);if(!g)return;quitarAsientoCompra(g);g.clasificacion=val;g.motivoRev='';
  if(val==='NEGOCIO'){g.gastoPersonal=false;g.catPersonal=null;if((g.tipoGasto||'').includes('Personal'))g.tipoGasto='Gasto Operativo';contabilizarCompra(g)}
  else if(val==='PERSONAL'){g.gastoPersonal=true;g.tipoGasto='Gasto Personal SRI'}else g.gastoPersonal=false;
  bit('Clasificó compra',g.num+' → '+val);sv();rCompras()}
function setCatCompra(id,v){const g=activeCli.contData.compras.find(x=>x.id===id);if(!g)return;g.catPersonal=v||null;sv();rCompras()}
function _selClasif(g){const c=clasifDe(g),o=(v,t)=>`<option value="${v}" ${c===v?'selected':''}>${t}</option>`;
  return`<select class="inp text-xs" style="width:auto" onchange="setClasifCompra(${g.id},this.value)">${o('NEGOCIO','Negocio (contabilidad)')}${o('PERSONAL','Gasto personal')}${o('REVISAR','Por revisar')}</select>`+(g.motivoRev?`<div class="text-[10px] text-amber-700">${g.motivoRev}</div>`:'')}
function _selCat(g){if(clasifDe(g)!=='PERSONAL')return'—';return`<select class="inp text-xs" style="width:auto" onchange="setCatCompra(${g.id},this.value)"><option value="">Sin clasificar</option>`+CATS_GP.map(c=>`<option ${g.catPersonal===c?'selected':''}>${c}</option>`).join('')+'</select>'}
function rCompras(){
  if(!activeCli)return;
  const desde=document.getElementById('gFDesde')?.value||'',hasta=document.getElementById('gFHasta')?.value||'',filtro=document.getElementById('gFiltroTipo')?.value||'';
  let list=[...(activeCli.contData.compras||[])].reverse();
  if(desde)list=list.filter(g=>g.fecha>=desde);if(hasta)list=list.filter(g=>g.fecha<=hasta);
  if(filtro==='personal')list=list.filter(g=>clasifDe(g)==='PERSONAL');
  if(filtro==='negocio')list=list.filter(g=>clasifDe(g)==='NEGOCIO');
  if(filtro==='revisar')list=list.filter(g=>clasifDe(g)==='REVISAR');
  if(filtro==='cedula')list=list.filter(g=>String(g.provIdent||'').length===10);
  if(filtro==='ruc')list=list.filter(g=>String(g.provIdent||'').length===13);
  const T=c=>fM(list.filter(g=>clasifDe(g)===c).reduce((s,g)=>s+(g.total||0),0));
  document.getElementById('gCount').textContent=list.length+' · Negocio '+T('NEGOCIO')+' · Personal '+T('PERSONAL')+' · Por revisar '+T('REVISAR');
  document.getElementById('comprasTabla').innerHTML=list.map(g=>`<tr>
    <td class="text-xs whitespace-nowrap">${g.fecha||'—'}</td><td>${g.prov||'—'}${g.importado?' <span class="badge b-i">Imp</span>':''}</td>
    <td class="text-xs font-mono">${g.provIdent||'—'}</td><td class="text-xs font-mono">${g.num||'—'}</td>
    <td>${_selClasif(g)}</td><td class="text-xs">${g.tipoGasto||'—'}</td><td class="text-xs">${_selCat(g)}</td>
    <td>${fM(g.base||0)}</td><td>${fM(g.iva||0)}</td><td class="font-semibold">${fM(g.total||0)}</td><td>${g.pago||'—'}</td>
    <td><button class="btn btn-d btn-sm" onclick="delCompra(${g.id})"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=12 class="text-slate-400 text-sm">Sin compras</td></tr>'}
// ---- Anulación (no se elimina un comprobante): Res. NAC-DGERCGC25-00000014 y 25-00000017 ----

/** Emite nota de crédito interna ligada a una factura (codDoc 04). No transmite al SRI. */
function emitirNotaCredito(ventaId){
  if(!activeCli)return;
  const v=(activeCli.contData.ventas||[]).find(x=>x.id===ventaId);
  if(!v){toast('Venta no encontrada',true);return}
  if(v.estado==='ANULADA'){toast('La factura ya está anulada',true);return}
  if(v.tipoId==='CONSUMIDOR_FINAL'){toast('No se puede emitir NC a consumidor final (Res. SRI)',true);return}
  if(v.codDoc==='04'||v.esNotaCredito){toast('El documento ya es una nota de crédito',true);return}
  const maxTotal=v.total||0;
  const motivo=(prompt('Motivo de la nota de crédito (obligatorio):')||'').trim();
  if(!motivo)return;
  let monto=prompt('Monto de la NC (máx. '+maxTotal.toFixed(2)+'). Deje vacío para anular el total:',String(maxTotal));
  if(monto===null)return;
  monto=monto===''?maxTotal:+monto;
  if(!(monto>0)||monto>maxTotal+0.001){toast('Monto inválido',true);return}
  const ratio=monto/maxTotal;
  const base=+(v.base*ratio).toFixed(2), base0=+(v.base0*ratio).toFixed(2), iva=+(v.iva*ratio).toFixed(2);
  const total=+(base+base0+iva).toFixed(2);
  // secuencial NC
  const estab=(v.estab||'001').toString().padStart(3,'0');
  const pto=(v.ptoEmi||'001').toString().padStart(3,'0');
  const key=estab+'-'+pto+'-NC';
  if(!activeCli.contData.secMap)activeCli.contData.secMap={};
  const sec=activeCli.contData.secMap[key]||1;
  activeCli.contData.secMap[key]=sec+1;
  const num=estab+'-'+pto+'-'+String(sec).padStart(9,'0');
  const ncId=nId(activeCli.contData.ventas);
  const nc={
    id:ncId,fecha:new Date().toISOString().slice(0,10),cliente:v.cliente,ident:v.ident,tipoId:v.tipoId,
    dir:v.dir,email:v.email,tel:v.tel,num,estab,ptoEmi:pto,codDoc:'04',esNotaCredito:true,
    facturaRelacionada:v.num,facturaRelacionadaId:v.id,motivoNC:motivo,
    base:-base,base0:-base0,iva:-iva,total:-total,pago:v.pago,
    lineas:(v.lineas||[]).map(l=>({...l,cant:+(l.cant*ratio).toFixed(4),sub:+(l.sub*ratio).toFixed(2),tot:+(l.tot*ratio).toFixed(2)})),
    estado:'EMITIDA',cobrado:0
  };
  activeCli.contData.ventas.push(nc);
  // Reverso de stock + kárdex
  let costoNC=0;
  if(window.JAV_INV&&JAV_INV.devolucionNC)costoNC=JAV_INV.devolucionNC(v,nc);
  else (nc.lineas||[]).forEach(l=>{
    if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p)p.stock=+(p.stock+(l.cant||0)).toFixed(2)}
  });
  // Asiento reverso ventas
  const lineasAs=[
    {cuenta:'Ventas',debe:base+base0,haber:0},
    {cuenta:'IVA por Pagar',debe:iva,haber:0},
    {cuenta:(v.pago==='Crédito'?'Cuentas por Cobrar':'Caja'),debe:0,haber:total}
  ];
  postAsiento(nc.fecha,'NC '+num+' sobre '+v.num+' · '+motivo,lineasAs,'nc-'+ncId);
  if(costoNC>0)postAsiento(nc.fecha,'Reverso costo NC '+num,[{cuenta:'Inventario',debe:+costoNC.toFixed(2),haber:0},{cuenta:'Costo de Ventas',debe:0,haber:+costoNC.toFixed(2)}],'nccogs-'+ncId);
  // Ajustar cobrado de factura si aplica
  if(v.cobrado!=null)v.cobrado=Math.max(0,+(v.cobrado-total).toFixed(2));
  if(Math.abs(monto-maxTotal)<0.02){v.estado='ANULADA';v.motivoAnul='NC '+num+' · '+motivo;v.fechaAnul=nc.fecha}
  bit('Nota de crédito',num+' → '+v.num+' '+fM(total));
  sv();rVentas();toast('Nota de crédito '+num+' registrada (uso interno / preparar XML en facturador autorizado)');
}

function delVenta(id){
  const v=activeCli.contData.ventas.find(x=>x.id===id);if(!v)return;
  if(v.estado==='ANULADA'){toast('Ya está anulada',true);return}
  if(v.tipoId==='CONSUMIDOR_FINAL'){toast('Facturas a consumidor final no se pueden anular ni acreditar con nota de crédito (Res. 25-00000014, art. 3)',true);return}
  const f=new Date(v.fecha+'T12:00:00');let lim=new Date(f.getFullYear(),f.getMonth()+1,7,23,59,59);
  while([0,6].includes(lim.getDay()))lim.setDate(lim.getDate()+1);
  if(new Date()>lim){toast('Venció el plazo de anulación en línea (hasta el día 7 del mes siguiente). Emita nota de crédito dentro de 12 meses.',true);return}
  if(!confirm('¿Esta factura sustenta devolución de impuestos o es comercial negociable ya negociada? Si es así NO puede anularse. ¿Continuar?'))return;
  const m=(prompt('Motivo de la anulación (obligatorio):')||'').trim();if(!m)return;
  const hoy=new Date().toISOString().slice(0,10);
  (v.lineas||[]).forEach(l=>{if(l.prodId){const p=activeCli.contData.productos.find(x=>x.id==l.prodId);if(p)p.stock=+(p.stock+(l.cant||0)).toFixed(2)}});
  activeCli.contData.asientos.filter(a=>a.ref==='venta-'+id||a.ref==='cogs-'+id).forEach(a=>postAsiento(hoy,'ANULACIÓN '+a.glosa,a.detalle.map(l=>({cuenta:l.cuenta,debe:l.haber,haber:l.debe})),'anul-'+id));
  v.estado='ANULADA';v.motivoAnul=m;v.fechaAnul=hoy;v.anulacionSRIPendiente=true;
  bit('Anuló venta',v.num+' · '+m);sv();rVentas();toast('Anulada en el ERP. Regístrela también en SRI en línea (Facturación electrónica → Anulación); el comprobante se conserva 7 años.')}


/* =====================================================================
   V6.7 — MÓDULO ÚNICO DE REPORTES PDF · JAVTEFACONSULTING
   Membrete + datos del contribuyente + pie de página en TODAS las hojas
   ===================================================================== */
const PDFX={
  C:{navy:[16,42,67],navy2:[36,59,83],gold:[201,162,39],gris:[100,116,139],claro:[241,245,249],linea:[203,213,225]},
  empresa(){const p=db.perfil||{};return{nombre:(p.nombre||'JAVTEFACONSULTING').toUpperCase(),ruc:p.ruc||'',email:p.email||'',tel:p.telefono||'',dir:p.direccion||''}},
  nuevo(o){
    if(!window.jspdf){toast('jsPDF no disponible',true);return null}
    const{jsPDF}=window.jspdf,doc=new jsPDF(o.orient==='l'?'l':'p','mm','a4');
    doc._x={titulo:o.titulo||'Reporte',sub:o.sub||'',periodo:o.periodo||'',cli:o.cli===undefined?activeCli:o.cli,w:doc.internal.pageSize.getWidth(),h:doc.internal.pageSize.getHeight(),m:14,gen:new Date()};
    this.cabecera(doc);return doc},
  // ---- Membrete (se repite en cada hoja) ----
  cabecera(doc){
    const x=doc._x,E=this.empresa(),C=this.C;
    doc.setFillColor(...C.navy);doc.rect(0,0,x.w,22,'F');
    doc.setFillColor(...C.gold);doc.rect(0,22,x.w,1.4,'F');
    doc.setFillColor(...C.gold);doc.roundedRect(x.m,5,12,12,2,2,'F');
    doc.setTextColor(...C.navy);doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text('JC',x.m+6,12.6,{align:'center'});
    doc.setTextColor(255,255,255);doc.setFontSize(14);doc.text('JAVTEFA',x.m+16,11);
    doc.setTextColor(...C.gold);doc.text('CONSULTING',x.m+16+doc.getTextWidth('JAVTEFA')+0.8,11);
    doc.setTextColor(203,213,225);doc.setFont('helvetica','normal');doc.setFontSize(7.5);
    doc.text('SISTEMA ERP · Contabilidad · Tributación · Talento Humano · Firma Electrónica',x.m+16,16);
    doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(11);
    doc.text(String(x.titulo).toUpperCase(),x.w-x.m,10.5,{align:'right'});
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(203,213,225);
    const s2=[x.sub,x.periodo].filter(Boolean).join('  ·  ');if(s2)doc.text(s2,x.w-x.m,16,{align:'right'});
    doc.setTextColor(0,0,0);x.y=30},
  // ---- Bloque DATOS DEL CONTRIBUYENTE ----
  contribuyente(doc){
    const x=doc._x,c=x.cli,C=this.C;if(!c)return;
    const W=x.w-2*x.m,col=W/2,lh=4.6;
    const flags=[c.obligadoContabilidad?'Obligado a llevar contabilidad':'No obligado a llevar contabilidad',c.agenteRetencion?'Agente de retención':null,c.contribuyenteEspecial?'Contribuyente especial':null,c.facturacionElectronica!==false?'Facturación electrónica':null].filter(Boolean).join(' · ');
    const L=[['Razón social',c.nombre],[(c.tipoId==='Cédula'||c.tipoId==='CEDULA'?'Cédula':'RUC'),c.ident],['Régimen',c.regimen||'—'],['Actividad',[c.actividad,c.ciiu].filter(Boolean).join(' · ')||'—']];
    const R=[['Dirección',c.dir||'—'],['Teléfono',c.tel||'—'],['Correo',c.email||'—'],['Condición',flags]];
    const wrap=(t,w)=>doc.splitTextToSize(String(t==null?'':t),w);
    doc.setFontSize(8);
    const hL=L.reduce((s,r)=>s+Math.max(1,wrap(r[1],col-34).length)*lh,0),hR=R.reduce((s,r)=>s+Math.max(1,wrap(r[1],col-30).length)*lh,0),bh=Math.max(hL,hR)+10;
    if(x.y+bh>x.h-22){this.pagina(doc)}
    doc.setFillColor(...C.claro);doc.setDrawColor(...C.linea);doc.roundedRect(x.m,x.y,W,bh,1.5,1.5,'FD');
    doc.setFillColor(...C.navy);doc.rect(x.m,x.y,W,5.2,'F');
    doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(8);doc.text('DATOS DEL CONTRIBUYENTE',x.m+3,x.y+3.7);
    const pr=(arr,x0,lw)=>{let y=x.y+10;arr.forEach(r=>{doc.setFont('helvetica','bold');doc.setTextColor(...C.navy2);doc.setFontSize(7.5);doc.text(r[0]+':',x0,y);doc.setFont('helvetica','normal');doc.setTextColor(30,41,59);const ls=wrap(r[1],col-lw-4);doc.text(ls,x0+lw,y);y+=Math.max(1,ls.length)*lh})};
    pr(L,x.m+3,31);pr(R,x.m+col+2,22);
    doc.setTextColor(0,0,0);x.y+=bh+4},
  // ---- Subtítulo de sección ----
  seccion(doc,t){const x=doc._x;if(x.y>x.h-35)this.pagina(doc);doc.setFont('helvetica','bold');doc.setFontSize(9.5);doc.setTextColor(...this.C.navy);doc.text(t,x.m,x.y);doc.setDrawColor(...this.C.gold);doc.setLineWidth(0.5);doc.line(x.m,x.y+1.3,x.m+22,x.y+1.3);doc.setLineWidth(0.2);doc.setTextColor(0,0,0);x.y+=5},
  texto(doc,t,o){o=o||{};const x=doc._x;doc.setFont('helvetica',o.b?'bold':'normal');doc.setFontSize(o.s||8.5);doc.setTextColor(...(o.c||[51,65,85]));const ls=doc.splitTextToSize(String(t),x.w-2*x.m);if(x.y+ls.length*4>x.h-20)this.pagina(doc);doc.text(ls,x.m,x.y);x.y+=ls.length*4+1.5;doc.setTextColor(0,0,0)},
  pagina(doc){doc.addPage();this.cabecera(doc)},
  // ---- Tabla con estilo de marca ----
  tabla(doc,head,body,o){o=o||{};const x=doc._x,C=this.C;
    doc.autoTable({startY:x.y,head:head?[head]:undefined,body,theme:'grid',margin:{left:x.m,right:x.m,top:30,bottom:20},
      styles:{fontSize:o.fs||8.5,cellPadding:1.8,lineColor:C.linea,lineWidth:0.15,textColor:[30,41,59],overflow:'linebreak'},
      headStyles:{fillColor:C.navy,textColor:255,fontStyle:'bold',halign:'left'},
      alternateRowStyles:{fillColor:[248,250,252]},columnStyles:o.cols||{},foot:o.foot?[o.foot]:undefined,showFoot:'lastPage',
      footStyles:{fillColor:C.claro,textColor:C.navy,fontStyle:'bold'},
      didDrawPage:d=>{if(d.pageNumber>1)PDFX.cabecera(doc)}});
    x.y=doc.lastAutoTable.finalY+5},
  kpis(doc,items){const x=doc._x,C=this.C,n=items.length,W=x.w-2*x.m,g=3,w=(W-g*(n-1))/n;
    if(x.y+18>x.h-20)this.pagina(doc);
    items.forEach((it,i)=>{const x0=x.m+i*(w+g);doc.setFillColor(...C.claro);doc.setDrawColor(...C.linea);doc.roundedRect(x0,x.y,w,15,1.5,1.5,'FD');doc.setFillColor(...(it.color||C.gold));doc.rect(x0,x.y,1.4,15,'F');
      doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(...C.navy);doc.text(String(it.v),x0+4,x.y+7.5);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...C.gris);doc.text(String(it.l).toUpperCase(),x0+4,x.y+12.5)});
    doc.setTextColor(0,0,0);x.y+=21},
  firma(doc,izq,der){const x=doc._x;if(x.y>x.h-50)this.pagina(doc);const y=x.y+22,w=(x.w-2*x.m-20)/2;doc.setDrawColor(100,116,139);doc.setLineWidth(0.3);
    doc.line(x.m,y,x.m+w,y);doc.line(x.m+w+20,y,x.m+2*w+20,y);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(71,85,105);
    doc.text(izq||'Elaborado por',x.m+w/2,y+4.5,{align:'center'});doc.text(der||'Revisado / Aprobado',x.m+w+20+w/2,y+4.5,{align:'center'});x.y=y+9;doc.setLineWidth(0.2);doc.setTextColor(0,0,0)},
  // ---- Pie de página en todas las hojas (llamar al final) ----
  pie(doc){const x=doc._x,E=this.empresa(),C=this.C,n=doc.getNumberOfPages();
    const ctc=[E.email,E.tel,E.dir].filter(Boolean).join('  ·  ');
    for(let i=1;i<=n;i++){doc.setPage(i);
      doc.setDrawColor(...C.gold);doc.setLineWidth(0.6);doc.line(x.m,x.h-15,x.w-x.m,x.h-15);doc.setLineWidth(0.2);
      doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(...C.navy);doc.text(E.nombre+(E.ruc?'  ·  RUC '+E.ruc:''),x.m,x.h-10.5);
      doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...C.gris);
      if(ctc)doc.text(ctc,x.m,x.h-6.8);
      doc.text('Documento de control interno y apoyo contable. No reemplaza comprobantes autorizados ni declaraciones presentadas en el SRI.',x.m,x.h-3.4);
      doc.setFont('helvetica','bold');doc.setTextColor(...C.navy);doc.text('Página '+i+' de '+n,x.w-x.m,x.h-10.5,{align:'right'});
      doc.setFont('helvetica','normal');doc.setTextColor(...C.gris);
      doc.text('Generado: '+x.gen.toLocaleString('es-EC')+' · Usuario: '+(typeof curUser!=='undefined'?curUser:'—'),x.w-x.m,x.h-6.8,{align:'right'})}
    doc.setTextColor(0,0,0)},
  guardar(doc,nombre,msg){this.pie(doc);doc.save(nombre.replace(/[^\w\-.]+/g,'_'));bit('PDF',doc._x.titulo+(doc._x.cli?' · '+doc._x.cli.nombre:''));toast(msg||'PDF generado')}
};
const _mesTxt=(selId,anioId)=>{const s=document.getElementById(selId);return (s?.selectedOptions?.[0]?.text||'')+' '+(document.getElementById(anioId)?.value||'')};

/* ---------- Reportes existentes, ahora con membrete / contribuyente / pie ---------- */
function expFirmasPDF(){
  const doc=PDFX.nuevo({titulo:'Firmas electrónicas',sub:'Cartera de firmas',cli:null,periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  const lista=db.clientes.filter(c=>c.servicios?.firma);let tot=0;
  const body=lista.map(c=>{ensureFirmaData(c);tot+=+c.firmaData.pvp||0;const d=diasR(c.firmaData.fCaduc);return[c.nombre,c.ident,c.firmaData.periodoLabel||'—',c.firmaData.fCaduc||'—',d<=0?'Caducada':d<=30?'Por vencer ('+d+' d)':'Vigente',fM(c.firmaData.pvp)]});
  PDFX.kpis(doc,[{v:lista.length,l:'Firmas registradas'},{v:body.filter(r=>r[4]==='Caducada').length,l:'Caducadas',color:[220,38,38]},{v:body.filter(r=>/Por vencer/.test(r[4])).length,l:'Por vencer ≤30 días',color:[245,158,11]},{v:fM(tot),l:'PVP total'}]);
  PDFX.seccion(doc,'Detalle por cliente');
  PDFX.tabla(doc,['Cliente','Identificación','Período','Vence','Estado','PVP'],body,{cols:{5:{halign:'right'}}});
  PDFX.guardar(doc,'firmas_'+new Date().toISOString().slice(0,10)+'.pdf');
}
function expProductosPDF(){
  if(!activeCli)return;
  const doc=PDFX.nuevo({titulo:'Inventario de productos',sub:'Kárdex resumido',orient:'l',periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  const P=activeCli.contData.productos||[];let val=0;
  const body=P.map(p=>{val+=(+p.stock||0)*(+p.costo||0);return[p.cod,p.barcode||'',p.nom,p.categoria||'',String(p.stock),fM(p.precio),fM(p.costo),fM((+p.stock||0)*(+p.costo||0)),p.iva?'15%':'0%',p.estado||'ACTIVO']});
  PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:P.length,l:'Productos'},{v:P.filter(p=>p.min!=null&&p.stock<=p.min).length,l:'Bajo mínimo',color:[220,38,38]},{v:fM(val),l:'Valor del inventario (costo)'}]);
  PDFX.tabla(doc,['Código','Barras','Producto','Categoría','Stock','P. venta','Costo','Valor stock','IVA','Estado'],body,{fs:8,cols:{4:{halign:'right'},5:{halign:'right'},6:{halign:'right'},7:{halign:'right'}}});
  PDFX.guardar(doc,'inventario_'+activeCli.ident+'.pdf','PDF inventario generado');
}
function expConcTPDF(){
  if(!activeCli)return;const r=calcConcT();
  const doc=PDFX.nuevo({titulo:'Conciliación tributaria',sub:'Utilidad contable → base imponible',periodo:_mesTxt('ctMes','ctAnio')});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.seccion(doc,'Resumen');
  PDFX.tabla(doc,['Concepto','Valor'],[['Utilidad contable',fM(r.util)],['Base imponible',fM(Math.max(0,r.base))],['Retenciones a favor',fM(r.retRec)],['IVA por pagar',document.getElementById('ctIvaPagar')?.textContent||'$0.00']],{cols:{1:{halign:'right'}}});
  PDFX.texto(doc,'Aplique la tabla progresiva vigente del SRI sobre la base imponible al declarar el Formulario 101/102.',{s:7.5,c:[100,116,139]});
  PDFX.firma(doc);PDFX.guardar(doc,'conc_tributaria_'+activeCli.ident+'.pdf');
}
function informeCierrePDF(){
  const d=window._cz||datosCierreMes();if(!activeCli)return;
  const doc=PDFX.nuevo({titulo:'Informe de pre-cierre',sub:'Cierre contable mensual',periodo:d.mesNom+' '+d.anio});if(!doc)return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:fM(d.ventas),l:'Ventas netas'},{v:fM(d.compras),l:'Compras / gastos negocio'},{v:fM(d.util),l:'Utilidad',color:d.util>=0?[5,150,105]:[220,38,38]},{v:fM(d.ivaNeto||0),l:'IVA neto'}]);
  PDFX.seccion(doc,'Detalle');
  PDFX.tabla(doc,['Concepto','Documentos','Valor'],[['Ventas (sin IVA, sin anuladas)',String(d.nV),fM(d.ventas)],['Compras de negocio (sin IVA)',String(d.nC),fM(d.compras)],['Utilidad del período','',fM(d.util)],['IVA neto (generado − crédito)','',fM(d.ivaNeto||0)]],{cols:{1:{halign:'center'},2:{halign:'right'}}});
  PDFX.texto(doc,'Las compras clasificadas como gasto personal o «por revisar» no se incluyen en la contabilidad del negocio.',{s:7.5,c:[100,116,139]});
  PDFX.firma(doc,'Contador','Representante legal');PDFX.guardar(doc,'cierre_'+d.pref+'_'+activeCli.ident+'.pdf');
}
function expFormSRIPDF(){
  if(!activeCli)return;
  const formId=document.getElementById('sriFormSel').value,desde=document.getElementById('sriDesde').value,hasta=document.getElementById('sriHasta').value,s=sumPeriodo(desde,hasta);
  const doc=PDFX.nuevo({titulo:'Resumen formulario SRI',sub:'Formulario '+formId,periodo:desde+' a '+hasta});if(!doc)return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:fM(s.vBase+s.vBase0),l:'Ventas'},{v:fM(s.vIva),l:'IVA ventas'},{v:fM(s.cIva),l:'Crédito tributario'},{v:fM(s.ivaPagar),l:s.ivaPagar>=0?'IVA a pagar':'Crédito a favor',color:s.ivaPagar>=0?[220,38,38]:[5,150,105]}]);
  PDFX.seccion(doc,'IVA');
  PDFX.tabla(doc,['Concepto','Base','IVA'],[['Ventas gravadas',fM(s.vBase),fM(s.vIva)],['Ventas 0% / exentas',fM(s.vBase0),'—'],['Compras gravadas (negocio)',fM(s.cBase),fM(s.cIva)],['IVA neto','',fM(s.ivaPagar)]],{cols:{1:{halign:'right'},2:{halign:'right'}}});
  PDFX.seccion(doc,'Retenciones del período');
  PDFX.tabla(doc,['Concepto','IVA','Renta'],[['Retenciones emitidas',fM(s.retIva),fM(s.retRenta)],['Retenciones recibidas',fM(s.retIvaRec),fM(s.retRentaRec)]],{cols:{1:{halign:'right'},2:{halign:'right'}}});
  PDFX.texto(doc,'Valores de apoyo calculados desde el ERP. Verifique contra el formulario oficial antes de presentarlo en SRI en línea.',{s:7.5,c:[100,116,139]});
  PDFX.guardar(doc,'SRI_'+formId+'_'+activeCli.ident+'.pdf','PDF formulario SRI generado');
}
function verRolPDF(id){
  const n=(activeCli.contData.nominas||[]).find(x=>x.id===id);if(!n){toast('No disponible',true);return}
  const doc=PDFX.nuevo({titulo:'Rol de pagos',sub:n.empleadoNombre,periodo:'Período '+n.periodo+' · '+n.fecha});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.seccion(doc,'Datos del trabajador');
  PDFX.tabla(doc,null,[['Empleado',n.empleadoNombre],['Cédula',n.empleadoCedula||'—'],['Días trabajados',String(n.dias||30)]],{cols:{0:{fontStyle:'bold',cellWidth:50}}});
  PDFX.seccion(doc,'Ingresos y descuentos');
  PDFX.tabla(doc,['Concepto','Ingresos','Descuentos'],[['Total ingresos (sueldo, extras y otros)',fM(n.totalIngresos),''],['Décimo tercero',fM(n.dec3||0),''],['Décimo cuarto',fM(n.dec4||0),''],['Fondos de reserva',fM(n.fondo||0),''],['Aporte personal IESS','',fM(n.iess)],['Préstamos y otros descuentos','',fM((n.prestamos||0)+(n.otrosDescuentos||0))]],{foot:['NETO A PAGAR','',fM(n.neto)],cols:{1:{halign:'right'},2:{halign:'right'}}});
  PDFX.firma(doc,'Empleador','Recibí conforme · Trabajador');PDFX.guardar(doc,'rol_'+String(n.empleadoNombre).replace(/\s+/g,'_')+'_'+n.fecha+'.pdf','PDF rol generado');
}
function expNominasPDF(){
  if(!activeCli)return;const N=activeCli.contData.nominas||[];
  const doc=PDFX.nuevo({titulo:'Historial de nómina',sub:'Roles de pago',orient:'l',periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  const s=k=>N.reduce((a,n)=>a+(+n[k]||0),0);
  PDFX.contribuyente(doc);PDFX.kpis(doc,[{v:N.length,l:'Roles'},{v:fM(s('totalIngresos')),l:'Total ingresos'},{v:fM(s('iess')),l:'IESS personal'},{v:fM(s('iessPat')),l:'IESS patronal'},{v:fM(s('neto')),l:'Neto pagado'}]);
  PDFX.tabla(doc,['Fecha','Empleado','Período','Ingresos','IESS pers.','Neto','IESS patr.'],N.map(n=>[n.fecha,n.empleadoNombre,n.periodo||'',fM(n.totalIngresos),fM(n.iess),fM(n.neto),fM(n.iessPat||0)]),{cols:{3:{halign:'right'},4:{halign:'right'},5:{halign:'right'},6:{halign:'right'}}});
  PDFX.guardar(doc,'nominas_'+activeCli.ident+'.pdf','PDF historial generado');
}

/** Exporta ATS simplificado (TXT) del período — apoyo; validar vs DIMM/ATS oficial SRI */

/* ===== CUMPLIMIENTO NORMATIVO MULTI-ENTIDAD ===== */
function _cump(){
  if(!activeCli)return null;
  ensure(activeCli);
  if(!activeCli.contData.cumplimiento){
    activeCli.contData.cumplimiento={
      obligaciones:[],
      superC:{tipo:'',expediente:'',eeff:'no',ultBalance:'',junta:'',capital:0,obs:'',docs:[]},
      minTrab:{trabajadores:0,reglamento:'no',sso:'no',utilidades:'',inspeccion:'',iess:'',obs:'',obligs:[]},
      uafe:{sujeto:'no',oficial:'',manual:'no',umbral:10000,ultReporte:'',capacitacion:'',opsRevisadas:{}},
      senae:{registrado:'no',codigo:'',agente:''},
      niif:{marco:'NIIF para las PYMES',moneda:'USD',politicas:'no',checks:{}},
      inen:{aplica:'no',normas:'',docs:[]},
      otras:[]
    };
  }
  return activeCli.contData.cumplimiento;
}
const NIIF_CHECKS=[
  'Estado de situación financiera','Estado de resultados integral','Estado de cambios en el patrimonio',
  'Estado de flujos de efectivo','Notas a los estados financieros','Política de inventarios documentada',
  'Política de PPE / depreciación','Deterioro de activos revisado','Partes relacionadas reveladas',
  'Hechos posteriores evaluados','Negocio en marcha evaluado','Conciliación tributaria documentada'
];
function generarObligacionesCumple(){
  const c=_cump();if(!c)return;
  const anio=new Date().getFullYear();
  const base=[
    {ent:'SRI',obl:'Declaración IVA (mensual/semestral según sujeto)',per:'Mensual/Semestral',mes:0},
    {ent:'SRI',obl:'Anexo ATS / reportes transaccionales',per:'Mensual',mes:0},
    {ent:'SRI',obl:'Declaración Impuesto a la Renta',per:'Anual',mes:3},
    {ent:'IESS',obl:'Planillas de aportes',per:'Mensual',mes:0},
    {ent:'Min. Trabajo',obl:'Utilidades a trabajadores (si aplica)',per:'Anual',mes:4},
    {ent:'Min. Trabajo',obl:'Contratos registrados en sistema',per:'Eventual',mes:0},
    {ent:'Super. Compañías',obl:'Presentación de EEFF (sociedades)',per:'Anual',mes:4},
    {ent:'Super. Compañías',obl:'Nómina de administradores actualizada',per:'Eventual',mes:0},
    {ent:'UAFE',obl:'Reporte de operaciones / sujeto obligado',per:'Según normativa',mes:0},
    {ent:'Municipio',obl:'Patente municipal / tasa de habilitación',per:'Anual',mes:1},
    {ent:'SENAE',obl:'DAU y liquidaciones aduaneras',per:'Por operación',mes:0},
    {ent:'Bomberos',obl:'Permiso de funcionamiento',per:'Anual',mes:0},
    {ent:'ARCSA',obl:'Notificaciones / permisos sanitarios (si aplica)',per:'Según producto',mes:0},
    {ent:'MIES',obl:'Permisos de funcionamiento social (si aplica)',per:'Anual',mes:0},
    {ent:'INEN',obl:'Certificados de conformidad / rotulado',per:'Según producto',mes:0},
    {ent:'Ambiente',obl:'Permisos ambientales (si aplica)',per:'Según actividad',mes:0}
  ];
  const existentes=new Set((c.obligaciones||[]).map(o=>o.ent+'|'+o.obl));
  base.forEach(b=>{
    const k=b.ent+'|'+b.obl;
    if(existentes.has(k))return;
    let vence='';
    if(b.mes>0)vence=anio+'-'+String(b.mes).padStart(2,'0')+'-28';
    else vence=anio+'-'+String(new Date().getMonth()+1).padStart(2,'0')+'-28';
    c.obligaciones.push({id:Date.now()+Math.random(),ent:b.ent,obl:b.obl,per:b.per,vence,estado:'Pendiente',evidencia:''});
  });
  sv();rCumple();toast('Obligaciones generadas / actualizadas para '+anio);
}
function rCumple(){
  const c=_cump();if(!c)return;
  // Sincronizar datos cruzados
  syncLaboralDesdeNomina();
  const list=c.obligaciones||[];
  const hoy=new Date().toISOString().slice(0,10);
  let ok=0,pend=0,venc=0;
  list.forEach(o=>{
    if(o.estado==='Cumplido')ok++;
    else if(o.vence&&o.vence<hoy)venc++;
    else pend++;
  });
  const nEmp=empleadosActivos().length;
  const nV=(activeCli.contData.ventas||[]).filter(v=>v.estado!=='ANULADA').length;
  const nC=(activeCli.contData.compras||[]).length;
  const kpi=document.getElementById('cumpleKpis');
  if(kpi)kpi.innerHTML=`
    <div class="card-s"><div class="num text-lg">${list.length}</div><div class="lbl">Obligaciones</div></div>
    <div class="card-s"><div class="num text-lg text-emerald-700">${ok}</div><div class="lbl">Cumplidas</div></div>
    <div class="card-s"><div class="num text-lg text-amber-600">${pend}</div><div class="lbl">Pendientes</div></div>
    <div class="card-s"><div class="num text-lg text-red-600">${venc}</div><div class="lbl">Vencidas</div></div>
    <div class="card-s"><div class="num text-lg">${nEmp}</div><div class="lbl">Trabajadores (nómina)</div></div>
    <div class="card-s"><div class="num text-lg">${nV}</div><div class="lbl">Ventas</div></div>
    <div class="card-s"><div class="num text-lg">${nC}</div><div class="lbl">Compras</div></div>`;
  const tb=document.getElementById('cumpleTabla');
  if(!tb)return;
  tb.innerHTML=list.map(o=>{
    const est=o.estado==='Cumplido'?'b-ok':(o.vence&&o.vence<hoy?'b-e':'b-w');
    return `<tr>
      <td class="text-xs font-semibold">${o.ent}</td><td class="text-xs">${o.obl}</td><td class="text-xs">${o.per||'—'}</td>
      <td class="text-xs">${o.vence||'—'}</td>
      <td><select class="inp text-xs" style="width:auto" onchange="setOblCumple('${o.id}',this.value)">
        <option ${o.estado==='Pendiente'?'selected':''}>Pendiente</option>
        <option ${o.estado==='Cumplido'?'selected':''}>Cumplido</option>
        <option ${o.estado==='No aplica'?'selected':''}>No aplica</option>
      </select> <span class="badge ${est}">${o.estado}</span></td>
      <td class="text-xs">${o.evidencia||'—'}</td>
      <td><button class="btn btn-o btn-sm" onclick="editOblCumple('${o.id}')"><i class="fas fa-pen"></i></button>
      <button class="btn btn-d btn-sm" onclick="delOblCumple('${o.id}')"><i class="fas fa-trash"></i></button></td></tr>`;
  }).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Sin obligaciones. Pulse «Generar obligaciones del año».</td></tr>';
}
function setOblCumple(id,val){const c=_cump();const o=c.obligaciones.find(x=>String(x.id)===String(id));if(!o)return;o.estado=val;sv();rCumple()}
function editOblCumple(id){
  const c=_cump();const o=c.obligaciones.find(x=>String(x.id)===String(id));if(!o)return;
  const ev=prompt('Evidencia / Nº trámite / observación:',o.evidencia||'');
  if(ev===null)return;o.evidencia=ev;
  const ve=prompt('Fecha vencimiento (YYYY-MM-DD):',o.vence||'');
  if(ve!==null&&ve)o.vence=ve;
  sv();rCumple();
}
function delOblCumple(id){if(!confirm('¿Eliminar?'))return;const c=_cump();c.obligaciones=c.obligaciones.filter(x=>String(x.id)!==String(id));sv();rCumple()}
function exportarMatrizCumple(){
  const c=_cump();if(!c)return;
  let csv='Entidad,Obligacion,Periodicidad,Vence,Estado,Evidencia\n';
  (c.obligaciones||[]).forEach(o=>{csv+=`"${o.ent}","${o.obl}","${o.per||''}","${o.vence||''}","${o.estado}","${(o.evidencia||'').replace(/"/g,'')}"\n`});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='matriz_cumplimiento_'+activeCli.ident+'.csv';a.click();toast('CSV exportado');
}
function pdfPanelCumple(){
  if(!activeCli||typeof PDFX==='undefined'){toast('PDF no disponible',true);return}
  const c=_cump();
  const doc=PDFX.nuevo({titulo:'Panel de cumplimiento normativo',sub:'Matriz multi-entidad',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;
  PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Entidad','Obligación','Vence','Estado','Evidencia'],
    (c.obligaciones||[]).map(o=>[o.ent,o.obl,o.vence||'',o.estado,o.evidencia||'']),{fs:7});
  PDFX.texto(doc,'Documento de control interno. La presentación oficial se realiza en los portales de cada entidad.',{s:7.5,c:[100,116,139]});
  PDFX.guardar(doc,'cumplimiento_'+activeCli.ident+'.pdf');
}
/* Super Compañías */
function rSuperC(){
  const c=_cump();if(!c)return;const s=c.superC;
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v??''};
  set('scTipo',s.tipo);set('scExp',s.expediente);set('scEeff',s.eeff);set('scUltBalance',s.ultBalance);
  set('scJunta',s.junta);set('scCapital',s.capital||0);set('scObs',s.obs);
  document.getElementById('scDocTabla').innerHTML=(s.docs||[]).map((d,i)=>`<tr><td>${d.nom}</td><td>${d.fecha||'—'}</td><td>${d.estado}</td>
    <td><button class="btn btn-d btn-sm" onclick="delSuperCDoc(${i})"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin documentos</td></tr>';
}
function svSuperC(){
  const c=_cump();if(!c)return;
  c.superC={...c.superC,tipo:document.getElementById('scTipo').value,expediente:document.getElementById('scExp').value,
    eeff:document.getElementById('scEeff').value,ultBalance:document.getElementById('scUltBalance').value,
    junta:document.getElementById('scJunta').value,capital:+document.getElementById('scCapital').value||0,
    obs:document.getElementById('scObs').value,docs:c.superC.docs||[]};
  sv();toast('Superintendencia de Compañías guardado');
}
function addSuperCDoc(){
  const c=_cump();const nom=document.getElementById('scDocNom').value.trim();if(!nom)return;
  c.superC.docs=c.superC.docs||[];
  c.superC.docs.push({nom,fecha:document.getElementById('scDocFecha').value,estado:document.getElementById('scDocEst').value});
  document.getElementById('scDocNom').value='';sv();rSuperC();
}
function delSuperCDoc(i){const c=_cump();c.superC.docs.splice(i,1);sv();rSuperC()}
function pdfSuperC(){
  if(!activeCli||typeof PDFX==='undefined')return;const s=_cump().superC;
  const doc=PDFX.nuevo({titulo:'Informe Superintendencia de Compañías',sub:'Cumplimiento societario',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Tipo societario',s.tipo||'—'],['Expediente',s.expediente||'—'],['Obligado EEFF',s.eeff],['Último balance',s.ultBalance||'—'],['Última junta',s.junta||'—'],['Capital',fM(s.capital)],['Obs.',s.obs||'—']]);
  if((s.docs||[]).length){PDFX.seccion(doc,'Documentos');PDFX.tabla(doc,['Documento','Fecha','Estado'],s.docs.map(d=>[d.nom,d.fecha||'',d.estado]));}
  PDFX.guardar(doc,'super_companias_'+activeCli.ident+'.pdf');
}
/* Min Trabajo */
function rMinTrab(){
  const c=_cump();if(!c)return;
  const mt=syncLaboralDesdeNomina()||c.minTrab;
  const set=(id,v)=>{const e=document.getElementById(id);if(e&&document.activeElement!==e)e.value=v??''};
  // Nº trabajadores siempre desde nómina (readonly visual)
  const elT=document.getElementById('mtTrab');
  if(elT){elT.value=mt.trabajadores||0;elT.readOnly=true;elT.title='Automático desde nómina ('+(mt.trabajadores||0)+' activos)'}
  set('mtReglamento',mt.reglamento||'no');
  set('mtSso',mt.sso||'no');
  set('mtUtil',mt.utilidades||'');
  set('mtInspec',mt.inspeccion||'');
  set('mtIess',mt.iess||'');
  set('mtObs',mt.obs||'');
  // Tabla de empleados sincronizados
  let box=document.getElementById('mtEmpSync');
  if(!box){
    const panel=document.querySelector('#sec-cMinTrab .panel');
    if(panel){
      const d=document.createElement('div');
      d.className='mt-4';
      d.innerHTML='<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-sync text-gold-500 mr-1"></i> Plantilla desde Nómina (automático)</h3><div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Empleado</th><th>Cédula</th><th>Contrato</th><th>Ingreso</th><th>Antigüedad</th><th>Fondos reserva</th><th>Sueldo</th></tr></thead><tbody id="mtEmpSync"></tbody></table></div><p class="text-[10px] text-slate-500 mt-1">Los datos se toman del módulo Nómina. Edite empleados allí; aquí solo se reflejan.</p>';
      panel.appendChild(d);
      box=document.getElementById('mtEmpSync');
    }
  }
  if(box){
    box.innerHTML=(mt.empleadosSync||[]).map(e=>`<tr>
      <td class="text-xs font-medium">${e.nom}</td><td class="text-xs">${e.cedula||'—'}</td>
      <td class="text-xs">${e.contrato}</td><td class="text-xs">${e.fechaIngreso||'—'}</td>
      <td class="text-xs">${e.antiguedadAnios} años</td>
      <td>${e.fondosReserva?'<span class="badge b-ok">Sí (≥1 año)</span>':'<span class="badge b-w">Aún no</span>'}</td>
      <td class="text-xs">${fM(e.sueldo)}</td></tr>`).join('')||'<tr><td colspan=7 class="text-slate-400 text-sm">Sin empleados en nómina. Regístrelos en el módulo Nómina.</td></tr>';
  }
  document.getElementById('mtOblTabla').innerHTML=(mt.obligs||[]).map((o,i)=>`<tr>
    <td>${o.obl}${o.auto?' <span class="badge b-i">auto</span>':''}</td><td>${o.vence||'—'}</td>
    <td><select class="inp text-xs" style="width:auto" onchange="_cump().minTrab.obligs[${i}].estado=this.value;sv()">
      <option ${o.estado==='Pendiente'?'selected':''}>Pendiente</option>
      <option ${o.estado==='Cumplido'?'selected':''}>Cumplido</option>
    </select></td><td></td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin obligaciones</td></tr>';
  // Aviso reglamento
  let tip=document.getElementById('mtTipLey');
  if(!tip){
    const p=document.querySelector('#sec-cMinTrab .panel');
    if(p){tip=document.createElement('p');tip.id='mtTipLey';tip.className='text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-2 mt-2';p.insertBefore(tip,p.firstChild)}
  }
  if(tip){
    const n=mt.trabajadores||0;
    tip.innerHTML='<i class="fas fa-info-circle"></i> <b>'+n+' trabajador(es) activo(s)</b> según nómina. '
      +(n>=15?'A partir de 15 trabajadores es obligatorio el <b>reglamento interno</b>. ':'')
      +( (mt.empleadosSync||[]).filter(e=>e.fondosReserva).length
        ? (mt.empleadosSync.filter(e=>e.fondosReserva).length)+' con derecho a <b>fondos de reserva</b>. '
        : 'Ninguno alcanza aún 1 año para fondos de reserva. ');
  }
}
function svMinTrab(){
  const c=_cump();if(!c)return;
  const m=c.minTrab;
  c.minTrab={...m,trabajadores:+document.getElementById('mtTrab').value||0,reglamento:document.getElementById('mtReglamento').value,
    sso:document.getElementById('mtSso').value,utilidades:document.getElementById('mtUtil').value,
    inspeccion:document.getElementById('mtInspec').value,iess:document.getElementById('mtIess').value,obs:document.getElementById('mtObs').value,obligs:m.obligs||[]};
  sv();toast('Min. Trabajo guardado');
}
function pdfMinTrab(){
  if(!activeCli||typeof PDFX==='undefined')return;const m=_cump().minTrab;
  const doc=PDFX.nuevo({titulo:'Cumplimiento laboral',sub:'Ministerio de Trabajo / IESS',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Trabajadores',String(m.trabajadores||0)],['Reglamento interno',m.reglamento],['SSO',m.sso],['Utilidades',m.utilidades||'—'],['Inspección',m.inspeccion||'—'],['IESS patronal',m.iess||'—'],['Notas',m.obs||'—']]);
  PDFX.guardar(doc,'min_trabajo_'+activeCli.ident+'.pdf');
}
/* UAFE */
function rUafe(){
  const c=_cump();if(!c)return;const u=c.uafe;
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v??''};
  set('uafeSujeto',u.sujeto);set('uafeOficial',u.oficial);set('uafeManual',u.manual);
  set('uafeUmbral',u.umbral||10000);set('uafeUltRep',u.ultReporte);set('uafeCapac',u.capacitacion);
  detectarOpsUafe(true);
}
function svUafe(){
  const c=_cump();if(!c)return;
  c.uafe={...c.uafe,sujeto:document.getElementById('uafeSujeto').value,oficial:document.getElementById('uafeOficial').value,
    manual:document.getElementById('uafeManual').value,umbral:+document.getElementById('uafeUmbral').value||10000,
    ultReporte:document.getElementById('uafeUltRep').value,capacitacion:document.getElementById('uafeCapac').value};
  sv();toast('UAFE guardado');
}
function detectarOpsUafe(silent){
  const c=_cump();if(!c||!activeCli)return;
  const um=+document.getElementById('uafeUmbral')?.value||c.uafe.umbral||10000;
  const ops=[];
  (activeCli.contData.ventas||[]).filter(v=>v.estado!=='ANULADA'&&Math.abs(+v.total||0)>=um).forEach(v=>ops.push({fecha:v.fecha,tipo:'Venta',nombre:v.cliente,monto:Math.abs(v.total),pago:v.pago,id:'V'+v.id}));
  (activeCli.contData.compras||[]).filter(g=>Math.abs(+g.total||0)>=um).forEach(g=>ops.push({fecha:g.fecha,tipo:'Compra',nombre:g.prov,monto:Math.abs(g.total),pago:g.pago,id:'C'+g.id}));
  ops.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  const rev=c.uafe.opsRevisadas||{};
  document.getElementById('uafeOpsTabla').innerHTML=ops.slice(0,50).map(o=>`<tr>
    <td class="text-xs">${o.fecha}</td><td>${o.tipo}</td><td class="text-xs">${o.nombre}</td><td class="font-semibold">${fM(o.monto)}</td><td>${o.pago||'—'}</td>
    <td><select class="inp text-xs" style="width:auto" onchange="_cump().uafe.opsRevisadas['${o.id}']=this.value;sv()">
      <option ${rev[o.id]==='Pendiente'||!rev[o.id]?'selected':''}>Pendiente</option>
      <option ${rev[o.id]==='Revisada OK'?'selected':''}>Revisada OK</option>
      <option ${rev[o.id]==='Reportar'?'selected':''}>Reportar</option>
    </select></td></tr>`).join('')||'<tr><td colspan=6 class="text-slate-400 text-sm">No hay operaciones sobre el umbral</td></tr>';
  if(!silent)toast(ops.length+' operación(es) ≥ '+fM(um));
}
function pdfUafe(){
  if(!activeCli||typeof PDFX==='undefined')return;const u=_cump().uafe;
  const doc=PDFX.nuevo({titulo:'UAFE · Prevención PLA/FT',sub:'Control interno de operaciones',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Sujeto obligado',u.sujeto],['Oficial de cumplimiento',u.oficial||'—'],['Manual PLA/FT',u.manual],['Umbral USD',fM(u.umbral)],['Último reporte',u.ultReporte||'—'],['Capacitación',u.capacitacion||'—']]);
  PDFX.texto(doc,'Las operaciones listadas en el ERP son de control interno. Los reportes oficiales se presentan en los canales UAFE.',{s:7.5,c:[100,116,139]});
  PDFX.guardar(doc,'uafe_'+activeCli.ident+'.pdf');
}
/* SENAE */
function rSenae(){
  const c=_cump();if(!c)return;const s=c.senae;
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v??''};
  set('senaeReg',s.registrado);set('senaeCod',s.codigo);set('senaeAgente',s.agente);
  const imps=activeCli.contData.importaciones||[];
  const liqs=activeCli.contData.liquidaciones||[];
  const box=document.getElementById('senaeResumen');
  if(box)box.innerHTML=`<div class="grid grid-cols-2 md:grid-cols-4 gap-3">
    <div class="card-s"><div class="num text-base">${imps.length}</div><div class="lbl">DAU / importaciones</div></div>
    <div class="card-s"><div class="num text-base">${liqs.length}</div><div class="lbl">Liquidaciones</div></div>
    <div class="card-s"><div class="num text-base">${fM(imps.reduce((a,x)=>a+(+x.total||+x.valor||0),0))}</div><div class="lbl">Valor importado (ref.)</div></div>
    <div class="card-s"><div class="num text-base">${(activeCli.contData.provExterior||[]).length}</div><div class="lbl">Prov. exterior</div></div>
  </div><p class="text-xs text-slate-500 mt-2">Detalle operativo en módulos DAU y Liquidación aduanera.</p>`;
}
function svSenae(){
  const c=_cump();if(!c)return;
  c.senae={registrado:document.getElementById('senaeReg').value,codigo:document.getElementById('senaeCod').value,agente:document.getElementById('senaeAgente').value};
  sv();toast('SENAE guardado');
}
function pdfSenae(){
  if(!activeCli||typeof PDFX==='undefined')return;const s=_cump().senae;
  const doc=PDFX.nuevo({titulo:'SENAE · Resumen aduanero',sub:'Importaciones y liquidaciones',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Registrado',s.registrado],['Código operador',s.codigo||'—'],['Agente aduana',s.agente||'—'],['N° importaciones',String((activeCli.contData.importaciones||[]).length)],['N° liquidaciones',String((activeCli.contData.liquidaciones||[]).length)]]);
  PDFX.guardar(doc,'senae_'+activeCli.ident+'.pdf');
}
/* NIIF */
function rNiif(){
  const c=_cump();if(!c)return;const n=c.niif;
  document.getElementById('niifMarco').value=n.marco||'NIIF para las PYMES';
  document.getElementById('niifMoneda').value=n.moneda||'USD';
  document.getElementById('niifPol').value=n.politicas||'no';
  const box=document.getElementById('niifCheckBox');
  box.innerHTML='<p class="text-xs font-bold text-navy-800 mb-2">Checklist de preparación de EEFF</p><div class="grid grid-cols-1 md:grid-cols-2 gap-1">'+
    NIIF_CHECKS.map((t,i)=>{
      const k='c'+i;const on=!!(n.checks||{})[k];
      return `<label class="flex items-center gap-2 text-xs"><input type="checkbox" ${on?'checked':''} onchange="_cump().niif.checks=(_cump().niif.checks||{});_cump().niif.checks['${k}']=this.checked;sv()"> ${t}</label>`;
    }).join('')+'</div>';
}
function svNiif(){
  const c=_cump();if(!c)return;
  c.niif={...c.niif,marco:document.getElementById('niifMarco').value,moneda:document.getElementById('niifMoneda').value,politicas:document.getElementById('niifPol').value,checks:c.niif.checks||{}};
  sv();toast('NIIF guardado');
}
function pdfNiif(){
  if(!activeCli||typeof PDFX==='undefined')return;const n=_cump().niif;
  const doc=PDFX.nuevo({titulo:'NIIF / Marco contable',sub:n.marco||'',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Marco',n.marco],['Moneda',n.moneda],['Políticas documentadas',n.politicas]]);
  PDFX.seccion(doc,'Checklist');
  PDFX.tabla(doc,['Requisito','Estado'],NIIF_CHECKS.map((t,i)=>[t,(n.checks||{})['c'+i]?'Cumple':'Pendiente']));
  PDFX.guardar(doc,'niif_'+activeCli.ident+'.pdf');
}
/* INEN */
function rInen(){
  const c=_cump();if(!c)return;const n=c.inen;
  document.getElementById('inenAplica').value=n.aplica||'no';
  document.getElementById('inenNormas').value=n.normas||'';
  document.getElementById('inenTabla').innerHTML=(n.docs||[]).map((d,i)=>`<tr><td>${d.nom}</td><td>${d.vence||'—'}</td><td>${d.estado}</td>
    <td><button class="btn btn-d btn-sm" onclick="_cump().inen.docs.splice(${i},1);sv();rInen()"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=4 class="text-slate-400 text-sm">Sin certificados</td></tr>';
}
function addInenDoc(){
  const c=_cump();const nom=document.getElementById('inenDoc').value.trim();if(!nom)return;
  c.inen.docs=c.inen.docs||[];
  c.inen.docs.push({nom,vence:document.getElementById('inenVence').value,estado:document.getElementById('inenEst').value});
  document.getElementById('inenDoc').value='';sv();rInen();
}
function svInen(){
  const c=_cump();if(!c)return;
  c.inen={...c.inen,aplica:document.getElementById('inenAplica').value,normas:document.getElementById('inenNormas').value,docs:c.inen.docs||[]};
  sv();toast('INEN guardado');
}
function pdfInen(){
  if(!activeCli||typeof PDFX==='undefined')return;const n=_cump().inen;
  const doc=PDFX.nuevo({titulo:'INEN · Normas técnicas',sub:'Certificados y RTE',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Campo','Valor'],[['Aplica INEN/RTE',n.aplica],['Normas',n.normas||'—']]);
  if((n.docs||[]).length)PDFX.tabla(doc,['Documento','Vence','Estado'],n.docs.map(d=>[d.nom,d.vence||'',d.estado]));
  PDFX.guardar(doc,'inen_'+activeCli.ident+'.pdf');
}
/* Otras entidades */
function rOtrasEnt(){
  const c=_cump();if(!c)return;
  document.getElementById('oeTabla').innerHTML=(c.otras||[]).map((o,i)=>`<tr>
    <td>${o.ent}</td><td>${o.obl}</td><td>${o.vence||'—'}</td>
    <td><select class="inp text-xs" style="width:auto" onchange="_cump().otras[${i}].estado=this.value;sv()">
      <option ${o.estado==='Pendiente'?'selected':''}>Pendiente</option>
      <option ${o.estado==='Vigente'?'selected':''}>Vigente</option>
      <option ${o.estado==='Vencido'?'selected':''}>Vencido</option>
    </select></td>
    <td><button class="btn btn-d btn-sm" onclick="_cump().otras.splice(${i},1);sv();rOtrasEnt()"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin registros</td></tr>';
}
function addOtraEnt(){
  const c=_cump();const obl=document.getElementById('oeObl').value.trim();if(!obl)return;
  c.otras=c.otras||[];
  c.otras.push({ent:document.getElementById('oeEnt').value,obl,vence:document.getElementById('oeVence').value,estado:'Pendiente'});
  document.getElementById('oeObl').value='';sv();rOtrasEnt();
}
function pdfOtrasEnt(){
  if(!activeCli||typeof PDFX==='undefined')return;const c=_cump();
  const doc=PDFX.nuevo({titulo:'Otras entidades de control',sub:'MIES, Municipio, ARCSA, Ambiente, etc.',periodo:new Date().toLocaleDateString('es-EC')});
  if(!doc)return;PDFX.contribuyente(doc);
  PDFX.tabla(doc,['Entidad','Obligación','Vence','Estado'],(c.otras||[]).map(o=>[o.ent,o.obl,o.vence||'',o.estado]));
  PDFX.guardar(doc,'otras_entidades_'+activeCli.ident+'.pdf');
}


function exportarATS(){
  if(!activeCli){toast('Seleccione un cliente',true);return}
  if(typeof puede==='function'&&!puede('ats')){toast('Sin permiso',true);return}
  const desde=prompt('ATS desde (YYYY-MM-DD):',new Date().toISOString().slice(0,8)+'01');
  if(!desde)return;
  const hasta=prompt('ATS hasta (YYYY-MM-DD):',new Date().toISOString().slice(0,10));
  if(!hasta)return;
  const en=f=>f&&f>=desde&&f<=hasta;
  const V=(activeCli.contData.ventas||[]).filter(v=>en(v.fecha)&&v.estado!=='ANULADA');
  const ventas=V.filter(v=>!v.esNotaCredito&&v.codDoc!=='04');
  const ncs=V.filter(v=>v.esNotaCredito||v.codDoc==='04');
  const C=(activeCli.contData.compras||[]).filter(g=>en(g.fecha)&&clasifDe(g)==='NEGOCIO');
  const R=(activeCli.contData.retenciones||[]).filter(r=>en(r.fecha));
  const esc=s=>String(s||'').replace(/\|/g,'/').replace(/\n/g,' ');
  let lines=[];
  lines.push('ATS_APOYO|JAVTEFACONSULTING|'+esc(activeCli.nombre)+'|'+esc(activeCli.ident)+'|'+desde+'|'+hasta);
  lines.push('RESUMEN|VENTAS|'+ventas.length+'|'+ventas.reduce((s,v)=>s+(+v.total||0),0).toFixed(2));
  lines.push('RESUMEN|NC|'+ncs.length+'|'+ncs.reduce((s,v)=>s+Math.abs(+v.total||0),0).toFixed(2));
  lines.push('RESUMEN|COMPRAS|'+C.length+'|'+C.reduce((s,g)=>s+(+g.total||0),0).toFixed(2));
  lines.push('RESUMEN|RETENCIONES|'+R.length+'|'+R.reduce((s,r)=>s+(+r.retIva||0)+(+r.retRenta||0),0).toFixed(2));
  lines.push('DETALLE|TIPO|FECHA|IDENT|RAZON_SOCIAL|NUMERO|DOC_REL|BASE15|BASE0|IVA|TOTAL|RET_RENTA|RET_IVA');
  ventas.forEach(v=>lines.push(['VTA',v.fecha,esc(v.ident),esc(v.cliente),esc(v.num),'',(+v.base||0).toFixed(2),(+v.base0||0).toFixed(2),(+v.iva||0).toFixed(2),(+v.total||0).toFixed(2),'0.00','0.00'].join('|')));
  ncs.forEach(v=>lines.push(['NC',v.fecha,esc(v.ident),esc(v.cliente),esc(v.num),esc(v.facturaRelacionada),Math.abs(+v.base||0).toFixed(2),Math.abs(+v.base0||0).toFixed(2),Math.abs(+v.iva||0).toFixed(2),Math.abs(+v.total||0).toFixed(2),'0.00','0.00'].join('|')));
  C.forEach(g=>lines.push(['CMP',g.fecha,esc(g.provIdent),esc(g.prov),esc(g.num),'',(+g.base||0).toFixed(2),(+g.base0||0).toFixed(2),(+g.iva||0).toFixed(2),(+g.total||0).toFixed(2),(+g.retRenta||0).toFixed(2),(+g.retIva||0).toFixed(2)].join('|')));
  R.forEach(r=>lines.push(['RET',r.fecha,esc(r.ident),esc(r.contraparte),esc(r.numComp||''),'',(+r.base||0).toFixed(2),'0.00',(+r.iva||0).toFixed(2),'0.00',(+r.retRenta||0).toFixed(2),(+r.retIva||0).toFixed(2)].join('|')));
  const blob=new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='ATS_'+activeCli.ident+'_'+desde+'_'+hasta+'.txt';a.click();
  bit('Exportó ATS',desde+'..'+hasta+' V'+ventas.length+' C'+C.length+' R'+R.length);
  toast('ATS de apoyo exportado ('+lines.length+' líneas)');
}


function genPDFResumen(){
  if(!activeCli)return;const d=activeCli.contData,V=d.ventas.filter(v=>v.estado!=='ANULADA'),Cn=d.compras.filter(g=>clasifDe(g)==='NEGOCIO'),Cp=d.compras.filter(g=>clasifDe(g)==='PERSONAL'),Cr=d.compras.filter(g=>clasifDe(g)==='REVISAR');
  const T=(a)=>a.reduce((s,x)=>s+(+x.total||0),0);
  const doc=PDFX.nuevo({titulo:'Resumen ejecutivo',sub:'Actividad del contribuyente',periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:fM(T(V)),l:'Ventas'},{v:fM(T(Cn)),l:'Compras negocio'},{v:fM(T(Cp)),l:'Gasto personal',color:[100,116,139]},{v:fM(T(Cr)),l:'Por revisar',color:[245,158,11]}]);
  PDFX.seccion(doc,'Volumen de información');
  PDFX.tabla(doc,['Concepto','Cantidad','Valor'],[['Ventas emitidas (no anuladas)',String(V.length),fM(T(V))],['Compras de negocio (contabilidad)',String(Cn.length),fM(T(Cn))],['Compras — gasto personal',String(Cp.length),fM(T(Cp))],['Compras — por revisar',String(Cr.length),fM(T(Cr))],['Productos en inventario',String(d.productos.length),''],['Asientos contables',String(d.asientos.length),'']],{cols:{1:{halign:'center'},2:{halign:'right'}}});
  PDFX.guardar(doc,'resumen_'+activeCli.ident+'.pdf','PDF resumen generado');
}
function _tablaDom(sel){const r=[];document.querySelectorAll(sel+' tr').forEach(tr=>{const t=[...tr.querySelectorAll('td')];if(t.length)r.push(t.map(c=>c.textContent.trim()))});return r}
function genPDFBalance(){
  if(!activeCli)return;rBG();const rows=_tablaDom('#bgTabla');
  const doc=PDFX.nuevo({titulo:'Balance general',sub:'Estado de situación financiera',periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.tabla(doc,['Código','Cuenta','Valor'],rows,{cols:{2:{halign:'right'}}});PDFX.firma(doc,'Contador','Representante legal');PDFX.guardar(doc,'balance_'+activeCli.ident+'.pdf');
}
function genPDFER(){
  if(!activeCli)return;rER();const rows=_tablaDom('#erTabla');
  const doc=PDFX.nuevo({titulo:'Estado de resultados',sub:'Pérdidas y ganancias',periodo:'Corte '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.tabla(doc,['Cuenta','Valor'],rows,{cols:{1:{halign:'right'}}});PDFX.firma(doc,'Contador','Representante legal');PDFX.guardar(doc,'er_'+activeCli.ident+'.pdf');
}
function pdfCierreCaja(){
  if(!activeCli)return;const d=window._cc||{},g=id=>+document.getElementById(id)?.value||0,fecha=document.getElementById('ccFecha')?.value||'';
  const doc=PDFX.nuevo({titulo:'Cierre de caja',sub:'Cajero: '+(document.getElementById('ccCajero')?.value||'—'),periodo:fecha});if(!doc)return;
  const dif=g('ccDiff');PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:fM(g('ccTeorico')),l:'Saldo teórico'},{v:fM(g('ccEfectivo')),l:'Efectivo contado'},{v:fM(dif),l:'Diferencia',color:Math.abs(dif)<0.01?[5,150,105]:[220,38,38]}]);
  PDFX.seccion(doc,'Detalle');
  PDFX.tabla(doc,['Concepto','Valor'],[['Saldo inicial',fM(g('ccInicial'))],['Ventas en efectivo',fM(d.efec||0)],['Tarjeta / transferencias',fM(d.tarj||0)],['Ventas a crédito',fM(d.cred||0)],['Egresos de caja',fM(g('ccEgresos'))],['Observación',document.getElementById('ccObs')?.value||'—']],{cols:{1:{halign:'right'}}});
  PDFX.firma(doc,'Cajero','Supervisor');PDFX.guardar(doc,'cierre_caja_'+activeCli.ident+'_'+fecha+'.pdf');
}

/* ---------- Reportes NUEVOS ---------- */
function pdfArqueo(){
  if(!activeCli)return;const r=calcArqueo(),fecha=document.getElementById('arFecha')?.value||'',ef=(activeCli.contData.ventas||[]).filter(v=>v.fecha===fecha&&v.estado!=='ANULADA');
  const doc=PDFX.nuevo({titulo:'Arqueo de caja',sub:'Conteo físico por denominación',periodo:fecha});if(!doc)return;
  PDFX.contribuyente(doc);
  PDFX.kpis(doc,[{v:fM(r.sistema),l:'Saldo teórico (efectivo)'},{v:fM(r.contado),l:'Saldo físico'},{v:fM(r.dif),l:'Diferencia',color:Math.abs(r.dif)<0.01?[5,150,105]:[220,38,38]}]);
  PDFX.seccion(doc,'Detalle del conteo físico');const rows=[];document.querySelectorAll('#denomsBox input').forEach(i=>{const v=+i.dataset.val,q=+i.value||0;rows.push([(v>=1?'Billete/moneda de ':'Moneda de ')+'$'+v.toFixed(2),String(q),fM(v),fM(q*v)])});
  PDFX.tabla(doc,['Denominación','Cantidad','Valor unit.','Subtotal'],rows,{foot:['Total físico','','',fM(r.contado)],cols:{1:{halign:'center'},2:{halign:'right'},3:{halign:'right'}}});
  PDFX.seccion(doc,'Ingresos del día por método de pago');const m={};ef.forEach(v=>{m[v.pago]=(m[v.pago]||0)+v.total});
  PDFX.tabla(doc,['Método','Valor'],['Efectivo','Transferencia','Tarjeta','Crédito'].map(k=>[k,fM(m[k]||0)]),{cols:{1:{halign:'right'}}});
  if(document.getElementById('arObs')?.value)PDFX.texto(doc,'Observación: '+document.getElementById('arObs').value);
  PDFX.firma(doc,'Responsable de caja','Supervisor');PDFX.guardar(doc,'arqueo_'+activeCli.ident+'_'+fecha+'.pdf','PDF arqueo generado');
}
function pdfDashboardDespacho(){
  const C=db.clientes||[];let vt=0,cob=0;C.forEach(c=>(c.contData?.ventas||[]).forEach(v=>{if(v.estado==='ANULADA')return;vt+=v.total;cob+=(v.cobrado!=null?v.cobrado:v.total)}));
  const doc=PDFX.nuevo({titulo:'Dashboard del despacho',sub:'Resumen general',cli:null,periodo:'Generado '+new Date().toLocaleDateString('es-EC')});if(!doc)return;
  const cad=C.filter(c=>c.servicios?.firma&&diasR(c.firmaData?.fCaduc)<=0).length,pv=C.filter(c=>c.servicios?.firma&&diasR(c.firmaData?.fCaduc)>0&&diasR(c.firmaData?.fCaduc)<=30).length;
  PDFX.kpis(doc,[{v:C.length,l:'Total clientes'},{v:fM(vt),l:'Ventas totales'},{v:fM(cob),l:'Total cobrado',color:[5,150,105]}]);
  PDFX.kpis(doc,[{v:fM(vt-cob),l:'Pendiente de cobro',color:[245,158,11]},{v:cad,l:'Firmas caducadas',color:[220,38,38]},{v:pv,l:'Por vencer ≤30 d',color:[245,158,11]}]);
  PDFX.seccion(doc,'Cartera de clientes');
  PDFX.tabla(doc,['Cliente','Identificación','Régimen','Servicios','Estado'],C.map(c=>[c.nombre,c.ident,c.regimen||'—',['servicios'].map(()=>[c.servicios?.firma?'Firma':'',c.servicios?.contabilidad?'Contable':'',c.servicios?.rh?'RH':''].filter(Boolean).join(' · '))[0],c.estado||'']));
  PDFX.guardar(doc,'dashboard_despacho_'+new Date().toISOString().slice(0,10)+'.pdf');
}
function pdfVentas(){
  if(!activeCli)return;const desde=document.getElementById('vFDesde')?.value||'',hasta=document.getElementById('vFHasta')?.value||'';
  let L=[...(activeCli.contData.ventas||[])];if(desde)L=L.filter(v=>v.fecha>=desde);if(hasta)L=L.filter(v=>v.fecha<=hasta);
  const OK=L.filter(v=>v.estado!=='ANULADA'),s=k=>OK.reduce((a,v)=>a+(+v[k]||0),0);
  const doc=PDFX.nuevo({titulo:'Registro de ventas',sub:'Comprobantes emitidos',orient:'l',periodo:(desde||'inicio')+' a '+(hasta||'hoy')});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.kpis(doc,[{v:OK.length,l:'Comprobantes válidos'},{v:fM(s('base')+s('base0')),l:'Subtotal'},{v:fM(s('iva')),l:'IVA'},{v:fM(s('total')),l:'Total'}]);
  PDFX.tabla(doc,['Fecha','N° comprobante','Cliente','Identificación','Base','IVA','Total','Pago','Estado'],L.map(v=>[v.fecha,v.num,v.cliente,v.ident||'',fM((+v.base||0)+(+v.base0||0)),fM(v.iva),fM(v.total),v.pago,v.estado==='ANULADA'?'ANULADA':'Emitida']),{fs:8,cols:{4:{halign:'right'},5:{halign:'right'},6:{halign:'right'}}});
  PDFX.guardar(doc,'ventas_'+activeCli.ident+'.pdf');
}
function pdfCompras(){
  if(!activeCli)return;const desde=document.getElementById('gFDesde')?.value||'',hasta=document.getElementById('gFHasta')?.value||'';
  let L=[...(activeCli.contData.compras||[])];if(desde)L=L.filter(g=>g.fecha>=desde);if(hasta)L=L.filter(g=>g.fecha<=hasta);
  const T=c=>L.filter(g=>clasifDe(g)===c).reduce((a,g)=>a+(+g.total||0),0),N={NEGOCIO:'Negocio',PERSONAL:'Personal',REVISAR:'Por revisar'};
  const doc=PDFX.nuevo({titulo:'Registro de compras y gastos',sub:'Clasificación negocio / personal',orient:'l',periodo:(desde||'inicio')+' a '+(hasta||'hoy')});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.kpis(doc,[{v:fM(T('NEGOCIO')),l:'Negocio (contabilidad)',color:[5,150,105]},{v:fM(T('PERSONAL')),l:'Gasto personal',color:[100,116,139]},{v:fM(T('REVISAR')),l:'Por revisar',color:[245,158,11]}]);
  PDFX.tabla(doc,['Fecha','Proveedor','RUC emisor','N° comprobante','Clasificación','Categoría','Base','IVA','Total'],L.map(g=>[g.fecha,g.prov,g.provIdent||'',g.num||'',N[clasifDe(g)],g.catPersonal||'',fM((+g.base||0)+(+g.base0||0)),fM(g.iva),fM(g.total)]),{fs:7.5,cols:{6:{halign:'right'},7:{halign:'right'},8:{halign:'right'}}});
  PDFX.guardar(doc,'compras_'+activeCli.ident+'.pdf');
}
function pdfDiario(){
  if(!activeCli)return;const desde=document.getElementById('dFDesde')?.value||'',hasta=document.getElementById('dFHasta')?.value||'';
  let A=[...(activeCli.contData.asientos||[])].sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||a.id-b.id);if(desde)A=A.filter(a=>a.fecha>=desde);if(hasta)A=A.filter(a=>a.fecha<=hasta);
  const doc=PDFX.nuevo({titulo:'Libro diario',sub:'Asientos contables',periodo:(desde||'inicio')+' a '+(hasta||'hoy')});if(!doc)return;
  PDFX.contribuyente(doc);const body=[];let D=0,H=0;
  A.forEach((a,i)=>{body.push([{content:'Asiento '+(i+1)+' · '+a.fecha+' · '+a.glosa,colSpan:3,styles:{fontStyle:'bold',fillColor:[241,245,249]}}]);a.detalle.forEach(l=>{D+=+l.debe||0;H+=+l.haber||0;body.push([(l.haber?'      ':'')+l.cuenta,l.debe?fM(l.debe):'',l.haber?fM(l.haber):''])})});
  PDFX.tabla(doc,['Cuenta','Debe','Haber'],body,{foot:['Sumas iguales',fM(D),fM(H)],cols:{1:{halign:'right'},2:{halign:'right'}}});
  PDFX.guardar(doc,'diario_'+activeCli.ident+'.pdf');
}


/* ===== V6.15 · MOTOR DE APLICABILIDAD NORMATIVA (según perfil del contribuyente) ===== */
const FAM=r=>/Popular/.test(r||'')?1:/Emprendedor/.test(r||'')?2:3,_f=n=>'$'+(+n||0).toLocaleString('es-EC',{minimumFractionDigits:2});
function perfilC(c){
  const p=c.perfilReg=c.perfilReg||{},id=String(c.ident||''),soc=c.tipoId==='RUC'&&['6','9'].includes(id[2]),y=String(new Date().getFullYear());
  const ytd=((c.contData&&c.contData.ventas)||[]).filter(v=>v.estado!=='ANULADA'&&String(v.fecha).startsWith(y)).reduce((s,v)=>s+(+v.base||0)+(+v.base0||0),0);
  const ing=Math.max(+p.ingProy||0,+p.ingAnt||0,ytd),emp=((c.contData&&c.contData.empleados)||[]).filter(e=>(e.estado||'ACTIVO')==='ACTIVO').length;
  const sug=(p.controlada||p.excluido||ing>300000)?'Régimen General':(!soc&&ing<=20000)?'RIMPE Negocio Popular':'RIMPE Emprendedor';
  const fd=FAM(c.regimen),fs=FAM(sug),al=[];
  if(c.regimen==='RIMPE Negocio Popular'&&soc)al.push({n:'e',t:'Una sociedad no puede ser RIMPE Negocio Popular (solo personas naturales). Actualiza la información: corresponde «'+(fs===1?'RIMPE Emprendedor':sug)+'».'});
  else if(fd<fs)al.push({n:'e',t:'No cumples las condiciones para estar en «'+c.regimen+'»: ingresos '+_f(ing)+(p.excluido?' y actividad excluida del RIMPE':'')+(p.controlada?' y entidad controlada (financiera/seguros/EPS)':'')+'. Actualiza la información: corresponde «'+sug+'». El SRI aplica la recategorización desde el ejercicio siguiente según ingresos declarados; confirme en su RUC.'});
  else if(fd>fs&&c.regimen!=='Persona Natural')al.push({n:'i',t:'Con ingresos de '+_f(ing)+' podría corresponder «'+sug+'». Verifique su categoría en el RUC.'});
  if(fd===1&&ing>=18000&&ing<=20000)al.push({n:'w',t:'Ingresos cercanos al tope de Negocio Popular (USD 20.000): vigile el acumulado.'});
  if(fd===2&&ing>=270000&&ing<=300000)al.push({n:'w',t:'Ingresos cercanos al tope RIMPE Emprendedor (USD 300.000): preparar paso a Régimen General.'});
  const oblig=fd===3?(soc||ing>300000||(+p.gastos||0)>240000||(+p.capital||0)>180000):false;
  const niif=(soc||oblig)?(((+p.activos||0)>=4e6||ing>5e6||emp>=200)?'NIIF Completas':'NIIF para PYMES'):'No obligada a NIIF';
  return{p,soc,ing,emp,sug,fd,al,oblig,niif}}
function oblApl(c){
  const P=perfilC(c),p=P.p,y=new Date().getFullYear(),d9=String(c.ident||'')[8]||'0',dia={1:10,2:12,3:14,4:16,5:18,6:20,7:22,8:24,9:26,0:28}[d9],m=new Date().getMonth()+1,D=(mo,d)=>y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'),mens=D(m,dia);
  const NP=P.fd===1,EM=P.fd===2,GE=P.fd===3,E=P.emp>0,R=(ent,obl,per,vence,ap,why)=>({ent,obl,per,vence,ap:!!ap,why:ap?'':why});
  return[
  R('SRI','Declaración anual RIMPE Negocio Popular','Anual',D(3,dia),NP,'Solo aplica a RIMPE Negocio Popular'),
  R('SRI','Declaración IVA (semestral o mensual según ventas)','Semestral/Mensual',mens,EM,'Solo RIMPE Emprendedor'),
  R('SRI','Declaración anual de Impuesto a la Renta RIMPE Emprendedor','Anual',D(P.soc?4:3,dia),EM,'Solo RIMPE Emprendedor'),
  R('SRI','Declaración IVA mensual','Mensual',mens,GE,'Aplica al Régimen General'),
  R('SRI','Anexo transaccional ATS','Mensual',mens,GE,'Aplica al Régimen General'),
  R('SRI','Declaración Impuesto a la Renta (F101/F102)','Anual',D(P.soc?4:3,dia),GE,'Aplica al Régimen General'),
  R('SRI','RDEP (relación de dependencia)','Anual',D(2,dia),E&&!NP,'Sin trabajadores o Negocio Popular'),
  R('SRI','Anexo de accionistas, partícipes y socios (APS)','Anual',D(P.soc?4:3,dia),P.soc,'Solo sociedades'),
  R('Super. Compañías','Estados financieros '+P.niif+' (portal SCVS)','Anual',D(4,30),P.soc,P.fd===1?'Negocio Popular: no presenta estados financieros; mantiene control contable interno':'Solo compañías (sociedades)'),
  R('Super. Compañías','Nómina de administradores y socios','Anual',D(4,30),P.soc,'Solo compañías'),
  R('Super. Compañías','Informe de auditoría externa (activos > USD 1.000.000, verificar)','Anual',D(4,30),P.soc&&(+p.activos||0)>1e6,'Activos ≤ USD 1.000.000 o no es compañía'),
  R('IESS','Planillas de aportes','Mensual',D(m,15),E,'Sin trabajadores en nómina'),
  R('Min. Trabajo','Décimo tercer sueldo','Anual',D(12,24),E,'Sin trabajadores'),
  R('Min. Trabajo','Décimo cuarto sueldo (Costa 15-mar / Sierra-Oriente 15-ago)','Anual',D(8,15),E,'Sin trabajadores'),
  R('Min. Trabajo','Participación de utilidades 15%','Anual',D(P.soc?4:3,P.soc?15:31),E&&(P.soc||P.oblig),'Sin trabajadores o no obligado a contabilidad'),
  R('Min. Trabajo','Reglamento interno de trabajo/SST (≥10 trabajadores)','Eventual',D(12,31),P.emp>=10,'Menos de 10 trabajadores'),
  R('Min. Trabajo','Comité paritario de higiene y seguridad (≥15 trabajadores)','Anual',D(12,31),P.emp>=15,'Menos de 15 trabajadores'),
  R('Min. Trabajo','Cuota de inclusión laboral de personas con discapacidad 4% (≥25)','Anual',D(12,31),P.emp>=25,'Menos de 25 trabajadores'),
  R('UAFE','Reporte de operaciones/transacciones y debida diligencia','Según normativa',mens,p.sujetoUafe,'No es sujeto obligado ante la UAFE'),
  R('SENAE','Declaraciones aduaneras y liquidación de tributos al comercio exterior','Por operación',mens,p.importa,'No importa ni exporta'),
  R('MIES','Permisos y reportes de entidad social','Anual',D(12,31),p.esfl,'No es entidad sin fines de lucro / servicio social'),
  R('Sup. Bancos / SEPS','Reportes a organismo de control financiero','Según normativa',mens,p.controlada,'No es entidad financiera, aseguradora o EPS'),
  R('ARCSA','Permiso de funcionamiento y notificación sanitaria','Anual',D(12,31),p.alimentos,'No elabora/expende alimentos o productos sanitarios'),
  R('INEN','Certificados de conformidad / rotulado (RTE INEN)','Según producto',D(12,31),p.inen,'No comercializa productos con reglamento técnico'),
  R('ISO','Revisión por la dirección y auditoría interna del SGC','Anual',D(12,31),p.iso,'No mantiene sistema de gestión certificado (voluntario)'),
  R('Municipio','Patente municipal / tasa de habilitación','Anual',D(P.soc?5:4,30),true,''),
  R('Bomberos','Permiso de funcionamiento','Anual',D(12,31),true,'')]}
function generarObligacionesCumple(){
  const c=_cump();if(!c)return;c.obligaciones=c.obligaciones||[];let n=0,x=0;
  oblApl(activeCli).forEach(b=>{const k=o=>o.ent===b.ent&&o.obl===b.obl,ex=c.obligaciones.find(k);
    if(b.ap&&!ex){c.obligaciones.push({id:Date.now()+Math.random(),ent:b.ent,obl:b.obl,per:b.per,vence:b.vence,estado:'Pendiente',evidencia:''});n++}
    if(!b.ap&&ex&&ex.estado==='Pendiente'){ex.estado='No aplica';ex.evidencia=b.why;x++}
    if(b.ap&&ex&&ex.estado==='No aplica'){ex.estado='Pendiente';ex.evidencia=''}});
  sv();rCumple();toast('Obligaciones según perfil: '+n+' nuevas, '+x+' marcadas «No aplica»')}
function setPerfil(k,v){const p=activeCli.perfilReg=activeCli.perfilReg||{};p[k]=v;sv();generarObligacionesCumple();rCliDash&&0}
function perfilCumpleUI(){
  const el=document.getElementById('perfilCumple');if(!el||!activeCli)return;const P=perfilC(activeCli),p=P.p,O=oblApl(activeCli);
  const ck=(k,l)=>`<label class="text-xs flex gap-1 items-center"><input type="checkbox" ${p[k]?'checked':''} onchange="setPerfil('${k}',this.checked)"> ${l}</label>`,nu=(k,l)=>`<div><label class="lbl">${l}</label><input type="number" min="0" step="0.01" class="inp" value="${p[k]??''}" onchange="setPerfil('${k}',+this.value)"></div>`;
  const col={e:'bg-red-50 border-red-300 text-red-800',w:'bg-amber-50 border-amber-300 text-amber-800',i:'bg-sky-50 border-sky-300 text-sky-800'};
  el.innerHTML=`<div class="card mb-4"><div class="flex justify-between items-center mb-2"><h3 class="font-bold text-sm"><i class="fas fa-filter"></i> Perfil de aplicabilidad normativa</h3><button class="btn btn-o btn-sm" onclick="pdfPerfilCumple()"><i class="fas fa-file-pdf text-red-500"></i> PDF</button></div>
  ${P.al.map(a=>`<div class="border rounded p-2 mb-2 text-xs ${col[a.n]}"><b>${a.n==='e'?'⚠ ACTUALIZA LA INFORMACIÓN · ':''}</b>${a.t}</div>`).join('')}
  <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-xs"><div><b>Régimen registrado</b><br>${activeCli.regimen||'—'}</div><div><b>Régimen que corresponde</b><br>${P.sug}</div><div><b>Obligado a contabilidad</b><br>${P.oblig?'Sí':'No (control contable interno)'}</div><div><b>Marco NIIF</b><br>${P.niif}</div></div>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">${nu('ingProy','Ingresos proyectados (USD)')}${nu('ingAnt','Ingresos año anterior')}${nu('activos','Activos totales')}${nu('gastos','Costos y gastos año ant.')}${nu('capital','Capital propio')}</div>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-1">${ck('excluido','Actividad excluida del RIMPE (dependencia, profesional, etc.)')}${ck('controlada','Financiera / seguros / EPS')}${ck('sujetoUafe','Sujeto obligado UAFE')}${ck('importa','Importa / exporta')}${ck('esfl','Entidad sin fines de lucro / MIES')}${ck('alimentos','Alimentos / sanitario (ARCSA)')}${ck('inen','Productos con RTE INEN')}${ck('iso','Sistema de gestión ISO')}</div>
  <p class="text-xs text-slate-500 mt-2">Aplican <b>${O.filter(o=>o.ap).length}</b> obligaciones; no aplican ${O.filter(o=>!o.ap).length}. Umbrales: Negocio Popular ≤ USD 20.000 (solo personas naturales); Emprendedor ≤ USD 300.000. Valide siempre en el RUC y en las resoluciones vigentes.</p></div>`}
const _rCump=rCumple;rCumple=function(){_rCump.apply(this,arguments);perfilCumpleUI()};
function _banner(s,fn,msg){const sec=document.getElementById('sec-'+s);if(!sec||!activeCli)return;const o=document.getElementById('bn-'+s);if(o)o.remove();
  if(!fn(perfilC(activeCli))){const d=document.createElement('div');d.id='bn-'+s;d.className='border rounded p-3 mb-3 text-sm bg-amber-50 border-amber-300 text-amber-800';d.innerHTML='<b>No aplica a este contribuyente según su perfil.</b> '+msg+' Si cambió su situación, actualice el <a href="#" onclick="navCli(event,\'cCumple\');return false" class="underline">perfil de cumplimiento</a>.';sec.prepend(d)}}
[['rSuperC','cSuperC',P=>P.soc,'La Superintendencia de Compañías controla sociedades; este contribuyente es persona natural.'],['rMinTrab','cMinTrab',P=>P.emp>0,'No hay trabajadores activos en nómina.'],['rUafe','cUafe',P=>P.p.sujetoUafe,'No está marcado como sujeto obligado ante la UAFE.'],['rSenae','cSenae',P=>P.p.importa,'No está marcado como importador/exportador.'],['rNiif','cNiif',P=>P.soc||P.oblig,'Persona natural RIMPE / no obligada a contabilidad: no presenta estados financieros ni aplica NIIF; debe mantener el control contable interno.'],['rInen','cInen',P=>P.p.inen,'No comercializa productos con reglamento técnico INEN.']].forEach(([f,s,fn,m])=>{const o=window[f];if(typeof o!=='function')return;window[f]=function(){const r=o.apply(this,arguments);try{_banner(s,fn,m)}catch(e){}return r}});
const _rDash=rCliDash;rCliDash=function(){const r=_rDash.apply(this,arguments);try{const s=document.getElementById('sec-cDash'),o=document.getElementById('alertaReg');if(o)o.remove();const a=activeCli&&perfilC(activeCli).al.filter(x=>x.n!=='i');if(s&&a&&a.length){const d=document.createElement('div');d.id='alertaReg';d.className='border rounded p-3 mb-3 text-sm bg-red-50 border-red-300 text-red-800';d.innerHTML=a.map(x=>(x.n==='e'?'<b>⚠ ACTUALIZA LA INFORMACIÓN:</b> ':'')+x.t).join('<br>');s.prepend(d)}}catch(e){}return r};
const _svCli=svCli;svCli=function(){const ip=document.getElementById('cIngProy')?.value,ia=document.getElementById('cIngAnt')?.value,id=(document.getElementById('cIdent')?.value||'').trim();_svCli.apply(this,arguments);
  const c=db.clientes.find(x=>x.ident===id);if(!c)return;const p=c.perfilReg=c.perfilReg||{};if(ip!=='')p.ingProy=+ip;if(ia!=='')p.ingAnt=+ia;sv();
  const a=perfilC(c).al.filter(x=>x.n==='e');if(a.length)setTimeout(()=>alert('⚠ ACTUALIZA LA INFORMACIÓN\n\n'+a.map(x=>x.t).join('\n\n')),60)};
const _edCli=editCli;editCli=function(id){_edCli.apply(this,arguments);const c=db.clientes.find(x=>String(x.id)===String(id)),p=(c&&c.perfilReg)||{},s=(i,v)=>{const e=document.getElementById(i);if(e)e.value=v==null?'':v};s('cIngProy',p.ingProy);s('cIngAnt',p.ingAnt)};
function pdfPerfilCumple(){const c=activeCli,P=perfilC(c),O=oblApl(c),doc=PDFX.nuevo({titulo:'Perfil de cumplimiento',sub:'Aplicabilidad normativa',periodo:'Ejercicio '+new Date().getFullYear()});if(!doc)return;
  PDFX.contribuyente(doc);PDFX.kpis(doc,[{v:P.sug.replace('RIMPE ',''),l:'Régimen que corresponde'},{v:fM(P.ing),l:'Ingresos considerados'},{v:P.oblig?'Sí':'No',l:'Obligado a contabilidad'},{v:P.niif.replace('NIIF ',''),l:'Marco NIIF'}]);
  P.al.forEach(a=>PDFX.texto(doc,(a.n==='e'?'ALERTA — Actualizar información: ':'Nota: ')+a.t,{b:a.n==='e'}));
  PDFX.seccion(doc,'Obligaciones que aplican');PDFX.tabla(doc,['Entidad','Obligación','Periodicidad','Vence'],O.filter(o=>o.ap).map(o=>[o.ent,o.obl,o.per,o.vence]));
  PDFX.seccion(doc,'No aplican a este perfil');PDFX.tabla(doc,['Entidad','Obligación','Motivo'],O.filter(o=>!o.ap).map(o=>[o.ent,o.obl,o.why]));PDFX.guardar(doc,'perfil_cumplimiento_'+c.ident+'.pdf')}


/* ===== V6.24 · PERFILES POR TIPO DE ACTIVIDAD (taxis, transporte, profesionales, comercio, etc.) ===== */
const ACT={
 COMERCIO:{n:'Comercial',iva:1,prod:'Venta de mercadería',g:'IVA 15% en ventas. Factura (o nota de venta RIMPE si es Negocio Popular). Guía de remisión al trasladar bienes.',obl:[]},
 SERVICIOS:{n:'Servicios en general',iva:1,prod:'Prestación de servicios',g:'IVA 15% en servicios. Factura (o nota de venta RIMPE si es Negocio Popular).',obl:[]},
 SERV_PROF:{n:'Servicios profesionales',iva:1,excl:true,prod:'Honorarios profesionales',g:'Actividad excluida del RIMPE: corresponde Régimen General (persona natural o sociedad). Sus clientes agentes de retención retienen renta sobre honorarios (verifique el porcentaje vigente en la tabla del SRI).',obl:[]},
 TAXI:{n:'Taxi / transporte de pasajeros',iva:0,prod:'Servicio de transporte de pasajeros',g:'Transporte terrestre de pasajeros con IVA 0% (LRTI art. 56; verificar). Habitual en RIMPE Negocio Popular (≤ USD 20.000). Retención en la fuente por transporte: 1% (verificar tabla vigente). Comprobante a consumidor final solo hasta USD 50 (Decreto 586).',obl:[['ANT/AMT','Título habilitante / permiso de operación vigente','Anual','12-31'],['ANT','Matrícula y revisión técnica vehicular (RTV)','Anual','12-31'],['Seguros','Seguro obligatorio de accidentes de tránsito (SPPAT)','Anual','12-31'],['Municipio','Permiso o tasa de operación del vehículo (según cantón)','Anual','12-31']]},
 TRANS_CARGA:{n:'Transporte de carga',iva:0,prod:'Servicio de transporte de carga',g:'Transporte de carga con IVA 0% (LRTI art. 56; verificar). Retención en la fuente 1% (verificar). Emitir guía de remisión; el transporte de documentos y paquetes puede usar guías propias (Reglamento de Comprobantes).',obl:[['ANT/AMT','Permiso de operación de transporte de carga','Anual','12-31'],['ANT','Matrícula y revisión técnica vehicular (RTV)','Anual','12-31'],['Seguros','Seguro de responsabilidad y accidentes (SPPAT)','Anual','12-31']]},
 RESTAURANTE:{n:'Restaurante / alimentos',iva:1,alim:true,prod:'Consumo de alimentos y bebidas',g:'IVA 15% (verifique ítems con tarifa 0%). Permisos sanitarios y turísticos al día.',obl:[['Min. Turismo','Registro y Licencia Única Anual de Funcionamiento (LUAF)','Anual','12-31']]},
 CONSTRUCCION:{n:'Construcción',iva:1,prod:'Servicio de construcción',g:'IVA 15% en contratos de obra; control de retenciones por obra y afiliación IESS por proyecto.',obl:[['Municipio','Permisos de construcción / aprobación de planos','Por obra','12-31'],['IESS','Avisos de entrada y planillas por obra','Por obra','12-31']]},
 AGRICOLA:{n:'Agrícola',iva:0,prod:'Venta de productos agrícolas primarios',g:'Productos primarios no industrializados con IVA 0% (verificar lista). Insumos pueden gravar IVA.',obl:[['Agrocalidad','Registro de operador / permisos fitosanitarios','Anual','12-31']]},
 SALUD_EDU:{n:'Salud / educación',iva:0,prod:'Servicio de salud o educación',g:'Servicios de salud y educación con IVA 0% (LRTI art. 56; verificar). Sin derecho a crédito tributario en compras.',obl:[]}};
const _pc=perfilC;perfilC=function(c){const a=ACT[c.actTipo];if(a&&a.excl)(c.perfilReg=c.perfilReg||{}).excluido=true;return _pc(c)};
const _oa=oblApl;oblApl=function(c){const L=_oa(c),a=ACT[c.actTipo],y=new Date().getFullYear();if(a){(a.obl||[]).forEach(o=>L.push({ent:o[0],obl:o[1],per:o[2],vence:y+'-'+o[3],ap:true,why:''}));if(a.alim){const r=L.find(x=>x.ent==='ARCSA');if(r){r.ap=true;r.why=''}}}return L};
const _svA=svCli;svCli=function(){const t=document.getElementById('cActTipo')?.value||'',id=(document.getElementById('cIdent')?.value||'').trim();_svA.apply(this,arguments);
  const c=db.clientes.find(x=>x.ident===id);if(!c)return;const a=ACT[t];c.actTipo=t;ensure(c);
  if(a&&a.alim)(c.perfilReg=c.perfilReg||{}).alimentos=true;
  if(a&&!(c.contData.productos||[]).length){c.contData.productos=[{id:1,cod:'SRV001',barcode:'',nom:a.prod,categoria:'Servicios',unidad:'SERVICIO',precio:0,costo:0,stock:999999,min:0,iva:a.iva,estado:'ACTIVO',ubic:'',notas:'Creado automáticamente según el tipo de actividad (IVA '+(a.iva?'15%':'0%')+')'}];bit('Producto base',c.nombre+' · '+a.prod)}
  sv();const P=perfilC(c);if(a&&a.excl&&FAM(c.regimen)<3)setTimeout(()=>alert('⚠ ACTUALIZA LA INFORMACIÓN\n\n'+a.n+' está excluida del RIMPE: corresponde Régimen General.'),80)};
const _edA=editCli;editCli=function(){_edA.apply(this,arguments);setTimeout(()=>{const c=db.clientes.find(x=>String(x.id)===String(document.getElementById('cId')?.value)),e=document.getElementById('cActTipo');if(e)e.value=(c&&c.actTipo)||''},40)};
const _pcu=perfilCumpleUI;perfilCumpleUI=function(){_pcu.apply(this,arguments);try{const el=document.getElementById('perfilCumple'),a=ACT[activeCli.actTipo];if(!el||!a)return;
  el.insertAdjacentHTML('beforeend',`<div class="card mb-4 text-xs"><h3 class="font-bold text-sm mb-1"><i class="fas fa-route"></i> Guía de la actividad: ${a.n}</h3><p class="mb-1"><b>Tarifa de IVA por defecto:</b> ${a.iva?'15%':'0%'}${a.excl?' · <b>Excluida del RIMPE</b>':''}</p><p>${a.g}</p></div>`)}catch(e){}};


/* ===== V6.25 · MOTOR TRIBUTARIO: retenciones IR (Res. NAC-DGERCGC26-00000009, vigente 01-mar-2026) e IVA (Res. NAC-DGERCGC20-00000061) ===== */
const RIR=[['303','303',10,'Honorarios profesionales (relacionados con el título)'],['303A','3030',5,'Servicios profesionales prestados por sociedades'],['304','304',10,'Servicios donde predomina el intelecto (sin relación con título)'],['304A','304',10,'Comisiones y pagos por servicios de intelecto'],['304B','304',10,'Notarios y registradores'],['304C','304',10,'Deportistas, entrenadores, árbitros'],['304D','304',10,'Artistas'],['304E','304',10,'Docencia'],['307','307',3,'Servicios donde predomina la mano de obra'],['308','308',10,'Imagen o renombre'],['309','309',3,'Medios de comunicación y agencias de publicidad'],['310','310',1,'Transporte privado de pasajeros / transporte de carga'],['311','311',3,'Liquidación de compra'],['312','312',2,'Transferencia de bienes muebles de naturaleza corporal'],['312A','3120',1,'Compras al productor (agrícola, pecuario, forestal…)'],['312C','3121',1.75,'Compras al comercializador (productos primarios)'],['314B','314',10,'Cánones, derechos de autor, marcas, patentes'],['319','319',2,'Arrendamiento mercantil (leasing)'],['320','320',10,'Arrendamiento de bienes inmuebles'],['322','322',2,'Seguros y reaseguros (primas)'],['323','323',3,'Rendimientos financieros (no a IFI)'],['324A','324',2,'Intereses entre instituciones financieras'],['332','332',0,'No sujeto a retención (incluye RIMPE Negocio Popular)'],['332B','332',0,'Compra de bienes inmuebles'],['332C','332',0,'Transporte público de pasajeros'],['332G','332',0,'Pagos con tarjeta de crédito'],['343','343',1,'RIMPE Emprendedores / otras retenciones 1%'],['343A','343',2,'Energía eléctrica'],['343B','3430',2,'Construcción de obra material inmueble, urbanización'],['3440','3440',3,'Otros pagos sin porcentaje específico (3%)'],['344A','344',2,'Pago local con tarjeta (emisoras)'],['344B','344',2,'Sustancias minerales'],['3482','3140',5,'Comisiones pagadas a sociedades'],['335','335',15,'Loterías, rifas, apuestas']];
const NAT={B:['Bienes gravados',30,10],S:['Servicios, derechos, comisiones, consultoría',70,20],P:['Servicios profesionales de persona natural con título',100,null],A:['Arrendamiento de inmuebles de persona natural sin contabilidad',100,null],C:['Contratos de construcción',30,null],L:['Liquidación de compra',100,null],N:['No retiene IVA',0,null]};
const rd=x=>Math.round((+x+Number.EPSILON)*100)/100,esAgenteRet=c=>!!(c.agenteRetencion||c.contribuyenteEspecial);
function calcRet(o,c){const ir=RIR.find(r=>r[0]===o.cod)||RIR[0],nota=[];let pIR=ir[2],pIVA=0;
  if(!esAgenteRet(c)){nota.push('El contribuyente NO está calificado como agente de retención ni contribuyente especial: no debe retener.');return{ir,pIR:0,pIVA:0,retIR:0,retIVA:0,nota,noAgente:true}}
  if(pIR>0&&o.base<50&&!o.perm){pIR=0;nota.push('IR: pago menor a USD 50 a proveedor no permanente (menos de 2 compras en el mes): no se retiene.')}
  const n=NAT[o.nat]||NAT.N;pIVA=n[1];
  if(o.ce){if(!c.contribuyenteEspecial){pIVA=0;nota.push('IVA: no se retiene a contribuyentes especiales, salvo que el agente también lo sea (Res. 20-00000061, art. 3 y 5).')}else if(n[2]!=null)pIVA=n[2]}
  if(o.iva<=0)pIVA=0;
  return{ir,pIR,pIVA,retIR:rd(o.base*pIR/100),retIVA:rd(o.iva*pIVA/100),nota}}
function _rxOpts(){const c=activeCli,tipo=document.getElementById('rxTipo')?.value||'E',sel=document.getElementById('rxCompra');if(!sel)return;
  const L=tipo==='E'?(c.contData.compras||[]).filter(g=>clasifDe(g)==='NEGOCIO'&&!g.retenida):(c.contData.ventas||[]).filter(v=>v.estado!=='ANULADA'&&!v.retenida);
  sel.innerHTML='<option value="">— Manual —</option>'+L.slice().reverse().map(g=>`<option value="${g.id}">${g.fecha} · ${g.num||''} · ${g.prov||g.cliente||''} · ${fM(g.total)}</option>`).join('')}
function rxFill(){const c=activeCli,t=document.getElementById('rxTipo').value,id=+document.getElementById('rxCompra').value,g=(t==='E'?c.contData.compras:c.contData.ventas).find(x=>x.id===id),s=(i,v)=>document.getElementById(i).value=v;if(!g){rxCalc();return}
  s('rxFecha',g.fecha);s('rxContra',g.prov||g.cliente||'');s('rxBase',rd((+g.base||0)+(+g.base0||0)));s('rxIva',rd(g.iva||0));s('rxDoc',g.num||'');
  if(t==='E'){const tg=(g.tipoGasto||'').toLowerCase(),pn=String(g.provIdent||'').length===10||(String(g.provIdent||'').length===13&&+String(g.provIdent)[2]<6),soc=!pn;
    let cod='3440',nat='S';if(/costo|inventario|activo|mercader/.test(tg)){cod='312';nat='B'}else if(/arrend/.test(tg)){cod='320';nat=pn?'A':'S'}else if(/honor|profes/.test(tg)){cod=soc?'303A':'303';nat=soc?'S':'P'}else if(pn){cod='307';nat='S'}
    s('rxOp',cod);s('rxNat',nat)}rxCalc()}
function rxCalc(){const c=activeCli,g=id=>document.getElementById(id),t=g('rxTipo').value,base=+g('rxBase').value||0,iva=+g('rxIva').value||0;
  const comp=(c.contData.compras||[]).find(x=>x.id===+g('rxCompra').value),mes=String(g('rxFecha').value||'').slice(0,7),perm=comp?(c.contData.compras||[]).filter(x=>x.provIdent===comp.provIdent&&String(x.fecha).startsWith(mes)).length>=2:false;
  let r;if(t==='E')r=calcRet({base,iva,cod:g('rxOp').value,nat:g('rxNat').value,ce:g('rxCE').checked,perm},c);
  else{const pI=+g('rxPIR').value||0,pV=+g('rxPIVA').value||0;r={ir:RIR.find(x=>x[0]===g('rxOp').value)||RIR[0],pIR:pI,pIVA:pV,retIR:rd(base*pI/100),retIVA:rd(iva*pV/100),nota:[]}}
  window._rx=r;const tot=rd(r.retIR+r.retIVA);
  g('rxPrev').innerHTML=`<div class="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs"><div class="card-s"><div class="num text-base">${r.pIR}%</div><div class="lbl">Renta · cód. ${r.ir[0]} · cas. ${r.ir[1]}</div></div><div class="card-s"><div class="num text-base">${fM(r.retIR)}</div><div class="lbl">Retención Renta</div></div><div class="card-s"><div class="num text-base">${r.pIVA}%</div><div class="lbl">Retención IVA</div></div><div class="card-s"><div class="num text-base">${fM(r.retIVA)}</div><div class="lbl">IVA retenido</div></div><div class="card-s"><div class="num text-base">${fM(base+iva-tot)}</div><div class="lbl">Neto a ${t==='E'?'pagar':'cobrar'}</div></div></div>`+(r.nota.length?`<p class="text-xs text-amber-700 mt-1">${r.nota.join(' · ')}</p>`:'')}
function rxUI(){const el=document.getElementById('retSmart');if(!el||!activeCli)return;/* no ocultar panel de importación */
  const o=(m,k)=>Object.keys(m).map(x=>`<option value="${x}">${m[x][0]}${m[x][1]!=null?' ('+m[x][1]+'%)':''}</option>`).join('');
  el.innerHTML=`<div class="panel mb-4"><h3 class="font-bold text-sm mb-2"><i class="fas fa-calculator"></i> Retenciones automáticas · Renta (Res. NAC-DGERCGC26-00000009) e IVA (Res. NAC-DGERCGC20-00000061)</h3>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
  <div><label class="lbl">Tipo</label><select id="rxTipo" class="inp" onchange="_rxOpts();rxCalc()"><option value="E">Retención emitida (sobre compra)</option><option value="R">Retención recibida (sobre venta)</option></select></div>
  <div class="md:col-span-2"><label class="lbl">Comprobante relacionado (cruce automático)</label><select id="rxCompra" class="inp" onchange="rxFill()"></select></div>
  <div><label class="lbl">Fecha</label><input id="rxFecha" type="date" class="inp" onchange="rxCalc()"></div>
  <div><label class="lbl">Contraparte</label><input id="rxContra" class="inp"></div>
  <div><label class="lbl">N° comprobante sustento</label><input id="rxDoc" class="inp"></div>
  <div><label class="lbl">Base imponible (subtotal sin IVA)</label><input id="rxBase" type="number" step="0.01" class="inp" oninput="rxCalc()"></div>
  <div><label class="lbl">IVA del comprobante</label><input id="rxIva" type="number" step="0.01" class="inp" oninput="rxCalc()"></div>
  <div><label class="lbl">N° comprobante de retención (serie-secuencial)</label><input id="rxNComp" class="inp" placeholder="001-001-000000001"></div>
  <div class="md:col-span-2"><label class="lbl">Concepto de retención de Renta</label><select id="rxOp" class="inp" onchange="rxCalc()">${RIR.map(r=>`<option value="${r[0]}">${r[0]} · ${r[3]} (${r[2]}%)</option>`).join('')}</select></div>
  <div><label class="lbl">Naturaleza para retención de IVA</label><select id="rxNat" class="inp" onchange="rxCalc()">${o(NAT)}</select></div>
  <label class="text-xs flex gap-1 items-center mt-5"><input type="checkbox" id="rxCE" onchange="rxCalc()"> Proveedor es contribuyente especial</label>
  <div><label class="lbl">% Renta (solo recibida)</label><input id="rxPIR" type="number" step="0.01" class="inp" value="0" oninput="rxCalc()"></div>
  <div><label class="lbl">% IVA (solo recibida)</label><input id="rxPIVA" type="number" step="0.01" class="inp" value="0" oninput="rxCalc()"></div></div>
  <div id="rxPrev" class="mt-3"></div><button class="btn btn-n btn-sm mt-3" onclick="svRet()"><i class="fas fa-save"></i> Registrar retención</button>
  <p class="text-xs text-slate-500 mt-2">Se entrega el comprobante en 5 días hábiles desde el comprobante de venta. Monto mínimo USD 50 salvo proveedores permanentes (2+ compras en el mes). Valide siempre con la tabla vigente del SRI.</p></div>`;_rxOpts();rxCalc()}
svRet=function(){const g=id=>document.getElementById(id),c=activeCli;if(!g('rxTipo')){toast('Formulario no disponible',true);return}
  const base=+g('rxBase').value||0;if(base<=0){toast('Base inválida',true);return}rxCalc();const r=window._rx,t=g('rxTipo').value;
  if(r.noAgente&&t==='E'){toast('El contribuyente no es agente de retención: no corresponde emitir retención',true);return}
  const fecha=g('rxFecha').value||new Date().toISOString().slice(0,10),cid=+g('rxCompra').value||null,ret={id:nId(c.contData.retenciones),fecha,tipo:t==='E'?'Retención emitida (sobre compra)':'Retención recibida (sobre venta)',contraparte:g('rxContra').value,base,porcIva:r.pIVA,porcRenta:r.pIR,retIva:r.retIVA,retRenta:r.retIR,codIR:r.ir[0],casillero:r.ir[1],nComp:g('rxNComp').value,docSustento:g('rxDoc').value,ref:cid,ivaBase:+g('rxIva').value||0};
  c.contData.retenciones.push(ret);
  if(t==='E'){if(r.retIR+r.retIVA>0){const L=[{cuenta:'Cuentas por Pagar',debe:rd(r.retIR+r.retIVA),haber:0}];if(r.retIR>0)L.push({cuenta:'Retención Renta por Pagar',debe:0,haber:r.retIR});if(r.retIVA>0)L.push({cuenta:'Retención IVA por Pagar',debe:0,haber:r.retIVA});ret.asientoId=postAsiento(fecha,'Retención '+(ret.nComp||'')+' · '+ret.contraparte,L,'ret-'+ret.id)}
    const gc=cid&&c.contData.compras.find(x=>x.id===cid);if(gc){gc.retenida=ret.id}}
  else{const gv=cid&&c.contData.ventas.find(x=>x.id===cid);if(gv)gv.retenida=ret.id}
  bit('Retención',ret.contraparte+' · IR '+r.retIR+' · IVA '+r.retIVA);sv();rRet();rxUI();toast('Retención registrada: Renta '+fM(r.retIR)+' · IVA '+fM(r.retIVA))};
function r103(){const el=document.getElementById('ret103');if(!el||!activeCli)return;const d=document.getElementById('retDesde')?.value||'',h=document.getElementById('retHasta')?.value||'',M={};let tb=0,tr=0,tv=0;
  (activeCli.contData.retenciones||[]).filter(r=>String(r.tipo).includes('emitida')&&(!d&&!h||enRango(r.fecha,d,h))).forEach(r=>{const k=(r.codIR||'—')+'|'+(r.casillero||'—'),m=M[k]=M[k]||{b:0,r:0};m.b+=+r.base||0;m.r+=+r.retRenta||0;tb+=+r.base||0;tr+=+r.retRenta||0;tv+=+r.retIva||0});
  const rows=Object.keys(M).sort().map(k=>{const [c,cas]=k.split('|'),n=(RIR.find(x=>x[0]===c)||[])[3]||'(registro manual)';return`<tr><td>${cas}</td><td>${c}</td><td class="text-xs">${n}</td><td class="text-right">${fM(M[k].b)}</td><td class="text-right">${fM(M[k].r)}</td></tr>`}).join('');
  el.innerHTML=`<div class="panel mb-4"><div class="flex justify-between mb-2"><h3 class="font-bold text-sm">Resumen para Formulario 103 / 104 (retenciones emitidas)</h3><button class="btn btn-o btn-sm" onclick="pdf103()"><i class="fas fa-file-pdf text-red-500"></i> PDF</button></div><table class="tbl"><thead><tr><th>Casillero</th><th>Código anexo</th><th>Concepto</th><th>Base</th><th>Retenido</th></tr></thead><tbody>${rows||'<tr><td colspan=5 class="text-slate-400 text-sm">Sin retenciones emitidas en el rango</td></tr>'}</tbody><tfoot><tr class="font-bold"><td colspan=3>Total Renta</td><td class="text-right">${fM(tb)}</td><td class="text-right">${fM(tr)}</td></tr><tr class="font-bold"><td colspan=4>Total IVA retenido (F104)</td><td class="text-right">${fM(tv)}</td></tr></tfoot></table></div>`}
function pdf103(){const c=activeCli,doc=PDFX.nuevo({titulo:'Resumen retenciones F103/F104',sub:'Retenciones emitidas',periodo:(document.getElementById('retDesde')?.value||'inicio')+' a '+(document.getElementById('retHasta')?.value||'hoy')});if(!doc)return;PDFX.contribuyente(doc);
  const M={};let tr=0,tv=0;(c.contData.retenciones||[]).filter(r=>String(r.tipo).includes('emitida')).forEach(r=>{const k=(r.casillero||'—')+'|'+(r.codIR||'—'),m=M[k]=M[k]||[0,0];m[0]+=+r.base||0;m[1]+=+r.retRenta||0;tr+=+r.retRenta||0;tv+=+r.retIva||0});
  PDFX.kpis(doc,[{v:fM(tr),l:'Renta retenida'},{v:fM(tv),l:'IVA retenido'}]);PDFX.tabla(doc,['Casillero','Código','Base','Retenido'],Object.keys(M).sort().map(k=>{const a=k.split('|');return[a[0],a[1],fM(M[k][0]),fM(M[k][1])]}),{cols:{2:{halign:'right'},3:{halign:'right'}}});PDFX.guardar(doc,'retenciones_F103_'+c.ident+'.pdf')}
const _rRet=rRet;rRet=function(){_rRet.apply(this,arguments);try{rxUI();r103()}catch(e){}};
/* ---- IVA: usa el IVA real de cada comprobante (no base × 15%), descuenta retenciones recibidas y arrastra crédito ---- */
calcIva=function(){const g=id=>document.getElementById(id),MS=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],mi=MS.indexOf(g('ivaMes').value)+1,anio=+g('ivaAnio').value||new Date().getFullYear(),pad=n=>String(n).padStart(2,'0'),d=activeCli.contData;
  const per=(y,m)=>sumPeriodo(y+'-'+pad(m)+'-01',y+'-'+pad(m)+'-31'),fs=[...(d.ventas||[]),...(d.compras||[]),...(d.retenciones||[])].map(x=>String(x.fecha||'')).filter(Boolean).sort();
  let y=fs.length?+fs[0].slice(0,4):anio,m=fs.length?+fs[0].slice(5,7):mi,C=0,s,pagar=0;
  if(y*12+m>anio*12+mi){y=anio;m=mi}
  for(;;){s=per(y,m);const x=rd(s.vIva-s.cIva-s.retIvaRec-C);if(x>0){pagar=x;C=0}else{pagar=0;C=rd(-x)}if(y===anio&&m===mi)break;m++;if(m>12){m=1;y++}}
  const prev=(()=>{let yy=y,mm=m-1;if(mm<1){mm=12;yy--}return[yy,mm]})(),car=0;
  g('ivaRes').innerHTML=`<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3"><div class="card-s"><div class="num text-base">${fM(s.vIva)}</div><div class="lbl">IVA causado (ventas)</div></div><div class="card-s"><div class="num text-base">${fM(s.cIva)}</div><div class="lbl">Crédito tributario (compras)</div></div><div class="card-s"><div class="num text-base">${fM(s.retIvaRec)}</div><div class="lbl">IVA retenido por clientes</div></div><div class="card-s" style="border-top-color:${pagar>0?'#dc2626':'#059669'}"><div class="num text-base">${fM(pagar>0?pagar:C)}</div><div class="lbl">${pagar>0?'IVA a pagar':'Crédito a favor (próx. mes)'}</div></div></div>
  <table class="tbl"><tr><td>Ventas gravadas (base)</td><td class="text-right">${fM(s.vBase)}</td></tr><tr><td>Ventas 0% / exentas / no objeto</td><td class="text-right">${fM(s.vBase0)}</td></tr><tr><td>IVA causado (suma del IVA de cada comprobante)</td><td class="text-right">${fM(s.vIva)}</td></tr><tr><td>Compras gravadas (base, solo negocio)</td><td class="text-right">${fM(s.cBase)}</td></tr><tr><td>Crédito tributario del mes</td><td class="text-right">${fM(s.cIva)}</td></tr><tr><td>(−) Retenciones de IVA recibidas</td><td class="text-right">${fM(s.retIvaRec)}</td></tr><tr class="bg-slate-100"><td class="font-bold">${pagar>0?'IVA A PAGAR':'CRÉDITO A FAVOR'} (considera crédito arrastrado de meses anteriores)</td><td class="text-right font-bold">${fM(pagar>0?pagar:C)}</td></tr></table>
  <p class="text-xs text-slate-400 mt-2">Cálculo con el IVA real de cada comprobante autorizado; excluye ventas anuladas y compras personales. Valide contra el F104 antes de presentar.</p>`};


/* ===== V6.26 · Direccionamiento por servicios del cliente + carga del archivo .p12 en Firmas Electrónicas ===== */
const SRV=c=>{const s=c.servicios||{};return{firma:!!s.firma,cont:!!s.contabilidad,rh:!!s.rh}};
const svTag=c=>{const s=SRV(c);return[s.firma?'Firma':'',s.cont?'Contabilidad':'',s.rh?'RR.HH.':''].filter(Boolean).join(' · ')||'sin servicios'};
function aplicarServicios(){const c=activeCli;if(!c)return;const s=SRV(c),nav=document.getElementById('navCliente');
  nav.querySelectorAll('.seg-h').forEach(h=>{const t=h.textContent.trim(),b=h.nextElementSibling,rh=/Recursos Humanos/.test(t),cu=/Cumplimiento/.test(t),show=rh?s.rh:(cu?(s.cont||s.rh):s.cont);
    h.classList.toggle('hidden',!show);if(b&&b.classList.contains('seg-c')){b.classList.toggle('hidden',!show);b.querySelectorAll('.nav-a').forEach(a=>a.classList.toggle('hidden',cu&&!s.cont&&s.rh&&!['cCumple','cMinTrab'].includes(a.dataset.s)))}});
  const o=nav.querySelector('#navFirmaCli');if(o)o.remove();
  if(s.firma){const f=document.createElement('a');f.id='navFirmaCli';f.className='nav-a';f.innerHTML='<i class="fas fa-signature"></i> Firma electrónica';f.onclick=e=>{e.preventDefault();irFirmaCliente(c.id)};nav.querySelector('nav').prepend(f)}}
function irFirmaCliente(id){salirCliente();navFirm(null,'firmas');editFirma(id)}
const _enter=entrarCliente;entrarCliente=function(){const id=+document.getElementById('pickCli').value,c=db.clientes.find(x=>x.id===id);if(!c)return _enter.apply(this,arguments);const s=SRV(c);
  if(!s.cont&&!s.rh&&s.firma){navFirm(null,'firmas');editFirma(c.id);toast('Cliente solo con Firma Electrónica: se abrió el módulo de firmas');return}
  if(!s.cont&&!s.rh){toast('Este cliente no tiene servicios activos. Actívelos en Clientes (Firma, Contabilidad o RR.HH.).',true);navFirm(null,'clientes');return}
  _enter.apply(this,arguments);aplicarServicios();navCli(null,s.cont?'cDash':'cNom')};
const _initF=initFirm;initFirm=function(){const r=_initF.apply(this,arguments);try{document.querySelectorAll('#pickCli option').forEach(o=>{const c=db.clientes.find(x=>x.id===+o.value);if(c)o.textContent=c.nombre+' ('+c.ident+') — '+svTag(c)})}catch(e){}return r};
const _svS=svCli;svCli=function(){const g=i=>document.getElementById(i);if(!g('cSvFirma').checked&&!g('cSvCont').checked&&!g('cSvRh').checked){toast('Seleccione al menos un servicio: Firma, Contabilidad o RR.HH.',true);return}
  _svS.apply(this,arguments);try{initFirm();if(activeCli)aplicarServicios()}catch(e){}};
// ---- Archivo .p12 en Firmas Electrónicas ----
let _ffP12=null;
function ffP12Selected(e){const f=e.target.files[0],inf=document.getElementById('ffP12Info');_ffP12=null;if(!f)return;
  if(!/\.(p12|pfx)$/i.test(f.name)){toast('El archivo debe ser .p12 o .pfx',true);e.target.value='';return}
  if(f.size>2*1024*1024){toast('Archivo demasiado grande (máximo 2 MB)',true);e.target.value='';return}
  const r=new FileReader();r.onload=()=>{const u=new Uint8Array(r.result);let b='';for(let i=0;i<u.length;i++)b+=String.fromCharCode(u[i]);_ffP12={name:f.name,size:f.size,data:btoa(b),fecha:new Date().toISOString().slice(0,10)};inf.textContent='Listo para guardar: '+f.name+' ('+(f.size/1024).toFixed(1)+' KB)'};r.readAsArrayBuffer(f)}
function ffP12Refresh(){const inf=document.getElementById('ffP12Info');if(!inf)return;_ffP12=null;const f=document.getElementById('ffP12File');if(f)f.value='';
  const id=+document.getElementById('ffCliente')?.value||+document.getElementById('ffCliId')?.value,c=db.clientes.find(x=>x.id===id),p=c&&c.firmaData&&c.firmaData.p12;
  inf.innerHTML=p?`Archivo guardado: <b>${p.name}</b> (${(p.size/1024).toFixed(1)} KB · ${p.fecha||''}) · <a href="#" class="underline text-sky-700" onclick="ffP12Download(${c.id});return false">Descargar</a> · <a href="#" class="underline text-red-600" onclick="ffP12Quitar(${c.id});return false">Quitar</a>`:'Sin archivo cargado'}
function ffP12Download(id){const c=db.clientes.find(x=>x.id===id),p=c&&c.firmaData&&c.firmaData.p12;if(!p)return;const b=atob(p.data),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u],{type:'application/x-pkcs12'}));a.download=p.name;a.click();bit('Descargó P12',c.nombre)}
function ffP12Quitar(id){if(!confirm('¿Quitar el archivo .p12 guardado de este cliente?'))return;const c=db.clientes.find(x=>x.id===id);if(c&&c.firmaData){delete c.firmaData.p12;sv();bit('Quitó P12',c.nombre);ffP12Refresh()}}
['abrirFirmaForm','onFirmaCliChange'].forEach(f=>{const o=window[f];if(typeof o!=='function')return;window[f]=function(){const r=o.apply(this,arguments);try{ffP12Refresh()}catch(e){}return r}});
const _svFC=svFirmaCli;svFirmaCli=function(){const id=+document.getElementById('ffCliente').value||+document.getElementById('ffCliId').value,c=db.clientes.find(x=>x.id===id),prev=c&&c.firmaData&&c.firmaData.p12,nuevo=_ffP12,ok=!!document.getElementById('ffCaduc').value;
  _svFC.apply(this,arguments);if(!c||!ok||!c.firmaData)return;const p=nuevo||prev;if(p){c.firmaData.p12=p;sv();if(nuevo)bit('Firma P12 cargada',c.nombre+' · '+p.name)}_ffP12=null};


/* ===== V6.29 · Parche único estable: cierre, CIIU, categorías, proveedores, F104, guía ===== */
(function(){
const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

/* --- Cierre de mes: valores 1-12 --- */
window.initCzMes=function(){
  const sel=document.getElementById('czMes');
  if(!sel)return;
  let cur=parseInt(sel.value,10);
  if(!(cur>=1&&cur<=12)){
    const t=(sel.options[sel.selectedIndex]&&sel.options[sel.selectedIndex].text)||'';
    const ix=MESES.indexOf(t);
    cur=ix>=0?ix+1:(new Date().getMonth()+1);
  }
  sel.innerHTML=MESES.map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('');
  sel.value=String(cur);
  const anio=document.getElementById('czAnio');
  if(anio&&!anio.value)anio.value=String(new Date().getFullYear());
  if(!sel.dataset.bound29){
    sel.dataset.bound29='1';
    sel.addEventListener('change',function(){try{verificarPreCierre()}catch(e){}});
    if(anio)anio.addEventListener('change',function(){try{verificarPreCierre()}catch(e){}});
  }
};

const _datosCierreMes=window.datosCierreMes;
window.datosCierreMes=function(){
  initCzMes();
  const sel=document.getElementById('czMes');
  let mes=parseInt(sel&&sel.value,10);
  if(!(mes>=1&&mes<=12))mes=new Date().getMonth()+1;
  const anio=parseInt((document.getElementById('czAnio')||{}).value,10)||new Date().getFullYear();
  const pref=anio+'-'+String(mes).padStart(2,'0');
  const mesNom=MESES[mes-1]||String(mes);
  if(!activeCli)return{mes:mes,anio:anio,mesNom:mesNom,pref:pref,ventas:0,compras:0,util:0,ivaNeto:0,nV:0,nC:0,nCPers:0,nCAll:0,ya:false,listaV:[],listaC:[],totV:0,totC:0,ivaV:0,ivaC:0};
  function enMes(f){
    if(!f)return false;
    const s=String(f).trim();
    if(/^\d{4}-\d{2}/.test(s))return s.slice(0,7)===pref;
    const m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if(m)return (m[3]+'-'+m[2].padStart(2,'0'))===pref;
    return false;
  }
  const listaV=(activeCli.contData.ventas||[]).filter(v=>enMes(v.fecha)&&v.estado!=='ANULADA');
  const listaC=(activeCli.contData.compras||[]).filter(g=>enMes(g.fecha)&&(typeof clasifDe==='function'?clasifDe(g):'NEGOCIO')!=='PERSONAL');
  const listaCPers=(activeCli.contData.compras||[]).filter(g=>enMes(g.fecha)&&(typeof clasifDe==='function'?clasifDe(g):'')==='PERSONAL');
  const sum=function(a,k){return a.reduce(function(s,x){return s+(+x[k]||0)},0)};
  const sumBase=function(a){return a.reduce(function(s,x){return s+(+x.base||0)+(+x.base0||0)},0)};
  const vt=sumBase(listaV),ct=sumBase(listaC);
  const ivaV=sum(listaV,'iva'),ivaC=sum(listaC,'iva');
  const ya=(activeCli.contData.cierres||[]).some(function(z){return String(z.mes)===mesNom&&+z.anio===anio});
  return{
    mes:mes,anio:anio,mesNom:mesNom,pref:pref,
    ventas:vt,compras:ct,util:+(vt-ct).toFixed(2),
    ivaNeto:+(ivaV-ivaC).toFixed(2),ivaV:ivaV,ivaC:ivaC,
    totV:sum(listaV,'total'),totC:sum(listaC,'total'),
    nV:listaV.length,nC:listaC.length,nCPers:listaCPers.length,
    nCAll:(activeCli.contData.compras||[]).filter(function(g){return enMes(g.fecha)}).length,
    ya:ya,listaV:listaV,listaC:listaC,listaCPers:listaCPers
  };
};

const _verificarPreCierre=window.verificarPreCierre;
window.verificarPreCierre=function(){
  if(!activeCli)return;
  try{if(typeof repararAsientosOperativos==='function')repararAsientosOperativos()}catch(e){}
  if(typeof _verificarPreCierre==='function')return _verificarPreCierre.apply(this,arguments);
};

/* --- CIIU hasta 10 --- */
window.addCiiuRow=function(val){
  const box=document.getElementById('ciiuList');if(!box)return;
  if(box.querySelectorAll('.ciiu-row').length>=10){toast('Máximo 10 actividades CIIU',true);return}
  const n=box.querySelectorAll('.ciiu-row').length+1;
  const div=document.createElement('div');
  div.className='ciiu-row flex gap-1 items-center';
  div.innerHTML='<span class="text-[10px] text-slate-400 w-4">'+n+'</span><input class="inp ciiu-inp flex-1" placeholder="'+(n===1?'Principal (ej. G4752.01 Ferretería)':'Secundaria')+'" value="'+(val||'').replace(/"/g,'&quot;')+'"><button type="button" class="btn btn-d btn-sm" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>';
  box.appendChild(div);
};
window.loadCiiuRows=function(c){
  const box=document.getElementById('ciiuList');if(!box)return;
  box.innerHTML='';
  var list=[];
  if(c&&c.ciiuList&&c.ciiuList.length)list=c.ciiuList.slice(0,10);
  else{
    if(c&&c.ciiu)list.push(c.ciiu);
    if(c&&c.actSecundarias)String(c.actSecundarias).split(/\||;/).map(function(x){return x.trim()}).filter(Boolean).forEach(function(x){list.push(x)});
  }
  if(!list.length)addCiiuRow('');
  else list.forEach(function(v){addCiiuRow(v)});
};
window.syncCiiuHidden=function(){
  var inputs=[].slice.call(document.querySelectorAll('#ciiuList .ciiu-inp')).map(function(i){return i.value.trim()}).filter(Boolean);
  var p=document.getElementById('cCiiu'),s=document.getElementById('cActSec');
  if(p)p.value=inputs[0]||'';
  if(s)s.value=inputs.slice(1).join(' | ');
  return inputs;
};

/* --- Categorías producto por giro --- */
var CATS={
  FERRETERIA:['Ferretería general','Herramientas manuales','Herramientas eléctricas','Materiales construcción','Plomería','Electricidad','Pinturas','Tornillería','Seguridad industrial','Otros ferretería'],
  PRENDAS:['Ropa dama','Ropa caballero','Ropa infantil','Calzado','Accesorios','Telas','Otros prendas'],
  ALIMENTOS:['Abarrotes','Lácteos','Cárnicos','Panadería','Bebidas','Congelados','Otros alimentos'],
  RESTAURANTE:['Platos preparados','Bebidas','Insumos cocina','Descartables','Otros restaurante'],
  TECNOLOGIA:['Cómputo','Celulares','Accesorios','Redes','Otros tecnología'],
  SERVICIOS:['Servicios profesionales','Mantenimiento','Consultoría','Otros servicios'],
  TRANSPORTE:['Combustible','Repuestos','Llantas','Otros transporte'],
  DEFAULT:['General','Insumos','Producto terminado','Servicios','Otros']
};
window.fillCategoriasProducto=function(){
  var sel=document.getElementById('prCat');if(!sel||!activeCli)return;
  var txt=((activeCli.ciiu||'')+' '+(activeCli.actSecundarias||'')+' '+(activeCli.actTipo||'')+' '+(activeCli.actividad||'')).toLowerCase();
  var giro='DEFAULT';
  if(/ferreter|herramient|tornill|G4752|G4751/.test(txt))giro='FERRETERIA';
  else if(/prenda|vestir|ropa|textil|calzado|G141|G4771/.test(txt))giro='PRENDAS';
  else if(/restaura|I56/.test(txt)||activeCli.actTipo==='RESTAURANTE')giro='RESTAURANTE';
  else if(/alimento|abarro|G472|G471/.test(txt))giro='ALIMENTOS';
  else if(/tecnolog|comput|G474/.test(txt))giro='TECNOLOGIA';
  else if(/taxi|transpor|H49/.test(txt))giro='TRANSPORTE';
  else if(/servic|profesion/.test(txt))giro='SERVICIOS';
  var cats=CATS[giro]||CATS.DEFAULT;
  var cur=sel.value;
  sel.innerHTML=cats.map(function(c){return '<option value="'+c+'">'+c+'</option>'}).join('')+'<option value="Otros">Otros</option>';
  if(cur)sel.value=cur;
};

/* --- Guía remisión --- */
window.svGuiaRemision=function(){
  if(!activeCli)return;
  ensure(activeCli);
  if(!activeCli.contData.guias)activeCli.contData.guias=[];
  var g={id:Date.now(),fecha:(document.getElementById('grFecha')||{}).value||new Date().toISOString().slice(0,10),
    num:(document.getElementById('grNum')||{}).value||'',motivo:(document.getElementById('grMotivo')||{}).value||'',
    origen:(document.getElementById('grOrigen')||{}).value||'',destino:(document.getElementById('grDestino')||{}).value||'',
    trans:(document.getElementById('grTrans')||{}).value||'',detalle:(document.getElementById('grDetalle')||{}).value||''};
  if(!g.origen||!g.destino){toast('Indique origen y destino',true);return}
  activeCli.contData.guias.push(g);bit('Guía remisión',g.origen+' → '+g.destino);sv();rGuiaRemision();toast('Guía guardada');
};
window.rGuiaRemision=function(){
  if(!activeCli)return;
  var tb=document.getElementById('grTabla');if(!tb)return;
  var L=activeCli.contData.guias||[];
  tb.innerHTML=L.slice().reverse().map(function(g){return '<tr><td>'+g.fecha+'</td><td>'+(g.num||'—')+'</td><td>'+g.origen+'</td><td>'+g.destino+'</td><td>'+g.motivo+'</td></tr>'}).join('')||'<tr><td colspan="5" class="text-slate-400 text-sm">Sin guías</td></tr>';
};

/* --- forms SRI por régimen --- */
var _formsPorRegimen=window.formsPorRegimen;
window.formsPorRegimen=function(reg){
  var r=reg||(activeCli&&activeCli.regimen)||'';
  if(/Negocio Popular/i.test(r))return [
    {id:'F102_RIMPE',cod:'102',nom:'F102 — Renta RIMPE Negocio Popular (anual)'},{id:'RESUMEN',cod:'—',nom:'Resumen'},
    {id:'INFO_NP',cod:'—',nom:'NP no declara F104 IVA'}
  ];
  if(/Emprendedor/i.test(r))return [
    {id:'F104_SEM',cod:'104',nom:'F104 — IVA semestral (defecto Emprendedor)'},{id:'F104',cod:'104',nom:'F104 — IVA mensual (si pidió al SRI)'},
    {id:'F102_RIMPE',cod:'102',nom:'F102 — Renta RIMPE Emprendedor'},{id:'F103',cod:'103',nom:'F103 — Retenciones'},{id:'RESUMEN',cod:'—',nom:'Resumen'}
  ];
  if(/General/i.test(r))return [
    {id:'F104',cod:'104',nom:'F104 — IVA MENSUAL (Régimen General)'},{id:'F103',cod:'103',nom:'F103 — Retenciones'},
    {id:'ATS',cod:'—',nom:'ATS'},{id:'F102',cod:'102',nom:'F102 — Renta PN'},{id:'F101',cod:'101',nom:'F101 — Renta sociedades'},{id:'RESUMEN',cod:'—',nom:'Resumen'}
  ];
  return typeof _formsPorRegimen==='function'?_formsPorRegimen(reg):[{id:'RESUMEN',cod:'—',nom:'Resumen'}];
};

/* --- perfil reapertura --- */
var _perfilC=window.perfilC;
window.perfilC=function(c){
  if(c&&c.tipoInscrip==='REAPERTURA'){c.perfilReg=c.perfilReg||{};}
  if(c&&(c.excluidoRimpe||c.actTipo==='SERV_PROF')){c.perfilReg=c.perfilReg||{};c.perfilReg.excluido=true}
  var r=typeof _perfilC==='function'?_perfilC(c):{};
  if(c&&c.tipoInscrip==='REAPERTURA'&&r&&r.al){
    r.al=r.al||[];
    r.al.unshift({n:'i',t:'RUC en REAPERTURA: el SRI suele catalogar en Régimen General. Verifique en SRI en línea.'});
    if(r.sug&&c.tipoInscrip==='REAPERTURA')r.sug='Régimen General';
  }
  return r;
};

/* --- Hooks únicos navCli / svCli / editCli --- */
var _nav=window.navCli;
window.navCli=function(e,s){
  var r=typeof _nav==='function'?_nav.apply(this,arguments):undefined;
  try{
    if(s==='cCierre'){initCzMes();setTimeout(function(){try{verificarPreCierre()}catch(err){}},40)}
    if(s==='cProd'||s==='cInv')fillCategoriasProducto();
    if(s==='cGuia'){rGuiaRemision();var f=document.getElementById('grFecha');if(f&&!f.value)f.value=new Date().toISOString().slice(0,10)}
    if(s==='cComp'||s==='cProd'){
      var list=(activeCli&&activeCli.contData.proveedores||[]).filter(function(p){return (p.clasificacion||'NEGOCIO')!=='PERSONAL'});
      ['gProv','prProv','pProv','compProv'].forEach(function(id){
        var sel=document.getElementById(id);if(!sel)return;
        var cur=sel.value;
        sel.innerHTML='<option value="">— Proveedor —</option>'+list.map(function(p){return '<option value="'+p.id+'">'+(p.nombre||'')+' ('+(p.ident||'')+')</option>'}).join('');
        if(cur)sel.value=cur;
      });
    }
  }catch(err){}
  return r;
};

var _sv=window.svCli;
window.svCli=function(){
  var inputs=syncCiiuHidden();
  var ti=document.getElementById('cTipoInscrip');
  var ar=document.getElementById('cArtesano');
  var ex=document.getElementById('cExcluidoRimpe');
  var r=typeof _sv==='function'?_sv.apply(this,arguments):undefined;
  try{
    var id=(document.getElementById('cIdent')&&document.getElementById('cIdent').value||'').trim();
    var c=db.clientes.find(function(x){return x.ident===id});
    if(c){
      c.tipoInscrip=ti?ti.value:'PRIMERA';
      c.artesano=!!(ar&&ar.checked);
      c.excluidoRimpe=!!(ex&&ex.checked);
      c.ciiuList=inputs.slice(0,10);
      c.ciiu=inputs[0]||'';
      c.actSecundarias=inputs.slice(1).join(' | ');
      if(c.excluidoRimpe){c.perfilReg=c.perfilReg||{};c.perfilReg.excluido=true}
      sv();
    }
  }catch(err){}
  return r;
};

var _ed=window.editCli;
window.editCli=function(id){
  var r=typeof _ed==='function'?_ed.apply(this,arguments):undefined;
  try{
    var c=db.clientes.find(function(x){return String(x.id)===String(id)});
    loadCiiuRows(c);
    var ti=document.getElementById('cTipoInscrip');if(ti)ti.value=(c&&c.tipoInscrip)||'PRIMERA';
    var ar=document.getElementById('cArtesano');if(ar)ar.checked=!!(c&&c.artesano);
    var ex=document.getElementById('cExcluidoRimpe');if(ex)ex.checked=!!(c&&(c.excluidoRimpe||(c.perfilReg&&c.perfilReg.excluido)));
  }catch(err){}
  return r;
};

/* svProv clasificación */
var _svP=window.svProv;
window.svProv=function(){
  var r=typeof _svP==='function'?_svP.apply(this,arguments):undefined;
  try{
    var list=activeCli&&activeCli.contData.proveedores||[];
    var last=list[list.length-1];
    var cl=document.getElementById('pvClasif');
    if(last&&cl){last.clasificacion=cl.value||'NEGOCIO';sv()}
  }catch(err){}
  return r;
};


/* ========== ATS XML generator (Anexo Transaccional Simplificado) — estructura SRI 2026 ========== */
window.generarATSXML = function(anio, mes){
  var cli = window.activeCli;
  if(!cli || !cli.contData){ if(typeof toast==='function') toast('Seleccione un cliente', true); return null; }
  var d = cli.contData;
  anio = String(anio || new Date().getFullYear());
  mes = String(mes || (new Date().getMonth()+1)).padStart(2,'0');
  var ruc = (cli.ruc || cli.identificacion || cli.ident || '').toString().replace(/\D/g,'');
  var razon = (cli.nombre || cli.razonSocial || 'CONTRIBUYENTE').substring(0,300);
  function enMes(f){ if(!f) return false; var p=String(f).split('-'); return p[0]===anio && p[1]===mes; }
  var ventas = (d.ventas || []).filter(function(v){ return enMes(v.fecha) && v.estado!=='ANULADA'; });
  var compras = (d.compras || d.gastos || []).filter(function(c){ return enMes(c.fecha); });
  function escXml(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function f2(n){ return (+n||0).toFixed(2); }
  var totalVentas = ventas.reduce(function(a,v){ return a + (+v.total||0); }, 0);
  var xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<iva>\n';
  xml += '  <TipoIDInformante>R</TipoIDInformante>\n';
  xml += '  <IdInformante>'+escXml(ruc)+'</IdInformante>\n';
  xml += '  <razonSocial>'+escXml(razon)+'</razonSocial>\n';
  xml += '  <Anio>'+anio+'</Anio>\n';
  xml += '  <Mes>'+mes+'</Mes>\n';
  xml += '  <numEstabRuc>001</numEstabRuc>\n';
  xml += '  <totalVentas>'+f2(totalVentas)+'</totalVentas>\n';
  xml += '  <codigoOperativo>IVA</codigoOperativo>\n';
  xml += '  <compras>\n';
  compras.forEach(function(c){
    var idProv = (c.rucProv || c.provIdent || c.ruc || c.identificacion || '').toString().replace(/\D/g,'') || '9999999999999';
    var tipoId = idProv.length===13 ? '04' : (idProv.length===10 ? '05' : '06');
    var base = +c.base || +c.subtotal || 0;
    var base0 = +c.base0 || 0;
    var iva = +c.iva || 0;
    var total = +c.total || (base+base0+iva);
    var retR = +c.retRenta || +c.retencionRenta || 0;
    var retI = +c.retIva || +c.retencionIva || 0;
    var codRet = c.codRetencion || c.retCod || '312';
    var sec = String(c.secuencial || c.num || '1').replace(/\D/g,'').slice(-9) || '1';
    var estab = String(c.estab || '001');
    var pto = String(c.pto || c.punto || '001');
    var auth = String(c.autorizacion || c.claveAcceso || '0');
    var formaPago = (+total >= 500) ? (c.formaPagoCod || c.pagoCod || '20') : (c.formaPagoCod || '01');
    xml += '    <detalleCompras>\n';
    xml += '      <codSustento>'+escXml(c.codSustento||'01')+'</codSustento>\n';
    xml += '      <tpIdProv>'+tipoId+'</tpIdProv>\n';
    xml += '      <idProv>'+escXml(idProv)+'</idProv>\n';
    xml += '      <tipoComprobante>'+escXml(c.tipoComp||'01')+'</tipoComprobante>\n';
    xml += '      <parteRel>NO</parteRel>\n';
    xml += '      <fechaRegistro>'+escXml(c.fecha)+'</fechaRegistro>\n';
    xml += '      <establecimiento>'+escXml(estab)+'</establecimiento>\n';
    xml += '      <puntoEmision>'+escXml(pto)+'</puntoEmision>\n';
    xml += '      <secuencial>'+escXml(sec)+'</secuencial>\n';
    xml += '      <fechaEmision>'+escXml(c.fecha)+'</fechaEmision>\n';
    xml += '      <autorizacion>'+escXml(auth)+'</autorizacion>\n';
    xml += '      <baseNoGraIva>'+f2(base0)+'</baseNoGraIva>\n';
    xml += '      <baseImponible>0.00</baseImponible>\n';
    xml += '      <baseImpGrav>'+f2(base)+'</baseImpGrav>\n';
    xml += '      <baseImpExe>0.00</baseImpExe>\n';
    xml += '      <montoIce>'+f2(c.ice||0)+'</montoIce>\n';
    xml += '      <montoIva>'+f2(iva)+'</montoIva>\n';
    xml += '      <valRetBien10>0.00</valRetBien10>\n';
    xml += '      <valRetServ20>0.00</valRetServ20>\n';
    xml += '      <valorRetBienes>'+f2(retI>0&&retI<=iva*0.3?retI:0)+'</valorRetBienes>\n';
    xml += '      <valRetServ50>0.00</valRetServ50>\n';
    xml += '      <valorRetServicios>'+f2(retI>iva*0.3?retI:0)+'</valorRetServicios>\n';
    xml += '      <valRetServ100>0.00</valRetServ100>\n';
    xml += '      <totbasesImpReemb>0.00</totbasesImpReemb>\n';
    xml += '      <pagoExterior>\n';
    xml += '        <pagoLocExt>01</pagoLocExt>\n';
    xml += '        <paisEfecPago>NA</paisEfecPago>\n';
    xml += '        <aplicConvDobTrib>NA</aplicConvDobTrib>\n';
    xml += '        <pagExtSujRetNorLeg>NA</pagExtSujRetNorLeg>\n';
    xml += '      </pagoExterior>\n';
    xml += '      <formasDePago><formaPago>'+escXml(formaPago)+'</formaPago></formasDePago>\n';
    if(retR>0){
      xml += '      <air><detalleAir>\n';
      xml += '          <codRetAir>'+escXml(codRet)+'</codRetAir>\n';
      xml += '          <baseImpAir>'+f2(base)+'</baseImpAir>\n';
      xml += '          <porcentajeAir>'+f2(c.pctRet||0)+'</porcentajeAir>\n';
      xml += '          <valRetAir>'+f2(retR)+'</valRetAir>\n';
      xml += '        </detalleAir></air>\n';
    }
    xml += '    </detalleCompras>\n';
  });
  xml += '  </compras>\n';
  xml += '  <ventas>\n';
  var byCli = {};
  ventas.forEach(function(v){
    var id = (v.rucCli || v.clienteRuc || v.ident || v.identificacion || '9999999999999').toString().replace(/\D/g,'') || '9999999999999';
    if(!byCli[id]) byCli[id] = {id:id, base0:0, base:0, iva:0, n:0};
    byCli[id].base0 += +v.base0 || 0;
    byCli[id].base += +v.subtotal || +v.base || 0;
    byCli[id].iva += +v.iva || 0;
    byCli[id].n += 1;
  });
  Object.keys(byCli).forEach(function(k){
    var g = byCli[k];
    var tipoId = g.id.length===13 ? '04' : (g.id.length===10 ? '05' : '07');
    xml += '    <detalleVentas>\n';
    xml += '      <tpIdCliente>'+tipoId+'</tpIdCliente>\n';
    xml += '      <idCliente>'+escXml(g.id)+'</idCliente>\n';
    xml += '      <tipoComprobante>18</tipoComprobante>\n';
    xml += '      <tipoEmision>E</tipoEmision>\n';
    xml += '      <numeroComprobantes>'+g.n+'</numeroComprobantes>\n';
    xml += '      <baseNoGraIva>'+f2(g.base0)+'</baseNoGraIva>\n';
    xml += '      <baseImponible>0.00</baseImponible>\n';
    xml += '      <baseImpGrav>'+f2(g.base)+'</baseImpGrav>\n';
    xml += '      <montoIva>'+f2(g.iva)+'</montoIva>\n';
    xml += '      <montoIce>0.00</montoIce>\n';
    xml += '      <valorRetIva>0.00</valorRetIva>\n';
    xml += '      <valorRetRenta>0.00</valorRetRenta>\n';
    xml += '      <formasDePago><formaPago>01</formaPago></formasDePago>\n';
    xml += '    </detalleVentas>\n';
  });
  xml += '  </ventas>\n';
  xml += '  <ventasEstablecimiento>\n';
  xml += '    <ventaEst>\n';
  xml += '      <codEstab>001</codEstab>\n';
  xml += '      <ventasEstab>'+f2(totalVentas)+'</ventasEstab>\n';
  xml += '      <ivaComp>0.00</ivaComp>\n';
  xml += '    </ventaEst>\n';
  xml += '  </ventasEstablecimiento>\n';
  xml += '  <anulados>\n  </anulados>\n';
  xml += '</iva>\n';
  return xml;
};
window.descargarATSMes = function(){
  if(!window.activeCli){ if(typeof toast==='function') toast('Seleccione un cliente', true); return; }
  var anio = (document.getElementById('atsAnio')||{}).value || new Date().getFullYear();
  var mes = (document.getElementById('atsMes')||{}).value || String(new Date().getMonth()+1).padStart(2,'0');
  anio = String(anio); mes = String(mes).padStart(2,'0');
  var xml = window.generarATSXML(anio, mes);
  if(!xml) return;
  var blob = new Blob([xml], {type:'application/xml;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  var ruc = (activeCli.ruc || activeCli.identificacion || activeCli.ident || 'ATS').toString().replace(/\D/g,'');
  a.download = 'ATS_'+ruc+'_'+anio+'_'+mes+'.xml';
  a.click();
  var st = document.getElementById('atsStatus');
  if(st) st.innerHTML = '<span class="text-emerald-700">✓ ATS '+anio+'-'+mes+' descargado. Valide en <b>DIMM ATS</b> del SRI antes de presentar.</span>';
  if(typeof toast==='function') toast('ATS XML del mes generado');
  try{ if(typeof bit==='function') bit('ATS', 'XML '+anio+'-'+mes); }catch(e){}
};
window.descargarATS = function(){
  var anio = prompt('Año del ATS', String(new Date().getFullYear()));
  if(!anio) return;
  var mes = prompt('Mes (01-12)', String(new Date().getMonth()+1).padStart(2,'0'));
  if(!mes) return;
  var elA = document.getElementById('atsAnio'); if(elA) elA.value = anio;
  var elM = document.getElementById('atsMes'); if(elM) elM.value = String(mes).padStart(2,'0');
  window.descargarATSMes();
};
/** Garantiza asiento contable al registrar venta/compra/retención */
window.asegurarAsientosOperativos = function(msg){
  try{
    if(typeof repararAsientosOperativos === 'function'){
      var n = repararAsientosOperativos();
      if(n > 0 && msg !== false && typeof toast==='function') toast((typeof msg==='string'?msg:'Contabilidad')+': '+n+' asiento(s) generado(s)');
      return n;
    }
  }catch(e){ console.warn('asegurarAsientos', e); }
  return 0;
};


/* ========== Centro de Reportes v10.3 ========== */
function _repRangoDefault(pref){
  var h=new Date(), y=h.getFullYear(), m=String(h.getMonth()+1).padStart(2,'0');
  var desde=y+'-'+m+'-01', hasta=h.toISOString().slice(0,10);
  var dEl=document.getElementById(pref+'Desde')||document.getElementById('repDesde');
  var hEl=document.getElementById(pref+'Hasta')||document.getElementById('repHasta');
  if(dEl&&!dEl.value)dEl.value=desde;
  if(hEl&&!hEl.value)hEl.value=hasta;
  return{desde:(dEl&&dEl.value)||desde,hasta:(hEl&&hEl.value)||hasta};
}
function rReportesDespacho(){
  try{
    var r=_repRangoDefault('rep');
    var clientes=(typeof db!=='undefined'&&db.clientes)?db.clientes:[];
    var nCli=clientes.length, nFirm=0, nAlert=0, sumV=0, sumC=0;
    var rows=[];
    clientes.forEach(function(c){
      ensure(c);
      var d=c.contData||{};
      var vv=(d.ventas||[]).filter(function(v){return v.fecha>=r.desde&&v.fecha<=r.hasta&&v.estado!=='ANULADA'});
      var cc=(d.compras||[]).filter(function(g){return g.fecha>=r.desde&&g.fecha<=r.hasta});
      var tv=vv.reduce(function(s,v){return s+(+v.total||0)},0);
      var tc=cc.reduce(function(s,g){return s+(+g.total||0)},0);
      sumV+=tv; sumC+=tc;
      var firmOk=false;
      try{
        var cad=c.firmaData&&c.firmaData.fCaduc;
        if(cad){var dias=Math.ceil((new Date(cad)-new Date())/864e5); firmOk=dias>0; if(dias<=30)nAlert++;}
        else if(c.servicios&&c.servicios.firma)nAlert++;
      }catch(e){}
      if(firmOk||(c.servicios&&c.servicios.firma&&c.firmaData))nFirm++;
      var est=firmOk?'<span class="badge b-ok">Firma OK</span>':(c.servicios&&c.servicios.firma?'<span class="badge b-w">Revisar firma</span>':'<span class="badge b-i">Sin firma</span>');
      rows.push('<tr><td class="font-medium">'+esc(c.nombre)+'</td><td class="text-xs font-mono">'+esc(c.ident)+'</td><td class="text-xs">'+esc(c.regimen||'—')+'</td><td>'+fM(tv)+'</td><td>'+fM(tc)+'</td><td class="text-xs">'+(vv.length+cc.length)+'</td><td class="text-xs">'+(c.firmaData&&c.firmaData.fCaduc||'—')+'</td><td>'+est+'</td></tr>');
    });
    var el;
    if(el=document.getElementById('rkClientes'))el.textContent=nCli;
    if(el=document.getElementById('rkVentas'))el.textContent=typeof fM==='function'?fM(sumV):sumV.toFixed(2);
    if(el=document.getElementById('rkCompras'))el.textContent=typeof fM==='function'?fM(sumC):sumC.toFixed(2);
    if(el=document.getElementById('rkFirmas'))el.textContent=nFirm;
    if(el=document.getElementById('rkAlertas'))el.textContent=nAlert;
    var tb=document.getElementById('repTablaClientes');
    if(tb)tb.innerHTML=rows.join('')||'<tr><td colspan="8" class="text-slate-400 text-sm">Sin clientes registrados</td></tr>';
  }catch(e){console.warn('rReportesDespacho',e)}
}
function expReporteDespachoPDF(){
  try{
    if(typeof jspdf==='undefined'&&!(window.jspdf&&window.jspdf.jsPDF)){toast('jsPDF no disponible',true);return}
    var JsPDF=(window.jspdf&&window.jspdf.jsPDF)||window.jsPDF;
    var doc=new JsPDF({unit:'pt',format:'a4'});
    var r=_repRangoDefault('rep');
    doc.setFontSize(14);doc.setTextColor(12,30,51);
    doc.text('JAVTEFACONSULTING — Resumen ejecutivo del despacho',40,40);
    doc.setFontSize(9);doc.setTextColor(100);
    doc.text('Período: '+r.desde+' a '+r.hasta+' · Generado: '+new Date().toLocaleString(),40,56);
    var y=80;
    var clientes=(db&&db.clientes)||[];
    doc.setFontSize(10);doc.setTextColor(20);
    doc.text('Clientes: '+clientes.length,40,y);y+=16;
    clientes.slice(0,40).forEach(function(c){
      ensure(c);
      var d=c.contData||{};
      var tv=(d.ventas||[]).filter(function(v){return v.fecha>=r.desde&&v.fecha<=r.hasta&&v.estado!=='ANULADA'}).reduce(function(s,v){return s+(+v.total||0)},0);
      var tc=(d.compras||[]).filter(function(g){return g.fecha>=r.desde&&g.fecha<=r.hasta}).reduce(function(s,g){return s+(+g.total||0)},0);
      if(y>760){doc.addPage();y=40}
      doc.text((c.nombre||'').substring(0,40)+'  |  V: $'+tv.toFixed(2)+'  C: $'+tc.toFixed(2),40,y);
      y+=14;
    });
    doc.save('Resumen_Despacho_'+r.desde+'_'+r.hasta+'.pdf');
    toast('PDF del despacho generado');
  }catch(e){console.warn(e);toast('No se pudo generar PDF',true)}
}
function setRangoReporteCliente(modo){
  var h=new Date(), y=h.getFullYear(), m=String(h.getMonth()+1).padStart(2,'0');
  var dEl=document.getElementById('rcDesde'), hEl=document.getElementById('rcHasta');
  if(!dEl||!hEl)return;
  if(modo==='anio'){dEl.value=y+'-01-01';hEl.value=h.toISOString().slice(0,10)}
  else{dEl.value=y+'-'+m+'-01';hEl.value=h.toISOString().slice(0,10)}
  rReportesCliente();
}
function rReportesCliente(){
  if(!window.activeCli){return}
  try{
    ensure(activeCli);
    var d=activeCli.contData||{};
    var dEl=document.getElementById('rcDesde'), hEl=document.getElementById('rcHasta');
    if(dEl&&!dEl.value){var now=new Date();dEl.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01'}
    if(hEl&&!hEl.value)hEl.value=new Date().toISOString().slice(0,10);
    var desde=dEl?dEl.value:'', hasta=hEl?hEl.value:'';
    var en=function(f){return f&&(!desde||f>=desde)&&(!hasta||f<=hasta)};
    var vv=(d.ventas||[]).filter(function(v){return en(v.fecha)&&v.estado!=='ANULADA'});
    var cc=(d.compras||[]).filter(function(g){return en(g.fecha)});
    var tv=vv.reduce(function(s,v){return s+(+v.total||0)},0);
    var tc=cc.reduce(function(s,g){return s+(+g.total||0)},0);
    var ivaV=vv.reduce(function(s,v){return s+(+v.iva||0)},0);
    var ivaC=cc.reduce(function(s,g){return s+(+g.iva||0)},0);
    var ret=(d.retenciones||[]).filter(function(x){return en(x.fecha)}).reduce(function(s,x){return s+(+x.retRenta||0)+(+x.retIva||0)},0);
    var low=(d.productos||[]).filter(function(p){return (+p.stock||0)<=(+p.minimo||0)}).length;
    var set=function(id,val){var e=document.getElementById(id);if(e)e.textContent=val};
    set('rcVentas',typeof fM==='function'?fM(tv):tv.toFixed(2));
    set('rcCompras',typeof fM==='function'?fM(tc):tc.toFixed(2));
    set('rcIva',typeof fM==='function'?fM(ivaV-ivaC):(ivaV-ivaC).toFixed(2));
    set('rcRet',typeof fM==='function'?fM(ret):ret.toFixed(2));
    set('rcStock',String(low));
    // Top productos from lineas
    var map={};
    vv.forEach(function(v){(v.lineas||[]).forEach(function(l){
      var k=l.nom||l.nombre||l.codigo||'Ítem';
      if(!map[k])map[k]={cant:0,total:0};
      map[k].cant+=+l.cant||0; map[k].total+=+l.total||((+l.cant||0)*(+l.pvp||l.precio||0));
    })});
    var top=Object.keys(map).map(function(k){return{n:k,c:map[k].cant,t:map[k].total}}).sort(function(a,b){return b.t-a.t}).slice(0,8);
    var tb=document.getElementById('rcTopProd');
    if(tb)tb.innerHTML=top.map(function(x){return '<tr><td>'+esc(x.n)+'</td><td>'+x.c+'</td><td>'+fM(x.t)+'</td></tr>'}).join('')||'<tr><td colspan="3" class="text-slate-400 text-sm">Sin líneas de detalle</td></tr>';
    // Docs recientes
    var docs=[];
    vv.forEach(function(v){docs.push({f:v.fecha,t:'Venta',n:v.num||v.id,tot:+v.total||0})});
    cc.forEach(function(g){docs.push({f:g.fecha,t:'Compra',n:g.num||g.id,tot:+g.total||0})});
    docs.sort(function(a,b){return String(b.f).localeCompare(String(a.f))});
    var td=document.getElementById('rcDocsRec');
    if(td)td.innerHTML=docs.slice(0,12).map(function(x){return '<tr><td>'+esc(x.f)+'</td><td>'+esc(x.t)+'</td><td class="text-xs font-mono">'+esc(String(x.n))+'</td><td>'+fM(x.tot)+'</td></tr>'}).join('')||'<tr><td colspan="4" class="text-slate-400 text-sm">Sin documentos en el período</td></tr>';
  }catch(e){console.warn('rReportesCliente',e)}
}
window.rReportesDespacho=rReportesDespacho;
window.rReportesCliente=rReportesCliente;
window.expReporteDespachoPDF=expReporteDespachoPDF;
window.setRangoReporteCliente=setRangoReporteCliente;


/* Mobile helpers v10.3 */
(function(){
  function onResize(){
    if(window.innerWidth>=901){
      try{ closeMobileNav(); }catch(e){}
    }
  }
  window.addEventListener('resize', onResize);
  // Cerrar menú al tocar overlay ya está; asegurar swipe-friendly
  document.addEventListener('DOMContentLoaded', function(){
    var ov=document.getElementById('mobileOverlay');
    if(ov && !ov._bound){
      ov._bound=1;
      ov.addEventListener('click', function(){ try{ closeMobileNav(); }catch(e){} });
    }
  });
})();

console.log('JAVTEFA ERP v6.48 patch OK');
})();



/* ===== V6.30b · Import SRI emitidos (clave→nº, IVA, preview) + crédito tributario F104 ===== */
(function(){
function parseFechaSRI(s){
  if(!s)return new Date().toISOString().slice(0,10);
  s=String(s).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
  var m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  if(/^\d{8}$/.test(s)){ // ddmmyyyy
    return s.slice(4,8)+'-'+s.slice(2,4)+'-'+s.slice(0,2);
  }
  return s.slice(0,10);
}
/** Extrae estab-pto-secuencial y fecha desde clave de acceso 49 dígitos */
function parseClaveAcceso(clave){
  var c=String(clave||'').replace(/\D/g,'');
  if(c.length!==49)return null;
  return {
    fecha:c.slice(4,8)+'-'+c.slice(2,4)+'-'+c.slice(0,2), // yyyy-mm-dd from ddmmyyyy
    tipoDoc:c.slice(8,10),
    ruc:c.slice(10,23),
    ambiente:c.slice(23,24),
    estab:c.slice(24,27),
    ptoEmi:c.slice(27,30),
    secuencial:c.slice(30,39),
    num:c.slice(24,27)+'-'+c.slice(27,30)+'-'+c.slice(30,39),
    codigo:c.slice(39,47),
    tipoEmision:c.slice(47,48)
  };
}
function numMoney(x){
  if(x==null||x==='')return 0;
  var s=String(x).replace(/\s/g,'').replace(/[^\d,.\-]/g,'');
  // 1.234,56 → 1234.56
  if(/\d,\d{2}$/.test(s)&&s.indexOf('.')>=0)s=s.replace(/\./g,'').replace(',','.');
  else if(/\d,\d{2}$/.test(s))s=s.replace(',','.');
  else s=s.replace(/,/g,'');
  var n=parseFloat(s);
  return isNaN(n)?0:n;
}
function isTipoComprobante(s){
  return /^(factura|nota de cr[eé]dito|nota de d[eé]bito|liquidaci[oó]n|comprobante|retenci[oó]n|guia|gu[ií]a)/i.test(String(s||'').trim());
}

function ensureFactFields(){
  try{if(typeof ensureFactUI==='function')ensureFactUI()}catch(e){}
}
var _navF=window.navCli;
window.navCli=function(e,s){
  var r=typeof _navF==='function'?_navF.apply(this,arguments):undefined;
  if(s==='cFact'){setTimeout(function(){ensureFactFields();try{rVentas()}catch(err){}},30)}
  if(s==='cIva'){setTimeout(function(){try{cargarIva();pintarCasillerosIva()}catch(err){}},40)}
  return r;
};

window.rVentas=function(){
  if(!activeCli)return;
  var desde=(document.getElementById('vFDesde')||{}).value||'';
  var hasta=(document.getElementById('vFHasta')||{}).value||'';
  var list=(activeCli.contData.ventas||[]).slice().reverse();
  if(desde)list=list.filter(function(v){return v.fecha>=desde});
  if(hasta)list=list.filter(function(v){return v.fecha<=hasta});
  var tb=document.getElementById('ventasTabla');
  if(!tb)return;
  tb.innerHTML=list.map(function(v){
    var clave=v.claveAcceso||v.nroAuth||'';
    var num=v.num||'';
    // Si num es "Factura", reconstruir desde clave
    if(isTipoComprobante(num)&&clave){
      var pc=parseClaveAcceso(clave);
      if(pc)num=pc.num;
    }
    var claveShort=clave?(clave.length>16?clave.slice(0,10)+'…'+clave.slice(-6):clave):'—';
    var st=v.estado==='ANULADA'?' <span class="badge b-e">ANULADA</span>':'';
    return '<tr>'+
      '<td>'+v.fecha+'</td>'+
      '<td class="text-xs font-mono">'+num+'</td>'+
      '<td class="text-[10px] font-mono" title="'+clave+'">'+claveShort+'</td>'+
      '<td>'+(v.cliente||'')+st+'</td>'+
      '<td class="text-right">'+fM((+v.base||0)+(+v.base0||0))+'</td>'+
      '<td class="text-right">'+fM(v.iva)+'</td>'+
      '<td class="text-right font-semibold">'+fM(v.total)+'</td>'+
      '<td>'+(v.pago||'')+'</td>'+
      '<td class="whitespace-nowrap">'+
        (clave?'<button class="btn btn-o btn-sm" title="Copiar clave" onclick="navigator.clipboard.writeText(\''+String(clave).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i></button> ':'')+
        '<button class="btn btn-o btn-sm" title="Previsualizar" onclick="previewVenta('+v.id+')"><i class="fas fa-eye"></i></button> '+
        '<button class="btn btn-d btn-sm" title="Eliminar" onclick="delVenta('+v.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('')||'<tr><td colspan="9" class="text-slate-400 text-sm">Sin ventas</td></tr>';
  var vc=document.getElementById('vCount');
  if(vc)vc.textContent=list.length+' venta(s) · '+fM(list.filter(function(v){return v.estado!=='ANULADA'}).reduce(function(s,v){return s+(+v.total||0)},0));
};

window.previewVenta=function(id){
  if(!activeCli)return;
  var v=(activeCli.contData.ventas||[]).find(function(x){return String(x.id)===String(id)});
  if(!v){toast('Venta no encontrada',true);return}
  var num=v.num||'';
  if(isTipoComprobante(num)&&v.claveAcceso){var pc=parseClaveAcceso(v.claveAcceso);if(pc)num=pc.num}
  var lineas=(v.lineas||[]).map(function(l){
    return '<tr><td>'+(l.nom||l.desc||'')+'</td><td class="text-right">'+(l.cant||1)+'</td><td class="text-right">'+fM(l.pvp||l.precio||0)+'</td><td class="text-right">'+fM(l.total||((l.cant||1)*(l.pvp||l.precio||0)))+'</td></tr>';
  }).join('')||'<tr><td colspan="4" class="text-slate-400">Sin detalle de líneas (importación resumen)</td></tr>';
  var html='<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevVenta">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3"><h3 class="font-bold text-navy-900">Comprobante '+num+'</h3>'+
    '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevVenta\').remove()"><i class="fas fa-times"></i></button></div>'+
    '<div class="text-xs space-y-1 mb-3">'+
    '<div><b>Fecha:</b> '+v.fecha+'</div>'+
    '<div><b>Cliente:</b> '+(v.cliente||'')+' · '+(v.ident||'')+'</div>'+
    '<div><b>Clave acceso:</b> <span class="font-mono break-all">'+(v.claveAcceso||'—')+'</span></div>'+
    '<div><b>N° Autorización:</b> <span class="font-mono">'+(v.nroAuth||v.claveAcceso||'—')+'</span></div>'+
    '<div class="grid grid-cols-3 gap-2 mt-2">'+
    '<div class="card-s"><div class="num text-sm">'+fM((+v.base||0)+(+v.base0||0))+'</div><div class="lbl">Base</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.iva)+'</div><div class="lbl">IVA</div></div>'+
    '<div class="card-s"><div class="num text-sm">'+fM(v.total)+'</div><div class="lbl">Total</div></div>'+
    '</div></div>'+
    '<table class="tbl text-xs"><thead><tr><th>Detalle</th><th>Cant</th><th>P.Unit</th><th>Total</th></tr></thead><tbody>'+lineas+'</tbody></table>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
};

window.importarTxtVentasSRI=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=document.getElementById('impTxtEmitidos');
  if(!inp||!inp.files||!inp.files.length){toast('Seleccione archivo TXT/CSV del facturador SRI',true);return}
  var text=await inp.files[0].text();
  // Normalizar BOM
  if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
  var lines=text.split(/\r?\n/).map(function(l){return l.trim()}).filter(function(l){return l&&!l.startsWith('#')&&!/^={3,}/.test(l)});
  if(!lines.length){toast('Archivo vacío',true);return}

  // Detectar separador
  var sample=lines.slice(0,3).join('\n');
  var sep='\t';
  if((sample.match(/\t/g)||[]).length>=2)sep='\t';
  else if((sample.match(/\|/g)||[]).length>=3)sep='|';
  else if((sample.match(/;/g)||[]).length>=3)sep=';';
  else if((sample.match(/,/g)||[]).length>=4)sep=',';

  function splitRow(l){
    if(sep===','){
      // CSV básico con comillas
      var out=[],cur='',q=false;
      for(var i=0;i<l.length;i++){
        var ch=l[i];
        if(ch==='"'){q=!q;continue}
        if(ch===','&&!q){out.push(cur.trim());cur='';continue}
        cur+=ch;
      }
      out.push(cur.trim());
      return out;
    }
    return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')});
  }
  var rows=lines.map(splitRow);
  var header=rows[0].map(function(h){return String(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')});
  var isHead=/fecha|clave|ruc|cliente|total|secuencial|comprobante|autoriz|establecimiento|valor|importe|receptor/.test(header.join(' '));
  var start=isHead?1:0;

  function col(names, exclude){
    exclude=exclude||[];
    for(var i=0;i<names.length;i++){
      for(var j=0;j<header.length;j++){
        var h=header[j];
        if(exclude.some(function(ex){return h.indexOf(ex)>=0}))continue;
        if(h.indexOf(names[i])>=0)return j;
      }
    }
    return -1;
  }

  // Columnas prioritarias del TXT SRI "Comprobantes emitidos"
  var iFecha=isHead?col(['fecha_emision','fecha emision','fechaautorizacion','fecha']):0;
  var iClave=isHead?col(['clave_acceso','clave de acceso','claveacceso','clave acceso','numero_autorizacion','nro autorizacion']):-1;
  // Nº: preferir serie+secuencial, NUNCA tipo_comprobante
  var iSerie=isHead?col(['serie_comprobante','serie comprobante','serie']):-1;
  var iEstab=isHead?col(['establecimiento','estab']):-1;
  var iPto=isHead?col(['punto_emision','punto emision','pto_emi','pto emi']):-1;
  var iSec=isHead?col(['secuencial','secuencial_comprobante']):-1;
  var iNum=isHead?col(['numero_comprobante','nro_comprobante','num_comprobante'],['tipo']):-1;
  var iTipo=isHead?col(['tipo_comprobante','tipo comprobante','tipo doc']):-1;
  var iCliente=isHead?col(['razon_social_comprador','razon social comprador','razon_social_receptor','nombre_receptor','razon social','cliente','receptor'],['emisor']):-1;
  var iIdent=isHead?col(['identificacion_comprador','identificacion_receptor','ruc_receptor','cedula','identificacion'],['emisor']):-1;
  var iBase=isHead?col(['valor_sin_impuestos','base_imponible','subtotal','sin impuestos','base iva','base']):-1;
  var iIva=isHead?col(['iva','valor_iva','impuesto_iva','monto iva']):-1;
  var iTotal=isHead?col(['importe_total','valor_total','total','importe total','monto total']):-1;
  var iBase0=isHead?col(['base_0','tarifa 0','exento','no objeto']):-1;

  ensure(activeCli);
  var n=0,skip=0,fixed=0;

  for(var r=start;r<rows.length;r++){
    var p=rows[r]; if(!p||p.length<2)continue;

    // Clave 49 dígitos en cualquier columna
    var clave='';
    if(iClave>=0&&p[iClave])clave=String(p[iClave]).replace(/\D/g,'');
    if(clave.length!==49){
      for(var k=0;k<p.length;k++){
        var dig=String(p[k]).replace(/\D/g,'');
        if(dig.length===49){clave=dig;break}
      }
    }
    var pc=parseClaveAcceso(clave);

    var fecha=parseFechaSRI(iFecha>=0&&p[iFecha]?p[iFecha]:(pc?pc.fecha:''));
    if(pc&&(!fecha||fecha.length<8))fecha=pc.fecha;

    // Número de factura
    var num='',estab='001',ptoEmi='001',sec='';
    if(pc){
      estab=pc.estab;ptoEmi=pc.ptoEmi;sec=pc.secuencial;num=pc.num;
    }
    if(iSerie>=0&&p[iSerie]&&/\d{3}-\d{3}-\d+/.test(p[iSerie]))num=p[iSerie];
    if(iEstab>=0&&p[iEstab])estab=String(p[iEstab]).padStart(3,'0').slice(-3);
    if(iPto>=0&&p[iPto])ptoEmi=String(p[iPto]).padStart(3,'0').slice(-3);
    if(iSec>=0&&p[iSec])sec=String(p[iSec]).replace(/\D/g,'').padStart(9,'0').slice(-9);
    if(!num&&(estab||sec))num=estab+'-'+ptoEmi+'-'+(sec||'000000000');
    if(iNum>=0&&p[iNum]&&!isTipoComprobante(p[iNum])){
      var cand=String(p[iNum]).trim();
      if(/\d/.test(cand))num=cand;
    }
    // Evitar que "Factura" quede como número
    if(isTipoComprobante(num)){
      if(pc)num=pc.num;
      else num=estab+'-'+ptoEmi+'-'+(sec||'000000000');
    }

    var cliente=(iCliente>=0?p[iCliente]:'')||'Consumidor Final';
    var ident=(iIdent>=0?p[iIdent]:'')||'';
    if(!ident){
      for(var k=0;k<p.length;k++){
        var d=String(p[k]).replace(/\D/g,'');
        if(d==='9999999999999'||d.length===10||d.length===13){ident=d;break}
      }
    }

    var total=iTotal>=0?numMoney(p[iTotal]):0;
    var iva=iIva>=0?numMoney(p[iIva]):0;
    var base=iBase>=0?numMoney(p[iBase]):0;
    var base0=iBase0>=0?numMoney(p[iBase0]):0;

    // Si no hay montos por cabecera, buscar números en la fila (heurística)
    if(!total&&!base){
      var nums=[];
      for(var k=0;k<p.length;k++){
        if(String(p[k]).replace(/\D/g,'').length===49)continue;
        if(isTipoComprobante(p[k]))continue;
        var nv=numMoney(p[k]);
        if(nv>0&&nv<1e7)nums.push(nv);
      }
      // SRI suele poner: base, iva, total al final
      if(nums.length>=3){base=nums[nums.length-3];iva=nums[nums.length-2];total=nums[nums.length-1]}
      else if(nums.length===2){base=nums[0];total=nums[1];iva=+(total-base).toFixed(2)}
      else if(nums.length===1){total=nums[0]}
    }
    // Completar desglose
    if(total>0&&base>0&&iva===0){
      var dif=+(total-base-base0).toFixed(2);
      if(dif>0.001)iva=dif;
    }
    if(total>0&&base===0&&iva===0){
      // Asumir IVA 15% incluido si régimen general; si total redondo puede ser 0%
      // Preferir no inventar IVA si el TXT no lo trae: dejar 0 y base=total (usuario revisa)
      base=total;
    }
    if(base>0&&iva>0&&total===0)total=+(base+base0+iva).toFixed(2);
    if(total>0&&base===0&&iva>0)base=+(total-iva).toFixed(2);

    if(!clave&&!num&&!total){skip++;continue}

    // Duplicados por clave o número
    var dup=(activeCli.contData.ventas||[]).some(function(v){
      return (clave&&v.claveAcceso===clave)||(num&&v.num===num&&v.fecha===fecha&&!isTipoComprobante(v.num));
    });
    if(dup){skip++;continue}

    // Corregir ventas previas mal importadas con num="Factura" y misma clave
    var mal=(activeCli.contData.ventas||[]).find(function(v){
      return clave&&v.claveAcceso===clave&&isTipoComprobante(v.num);
    });
    if(mal){
      mal.num=num;mal.estab=estab;mal.ptoEmi=ptoEmi;
      mal.base=base;mal.base0=base0;mal.iva=iva;mal.total=total||+(base+iva).toFixed(2);
      mal.cliente=cliente;mal.ident=ident;mal.nroAuth=clave;
      fixed++;continue;
    }

    var ventaId=typeof nId==='function'?nId(activeCli.contData.ventas):Date.now()+r;
    activeCli.contData.ventas.push({
      id:ventaId,fecha:fecha,cliente:cliente,ident:ident,
      tipoId:ident==='9999999999999'?'CONSUMIDOR_FINAL':(ident&&ident.length===13?'RUC':'CEDULA'),
      num:num,estab:estab,ptoEmi:ptoEmi,codDoc:(pc&&pc.tipoDoc)||'01',
      base:base,base0:base0,iva:iva,total:total||+(base+base0+iva).toFixed(2),
      pago:'Importado SRI',cobrado:total||+(base+base0+iva).toFixed(2),
      lineas:[],estado:'EMITIDA',claveAcceso:clave||'',nroAuth:clave||'',
      origenImport:'SRI_EMITIDOS'
    });
    try{
      var tot=total||+(base+base0+iva).toFixed(2);
      if(typeof postAsiento==='function'&&tot>0){
        var lineasA=[{cuenta:'Caja',debe:tot,haber:0}];
        if(base+base0>0)lineasA.push({cuenta:'Ventas',debe:0,haber:+(base+base0).toFixed(2)});
        if(iva>0)lineasA.push({cuenta:'IVA por Pagar',debe:0,haber:iva});
        postAsiento(fecha,'Venta SRI '+num,lineasA,'venta-'+ventaId);
      }
    }catch(e){}
    n++;
  }
  bit('Importó ventas SRI',n+' nuevas, '+fixed+' corregidas, '+skip+' omitidas');
  sv();rVentas();
  var st=document.getElementById('impEmitStatus');
  if(st)st.textContent='Importadas: '+n+' · Corregidas: '+fixed+' · Omitidas: '+skip;
  toast((n||fixed)?('Importadas '+n+(fixed?' · Corregidas '+fixed:'')):'No hubo filas nuevas (¿duplicadas?)',!(n||fixed));
};

window.importarXmlVentasSRI=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=document.getElementById('impXmlEmitidos');
  if(!inp||!inp.files||!inp.files.length){toast('Seleccione XML de factura',true);return}
  ensure(activeCli);
  var n=0,skip=0;
  function xt(node, tags){
    if(!node)return '';
    for(var i=0;i<tags.length;i++){
      var el=node.getElementsByTagName?node.getElementsByTagName(tags[i])[0]:null;
      if(el&&el.textContent)return el.textContent.trim();
    }
    return '';
  }
  for(var fi=0;fi<inp.files.length;fi++){
    try{
      var text=await inp.files[fi].text();
      var xmlStr=text;
      var cdata=text.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
      if(cdata)xmlStr=cdata[1];
      var doc=new DOMParser().parseFromString(xmlStr,'text/xml');
      var clave=xt(doc,['claveAcceso']).replace(/\D/g,'');
      var pc=parseClaveAcceso(clave);
      var fecha=parseFechaSRI(xt(doc,['fechaEmision']));
      if(pc&&(!fecha||fecha.length<8))fecha=pc.fecha;
      var estab=xt(doc,['estab'])||(pc&&pc.estab)||'001';
      var pto=xt(doc,['ptoEmi'])||(pc&&pc.ptoEmi)||'001';
      var sec=xt(doc,['secuencial'])||(pc&&pc.secuencial)||'';
      var num=estab+'-'+pto+'-'+String(sec).padStart(9,'0');
      var cliente=xt(doc,['razonSocialComprador'])||'Consumidor Final';
      var ident=xt(doc,['identificacionComprador'])||'';
      var total=numMoney(xt(doc,['importeTotal']));
      var iva=0,base=0,base0=0;
      var impuestos=doc.getElementsByTagName('totalImpuesto');
      for(var t=0;t<impuestos.length;t++){
        var cod=xt(impuestos[t],['codigoPorcentaje'])||xt(impuestos[t],['codigo']);
        var val=numMoney(xt(impuestos[t],['valor']));
        var b=numMoney(xt(impuestos[t],['baseImponible']));
        // 0=0%, 2=12/15%, 6=no objeto, 7=exento
        if(cod==='2'||cod==='3'||cod==='4'||cod==='5'){iva+=val;base+=b}
        else if(cod==='0'||cod==='6'||cod==='7'){base0+=b}
        else{base+=b;iva+=val}
      }
      // Detalle líneas
      var lineas=[];
      var dets=doc.getElementsByTagName('detalle');
      for(var d=0;d<dets.length;d++){
        lineas.push({
          nom:xt(dets[d],['descripcion']),
          cant:numMoney(xt(dets[d],['cantidad']))||1,
          pvp:numMoney(xt(dets[d],['precioUnitario'])),
          total:numMoney(xt(dets[d],['precioTotalSinImpuesto']))
        });
      }
      if(!base&&!base0&&total){base=total-iva}
      var auth=xt(doc,['numeroAutorizacion'])||clave;
      if((activeCli.contData.ventas||[]).some(function(v){return (clave&&v.claveAcceso===clave)||v.num===num})){skip++;continue}
      // Corregir mal importadas
      var mal=(activeCli.contData.ventas||[]).find(function(v){return clave&&v.claveAcceso===clave&&isTipoComprobante(v.num)});
      if(mal){
        mal.num=num;mal.base=base;mal.base0=base0;mal.iva=iva;mal.total=total||+(base+base0+iva).toFixed(2);
        mal.cliente=cliente;mal.ident=ident;mal.lineas=lineas;mal.nroAuth=auth;
        n++;continue;
      }
      var ventaId=typeof nId==='function'?nId(activeCli.contData.ventas):Date.now()+fi;
      activeCli.contData.ventas.push({
        id:ventaId,fecha:fecha,cliente:cliente,ident:ident,
        tipoId:ident==='9999999999999'?'CONSUMIDOR_FINAL':(ident&&ident.length===13?'RUC':'CEDULA'),
        num:num,estab:estab,ptoEmi:pto,codDoc:'01',
        base:base,base0:base0,iva:iva,total:total||+(base+base0+iva).toFixed(2),
        pago:'Importado SRI',cobrado:total||+(base+base0+iva).toFixed(2),
        lineas:lineas,estado:'EMITIDA',claveAcceso:clave,nroAuth:auth,origenImport:'XML_SRI'
      });
      try{
        if(typeof postAsiento==='function'){
          var tot=total||+(base+base0+iva).toFixed(2);
          postAsiento(fecha,'Venta XML SRI '+num,[
            {cuenta:'Caja',debe:tot,haber:0},
            {cuenta:'Ventas',debe:0,haber:+(base+base0).toFixed(2)},
            {cuenta:'IVA por Pagar',debe:0,haber:iva}
          ].filter(function(l){return l.debe||l.haber}),'venta-'+ventaId);
        }
      }catch(e){}
      n++;
    }catch(err){console.warn(err);skip++}
  }
  bit('Importó XML ventas SRI',n+'');
  sv();rVentas();
  var st=document.getElementById('impEmitStatus');
  if(st)st.textContent='XML: '+n+' · Omitidos: '+skip;
  toast(n?'Importados/corregidos '+n+' XML':'Sin XML nuevos',!n);
};

// Tras guardar venta manual: reflejar clave
var _svV=window.svVenta;
window.svVenta=function(){
  var r=typeof _svV==='function'?_svV.apply(this,arguments):undefined;
  try{
    var list=activeCli&&activeCli.contData.ventas||[];
    var last=list[list.length-1];
    if(last){
      var el=document.getElementById('vClaveAcceso');
      if(el&&last.claveAcceso)el.value=last.claveAcceso;
      var na=document.getElementById('vNroAuth');
      if(na&&(last.nroAuth||last.claveAcceso))na.value=last.nroAuth||last.claveAcceso;
    }
  }catch(e){}
  return r;
};

/** Casilleros F104 / crédito tributario en módulo IVA */
window.pintarCasillerosIva=function(){
  var box=document.getElementById('ivaRes');
  if(!box||!activeCli)return;
  // Valores desde consulta
  var baseV=+((document.getElementById('ivaVentas')||{}).value)||0;
  var baseC=+((document.getElementById('ivaCompras')||{}).value)||0;
  var base0=+((document.getElementById('ivaVentas0')||{}).value)||0;
  var ivaV=+(baseV*0.15).toFixed(2);
  var ivaC=+(baseC*0.15).toFixed(2);
  // Si hay ventas con IVA ya desglosado en el mes, preferir suma real
  try{
    var mes=(document.getElementById('ivaMes')||{}).value||'';
    var anio=+((document.getElementById('ivaAnio')||{}).value)||new Date().getFullYear();
    var MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    var mi=MESES.indexOf(mes)+1;
    if(mi<1)mi=new Date().getMonth()+1;
    var pref=anio+'-'+String(mi).padStart(2,'0');
    var vs=(activeCli.contData.ventas||[]).filter(function(v){return String(v.fecha||'').slice(0,7)===pref&&v.estado!=='ANULADA'});
    var cs=(activeCli.contData.compras||[]).filter(function(c){return String(c.fecha||'').slice(0,7)===pref});
    var sumIvaV=vs.reduce(function(s,v){return s+(+v.iva||0)},0);
    var sumIvaC=cs.reduce(function(s,c){return s+(+c.iva||0)},0);
    var sumBaseV=vs.reduce(function(s,v){return s+(+v.base||0)},0);
    var sumBaseC=cs.reduce(function(s,c){return s+(+c.base||0)},0);
    if(sumIvaV>0||sumBaseV>0){ivaV=sumIvaV;baseV=sumBaseV}
    if(sumIvaC>0||sumBaseC>0){ivaC=sumIvaC;baseC=sumBaseC}
  }catch(e){}
  var credito=ivaC;
  var generado=ivaV;
  var aPagar=+(Math.max(0,generado-credito)).toFixed(2);
  var aFavor=+(Math.max(0,credito-generado)).toFixed(2);
  box.innerHTML=
    '<div class="mb-3 p-3 rounded-lg border border-sky-200 bg-sky-50 text-xs text-sky-900"><b>Casilleros orientación F104 (IVA)</b> — valores de apoyo según ventas/compras del período. Verifique en el formulario oficial del SRI.</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
    '<div class="card-s"><div class="num text-base">'+fM(baseV)+'</div><div class="lbl">401 — Base imponible ventas 15%</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fM(generado)+'</div><div class="lbl">429 — IVA generado ventas</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fM(baseC)+'</div><div class="lbl">500/501 — Base compras</div></div>'+
    '<div class="card-s"><div class="num text-base text-emerald-700">'+fM(credito)+'</div><div class="lbl">519 — Crédito tributario IVA compras</div></div>'+
    '</div>'+
    '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'+
    '<div class="card-s"><div class="num text-base">'+fM(base0)+'</div><div class="lbl">Ventas tarifa 0% / no objeto</div></div>'+
    '<div class="card-s"><div class="num text-base">'+fM(generado)+'</div><div class="lbl">601 — IVA liquidación del mes</div></div>'+
    '<div class="card-s"><div class="num text-base '+(aPagar>0?'text-red-600':'')+'">'+fM(aPagar)+'</div><div class="lbl">602 — IVA a pagar</div></div>'+
    '<div class="card-s"><div class="num text-base '+(aFavor>0?'text-emerald-700':'')+'">'+fM(aFavor)+'</div><div class="lbl">605 — Crédito tributario a favor</div></div>'+
    '</div>'+
    '<p class="text-[11px] text-slate-500">Códigos orientativos del F104. RIMPE Negocio Popular no declara IVA. Emprendedor: mensual o semestral según opción en el SRI.</p>';
};
// Enganchar calcIva / cargarIva
var _calcIva=window.calcIva;
window.calcIva=function(){
  if(typeof _calcIva==='function')_calcIva.apply(this,arguments);
  try{pintarCasillerosIva()}catch(e){}
};
var _cargarIva=window.cargarIva;
window.cargarIva=function(){
  if(typeof _cargarIva==='function')_cargarIva.apply(this,arguments);
  try{pintarCasillerosIva()}catch(e){}
};

console.log('JAVTEFA v6.30b SRI import + crédito tributario OK');
})();


/* ===== V6.31 · Eliminar en facturación + previsualización compras ===== */
(function(){
/** Previsualizar compra (mismo estilo que facturación) */
window.previewCompra=function(id){
  if(!activeCli)return;
  var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g){toast('Compra no encontrada',true);return}
  var cl=typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'NEGOCIO');
  var num=g.num||'';
  var lineas=(g.lineas||g.detalle||[]).map(function(l){
    var cant=l.cant||l.cantidad||1;
    var pvp=l.pvp||l.precio||l.precioUnitario||0;
    var tot=l.total||l.precioTotalSinImpuesto||(cant*pvp);
    return '<tr><td>'+(l.nom||l.desc||l.descripcion||'')+'</td><td class="text-right">'+cant+'</td><td class="text-right">'+fM(pvp)+'</td><td class="text-right">'+fM(tot)+'</td></tr>';
  }).join('')||'<tr><td colspan="4" class="text-slate-400 text-sm">Sin detalle de líneas (reimporte el XML del SRI para ver ítems)</td></tr>';
  var catOpts=
    '<option value="VIVIENDA"'+(g.catPersonal==='VIVIENDA'?' selected':'')+'>Vivienda</option>'+
    '<option value="EDUCACION"'+(g.catPersonal==='EDUCACION'?' selected':'')+'>Educación</option>'+
    '<option value="SALUD"'+(g.catPersonal==='SALUD'?' selected':'')+'>Salud</option>'+
    '<option value="VESTIMENTA"'+(g.catPersonal==='VESTIMENTA'?' selected':'')+'>Vestimenta</option>'+
    '<option value="ALIMENTACION"'+(g.catPersonal==='ALIMENTACION'?' selected':'')+'>Alimentación</option>'+
    '<option value="TURISMO"'+(g.catPersonal==='TURISMO'?' selected':'')+'>Turismo</option>';
  var badge=cl==='PERSONAL'?' <span class="badge b-e">PERSONAL'+(g.catPersonal?' · '+g.catPersonal:'')+'</span>':(cl==='REVISAR'?' <span class="badge b-w">REVISAR</span>':'');
  var html='<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevCompra">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
      '<h3 class="font-bold text-navy-900">Comprobante '+num+badge+'</h3>'+
      '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-times"></i></button>'+
    '</div>'+
    '<div class="text-xs space-y-1 mb-3">'+
      '<div><b>Fecha:</b> '+(g.fecha||'')+'</div>'+
      '<div><b>Proveedor:</b> '+(g.prov||'')+(g.provIdent?' · '+g.provIdent:'')+'</div>'+
      '<div><b>Clave acceso:</b> <span class="font-mono break-all">'+(g.claveAcceso||'—')+'</span></div>'+
      '<div><b>N° Autorización:</b> <span class="font-mono">'+(g.nroAuth||g.claveAcceso||'—')+'</span></div>'+
    '</div>'+
    '<div class="grid grid-cols-3 gap-2 mb-3">'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM((+g.base||0)+(+g.base0||0))+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Base</div></div>'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM(g.iva)+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">IVA</div></div>'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM(g.total)+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Total</div></div>'+
    '</div>'+
    '<table class="tbl text-xs mb-3"><thead><tr><th>Detalle</th><th>Cant</th><th>P.Unit</th><th>Total</th></tr></thead><tbody>'+lineas+'</tbody></table>'+
    '<div class="p-3 rounded-lg bg-slate-50 border border-slate-200 mb-3">'+
      '<p class="text-xs font-semibold text-navy-800 mb-2"><i class="fas fa-user-tag"></i> Clasificar gasto</p>'+
      '<div class="flex flex-wrap gap-2 mb-2">'+
        '<button class="btn btn-n btn-sm" onclick="marcarCompraClasif('+g.id+',\'NEGOCIO\');document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-briefcase"></i> Negocio</button>'+
      '</div>'+
      '<div class="flex flex-wrap items-end gap-2">'+
        '<div class="flex-1 min-w-[140px]"><label class="lbl">Si es personal → categoría SRI</label>'+
        '<select id="prevCatPers" class="inp text-xs">'+catOpts+'</select></div>'+
        '<button class="btn btn-o btn-sm" onclick="var c=document.getElementById(\'prevCatPers\').value;marcarCompraClasif('+g.id+',\'PERSONAL\',c);document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-user"></i> Marcar personal</button>'+
      '</div>'+
      '<p class="text-[10px] text-slate-500 mt-1">Vivienda, Educación, Salud, Vestimenta, Alimentación y Turismo.</p>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2">'+
      (g.claveAcceso?'<button class="btn btn-o btn-sm" onclick="navigator.clipboard.writeText(\''+String(g.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i> Clave</button>':'')+
      '<button class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar esta compra?\')){delCompra('+g.id+');document.getElementById(\'modalPrevCompra\').remove()}"><i class="fas fa-trash"></i> Eliminar</button>'+
    '</div>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
};

window.marcarCompraClasif=function(id,cl,cat){
  if(!activeCli)return;
  var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g)return;
  g.clasificacion=cl;
  g.gastoPersonal=(cl==='PERSONAL');
  if(cl==='PERSONAL'){
    g.tipoGasto='Gasto Personal SRI';
    g.catPersonal=cat||g.catPersonal||'VIVIENDA';
  }else{
    if((g.tipoGasto||'').indexOf('Personal')>=0)g.tipoGasto='Gasto Operativo';
    g.catPersonal=null;
  }
  bit('Clasificó compra',(g.num||'')+' → '+cl+(cat?'/'+cat:''));
  sv();
  try{rCompras()}catch(e){}
  toast(cl==='PERSONAL'?('Personal · '+(g.catPersonal||'')):'Marcada como '+cl);
};

// Listado compras con ojo + eliminar + filtro rápido
var _rCompras0=window.rCompras;
window.rCompras=function(){
  if(!activeCli)return;
  var desde=(document.getElementById('gFDesde')||{}).value||'';
  var hasta=(document.getElementById('gFHasta')||{}).value||'';
  var filtro=(document.getElementById('gFiltroTipo')||{}).value||'';
  var list=(activeCli.contData.compras||[]).slice().reverse();
  if(desde)list=list.filter(function(g){return g.fecha>=desde});
  if(hasta)list=list.filter(function(g){return g.fecha<=hasta});
  if(filtro==='personal')list=list.filter(function(g){return (typeof clasifDe==='function'?clasifDe(g):g.clasificacion)==='PERSONAL'||g.gastoPersonal});
  if(filtro==='negocio')list=list.filter(function(g){return (typeof clasifDe==='function'?clasifDe(g):'NEGOCIO')!=='PERSONAL'});
  if(filtro==='cedula')list=list.filter(function(g){return (g.provTipo||'')==='CEDULA'||(String(g.provIdent||'').length===10&&String(g.provIdent||'').length!==13)});
  if(filtro==='ruc')list=list.filter(function(g){return (g.provTipo||'')==='RUC'||String(g.provIdent||'').length===13});
  var tb=document.getElementById('comprasTabla');
  if(!tb)return;
  var gc=document.getElementById('gCount');
  if(gc)gc.textContent=list.length+' · '+fM(list.reduce(function(s,g){return s+(+g.total||0)},0));
  tb.innerHTML=list.map(function(g){
    var cl=typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'NEGOCIO');
    var badge=cl==='PERSONAL'?'<span class="badge b-e">PERSONAL</span>':(cl==='REVISAR'?'<span class="badge b-w">REVISAR</span>':'<span class="badge b-i">NEGOCIO</span>');
    var clave=g.claveAcceso||'';
    return '<tr>'+
      '<td class="text-xs whitespace-nowrap">'+(g.fecha||'—')+'</td>'+
      '<td>'+(g.prov||'—')+(g.importado?' <span class="badge b-i">Imp</span>':'')+'</td>'+
      '<td class="text-xs font-mono">'+(g.provIdent||'—')+'<div class="text-[10px] text-slate-400">'+(g.provTipo||'')+'</div></td>'+
      '<td class="text-xs font-mono">'+(g.num||'—')+'</td>'+
      '<td class="text-xs">'+badge+'</td>'+
      '<td class="text-xs">'+(g.tipoGasto||'—')+'</td>'+
      '<td class="text-xs">'+(g.catPersonal?'<span class="badge b-i">'+g.catPersonal+'</span>':'—')+'</td>'+
      '<td>'+fM(g.base||0)+'</td><td>'+fM(g.iva||0)+'</td><td class="font-semibold">'+fM(g.total||0)+'</td><td>'+(g.pago||'—')+'</td>'+
      '<td class="whitespace-nowrap">'+
        '<button class="btn btn-o btn-sm" title="Previsualizar" onclick="previewCompra('+g.id+')"><i class="fas fa-eye"></i></button> '+
        (clave?'<button class="btn btn-o btn-sm" title="Copiar clave" onclick="navigator.clipboard.writeText(\''+String(clave).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i></button> ':'')+
        '<button class="btn btn-d btn-sm" title="Eliminar" onclick="delCompra('+g.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('')||'<tr><td colspan="12" class="text-slate-400 text-sm">Sin compras</td></tr>';
};

// Asegurar filtro "negocio" en UI si no existe
document.addEventListener('DOMContentLoaded',function(){
  var sel=document.getElementById('gFiltroTipo');
  if(sel&&![].some.call(sel.options,function(o){return o.value==='negocio'})){
    var o=document.createElement('option');o.value='negocio';o.textContent='Solo negocio';
    sel.appendChild(o);
  }
});
// Si el select ya está en DOM
setTimeout(function(){
  var sel=document.getElementById('gFiltroTipo');
  if(sel&&![].some.call(sel.options,function(o){return o.value==='negocio'})){
    var o=document.createElement('option');o.value='negocio';o.textContent='Solo negocio';
    sel.appendChild(o);
  }
},500);

console.log('JAVTEFA v6.31 preview compras + eliminar ventas OK');
})();



/* ===== V6.35 · Compras: clasif Negocio/Personal/Revisar + XML/RIDE ===== */
(function(){
var CATS_PERS=['VIVIENDA','EDUCACION','SALUD','VESTIMENTA','ALIMENTACION','TURISMO'];
var CATS_LAB={VIVIENDA:'Vivienda',EDUCACION:'Educación',SALUD:'Salud',VESTIMENTA:'Vestimenta',ALIMENTACION:'Alimentación',TURISMO:'Turismo'};

window.setFiltroCompra=function(v){
  var sel=document.getElementById('gFiltroTipo');
  if(sel){
    if(v&&![].some.call(sel.options,function(o){return o.value===v})){
      var o=document.createElement('option');o.value=v;o.textContent=v;sel.appendChild(o);
    }
    sel.value=v||'';
  }
  window._gFiltroExtra=v||'';
  rCompras();
};
window.toggleSelCompras=function(on){
  document.querySelectorAll('#comprasTabla .g-sel').forEach(function(c){c.checked=!!on});
};
window.idsComprasSel=function(){
  return [].map.call(document.querySelectorAll('#comprasTabla .g-sel:checked'),function(c){return c.value});
};
window.batchClasifCompras=function(cl){
  var ids=idsComprasSel();
  if(!ids.length){toast('Seleccione al menos una compra',true);return}
  var cat=null;
  if(cl==='PERSONAL'){
    cat=prompt('Categoría personal:\nVIVIENDA | EDUCACION | SALUD | VESTIMENTA | ALIMENTACION | TURISMO','VIVIENDA');
    if(cat===null)return;
    cat=String(cat).toUpperCase().trim();
    if(CATS_PERS.indexOf(cat)<0)cat='VIVIENDA';
  }
  ids.forEach(function(id){marcarCompraClasif(id,cl,cat)});
  toast(ids.length+' → '+cl+(cat?'/'+cat:''));
};
window.batchDelCompras=function(){
  var ids=idsComprasSel();
  if(!ids.length){toast('Seleccione compras',true);return}
  if(!confirm('¿Anular '+ids.length+' compra(s)? Se conservan los registros y se generan contra-asientos (no se borra).'))return;
  var nAn=0;
  ids.forEach(function(id){
    try{
      var g=activeCli.contData.compras.find(function(x){return String(x.id)===String(id)});
      if(g&&anularCompra(g,'Anulada en lote'))nAn++;
    }catch(e){}
  });
  sv();rCompras();toast('Anuladas '+nAn+' (contra-asiento)');
};

window.marcarCompraClasif=function(id,cl,cat){
  if(!activeCli)return;
  var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g)return;
  g.clasificacion=cl;
  g.gastoPersonal=(cl==='PERSONAL');
  if(cl==='PERSONAL'){
    g.tipoGasto='Gasto Personal SRI';
    g.catPersonal=cat||g.catPersonal||'VIVIENDA';
  }else if(cl==='REVISAR'){
    g.catPersonal=null;
  }else{
    if((g.tipoGasto||'').indexOf('Personal')>=0)g.tipoGasto='Gasto Operativo';
    g.catPersonal=null;
  }
  bit('Clasificó compra',(g.num||'')+' → '+cl+(g.catPersonal?'/'+g.catPersonal:''));
  sv();
  try{rCompras()}catch(e){}
};

/** Cambio desde selects de la fila: tipo + categoría personal */
window.onFilaClasif=function(id){
  var tipoEl=document.getElementById('clTipo_'+id);
  var catEl=document.getElementById('clCat_'+id);
  if(!tipoEl)return;
  var cl=tipoEl.value;
  var catBox=document.getElementById('clCatBox_'+id);
  if(catBox)catBox.classList.toggle('hidden',cl!=='PERSONAL');
  if(cl==='PERSONAL'){
    var cat=catEl?catEl.value:'VIVIENDA';
    marcarCompraClasif(id,'PERSONAL',cat);
  }else{
    marcarCompraClasif(id,cl,null);
  }
};

window.adjuntarXmlCompra=function(id){
  var inp=document.createElement('input');
  inp.type='file';inp.accept='.xml,text/xml,application/xml';
  inp.onchange=async function(){
    if(!inp.files||!inp.files[0])return;
    try{
      var text=await inp.files[0].text();
      var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
      if(!g)return;
      g.xmlRaw=text;
      // Re-parse líneas si faltan
      try{
        var rec=parseFacturaXmlSRI(text);
        if(rec.lineas&&rec.lineas.length)g.lineas=rec.lineas;
        if(rec.claveAcceso)g.claveAcceso=rec.claveAcceso;
        if(rec.base!=null){g.base=rec.base;g.base0=rec.base0;g.iva=rec.iva;g.total=rec.total}
      }catch(e){}
      sv();rCompras();
      toast('XML/RIDE adjuntado');
      previewCompra(id);
    }catch(e){toast('No se pudo leer el XML',true)}
  };
  inp.click();
};

window.verRideCompra=function(id){
  var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g)return;
  if(g.xmlRaw){previewCompra(id);return}
  // Pedir archivo
  if(confirm('Esta compra no tiene XML guardado. ¿Desea cargar el XML/RIDE ahora?')){
    adjuntarXmlCompra(id);
  }
};

window.rCompras=function(){
  if(!activeCli)return;
  var desde=(document.getElementById('gFDesde')||{}).value||'';
  var hasta=(document.getElementById('gFHasta')||{}).value||'';
  var filtro=(document.getElementById('gFiltroTipo')||{}).value||window._gFiltroExtra||'';
  var list=(activeCli.contData.compras||[]).slice().reverse();
  if(desde)list=list.filter(function(g){return g.fecha>=desde});
  if(hasta)list=list.filter(function(g){return g.fecha<=hasta});
  if(filtro==='personal')list=list.filter(function(g){return (typeof clasifDe==='function'?clasifDe(g):g.clasificacion)==='PERSONAL'||g.gastoPersonal});
  if(filtro==='negocio')list=list.filter(function(g){return (typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'NEGOCIO'))==='NEGOCIO'});
  if(filtro==='revisar')list=list.filter(function(g){
    var c=typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'REVISAR');
    return c==='REVISAR'||(!g.clasificacion&&g.importado&&!g.gastoPersonal);
  });

  var tb=document.getElementById('comprasTabla');
  if(!tb)return;
  var gc=document.getElementById('gCount');
  if(gc)gc.textContent=list.length+' · '+fM(list.reduce(function(s,g){return s+(+g.total||0)},0));

  tb.innerHTML=list.map(function(g){
    var cl=typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'REVISAR');
    if(!g.clasificacion&&g.gastoPersonal)cl='PERSONAL';
    if(!g.clasificacion&&!g.gastoPersonal&&g.importado)cl=cl||'REVISAR';
    var catOpts=CATS_PERS.map(function(c){
      return '<option value="'+c+'"'+(g.catPersonal===c?' selected':'')+'>'+(CATS_LAB[c]||c)+'</option>';
    }).join('');
    var hasXml=!!g.xmlRaw;
    return '<tr class="hover:bg-slate-50" ondblclick="previewCompra('+g.id+')">'+
      '<td onclick="event.stopPropagation()"><input type="checkbox" class="g-sel" value="'+g.id+'"></td>'+
      '<td class="text-xs whitespace-nowrap">'+(g.fecha||'—')+'</td>'+
      '<td class="text-xs"><div class="font-medium truncate max-w-[150px]" title="'+(g.prov||'')+'">'+(g.prov||'—')+'</div>'+
        '<div class="text-[10px] text-slate-400 font-mono">'+(g.provIdent||'')+'</div></td>'+
      '<td class="text-xs font-mono">'+(g.num||'—')+(hasXml?' <span class="badge b-i" title="XML adjunto">XML</span>':'')+'</td>'+
      '<td onclick="event.stopPropagation()" class="min-w-[200px]">'+
        '<div class="flex flex-col gap-1">'+
          '<select id="clTipo_'+g.id+'" class="inp text-[11px] py-0.5" onchange="onFilaClasif('+g.id+')">'+
            '<option value="NEGOCIO"'+(cl==='NEGOCIO'?' selected':'')+'>Negocio</option>'+
            '<option value="PERSONAL"'+(cl==='PERSONAL'?' selected':'')+'>Gasto personal</option>'+
            '<option value="REVISAR"'+(cl==='REVISAR'?' selected':'')+'>Por verificar</option>'+
          '</select>'+
          '<div id="clCatBox_'+g.id+'" class="'+(cl==='PERSONAL'?'':'hidden')+'">'+
            '<select id="clCat_'+g.id+'" class="inp text-[11px] py-0.5 bg-amber-50 border-amber-200" onchange="onFilaClasif('+g.id+')" title="Categoría gasto personal SRI">'+
              catOpts+
            '</select>'+
          '</div>'+
        '</div>'+
      '</td>'+
      '<td class="text-right text-xs">'+fM(g.base||0)+'</td>'+
      '<td class="text-right text-xs">'+fM(g.iva||0)+'</td>'+
      '<td class="text-right text-xs font-semibold">'+fM(g.total||0)+'</td>'+
      '<td class="whitespace-nowrap" onclick="event.stopPropagation()">'+
        '<button class="btn btn-o btn-sm" title="Ver RIDE / detalle" onclick="previewCompra('+g.id+')"><i class="fas fa-eye"></i></button> '+
        '<button class="btn btn-o btn-sm" title="'+(hasXml?'Ver XML guardado':'Cargar XML/RIDE')+'" onclick="'+(hasXml?'previewCompra':'adjuntarXmlCompra')+'('+g.id+')"><i class="fas fa-file-code"></i></button> '+
        '<button class="btn btn-d btn-sm" title="Eliminar" onclick="if(confirm(\'¿Eliminar?\'))delCompra('+g.id+')"><i class="fas fa-trash"></i></button>'+
      '</td></tr>';
  }).join('')||'<tr><td colspan="9" class="text-slate-400 text-sm">Sin compras</td></tr>';
};

// Preview estilo facturación + RIDE + clasif
window.previewCompra=function(id){
  if(!activeCli)return;
  var g=(activeCli.contData.compras||[]).find(function(x){return String(x.id)===String(id)});
  if(!g){toast('Compra no encontrada',true);return}
  var cl=typeof clasifDe==='function'?clasifDe(g):(g.clasificacion||'REVISAR');
  var num=g.num||'';
  var lineas=(g.lineas||[]).map(function(l){
    var cant=l.cant||l.cantidad||1;
    var pvp=l.pvp||l.precio||0;
    var tot=l.total||(cant*pvp);
    return '<tr><td>'+(l.nom||l.desc||'')+'</td><td class="text-right">'+cant+'</td><td class="text-right">'+fM(pvp)+'</td><td class="text-right">'+fM(tot)+'</td></tr>';
  }).join('')||'<tr><td colspan="4" class="text-slate-400 text-sm">Sin detalle — cargue el XML del SRI con el botón <i class="fas fa-file-code"></i></td></tr>';
  var catOpts=CATS_PERS.map(function(c){
    return '<option value="'+c+'"'+(g.catPersonal===c?' selected':'')+'>'+(CATS_LAB[c]||c)+'</option>';
  }).join('');
  var badge=cl==='PERSONAL'?' <span class="badge b-e">PERSONAL'+(g.catPersonal?' · '+(CATS_LAB[g.catPersonal]||g.catPersonal):'')+'</span>':
    (cl==='REVISAR'?' <span class="badge b-w">POR VERIFICAR</span>':' <span class="badge b-i">NEGOCIO</span>');
  var xmlBlock='';
  if(g.xmlRaw){
    xmlBlock='<details class="mb-3 border rounded-lg p-2 bg-slate-50"><summary class="text-xs font-semibold cursor-pointer text-navy-800"><i class="fas fa-file-code text-sky-600"></i> XML / RIDE adjunto (clic para expandir)</summary>'+
      '<pre class="text-[10px] overflow-auto max-h-40 mt-2 whitespace-pre-wrap break-all">'+String(g.xmlRaw).replace(/</g,'&lt;').replace(/>/g,'&gt;').slice(0,8000)+'</pre></details>';
  }else{
    xmlBlock='<div class="mb-3 p-2 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 flex flex-wrap items-center gap-2">'+
      '<span>Sin XML/RIDE guardado.</span>'+
      '<button class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove();adjuntarXmlCompra('+g.id+')"><i class="fas fa-upload"></i> Cargar XML</button></div>';
  }
  var html='<div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(15,23,42,.55)" onclick="if(event.target===this)this.remove()" id="modalPrevCompra">'+
    '<div class="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-5">'+
    '<div class="flex justify-between items-start mb-3">'+
      '<h3 class="font-bold text-navy-900">Comprobante '+num+badge+'</h3>'+
      '<button class="btn btn-d btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-times"></i></button>'+
    '</div>'+
    '<div class="text-xs space-y-1 mb-3">'+
      '<div><b>Fecha:</b> '+(g.fecha||'')+'</div>'+
      '<div><b>Proveedor:</b> '+(g.prov||'')+(g.provIdent?' · '+g.provIdent:'')+'</div>'+
      '<div><b>Clave acceso:</b> <span class="font-mono break-all">'+(g.claveAcceso||'—')+'</span></div>'+
      '<div><b>N° Autorización:</b> <span class="font-mono">'+(g.nroAuth||g.claveAcceso||'—')+'</span></div>'+
    '</div>'+
    '<div class="grid grid-cols-3 gap-2 mb-3">'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM((+g.base||0)+(+g.base0||0))+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Base</div></div>'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM(g.iva)+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">IVA</div></div>'+
      '<div class="rounded-lg border-2 border-amber-400/80 bg-white p-3 text-center"><div class="text-lg font-bold text-navy-900">'+fM(g.total)+'</div><div class="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Total</div></div>'+
    '</div>'+
    '<table class="tbl text-xs mb-3"><thead><tr><th>Detalle</th><th>Cant</th><th>P.Unit</th><th>Total</th></tr></thead><tbody>'+lineas+'</tbody></table>'+
    xmlBlock+
    '<div class="p-3 rounded-lg bg-slate-50 border border-slate-200 mb-3">'+
      '<p class="text-xs font-semibold text-navy-800 mb-2"><i class="fas fa-tags"></i> Clasificación</p>'+
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">'+
        '<div><label class="lbl">Tipo</label>'+
          '<select id="prevClTipo" class="inp text-xs">'+
            '<option value="NEGOCIO"'+(cl==='NEGOCIO'?' selected':'')+'>Negocio</option>'+
            '<option value="PERSONAL"'+(cl==='PERSONAL'?' selected':'')+'>Gasto personal</option>'+
            '<option value="REVISAR"'+(cl==='REVISAR'?' selected':'')+'>Por verificar</option>'+
          '</select></div>'+
        '<div id="prevCatWrap" class="'+(cl==='PERSONAL'?'':'hidden')+'"><label class="lbl">Categoría personal SRI</label>'+
          '<select id="prevCatPers" class="inp text-xs bg-amber-50">'+catOpts+'</select></div>'+
      '</div>'+
      '<button class="btn btn-n btn-sm mt-2" onclick="var t=document.getElementById(\'prevClTipo\').value;var c=document.getElementById(\'prevCatPers\')?document.getElementById(\'prevCatPers\').value:null;marcarCompraClasif('+g.id+',t,t===\'PERSONAL\'?c:null);document.getElementById(\'modalPrevCompra\').remove()"><i class="fas fa-check"></i> Aplicar clasificación</button>'+
    '</div>'+
    '<div class="flex flex-wrap gap-2">'+
      (g.claveAcceso?'<button class="btn btn-o btn-sm" onclick="navigator.clipboard.writeText(\''+String(g.claveAcceso).replace(/'/g,'')+'\');toast(\'Clave copiada\')"><i class="fas fa-copy"></i> Clave</button>':'')+
      '<button class="btn btn-o btn-sm" onclick="document.getElementById(\'modalPrevCompra\').remove();adjuntarXmlCompra('+g.id+')"><i class="fas fa-file-code"></i> '+(g.xmlRaw?'Cambiar XML':'Cargar XML')+'</button>'+
      '<button class="btn btn-d btn-sm" onclick="if(confirm(\'¿Eliminar?\')){delCompra('+g.id+');document.getElementById(\'modalPrevCompra\').remove()}"><i class="fas fa-trash"></i> Eliminar</button>'+
    '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
  var tipo=document.getElementById('prevClTipo');
  if(tipo)tipo.addEventListener('change',function(){
    var w=document.getElementById('prevCatWrap');
    if(w)w.classList.toggle('hidden',tipo.value!=='PERSONAL');
  });
};

document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){
    ['modalPrevCompra','modalPrevVenta'].forEach(function(id){
      var m=document.getElementById(id);if(m)m.remove();
    });
  }
});

console.log('JAVTEFA v6.35 compras clasif + XML/RIDE OK');
})();

