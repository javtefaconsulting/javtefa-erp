/* js/enlace-conciliacion.js · Bloque 3: clasificador + bancarización -> Conciliación Tributaria.
   Solo lectura sobre contData. Únicamente cambia el campo ctNoDed cuando el contador lo confirma. */
(function () {
  'use strict';
  if (window.JV_ENLACE_CONC) return;
  var minimo = 500;
  fetch(window.JAVTEFA_PARAMS_URL || 'parametros_sri.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { var v = +(j.tributario_sri || {}).bancarizacion_minimo_usd; if (v > 0) minimo = v; })
    .catch(function (e) { console.warn('Conciliación: se usa umbral 500', e); });

  function c(x) { return Math.round((+x || 0) * 100); }
  function fm(n) { return (n / 100).toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (k) { return '&#' + k.charCodeAt(0) + ';'; }); }
  function cliente() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }

  function tipo(cli) {
    var ruc = String(cli.ruc || cli.ident || '').replace(/\D/g, '');
    var reg = [cli.regimen, cli.tipoContribuyente, cli.tipoContrib].join(' ');
    if (/rimpe|negocio popular|emprendedor/i.test(reg)) return { rimpe: true, texto: 'RIMPE: el impuesto se calcula sobre ingresos; los gastos no deducibles no modifican la base.' };
    if (ruc.length === 13 && /[69]/.test(ruc[2])) return { texto: 'Sociedad (F101): registre el valor en "Otros gastos no deducibles" (casillero 708).' };
    return { texto: 'Persona natural (F102): si lleva contabilidad, va a la conciliación; si no, excluya estos gastos de las deducciones.' };
  }

  /* per = AAAA o AAAA-MM. Solo suma lo contabilizado: lo no registrado como gasto no se reintegra. */
  function analizar(cli, per) {
    var filas = [], total = 0, iva = 0;
    ((cli.contData || {}).compras || []).forEach(function (k) {
      if (!k || String(k.fecha).indexOf(per) !== 0 || k.anulado || /anulad/i.test(k.estado || '')) return;
      var noDed = [k.clasificacion, k.rubro].indexOf('NO_DEDUCIBLE') >= 0;
      var pago = String(k.pago || k.formaPago || '');
      var efectivo = c(k.total) > c(minimo) && (/efectivo/i.test(pago) || pago === '01');
      if (!noDed && !efectivo) return;
      var valor = c(k.base) + c(k.base0) || c(k.total) - c(k.iva);
      var suma = k.asientoId != null;
      if (suma) total += valor;
      if (efectivo) iva += c(k.iva);
      filas.push({ ref: (k.num || 's/n') + ' · ' + (k.prov || k.provIdent || ''), valor: valor, suma: suma,
        motivo: [noDed ? 'No deducible (clasificador)' : '', efectivo ? 'Efectivo sobre $' + minimo : ''].filter(Boolean).join(' + ') });
    });
    return { filas: filas, total: total, iva: iva };
  }

  function abrir() {
    var cli = cliente();
    if (!cli) return alert('Seleccione un cliente');
    var v = document.createElement('div');
    v.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:99999;display:flex;align-items:center;justify-content:center';
    v.innerHTML = '<div style="background:#fff;color:#0F294A;width:min(760px,94vw);max-height:88vh;overflow:auto;padding:20px;border-radius:12px">' +
      '<b>Gastos no deducibles y bancarización</b><p>Período (AAAA o AAAA-MM) <input data-p class="inp" style="width:130px" value="' + new Date().getFullYear() + '"> ' +
      '<button class="btn btn-g" data-a="ver">Revisar</button> <button class="btn btn-o" data-a="x">Cerrar</button></p><div data-r></div></div>';
    document.body.appendChild(v);
    var ult = null;
    v.addEventListener('click', function (ev) {
      var a = ev.target.getAttribute('data-a');
      if (a === 'x') return v.remove();
      if (a === 'sumar' && ult) {
        var i = document.getElementById('ctNoDed');
        var previo = i.value === i.dataset.jvRes ? +i.dataset.jvSum || 0 : 0; // si el campo cambió, no se resta nada
        i.value = fm(c(i.value) - previo + ult.total);
        i.dataset.jvSum = ult.total;
        i.dataset.jvRes = i.value;
        if (typeof window.calcConcT === 'function') window.calcConcT();
        return v.remove();
      }
      if (a !== 'ver') return;
      var per = v.querySelector('[data-p]').value.trim();
      if (!/^\d{4}(-\d{2})?$/.test(per)) return;
      var t = tipo(cli), r = analizar(cli, per), puede = !t.rimpe && r.total > 0 && document.getElementById('ctNoDed');
      ult = r;
      v.querySelector('[data-r]').innerHTML = '<p>' + esc(t.texto) + '</p><ul style="list-style:disc;padding-left:20px">' +
        r.filas.map(function (f) { return '<li>' + esc(f.ref) + ': $' + fm(f.valor) + ' · ' + esc(f.motivo) + (f.suma ? '' : ' · sin asiento, no se suma') + '</li>'; }).join('') +
        '</ul><p><b>No deducible contabilizado: $' + fm(r.total) + '</b><br>IVA de pagos en efectivo sin derecho a crédito: $' + fm(r.iva) + ' (ajústelo en el F104)</p>' +
        (puede ? '<button class="btn btn-o" data-a="sumar">Sumar a gastos no deducibles</button>' : '');
    });
  }

  function boton() {
    var i = document.getElementById('ctNoDed');
    if (!i || document.getElementById('jvRevNoDed')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'jvRevNoDed'; b.className = 'btn btn-o btn-sm'; b.textContent = 'Revisar no deducibles'; b.onclick = abrir;
    i.parentNode.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boton); else boton();

  window.JV_ENLACE_CONC = { abrir: abrir, analizar: analizar };
})();
