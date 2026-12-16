/* JAVTEFA ERP · Auditoría Integral · Exportación a PDF / Impresión A4
   - Pestaña 5 (Informe NIA 700): botón «Descargar PDF / Imprimir» junto a «Sellar versión (SHA-256)».
     Imprime solo el documento oficial según el selector (completo, informe, carta, anexo), con salto de página entre documentos.
   - Resto de pestañas: botón «Exportar PDF» en la cabecera; imprime solo el contenido de la pestaña activa con encabezado
     del cliente, RUC y ejercicio. Todo se imprime en un iframe aislado con @media print: no toca el DOM del ERP.
   No modifica ningún archivo existente. Cargar DESPUÉS de auditoria-operativa.js. */
(function () {
  'use strict';
  if (window.__JPDF_LOADED__) return;
  window.__JPDF_LOADED__ = true;

  var SEC = 'sec-cAuditoria', pend = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function byId(i) { return document.getElementById(i); }
  function say(m, er) {
    try { if (typeof window.toast === 'function') { window.toast(esc(m), er); return; } } catch (e) {}
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:99999;background:' + (er ? '#7a1f1f' : '#0c1e33') + ';color:#fff;padding:10px 14px;border-radius:8px;font-size:13px;max-width:90vw';
    t.textContent = m; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
  }
  function estado() { try { var S = window.JAVTEFA_AUDITORIA && window.JAVTEFA_AUDITORIA.estado(); return S && S.enc ? S : null; } catch (e) { return null; } }
  function cssDe(id) { var s = byId(id); return s ? s.textContent : ''; }
  function ahora() { try { return new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil', hour12: false }) + ' (ECT)'; } catch (e) { return new Date().toISOString(); } }
  function tabActiva() {
    var on = document.querySelector('#' + SEC + ' .jaud-tab.on');
    return on ? { n: parseInt(on.getAttribute('data-tab'), 10), t: on.textContent.trim() } : null;
  }

  /* ===================== ESTILOS DE LOS BOTONES ===================== */
  function injectCss() {
    if (byId('jpdf-css')) return;
    var s = document.createElement('style'); s.id = 'jpdf-css';
    s.textContent = '.jpdf-btn{background:#7a1f1f;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-size:13px;cursor:pointer;white-space:nowrap}.jpdf-btn:hover{opacity:.9}' +
      '.jpdf-top{margin-left:auto;align-self:center}';
    document.head.appendChild(s);
  }

  /* ===================== IMPRESIÓN EN IFRAME ===================== */
  var BASE_PRINT_CSS = '@page{size:A4;margin:1.8cm 1.6cm}html,body{margin:0;padding:0;background:#fff;color:#000}' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:10pt}' +
    '.jpdf-wrap{max-width:none}.jpdf-h{border-bottom:2px solid #1e3a5f;padding-bottom:6pt;margin-bottom:12pt}' +
    '.jpdf-h b{font-size:12pt;color:#1e3a5f}.jpdf-h div{font-size:9pt;color:#374151;margin-top:2pt}' +
    '.jpdf-h h1{font-size:14pt;margin:6pt 0 0}' +
    '.jaud{padding:0!important}.jaud table{width:100%;border-collapse:collapse;font-size:8.5pt;page-break-inside:auto}' +
    '.jaud tr{page-break-inside:avoid}.jaud th,.jaud td{border:1px solid #888!important;padding:3pt 5pt;vertical-align:top;word-break:break-word}' +
    '.jaud th{background:#eee!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.jaud h3{page-break-after:avoid;margin:12pt 0 5pt;font-size:11pt}' +
    '.jaud-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:6pt}.jaud-kpi{border:1px solid #bbb;padding:4pt 6pt}' +
    '.jaud-warn,.jinf-box,.jinf-al,.jinf-item{border:1px solid #bbb;padding:4pt 6pt;margin:4pt 0;background:#fff!important}' +
    '.jinf-g{display:block}.jinf-tw{overflow:visible}.pv{white-space:pre-wrap}' +
    '.jaud-bar{height:8pt;border:1px solid #999}.jaud-bar i{display:block;height:100%;background:#16a34a;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.jpdf-hide,button,.jaud-tabs{display:none!important}' +
    '@media print{.jpdf-noprint{display:none!important}}';

  function imprimir(html, msg) {
    var f = document.createElement('iframe'), hecho = false;
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    f.onload = function () {
      if (hecho) return; hecho = true;
      setTimeout(function () {
        try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { say('No se pudo abrir el cuadro de impresión: ' + e.message, true); }
      }, 250);
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 120000);
    };
    document.body.appendChild(f);
    f.srcdoc = html;
    say(msg || 'En el cuadro de impresión elija «Guardar como PDF» como destino, tamaño A4.');
  }

  /* ===================== PESTAÑA 5: INFORME NIA 700 ===================== */
  function exportarInforme() {
    var S = estado(), api = window.JAVTEFA_INFORME;
    if (!S) return say('Abra un cliente con el encargo cargado.', true);
    if (!api || typeof api.html !== 'function') return say('El módulo del informe NIA 700 no está cargado.', true);
    var body = byId('jaud-body'), sel = body && body.querySelector('select[data-ui="parte"]');
    var parte = sel ? sel.value : 'todo', inner = '';
    try { inner = api.html(parte); } catch (e) { inner = ''; }
    if (!inner) { var pv = byId('jinf-prev'); var d = pv && pv.querySelector('.jdoc'); inner = d ? d.innerHTML : ''; }
    if (!inner) return say('No hay documento para imprimir: espere a que el informe termine de cargarse.', true);
    var css = cssDe('jinf-css') +
      '@page{size:A4;margin:2.2cm 2cm}html,body{margin:0;background:#fff}.jdoc{max-width:none}' +
      '.jdoc .jd-pb{height:0;border:0!important;margin:0!important;padding:0;page-break-before:always;break-before:page}.jdoc .jd-pb br{display:none}' +
      '.jdoc .jd-sec{page-break-inside:auto}.jdoc h1,.jdoc h2,.jdoc h3{page-break-after:avoid}.jdoc table tr{page-break-inside:avoid}' +
      '.jdoc .jd-pend,.jdoc table th,.jdoc .jd-banner,.jdoc .jd-sello{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
    var nom = 'Informe_NIA700_' + S.ruc + '_' + S.anio + (parte !== 'todo' ? '_' + parte : '');
    imprimir('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(nom) + '</title><style>' + css + '</style></head><body><div class="jdoc">' + inner + '</div></body></html>');
  }

  /* ===================== OTRAS PESTAÑAS ===================== */
  function limpiarClon(live, clone) {
    var q = 'input,textarea,select', L = live.querySelectorAll(q), C = clone.querySelectorAll(q);
    for (var i = 0; i < C.length && i < L.length; i++) {
      var a = L[i], b = C[i], t = (a.type || '').toLowerCase(), txt = '';
      if (t === 'hidden' || t === 'file' || t === 'button' || t === 'submit') { b.parentNode.removeChild(b); continue; }
      if (t === 'checkbox' || t === 'radio') txt = a.checked ? '\u2611' : '\u2610';
      else if (a.tagName === 'SELECT') txt = a.selectedIndex >= 0 && a.options[a.selectedIndex] ? a.options[a.selectedIndex].text : '';
      else txt = a.value;
      var sp = document.createElement('span'); sp.className = 'pv'; sp.textContent = txt;
      b.parentNode.replaceChild(sp, b);
    }
    Array.prototype.forEach.call(clone.querySelectorAll('button,script,.jaud-tabs,.jpdf-top'), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
  }
  function exportarPestana() {
    var S = estado(), t = tabActiva(), body = byId('jaud-body');
    if (!S || !t || !body) return say('Abra un cliente con el encargo cargado.', true);
    var clone = body.cloneNode(true);
    limpiarClon(body, clone);
    if (!clone.textContent.trim()) return say('La pestaña aún no tiene contenido para exportar.', true);
    var cab = '<div class="jpdf-h"><b>JAVTEFA CONSULTING · Auditoría Integral</b><div>Cliente: <b style="font-size:9pt;color:#000">' + esc(S.enc.cliente || S.ruc) + '</b> · RUC ' + esc(S.ruc) + ' · Ejercicio ' + esc(S.anio) + '</div>' +
      '<h1>' + esc(t.t) + '</h1><div>Impreso: ' + esc(ahora()) + '</div></div>';
    var css = cssDe('jaud-css') + cssDe('jinf-css') + BASE_PRINT_CSS;
    var nom = 'Auditoria_' + S.ruc + '_' + S.anio + '_pestana_' + t.n;
    imprimir('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(nom) + '</title><style>' + css + '</style></head><body><div class="jpdf-wrap"><div class="jaud">' + cab + clone.innerHTML + '</div></div></body></html>');
  }

  /* ===================== INYECCIÓN DE BOTONES ===================== */
  function asegurar() {
    var sec = byId(SEC); if (!sec) return;
    var t = tabActiva(), body = byId('jaud-body'), bars = sec.querySelector('.jaud-tabs');
    var top = sec.querySelector('.jpdf-top');
    if (!t) { if (top) top.remove(); return; }
    if (t.n === 5) {
      if (top) top.remove();
      var sellar = body && body.querySelector('button[data-a="sellar"]');
      if (sellar && !body.querySelector('[data-jpdf="informe"]')) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'jpdf-btn'; b.setAttribute('data-jpdf', 'informe'); b.textContent = 'Descargar PDF / Imprimir';
        sellar.parentNode.insertBefore(b, sellar.nextSibling);
      }
    } else if (bars && !bars.querySelector('.jpdf-top')) {
      var w = document.createElement('div'); w.className = 'jpdf-top';
      w.innerHTML = '<button type="button" class="jpdf-btn" data-jpdf="tab">Exportar PDF</button>';
      bars.appendChild(w);
    }
  }
  function programar() {
    if (pend) return;
    pend = requestAnimationFrame(function () { pend = 0; try { asegurar(); } catch (e) { console.error('[PDF]', e); } });
  }

  function init() {
    injectCss();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-jpdf]'); if (!b) return;
      e.preventDefault();
      try { b.getAttribute('data-jpdf') === 'informe' ? exportarInforme() : exportarPestana(); } catch (er) { console.error('[PDF]', er); say('Error al exportar: ' + er.message, true); }
    });
    new MutationObserver(programar).observe(document.body, { childList: true, subtree: true });
    setInterval(programar, 2000);
    asegurar();
  }
  window.JAVTEFA_PDF = { informe: exportarInforme, pestana: exportarPestana };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
