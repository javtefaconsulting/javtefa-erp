/* js/conector-sri-bridge.js · Receptor postMessage del Conector SRI (extensión Chrome). Agentes 1, 2 y 6.
   Inyecta los XML recibidos en los importadores reales: Compras → importarXmlFacturasRecibidas, Ventas → previsualizarXmlVentasSRI.
   No toca el desglose MP/MOD/MOI, el Kárdex ni los asientos: las compras quedan «REVISAR» listas para clasificar. */
(function () {
  'use strict';
  var SRC = 'JAVTEFA_CONECTOR_SRI', MAXN = 500, MAXB = 3e6, cola = [], tmr = null, vistos = {};
  function cli() { return (typeof activeCli !== 'undefined' && activeCli) ? activeCli : null; }
  function ack(l, estado, resumen) { window.postMessage({ source: 'JAVTEFA_ERP', type: 'ACK', lote: l && l.id, estado: estado, resumen: resumen }, '*'); }
  function say(m, er) { try { toast(m, er); } catch (e) { console.log(m); } }
  function pub() { try { document.documentElement.dataset.javtefaCli = cli() ? '1' : ''; } catch (e) {} }
  setInterval(pub, 1500); pub();

  function decod(x) { return String(x).replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
  function tag(s, n) { var m = s.match(new RegExp('<' + n + '(?:\\s[^>]*)?>([^<]*)</' + n + '>')); return m ? m[1].trim() : ''; }
  function mismo(a, b) { a = String(a || '').replace(/\D/g, ''); b = String(b || '').replace(/\D/g, ''); return a.length >= 10 && b.length >= 10 && a.slice(0, 10) === b.slice(0, 10); }

  /* Aislamiento por RUC (regla 4): compras → comprador = cliente activo; ventas → emisor = cliente activo. Solo facturas (01) con clave de 49 dígitos. */
  function validar(l, c) {
    var ok = [], rech = [];
    (l.items || []).slice(0, MAXN).forEach(function (it) {
      var k = it && it.clave, x = it && it.xml;
      if (!/^\d{49}$/.test(k || '') || typeof x !== 'string' || x.length > MAXB) return rech.push(k || '?');
      var s = decod(x);
      if (s.indexOf(k) < 0 || k.substr(8, 2) !== '01') return rech.push(k);
      if (!mismo(l.modo === 'ventas' ? tag(s, 'ruc') : tag(s, 'identificacionComprador'), c.ident)) return rech.push(k);
      ok.push(new File([x], k + '.xml', { type: 'text/xml' }));
    });
    return { ok: ok, rech: rech };
  }

  async function procesar(l) {
    var c = cli();
    if (!c) { cola.push(l); ack(l, 'EN_COLA', (l.items || []).length + ' comprobante(s) en espera: entre a un cliente del ERP.'); say('Conector SRI: ' + (l.items || []).length + ' comprobante(s) en espera. Entre a un cliente.'); return esperar(); }
    var v = validar(l, c), dest = l.modo === 'ventas' ? 'Ventas' : 'Compras / Gastos';
    if (!v.ok.length) { ack(l, 'RECHAZADO', 'Ninguna factura válida para ' + c.nombre + ' (' + v.rech.length + ' omitidas por RUC, tipo o formato).'); say('Conector SRI: ningún comprobante corresponde al RUC de ' + c.nombre, true); return; }
    say('Conector SRI → ' + dest + ' · ' + c.nombre + ': ingresando ' + v.ok.length + ' factura(s)…');
    try {
      var res;
      if (l.modo === 'ventas') {
        var inp = document.getElementById('impXmlEmitidos');
        if (typeof previsualizarXmlVentasSRI !== 'function' || typeof importarXmlVentasSRI !== 'function' || !inp) throw new Error('importador de Ventas no disponible');
        navCli(null, 'cFact');
        /* Destino automático: con clave de 49 dígitos y total > $0 se importa directo; $0.00 queda en vista previa; claves ya registradas se omiten. */
        var yaReg = JSON.stringify((c.contData && c.contData.ventas) || []);
        var auto = l.destino !== 'manual', directos = [], cero = [], dup = 0, vistosLote = {};
        for (var i = 0; i < v.ok.length; i++) {
          var f = v.ok[i], k = f.name.slice(0, -4), tot = parseFloat(tag(decod(await f.text()), 'importeTotal'));
          if (yaReg.indexOf(k) >= 0 || vistosLote[k]) { dup++; continue; }
          vistosLote[k] = 1;
          (auto && /^\d{49}$/.test(k) && tot > 0 ? directos : cero).push(f);
        }
        var poner = function (a) { var dt = new DataTransfer(); a.forEach(function (x) { dt.items.add(x); }); inp.files = dt.files; };
        if (directos.length) { poner(directos); await importarXmlVentasSRI(true); }
        if (cero.length) { poner(cero); await previsualizarXmlVentasSRI(); }
        res = directos.length + ' factura(s) importadas directo' + (cero.length ? ' · ' + cero.length + ' en vista previa ($0.00 o modo manual)' : '') + (dup ? ' · ' + dup + ' duplicada(s) omitida(s)' : '');
      } else {
        if (typeof importarXmlFacturasRecibidas !== 'function') throw new Error('importador de Compras no disponible');
        navCli(null, 'cComp');
        await importarXmlFacturasRecibidas(v.ok);
        res = (document.getElementById('impXmlAutoStatus') || {}).textContent || (v.ok.length + ' XML importados');
      }
      try { bit('Conector SRI', l.modo + ' · ' + v.ok.length + ' XML · ' + res); } catch (e) {}
      ack(l, 'IMPORTADO', res + (v.rech.length ? ' · ' + v.rech.length + ' omitidas' : ''));
    } catch (e) { ack(l, 'RECHAZADO', e.message); say('Conector SRI: ' + e.message, true); }
  }

  function esperar() {
    if (tmr) return;
    tmr = setInterval(function () {
      if (!cli()) return;
      clearInterval(tmr); tmr = null;
      var q = cola.splice(0);
      (async function () { for (var i = 0; i < q.length; i++) await procesar(q[i]); })();
    }, 1500);
  }

  /* Bloque A · historial_declaraciones (Consulta de declaraciones SRI → declaracionesSRI del cliente activo). Aislamiento por RUC; sin borrado; anti-duplicado por No. de serie. */
  var colaH = [], tmrH = null, KH = ['formulario', 'tipoObligacion', 'periodoFiscal', 'tipo', 'noSerie', 'fechaDeclaracion', 'vencimiento', 'estadoPago', 'estadoDeclaracion'], ESPERA_H = 30 * 60 * 1000;
  function claveH(o) { return o.noSerie ? 'S|' + o.noSerie : 'C|' + [o.formulario, o.periodoFiscal, o.tipo, o.fechaDeclaracion].join('|'); }
  function guardarHist(l, c) {
    var d = l.datos, cd = c.contData || (typeof ctBase === 'function' ? (c.contData = ctBase()) : (c.contData = {}));
    var arr = Array.isArray(cd.declaracionesSRI) ? cd.declaracionesSRI : (cd.declaracionesSRI = []), have = {}, nuevas = 0, dup = 0, act = 0, inval = 0, ahora = new Date().toISOString();
    arr.forEach(function (o) { have[claveH(o)] = o; });
    d.filas.slice(0, 5000).forEach(function (f) {
      if (!f || typeof f !== 'object') return inval++;
      var o = {};
      KH.forEach(function (k) { o[k] = String(f[k] == null ? '' : f[k]).replace(/\s+/g, ' ').trim().slice(0, 200); });
      if (!o.formulario && !o.noSerie) return inval++;
      var k = claveH(o);
      var ex = have[k];
      if (ex) {   /* mismo No. de serie: solo se actualizan Estado de pago / Estado de declaración (con rastro en ex.cambios; no se borra nada) */
        var ch = false;
        ['estadoPago', 'estadoDeclaracion'].forEach(function (cp) {
          if (o[cp] && o[cp] !== ex[cp]) { (ex.cambios = ex.cambios || []).push({ campo: cp, de: ex[cp], a: o[cp], en: ahora }); ex[cp] = o[cp]; ch = true; }
        });
        if (ch) { ex.actualizadoEn = ahora; act++; } else dup++;
        return;
      }
      have[k] = o; o.ruc = String(d.ruc).replace(/\D/g, ''); o.razonSocial = String(d.razonSocial || '').slice(0, 200); o.importadoEn = ahora; o.origen = 'Conector SRI';
      arr.push(o); nuevas++;
    });
    var res = nuevas + ' declaración(es) nueva(s)' + (act ? ' · ' + act + ' con estado actualizado (pago/declaración)' : '') + (dup ? ' · ' + dup + ' sin cambios (No. de serie ya registrado)' : '') + (inval ? ' · ' + inval + ' inválida(s)' : '') + ' · total ' + arr.length;
    try { bit('Conector SRI', 'historial_declaraciones · RUC ' + d.ruc + ' · ' + res); } catch (e) {}
    try { sv(); } catch (e) {}
    try { if (window.ERPStorage) ERPStorage.flush(); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('jv:declaraciones-sri-actualizadas', { detail: { ruc: d.ruc, cliente: c.nombre, nuevas: nuevas, actualizadas: act, duplicadas: dup, total: arr.length } })); } catch (e) {}
    ack(l, 'IMPORTADO', res); say('Conector SRI · ' + c.nombre + ': ' + res);
  }
  function procesarHist(l) {
    var d = l.datos || {};
    if (!/^\d{13}$/.test(String(d.ruc || '')) || !Array.isArray(d.filas) || !d.filas.length) { ack(l, 'RECHAZADO', 'Historial inválido (sin RUC de 13 dígitos o sin filas).'); return; }
    var c = cli();
    if (c && mismo(d.ruc, c.ident)) return guardarHist(l, c);
    if (!l.t) l.t = Date.now();
    colaH.push(l);
    ack(l, 'EN_COLA', d.filas.length + ' declaración(es) en espera: ' + (c ? 'el cliente activo (' + c.nombre + ') no tiene el RUC ' + d.ruc : 'entre a un cliente') + '. Abra el cliente con RUC ' + d.ruc + (d.razonSocial ? ' (' + d.razonSocial + ')' : '') + '.');
    say('Conector SRI: historial de declaraciones en espera para el RUC ' + d.ruc + '.');
    if (tmrH) return;
    tmrH = setInterval(function () {
      var c2 = cli(), ahora = Date.now(), resto = [];
      colaH.splice(0).forEach(function (h) {
        if (c2 && mismo(h.datos.ruc, c2.ident)) guardarHist(h, c2);
        else if (ahora - h.t > ESPERA_H) ack(h, 'RECHAZADO', 'Historial del RUC ' + h.datos.ruc + ' descartado tras 30 min sin abrir ese cliente. Vuelva a enviarlo desde el SRI.');
        else resto.push(h);
      });
      colaH = resto;
      if (!colaH.length) { clearInterval(tmrH); tmrH = null; }
    }, 1500);
  }

  document.documentElement.dataset.javtefaDocs = '1'; /* avisa a la extensión que este ERP sabe archivar PDFs */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source === window && d && d.source === SRC && d.type === 'documento_sri' && d.doc) {
      var A = window.JV_SRI_ARCHIVADOR;
      if (A && A.recibirDocumento) A.recibirDocumento(d.doc); else (window.__JV_SRI_DOCS = window.__JV_SRI_DOCS || []).push(d.doc);
      return;
    }
    if (e.source === window && d && d.source === SRC && d.type === 'historial_declaraciones' && d.datos) {
      var hid = d.id || ('H-' + (d.datos.ruc || '') + '-' + (d.datos.extraidoEn || ''));
      if (vistos[hid]) return;
      vistos[hid] = 1; procesarHist({ id: hid, datos: d.datos }); return;
    }
    if (e.source !== window || !d || d.source !== SRC || d.type !== 'XML_LOTE' || !d.lote) return;
    var l = d.lote;
    if ((l.modo !== 'ventas' && l.modo !== 'compras') || vistos[l.id]) return;
    vistos[l.id] = 1; procesar(l);
  });

  try { console.info('Conector SRI: parser TXT ' + (/FIX-TXT-SRI2/.test(String(window.importarTxtFacturasRecibidas)) ? 'corregido (v2)' : 'OTRA DEFINICIÓN ACTIVA, revisar')); } catch (e) {}
})();
