/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* blindaje-auditado-v2.js  (ENTORNO DE PRUEBAS · NO PRODUCCIÓN)
 * Base: js/parches/blindaje-auditado.js (original intacto).
 * P1 (H-01/H-13): sin borrado físico; duplicados -> cli.cuarentena (solo-anexar, hash encadenado).
 *     Asientos/movimientos: solo copia idéntica byte a byte.
 * P2 (H-03/H-08): llave compuesta de 5 campos (RUC_Emisor+Tipo+Estab+PtoEmi+Secuencial),
 *     sin valores por defecto; clave de acceso de 49 dígitos validada (numérica, fecha, ambiente,
 *     dígito verificador módulo 11); la clave válida se reduce a la MISMA llave de 5 campos, de modo
 *     que XML (clave) y TXT/manual (número) del mismo documento colisionan correctamente.
 *     Registros incompletos/inválidos: NO se cuarentenan ni se borran; se listan para revisión
 *     y se rechazan en el ingreso (validarIngreso).
 * SUPUESTOS A CONFIRMAR (Agente 1/6): estructura de la clave y regla del dígito verificador según la
 *     ficha técnica vigente del SRI; esquema de datos del ERP (campos de emisor por colección).
 * Pendiente: P4 mueve ESTRUCTURA_CA, TIPOS_DOC e INACTIVIDAD a parametros_sri.json (H-07).
 */
(function () {
  'use strict';

  var INACTIVIDAD_MAX_MS = 20 * 60 * 1000; // P4: leer de parametros_sri.json
  var ultimaActividad = Date.now();
  var VERSION = 'blindaje-v2.2-params-lista-blanca';

  var COL_COMPROBANTES = ['ventas', 'facturas', 'compras', 'gastos', 'retenciones', 'notasCredito'];
  var COL_CONTABLES = ['asientos', 'movimientos'];
  /* Colecciones donde el emisor es el propio contribuyente (documentos emitidos). */
  var COL_EMITIDOS = { ventas: 1, facturas: 1, notasCredito: 1 };
  /* Colecciones donde el emisor es el proveedor (documentos recibidos). */
  var COL_RECIBIDOS = { compras: 1, gastos: 1 };

  /* P4: mover a parametros_sri.json (validacion_clave_acceso_49). */
  var TIPOS_DOC = { factura: '01', liquidaciondecompra: '03', notadecredito: '04', notacredito: '04', notadedebito: '05', notadebito: '05', guiaderemision: '06', guiaremision: '06', comprobantederetencion: '07', retencion: '07' };

  function avisar(msg, esError) {
    try { if (typeof toast === 'function') toast(msg, !!esError); } catch (e) {}
  }

  function usuarioActual() {
    try { return typeof curUser !== 'undefined' && curUser ? String(curUser) : 'sistema'; } catch (e) { return 'sistema'; }
  }

  /* ============================================================================
   * 0. PARÁMETROS (JSON externo) + LISTA BLANCA DE localStorage  (P3-P5, H-02/H-07/H-11)
   *  - Lee window.JAVTEFA_PARAMS_URL o 'parametros_sri.json'. Si falla o no valida, conserva los
   *    valores por defecto del código (inactividad 20 min) y deja el aviso en estadoParametros().
   *  - Lista blanca: 'auditoria' (por defecto) solo registra claves fuera de lista;
   *    'bloquear' las rechaza. Pasar a 'bloquear' solo tras revisar localStorageNoPermitidas().
   *  - Limitación: el espejo en claro nace en storage.js (mirrorSet); la corrección de raíz
   *    requiere un storage-v2.js (copia) y auditoría aparte.
   * ============================================================================ */
  var PARAMS = null;
  var PARAMS_ESTADO = { cargado: false, errores: [], avisos: [] };
  var LS_MODO = 'auditoria';
  var LS_LISTA_BLANCA = [];
  var LS_NO_PERMITIDAS = {};

  function bitSeguro(msg) { try { if (typeof bit === 'function') bit(msg, usuarioActual()); } catch (e) {} }

  function validarParametros(p) {
    var err = [], av = [];
    function num(v) { return typeof v === 'number' && isFinite(v); }
    if (!p || typeof p !== 'object') return { errores: ['Archivo de parámetros vacío o inválido'], avisos: [] };
    var t = p.tributario_sri || {}, l = p.laboral_iess || {}, s = p.seguridad_lopdp || {};
    if (!num(t.iva_general) || t.iva_general < 0 || t.iva_general > 100) err.push('iva_general inválido');
    if (!num(t.bancarizacion_minimo_usd) || t.bancarizacion_minimo_usd <= 0) err.push('bancarizacion_minimo_usd inválido');
    if (!num(l.sbu_2026_usd) || l.sbu_2026_usd <= 0) err.push('sbu_2026_usd inválido');
    if (!num(s.retencion_documental_anos) || s.retencion_documental_anos < 7) err.push('retencion_documental_anos debe ser >= 7');
    if (!num(s.inactividad_max_minutos) || s.inactividad_max_minutos < 1 || s.inactividad_max_minutos > 20) err.push('inactividad_max_minutos debe estar entre 1 y 20');
    if (s.bloqueo_borrado_fisico !== true) err.push('bloqueo_borrado_fisico debe ser true');
    if (s.validacion_clave_acceso_49 !== true) err.push('validacion_clave_acceso_49 debe ser true');
    if (s.localstorage_modo && s.localstorage_modo !== 'auditoria' && s.localstorage_modo !== 'bloquear') err.push('localstorage_modo inválido');
    if (s.localstorage_lista_blanca != null && !Array.isArray(s.localstorage_lista_blanca)) err.push('localstorage_lista_blanca debe ser arreglo');
    (function recorrer(o, ruta) {
      if (!o || typeof o !== 'object' || Array.isArray(o)) return;
      if (typeof o.estado === 'string') {
        var pend = /^(PENDIENTE|CONFLICTO)/i.test(o.estado);
        if (pend && o.activo === true) err.push(ruta + ': estado ' + o.estado + ' no puede estar activo');
        if (/^(PENDIENTE|CONFLICTO|verificar)/i.test(o.estado)) av.push(ruta + ' [' + o.estado + ']');
        if (o.activo === true && !pend && !o.base_legal && !o.nota && !o.resolucion && ruta.indexOf('tope_usd') < 0 && ruta.indexOf('2026') < 0) av.push(ruta + ': sin base legal');
      }
      Object.keys(o).forEach(function (k) { recorrer(o[k], ruta ? ruta + '.' + k : k); });
    })(p, '');
    return { errores: err, avisos: av };
  }

  function aplicarParametros(p) {
    var v = validarParametros(p);
    PARAMS_ESTADO = { cargado: false, errores: v.errores, avisos: v.avisos };
    if (v.errores.length) {
      bitSeguro('Parámetros SRI rechazados (' + v.errores.length + '): ' + v.errores.slice(0, 3).join(' ; '));
      return false;
    }
    PARAMS = p;
    INACTIVIDAD_MAX_MS = Math.min(p.seguridad_lopdp.inactividad_max_minutos, 20) * 60 * 1000;
    var td = p.tributario_sri && p.tributario_sri.tipos_documento;
    if (td && typeof td === 'object') Object.keys(td).forEach(function (k) { TIPOS_DOC[k] = String(td[k]); });
    LS_MODO = p.seguridad_lopdp.localstorage_modo || 'auditoria';
    LS_LISTA_BLANCA = (p.seguridad_lopdp.localstorage_lista_blanca || []).map(String);
    PARAMS_ESTADO.cargado = true;
    return true;
  }

  function cargarParametros(url) {
    var ruta = url || window.JAVTEFA_PARAMS_URL || 'parametros_sri.json';
    if (typeof fetch !== 'function') { PARAMS_ESTADO.errores = ['fetch no disponible; se usan valores por defecto']; return Promise.resolve(false); }
    return fetch(ruta, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(aplicarParametros)
      .catch(function (e) {
        PARAMS_ESTADO = { cargado: false, errores: ['No se pudo cargar ' + ruta + ': ' + (e && e.message)], avisos: [] };
        bitSeguro('Parámetros SRI no cargados; se usan valores por defecto del código');
        return false;
      });
  }

  try {
    var lsSetOriginal = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === window.localStorage) {
        var clave = String(k);
        var permitida = LS_LISTA_BLANCA.some(function (pre) { return clave.indexOf(pre) === 0; });
        if (!permitida) {
          LS_NO_PERMITIDAS[clave] = (LS_NO_PERMITIDAS[clave] || 0) + 1;
          if (LS_MODO === 'bloquear') { console.warn('blindaje: localStorage bloqueado para clave fuera de lista blanca:', clave); return; }
        }
      }
      return lsSetOriginal.apply(this, arguments);
    };
  } catch (e) { console.warn('blindaje: no se pudo instalar la lista blanca de localStorage', e); }

  /* ============================================================================
   * 1A. CLAVE DE ACCESO SRI (49 dígitos)
   *   ddmmaaaa(8) tipoComp(2) RUC(13) ambiente(1) estab(3) ptoEmi(3) secuencial(9)
   *   códigoNumérico(8) tipoEmisión(1) dígitoVerificador(1)
   * ============================================================================ */
  function dvModulo11(base48) {
    var suma = 0, peso = 2;
    for (var i = base48.length - 1; i >= 0; i--) {
      suma += parseInt(base48.charAt(i), 10) * peso;
      peso = peso === 7 ? 2 : peso + 1;
    }
    var dv = 11 - (suma % 11);
    if (dv === 11) dv = 0;
    else if (dv === 10) dv = 1;
    return dv;
  }

  function analizarClaveAcceso(ca) {
    ca = String(ca == null ? '' : ca);
    if (!/^\d{49}$/.test(ca)) return { ok: false, motivo: 'La clave de acceso debe tener exactamente 49 dígitos numéricos (sin letras, espacios ni símbolos)' };
    var d = +ca.substr(0, 2), m = +ca.substr(2, 2), y = +ca.substr(4, 4);
    var f = new Date(y, m - 1, d);
    if (!(y >= 2000 && f.getFullYear() === y && f.getMonth() === m - 1 && f.getDate() === d)) return { ok: false, motivo: 'Fecha inválida dentro de la clave de acceso' };
    var amb = ca.charAt(23);
    if (amb !== '1' && amb !== '2') return { ok: false, motivo: 'Tipo de ambiente inválido en la clave de acceso' };
    if (dvModulo11(ca.substr(0, 48)) !== +ca.charAt(48)) return { ok: false, motivo: 'Dígito verificador (módulo 11) no coincide' };
    return { ok: true, tipo: ca.substr(8, 2), ruc: ca.substr(10, 13), estab: ca.substr(24, 3), pto: ca.substr(27, 3), sec: ca.substr(30, 9) };
  }

  /* ============================================================================
   * 1B. LLAVE COMPUESTA DE 5 CAMPOS (sin valores por defecto)
   * ============================================================================ */
  function padL(s, n) { s = String(s || '').replace(/\D/g, ''); while (s.length < n) s = '0' + s; return s; }

  function normTipo(v) {
    var s = String(v == null ? '' : v).trim();
    if (/^\d{1,2}$/.test(s)) return padL(s, 2);
    var k = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
    return TIPOS_DOC[k] || '';
  }

  function parseSerie(item) {
    if (item.establecimiento != null && item.puntoEmision != null && item.secuencial != null) {
      var e = String(item.establecimiento).replace(/\D/g, ''), p = String(item.puntoEmision).replace(/\D/g, ''), s = String(item.secuencial).replace(/\D/g, '');
      if (e && p && s && e.length <= 3 && p.length <= 3 && s.length <= 9) return { estab: padL(e, 3), pto: padL(p, 3), sec: padL(s, 9) };
    }
    var num = String(item.numero || item.numDoc || item.factura || '').trim();
    var m = /^(\d{1,3})-(\d{1,3})-(\d{1,9})$/.exec(num);
    if (m) return { estab: padL(m[1], 3), pto: padL(m[2], 3), sec: padL(m[3], 9) };
    var dig = num.replace(/\D/g, '');
    if (/^\d{15}$/.test(num) || (dig.length === 15 && !/[^\d\-\s.]/.test(num))) return { estab: dig.substr(0, 3), pto: dig.substr(3, 3), sec: dig.substr(6, 9) };
    return null; // incompleto: NO se asume establecimiento/punto
  }

  function rucEmisorDe(item, rucPropietario, col) {
    var exp = String(item.rucEmisor || item.emisorRuc || '').replace(/\D/g, '');
    if (exp) return exp;
    if (COL_EMITIDOS[col]) return String(rucPropietario || '').replace(/\D/g, '');
    if (COL_RECIBIDOS[col]) return String(item.proveedorRuc || item.ruc || '').replace(/\D/g, '');
    return ''; // retenciones u otras: emisor ambiguo -> exigir rucEmisor explícito
  }

  function llave5(ruc, tipo, estab, pto, sec) { return 'SRI5:' + ruc + '|' + tipo + '|' + estab + '|' + pto + '|' + sec; }

  /* Devuelve {estado:'OK'|'INCOMPLETO'|'CA_INVALIDA'|'INCONSISTENTE', llave, motivo}. */
  function analizarComprobante(item, rucPropietario, col) {
    if (!item || typeof item !== 'object') return { estado: 'INCOMPLETO', llave: '', motivo: 'Registro no válido' };

    var caExp = String(item.claveAcceso || item.clave_acceso || '').trim();
    var caAlt = String(item.autorizacion || item.clave || '').trim();
    var ca = caExp || (/^\d{49}$/.test(caAlt) ? caAlt : '');   // autorización antigua (10/37 dígitos) se ignora

    var porCampos = null;
    var ruc = rucEmisorDe(item, rucPropietario, col), tipo = normTipo(item.codDoc || item.tipoDoc || item.tipo), serie = parseSerie(item);
    if (/^\d{10}(\d{3})?$/.test(ruc) && tipo && serie) porCampos = llave5(ruc, tipo, serie.estab, serie.pto, serie.sec);

    if (ca) {
      var r = analizarClaveAcceso(ca);
      if (!r.ok) return { estado: 'CA_INVALIDA', llave: '', motivo: r.motivo };
      var porCA = llave5(r.ruc, r.tipo, r.estab, r.pto, r.sec);
      if (porCampos && porCampos !== porCA) return { estado: 'INCONSISTENTE', llave: '', motivo: 'La clave de acceso no coincide con RUC/tipo/número del registro' };
      return { estado: 'OK', llave: porCA, motivo: '' };
    }
    if (porCampos) return { estado: 'OK', llave: porCampos, motivo: '' };
    var falta = [];
    if (!/^\d{10}(\d{3})?$/.test(ruc)) falta.push('RUC emisor');
    if (!tipo) falta.push('tipo de comprobante (código SRI)');
    if (!serie) falta.push('establecimiento-punto-secuencial');
    return { estado: 'INCOMPLETO', llave: '', motivo: 'Falta: ' + falta.join(', ') };
  }

  function obtenerLlaveComprobante(item, rucPropietario, col) {
    return analizarComprobante(item, rucPropietario, col).llave;
  }

  /* Llave para asientos/movimientos: solo copia exacta del registro completo. */
  function llaveExacta(item) {
    try { return 'EXACTO:' + JSON.stringify(item); } catch (e) { return ''; }
  }

  /* ============================================================================
   * 2. CUARENTENA INMUTABLE CON TRAZA (sin borrado físico)
   * ============================================================================ */
  function hashTraza(str) { /* cyrb53: integridad casual, no criptográfico */
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function congelarProfundo(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) { congelarProfundo(o[k]); });
    }
    return o;
  }

  function enviarACuarentena(cli, ambito, col, reg, llave, motivo, original, estadoEntrada) {
    if (!Array.isArray(cli.cuarentena)) cli.cuarentena = [];
    var q = cli.cuarentena;
    var prev = q.length ? String(q[q.length - 1].hash || 'GENESIS') : 'GENESIS';
    var entrada = {
      seq: q.length + 1,
      fecha: new Date().toISOString(),
      usuario: usuarioActual(),
      ambito: ambito,
      coleccion: col,
      estado: estadoEntrada || 'DUPLICADO_BLOQUEADO',
      motivo: motivo,
      llave: llave,
      enlaceOriginal: original && original.id != null ? String(original.id) : null,
      registro: JSON.parse(JSON.stringify(reg)),
      versionBlindaje: VERSION,
      hashPrev: prev
    };
    entrada.hash = hashTraza(prev + '|' + JSON.stringify(entrada));
    q.push(congelarProfundo(entrada));
    return entrada;
  }

  function separarYCuarentenar(arr, cli, ambito, col, ruc, modo, contador) {
    if (!Array.isArray(arr)) return arr;
    var vistos = {};
    var activos = [];
    for (var i = 0; i < arr.length; i++) {
      var reg = arr[i];
      if (!reg || typeof reg !== 'object') { activos.push(reg); continue; }
      var llave;
      if (modo === 'exacto') {
        llave = llaveExacta(reg);
      } else {
        var an = analizarComprobante(reg, ruc, col);
        if (an.estado !== 'OK') { contador.revisar++; activos.push(reg); continue; } // no se borra ni se cuarentena
        llave = an.llave;
      }
      if (llave && vistos[llave] !== undefined) {
        enviarACuarentena(cli, ambito, col, reg, llave,
          modo === 'exacto' ? 'Copia idéntica de registro contable' : 'Comprobante duplicado (llave de 5 campos / clave de acceso)',
          vistos[llave]);
        contador.bloqueados++;
        contador.detalle.push(col + ':' + llave);
        continue;
      }
      if (llave) vistos[llave] = reg;
      activos.push(reg);
    }
    return activos;
  }

  function sanearDuplicadosERP(silencioso) {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.clientes)) return 0;
    var contador = { bloqueados: 0, revisar: 0, detalle: [] };

    db.clientes.forEach(function (cli) {
      if (!cli || typeof cli !== 'object') return;
      var ruc = String(cli.ident || '');
      [['cliente', cli], ['contData', cli.contData]].forEach(function (par) {
        var ambito = par[0], cont = par[1];
        if (!cont || typeof cont !== 'object') return;
        COL_COMPROBANTES.forEach(function (col) {
          if (Array.isArray(cont[col])) cont[col] = separarYCuarentenar(cont[col], cli, ambito, col, ruc, 'comprobante', contador);
        });
        COL_CONTABLES.forEach(function (col) {
          if (Array.isArray(cont[col])) cont[col] = separarYCuarentenar(cont[col], cli, ambito, col, ruc, 'exacto', contador);
        });
      });
    });

    if (contador.bloqueados > 0) {
      var msg = 'Anti-Duplicados SRI: ' + contador.bloqueados + ' registro(s) enviado(s) a CUARENTENA (sin borrado) · ' + contador.detalle.slice(0, 5).join(' ; ');
      try { if (typeof bit === 'function') bit(msg, usuarioActual()); } catch (e) {}
      if (!silencioso) avisar(msg, true);
    }
    return contador.bloqueados;
  }

  function clientePorRuc(ruc) {
    return (typeof db !== 'undefined' && db && Array.isArray(db.clientes))
      ? db.clientes.find(function (c) { return String(c.ident) === String(ruc); }) : null;
  }

  function verificarCadena(ruc) {
    var cli = clientePorRuc(ruc);
    if (!cli || !Array.isArray(cli.cuarentena)) return { ok: true, total: 0 };
    var prev = 'GENESIS';
    for (var i = 0; i < cli.cuarentena.length; i++) {
      var e = cli.cuarentena[i];
      var copia = JSON.parse(JSON.stringify(e));
      var hashGuardado = copia.hash;
      delete copia.hash;
      if (copia.hashPrev !== prev || hashTraza(prev + '|' + JSON.stringify(copia)) !== hashGuardado) {
        return { ok: false, total: cli.cuarentena.length, falloEnSeq: e.seq };
      }
      prev = hashGuardado;
    }
    return { ok: true, total: cli.cuarentena.length };
  }

  /* Lista (solo lectura) los comprobantes que no pudieron validarse, para revisión del contador. */
  function auditarIncompletos(ruc) {
    var cli = clientePorRuc(ruc), salida = [];
    if (!cli) return salida;
    [cli, cli.contData].forEach(function (cont) {
      if (!cont) return;
      COL_COMPROBANTES.forEach(function (col) {
        (cont[col] || []).forEach(function (reg) {
          var an = analizarComprobante(reg, String(cli.ident || ''), col);
          if (an.estado !== 'OK') salida.push({ coleccion: col, id: reg && reg.id != null ? reg.id : null, estado: an.estado, motivo: an.motivo });
        });
      });
    });
    return salida;
  }

  /* ============================================================================
   * 3. ENVOLTURA SEGURA SOBRE GUARDADO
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
   * 4. CONTROL DE INACTIVIDAD (sin cambios; H-10 pendiente)
   * ============================================================================ */
  function iniciarControlInactividad() {
    ['click', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () { ultimaActividad = Date.now(); }, { passive: true });
    });

    setInterval(function () {
      var sesionActiva = sessionStorage.getItem('jv5_s') === '1';
      if (!sesionActiva) return;
      if (Date.now() - ultimaActividad > INACTIVIDAD_MAX_MS) {
        try { if (typeof bit === 'function') bit('Cierre automático por inactividad (LOPDP 20m)', usuarioActual()); } catch (e) {}
        try { sessionStorage.clear(); } catch (e) {}
        avisar('Sesión cerrada por seguridad tras 20 minutos de inactividad', true);
        setTimeout(function () { location.reload(); }, 1500);
      }
    }, 30000);
  }

  /* delCompra: anulación con contra-asiento. La compra pasa a contData.comprasAnuladas (nunca se pierde). */
  window.addEventListener('load', function () {
    var borrar = window.delCompra, nuevoId = window.nId;
    if (typeof nuevoId === 'function') window.nId = function (a) {   // no reutilizar ids de compras anuladas
      var n = nuevoId.apply(this, arguments), c = typeof activeCli !== 'undefined' && activeCli && activeCli.contData;
      if (c && a === c.compras) (c.comprasAnuladas || []).forEach(function (x) { if (+x.id >= n) n = +x.id + 1; });
      return n;
    };
    if (typeof borrar !== 'function') return;
    window.delCompra = function (id) {
      var d = typeof activeCli !== 'undefined' && activeCli && activeCli.contData;
      var es = function (x) { return x && String(x.id) === String(id); };
      var g = d && (d.compras || []).filter(es)[0];
      if (!g) return;
      if (typeof revertirAsientos !== 'function') { avisar('Anulación bloqueada: falta revertirAsientos', true); return; }
      var copia = JSON.parse(JSON.stringify(g)), antes = (d.asientos || []).slice(), res = borrar.apply(this, arguments);
      if ((d.compras || []).some(es)) return res;   // cancelado
      antes.forEach(function (a) { if (d.asientos.indexOf(a) < 0) d.asientos.push(a); });
      revertirAsientos(function (a) { return a.id === copia.asientoId || a.ref === 'compra-' + copia.id; }, 'anulación compra ' + (copia.num || ''));
      copia.estado = 'ANULADA'; copia.anuladaEn = new Date().toISOString(); copia.anuladaPor = usuarioActual();
      (d.comprasAnuladas = d.comprasAnuladas || []).push(copia);
      bitSeguro('Compra anulada (sin borrado) ' + (copia.num || copia.id));
      if (typeof sv === 'function') sv();
      return res;
    };
  });

  iniciarControlInactividad();
  cargarParametros();

  /* ============================================================================
   * 5. API PÚBLICA (cuarentena: solo lectura)
   * ============================================================================ */
  window.JAVTEFA_BLINDAJE = {
    version: VERSION,
    cargarParametros: cargarParametros,
    aplicarParametros: aplicarParametros,   // permite cargar el JSON desde un objeto (p. ej. file:// sin fetch)
    validarParametros: validarParametros,
    /* Intento de importar un duplicado: NO se agrega al ERP; queda su copia en la cuarentena inmutable. */
    registrarIntentoDuplicado: function (ruc, rec, col, motivo) {
      var cli = clientePorRuc(ruc); if (!cli) return { ok: false, motivo: 'Cliente no encontrado' };
      col = col || 'compras';
      var an = analizarComprobante(rec, ruc, col), cont = cli.contData || {}, orig = null;
      if (an.llave) (cont[col] || []).forEach(function (x) { if (!orig && analizarComprobante(x, ruc, col).llave === an.llave) orig = x; });
      var e = enviarACuarentena(cli, 'intento_ingreso', col, rec, an.llave || '', motivo || 'Intento de importar comprobante duplicado', orig, 'DUPLICADO_BLOQUEADO');
      bitSeguro('Anti-Duplicados SRI: intento de importación duplicada enviado a CUARENTENA seq ' + e.seq);
      return { ok: true, seq: e.seq, hash: e.hash, enlaceOriginal: e.enlaceOriginal };
    },
    /* Solicitud de borrado: NUNCA borra. Deja el registro intacto y anota una copia en la cuarentena. */
    bloquearBorrado: function (ruc, col, id, motivo) {
      var cli = clientePorRuc(ruc); if (!cli) return { ok: false, bloqueado: true, motivo: 'Cliente no encontrado' };
      var reg = ((cli.contData || {})[col] || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (!reg) return { ok: false, bloqueado: true, motivo: 'Registro no encontrado' };
      var e = enviarACuarentena(cli, 'solicitud_borrado', col, reg, 'ID:' + id, motivo || 'Solicitud de borrado bloqueada (retención 7 años, sin borrado físico)', reg, 'BORRADO_BLOQUEADO');
      bitSeguro('Borrado físico BLOQUEADO en ' + col + ' · cuarentena seq ' + e.seq);
      return { ok: false, bloqueado: true, motivo: 'Borrado físico prohibido: use anulación lógica con bitácora', seq: e.seq };
    },
    parametros: function () { return PARAMS; },
    estadoParametros: function () { return JSON.parse(JSON.stringify(PARAMS_ESTADO)); },
    localStorageNoPermitidas: function () { return JSON.parse(JSON.stringify(LS_NO_PERMITIDAS)); },
    analizarClaveAcceso: analizarClaveAcceso,
    analizarComprobante: analizarComprobante,
    llaveComprobante: obtenerLlaveComprobante,
    sanearAhora: function () { return sanearDuplicadosERP(false); },
    cuarentena: function (ruc) { var c = clientePorRuc(ruc); return c && Array.isArray(c.cuarentena) ? c.cuarentena.slice() : []; },
    verificarCadenaCuarentena: verificarCadena,
    auditarIncompletos: auditarIncompletos,
    existeComprobante: function (rucCliente, itemNuevo, col) {
      var cli = clientePorRuc(rucCliente);
      if (!cli) return false;
      var cols = col ? [col] : COL_COMPROBANTES;
      var llaveNueva = obtenerLlaveComprobante(itemNuevo, rucCliente, col || (itemNuevo && itemNuevo._col) || cols[0]);
      if (!llaveNueva) return false;
      for (var i = 0; i < COL_COMPROBANTES.length; i++) {
        var c = COL_COMPROBANTES[i];
        var lista = (cli[c] || []).concat((cli.contData && cli.contData[c]) || []);
        for (var j = 0; j < lista.length; j++) {
          if (obtenerLlaveComprobante(lista[j], rucCliente, c) === llaveNueva) return true;
        }
      }
      return false;
    },
    /* Control de ingreso (XML/TXT/manual): rechaza clave inválida, comprobante incompleto o duplicado. */
    validarIngreso: function (rucCliente, itemNuevo, col) {
      var an = analizarComprobante(itemNuevo, rucCliente, col);
      if (an.estado !== 'OK') return { aceptar: false, motivo: an.motivo, estado: an.estado };
      if (this.existeComprobante(rucCliente, itemNuevo, col)) return { aceptar: false, motivo: 'Comprobante duplicado', estado: 'DUPLICADO', llave: an.llave };
      return { aceptar: true, estado: 'OK', llave: an.llave };
    }
  };
})();
