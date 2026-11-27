/* js/modulos-43-general.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 28840-28972 ==== */
/* ============================================================================
 * JAVTEFA v9.8.3 — PARCHE DE RENDIMIENTO
 * Reduce congelamientos al cambiar de módulo (navCli, paneles, colas, DOM)
 * ============================================================================ */
(function(){
'use strict';

// --- 1) Cancelar intervalos agresivos de cola SRI (dejar uno solo, cada 2 min) ---
if (window.__v98ColaInterval) {
  try { clearInterval(window.__v98ColaInterval); } catch (e) {}
}
// No spamear procesarCola en cada tick: solo si hay pendientes y estamos online
window.__v98ColaInterval = setInterval(function () {
  try {
    if (!window.activeCli || !navigator.onLine) return;
    if (document.hidden) return;
    var cola = (typeof window.getColaSRI === 'function') ? window.getColaSRI() : [];
    if (!cola || !cola.length) return;
    if (typeof window.procesarColaSRI === 'function') window.procesarColaSRI();
  } catch (e) {}
}, 120000);

// --- 2) Un solo navCli liviano (sustituye la cadena pesada de v9.8/9.8.1/9.8.2) ---
var _navRoot = window.navCli;
window.navCli = function (e, s) {
  // Navegación inmediata (sin bloquear UI)
  var r;
  try {
    r = typeof _navRoot === 'function' ? _navRoot.apply(this, arguments) : undefined;
  } catch (err) {
    console.error('navCli', err);
  }

  // Trabajo diferido SOLO para facturación, y en idle
  if (s === 'cFact') {
    var run = function () {
      try {
        if (typeof window.valVIdent === 'function') {
          var tipo = document.getElementById('vTipoId');
          if (tipo && tipo.value === 'CONSUMIDOR_FINAL') {
            var id = document.getElementById('vIdent');
            if (id && id.value !== '9999999999999') id.value = '9999999999999';
            window.valVIdent();
          }
        }
        if (typeof window.actualizarUIBancarizacionVenta === 'function') {
          window.actualizarUIBancarizacionVenta();
        }
        if (typeof window.injectPanelIntegracionesFE === 'function') {
          window.injectPanelIntegracionesFE();
        }
      } catch (err) {}
    };
    if (window.requestIdleCallback) {
      requestIdleCallback(run, { timeout: 800 });
    } else {
      setTimeout(run, 50);
    }
  }
  return r;
};

// --- 3) Debounce UI bancarización (no en cada tecla de cantidad) ---
if (typeof window.actualizarUIBancarizacionVenta === 'function' && !window.actualizarUIBancarizacionVenta._debounced) {
  var _uiBanc = window.actualizarUIBancarizacionVenta;
  var _bancT = null;
  window.actualizarUIBancarizacionVenta = function () {
    var self = this, args = arguments;
    if (_bancT) clearTimeout(_bancT);
    _bancT = setTimeout(function () {
      try { _uiBanc.apply(self, args); } catch (e) {}
    }, 120);
  };
  window.actualizarUIBancarizacionVenta._debounced = true;
}

// --- 4) Evitar enriquecer tabla de ventas en cada paint (máx 1 vez / 2s) ---
if (typeof window.enriquecerTablaVentasV98 === 'function') {
  var _enr = window.enriquecerTablaVentasV98;
  var _enrLast = 0;
  window.enriquecerTablaVentasV98 = function () {
    var now = Date.now();
    if (now - _enrLast < 2000) return;
    _enrLast = now;
    try { return _enr.apply(this, arguments); } catch (e) {}
  };
}

// --- 5) injectPanel: no tocar DOM si ya existe ---
if (typeof window.injectPanelIntegracionesFE === 'function') {
  var _inj = window.injectPanelIntegracionesFE;
  window.injectPanelIntegracionesFE = function () {
    if (document.getElementById('panelIntegracionesV98')) {
      if (typeof window.actualizarEstadoColaSRI === 'function') {
        try { window.actualizarEstadoColaSRI(); } catch (e) {}
      }
      return;
    }
    try { return _inj.apply(this, arguments); } catch (e) {}
  };
}

// --- 6) No bloquear con toast al cargar ---
// (silenciar toast de "Previsualización activada" si quedó pendiente)

// --- 7) sv() debounce ligero si existe y se llama en ráfaga ---
if (typeof window.sv === 'function' && !window.sv._v98Deb) {
  var _sv = window.sv;
  var _svT = null;
  var _svPending = false;
  window.sv = function () {
    _svPending = true;
    if (_svT) return;
    _svT = setTimeout(function () {
      _svT = null;
      if (!_svPending) return;
      _svPending = false;
      try { _sv(); } catch (e) { console.error(e); }
    }, 80);
  };
  window.sv._v98Deb = true;
  // flush inmediato cuando se necesite
  window.svFlush = function () {
    if (_svT) { clearTimeout(_svT); _svT = null; }
    _svPending = false;
    try { _sv(); } catch (e) {}
  };
}

console.log('JAVTEFA v9.8.3 · parche rendimiento (navCli liviano, debounce, cola 2min)');
})();
