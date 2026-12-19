/* © 2026 JAVTEFA CONSULTING · Todos los derechos reservados · Software protegido bajo el COESCCI (Ecuador) */
/* clasificador-gastos-v2.js  (ENTORNO DE PRUEBAS · NO PRODUCCIÓN)
 * Paso 2: Clasificador automático TXT / XML / RIDE por rubros de gastos personales.
 * No modifica js\ original. Reutiliza (si existen) funciones del ERP: registrarCompraImportada,
 * setClasifCompra, setCatCompra, bit, sv, rCompras. Valida ingreso con JAVTEFA_BLINDAJE (blindaje-auditado-v2.js).
 * PARAMETRIZACIÓN: sin porcentajes ni topes legales aquí. Diccionarios y umbrales en clasificador-reglas-v2.json.
 * ZERO-RISK: sin borrado; sin localStorage; sin red salvo fetch del JSON; fail-closed sin blindaje.
 * SUPUESTOS A CONFIRMAR: columnas del TXT "comprobantes recibidos" del SRI; rubros 2026 (fuente secundaria);
 *   RIDE en PDF solo con pdfjsLib presente y siempre con revisión manual. */
(function (root) {
  'use strict';
  var VERSION = 'clasificador-gastos-v2.1-borrador';
  var REGLAS = null, ESTADO = { cargado: false, errores: [], avisos: [] };

  /* ---------- utilidades ---------- */
  function cents(x) { return Math.round((+x + Number.EPSILON) * 100) || 0; }
  function fm(c) { return (c / 100).toFixed(2); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mask(id) { id = digits(id); return id.length > 5 ? id.slice(0, 3) + '***' + id.slice(-2) : '***'; }
  function usuario() { try { return typeof curUser !== 'undefined' && curUser ? String(curUser) : 'sistema'; } catch (e) { return 'sistema'; } }
  function bitS(msg) { try { if (typeof bit === 'function') bit(msg, usuario()); } catch (e) {} }
  function avisar(m, err) { try { if (typeof toast === 'function') toast(m, !!err); } catch (e) {} }
  function parseNum(s) {
    if (s == null || s === '') return 0;
    s = String(s).trim().replace(/[$]/g, '').replace(/\s/g, '');
    if (/,\d{1,2}$/.test(s) && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function fechaISO(s) {
    s = String(s || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (/^\d{8}$/.test(s)) return s.slice(4, 8) + '-' + s.slice(2, 4) + '-' + s.slice(0, 2);
    return '';
  }
  function blindaje() { return root.JAVTEFA_BLINDAJE || null; }
  function rubro(cod) { return REGLAS && REGLAS.rubros.filter(function (r) { return r.codigo === cod; })[0] || null; }
  function esPersonal(cod) { var r = rubro(cod); return !!r && r.tipo === 'PERSONAL'; }

  /* ---------- reglas externas ---------- */
  function validarReglas(r) {
    var err = [], av = [];
    function num01(v) { return typeof v === 'number' && v > 0 && v <= 1; }
    if (!r || typeof r !== 'object') return { errores: ['Reglas vacías o inválidas'], avisos: [] };
    if (!Array.isArray(r.rubros) || !r.rubros.length) err.push('rubros ausentes');
    else {
      ['GIRO_NEGOCIO', 'NO_DEDUCIBLE'].forEach(function (c) { if (!r.rubros.some(function (x) { return x.codigo === c; })) err.push('falta rubro ' + c); });
      r.rubros.forEach(function (x) { if (x.tipo === 'PERSONAL' && !(r.palabras && Array.isArray(r.palabras[x.codigo]))) err.push('sin palabras para ' + x.codigo); });
    }
    var u = r.umbrales || {};
    if (!num01(u.cedula_auto) || !num01(u.ruc_personal_auto) || !num01(u.dominancia_minima)) err.push('umbrales inválidos');
    if (!u.senal || typeof u.senal.base !== 'number' || typeof u.senal.por_punto !== 'number') err.push('umbrales.senal inválido');
    if (['REVISAR', 'NEGOCIO'].indexOf(r.ruc_sin_senal) < 0) err.push('ruc_sin_senal inválido');
    var b = blindaje(), p = b && b.parametros && b.parametros();
    var rp = p && p.tributario_sri && p.tributario_sri.gastos_personales && p.tributario_sri.gastos_personales.rubros;
    if (Array.isArray(rp) && r.rubros) r.rubros.forEach(function (x) {
      if (x.tipo === 'PERSONAL' && rp.map(norm).indexOf(norm(x.codigo.replace('_', ' '))) < 0 && rp.map(norm).indexOf(norm(x.codigo)) < 0)
        av.push('parametros_sri.gastos_personales.rubros no incluye ' + x.codigo + ' (ampliar en Fase 2 tras confrontar norma)');
    });
    return { errores: err, avisos: av };
  }
  function aplicarReglas(r) {
    var v = validarReglas(r);
    ESTADO = { cargado: false, errores: v.errores, avisos: v.avisos };
    if (v.errores.length) { bitS('Reglas clasificador rechazadas: ' + v.errores.slice(0, 3).join(' ; ')); REGLAS = null; return false; }
    REGLAS = r; ESTADO.cargado = true;
    // precompilar frases normalizadas
    REGLAS._kw = {};
    Object.keys(r.palabras).forEach(function (k) { REGLAS._kw[k] = r.palabras[k].map(norm).filter(Boolean); });
    return true;
  }
  function cargarReglas(origen) {
    if (origen && typeof origen === 'object') return Promise.resolve(aplicarReglas(origen));
    if (root.JAVTEFA_CLASIFICADOR_REGLAS && typeof root.JAVTEFA_CLASIFICADOR_REGLAS === 'object') return Promise.resolve(aplicarReglas(root.JAVTEFA_CLASIFICADOR_REGLAS));
    var ruta = origen || root.JAVTEFA_CLASIFICADOR_REGLAS_URL || 'clasificador-reglas-v2.json';
    if (typeof fetch !== 'function') { ESTADO.errores = ['fetch no disponible: use cargarReglas(objeto)']; return Promise.resolve(false); }
    return fetch(ruta, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(aplicarReglas)
      .catch(function (e) { ESTADO = { cargado: false, errores: ['No se pudo cargar ' + ruta + ': ' + (e && e.message)], avisos: [] }; return false; });
  }
  function idConsumidorFinal() {
    var b = blindaje(), p = b && b.parametros && b.parametros(), cf = p && p.tributario_sri && p.tributario_sri.consumidor_final;
    return (cf && cf.identificacion) || (REGLAS && REGLAS.consumidor_final_identificacion_respaldo) || '';
  }

  /* ---------- parsers: XML (regex, sin DOM), TXT, RIDE ---------- */
  function unesc(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); }
  function unwrap(text) {
    var t = String(text || ''); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    var m = /<comprobante>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/comprobante>/i.exec(t) || /<!\[CDATA\[([\s\S]*?)\]\]>/.exec(t);
    if (m) return m[1];
    var e = /<comprobante>([\s\S]*?)<\/comprobante>/i.exec(t);
    return e && e[1].indexOf('&lt;') >= 0 ? unesc(e[1]) : t;
  }
  function tag(src, n) { var m = new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>', 'i').exec(src || ''); return m ? unesc(m[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim() : ''; }
  function blocks(src, n) { var re = new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>', 'gi'), o = [], m; while ((m = re.exec(src || ''))) o.push(m[1]); return o; }

  function parseXml(text) {
    var t = unwrap(text), tipoDoc = 'Factura';
    if (/<comprobanteRetencion|<retencion\b/i.test(t)) tipoDoc = 'Comprobante de Retención';
    else if (/<notaCredito/i.test(t)) tipoDoc = 'Nota de Crédito';
    else if (/<notaDebito/i.test(t)) tipoDoc = 'Nota de Débito';
    else if (/<guiaRemision/i.test(t)) tipoDoc = 'Guía de Remisión';
    else if (/<liquidacionCompra/i.test(t)) tipoDoc = 'Liquidación de Compra';
    else if (!/<factura\b/i.test(t)) throw new Error('XML no reconocido como comprobante electrónico SRI');
    var iT = tag(t, 'infoTributaria'), iF = tag(t, 'infoFactura') || tag(t, 'infoLiquidacionCompra') || t;
    var ruc = digits(tag(iT, 'ruc')), estab = tag(iT, 'estab'), pto = tag(iT, 'ptoEmi'), sec = tag(iT, 'secuencial');
    var base = 0, base0 = 0, iva = 0;
    blocks(iF, 'totalImpuesto').forEach(function (b) {
      if (tag(b, 'codigo') && tag(b, 'codigo') !== '2') return; // solo IVA
      var bi = cents(parseNum(tag(b, 'baseImponible'))), v = cents(parseNum(tag(b, 'valor')));
      if (v > 0) { base += bi; iva += v; } else base0 += bi;
    });
    var total = cents(parseNum(tag(iF, 'importeTotal')));
    var lineas = blocks(t, 'detalle').map(function (d) {
      var cant = parseNum(tag(d, 'cantidad')) || 1, pvp = parseNum(tag(d, 'precioUnitario'));
      return { nom: tag(d, 'descripcion') || 'Ítem', cant: cant, pvp: pvp, precio: pvp, total: parseNum(tag(d, 'precioTotalSinImpuesto')) || Math.round(cant * pvp * 100) / 100, codigo: tag(d, 'codigoPrincipal') };
    });
    var rec = {
      fecha: fechaISO(tag(iF, 'fechaEmision')), prov: tag(iT, 'razonSocial') || tag(iT, 'nombreComercial'), provIdent: ruc, provTipo: ruc.length === 13 ? 'RUC' : 'CEDULA',
      num: estab && pto && sec ? estab + '-' + pto + '-' + ('000000000' + sec).slice(-9) : '', claveAcceso: digits(tag(iT, 'claveAcceso')),
      codDoc: tag(iT, 'codDoc'), base: base / 100, base0: base0 / 100, iva: iva / 100, total: total / 100, lineas: lineas,
      idReceptor: digits(tag(iF, 'identificacionComprador')), receptorNombre: tag(iF, 'razonSocialComprador'), tipoDoc: tipoDoc, origen: 'XML_SRI', xmlRaw: String(text), avisos: []
    };
    if (!rec.total) rec.total = (base + base0 + iva) / 100;
    if (cents(rec.total) !== base + base0 + iva && (base + base0 + iva) > 0) rec.avisos.push('TOTAL_NO_CUADRA: base+base0+IVA ≠ importe total (posible ICE/propina/otros)');
    return rec;
  }

  function parseTxt(text) {
    var R = REGLAS.txt_columnas, t = String(text || ''); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    var lines = t.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== '#'; });
    if (lines.length < 2) throw new Error('TXT vacío o sin encabezado');
    var sep = (lines[0].match(/\t/g) || []).length >= 2 ? '\t' : (lines[0].match(/;/g) || []).length >= 2 ? ';' : (lines[0].match(/\|/g) || []).length >= 2 ? '|' : ',';
    var split = function (l) { return l.split(sep).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); };
    var head = split(lines[0]).map(norm), idx = {};
    Object.keys(R).forEach(function (k) {
      var nn = R[k].map(norm), j = -1;
      for (var a = 0; a < nn.length && j < 0; a++) j = head.indexOf(nn[a]);
      idx[k] = j;
    });
    if (idx.clave < 0 && (idx.ruc < 0 || idx.serie < 0)) throw new Error('Encabezado TXT no reconocido (se requiere CLAVE_ACCESO o RUC_EMISOR+SERIE)');
    var out = [];
    for (var i = 1; i < lines.length; i++) {
      var p = split(lines[i]), g = function (k) { return idx[k] >= 0 ? (p[idx[k]] || '') : ''; };
      var clave = digits(g('clave')), serie = g('serie').replace(/\s/g, ''), m = /^(\d{1,3})-(\d{1,3})-(\d{1,9})$/.exec(serie);
      var sin = cents(parseNum(g('sinImp'))), iv = cents(parseNum(g('iva'))), tot = cents(parseNum(g('total'))) || sin + iv;
      var rec = {
        fecha: fechaISO(g('fecha')), prov: g('razon'), provIdent: digits(g('ruc')) || (clave.length === 49 ? clave.substr(10, 13) : ''), provTipo: digits(g('ruc')).length === 13 ? 'RUC' : 'CEDULA',
        num: m ? ('000' + m[1]).slice(-3) + '-' + ('000' + m[2]).slice(-3) + '-' + ('000000000' + m[3]).slice(-9) : serie, claveAcceso: clave, codDoc: '',
        base: iv > 0 ? sin / 100 : 0, base0: iv > 0 ? 0 : sin / 100, iva: iv / 100, total: tot / 100, lineas: [], idReceptor: digits(g('receptor')),
        receptorNombre: '', tipoDoc: g('tipo') || 'Factura', origen: 'TXT_SRI', exacto: true, xmlRaw: null, avisos: ['TXT sin detalle de líneas: clasificación solo por proveedor (menor confianza)'], _fila: i + 1
      };
      if (tot !== sin + iv) rec.avisos.push('TOTAL_NO_CUADRA: valor sin impuestos + IVA ≠ importe total');
      out.push(rec);
    }
    return out;
  }

  function parseRideTexto(text) {
    var t = String(text || ''), mc = /\b(\d{49})\b/.exec(t);
    if (!mc) throw new Error('RIDE: no se encontró clave de acceso de 49 dígitos; cargue el XML');
    var b = blindaje(), a = b && b.analizarClaveAcceso ? b.analizarClaveAcceso(mc[1]) : null;
    if (!a || !a.ok) throw new Error('RIDE: clave de acceso inválida' + (a ? ' (' + a.motivo + ')' : ' (blindaje no disponible)'));
    var rec = mc[1];
    var idm = new RegExp('(?:identificaci[oó]n|ruc\\s*/?\\s*c[eé]dula|c\\.?i\\.?\\s*/?\\s*ruc)[^0-9]{0,40}(\\d{10,13})', 'ig'), m, receptor = '';
    while ((m = idm.exec(t))) { if (m[1] !== a.ruc) { receptor = m[1]; break; } }
    var mt = /valor\s+total[^0-9]{0,15}([\d.,]+)/i.exec(t);
    var f = mc[1].substr(0, 8);
    return { fecha: f.slice(4) + '-' + f.slice(2, 4) + '-' + f.slice(0, 2), prov: '(RIDE) ' + a.ruc, provIdent: a.ruc, provTipo: 'RUC', num: a.estab + '-' + a.pto + '-' + a.sec, claveAcceso: rec, codDoc: a.tipo,
      base: 0, base0: 0, iva: 0, total: mt ? parseNum(mt[1]) : 0, lineas: [], idReceptor: digits(receptor), receptorNombre: '', tipoDoc: a.tipo === '01' ? 'Factura' : 'Otro (' + a.tipo + ')',
      origen: 'RIDE_TEXTO', xmlRaw: null, requiereRevision: true, avisos: ['RIDE sin XML: montos/receptor extraídos por texto; revisión manual obligatoria'] };
  }
  function leerPdf(file) {
    if (!root.pdfjsLib) return Promise.reject(new Error('RIDE en PDF: pdf.js no disponible. Cargue el XML del comprobante'));
    return file.arrayBuffer().then(function (buf) { return root.pdfjsLib.getDocument({ data: buf }).promise; }).then(function (pdf) {
      var ps = [], n; for (n = 1; n <= pdf.numPages; n++) ps.push(pdf.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (c) { return c.items.map(function (i) { return i.str; }).join(' '); }));
      return Promise.all(ps).then(function (a) { return a.join('\n'); });
    });
  }

  /* ---------- perfil del receptor: Cédula / RUC / Consumidor Final ---------- */
  function base10(id) { id = digits(id); return id.length === 10 ? id : (id.length === 13 && +id.charAt(2) < 6 ? id.slice(0, 10) : ''); }
  function perfilReceptor(idRec, ctx) {
    var id = digits(idRec), cf = digits(idConsumidorFinal()), cli = (ctx && ctx.cliente) || {}, titular = digits(cli.ident), tit10 = base10(titular), cargas = ((ctx && ctx.cargasIds) || []).map(digits);
    if (!id) return { perfil: 'SIN_IDENTIFICAR', relacion: 'NO_APLICA' };
    if (id === cf || /^9{10,13}$/.test(id)) return { perfil: 'CONSUMIDOR_FINAL', relacion: 'NO_APLICA' };
    if (id.length !== 10 && id.length !== 13) return { perfil: 'OTRO_ID', relacion: 'DESCONOCIDA' };
    var perfil = id.length === 10 ? 'CEDULA' : 'RUC', rel;
    if (!titular) rel = 'DESCONOCIDA';
    else if (id === titular || (base10(id) && base10(id) === tit10)) rel = 'TITULAR';
    else if (cargas.indexOf(id) >= 0 || (base10(id) && cargas.indexOf(base10(id)) >= 0)) rel = 'CARGA';
    else rel = 'TERCERO';
    return { perfil: perfil, relacion: rel };
  }

  /* ---------- motor de clasificación ---------- */
  function puntos(textoNorm, lista) { var t = ' ' + textoNorm + ' ', n = 0; for (var i = 0; i < lista.length; i++) if (t.indexOf(' ' + lista[i] + ' ') >= 0) n++; return n; }
  function scoresDe(texto, peso, acc) {
    var tn = norm(texto); if (!tn) return;
    Object.keys(REGLAS._kw).forEach(function (k) { var n = puntos(tn, REGLAS._kw[k]); if (n) acc[k] = (acc[k] || 0) + n * peso; });
  }
  function top(acc) { var k = Object.keys(acc).sort(function (a, b) { return acc[b] - acc[a]; }); return k.length ? { cod: k[0], pts: acc[k[0]], seg: k[1] ? acc[k[1]] : 0, segCod: k[1] || null } : null; }
  /* reparto exacto en centavos (mayor resto) */
  function repartir(totalC, pesos) {
    var s = pesos.reduce(function (a, b) { return a + b; }, 0), out = pesos.map(function () { return 0; });
    if (!s || totalC <= 0) return out;
    var base = pesos.map(function (p) { return Math.floor(totalC * p / s); }), resto = totalC - base.reduce(function (a, b) { return a + b; }, 0);
    var ord = pesos.map(function (p, i) { return { i: i, r: (totalC * p / s) - base[i] }; }).sort(function (a, b) { return b.r - a.r; });
    for (var k = 0; k < resto; k++) base[ord[k].i]++;
    return base;
  }
  function desglosar(rec) {
    var subC = cents(rec.base) + cents(rec.base0), prov = {}, porRubro = {};
    scoresDe(rec.prov, 1, prov);
    var lineas = (rec.lineas || []).filter(function (l) { return cents(l.total) > 0; });
    if (!lineas.length) {
      var t = top(prov); porRubro[t ? t.cod : 'SIN_RUBRO'] = { cents: subC, pts: t ? t.pts : 0 };
      return { porRubro: porRubro, subC: subC, conLineas: false };
    }
    var pesos = lineas.map(function (l) { return cents(l.total); }), reparto = repartir(subC, pesos);
    lineas.forEach(function (l, i) {
      var acc = {}; scoresDe(l.nom, 2, acc); scoresDe(rec.prov, 1, acc);
      var t = top(acc), cod = t ? t.cod : 'SIN_RUBRO';
      (porRubro[cod] = porRubro[cod] || { cents: 0, pts: 0 }); porRubro[cod].cents += reparto[i]; porRubro[cod].pts += t ? t.pts : 0;
    });
    return { porRubro: porRubro, subC: subC, conLineas: true };
  }
  function derivarERP(cod) { var r = rubro(cod); return !r ? 'REVISAR' : r.tipo === 'PERSONAL' ? 'PERSONAL' : r.tipo === 'NEGOCIO' ? 'NEGOCIO' : 'REVISAR'; }

  function clasificarBase(rec, ctx) {
    if (!REGLAS) throw new Error('Reglas no cargadas: ejecute cargarReglas() primero');
    var U = REGLAS.umbrales, pr = perfilReceptor(rec.idReceptor, ctx), mot = [], d = desglosar(rec);
    var res = { perfil: pr.perfil, relacion: pr.relacion, receptorId: digits(rec.idReceptor), rubro: 'SIN_RUBRO', rubroNombre: '', confianza: 0, clasificacionERP: 'REVISAR', tipoGastoSugerido: 'Gasto Operativo', catPersonalERP: null, catPersonalV2: null,
      deducibleGP: null, origen: 'AUTO', mixto: false, desglose: [], motivos: mot, requiereAjuste: false, versionMotor: VERSION };
    res.desglose = Object.keys(d.porRubro).map(function (k) { return { rubro: k, importe: fm(d.porRubro[k].cents), pts: d.porRubro[k].pts }; }).sort(function (a, b) { return +b.importe - +a.importe; });
    // dominante personal / negocio
    var pers = null, neg = d.porRubro.GIRO_NEGOCIO ? d.porRubro.GIRO_NEGOCIO.cents : 0, persC = 0;
    Object.keys(d.porRubro).forEach(function (k) { if (esPersonal(k)) { persC += d.porRubro[k].cents; if (!pers || d.porRubro[k].cents > d.porRubro[pers].cents) pers = k; } });
    var share = d.subC > 0 && pers ? d.porRubro[pers].cents / d.subC : 0, pts = pers ? d.porRubro[pers].pts : 0;
    var conf = pers ? Math.round(share * Math.min(1, U.senal.base + U.senal.por_punto * pts) * 100) / 100 : 0;
    res.mixto = Object.keys(d.porRubro).filter(function (k) { return d.porRubro[k].cents > 0 && k !== 'SIN_RUBRO'; }).length > 1;
    if (res.mixto) mot.push('Comprobante mixto: varios rubros (ver desglose); se sugiere el dominante');
    if (!d.conLineas) mot.push('Sin detalle de líneas: confianza reducida');

    function fijar(cod, c, erp) { res.rubro = cod; res.confianza = c; res.clasificacionERP = erp || derivarERP(cod); var r = rubro(cod); res.rubroNombre = r ? r.nombre : cod; }
    if (pr.perfil === 'CONSUMIDOR_FINAL' || pr.perfil === 'SIN_IDENTIFICAR' || pr.perfil === 'OTRO_ID') {
      fijar('NO_DEDUCIBLE', 1, 'REVISAR'); res.deducibleGP = false;
      mot.push(pr.perfil === 'CONSUMIDOR_FINAL' ? 'Emitido a Consumidor Final: sin identificación del contribuyente, no sustenta gasto personal ni costo (verificar norma)' : 'Receptor sin identificación válida: no sustenta gasto');
    } else if (pr.relacion === 'TERCERO' || pr.relacion === 'DESCONOCIDA') {
      fijar('NO_DEDUCIBLE', 1, 'REVISAR'); res.deducibleGP = false;
      mot.push(pr.relacion === 'TERCERO' ? 'Receptor distinto del titular/cargas del cliente activo (aislamiento por RUC): no se asigna a este contribuyente' : 'No se pudo verificar el titular del cliente activo');
    } else if (pr.perfil === 'CEDULA') {
      if (pers && conf >= U.cedula_auto && share >= U.dominancia_minima) fijar(pers, conf);
      else { fijar(pers || 'SIN_RUBRO', conf, 'PERSONAL'); res.requiereAjuste = true; mot.push('Perfil Cédula = persona natural: es gasto personal; rubro por confirmar manualmente'); }
      res.deducibleGP = true;
    } else { // RUC titular: gasto personal vs actividad económica
      var negHit = neg > 0, persHit = persC > 0;
      if (persHit && conf >= U.ruc_personal_auto && share >= U.dominancia_minima && persC > neg) { fijar(pers, conf); res.deducibleGP = true; mot.push('RUC con consumo de rubro personal: confirmar que no corresponde a la actividad económica'); }
      else if (negHit && neg >= persC) { fijar('GIRO_NEGOCIO', Math.min(1, d.subC ? neg / d.subC : 0), 'NEGOCIO'); res.deducibleGP = false; }
      else if (!persHit && !negHit && REGLAS.ruc_sin_senal === 'NEGOCIO') { fijar('GIRO_NEGOCIO', 0.3, 'NEGOCIO'); res.requiereAjuste = true; mot.push('Sin señales: asumido giro del negocio (configurable)'); }
      else { fijar(pers || 'SIN_RUBRO', conf, 'REVISAR'); res.requiereAjuste = true; mot.push(persHit && negHit ? 'Señales mixtas personal/negocio' : 'Sin señales suficientes para decidir personal vs actividad'); }
    }
    if (rec.requiereRevision) { res.clasificacionERP = 'REVISAR'; res.requiereAjuste = true; mot.push('Origen RIDE sin XML: revisión manual obligatoria'); }
    var rr = rubro(res.rubro); if (rr && rr.nota) mot.push(rr.nota);
    if (res.clasificacionERP === 'PERSONAL') { res.tipoGastoSugerido = 'Gasto Personal SRI'; if (rr) { res.catPersonalERP = rr.erp_cat || null; res.catPersonalV2 = rr.codigo; } }
    return res;
  }

  /* ===== v2.2 · JERARQUÍA: 1) Aprendizaje cliente+RUC emisor · 2) Coherencia con giro · 3) reglas base ===== */
  function cliCtx(ctx) { return (ctx && ctx.cliente) || clienteActivo(); }
  function almacenAprendizaje(cli, crear) {
    var cd = cli && cli.contData; if (!cd) return null;
    if (!cd.clasifAprendizajeV2 && crear) cd.clasifAprendizajeV2 = {}; // por cliente: aislamiento natural, sin localStorage
    return cd.clasifAprendizajeV2 || null;
  }
  function aprendizajeDe(rucEmisor, cli) {
    var A = REGLAS && REGLAS.aprendizaje; if (!A || A.activo === false) return null;
    var alm = almacenAprendizaje(cli || clienteActivo(), false), e = alm && alm[digits(rucEmisor)];
    return e && e.activa !== false ? e : null;
  }
  function aprenderProveedor(rucEmisor, datos) {
    var A = REGLAS && REGLAS.aprendizaje; if (!A || A.activo === false) return { ok: false, motivo: 'Aprendizaje desactivado o reglas no cargadas' };
    var ais = verificarAislamiento(); if (!ais.ok) return { ok: false, motivo: ais.motivo };
    var ruc = digits(rucEmisor), cl = datos && datos.clasificacion, cod = datos && datos.rubro, r = rubro(cod);
    if (ruc.length !== 13 && ruc.length !== 10) return { ok: false, motivo: 'RUC emisor inválido' };
    if (A.clasificaciones_validas.indexOf(cl) < 0) return { ok: false, motivo: 'Clasificación inválida: ' + cl };
    if (!r) return { ok: false, motivo: 'Rubro inválido: ' + cod };
    if ((cl === 'PERSONAL' && r.tipo !== 'PERSONAL') || (cl === 'NEGOCIO' && r.tipo !== 'NEGOCIO')) return { ok: false, motivo: 'Rubro ' + cod + ' no corresponde a ' + cl };
    var alm = almacenAprendizaje(clienteActivo(), true); if (!alm) return { ok: false, motivo: 'Cliente sin contData' };
    var ahora = new Date().toISOString(), reg = alm[ruc] || { ruc: ruc, creado: ahora, historial: [] };
    reg.prov = datos.prov || reg.prov || ''; reg.clasificacion = cl; reg.rubro = cod; reg.activa = true; reg.actualizado = ahora; reg.usuario = usuario();
    reg.historial.push({ fecha: ahora, usuario: usuario(), clasificacion: cl, rubro: cod, origen: datos.origen || 'MANUAL' }); // solo-anexar
    alm[ruc] = reg;
    bitS('Clasificador v2: regla aprendida ' + mask(ruc) + ' → ' + cl + '/' + cod);
    try { if (typeof sv === 'function') sv(); } catch (e) {}
    return { ok: true, regla: reg };
  }
  function desactivarAprendizaje(rucEmisor) { // no borra: marca inactiva y deja historial
    var alm = almacenAprendizaje(clienteActivo(), false), reg = alm && alm[digits(rucEmisor)];
    if (!reg) return { ok: false, motivo: 'No existe regla' };
    reg.activa = false; reg.historial.push({ fecha: new Date().toISOString(), usuario: usuario(), clasificacion: 'DESACTIVADA', rubro: reg.rubro, origen: 'MANUAL' });
    bitS('Clasificador v2: regla desactivada ' + mask(rucEmisor)); try { if (typeof sv === 'function') sv(); } catch (e) {}
    return { ok: true };
  }
  function listarAprendizaje() { var alm = almacenAprendizaje(clienteActivo(), false) || {}; return Object.keys(alm).map(function (k) { return alm[k]; }); }

  function cgPrep() {
    var CG = REGLAS && REGLAS.coherencia_giro; if (!CG || CG.activo === false) return null;
    if (REGLAS._cg) return REGLAS._cg;
    REGLAS._cg = (CG.perfiles || []).map(function (p) {
      var sm = p.supermercado_mixto || {}, cp = p.comida_preparada || {};
      return { src: p, giros: (p.giros || []).map(norm).filter(Boolean), comida: (cp.palabras || []).map(norm).filter(Boolean), rucs: (cp.rucs || []).map(digits).filter(Boolean), mix: (sm.palabras || []).map(norm).filter(Boolean), mixRucs: (sm.rucs || []).map(digits).filter(Boolean) };
    });
    return REGLAS._cg;
  }
  function perfilGiro(cli) {
    var P = cgPrep(); if (!P || !cli) return null;
    var cd = cli.contData || {}, campos = REGLAS.coherencia_giro.campos_giro_cliente || [];
    var g = norm(campos.map(function (k) { return cli[k] || cd[k] || ''; }).join(' ')); if (!g) return null;
    for (var i = 0; i < P.length; i++) for (var j = 0; j < P[i].giros.length; j++) if (g.indexOf(P[i].giros[j]) >= 0) return P[i];
    return null;
  }
  function marcarPersonal(res, cod, conf, origen, motivo) {
    var r = rubro(cod); if (!r) return;
    res.rubro = cod; res.rubroNombre = r.nombre; res.clasificacionERP = 'PERSONAL'; res.tipoGastoSugerido = 'Gasto Personal SRI';
    res.catPersonalERP = r.erp_cat || null; res.catPersonalV2 = r.codigo; res.deducibleGP = r.sin_anexo ? null : true; res.confianza = conf; res.origen = origen; res.requiereAjuste = false; res.motivos.push(motivo);
  }
  function aplicarAprendizaje(res, ap) {
    var r = rubro(ap.rubro); if (!r) return false;
    var m = 'Heredada de regla aprendida (cliente + RUC emisor ' + mask(ap.ruc) + ') → ' + ap.clasificacion + '/' + ap.rubro;
    if (ap.clasificacion === 'PERSONAL') { marcarPersonal(res, ap.rubro, 1, 'APRENDIDO', m); return true; }
    res.rubro = ap.rubro; res.rubroNombre = r.nombre; res.clasificacionERP = ap.clasificacion; res.tipoGastoSugerido = 'Gasto Operativo';
    res.catPersonalERP = null; res.catPersonalV2 = null; res.deducibleGP = ap.clasificacion === 'NEGOCIO' ? false : null;
    res.confianza = 1; res.origen = 'APRENDIDO'; res.requiereAjuste = ap.clasificacion === 'REVISAR'; res.motivos.push(m); return true;
  }
  function coherenciaGiro(rec, cli, res) {
    var P = perfilGiro(cli); if (!P || res.perfil !== 'RUC') return false;
    var s = P.src, tot = +rec.total || 0, tn = norm([rec.prov].concat((rec.lineas || []).map(function (l) { return l.nom; })).join(' '));
    if ((P.mix.length && puntos(tn, P.mix) > 0) || P.mixRucs.indexOf(digits(rec.provIdent)) >= 0) { // supermercado / comercio mixto
      var sm = s.supermercado_mixto || {}, bajo = tot < (+sm.monto_max || 0);
      if ((bajo ? sm.bajo_monto : sm.sobre_monto) !== 'REVISAR') return false;
      res.clasificacionERP = 'REVISAR'; res.tipoGastoSugerido = 'Gasto Operativo'; res.catPersonalERP = null; res.catPersonalV2 = null; res.deducibleGP = null;
      res.confianza = Math.min(res.confianza, 0.4); res.requiereAjuste = true; res.origen = 'GIRO';
      res.motivos.push('Giro ' + s.id + ': comercio mixto' + (bajo ? ' con monto < ' + sm.monto_max : '') + ' → Por verificar'); return true;
    }
    if (res.clasificacionERP !== 'REVISAR') return false; // respeta lo que ya decidió la regla base (PERSONAL/NEGOCIO)
    var cp = s.comida_preparada || {}, cod = null, sub = 0;
    if ((P.comida.length && puntos(tn, P.comida) > 0) || P.rucs.indexOf(digits(rec.provIdent)) >= 0) cod = cp.rubro || 'ALIMENTACION';
    else {
      res.desglose.forEach(function (d) { sub += +d.importe; });
      res.desglose.forEach(function (d) { if (!cod && d.pts > 0 && sub > 0 && (s.rubros_consumo_personal || []).indexOf(d.rubro) >= 0 && +d.importe / sub >= REGLAS.umbrales.dominancia_minima) cod = d.rubro; });
    }
    if (!cod) return false;
    marcarPersonal(res, cod, +s.confianza_asignada || 0.8, 'GIRO', 'Giro ' + s.id + ': consumo personal típico (' + cod + ') facturado con RUC'); return true;
  }
  function clasificar(rec, ctx) { // envoltorio: aprendizaje > giro > reglas base. Nunca altera Consumidor Final / receptor ajeno / RIDE
    var res = clasificarBase(rec, ctx), cli = cliCtx(ctx);
    if (rec.requiereRevision || ['CEDULA', 'RUC'].indexOf(res.perfil) < 0 || ['TITULAR', 'CARGA'].indexOf(res.relacion) < 0 || res.rubro === 'NO_DEDUCIBLE') return res;
    var ap = aprendizajeDe(rec.provIdent, cli);
    if (ap && aplicarAprendizaje(res, ap)) return res;
    coherenciaGiro(rec, cli, res);
    return res;
  }

  /* ---------- aislamiento por RUC/Cédula, cargas y enlace con compras del ERP (modulos-02: compras) ---------- */
  function clienteActivo() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }
  function comprasDe() { var c = clienteActivo(); return (c && c.contData && c.contData.compras) || []; }
  function localizarCompra(rec) {
    var l = comprasDe(), i, g;
    for (i = l.length - 1; i >= 0; i--) {
      g = l[i];
      if (rec.claveAcceso && String(g.claveAcceso) === String(rec.claveAcceso)) return g;
      if (!rec.claveAcceso && g.num === rec.num && digits(g.provIdent) === digits(rec.provIdent)) return g;
    }
    return null;
  }
  /* cargas familiares registradas por anexo-gp-107-rdep-v2.js en cliente.contData.agp.cargas (solo activas) */
  function ctxPorDefecto() {
    var c = clienteActivo(), agp = c && c.contData && c.contData.agp, cargas = (agp && agp.cargas) || [];
    return { cliente: c, cargasIds: cargas.filter(function (x) { return x && x.activa !== false; }).map(function (x) { return x.ident; }) };
  }
  /* ROL_CLIENTE solo opera su propio RUC/Cédula; un lote nunca se aplica a un cliente distinto del que lo creó */
  function verificarAislamiento(ctx) {
    var act = clienteActivo(); if (!act) return { ok: false, motivo: 'Sin cliente activo: aislamiento por RUC/Cédula requiere un contribuyente' };
    var idAct = digits(act.ident); if (!idAct) return { ok: false, motivo: 'El cliente activo no tiene RUC/Cédula registrado' };
    if (ctx && ctx.cliente && digits(ctx.cliente.ident) !== idAct) return { ok: false, motivo: 'El lote pertenece a otro contribuyente (' + mask(ctx.cliente.ident) + '): no se aplica a ' + mask(idAct) };
    try {
      var ses = root.JAVTEFA_CLOUD && root.JAVTEFA_CLOUD.sesion && root.JAVTEFA_CLOUD.sesion();
      if (ses && ses.rol === 'cliente' && digits(ses.cliente_id) !== idAct && String(ses.cliente_id) !== String(act.id)) return { ok: false, motivo: 'Sesión ROL_CLIENTE: solo puede operar sobre su propio RUC/Cédula' };
    } catch (e) {}
    return { ok: true };
  }

  /* ---------- pipeline: archivos -> lote revisable ---------- */
  function omitido(rec) { var td = norm(rec.tipoDoc); return (REGLAS.omitir_tipos || []).some(function (x) { return td.indexOf(norm(x)) >= 0; }); }
  function itemBlindaje(rec) { /* tipo real del comprobante (codDoc del XML o texto del TXT, que blindaje normaliza); sin forzar '01' */ return { claveAcceso: rec.claveAcceso, rucEmisor: rec.provIdent, proveedorRuc: rec.provIdent, ruc: rec.provIdent, codDoc: rec.codDoc || '', tipoDoc: rec.tipoDoc || '', numero: rec.num, _col: 'compras' }; }

  function evaluar(rec, ctx, vistos, archivo) {
    var it = { archivo: archivo, rec: rec, clasif: null, ingreso: { estado: '', motivo: '', llave: '' }, estadoIngreso: 'LISTO', excluir: false };
    if (omitido(rec)) { it.estadoIngreso = 'OMITIDO'; it.ingreso.motivo = 'Tipo de comprobante no es compra (' + rec.tipoDoc + ')'; return it; }
    it.clasif = clasificar(rec, ctx);
    if (it.clasif.relacion === 'TERCERO') { it.estadoIngreso = 'RECEPTOR_AJENO'; it.ingreso.motivo = 'Comprobante emitido a otro contribuyente: no se importa a este RUC (aislamiento multi-tenant); queda solo en el reporte'; return it; }
    var b = blindaje(), ruc = (ctx.cliente && ctx.cliente.ident) || '';
    if (!b || typeof b.validarIngreso !== 'function') {
      if (REGLAS.bloquear_sin_blindaje) { it.estadoIngreso = 'BLOQUEADO_SIN_BLINDAJE'; it.ingreso.motivo = 'blindaje-auditado-v2.js no disponible: no se permite importar sin anti-duplicados'; return it; }
      it.ingreso.motivo = 'Sin blindaje (configuración permisiva)'; return it;
    }
    var v = b.validarIngreso(ruc, itemBlindaje(rec), 'compras');
    it.ingreso = { estado: v.estado, motivo: v.motivo || '', llave: v.llave || '' };
    if (!v.aceptar) { it.estadoIngreso = v.estado === 'DUPLICADO' ? 'DUPLICADO' : 'RECHAZADO'; return it; }
    if (v.llave) { if (vistos[v.llave] !== undefined) { it.estadoIngreso = 'DUPLICADO'; it.ingreso.motivo = 'Duplicado dentro del mismo lote (archivo ' + vistos[v.llave] + ')'; return it; } vistos[v.llave] = archivo; }
    return it;
  }
  function resumir(items) {
    var r = { total: items.length, LISTO: 0, DUPLICADO: 0, RECHAZADO: 0, OMITIDO: 0, RECEPTOR_AJENO: 0, BLOQUEADO_SIN_BLINDAJE: 0, ERROR: 0, requiereAjuste: 0, personal: 0, negocio: 0, revisar: 0, cedula: 0, ruc: 0, consumidorFinal: 0 };
    items.forEach(function (i) {
      r[i.estadoIngreso] = (r[i.estadoIngreso] || 0) + 1;
      if (!i.clasif) return;
      if (i.clasif.requiereAjuste) r.requiereAjuste++;
      if (i.clasif.clasificacionERP === 'PERSONAL') r.personal++; else if (i.clasif.clasificacionERP === 'NEGOCIO') r.negocio++; else r.revisar++;
      if (i.clasif.perfil === 'CEDULA') r.cedula++; else if (i.clasif.perfil === 'RUC') r.ruc++; else if (i.clasif.perfil === 'CONSUMIDOR_FINAL') r.consumidorFinal++;
    });
    return r;
  }
  function leerTexto(f) { return typeof f.text === 'function' ? f.text() : Promise.reject(new Error('Archivo no legible')); }

  function procesarArchivos(files, ctx) {
    ctx = ctx || ctxPorDefecto();
    var ais = verificarAislamiento(ctx); if (!ais.ok) return Promise.reject(new Error(ais.motivo));
    var items = [], vistos = {}, lista = Array.prototype.slice.call(files || []);
    var cadena = Promise.resolve(), nombre;
    lista.forEach(function (f) {
      cadena = cadena.then(function () {
        nombre = f.name || 'archivo'; var ext = (nombre.split('.').pop() || '').toLowerCase();
        var p = ext === 'xml' ? leerTexto(f).then(function (t) { return [parseXml(t)]; })
          : (ext === 'txt' || ext === 'csv') ? leerTexto(f).then(parseTxt)
          : ext === 'pdf' ? leerPdf(f).then(function (t) { return [parseRideTexto(t)]; })
          : Promise.reject(new Error('Extensión no soportada: .' + ext));
        return p.then(function (recs) { recs.forEach(function (r) { items.push(evaluar(r, ctx, vistos, nombre + (r._fila ? '#' + r._fila : ''))); }); })
          .catch(function (e) { items.push({ archivo: nombre, rec: null, clasif: null, ingreso: { estado: 'ERROR', motivo: String(e && e.message || e), llave: '' }, estadoIngreso: 'ERROR', excluir: true }); });
      });
    });
    return cadena.then(function () {
      var lote = { id: 'L' + Date.now(), creado: new Date().toISOString(), version: VERSION, items: items, resumen: resumir(items), ctx: ctx };
      bitS('Clasificador v2: lote ' + lote.id + ' · ' + items.length + ' comprobante(s) · ' + lote.resumen.LISTO + ' listos · ' + lote.resumen.DUPLICADO + ' duplicados · ' + lote.resumen.RECHAZADO + ' rechazados');
      return lote;
    });
  }

  /* ---------- ajuste manual (antes de importar) ---------- */
  function ajustarManual(lote, i, cambio) {
    var it = lote.items[i]; if (!it || !it.clasif) return { ok: false, motivo: 'Ítem sin clasificación' };
    var cod = cambio && cambio.rubro; if (!rubro(cod)) return { ok: false, motivo: 'Rubro inválido: ' + cod };
    var c = it.clasif, r = rubro(cod), antes = c.rubro;
    c.rubro = cod; c.rubroNombre = r.nombre; c.origen = 'MANUAL'; c.confianza = 1; c.requiereAjuste = false;
    c.clasificacionERP = cambio.clasificacion && ['PERSONAL', 'NEGOCIO', 'REVISAR'].indexOf(cambio.clasificacion) >= 0 ? cambio.clasificacion : derivarERP(cod);
    c.catPersonalERP = c.clasificacionERP === 'PERSONAL' ? (r.erp_cat || null) : null; c.catPersonalV2 = c.clasificacionERP === 'PERSONAL' ? r.codigo : null;
    c.tipoGastoSugerido = c.clasificacionERP === 'PERSONAL' ? 'Gasto Personal SRI' : 'Gasto Operativo';
    c.deducibleGP = (c.perfil === 'CONSUMIDOR_FINAL' || c.perfil === 'SIN_IDENTIFICAR' || c.perfil === 'OTRO_ID' || c.relacion === 'TERCERO') ? false : (r.sin_anexo ? null : r.tipo === 'PERSONAL');
    c.motivos.push('Ajuste manual por ' + usuario() + ': ' + antes + ' → ' + cod + (c.deducibleGP === false && r.tipo === 'PERSONAL' ? ' (ADVERTENCIA: perfil del receptor no sustenta gasto personal)' : ''));
    bitS('Clasificador v2: ajuste manual ' + (it.rec.num || '') + ' · ' + mask(it.rec.provIdent) + ' · ' + antes + '→' + cod);
    return { ok: true };
  }

  /* ---------- confirmación: usa funciones del ERP, sin reimplementar contabilidad ---------- */
  function aplicarAlRegistro(id, c, origen) {
    if (typeof activeCli === 'undefined' || !activeCli) return false;
    var g = activeCli.contData.compras.filter(function (x) { return String(x.id) === String(id); })[0]; if (!g) return false;
    root.__JV_SIN_APRENDER = true; // la importación automática NO enseña reglas
    try {
      if (typeof setClasifCompra === 'function') setClasifCompra(id, c.clasificacionERP);
      if (c.clasificacionERP === 'PERSONAL' && c.catPersonalERP && typeof setCatCompra === 'function') setCatCompra(id, c.catPersonalERP);
    } finally { root.__JV_SIN_APRENDER = false; }
    g.catPersonalV2 = c.clasificacionERP === 'PERSONAL' ? c.catPersonalV2 : null;
    var prev = g.clasifV2 || {}, man = c.perfil === 'MANUAL', rr = rubro(c.rubro), vinc = (prev.relacion === 'TITULAR' || prev.relacion === 'CARGA') && prev.perfil !== 'CONSUMIDOR_FINAL';
    var ded = c.deducibleGP != null ? c.deducibleGP : (rr && rr.sin_anexo ? null : (rr && rr.tipo === 'PERSONAL' ? (prev.deducibleGP === false ? false : (vinc ? true : null)) : false)); // null = por validar (no entra al anexo)
    g.clasifV2 = { rubro: c.rubro, perfil: man ? (prev.perfil || 'MANUAL') : c.perfil, relacion: man ? (prev.relacion || 'MANUAL') : c.relacion, receptorId: c.receptorId || prev.receptorId || null, confianza: c.confianza, deducibleGP: ded, desglose: c.origen === 'MANUAL' ? null : (c.desglose || null), origen: origen || c.origen, version: VERSION };
    (g.clasifHistorialV2 = g.clasifHistorialV2 || []).push({ fecha: new Date().toISOString(), usuario: usuario(), rubro: c.rubro, clasificacion: c.clasificacionERP, origen: origen || c.origen }); // solo-anexar
    return true;
  }
  function ajustarCompra(id, codRubro, opts) { // reclasificar compra ya importada (manual)
    if (!REGLAS || !rubro(codRubro)) return { ok: false, motivo: 'Rubro inválido o reglas no cargadas' };
    var ais = verificarAislamiento(); if (!ais.ok) return { ok: false, motivo: ais.motivo };
    var r = rubro(codRubro), er = derivarERP(codRubro);
    var c = { rubro: codRubro, perfil: 'MANUAL', relacion: 'MANUAL', confianza: 1, deducibleGP: null, origen: 'MANUAL', clasificacionERP: er, catPersonalERP: er === 'PERSONAL' ? (r.erp_cat || null) : null, catPersonalV2: er === 'PERSONAL' ? r.codigo : null };
    var ok = aplicarAlRegistro(id, c, 'MANUAL'); if (ok) { bitS('Clasificador v2: reclasificación manual compra ' + id + ' → ' + codRubro); try { if (typeof sv === 'function') sv(); if (typeof rCompras === 'function') rCompras(); } catch (e) {} }
    if (ok && opts && opts.aprender === true) { var gA = comprasDe().filter(function (x) { return String(x.id) === String(id); })[0]; if (gA) aprenderProveedor(gA.provIdent, { clasificacion: er, rubro: codRubro, prov: gA.prov || gA.proveedor, origen: 'MANUAL' }); }
    return { ok: ok };
  }
  function confirmarLote(lote, opciones) {
    if (!opciones || opciones.confirmado !== true) return { ok: false, motivo: 'Requiere confirmación explícita del usuario (confirmado:true)' };
    if (typeof registrarCompraImportada !== 'function') return { ok: false, motivo: 'registrarCompraImportada del ERP no disponible' };
    var ais = verificarAislamiento(lote.ctx); if (!ais.ok) { bitS('Clasificador v2: importación bloqueada por aislamiento · ' + ais.motivo); return { ok: false, motivo: ais.motivo }; }
    var b = blindaje(), ruc = (lote.ctx.cliente && lote.ctx.cliente.ident) || '', res = { importados: 0, omitidos: 0, duplicados: 0, actualizados: 0, errores: 0, detalle: [] };
    /* un duplicado jamás entra al ERP: su copia queda en la cuarentena inmutable del blindaje */
    function cuarentenar(it, motivo) {
      if (it.cuarentenado || !b || typeof b.registrarIntentoDuplicado !== 'function') return;
      var r = it.rec, q = b.registrarIntentoDuplicado(ruc, { claveAcceso: r.claveAcceso, rucEmisor: r.provIdent, proveedorRuc: r.provIdent, codDoc: r.codDoc || '', tipoDoc: r.tipoDoc || '', numero: r.num, fecha: r.fecha, prov: r.prov, total: r.total, origen: r.origen }, 'compras', motivo);
      it.cuarentenado = !!(q && q.ok);
    }
    lote.items.forEach(function (it) {
      if (it.estadoIngreso === 'DUPLICADO' && it.rec) { cuarentenar(it, it.ingreso.motivo || 'Duplicado detectado antes de importar'); res.duplicados++; res.omitidos++; return; }
      if (it.estadoIngreso !== 'LISTO' || it.excluir || !it.rec || !it.clasif) { res.omitidos++; return; }
      if (b && b.validarIngreso) { var v = b.validarIngreso(ruc, itemBlindaje(it.rec), 'compras'); if (!v.aceptar) { it.estadoIngreso = v.estado === 'DUPLICADO' ? 'DUPLICADO' : 'RECHAZADO'; it.ingreso.motivo = v.motivo; if (v.estado === 'DUPLICADO') { cuarentenar(it, v.motivo); res.duplicados++; } res.omitidos++; return; } }
      else if (REGLAS.bloquear_sin_blindaje) { res.omitidos++; return; }
      /* Retorno REAL de registrarCompraImportada (core-01.js, definición activa): { ok:true, num } o { ok:false, msg, dup? }.
         No devuelve el id: la compra se localiza por clave de acceso / número + RUC emisor. La definición antigua (línea ~1643)
         devolvía además { updated:true } al actualizar una compra existente: se respeta sin reclasificar. */
      var r = registrarCompraImportada(it.rec, {});
      if (r && r.ok === true && r.updated === true) { it.estadoIngreso = 'ACTUALIZADO'; it.ingreso.motivo = r.msg || 'Compra existente actualizada'; res.actualizados++; }
      else if (r && r.ok === true) {
        var gNueva = localizarCompra(it.rec);
        if (gNueva && gNueva.id != null) { aplicarAlRegistro(gNueva.id, it.clasif, it.clasif.origen); it.estadoIngreso = 'IMPORTADO'; res.importados++; res.detalle.push({ num: it.rec.num, id: gNueva.id, rubro: it.clasif.rubro }); }
        else { it.estadoIngreso = 'ERROR_POST_IMPORTACION'; it.ingreso.motivo = 'El ERP respondió ok pero la compra no se encuentra: revisar manualmente'; res.errores++; bitS('Clasificador v2: compra ' + (it.rec.num || '') + ' no localizada tras importar'); }
      }
      else if (r && r.dup === true) { it.estadoIngreso = 'DUPLICADO'; it.ingreso.motivo = r.msg || 'Duplicada (ERP)'; cuarentenar(it, it.ingreso.motivo); res.duplicados++; res.omitidos++; }
      else { it.estadoIngreso = 'NO_IMPORTADO'; it.ingreso.motivo = (r && r.msg) || 'ERP no importó'; res.omitidos++; }
    });
    try { if (typeof sv === 'function') sv(); if (typeof rCompras === 'function') rCompras(); } catch (e) {}
    bitS('Clasificador v2: lote ' + lote.id + ' confirmado · importados ' + res.importados + ' · omitidos ' + res.omitidos);
    res.ok = true; return res;
  }

  /* ---------- panel mínimo (todo texto escapado) ---------- */
  function montarPanel(el) {
    if (typeof el === 'string') el = root.document.getElementById(el); if (!el) return;
    var lote = null;
    el.innerHTML = '<div class="p-3"><b>Clasificador de gastos v2 (pruebas)</b> <input type="file" id="cgFiles" multiple accept=".xml,.txt,.csv,.pdf"> <button id="cgGo">Analizar</button> <button id="cgOk" disabled>Confirmar importación</button><div id="cgSum" style="margin:6px 0"></div><div style="overflow:auto"><table border="1" cellpadding="3" style="border-collapse:collapse;font-size:12px"><thead><tr><th>Archivo</th><th>Fecha</th><th>Proveedor</th><th>Perfil</th><th>N°</th><th>Total</th><th>Rubro</th><th>ERP</th><th>Conf.</th><th>Ingreso</th></tr></thead><tbody id="cgT"></tbody></table></div></div>';
    var T = el.querySelector('#cgT');
    function pintar() {
      el.querySelector('#cgSum').textContent = lote ? JSON.stringify(lote.resumen) : '';
      var opts = REGLAS.rubros.map(function (r) { return r.codigo; });
      T.innerHTML = lote.items.map(function (it, i) {
        var c = it.clasif, r = it.rec || {};
        var sel = c ? '<select data-i="' + i + '">' + opts.concat(['SIN_RUBRO']).map(function (o) { return '<option' + (o === c.rubro ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' : '—';
        return '<tr><td>' + esc(it.archivo) + '</td><td>' + esc(r.fecha) + '</td><td>' + esc(r.prov) + '</td><td>' + esc(c ? c.perfil + '/' + c.relacion : '') + '</td><td>' + esc(r.num) + '</td><td>' + esc(r.total != null ? (+r.total).toFixed(2) : '') + '</td><td>' + sel + '</td><td>' + esc(c ? c.clasificacionERP + (c.requiereAjuste ? ' ⚠' : '') : '') + '</td><td>' + esc(c ? c.confianza : '') + '</td><td>' + esc(it.estadoIngreso + (it.ingreso.motivo ? ': ' + it.ingreso.motivo : '')) + '</td></tr>';
      }).join('');
      el.querySelector('#cgOk').disabled = !lote || !lote.resumen.LISTO;
    }
    el.querySelector('#cgGo').addEventListener('click', function () {
      cargarReglas().then(function (ok) { if (!ok) { avisar('Reglas no cargadas: ' + ESTADO.errores.join('; '), true); return; } return procesarArchivos(el.querySelector('#cgFiles').files).then(function (l) { lote = l; pintar(); }); }).catch(function (e) { avisar(String(e.message || e), true); });
    });
    T.addEventListener('change', function (e) { var s = e.target; if (s && s.tagName === 'SELECT' && s.dataset.i != null && s.value !== 'SIN_RUBRO') { var r = ajustarManual(lote, +s.dataset.i, { rubro: s.value }); if (!r.ok) avisar(r.motivo, true); pintar(); } });
    el.querySelector('#cgOk').addEventListener('click', function () { if (!lote) return; if (!root.confirm('¿Confirma importar los comprobantes LISTOS con la clasificación mostrada?')) return; var r = confirmarLote(lote, { confirmado: true }); avisar(r.ok ? 'Importados ' + r.importados + ' · omitidos ' + r.omitidos : r.motivo, !r.ok); pintar(); });
  }

  var API = {
    version: VERSION, cargarReglas: cargarReglas, validarReglas: validarReglas, estadoReglas: function () { return JSON.parse(JSON.stringify(ESTADO)); },
    parseXml: parseXml, parseTxt: parseTxt, parseRideTexto: parseRideTexto, perfilReceptor: perfilReceptor, clasificar: clasificar,
    verificarAislamiento: verificarAislamiento, ctxPorDefecto: ctxPorDefecto, procesarArchivos: procesarArchivos, ajustarManual: ajustarManual, ajustarCompra: ajustarCompra, confirmarLote: confirmarLote, montarPanel: montarPanel, _repartir: repartir
  };
  API.aprenderProveedor = aprenderProveedor; API.desactivarAprendizaje = desactivarAprendizaje; API.listarAprendizaje = listarAprendizaje; API.aprendizajeDe = aprendizajeDe;
  root.JAVTEFA_CLASIFICADOR = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
