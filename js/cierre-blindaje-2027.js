/* Blindaje de cierre: períodos, cuadre y reportes por ejercicio */
(function modulo() {
  'use strict';
  if (window.JVBlindaje) return;
  var rechazados = [];
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var cli = function () { return (typeof activeCli !== 'undefined' && activeCli && activeCli.contData) ? activeCli : null; };
  var aviso = function (m, e) { if (typeof window.toast === 'function') window.toast(m, e); else console.warn(m); };
  var dos = function (n) { return String(n).padStart(2, '0'); };
  var hoy = function () { var d = new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); };
  function iso(f) {
    var s = String(f || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    return m ? m[3] + '-' + dos(m[2]) + '-' + dos(m[1]) : '';
  }

  /* ---------- 1. Períodos cerrados: "YYYY-MM" o (anio, mes) ---------- */
  function periodoCerrado(a, mes) {
    var am = mes === undefined ? String(a || '').slice(0, 7) : a + '-' + dos(+mes);
    var c = cli();
    if (!c || !/^\d{4}-\d{2}$/.test(am)) return false;
    var anio = +am.slice(0, 4), m = +am.slice(5);
    var regs = (c.contData.cierres || []).filter(function (z) {
      if (z.periodo) return z.periodo === am;
      var zm = String(z.mesNom || z.mes || '').toLowerCase();
      return +z.anio === anio && (+z.mes === m || zm === MESES[m - 1]);
    });
    if (regs.some(function (z) { return z.bloqueado === false; })) return false; // reabierto
    if (regs.length) return true;
    if ((c.contData.periodosCerrados || []).indexOf(am) >= 0) return true;
    return (c.contData.cierresAnuales || []).some(function (z) { return +z.anio === anio; });
  }
  window.periodoCerrado = periodoCerrado;

  function fechaAbierta() {
    var f = hoy(), i = 0;
    while (periodoCerrado(f) && i++ < 36) {
      var y = +f.slice(0, 4), m = +f.slice(5, 7) + 1;
      if (m > 12) { m = 1; y++; }
      f = y + '-' + dos(m) + '-01';
    }
    return f;
  }

  /* ---------- 2. postAsiento: cuadre y período ---------- */
  var postOriginal = window.postAsiento;
  function rechazar(fecha, glosa, motivo) {
    rechazados.push({ fecha: fecha, glosa: glosa, motivo: motivo, cuando: new Date().toISOString() });
    aviso('Asiento NO registrado (' + motivo + '): ' + glosa, true);
    return null;
  }
  window.postAsiento = function (fecha, glosa, detalle, ref) {
    var r = String(ref || '');
    var reversa = r.indexOf('rev-') === 0;      // espejo del original: nunca se descarta
    var anual = r.indexOf('cierre-anual-') === 0 || r.indexOf('provision-anual-') === 0;
    if (!reversa) {
      var dif = (detalle || []).reduce(function (s, l) { return s + (+l.debe || 0) - (+l.haber || 0); }, 0);
      if (Math.abs(dif) > 0.01 + 1e-9) return rechazar(fecha, glosa, 'descuadre de ' + dif.toFixed(2));
    }
    var f = iso(fecha);
    if (!anual && f && periodoCerrado(f)) {
      if (!reversa) return rechazar(fecha, glosa, 'período ' + f.slice(0, 7) + ' cerrado');
      glosa = glosa + ' (original ' + f + ')';
      fecha = fechaAbierta();
    }
    return postOriginal.call(this, fecha, glosa, detalle, ref);
  };

  /* ---------- 3. Cierre seguro: no bloquear si se cancela ---------- */
  window.ejecutarCierreMesSeguro = function () {
    var c = cli();
    if (!c) return aviso('Seleccione un cliente', true);
    var val = function (id) { var e = document.getElementById(id); return e ? +e.value : 0; };
    var anio = val('czAnio') || new Date().getFullYear();
    var mes = val('czMes') || new Date().getMonth() + 1;
    var am = anio + '-' + dos(mes);
    if (periodoCerrado(am)) return aviso('El periodo ya está cerrado', true);
    var chk = window.checklistPreCierre ? window.checklistPreCierre(anio, mes) : [];
    if (chk.some(function (i) { return i.nivel === 'ALTA' && !i.ok; })) {
      aviso('No se puede cerrar: hay hallazgos de nivel ALTO.', true);
      return window.mostrarChecklistCierre(anio, mes);
    }
    if (typeof window.requerirAdmin === 'function' && !window.requerirAdmin('cerrar el mes ' + am + ' de ' + c.nombre)) return;
    if (!window._cz || window._cz.pref !== am) return aviso('Actualice la vista de cierre para ' + am, true);
    var antes = (c.contData.cierres || []).length;
    window.cerrarMes();   // pide confirmación
    var L = c.contData.cierres || [];
    if (L.length === antes) return;   // cancelado o no permitido: no se bloquea
    L.push({ periodo: am, bloqueado: true, cerradoPor: (typeof curUser !== 'undefined' ? curUser : ''), fechaCierre: new Date().toISOString(), checklist: chk });
    if (typeof window.bitAudit === 'function') window.bitAudit('Cierre de mes', am + ' · ' + c.nombre, { after: { periodo: am, bloqueado: true } });
    if (typeof window.sv === 'function') window.sv();
    aviso('Periodo ' + am + ' cerrado y bloqueado');
    if (window.mostrarChecklistCierre) window.mostrarChecklistCierre(anio, mes);
  };

  /* ---------- 4. Reportes por ejercicio ---------- */
  var sel = { anio: null, corte: null };
  function ejercicio() {
    return sel.anio || (window.JVAnioFiscal && window.JVAnioFiscal()) || new Date().getFullYear();
  }
  function corte() {
    var a = ejercicio();
    return sel.corte || (a === new Date().getFullYear() ? hoy() : a + '-12-31');
  }
  function conAsientos(filtro, pintar) {
    var c = cli();
    if (!c) return;
    var todos = c.contData.asientos;
    c.contData.asientos = (todos || []).filter(filtro);
    try { pintar(); } finally { c.contData.asientos = todos; }
  }
  function barra(secId, pintar) {
    var sec = document.getElementById(secId);
    if (!sec) return;
    var id = 'jvf-' + secId, b = document.getElementById(id);
    if (!b) {
      b = document.createElement('div');
      b.id = id;
      b.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px';
      b.innerHTML = '<label class="lbl">Ejercicio</label><input type="number" class="inp" style="width:100px">' +
        '<label class="lbl">Corte</label><input type="date" class="inp" style="width:160px"><small></small>';
      sec.insertBefore(b, sec.firstChild);
      var i = b.querySelectorAll('input');
      i[0].onchange = function () { sel.anio = +i[0].value || null; sel.corte = null; pintar(); };
      i[1].onchange = function () {
        sel.corte = i[1].value || null;
        if (sel.corte) sel.anio = +sel.corte.slice(0, 4);
        pintar();
      };
    }
    var inp = b.querySelectorAll('input');
    inp[0].value = ejercicio();
    inp[1].value = corte();
    var c = cli();
    var sinFecha = c ? (c.contData.asientos || []).filter(function (x) { return !iso(x.fecha); }).length : 0;
    b.querySelector('small').textContent = sinFecha ? 'Atención: ' + sinFecha + ' asiento(s) sin fecha válida' : '';
  }
  var bgOriginal = window.rBG, erOriginal = window.rER;
  window.rBG = function () {
    var h = corte();
    barra('sec-cBG', window.rBG);
    conAsientos(function (a) { var f = iso(a.fecha); return !f || f <= h; }, bgOriginal);
  };
  window.rER = function () {
    var y = String(ejercicio()), h = corte();
    barra('sec-cER', window.rER);
    conAsientos(function (a) {
      var f = iso(a.fecha);
      return f.slice(0, 4) === y && f <= h && !/^(rev-)*cierre-/.test(String(a.ref || ''));
    }, erOriginal);
  };
  window.addEventListener('jv:anio-fiscal', function () {
    sel.anio = null; sel.corte = null;
    ['BG', 'ER'].forEach(function (k) {
      var s = document.getElementById('sec-c' + k);
      if (s && s.offsetParent && cli()) window['r' + k]();
    });
  });

  window.JVBlindaje = { version: '1.0', rechazados: rechazados, periodoCerrado: periodoCerrado };
})();

/* Pasos 3, 4 y 5 */
(function cierreAnual() {
  'use strict';
  if (window.JVCierreAnual) return;
  var cli = function () { return (typeof activeCli !== 'undefined' && activeCli && activeCli.contData) ? activeCli : null; };
  var aviso = function (m, e) { if (typeof window.toast === 'function') window.toast(m, e); else alert(m); };
  var dos = function (n) { return String(n).padStart(2, '0'); };
  var usuario = function () { return typeof curUser !== 'undefined' ? curUser : ''; };
  var cent = function (n) { return Math.round((+n || 0) * 100); };
  var din = function (c) { return (c / 100).toFixed(2); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]; }); };
  var guardar = function () { if (typeof window.sv === 'function') window.sv(); };
  function iso(f) {
    var s = String(f || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    return m ? m[3] + '-' + dos(m[2]) + '-' + dos(m[1]) : '';
  }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }

  /* ---------- Paso 4: el cierre mensual no genera asiento ---------- */
  var post = window.postAsiento;
  window.postAsiento = function (fecha, glosa, detalle, ref) {
    if (/^cierre-\d{4}-\d{2}$/.test(String(ref || ''))) return null;
    return post.apply(this, arguments);
  };
  var mensual = window.cerrarMes;
  window.cerrarMes = function () {
    var c = cli(), antes = c ? (c.contData.cierres || []).length : 0;
    var r = mensual.apply(this, arguments);
    var L = c ? (c.contData.cierres || []) : [];
    if (L.length > antes) { L[L.length - 1].sinAsiento = true; guardar(); aviso('Mes bloqueado (sin asiento contable)'); }
    return r;
  };

  /* ---------- Saldos ---------- */
  function clase(nombre, cod) {
    var a = (cli().contData.catalogo || []).find(function (x) { return String(x.nom).trim() === nombre; });
    var t = a ? String(a.tipo) : '';
    if (/ingres/i.test(t)) return 'I';
    if (/gasto|costo/i.test(t)) return 'G';
    if (/activo/i.test(t)) return 'A';
    if (/pasivo/i.test(t)) return 'P';
    if (/patrimonio/i.test(t)) return 'K';
    return { 1: 'A', 2: 'P', 3: 'K', 4: 'I', 5: 'G', 6: 'G' }[String((a && a.cod) || cod || '').charAt(0)] || '?';
  }
  function saldos(anio) {
    var ini = anio + '-01-01', fin = anio + '-12-31', m = {}, sinFecha = 0, total = 0;
    var mensualRe = new RegExp('^(rev-)*cierre-' + anio + '-\\d{2}$');
    (cli().contData.asientos || []).forEach(function (a) {
      var f = iso(a.fecha);
      if (!f) { sinFecha++; return; }
      if (f > fin) return;
      (a.detalle || a.lineas || []).forEach(function (l) {
        var n = String(l.cuenta || l.nom || '').trim(), v = cent(l.debe) - cent(l.haber);
        var s = m[n] || (m[n] = { nom: n, cod: l.cod || '', saldo: 0, previo: 0, mensual: 0 });
        s.saldo += v; total += v;
        if (f < ini) s.previo += v;
        else if (mensualRe.test(String(a.ref || ''))) s.mensual += v;
      });
    });
    var lista = Object.keys(m).map(function (k) {
      var s = m[k], c = (cli().contData.catalogo || []).find(function (x) { return String(x.nom).trim() === k; });
      if (c) s.cod = c.cod;
      s.clase = clase(k, s.cod);
      return s;
    }).sort(function (a, b) { return String(a.cod).localeCompare(String(b.cod)); });
    return { lista: lista, sinFecha: sinFecha, descuadre: total };
  }
  function cuenta(cod, nom, re) {
    var cat = cli().contData.catalogo, a = cat.find(function (x) { return String(x.cod) === cod; });
    if (a && !re.test(a.nom)) throw new Error('El código ' + cod + ' ya lo usa la cuenta "' + a.nom + '". Corrija el plan de cuentas.');
    if (!a) { a = { cod: cod, nom: nom, tipo: 'Patrimonio' }; cat.push(a); }
    return a;
  }
  function patrimoniales() {
    return {
      util: cuenta('3.1.02', 'Utilidad del Ejercicio', /utilidad/i),
      perd: cuenta('3.1.03', 'Pérdida del Ejercicio', /p[eé]rdida/i),
      acum: cuenta('3.1.04', 'Resultados Acumulados', /acumulad/i)
    };
  }
  var linea = function (c, v) { return { cuenta: c.nom, cod: c.cod, debe: v > 0 ? v / 100 : 0, haber: v < 0 ? -v / 100 : 0 }; }; // v>0 = débito
  function asentar(fecha, glosa, lineas, ref) {
    var id = window.postAsiento(fecha, glosa, lineas, ref);
    if (id == null) throw new Error('El asiento fue rechazado.');
    var as = cli().contData.asientos.find(function (a) { return a.id === id; });
    as.detalle = lineas; // evita que un alias renombre las cuentas patrimoniales
    return id;
  }
  var vigente = function (ref) { return (cli().contData.asientos || []).some(function (a) { return a.ref === ref && !a.anulado; }); };
  function autorizado(que) {
    return typeof window.requerirAdmin !== 'function' || window.requerirAdmin(que + ' de ' + cli().nombre);
  }

  /* ---------- Paso 3: provisión y cierre anual ---------- */
  function preparar(anio) {
    var s = saldos(anio), P = patrimoniales(), lineas = [], netoAnio = 0, netoPrev = 0, errores = [];
    if (s.sinFecha) errores.push(s.sinFecha + ' asiento(s) sin fecha válida.');
    if (s.descuadre) errores.push('El libro está descuadrado en ' + din(s.descuadre) + '.');
    s.lista.forEach(function (x) {
      if (x.clase === '?' && x.saldo) errores.push('Cuenta sin clasificar: ' + x.nom);
      var res = x.clase === 'I' || x.clase === 'G';
      var ejer = x.nom === P.util.nom || x.nom === P.perd.nom;
      if (!res && !ejer) return;
      if (res) { netoAnio -= x.saldo - x.previo; netoPrev -= x.previo; }
      else { netoAnio -= x.mensual; netoPrev -= x.saldo - x.mensual; }
      if (x.saldo) lineas.push(linea(x, -x.saldo));
    });
    if (netoAnio) lineas.push(linea(netoAnio > 0 ? P.util : P.perd, -netoAnio));
    if (netoPrev) lineas.push(linea(P.acum, -netoPrev));
    var apert = (cli().contData.asientos || []).some(function (a) { return !a.anulado && String(a.ref || '').indexOf('apertura-' + anio) === 0; });
    var previos = (cli().contData.asientos || []).some(function (a) { var f = iso(a.fecha); return f && f < anio + '-01-01'; });
    var alerta = apert && previos ? 'Hay apertura ' + anio + ' y también movimientos anteriores: revise saldos duplicados.' : '';
    return { lineas: lineas, netoAnio: netoAnio, netoPrev: netoPrev, errores: errores, alerta: alerta };
  }
  function cerrarAnio(anio) {
    var ref = 'cierre-anual-' + anio, d = cli().contData;
    if (vigente(ref) || (d.cierresAnuales || []).some(function (z) { return +z.anio === anio; })) return aviso('El ejercicio ' + anio + ' ya fue cerrado', true);
    if (hoy() < anio + '-12-31') return aviso('El cierre ' + anio + ' solo puede ejecutarse desde el 31/12/' + anio, true);
    var p = preparar(anio);
    if (p.errores.length) return alert('No se puede cerrar:\n- ' + p.errores.join('\n- '));
    if (!p.lineas.length) return aviso('No hay saldos de resultados que cerrar', true);
    if (!autorizado('cerrar el ejercicio ' + anio)) return;
    if (!confirm((p.alerta ? 'ATENCIÓN: ' + p.alerta + '\n\n' : '') + 'Cierre anual ' + anio +
      '\nResultado del ejercicio: ' + din(p.netoAnio) + '\nResultados de años anteriores: ' + din(p.netoPrev) +
      '\n\nEl año quedará BLOQUEADO y no hay reapertura en pantalla.\n¿Ya exportó su respaldo y desea continuar?')) return;
    var id = asentar(anio + '-12-31', 'Cierre anual ' + anio + ' — liquidación de resultados', p.lineas, ref);
    (d.cierresAnuales = d.cierresAnuales || []).push({ anio: anio, asientoId: id, resultado: p.netoAnio / 100, fecha: new Date().toISOString(), por: usuario() });
    guardar();
    aviso('Ejercicio ' + anio + ' cerrado');
  }
  function trasladar(anio) {
    var z = (cli().contData.cierresAnuales || []).find(function (x) { return +x.anio === anio; });
    var ref = 'cierre-anual-traslado-' + anio, v = z ? cent(z.resultado) : 0;
    if (!z) return aviso('Primero cierre el ejercicio ' + anio, true);
    if (vigente(ref)) return aviso('El traslado ya fue realizado', true);
    if (!v || !autorizado('trasladar el resultado ' + anio) || !confirm('¿Trasladar ' + din(v) + ' a Resultados Acumulados con fecha 01/01/' + (anio + 1) + '?')) return;
    var P = patrimoniales();
    asentar((anio + 1) + '-01-01', 'Traslado del resultado ' + anio + ' a Resultados Acumulados', [linea(v > 0 ? P.util : P.perd, v), linea(P.acum, -v)], ref);
    guardar();
    aviso('Resultado trasladado');
  }
  function provisionar(anio, v) {
    var ref = 'provision-anual-' + anio;
    if (vigente(ref)) return aviso('La provisión ' + anio + ' ya existe', true);
    if (vigente('cierre-anual-' + anio)) return aviso('El ejercicio ya está cerrado', true);
    var lineas = [], falta = false;
    [[v.part, v.gPart, v.pPart], [v.ir, v.gIr, v.pIr]].forEach(function (x) {
      var m = cent(x[0]);
      if (m <= 0) return;
      var g = cli().contData.catalogo.find(function (a) { return a.nom === x[1]; });
      var p = cli().contData.catalogo.find(function (a) { return a.nom === x[2]; });
      if (!g || !p) { falta = true; return; }
      lineas.push(linea(g, m), linea(p, -m));
    });
    if (falta) return aviso('Elija cuenta de gasto y de pasivo para cada valor', true);
    if (!lineas.length) return aviso('Ingrese un valor mayor a cero', true);
    if (!autorizado('provisionar ' + anio) || !confirm('¿Registrar la provisión al 31/12/' + anio + '?')) return;
    asentar(anio + '-12-31', 'Provisión participación trabajadores e impuesto a la renta ' + anio, lineas, ref);
    guardar();
    aviso('Provisión registrada');
  }

  /* ---------- Paso 5: acta de saldos iniciales ---------- */
  function tabla(titulo, cols, filas) {
    return '<h3>' + titulo + '</h3><table><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>' +
      (filas.length ? filas.map(function (f) { return '<tr>' + f.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('')
        : '<tr><td colspan="' + cols.length + '">Sin datos</td></tr>') + '</table>';
  }
  function acta(anio) {
    var d = cli().contData, corte = anio + '-12-31', s = saldos(anio), csv = [['Sección', 'Código', 'Detalle', 'Valor']], tot = { A: 0, P: 0, K: 0 }, pendiente = 0, html = '';
    s.lista.forEach(function (x) { if (x.clase === 'I' || x.clase === 'G') pendiente -= x.saldo; });
    [['A', 'Activo (1)', 1], ['P', 'Pasivo (2)', -1], ['K', 'Patrimonio (3)', -1]].forEach(function (g) {
      var filas = s.lista.filter(function (x) { return x.clase === g[0] && x.saldo; }).map(function (x) {
        var v = x.saldo * g[2]; tot[g[0]] += v; csv.push([g[1], x.cod, x.nom, din(v)]); return [x.cod, x.nom, din(v)];
      });
      if (g[0] === 'K' && pendiente) { tot.K += pendiente; filas.push(['', 'Resultado pendiente de cierre', din(pendiente)]); csv.push([g[1], '', 'Resultado pendiente de cierre', din(pendiente)]); }
      filas.push(['', 'TOTAL', din(tot[g[0]])]);
      html += tabla(g[1], ['Código', 'Cuenta', 'Saldo'], filas);
    });
    var dif = tot.A - tot.P - tot.K;
    function mayor(re, cl, signo) {
      return s.lista.filter(function (x) { return x.clase === cl && re.test(x.nom); }).reduce(function (t, x) { return t + x.saldo * signo; }, 0);
    }
    function auxiliar(titulo, filas, libro) {
      var t = filas.reduce(function (a, f) { return a + cent(f[2]); }, 0);
      filas.forEach(function (f) { csv.push([titulo, f[0], f[1], f[2]]); });
      filas.push(['', 'TOTAL DETALLE', din(t)], ['', 'SALDO EN LIBROS', din(libro)], ['', 'DIFERENCIA POR CONCILIAR', din(libro - t)]);
      html += tabla(titulo, ['Referencia', 'Detalle', 'Valor'], filas);
    }
    function pendientes(lista, campoNombre) {
      return (lista || []).filter(function (x) { var f = iso(x.fecha); return f && f <= corte && x.estado !== 'ANULADA' && !x.anulado; }).map(function (x) {
        var v = x.saldo != null ? x.saldo : x.saldoPendiente != null ? x.saldoPendiente : x.pendiente != null ? x.pendiente : (/cr[eé]dito/i.test(x.pago || '') ? x.total : 0);
        return [x.num || x.id, (x[campoNombre] || x.cliNom || x.cliente || '') + ' · ' + iso(x.fecha), din(cent(v))];
      }).filter(function (f) { return +f[2]; });
    }
    auxiliar('Cuentas por cobrar', pendientes(d.ventas, 'cli'), mayor(/cobrar|^clientes/i, 'A', 1));
    auxiliar('Cuentas por pagar', pendientes(d.compras, 'prov'), mayor(/proveedor|(cuentas|documentos) por pagar/i, 'P', -1));
    var bancos = s.lista.filter(function (x) { return x.clase === 'A' && /banco/i.test(x.nom); });
    html += tabla('Bancos (según libros)', ['Código', 'Cuenta', 'Saldo'], bancos.map(function (x) { csv.push(['Bancos', x.cod, x.nom, din(x.saldo)]); return [x.cod, x.nom, din(x.saldo)]; }));
    var ult = {};
    (d.kardex || []).filter(function (k) { var f = iso(k.fecha); return f && f <= corte; })
      .slice().sort(function (a, b) { return iso(a.fecha).localeCompare(iso(b.fecha)); })
      .forEach(function (k) { ult[k.prodId || k.productoId || k.producto] = k; });
    auxiliar('Inventario (kárdex)', Object.keys(ult).map(function (id) {
      var p = (d.productos || []).find(function (x) { return String(x.id) === String(id); });
      return [(p && p.cod) || id, ((p && (p.nom || p.nombre)) || id) + ' · cant. ' + (+ult[id].saldoU || 0), din(cent(ult[id].saldoV))];
    }), mayor(/inventario/i, 'A', 1));
    var cerrado = vigente('cierre-anual-' + anio), borrador = !cerrado || dif || s.sinFecha || s.descuadre;
    var cab = '<h1>Acta de Saldos Iniciales al 01/01/' + (anio + 1) + (borrador ? ' — BORRADOR' : '') + '</h1><p><b>' + esc(cli().nombre) + '</b> ' + esc(cli().ruc || '') +
      '<br>Saldos al 31/12/' + anio + ' · Emitida ' + hoy() + '<br>Activo ' + din(tot.A) + ' · Pasivo ' + din(tot.P) + ' · Patrimonio ' + din(tot.K) + ' · Diferencia ' + din(dif) +
      (s.sinFecha ? '<br>Asientos sin fecha excluidos: ' + s.sinFecha : '') +
      '<br><small>Reporte informativo: no genera asientos. CxC y CxP usan el saldo actual de cada documento.</small></p>';
    var firmas = '<p style="margin-top:60px">_______________________<br>Contador</p><p style="margin-top:40px">_______________________<br>Representante legal</p>';
    return { html: cab + html + firmas, csv: csv, borrador: !!borrador };
  }
  function ver(anio) {
    var a = acta(anio), w = window.open('', '_blank');
    if (!w) return aviso('Permita las ventanas emergentes', true);
    w.document.write('<meta charset="utf-8"><title>Saldos iniciales ' + (anio + 1) + '</title><style>body{font:12px Arial;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 6px}td:last-child{text-align:right}</style>' +
      '<button onclick="print()">Imprimir / Guardar como PDF</button>' + a.html);
    w.document.close();
  }
  function exportar(anio) {
    var txt = acta(anio).csv.map(function (f) {
      return f.map(function (c) { var t = String(c); if (/^[=+@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }).join(';');
    }).join('\r\n');
    var e = document.createElement('a');
    e.href = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' }));
    e.download = 'saldos_iniciales_' + (anio + 1) + '.csv';
    e.click();
  }

  /* ---------- PDF de Balance y Resultados con el corte elegido ---------- */
  [['genPDFBalance', 'BG'], ['genPDFER', 'ER']].forEach(function (par) {
    var original = window[par[0]];
    if (typeof original !== 'function' || typeof PDFX === 'undefined') return;
    window[par[0]] = function () {
      var c = cli();
      if (!c) return original.apply(this, arguments);
      var inp = document.querySelectorAll('#jvf-sec-c' + par[1] + ' input');
      var y = (inp[0] && inp[0].value) || String((window.JVAnioFiscal && window.JVAnioFiscal()) || new Date().getFullYear());
      var h = (inp[1] && inp[1].value) || (y === hoy().slice(0, 4) ? hoy() : y + '-12-31');
      var todos = c.contData.asientos, nuevo = PDFX.nuevo;
      c.contData.asientos = todos.filter(function (a) {
        var f = iso(a.fecha);
        if (par[1] === 'BG') return !f || f <= h;
        return f.slice(0, 4) === y && f <= h && !/^(rev-)*cierre-/.test(String(a.ref || ''));
      });
      PDFX.nuevo = function (o) { o.periodo = 'Corte ' + h.split('-').reverse().join('/'); return nuevo.apply(PDFX, arguments); };
      try { return original.apply(this, arguments); }
      finally { c.contData.asientos = todos; PDFX.nuevo = nuevo; }
    };
  });

  /* ---------- Panel en la pantalla de Cierre ---------- */
  function panel() {
    var sec = document.getElementById('sec-cCierre');
    if (!sec) return console.warn('JVCierreAnual: no existe sec-cCierre');
    var b = document.createElement('div');
    b.className = 'card';
    b.style.cssText = 'padding:12px;margin-bottom:12px';
    var fila = function (h) { return '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0">' + h + '</div>'; };
    var btn = function (k, t) { return '<button type="button" class="btn btn-g btn-sm" data-k="' + k + '">' + t + '</button>'; };
    var par = function (k, t) { return fila('<b>' + t + '</b><input type="number" step="0.01" min="0" class="inp" style="width:120px" data-v="' + k + '"><select class="inp" data-v="g' + k + '"></select><select class="inp" data-v="p' + k + '"></select>'); };
    b.innerHTML = '<h3><b>Cierre anual y saldos iniciales</b></h3>' +
      fila('Ejercicio <input type="number" class="inp" style="width:100px" data-v="anio" value="2026">') +
      par('Part', '15% trabajadores (valor · gasto · pasivo)') + par('Ir', 'Impuesto a la renta causado (valor · gasto · pasivo)') +
      fila(btn('prov', '1. Registrar provisión') + btn('cerrar', '2. Ejecutar cierre anual') + btn('tras', '3. Trasladar a 3.1.04 (opcional)')) +
      fila(btn('ver', 'Ver acta / PDF') + btn('csv', 'Exportar CSV'));
    sec.insertBefore(b, sec.firstChild);
    var v = function (k) { return b.querySelector('[data-v="' + k + '"]'); };
    var llenar = function () {
      if (!cli()) return;
      [['gPart', /gasto|costo/i], ['pPart', /pasivo/i], ['gIr', /gasto|costo/i], ['pIr', /pasivo/i]].forEach(function (x) {
        var s = v(x[0]), previo = s.value;
        s.innerHTML = '<option value="">— cuenta —</option>' + cli().contData.catalogo.filter(function (a) { return x[1].test(a.tipo); })
          .map(function (a) { return '<option value="' + esc(a.nom) + '">' + esc(a.cod + ' ' + a.nom) + '</option>'; }).join('');
        s.value = previo;
      });
    };
    b.addEventListener('focusin', function (e) { if (e.target.tagName === 'SELECT' && e.target.options.length < 2) llenar(); });
    b.addEventListener('mouseover', function (e) { if (e.target.tagName === 'SELECT' && e.target.options.length < 2) llenar(); });
    b.addEventListener('click', function (e) {
      var k = e.target.getAttribute('data-k');
      if (!k) return;
      if (!cli()) return aviso('Seleccione un cliente', true);
      var anio = +v('anio').value;
      if (!(anio > 2000)) return aviso('Ejercicio no válido', true);
      try {
        if (k === 'prov') provisionar(anio, { part: v('Part').value, gPart: v('gPart').value, pPart: v('pPart').value, ir: v('Ir').value, gIr: v('gIr').value, pIr: v('pIr').value });
        if (k === 'cerrar') cerrarAnio(anio);
        if (k === 'tras') trasladar(anio);
        if (k === 'ver') ver(anio);
        if (k === 'csv') exportar(anio);
      } catch (err) { console.error(err); alert(err.message); }
    });
  }
  panel();
  window.JVCierreAnual = { preparar: preparar, acta: acta };
})();
