/*!
 * JAVTEFA ERP · sync-nube-chunked.js
 * Supera el límite de 50.000 caracteres por celda de Google Sheets.
 * Cargar AL FINAL de index.html (después de js/api-cloud.js):
 *   <script src="sync-nube-chunked.js"></script>
 *
 * Envío : si un campo del payload supera 45.000 chars -> se comprime (gzip+base64,
 *         o LZString si existe) y, si aún excede, se divide en fragmentos
 *         "__CHUNK_i_N__<uid>|<datos>" de máx. 45.000 chars, cada uno en su propia fila/celda.
 * Lectura: las respuestas se reconstruyen automáticamente (descompresión + unión de fragmentos).
 *
 * Config opcional (definir ANTES de cargar este script):
 *   window.SYNC_NUBE_CFG = {
 *     limit: 45000,
 *     urlRegex: /script\.google(usercontent)?\.com\/macros/,
 *     keyFields: ['id','key','clave','cliente','clienteId','clientId','nombre','k']
 *   };
 */
(function () {
  'use strict';
  if (window.__syncNubeChunked) return;
  window.__syncNubeChunked = true;

  var CFG = Object.assign({
    limit: 45000,
    urlRegex: /script\.google(usercontent)?\.com\/macros/i,
    keyFields: ['id', 'key', 'clave', 'cliente', 'clienteId', 'clientId', 'cli', 'nombre', 'k', 'name']
  }, window.SYNC_NUBE_CFG || {});

  var LIM = CFG.limit;
  var P_GZ = '__GZ__', P_LZ = '__LZ__', P_RW = '__RW__';
  var CHUNK_RE = /^__CHUNK_(\d+)_(\d+)__([A-Za-z0-9]+)\|/;
  var origFetch = window.fetch ? window.fetch.bind(window) : null;

  function log() { try { console.log.apply(console, ['[sync-nube-chunked]'].concat([].slice.call(arguments))); } catch (e) {} }
  function warn() { try { console.warn.apply(console, ['[sync-nube-chunked]'].concat([].slice.call(arguments))); } catch (e) {} }
  function isCloud(url) { try { return CFG.urlRegex.test(String(url && url.url ? url.url : url)); } catch (e) { return false; } }

  /* ---------- base64 / compresión ---------- */
  function bytesToB64(u8) {
    var s = '', n = 0x8000;
    for (var i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    var s = atob(b64), u8 = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    return u8;
  }
  async function gzip(str) {
    var cs = new CompressionStream('gzip');
    var buf = await new Response(new Blob([str]).stream().pipeThrough(cs)).arrayBuffer();
    return bytesToB64(new Uint8Array(buf));
  }
  async function gunzip(b64) {
    var ds = new DecompressionStream('gzip');
    return await new Response(new Blob([b64ToBytes(b64)]).stream().pipeThrough(ds)).text();
  }
  async function encode(kind, text) {            // kind: 'S' texto | 'J' json
    var raw = kind + text;
    if (typeof CompressionStream !== 'undefined') {
      try { return P_GZ + (await gzip(raw)); } catch (e) { warn('gzip falló', e); }
    }
    if (window.LZString && LZString.compressToBase64) return P_LZ + LZString.compressToBase64(raw);
    return P_RW + raw;
  }
  async function decode(enc) {
    var raw;
    if (enc.indexOf(P_GZ) === 0) raw = await gunzip(enc.slice(P_GZ.length));
    else if (enc.indexOf(P_LZ) === 0) raw = LZString.decompressFromBase64(enc.slice(P_LZ.length));
    else raw = enc.slice(P_RW.length);
    if (raw == null) throw new Error('descompresión vacía');
    return raw.charAt(0) === 'J' ? JSON.parse(raw.slice(1)) : raw.slice(1);
  }
  function isEnc(v) {
    return typeof v === 'string' && (v.indexOf(P_GZ) === 0 || v.indexOf(P_LZ) === 0 || v.indexOf(P_RW) === 0);
  }

  /* ---------- parseo del body ---------- */
  function parseBody(body) {
    if (body == null) return null;
    if (typeof body === 'string') {
      var t = body.trim();
      if (t.charAt(0) === '{') { try { return { type: 'json', obj: JSON.parse(t) }; } catch (e) {} }
      if (t.indexOf('=') > -1) {
        var sp = new URLSearchParams(body), o = {};
        sp.forEach(function (v, k) { o[k] = v; });
        return { type: 'form', obj: o };
      }
      return null;
    }
    if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
      var o2 = {}; body.forEach(function (v, k) { o2[k] = v; }); return { type: 'form', obj: o2 };
    }
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      var o3 = {}, ok = true;
      body.forEach(function (v, k) { if (typeof v === 'string') o3[k] = v; else ok = false; });
      return ok ? { type: 'fd', obj: o3 } : null;
    }
    return null;
  }
  function buildBody(type, obj) {
    if (type === 'json') return JSON.stringify(obj);
    if (type === 'form') { var sp = new URLSearchParams(); Object.keys(obj).forEach(function (k) { sp.append(k, obj[k]); }); return sp.toString(); }
    var fd = new FormData(); Object.keys(obj).forEach(function (k) { fd.append(k, obj[k]); }); return fd;
  }
  function size(o) { try { return JSON.stringify(o).length; } catch (e) { return 0; } }

  /* ---------- preparación (envío) ---------- */
  function newUid() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^A-Za-z0-9]/g, ''); }

  // Devuelve lista de objetos payload a enviar (1 si no hay que fragmentar). Índice 0 = fila base (chunk 1).
  async function prepare(parsed) {
    var obj = parsed.obj;
    var total = size(obj);
    var needs = total > LIM;
    // también si algún campo string supera el límite
    var biggest = null, bs = 0;
    Object.keys(obj).forEach(function (k) {
      var v = obj[k], s = (typeof v === 'string') ? v.length : size(v);
      if (typeof v === 'string' && isEnc(v) && v.length <= LIM) return;
      if (s > bs) { bs = s; biggest = k; }
    });
    if (!needs && bs > LIM) needs = true;
    if (!needs || !biggest) return [obj];

    var v = obj[biggest];
    var kind = typeof v === 'string' ? 'S' : 'J';
    var text = typeof v === 'string' ? v : JSON.stringify(v);
    var enc = await encode(kind, text);
    var overheadOthers = total - bs;
    var maxField = Math.max(5000, LIM - Math.min(overheadOthers, LIM - 5000));

    if (enc.length <= maxField) {                 // basta con comprimir
      var o1 = Object.assign({}, obj); o1[biggest] = enc;
      log('comprimido', biggest, text.length, '->', enc.length);
      return [o1];
    }
    // fragmentar
    var uid = newUid();
    var keyField = null;
    for (var i = 0; i < CFG.keyFields.length; i++) {
      var kf = CFG.keyFields[i];
      if (kf !== biggest && typeof obj[kf] === 'string' && obj[kf]) { keyField = kf; break; }
    }
    if (!keyField) warn('No se detectó campo clave; los fragmentos podrían sobrescribirse. Ajuste SYNC_NUBE_CFG.keyFields');
    var headLen = ('__CHUNK_' + 999 + '_' + 999 + '__' + uid + '|').length;
    var size1 = Math.max(1000, maxField - headLen);
    var n = Math.ceil(enc.length / size1), out = [];
    for (var c = 1; c <= n; c++) {
      var part = enc.slice((c - 1) * size1, c * size1);
      var oc = Object.assign({}, obj);
      oc[biggest] = '__CHUNK_' + c + '_' + n + '__' + uid + '|' + part;
      if (c > 1 && keyField) oc[keyField] = obj[keyField] + '__CHUNK_' + c + '_' + n + '__';
      out.push(oc);
    }
    log('fragmentado', biggest, text.length, 'chars ->', n, 'fragmentos');
    return out;
  }

  /* ---------- lectura (respuesta) ---------- */
  async function reconstruct(root) {
    var chunks = {};   // uid -> {n, parts:{i:str}}
    var base = [];     // {holder, key, uid}
    var drop = [];     // {parent, key, row?}

    (function walk(node, parent, pkey) {
      if (node && typeof node === 'object') {
        Object.keys(node).forEach(function (k) {
          var v = node[k];
          if (typeof v === 'string') {
            var m = CHUNK_RE.exec(v);
            if (m) {
              var i = +m[1], n = +m[2], uid = m[3];
              var ch = chunks[uid] || (chunks[uid] = { n: n, parts: {} });
              ch.parts[i] = v.slice(m[0].length);
              if (i === 1) base.push({ holder: node, key: k, uid: uid });
              else drop.push({ parent: parent, pkey: pkey, node: node, key: k });
            }
          } else if (v && typeof v === 'object') walk(v, node, k);
        });
      }
    })(root, null, null);

    // eliminar filas de fragmentos > 1
    drop.forEach(function (d) {
      if (d.parent && Array.isArray(d.parent)) { var ix = d.parent.indexOf(d.node); if (ix > -1) d.parent.splice(ix, 1); }
      else if (d.parent && d.pkey != null) delete d.parent[d.pkey];
      else delete d.node[d.key];
    });
    // unir y descomprimir
    for (var i = 0; i < base.length; i++) {
      var b = base[i], ch = chunks[b.uid], s = '', ok = true;
      for (var c = 1; c <= ch.n; c++) { if (ch.parts[c] == null) { ok = false; break; } s += ch.parts[c]; }
      if (!ok) { warn('Faltan fragmentos para', b.uid); continue; }
      try { b.holder[b.key] = isEnc(s) ? await decode(s) : s; } catch (e) { warn('No se pudo reconstruir', e); }
    }
    // valores comprimidos sin fragmentar
    async function decAll(node) {
      if (!node || typeof node !== 'object') return;
      for (var k in node) {
        var v = node[k];
        if (isEnc(v)) { try { node[k] = await decode(v); } catch (e) { warn('decode', e); } }
        else if (v && typeof v === 'object') await decAll(v);
      }
    }
    await decAll(root);
    return root;
  }

  function needsDecode(txt) {
    return txt.indexOf('__CHUNK_') > -1 || txt.indexOf(P_GZ) > -1 || txt.indexOf(P_LZ) > -1 || txt.indexOf(P_RW) > -1;
  }
  async function processResponse(resp) {
    try {
      var txt = await resp.clone().text();
      if (!needsDecode(txt)) return resp;
      var json = JSON.parse(txt);
      await reconstruct(json);
      var h = new Headers(resp.headers); h.delete('content-length');
      return new Response(JSON.stringify(json), { status: resp.status, statusText: resp.statusText, headers: h });
    } catch (e) { warn('respuesta no procesada', e); return resp; }
  }

  /* ---------- intercepta fetch ---------- */
  if (origFetch) {
    window.fetch = async function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url);
        var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        if (!isCloud(url)) return origFetch(input, init);

        if (method !== 'GET' && init && init.body != null) {
          var parsed = parseBody(init.body);
          if (parsed) {
            var list = await prepare(parsed);
            if (list.length > 1 || list[0] !== parsed.obj) {
              var send = function (o) { return origFetch(input, Object.assign({}, init, { body: buildBody(parsed.type, o) })); };
              for (var i = list.length - 1; i >= 1; i--) {     // primero fragmentos 2..N
                var r = await send(list[i]);
                try { await r.clone().text(); } catch (e) {}
              }
              return processResponse(await send(list[0]));       // la fila base al final
            }
          }
        }
        return processResponse(await origFetch(input, init));
      } catch (e) { warn('fallback fetch original', e); return origFetch(input, init); }
    };
  }

  /* ---------- intercepta XMLHttpRequest ---------- */
  var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__sn = { m: String(m).toUpperCase(), u: u }; return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (body) {
    var xhr = this, info = xhr.__sn, args = arguments;
    if (!info || !isCloud(info.u)) return XS.apply(xhr, args);

    // decodificar respuesta
    if (!xhr.__snHook) {
      xhr.__snHook = true;
      xhr.addEventListener('readystatechange', function () {
        if (xhr.readyState !== 4 || xhr.__snDone) return;
        xhr.__snDone = true;
      });
    }
    var parsed = (info.m !== 'GET') ? parseBody(body) : null;
    if (!parsed) { hookXhrResponse(xhr); return XS.apply(xhr, args); }

    prepare(parsed).then(async function (list) {
      if (list.length > 1 && origFetch) {
        for (var i = list.length - 1; i >= 1; i--) {
          try { await origFetch(info.u, { method: info.m, body: buildBody(parsed.type, list[i]), mode: 'no-cors' }); } catch (e) { warn('chunk xhr', e); }
        }
      }
      hookXhrResponse(xhr);
      XS.call(xhr, list[0] === parsed.obj ? body : buildBody(parsed.type, list[0]));
    }).catch(function (e) { warn('xhr fallback', e); XS.apply(xhr, args); });
  };
  function hookXhrResponse(xhr) {
    if (xhr.__snResp) return; xhr.__snResp = true;
    var rt = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText');
    var rs = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'response');
    // Las lecturas XHR son síncronas; descomprimir solo es posible sin gzip → se informa
    xhr.addEventListener('load', function () {
      try {
        var t = rt.get.call(xhr);
        if (t && needsDecode(t)) warn('Respuesta fragmentada/comprimida vía XHR: use fetch para lectura automática.');
      } catch (e) {}
    });
  }

  /* ---------- utilidades públicas para depuración / uso manual ---------- */
  window.SyncNubeChunked = {
    version: '1.0',
    config: CFG,
    prepare: function (obj) { return prepare({ type: 'json', obj: obj }); },
    reconstruct: reconstruct
  };
  log('activo · límite por celda', LIM);
})();
