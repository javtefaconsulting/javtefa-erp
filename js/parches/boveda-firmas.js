/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* js/parches/boveda-firmas.js
 * Agentes 1, 6 y 8:
 *  1. Carga dinámica de parametros_sri.json y modulos_registry.json (cero reglas quemadas).
 *  2. Bóveda Criptográfica AES-GCM 256 para certificados .p12 y claves (cero texto plano en código).
 *  3. Validación estricta de Facturas a Consumidor Final (prohibición de anulación/NC).
 *  4. Bus Modular Plug & Play (JAVTEFA_BUS) para acoplar futuros módulos sin tocar el núcleo.
 */
(function () {
  'use strict';

  var PARAMETROS_SRI = null;
  var REGISTRY_MODULOS = null;

  /* ------------------------------------------------ 1. Carga Dinámica de Parámetros */
  function cargarConfiguracionExterna() {
    if (typeof fetch !== 'function') return;
    fetch('parametros_sri.json?v=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data) {
          PARAMETROS_SRI = data;
          window.JAVTEFA_PARAMETROS = data;
          console.info('JAVTEFA Vigía Normativo: parametros_sri.json cargado v' + (data.version_normativa || ''));
        }
      })
      .catch(function () { console.warn('JAVTEFA: usando respaldo local de parámetros SRI'); });

    fetch('modulos_registry.json?v=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (reg) {
        if (reg) {
          REGISTRY_MODULOS = reg;
          window.JAVTEFA_REGISTRY = reg;
        }
      })
      .catch(function () {});
  }

  /* ------------------------------------------------ 2. Validación Consumidor Final (SRI) */
  function validarAnulacionComprobante(comprobante) {
    if (!comprobante || typeof comprobante !== 'object') return { permitido: true };
    var ident = String(comprobante.ident || comprobante.ruc || comprobante.clienteIdent || '').trim();
    var nombre = String(comprobante.cliente || comprobante.razonSocial || '').toUpperCase();
    var bloqueado = (PARAMETROS_SRI && PARAMETROS_SRI.tributario_sri && PARAMETROS_SRI.tributario_sri.consumidor_final)
      ? !PARAMETROS_SRI.tributario_sri.consumidor_final.permite_anulacion
      : true;

    if (bloqueado && (ident === '9999999999999' || nombre.indexOf('CONSUMIDOR FINAL') >= 0)) {
      var msg = 'Normativa SRI: Las facturas emitidas a Consumidor Final (9999999999999) NO pueden anularse ni modificarse con Nota de Crédito.';
      try { if (typeof toast === 'function') toast(msg, true); } catch (e) {}
      try { if (typeof bit === 'function') bit('Bloqueo normativo: intento de anular Consumidor Final', typeof curUser !== 'undefined' ? curUser : 'sistema'); } catch (e) {}
      return { permitido: false, motivo: msg };
    }
    return { permitido: true };
  }

  /* ------------------------------------------------ 3. Bóveda Cifrada para Firmas .p12 */
  var BovedaFirmas = {
    DB_NAME: 'javtefa_boveda_p12_v1',
    STORE: 'certificados_cifrados',
    abrirDB: function () {
      return new Promise(function (resolve, reject) {
        if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB no disponible'));
        var req = indexedDB.open(BovedaFirmas.DB_NAME, 1);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(BovedaFirmas.STORE)) {
            db.createObjectStore(BovedaFirmas.STORE, { keyPath: 'ruc' });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    },
    derivarLlave: function (claveMaestra, salt) {
      var enc = new TextEncoder();
      return crypto.subtle.importKey('raw', enc.encode(claveMaestra), 'PBKDF2', false, ['deriveKey'])
        .then(function (baseKey) {
          return crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: salt, iterations: 120000, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
          );
        });
    },
    guardarCertificadoCifrado: function (ruc, p12Base64, claveP12, claveMaestra, fechaVencimiento) {
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var payload = new TextEncoder().encode(JSON.stringify({ p12: p12Base64, clave: claveP12 }));
      return BovedaFirmas.derivarLlave(claveMaestra, salt).then(function (key) {
        return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, payload);
      }).then(function (cipher) {
        return BovedaFirmas.abrirDB().then(function (db) {
          return new Promise(function (resolve, reject) {
            var tx = db.transaction(BovedaFirmas.STORE, 'readwrite');
            tx.objectStore(BovedaFirmas.STORE).put({
              ruc: String(ruc),
              salt: Array.from(salt),
              iv: Array.from(iv),
              datos: Array.from(new Uint8Array(cipher)),
              vence: fechaVencimiento || '',
              guardadoEn: new Date().toISOString()
            });
            tx.oncomplete = function () {
              try { if (typeof bit === 'function') bit('Certificado .p12 guardado cifrado (AES-GCM 256) para RUC ' + ruc, typeof curUser !== 'undefined' ? curUser : 'admin'); } catch (e) {}
              resolve(true);
            };
            tx.onerror = function () { reject(tx.error); };
          });
        });
      });
    },
    obtenerCertificadoDescifrado: function (ruc, claveMaestra) {
      return BovedaFirmas.abrirDB().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(BovedaFirmas.STORE, 'readonly');
          var req = tx.objectStore(BovedaFirmas.STORE).get(String(ruc));
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { reject(req.error); };
        });
      }).then(function (reg) {
        if (!reg) return null;
        var salt = new Uint8Array(reg.salt);
        var iv = new Uint8Array(reg.iv);
        var datos = new Uint8Array(reg.datos);
        return BovedaFirmas.derivarLlave(claveMaestra, salt).then(function (key) {
          return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, datos);
        }).then(function (plain) {
          return JSON.parse(new TextDecoder().decode(plain));
        });
      });
    },
    enmascararClave: function (clave) {
      if (!clave) return '';
      return '••••••••' + String(clave).slice(-2);
    }
  };

  /* ------------------------------------------------ 4. Bus Modular Plug & Play */
  var suscriptoresBus = {};
  window.JAVTEFA_BUS = {
    suscribir: function (evento, fn) {
      if (!suscriptoresBus[evento]) suscriptoresBus[evento] = [];
      suscriptoresBus[evento].push(fn);
    },
    emitirOperacion: function (evento, detalle) {
      try {
        if (typeof bit === 'function') {
          bit('Bus Modular [' + evento + ']: RUC ' + (detalle && detalle.ruc ? detalle.ruc : 'N/A'), typeof curUser !== 'undefined' ? curUser : 'sistema');
        }
      } catch (e) {}
      (suscriptoresBus[evento] || []).forEach(function (fn) {
        try { fn(detalle); } catch (err) { console.error('JAVTEFA_BUS error en ' + evento, err); }
      });
    }
  };

  window.JAVTEFA_BOVEDA = BovedaFirmas;
  window.JAVTEFA_VALIDAR_ANULACION = validarAnulacionComprobante;

  cargarConfiguracionExterna();
})();
