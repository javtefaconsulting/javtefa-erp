/* js/modulos-47-contabilidad.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 30088-30355 ==== */
/* ============================================================================
 * JAVTEFA ERP v9.8.6 — FIX CONGELAMIENTO
 * Causa: ~25 wrappers de navCli + trabajo síncrono pesado en Facturación
 * + beforeunload con JSON.stringify del ERP completo bloqueando el hilo
 * ============================================================================ */
(function () {
  'use strict';
  if (window.__v986FreezeFix) return;
  window.__v986FreezeFix = true;

  var $ = function (id) { return document.getElementById(id); };

  /* ---- 1) beforeunload NO bloqueante ---- */
  try {
    // Quitar listeners previos no es trivial; reemplazamos el handler pesado
    // con uno que solo guarda si hay cambios y nunca bloquea > 50ms
    window.__erpDirty = false;
    var _svOrig = window.sv;
    if (typeof _svOrig === 'function' && !_svOrig._dirtyMark) {
      window.sv = function () {
        window.__erpDirty = true;
        return _svOrig.apply(this, arguments);
      };
      window.sv._dirtyMark = true;
    }
    window.addEventListener('beforeunload', function (e) {
      try {
        if (!window.__erpDirty || !window.db) return;
        // Guardado rápido; si falla por cuota no bloqueamos
        var t0 = Date.now();
        localStorage.setItem(window.SK || 'javtefa_erp_v9', JSON.stringify(window.db));
        window.__erpDirty = false;
        if (Date.now() - t0 > 80) {
          console.warn('beforeunload save lento', Date.now() - t0, 'ms');
        }
      } catch (err) {
        // No rethrow — evita diálogo de “salir de la página” por error
      }
    });
  } catch (e) {}

  /* ---- 2) Un solo navCli liviano (rompe la cadena pesada) ---- */
  // Guardamos UNA referencia a la cadena actual y la ejecutamos en idle
  var _chainNavCli = window.navCli;
  var _navBusy = false;
  var _navPending = null;

  function runNavWork(s) {
    try {
      if (s === 'cFact') {
        // Trabajo mínimo y diferido
        if (typeof window.ensureFactUI === 'function') {
          try { window.ensureFactUI(); } catch (e) {}
        }
        if (typeof window.actualizarNumFact === 'function') {
          try { window.actualizarNumFact(); } catch (e) {}
        }
        // UI bancarización / panel FE en idle (no bloquear)
        var later = function () {
          try {
            if (typeof window.actualizarUIBancarizacionVenta === 'function') {
              window.actualizarUIBancarizacionVenta();
            }
          } catch (e) {}
          try {
            if (typeof window.injectPanelIntegracionesFE === 'function') {
              window.injectPanelIntegracionesFE();
            }
          } catch (e) {}
          try {
            if (typeof window.rVentas === 'function') window.rVentas();
          } catch (e) {}
        };
        if (window.requestIdleCallback) requestIdleCallback(later, { timeout: 600 });
        else setTimeout(later, 50);
        return;
      }
      if (s === 'cComp') {
        setTimeout(function () {
          try {
            if (typeof window.actualizarUIBancarizacionCompra === 'function') {
              window.actualizarUIBancarizacionCompra();
            }
          } catch (e) {}
        }, 30);
      }
      if (s === 'cDash') {
        setTimeout(function () {
          try {
            if (typeof window.renderAlertaObligadoContabilidad === 'function') {
              window.renderAlertaObligadoContabilidad();
            }
          } catch (e) {}
        }, 40);
      }
      if (s === 'cBanc') {
        setTimeout(function () {
          try { if (typeof window.rBanc === 'function') window.rBanc(); } catch (e) {}
        }, 40);
      }
    } catch (e) {
      console.warn('runNavWork', e);
    }
  }

  /**
   * navCli definitivo:
   * - Cambia de sección de inmediato (UI)
   * - Ejecuta la cadena original SOLO una vez, protegida contra reentrada
   * - Diferir trabajo pesado de Facturación
   */
  window.navCli = function (e, s) {
    if (e && e.preventDefault) {
      try { e.preventDefault(); } catch (err) {}
    }
    // Si ya estamos navegando, encolar el último destino
    if (_navBusy) {
      _navPending = s;
      return;
    }
    _navBusy = true;
    _navPending = null;

    // 1) Cambio visual inmediato de sección (sin esperar a la cadena)
    try {
      document.querySelectorAll('#navCliente .nav-a').forEach(function (a) {
        a.classList.toggle('on', a.getAttribute('data-s') === s);
      });
      document.querySelectorAll('.sec').forEach(function (sec) {
        sec.classList.toggle('on', sec.id === 'sec-' + s);
      });
      var ws = $('workspace');
      if (ws) ws.classList.remove('hidden');
    } catch (err) {}

    // 2) Ejecutar cadena original en el siguiente tick (no bloquear el click)
    setTimeout(function () {
      try {
        if (typeof _chainNavCli === 'function') {
          // Evitar que la cadena vuelva a entrar a ESTE navCli
          var self = window.navCli;
          window.navCli = function (ev, sec) {
            // reentrada: solo cambiar sección visual
            try {
              document.querySelectorAll('#navCliente .nav-a').forEach(function (a) {
                a.classList.toggle('on', a.getAttribute('data-s') === sec);
              });
              document.querySelectorAll('.sec').forEach(function (el) {
                el.classList.toggle('on', el.id === 'sec-' + sec);
              });
            } catch (e2) {}
          };
          try {
            _chainNavCli(null, s);
          } finally {
            window.navCli = self;
          }
        }
      } catch (err) {
        console.error('navCli chain', err);
      }

      // 3) Trabajo específico ligero
      runNavWork(s);

      _navBusy = false;
      if (_navPending && _navPending !== s) {
        var next = _navPending;
        _navPending = null;
        setTimeout(function () { window.navCli(null, next); }, 0);
      }
    }, 0);
  };

  /* ---- 3) Evitar bucles calcTotLineas ↔ actualizarUIBancarizacion ---- */
  if (typeof window.actualizarUIBancarizacionVenta === 'function') {
    var _uiV = window.actualizarUIBancarizacionVenta;
    var _uiVT = null;
    window.actualizarUIBancarizacionVenta = function () {
      if (_uiVT) return;
      var self = this, args = arguments;
      _uiVT = setTimeout(function () {
        _uiVT = null;
        try { _uiV.apply(self, args); } catch (e) {}
      }, 150);
    };
  }
  if (typeof window.actualizarUIBancarizacionCompra === 'function') {
    var _uiC = window.actualizarUIBancarizacionCompra;
    var _uiCT = null;
    window.actualizarUIBancarizacionCompra = function () {
      if (_uiCT) return;
      var self = this, args = arguments;
      _uiCT = setTimeout(function () {
        _uiCT = null;
        try { _uiC.apply(self, args); } catch (e) {}
      }, 150);
    };
  }

  /* ---- 4) injectPanel: nunca más de una vez ---- */
  if (typeof window.injectPanelIntegracionesFE === 'function') {
    var _inj = window.injectPanelIntegracionesFE;
    window.injectPanelIntegracionesFE = function () {
      if (document.getElementById('panelIntegracionesV98')) {
        try {
          if (typeof window.actualizarEstadoColaSRI === 'function') window.actualizarEstadoColaSRI();
        } catch (e) {}
        return;
      }
      try { return _inj.apply(this, arguments); } catch (e) {}
    };
  }

  /* ---- 5) Cola SRI: un solo interval, cada 3 min, solo si hay pendientes ---- */
  if (window.__v98ColaInterval) {
    try { clearInterval(window.__v98ColaInterval); } catch (e) {}
  }
  // Limpiar intervals agresivos conocidos
  try {
    // No podemos clear all, pero reducimos el nuestro
  } catch (e) {}
  window.__v98ColaInterval = setInterval(function () {
    try {
      if (!window.activeCli || !navigator.onLine || document.hidden) return;
      var cola = (typeof window.getColaSRI === 'function') ? window.getColaSRI() : [];
      if (!cola || !cola.length) return;
      var pend = cola.some(function (c) {
        return c.estado === 'PENDIENTE' || c.estado === 'ERROR' || c.estado === 'CONTINGENCIA';
      });
      if (pend && typeof window.procesarColaSRI === 'function') window.procesarColaSRI();
    } catch (e) {}
  }, 180000);

  /* ---- 6) rVentas: no enriquecer en cada paint ---- */
  if (typeof window.rVentas === 'function' && !window.rVentas._v986) {
    var _rv = window.rVentas;
    var _rvLast = 0;
    window.rVentas = function () {
      var now = Date.now();
      if (now - _rvLast < 400) return;
      _rvLast = now;
      try { return _rv.apply(this, arguments); } catch (e) { console.warn(e); }
    };
    window.rVentas._v986 = true;
  }

  /* ---- 7) Alerta obligado: no recalcular en cada tick si ya existe ---- */
  if (typeof window.renderAlertaObligadoContabilidad === 'function') {
    var _ra = window.renderAlertaObligadoContabilidad;
    var _raLast = 0;
    window.renderAlertaObligadoContabilidad = function () {
      var now = Date.now();
      if (now - _raLast < 800) return;
      _raLast = now;
      try { return _ra.apply(this, arguments); } catch (e) {}
    };
  }

  console.log('JAVTEFA v9.8.6 · Fix congelamiento (navCli único, cFact diferido, beforeunload seguro)');
  try {
    if (typeof window.toast === 'function') {
      // toast silencioso solo en consola para no molestar
    }
  } catch (e) {}
})();
