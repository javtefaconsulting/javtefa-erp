// Lector local de estados de cuenta PDF
(function modulo() {
  var CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  var MES = '(?:ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)';
  var FECHA = new RegExp('^(\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.](?:\\d{4}|\\d{2})|\\d{1,2}[\\/\\- ]' + MES + '[a-z]*\\.?[\\/\\- ]\\d{2,4}|' + MES + '[a-z]*\\.? \\d{1,2},? \\d{4})(?!\\d)', 'i');
  var CORTA = new RegExp('^(\\d{2}[\\/\\-]\\d{2}|\\d{1,2}[\\/\\- ]' + MES + '[a-z]*\\.?)(?![\\d\\/\\-])', 'i');
  var MONTO = /^\(?[-+]?\s?\$?\s?[-+]?(\d{1,3}([.,]\d{3})+|\d+)?[.,]\d{2}\)?\s?(-|\+|D|C|DB|CR)?$/i;
  var COLS = { fecha: /^(fecha|f\.)/i, deb: /^(d[eé]bitos?|cargos?|retiros?|egresos?|debe$)/i, cre: /^(cr[eé]ditos?|abonos?|dep[oó]sitos?|ingresos?|haber$)/i,
    saldo: /^(saldo|balance)/i, val: /^(valor|monto|importe|cantidad)/i, doc: /^(documento|referencia|comprobante|papeleta|secuencial|doc\b|ref\b|n[uú]mero|nro)/i };
  var PIE = /p[aá]gina|p[aá]g\.|saldo|total|resumen|www\.|tel[eé]f|estimado|defensor/i;

  function trozos(i) {
    var car = (i.w || 0) / (i.str.length || 1), re = /\S+/g, m, out = [];
    while ((m = re.exec(i.str))) out.push({ str: m[0], x: i.x + m.index * car, y: i.y, w: m[0].length * car });
    return out;
  }
  function agrupar(items) {
    var filas = [];
    [].concat.apply([], items.map(trozos)).sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (i) {
      var f = filas[filas.length - 1];
      if (f && Math.abs(f.y - i.y) <= 3) f.it.push(i); else filas.push({ y: i.y, it: [i] });
    });
    filas.forEach(function (f) { f.it.sort(function (a, b) { return a.x - b.x; }); });
    return filas;
  }
  function columnas(f) {
    var col = {}, n = 0;
    f.it.forEach(function (i, p) {
      if (p && /^valor/i.test(i.str) && /^fecha/i.test(f.it[p - 1].str)) return;
      for (var k in COLS) if (!col[k] && COLS[k].test(i.str)) { col[k] = { a: i.x, b: i.x + i.w }; n++; break; }
    });
    return col.fecha && (col.saldo || col.val || col.deb) && n >= 3 ? col : null;
  }
  function distancia(i, col) {
    var a = i.x, b = i.x + (i.w || 0);
    return Math.min(Math.abs(a - col.a), Math.abs(b - col.b), Math.abs((a + b) / 2 - (col.a + col.b) / 2));
  }
  function monto(s) {
    var t = s.trim(), signo = 0;
    if (/^\(.*\)/.test(t) || /-/.test(t) || /(D|DB)$/i.test(t)) signo = -1; else if (/\+|(C|CR)$/i.test(t)) signo = 1;
    return { c: parseInt(t.replace(/\D/g, ''), 10), signo: signo };
  }
  function fechaNorm(s, anio) {
    var meses = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');
    var p = s.toLowerCase().replace('set', 'sep').split(/[\/\-., ]+/).filter(Boolean);
    if (/^[a-z]/.test(p[0])) { var t = p[0]; p[0] = p[1]; p[1] = t; }
    if (p.length === 2) p.push(String(anio));
    if (p[0].length === 4) p.reverse();
    var mes = isNaN(+p[1]) ? meses.indexOf(p[1].slice(0, 3)) + 1 : +p[1];
    var y = p[2].length === 2 ? '20' + p[2] : p[2];
    if (!(mes >= 1 && mes <= 12 && +p[0] >= 1 && +p[0] <= 31)) return '';
    return ('0' + +p[0]).slice(-2) + '/' + ('0' + mes).slice(-2) + '/' + y;
  }
  function leerFecha(it, anio) {
    for (var p = 0; p < 2 && p < it.length; p++) {
      if (p === 1 && !/^\d{1,4}$/.test(it[0].str)) break; // solo se salta un numero de fila u oficina
      var junto = it.slice(p, p + 3).map(function (i) { return i.str; }).join(' ');
      var m = junto.match(FECHA), sinAnio = false;
      if (!m && anio) { m = junto.match(CORTA); sinAnio = !!m; }
      if (!m) continue;
      var fecha = fechaNorm(m[1], anio);
      if (!fecha) continue;
      var partes = m[1].split(' '), n = partes.length, ult = it[p + n - 1];
      var sobra = ult.str.slice(partes[n - 1].length), resto = it.slice(p + n);
      if (sobra) resto.unshift({ str: sobra, x: ult.x, y: ult.y, w: ult.w });
      return { fecha: fecha, sinAnio: sinAnio, resto: resto };
    }
    return null;
  }
  var orden = function (f) { return f.split('/').reverse().join(''); };

  function parsear(paginas, sinEnc) {
    var grupos = paginas.map(agrupar);
    var hayEnc = !sinEnc && grupos.some(function (g) { return g.some(columnas); });
    var col = null, movs = [], saldoAnt = null, sinAnio = 0;
    var anios = paginas.map(function (p) { return p.map(function (i) { return i.str; }).join(' '); }).join(' ').match(/\b20[2-3]\d\b/g) || [];
    var anio = anios.length ? Math.max.apply(null, anios.map(Number)) : 0;
    grupos.forEach(function (filas) {
      var ult = null;
      filas.forEach(function (f) {
        var enc = sinEnc ? null : columnas(f);
        if (enc) { col = enc; ult = null; return; }
        var texto = f.it.map(function (i) { return i.str; }).join(' ');
        if (/saldo\s+(anterior|inicial|al inicio)/i.test(texto)) {
          var ms = f.it.filter(function (i) { return MONTO.test(i.str.trim()); });
          if (ms.length && saldoAnt == null) { var z = monto(ms[ms.length - 1].str); saldoAnt = z.c * (z.signo < 0 ? -1 : 1); }
          ult = null; return;
        }
        if (hayEnc && !col) return; // resumen inicial
        var fd = leerFecha(f.it, anio);
        if (!fd) {
          if (ult && ult.y - f.y <= 14 && !PIE.test(texto) && !f.it.some(function (i) { return MONTO.test(i.str.trim()); })) { ult.m.concepto += ' ' + texto.trim(); ult.y = f.y; }
          else ult = null;
          return;
        }
        var m = { fecha: fd.fecha, doc: '', concepto: [], c: null, signo: 0, saldo: null }, sueltos = [];
        if (fd.sinAnio) sinAnio++;
        fd.resto.forEach(function (i, n) {
          var s = i.str;
          if (/^(\$|US\$|USD|\d{1,2}:\d{2}(:\d{2})?)$/i.test(s)) return;
          if (n === 0 && (FECHA.test(s) || /^\d{2}\/\d{2}$/.test(s))) return; // fecha valor
          var junto = [fd.resto[n - 1], fd.resto[n + 1]].some(function (v) { return v && MONTO.test(v.str); });
          if (/^(DB|CR|N\/?D|N\/?C|-|\+)$/i.test(s) || (junto && /^(D|C)$/i.test(s))) { m.signo = /^(D|DB|N\/?D|-)$/i.test(s) ? -1 : 1; return; }
          if (MONTO.test(s)) {
            if (!col) { sueltos.push(monto(s)); return; }
            var mejor = null, d = 60;
            ['deb', 'cre', 'val', 'saldo'].forEach(function (k2) { if (col[k2] && distancia(i, col[k2]) < d) { d = distancia(i, col[k2]); mejor = k2; } });
            if (mejor) {
              var v = monto(s);
              if (mejor === 'saldo') m.saldo = v.c * (v.signo < 0 ? -1 : 1);
              else if (v.c) { m.c = v.c; m.signo = mejor === 'deb' ? -1 : mejor === 'cre' ? 1 : (v.signo || m.signo); }
              return;
            }
          }
          if (!m.doc && col && col.doc && /\d{3,}/.test(s) && distancia(i, col.doc) < 40) { m.doc = s; return; }
          if (!m.doc && /^\d{5,}$/.test(s)) { m.doc = s; return; }
          if (!FECHA.test(s)) m.concepto.push(s);
        });
        if (!col && sueltos.length) {
          if (sueltos.length > 1) m.saldo = sueltos[sueltos.length - 1].c * (sueltos[sueltos.length - 1].signo < 0 ? -1 : 1);
          var antes = sueltos.length > 1 ? sueltos.slice(0, -1) : sueltos; var x = antes.filter(function (v) { return v.c; }).pop() || antes[0]; m.c = x.c; m.signo = x.signo || m.signo;
        }
        if (m.c == null) { ult = null; return; }
        m.concepto = m.concepto.join(' '); movs.push(m); ult = { m: m, y: f.y };
      });
    });
    // Signo y control contra el saldo corrido
    var asc = !movs.length || orden(movs[0].fecha) <= orden(movs[movs.length - 1].fecha);
    var crono = asc ? movs : movs.slice().reverse(), prev = saldoAnt, noCuadra = 0, sinSigno = 0;
    crono.forEach(function (m) {
      if (prev != null && m.saldo != null) {
        var delta = m.saldo - prev;
        if (!m.signo && Math.abs(delta) === m.c) m.signo = delta < 0 ? -1 : 1;
        else if (delta !== m.signo * m.c) noCuadra++;
      }
      if (!m.signo) sinSigno++;
      prev = m.saldo;
    });
    if (!movs.length && hayEnc) return parsear(paginas, true);
    var n = function (c) { return c == null ? '' : (c / 100).toFixed(2); };
    return {
      noCuadra: noCuadra, sinSigno: sinSigno, sinAnio: sinAnio, total: movs.length,
      filas: [['Fecha', 'Documento', 'Concepto', 'Débito', 'Crédito', 'Saldo']].concat(movs.map(function (m) {
        return [m.fecha, m.doc, m.concepto, m.signo < 0 ? n(m.c) : '', m.signo > 0 ? n(m.c) : '', n(m.saldo)];
      }))
    };
  }

  function muestra(paginas) {
    var claves = /^(fecha|f\.|d[eé]bitos?|cr[eé]ditos?|saldo|valor|monto|concepto|descripci[oó]n|documento|referencia|detalle|oficina|tipo|signo|cargos?|abonos?|ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic|n\/?[dc]|[dc]|usd)$/i;
    return paginas.slice(0, 2).map(function (p, n) {
      return '--- pagina ' + (n + 1) + ' ---\n' + agrupar(p).slice(0, 60).map(function (f) {
        return f.it.map(function (i) {
          var s = claves.test(i.str) ? i.str : i.str.replace(/[0-9]/g, '9').replace(/[A-Za-zÀ-ÿ]/g, 'x');
          return '[' + Math.round(i.x) + ']' + s;
        }).join(' ');
      }).join('\n');
    }).join('\n');
  }
  function descargar(texto) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    a.download = 'formato_pdf_anonimo.txt';
    a.click();
  }

  function cargarLib() {
    var listo = function () {
      var o = window.pdfjsLib.GlobalWorkerOptions;
      if (!o.workerSrc) o.workerSrc = CDN + 'pdf.worker.min.js';
      return window.pdfjsLib;
    };
    if (window.pdfjsLib) return Promise.resolve(listo());
    return new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = CDN + 'pdf.min.js';
      s.onload = function () { ok(listo()); };
      s.onerror = function () { s.remove(); mal(new Error('No se pudo descargar PDF.js; revise la conexión a internet')); };
      document.head.appendChild(s);
    });
  }

  function leer(file) {
    return Promise.all([cargarLib(), file.arrayBuffer()]).then(function (r) {
      // El archivo se procesa en este navegador. isEvalSupported:false evita ejecutar codigo incrustado.
      var tarea = r[0].getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false });
      tarea.onPassword = function (seguir, motivo) {
        var clave = prompt(motivo === 2 ? 'Clave incorrecta. Intente de nuevo:' : 'El PDF tiene clave. Ingrésela:');
        if (clave) seguir(clave); else tarea.destroy();
      };
      return tarea.promise;
    }).then(function (pdf) {
      var ps = [];
      for (var i = 1; i <= pdf.numPages; i++) ps.push(pdf.getPage(i).then(function (p) { return p.getTextContent(); }).then(function (t) {
        return t.items.map(function (x) { return { str: x.str, x: x.transform[4], y: x.transform[5], w: x.width }; });
      }));
      return Promise.all(ps);
    }).then(function (paginas) {
      var vacias = paginas.filter(function (p) { return p.map(function (i) { return i.str; }).join('').trim().length < 20; }).length;
      if (vacias === paginas.length) throw new Error('El PDF es escaneado o una imagen (no tiene texto). Descargue el estado de cuenta desde la banca en línea.');
      var res = parsear(paginas);
      if (!res.total && confirm('No se reconocieron movimientos. ¿Descargar el formato anonimizado para ajustar el lector?')) descargar(muestra(paginas));
      if (!res.total) throw new Error('No se reconocieron movimientos en este formato de PDF. Use el CSV o Excel del banco.');
      res.cabecera = cabecera(paginas[0]);
      var av = [];
      if (res.sinAnio) av.push(res.sinAnio + ' fecha(s) venían sin año y se asumió el más reciente del documento.');
      if (vacias) av.push(vacias + ' página(s) sin texto no se leyeron.');
      if (res.sinSigno) av.push(res.sinSigno + ' movimiento(s) sin poder determinar si son débito o crédito: quedan omitidos.');
      if (res.noCuadra) av.push(res.noCuadra + ' movimiento(s) no cuadran con el saldo corrido.');
      res.aviso = av.length ? 'REVISE antes de conciliar:\n- ' + av.join('\n- ') : '';
      return res;
    });
  }

  var actual = null;
  var limpio = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var idDe = function (c) { return String((c && (c.ident || c.ruc)) || '').trim(); };

  function cabecera(pagina) {
    var out = [], filas = agrupar(pagina || []);
    for (var i = 0; i < filas.length && out.length < 30; i++) {
      var f = filas[i];
      if (columnas(f) || (leerFecha(f.it, 2000) && f.it.some(function (x) { return MONTO.test(x.str); }))) break;
      out.push(f.it.map(function (x) { return x.str; }).join(' '));
    }
    return out.join('\n');
  }

  // estado: ok | distinto (rojo) | sindatos (ambar)
  function evaluar(texto, cli) {
    var t = limpio(texto).replace(/(\d{9})-(\d)\b/g, '$1$2'), id = limpio(idDe(cli));
    var mismo = function (n) { return n === id || (/^\d{10}(001)?$/.test(id) && /^\d{10}(001)?$/.test(n) && n.slice(0, 10) === id.slice(0, 10)); };
    var idOk = (t.match(/\b\d{10}(\d{3})?\b/g) || []).some(mismo);
    var re = /(?:c\.\s?i\.|\bci\b|cedula|identificacion|ruc (?:del )?(?:cliente|titular))[^\d\n]{0,15}(\d{10}(?:\d{3})?)\b/g, m, otro = false;
    while ((m = re.exec(t))) if (!mismo(m[1])) otro = true;
    var lineas = t.split('\n');
    var titular = lineas.filter(function (l) { return /(titular|cliente|nombres?|razon social)\s*:\s*[a-z]{2}/.test(l) && !/(atencion|servicio) al cliente/.test(l); });
    var vacias = /^(del?|las?|los|san|cia|ltda|sas?|compania|sociedad|anonima|cooperativa|banco|comercial)$/;
    var palabras = limpio(cli && (cli.nombre || cli.razonSocial || cli.nom)).split(/[^a-z]+/).filter(function (p) { return p.length > 2 && !vacias.test(p); });
    var donde = ' ' + (titular.length ? titular.join(' ') : t).replace(/[^a-z]+/g, ' ') + ' ';
    var halladas = palabras.filter(function (p) { return donde.indexOf(' ' + p + ' ') >= 0; }).length;
    var nombreOk = palabras.length > 0 && halladas >= Math.min(2, palabras.length);
    if (otro) return 'distinto';
    if (idOk || nombreOk) return 'ok';
    return titular.length ? 'distinto' : 'sindatos';
  }

  function revisar(texto, cli) {
    var e = evaluar(texto, cli);
    actual = { id: idDe(cli), estado: e, bloqueado: e !== 'ok' };
    setTimeout(pintar, 0);
    return actual;
  }
  function bloqueado() {
    var c = null;
    try { c = typeof activeCli !== 'undefined' ? activeCli : window.activeCli; } catch (x) {}
    return !!(actual && actual.bloqueado && idDe(c) === actual.id);
  }
  function esAccion(b) { return /gen|asien|pdf|guard|contab/i.test(b.getAttribute('data-a') || '') || /guardar|asiento|contabiliz|acta/i.test(b.textContent); }
  function pintar() {
    var sec = document.getElementById('sec-cConciliacionFase3');
    if (!sec) return;
    var caja = document.getElementById('jvTitular'), si = bloqueado();
    sec.querySelectorAll('button').forEach(function (b) {
      if (si && esAccion(b) && !b.disabled) { b.disabled = true; b.setAttribute('data-jvb', '1'); }
      else if (!si && b.getAttribute('data-jvb')) { b.disabled = false; b.removeAttribute('data-jvb'); }
    });
    if (!si) { if (caja) caja.remove(); return; }
    if (caja) return;
    var rojo = actual.estado === 'distinto';
    caja = document.createElement('div');
    caja.id = 'jvTitular';
    caja.setAttribute('role', 'alert');
    caja.style.cssText = 'padding:12px;margin:8px 0;border:2px solid;border-radius:8px;font-weight:600;' +
      (rojo ? 'background:#fee2e2;color:#991b1b;border-color:#dc2626' : 'background:#fef3c7;color:#92400e;border-color:#d97706');
    caja.textContent = rojo ? '⛔ ALERTA DE SEGURIDAD: El titular o RUC del estado de cuenta no coincide con el cliente activo'
      : '⚠ No se pudo verificar el titular: el archivo no muestra nombre ni identificación. Guardado bloqueado.';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'margin-left:10px;font-size:11px;text-decoration:underline';
    btn.textContent = rojo ? 'Autorizar ensayo de auditoría' : 'Confirmar que es de este cliente';
    btn.onclick = function () {
      var p = rojo ? '¿Autorizar SOLO como ensayo con un cliente de laboratorio sin datos reales?' : '¿Revisó el archivo y confirma que pertenece al cliente activo?';
      if (!confirm(p)) return;
      actual.bloqueado = false;
      if (typeof window.bit === 'function') window.bit(rojo ? 'Autorizó ensayo de auditoría' : 'Confirmó titular de extracto', actual.id);
      pintar();
      var v = sec.querySelector('[data-f="ventana"]');
      if (v) v.dispatchEvent(new Event('change', { bubbles: true })); // recalcula y ejecuta el puente
    };
    caja.appendChild(btn);
    sec.insertBefore(caja, sec.firstChild);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('#sec-cConciliacionFase3 button');
      if (b && b.parentNode.id !== 'jvTitular' && bloqueado() && esAccion(b)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
    new MutationObserver(pintar).observe(document.documentElement, { childList: true, subtree: true });
  }
  window.JV_TITULAR = { revisar: revisar, evaluar: evaluar, bloqueado: bloqueado };

  window.JV_PDF = { leer: leer, parsear: parsear };
})();
