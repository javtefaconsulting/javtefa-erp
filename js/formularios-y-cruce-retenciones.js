/* js/formularios-y-cruce-retenciones.js · JAVTEFA ERP (Ecuador)
   Centro unificado de Formularios SRI (F104, F103, F102, F101, F106, ISD-CPT, ATS, AGP)
   + cruce automático de retenciones recibidas (codDoc 07) hacia formularios.
   F102 rediseñado por bloques A–E (ejercicio fiscal anual, gastos personales/rebaja, liquidación 832–999, resumen 1005–1099, contabilidad 311–7999).
   Módulo NUEVO e independiente: no modifica ningún .js existente.
   Cargar DESPUÉS de comprobantes-sri-completos.js y modulos-17-tributario-sri.js.
   Datos propios: activeCli.contData.formSRI (aislado por cliente; se valida contra activeCli.ruc).
   NOTA: los números de casillero 609, 845, 865, 851, 631, 684, 903, 904, 311–698 y 6011–7999 siguen la
   especificación del proyecto; valide el resto de referencias contra el formulario SRI vigente. */
(function () {
  'use strict';
  var SEC = 'cFormCentro', LINK_ATTR = 'data-jv-fc';
  var FORMS = [
    ['F104', 'F104 · IVA Mensual'], ['F103', 'F103 · Retenciones en la Fuente'], ['F102', 'F102 · Renta Personas Naturales'],
    ['F101', 'F101 · Renta Sociedades'], ['F106', 'F106 · Formulario Múltiple de Pagos'], ['ISD', 'ISD-CPT · Control Crédito Tributario ISD'],
    ['ATS', 'ATS · Anexo Transaccional'], ['AGP', 'AGP · Anexo Gastos Personales']
  ];
  var ANUALES = { F102: 1, F101: 1, ISD: 1, AGP: 1 };
  var ANIOS = [2024, 2025, 2026, 2027];
  var ANUAL_SEL = { F102: 1, F101: 1 };   /* formularios que usan Ejercicio Fiscal Anual en lugar de mes */
  function anioDef() { var y = new Date().getFullYear(); return ANIOS.indexOf(y) >= 0 ? y : 2026; }
  var st = { form: 'F104', per: new Date().toISOString().slice(0, 7), anio: anioDef(), ultimo: null, open: { A: 1, B: 0, C: 1, D: 0, E: 1 } };
  var link = null, sec = null;

  /* ---------- utilidades ---------- */
  function getCli() {
    if (typeof window.getCli === 'function') return window.getCli();
    return (typeof activeCli !== 'undefined' && activeCli) ? activeCli : null;
  }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }
  function idCli(c) { return digitos(c && (c.ruc || c.ident)); }
  function cent(x) { var n = parseFloat(x); return isFinite(n) ? Math.round((n + (n < 0 ? -Number.EPSILON : Number.EPSILON)) * 100) : 0; }
  function r2(x) { return cent(x) / 100; }
  function sum() { var t = 0; for (var i = 0; i < arguments.length; i++) t += cent(arguments[i]); return t / 100; }
  function fm(x) { return r2(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function say(m, er) { try { toast(m, er); } catch (e) { console.log(m); } }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function iso(f) { var m = String(f || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : String(f || '').slice(0, 10); }
  function anio(f) { return +String(iso(f)).slice(0, 4) || 0; }
  function enP(f, p) { return !p || iso(f).indexOf(p) === 0; }
  function Y() { return ANUAL_SEL[st.form] ? String(st.anio) : st.per.slice(0, 4); }
  function esRuc(id, c) { var m = idCli(c); id = digitos(id); if (m.length === 10) m += '001'; return m.length === 13 && id === m; }
  function esCedula(id, c) { id = digitos(id); return id.length === 10 && idCli(c).slice(0, 10) === id; }
  function save() { try { if (typeof sv === 'function') sv(); } catch (e) { console.warn(e); } }

  function datos(c) {
    if (typeof ensure === 'function') ensure(c);
    var d = c.contData = c.contData || {};
    ['compSRI', 'compras', 'ventas', 'asientos', 'catalogo'].forEach(function (k) { d[k] = d[k] || []; });
    return d;
  }
  /* Estado propio por cliente. Si pertenece a otro RUC se bloquea (aislamiento multi-tenant). */
  function estado(c) {
    var d = datos(c), ruc = idCli(c);
    if (!ruc) return null;
    var s = d.formSRI;
    if (!s) s = d.formSRI = { ruc: ruc };
    if (s.ruc && s.ruc !== ruc) return null;
    s.ruc = ruc;
    ['isd', 'reclass', 'uso', 'meta', 'f102', 'f104', 'f101'].forEach(function (k) { s[k] = s[k] || {}; });
    ['manual', 'f106'].forEach(function (k) { s[k] = s[k] || []; });
    return s;
  }

  /* ---------- plan de cuentas adicional ---------- */
  var CTAS = [
    ['1.1.93', 'Crédito Tributario ISD', 'Activo'], ['1.1.94', 'Anticipo Impuesto a la Renta', 'Activo'],
    ['2.1.94', 'Impuesto a la Renta por Pagar', 'Pasivo'], ['2.1.95', 'Impuestos por Pagar SRI', 'Pasivo'],
    ['6.1.91', 'Gasto ISD (Deducible)', 'Gasto'], ['6.1.92', 'Multas SRI (No Deducible)', 'Gasto'], ['6.1.93', 'Intereses por Mora SRI (No Deducible)', 'Gasto']
  ];
  function catalogar(d) { CTAS.forEach(function (n) { if (!d.catalogo.some(function (k) { return k.nom === n[1]; })) d.catalogo.push({ cod: n[0], nom: n[1], tipo: n[2] }); }); }
  function ln(cuenta, debe, haber) { return { cuenta: cuenta, debe: r2(debe), haber: r2(haber) }; }
  function cuadra(L) { return L.reduce(function (t, l) { return t + cent(l.debe) - cent(l.haber); }, 0) === 0; }

  /* ---------- sincronización de retenciones recibidas (codDoc 07) ---------- */
  function codImp(l) {
    var v = String(l.codigo != null ? l.codigo : (l.codImpuesto != null ? l.codImpuesto : (l.impuesto != null ? l.impuesto : l.tipo || ''))).trim();
    if (/^[126]$/.test(v)) return v;
    v = norm(v);
    if (/isd|salida de divisas/.test(v)) return '6';
    if (/iva/.test(v)) return '2';
    if (/renta|^ir$/.test(v)) return '1';
    return '';
  }
  /* Une compSRI (rol R) y los módulos de retenciones; filtra por RUC del cliente activo; sin duplicados por clave de 49 dígitos. */
  function retRecibidas(c) {
    var d = datos(c), vistos = {}, out = [], info = { dup: 0, ajenas: 0, comprobantes: 0 };
    function add(clave, num, fecha, emisor, lineas, origen) {
      var base = clave || ('N:' + num + '|' + emisor + '|' + fecha);
      if (vistos[base]) { info.dup++; return; }
      vistos[base] = 1; info.comprobantes++;
      lineas.forEach(function (f, i) {
        out.push({ key: base.replace(/[^0-9A-Za-z]/g, '') + '-' + i, clave: clave, num: num, fecha: iso(fecha), emisor: emisor, codigo: f.codigo, codRet: f.codRet,
          base: r2(f.base), pct: f.pct, valor: r2(f.valor), origen: origen });
      });
    }
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'R' || x.personal) return;
      var ls = (x.ret || []).map(function (f) { return { codigo: codImp(f), codRet: f.codRet, base: f.base, pct: f.pct, valor: f.valor }; }).filter(function (f) { return f.codigo && cent(f.valor) > 0; });
      add(digitos(x.clave).length === 49 ? digitos(x.clave) : '', x.num, x.fecha, x.emisor, ls, 'compSRI');
    });
    ['retenciones', 'retencionesRecibidas', 'retRecibidas'].forEach(function (nom) {
      (Array.isArray(d[nom]) ? d[nom] : []).forEach(function (it) {
        if (!it || it.rol === 'E' || /emitid/i.test(String(it.tipo || it.direccion || '')) || it.estado === 'ANULADA') return;
        var idS = it.idSujeto || it.rucSujeto || it.identSujeto || it.idTercero || it.rucCliente;
        if (idS && !(esRuc(idS, c) || esCedula(idS, c))) { info.ajenas++; return; }
        var k = digitos(it.clave || it.claveAcceso || it.nroAuth);
        var crudo = it.ret || it.detalle || it.lineas || it.impuestos;
        crudo = Array.isArray(crudo) && crudo.length ? crudo : [it];
        var ls = crudo.map(function (f) {
          var v = f.valor != null ? f.valor : (f.valorRetenido != null ? f.valorRetenido : f.monto);
          return { codigo: codImp(f), codRet: f.codRet || f.codigoRetencion || '', base: f.base != null ? f.base : f.baseImponible, pct: +(f.pct != null ? f.pct : f.porcentajeRetener) || 0, valor: v };
        }).filter(function (f) { return f.codigo && cent(f.valor) > 0; });
        add(k.length === 49 ? k : '', it.num || it.numero || '', it.fecha, it.emisor || it.proveedor || it.prov || it.razonSocial || '', ls, nom);
      });
    });
    out.info = info;
    return out;
  }
  function selISD(s, r) { return s.isd[r.key] === 'CPT' ? 'CPT' : 'GASTO'; }
  function totRet(s, lista, p) {
    var R = { iva: 0, renta: 0, isdCpt: 0, isdGasto: 0 };
    lista.forEach(function (r) {
      if (!enP(r.fecha, p)) return;
      if (r.codigo === '2') R.iva = sum(R.iva, r.valor);
      else if (r.codigo === '1') R.renta = sum(R.renta, r.valor);
      else if (r.codigo === '6') { if (selISD(s, r) === 'CPT') R.isdCpt = sum(R.isdCpt, r.valor); else R.isdGasto = sum(R.isdGasto, r.valor); }
    });
    return R;
  }
  /* Reclasificación contable: solo para retenciones que el módulo comprobantes ya asentó en Crédito Tributario ISD. */
  function cambiarISD(c, s, key, val) {
    var r = retRecibidas(c).filter(function (z) { return z.key === key; })[0];
    if (!r || r.codigo !== '6') return;
    s.isd[key] = val;
    var ref = 'isd-' + key;
    try {
      if (val === 'GASTO' && !s.reclass[key] && r.origen === 'compSRI' && typeof postAsiento === 'function') {
        catalogar(datos(c));
        var L = [ln('Gasto ISD (Deducible)', r.valor, 0), ln('Crédito Tributario ISD', 0, r.valor)];
        if (!cuadra(L)) throw new Error('asiento descuadrado');
        var id = postAsiento(r.fecha, 'ISD retenido como gasto deducible ' + r.num, L, ref);
        if (id != null) s.reclass[key] = id;
      } else if (val === 'CPT' && s.reclass[key] && typeof revertirAsientos === 'function') {
        revertirAsientos(function (a) { return a.ref === ref; }, 'ISD aplica crédito tributario CPT ' + r.num);
        delete s.reclass[key];
      }
    } catch (e) { console.warn(e); say('No se pudo reclasificar el asiento: ' + e.message, true); }
    save(); pintar();
  }

  /* ---------- cálculos de IVA / renta ---------- */
  function netos(d, p) {
    var V = { base: 0, base0: 0, iva: 0 }, C = { base: 0, base0: 0, iva: 0 }, rev = 0;
    function ap(o, z, sg) { ['base', 'base0', 'iva'].forEach(function (k) { o[k] = sum(o[k], sg * Math.abs(+z[k] || 0)); }); }
    d.ventas.forEach(function (v) { if (v.estado !== 'ANULADA' && enP(v.fecha, p)) ap(V, v, (v.esNotaCredito || v.codDoc === '04') ? -1 : 1); });
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !enP(g.fecha, p)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(g) : (g.clasificacion || 'NEGOCIO');
      if (cl === 'REVISAR') rev++;
      if (cl === 'NEGOCIO' && !g.gastoPersonal) ap(C, g, g.codDoc === '04' ? -1 : 1);
    });
    d.compSRI.forEach(function (x) {
      if (!enP(x.fecha, p) || x.personal || (x.codDoc !== '04' && x.codDoc !== '05')) return;
      ap(x.rol === 'E' ? V : C, x, x.codDoc === '04' ? -1 : 1);
    });
    return { V: V, C: C, rev: rev };
  }
  function retEmitidas(d, p) {
    var f103 = {}, iva = 0, sinCod = { base: 0, valor: 0 };
    d.compras.forEach(function (g) {
      if (g.estado === 'ANULADA' || !enP(g.fecha, p)) return;
      sinCod.valor = sum(sinCod.valor, g.retRenta || 0); iva = sum(iva, g.retIva || 0);
      if (cent(g.retRenta)) sinCod.base = sum(sinCod.base, g.base, g.base0);
    });
    d.compSRI.forEach(function (x) {
      if (x.codDoc !== '07' || x.rol !== 'E' || !enP(x.fecha, p) || /Ya contabilizada/.test(x.nota || '')) return;
      (x.ret || []).forEach(function (f) {
        if (f.codigo === '1') { var a = f103[f.codRet] = f103[f.codRet] || { base: 0, valor: 0 }; a.base = sum(a.base, f.base); a.valor = sum(a.valor, f.valor); }
        else if (f.codigo === '2') iva = sum(iva, f.valor);
      });
    });
    return { f103: f103, sinCod: sinCod, iva: iva };
  }

  /* ---------- Balance y PyG desde asientos del ERP ---------- */
  function tipoCta(d, nombre) {
    var k = d.catalogo.filter(function (z) { return z.nom === nombre; })[0], t = k && k.tipo ? norm(k.tipo) : '', cod = k ? String(k.cod || '') : '';
    if (/activo/.test(t)) return 'A'; if (/pasivo/.test(t)) return 'P'; if (/patrimonio|capital/.test(t)) return 'T';
    if (/ingreso|venta/.test(t)) return 'I'; if (/costo/.test(t)) return 'C'; if (/gasto|egreso/.test(t)) return 'G';
    var m = { '1': 'A', '2': 'P', '3': 'T', '4': 'I', '5': 'C', '6': 'G' }[cod.charAt(0)]; if (m) return m;
    var n = norm(nombre);
    if (/caja|banco|cobrar|inventario|credito tributario|anticipo|iva compras|equipo|vehiculo|activo|mueble|edificio/.test(n)) return 'A';
    if (/pagar|prestamo|obligacion|iva ventas|iva cobrado/.test(n)) return 'P';
    if (/capital|patrimonio|resultados acumulados/.test(n)) return 'T';
    if (/venta|ingreso|interes ganado|rendimiento/.test(n)) return 'I';
    if (/costo/.test(n)) return 'C';
    return 'G';
  }
  function contab(d, anioSel) {
    var fin = anioSel + '-12-31', ini = anioSel + '-01-01', acc = {};
    d.asientos.forEach(function (a) {
      var f = iso(a.fecha); if (!f || f > fin) return;
      (a.lineas || a.L || a.detalle || a.items || []).forEach(function (l) {
        var n = l.cuenta || l.nombre; if (!n) return;
        var o = acc[n] = acc[n] || { n: n, t: tipoCta(d, n), bal: 0, per: 0 };
        var v = cent(l.debe) - cent(l.haber);
        o.bal += v; if (f >= ini) o.per += v;
      });
    });
    var R = { A: [], P: [], T: [], I: [], C: [], G: [], tA: 0, tP: 0, tT: 0, resAcum: 0, tI: 0, tC: 0, tG: 0 };
    Object.keys(acc).forEach(function (k) {
      var o = acc[k], sg = (o.t === 'A' || o.t === 'C' || o.t === 'G') ? 1 : -1;
      if (o.t === 'A' || o.t === 'P' || o.t === 'T') { if (o.bal) R[o.t].push([o.n, sg * o.bal / 100]); }
      else { R.resAcum += -o.bal; if (o.per) R[o.t].push([o.n, sg * o.per / 100]); }
    });
    ['A', 'P', 'T'].forEach(function (t) { R['t' + t] = R[t].reduce(function (s, z) { return s + cent(z[1]); }, 0) / 100; });
    ['I', 'C', 'G'].forEach(function (t) { R['t' + t] = R[t].reduce(function (s, z) { return s + cent(z[1]); }, 0) / 100; });
    R.resAcum = r2(R.resAcum / 100); R.utilidad = r2(R.tI - R.tC - R.tG);
    return R;
  }

  /* ---------- Control ISD-CPT ---------- */
  function sumaAnios(f, n) { var a = iso(f); return (+a.slice(0, 4) + n) + a.slice(4); }
  function entradasISD(c, s, lista) {
    var out = [];
    lista.forEach(function (r) {
      if (r.codigo !== '6' || selISD(s, r) !== 'CPT') return;
      out.push({ id: 'ret-' + r.key, fecha: r.fecha, doc: r.clave || r.num, origen: 'Retención ISD · ' + (r.emisor || 'banco'), monto: r.valor, auto: true });
    });
    s.manual.forEach(function (m) { if (m.estado !== 'ANULADO') out.push({ id: m.id, fecha: m.fecha, doc: m.doc, origen: m.origen, monto: m.monto, subpartida: m.subpartida, desc: m.desc, auto: false }); });
    out.forEach(function (e) {
      var mt = s.meta[e.id] || {};
      e.subpartida = mt.subpartida != null ? mt.subpartida : (e.subpartida || ''); e.desc = mt.desc != null ? mt.desc : (e.desc || '');
      e.vence = sumaAnios(e.fecha, 5);
    });
    out.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    return out;
  }
  function usoAnio(s, e, a) {
    var u = s.uso[e.id], v = u && u[a];
    if (v != null) return Math.min(r2(v), e.monto);
    return a === anio(e.fecha) ? e.monto : 0;
  }
  function usadoTotal(s, e) {
    var u = s.uso[e.id] || {}, t = 0, f = anio(e.fecha);
    Object.keys(u).forEach(function (k) { t = sum(t, u[k]); });
    if (u[f] == null) t = sum(t, e.monto);
    return Math.min(t, e.monto);
  }
  function vigente(e) { return new Date().toISOString().slice(0, 10) <= e.vence; }
  function cas851(s, ents, a) {
    return ents.reduce(function (t, e) { return (anio(e.fecha) <= a && a <= anio(e.vence)) ? sum(t, usoAnio(s, e, a)) : t; }, 0);
  }

  /* ---------- helpers de presentación ---------- */
  var TH = 'padding:5px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;';
  function td(t, v, al) { var h = v && typeof v === 'object' && v.h != null; return '<' + t + ' style="' + TH + 'text-align:' + (al || 'left') + (t === 'th' ? ';background:#f1f5f9' : '') + '">' + (h ? v.h : esc(v)) + '</' + t + '>'; }
  function tabla(cab, filas, nums) {
    nums = nums || [];
    return '<div style="overflow-x:auto"><table class="w-full text-xs" style="border-collapse:collapse"><tr>' + cab.map(function (v, i) { return td('th', v, nums.indexOf(i) >= 0 ? 'right' : 'left'); }).join('') + '</tr>' +
      (filas.length ? filas.map(function (f) { return '<tr' + (f.cls ? ' style="font-weight:700;background:#f8fafc"' : '') + '>' + f.map(function (v, i) { return td('td', v, nums.indexOf(i) >= 0 ? 'right' : 'left'); }).join('') + '</tr>'; }).join('') : '<tr><td style="padding:8px" colspan="' + cab.length + '">Sin registros en el período.</td></tr>') + '</table></div>';
  }
  function tot(arr) { arr.cls = 1; return arr; }
  function box(t, bg) { return '<div style="background:' + (bg || '#f0f9ff') + ';border:1px solid #cbd5e1;padding:10px 12px;border-radius:8px;margin:8px 0;font-size:13px">' + t + '</div>'; }
  function h3(t) { return '<h3 class="font-bold text-sm mb-1 mt-3">' + esc(t) + '</h3>'; }
  function numIn(grp, ctx, k, v) { return '<input type="number" step="0.01" class="inp" style="width:130px;text-align:right" data-act="num" data-grp="' + grp + '" data-ctx="' + esc(ctx) + '" data-k="' + k + '" value="' + r2(v) + '">'; }
  function opts(arr, sel) { return arr.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function csv(nombre, filas) {
    var t = filas.map(function (f) { return f.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + t], { type: 'text/csv;charset=utf-8' })); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- tabla de retenciones sincronizadas ---------- */
  function panelRet(c, s, lista, p, titulo) {
    var f = lista.filter(function (r) { return enP(r.fecha, p); });
    var dest = function (r) { return r.codigo === '2' ? 'F104 · Cas. 609' : r.codigo === '1' ? ('F102 · Cas. ' + (esRimpe(c, s) ? '865' : '845')) : (selISD(s, r) === 'CPT' ? 'F102 · Cas. 851 (CPT)' : 'F102 · Cas. 631 (gasto)'); };
    var nom = { '1': 'Renta', '2': 'IVA', '6': 'ISD' };
    var filas = f.map(function (r) {
      var sel = r.codigo === '6' ? { h: '<select class="inp text-xs" data-act="isd" data-key="' + esc(r.key) + '"><option value="CPT"' + (selISD(s, r) === 'CPT' ? ' selected' : '') + '>Aplica Crédito Tributario ISD (Listado CPT - Importación MP/Insumos)</option><option value="GASTO"' + (selISD(s, r) === 'GASTO' ? ' selected' : '') + '>Gasto Deducible</option></select>' } : '—';
      return [r.fecha, r.num, r.emisor, nom[r.codigo] + ' ' + (r.codRet || ''), fm(r.base), r.pct + '%', fm(r.valor), dest(r), sel, r.clave || 'sin clave'];
    });
    var info = lista.info || {};
    return h3(titulo || 'Retenciones recibidas sincronizadas (codDoc 07)') +
      '<p class="text-xs mb-1">Cliente: <b>' + esc(c.nombre || '') + '</b> · RUC ' + esc(idCli(c)) + ' · ' + info.comprobantes + ' comprobante(s) únicos por clave de acceso · ' + info.dup + ' duplicado(s) omitido(s)' + (info.ajenas ? ' · ' + info.ajenas + ' ajena(s) a este RUC omitida(s)' : '') + '</p>' +
      tabla(['Fecha', 'Número', 'Emisor', 'Impuesto', 'Base', '%', 'Retenido', 'Cruza a', 'Tratamiento ISD', 'Clave de acceso'], filas, [4, 5, 6]);
  }
  function esRimpe(c, s) {
    var o = (s.f102[Y()] || {}).reg;
    if (o === 'RIMPE') return true; if (o === 'GENERAL') return false;
    var t = norm([c.regimen, c.tipoContribuyente, c.rimpe, c.categoria].join(' '));
    return /rimpe/.test(t) && /emprendedor/.test(t);
  }

  /* ---------- vistas ---------- */
  function vF104(c, d, s, L) {
    var n = netos(d, st.per), R = totRet(s, L, st.per), cfg = s.f104[st.per] || {}, sinT = sinTransPrevio(c, st.per), ant = sinT && cfg.saldo !== 'ERP' ? 0 : r2(cfg.credAnt || 0);
    var aviso = sinT ? box('⚠️ La última declaración de IVA presentada antes de este período consta sin transacciones ($0.00). Los Cas. 605/606 deben coincidir con los Cas. 615/617 de esa declaración. El crédito de meses declarados en cero solo se recupera presentando sustitutivas.<br><label><b>Saldo anterior a usar:</b> <select class="inp text-xs" data-act="txt" data-grp="f104" data-ctx="' + st.per + '" data-k="saldo">' + opts([['SRI', 'Saldo declarado SRI ($0.00)'], ['ERP', 'Acumulado ERP']], cfg.saldo || 'SRI') + '</select></label>', '#fef3c7') : '';
    var neto = sum(n.V.iva, -n.C.iva, -ant, -R.iva), pag = neto > 0;
    return h3('Formulario 104 · ' + st.per) + aviso +
      tabla(['Concepto', 'Base gravada', 'Base 0%', 'IVA'], [
        ['Ventas netas (401/411)', fm(n.V.base), fm(n.V.base0), fm(n.V.iva)],
        ['Compras netas con derecho a crédito (500/510)', fm(n.C.base), fm(n.C.base0), fm(n.C.iva)]], [1, 2, 3]) +
      tabla(['Liquidación del IVA', 'Valor'], [
        ['IVA causado en ventas', fm(n.V.iva)], ['(-) IVA en compras (crédito tributario)', fm(n.C.iva)],
        ['(-) Crédito tributario mes anterior', { h: numIn('f104', st.per, 'credAnt', ant) }],
        ['(-) Retenciones de IVA recibidas · Cas. 609 (automático desde XML)', fm(R.iva)],
        tot([pag ? 'IVA A PAGAR' : 'CRÉDITO TRIBUTARIO PARA EL PRÓXIMO MES', fm(Math.abs(neto))])], [1]) +
      (n.rev ? box('⚠️ ' + n.rev + ' compra(s) en REVISAR no incluidas.', '#fef3c7') : '') + panelRet(c, s, L, st.per);
  }
  function vF103(c, d, s) {
    var e = retEmitidas(d, st.per), filas = Object.keys(e.f103).sort().map(function (k) { return [k, fm(e.f103[k].base), fm(e.f103[k].valor)]; });
    var t = Object.keys(e.f103).reduce(function (a, k) { return sum(a, e.f103[k].valor); }, 0);
    if (cent(e.sinCod.valor)) filas.push(['Renta retenida en compras (sin código)', fm(e.sinCod.base), fm(e.sinCod.valor)]);
    return h3('Formulario 103 · ' + st.per) + tabla(['Código de retención', 'Base', 'Valor retenido'], filas.concat([tot(['Total retenciones de renta', '', fm(sum(t, e.sinCod.valor))]), ['Retenciones de IVA efectuadas', '', fm(e.iva)]]), [1, 2]);
  }
  function seccionEstados(d) {
    var C = contab(d, Y()), fil = function (a) { return a.map(function (z) { return [z[0], fm(z[1])]; }); };
    var dif = r2(C.tA - C.tP - C.tT - C.resAcum);
    return h3('Estado de Situación Financiera (Cas. 311–698) · al 31/12/' + Y()) +
      tabla(['Cuenta', 'Saldo'], [tot(['ACTIVOS'])].concat(fil(C.A), [tot(['Total activos', fm(C.tA)]), tot(['PASIVOS'])], fil(C.P), [tot(['Total pasivos', fm(C.tP)]), tot(['PATRIMONIO'])], fil(C.T),
        [['Resultado del ejercicio y acumulado', fm(C.resAcum)], tot(['Total patrimonio', fm(sum(C.tT, C.resAcum))]), tot(['Pasivo + Patrimonio', fm(sum(C.tP, C.tT, C.resAcum))])]), [1]) +
      (dif ? box('⚠️ El balance no cuadra por $' + fm(dif) + ': revise las cuentas sin clasificar en el plan de cuentas.', '#fef3c7') : '') +
      h3('Estado de Resultados (Cas. 6011–7999) · año ' + Y()) +
      tabla(['Cuenta', 'Valor'], [tot(['INGRESOS'])].concat(fil(C.I), [tot(['Total ingresos', fm(C.tI)]), tot(['COSTOS'])], fil(C.C), [tot(['Total costos', fm(C.tC)]), tot(['GASTOS'])], fil(C.G),
        [tot(['Total gastos', fm(C.tG)]), tot(['UTILIDAD / (PÉRDIDA) DEL EJERCICIO', fm(C.utilidad)])]), [1]) +
      '<p class="text-[11px] text-slate-500">Resumen tomado de los asientos del ERP; la homologación cuenta→casillero depende del plan de cuentas.</p>';
  }
  /* ---------- Formulario 102 · parámetros fiscales (parametrizables: validar con la resolución SRI vigente de cada ejercicio) ---------- */
  /* Cada fila: [límite superior del tramo, tarifa marginal del tramo]. El impuesto se acumula tramo a tramo (tabla LORTI art. 36). */
  /* Tablas, canasta y rebaja: fuente única parametros_sri.json (la carga formularios-oficiales-sri.js). */
  function PRM() { return (window.JV_FORMULARIOS_SRI && window.JV_FORMULARIOS_SRI.parametros) || { tablas: {}, cfb: {}, rebaja: 0.18 }; }
  var CFB_MULT = [7, 9, 11, 14, 17, 20];                                 /* tope total de gastos personales en CFB según N° de cargas (0..5+) */
  var RIMPE_TRAMOS = [[20000, 0], [30000, 0.01], [50000, 0.0125], [70000, 0.015], [100000, 0.0175], [200000, 0.0185], [300000, 0.02]];
  var RUBROS_GP = [
    ['773', 'Educación', /educ|escolar|colegio|universid|matricula|pension|curso|libro|cultura/],
    ['774', 'Salud', /salud|medic|farmac|hospital|clinic|dental|odonto|prepagada/],
    ['775', 'Alimentación', /aliment|supermerc|comida|restaur|viveres/],
    ['776', 'Vivienda', /vivienda|arriendo|alquiler|hipotec|predial|inmueble/],
    ['777', 'Vestimenta', /vest|ropa|calzado|prenda/],
    ['796', 'Turismo', /turis|hotel|hospedaje|viaje|aerolinea|pasaje/]
  ];
  var R_ACT = [['611', '631', 'EMP', 'Actividad empresarial'], ['612', '632', 'PRO', 'Libre ejercicio profesional'], ['614', '634', 'ARR', 'Arriendo de inmuebles']];
  var TB = {
    A: 'Bloque A · Rentas gravadas no registradas en contabilidad (No obligados)',
    B: 'Bloque B · Rentas exentas y gastos personales (cruce con Anexo AGP)',
    C: 'Bloque C · Resumen impositivo y liquidación (Cas. 832–999)',
    D: 'Bloque D · Resumen financiero informativo (Cas. 1005–1099)',
    E: 'Bloque E · Obligados a llevar contabilidad (Estado de Situación, Resultados y Conciliación)'
  };
  /* Agrupación de cuentas del ERP a casilleros: la última regla (re = null) recibe lo no clasificado. */
  var RA = [['311', 'Efectivo y equivalentes (caja y bancos)', /caja|banco/], ['321', 'Cuentas y documentos por cobrar', /cobrar|cliente/], ['331', 'Inventarios', /inventario|mercader|materia prima|suministro/],
    ['341', 'Créditos tributarios (IVA, retenciones, anticipos, ISD)', /credito tributario|iva compra|iva en compra|anticipo|retencion/],
    ['411', 'Propiedad, planta y equipo', /equipo|vehiculo|mueble|edificio|terreno|maquinaria|depreciacion|computacion/], ['451', 'Otros activos', null]];
  var RP = [['541', 'Obligaciones laborales (IESS, beneficios sociales)', /iess|sueldo|nomina|beneficio|decimo|salario|vacacion|participacion/],
    ['511', 'Cuentas y documentos por pagar (proveedores)', /proveedor|cuentas por pagar|documentos por pagar|acreedor/],
    ['531', 'Obligaciones tributarias (IVA, retenciones, renta, SRI)', /\biva\b|retencion|impuesto|renta|\bsri\b|tribut/],
    ['521', 'Obligaciones con instituciones financieras', /prestamo|credito bancario|sobregiro|tarjeta|financier/], ['551', 'Otros pasivos', null]];
  var RI = [['6011', 'Ventas y prestación de servicios', /venta|servicio|honorario/], ['6031', 'Rendimientos financieros e intereses', /interes|rendimiento|financier/], ['6051', 'Otros ingresos', null]];
  var RG = [['7110', 'Gastos de personal', /sueldo|salario|nomina|iess|beneficio|decimo|personal/],
    ['7310', 'Gastos financieros, multas e intereses', /interes|financ|comision|mora|multa|\bisd\b|bancari/], ['7210', 'Gastos de operación, administración y ventas', null]];

  function agrup(lista, reglas) {
    var out = reglas.map(function (r) { return { c: r[0], t: r[1], re: r[2], v: 0 }; });
    lista.forEach(function (z) {
      var n = norm(z[0]), dst = null, i;
      for (i = 0; i < out.length; i++) { if (out[i].re && out[i].re.test(n)) { dst = out[i]; break; } }
      if (!dst) dst = out[out.length - 1];
      dst.v = sum(dst.v, z[1]);
    });
    out.sort(function (a, b) { return a.c < b.c ? -1 : 1; });
    return out;
  }
  function tablaIR(y) {
    var T = PRM().tablas, best = 0;
    if (T[y]) return T[y];
    Object.keys(T).forEach(function (k) { if (+k <= y && +k > best) best = +k; });
    return T[best] || [[0, 0, 0], [Infinity, 0, 0]];
  }
  function irLORTI(base, y) {
    var T = tablaIR(y), ant = 0, imp = 0, i;
    /* con impuesto a la fracción básica: cálculo oficial por tramo */
    if (T[0].length > 2) {
      for (i = 0; i < T.length - 1 && base > T[i][0]; i++) ant = T[i][0];
      return r2(T[i][2] + Math.max(0, base - ant) * T[i][1]);
    }
    for (i = 0; i < T.length; i++) { if (base <= ant) break; imp += (Math.min(base, T[i][0]) - ant) * T[i][1]; ant = T[i][0]; }
    return r2(imp);
  }
  function rimpeImp(ing) {
    var i; if (ing <= 20000) return 0;
    for (i = 1; i < RIMPE_TRAMOS.length; i++) { if (ing <= RIMPE_TRAMOS[i][0]) return r2(ing * RIMPE_TRAMOS[i][1]); }
    return r2(ing * 0.02);
  }
  function esCF(x) { var v = x.clasifV2 || {}; return v.perfil === 'CONSUMIDOR_FINAL' || digitos(x.idReceptor || v.receptorId) === '9999999999999'; }
  /* Gastos personales del ERP (misma fuente que el AGP) repartidos por rubro del F102. */
  function gpRubros(d, a) {
    var m = {}, otros = 0;
    d.compras.forEach(function (x) {
      if (x.estado === 'ANULADA' || !enP(x.fecha, a)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(x) : (x.clasificacion || ''); if ((cl !== 'PERSONAL' && !x.gastoPersonal) || esCF(x)) return;
      var k = norm(x.catPersonal || x.catPersonalV2 || x.tipoGasto || x.rubro || x.categoria || 'otros'), v = x.total != null ? x.total : sum(x.base, x.base0, x.iva), hit = null;
      RUBROS_GP.forEach(function (r) { if (!hit && r[2].test(k)) hit = r[0]; });
      if (hit) m[hit] = sum(m[hit] || 0, v); else otros = sum(otros, v);
    });
    return { m: m, otros: otros };
  }

  /* Cálculo único del F102: alimenta la vista por bloques y la exportación a PDF. */
  function calc102(c, d, s, L, a) {
    var cfg = s.f102[a] = s.f102[a] || {}, ay = +a, rim = esRimpe(c, s), oblig = !!s.oblig, act = cfg.act || 'EMP';
    var g = function (k) { return r2(cfg[k] || 0); }, H = function (t) { return { h: t }; };
    var n = netos(d, a), R = totRet(s, L, a), ents = entradasISD(c, s, L), c851 = cas851(s, ents, ay), C = oblig ? contab(d, a) : null;
    var ingERP = sum(n.V.base, n.V.base0), gasERP = sum(n.C.base, n.C.base0, R.isdGasto), ing = {}, gas = {}, auto = {};

    /* Bloque A */
    R_ACT.forEach(function (r) {
      var sel = !oblig && r[2] === act; auto[r[2]] = sel;
      ing[r[2]] = sel ? ingERP : g('i' + r[0]); gas[r[2]] = sel ? gasERP : g('g' + r[1]);
    });
    var c618 = g('c618'), c659 = sum(ing.EMP, ing.PRO, ing.ARR, c618), c669 = sum(gas.EMP, gas.PRO, gas.ARR), netoA = sum(c659, -c669);

    /* Bloque B */
    var c684 = g('c684'), c685 = g('c685'), c689 = sum(c684, c685);
    var cargas = Math.max(0, parseInt(cfg.c767, 10) || 0), cat = cfg.c768 === 'SI', c771 = Math.max(0, parseInt(cfg.c771, 10) || 0);
    var gp = gpRubros(d, a), fb = tablaIR(ay)[0][0], cfb = cfg.cfb > 0 ? r2(cfg.cfb) : (window.JV_AVISO_CFB && window.JV_AVISO_CFB(ay), PRM().cfb[ay] || PRM().cfb[2026] || 0), fc = cat ? 2 : 1;
    var capR = { '773': 0.325 * fb, '774': 1.3 * fb * fc, '775': 0.325 * fb, '776': 0.325 * fb, '777': 0.325 * fb, '796': 0.325 * fb }, rub = {}, ded = 0, tGP = 0;
    RUBROS_GP.forEach(function (r) { var v = sum(gp.m[r[0]] || 0, g('x' + r[0])); rub[r[0]] = v; tGP = sum(tGP, v); ded = sum(ded, Math.min(v, capR[r[0]])); });
    var capTot = r2(CFB_MULT[Math.min(cargas, 5)] * cfb * fc), ingGrav = oblig ? sum(C.tI, c659) : c659, lim50 = r2(ingGrav * 0.5);
    var dedTot = r2(Math.max(0, Math.min(ded, capTot, lim50))), c828 = rim ? 0 : r2(dedTot * PRM().rebaja);

    /* Bloque E · conciliación (solo obligados) */
    var conc = null, baseConc = 0;
    if (oblig) {
      var noDed = C.G.reduce(function (t, z) { return /no deducible/i.test(z[0]) ? sum(t, z[1]) : t; }, 0);
      var c703 = r2(C.utilidad), c704 = g('c704'), c706 = g('c706'), c708 = g('c708'), c720 = sum(c703, -c704, -c689, -c706, noDed, c708);
      conc = { c703: c703, c704: c704, c705: c689, c706: c706, c707: noDed, c708: c708, c720: c720, c725: c720 < 0 ? r2(-c720) : 0, c730: Math.max(0, c720) };
      baseConc = conc.c730;
    }

    /* Bloque C */
    var base832 = Math.max(0, sum(netoA, baseConc)), man = g('impCausado');
    var c839 = rim ? 0 : (man > 0 ? man : irLORTI(base832, ay)), c827 = rim ? (man > 0 ? man : rimpeImp(c659)) : 0;
    var c842 = rim ? 0 : Math.max(0, sum(c839, -c828)), impNeto = rim ? c827 : c842;
    var c846 = g('c846'), c850 = g('c850'), credTot = sum(R.renta, c846, c850, c851);
    var c855 = Math.max(0, sum(impNeto, -credTot)), c856 = Math.max(0, sum(credTot, -impNeto));
    var c890 = g('c890'), c902 = Math.max(0, sum(c855, -c890)), c903 = g('c903'), c904 = g('c904'), c999 = sum(c902, c903, c904);

    /* Bloque D */
    var v1005 = n.V.base, v1010 = n.V.base0, tIng, cost = 0, gOp, gFin;
    if (oblig) { var gg = agrup(C.G, RG).filter(function (z) { return z.c === '7310'; })[0]; gFin = gg ? gg.v : 0; tIng = C.tI; cost = C.tC; gOp = sum(C.tG, -gFin); }
    else { tIng = sum(c659, c689); gFin = R.isdGasto; gOp = sum(c669, -gFin); }
    var v1015 = Math.max(0, sum(tIng, -v1005, -v1010)), totIng = sum(v1005, v1010, v1015), c1025 = sum(totIng, -cost), c1040 = sum(c1025, -gOp), c1075 = sum(c1040, -gFin), c1099 = sum(c1075, -impNeto);

    /* ---- filas por bloque ---- */
    var S = {};
    S.A = [H('Rentas gravadas no registradas en contabilidad' + (oblig ? ' · con contabilidad activa los valores del ERP se reportan en el Bloque E (aquí solo ingrese rentas ajenas a la contabilidad)' : ''))];
    R_ACT.forEach(function (r) {
      var au = auto[r[2]];
      S.A.push({ c: r[0], t: r[3] + ' · ingresos' + (au ? ' (automático: ventas netas del ERP)' : ''), v: ing[r[2]], e: au ? null : 'i' + r[0] });
      S.A.push({ c: r[1], t: r[3] + ' · costos y gastos deducibles' + (au ? ' (automático: compras de negocio + ISD gasto si no es CPT)' : ''), v: gas[r[2]], e: au ? null : 'g' + r[1] });
    });
    S.A.push({ c: '618', t: 'Rendimientos financieros gravados', v: c618, e: 'c618' });
    S.A.push({ c: '659', t: 'Subtotal ingresos gravados', v: c659, tot: 1 });
    S.A.push({ c: '669', t: 'Subtotal costos y gastos deducibles', v: c669, tot: 1 });
    S.A.push({ c: '', t: 'Utilidad / (pérdida) de rentas no registradas en contabilidad (659 − 669)', v: netoA, tot: 1 });

    S.B = [H('Rentas exentas'),
      { c: '684', t: 'Rendimientos financieros exentos (intereses bancarios)', v: c684, e: 'c684' },
      { c: '685', t: 'Décimos tercero y cuarto sueldo / Fondos de reserva', v: c685, e: 'c685' },
      { c: '689', t: 'Total rentas exentas', v: c689, tot: 1 },
      H('Cargas familiares y enfermedades catastróficas'),
      { c: '767', t: 'Número de cargas familiares', v: cargas, int: true, e: 'c767' },
      { c: '768', t: 'Enfermedad catastrófica, rara o huérfana (contribuyente o cargas)', v: cat ? 'SI' : 'NO', sel: [['NO', 'No'], ['SI', 'Sí']], e: 'c768' },
      { c: '771', t: 'Número de personas con enfermedad catastrófica', v: c771, int: true, e: 'c771' },
      H('Gastos personales · cruce automático con el Anexo AGP del ERP')];
    RUBROS_GP.forEach(function (r) { S.B.push({ c: r[0], t: r[1] + ' (AGP del ERP + ajuste)', v: rub[r[0]], aj: 'x' + r[0], ajv: g('x' + r[0]) }); });
    S.B.push({ c: '797', t: 'Total gastos personales', v: tGP, tot: 1 });
    S.B.push({ c: '', t: 'Gastos personales sin rubro reconocido (no incluidos: clasifíquelos en el AGP)', v: gp.otros });
    S.B.push({ c: '', t: 'Canasta Familiar Básica aplicada (referencial · editable)', v: cfb, e: 'cfb' });
    S.B.push({ c: '', t: 'Límite total deducible (' + cargas + ' carga(s) × CFB; máximo 50% de ingresos gravados)', v: Math.min(capTot, lim50) });
    S.B.push({ c: '', t: 'Gastos personales deducibles tras límites por rubro y total', v: dedTot });
    S.B.push({ c: '828', t: 'Rebaja por gastos personales (' + Math.round(PRM().rebaja * 100) + '% del deducible' + (rim ? ' · no aplica en RIMPE' : '') + ')', v: c828, tot: 1 });

    S.C = [H('Base imponible e impuesto causado'),
      { c: '832', t: 'Base imponible gravada' + (oblig ? ' (Bloque A neto + base de conciliación tributaria)' : ' (659 − 669)'), v: base832, tot: 1 },
      { c: '839', t: 'Impuesto causado · Régimen General (tabla LORTI ' + a + ')' + (rim ? ' · no aplica (RIMPE)' : ''), v: c839 },
      { c: '827', t: 'Impuesto RIMPE Emprendedor' + (rim ? '' : ' · no aplica (Régimen General)'), v: c827 },
      { c: '', t: 'Impuesto causado manual (opcional; 0 = cálculo automático)', v: man, e: 'impCausado' },
      { c: '828', t: '(-) Rebaja por gastos personales', v: c828 },
      { c: '842', t: 'Impuesto causado mayor a rebaja', v: c842, tot: 1 },
      H('Créditos tributarios (cruce automático)'),
      { c: rim ? '865' : '845', t: '(-) Retenciones en la fuente de renta recibidas (automático desde XML codDoc 07)', v: R.renta },
      { c: '846', t: '(-) Retenciones en relación de dependencia', v: c846, e: 'c846' },
      { c: '850', t: '(-) Crédito tributario de años anteriores', v: c850, e: 'c850' },
      { c: '851', t: '(-) Crédito tributario por ISD en importaciones (listado CPT · desde control ISD-CPT)', v: c851 },
      { c: '', t: 'Total créditos tributarios', v: credTot, tot: 1 },
      H('Resultado de la liquidación'),
      { c: rim ? '868' : '855', t: 'Total impuesto a pagar', v: c855, tot: 1 },
      { c: rim ? '869' : '856', t: 'Saldo a favor del contribuyente', v: c856, tot: 1 },
      H('Valores a pagar'),
      { c: '890', t: '(-) Pago previo', v: c890, e: 'c890' },
      { c: '902', t: 'Total impuesto a pagar', v: c902 },
      { c: '903', t: 'Interés por mora', v: c903, e: 'c903' },
      { c: '904', t: 'Multa', v: c904, e: 'c904' },
      { c: '999', t: 'TOTAL PAGADO', v: c999, tot: 1 }];

    S.D = [{ c: '1005', t: 'Ingresos operacionales · ventas con IVA (ERP)', v: v1005 }, { c: '1010', t: 'Ingresos operacionales · ventas tarifa 0% (ERP)', v: v1010 },
      { c: '1015', t: 'Otros ingresos (rentas gravadas y exentas no provenientes de ventas del ERP)', v: v1015 }, { c: '', t: 'Total ingresos', v: totIng, tot: 1 },
      { c: '1020', t: 'Costo de ventas' + (oblig ? '' : ' (el ERP no separa costo de gasto: compras de negocio se presentan en gastos)'), v: cost },
      { c: '1025', t: 'Utilidad bruta', v: c1025, tot: 1 }, { c: '1030', t: 'Gastos operacionales (administración y ventas)', v: gOp },
      { c: '1035', t: 'Gastos financieros y otros (incl. ISD gasto)', v: gFin }, { c: '1040', t: 'Utilidad operacional', v: c1040, tot: 1 },
      { c: '1075', t: 'Utilidad antes de impuesto a la renta', v: c1075, tot: 1 }, { c: '839', t: '(-) Impuesto causado (839 · ' + (rim ? 'RIMPE 827' : 'neto de rebaja 828') + ')', v: impNeto },
      { c: '1099', t: 'UTILIDAD NETA', v: c1099, tot: 1 }];

    S.E = null;
    if (oblig) {
      var AA = agrup(C.A, RA), PP = agrup(C.P, RP), II = agrup(C.I, RI), GG = agrup(C.G, RG), pc = 0, pr = 0;
      C.T.forEach(function (z) { if (/capital|aporte|socio|accion/.test(norm(z[0]))) pc = sum(pc, z[1]); else pr = sum(pr, z[1]); });
      var c698 = sum(C.tT, C.resAcum), c699 = sum(C.tP, c698), dif = sum(C.tA, -c699), mp = function (x) { return { c: x.c, t: x.t, v: x.v }; };
      var e1 = [H('ACTIVO')].concat(AA.map(mp), [{ c: '499', t: 'Total activo', v: C.tA, tot: 1 }, H('PASIVO')], PP.map(mp), [{ c: '599', t: 'Total pasivo', v: C.tP, tot: 1 }, H('PATRIMONIO'),
        { c: '', t: 'Capital y aportes', v: pc }, { c: '', t: 'Reservas y otras cuentas patrimoniales', v: pr }, { c: '', t: 'Resultados acumulados de ejercicios anteriores', v: sum(C.resAcum, -C.utilidad) },
        { c: '', t: 'Resultado del ejercicio', v: C.utilidad }, { c: '698', t: 'Total patrimonio', v: c698, tot: 1 }, { c: '699', t: 'Total pasivo + patrimonio', v: c699, tot: 1 }]);
      var e2 = [H('INGRESOS')].concat(II.map(mp), [{ c: '6999', t: 'Total ingresos', v: C.tI, tot: 1 }, H('COSTOS Y GASTOS'), { c: '7010', t: 'Costo de ventas y producción', v: C.tC }], GG.map(mp),
        [{ c: '7999', t: 'Total costos y gastos', v: sum(C.tC, C.tG), tot: 1 }, { c: '701', t: 'Utilidad del ejercicio', v: Math.max(0, C.utilidad), tot: 1 }, { c: '702', t: 'Pérdida del ejercicio', v: Math.max(0, -C.utilidad), tot: 1 }]);
      var e3 = [{ c: '703', t: 'Utilidad / (pérdida) contable del ejercicio (Estado de Resultados del ERP)', v: conc.c703 },
        { c: '704', t: '(-) 15% participación de trabajadores', v: conc.c704, e: 'c704' }, { c: '705', t: '(-) Rentas exentas (Cas. 689)', v: conc.c705 },
        { c: '706', t: '(-) Otras deducciones / amortización de pérdidas', v: conc.c706, e: 'c706' }, { c: '707', t: '(+) Gastos no deducibles registrados (multas e intereses SRI · automático)', v: conc.c707 },
        { c: '708', t: '(+) Otros gastos no deducibles', v: conc.c708, e: 'c708' }, { c: '720', t: 'Base imponible conciliada', v: conc.c720, tot: 1 },
        { c: '725', t: 'Pérdida sujeta a amortización', v: conc.c725 }, { c: '730', t: 'Base imponible aplicada al Cas. 832', v: conc.c730, tot: 1 }];
      S.E = [{ t: 'Estado de Situación Financiera (Cas. 311–699) · al 31/12/' + a, rows: e1 }, { t: 'Estado de Resultados (Cas. 6011–7999) · año ' + a, rows: e2 }, { t: 'Conciliación tributaria (Cas. 703–730)', rows: e3 }];
      S.dif = dif;
    }
    return { cfg: cfg, rim: rim, oblig: oblig, act: act, S: S, ingERP: ingERP, rev: n.rev, c851: c851, c856: c856, c999: c999, cfb: cfb, ay: ay };
  }

  function celda(r, a) {
    if (r.sel) return { h: '<select class="inp text-xs" data-act="txt" data-grp="f102" data-ctx="' + esc(a) + '" data-k="' + r.e + '">' + opts(r.sel, r.v) + '</select>' };
    if (r.int) return { h: '<input type="number" step="1" min="0" class="inp" style="width:130px;text-align:right" data-act="int" data-grp="f102" data-ctx="' + esc(a) + '" data-k="' + r.e + '" value="' + (+r.v || 0) + '">' };
    if (r.aj) return { h: fm(r.v) + ' <span class="text-[10px]">· ajuste manual</span> ' + numIn('f102', a, r.aj, r.ajv) };
    if (r.e) return { h: numIn('f102', a, r.e, r.v) };
    return fm(r.v);
  }
  function filasTabla(rows, a) {
    var f = rows.map(function (r) {
      var z; if (r.h) { z = ['', { h: '<i>' + esc(r.h) + '</i>' }, '']; z.cls = 1; return z; }
      z = [r.c || '—', r.t, celda(r, a)]; if (r.tot) z.cls = 1; return z;
    });
    return tabla(['Cas.', 'Concepto', 'Valor'], f, [2]);
  }
  function bloque(id, titulo, cuerpo) {
    return '<details data-bl="' + id + '" style="border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;margin:8px 0"' + (st.open[id] ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700;font-size:13px">' + esc(titulo) + '</summary>' + cuerpo + '</details>';
  }
  function valTxt(r) {
    if (r.sel) { var o = r.sel.filter(function (z) { return z[0] === r.v; })[0]; return o ? o[1] : String(r.v); }
    return r.int ? String(r.v) : fm(r.v);
  }
  function seccionesF102(K) {
    var out = [{ t: TB.A, rows: K.S.A }, { t: TB.B, rows: K.S.B }, { t: TB.C, rows: K.S.C }, { t: TB.D, rows: K.S.D }];
    if (K.S.E) K.S.E.forEach(function (z, i) { out.push({ t: (i === 0 ? TB.E + ' · ' : '') + z.t, rows: z.rows }); });
    return out;
  }
  function vF102(c, d, s, L) {
    var a = Y(), K = calc102(c, d, s, L, a), cfg = K.cfg, rim = K.rim, oblig = K.oblig;
    var aviso = (K.ingERP > 300000 && !oblig) ? box('⚠️ Ingresos del año superiores a $300.000: active "Obligado a llevar contabilidad".', '#fef3c7') : '';
    var aviso2 = !PRM().tablas[K.ay] ? box('⚠️ No hay parámetros cargados para ' + a + ' (parametros_sri.json). No use este cálculo.', '#fef3c7') : '';
    var aviso3 = K.rev ? box('⚠️ ' + K.rev + ' compra(s) en REVISAR no incluidas en el cruce.', '#fef3c7') : '';
    var ctl = '<div class="flex flex-wrap gap-3 items-center mb-2"><label class="text-xs">Régimen: <select class="inp text-xs" data-act="reg" data-ctx="' + a + '">' + opts([['AUTO', 'Automático (' + (rim ? 'RIMPE Emprendedor' : 'General') + ')'], ['GENERAL', 'General'], ['RIMPE', 'RIMPE Emprendedor']], cfg.reg || 'AUTO') + '</select></label>' +
      '<label class="text-xs">Ventas del ERP como: <select class="inp text-xs" data-act="txt" data-grp="f102" data-ctx="' + a + '" data-k="act"' + (oblig ? ' disabled' : '') + '>' + opts([['EMP', 'Actividad empresarial (611/631)'], ['PRO', 'Libre ejercicio profesional (612/632)'], ['ARR', 'Arriendo de inmuebles (614/634)']], K.act) + '</select></label>' +
      '<label class="text-xs font-bold"><input type="checkbox" data-act="oblig"' + (oblig ? ' checked' : '') + '> Obligado a llevar contabilidad (&gt; $300.000)</label>' +
      '<button class="btn btn-o text-xs" data-act="f102-pdf">Exportar F102 (PDF)</button></div>';
    var bB = filasTabla(K.S.B, a) + '<p class="text-[11px] text-slate-500">Límites por rubro y tope por cargas en múltiplos de la Canasta Familiar Básica: criterio parametrizable, valide contra la normativa vigente.</p>';
    var bC = filasTabla(K.S.C, a) + (K.c851 && K.c856 > 0 ? box('Saldo a favor por ISD disponible para devolución o compensación: <b>$' + fm(Math.min(K.c851, K.c856)) + '</b> (ver pestaña ISD-CPT).') : '');
    var bE = '';
    if (oblig) {
      bE = K.S.E.map(function (z) { return h3(z.t) + filasTabla(z.rows, a); }).join('') +
        (K.S.dif ? box('⚠️ El balance no cuadra por $' + fm(K.S.dif) + ': revise las cuentas sin clasificar en el plan de cuentas.', '#fef3c7') : '') +
        '<p class="text-[11px] text-slate-500">Casilleros agrupados desde el Balance General y Estado de Resultados del ERP; la homologación cuenta→casillero depende del plan de cuentas.</p>' +
        '<button class="btn btn-o text-xs" data-act="f102-pdf">Exportar PDF formato SRI</button>' +
        '<details style="margin-top:8px"><summary class="text-xs" style="cursor:pointer">Detalle por cuenta</summary>' + seccionEstados(d) + '</details>';
    }
    return h3('Formulario 102 · Renta Personas Naturales · ejercicio fiscal ' + a) + ctl + aviso + aviso2 + aviso3 +
      bloque('A', TB.A, filasTabla(K.S.A, a)) + bloque('B', TB.B, bB) + bloque('C', TB.C, bC) + bloque('D', TB.D, filasTabla(K.S.D, a)) +
      (oblig ? bloque('E', TB.E, bE) : box('Marque "Obligado a llevar contabilidad" para desplegar el Bloque E (Estado de Situación Financiera, Estado de Resultados y Conciliación Tributaria).')) +
      panelRet(c, s, L, a);
  }
  function pdfF102(c, s, L) {
    var a = Y(), d = datos(c), K = calc102(c, d, s, L, a), secs = seccionesF102(K);
    var tit = 'FORMULARIO 102 · DECLARACIÓN DEL IMPUESTO A LA RENTA PERSONAS NATURALES Y SUCESIONES INDIVISAS';
    var cab = [['Contribuyente', c.nombre || ''], ['RUC', idCli(c)], ['Ejercicio fiscal', a], ['Régimen', K.rim ? 'RIMPE Emprendedor' : 'General'], ['Obligado a llevar contabilidad', K.oblig ? 'SÍ' : 'NO']];
    var pie = 'Documento interno generado por JAVTEFA ERP. Valide los casilleros contra el formulario SRI vigente antes de declarar.';
    try {
      if (window.jspdf && window.jspdf.jsPDF) {
        var doc = new window.jspdf.jsPDF(), y = 16, nueva = function (h) { if (y + h > 282) { doc.addPage(); y = 16; } };
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(doc.splitTextToSize(tit, 182), 14, y); y += 11;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); cab.forEach(function (r) { doc.text(r[0] + ': ' + r[1], 14, y); y += 5; }); y += 3;
        secs.forEach(function (sc) {
          nueva(14); doc.setFillColor(226, 232, 240); doc.rect(14, y - 4, 182, 6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
          var tl = doc.splitTextToSize(sc.t, 178); doc.text(tl, 16, y); y += 6 * tl.length + 1;
          sc.rows.forEach(function (r) {
            if (r.h) { nueva(8); doc.setFont('helvetica', 'italic'); doc.setFontSize(8); var hl = doc.splitTextToSize(r.h, 175); doc.text(hl, 28, y); y += 4 * hl.length + 1; return; }
            var ls = doc.splitTextToSize(r.t, 120); nueva(4 * ls.length + 2); doc.setFont('helvetica', r.tot ? 'bold' : 'normal'); doc.setFontSize(8);
            doc.text(String(r.c || ''), 16, y); doc.text(ls, 30, y); doc.text(valTxt(r), 194, y, { align: 'right' }); y += 4 * ls.length + 1.5;
          });
          y += 3;
        });
        nueva(10); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(doc.splitTextToSize(pie, 180), 14, y);
        doc.save('F102-' + idCli(c) + '-' + a + '.pdf'); return;
      }
    } catch (e) { console.warn(e); }
    var w = window.open('', '_blank'); if (!w) return say('Permita ventanas emergentes para generar el PDF', true);
    w.document.write('<html><head><meta charset="utf-8"><title>F102 ' + esc(a) + '</title><style>body{font-family:Arial,sans-serif;padding:24px;font-size:12px}h2{font-size:15px}h3{background:#e2e8f0;padding:4px 8px;font-size:12px;margin:14px 0 4px}table{width:100%;border-collapse:collapse}td{padding:3px 8px;border-bottom:1px solid #ddd}.t td{font-weight:700}</style></head><body><h2>' + esc(tit) + '</h2><p>' +
      cab.map(function (r) { return '<b>' + esc(r[0]) + ':</b> ' + esc(r[1]); }).join('<br>') + '</p>' +
      secs.map(function (sc) {
        return '<h3>' + esc(sc.t) + '</h3><table>' + sc.rows.map(function (r) {
          return r.h ? '<tr><td colspan="3"><i>' + esc(r.h) + '</i></td></tr>' : '<tr' + (r.tot ? ' class="t"' : '') + '><td style="width:50px">' + esc(r.c || '') + '</td><td>' + esc(r.t) + '</td><td style="text-align:right">' + esc(valTxt(r)) + '</td></tr>';
        }).join('') + '</table>';
      }).join('') + '<p style="font-size:11px;color:#555">' + esc(pie) + ' Use Imprimir → Guardar como PDF.</p></body></html>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
  }
  function vF101(c, d, s, L) {
    var a = Y(), cfg = s.f101[a] = s.f101[a] || {}, C = contab(d, a), R = totRet(s, L, a), ents = entradasISD(c, s, L), c851 = cas851(s, ents, +a);
    var tar = cfg.tarifa != null ? +cfg.tarifa : 25, part = r2(Math.max(0, C.utilidad) * 0.15), base = Math.max(0, sum(C.utilidad, -part)), imp = r2(base * tar / 100);
    var saldo = sum(imp, -R.renta, -c851);
    return h3('Formulario 101 · Renta Sociedades · ejercicio ' + a) +
      tabla(['Conciliación tributaria (referencial)', 'Valor'], [['Utilidad contable (Estado de Resultados)', fm(C.utilidad)], ['(-) 15% participación trabajadores', fm(part)], tot(['Base imponible', fm(base)]),
        ['Tarifa de impuesto a la renta (%)', { h: numIn('f101', a, 'tarifa', tar) }], ['Impuesto causado', fm(imp)], ['(-) Retenciones de renta recibidas', fm(R.renta)], ['(-) Crédito tributario ISD (Cas. 851)', fm(c851)],
        tot([saldo > 0 ? 'IMPUESTO A PAGAR' : 'SALDO A FAVOR', fm(Math.abs(saldo))])], [1]) + seccionEstados(d) + panelRet(c, s, L, a);
  }
  function vF106(c, d, s) {
    var cods = [['1011', '1011 · Impuesto a la Renta'], ['1031', '1031 · Retenciones en la fuente IR'], ['2011', '2011 · IVA mensual (percepción)'], ['2021', '2021 · IVA semestral (hasta 1er sem. 2026: retenciones de IVA)'], ['2042', '2042 · Retenciones de IVA mensual'], ['2043', '2043 · Retenciones de IVA semestral'], ['9999', 'Otro código']];
    var tipos = [['ATRASADO', 'Impuesto atrasado'], ['CUOTA', 'Cuota / facilidad de pago'], ['ANTICIPO', 'Anticipo'], ['MULTA', 'Multa'], ['INTERES', 'Interés por mora']];
    var lista = s.f106.slice().reverse().map(function (p) {
      return [p.fecha, p.nro, p.codigo + ' · ' + p.tipo, p.per, fm(p.principal), fm(p.interes), fm(p.multa), fm(p.total), p.estado === 'ANULADO' ? 'ANULADO' : 'Asiento #' + p.asientoId,
        { h: '<button class="btn btn-o text-xs" data-act="f106-pdf" data-id="' + esc(p.id) + '">PDF</button>' + (p.estado === 'ANULADO' ? '' : ' <button class="btn btn-o text-xs" data-act="f106-del" data-id="' + esc(p.id) + '">Anular</button>') }];
    });
    return h3('F106 · Formulario Múltiple de Pagos') +
      '<div class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px">' +
      '<label class="text-xs">Fecha de pago<input type="date" class="inp" data-fp="fecha" value="' + new Date().toISOString().slice(0, 10) + '"></label>' +
      '<label class="text-xs">N° comprobante / adhesivo SRI<input class="inp" data-fp="nro" placeholder="Obligatorio, único"></label>' +
      '<label class="text-xs">Código de impuesto<select class="inp" data-fp="codigo">' + opts(cods, '2011') + '</select></label>' +
      '<label class="text-xs">Descripción (si es otro código)<input class="inp" data-fp="desc"></label>' +
      '<label class="text-xs">Período fiscal<input type="month" class="inp" data-fp="per" value="' + st.per + '"></label>' +
      '<label class="text-xs">Tipo de pago<select class="inp" data-fp="tipo">' + opts(tipos, 'ATRASADO') + '</select></label>' +
      '<label class="text-xs">Valor del impuesto / cuota / anticipo<input type="number" step="0.01" min="0" class="inp" data-fp="principal" value="0.00"></label>' +
      '<label class="text-xs">Intereses por mora · Cas. 903<input type="number" step="0.01" min="0" class="inp" data-fp="interes" value="0.00"></label>' +
      '<label class="text-xs">Multas · Cas. 904<input type="number" step="0.01" min="0" class="inp" data-fp="multa" value="0.00"></label>' +
      '<label class="text-xs">Forma de pago<select class="inp" data-fp="forma">' + opts([['Bancos', 'Bancos / transferencia'], ['Caja', 'Efectivo / Caja']], 'Bancos') + '</select></label>' +
      '<div class="text-sm font-bold" style="align-self:end">Total a pagar: $<span id="fpTotal">0.00</span></div>' +
      '<button class="btn" data-act="f106-add" style="align-self:end">Liquidar y generar asiento</button></div>' +
      tabla(['Fecha', 'N° comprobante', 'Código · tipo', 'Período', 'Impuesto', 'Int. 903', 'Multa 904', 'Total', 'Estado', ''], lista, [4, 5, 6, 7]);
  }
  function vISD(c, d, s, L) {
    var a = +Y(), ents = entradasISD(c, s, L), hoy = new Date().toISOString().slice(0, 10), tM = 0, tU = 0, tV = 0, tX = 0;
    var filas = ents.map(function (e) {
      var us = usadoTotal(s, e), sal = sum(e.monto, -us), vg = vigente(e);
      tM = sum(tM, e.monto); tU = sum(tU, us); if (vg) tV = sum(tV, sal); else tX = sum(tX, sal);
      var inY = anio(e.fecha) <= a && a <= anio(e.vence);
      return [e.fecha, e.auto ? 'XML retención' : 'Manual', e.origen, e.doc,
        { h: '<input class="inp text-xs" style="width:90px" placeholder="Subpartida CPT" data-act="meta" data-id="' + esc(e.id) + '" data-k="subpartida" value="' + esc(e.subpartida) + '">' }, fm(e.monto), e.vence,
        { h: inY ? numIn('uso', e.id, a, usoAnio(s, e, a)).replace('data-act="num"', 'data-act="uso"') : '—' }, fm(us), fm(sal), sal <= 0 ? 'Agotado' : (vg ? 'Vigente' : 'Vencido'),
        e.auto ? '' : { h: '<button class="btn btn-o text-xs" data-act="isd-del" data-id="' + esc(e.id) + '">Anular</button>' }];
    });
    return h3('ISD-CPT · Control del Crédito Tributario ISD (Importación de MP e Insumos) · ejercicio ' + a) +
      box('Vigencia legal: <b>5 años</b> desde el pago (SENAE) o la retención bancaria. Cas. 851 del F102 en ' + a + ': <b>$' + fm(cas851(s, ents, a)) + '</b>. Se incluyen automáticamente las retenciones ISD marcadas "Aplica Crédito Tributario ISD (CPT)".') +
      '<div class="panel" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px"><b class="text-xs" style="grid-column:1/-1">Registrar ISD pagado en aduana (SENAE) o retenido en giro al exterior (manual)</b>' +
      '<label class="text-xs">Fecha<input type="date" class="inp" data-fi="fecha" value="' + hoy + '"></label>' +
      '<label class="text-xs">Origen<select class="inp" data-fi="origen">' + opts([['SENAE (aduana)', 'SENAE · pago en aduana'], ['Banco (giro al exterior)', 'Banco · giro al exterior']], 'SENAE (aduana)') + '</select></label>' +
      '<label class="text-xs">N° liquidación / DAI / clave<input class="inp" data-fi="doc"></label>' +
      '<label class="text-xs">Subpartida CPT<input class="inp" data-fi="subpartida"></label>' +
      '<label class="text-xs">Descripción MP / insumo<input class="inp" data-fi="desc"></label>' +
      '<label class="text-xs">ISD pagado ($)<input type="number" step="0.01" min="0" class="inp" data-fi="monto" value="0.00"></label>' +
      '<button class="btn" data-act="isd-add" style="align-self:end">Agregar al control</button></div>' +
      tabla(['Fecha', 'Fuente', 'Origen', 'Documento', 'Subpartida', 'ISD acreditado', 'Vence (5 años)', 'Usado en Cas. 851 (' + a + ')', 'Usado total', 'Saldo', 'Estado', ''], filas.concat([tot(['TOTAL', '', '', '', '', fm(tM), '', '', fm(tU), fm(tV), 'Vencido: ' + fm(tX), ''])]), [5, 7, 8, 9]) +
      box('Saldo disponible para devolución o compensación (vigente): <b>$' + fm(tV) + '</b> · Perdido por vencimiento: $' + fm(tX), '#f0fdf4') + panelRet(c, s, L, String(a), 'Retenciones ISD y demás retenciones del ejercicio');
  }
  function vATS(c, d) {
    var cs = d.compras.filter(function (g) { return g.estado !== 'ANULADA' && enP(g.fecha, st.per); }), vs = d.ventas.filter(function (v) { return v.estado !== 'ANULADA' && enP(v.fecha, st.per); });
    var tc = cs.reduce(function (t, g) { return [sum(t[0], g.base, g.base0), sum(t[1], g.iva), sum(t[2], g.retRenta || 0), sum(t[3], g.retIva || 0)]; }, [0, 0, 0, 0]);
    var tv = vs.reduce(function (t, v) { return [sum(t[0], v.base, v.base0), sum(t[1], v.iva)]; }, [0, 0]);
    return h3('ATS · Anexo Transaccional Simplificado · ' + st.per) +
      tabla(['Sección', 'Registros', 'Base', 'IVA', 'Ret. renta', 'Ret. IVA'], [['Compras', cs.length, fm(tc[0]), fm(tc[1]), fm(tc[2]), fm(tc[3])], ['Ventas', vs.length, fm(tv[0]), fm(tv[1]), '', '']], [1, 2, 3, 4, 5]) +
      '<div class="flex gap-2 mt-2"><button class="btn btn-o text-xs" data-act="ats-c">Descargar CSV compras</button><button class="btn btn-o text-xs" data-act="ats-v">Descargar CSV ventas</button></div>';
  }
  function vAGP(c, d) {
    var a = Y(), g = {}, t = 0;
    d.compras.forEach(function (x) {
      if (x.estado === 'ANULADA' || !enP(x.fecha, a)) return;
      var cl = typeof clasifDe === 'function' ? clasifDe(x) : (x.clasificacion || ''); if ((cl !== 'PERSONAL' && !x.gastoPersonal) || esCF(x)) return;
      var k = x.catPersonal || x.catPersonalV2 || x.tipoGasto || x.rubro || 'Otros'; var v = x.total != null ? x.total : sum(x.base, x.base0, x.iva); g[k] = sum(g[k] || 0, v); t = sum(t, v);
    });
    return h3('Anexo de Gastos Personales (AGP) · ' + a) + tabla(['Rubro', 'Total gastado'], Object.keys(g).sort().map(function (k) { return [k, fm(g[k])]; }).concat([tot(['Total gastos personales', fm(t)])]), [1]);
  }

  /* ---------- render ---------- */
  function pintar() {
    if (!sec) return;
    var an = !!ANUAL_SEL[st.form];
    sec.querySelector('[data-w="per"]').style.display = an ? 'none' : '';
    sec.querySelector('[data-w="anio"]').style.display = an ? '' : 'none';
    sec.querySelector('[data-anio]').value = String(st.anio);
    var c = getCli(), body = sec.querySelector('[data-cuerpo]'); st.ultimo = c;
    if (!c) { body.innerHTML = box('Seleccione un cliente para ver los formularios.'); return; }
    var s = estado(c);
    if (!s) { body.innerHTML = box('⛔ El RUC del cliente falta o no coincide con los datos de formularios guardados: no se muestra información para proteger el aislamiento por RUC.', '#fee2e2'); return; }
    var d = datos(c), L = retRecibidas(c), h = '';
    catalogar(d);
    sec.querySelector('[data-form]').value = st.form;
    sec.querySelector('[data-per]').value = st.per;
    sec.querySelector('[data-info]').textContent = (ANUALES[st.form] ? 'Ejercicio fiscal ' + Y() : 'Período ' + st.per) + ' · ' + (c.nombre || '') + ' · RUC ' + idCli(c);
    try {
      h = { F104: vF104, F103: vF103, F102: vF102, F101: vF101, F106: vF106, ISD: vISD, ATS: vATS, AGP: vAGP }[st.form](c, d, s, L);
    } catch (e) { console.error(e); h = box('Error al generar el formulario: ' + esc(e.message), '#fee2e2'); }
    body.innerHTML = h + '<p class="text-[11px] text-slate-500 mt-3">Los casilleros indicados son referenciales; valide contra el formulario SRI vigente antes de declarar.</p>';
  }

  /* ---------- acciones ---------- */
  function leer(sel, root) { var o = {}; Array.prototype.forEach.call(root.querySelectorAll(sel), function (i) { o[i.getAttribute(sel.indexOf('fp') > 0 ? 'data-fp' : 'data-fi')] = i.value; }); return o; }
  function f106Total() {
    var g = function (k) { var i = sec.querySelector('[data-fp="' + k + '"]'); return i ? i.value : 0; };
    var t = sum(g('principal'), g('interes'), g('multa')), e = sec.querySelector('#fpTotal'); if (e) e.textContent = fm(t); return t;
  }
  function f106Add(c, s) {
    var d = datos(c), v = leer('[data-fp]', sec), cods = { '1011': 'Impuesto a la Renta por Pagar', '1031': 'Retención Renta por Pagar', '2011': 'IVA por Pagar', '2021': 'Retención IVA por Pagar', '9999': 'Impuestos por Pagar SRI' };
    var P = r2(v.principal), I = r2(v.interes), M = r2(v.multa), T = sum(P, I, M), nro = String(v.nro || '').trim();
    cods['2042'] = cods['2043'] = 'Retención IVA por Pagar'; if (String(v.per || '') >= '2026-07') cods['2021'] = 'IVA por Pagar';
    if (!v.fecha || !/^\d{4}-\d{2}$/.test(v.per || '')) return say('Indique fecha y período fiscal', true);
    if (!nro) return say('Ingrese el N° de comprobante / adhesivo SRI', true);
    if (P < 0 || I < 0 || M < 0 || T <= 0) return say('Los valores deben ser positivos y el total mayor a cero', true);
    if (s.f106.some(function (p) { return p.estado !== 'ANULADO' && (p.nro === nro || (p.codigo === v.codigo && p.per === v.per && p.tipo === v.tipo && p.fecha === v.fecha && cent(p.total) === cent(T))); })) return say('Pago duplicado: ya existe ese comprobante o el mismo pago', true);
    catalogar(d);
    var L = [];
    if (cent(P)) L.push(ln(v.tipo === 'ANTICIPO' ? 'Anticipo Impuesto a la Renta' : cods[v.codigo], P, 0));
    if (cent(M)) L.push(ln('Multas SRI (No Deducible)', M, 0));
    if (cent(I)) L.push(ln('Intereses por Mora SRI (No Deducible)', I, 0));
    L.push(ln(v.forma === 'Caja' ? 'Caja' : 'Bancos', 0, T));
    if (!cuadra(L)) return say('Asiento descuadrado: no se registró', true);
    if (typeof postAsiento !== 'function') return say('postAsiento no disponible', true);
    var id = 'f106-' + Date.now(), aid;
    try { aid = postAsiento(v.fecha, 'F106 ' + v.codigo + ' ' + v.tipo + ' ' + v.per + ' · comp. ' + nro, L, id); } catch (e) { return say('No se pudo registrar el asiento: ' + e.message, true); }
    if (aid == null) return say('No se pudo registrar el asiento', true);
    s.f106.push({ id: id, fecha: v.fecha, nro: nro, codigo: v.codigo, desc: v.desc || '', per: v.per, tipo: v.tipo, principal: P, interes: I, multa: M, total: T, forma: v.forma, asientoId: aid, estado: 'OK' });
    try { if (typeof bit === 'function') bit('F106', nro + ' · $' + fm(T)); } catch (e) {}
    save(); say('F106 liquidado · asiento #' + aid); pintar();
    pdfF106(s.f106[s.f106.length - 1], c);
  }
  function f106Del(c, s, id) {
    var p = s.f106.filter(function (z) { return z.id === id; })[0]; if (!p || p.estado === 'ANULADO') return;
    if (!window.confirm('¿Anular el pago ' + p.nro + '? Se generará el contra-asiento.')) return;
    try { if (typeof revertirAsientos === 'function') revertirAsientos(function (a) { return a.ref === id; }, 'Anulación F106 ' + p.nro); } catch (e) { return say('No se pudo revertir: ' + e.message, true); }
    p.estado = 'ANULADO'; save(); pintar();
  }
  function pdfF106(p, c) {
    var nomC = { '1011': 'Impuesto a la Renta', '1031': 'Retenciones en la fuente IR', '2011': 'IVA operaciones internas', '2021': String(p.per || '') >= '2026-07' ? 'IVA semestral (percepción)' : 'Retenciones de IVA', '2042': 'Retenciones de IVA mensual', '2043': 'Retenciones de IVA semestral', '9999': p.desc || 'Otro' }[p.codigo];
    var rows = [['Contribuyente', c.nombre || ''], ['RUC', idCli(c)], ['Comprobante / adhesivo N°', p.nro], ['Fecha de pago', p.fecha], ['Código de impuesto', p.codigo + ' · ' + nomC], ['Período fiscal', p.per], ['Tipo de pago', p.tipo],
      ['Valor impuesto', '$' + fm(p.principal)], ['Intereses por mora (Cas. 903)', '$' + fm(p.interes)], ['Multas (Cas. 904)', '$' + fm(p.multa)], ['TOTAL PAGADO', '$' + fm(p.total)], ['Forma de pago', p.forma], ['Asiento contable', '#' + p.asientoId]];
    try {
      if (window.jspdf && window.jspdf.jsPDF) {
        var doc = new window.jspdf.jsPDF(); doc.setFontSize(14); doc.text('Formulario Múltiple de Pagos (F106) - Comprobante', 14, 18); doc.setFontSize(10);
        rows.forEach(function (r, i) { doc.text(r[0] + ': ' + r[1], 14, 32 + i * 8); }); doc.save('F106-' + p.nro + '.pdf'); return;
      }
    } catch (e) { console.warn(e); }
    var w = window.open('', '_blank'); if (!w) return say('Permita ventanas emergentes para generar el PDF', true);
    w.document.write('<html><head><meta charset="utf-8"><title>F106 ' + esc(p.nro) + '</title><style>body{font-family:Arial,sans-serif;padding:30px}td{padding:6px 12px;border-bottom:1px solid #ccc}</style></head><body><h2>Formulario Múltiple de Pagos (F106) · Comprobante</h2><table>' +
      rows.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table><p style="font-size:12px;color:#555">Documento interno generado por JAVTEFA ERP. Use Imprimir → Guardar como PDF.</p></body></html>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
  }
  function isdAdd(c, s, L) {
    var v = leer('[data-fi]', sec), m = r2(v.monto), doc = String(v.doc || '').trim();
    if (!v.fecha || !doc || m <= 0) return say('Indique fecha, documento y un ISD mayor a cero', true);
    var k = digitos(doc);
    if (s.manual.some(function (z) { return z.estado !== 'ANULADO' && z.doc === doc && z.origen === v.origen; }) || (k.length === 49 && L.some(function (r) { return r.clave === k && r.codigo === '6'; }))) return say('Documento ISD duplicado', true);
    s.manual.push({ id: 'isd-m-' + Date.now(), fecha: iso(v.fecha), origen: v.origen, doc: doc, subpartida: v.subpartida || '', desc: v.desc || '', monto: m });
    save(); say('ISD agregado al control'); pintar();
  }
  function onAct(t, c, s) {
    var a = t.getAttribute('data-act'), L;
    if (a === 'num') { var g = t.getAttribute('data-grp'), x = t.getAttribute('data-ctx'); s[g][x] = s[g][x] || {}; s[g][x][t.getAttribute('data-k')] = r2(t.value); save(); pintar(); }
    else if (a === 'uso') {
      L = retRecibidas(c); var e = entradasISD(c, s, L).filter(function (z) { return z.id === t.getAttribute('data-ctx'); })[0], yr = t.getAttribute('data-k'); if (!e) return;
      var u = s.uso[e.id] = s.uso[e.id] || {}, prev = u[yr]; u[yr] = Math.max(0, r2(t.value));
      if (usadoTotalRaw(s, e) > e.monto + 0.001) { u[yr] = prev; if (prev == null) delete u[yr]; say('El uso excede el saldo acreditado', true); }
      save(); pintar();
    }
    else if (a === 'isd') cambiarISD(c, s, t.getAttribute('data-key'), t.value);
    else if (a === 'reg') { var y = t.getAttribute('data-ctx'); s.f102[y] = s.f102[y] || {}; s.f102[y].reg = t.value; save(); pintar(); }
    else if (a === 'oblig') { s.oblig = t.checked; if (t.checked) st.open.E = 1; save(); pintar(); }
    else if (a === 'txt') { var g2 = t.getAttribute('data-grp'), x2 = t.getAttribute('data-ctx'); s[g2][x2] = s[g2][x2] || {}; s[g2][x2][t.getAttribute('data-k')] = t.value; save(); pintar(); }
    else if (a === 'int') { var g3 = t.getAttribute('data-grp'), x3 = t.getAttribute('data-ctx'); s[g3][x3] = s[g3][x3] || {}; s[g3][x3][t.getAttribute('data-k')] = Math.max(0, parseInt(t.value, 10) || 0); save(); pintar(); }
    else if (a === 'meta') { var id = t.getAttribute('data-id'); s.meta[id] = s.meta[id] || {}; s.meta[id][t.getAttribute('data-k')] = t.value; save(); }
  }
  function usadoTotalRaw(s, e) {
    var u = s.uso[e.id] || {}, t = 0, f = anio(e.fecha); Object.keys(u).forEach(function (k) { t = sum(t, u[k]); }); if (u[f] == null) t = sum(t, e.monto); return t;
  }
  function onClick(t, c, s) {
    var a = t.getAttribute('data-act'), d = datos(c);
    if (a === 'f102-pdf') pdfF102(c, s, retRecibidas(c));
    else if (a === 'f106-add') f106Add(c, s);
    else if (a === 'f106-del') f106Del(c, s, t.getAttribute('data-id'));
    else if (a === 'f106-pdf') { var p = s.f106.filter(function (z) { return z.id === t.getAttribute('data-id'); })[0]; if (p) pdfF106(p, c); }
    else if (a === 'isd-add') isdAdd(c, s, retRecibidas(c));
    else if (a === 'isd-del') { var m = s.manual.filter(function (z) { return z.id === t.getAttribute('data-id'); })[0]; if (m && window.confirm('¿Anular este registro ISD?')) { m.estado = 'ANULADO'; save(); pintar(); } }
    else if (a === 'ats-c') csv('ATS-compras-' + idCli(c) + '-' + st.per + '.csv', [['Fecha', 'N°', 'Proveedor', 'RUC', 'Clave', 'Base', 'Base 0', 'IVA', 'Ret. renta', 'Ret. IVA']].concat(
      d.compras.filter(function (g) { return g.estado !== 'ANULADA' && enP(g.fecha, st.per); }).map(function (g) { return [g.fecha, g.num, g.prov, g.rucProv || g.identProv, g.claveAcceso || g.clave, fm(g.base), fm(g.base0), fm(g.iva), fm(g.retRenta || 0), fm(g.retIva || 0)]; })));
    else if (a === 'ats-v') csv('ATS-ventas-' + idCli(c) + '-' + st.per + '.csv', [['Fecha', 'N°', 'Cliente', 'Identificación', 'Clave', 'Base', 'Base 0', 'IVA', 'Total']].concat(
      d.ventas.filter(function (v) { return v.estado !== 'ANULADA' && enP(v.fecha, st.per); }).map(function (v) { return [v.fecha, v.num, v.cliente, v.ident, v.claveAcceso, fm(v.base), fm(v.base0), fm(v.iva), fm(v.total)]; })));
  }

  /* ---------- Bloque B · Diagnóstico de Cumplimiento SRI (lee contData.declaracionesSRI, importado por conector-sri-bridge.js) ---------- */
  var DG = { anio: null, abierto: null, det: 0 };
  var DG_OBL = [['IVA', 'IVA 104'], ['RET', 'Retenciones 103'], ['RETIVA', 'Ret. IVA 2042/43'], ['RENTA', 'Renta 102'], ['ATS', 'ATS']];
  var DG_MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var DG_NM = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DG_COL = { v: ['#22c55e', '#fff'], a: ['#facc15', '#422006'], r: ['#ef4444', '#fff'], o: ['#b91c1c', '#fff'], g: ['#e5e7eb', '#6b7280'], n: ['#f3f4f6', '#9ca3af'] };
  var DG_AVISO = 'Aún no se ha importado el historial del SRI. Entra en SRI en Línea → Consulta de declaraciones por internet y pulsa «📋 Enviar historial de declaraciones al ERP».';
  function dgMs(s) {
    s = String(s || '');
    var m = /(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/.exec(s);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    m = /(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/.exec(s);
    return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null;
  }
  function dgFmt(ms) { var d = new Date(ms), z = function (n) { return (n < 10 ? '0' : '') + n; }; return z(d.getUTCDate()) + '/' + z(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
  function dgHoy() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  /* Calendario SRI por 9.º dígito del RUC: 1→día 10, 2→12 … 9→26, 0→28 (del mes siguiente). Renta: marzo (naturales) / abril (sociedades y públicas). */
  function dgDia(ruc) { var n = +String(ruc).charAt(8); return 10 + 2 * (((isNaN(n) ? 0 : n) + 9) % 10); }
  function dgVenceMes(y, m, ruc) { return Date.UTC(y, m + 1, dgDia(ruc)); }
  function dgVenceRenta(y, ruc) { return Date.UTC(y + 1, /^[69]$/.test(String(ruc).charAt(2)) ? 3 : 2, dgDia(ruc)); }
  function dgObl(o) {
    var f = norm(o.formulario), t = norm(o.tipoObligacion);
    var pr = dgPer(o.periodoFiscal), nuevo = !!pr && (pr.y >= 2027 || (pr.y === 2026 && /diciembre|(segundo|2do\.?|2[º°]|\bii)\s*semestre|semestre\s*(2|ii)\b|\bs2\b|\b2s\b|2026[-\/]12\b|\b12[-\/]2026|julio\s*(a|-)\s*diciembre/i.test(String(o.periodoFiscal)))), retIva = /retenc\w*\s+(en la fuente\s+)?(de(l)?\s+)?(iva\b|impuesto al valor)/.test(t + ' ' + f);
    if (/\b204[23]\b/.test(f + ' ' + t)) return 'RETIVA';
    if (retIva && !/\b103/.test(f)) return nuevo ? 'RETIVA' : 'IVA';
    if (/\b104/.test(f)) return 'IVA'; if (/\b103/.test(f)) return 'RET'; if (/\b10[12]/.test(f)) return 'RENTA'; if (/\bats\b/.test(f)) return 'ATS';
    if (/anexo trans|\bats\b/.test(t)) return 'ATS'; if (/retenc/.test(t)) return 'RET'; if (/renta/.test(t)) return 'RENTA'; if (/\biva\b|valor agregado/.test(t)) return 'IVA';
    return '';
  }
  /* Período fiscal → {y, m0, m1}: mensual (m0=m1), semestral (6 meses) o anual (m0=0, m1=11). */
  function dgPer(s) {
    var t = norm(s).replace('setiembre', 'septiembre'), y = /(20\d{2})/.exec(t), m, i, o;
    if (!y) return null;
    o = { y: +y[1], m0: 0, m1: 11 };
    if (/semestre/.test(t)) { i = /primer|1er|\b1\b|\bi\b/.test(t.replace(/20\d{2}/g, '')); o.m0 = i ? 0 : 6; o.m1 = i ? 5 : 11; return o; }
    for (i = 0; i < 12; i++) if (new RegExp('(^|[^a-z])' + DG_NM[i].slice(0, 3)).test(t)) { o.m0 = o.m1 = i; return o; }
    if ((m = /(20\d{2})[\/\-](\d{1,2})(?!\d)/.exec(t)) || (m = /(\d{1,2})[\/\-](20\d{2})/.exec(t))) {
      i = (m[1].length === 4 ? +m[2] : +m[1]) - 1;
      if (i >= 0 && i < 12) o.m0 = o.m1 = i;
    }
    return o;
  }
  /* «SIN TRANSACCIONES CUMPLIDA» es cumplimiento a tiempo; una NO CUMPLIDA queda reemplazada si existe otra válida del período. */
  function dgEst(o) {
    var ed = norm(o.estadoDeclaracion), sinT = /sin transaccion/.test(ed) && /cumplid/.test(ed) && !/no cumplid/.test(ed);
    var noC = !!ed && !sinT && !/^cumplid/.test(ed), noP = !sinT && /no pagad/.test(norm(o.estadoPago));
    return { sinT: sinT, noC: noC, noP: noP, ok: !noC && !noP };
  }
  /* Una celda (obligación + período). Plazo y mora salen del formulario ORIGINAL; el estado, de la última presentada (sustitutiva). */
  function dgCelda(rs, venc, hoy) {
    if (!rs.length) return venc < hoy
      ? { e: 'o', x: 'OMISO', lg: 'OMISO · sin declaración registrada', t: 'OMISO: sin declaración registrada (venció ' + dgFmt(venc) + ')' }
      : { e: 'g', x: '·', lg: 'Pendiente · vence ' + dgFmt(venc), t: 'Aún no vence (' + dgFmt(venc) + ')' };
    var validas = rs.filter(function (r) { return !dgEst(r.o).noC; });
    rs = (validas.length ? validas : rs).slice().sort(function (a, b) { return (a.f || 0) - (b.f || 0) || dgEst(a.o).ok - dgEst(b.o).ok; });
    var orig = rs.filter(function (r) { return /original/.test(norm(r.o.tipo)); })[0] || rs[0], ult = rs[rs.length - 1];
    var v = orig.v || venc, mora = orig.f && v ? Math.max(0, Math.round((orig.f - v) / 864e5)) : 0;
    var est = dgEst(ult.o), noC = est.noC, noP = est.noP;
    if (est.sinT) mora = 0;
    var t = 'Serie ' + (ult.o.noSerie || '—') + ' · Declarada ' + (ult.f ? dgFmt(ult.f) : '—') + ' · Vence ' + dgFmt(v) + ' · ' + (ult.o.estadoDeclaracion || '—') + ' / ' + (ult.o.estadoPago || '—') + (mora ? ' · +' + mora + ' días de mora' : '');
    if (noC || noP) return { e: 'r', d: !noC, mora: mora, x: '✖', lg: (noC ? 'NO CUMPLIDA' : 'NO PAGADA') + (mora ? ' · +' + mora + ' d' : ''), t: t };
    if (mora > 0) return { e: 'a', d: true, mora: mora, x: '+' + mora + 'd', lg: 'CUMPLIDA con atraso · +' + mora + ' días', t: t };
    return { e: 'v', d: true, mora: 0, x: '✔', lg: 'CUMPLIDA a tiempo', t: t };
  }
  /* Fecha de inicio de actividades del RUC (ficha del cliente, YYYY-MM-DD) → {y, m}; null si no está registrada. */
  function dgInicio(c) { var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String((c && c.fechaInicioActividades) || '')); return m ? { y: +m[1], m: +m[2] - 1 } : null; }
  var DG_NOOBL = 'No obligado (previo a inicio RUC)';
  function dgNoObl() { return { e: 'n', noObl: true, x: 'No oblig.', lg: DG_NOOBL, t: DG_NOOBL }; }
  /* Períodos IVA presentados (clave YYYY-MM) → true si la última declaración válida fue SIN TRANSACCIONES CUMPLIDA. */
  function historialIVA(c) {
    var L = c && c.contData && c.contData.declaracionesSRI, out = {};
    if (!Array.isArray(L)) return out;
    L.filter(function (o) { return dgObl(o) === 'IVA' && !dgEst(o).noC && dgPer(o.periodoFiscal); })
      .sort(function (a, b) { return (dgMs(a.fechaDeclaracion) || 0) - (dgMs(b.fechaDeclaracion) || 0); })
      .forEach(function (o) { var p = dgPer(o.periodoFiscal), m; for (m = p.m0; m <= p.m1; m++) out[p.y + '-' + (m < 9 ? '0' : '') + (m + 1)] = dgEst(o).sinT; });
    return out;
  }
  function dgCalc(c, anio) {
    var L = c && c.contData && Array.isArray(c.contData.declaracionesSRI) ? c.contData.declaracionesSRI : [], ruc = idCli(c), hoy = dgHoy();
    if (ruc.length === 10) ruc += '001';
    var recs = L.map(function (o) { return { o: o, ob: dgObl(o), p: dgPer(o.periodoFiscal), f: dgMs(o.fechaDeclaracion), v: dgMs(o.vencimiento) }; });
    var R = { anio: anio, ruc: ruc, total: L.length, fil: [], cnt: { v: 0, a: 0, r: 0, o: 0, g: 0 }, mora: 0, moraMax: 0, omisos: [], det: [] };
    var ini = dgInicio(c);
    DG_OBL.forEach(function (ob) {
      var k = ob[0], tiene = recs.some(function (r) { return r.ob === k; }), cel = [], m, rs;
      if (k === 'RENTA') {
        rs = recs.filter(function (r) { return r.ob === k && r.p && r.p.y === anio; });
        cel.push(!rs.length && ini && anio < ini.y ? dgNoObl() : tiene ? dgCelda(rs, dgVenceRenta(anio, ruc), hoy) : { e: 'n', x: '—', lg: 'Sin registros importados (no se evalúa)', t: 'Sin registros importados' });
      } else for (m = 0; m < 12; m++) {
        rs = recs.filter(function (r) { return r.ob === k && r.p && r.p.y === anio && r.p.m0 <= m && r.p.m1 >= m; });
        cel.push(!rs.length && ini && (anio < ini.y || (anio === ini.y && m < ini.m)) ? dgNoObl() : tiene ? dgCelda(rs, dgVenceMes(anio, m, ruc), hoy) : { e: 'n', x: '—', lg: '', t: 'Sin registros importados de esta obligación (no se evalúa)' });
      }
      cel.forEach(function (x, i) {
        if (x.e === 'n') return;
        R.cnt[x.e]++;
        if (x.e === 'a') { R.mora += x.mora; R.moraMax = Math.max(R.moraMax, x.mora); }
        if (x.e === 'o') R.omisos.push(ob[1] + ' ' + (k === 'RENTA' ? anio : DG_MES[i]));
      });
      R.fil.push({ k: k, n: ob[1], tiene: tiene, cel: cel });
    });
    R.det = recs.filter(function (r) { return r.p ? r.p.y === anio : true; }).sort(function (a, b) { return (a.p ? a.p.m0 : 99) - (b.p ? b.p.m0 : 99) || (a.f || 0) - (b.f || 0); });
    return R;
  }
  /* ¿El último período IVA presentado antes de «per» fue SIN TRANSACCIONES CUMPLIDA? */
  function sinTransPrevio(c, per) {
    var H = historialIVA(c), prev = Object.keys(H).filter(function (p) { return p < per; }).sort();
    return !!prev.length && H[prev[prev.length - 1]];
  }
  function dgResumen(R) {
    var K = function (col, tit, n, sub) { return '<div style="flex:1 1 150px;min-width:140px;border:1px solid #e3e8ef;border-left:5px solid ' + col + ';border-radius:8px;padding:8px 10px;background:#fff"><div style="font-size:11px;color:#5b6b82;font-weight:600">' + tit + '</div><div style="font-size:22px;font-weight:800;color:#0F294A;line-height:1.2">' + n + '</div><div style="font-size:11px;color:#5b6b82">' + sub + '</div></div>'; };
    return '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      K('#22c55e', '🟢 Cumplidas a tiempo', R.cnt.v, 'declaradas y pagadas en plazo') +
      K('#facc15', '🟡 Atrasadas', R.cnt.a, R.cnt.a ? 'mora total ' + R.mora + ' días · máx. ' + R.moraMax + ' d' : 'sin atrasos') +
      K('#ef4444', '🔴 No cumplidas / No pagadas', R.cnt.r, 'estado NO CUMPLIDA o NO PAGADO') +
      K('#b91c1c', '🔴 Meses omisos', R.cnt.o, R.cnt.o ? esc(R.omisos.slice(0, 8).join(', ') + (R.omisos.length > 8 ? '…' : '')) : 'ninguno a la fecha') + '</div>' +
      (R.cnt.g ? '<div style="font-size:11px;color:#5b6b82;margin-top:4px">⚪ ' + R.cnt.g + ' período(s) futuro(s) aún no vencido(s).</div>' : '');
  }
  function dgTd(x, span) {
    var c = DG_COL[x.e];
    return '<td' + (span > 1 ? ' colspan="' + span + '"' : '') + ' title="' + esc(x.t) + '" style="background:' + c[0] + ';color:' + c[1] + ';text-align:center;border-radius:6px;height:28px;font-size:' + ((x.e === 'o' || x.noObl) && span === 1 ? 9 : 11) + 'px;font-weight:700;padding:0 2px">' + esc(span > 1 ? (x.lg || x.x) : x.x) + '</td>';
  }
  function dgMatriz(R) {
    var th = 'padding:3px 2px;font-size:11px;color:#5b6b82;text-align:center', h = '<table style="border-collapse:separate;border-spacing:3px;width:100%;table-layout:fixed;min-width:680px"><tr><th style="' + th + ';text-align:left;width:118px">Obligación</th>' +
      DG_MES.map(function (m) { return '<th style="' + th + '">' + m + ' ' + R.anio + '</th>'; }).join('') + '</tr>';
    R.fil.forEach(function (f) {
      h += '<tr><td style="font-size:12px;font-weight:700;color:#0F294A;padding:3px 4px">' + esc(f.n) + (f.k === 'RENTA' ? '<div style="font-size:9px;font-weight:400;color:#5b6b82">anual (ejercicio ' + R.anio + ')</div>' : '') + '</td>';
      h += f.k === 'RENTA' ? dgTd(f.cel[0], 12) : f.cel.map(function (x) { return dgTd(x, 1); }).join('');
      h += '</tr>';
    });
    return h + '</table>';
  }
  function dgLeyenda() {
    return '<div style="font-size:11px;color:#5b6b82;margin-top:6px;line-height:1.6">🟢 Cumplida y pagada / sin valor a pagar, en plazo · 🟡 Cumplida con atraso (+X días) · 🔴 No cumplida, no pagada u OMISO · ⚪ Período futuro aún no vencido · <b>No oblig.</b> (gris) = No obligado (previo a inicio RUC), no cuenta como omiso · — obligación sin registros importados (no se evalúa)<br>Plazos de omisos: día 10–28 del mes siguiente según el 9.º dígito del RUC; Renta: marzo (naturales) / abril (sociedades). La mora se mide entre la fecha de declaración del formulario original y su vencimiento.</div>';
  }
  function dgDetalle(R, imp) {
    var td = function (v, rojo) { return '<td style="padding:3px 6px;border-bottom:1px solid #e3e8ef;font-size:11px;white-space:nowrap;' + (rojo ? 'color:#b91c1c;font-weight:700' : '') + '">' + esc(v) + '</td>'; };
    var th = ['Formulario', 'Tipo de obligación', 'Período fiscal', 'Tipo', 'No. de serie', 'Fecha declaración', 'Vencimiento', 'Estado de pago', 'Estado de declaración', 'Mora'].map(function (t) { return '<th style="padding:3px 6px;font-size:11px;text-align:left;background:#eef2f7;color:#0F294A;white-space:nowrap">' + t + '</th>'; }).join('');
    var rows = R.det.map(function (r) {
      var o = r.o, mo = r.f && r.v ? Math.max(0, Math.round((r.f - r.v) / 864e5)) : '';
      return '<tr>' + [o.formulario, o.tipoObligacion, o.periodoFiscal, o.tipo, o.noSerie, o.fechaDeclaracion, o.vencimiento].map(function (v) { return td(v); }).join('') +
        td(o.estadoPago, /no pagad/.test(norm(o.estadoPago))) + td(o.estadoDeclaracion, dgEst(o).noC) + td(mo === '' ? '—' : (mo ? '+' + mo + ' d' : '0'), mo > 0) + '</tr>';
    }).join('');
    return '<div style="overflow:auto;' + (imp ? '' : 'max-height:320px') + '"><table style="border-collapse:collapse;width:100%"><tr>' + th + '</tr>' + (rows || '<tr><td colspan="10" style="padding:8px;font-size:12px;color:#5b6b82">Sin registros importados para el ejercicio ' + R.anio + '.</td></tr>') + '</table></div>';
  }
  function dgPintar() {
    var box = sec && sec.querySelector('[data-diag]');
    if (!box) return;
    var c = getCli();
    if (!c) { box.innerHTML = ''; return; }
    var L = c.contData && Array.isArray(c.contData.declaracionesSRI) ? c.contData.declaracionesSRI : [];
    if (!DG.anio) DG.anio = (typeof window.JVAnioFiscal === 'function' && window.JVAnioFiscal()) || new Date().getFullYear();
    var ys = { 2025: 1, 2026: 1, 2027: 1 };
    ys[DG.anio] = 1;
    L.forEach(function (o) { var p = dgPer(o.periodoFiscal); if (p) ys[p.y] = 1; });
    var anios = Object.keys(ys).map(Number).sort(), R = dgCalc(c, DG.anio), ab = DG.abierto === null ? !L.length : DG.abierto;
    var kp = L.length ? '🟢 ' + R.cnt.v + ' · 🟡 ' + R.cnt.a + ' · 🔴 ' + R.cnt.r + ' · omisos ' + R.cnt.o : 'sin historial importado';
    var inIni = '<label class="lbl">Inicio RUC</label><input type="date" class="inp" data-dg-ini value="' + esc(dgInicio(c) ? c.fechaInicioActividades : '') + '">';
    var cuerpo = !L.length
      ? '<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px">' + inIni + '</div><div style="background:#fff7ed;border:1px solid #fdba74;color:#9a3412;border-radius:8px;padding:10px 12px;font-size:13px">' + esc(DG_AVISO) + '</div>'
      : '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px"><label class="lbl">Ejercicio</label><select class="inp" data-dg-anio>' +
        anios.map(function (y) { return '<option value="' + y + '"' + (y === DG.anio ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' + inIni +
        '<button type="button" data-dg-act="print" style="background:#0F294A;color:#fff;border:0;border-radius:8px;padding:7px 12px;font-weight:700;cursor:pointer">🖨️ Imprimir / PDF Diagnóstico</button>' +
        '<span class="text-xs">' + esc(c.nombre || '') + ' · RUC ' + esc(R.ruc) + ' · ' + L.length + ' registro(s) importado(s)</span></div>' +
        dgResumen(R) + '<div style="overflow-x:auto;margin-top:10px">' + dgMatriz(R) + '</div>' + dgLeyenda() +
        '<details data-dg="det" style="margin-top:10px"' + (DG.det ? ' open' : '') + '><summary style="cursor:pointer;font-weight:600;color:#0F294A;font-size:13px">Registros importados del ejercicio ' + DG.anio + ' (' + R.det.length + ')</summary>' + dgDetalle(R, false) + '</details>';
    box.innerHTML = '<details class="panel mb-3" data-dg="box"' + (ab ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700;color:#0F294A">📋 Diagnóstico de Cumplimiento SRI (Historial del Cliente) <span style="font-weight:600;font-size:12px;color:#5b6b82;margin-left:8px">' + esc(kp) + ' · Ejercicio ' + DG.anio + '</span></summary><div style="margin-top:10px">' + cuerpo + '</div></details>';
  }
  function dgImprimir() {
    var c = getCli();
    if (!c) return;
    var R = dgCalc(c, DG.anio || new Date().getFullYear());
    if (!R.total) return say('No hay historial importado para imprimir.', true);
    var w = window.open('', '_blank');
    if (!w) return say('El navegador bloqueó la ventana de impresión: permita ventanas emergentes.', true);
    w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Diagnóstico de Cumplimiento SRI · ' + esc(c.nombre || '') + '</title><style>@page{size:A4 landscape;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:12px system-ui,Arial,sans-serif;color:#1f2a3a;margin:0}h1{font-size:18px;color:#0F294A;margin:0}h2{font-size:13px;color:#0F294A;margin:14px 0 6px}.s{color:#5b6b82;font-size:11px}</style></head><body>' +
      '<h1>📋 Diagnóstico de Cumplimiento SRI</h1><div class="s">' + esc(c.nombre || '') + ' · RUC ' + esc(R.ruc) + ' · Ejercicio fiscal ' + R.anio + ' · Emitido el ' + new Date().toLocaleDateString('es-EC') + '</div>' +
      '<h2>Resumen ejecutivo</h2>' + dgResumen(R) + '<h2>Matriz mensual de obligaciones</h2>' + dgMatriz(R) + dgLeyenda() + '<h2>Registros importados</h2>' + dgDetalle(R, true) +
      '<p class="s">Fuente: historial importado desde SRI en Línea (Consulta de declaraciones por internet) con el Conector SRI de JAVTEFA ERP. Documento referencial: verifique en el SRI antes de tomar decisiones.</p></body></html>');
    w.document.close(); w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 500);
    try { bit('Diagnóstico SRI', 'Impresión/PDF · ' + (c.nombre || '') + ' · ejercicio ' + R.anio); } catch (e) {}
  }
  function dgInit() {
    sec.addEventListener('toggle', function (e) { var t = e.target, k = t && t.getAttribute && t.getAttribute('data-dg'); if (k === 'box') DG.abierto = t.open; else if (k === 'det') DG.det = t.open ? 1 : 0; }, true);
    sec.addEventListener('change', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-dg-anio')) { DG.anio = +e.target.value; dgPintar(); } });
    sec.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-dg-act="print"]')) dgImprimir(); });
    sec.addEventListener('change', function (e) {
      var t = e.target, c = getCli();
      if (!c || !t.hasAttribute || !t.hasAttribute('data-dg-ini')) return;
      /* Ignora fechas a medio escribir (año incompleto). */
      if (t.value ? t.value < '1900-01-01' : t.validity.badInput) return;
      c.fechaInicioActividades = t.value;
      save(); dgPintar(); pintar();
    });
    dgPintar();
  }
  window.addEventListener('jv:declaraciones-sri-actualizadas', function () { dgPintar(); });
  /* Año Fiscal global → período/ejercicio de los formularios; solo cuando cambia, para respetar la elección manual. */
  var anioSync = null;
  function syncAnio(y) { y = +y; if (ANIOS.indexOf(y) < 0 || y === anioSync) return; anioSync = y; st.anio = y; st.per = y + st.per.slice(4); }
  window.addEventListener('jv:anio-fiscal', function (ev) { var y = ev && ev.detail && +ev.detail.anio; if (y) { DG.anio = y; syncAnio(y); if (sec && sec.classList.contains('on')) pintar(); } dgPintar(); });

  /* ---------- menú y montaje ---------- */
  function ocultarDup() {
    Array.prototype.forEach.call(document.querySelectorAll('#navCliente .nav-a, #navCliente a'), function (a) {
      if (a === link || a.getAttribute(LINK_ATTR)) return;
      var t = norm(a.textContent);
      if (t.indexOf('iva mensual') >= 0 || /formulario\s*103/.test(t) || t.indexOf('anexo gastos personales') >= 0) { a.style.display = 'none'; a.setAttribute('data-jv-dup', '1'); }
    });
  }
  function abrir() {
    if (!getCli()) return say('Seleccione un cliente', true);
    Array.prototype.forEach.call(document.querySelectorAll('.sec'), function (x) { x.classList.toggle('on', x === sec); });
    Array.prototype.forEach.call(document.querySelectorAll('#navCliente .nav-a'), function (a) { a.classList.toggle('on', a === link); });
    syncAnio(typeof window.JVAnioFiscal === 'function' && window.JVAnioFiscal());
    pintar();
    dgPintar();
  }
  function montar() {
    var nav = document.getElementById('navCliente'), ref = document.querySelector('.sec');
    if (!nav || !ref || document.getElementById('sec-' + SEC)) return;
    Array.prototype.forEach.call(nav.querySelectorAll('.nav-a, a'), function (a) { if (!link && norm(a.textContent).indexOf('formularios sri') >= 0) link = a; });
    if (!link) {
      link = document.createElement('a'); link.className = 'nav-a'; link.innerHTML = '<i class="fas fa-file-invoice-dollar"></i> Formularios SRI';
      var dup = nav.querySelector('[data-jv-dup]') || null; ocultarDup(); dup = nav.querySelector('[data-jv-dup]');
      if (dup) dup.parentNode.insertBefore(link, dup); else nav.appendChild(link);
    }
    link.setAttribute(LINK_ATTR, '1');
    sec = document.createElement('section'); sec.className = 'sec'; sec.id = 'sec-' + SEC;
    sec.innerHTML = '<h2 class="page-title text-xl text-navy-900 mb-1">Formularios SRI</h2><div data-diag></div><div class="panel mb-3" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">' +
      '<label class="lbl">Formulario</label><select class="inp" data-form>' + opts(FORMS, st.form) + '</select>' +
      '<span data-w="per"><label class="lbl">Período</label> <input type="month" class="inp" data-per value="' + st.per + '"></span>' +
      '<span data-w="anio" style="display:none"><label class="lbl">Ejercicio fiscal</label> <select class="inp" data-anio>' + ANIOS.map(function (y) { return '<option value="' + y + '"' + (y === st.anio ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></span>' +
      '<span class="text-xs" data-info></span></div><div class="panel" data-cuerpo></div>';
    ref.parentNode.appendChild(sec); dgInit();
    sec.querySelector('[data-form]').addEventListener('change', function () { st.form = this.value; pintar(); });
    sec.querySelector('[data-per]').addEventListener('change', function () { if (/^\d{4}-\d{2}$/.test(this.value)) { st.per = this.value; if (ANIOS.indexOf(+this.value.slice(0, 4)) >= 0) st.anio = +this.value.slice(0, 4); pintar(); } });
    sec.querySelector('[data-anio]').addEventListener('change', function () { var y = +this.value; if (ANIOS.indexOf(y) >= 0) { st.anio = y; st.per = y + st.per.slice(4); pintar(); } });
    sec.addEventListener('toggle', function (e) { var t = e.target, k = t && t.getAttribute && t.getAttribute('data-bl'); if (k) st.open[k] = t.open ? 1 : 0; }, true);
    sec.addEventListener('change', function (e) {
      var t = e.target.closest('[data-act]'); if (!t || t.tagName === 'BUTTON') return;
      var c = getCli(), s = c && estado(c); if (s) onAct(t, c, s);
    });
    sec.addEventListener('click', function (e) {
      var t = e.target.closest('button[data-act]'); if (!t) return;
      var c = getCli(), s = c && estado(c); if (s) onClick(t, c, s);
    });
    sec.addEventListener('input', function (e) { if (e.target.hasAttribute('data-fp')) f106Total(); });
    /* Captura: "Formularios SRI" abre este centro único; cualquier otra opción del menú lo oculta. */
    document.addEventListener('click', function (e) {
      var n = e.target.closest && e.target.closest('#navCliente .nav-a, #navCliente a'); if (!n) return;
      if (n === link) { e.preventDefault(); e.stopImmediatePropagation(); abrir(); return; }
      sec.classList.remove('on'); link.classList.remove('on');
    }, true);
    ocultarDup();
  }

  setInterval(function () {
    if (!sec) { montar(); return; }
    ocultarDup();
    var c = getCli();
    if (c !== st.ultimo) { st.ultimo = c; dgPintar(); if (!c) sec.classList.remove('on'); if (sec.classList.contains('on')) pintar(); }
  }, 1500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();

  function estadoSRI(c, anio) { var o = {}; dgCalc(c, +anio).fil.forEach(function (f) { o[f.k] = f.cel; }); return o; }
  window.JV_FORMULARIOS = { version: '1.3', historialIVA: historialIVA, sinTransPrevio: sinTransPrevio, estadoSRI: estadoSRI, diagnosticoSRI: dgPintar, retencionesRecibidas: function () { var c = getCli(); return c ? retRecibidas(c) : []; }, refrescar: pintar };
  console.log('JAVTEFA · Formularios SRI + cruce de retenciones OK');
})();
