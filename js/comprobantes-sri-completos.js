/* js/comprobantes-sri-completos.js · N/C (04), N/D (05), Liquidaciones (03), Guías (06), Retenciones (07).
   Cargar ANTES de conector-sri-bridge.js. Datos propios en activeCli.contData.compSRI.
   Todo lote del conector y todo XML importado se entrega también a archivador-sri-v2.js (JV_SRI_ARCHIVADOR) para el archivo en disco D:. */
(function () {
  'use strict';
  var SRC = 'JAVTEFA_CONECTOR_SRI', SEC = 'cNotasSRI', MAXB = 3e6, MAXN = 500;
  var TIPOS = { '04': 'N/C', '05': 'N/D', '03': 'Liquidaciones', '06': 'Guías de Remisión', '07': 'Retenciones' };
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var tab = '04', per = new Date().toISOString().slice(0, 7), cola = [], vistos = {}, ultimoCli = null;

  /* ---------- utilidades ---------- */
  function getCli() {
    if (typeof window.getCli === 'function') return window.getCli();
    return (typeof activeCli !== 'undefined' && activeCli) ? activeCli : null;
  }
  function idCli(c) { return String((c && (c.ruc || c.ident)) || '').replace(/\D/g, ''); }
  function cent(x) { var n = parseFloat(x); return isFinite(n) ? Math.round((n + Number.EPSILON) * 100) : 0; }
  function r2(x) { return cent(x) / 100; }
  function sum() { var t = 0; for (var i = 0; i < arguments.length; i++) t += cent(arguments[i]); return t / 100; }
  function money(x) { return r2(x).toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function say(m, er) { try { toast(m, er); } catch (e) { console.log(m); } }
  function iso(f) { var m = String(f || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : String(f || '').slice(0, 10); }
  function els(n, t) { return n ? Array.prototype.slice.call(n.getElementsByTagName(t)) : []; }
  function tx(n, t) { var e = els(n, t)[0]; return e ? e.textContent.trim() : ''; }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }

  /* RUC estricto (13). Un cliente registrado con cédula equivale a cédula + 001. */
  function esRuc(id, c) {
    var m = idCli(c); id = digitos(id);
    if (m.length === 10) m += '001';
    return m.length === 13 && id === m;
  }
  function esCedula(id, c) { id = digitos(id); return id.length === 10 && idCli(c).slice(0, 10) === id; }

  function datos(c) {
    if (typeof ensure === 'function') ensure(c);
    var d = c.contData = c.contData || {};
    ['compSRI', 'compras', 'ventas', 'asientos', 'catalogo'].forEach(function (k) { d[k] = d[k] || []; });
    return d;
  }

  /* Entrega un lote al archivador (disco D:). Si aún no cargó, queda en window.__JV_SRI_LOTES y él lo recoge. */
  function aArchivador(lote) {
    try {
      if (window.JV_SRI_ARCHIVADOR && typeof window.JV_SRI_ARCHIVADOR.recibirLote === 'function') window.JV_SRI_ARCHIVADOR.recibirLote(lote);
      else (window.__JV_SRI_LOTES = window.__JV_SRI_LOTES || []).push(lote);
    } catch (e) { console.warn('Archivador SRI:', e); }
  }

  /* ---------- lectura XML ---------- */
  function xmlDoc(s) {
    var d = new DOMParser().parseFromString(s.replace(/^\uFEFF/, '').trim(), 'text/xml');
    if (els(d, 'parsererror').length) throw new Error('XML mal formado');
    return d;
  }
  function impuestos(nodos) {
    var o = { base: 0, base0: 0, iva: 0 };
    nodos.forEach(function (t) {
      if (tx(t, 'codigo') !== '2') return;
      var cero = ['0', '6', '7'].indexOf(tx(t, 'codigoPorcentaje')) >= 0;
      var k = cero ? 'base0' : 'base';
      o[k] = sum(o[k], tx(t, 'baseImponible'));
      o.iva = sum(o.iva, tx(t, 'valor'));
    });
    return o;
  }
  function leer(texto) {
    var d = xmlDoc(texto), est = tx(d, 'estado'), inner = els(d, 'comprobante')[0];
    if (est && est.toUpperCase() !== 'AUTORIZADO') throw new Error('comprobante no autorizado');
    if (inner) d = xmlDoc(inner.textContent);
    var k = tx(d, 'claveAcceso'), cod = tx(d, 'codDoc');
    if (!/^\d{49}$/.test(k) || k.substr(8, 2) !== cod || !TIPOS[cod]) throw new Error('clave o tipo no admitido');
    var x = {
      clave: k, codDoc: cod, rucEmisor: tx(d, 'ruc'), emisor: tx(d, 'razonSocial'),
      num: tx(d, 'estab') + '-' + tx(d, 'ptoEmi') + '-' + tx(d, 'secuencial'),
      fecha: iso(tx(d, 'fechaEmision') || tx(d, 'fechaIniTransporte')),
      base: 0, base0: 0, iva: 0, total: 0, docMod: tx(d, 'numDocModificado'), motivo: ''
    };
    if (cod === '04' || cod === '05' || cod === '03') {
      var info = els(d, cod === '04' ? 'infoNotaCredito' : cod === '05' ? 'infoNotaDebito' : 'infoLiquidacionCompra')[0];
      if (!info) throw new Error('estructura incompleta');
      Object.assign(x, impuestos(cod === '05' ? els(info, 'impuesto') : els(info, 'totalImpuesto')));
      x.total = r2(tx(info, cod === '04' ? 'valorModificacion' : cod === '05' ? 'valorTotal' : 'importeTotal'));
      x.idTercero = tx(info, cod === '03' ? 'identificacionProveedor' : 'identificacionComprador');
      x.tercero = tx(info, cod === '03' ? 'razonSocialProveedor' : 'razonSocialComprador');
      x.motivo = cod === '04' ? tx(info, 'motivo') : els(d, 'razon').map(function (e) { return e.textContent; }).join('; ');
      if (x.total <= 0) throw new Error('total en cero');
    } else if (cod === '06') {
      ['rucTransportista', 'razonSocialTransportista', 'placa', 'dirPartida'].forEach(function (t) { x[t] = tx(d, t); });
      x.fechaIni = iso(tx(d, 'fechaIniTransporte')); x.fechaFin = iso(tx(d, 'fechaFinTransporte'));
      x.destinos = els(d, 'destinatario').map(function (n) {
        return { id: tx(n, 'identificacionDestinatario'), nombre: tx(n, 'razonSocialDestinatario'), llegada: tx(n, 'dirDestinatario'), sustento: tx(n, 'numDocSustento'), motivo: tx(n, 'motivoTraslado') };
      });
    } else {
      x.idTercero = tx(d, 'identificacionSujetoRetenido'); x.tercero = tx(d, 'razonSocialSujetoRetenido');
      var fila = function (n, sustento) {
        return { codigo: tx(n, 'codigo'), codRet: tx(n, 'codigoRetencion'), base: r2(tx(n, 'baseImponible')), pct: +tx(n, 'porcentajeRetener') || 0, valor: r2(tx(n, 'valorRetenido')), sustento: sustento || tx(n, 'numDocSustento') };
      };
      x.ret = [];
      var docs = els(d, 'docSustento');
      if (docs.length) docs.forEach(function (s) { els(s, 'retencion').forEach(function (n) { x.ret.push(fila(n, tx(s, 'numDocSustento'))); }); });
      else x.ret = els(els(d, 'impuestos')[0], 'impuesto').map(function (n) { return fila(n); });
      if (!x.ret.length) throw new Error('retención sin detalle');
      x.total = x.ret.reduce(function (t, f) { return sum(t, f.valor); }, 0);
    }
    return x;
  }

  /* Devuelve 'E' (emitido), 'R' (recibido) o null (otro contribuyente). */
  function rol(x, c) {
    if (esRuc(x.rucEmisor, c)) return 'E';
    if (x.codDoc === '03') return null;
    var ids = x.codDoc === '06' ? x.destinos.map(function (z) { return z.id; }) : [x.idTercero];
    return ids.some(function (i) { return esRuc(i, c) || esCedula(i, c); }) ? 'R' : null;
  }

  /* ---------- contabilidad ---------- */
  var CTAS = [
    ['1.1.03', 'Cuentas por Cobrar', 'Activo'], ['2.1.01', 'Cuentas por Pagar', 'Pasivo'], ['4.1.01', 'Ventas', 'Ingreso'],
    ['1.1.91', 'Crédito Tributario Retención Renta', 'Activo'], ['1.1.92', 'Crédito Tributario Retención IVA', 'Activo'], ['1.1.93', 'Crédito Tributario ISD', 'Activo'],
    ['2.1.91', 'Retención Renta por Pagar', 'Pasivo'], ['2.1.92', 'Retención IVA por Pagar', 'Pasivo'], ['2.1.93', 'ISD por Pagar', 'Pasivo']
  ];
  function ln(cuenta, debe, haber) { return { cuenta: cuenta, debe: r2(debe), haber: r2(haber) }; }
  function contra(doc) { var p = doc && doc.pago; return p === 'Efectivo' ? 'Caja' : (p && p !== 'Crédito' ? 'Bancos' : 'Cuentas por Pagar'); }
  function buscar(lista, num) { var n = digitos(num); return n.length === 15 ? lista.filter(function (g) { return digitos(g.num) === n; }) : []; }
  /* Compra original: mismo número y, si hay varias, mismo proveedor. */
  function compraDe(d, num, nombre) {
    var l = buscar(d.compras, num), n = String(nombre || '').toUpperCase();
    return l.filter(function (g) { return String(g.prov || '').toUpperCase() === n; })[0] || (l.length === 1 ? l[0] : null);
  }

  function asentar(d, x) {
    var L = [], gasto = r2(x.total - x.iva), E = x.rol === 'E';
    if (x.codDoc === '04' || x.codDoc === '05') {
      var g = E ? null : compraDe(d, x.docMod, x.emisor);
      if (!E && (x.personal || (g && (g.clasificacion === 'PERSONAL' || g.gastoPersonal)))) { x.personal = true; x.nota = 'Gasto personal: sin asiento'; return; }
      var cta = g ? (g.cuentaContable || ctaGasto(g.tipoGasto)) : 'Gasto Operativo';
      if (!E && !g) x.nota = 'Factura original no encontrada: revisar cuenta';
      if (E) L = [ln('Ventas', gasto, 0), ln('IVA por Pagar', x.iva, 0), ln('Cuentas por Cobrar', 0, x.total)];
      else L = [ln(contra(g), x.total, 0), ln(cta, 0, gasto), ln('IVA Compras (Crédito Tributario)', 0, x.iva)];
      if (x.codDoc === '05') {
        L = L.map(function (l) { return ln(l.cuenta, l.haber, l.debe); });
        L.sort(function (a, b) { return b.debe - a.debe; });
      }
    } else if (x.codDoc === '07') {
      var porTipo = { '1': 0, '2': 0, '6': 0 };
      x.ret.forEach(function (f) { if (porTipo[f.codigo] == null) throw new Error('código de impuesto desconocido'); porTipo[f.codigo] = sum(porTipo[f.codigo], f.valor); });
      if (x.total <= 0) return;
      var comp = null;
      if (E) {
        var previas = x.ret.map(function (f) { return compraDe(d, f.sustento, x.tercero); }).filter(Boolean);
        comp = previas[0];
        if (previas.some(function (p) { return cent(p.retIva) + cent(p.retRenta) > 0; })) { x.nota = 'Ya contabilizada en la compra: sin asiento'; return; }
        L = [ln(contra(comp), x.total, 0), ln('Retención Renta por Pagar', 0, porTipo['1']), ln('Retención IVA por Pagar', 0, porTipo['2']), ln('ISD por Pagar', 0, porTipo['6'])];
      } else {
        L = [ln('Crédito Tributario Retención Renta', porTipo['1'], 0), ln('Crédito Tributario Retención IVA', porTipo['2'], 0), ln('Crédito Tributario ISD', porTipo['6'], 0), ln('Cuentas por Cobrar', 0, x.total)];
      }
    } else return;
    L = L.filter(function (l) { return l.debe || l.haber; });
    var dif = L.reduce(function (t, l) { return t + cent(l.debe) - cent(l.haber); }, 0);
    if (dif !== 0) throw new Error('asiento descuadrado');
    if (typeof postAsiento !== 'function') throw new Error('postAsiento no disponible');
    x.asientoId = postAsiento(x.fecha, TIPOS[x.codDoc] + ' ' + (E ? 'emitida ' : 'recibida ') + x.num + ' · ' + (E ? x.tercero : x.emisor), L, 'sri-' + x.clave);
    if (x.asientoId == null) throw new Error('no se pudo registrar el asiento');
  }

  function registrar(texto, c) {
    if (typeof texto !== 'string' || texto.length > MAXB) throw new Error('archivo demasiado grande');
    var x = leer(texto);
    x.rol = rol(x, c);
    if (!x.rol) throw new Error('no corresponde al RUC del cliente');
    var d = datos(c);
    if (d.compSRI.some(function (z) { return z.clave === x.clave; }) || JSON.stringify([d.compras, d.ventas]).indexOf(x.clave) >= 0) return 'dup';
    CTAS.forEach(function (n) { if (!d.catalogo.some(function (k) { return k.nom === n[1]; })) d.catalogo.push({ cod: n[0], nom: n[1], tipo: n[2] }); });
    x.personal = x.rol === 'R' && (x.codDoc === '04' || x.codDoc === '05') && esCedula(x.idTercero, c);

    if (x.codDoc === '03') {
      if (typeof contabilizarCompra !== 'function') throw new Error('contabilizarCompra no disponible');
      var g = {
        id: 'lc-' + x.clave, clave: x.clave, claveAcceso: x.clave, codDoc: '03', num: x.num, fecha: x.fecha,
        prov: x.tercero, rucProv: x.idTercero, identProv: x.idTercero,
        base: sum(x.total, -x.iva, -x.base0), base0: x.base0, iva: x.iva, total: x.total,
        tipoGasto: 'Gasto Operativo', clasificacion: 'NEGOCIO', pago: 'Crédito'
      };
      d.compras.push(g);
      contabilizarCompra(g);
      if (g.asientoId == null) { d.compras.pop(); throw new Error('no se pudo registrar el asiento'); }
      x.asientoId = g.asientoId;
    } else asentar(d, x);

    d.compSRI.push(x);
    return 'ok';
  }

  function procesar(textos, c, reenviar) {
    var r = { ok: 0, dup: 0, mal: [] }, fw = [];
    textos.slice(0, MAXN).forEach(function (t) {
      if (getCli() !== c) return r.mal.push('cambió el cliente activo');
      try { r[registrar(t, c)]++; fw.push({ xml: t }); } catch (e) { r.mal.push(e.message); }
    });
    /* XML importados a mano (ok o ya registrados): también al archivador; los duplicados se omiten allí por SHA-256 */
    if (reenviar && fw.length) aArchivador({ id: 'imp-' + Date.now() + '-' + Math.random().toString(36).slice(2), items: fw });
    if (r.ok) {
      try { if (typeof sv === 'function') sv(); if (typeof rDiario === 'function') rDiario(); if (typeof rCompras === 'function') rCompras(); } catch (e) { console.warn(e); }
    }
    r.txt = r.ok + ' registrados · ' + r.dup + ' duplicados · ' + r.mal.length + ' rechazados' + (r.mal.length ? ' (' + r.mal.filter(function (m, i) { return r.mal.indexOf(m) === i; }).join(', ') + ')' : '');
    try { bit('Comprobantes SRI', r.txt); } catch (e) {}
    say('Comprobantes SRI · ' + c.nombre + ': ' + r.txt, !r.ok && r.mal.length > 0);
    pintar();
    return r;
  }

  /* ---------- conector (postMessage) ---------- */
  function atender(p) {
    var c = getCli();
    if (!c) { cola.push(p); return; }
    var r = procesar(p.items.map(function (i) { return i.xml; }), c);
    if (p.ack) window.postMessage({ source: 'JAVTEFA_ERP', type: 'ACK', lote: p.id, estado: r.ok || r.dup ? 'IMPORTADO' : 'RECHAZADO', resumen: r.txt }, '*');
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window || !d || d.source !== SRC || d.type !== 'XML_LOTE' || !d.lote) return;
    var l = d.lote, items = l.items || [];
    var mios = items.filter(function (i) { return i && TIPOS[String(i.clave || '').substr(8, 2)]; });
    if (!mios.length) return;
    aArchivador(l); /* antes de cualquier stopImmediatePropagation: el archivador siempre recibe el lote (se deduplica por id) */
    var facturas = items.some(function (i) { return i && String(i.clave || '').substr(8, 2) === '01'; });
    /* Sin facturas: este módulo responde solo y el puente no emite un RECHAZADO. Con facturas: el ACK lo da el puente. */
    if (!facturas) e.stopImmediatePropagation();
    if (vistos[l.id]) return;
    vistos[l.id] = 1;
    if (!getCli()) {
      say('Comprobantes SRI: ' + mios.length + ' en espera. Entre a un cliente.');
      if (!facturas) window.postMessage({ source: 'JAVTEFA_ERP', type: 'ACK', lote: l.id, estado: 'EN_COLA', resumen: mios.length + ' en espera de cliente' }, '*');
    }
    atender({ id: l.id, items: mios, ack: !facturas });
  });

  /* ---------- resumen tributario ---------- */
  function resumen(d) {
    var en = function (f) { return !per || iso(f).indexOf(per) === 0; };
    var cero = function () { return { base: 0, base0: 0, iva: 0 }; };
    var T = { V: [cero(), cero(), cero()], C: [cero(), cero(), cero()] }, revisar = 0, f103 = {}, retRec = { '1': 0, '2': 0, '6': 0 };
    function add(o, z) { ['base', 'base0', 'iva'].forEach(function (k) { o[k] = sum(o[k], Math.abs(+z[k] || 0)); }); }
    d.ventas.forEach(function (v) { if (v.estado !== 'ANULADA' && en(v.fecha)) add(T.V[v.esNotaCredito || v.codDoc === '04' ? 1 : v.codDoc === '05' ? 2 : 0], v); });
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !en(g.fecha)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
      if (cl === 'REVISAR') revisar++;
      if (cl === 'NEGOCIO' && !g.gastoPersonal) add(T.C[g.codDoc === '04' ? 1 : g.codDoc === '05' ? 2 : 0], g);
    });
    d.compSRI.forEach(function (x) {
      if (!en(x.fecha) || x.personal) return;
      if (x.codDoc === '04' || x.codDoc === '05') add(T[x.rol === 'E' ? 'V' : 'C'][x.codDoc === '04' ? 1 : 2], x);
      if (x.codDoc === '07') x.ret.forEach(function (f) {
        if (x.rol === 'R') retRec[f.codigo] = sum(retRec[f.codigo], f.valor);
        else if (f.codigo === '1') {
          var a = f103[f.codRet] = f103[f.codRet] || { base: 0, valor: 0 };
          a.base = sum(a.base, f.base); a.valor = sum(a.valor, f.valor);
        }
      });
    });
    var filas = [];
    [['V', 'Ventas'], ['C', 'Compras']].forEach(function (p) {
      var t = T[p[0]], neto = {};
      ['base', 'base0', 'iva'].forEach(function (k) { neto[k] = sum(t[0][k], -t[1][k], t[2][k]); });
      [[p[1], t[0]], ['(-) N/C ' + p[1], t[1]], ['(+) N/D ' + p[1], t[2]], [p[1] + ' netas', neto]].forEach(function (f) {
        filas.push([f[0], money(f[1].base), money(f[1].base0), money(f[1].iva)]);
      });
    });
    var h103 = Object.keys(f103).sort().map(function (k) { return [k, money(f103[k].base), money(f103[k].valor)]; });
    var t103 = Object.keys(f103).reduce(function (t, k) { return sum(t, f103[k].valor); }, 0);
    h103.push(['Total', '', money(t103)]);
    return '<h3 class="font-bold text-sm mb-1">Formulario 104</h3>' + tabla(['Concepto', 'Base gravada', 'Base 0%', 'IVA'], filas) +
      '<p class="text-xs my-2">Retenciones recibidas · IVA $' + money(retRec['2']) + ' · Renta $' + money(retRec['1']) + ' · ISD $' + money(retRec['6']) +
      (revisar ? ' · <b>' + revisar + ' compra(s) en REVISAR no incluidas</b>' : '') + '</p>' +
      '<h3 class="font-bold text-sm mb-1">Formulario 103 (renta retenida en comprobantes importados)</h3>' + tabla(['Código', 'Base', 'Retenido'], h103);
  }

  /* ---------- interfaz ---------- */
  function tabla(cab, filas) {
    var td = function (t, v) { return '<' + t + ' style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top">' + esc(v) + '</' + t + '>'; };
    return '<div style="overflow-x:auto"><table class="w-full text-xs"><tr>' + cab.map(function (v) { return td('th', v); }).join('') + '</tr>' +
      (filas.length ? filas.map(function (f) { return '<tr>' + f.map(function (v) { return td('td', v); }).join('') + '</tr>'; }).join('') : '<tr><td style="padding:8px">Sin registros en el período.</td></tr>') + '</table></div>';
  }
  function listado(d) {
    var l = d.compSRI.filter(function (x) { return x.codDoc === tab && (!per || x.fecha.indexOf(per) === 0); });
    var base = function (x) { return [x.fecha, x.rol === 'E' ? 'Emitida' : 'Recibida', x.num, x.rol === 'E' ? (x.tercero || '') : x.emisor]; };
    var cab = ['Fecha', 'Tipo', 'Número', 'Tercero'];
    if (tab === '06') return tabla(cab.slice(0, 3).concat('Transportista / placa', 'Partida', 'Traslado', 'Destinatario · llegada · sustento'), l.map(function (x) {
      return base(x).slice(0, 3).concat(x.rucTransportista + ' ' + x.razonSocialTransportista + ' · ' + x.placa, x.dirPartida, x.fechaIni + ' a ' + x.fechaFin,
        x.destinos.map(function (z) { return z.nombre + ' · ' + z.llegada + ' · ' + z.sustento + ' · ' + z.motivo; }).join(' | '));
    }));
    if (tab === '07') {
      var filas = [];
      l.forEach(function (x) {
        x.ret.forEach(function (f) {
          filas.push(base(x).concat(f.sustento, { '1': 'Renta', '2': 'IVA', '6': 'ISD' }[f.codigo] + ' ' + f.codRet, money(f.base), f.pct + '%', money(f.valor), x.nota || '', x.clave));
        });
      });
      return tabla(cab.concat('Sustento', 'Impuesto', 'Base', '%', 'Retenido', 'Nota', 'Clave de acceso'), filas);
    }
    return tabla(cab.concat('RUC emisor', 'Modifica', 'Motivo', 'Base gravada', 'Base 0%', 'IVA', 'Total', 'Nota', 'Clave de acceso'), l.map(function (x) {
      return base(x).concat(x.rucEmisor, x.docMod, x.motivo, money(x.base), money(x.base0), money(x.iva), money(x.total), x.nota || '', x.clave);
    }));
  }
  function nombrePer(p) { return p.length === 7 ? MESES[+p.slice(5, 7) - 1] + ' de ' + p.slice(0, 4) : p.length === 4 ? 'todo ' + p : 'todos los períodos'; }
  /* Aviso cuando el mes elegido está vacío pero el ejercicio fiscal tiene movimientos en otros meses */
  function aviso(d) {
    if (tab === 'R' || per.length !== 7 || !MESES[+per.slice(5, 7) - 1]) return '';
    if (d.compSRI.some(function (x) { return x.codDoc === tab && String(x.fecha).indexOf(per) === 0; })) return '';
    var y = per.slice(0, 4), meses = {}, otros = {}, total = 0, tot2 = 0;
    d.compSRI.forEach(function (x) {
      var f = String(x.fecha || '');
      if (f.slice(0, 4) !== y) return;
      if (x.codDoc === tab) { meses[f.slice(0, 7)] = (meses[f.slice(0, 7)] || 0) + 1; total++; }
      else { otros[x.codDoc] = (otros[x.codDoc] || 0) + 1; tot2++; }
    });
    var b = 'class="btn text-xs" style="margin:2px 4px 2px 0"', box = 'background:#fef3c7;border:1px solid #f59e0b;color:#78350f;padding:10px 12px;border-radius:8px;margin-bottom:10px;font-size:13px';
    if (total) {
      var ks = Object.keys(meses).sort();
      return '<div data-aviso style="' + box + '"><b>⚠️ Sin registros en ' + esc(nombrePer(per)) + '</b>, pero existen ' + total + ' ' + (total === 1 ? 'comprobante registrado' : 'comprobantes registrados') + ' (' + esc(TIPOS[tab]) + ') en ' + y + ': ' +
        ks.map(function (k) { return esc(MESES[+k.slice(5, 7) - 1].replace(/^./, function (m) { return m.toUpperCase(); })) + ' (' + meses[k] + ')'; }).join(', ') + '.<div style="margin-top:6px">' +
        ks.map(function (k) { return '<button type="button" ' + b + ' data-mes="' + k + '">Ir a ' + esc(MESES[+k.slice(5, 7) - 1]) + ' (' + meses[k] + ')</button>'; }).join('') +
        '<button type="button" ' + b + ' data-anio="' + y + '">Ver todo ' + y + '</button><button type="button" ' + b + ' data-todo>Todos los meses</button></div></div>';
    }
    if (tot2) return '<div data-aviso style="' + box + '"><b>⚠️ Sin registros de ' + esc(TIPOS[tab]) + ' en ' + y + '</b>, pero hay ' + tot2 + ' comprobante(s) de otros tipos en ese ejercicio.<div style="margin-top:6px">' +
      Object.keys(otros).sort().map(function (k) { return '<button type="button" ' + b + ' data-tab="' + k + '" data-anio="' + y + '">' + esc(TIPOS[k]) + ' (' + otros[k] + ')</button>'; }).join('') + '<button type="button" ' + b + ' data-todo>Todos los meses</button></div></div>';
    return '';
  }
  function fijarPer(v) {
    per = v || '';
    var i = document.querySelector('#sec-' + SEC + ' [data-per]');
    if (i) i.value = per.length === 7 ? per : '';
    pintar();
  }
  function pintar() {
    var s = document.getElementById('sec-' + SEC), c = getCli();
    if (!s) return;
    ultimoCli = c;
    var cuerpo = s.querySelector('[data-cuerpo]');
    if (!c) { cuerpo.innerHTML = ''; return; }
    var d = datos(c);
    s.querySelector('[data-tabs]').innerHTML = Object.keys(TIPOS).concat('R').map(function (k) {
      return '<button class="btn ' + (k === tab ? '' : 'btn-o ') + 'text-xs" data-tab="' + k + '">' + (TIPOS[k] || 'Resumen neto') + '</button>';
    }).join('');
    cuerpo.innerHTML = tab === 'R' ? resumen(d) : aviso(d) + listado(d);
    var st = s.querySelector('[data-estado]');
    if (st) st.textContent = 'Mostrando: ' + nombrePer(per);
  }

  function syncNav() {
    Array.prototype.forEach.call(document.querySelectorAll('#navCliente .nav-a'), function (a) { a.classList.toggle('on', a.getAttribute('data-s') === SEC); });
  }
  function showSec() {
    Array.prototype.forEach.call(document.querySelectorAll('.sec'), function (s) { s.classList.toggle('on', s.id === 'sec-' + SEC); });
  }
  function abrir(ev) {
    ev.preventDefault();
    if (!getCli()) return say('Seleccione un cliente', true);
    showSec(); syncNav(); pintar();
  }

  function montar() {
    var ref = document.querySelector('#navCliente .nav-a[data-s="cComp"]'), hermana = document.getElementById('sec-cComp');
    if (!ref || !hermana || document.getElementById('sec-' + SEC)) return;
    var a = document.createElement('a');
    a.className = 'nav-a'; a.setAttribute('data-s', SEC);
    a.innerHTML = '<i class="fas fa-file-circle-check"></i> N/C, N/D, Guías y Retenciones';
    a.addEventListener('click', abrir);
    ref.parentNode.insertBefore(a, ref.nextSibling);

    var s = document.createElement('section');
    s.className = 'sec'; s.id = 'sec-' + SEC;
    s.innerHTML = '<h2 class="page-title text-xl text-navy-900 mb-1">N/C, N/D, Guías y Retenciones</h2>' +
      '<div class="panel mb-3"><label class="lbl">Cargar XML (03, 04, 05, 06, 07)</label><input type="file" accept=".xml,text/xml" multiple data-file> ' +
      '<label class="lbl">Período (vacío = todo)</label><span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px"><input type="month" data-per value="' + per + '">' +
      '<button type="button" class="btn" data-todo style="font-weight:700;white-space:nowrap">📅 Todo el año (Todos los meses)</button><span class="text-xs" data-estado></span></span></div>' +
      '<div class="flex flex-wrap gap-2 mb-3" data-tabs></div><div class="panel" data-cuerpo></div>';
    hermana.parentNode.appendChild(s);

    s.addEventListener('click', function (e) {
      var t = e.target.closest('[data-tab]'), m = e.target.closest('[data-mes]'), y = e.target.closest('[data-anio]'), z = e.target.closest('[data-todo]');
      if (t) tab = t.getAttribute('data-tab');
      if (m) return fijarPer(m.getAttribute('data-mes'));
      if (y) return fijarPer(y.getAttribute('data-anio'));
      if (z) return fijarPer('');
      if (t) pintar();
    });
    s.querySelector('[data-per]').addEventListener('change', function () { per = this.value; pintar(); });
    s.querySelector('[data-file]').addEventListener('change', async function () {
      var inp = this, c = getCli(), files = Array.prototype.slice.call(inp.files);
      if (!c) return say('Seleccione un cliente', true);
      var textos = await Promise.all(files.map(function (f) { return f.size > MAXB ? Promise.resolve(null) : f.text(); }));
      inp.value = '';
      if (getCli() !== c) return say('Cambió el cliente activo: vuelva a cargar los archivos', true);
      procesar(textos, c, true);
    });
    /* Al usar otra opción del menú, ocultar esta sección. */
    document.addEventListener('click', function (e) {
      var n = e.target.closest && e.target.closest('.nav-a');
      if (n && n !== a) { s.classList.remove('on'); a.classList.remove('on'); }
    }, true);
  }

  setInterval(function () {
    var c = getCli();
    if (c && cola.length) cola.splice(0).forEach(atender);
    var s = document.getElementById('sec-' + SEC);
    if (s && c !== ultimoCli) { if (!c) s.classList.remove('on'); pintar(); }
  }, 1500);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
