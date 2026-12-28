/* js/puente-import-guias.js · compSRI -> Importaciones y Guías de remisión.
   No altera compras, asientos ni guías. Solo agrega contData.impVinculos cuando el usuario vincula a un DAU. */
(function () {
  'use strict';
  if (window.JV_PUENTE) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  if (typeof window.esc === 'undefined') window.esc = esc;

  function datos() { try { return (typeof activeCli !== 'undefined' && activeCli && activeCli.contData) || null; } catch (e) { return null; } }
  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function dinero(x) { return (+x || 0).toFixed(2); }

  /* ---------- Importaciones ---------- */
  var AGENTE = /aduan|afianzad|courier|flete|forwarder|naviera|almacenera|maersk|\bdhl\b|fedex|senae/i;
  function candidatos(d) {
    var L = [];
    (d.compSRI || []).forEach(function (x) {
      var isd = (x.ret || []).filter(function (f) { return String(f.codigo) === '6' || String(f.codRet) === '4580'; });
      if (x.codDoc === '07' && isd.length) L.push({ k: x.clave, tipo: 'Retención ISD', fecha: x.fecha, num: x.num, quien: x.rol === 'E' ? x.tercero : x.emisor, valor: isd.reduce(function (t, f) { return t + (+f.valor || 0); }, 0) });
      if (x.codDoc === '03') L.push({ k: x.clave, tipo: 'Liquidación de compra (revisar si es del exterior)', fecha: x.fecha, num: x.num, quien: x.tercero, valor: x.total });
    });
    (d.compras || []).forEach(function (c) {
      if (c && AGENTE.test(c.prov || '')) L.push({ k: c.claveAcceso || 'compra-' + c.id, tipo: 'Posible gasto de importación', fecha: c.fecha, num: c.num, quien: c.prov, valor: c.total });
    });
    return L.sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });
  }
  function panel(secId) {
    var sec = document.getElementById(secId), d = datos();
    if (!sec) return;
    var p = sec.querySelector('[data-jv-imp]');
    if (!d) { if (p) p.remove(); return; }
    if (!p) {
      p = document.createElement('div'); p.className = 'panel mb-3'; p.setAttribute('data-jv-imp', '1'); sec.appendChild(p);
      p.addEventListener('change', function (ev) {
        var k = ev.target.getAttribute('data-k'), act = datos();
        if (!k || !act) return;
        act.impVinculos = act.impVinculos || {};
        if (ev.target.value) act.impVinculos[k] = ev.target.value; else delete act.impVinculos[k];
        if (typeof sv === 'function') sv();
      });
    }
    var daus = d.importaciones || [], v = d.impVinculos || {}, L = candidatos(d);
    p.innerHTML = '<h3 class="font-semibold">Retenciones ISD (4580) y gastos asociados a importación (' + L.length + ')</h3>' +
      (daus.length ? '' : '<p class="text-xs">Registre primero un DAU para poder vincular.</p>') +
      '<div style="overflow-x:auto;max-height:320px"><table class="w-full text-xs"><thead><tr><th>Fecha</th><th>Tipo</th><th>Documento</th><th>Emisor</th><th>Valor</th><th>DAU</th></tr></thead><tbody>' +
      L.map(function (x) {
        return '<tr><td>' + esc(x.fecha) + '</td><td>' + esc(x.tipo) + '</td><td>' + esc(x.num) + '</td><td>' + esc(x.quien) + '</td><td>' + dinero(x.valor) + '</td><td><select data-k="' + esc(x.k) + '"' + (daus.length ? '' : ' disabled') + '><option value="">Sin vincular</option>' +
          daus.map(function (i) { return '<option value="' + esc(i.id) + '"' + (String(v[x.k]) === String(i.id) ? ' selected' : '') + '>' + esc(i.dau || i.id) + '</option>'; }).join('') + '</select></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- Guías de remisión ---------- */
  function tablaGuias() {
    var sec = document.getElementById('sec-cGuia');
    if (!sec) return null;
    var h = Array.prototype.filter.call(sec.querySelectorAll('h3'), function (e) { return /Gu[ií]as emitidas/i.test(e.textContent); })[0];
    var n = h;
    while (n && n !== sec && !n.querySelector('table')) n = n.parentElement;
    return n && n.querySelector('table');
  }
  function celda(titulo, x) {
    var t = titulo.toLowerCase(), z = (x.destinos || [])[0] || {};
    if (/fecha/.test(t)) return x.fecha;
    if (/n[uú]m|n°|gu[ií]a|secuencial/.test(t)) return x.num;
    if (/destinat|cliente/.test(t)) return z.nombre;
    if (/destino|llegada/.test(t)) return z.llegada;
    if (/origen|partida/.test(t)) return x.dirPartida;
    if (/transport/.test(t)) return x.razonSocialTransportista;
    if (/placa/.test(t)) return x.placa;
    if (/motivo/.test(t)) return z.motivo;
    if (/estado/.test(t)) return 'XML importado';
    return '';
  }
  function guias() {
    var tabla = tablaGuias(), d = datos();
    if (!tabla || !tabla.tBodies[0]) return;
    var tb = tabla.tBodies[0], solo = document.getElementById('grSoloPend');
    var previas = tb.querySelectorAll('tr[data-jv]');
    var vistos = {};
    ((d && d.guias) || []).forEach(function (g) {
      [g.claveAcceso, g.autorizacion, g.numeroAutorizacion, g.num].forEach(function (k) { if (dig(k)) vistos[dig(k)] = 1; });
    });
    var L = !d || (solo && solo.checked) ? [] : (d.compSRI || []).filter(function (x) {
      return x.codDoc === '06' && x.rol === 'E' && !vistos[dig(x.clave)] && !vistos[dig(x.num)];
    });
    var firma = L.map(function (x) { return x.clave; }).join();
    if (previas.length === L.length && (tb.dataset.jvFirma || '') === firma) return; // ya está al día
    Array.prototype.forEach.call(previas, function (r) { r.remove(); });
    tb.dataset.jvFirma = firma;
    if (!L.length) return;
    var vacia = tb.rows.length === 1 && tb.rows[0].cells.length === 1;
    if (vacia) tb.rows[0].remove();
    var titulos = Array.prototype.map.call(tabla.querySelectorAll('thead th'), function (th) { return th.textContent; });
    L.forEach(function (x) {
      var tr = tb.insertRow(); tr.setAttribute('data-jv', '1');
      titulos.forEach(function (t) { tr.insertCell().textContent = celda(t, x) || ''; });
    });
  }

  function refrescar() {
    try { panel('sec-cImp'); panel('sec-cLiq'); guias(); } catch (e) { console.warn('Puente', e); }
  }
  function iniciar() {
    var tabla = tablaGuias();
    if (tabla && tabla.tBodies[0]) new MutationObserver(guias).observe(tabla.tBodies[0], { childList: true });
    document.addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('[data-s="cImp"],[data-s="cLiq"],[data-s="cGuia"]')) setTimeout(refrescar, 250);
    });
    var solo = document.getElementById('grSoloPend');
    if (solo) solo.addEventListener('change', function () { setTimeout(guias, 100); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.JV_PUENTE = { refrescar: refrescar, candidatos: candidatos };
})();
