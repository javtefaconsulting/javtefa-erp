/* js/api-cloud.js
 * Conecta el login (UserManager / doLogin) y el botón Guardar (guardarTodoERP)
 * con el Google Apps Script de JAVTEFA. Se carga AL FINAL de index.html, después de
 * core-01.js y de todos los parches, para envolver las versiones finales de las funciones.
 *
 * Protocolo (POST, cuerpo JSON):
 *   login   -> { accion:"login",   usuario, clave }
 *   guardar -> { accion:"guardar", usuario, clave, cliente_id, datos }
 *
 * Respuesta esperada (tolerante): { ok:true, rol:"admin|contador|cajero|cliente",
 *   cliente_id:"...", nombre:"...", datos:{...} }  ó  { ok:false, mensaje:"..." }
 */
(function () {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbzLOWOSbzqwZb6Qy4ImTfRDQCI4Zk8vAgLqOoeJnJiMi6qonC0PXm2nlczxfgOTPxH-iQ/exec';
  var SES_KEY = 'jv_cloud';          // sesión de nube (sessionStorage: se borra al cerrar la pestaña / Salir)
  var T_LOGIN = 30000;               // ms
  var T_GUARDAR = 90000;             // ms

  var sesion = null;                 // { usuario, clave, rol, cliente_id, nombre }
  var loginEnVuelo = false;
  var guardarEnVuelo = false;
  var avisoLocalMostrado = false;

  /* ---------------------------------------------------------------- utilidades */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function avisar(msg, esError) {
    try { toast(msg, !!esError); } catch (e) { console.log(msg); }
  }

  /* Content-Type text/plain evita el preflight CORS (Apps Script no responde OPTIONS).
     El cuerpo sigue siendo JSON: en el script se lee con JSON.parse(e.postData.contents). */
  function postNube(payload, timeoutMs) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (resp) {
      if (timer) clearTimeout(timer);
      if (!resp.ok) { var e1 = new Error('HTTP ' + resp.status); e1.servidor = true; throw e1; }
      return resp.text();
    }).then(function (txt) {
      try { return JSON.parse(txt); }
      catch (e) {
        var e2 = new Error('Respuesta no válida del servidor (revise que el Apps Script esté implementado con acceso «Cualquier usuario»)');
        e2.servidor = true; throw e2;
      }
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      if (!e.servidor) e.red = true;   // fetch falló / sin internet / timeout
      throw e;
    });
  }

  function esExito(r) {
    if (!r || typeof r !== 'object') return false;
    if (r.ok === false || r.exito === false || r.success === false || r.error) return false;
    if (r.ok === true || r.exito === true || r.success === true || r.status === 'ok') return true;
    return !!(r.rol || r.role);
  }
  function msgResp(r) { return (r && (r.mensaje || r.message || r.error || r.msg)) || ''; }
  function rolResp(r) { return String((r && (r.rol || r.role)) || '').trim().toLowerCase(); }

  /* rol del servidor -> rol interno del ERP */
  function rolLocal(rol) {
    switch (rol) {
      case 'cliente': case 'client': return 'CLIENT';
      case 'contador': case 'accountant': return 'ACCOUNTANT';
      case 'cajero': case 'cashier': return 'CASHIER';
      case 'admin': case 'administrador': case 'administrator': return 'ADMIN';
      default: return '';
    }
  }

  function guardarSesion() {
    try { sessionStorage.setItem(SES_KEY, JSON.stringify(sesion)); } catch (e) {}
  }
  function leerSesion() {
    if (sesion) return sesion;
    try { sesion = JSON.parse(sessionStorage.getItem(SES_KEY) || 'null'); } catch (e) { sesion = null; }
    return sesion;
  }
  function esCliente() {
    var s = leerSesion();
    return !!(s && s.rol === 'cliente');
  }

  function coincide(c, cid) {
    cid = String(cid == null ? '' : cid);
    if (!c || !cid) return false;
    return String(c.ident) === cid || String(c.id) === cid || String(c.cliente_id) === cid;
  }
  function buscarCliente(cid) {
    var lista = (typeof db !== 'undefined' && db && db.clientes) || [];
    for (var i = 0; i < lista.length; i++) if (coincide(lista[i], cid)) return lista[i];
    return null;
  }

  /* ------------------------------------------------------------------- LOGIN */
  function setLoginBusy(b) {
    var btn = document.querySelector('#login button[onclick="doLogin()"]');
    if (!btn) return;
    if (b) {
      btn.dataset.h = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando…';
    } else {
      btn.disabled = false;
      if (btn.dataset.h) btn.innerHTML = btn.dataset.h;
    }
  }

  /* ---- Rol «cliente»: aislamiento del almacenamiento local + carga exclusiva de resp.datos[cliente_id] ---- */

  function pareceCliente(o) {
    return !!(o && typeof o === 'object' && !Array.isArray(o) && !Array.isArray(o.clientes) &&
              (o.ident || o.contData || o.nombre));
  }

  /* Extrae de la respuesta SOLO el registro del cliente indicado.
     Formas aceptadas de resp.datos[cliente_id]: { clientes:[...] }, [cliente,...] o el cliente directo.
     Compatibilidad: si no hay clave cliente_id, busca en datos.clientes[] solo el que coincida. */
  function extraerClienteNube(r, cid) {
    var d = datosDe(r);
    if (!d) return null;
    var v = (!Array.isArray(d) && d[cid] !== undefined) ? d[cid] : undefined;
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = undefined; } }
    var lista = null, porClave = false;
    if (v && typeof v === 'object') {
      porClave = true;
      if (Array.isArray(v)) lista = v;
      else if (Array.isArray(v.clientes)) lista = v.clientes;
      else if (pareceCliente(v)) return v;
    } else {
      lista = Array.isArray(d.clientes) ? d.clientes : (Array.isArray(d) ? d : null);
    }
    if (!lista) return null;
    for (var i = 0; i < lista.length; i++) if (coincide(lista[i], cid)) return lista[i];
    if (porClave && lista.length === 1 && pareceCliente(lista[0])) return lista[0];
    return null;
  }

  /* Deja en db y en localStorage únicamente al cliente de la sesión. Devuelve true si cambió algo. */
  function purgarOtrosClientes(cid) {
    var cambio = false;
    if (!Array.isArray(db.clientes)) db.clientes = [];
    var antes = db.clientes.length;
    db.clientes = db.clientes.filter(function (c) { return coincide(c, cid); });
    if (db.clientes.length !== antes) cambio = true;
    var bit0 = (db.bitacora || []).length;
    db.bitacora = (db.bitacora || []).filter(function (b) { return b && String(b.cli) === String(cid); });
    if (db.bitacora.length !== bit0) cambio = true;
    if ((db.firmaProv && db.firmaProv.length) || (db.firmaPagos && db.firmaPagos.length)) cambio = true;
    db.firmaProv = []; db.firmaPagos = [];            // datos del despacho (proveedores/pagos de firma)
    try {
      // copias completas del ERP (con todos los clientes) que quedaron en este navegador
      ['jv_autobackup', 'jv_autobackup_at', 'javtefa_erp_v5'].forEach(function (k) {
        if (localStorage.getItem(k) !== null) { localStorage.removeItem(k); cambio = true; }
      });
    } catch (e) {}
    return cambio;
  }

  /* Cliente: purga datos de otros clientes y carga EXCLUSIVAMENTE resp.datos[cliente_id] */
  function cargarSoloCliente(r) {
    var s = sesion;
    if (!s || s.rol !== 'cliente') return false;
    var cid = s.cliente_id;
    purgarOtrosClientes(cid);
    var nuevo = extraerClienteNube(r, cid);
    if (nuevo) {
      var idn = Number(nuevo.id);
      if (!idn || isNaN(idn)) idn = (db.clientes[0] && Number(db.clientes[0].id)) || 1;  // entrarCliente() usa c.id numérico
      nuevo.id = idn;
      if (!nuevo.ident) nuevo.ident = cid;
      if (!nuevo.servicios || typeof nuevo.servicios !== 'object') nuevo.servicios = { contabilidad: true };
      db.clientes = [nuevo];                          // la nube manda: reemplaza el registro local del cliente
      try { if (typeof ensure === 'function') ensure(nuevo); } catch (e) {}
      try { if (typeof ensureFirmaData === 'function' && nuevo.servicios.firma) ensureFirmaData(nuevo); } catch (e) {}
    } else if (!db.clientes.length) {
      avisar('La nube no devolvió datos para su cliente (' + cid + ')', true);
    }
    try { sv(); } catch (e) {}
    return !!nuevo;
  }

  function datosDe(r) {
    var d = (r && r.datos !== undefined) ? r.datos : (r ? r.data : null);
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return null; } }
    return (d && typeof d === 'object') ? d : null;
  }

  /* Despacho (admin, contador, cajero): si este equipo no tiene clientes guardados, carga resp.datos de Google Sheets.
     Si ya hay datos locales NO se toca nada (lo local manda). */
  function cargarDatosNubeSiVacio(r) {
    var d = datosDe(r);
    if (!d || !Array.isArray(d.clientes) || !d.clientes.length) return false;
    if (db.clientes && db.clientes.length) return false;
    var p = (typeof migrateDb === 'function') ? migrateDb(d) : d;
    db = Object.assign({}, db, p);
    if (!Array.isArray(db.bitacora)) db.bitacora = [];
    (db.clientes || []).forEach(function (c) {
      try { ensure(c); } catch (e) {}
      try { if (typeof ensureFirmaData === 'function' && c.servicios && c.servicios.firma) ensureFirmaData(c); } catch (e) {}
    });
    try { sv(); } catch (e) {}
    avisar('Datos cargados desde la nube (' + db.clientes.length + ' cliente(s))');
    return true;
  }

  function entrarAlSistema(r, local) {
    var s = sesion;
    curUser = s.usuario;
    curRole = local;
    sessionStorage.setItem('jv5_s', '1');
    sessionStorage.setItem('jv5_u', curUser);
    sessionStorage.setItem('jv5_r', curRole);
    document.getElementById('login').classList.add('hidden');
    var app = document.getElementById('app');
    app.classList.remove('hidden'); app.classList.add('flex');
    document.getElementById('hdrUser').textContent = s.nombre || curUser;
    var lp = document.getElementById('lp'); if (lp) lp.value = '';
    ld();
    try {
      if (s.rol === 'cliente') cargarSoloCliente(r);
      else cargarDatosNubeSiVacio(r);
    } catch (e) { console.warn('api-cloud: datos de la nube', e); }
    if (!db.clientes || !db.clientes.length) seed();
    else if (typeof seedFirmaProv === 'function') seedFirmaProv();
    initFirm();
    if (typeof aplicarMenusPorRol === 'function') aplicarMenusPorRol();
    try { bit('Login (nube)', curUser); } catch (e) {}
    avisar('Bienvenido ' + (s.nombre || curUser));
    if (s.rol === 'cliente') aplicarVistaCliente(true);
  }

  var doLoginOriginal = window.doLogin;

  window.doLogin = function () {
    if (loginEnVuelo) return;                       // Enter dispara dos handlers en el login
    var u = (document.getElementById('lu').value || '').trim();
    var p = document.getElementById('lp').value || '';
    var err = document.getElementById('lerr');
    if (err) err.textContent = '';
    if (!u || !p) { if (err) err.textContent = 'Ingrese usuario y contraseña'; return; }

    loginEnVuelo = true; setLoginBusy(true);
    postNube({ accion: 'login', usuario: u, clave: p }, T_LOGIN).then(function (r) {
      if (!esExito(r)) {
        if (err) err.textContent = msgResp(r) || 'Usuario o contraseña incorrectos';
        return;
      }
      var rol = rolResp(r), local = rolLocal(rol);
      if (!local) { if (err) err.textContent = 'El servidor devolvió un rol no reconocido: ' + (rol || '(vacío)'); return; }
      var cid = (r.cliente_id != null) ? r.cliente_id : (r.clienteId != null ? r.clienteId : '');
      if (rol === 'cliente' && !String(cid).trim()) {
        if (err) err.textContent = 'Su usuario no tiene un cliente asignado. Contacte al despacho.';
        return;
      }
      sesion = { usuario: u, clave: p, rol: rol, cliente_id: String(cid || ''), nombre: r.nombre || r.fullName || '' };
      guardarSesion();
      entrarAlSistema(r, local);
    }).catch(function (e) {
      if (e && e.red) {
        // Sin conexión: se conserva el acceso local de siempre (UserManager)
        sesion = null;
        try { sessionStorage.removeItem(SES_KEY); } catch (x) {}
        avisar('Sin conexión con la nube: acceso local', true);
        if (typeof doLoginOriginal === 'function') doLoginOriginal();
      } else if (err) {
        err.textContent = 'Error del servidor: ' + (e && e.message ? e.message : e);
      }
    }).then(function () { loginEnVuelo = false; setLoginBusy(false); });
  };

  /* ------------------------------------------------ rol «cliente»: solo su cliente */
  function restringirSelector() {
    var s = leerSesion(); if (!s || s.rol !== 'cliente') return;
    var pick = document.getElementById('pickCli'); if (!pick) return;
    var c = buscarCliente(s.cliente_id);
    pick.innerHTML = c
      ? '<option value="' + esc(c.id) + '">' + esc(c.nombre) + ' (' + esc(c.ident) + ')</option>'
      : '<option value="">Sin cliente asignado</option>';
    if (c) pick.value = String(c.id);
    var card = pick.closest('.rounded-xl');            // tarjeta «Seleccionar cliente para trabajar»
    if (card) card.style.display = 'none';
  }

  /* Oculta SOLO el menú «DESPACHO» (#navDespacho), el Dashboard del Despacho y el cambio de cliente.
     El menú contable (#navCliente) se fuerza visible: Tailwind .hidden pierde por especificidad. */
  function inyectarEstiloCliente() {
    var st = document.getElementById('jv-rol-cliente-css');
    if (!st) { st = document.createElement('style'); st.id = 'jv-rol-cliente-css'; document.head.appendChild(st); }
    st.textContent =
      'body.rol-cliente #navDespacho{display:none!important}' +
      'body.rol-cliente #sec-dash{display:none!important}' +
      'body.rol-cliente [onclick*="salirCliente"]{display:none!important}' +
      'body.rol-cliente #navCliente{display:flex}' +
      'body.rol-cliente .jv-cli-oculto{display:none!important}' +
      /* Blindaje: .seg-h y .seg-c son <div> hermanos alternados dentro de <nav>; los 2 primeros = Operaciones */
      'body.rol-cliente #navCliente nav>.seg-h:nth-of-type(n+3),' +
      'body.rol-cliente #navCliente nav>.seg-c:nth-of-type(n+3){display:none!important}' +
      /* Blindaje por ítem: solo las 8 opciones de Operaciones, sin importar cómo estén agrupadas */
      'body.rol-cliente #navCliente .nav-a:not([data-s="cDash"]):not([data-s="cReportes"]):not([data-s="cCal"])' +
      ':not([data-s="cFact"]):not([data-s="cComp"]):not([data-s="cCart"]):not([data-s="cArq"])' +
      ':not([data-s="cCierreCaja"]){display:none!important}';
  }

  function panelClienteAbierto() {
    var ws = document.getElementById('workspace'), nc = document.getElementById('navCliente'),
        sd = document.getElementById('sec-dash');
    return !!(ws && !ws.classList.contains('hidden') &&
              nc && !nc.classList.contains('hidden') &&
              !(sd && sd.classList.contains('on')) &&
              typeof activeCli !== 'undefined' && activeCli);
  }

  /* Respaldo de entrarCliente(): hace directamente lo mismo (menú cliente, workspace, cDash) */
  function mostrarPanelCliente(c) {
    var $ = function (id) { return document.getElementById(id); };
    try { activeCli = c; } catch (e) {}
    try { if (typeof ensure === 'function') ensure(c); } catch (e) {}
    var nd = $('navDespacho'), nc = $('navCliente'), ws = $('workspace'), t;
    if (nd) nd.classList.add('hidden');
    if (nc) { nc.classList.remove('hidden'); nc.classList.add('flex'); }
    document.querySelectorAll('main > .sec').forEach(function (x) { x.classList.remove('on'); });
    if (ws) ws.classList.remove('hidden');
    if ((t = $('wsCliName'))) t.textContent = c.nombre || '';
    if ((t = $('wsCliId'))) t.textContent = (c.ident || '') + ' · ' + (c.regimen || '');
    if ((t = $('hdrCli'))) { t.classList.remove('hidden'); t.textContent = c.nombre || ''; }
    try { if (typeof actualizarNumFact === 'function') actualizarNumFact(); } catch (e) {}
    try { navCli(null, 'cDash'); } catch (e) { console.error('api-cloud: navCli', e); }
  }

  /* Rol cliente: del menú #navCliente solo queda la sección «Operaciones» (título .seg-h + opciones .seg-c).
     Se marca con una clase (la oculta el CSS de arriba) para que aplicarMenusPorRol no pueda reponerlas. */
  function restringirMenuCliente() {
    var nav = document.querySelector('#navCliente nav'); if (!nav) return;
    var cab = nav.querySelectorAll('.seg-h'), op = null, i;
    for (i = 0; i < cab.length; i++) {
      if ((cab[i].textContent || '').toLowerCase().indexOf('operaciones') >= 0) { op = cab[i]; break; }
    }
    if (!op && cab.length) op = cab[0];
    for (i = 0; i < cab.length; i++) {
      var h = cab[i], seg = h.nextElementSibling;
      if (seg && !seg.classList.contains('seg-c')) seg = null;
      var oculto = (h !== op);
      h.classList.toggle('jv-cli-oculto', oculto);
      if (seg) seg.classList.toggle('jv-cli-oculto', oculto);
      if (!oculto) { h.classList.remove('col'); if (seg) seg.classList.remove('col'); }  // siempre desplegada
    }
  }

  /* Clic directo sobre «Resumen Cliente» (ejecuta su onclick: navCli(event,'cDash')) si no es la sección activa */
  function activarResumenCliente() {
    var on = document.querySelector('#navCliente .nav-a.on');
    if (on && on.getAttribute('data-s') === 'cDash') return;
    var a = document.querySelector('#navCliente .nav-a[data-s="cDash"]');
    try { if (a) a.click(); else navCli(null, 'cDash'); }
    catch (e) { console.error('api-cloud: activar Resumen Cliente', e); }
  }

  /* Secciones del cliente permitidas (las 8 opciones de Operaciones) */
  var PERMITIDAS = ['cDash', 'cReportes', 'cCal', 'cFact', 'cComp', 'cCart', 'cArq', 'cCierreCaja'];
  var inicioClienteHasta = 0;

  function ocultarImp(el) {
    if (el.style.getPropertyValue('display') !== 'none' || el.style.getPropertyPriority('display') !== 'important') {
      el.style.setProperty('display', 'none', 'important');
    }
  }

  /* Oculta (inline + !important) todo lo del menú #navCliente que no sea Operaciones */
  function forzarMenuCliente() {
    var nav = document.querySelector('#navCliente nav'); if (!nav) return;
    restringirMenuCliente();
    var cab = nav.querySelectorAll('.seg-h'), op = null, i;
    for (i = 0; i < cab.length; i++) {
      if ((cab[i].textContent || '').toLowerCase().indexOf('operaciones') >= 0) { op = cab[i]; break; }
    }
    if (!op && cab.length) op = cab[0];
    var opSeg = op && op.nextElementSibling && op.nextElementSibling.classList.contains('seg-c') ? op.nextElementSibling : null;
    // 1) hijos directos de <nav>: solo el título y las opciones de Operaciones
    Array.prototype.forEach.call(nav.children, function (k) { if (k !== op && k !== opSeg) ocultarImp(k); });
    // 2) cualquier elemento con data-s fuera de las 8 permitidas, esté donde esté
    nav.querySelectorAll('[data-s]').forEach(function (el) {
      if (PERMITIDAS.indexOf(el.getAttribute('data-s')) < 0) ocultarImp(el);
    });
    // 3) dentro de Operaciones: nada que no sea una opción permitida (p. ej. ítems inyectados por parches)
    if (opSeg) Array.prototype.forEach.call(opSeg.children, function (el) {
      if (PERMITIDAS.indexOf(el.getAttribute('data-s') || '') < 0) ocultarImp(el);
    });
  }

  /* Botón rojo «Reset transacciones» (lo genera un parche en #workspace): se oculta por texto/onclick */
  function ocultarResetTransacciones() {
    var ws = document.getElementById('workspace'); if (!ws) return;
    var re = /reset\s*(de\s*)?transac|resetTransac|resetearTransac/i;
    ws.querySelectorAll('button, a, [onclick]').forEach(function (el) {
      var t = el.textContent || '';
      if ((t.length < 80 && re.test(t)) || re.test(el.getAttribute('onclick') || '') || re.test(el.title || '')) ocultarImp(el);
    });
  }

  /* Mantiene activo «Resumen Cliente»: si la sección activa no es de Operaciones, vuelve a cDash */
  function mantenerResumen() {
    var on = document.querySelector('#navCliente .nav-a.on');
    if (on && PERMITIDAS.indexOf(on.getAttribute('data-s')) < 0) activarResumenCliente();
    else if (!on && Date.now() < inicioClienteHasta) activarResumenCliente();
  }

  var guardias = null, tReap = 0;
  function reaplicarCliente() {
    tReap = 0;
    if (!esCliente()) return;
    try {
      document.body.classList.add('rol-cliente');
      if (!document.getElementById('jv-rol-cliente-css')) inyectarEstiloCliente();
      mantenerResumen();            // primero: navCli renderiza el contenido
      forzarMenuCliente();
      ocultarResetTransacciones();  // después: incluye lo recién renderizado
    } catch (e) { console.error('api-cloud: guardia cliente', e); }
    (guardias || []).forEach(function (o) { try { o.takeRecords(); } catch (e) {} });  // descarta los cambios propios
  }
  function programarReaplicar() { if (!tReap) tReap = setTimeout(reaplicarCliente, 40); }

  /* MutationObserver continuo + intervalo corto al entrar: si un parche muestra de nuevo algo, se vuelve a ocultar */
  function iniciarGuardiasCliente() {
    if (!esCliente()) return;
    if (!guardias) {
      guardias = [];
      if (typeof MutationObserver !== 'undefined') {
        [
          ['#navCliente nav', { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] }],
          ['#navCliente', { attributes: true, attributeFilter: ['style', 'class'] }],
          ['#workspace', { childList: true, subtree: true }],
          ['body', { attributes: true, attributeFilter: ['class'] }]
        ].forEach(function (c) {
          var el = document.querySelector(c[0]); if (!el) return;
          var o = new MutationObserver(programarReaplicar); o.observe(el, c[1]); guardias.push(o);
        });
      }
      var n = 0;
      var iv = setInterval(function () { reaplicarCliente(); if (++n >= 30) clearInterval(iv); }, 200);  // ~6 s
    }
    reaplicarCliente();
  }

  var navCliOriginal = window.navCli;
  if (typeof navCliOriginal === 'function') {
    window.navCli = function (e, s) {
      var args = Array.prototype.slice.call(arguments);
      // el cliente solo puede navegar a Operaciones; cualquier otro destino (automático o no) va a Resumen Cliente
      if (esCliente() && PERMITIDAS.indexOf(s) < 0) {
        console.warn('api-cloud: navCli bloqueado hacia «' + s + '» (fuera de Operaciones)');
        args[1] = 'cDash';
      }
      return navCliOriginal.apply(this, args);
    };
  }

  function aplicarVistaCliente(entrar) {
    var s = leerSesion(); if (!s || s.rol !== 'cliente') return false;
    // Idempotente: también cubre la recarga de página (ld() vuelve a leer el localStorage)
    if (purgarOtrosClientes(s.cliente_id)) { try { sv(); } catch (e) {} }
    inyectarEstiloCliente();
    document.body.classList.add('rol-cliente');
    restringirMenuCliente();
    iniciarGuardiasCliente();
    restringirSelector();
    document.querySelectorAll('[onclick*="salirCliente"]').forEach(function (b) { b.style.display = 'none'; });
    var badge = document.querySelector('.hdr-badge'); if (badge) badge.textContent = 'Cliente';
    var c = buscarCliente(s.cliente_id);
    if (!c) { avisar('No se encontró su cliente (' + s.cliente_id + ') en este equipo', true); return false; }
    if (entrar) {
      inicioClienteHasta = Date.now() + 6000;   // ventana inicial de vigilancia reforzada
      var yaDentro = (typeof activeCli !== 'undefined') && activeCli && coincide(activeCli, s.cliente_id);
      if (!yaDentro) {
        var pick = document.getElementById('pickCli'); if (pick) pick.value = String(c.id);
        try { entrarCliente(); } catch (e) { console.error('api-cloud: entrarCliente falló, se usa el respaldo', e); }
      }
      if (!panelClienteAbierto()) mostrarPanelCliente(c);
      // por defecto se abre «Resumen Cliente» con un clic directo en su ítem
      activarResumenCliente();
      // si código posterior repone el Dashboard o salta a otra sección (p. ej. Gestión de Producto), se reafirma
      [300, 1200, 2500].forEach(function (ms) {
        setTimeout(function () {
          if (!esCliente()) return;
          var cc = buscarCliente(leerSesion().cliente_id);
          if (cc && !panelClienteAbierto()) mostrarPanelCliente(cc);
          if (Date.now() < inicioClienteHasta) activarResumenCliente();
        }, ms);
      });
    }
    return true;
  }

  /* aplicarMenusPorRol no conoce el rol CLIENT (rotula «Cajero»): se corrige después de cada llamada */
  var aplicarMenusOriginal = window.aplicarMenusPorRol;
  if (typeof aplicarMenusOriginal === 'function') {
    window.aplicarMenusPorRol = function () {
      var out = aplicarMenusOriginal.apply(this, arguments);
      if (esCliente()) {
        document.querySelectorAll('#navCliente .nav-a, #navCliente .seg-h, #navCliente .seg-c')
          .forEach(function (el) { el.style.display = ''; });
        var b = document.querySelector('.hdr-badge'); if (b) b.textContent = 'Cliente';
        document.body.classList.add('rol-cliente');
        restringirMenuCliente();
      }
      return out;
    };
  }

  /* initFirm repuebla #pickCli con todos los clientes: se vuelve a restringir cada vez */
  var initFirmOriginal = window.initFirm;
  if (typeof initFirmOriginal === 'function') {
    window.initFirm = function () {
      var out = initFirmOriginal.apply(this, arguments);
      if (esCliente()) restringirSelector();
      return out;
    };
  }

  /* El cliente no puede volver al despacho ni abrir secciones del despacho */
  var salirOriginal = window.salirCliente;
  if (typeof salirOriginal === 'function') {
    window.salirCliente = function () {
      if (esCliente()) { avisar('Su usuario solo tiene acceso a su cliente', true); return; }
      return salirOriginal.apply(this, arguments);
    };
  }
  var navFirmOriginal = window.navFirm;
  if (typeof navFirmOriginal === 'function') {
    window.navFirm = function (e) {
      if (esCliente()) { if (e && e.preventDefault) e.preventDefault(); return; }
      return navFirmOriginal.apply(this, arguments);
    };
  }

  /* Recarga de página con sesión de cliente abierta: _erpBootSesion restaura la app, aquí se re-aplica la vista */
  function restaurarVistaCliente() {
    var intentos = 0;
    var iv = setInterval(function () {
      intentos++;
      var app = document.getElementById('app');
      var listo = app && !app.classList.contains('hidden') && typeof db !== 'undefined' && db && db.clientes && db.clientes.length;
      if (listo) { clearInterval(iv); aplicarVistaCliente(true); }
      else if (intentos > 40) clearInterval(iv);
    }, 250);
  }
  if (sessionStorage.getItem('jv5_s') === '1' && esCliente()) restaurarVistaCliente();

  /* ------------------------------------------------------------------- GUARDAR */
  function clienteIdActual(s) {
    if (s.rol === 'cliente') return s.cliente_id;
    if (typeof activeCli !== 'undefined' && activeCli) return String(activeCli.ident || activeCli.id || '');
    return '';
  }

  /* cliente -> solo su registro; despacho -> todo el ERP */
  function construirDatos(s) {
    if (s.rol === 'cliente') {
      var c = buscarCliente(s.cliente_id);
      return c ? { clientes: [c], savedAt: db.savedAt || new Date().toISOString() } : null;
    }
    return db;
  }

  function setGuardarBusy(b) {
    var btn = document.getElementById('btnGlobalSave');
    if (!btn) return;
    btn.disabled = !!b;
    btn.style.opacity = b ? '.6' : '';
  }

  function enviarNube() {
    var s = leerSesion();
    if (!s) {
      if (!avisoLocalMostrado) {
        avisoLocalMostrado = true;
        avisar('Sesión local (sin nube): los datos quedan solo en este equipo', true);
      }
      return;
    }
    if (guardarEnVuelo) return;
    var datos = construirDatos(s);
    if (datos == null) { avisar('No se envió a la nube: no se encontró su cliente en este equipo', true); return; }

    guardarEnVuelo = true; setGuardarBusy(true);
    postNube({
      accion: 'guardar',
      usuario: s.usuario,
      clave: s.clave,
      cliente_id: clienteIdActual(s),
      datos: datos
    }, T_GUARDAR).then(function (r) {
      if (esExito(r)) avisar('Datos guardados en la nube (' + new Date().toLocaleTimeString('es-EC') + ')');
      else avisar('La nube rechazó el guardado: ' + (msgResp(r) || 'sin detalle'), true);
    }).catch(function (e) {
      avisar(e && e.red
        ? 'Sin conexión: guardado solo en este equipo'
        : 'Error al guardar en la nube: ' + (e && e.message ? e.message : e), true);
    }).then(function () { guardarEnVuelo = false; setGuardarBusy(false); });
  }

  var guardarOriginal = window.guardarTodoERP;
  window.guardarTodoERP = function () {
    var out;
    if (typeof guardarOriginal === 'function') out = guardarOriginal.apply(this, arguments);  // guardado local de siempre
    enviarNube();
    return out;
  };

  /* utilidad de diagnóstico desde la consola: JAVTEFA_CLOUD.guardar() */
  window.JAVTEFA_CLOUD = { url: API_URL, sesion: leerSesion, guardar: enviarNube };
})();
