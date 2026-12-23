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

  /* ===== JV-ESCANER-NORMATIVA: escáner de la carpeta local "normativa" ===== */
  var STORAGE_REVISADAS = 'jv_normas_revisadas';
  var ESCANER = { nuevos: [], mensaje: '', ocupado: false, handle: null };

  function abrirBD() {
    return new Promise(function (ok, mal) {
      var req = indexedDB.open('jv_vigia_db', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('handles'); };
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { mal(req.error); };
    });
  }
  function operarBD(modo, accion) {
    return abrirBD().then(function (db) {
      return new Promise(function (ok, mal) {
        var tx = db.transaction('handles', modo);
        var req = accion(tx.objectStore('handles'));
        tx.oncomplete = function () { db.close(); ok(req.result); };
        tx.onerror = tx.onabort = function () { db.close(); mal(tx.error); };
      });
    });
  }
  function leerHandle() {
    return operarBD('readonly', function (s) { return s.get('normativa'); }).catch(function () { return null; });
  }
  function guardarHandle(h) {
    return operarBD('readwrite', function (s) { return s.put(h, 'normativa'); }).catch(function () {});
  }

  function extraerCodigos(texto) {
    var t = String(texto).toUpperCase();
    var salida = [];
    function buscar(re, formato) {
      var m;
      while ((m = re.exec(t)) !== null) {
        var c = formato(m);
        if (salida.indexOf(c) === -1) salida.push(c);
      }
    }
    function relleno(n, largo) { while (n.length < largo) n = '0' + n; return n; }
    buscar(/NAC[-_ .]*(DGERCGC|DGECCGC)[-_ .]*(\d{2})[-_ .]+(\d{1,8})(?!\d)/g,
      function (m) { return 'NAC-' + m[1] + m[2] + '-' + relleno(m[3], 8); });
    buscar(/(MDT|MTDH)[-_ .]*(\d{4})[-_ .]+(\d{1,4})(?!\d)/g,
      function (m) { return m[1] + '-' + m[2] + '-' + relleno(m[3], 3); });
    buscar(/(?:^|[^A-Z0-9])C[-_ .]*D[-_ .]*(\d{3,4})(?!\d)/g,
      function (m) { return 'C.D.' + m[1]; });
    buscar(/(SCVS|UAFE)((?:[-_ .]+[A-Z]{1,10}){0,5})[-_ .]+(\d{4})[-_ .]+(\d{1,8})(?!\d)/g,
      function (m) {
        var medio = m[2].split(/[-_ .]+/).filter(Boolean).join('-');
        return m[1] + (medio ? '-' + medio : '') + '-' + m[3] + '-' + m[4];
      });
    return salida;
  }
  function claveCodigo(c) {
    return c.split(/[^A-Z0-9]+/).map(function (x) { return x.replace(/^0+(?=\d)/, ''); }).join('-');
  }

  function leerRevisadas() {
    try { return JSON.parse(localStorage.getItem(STORAGE_REVISADAS) || '{}') || {}; } catch (e) { return {}; }
  }
  function marcarRevisados(lista) {
    try {
      var m = leerRevisadas();
      lista.forEach(function (f) {
        m[f.ruta.toLowerCase()] = { archivo: f.nombre, codigos: f.codigos, fecha: new Date().toISOString() };
      });
      localStorage.setItem(STORAGE_REVISADAS, JSON.stringify(m));
    } catch (e) {
      ESCANER.mensaje = 'No se pudo guardar en localStorage: ' + e.message;
      pintarEscaner();
      return;
    }
    ESCANER.nuevos = ESCANER.nuevos.filter(function (f) { return lista.indexOf(f) === -1; });
    ESCANER.mensaje = lista.length + ' documento(s) marcado(s) como incorporado(s).';
    try {
      if (typeof bit === 'function') {
        lista.forEach(function (f) { bit('Norma marcada como incorporada: ' + f.ruta, typeof curUser !== 'undefined' ? curUser : 'admin'); });
      }
    } catch (e) {}
    pintarEscaner();
  }

  function codigosRegistrados() {
    return fetch('parametros_sri.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (json) {
      var claves = {};
      (function recorrer(v) {
        if (typeof v === 'string') {
          extraerCodigos(v).forEach(function (c) { claves[claveCodigo(c)] = true; });
        } else if (v && typeof v === 'object') {
          Object.keys(v).forEach(function (k) { recorrer(k); recorrer(v[k]); });
        }
      })(json);
      return { claves: claves, ok: true };
    }).catch(function () { return { claves: {}, ok: false }; });
  }

  async function recorrerCarpeta(dir, prefijo, salida) {
    for await (var entrada of dir.values()) {
      var ruta = prefijo + entrada.name;
      if (entrada.kind === 'directory') {
        await recorrerCarpeta(entrada, ruta + '/', salida);
      } else if (/\.(pdf|xlsx?|docx?)$/i.test(entrada.name) && entrada.name.indexOf('~$') !== 0) {
        salida.push({ nombre: entrada.name, ruta: ruta, codigos: extraerCodigos(entrada.name) });
      }
    }
  }

  async function obtenerCarpeta(cambiar) {
    var h = cambiar ? null : ESCANER.handle;
    if (h) {
      var estado = await h.queryPermission({ mode: 'read' });
      if (estado !== 'granted') estado = await h.requestPermission({ mode: 'read' });
      if (estado !== 'granted') throw new Error('Permiso de lectura denegado.');
      return h;
    }
    h = await window.showDirectoryPicker({ id: 'jv-normativa', mode: 'read' });
    ESCANER.handle = h;
    await guardarHandle(h);
    return h;
  }

  async function escanear(cambiar) {
    if (ESCANER.ocupado) return;
    if (typeof window.showDirectoryPicker !== 'function') {
      ESCANER.mensaje = 'Este navegador no permite leer carpetas. Use Chrome o Edge de escritorio, en https o http://localhost.';
      pintarEscaner();
      return;
    }
    ESCANER.ocupado = true;
    ESCANER.mensaje = 'Escaneando carpeta, espere.';
    pintarEscaner();
    try {
      var dir = await obtenerCarpeta(cambiar);
      var archivos = [];
      await recorrerCarpeta(dir, '', archivos);
      var reg = await codigosRegistrados();
      var revisadas = leerRevisadas();
      ESCANER.nuevos = archivos.filter(function (f) {
        if (revisadas[f.ruta.toLowerCase()]) return false;
        if (!f.codigos.length) return true;
        return f.codigos.some(function (c) { return !reg.claves[claveCodigo(c)]; });
      }).sort(function (a, b) { return a.ruta.localeCompare(b.ruta, 'es'); });
      ESCANER.mensaje = 'Carpeta "' + dir.name + '": ' + archivos.length + ' documento(s), ' + ESCANER.nuevos.length + ' nuevo(s).' +
        (reg.ok ? '' : ' AVISO: no se pudo leer parametros_sri.json; no se comparó contra las resoluciones registradas.');
    } catch (e) {
      if (e && e.name === 'AbortError') ESCANER.mensaje = 'Selección cancelada.';
      else if (e && e.name === 'NotFoundError') ESCANER.mensaje = 'La carpeta ya no está disponible. Use "Cambiar carpeta".';
      else ESCANER.mensaje = 'Error al escanear: ' + (e && e.message ? e.message : e);
    }
    ESCANER.ocupado = false;
    pintarEscaner();
  }

  function armarPrompt(lista) {
    var detalle = lista.map(function (f, i) {
      return (i + 1) + '. Archivo: ' + f.nombre + '\n   Ruta: normativa/' + f.ruta + '\n   Código: ' + (f.codigos.join(', ') || 'no identificado en el nombre');
    }).join('\n');
    return 'Actúa como desarrollador senior de mi ERP contable (Ecuador). Incorpora a parametros_sri.json la siguiente normativa:\n\n' + detalle +
      '\n\nVoy a adjuntar cada documento. Si falta alguno, pídemelo: no deduzcas su contenido, fechas ni valores a partir del nombre.' +
      '\nAgrega cada norma en novedades_normativas.alertas con: id único, entidad, titulo (incluye el código de resolución), detalle, vigencia, impacto_modulo y estado "PENDIENTE_APROBACION".' +
      '\nIndica aparte qué parámetros habría que modificar, sin cambiarlos hasta que yo los apruebe.';
  }

  function copiar(texto) {
    function alternativo() {
      var area = document.createElement('textarea');
      area.value = texto;
      area.style.cssText = 'position:fixed;opacity:0;';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      area.remove();
      return ok;
    }
    function avisar(ok) {
      ESCANER.mensaje = ok ? 'Prompt copiado al portapapeles.' : 'No se pudo copiar el prompt.';
      pintarEscaner();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(function () { avisar(true); }, function () { avisar(alternativo()); });
    } else {
      avisar(alternativo());
    }
  }

  function botonEsc(accion, texto, color, idx) {
    return '<button type="button" data-esc="' + accion + '"' + (idx === undefined ? '' : ' data-idx="' + idx + '"') +
      ' style="background:' + color + ';color:#fff;border:none;padding:6px 11px;border-radius:6px;font-weight:600;font-size:12px;cursor:pointer;margin:6px 6px 0 0;">' + texto + '</button>';
  }

  function pintarEscaner() {
    var zona = document.getElementById('jvEscanerZona');
    if (!zona) return;
    var html = botonEsc('escanear', '📂 Escanear carpeta normativa (Disco D)', '#2563eb') +
      botonEsc('cambiar', 'Cambiar carpeta', '#475569') +
      '<div role="status" style="font-size:12px;color:#cbd5e1;margin-top:6px;">' + esc(ESCANER.mensaje) + '</div>';
    if (ESCANER.nuevos.length > 1) {
      html += botonEsc('copiar-todos', '📋 Copiar prompt (todos)', '#7c3aed') + botonEsc('marcar-todos', '✓ Marcar todos como incorporados', '#059669');
    }
    html += ESCANER.nuevos.map(function (f, i) {
      return '<div style="background:rgba(255,255,255,0.06);padding:10px 12px;border-radius:8px;margin-top:8px;overflow-wrap:anywhere;">' +
        '<strong style="font-size:13px;color:#fde68a;">' + esc(f.nombre) + '</strong>' +
        '<div style="font-size:12px;color:#cbd5e1;">' + esc(f.codigos.join(', ') || 'Sin código reconocido') + ' · normativa/' + esc(f.ruta) + '</div>' +
        botonEsc('copiar', '📋 Copiar prompt para actualizar ERP', '#7c3aed', i) +
        botonEsc('marcar', '✓ Marcar como incorporado', '#059669', i) +
      '</div>';
    }).join('');
    zona.innerHTML = html;
  }

  function montarEscaner(panel) {
    var zona = document.createElement('div');
    zona.id = 'jvEscanerZona';
    zona.style.cssText = 'border-top:1px solid rgba(245,158,11,.4);margin-top:12px;padding-top:6px;';
    panel.appendChild(zona);
    zona.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('button[data-esc]');
      if (!t || ESCANER.ocupado) return;
      var accion = t.getAttribute('data-esc');
      var f = ESCANER.nuevos[Number(t.getAttribute('data-idx'))];
      if (accion === 'escanear') escanear(false);
      else if (accion === 'cambiar') escanear(true);
      else if (accion === 'copiar' && f) copiar(armarPrompt([f]));
      else if (accion === 'marcar' && f) marcarRevisados([f]);
      else if (accion === 'copiar-todos') copiar(armarPrompt(ESCANER.nuevos));
      else if (accion === 'marcar-todos' && window.confirm('¿Marcar ' + ESCANER.nuevos.length + ' documento(s) como incorporados?')) marcarRevisados(ESCANER.nuevos.slice());
    });
    pintarEscaner();
    if (!ESCANER.handle && window.indexedDB) leerHandle().then(function (h) { if (h && !ESCANER.handle) ESCANER.handle = h; });
  }
  /* ===== FIN JV-ESCANER-NORMATIVA ===== */

  function abrirPanel() {
    var viejo = document.getElementById('jvPanelVigia');
    if (viejo) viejo.remove();
    var p = caja('jvPanelVigia', '🔔 Actualizaciones normativas', DATA.alertas);
    p.style.cssText += 'position:fixed;top:64px;right:12px;width:min(640px,calc(100vw - 24px));max-height:75vh;overflow:auto;z-index:9999;';
    document.body.appendChild(p);
    montarEscaner(p);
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
