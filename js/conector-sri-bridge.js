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

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window || !d || d.source !== SRC || d.type !== 'XML_LOTE' || !d.lote) return;
    var l = d.lote;
    if ((l.modo !== 'ventas' && l.modo !== 'compras') || vistos[l.id]) return;
    vistos[l.id] = 1; procesar(l);
  });

  try { console.info('Conector SRI: parser TXT ' + (/FIX-TXT-SRI2/.test(String(window.importarTxtFacturasRecibidas)) ? 'corregido (v2)' : 'OTRA DEFINICIÓN ACTIVA, revisar')); } catch (e) {}
})();
