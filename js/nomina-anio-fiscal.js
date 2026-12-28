/* js/nomina-anio-fiscal.js · Bloque 4: calcNomina usa el SBU del ejercicio del rol.
   No modifica core-01.js: cambia SBU solo mientras calcula y luego lo restaura. */
(function () {
  'use strict';
  if (window.JV_NOMINA_ANIO) return;
  var L = null, anioSel = null;

  function anioRol() {
    var n = document.getElementById('nSueldo'), sec = n && n.closest('section');
    var m = sec && sec.querySelector('input[type="month"]');
    if (m && /^\d{4}-\d{2}$/.test(m.value)) return +m.value.slice(0, 4);
    return anioSel || new Date().getFullYear();
  }
  function sbuDe(y) {
    var v = L && L['sbu_' + y + '_usd'], o = L && L['sbu_' + y];
    return v > 0 && !(o && o.activo === false) ? v : null;
  }
  function aviso(y, v) {
    var n = document.getElementById('nSueldo');
    if (!n) return;
    var a = document.getElementById('jvSbuRol');
    if (!a) { a = document.createElement('small'); a.id = 'jvSbuRol'; n.parentNode.appendChild(a); }
    a.textContent = v ? 'SBU aplicado ' + y + ': $' + v : 'SBU ' + y + ' no disponible: se usa el vigente';
  }
  function envolver() {
    var original = window.calcNomina;
    if (typeof original !== 'function' || original.jvAnio) return;
    var nuevo = function () {
      var y = anioRol(), v = sbuDe(y), previo;
      try { previo = SBU; if (v) SBU = v; } catch (e) { v = null; }
      try { return original.apply(this, arguments); }
      finally { if (v) SBU = previo; aviso(y, v); }
    };
    nuevo.jvAnio = true;
    window.calcNomina = nuevo;
  }
  window.addEventListener('jv:anio-fiscal', function (ev) {
    anioSel = +(ev && ev.detail && ev.detail.anio) || null;
  });
  window.addEventListener('load', function () {
    fetch(window.JAVTEFA_PARAMS_URL || 'parametros_sri.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { L = j.laboral_iess || null; envolver(); })
      .catch(function (e) { console.warn('Nómina por ejercicio: parámetros no cargados', e); });
  });
  window.JV_NOMINA_ANIO = { anio: anioRol, sbu: sbuDe };
})();
