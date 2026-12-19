/* js/anio-fiscal-sync.js · Sincroniza Reportes (DESDE/HASTA) con el AÑO FISCAL del gráfico de Resumen Cliente.
   Escucha 'jv:anio-fiscal' (emitido por grafico-resumen-pro.js). Con «Todos los años» no toca el rango. */
(function () {
  'use strict';
  if (window.__JV_ANIO_SYNC__) return;
  window.__JV_ANIO_SYNC__ = true;

  function aplicarReportes(anio) {
    var d = document.getElementById('rcDesde'), h = document.getElementById('rcHasta');
    if (!anio || !d || !h) return;
    d.value = anio + '-01-01';
    h.value = anio + '-12-31';
    try { if (typeof window.rReportesCliente === 'function') window.rReportesCliente(); } catch (e) { console.warn('Reportes', e); }
  }

  window.addEventListener('jv:anio-fiscal', function (ev) {
    aplicarReportes(ev && ev.detail && ev.detail.anio);
  });

  window.JVAnioFiscalSync = { aplicarReportes: aplicarReportes };
})();
