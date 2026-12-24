/* js/archivador-sri-v2.js · Doble flujo para comprobantes de JAVTEFA Conector SRI:
   (1) INGRESO al ERP: registro interno por cliente (IndexedDB 'reg:<ident>' + evento 'jv:sri-comprobantes' + hook opcional) para registros y auditoría; funciona aunque la carpeta de disco no esté autorizada.
   (2) ARCHIVO 7 años en DECLARACIONES SRI: <Carpeta cliente>\<Año>\<rama por tipo y dirección>\<mes en minúsculas>\<xml | ride | txt>, con MANIFIESTO_INTEGRIDAD.json en cada mes.
       01 facturas emitidas|recibidas · 03 liquidacion de compras emitidas · 04 notas de credito emitidas|recibidas · 05 notas de debito emitidas|recibidas
       06 guias de remision emitidas|recibidas · 07 comprobantes de retencion emitidos|recibidos. Emitido si el RUC emisor es el del cliente; recibido si el cliente es el receptor.
       Lo ya archivado con la estructura anterior se queda donde está (no se mueve ni se duplica). Códigos desconocidos y liquidaciones recibidas → PENDIENTES_CLASIFICAR.
   Carpeta del cliente: maestro del ERP por RUC → coincidencia inteligente con subcarpetas reales → carpeta nueva solo si no hay ninguna.
   Si al llegar un lote la carpeta raíz no está vinculada o autorizada, se muestra un aviso con botón para elegirla; el lote queda en cola (IndexedDB) y se archiva al instante. La clave de acceso (49 dígitos) es el identificador único: si ya está en xml, ride o txt, en esa carpeta no se crea otra copia ni versión. Nunca borra; solo reescribe un archivo vacío o corrupto (< 100 bytes).
   Recepción: escucha 'XML_LOTE' en fase de captura (no la corta el stopImmediatePropagation de comprobantes-sri-completos.js) y expone window.JV_SRI_ARCHIVADOR.recibirLote(lote) para importaciones manuales; lotes dejados en window.__JV_SRI_LOTES se recogen solos.
   Respaldo: cada XML 03-07 (y su RIDE PDF) del cliente se conserva en IndexedDB ('fuente:<ident>'); el botón «Archivar en DECLARACIONES SRI» los archiva retroactivamente junto con los XML que elija el usuario. */
(function () {
  'use strict';
  var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MAPA = 'jv_carpetas_sri', MAN = 'MANIFIESTO_INTEGRIDAD.json', pend = [], vistos = {}, ocupado = false, espera = 0, firma = '', aviso = null, campo = null, info = { ajenos: [], sinCarpeta: false, sinPermiso: false };
  var TIPOS = { '01': ['Factura', 'FAC'], '03': ['Liquidación de compra', 'LC'], '04': ['Nota de crédito', 'NC'], '05': ['Nota de débito', 'ND'], '06': ['Guía de remisión', 'GR'], '07': ['Retención', 'RET'] };
  /* Carpetas del año por codDoc y dirección */
  var RAMAS = {
    '01': { emitidas: 'facturas emitidas', recibidas: 'facturas recibidas' },
    '03': { emitidas: 'liquidacion de compras emitidas' },
    '04': { emitidas: 'notas de credito emitidas', recibidas: 'notas de credito recibidas' },
    '05': { emitidas: 'notas de debito emitidas', recibidas: 'notas de debito recibidas' },
    '06': { emitidas: 'guias de remision emitidas', recibidas: 'guias de remision recibidas' },
    '07': { emitidas: 'comprobantes de retencion emitidos', recibidas: 'comprobantes de retencion recibidos' }
  };
  /* Carpetas que usaron versiones anteriores: solo se consultan, para no duplicar lo ya archivado */
  function ramasAnteriores(tp, rol) {
    if (tp === '01') return [];
    var l = ['facturas ' + rol];
    if (tp === '03') l.push('liquidaciones de compra ' + rol);
    if (tp === '07') l.push('retenciones ' + rol, 'retenciones ' + rol.replace(/as$/, 'os'));
    return l;
  }
  var CAB = ['RUC_EMISOR', 'RAZON_SOCIAL_EMISOR', 'TIPO_COMPROBANTE', 'SERIE_COMPROBANTE', 'CLAVE_ACCESO', 'FECHA_AUTORIZACION', 'FECHA_EMISION', 'IDENTIFICACION_RECEPTOR', 'VALOR_SIN_IMPUESTOS', 'IVA', 'IMPORTE_TOTAL', 'NUMERO_DOCUMENTO_MODIFICADO'], ingeridos = {};
  function dig(s) { return String(s || '').replace(/\D/g, ''); }
  function fila2txt(f) { return f.map(function (v) { return String(v).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }
  function cli() {
    var c = (typeof window.getCli === 'function' && window.getCli()) || (typeof activeCli !== 'undefined' && activeCli) || null;
    return c && !c.ident && c.ruc ? Object.assign({}, c, { ident: c.ruc }) : c;
  }
  function say(m, er) { try { toast(esc(m), er); } catch (e) { console.log(m); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function limpio(s) { return String(s || '').replace(/[<>:"\/\\|?*\x00-\x1f]/g, ' ').replace(/[. ]+$/, '').trim(); }
  function mapa() { try { return JSON.parse(localStorage.getItem(MAPA)) || {}; } catch (e) { return {}; } }
  function recordar(id, n) { var m = mapa(); m[id] = n; localStorage.setItem(MAPA, JSON.stringify(m)); }
  /* Elemento de cola: Uint8Array (formato anterior) o { b: XML, pdf: RIDE, linea: fila TXT, cab: cabecera TXT } */
  function bytesDe(it) { return it instanceof Uint8Array ? it : it.b; }
  function pdfBytes(s) { /* base64 → Uint8Array; solo si realmente es un PDF (%PDF) */
    if (typeof s !== 'string' || !s) return null;
    try { var t = atob(s), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u[0] === 0x25 && u[1] === 0x50 && u[2] === 0x44 && u[3] === 0x46 ? u : null; } catch (e) { return null; }
  }

  /* Carpeta raíz persistida en IndexedDB */
  function kv(k, v) {
    return new Promise(function (res, rej) {
      var o = indexedDB.open('javtefa_archivador', 1);
      o.onupgradeneeded = function () { o.result.createObjectStore('h'); };
      o.onerror = function () { rej(o.error); };
      o.onsuccess = function () {
        var tx = o.result.transaction('h', 'readwrite'), s = tx.objectStore('h'), r = v === undefined ? s.get(k) : s.put(v, k);
        tx.oncomplete = function () { o.result.close(); res(v === undefined ? r.result : v); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
      };
    });
  }
  function idb(valor) { return kv('raiz', valor); }
  /* Cola de lotes pendientes: sobrevive a recargas hasta que se archiven. */
  var listo = kv('pend').then(function (p) { if (Array.isArray(p)) pend = p.concat(pend); }).catch(function () {});
  function guardarCola() { return kv('pend', pend).catch(function (e) { say('No se pudo guardar la cola de lotes pendientes: ' + e.message, true); }); }
  async function vincular() {
    if (!window.showDirectoryPicker) throw new Error('Use Chrome o Edge (File System Access API).');
    var h = await showDirectoryPicker({ id: 'sri', mode: 'readwrite' });
    if (h.name.toUpperCase() !== 'DECLARACIONES SRI' && !confirm('Eligió «' + h.name + '», no «DECLARACIONES SRI». ¿Usarla de todos modos?')) return null;
    await idb(h); say('Carpeta vinculada: ' + h.name); return h;
  }
  async function permitido(h) { return !!h && (await h.queryPermission({ mode: 'readwrite' })) === 'granted'; }

  /* Cliente → carpeta: 1) maestro del ERP por RUC, 2) coincidencia inteligente con subcarpetas reales, 3) carpeta nueva solo si no hay ninguna */
  var TRATO = /^(sr|sra|srta|sres|srs|ing|lic|dr|dra|don|dona|abg|econ|arq|cpa|mgs|msc|tlgo|ab|eco|prof)$/;
  function palabras(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/)
      .filter(function (p) { return p.length > 1 && !TRATO.test(p); });
  }
  function maestro(id, c) { /* nombre de carpeta configurado para ese RUC (mapa guardado, ficha del cliente, maestro de clientes del ERP o hook) */
    var m = mapa(), n = m[id] || m[id.slice(0, 10)] || '', campos = ['carpetaSri', 'carpeta_sri', 'carpetaSRI', 'carpeta'];
    var de = function (o) { if (o) for (var i = 0; i < campos.length; i++) if (typeof o[campos[i]] === 'string' && limpio(o[campos[i]])) return limpio(o[campos[i]]); return ''; };
    if (!n && c && dig(c.ident).slice(0, 10) === id.slice(0, 10)) n = de(c);
    if (!n) try {
      var lst = window.clientes || (typeof clientes !== 'undefined' ? clientes : null), arr = lst ? (Array.isArray(lst) ? lst : Object.keys(lst).map(function (k) { return lst[k]; })) : [];
      for (var i = 0; i < arr.length && !n; i++) { var q = arr[i] || {}; if (dig(q.ident || q.ruc || q.cedula || q.identificacion).slice(0, 10) === id.slice(0, 10)) n = de(q); }
    } catch (e) {}
    if (!n && typeof window.JAVTEFA_ERP_carpetaPorRuc === 'function') try { n = limpio(window.JAVTEFA_ERP_carpetaPorRuc(id) || ''); } catch (e) {}
    return n;
  }
  async function carpetaCliente(raiz, c, r) {
    var id = dig(c.ident), m = mapa(), g = maestro(id, c);
    if (g) { if (r) r.carpeta = g; return raiz.getDirectoryHandle(g, { create: true }); }
    var dirs = [], ocup = Object.keys(m).filter(function (k) { return k !== id; }).map(function (k) { return m[k]; });
    for await (var e of raiz.values()) if (e.kind === 'directory' && ocup.indexOf(e.name) < 0 && !/^[.$]/.test(e.name) && e.name !== 'PENDIENTES_CLASIFICAR') dirs.push(e.name);
    var porId = dirs.filter(function (d) { return id.length >= 10 && d.indexOf(id.slice(0, 10)) >= 0; });
    var n = porId.length === 1 ? porId[0] : null, nueva = false;
    if (!n) { /* el nombre legal del SRI (APELLIDOS NOMBRES) contra el nombre corto de la carpeta («Sr. Inti Chico»): sin tratos, ≥2 palabras en común; gana la mejor y única */
      var mias = palabras(c.nombre).filter(function (x) { return x.length > 2; }), mejor = 0, emp = [];
      dirs.forEach(function (d) {
        var pd = palabras(d).filter(function (x) { return x.length > 2; }), com = pd.filter(function (x) { return mias.indexOf(x) >= 0; }).length;
        if (com < 2) return;
        var sc = com * 10 + (com === pd.length ? 5 : 0) - (pd.length - com);
        if (sc > mejor) { mejor = sc; emp = [d]; } else if (sc === mejor) emp.push(d);
      });
      if (emp.length === 1) n = emp[0];
      else if (emp.length > 1 && r) r.avisos.push('Varias carpetas coinciden con «' + c.nombre + '» (' + emp.join(', ') + '): se creó una nueva. Fije la correcta en el selector de carpeta del cliente.');
    }
    if (!n) { n = limpio(c.nombre); nueva = true; } /* ninguna coincide: cliente nuevo */
    if (!n) throw new Error('Sin carpeta asignada para ' + c.nombre);
    recordar(id, n);
    if (r) { r.carpeta = n; if (nueva) r.avisos.push('Carpeta nueva creada para ' + c.nombre + ': «' + n + '».'); }
    return raiz.getDirectoryHandle(n, { create: true });
  }

  function leer(bytes, c) {
    var parse = function (t) { return new DOMParser().parseFromString(t, 'text/xml'); };
    var val = function (n, t) { var x = n.getElementsByTagName(t)[0]; return x ? x.textContent.trim() : ''; };
    var tx = new TextDecoder().decode(bytes), d = parse(tx), estado = val(d, 'estado'), fAut = val(d, 'fechaAutorizacion');
    var inner = val(d, 'comprobante'), f = inner ? parse(inner) : d;
    var k = val(f, 'claveAcceso'), fe = val(f, 'fechaEmision').split('/');
    var tp = k.substr(8, 2), T = TIPOS[tp], okK = /^\d{49}$/.test(k);
    if (okK && tp === '06' && fe.length !== 3) fe = [k.substr(0, 2), k.substr(2, 2), k.substr(4, 4)]; /* la guía no trae fechaEmision: sale de la clave (ddmmaaaa) */
    if (!okK || (T && (fe.length !== 3 || !MES[fe[1] - 1]))) return { err: 'comprobante ilegible o tipo no archivable' };
    if (estado ? estado !== 'AUTORIZADO' : !f.getElementsByTagName('ds:Signature').length) return { err: 'sin autorización ni firma' };
    var yo = String(c.ident || '').replace(/\D/g, '').slice(0, 10), ruc = val(f, 'ruc');
    if (!T) { /* código desconocido: va a PENDIENTES_CLASIFICAR del cliente (emisor en la clave o RUC del cliente dentro del XML) */
      if (!(yo.length === 10 && (k.substr(10, 10) === yo || tx.indexOf(yo) >= 0))) return { err: 'pertenece a otro RUC' };
      return { pend: true, clave: k, tp: tp, base: limpio('COD' + tp + '_' + k) };
    }
    var C = { '03': ['identificacionProveedor', 'razonSocialProveedor'], '06': ['identificacionDestinatario', 'razonSocialDestinatario'], '07': ['identificacionSujetoRetenido', 'razonSocialSujetoRetenido'] }[tp] || ['identificacionComprador', 'razonSocialComprador'], comp = val(f, C[0]);
    /* La guía puede traer varios destinatarios: basta que el cliente sea uno de ellos */
    var receptores = tp === '06' ? Array.from(f.getElementsByTagName(C[0])).map(function (n) { return n.textContent.trim(); }) : [comp];
    var mio = function (v) { return yo.length === 10 && v.slice(0, 10) === yo; };
    var rol = mio(ruc) ? 'emitidas' : receptores.some(mio) ? 'recibidas' : null;
    if (!rol) return { err: 'pertenece a otro RUC' }; /* ni emisor ni receptor: nunca se archiva en este cliente */
    var iva = tp === '07' ? 0 : Array.from(f.getElementsByTagName(tp === '05' ? 'impuesto' : 'totalImpuesto')).filter(function (t) { return val(t, 'codigo') === '2'; })
      .reduce(function (s, t) { return s + Number(val(t, 'valor') || 0); }, 0);
    var serie = [val(f, 'estab'), val(f, 'ptoEmi'), val(f, 'secuencial')].join('-'), iso = fe[2] + '-' + fe[1] + '-' + fe[0];
    var det = tp === '07' ? Array.from(f.getElementsByTagName('impuesto')).map(function (x) { return ['', 'Cód. ' + val(x, 'codigoRetencion'), val(x, 'baseImponible'), val(x, 'valorRetenido')]; })
      : tp === '05' ? Array.from(f.getElementsByTagName('motivo')).map(function (x) { return ['', val(x, 'razon'), '', val(x, 'valor')]; })
      : Array.from(f.getElementsByTagName('detalle')).map(function (x) {
      return [val(x, 'cantidad'), val(x, 'descripcion'), val(x, 'precioUnitario'), val(x, 'precioTotalSinImpuesto')];
    });
    var total = tp === '07' ? Array.from(f.getElementsByTagName('impuesto')).reduce(function (s, t) { return s + Number(val(t, 'valorRetenido') || 0); }, 0).toFixed(2)
      : tp === '06' ? '0.00' : val(f, { '04': 'valorModificacion', '05': 'valorTotal' }[tp] || 'importeTotal');
    return { clave: k, tp: tp, iso: iso, rol: rol, anio: fe[2], mes: MES[fe[1] - 1],
      base: limpio(T[1] + '_' + iso + '_' + serie + '_' + k), det: det,
      fila: [ruc, val(f, 'razonSocial'), T[0], serie, k, fAut, fe.join('/'), comp, val(f, 'totalSinImpuestos') || '0.00', iva.toFixed(2), total, val(f, 'numDocModificado')],
      comprador: val(f, C[1]) };
  }
  function ride(x) {
    var v = x.fila;
    return '<!doctype html><meta charset="utf-8"><title>RIDE ' + esc(v[3]) + '</title><body style="font-family:sans-serif"><h2>' + esc(v[1]) + '</h2><p>RUC ' + esc(v[0]) +
      '<br>' + esc(v[2]).toUpperCase() + ' ' + esc(v[3]) + '<br>Clave de acceso / autorización: ' + x.clave + '<br>Autorizado: ' + esc(v[5] || 'no consta en el XML') +
      '<br>Emisión: ' + esc(v[6]) + '<br>Cliente: ' + esc(x.comprador) + ' · ' + esc(v[7]) + '</p><table border="1" cellpadding="4"><tr><th>Cant.</th><th>Descripción</th><th>P. unit.</th><th>Total</th></tr>' +
      x.det.map(function (r) { return '<tr><td>' + r.map(esc).join('</td><td>') + '</td></tr>'; }).join('') +
      '</table><p>Subtotal ' + esc(v[8]) + '<br>IVA ' + esc(v[9]) + '<br><b>TOTAL ' + esc(v[10]) + '</b></p><small>Representación generada desde el XML. El documento con validez es el XML.</small>';
  }

  async function archivo(dir, n) {
    try { var f = await (await dir.getFileHandle(n)).getFile(); return f.size ? new Uint8Array(await f.arrayBuffer()) : null; }
    catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  }
  async function grabar(dir, n, datos) {
    var w = await (await dir.getFileHandle(n, { create: true })).createWritable();
    await w.write(datos); await w.close();
  }
  async function sha(b) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  function sub(dir, n) { return dir.getDirectoryHandle(n, { create: true }); }
  async function listar(dir) { var l = []; for await (var n of dir.keys()) l.push(n); return l; }
  /* Archivos de una clave en una carpeta: ok = uno válido (>= 100 bytes); roto = uno vacío o corrupto, si no hay válido */
  async function porClave(dir, nombres, clave, re) {
    var roto = null;
    for (var n of nombres) {
      if (n.indexOf(clave) < 0 || !re.test(n)) continue;
      if ((await (await dir.getFileHandle(n)).getFile()).size >= 100) return { ok: n, roto: null };
      roto = roto || n;
    }
    return { ok: null, roto: roto };
  }

  /* ¿La clave ya está archivada en una carpeta de la estructura anterior? (mismo año y mes). Solo lee: no crea nada. */
  async function ramaPrevia(base, x) {
    for (var n of ramasAnteriores(x.tp, x.rol)) {
      try {
        var d = base;
        for (var p of [x.anio, n, x.mes]) d = await d.getDirectoryHandle(p);
        var m = await archivo(d, MAN);
        if (m && (JSON.parse(new TextDecoder().decode(m)).comprobantes || {})[x.clave]) return n;
        for await (var q of (await d.getDirectoryHandle('xml')).keys()) if (q.indexOf(x.clave) >= 0 && /\.xml$/i.test(q)) return n;
      } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    }
    return null;
  }

  /* Códigos de comprobante no reconocidos: se guardan aparte (XML, RIDE y TXT) y el lote continúa */
  async function pendientes(base, lista, r) {
    if (!lista.length) return;
    var dp, nombres = [];
    try { dp = await sub(base, 'PENDIENTES_CLASIFICAR'); nombres = await listar(dp); }
    catch (e) { r.avisos.push('No se pudo abrir PENDIENTES_CLASIFICAR: ' + e.message); return; }
    for (var x of lista) {
      try {
        var cx = await porClave(dp, nombres, x.clave, /\.xml$/i), nom = cx.ok;
        if (nom) r.ya++;
        else {
          var h = await sha(x.bytes);
          nom = cx.roto || x.base + '.xml';
          await grabar(dp, nom, x.bytes);
          if (await sha(await archivo(dp, nom)) !== h) throw new Error('Hash no coincide al grabar ' + nom);
          nombres.push(nom); r.pend++;
        }
        var ct = await porClave(dp, nombres, x.clave, /\.txt$/i);
        if (x.linea && !ct.ok) { var tn = ct.roto || nom.replace(/\.xml$/i, '.txt'); await grabar(dp, tn, (x.cab ? x.cab + '\r\n' : '') + x.linea); nombres.push(tn); }
        var cp = await porClave(dp, nombres, x.clave, /\.pdf$/i);
        if (x.pdf && !cp.ok) { var pn = cp.roto || nom.replace(/\.xml$/i, '.pdf'); await grabar(dp, pn, x.pdf); nombres.push(pn); r.pdfs++; }
      } catch (e) { r.avisos.push('PENDIENTES_CLASIFICAR no guardó ' + x.clave + ': ' + e.message); }
    }
  }

  async function archivar(raiz, c, lista) {
    var r = { nuevas: 0, ya: 0, pend: 0, pdfs: 0, txts: 0, avisos: [], rutas: {}, carpeta: '' }, grupos = {}, aparte = [], validos = [];
    lista.forEach(function (it) {
      var b = bytesDe(it), x = leer(b, c);
      if (x.err) return r.avisos.push('Omitida: ' + x.err);
      x.bytes = b; x.pdf = it.pdf || null; x.linea = it.linea || ''; x.cab = it.cab || '';
      if (x.pend) return aparte.push(x);
      validos.push(x);
    });
    if (!validos.length && !aparte.length) return r;
    var base = await carpetaCliente(raiz, c, r);
    for (var x0 of validos) {
      var rama = (await ramaPrevia(base, x0)) || RAMAS[x0.tp][x0.rol];
      if (!rama) { /* liquidación de compra recibida: no tiene carpeta propia */
        r.avisos.push('Liquidación de compra recibida (sin carpeta definida): va a PENDIENTES_CLASIFICAR: ' + x0.clave);
        aparte.push(x0); continue;
      }
      x0.ruta = [x0.anio, rama, x0.mes];
      (grupos[x0.ruta.join('/')] = grupos[x0.ruta.join('/')] || []).push(x0);
    }
    for (var g in grupos) {
      var d = base;
      for (var p of g.split('/')) d = await sub(d, p);
      var dx = await sub(d, 'xml'), dr = await sub(d, 'ride'), dt = await sub(d, 'txt');
      var prev = await archivo(d, MAN), man = prev ? JSON.parse(new TextDecoder().decode(prev)) : { comprobantes: {} };
      var nombres = await listar(dx), enRide = await listar(dr), enTxt = await listar(dt);
      for (var x of grupos[g]) {
        /* Dedupe solo por clave de acceso: el contenido recibido no se compara */
        var reg = man.comprobantes[x.clave], cx = await porClave(dx, nombres, x.clave, /\.xml$/i), nom = cx.ok, h;
        if (nom) {
          r.ya++;
          /* integridad: el archivo del manifiesto debe seguir igual en disco */
          if (reg && nombres.indexOf(reg.archivo) >= 0) {
            var enDisco = await archivo(dx, reg.archivo);
            if (enDisco && enDisco.length >= 100 && await sha(enDisco) !== reg.sha256) r.avisos.push('ALTERADA en disco: ' + x.clave);
          }
          h = await sha(await archivo(dx, nom));
        } else {
          h = await sha(x.bytes);
          if (!cx.roto && reg && reg.sha256 !== h) { r.avisos.push('FALTA el XML y el recibido no coincide con el manifiesto: ' + x.clave); continue; }
          nom = cx.roto || x.base + '.xml';
          await grabar(dx, nom, x.bytes);
          if (await sha(await archivo(dx, nom)) !== h) throw new Error('Hash no coincide al grabar ' + nom);
          nombres.push(nom); r.nuevas++;
          if (cx.roto) {
            r.avisos.push('XML vacío o corrupto reemplazado: ' + x.clave);
            if (reg) { reg.archivo = nom; reg.sha256 = h; }
          }
        }
        r.rutas[x.clave] = [r.carpeta].concat(x.ruta, nom).join('\\');
        var baseNom = nom.replace(/\.xml$/i, '');
        var cr = await porClave(dr, enRide, x.clave, /\.(pdf|html)$/i);
        if (!cr.ok) { /* RIDE oficial (PDF) del SRI; sin PDF, representación generada desde el XML */
          var ext = x.pdf ? '.pdf' : '.html', rn = cr.roto && cr.roto.toLowerCase().endsWith(ext) ? cr.roto : baseNom + ext;
          await grabar(dr, rn, x.pdf || ride(x)); enRide.push(rn); if (x.pdf) r.pdfs++;
        }
        var ct = await porClave(dt, enTxt, x.clave, /\.txt$/i);
        if (!ct.ok) { var tn = ct.roto || baseNom + '.txt'; await grabar(dt, tn, CAB.join('\t') + '\r\n' + (x.linea || fila2txt(x.fila))); enTxt.push(tn); r.txts++; } /* TXT propio de cada comprobante */
        if (!reg) man.comprobantes[x.clave] = { archivo: nom, sha256: h, archivado: new Date().toISOString(), codDoc: x.tp, direccion: x.rol };
        if (!reg || cx.roto) await grabar(d, MAN, JSON.stringify(man, null, 2));
      }
    }
    await pendientes(base, aparte, r);
    return r;
  }

  /* Respaldo de XML 03-07 por cliente: permite archivar retroactivamente si la carpeta se vincula después */
  async function respaldar(c, lista) {
    var id = dig(c.ident), nuevos = {}, hay = false;
    lista.forEach(function (it) {
      var b = bytesDe(it), x = leer(b, c);
      if (x.err || x.pend || ['03', '04', '05', '06', '07'].indexOf(x.tp) < 0) return;
      nuevos[x.clave] = { b: b, pdf: it.pdf || null }; hay = true;
    });
    if (!hay) return;
    var prev = (await kv('fuente:' + id)) || {}, cambio = false;
    Object.keys(nuevos).forEach(function (k) { if (!prev[k] || (!prev[k].pdf && nuevos[k].pdf)) { prev[k] = nuevos[k]; cambio = true; } });
    if (cambio) await kv('fuente:' + id, prev);
  }
  async function fuentes(c) { /* XML 03-07 guardados + cuántos registros del ERP no tienen XML de origen */
    var m = (await kv('fuente:' + dig(c.ident))) || {}, reg = (c.contData && c.contData.compSRI) || [];
    return {
      lista: Object.keys(m).map(function (k) { return { b: m[k].b, pdf: m[k].pdf || null, linea: '', cab: '' }; }),
      faltan: reg.filter(function (x) { return x && x.clave && !m[x.clave]; }).length
    };
  }

  /* FLUJO 1 · Ingreso al ERP: registro interno por cliente para registros automáticos y auditoría. Idempotente por clave de acceso. */
  function registro(c, x) {
    var v = x.fila;
    return { clave: x.clave, codigo: x.tp, tipo: v[2], serie: v[3], rol: x.rol, fechaEmision: x.iso, fechaAutorizacion: v[5], rucEmisor: v[0], emisor: v[1],
      receptorId: v[7], receptor: x.comprador, subtotal: Number(v[8]) || 0, iva: Number(v[9]) || 0, total: Number(v[10]) || 0, docModificado: v[11] || '',
      cliente: dig(c.ident), ingresado: new Date().toISOString() };
  }
  async function ingresar(c, lista) {
    try { await respaldar(c, lista); } catch (e) { say('No se pudo respaldar el XML de origen: ' + e.message, true); }
    var id = dig(c.ident), nuevos = [], rec = {};
    lista.forEach(function (it) {
      var x = leer(bytesDe(it), c);
      if (!x.err && !x.pend && !ingeridos[id + ':' + x.clave]) { var q = registro(c, x); nuevos.push(q); rec[x.clave] = q; }
    });
    if (!nuevos.length) return 0;
    var prev = (await kv('reg:' + id)) || {};
    nuevos.forEach(function (q) { prev[q.clave] = Object.assign({}, q, prev[q.clave] || {}, { ingresado: (prev[q.clave] || {}).ingresado || q.ingresado }); });
    await kv('reg:' + id, prev);
    nuevos.forEach(function (q) { ingeridos[id + ':' + q.clave] = 1; });
    try { window.dispatchEvent(new CustomEvent('jv:sri-comprobantes', { detail: { cliente: id, comprobantes: nuevos } })); } catch (e) {}
    if (typeof window.JAVTEFA_ERP_ingresarComprobantes === 'function') try { await window.JAVTEFA_ERP_ingresarComprobantes(c, nuevos); } catch (e) { say('El ERP rechazó el ingreso automático: ' + e.message, true); }
    try { bit('Ingreso SRI → ERP', c.nombre + ': ' + nuevos.length + ' comprobante(s) registrados'); } catch (e) {}
    return nuevos.length;
  }
  async function ubicar(c, rutas) { /* anota en el registro dónde quedó cada archivo en disco */
    var id = dig(c.ident), prev = await kv('reg:' + id), ch = 0;
    if (!prev) return;
    Object.keys(rutas).forEach(function (k) { if (prev[k] && prev[k].archivo !== rutas[k]) { prev[k].archivo = rutas[k]; ch = 1; } });
    if (ch) await kv('reg:' + id, prev);
  }
  window.JV_SRI_REGISTRO = { /* para el módulo de auditoría */
    obtener: function (ident) { return kv('reg:' + dig(ident)).then(function (r) { return Object.keys(r || {}).map(function (k) { return r[k]; }); }); }
  };

  async function ejecutar(raiz, c, lista, ack) {
    try { await ingresar(c, lista); } catch (e) { say('No se pudo registrar en el ERP: ' + e.message, true); }
    var tarea = function () { return archivar(raiz, c, lista); };
    try {
      var r = await (navigator.locks ? navigator.locks.request('jv-archivo', tarea) : tarea());
      try { await ubicar(c, r.rutas); } catch (e) {}
      var m = 'Archivo SRI · ' + c.nombre + (r.carpeta ? ' → «' + r.carpeta + '»' : '') + ': ' + r.nuevas + ' nuevos archivados · ' + r.ya + ' ya existentes por clave de acceso omitidos' + (r.pdfs ? ' · ' + r.pdfs + ' RIDE (PDF)' : '') + (r.txts ? ' · ' + r.txts + ' TXT' : '') + (r.pend ? ' · ' + r.pend + ' a PENDIENTES_CLASIFICAR' : '');
      try { bit('Archivador SRI', m + ' · ' + r.avisos.length + ' aviso(s)'); } catch (e) {}
      if (r.avisos.length) alert(m + '\n\n' + r.avisos.slice(0, 15).join('\n') + (r.avisos.length > 15 ? '\n… y ' + (r.avisos.length - 15) + ' más' : '')); else say(m);
      if (ack) try { window.postMessage({ source: 'JAVTEFA_ERP', type: 'ACK', estado: 'ARCHIVADO', resumen: m }, '*'); } catch (e) {}
      return true;
    } catch (e) { say('No se completó el archivado: ' + e.message, true); return false; }
  }
  async function vaciar() {
    var c = cli();
    if (ocupado || !pend.length || !c) return;
    ocupado = true;
    try {
      await listo;
      var h = await idb(), mios = [], ajenos = [], malos = 0;
      pend[0].forEach(function (b) { var e = leer(bytesDe(b), c).err; if (!e) mios.push(b); else if (e === 'pertenece a otro RUC') ajenos.push(b); else malos++; });
      if (ajenos.length && aviso !== c.ident + ':' + ajenos.length) { aviso = c.ident + ':' + ajenos.length; say(ajenos.length + ' comprobante(s) son de otro RUC distinto al de ' + c.nombre + '. Siguen en cola (no se descartaron): entre al cliente correspondiente para archivarlos.', true); }
      if (malos) say(malos + ' archivo(s) del lote no son comprobantes archivables y se omitieron.', true);
      if (mios.length) try { await ingresar(c, mios); } catch (e) { say('No se pudo registrar en el ERP: ' + e.message, true); } /* flujo ERP: no depende de la carpeta */
      if (mios.length && (!h || !(await permitido(h)) || !(await ejecutar(h, c, mios, true)))) return;
      if (!mios.length && !malos && pend.length === 1) return;
      pend.shift();
      if (ajenos.length) pend.push(ajenos);
      if (mios.length || malos) await guardarCola();
    } finally { ocupado = false; }
  }

  /* Aviso visible cuando hay lotes en cola y la carpeta raíz no está vinculada o autorizada: el clic da el gesto que exige el navegador */
  var banner = null;
  function ocultarBanner() { if (banner && banner.parentNode) banner.parentNode.removeChild(banner); banner = null; }
  async function pedirCarpeta() {
    try {
      var h = await idb();
      if (!h) h = await vincular();
      else if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return say('Sin permiso de escritura: el lote sigue en cola.', true);
      if (!h) return;
      ocultarBanner(); say('Carpeta lista: archivando lo recibido…'); vaciar(); vaciarDocs();
    } catch (e) { if (e.name !== 'AbortError') say(e.message, true); }
  }
  function mostrarBanner(nueva) {
    if (banner) return;
    banner = document.createElement('div');
    banner.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;background:#7a1f1f;color:#fff;padding:12px 16px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center;max-width:92vw;font-size:14px';
    var t = document.createElement('span'); t.textContent = (nueva ? 'Llegó un lote de comprobantes del SRI. ' : 'Hay comprobantes del SRI en cola. ') + 'Seleccione la carpeta «DECLARACIONES SRI» para guardarlos (no se pierden mientras tanto).';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Seleccionar carpeta ahora'; b.style.cssText = 'background:#fff;color:#7a1f1f;font-weight:700;padding:8px 12px;border-radius:8px;white-space:nowrap';
    b.onclick = pedirCarpeta; banner.appendChild(t); banner.appendChild(b); document.body.appendChild(banner);
  }
  async function revisarAcceso() {
    if (!pend.length && !docs.length) return ocultarBanner();
    var h = await idb().catch(function () { return null; });
    if (h && await permitido(h).catch(function () { return false; })) ocultarBanner(); else mostrarBanner(false);
  }

  async function boton() {
    try {
      var c = cli(); if (!c) return say('Entre primero a un cliente.', true);
      var h = await idb();
      if (!h) { if (await vincular()) say('Pulse otra vez para archivar.'); return; }
      if (!(await permitido(h))) {
        if ((await h.requestPermission({ mode: 'readwrite' })) === 'granted') say('Acceso reconectado. Pulse otra vez para elegir XML.');
        return;
      }
      var i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.xml';
      var correr = async function (sel) { /* XML elegidos + todos los 03-07 guardados en comprobantes-sri-completos */
        var f = await fuentes(c), l = f.lista.concat(sel);
        if (!l.length) return say('No hay comprobantes para archivar: elija XML o impórtelos en N/C, N/D, Guías y Retenciones.', true);
        if (f.lista.length) say('Incluyendo ' + f.lista.length + ' comprobante(s) 03-07 ya guardados en el ERP.');
        if (f.faltan) say(f.faltan + ' registro(s) 03-07 del ERP no tienen XML de origen (importados antes de esta versión): vuelva a cargar esos XML una vez para archivarlos.', true);
        ejecutar(h, c, l);
      };
      i.onchange = async function () {
        var l = await Promise.all(Array.from(i.files).map(async function (f) { return new Uint8Array(await f.arrayBuffer()); }));
        correr(l);
      };
      i.addEventListener('cancel', function () { correr([]); }); /* sin elegir archivos: archiva igual los ya guardados */
      i.click();
    } catch (e) { if (e.name !== 'AbortError') say(e.message, true); }
  }

  /* Recepción de un lote { id, cab, items:[{ xml, pdf, linea }] }: del conector (postMessage) o de importaciones manuales */
  function recibirLote(lote) {
    if (!lote || !Array.isArray(lote.items)) return;
    var lid = lote.id == null ? 'auto-' + Date.now() + '-' + Math.random().toString(36).slice(2) : lote.id;
    if (vistos[lid]) return;
    vistos[lid] = 1;
    Promise.all([listo, idb().catch(function () { return null; })]).then(async function (r) {
      var h = r[1], cab = typeof lote.cab === 'string' ? lote.cab : '';
      var items = lote.items.filter(function (i) { return i && typeof i.xml === 'string'; }).map(function (i) {
        return { b: new TextEncoder().encode(i.xml), pdf: pdfBytes(i.pdf), linea: typeof i.linea === 'string' ? i.linea : '', cab: cab };
      });
      if (!items.length) return;
      pend.push(items);
      await guardarCola();
      if (!h || !(await permitido(h).catch(function () { return false; }))) mostrarBanner(true); /* lote ya guardado en la cola: nada se pierde */
      vaciar(); /* archiva al instante si hay cliente activo y carpeta autorizada */
    });
  }
  async function carpetaDe(c) { /* carpeta del cliente dentro de la raíz vinculada; null si no hay vínculo o permiso */
    var h = await idb(); if (!h) return null;
    if (!(await permitido(h)) && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return null;
    return carpetaCliente(h, c);
  }
  /* PDFs oficiales de declaraciones y anexos: <Carpeta cliente>\<Año>\declaraciones | anexos. Cola persistente; nunca reemplaza un archivo existente. */
  var docs = [], docsOcupado = false, docsCnt = { n: 0, ya: 0 }, docsTmr = null, docsAjeno = '';
  var docsListos = kv('pendDocs').then(function (p) { if (Array.isArray(p)) docs = p.concat(docs); }).catch(function () {});
  function guardarDocs() { return kv('pendDocs', docs).catch(function (e) { say('No se pudo guardar la cola de PDFs: ' + e.message, true); }); }
  function parte(s) { return limpio(s).replace(/\s+/g, '_').slice(0, 60); }
  function recibirDocumento(d) {
    var pdf = d && pdfBytes(d.pdf), ruc = dig(d && d.ruc);
    if (!pdf || ruc.length !== 13 || !/^20\d{2}$/.test(String(d.anio)) || !parte(d.codigoFormulario) || !parte(d.periodo)) return say('Se recibió un documento SRI incompleto y no se archivó.', true);
    var serie = parte(d.noSerie) || 'SN-' + (dig(d.fecha) || 'sinfecha');
    var q = { ruc: ruc, anio: String(d.anio), sub: d.tipoDocumento === 'anexo' ? 'anexos' : 'declaraciones', nombre: parte(d.codigoFormulario) + '_' + parte(d.periodo) + '_' + serie + '.pdf', pdf: pdf };
    docsListos.then(async function () {
      if (!docs.some(function (z) { return z.ruc === q.ruc && z.anio === q.anio && z.sub === q.sub && z.nombre === q.nombre; })) { docs.push(q); await guardarDocs(); }
      var h = await idb().catch(function () { return null; });
      if (!h || !(await permitido(h).catch(function () { return false; }))) mostrarBanner(true);
      vaciarDocs();
    });
  }
  async function vaciarDocs() {
    var c = cli();
    if (docsOcupado || !docs.length || !c) return;
    docsOcupado = true;
    try {
      await docsListos;
      var yo = dig(c.ident).slice(0, 10), mios = docs.filter(function (q) { return yo.length === 10 && q.ruc.slice(0, 10) === yo; });
      if (!mios.length) {
        if (docsAjeno !== c.ident) { docsAjeno = c.ident; say(docs.length + ' PDF(s) del SRI en espera: abra el cliente con RUC ' + docs[0].ruc + '.', true); }
        return;
      }
      var h = await idb();
      if (!h || !(await permitido(h))) return;
      var tarea = async function () {
        var base = await carpetaCliente(h, c);
        for (var q of mios) {
          var dir = await sub(await sub(base, q.anio), q.sub);
          if (await archivo(dir, q.nombre)) docsCnt.ya++; else { await grabar(dir, q.nombre, q.pdf); docsCnt.n++; }
          docs.splice(docs.indexOf(q), 1);
        }
      };
      try { await (navigator.locks ? navigator.locks.request('jv-archivo', tarea) : tarea()); }
      finally { await guardarDocs(); }
      clearTimeout(docsTmr);
      docsTmr = setTimeout(function () {
        var m = 'Declaraciones y anexos · ' + c.nombre + ': ' + docsCnt.n + ' PDF archivados · ' + docsCnt.ya + ' ya existían';
        docsCnt = { n: 0, ya: 0 }; say(m);
        try { bit('Archivador SRI', m); } catch (e) {}
        window.postMessage({ source: 'JAVTEFA_ERP', type: 'ACK', estado: 'ARCHIVADO', resumen: m }, '*');
      }, 4000);
    } catch (e) { say('No se completó el archivado de PDFs: ' + e.message, true); }
    finally { docsOcupado = false; }
  }
  window.JV_SRI_ARCHIVADOR = { recibirLote: recibirLote, carpeta: carpetaDe, recibirDocumento: recibirDocumento };
  function recogerLotes() { var q = window.__JV_SRI_LOTES; if (q && q.length) q.splice(0).forEach(recibirLote); var p = window.__JV_SRI_DOCS; if (p && p.length) p.splice(0).forEach(recibirDocumento); }
  /* Fase de captura: comprobantes-sri-completos.js detiene la propagación de los lotes 03-07, pero esta escucha corre antes */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window || !d || d.source !== 'JAVTEFA_CONECTOR_SRI' || d.type !== 'XML_LOTE' || !d.lote) return;
    recibirLote(d.lote);
  }, true);
  recogerLotes();

  var campo;
  ['sec-cDash', 'sec-cComp', 'sec-cFact'].forEach(function (id) {
    var s = document.getElementById(id); if (!s) return;
    var box = document.createElement('div'); box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px';
    function btn(t, f) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'background:#0c1e33;color:#fff;padding:8px 12px;border-radius:8px;font-size:13px'; b.onclick = f; box.appendChild(b); }
    btn('Archivar en DECLARACIONES SRI (7 años)', boton);
    if (id === 'sec-cDash') {
      btn('Vincular carpeta raíz', function () { vincular().catch(function (e) { if (e.name !== 'AbortError') say(e.message, true); }); });
      campo = document.createElement('select'); campo.className = 'inp'; campo.style.maxWidth = '260px'; campo.title = 'Carpeta SRI del cliente (opcional: ajustar)';
      campo.onchange = function () { var c = cli(); if (c) { recordar(String(c.ident || '').replace(/\D/g, ''), limpio(campo.value)); say(campo.value ? 'Carpeta del cliente guardada.' : 'Carpeta automática activada.'); } };
      box.appendChild(campo);
    }
    s.insertBefore(box, s.firstChild);
  });
  async function llenar() { /* selector: subcarpetas reales de DECLARACIONES SRI */
    var c = cli();
    if (!campo || !c || document.activeElement === campo) return;
    var id = String(c.ident || '').replace(/\D/g, ''), act = mapa()[id] || '', dirs = [];
    try { var h = await idb(); if (h && await permitido(h)) for await (var e of h.values()) if (e.kind === 'directory') dirs.push(e.name); } catch (e) {}
    if (act && dirs.indexOf(act) < 0) dirs.push(act);
    var f = id + '|' + act + '|' + dirs.join('|');
    if (f === firma) return;
    firma = f; campo.textContent = '';
    [['', 'Carpeta automática']].concat(dirs.map(function (d) { return [d, d]; })).forEach(function (o) { var p = document.createElement('option'); p.value = o[0]; p.textContent = o[1]; campo.appendChild(p); });
    campo.value = act;
  }
  setInterval(function () {
    recogerLotes();
    if (!(espera++ % 5)) llenar().catch(function () {});
    revisarAcceso().catch(function () {});
    vaciar();
    vaciarDocs();
  }, 2000);
})();