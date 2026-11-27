/* backup-firmas.js - Copia de seguridad que INCLUYE Firmas Electronicas (JAVTEFA ERP)
 *
 * Causa del problema: el modulo Firmas Electronicas guarda todo en localStorage, clave
 * 'javtefa_v8' (via ERPStorage -> IndexedDB), FUERA del objeto db del ERP. crearBackup()
 * solo exportaba db, y restaurarBackup() solo restauraba db. Por eso, al restaurar en otro
 * perfil de Chrome, Firmas arrancaba vacio y se sembraban los 3 datos de ejemplo.
 *
 * Este archivo se carga DESPUES de todos los scripts del ERP (necesita que crearBackup y
 * restaurarBackup ya existan) y los envuelve sin reescribirlos:
 *   - crearBackup():      agrega "firmasModulo" al JSON descargado.
 *   - restaurarBackup():  si la restauracion del ERP se completa (clave correcta + confirmacion),
 *                         restaura tambien las claves de Firmas y recarga el iframe de Firmas.
 * Los respaldos antiguos (sin "firmasModulo") siguen funcionando: no tocan las firmas actuales.
 */
(function () {
  'use strict';
  if (window.__erpBackupFirmas) return;
  window.__erpBackupFirmas = true;

  var KEY_RE = /^(javtefa_v8|javtefa_firm)/;   // claves de Firmas (SK = 'javtefa_v8')
  var IFRAME_ID = 'firmasModuleFrame';

  function aviso(msg, err) {
    try { if (typeof toast === 'function') toast(msg, !!err); } catch (e) {}
  }

  function listarClaves() {
    var out = [];
    try {
      if (window.ERPStorage && typeof ERPStorage.keys === 'function') {
        out = ERPStorage.keys();
      } else {
        for (var i = 0; i < localStorage.length; i++) out.push(localStorage.key(i));
      }
    } catch (e) {}
    return out.filter(function (k) { return KEY_RE.test(String(k)); });
  }

  function capturarFirmas() {
    var claves = {};
    listarClaves().forEach(function (k) {
      try {
        var v = localStorage.getItem(k);
        if (v !== null) claves[k] = v;
      } catch (e) {}
    });
    if (!Object.keys(claves).length) return null;
    return { formato: 1, fecha: new Date().toISOString(), claves: claves };
  }

  function recargarIframe() {
    try {
      if (typeof window.erpRecargarFirmas === 'function' && window.erpRecargarFirmas()) return true;
      var fr = document.getElementById(IFRAME_ID);
      if (!fr) return false;
      try { fr.contentWindow.location.reload(); return true; } catch (e) {}
      var h = fr.srcdoc;
      if (h) { fr.srcdoc = ''; fr.srcdoc = h; return true; }
    } catch (e) {}
    return false;
  }

  function aplicarFirmas(pack) {
    var claves = (pack && pack.claves) || {};
    var nuevas = Object.keys(claves).filter(function (k) { return KEY_RE.test(k); });
    if (!nuevas.length) return Promise.resolve(0);
    // Reemplazo completo: se quitan las claves actuales de Firmas y se escriben las del respaldo
    listarClaves().forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    nuevas.forEach(function (k) { localStorage.setItem(k, String(claves[k])); });
    var fl = null;
    try { if (window.ERPStorage && typeof ERPStorage.flush === 'function') fl = ERPStorage.flush(); } catch (e) {}
    return Promise.resolve(fl).then(
      function () { recargarIframe(); return nuevas.length; },
      function () { recargarIframe(); return nuevas.length; }
    );
  }

  /* ---------------- EXPORTAR ---------------- */
  var _crear = window.crearBackup;
  if (typeof _crear === 'function') {
    window.crearBackup = function () {
      var pack = null;
      try { pack = capturarFirmas(); } catch (e) {}
      var nativo = JSON.stringify;
      var agregado = false;
      if (pack) {
        // crearBackup arma {version, fecha, app, data} y lo serializa con JSON.stringify.
        // Solo durante esta llamada sincrona, se agrega firmasModulo a ESE objeto.
        JSON.stringify = function (v, r, s) {
          try {
            if (!agregado && v && typeof v === 'object' && !Array.isArray(v) &&
                typeof v.app === 'string' && v.app.indexOf('JAVTEFACONSULTING') === 0 &&
                ('data' in v) && !('firmasModulo' in v)) {
              agregado = true;
              v = Object.assign({}, v, { firmasModulo: pack });
            }
          } catch (e) {}
          return nativo.call(JSON, v, r, s);
        };
      }
      try {
        return _crear.apply(this, arguments);
      } finally {
        JSON.stringify = nativo;
        if (agregado) aviso('El respaldo incluye Firmas Electronicas');
      }
    };
  }

  /* ---------------- IMPORTAR ---------------- */
  var _rest = window.restaurarBackup;
  if (typeof _rest === 'function') {
    window.restaurarBackup = function () {
      var inp = document.getElementById('bkFile');
      var f = inp && inp.files && inp.files[0];
      var dbAntes = (typeof db !== 'undefined') ? db : null;
      var r = _rest.apply(this, arguments);        // pide clave y confirmacion (sincrono)
      if (!f || dbAntes === null) return r;

      var rd = new FileReader();
      rd.onload = function () {
        var payload = null;
        try { payload = JSON.parse(rd.result); } catch (e) { return; }
        var pack = payload && payload.firmasModulo;
        var t0 = Date.now();
        // La restauracion del ERP reemplaza db por un objeto nuevo: esa es la senal de exito.
        // Si se cancelo, la clave fue incorrecta o el archivo no era valido, db no cambia y no se toca nada.
        var iv = setInterval(function () {
          var hecho = false;
          try { hecho = (typeof db !== 'undefined') && db && db !== dbAntes && Array.isArray(db.clientes); } catch (e) {}
          if (hecho) {
            clearInterval(iv);
            if (pack && pack.claves) {
              aplicarFirmas(pack).then(function (n) {
                if (n) aviso('Firmas Electronicas restauradas (' + n + ' clave(s))');
              });
            } else {
              aviso('Este respaldo no incluye Firmas Electronicas (es anterior a esta version). Se conservan las firmas actuales.');
            }
          } else if (Date.now() - t0 > 30000) {
            clearInterval(iv);
          }
        }, 150);
      };
      rd.readAsText(f);
      return r;
    };
  }
})();
