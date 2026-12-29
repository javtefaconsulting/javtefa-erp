/* Activos Fijos y Depreciación mensual (línea recta, topes RLRTI art. 28 num. 6) */
(function () {
  'use strict';
  var CATS = {
    inmueble: ['Inmuebles (sin terreno)', 5],
    maquinaria: ['Maquinaria, muebles, enseres, instalaciones', 10],
    vehiculo: ['Vehículos y transporte', 20],
    computo: ['Equipo de cómputo y software', 33]
  };
  var GASTO = { cod: '5.2.07', nom: 'Depreciación', tipo: 'Gasto' };
  var ACUM = { cod: '1.2.02', nom: 'Depreciación Acumulada PPE', tipo: 'Activo' };
  var compraSel = null;

  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((+x + Number.EPSILON) * 100) / 100; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var aviso = function (m, e) { if (typeof window.toast === 'function') window.toast(m, e); else alert(m); };
  var guardar = function () { if (typeof window.sv === 'function') window.sv(); };
  var cont = function () { return (typeof activeCli !== 'undefined' && activeCli) ? activeCli.contData : null; };
  var lista = function () { var d = cont(); return d.activosFijos || (d.activosFijos = []); };
  var regs = function () { var d = cont(); return d.depreciaciones || (d.depreciaciones = []); };
  var mesActual = function () { var h = new Date(); return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'); };
  var mesSiguiente = function (fecha) {
    var y = +fecha.slice(0, 4), m = +fecha.slice(5, 7) + 1;
    if (m > 12) { m = 1; y++; }
    return y + '-' + String(m).padStart(2, '0');
  };
  var finDeMes = function (p) { return p + '-' + new Date(+p.slice(0, 4), +p.slice(5, 7), 0).getDate(); };

  // Un mes está contabilizado si su asiento sigue vigente (no reversado ni anulado)
  function contabilizado(p) {
    var as = cont().asientos || [];
    var propios = as.filter(function (a) { return a.ref === 'dep-' + p; });
    var vivos = propios.filter(function (a) {
      return !as.some(function (y) { return (y.reversaDe != null && y.reversaDe == a.id) || (y.anulaA != null && y.anulaA == a.id); });
    });
    var reversas = as.filter(function (a) { return a.ref === 'rev-dep-' + p; }).length;
    return vivos.length > 0 && propios.length > reversas;
  }
  function acumulada(a) {
    return r2(regs().reduce(function (s, g) {
      if (!contabilizado(g.periodo)) return s;
      return s + g.items.reduce(function (t, i) { return t + (i.id === a.id ? i.v : 0); }, 0);
    }, +a.depIni || 0));
  }
  function calcular(p) {
    return lista().map(function (a) {
      if (a.baja || a.inicio > p) return null;
      var resto = r2(a.costo - a.residual - acumulada(a));
      var cuota = r2((a.costo - a.residual) * a.pct / 1200);
      var v = (resto - cuota < 0.05) ? resto : cuota;
      return v > 0 ? { id: a.id, desc: a.desc, v: r2(v) } : null;
    }).filter(Boolean);
  }
  function asegurarCuentas() {
    var d = cont(), cat = d.catalogo || (d.catalogo = []);
    [GASTO, ACUM].forEach(function (c) {
      if (!cat.some(function (x) { return x.nom === c.nom; })) cat.push({ cod: c.cod, nom: c.nom, tipo: c.tipo });
    });
  }

  function contabilizar() {
    var p = $('afMes').value;
    if (!p) return aviso('Elija el mes', true);
    if (p > mesActual()) return aviso('No se puede depreciar un mes futuro', true);
    if (contabilizado(p)) return aviso('El mes ' + p + ' ya está depreciado', true);
    if (typeof window.periodoCerrado === 'function' && window.periodoCerrado(p)) return aviso('El período ' + p + ' está cerrado', true);
    var items = calcular(p), total = r2(items.reduce(function (s, i) { return s + i.v; }, 0));
    if (!total) return aviso('No hay nada que depreciar en ' + p, true);
    var primero = lista().filter(function (a) { return !a.baja; }).map(function (a) { return a.inicio; }).sort()[0];
    var faltan = [];
    for (var m = primero; m < p; m = mesSiguiente(m)) if (!contabilizado(m)) faltan.push(m);
    if (!confirm((faltan.length ? 'ATENCIÓN: hay ' + faltan.length + ' mes(es) anteriores sin depreciar (desde ' + faltan[0] + ').\n\n' : '') +
      'Depreciación ' + p + ': ' + total.toFixed(2) + '\n¿Generar el asiento?')) return;
    asegurarCuentas();
    var id = window.postAsiento(finDeMes(p), 'Depreciación de activos fijos ' + p, [
      { cuenta: GASTO.nom, cod: GASTO.cod, debe: total, haber: 0 },
      { cuenta: ACUM.nom, cod: ACUM.cod, debe: 0, haber: total }
    ], 'dep-' + p);
    if (id == null) return;
    cont().depreciaciones = regs().filter(function (g) { return g.periodo !== p; });
    regs().push({ periodo: p, asientoId: id, total: total, items: items.map(function (i) { return { id: i.id, v: i.v }; }) });
    guardar(); pintar(); aviso('Asiento de depreciación ' + p + ' generado');
  }

  function agregar() {
    var cat = $('afCat').value, a = {
      id: Date.now(), desc: $('afDesc').value.trim(), cat: cat, fecha: $('afFecha').value,
      inicio: $('afInicio').value, costo: r2($('afCosto').value), residual: r2($('afRes').value),
      pct: +$('afPct').value, depIni: r2($('afIni').value), compraId: compraSel
    };
    if (!a.desc || !a.fecha || !(a.costo > 0)) return aviso('Complete descripción, fecha y costo', true);
    if (!a.inicio) a.inicio = mesSiguiente(a.fecha);
    if (a.inicio < a.fecha.slice(0, 7)) return aviso('El inicio no puede ser anterior a la compra', true);
    if (!(a.pct > 0 && a.pct <= CATS[cat][1])) return aviso('El porcentaje máximo deducible es ' + CATS[cat][1] + '%', true);
    if (a.residual < 0 || a.depIni < 0 || r2(a.residual + a.depIni) > a.costo) return aviso('Revise valor residual y depreciación previa', true);
    lista().push(a); compraSel = null; guardar(); pintar();
  }

  function importar() {
    var g = (cont().compras || []).find(function (x) { return String(x.id) === $('afCompra').value; });
    if (!g) return aviso('Elija una compra', true);
    var base = ['baseIva', 'base15', 'base0', 'base', 'subtotal', 'baseImponible'];
    var costo = +g.subtotal || +g.baseImponible || +g.base || r2(base.slice(0, 3).reduce(function (s, k) { return s + (+g[k] || 0); }, 0));
    compraSel = g.id;
    $('afDesc').value = [g.prov, g.num].filter(Boolean).join(' · ');
    $('afFecha').value = String(g.fecha || '').slice(0, 10);
    $('afCosto').value = costo || +g.total || '';
    aviso('Revise costo (sin IVA recuperable), categoría y descripción antes de guardar');
  }

  function accion(id) {
    var a = lista().find(function (x) { return x.id === id; });
    if (!a) return;
    var usado = regs().some(function (g) { return g.items.some(function (i) { return i.id === id; }); });
    if (!confirm((usado ? (a.baja ? 'Reactivar ' : 'Dejar de depreciar ') : 'Eliminar ') + a.desc + '?')) return;
    if (usado) a.baja = !a.baja; else cont().activosFijos = lista().filter(function (x) { return x.id !== id; });
    guardar(); pintar();
  }

  function campo(t, html) { return '<label style="display:flex;flex-direction:column;font-size:12px;gap:2px">' + t + html + '</label>'; }
  function inp(id, tipo, extra) { return '<input id="' + id + '" type="' + tipo + '" class="border rounded px-2 py-1" ' + (extra || '') + '>'; }

  function pintar() {
    var sec = $('sec-cActFijos');
    if (!sec || !cont()) return;
    var mes = ($('afMes') && $('afMes').value) || mesActual();
    var usadas = lista().map(function (a) { return String(a.compraId); });
    var compras = (cont().compras || []).filter(function (g) {
      return window.esActivoFijoCompra && window.esActivoFijoCompra(g) && usadas.indexOf(String(g.id)) < 0;
    });
    var filas = lista().map(function (a) {
      var ac = acumulada(a);
      return '<tr class="border-t"><td>' + esc(a.desc) + (a.baja ? ' (detenido)' : '') + '</td><td>' + esc(CATS[a.cat][0]) +
        '</td><td>' + a.fecha + '</td><td>' + a.costo.toFixed(2) + '</td><td>' + a.residual.toFixed(2) + '</td><td>' + a.pct +
        '%</td><td>' + ac.toFixed(2) + '</td><td>' + r2(a.costo - ac).toFixed(2) + '</td><td><button data-af="' + a.id + '">✕</button></td></tr>';
    }).join('');
    sec.innerHTML = '<div class="panel" style="padding:16px"><h3 class="font-semibold mb-3">Activos Fijos y Depreciación</h3>' +
      (compras.length ? '<div class="mb-3"><select id="afCompra" class="border rounded px-2 py-1">' + compras.map(function (g) {
        return '<option value="' + esc(g.id) + '">' + esc([g.fecha, g.prov, g.num].join(' · ')) + '</option>';
      }).join('') + '</select> <button id="afImp" class="border rounded px-3 py-1">Importar compra</button></div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end">' +
      campo('Descripción', inp('afDesc', 'text')) +
      campo('Categoría', '<select id="afCat" class="border rounded px-2 py-1">' + Object.keys(CATS).map(function (k) {
        return '<option value="' + k + '">' + CATS[k][0] + ' (' + CATS[k][1] + '%)</option>';
      }).join('') + '</select>') +
      campo('Fecha de compra', inp('afFecha', 'date')) +
      campo('Depreciar desde', inp('afInicio', 'month')) +
      campo('Costo histórico', inp('afCosto', 'number', 'step="0.01" min="0"')) +
      campo('Valor residual', inp('afRes', 'number', 'step="0.01" min="0" value="0"')) +
      campo('% anual', inp('afPct', 'number', 'step="0.01" value="5"')) +
      campo('Dep. acumulada previa', inp('afIni', 'number', 'step="0.01" min="0" value="0"')) +
      '<button id="afAdd" class="border rounded px-3 py-1">Guardar activo</button></div>' +
      '<div style="overflow-x:auto"><table class="w-full text-sm mt-4"><thead><tr><th>Activo</th><th>Categoría</th><th>Compra</th><th>Costo</th><th>Residual</th><th>%</th><th>Dep. acum.</th><th>Valor en libros</th><th></th></tr></thead><tbody>' +
      (filas || '<tr><td colspan="9">Sin activos registrados</td></tr>') + '</tbody></table></div>' +
      '<div class="mt-4">Mes: ' + inp('afMes', 'month', 'value="' + mes + '"') +
      ' <button id="afDep" class="border rounded px-3 py-1">Generar depreciación</button> <span id="afPrev" class="text-sm"></span></div></div>';

    var previa = function () {
      var p = $('afMes').value;
      $('afPrev').textContent = !p ? '' : contabilizado(p) ? 'Mes ya depreciado' :
        'A depreciar: ' + r2(calcular(p).reduce(function (s, i) { return s + i.v; }, 0)).toFixed(2);
    };
    $('afCat').onchange = function () { $('afPct').value = CATS[this.value][1]; };
    $('afFecha').onchange = function () { if (this.value) $('afInicio').value = mesSiguiente(this.value); };
    $('afAdd').onclick = agregar;
    $('afDep').onclick = contabilizar;
    $('afMes').onchange = previa;
    if ($('afImp')) $('afImp').onclick = importar;
    sec.querySelectorAll('[data-af]').forEach(function (b) { b.onclick = function () { accion(+b.dataset.af); }; });
    previa();
  }

  function montar() {
    var nav = $('navCliente'), ws = $('workspace');
    if (!nav || !ws || $('sec-cActFijos')) return;
    var sec = document.createElement('div');
    sec.id = 'sec-cActFijos'; sec.className = 'sec';
    ws.appendChild(sec);
    var a = document.createElement('a');
    a.href = '#'; a.className = 'nav-a'; a.dataset.s = 'cActFijos'; a.textContent = 'Activos Fijos';
    a.onclick = function (e) { window.navCli(e, 'cActFijos'); compraSel = null; pintar(); };
    nav.appendChild(a);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();

/* REUBICAR-MENU-CONTABILIDAD */
(function () {
  'use strict';
  function texto(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function reubicar() {
    var nav = document.getElementById('navCliente');
    if (!nav) return;
    var menu = nav.closest('aside') || nav;
    var items = Array.prototype.slice.call(menu.querySelectorAll('a, button'));
    var cierre = menu.querySelector('[data-s="cCierre"]') ||
      items.find(function (e) { return /cierre de mes/i.test(texto(e)); });
    if (!cierre) return;
    var activos = menu.querySelector('[data-s="cActFijos"]');
    var pre = items.find(function (e) { return e !== cierre && /pre[\s-]?cierre/i.test(texto(e)); });
    var previo = cierre;
    [activos, pre].forEach(function (el) {
      if (!el) return;
      if (previo.nextElementSibling !== el) previo.parentNode.insertBefore(el, previo.nextElementSibling);
      var clase = cierre.className.replace(/\bon\b/g, '').trim() + (el.classList.contains('on') ? ' on' : '');
      if (el.className !== clase) el.className = clase;
      if (el.getAttribute('style')) el.removeAttribute('style');
      previo = el;
    });
  }
  function iniciar() {
    reubicar();
    var nav = document.getElementById('navCliente');
    if (nav) new MutationObserver(reubicar).observe(nav.closest('aside') || nav, { childList: true, subtree: true });
    window.addEventListener('load', reubicar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
