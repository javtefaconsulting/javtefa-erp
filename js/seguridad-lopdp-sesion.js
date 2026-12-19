/* seguridad-lopdp-sesion.js — Aviso LOPDP, bloqueo por intentos fallidos y cierre por inactividad.
 * Control del lado del navegador: disuasivo, no reemplaza la autenticación en servidor. */
(function () {
  'use strict';
  if (window.JAVTEFASeguridad) return;

  var VERSION = '1.0', MAX_FALLOS = 5, BLOQUEO = 5 * 60000;
  var INACTIVIDAD = 15 * 60000, AVISO = 60000;
  var K_ACEPTA = 'jv_lopdp_consentimiento', K_BLOQ = 'jv_lopdp_intentos';

  function $(id) { return document.getElementById(id); }
  function leer(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function el(tag, css, texto) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (texto) n.textContent = texto;
    return n;
  }
  function boton(texto, primario, fn) {
    var b = el('button', 'padding:10px 16px;border-radius:8px;font-weight:700;cursor:pointer;border:1px solid #0c1e33;' +
      (primario ? 'background:#0c1e33;color:#fff' : 'background:#fff;color:#0c1e33'), texto);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function enApp() { var a = $('app'); return !!a && !a.classList.contains('hidden'); }
  function usuario() {
    var u = '';
    try { u = sessionStorage.getItem('jv5_u') || ''; } catch (e) {}
    return String(u || ($('lu') && $('lu').value) || 'sin-usuario').trim().toLowerCase();
  }

  /* ---------- Cierre seguro ---------- */
  var cerrando = false;
  function cerrarSesion() {
    if (cerrando) return;
    cerrando = true;
    // Tapa la pantalla de inmediato y limpia campos de contraseña
    var tapa = el('div', 'position:fixed;inset:0;z-index:2147483647;background:#0c1e33;color:#fff;display:flex;align-items:center;justify-content:center', 'Cerrando sesión de forma segura…');
    document.body.appendChild(tapa);
    document.querySelectorAll('input[type=password]').forEach(function (i) { i.value = ''; });
    var listo = false;
    function salir() {
      if (listo) return;
      listo = true;
      try { sessionStorage.clear(); } catch (e) {}
      location.reload(); // descarta de memoria variables, formularios y claves en uso
    }
    setTimeout(salir, 3000);
    try {
      Promise.resolve(window.ERPStorage && window.ERPStorage.flush()).then(salir, salir);
    } catch (e) { salir(); }
  }

  /* ---------- Ventanas modales ---------- */
  function modal(exigeAceptar) {
    if ($('jvPriv')) return;
    var previo = document.activeElement;
    var d = el('dialog', 'max-width:540px;width:92%;border:0;border-radius:14px;padding:24px;color:#1e293b;background:#fff;max-height:85vh;overflow:auto;line-height:1.55;font-size:14px');
    d.id = 'jvPriv';
    d.appendChild(el('h2', 'font-size:18px;font-weight:800;margin:0 0 10px', 'Política de Privacidad y Almacenamiento Local (LOPDP)'));
    [
      'Este ERP trata datos personales, contables y tributarios conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador (Res. SPDP-SPD-2025-0006-R).',
      'Finalidad: gestión contable, tributaria, de ventas, inventario y control de acceso.',
      'Los datos se guardan en este navegador (IndexedDB) y se cifran en reposo con AES-GCM 256. Algunos datos pequeños no sensibles pueden quedar además en localStorage sin cifrar.',
      'No se envían a servidores externos no autorizados. Las funciones de nube o conexión con el SRI solo deben usarse con autorización del responsable del tratamiento.',
      'Derechos: acceso, rectificación, actualización, eliminación, oposición y portabilidad. Solicítelos al responsable del tratamiento (JAVTEFA Consulting o la empresa titular de los datos).',
      'Versión ' + VERSION + '.'
    ].forEach(function (t) { d.appendChild(el('p', 'margin:0 0 9px', t)); });
    var fila = el('div', 'display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px');
    function cerrar() { d.close(); d.remove(); if (previo && previo.focus) previo.focus(); }
    if (exigeAceptar) {
      fila.appendChild(boton('No acepto, salir', false, cerrarSesion));
      fila.appendChild(boton('Acepto', true, function () {
        var r = leer(K_ACEPTA), f = new Date();
        r[usuario()] = { fecha: f.toLocaleDateString('es-EC'), hora: f.toLocaleTimeString('es-EC'), iso: f.toISOString(), version: VERSION };
        guardar(K_ACEPTA, r);
        cerrar();
      }));
    } else fila.appendChild(boton('Cerrar', true, cerrar));
    d.appendChild(fila);
    d.addEventListener('cancel', function (e) { e.preventDefault(); if (!exigeAceptar) cerrar(); });
    document.body.appendChild(d);
    d.showModal();
  }
  function revisarConsentimiento() {
    var a = leer(K_ACEPTA)[usuario()];
    if (!a || a.version !== VERSION) modal(true);
  }

  /* ---------- Fuerza bruta ---------- */
  var reloj = null, vigilando = null;
  function restante() { return Math.max(0, (leer(K_BLOQ).hasta || 0) - Date.now()); }
  function botonLogin() { return document.querySelector('#login button[onclick*="doLogin"]'); }
  function pintarBloqueo() {
    var r = restante(), b = botonLogin(), m = $('jvBloq');
    if (b) { b.disabled = r > 0; b.style.opacity = r > 0 ? '.5' : ''; b.style.cursor = r > 0 ? 'not-allowed' : ''; }
    if (m) {
      var s = Math.ceil(r / 1000);
      m.textContent = r > 0 ? 'Demasiados intentos fallidos. Intente de nuevo en ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) : '';
    }
    if (r > 0 && !reloj) reloj = setInterval(pintarBloqueo, 1000);
    if (!r && reloj) { clearInterval(reloj); reloj = null; guardar(K_BLOQ, { fallos: 0 }); }
  }
  function vigilarIntento() {
    if (vigilando) return;
    var err = $('lerr'), n = 0;
    if (err) err.textContent = '';
    vigilando = setInterval(function () {
      var ok = enApp(), mal = !ok && err && err.textContent.trim();
      if (!ok && !mal && ++n < 100) return; // hasta 10 s para validaciones asíncronas
      clearInterval(vigilando);
      vigilando = null;
      if (ok) guardar(K_BLOQ, { fallos: 0 });
      else if (mal) {
        var f = (leer(K_BLOQ).fallos || 0) + 1;
        guardar(K_BLOQ, f >= MAX_FALLOS ? { fallos: f, hasta: Date.now() + BLOQUEO } : { fallos: f });
        pintarBloqueo();
      }
    }, 100);
  }
  function interceptar(e) {
    var t = e.target, b = botonLogin();
    var intento = e.type === 'click' ? b && b.contains(t) : e.key === 'Enter' && t && (t.id === 'lp' || t === b);
    if (!intento) return;
    if (restante() > 0 || vigilando) { e.preventDefault(); e.stopImmediatePropagation(); pintarBloqueo(); return; }
    if ($('lu') && $('lu').value && $('lp') && $('lp').value) vigilarIntento();
  }

  /* ---------- Inactividad (sincronizada entre pestañas) ---------- */
  var ultima = Date.now(), aviso = null, canal = null, enviado = 0;
  try {
    canal = new BroadcastChannel('jv_sesion');
    canal.onmessage = function () { ultima = Date.now(); quitarAviso(); };
  } catch (e) {}
  function difundir() {
    if (canal && Date.now() - enviado > 5000) { enviado = Date.now(); canal.postMessage(1); }
  }
  function quitarAviso() { if (aviso) { aviso.remove(); aviso = null; } }
  function actividad() {
    if (aviso || !enApp()) return; // con el aviso visible se exige pulsar el botón
    if (Date.now() - ultima >= INACTIVIDAD) return cerrarSesion();
    ultima = Date.now();
    difundir();
  }
  function mostrarAviso() {
    aviso = el('div', 'position:fixed;right:16px;bottom:16px;z-index:2147483646;max-width:340px;background:#fff;color:#1e293b;border:2px solid #c9a227;border-radius:12px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.3)');
    aviso.setAttribute('role', 'alertdialog');
    aviso.appendChild(el('p', 'margin:0 0 10px;font-weight:600'));
    aviso.appendChild(boton('Continuar trabajando', true, function () {
      ultima = Date.now(); enviado = 0; difundir(); quitarAviso();
    }));
    // Si hay un <dialog> abierto, el aviso va dentro para que sea pulsable
    (document.querySelector('dialog[open]') || document.body).appendChild(aviso);
  }

  var dentro = false;
  function tic() {
    if (cerrando) return;
    if (!enApp()) { dentro = false; quitarAviso(); return; }
    if (!dentro) { dentro = true; ultima = Date.now(); revisarConsentimiento(); }
    var queda = INACTIVIDAD - (Date.now() - ultima);
    if (queda <= 0) return cerrarSesion();
    if (queda <= AVISO) {
      if (!aviso) mostrarAviso();
      aviso.firstChild.textContent = 'Su sesión se cerrará por seguridad LOPDP en ' + Math.ceil(queda / 1000) + 's';
    } else quitarAviso();
  }

  function iniciar() {
    var tarjeta = document.querySelector('#login .login-card');
    if (tarjeta) {
      var m = el('div', 'color:#b91c1c;font-size:13px;font-weight:600;margin-top:8px');
      m.id = 'jvBloq';
      m.setAttribute('role', 'status');
      tarjeta.appendChild(m);
      var link = el('button', 'margin-top:14px;background:none;border:0;color:#64748b;font-size:12px;text-decoration:underline;cursor:pointer', 'Política de Privacidad y Almacenamiento Local (LOPDP)');
      link.type = 'button';
      link.onclick = function () { modal(false); };
      tarjeta.appendChild(link);
    }
    window.addEventListener('click', interceptar, true);
    window.addEventListener('keydown', interceptar, true);
    ['click', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach(function (t) {
      document.addEventListener(t, actividad, { capture: true, passive: true });
    });
    pintarBloqueo();
    setInterval(tic, 1000);
  }

  window.JAVTEFASeguridad = {
    version: VERSION,
    aceptaciones: function () { return leer(K_ACEPTA); },
    verPolitica: function () { modal(false); },
    cerrarSesion: cerrarSesion
  };

  // Espera a que el almacenamiento cifrado cargue antes de leer bloqueos y aceptaciones
  function arrancar() {
    var r = window.ERPStorage && window.ERPStorage.ready;
    Promise.resolve(r).then(iniciar, iniciar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
})();
