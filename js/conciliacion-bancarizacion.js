// Generado por aplicar_conciliacion.js
(function modulo() {
  var UMBRAL = null, DIAS_ANTES = 5, DIAS_DESPUES = 45, verHistorial = false;
  var ESTADO = 'Verificada en extracto bancario';
  var cli = function () { try { return typeof activeCli !== 'undefined' ? activeCli : window.activeCli; } catch (e) { return null; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var cents = function (v) { return Math.round((parseFloat(String(v == null ? 0 : v).replace(/,/g, '')) || 0) * 100); };
  var aviso = function (t) { if (typeof window.toast === 'function') window.toast(t); else alert(t); };
  var guardar = function () { if (typeof window.sv === 'function') window.sv(); else aviso('No se pudo guardar la verificación bancaria'); };
  var dias = function (a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 864e5); };
  var firma = function (b) { return [b.fecha, Math.abs(b.cents), String(b.doc || '').trim(), String(b.concepto || '').trim()].join('|'); };

  function buscar(o, k) {
    if (!o || typeof o !== 'object') return null;
    if (o[k] != null) return o[k];
    for (var i in o) { var r = buscar(o[i], k); if (r != null) return r; }
    return null;
  }
  fetch('parametros_sri.json').then(function (r) { return r.json(); }).then(function (j) {
    var v = Number(buscar(j, 'bancarizacion_minimo_usd'));
    if (v > 0) { UMBRAL = v; pintar(); }
  }).catch(function (e) { console.warn('parametros_sri.json no disponible', e); });

  function grandes(c) {
    return ((c.contData && c.contData.compras) || []).filter(function (g) {
      return g && g.estado !== 'ANULADA' && cents(g.total) > cents(UMBRAL);
    });
  }

  // Cruza debitos del extracto con compras > umbral. Solo marca cuando la pareja es unica.
  function cruzar(c, S) {
    var a = cli();
    if (UMBRAL == null || !a || !S || !S.bank || String(a.ruc).trim() !== S.ruc) return;
    var compras = grandes(a), usados = {}, veces = {}, pares = [];
    compras.forEach(function (g) { if (g.verifBanco) usados[g.verifBanco.key] = 1; });
    var cuenta = S.accs && S.accs[S.accIdx] ? S.accs[S.accIdx].nom : '';
    S.bank.forEach(function (b) {
      if (b.cents >= 0) return;
      var f = firma(b); veces[f] = (veces[f] || 0) + 1;
      var key = cuenta + '|' + f + '|' + veces[f];
      if (usados[key]) return;
      compras.forEach(function (g) {
        if (g.verifBanco || (g.verifDescartada || []).indexOf(key) >= 0) return;
        var total = cents(g.total), neto = total - cents(g.retRenta) - cents(g.retIva), monto = -b.cents;
        if (Math.abs(monto - total) > 1 && Math.abs(monto - neto) > 1) return;
        var d = dias(b.fecha, g.fecha);
        if (!(d >= -DIAS_ANTES && d <= DIAS_DESPUES)) return;
        pares.push({ g: g, b: b, key: key });
      });
    });
    var porCompra = new Map(), porMov = {};
    pares.forEach(function (p) { porCompra.set(p.g, (porCompra.get(p.g) || 0) + 1); porMov[p.key] = (porMov[p.key] || 0) + 1; });
    var n = 0;
    pares.forEach(function (p) {
      if (porCompra.get(p.g) !== 1 || porMov[p.key] !== 1) return;
      p.g.verifBanco = { estado: ESTADO, fecha: p.b.fecha, ref: p.b.doc || ('fila ' + p.b.fila), concepto: p.b.concepto,
        monto: -p.b.cents / 100, cuenta: cuenta, archivo: S.fileName, key: p.key, marcado: new Date().toISOString() };
      n++;
    });
    if (n) { guardar(); aviso(n + ' compra(s) verificada(s) en el extracto bancario'); }
    pintar();
  }

  function pintar() {
    var sec = document.getElementById('sec-cBanc'), c = cli();
    if (!sec) return;
    var box = document.getElementById('jvVerifBanco');
    if (!box) { box = document.createElement('div'); box.id = 'jvVerifBanco'; box.className = 'panel mt-3'; sec.appendChild(box); }
    if (!c || !c.contData) { box.innerHTML = ''; return; }
    if (UMBRAL == null) { box.innerHTML = 'No se pudo leer el umbral de bancarización en parametros_sri.json.'; return; }
    var l = grandes(c), ok = l.filter(function (g) { return g.verifBanco; }).length;
    box.innerHTML = '<h3 class="font-semibold text-navy-800 mb-2">Soporte en extracto bancario (compras &gt; $' + UMBRAL + ')</h3>' +
      '<p class="text-sm mb-2">Verificadas: <b>' + ok + '</b> · Pendientes: <b>' + (l.length - ok) + '</b></p>' +
      '<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Fecha</th><th>N°</th><th>Proveedor</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>' +
      l.map(function (g) {
        var v = g.verifBanco;
        return '<tr><td>' + esc(g.fecha) + '</td><td>' + esc(g.num) + '</td><td>' + esc(g.prov) + '</td><td>' + (cents(g.total) / 100).toFixed(2) + '</td><td>' +
          (v ? '<span style="color:#059669">' + ESTADO + '</span><br><small>' + esc(v.fecha) + ' · Ref. ' + esc(v.ref) + ' · $' + Number(v.monto).toFixed(2) + '</small>'
             : '<span style="color:#dc2626">Pendiente de respaldo bancario</span>') +
          '</td><td>' + (v ? '<button type="button" class="btn btn-o btn-sm" data-quitar="' + esc(g.id) + '">Quitar</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  document.addEventListener('click', function (e) {
    var id = e.target && e.target.getAttribute && e.target.getAttribute('data-quitar'), c = cli();
    if (id == null || !c || !confirm('¿Quitar esta verificación bancaria?')) return;
    var g = c.contData.compras.find(function (x) { return String(x.id) === id; });
    if (!g || !g.verifBanco) return;
    (g.verifDescartada = g.verifDescartada || []).push(g.verifBanco.key);
    delete g.verifBanco; guardar(); pintar();
  });

  // Descarta partidas que ya tienen asiento (tambien tras reimportar el extracto)
  function filtrar(sel, S) {
    var a = cli(), cuenta = S.res.acc.nom;
    var asientos = ((a && a.contData && a.contData.asientos) || []).filter(function (x) {
      return x.respaldo && x.respaldo.origen === 'Extracto bancario' && !x.anulado &&
        (x.detalle || x.lineas || []).some(function (l) { return (l.cuenta || l.nom) === cuenta; });
    });
    var libres = sel.filter(function (b) {
      var f = firma(b), iguales = S.bank.filter(function (z) { return firma(z) === f; });
      var hechos = asientos.filter(function (x) {
        var r = x.respaldo;
        return [r.fecha, Math.abs(cents(r.monto)), String(r.documento || '').trim(), String(r.concepto || '').trim()].join('|') === f;
      }).length;
      return iguales.indexOf(b) >= hechos;
    });
    if (libres.length < sel.length) aviso((sel.length - libres.length) + ' partida(s) ya estaban contabilizadas y se omiten');
    return libres;
  }

  function irFase3() {
    var b = document.querySelector('#navCliente [data-jcb="cliente"]');
    if (b) b.click();
  }
  function historial() {
    var b = document.querySelector('[onclick*="cConcB"]');
    verHistorial = true;
    if (b) b.click();
    verHistorial = false;
  }

  window.JV_CONC = { cruzar: cruzar, filtrar: filtrar, irFase3: irFase3, historial: historial };

  window.addEventListener('load', function () {
    var nav = window.navCli;
    window.navCli = function (e, s) {
      var r = typeof nav === 'function' ? nav.apply(this, arguments) : undefined;
      if (s === 'cConcB' && !verHistorial) setTimeout(irFase3, 50);
      if (s === 'cBanc') setTimeout(pintar, 50);
      return r;
    };
    window.guardarConcB = function () { aviso('La conciliación se registra ahora en Fase 3. El historial se conserva.'); irFase3(); };
    var sec = document.getElementById('sec-cBanc');
    if (sec) new MutationObserver(pintar).observe(sec, { attributes: true, attributeFilter: ['class'] });
  });
})();
