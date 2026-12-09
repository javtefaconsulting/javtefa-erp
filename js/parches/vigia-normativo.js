/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* js/parches/vigia-normativo.js
 * Agente 1 (Vigía Normativo) + Agente 9 (Gatekeeper):
 *  - Lee alertas_normativas.json (en web) y respaldo local integrado (en PC).
 *  - Muestra alerta visual automática con novedades de SRI, SuperCías, SPDP, MDT e IESS.
 *  - Permite aprobar actualizaciones normativas con un clic dejando registro en bitácora.
 */
(function () {
  'use strict';

  var STORAGE_APROBADAS = 'jv_normas_aprobadas_v1';

  var ALERTAS_RESPALDO_LOCAL = {
    ultima_revision_vigia: '2026-12-09',
    alertas: [
      {
        id: 'SRI-2026-027',
        entidad: 'SRI Ecuador',
        titulo: 'RUC del Proveedor Tecnológico en Facturación Electrónica',
        detalle: 'Resolución NAC-DGERCGC26-00000027: Obligatorio incluir el RUC del proveedor tecnológico en la información adicional de comprobantes electrónicos desde el 01/01/2027.',
        vigencia: '2027-01-01',
        impacto_modulo: 'Facturación Electrónica / XML',
        estado: 'PENDIENTE_APROBACION'
      },
      {
        id: 'MDT-SBU-2027',
        entidad: 'Ministerio del Trabajo / IESS',
        titulo: 'Actualización SBU 2027 a $500,00 USD',
        detalle: 'Decreto Ejecutivo 538: Parámetro listo en parametros_sri.json para aplicar automáticamente en roles de pago, décimos y aportes IESS desde enero 2027.',
        vigencia: '2027-01-01',
        impacto_modulo: 'Talento Humano / Nómina / IESS',
        estado: 'PENDIENTE_APROBACION'
      }
    ]
  };

  function leerAprobadasLocal() {
    try {
      var raw = localStorage.getItem(STORAGE_APROBADAS);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function guardarAprobadaLocal(id) {
    try {
      var map = leerAprobadasLocal();
      map[id] = new Date().toISOString();
      localStorage.setItem(STORAGE_APROBADAS, JSON.stringify(map));
    } catch (e) {}
  }

  function esMatrizAdmin() {
    var r = (typeof curRole !== 'undefined' ? curRole : sessionStorage.getItem('jv5_r')) || '';
    return r === 'ADMIN' || r === 'ACCOUNTANT';
  }

  function renderizarBannerVigia(data) {
    if (!esMatrizAdmin()) return;
    if (!data || !Array.isArray(data.alertas)) return;

    var aprobadasLocal = leerAprobadasLocal();
    var pendientes = data.alertas.filter(function (a) {
      return a.estado === 'PENDIENTE_APROBACION' && !aprobadasLocal[a.id];
    });

    var viejo = document.getElementById('jvBannerVigiaNormativo');
    if (viejo) viejo.remove();

    if (!pendientes.length) return;

    var contenedor = document.querySelector('#sec-dash') || document.querySelector('main');
    if (!contenedor) return;

    var banner = document.createElement('div');
    banner.id = 'jvBannerVigiaNormativo';
    banner.style.cssText = 'background:linear-gradient(90deg,#1e293b,#0f172a);border:1px solid #f59e0b;border-left:5px solid #f59e0b;color:#f8fafc;padding:14px 18px;border-radius:10px;margin-bottom:16px;box-shadow:0 4px 12px rgba(0,0,0,0.15);font-family:inherit;';

    var htmlItems = pendientes.map(function (al) {
      return '<div id="jv-alerta-' + al.id + '" style="background:rgba(255,255,255,0.06);padding:10px 12px;border-radius:8px;margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
        '<div style="flex:1;min-width:240px;">' +
          '<span style="background:#f59e0b;color:#0f172a;font-weight:700;font-size:11px;padding:2px 7px;border-radius:4px;margin-right:6px;">' + al.entidad + '</span>' +
          '<strong style="font-size:13px;color:#fde68a;">' + al.titulo + '</strong>' +
          '<div style="font-size:12px;color:#cbd5e1;margin-top:3px;">' + al.detalle + ' <em>(Vigencia: ' + al.vigencia + ' · Módulo: ' + al.impacto_modulo + ')</em></div>' +
        '</div>' +
        '<button type="button" data-aprobar-id="' + al.id + '" data-aprobar-titulo="' + al.titulo.replace(/"/g, '&quot;') + '" ' +
          'style="background:#10b981;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-weight:600;font-size:12px;cursor:pointer;white-space:nowrap;">' +
          '✓ Aprobar actualización' +
        '</button>' +
      '</div>';
    }).join('');

    banner.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="font-size:13px;font-weight:700;color:#fbbf24;">' +
          '🛡️ AGENTE VIGÍA NORMATIVO: ' + pendientes.length + ' actualización(es) regulatoria(s) detectada(s) para su aprobación' +
        '</div>' +
        '<span style="font-size:11px;color:#94a3b8;">Revisión: ' + (data.ultima_revision_vigia || 'Hoy') + '</span>' +
      '</div>' +
      htmlItems;

    contenedor.insertBefore(banner, contenedor.firstChild);

    banner.querySelectorAll('button[data-aprobar-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-aprobar-id');
        var tit = btn.getAttribute('data-aprobar-titulo');
        guardarAprobadaLocal(id);
        try {
          if (typeof bit === 'function') {
            bit('Aprobación normativa Admin [' + id + ']: ' + tit, typeof curUser !== 'undefined' ? curUser : 'admin');
          }
          if (typeof toast === 'function') {
            toast('Normativa ' + id + ' aprobada y registrada en bitácora');
          }
        } catch (e) {}
        var fila = document.getElementById('jv-alerta-' + id);
        if (fila) fila.remove();
        if (!banner.querySelectorAll('button[data-aprobar-id]').length) {
          banner.remove();
        }
      });
    });
  }

  function iniciarBannerConDatos(data) {
    window.JAVTEFA_ALERTAS = data;
    var intentos = 0;
    var iv = setInterval(function () {
      intentos++;
      var app = document.getElementById('app');
      if (app && !app.classList.contains('hidden')) {
        clearInterval(iv);
        renderizarBannerVigia(data);
      } else if (intentos > 40) {
        clearInterval(iv);
      }
    }, 400);
  }

  function consultarVigia() {
    if (typeof fetch !== 'function') {
      iniciarBannerConDatos(ALERTAS_RESPALDO_LOCAL);
      return;
    }
    fetch('alertas_normativas.json?v=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : ALERTAS_RESPALDO_LOCAL; })
      .then(function (data) { iniciarBannerConDatos(data || ALERTAS_RESPALDO_LOCAL); })
      .catch(function () { iniciarBannerConDatos(ALERTAS_RESPALDO_LOCAL); });
  }

  consultarVigia();
})();
