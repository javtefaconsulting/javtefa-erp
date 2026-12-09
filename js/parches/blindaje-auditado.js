/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* js/parches/blindaje-auditado.js
 * Módulo de Blindaje Normativo (SRI / SuperCías / LOPDP / SPDP / Sigilo):
 *  1. Filtro Anti-Duplicados estricto por Clave de Acceso (49 dígitos) y Llave Compuesta.
 *  2. Deduplicación automática antes de cada guardado local o sincronización con la nube.
 *  3. Cierre de sesión automático por inactividad (20 minutos).
 *  4. Pista de auditoría de intentos duplicados bloqueados.
 */
(function () {
  'use strict';

  var INACTIVIDAD_MAX_MS = 20 * 60 * 1000; // 20 minutos
  var ultimaActividad = Date.now();

  function avisar(msg, esError) {
    try { if (typeof toast === 'function') toast(msg, !!esError); } catch (e) {}
  }

  /* ============================================================================
   * 1. MOTOR ANTI-DUPLICADOS (CLAVE DE ACCESO 49 DÍGITOS + LLAVE COMPUESTA SRI)
   * ============================================================================ */
  function pad9(sec) {
    var s = String(sec || '').replace(/\D/g, '');
    if (!s) return '';
    while (s.length < 9) s = '0' + s;
    return s.slice(-9);
  }

  function pad3(num) {
    var s = String(num || '').replace(/\D/g, '');
    if (!s) return '';
    while (s.length < 3) s = '0' + s;
    return s.slice(-3);
  }

  function obtenerLlaveComprobante(item, rucPropietario) {
    if (!item || typeof item !== 'object') return '';

    // Prioridad 1: Clave de acceso electrónica SRI de 49 dígitos
    var ca = String(item.claveAcceso || item.clave_acceso || item.autorizacion || item.clave || '').replace(/\D/g, '');
    if (ca.length === 49) return 'CA49:' + ca;

    // Prioridad 2: Llave compuesta (RUC Emisor + Tipo Doc + Estab-PtoEmi-Secuencial)
    var ruc = String(item.ruc || item.rucEmisor || item.ident || item.proveedorRuc || item.clienteRuc || rucPropietario || '').trim();
    var tipo = String(item.tipo || item.tipoDoc || item.codDoc || '01').trim();
    var num = String(item.numero || item.numDoc || item.factura || item.secuencial || '').trim();

    if (ruc && num) {
      var partes = num.replace(/[^0-9-]/g, '').split('-');
      var secNorm = '';
      if (partes.length === 3) {
        secNorm = pad3(partes[0]) + '-' + pad3(partes[1]) + '-' + pad9(partes[2]);
      } else {
        secNorm = pad9(num);
      }
      if (secNorm) return 'SRI:' + ruc + '|' + tipo + '|' + secNorm;
    }

    // Prioridad 3: Identificador interno único
    if (item.id != null && String(item.id).trim() !== '') {
      return 'ID:' + String(item.id).trim();
    }
    return '';
  }

  function deduplicarArreglo(arr, rucPropietario, contador) {
    if (!Array.isArray(arr)) return arr;
    var vistos = {};
    var limpio = [];
    for (var i = 0; i < arr.length; i++) {
      var reg = arr[i];
      if (!reg || typeof reg !== 'object') {
        limpio.push(reg);
        continue;
      }
      var llave = obtenerLlaveComprobante(reg, rucPropietario);
      if (llave && vistos[llave]) {
        if (contador) contador.bloqueados++;
        continue;
      }
      if (llave) vistos[llave] = true;
      limpio.push(reg);
    }
    return limpio;
  }

  function sanearDuplicadosERP(silencioso) {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.clientes)) return 0;
    var contador = { bloqueados: 0 };
    var colecciones = [
      'ventas', 'facturas', 'compras', 'gastos',
      'retenciones', 'asientos', 'movimientos', 'notasCredito'
    ];

    db.clientes.forEach(function (cli) {
      if (!cli || typeof cli !== 'object') return;
      var ruc = String(cli.ident || '');
      colecciones.forEach(function (col) {
        if (Array.isArray(cli[col])) {
          cli[col] = deduplicarArreglo(cli[col], ruc, contador);
        }
      });
      if (cli.contData && typeof cli.contData === 'object') {
        colecciones.forEach(function (col) {
          if (Array.isArray(cli.contData[col])) {
            cli.contData[col] = deduplicarArreglo(cli.contData[col], ruc, contador);
          }
        });
      }
    });

    if (contador.bloqueados > 0) {
      var msg = 'Anti-Duplicados SRI: ' + contador.bloqueados + ' comprobante(s) repetido(s) bloqueado(s)';
      try { if (typeof bit === 'function') bit(msg, typeof curUser !== 'undefined' ? curUser : 'sistema'); } catch (e) {}
      if (!silencioso) avisar(msg, true);
    }
    return contador.bloqueados;
  }

  /* ============================================================================
   * 2. ENVOLTURA SEGURA SOBRE GUARDADO (sv y guardarTodoERP)
   * ============================================================================ */
  var svOriginal = window.sv;
  if (typeof svOriginal === 'function') {
    window.sv = function () {
      try { sanearDuplicadosERP(false); } catch (e) { console.warn('blindaje sv:', e); }
      return svOriginal.apply(this, arguments);
    };
  }

  var guardarOriginal = window.guardarTodoERP;
  if (typeof guardarOriginal === 'function') {
    window.guardarTodoERP = function () {
      try { sanearDuplicadosERP(false); } catch (e) { console.warn('blindaje guardar:', e); }
      return guardarOriginal.apply(this, arguments);
    };
  }

  /* ============================================================================
   * 3. CONTROL DE INACTIVIDAD LOPDP / SIGILO FINANCIERO (20 MINUTOS)
   * ============================================================================ */
  function iniciarControlInactividad() {
    var eventos = ['click', 'keydown', 'mousemove', 'touchstart'];
    eventos.forEach(function (ev) {
      document.addEventListener(ev, function () { ultimaActividad = Date.now(); }, { passive: true });
    });

    setInterval(function () {
      var sesionActiva = sessionStorage.getItem('jv5_s') === '1';
      if (!sesionActiva) return;
      if (Date.now() - ultimaActividad > INACTIVIDAD_MAX_MS) {
        try { if (typeof bit === 'function') bit('Cierre automático por inactividad (LOPDP 20m)', typeof curUser !== 'undefined' ? curUser : 'sistema'); } catch (e) {}
        try { sessionStorage.clear(); } catch (e) {}
        avisar('Sesión cerrada por seguridad tras 20 minutos de inactividad', true);
        setTimeout(function () { location.reload(); }, 1500);
      }
    }, 30000);
  }

  iniciarControlInactividad();

  /* Utilidad global para verificar duplicados antes de importar XML/TXT */
  window.JAVTEFA_BLINDAJE = {
    llaveComprobante: obtenerLlaveComprobante,
    sanearAhora: function () { return sanearDuplicadosERP(false); },
    existeComprobante: function (rucCliente, itemNuevo) {
      if (typeof db === 'undefined' || !db || !Array.isArray(db.clientes)) return false;
      var llaveNueva = obtenerLlaveComprobante(itemNuevo, rucCliente);
      if (!llaveNueva) return false;
      var cli = db.clientes.find(function (c) { return String(c.ident) === String(rucCliente); });
      if (!cli) return false;
      var colecciones = ['ventas', 'facturas', 'compras', 'gastos', 'retenciones', 'notasCredito'];
      for (var i = 0; i < colecciones.length; i++) {
        var lista = (cli[colecciones[i]] || []).concat((cli.contData && cli.contData[colecciones[i]]) || []);
        for (var j = 0; j < lista.length; j++) {
          if (obtenerLlaveComprobante(lista[j], rucCliente) === llaveNueva) return true;
        }
      }
      return false;
    }
  };
})();