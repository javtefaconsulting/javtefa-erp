/* js/archivador-sri-v2.js · Archivo 7 años en DECLARACIONES SRI (facturas 01, liquidaciones 03, NC 04, ND 05, retenciones 07). Solo agrega: nunca borra ni reemplaza comprobantes. Cola de lotes persistida en IndexedDB. */
(function () {
  'use strict';
  var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MAPA = 'jv_carpetas_sri', MAN = 'MANIFIESTO_INTEGRIDAD.json', pend = [], vistos = {}, ocupado = false, espera = 0, firma = '', aviso = null, campo = null, info = { ajenos: [], sinCarpeta: false, sinPermiso: false };
  var TIPOS = { '01': ['Factura', 'FAC', 'facturas'], '03': ['Liquidación de compra', 'LC', 'liquidaciones de compra'], '04': ['Nota de crédito', 'NC', 'notas de credito'], '05': ['Nota de débito', 'ND', 'notas de debito'], '07': ['Retención', 'RET', 'retenciones'] };
  function cli() { return (typeof activeCli !== 'undefined' && activeCli) || null; }
  function say(m, er) { try { toast(esc(m), er); } catch (e) { console.log(m); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function limpio(s) { return String(s || '').replace(/[<>:"\/\\|?*\x00-\x1f]/g, ' ').replace(/[. ]+$/, '').trim(); }
  function mapa() { try { return JSON.parse(localStorage.getItem(MAPA)) || {}; } catch (e) { return {}; } }
  function recordar(id, n) { var m = mapa(); m[id] = n; localStorage.setItem(MAPA, JSON.stringify(m)); }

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

  /* Cliente → carpeta: guardada, por RUC/cédula, por nombre (se confirma) o nueva */
  function palabras(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/)
      .filter(function (p) { return p.length > 1 && !/^(sr|sra|srta|ing|lic|dr|dra|don)$/.test(p); });
  }
  async function carpetaCliente(raiz, c) {
    var id = String(c.ident || '').replace(/\D/g, ''), g = mapa()[id];
    if (g) return raiz.getDirectoryHandle(g, { create: true });
    var dirs = [];
    for await (var e of raiz.values()) if (e.kind === 'directory') dirs.push(e.name);
    var porId = dirs.filter(function (d) { return id.length >= 10 && d.indexOf(id.slice(0, 10)) >= 0; });
    var mias = palabras(c.nombre);
    var porNom = dirs.filter(function (d) { var p = palabras(d); return p.length > 1 && p.every(function (x) { return mias.indexOf(x) >= 0; }); });
    var n = porId.length === 1 ? porId[0] : null;
    if (!n && porNom.length === 1 && confirm('¿La carpeta «' + porNom[0] + '» corresponde a ' + c.nombre + ' (' + id + ')?')) n = porNom[0];
    if (!n) n = limpio(prompt('Carpeta para ' + c.nombre + ' (' + id + '). Escriba una existente o el nombre de la nueva:', c.nombre));
    if (!n) throw new Error('Sin carpeta asignada para ' + c.nombre);
    recordar(id, n);
    return raiz.getDirectoryHandle(n, { create: true });
  }

  function leer(bytes, c) {
    var parse = function (t) { return new DOMParser().parseFromString(t, 'text/xml'); };
    var val = function (n, t) { var x = n.getElementsByTagName(t)[0]; return x ? x.textContent.trim() : ''; };
    var d = parse(new TextDecoder().decode(bytes)), estado = val(d, 'estado'), fAut = val(d, 'fechaAutorizacion');
    var inner = val(d, 'comprobante'), f = inner ? parse(inner) : d;
    var k = val(f, 'claveAcceso'), fe = val(f, 'fechaEmision').split('/');
    var T = TIPOS[k.substr(8, 2)];
    if (!/^\d{49}$/.test(k) || !T || fe.length !== 3 || !MES[fe[1] - 1]) return { err: 'comprobante ilegible o tipo no archivable' };
    if (estado ? estado !== 'AUTORIZADO' : !f.getElementsByTagName('ds:Signature').length) return { err: 'sin autorización ni firma' };
    var yo = String(c.ident || '').replace(/\D/g, '').slice(0, 10), ruc = val(f, 'ruc'), tp = k.substr(8, 2),
      C = { '03': ['identificacionProveedor', 'razonSocialProveedor'], '07': ['identificacionSujetoRetenido', 'razonSocialSujetoRetenido'] }[tp] || ['identificacionComprador', 'razonSocialComprador'], comp = val(f, C[0]);
    var dir = yo.length === 10 && ruc.slice(0, 10) === yo ? T[2] + ' emitidas' : yo.length === 10 && comp.slice(0, 10) === yo ? T[2] + ' recibidas' : null;
    if (!dir) return { err: 'pertenece a otro RUC' };
    var iva = tp === '07' ? 0 : Array.from(f.getElementsByTagName(tp === '05' ? 'impuesto' : 'totalImpuesto')).filter(function (t) { return val(t, 'codigo') === '2'; })
      .reduce(function (s, t) { return s + Number(val(t, 'valor') || 0); }, 0);
    var serie = [val(f, 'estab'), val(f, 'ptoEmi'), val(f, 'secuencial')].join('-'), iso = fe[2] + '-' + fe[1] + '-' + fe[0];
    var det = tp === '07' ? Array.from(f.getElementsByTagName('impuesto')).map(function (x) { return ['', 'Cód. ' + val(x, 'codigoRetencion'), val(x, 'baseImponible'), val(x, 'valorRetenido')]; })
      : tp === '05' ? Array.from(f.getElementsByTagName('motivo')).map(function (x) { return ['', val(x, 'razon'), '', val(x, 'valor')]; })
      : Array.from(f.getElementsByTagName('detalle')).map(function (x) {
      return [val(x, 'cantidad'), val(x, 'descripcion'), val(x, 'precioUnitario'), val(x, 'precioTotalSinImpuesto')];
    });
    var total = tp === '07' ? Array.from(f.getElementsByTagName('impuesto')).reduce(function (s, t) { return s + Number(val(t, 'valorRetenido') || 0); }, 0).toFixed(2)
      : val(f, { '04': 'valorModificacion', '05': 'valorTotal' }[tp] || 'importeTotal');
    return { clave: k, anio: fe[2], mes: MES[fe[1] - 1], dir: dir, base: limpio(iso + '_' + serie + '_' + k), det: det,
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

  async function archivar(raiz, c, lista) {
    var r = { nuevas: 0, ya: 0, avisos: [] }, grupos = {};
    lista.forEach(function (b) {
      var x = leer(b, c);
      if (x.err) return r.avisos.push('Omitida: ' + x.err);
      x.bytes = b; (grupos[[x.anio, x.dir, x.mes].join('/')] = grupos[[x.anio, x.dir, x.mes].join('/')] || []).push(x);
    });
    if (!Object.keys(grupos).length) return r;
    var base = await carpetaCliente(raiz, c);
    for (var g in grupos) {
      var d = base;
      for (var p of g.split('/')) d = await sub(d, p);
      var dx = await sub(d, 'xml'), dr = await sub(d, 'ride'), dt = await sub(d, 'txt');
      var prev = await archivo(d, MAN), man = prev ? JSON.parse(new TextDecoder().decode(prev)) : { comprobantes: {} };
      var nombres = [], filas = [];
      for await (var n of dx.keys()) nombres.push(n);
      for (var x of grupos[g]) {
        var nom = nombres.find(function (m) { return m.indexOf(x.clave) >= 0 && /\.xml$/i.test(m); }) || x.base + '.xml';
        var disco = await archivo(dx, nom), reg = man.comprobantes[x.clave], h = await sha(x.bytes);
        if (disco) {
          var hd = await sha(disco); r.ya++;
          if (reg && reg.sha256 !== hd) { r.avisos.push('ALTERADA en disco: ' + x.clave); continue; }
          if (hd !== h) r.avisos.push('Ya preservada con contenido distinto al recibido: ' + x.clave);
          h = hd;
        } else {
          if (reg && reg.sha256 !== h) { r.avisos.push('FALTA el XML y el recibido no coincide con el manifiesto: ' + x.clave); continue; }
          await grabar(dx, nom, x.bytes);
          if (await sha(await archivo(dx, nom)) !== h) throw new Error('Hash no coincide al grabar ' + nom);
          nombres.push(nom); r.nuevas++; filas.push(x.fila);
        }
        var rn = nom.replace(/\.xml$/i, '.html');
        if (!(await archivo(dr, rn))) await grabar(dr, rn, ride(x));
        if (!reg) {
          man.comprobantes[x.clave] = { archivo: nom, sha256: h, archivado: new Date().toISOString() };
          await grabar(d, MAN, JSON.stringify(man, null, 2));
        }
      }
      if (filas.length) {
        var cab = ['RUC_EMISOR', 'RAZON_SOCIAL_EMISOR', 'TIPO_COMPROBANTE', 'SERIE_COMPROBANTE', 'CLAVE_ACCESO', 'FECHA_AUTORIZACION', 'FECHA_EMISION', 'IDENTIFICACION_RECEPTOR', 'VALOR_SIN_IMPUESTOS', 'IVA', 'IMPORTE_TOTAL', 'NUMERO_DOCUMENTO_MODIFICADO'];
        await grabar(dt, 'lote_' + new Date().toISOString().replace(/[:.]/g, '-') + '.txt',
          [cab].concat(filas).map(function (f) { return f.map(function (v) { return String(v).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\r\n'));
      }
    }
    return r;
  }

  async function ejecutar(raiz, c, lista) {
    var tarea = function () { return archivar(raiz, c, lista); };
    try {
      var r = await (navigator.locks ? navigator.locks.request('jv-archivo', tarea) : tarea());
      var m = 'Archivo SRI · ' + c.nombre + ': ' + r.nuevas + ' nueva(s), ' + r.ya + ' ya preservada(s)';
      try { bit('Archivador SRI', m + ' · ' + r.avisos.length + ' aviso(s)'); } catch (e) {}
      if (r.avisos.length) alert(m + '\n\n' + r.avisos.slice(0, 15).join('\n') + (r.avisos.length > 15 ? '\n… y ' + (r.avisos.length - 15) + ' más' : '')); else say(m);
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
      pend[0].forEach(function (b) { var e = leer(b, c).err; if (!e) mios.push(b); else if (e === 'pertenece a otro RUC') ajenos.push(b); else malos++; });
      if (ajenos.length && aviso !== c.ident + ':' + ajenos.length) { aviso = c.ident + ':' + ajenos.length; say(ajenos.length + ' comprobante(s) son de otro RUC distinto al de ' + c.nombre + '. Siguen en cola (no se descartaron): entre al cliente correspondiente para archivarlos.', true); }
      if (malos) say(malos + ' archivo(s) del lote no son comprobantes archivables y se omitieron.', true);
      if (mios.length && (!h || !(await permitido(h)) || !(await ejecutar(h, c, mios)))) return;
      if (!mios.length && !malos && pend.length === 1) return;
      pend.shift();
      if (ajenos.length) pend.push(ajenos);
      if (mios.length || malos) await guardarCola();
    } finally { ocupado = false; }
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
      i.onchange = async function () {
        var l = await Promise.all(Array.from(i.files).map(async function (f) { return new Uint8Array(await f.arrayBuffer()); }));
        ejecutar(h, c, l);
      };
      i.click();
    } catch (e) { if (e.name !== 'AbortError') say(e.message, true); }
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window || !d || d.source !== 'JAVTEFA_CONECTOR_SRI' || d.type !== 'XML_LOTE' || !d.lote || vistos[d.lote.id]) return;
    vistos[d.lote.id] = 1;
    Promise.all([listo, idb().catch(function () { return null; })]).then(async function (r) {
      var h = r[1];
      pend.push((d.lote.items || []).filter(function (i) { return i && typeof i.xml === 'string'; }).map(function (i) { return new TextEncoder().encode(i.xml); }));
      await guardarCola();
      if (!h) say('Lote en cola: vincule la carpeta con «Vincular carpeta raíz».', true);
      else if (!(await permitido(h))) say('Lote pendiente de archivar: pulse «Archivar en DECLARACIONES SRI» para reconectar.', true);
    });
  });

  var campo;
  ['sec-cDash', 'sec-cComp', 'sec-cFact'].forEach(function (id) {
    var s = document.getElementById(id); if (!s) return;
    var box = document.createElement('div'); box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px';
    function btn(t, f) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'background:#0c1e33;color:#fff;padding:8px 12px;border-radius:8px;font-size:13px'; b.onclick = f; box.appendChild(b); }
    btn('Archivar en DECLARACIONES SRI (7 años)', boton);
    if (id === 'sec-cDash') {
      btn('Vincular carpeta raíz', function () { vincular().catch(function (e) { if (e.name !== 'AbortError') say(e.message, true); }); });
      campo = document.createElement('input'); campo.className = 'inp'; campo.style.maxWidth = '260px'; campo.placeholder = 'Carpeta SRI del cliente (automática)';
      campo.onchange = function () { var c = cli(); if (c) { recordar(String(c.ident || '').replace(/\D/g, ''), limpio(campo.value)); say('Carpeta del cliente guardada.'); } };
      box.appendChild(campo);
    }
    s.insertBefore(box, s.firstChild);
  });
  setInterval(function () {
    var c = cli();
    if (campo && document.activeElement !== campo) campo.value = c ? mapa()[String(c.ident || '').replace(/\D/g, '')] || '' : '';
    vaciar();
  }, 2000);
})();
