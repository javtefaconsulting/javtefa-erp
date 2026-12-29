/* Cuadre cruzado RDEP vs F103 */
(function modulo() {
  'use strict';
  if (window.JVCuadreRdep) return;
  var MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var cli = function () { return (typeof activeCli !== 'undefined' && activeCli && activeCli.contData) ? activeCli : null; };
  var cent = function (v) { return Math.round((Number(v) || 0) * 100); };
  var usd = function (c) { return '$' + (c / 100).toFixed(2); };
  var lleno = function (v) { return v !== undefined && v !== null && String(v) !== ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var api = function () {
    var k = Object.keys(window).find(function (n) {
      try { var o = window[n]; return !!(o && typeof o === 'object' && o.calcularTrabajador && o.generarRdepXml); } catch (e) { return false; }
    });
    return k ? window[k] : null;
  };
  function datos(anio) {
    var d = cli().contData.cuadreRdep = cli().contData.cuadreRdep || {};
    return d[anio] = d[anio] || { m352: [], m302: [], t352: '', t302: '' };
  }

  function rdep(anio) {
    var r = cli().contData.agp && cli().contData.agp.relDep, w = (r && r.trabajadores) || [], A = api();
    var out = { n: w.length, ir: 0, ing: 0, errores: [] };
    if (!A) { out.errores.push('El módulo RDEP no está disponible.'); return out; }
    w.forEach(function (t, i) {
      try {
        var F = A.calcularTrabajador(cli(), t, anio).F;   // valores en centavos
        out.ir += (F.valRet || 0) + (F.valImpAsuEsteEmpl || 0);
        out.ing += F.ingGravConEsteEmpl || 0;
      } catch (e) { out.errores.push('Trabajador ' + (i + 1) + ': ' + e.message); }
    });
    return out;
  }
  // Si hay algún mes digitado manda la suma mensual; si no, el acumulado anual
  function declarado(d, k) {
    var meses = d['m' + k].filter(lleno);
    if (meses.length) return { hay: true, meses: meses.length, c: meses.reduce(function (s, v) { return s + cent(v); }, 0) };
    return { hay: lleno(d['t' + k]), meses: 0, c: cent(d['t' + k]) };
  }

  function fila(nombre, calc, dec, valido, informativo) {
    var dif = calc - dec.c, txt = '<span style="color:#6b7280">sin dato</span>';
    if (valido && dec.hay) txt = '<b style="color:' + (!dif ? '#16a34a' : informativo ? '#d97706' : '#dc2626') + '">' + usd(dif) +
      (!dif ? ' · cuadra' : informativo ? ' · aviso informativo' : ' · REVISAR') + '</b>';
    return '<tr><td>' + nombre + '</td><td>' + (valido ? usd(calc) : '—') + '</td><td>' + (dec.hay ? usd(dec.c) : '—') +
      (dec.meses && dec.meses < 12 ? '<br><small style="color:#d97706">solo ' + dec.meses + ' de 12 meses</small>' : '') + '</td><td>' + txt + '</td></tr>';
  }
  function pintar(card) {
    if (!cli()) { card.innerHTML = ''; return; }
    var anio = +card.getAttribute('data-anio'), d = datos(anio), r = rdep(anio), valido = r.n > 0 && !r.errores.length;
    var inp = function (k, i, v) { return '<input type="number" step="0.01" class="inp" style="width:110px" data-k="' + k + '" data-i="' + i + '" value="' + esc(v) + '">'; };
    var abierto = card.querySelector('details') && card.querySelector('details').open;
    card.innerHTML = '<h3><b>Cuadre cruzado RDEP vs. F103 · ' + anio + '</b></h3>' +
      '<p><small>' + r.n + ' trabajador(es) cargados en F107/RDEP. Verifique que correspondan al ejercicio ' + anio + '.</small></p>' +
      r.errores.map(function (e) { return '<p style="color:#dc2626">' + esc(e) + '</p>'; }).join('') +
      '<div style="overflow-x:auto"><table class="tbl"><tr><th>Concepto</th><th>Anexo RDEP</th><th>F103 ene–dic</th><th>Diferencia</th></tr>' +
      fila('IR retenido (cas. 352)', r.ir, declarado(d, '352'), valido, false) +
      fila('Ingresos gravados (cas. 302)', r.ing, declarado(d, '302'), valido, true) + '</table></div>' +
      '<p>Acumulado anual: cas. 352 ' + inp('t352', '', d.t352) + ' cas. 302 ' + inp('t302', '', d.t302) + '</p>' +
      '<details' + (abierto ? ' open' : '') + '><summary>Ingresar mes por mes (reemplaza al acumulado)</summary><table class="tbl"><tr><th>Mes</th><th>Cas. 352</th><th>Cas. 302</th></tr>' +
      MESES.map(function (m, i) { return '<tr><td>' + m + '</td><td>' + inp('m352', i, d.m352[i]) + '</td><td>' + inp('m302', i, d.m302[i]) + '</td></tr>'; }).join('') + '</table></details>' +
      '<p><small>Cualquier ajuste por horas extras, bonos o retención en exceso debe regularizarse en el rol y F103 de diciembre antes de presentar el RDEP en enero.</small></p>' +
      '<button type="button" class="btn btn-n btn-sm" data-act="1">Actualizar</button>';
  }
  function tarjeta(origen, anio) {
    var c = document.createElement('div');
    c.className = 'jv-cuadre-rdep';
    c.setAttribute('data-origen', origen);
    c.setAttribute('data-anio', anio);
    c.style.cssText = 'display:block;border:1px solid #94a3b8;border-radius:8px;padding:10px;margin:10px 0';
    c.addEventListener('change', function (e) {
      e.stopPropagation();
      var k = e.target.getAttribute('data-k'), i = e.target.getAttribute('data-i');
      if (!k || !cli()) return;
      var d = datos(+c.getAttribute('data-anio'));
      if (i === '') d[k] = e.target.value; else d[k][+i] = e.target.value;
      if (typeof window.sv === 'function') window.sv();
      pintar(c);
    });
    c.addEventListener('click', function (e) { if (e.target.getAttribute('data-act')) pintar(c); });
    var A = api();
    pintar(c);
    if (A && A.cargarParametros) A.cargarParametros().then(function () { pintar(c); }).catch(function (e) { console.warn(e); });
    return c;
  }
  function colocar(origen, anio, insertar) {
    var sel = '.jv-cuadre-rdep[data-origen="' + origen + '"]', ya = document.querySelector(sel);
    var ident = cli() ? String(cli().ident || cli().ruc) : '';
    if (ya && ya.getAttribute('data-anio') === String(anio) && ya.getAttribute('data-cli') === ident) return;
    if (ya) ya.remove();
    if (!cli()) return;
    var c = tarjeta(origen, anio);
    c.setAttribute('data-cli', ident);
    insertar(c);
  }
  function revisar() {
    var boton = document.getElementById('agpX');
    if (boton) {
      var a = document.getElementById('jvAnio');
      var primero = document.getElementById('agpGo') || boton;
      colocar('f107', +(a && a.value) || new Date().getFullYear(), function (c) { primero.parentNode.insertBefore(c, primero); });
    }
    var sec = document.getElementById('sec-cPrecierre'), s = sec && sec.querySelector('select[data-pc="anio"]');
    if (s) colocar('pc', +s.value, function (c) { s.closest('.panel').appendChild(c); });
  }
  var pendiente = false;
  new MutationObserver(function () {
    if (pendiente) return;
    pendiente = true;
    setTimeout(function () { pendiente = false; try { revisar(); } catch (e) { console.warn(e); } }, 100);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', function (e) { if (e.target.id === 'jvAnio') revisar(); });
  revisar();
  window.JVCuadreRdep = { rdep: rdep, revisar: revisar };
})();
