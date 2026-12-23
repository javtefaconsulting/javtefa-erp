/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* js/parches/vigia-normativo.js
 * Agente 1 (Vigía Normativo) + Agente 9 (Gatekeeper):
 *  - Lee novedades_normativas de parametros_sri.json (con aviso de respaldo si no carga).
 *  - Banner en el Dashboard con las pendientes y botón "🔔 Vigía" en la barra superior para consultarlas todas.
 *  - "Aprobar" registra la revisión en bitácora (no modifica parámetros).
 */
(function () {
  'use strict';

  var STORAGE_APROBADAS = 'jv_normas_aprobadas_v1';
  var DATA = { ultima_revision_vigia: '', alertas: [] };
  var bannerMostrado = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function leerAprobadas() {
    try { return JSON.parse(localStorage.getItem(STORAGE_APROBADAS) || '{}') || {}; } catch (e) { return {}; }
  }
  function guardarAprobada(id) {
    try { var m = leerAprobadas(); m[id] = new Date().toISOString(); localStorage.setItem(STORAGE_APROBADAS, JSON.stringify(m)); } catch (e) {}
  }
  function esMatrizAdmin() {
    var r = (typeof curRole !== 'undefined' ? curRole : sessionStorage.getItem('jv5_r')) || '';
    return r === 'ADMIN' || r === 'ACCOUNTANT';
  }
  function appVisible() {
    var app = document.getElementById('app');
    return !!(app && !app.classList.contains('hidden'));
  }
  function pendientes() {
    var ap = leerAprobadas();
    return DATA.alertas.filter(function (a) { return a.estado === 'PENDIENTE_APROBACION' && !ap[a.id]; });
  }

  function itemHTML(al) {
    var ok = leerAprobadas()[al.id];
    return '<div style="background:rgba(255,255,255,0.06);padding:10px 12px;border-radius:8px;margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
      '<div style="flex:1;min-width:220px;">' +
        '<span style="background:#f59e0b;color:#0f172a;font-weight:700;font-size:11px;padding:2px 7px;border-radius:4px;margin-right:6px;">' + esc(al.entidad) + '</span>' +
        '<strong style="font-size:13px;color:#fde68a;">' + esc(al.titulo) + '</strong>' +
        '<div style="font-size:12px;color:#cbd5e1;margin-top:3px;">' + esc(al.detalle) + ' <em>(Vigencia: ' + esc(al.vigencia) + ' · Módulo: ' + esc(al.impacto_modulo) + ')</em></div>' +
      '</div>' +
      (ok ? '<span style="font-size:12px;color:#6ee7b7;">✓ Aprobada ' + esc(ok.slice(0, 10)) + '</span>'
          : '<button type="button" data-aprobar-id="' + esc(al.id) + '" style="background:#10b981;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-weight:600;font-size:12px;cursor:pointer;">✓ Aprobar actualización</button>') +
    '</div>';
  }

  function caja(id, titulo, lista) {
    var el = document.createElement('div');
    el.id = id;
    el.style.cssText = 'background:linear-gradient(90deg,#1e293b,#0f172a);border:1px solid #f59e0b;border-left:5px solid #f59e0b;color:#f8fafc;padding:14px 18px;border-radius:10px;margin-bottom:16px;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-family:inherit;';
    el.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div style="font-size:13px;font-weight:700;color:#fbbf24;">' + esc(titulo) + '</div>' +
        '<div style="font-size:11px;color:#94a3b8;white-space:nowrap;">Revisión: ' + esc(DATA.ultima_revision_vigia || 's/f') +
          ' <button type="button" data-cerrar style="background:none;border:0;color:#f8fafc;font-size:18px;cursor:pointer;margin-left:8px;" aria-label="Cerrar">×</button></div>' +
      '</div>' +
      (lista.length ? lista.map(itemHTML).join('') : '<div style="font-size:12px;margin-top:8px;">No se pudieron cargar las novedades de parametros_sri.json.</div>');
    return el;
  }

  function aprobar(id) {
    var al = DATA.alertas.filter(function (a) { return a.id === id; })[0];
    if (!al) return;
    guardarAprobada(id);
    try {
      if (typeof bit === 'function') bit('Aprobación normativa Admin [' + id + ']: ' + al.titulo, typeof curUser !== 'undefined' ? curUser : 'admin');
      if (typeof toast === 'function') toast('Normativa ' + id + ' aprobada y registrada en bitácora');
    } catch (e) {}
  }

  function enlazar(el, repintar) {
    el.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-cerrar')) { el.remove(); return; }
      var id = t.getAttribute('data-aprobar-id');
      if (id) { aprobar(id); el.remove(); actualizarBoton(); repintar(); }
    });
  }

  function renderizarBanner() {
    var viejo = document.getElementById('jvBannerVigiaNormativo');
    if (viejo) viejo.remove();
    var lista = pendientes();
    var cont = document.querySelector('#sec-dash') || document.querySelector('main');
    if (!lista.length || !cont) return;
    var b = caja('jvBannerVigiaNormativo', '🛡️ AGENTE VIGÍA NORMATIVO: ' + lista.length + ' actualización(es) para su aprobación', lista);
    cont.insertBefore(b, cont.firstChild);
    enlazar(b, renderizarBanner);
  }

  function abrirPanel() {
    var viejo = document.getElementById('jvPanelVigia');
    if (viejo) viejo.remove();
    var p = caja('jvPanelVigia', '🔔 Actualizaciones normativas', DATA.alertas);
    p.style.cssText += 'position:fixed;top:64px;right:12px;width:min(640px,calc(100vw - 24px));max-height:75vh;overflow:auto;z-index:9999;';
    document.body.appendChild(p);
    enlazar(p, function () { abrirPanel(); renderizarBanner(); });
  }

  function actualizarBoton() {
    var btn = document.getElementById('jvBtnVigia');
    if (!btn) return;
    var n = pendientes().length;
    btn.textContent = '🔔 Vigía' + (n ? ' (' + n + ')' : '');
  }

  /* El rol puede cambiar al cerrar/iniciar sesión: se revisa periódicamente */
  function vigilar() {
    var btn = document.getElementById('jvBtnVigia');
    var permitido = appVisible() && esMatrizAdmin();
    if (!permitido) {
      if (btn) btn.remove();
      var p = document.getElementById('jvPanelVigia');
      if (p) p.remove();
      bannerMostrado = false;
      return;
    }
    if (!btn) {
      var header = document.querySelector('#app header');
      if (!header) return;
      var destino = header.lastElementChild || header;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'jvBtnVigia';
      btn.title = 'Novedades normativas';
      btn.style.cssText = 'background:transparent;color:#fde68a;border:1px solid rgba(201,162,39,.45);border-radius:8px;padding:5px 10px;font-size:12px;cursor:pointer;white-space:nowrap;';
      btn.addEventListener('click', function () {
        var p = document.getElementById('jvPanelVigia');
        if (p) p.remove(); else abrirPanel();
      });
      destino.insertBefore(btn, destino.firstChild);
      actualizarBoton();
    }
    if (!bannerMostrado) { bannerMostrado = true; renderizarBanner(); }
  }

  function iniciar() {
    window.JAVTEFA_ALERTAS = DATA;
    vigilar();
    setInterval(vigilar, 1500);
  }

  if (typeof fetch !== 'function') { iniciar(); return; }
  fetch('parametros_sri.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (p) {
      var n = p && p.novedades_normativas;
      if (n && Array.isArray(n.alertas)) DATA = n;
      iniciar();
    })
    .catch(iniciar);
})();
