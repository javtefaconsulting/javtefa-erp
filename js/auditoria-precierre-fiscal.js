/* JAVTEFA ERP · Auditoría de Pre-Cierre Fiscal (LRTI) */
(function modulo() {
  if (window.__JV_PRECIERRE__) return; window.__JV_PRECIERRE__ = true;
  var SEC = 'sec-cPrecierre', anio = 2026, verTodo = false;
  var BEN = [['discapacidad', 'Deducción adicional / exoneración por discapacidad (propia, de cargas o de trabajadores)'],
    ['adulto', 'Exoneración por adulto mayor (personas naturales, F102)'], ['patrocinio', 'Patrocinios y publicidad deportiva, cultural o artística con certificación'],
    ['inversion', 'Beneficios por inversiones o reinversión de utilidades'], ['rebaja', 'Rebaja por gastos personales (personas naturales, F102)'],
    ['empleo', 'Deducción adicional por incremento neto de empleo'], ['credito', 'Retenciones que le efectuaron y anticipos usados como crédito tributario']];
  var FILAS = [['ventas', 'Ventas netas (registro de ventas) vs F104'], ['compras', 'Compras netas del negocio vs F104'], ['retenido', 'Retención de renta en compras vs F103'],
    ['ingresos', 'Ingresos contables (cuentas 4) vs F101/F102'], ['gastos', 'Costos y gastos contables (cuentas 5) vs F101/F102'], ['ivaPerc', 'IVA en ventas vs declaración de percepción (2011/2021)'], ['ivaRet', 'Retenciones de IVA efectuadas vs declaración 2042/2043']];

  function cli() { try { return typeof activeCli !== 'undefined' ? activeCli : window.activeCli; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function cent(v) { return Math.round(num(v) * 100); }
  function usd(c) { return '$' + (c / 100).toFixed(2); }
  function lista(k) { var c = cli(); var a = c && c.contData && c.contData[k]; return Array.isArray(a) ? a : []; }
  function vivo(x) { return x && !x.anulado && !/anul/i.test(x.estado || ''); }
  function anioDe(f) { var m = /^(\d{4})-\d{2}-\d{2}/.exec(String(f || '')) || /^\d{1,2}\/\d{1,2}\/(\d{4})/.exec(String(f || '')); return m ? +m[1] : 0; }
  function signo(x) { return /nota de cr|^nc$|^04$/i.test(x.tipoDoc || x.tipo || '') ? -1 : 1; }
  function personal(x) { return !!x.gastoPersonal || x.clasificacion === 'PERSONAL'; }
  function datos() {
    var c = cli(); c.contData = c.contData || {};
    var p = c.contData.precierre = c.contData.precierre || {};
    return p[anio] = p[anio] || { ben: {}, decl: {} };
  }
  function guardar() { try { if (typeof window.sv === 'function') window.sv(); } catch (e) { alert('No se pudo guardar: ' + e.message); } }

  function esSi(v) { return v === true || v === 1 || /^(s|s[ií]|true|1|x)$/i.test(String(v == null ? '' : v).trim()); }
  function soloDig(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function normDoc(v) {
    var s = String(v == null ? '' : v).trim(), m = /^(\d{1,3})-(\d{1,3})-(\d{1,9})$/.exec(s);
    if (m) return ('00' + m[1]).slice(-3) + ('00' + m[2]).slice(-3) + ('00000000' + m[3]).slice(-9);
    return soloDig(s);
  }
  function mismoId(a, b) { a = soloDig(a); b = soloDig(b); return a.length >= 10 && b.length >= 10 && a.slice(0, 10) === b.slice(0, 10); }
  function claveDe(o) { var k = soloDig(o.claveAcceso || o.clave || o.autorizacion || o.numAutorizacion); return k.length === 49 ? k : ''; }
  function sustentos(o, conNumDoc, nivel, out) {
    Object.keys(o || {}).forEach(function (k) {
      var v = o[k];
      if (v && typeof v === 'object') { if (nivel < 4) sustentos(v, conNumDoc, nivel + 1, out); return; }
      if (/cod|fecha|tipo|total|base|valor|aut|clave|id$/i.test(k)) return;
      if (/sustento|^factura$|^numFact/i.test(k) || (conNumDoc && k === 'numDoc')) { var n = normDoc(v); if (n) out.push(n); }
    });
    return out;
  }
  function retencionesEmitidas() {
    var c = cli(), yo = c.ident || c.ruc, res = [];
    function agregar(r, deSRI) {
      if (!vivo(r) || r.ventaId || /recib|venta/i.test([r.tipo, r.clase, r.sentido].join(' '))) return;
      var k = claveDe(r), tipoDoc = k ? k.slice(8, 10) : '';
      if (deSRI && !(tipoDoc === '07' || /reten|^07$/i.test(String(r.tipoDoc || r.tipoComprobante || r.tipo || '')))) return;
      var propia = !!k && tipoDoc === '07' && mismoId(k.slice(10, 23), yo);
      if (k && tipoDoc === '07' && !propia) return;
      res.push({ compraId: r.compraId, propia: propia, anio: anioDe(r.fecha || r.fechaEmision), docs: sustentos(r, !deSRI, 0, []),
        ids: [r.provIdent, r.ident, r.identSujeto, r.identificacionSujetoRetenido, r.rucSujeto, r.rucProv].filter(Boolean) });
    }
    lista('retenciones').forEach(function (r) { if (r) agregar(r, false); });
    var sri = lista('compSRI'); if (!sri.length && Array.isArray(c.compSRI)) sri = c.compSRI;
    sri.forEach(function (r) { if (r) agregar(r, true); });
    return res;
  }
  function tieneRetencion(x, rets) {
    if (num(x.retRenta) || num(x.retIva)) return true;
    var n = normDoc(x.num);
    return rets.some(function (r) {
      if (x.id && r.compraId === x.id) return true;
      if (!n || r.docs.indexOf(n) < 0) return false;
      if (r.ids.length) return r.ids.some(function (i) { return mismoId(i, x.provIdent); });
      return r.propia;
    });
  }
  function calificado() {
    var c = cli(), ruc = soloDig(c.ident || c.ruc);
    if (esSi(c.agenteRetencion) || esSi(c.contribuyenteEspecial)) return true;
    if (ruc.length === 13 && /[69]/.test(ruc.charAt(2))) return true;
    return /^\s*(sociedad|persona jur)/i.test(String(c.tipoContribuyente || c.tipoPersona || c.tipo || ''));
  }

  function bloque1() {
    var filas = [], total = 0, rets = retencionesEmitidas();
    var compras = lista('compras').filter(vivo).filter(function (x) {
      var k = claveDe(x);
      return anioDe(x.fecha) === anio || (k && +k.slice(4, 8) === anio);
    });
    var agente = calificado() || rets.some(function (r) { return r.propia && (!r.anio || r.anio === anio); }) ||
      compras.some(function (x) { return tieneRetencion(x, rets); });
    compras.forEach(function (x) {
      var clave = soloDig(x.claveAcceso || x.autorizacion || x.numAutorizacion);
      var yClave = clave.length === 49 ? +clave.slice(4, 8) : 0, y = anioDe(x.fecha);
      total++;
      var h = [], id = String(x.provIdent || '').trim();
      if (!y) h.push('Fecha no válida'); else if (y !== anio || (yClave && yClave !== y)) h.push('Fecha fuera del ejercicio (registro ' + y + (yClave ? ', comprobante ' + yClave : '') + ')');
      if (!/exterior|pasaporte/i.test(x.provTipo || '') && !(/^(0[1-9]|1\d|2[0-4]|30)\d{11}$/.test(id) && id.slice(10) !== '000')) h.push('RUC inválido');
      if (agente && [10, 37, 49].indexOf(clave.length) < 0) h.push('Sin autorización SRI registrada');
      if (/efectivo/i.test(x.pago || x.formaPago || '') && num(x.total) > 500) h.push('Efectivo mayor a $500');
      if (agente && !personal(x) && signo(x) > 0 && !tieneRetencion(x, rets)) h.push('Sin retención asociada (verificar si está exenta)');
      if (h.length) filas.push([x.fecha, x.num, x.prov, usd(cent(x.total)), h.join(' · ')]);
    });
    var ver = verTodo ? filas : filas.slice(0, 100);
    var nota = agente ? '' : '<p style="padding:8px;border:1px solid #2563eb;border-radius:8px;background:#eff6ff;color:#1e3a8a">Contribuyente no calificado como Agente de Retención (no emite retenciones en compras locales)</p>';
    return '<h3>1. Requisitos formales de deducibilidad</h3>' + nota + '<p>' + total + ' compra(s) revisadas · <b>' + filas.length + '</b> con observaciones.</p>' +
      (filas.length ? tabla(['Fecha', 'Documento', 'Proveedor', 'Total', 'Observaciones'], ver.map(function (f) { return f.map(esc); })) : '') +
      (ver.length < filas.length ? '<button class="btn btn-o btn-sm" data-pc="todo">Ver las ' + filas.length + '</button>' : '');
  }

  function bloque2() {
    var d = datos();
    return '<h3>2. Checklist de beneficios tributarios LRTI</h3><p>Marque cada punto y anote el respaldo. Confirme requisitos y límites en la norma vigente.</p>' +
      tabla(['Beneficio', 'Estado', 'Respaldo / nota'], BEN.map(function (b) {
        var v = d.ben[b[0]] || {};
        return [esc(b[1]), '<select class="inp" data-ben="' + b[0] + '" data-c="e">' + ['Pendiente', 'Aplica', 'No aplica'].map(function (o) { return '<option' + (v.e === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>',
          '<input class="inp" data-ben="' + b[0] + '" data-c="n" value="' + esc(v.n || '') + '">'];
      }));
  }

  function libros() {
    var t = { ventas: 0, compras: 0, retenido: 0, ingresos: 0, gastos: 0, ivaPerc: 0, ivaRet: 0 }, cat = {};
    lista('catalogo').forEach(function (a) { cat[String(a.nom).toLowerCase()] = a.cod; });
    lista('ventas').filter(vivo).forEach(function (x) { if (anioDe(x.fecha) === anio) t.ventas += signo(x) * (cent(x.base) + cent(x.base0)), t.ivaPerc += signo(x) * cent(x.iva); });
    lista('compras').filter(vivo).forEach(function (x) {
      if (anioDe(x.fecha) !== anio) return;
      t.retenido += cent(x.retRenta); t.ivaRet += cent(x.retIva); if (!personal(x)) t.compras += signo(x) * (cent(x.base) + cent(x.base0));
    });
    lista('asientos').filter(vivo).forEach(function (a) {
      if (anioDe(a.fecha) !== anio || /cierre/i.test(a.glosa || a.desc || '')) return;
      (a.detalle || a.lineas || []).forEach(function (l) {
        var cod = String(l.cod || cat[String(l.cuenta || l.nom || '').toLowerCase()] || l.cuenta || '');
        if (/^4(\.|$)/.test(cod)) t.ingresos += cent(l.haber) - cent(l.debe);
        if (/^5(\.|$)/.test(cod)) t.gastos += cent(l.debe) - cent(l.haber);
      });
    });
    return t;
  }

  function bloque3() {
    var t = libros(), d = datos();
    var pres = lista('declaracionesSRI').filter(function (o) { return String(o.periodoFiscal || '').indexOf(anio) >= 0; }).length;
    return '<h3>3. Cuadre anual libros vs. declaraciones</h3><p>Digite los totales anuales según sus formularios presentados (' + pres + ' declaración(es) de ' + anio + ' registradas en el ERP; sus valores no se toman automáticamente).</p>' +
      tabla(['Concepto', 'Libros', 'Declarado', 'Diferencia'], FILAS.filter(function (f) { return !/^iva/.test(f[0]) || (anio >= 2026 && (f[0] === 'ivaPerc' || cli().agenteRetencion || cli().contribuyenteEspecial || t.ivaRet)); }).map(function (f) {
        var v = d.decl[f[0]], hay = v !== undefined && v !== '', dif = t[f[0]] - cent(v);
        return [esc(f[1]) + (anio === 2026 && /^iva/.test(f[0]) ? '<br><small>2026: 2011/2021 hasta nov. o 1er sem.; separado desde dic. o 2do sem.</small>' : ''), usd(t[f[0]]), '<input class="inp" type="number" step="0.01" data-decl="' + f[0] + '" value="' + esc(hay ? v : '') + '">',
          hay ? '<b style="color:' + (dif ? '#dc2626' : '#16a34a') + '">' + usd(dif) + '</b>' : '<span style="color:#6b7280">sin dato</span>'];
      }));
  }

  function bloqueActivosFijos() {
  var TIT = '<h3>1-B. Auditoría de Activos Fijos y Depreciación (RLRTI Art. 28 num. 6)</h3>';
  var activos = lista('activosFijos');
  if (!activos.length) return '<p style="color:#6b7280"><small>Sin activos fijos registrados en el módulo</small></p>';
  var MAX = { inmueble: 5, maquinaria: 10, vehiculo: 20, computo: 33 };
  var asientos = lista('asientos'), regs = lista('depreciaciones'), h = new Date();
  var hoyMes = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0');
  function contabilizado(p) {
    var propios = asientos.filter(function (a) { return a.ref === 'dep-' + p; });
    var vivos = propios.filter(function (a) {
      return !asientos.some(function (y) { return (y.reversaDe != null && y.reversaDe == a.id) || (y.anulaA != null && y.anulaA == a.id); });
    });
    return vivos.length > 0 && propios.length > asientos.filter(function (a) { return a.ref === 'rev-dep-' + p; }).length;
  }
  var validos = regs.filter(function (g) { return contabilizado(g.periodo); });
  function cuotaDe(g, id) { var i = (g.items || []).find(function (x) { return x.id === id; }); return i ? cent(i.v) : 0; }
  var alertas = 0;
  var filas = activos.map(function (a) {
    var ini = anio + '-01', fin = anio + '-12', desde = a.inicio > ini ? a.inicio : ini;
    var base = cent(a.costo) - cent(a.residual);
    var resto = validos.reduce(function (s, g) { return g.periodo < desde ? s - cuotaDe(g, a.id) : s; }, base - cent(a.depIni));
    var cuota = Math.round(base * a.pct / 1200), pend = [], omitidos = [], futuros = 0, monto = 0;
    if (!a.baja && desde <= fin) {
      for (var m = +desde.slice(5, 7); m <= 12 && resto > 0; m++) {
        var p = anio + '-' + String(m).padStart(2, '0');
        var g = validos.find(function (x) { return x.periodo === p; });
        var v = g ? cuotaDe(g, a.id) : 0;
        if (v) { resto -= v; continue; }
        v = resto - cuota < 5 ? resto : cuota;
        resto -= v;
        if (p > hoyMes) { futuros++; continue; }
        (g ? omitidos : pend).push(p.slice(5));
        monto += v;
      }
    }
    var max = MAX[a.cat], excede = !max || a.pct > max;
    var estado = [];
    if (excede) estado.push('<b style="color:#dc2626">' + (max ? '% excede el máximo ' + max + '%' : 'Categoría sin límite definido') + '</b>');
    if (pend.length) estado.push('<b style="color:#d97706">Meses pendientes: ' + pend.join(', ') + '</b>');
    if (omitidos.length) estado.push('<b style="color:#dc2626">Mes ya contabilizado sin este activo (requiere ajuste): ' + omitidos.join(', ') + '</b>');
    if (estado.length) alertas++;
    if (futuros) estado.push('<small>' + futuros + ' mes(es) aún no llegan</small>');
    if (a.baja) estado.push('<small>Depreciación detenida: verificar baja</small>');
    return [esc(a.desc), esc(a.pct) + '%' + (max ? ' / ' + max + '%' : ''), monto ? usd(monto) : '—',
      estado.join('<br>') || '<b style="color:#16a34a">Correcto</b>'];
  });
  return TIT + '<p>' + (alertas ? alertas + ' activo(s) con observaciones en ' + anio : 'Sin observaciones en ' + anio) + '.</p>' +
    tabla(['Activo', '% aplicado / máximo', 'Pendiente', 'Resultado'], filas);
}

  function tabla(cab, filas) {
    return '<div style="overflow-x:auto"><table class="tbl"><tr>' + cab.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>' +
      filas.map(function (f) { return '<tr>' + f.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }
  function pintar() {
    var s = document.getElementById(SEC), c = cli(); if (!s) return;
    if (!c) { s.innerHTML = ''; return; }
    s.innerHTML = '<div class="panel p-3"><h2>Auditoría de Pre-Cierre Fiscal (F101 / F102)</h2><p>' + esc(c.nombre) + ' · Ejercicio <select class="inp" data-pc="anio">' +
      [2025, 2026, 2027].map(function (y) { return '<option' + (y === anio ? ' selected' : '') + '>' + y + '</option>'; }).join('') +
      '</select> <button class="btn btn-n btn-sm" data-pc="act">Actualizar</button></p>' + bloque1() + bloqueActivosFijos() + bloque2() + bloque3() + '</div>';
  }
  function seccion() {
    var s = document.getElementById(SEC); if (s) return s;
    var ref = document.getElementById('sec-cDash');
    s = document.createElement('section'); s.id = SEC; s.className = 'sec';
    ((ref && ref.parentNode) || document.querySelector('main') || document.body).appendChild(s);
    s.addEventListener('click', function (e) { var a = e.target.getAttribute('data-pc'); if (a === 'todo') { verTodo = true; pintar(); } if (a === 'act') pintar(); });
    s.addEventListener('change', function (e) {
      var t = e.target, d;
      if (!cli() || s.getAttribute('data-cli') !== String(cli().ident || cli().ruc)) return;
      if (t.getAttribute('data-pc') === 'anio') { anio = +t.value; verTodo = false; return pintar(); }
      d = datos();
      if (t.getAttribute('data-ben')) { var k = t.getAttribute('data-ben'); (d.ben[k] = d.ben[k] || {})[t.getAttribute('data-c')] = t.value; guardar(); }
      if (t.getAttribute('data-decl')) { d.decl[t.getAttribute('data-decl')] = t.value; guardar(); pintar(); }
    });
    return s;
  }
  function abrir() {
    var s = seccion(); s.setAttribute('data-cli', String(cli().ident || cli().ruc));
    document.querySelectorAll('.sec').forEach(function (x) { x.classList.toggle('on', x === s); x.style.display = ''; });
    var nav = document.getElementById('navCliente');
    nav.querySelectorAll('.nav-a').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-jpc') === '1'); });
    verTodo = false; pintar();
  }
  window.JV_AVISO_IVA_2027 = function jvAvisoIva(caja, c, anio, mes) {
  if (!caja || !c || !(c.agenteRetencion || c.contribuyenteEspecial)) return;
  var perAnio = mes === 1 ? anio - 1 : anio;
  if (perAnio * 100 + (mes === 1 ? 12 : mes - 1) < 202612) return;
  var d = Number(String(c.ident || c.ruc || '').charAt(8));
  var dia = isFinite(d) ? (d === 0 ? 28 : 8 + d * 2) : null;
  var p = document.createElement('div');
  p.style.cssText = 'grid-column:1/-1;width:100%;padding:8px;border:2px solid #d97706;border-radius:8px;background:#fef3c7;color:#92400e';
  p.textContent = 'Declarar por separado: IVA percibido (2011 mensual / 2021 semestral) y Retenciones de IVA (2042 mensual / 2043 semestral).' +
    (dia ? ' Día base de vencimiento mensual: ' + dia + ' (verifique feriados).' : '') + ' Regla pendiente de confirmar con la resolución oficial.';
  caja.appendChild(p);
};
  setInterval(function () {
    var nav = document.getElementById('navCliente'), c = cli(), s = document.getElementById(SEC);
    if (s && s.innerHTML && (!c || s.getAttribute('data-cli') !== String(c.ident || c.ruc))) { s.innerHTML = ''; s.classList.remove('on'); }
    if (!nav) return;
    var b = nav.querySelector('[data-jpc]');
    if (!c) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'nav-a'; b.setAttribute('data-jpc', '1'); b.textContent = 'Pre-Cierre Fiscal';
    b.onclick = abrir;
    var segs = nav.querySelectorAll('.seg-c'); (segs.length ? segs[segs.length - 1] : nav).appendChild(b);
  }, 1200);
})();
