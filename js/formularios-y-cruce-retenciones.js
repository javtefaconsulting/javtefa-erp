/* js/formularios-y-cruce-retenciones.js · JAVTEFA ERP (Ecuador)
   Centro unificado de Formularios SRI (F104, F103, F102, F101, F106, ISD-CPT, ATS, AGP)
   + cruce automático de retenciones recibidas (codDoc 07) hacia formularios.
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
  var st = { form: 'F104', per: new Date().toISOString().slice(0, 7), ultimo: null };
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
  function Y() { return st.per.slice(0, 4); }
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
    var n = netos(d, st.per), R = totRet(s, L, st.per), cfg = s.f104[st.per] || {}, ant = r2(cfg.credAnt || 0);
    var neto = sum(n.V.iva, -n.C.iva, -ant, -R.iva), pag = neto > 0;
    return h3('Formulario 104 · ' + st.per) +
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
  function vF102(c, d, s, L) {
    var a = Y(), cfg = s.f102[a] = s.f102[a] || {}, n = netos(d, a), R = totRet(s, L, a), ents = entradasISD(c, s, L), rim = esRimpe(c, s);
    var ing = sum(n.V.base, n.V.base0), gastoOp = sum(n.C.base, n.C.base0), c684 = r2(cfg.c684 || 0), imp = r2(cfg.impCausado || 0);
    var c851 = cas851(s, ents, +a), gastos = sum(gastoOp, R.isdGasto), base = Math.max(0, sum(ing, -gastos));
    var credito = sum(R.renta, c851), saldo = sum(imp, -credito);
    var oblig = !!s.oblig, aviso = (ing > 300000 && !oblig) ? box('⚠️ Ingresos del año superiores a $300.000: active "Obligado a llevar contabilidad".', '#fef3c7') : '';
    return h3('Formulario 102 · Renta Personas Naturales · ejercicio ' + a) +
      '<div class="flex flex-wrap gap-3 items-center mb-2"><label class="text-xs">Régimen: <select class="inp text-xs" data-act="reg" data-ctx="' + a + '">' + opts([['AUTO', 'Automático (' + (rim ? 'RIMPE Emprendedor' : 'General') + ')'], ['GENERAL', 'General'], ['RIMPE', 'RIMPE Emprendedor']], cfg.reg || 'AUTO') + '</select></label>' +
      '<label class="text-xs font-bold"><input type="checkbox" data-act="oblig"' + (oblig ? ' checked' : '') + '> Obligado a llevar contabilidad (&gt; $300.000)</label></div>' + aviso +
      tabla(['Concepto', 'Valor'], [
        ['Ingresos gravados (ventas netas del ERP)', fm(ing)], ['(-) Costos y gastos deducibles (compras de negocio)', fm(gastoOp)],
        ['(-) ISD como gasto deducible · Cas. 631 (automático desde retenciones)', fm(R.isdGasto)],
        tot(['Base imponible', fm(base)]),
        ['Cas. 684 · Rendimientos financieros exentos (intereses bancarios)', { h: numIn('f102', a, 'c684', c684) }],
        ['Impuesto a la renta causado (según tabla vigente / régimen)', { h: numIn('f102', a, 'impCausado', imp) }],
        ['(-) Cas. ' + (rim ? '865' : '845') + ' · Retenciones de renta recibidas (automático desde XML)', fm(R.renta)],
        ['(-) Cas. 851 · Crédito tributario ISD (CPT) aplicado (desde control ISD-CPT)', fm(c851)],
        tot([saldo > 0 ? 'IMPUESTO A PAGAR' : 'SALDO A FAVOR (devolución / compensación)', fm(Math.abs(saldo))])], [1]) +
      (c851 && saldo < 0 ? box('Saldo a favor por ISD disponible para devolución o compensación: <b>$' + fm(Math.min(c851, Math.abs(saldo))) + '</b> (ver pestaña ISD-CPT).') : '') +
      (oblig ? seccionEstados(d) : '') + panelRet(c, s, L, a);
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
    var cods = [['1011', '1011 · Impuesto a la Renta'], ['1031', '1031 · Retenciones en la fuente IR'], ['2011', '2011 · IVA operaciones internas'], ['2021', '2021 · Retenciones de IVA'], ['9999', 'Otro código']];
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
      var cl = typeof clasifDe === 'function' ? clasifDe(x) : (x.clasificacion || ''); if (cl !== 'PERSONAL' && !x.gastoPersonal) return;
      var k = x.tipoGasto || x.rubro || 'Otros'; var v = x.total != null ? x.total : sum(x.base, x.base0, x.iva); g[k] = sum(g[k] || 0, v); t = sum(t, v);
    });
    return h3('Anexo de Gastos Personales (AGP) · ' + a) + tabla(['Rubro', 'Total gastado'], Object.keys(g).sort().map(function (k) { return [k, fm(g[k])]; }).concat([tot(['Total gastos personales', fm(t)])]), [1]);
  }

  /* ---------- render ---------- */
  function pintar() {
    if (!sec) return;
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
    var nomC = { '1011': 'Impuesto a la Renta', '1031': 'Retenciones en la fuente IR', '2011': 'IVA operaciones internas', '2021': 'Retenciones de IVA', '9999': p.desc || 'Otro' }[p.codigo];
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
    else if (a === 'oblig') { s.oblig = t.checked; save(); pintar(); }
    else if (a === 'meta') { var id = t.getAttribute('data-id'); s.meta[id] = s.meta[id] || {}; s.meta[id][t.getAttribute('data-k')] = t.value; save(); }
  }
  function usadoTotalRaw(s, e) {
    var u = s.uso[e.id] || {}, t = 0, f = anio(e.fecha); Object.keys(u).forEach(function (k) { t = sum(t, u[k]); }); if (u[f] == null) t = sum(t, e.monto); return t;
  }
  function onClick(t, c, s) {
    var a = t.getAttribute('data-act'), d = datos(c);
    if (a === 'f106-add') f106Add(c, s);
    else if (a === 'f106-del') f106Del(c, s, t.getAttribute('data-id'));
    else if (a === 'f106-pdf') { var p = s.f106.filter(function (z) { return z.id === t.getAttribute('data-id'); })[0]; if (p) pdfF106(p, c); }
    else if (a === 'isd-add') isdAdd(c, s, retRecibidas(c));
    else if (a === 'isd-del') { var m = s.manual.filter(function (z) { return z.id === t.getAttribute('data-id'); })[0]; if (m && window.confirm('¿Anular este registro ISD?')) { m.estado = 'ANULADO'; save(); pintar(); } }
    else if (a === 'ats-c') csv('ATS-compras-' + idCli(c) + '-' + st.per + '.csv', [['Fecha', 'N°', 'Proveedor', 'RUC', 'Clave', 'Base', 'Base 0', 'IVA', 'Ret. renta', 'Ret. IVA']].concat(
      d.compras.filter(function (g) { return g.estado !== 'ANULADA' && enP(g.fecha, st.per); }).map(function (g) { return [g.fecha, g.num, g.prov, g.rucProv || g.identProv, g.claveAcceso || g.clave, fm(g.base), fm(g.base0), fm(g.iva), fm(g.retRenta || 0), fm(g.retIva || 0)]; })));
    else if (a === 'ats-v') csv('ATS-ventas-' + idCli(c) + '-' + st.per + '.csv', [['Fecha', 'N°', 'Cliente', 'Identificación', 'Clave', 'Base', 'Base 0', 'IVA', 'Total']].concat(
      d.ventas.filter(function (v) { return v.estado !== 'ANULADA' && enP(v.fecha, st.per); }).map(function (v) { return [v.fecha, v.num, v.cliente, v.ident, v.claveAcceso, fm(v.base), fm(v.base0), fm(v.iva), fm(v.total)]; })));
  }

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
    pintar();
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
    sec.innerHTML = '<h2 class="page-title text-xl text-navy-900 mb-1">Formularios SRI</h2><div class="panel mb-3" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">' +
      '<label class="lbl">Formulario</label><select class="inp" data-form>' + opts(FORMS, st.form) + '</select>' +
      '<label class="lbl">Período</label><input type="month" class="inp" data-per value="' + st.per + '"><span class="text-xs" data-info></span></div><div class="panel" data-cuerpo></div>';
    ref.parentNode.appendChild(sec);
    sec.querySelector('[data-form]').addEventListener('change', function () { st.form = this.value; pintar(); });
    sec.querySelector('[data-per]').addEventListener('change', function () { if (/^\d{4}-\d{2}$/.test(this.value)) { st.per = this.value; pintar(); } });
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
    if (c !== st.ultimo) { st.ultimo = c; if (!c) sec.classList.remove('on'); if (sec.classList.contains('on')) pintar(); }
  }, 1500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();

  window.JV_FORMULARIOS = { version: '1.0', retencionesRecibidas: function () { var c = getCli(); return c ? retRecibidas(c) : []; }, refrescar: pintar };
  console.log('JAVTEFA · Formularios SRI + cruce de retenciones OK');
})();
