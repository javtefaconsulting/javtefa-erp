/* JAVTEFA ERP (Ecuador) - grafico-resumen-pro.js
   Rediseño ejecutivo del gráfico Ventas $ vs Compras $ en Resumen del Cliente. */
(function () {
  'use strict';

  if (window.__JV_GRAFICO_PRO__) return;
  window.__JV_GRAFICO_PRO__ = true;

  var COL_VENTAS = '#0F294A';
  var COL_COMPRAS = '#D4AF37';
  var MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var PERIODOS = [
    { id: 'mensual', nombre: 'Mensual' },
    { id: 'bimensual', nombre: 'Bimensual' },
    { id: 'trimestral', nombre: 'Trimestral' },
    { id: 'semestral', nombre: 'Semestral' },
    { id: 'anual', nombre: 'Anual' }
  ];
  var STEP = { mensual: 1, bimensual: 2, trimestral: 3, semestral: 6 };
  var PREF = { mensual: '', bimensual: 'B', trimestral: 'T', semestral: 'S' };

  var state = { year: null, period: 'mensual', yearsKey: '' };
  var ui = null;          // referencias al DOM propio
  var lastSig = '';
  var lastW = 0;
  var hitAreas = [];
  var ro = null;

  /* ---------- utilidades ---------- */
  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function docTotal(d) {
    if (!d) return 0;
    if (d.total !== undefined && d.total !== null && d.total !== '') return num(d.total);
    return num(d.subtotal) + num(d.iva);
  }

  function parseFecha(f) {
    if (!f) return null;
    if (f instanceof Date) return isNaN(f) ? null : { y: f.getFullYear(), m: f.getMonth() };
    var s = String(f).trim(), m;
    if ((m = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/.exec(s))) return { y: +m[1], m: +m[2] - 1 };
    if ((m = /^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/.exec(s))) return { y: +m[3], m: +m[2] - 1 };
    return null;
  }

  function fmtUSD(v, dec) {
    var neg = v < 0;
    var s = Math.abs(v).toLocaleString('en-US', {
      minimumFractionDigits: dec === undefined ? 2 : dec,
      maximumFractionDigits: dec === undefined ? 2 : dec
    });
    return (neg ? '-$' : '$') + s;
  }

  function fmtEje(v) {
    var a = Math.abs(v);
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(a % 1e6 ? 1 : 0) + 'M';
    if (a >= 1e4) return '$' + Math.round(v / 1e3) + 'k';
    if (a >= 1e3) return '$' + (v / 1e3).toFixed(v % 1e3 ? 1 : 0) + 'k';
    return '$' + Math.round(v);
  }

  function getCliActivo() {
    try {
      if (typeof window.getCli === 'function') {
        var c = window.getCli();
        if (c) return c;
      }
    } catch (e) { /* ignorar */ }
    return window.activeCli || null;
  }

  function getDocs(cli) {
    if (!cli) return { ventas: [], compras: [] };
    var cd = cli.contData || {};
    return {
      ventas: Array.isArray(cd.ventas) ? cd.ventas : (Array.isArray(cli.ventas) ? cli.ventas : []),
      compras: Array.isArray(cd.compras) ? cd.compras : (Array.isArray(cli.compras) ? cli.compras : [])
    };
  }

  function visible(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  /* ---------- localizar elementos del DOM ---------- */
  function findBtnReset(root) {
    var btns = (root || document).querySelectorAll('button, a, input[type="button"]');
    for (var i = 0; i < btns.length; i++) {
      var t = (btns[i].textContent || btns[i].value || '').toLowerCase();
      if (t.indexOf('reset transacciones') !== -1 && visible(btns[i])) return btns[i];
    }
    return null;
  }

  function findSeccion() {
    var sec = document.getElementById('sec-cRes');
    if (sec && visible(sec)) return sec;
    var btn = findBtnReset(document);
    if (!btn) return null;
    return btn.closest('[id^="sec-"], section') || btn.parentElement;
  }

  function findCanvasViejo(sec) {
    var cs = sec.querySelectorAll('canvas');
    for (var i = 0; i < cs.length; i++) {
      if (ui && ui.root.contains(cs[i])) continue;
      if (cs[i].hasAttribute('data-jv-pro')) continue;
      return cs[i];
    }
    return null;
  }

  function ocultarViejo(canvas, btn) {
    var p = canvas.parentElement, objetivo = canvas;
    while (p && p !== document.body) {
      var cs = getComputedStyle(p);
      var scroll = /(auto|scroll)/.test(cs.overflowX);
      if (btn && p.contains(btn)) break;
      if (scroll) { objetivo = p; break; }
      p = p.parentElement;
    }
    objetivo.style.setProperty('display', 'none', 'important');
    canvas.style.setProperty('display', 'none', 'important');
    return objetivo;
  }

  /* ---------- montaje ---------- */
  function montar(sec) {
    var canvasViejo = findCanvasViejo(sec);
    var btn = findBtnReset(sec);
    if (!canvasViejo && !btn) return false;

    var ancla = null;
    if (canvasViejo) ancla = ocultarViejo(canvasViejo, btn);

    var root = document.createElement('div');
    root.setAttribute('data-jv-pro-root', '1');
    root.style.cssText = 'width:100%;max-width:100%;box-sizing:border-box;overflow:hidden;' +
      'background:#fff;border:1px solid #e3e8ef;border-radius:12px;padding:14px 16px;margin:8px 0 12px;' +
      'font-family:inherit;color:#1f2a3a;';

    var css = document.createElement('style');
    css.textContent =
      '[data-jv-pro-root] select{font:inherit;font-size:13px;padding:6px 28px 6px 10px;border:1px solid #c9d2df;' +
      'border-radius:8px;background:#fff;color:#0F294A;cursor:pointer;outline:none}' +
      '[data-jv-pro-root] select:focus{border-color:#D4AF37;box-shadow:0 0 0 2px rgba(212,175,55,.25)}' +
      '[data-jv-pro-root] label{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;' +
      'color:#5b6b82;display:flex;flex-direction:column;gap:4px}';
    root.appendChild(css);

    var head = document.createElement('div');
    head.style.cssText = 'display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px;';
    var titulo = document.createElement('div');
    titulo.innerHTML = '<div style="font-size:16px;font-weight:700;color:#0F294A">Ventas $ vs. Compras $</div>' +
      '<div data-jv-sub style="font-size:12px;color:#5b6b82;margin-top:2px"></div>';
    var filtros = document.createElement('div');
    filtros.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;';

    var lblY = document.createElement('label');
    lblY.textContent = 'Año Fiscal';
    var selY = document.createElement('select');
    lblY.appendChild(selY);

    var lblP = document.createElement('label');
    lblP.textContent = 'Periodicidad';
    var selP = document.createElement('select');
    PERIODOS.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id; o.textContent = p.nombre;
      selP.appendChild(o);
    });
    selP.value = state.period;
    lblP.appendChild(selP);

    filtros.appendChild(lblY);
    filtros.appendChild(lblP);
    head.appendChild(titulo);
    head.appendChild(filtros);
    root.appendChild(head);

    var leyenda = document.createElement('div');
    leyenda.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 22px;' +
      'margin:12px 0 6px;font-size:13px;font-weight:600;';
    leyenda.innerHTML =
      '<span style="display:inline-flex;align-items:center;gap:7px"><i style="width:14px;height:14px;border-radius:3px;background:' +
      COL_VENTAS + ';display:inline-block"></i>Ventas $</span>' +
      '<span style="display:inline-flex;align-items:center;gap:7px"><i style="width:14px;height:14px;border-radius:3px;background:' +
      COL_COMPRAS + ';display:inline-block"></i>Compras $</span>';
    root.appendChild(leyenda);

    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;height:340px;';
    var cv = document.createElement('canvas');
    cv.setAttribute('data-jv-pro', '1');
    cv.style.cssText = 'display:block;width:100%;height:100%;';
    var tip = document.createElement('div');
    tip.style.cssText = 'position:absolute;display:none;pointer-events:none;z-index:5;background:#0F294A;color:#fff;' +
      'padding:9px 12px;border-radius:8px;font-size:12px;line-height:1.55;box-shadow:0 6px 18px rgba(15,41,74,.3);' +
      'border-left:3px solid #D4AF37;white-space:nowrap;';
    wrap.appendChild(cv);
    wrap.appendChild(tip);
    root.appendChild(wrap);

    // Inserción: después del contenedor viejo, o antes del botón Reset
    if (ancla && ancla.parentNode) {
      ancla.parentNode.insertBefore(root, ancla.nextSibling);
    } else if (btn && btn.parentNode) {
      btn.parentNode.insertBefore(root, btn);
    } else {
      sec.appendChild(root);
    }

    ui = { root: root, sec: sec, canvas: cv, wrap: wrap, tip: tip, selY: selY, selP: selP,
      sub: root.querySelector('[data-jv-sub]'), ancla: ancla, canvasViejo: canvasViejo };

    selY.addEventListener('change', function () { state.year = selY.value; render(); });
    selP.addEventListener('change', function () { state.period = selP.value; render(); });

    cv.addEventListener('mousemove', onMove);
    cv.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
    cv.addEventListener('touchstart', onMove, { passive: true });
    cv.addEventListener('touchmove', onMove, { passive: true });

    if (ro) ro.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () {
        if (ui && Math.round(ui.wrap.clientWidth) !== lastW) render();
      });
      ro.observe(wrap);
    }
    return true;
  }

  /* ---------- datos ---------- */
  function actualizarAnios(docs) {
    var set = {};
    docs.ventas.concat(docs.compras).forEach(function (d) {
      var f = parseFecha(d && d.fecha);
      if (f) set[f.y] = true;
    });
    var years = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    var key = 'k' + years.join(',');
    /* 2025, 2026 y 2027 siempre disponibles; el año por defecto sigue siendo el último con datos */
    var opciones = years.slice();
    [2025, 2026, 2027].forEach(function (y) { if (!set[y]) opciones.push(y); });
    opciones.sort(function (a, b) { return a - b; });
    if (key !== state.yearsKey) {
      state.yearsKey = key;
      ui.selY.innerHTML = '';
      opciones.forEach(function (y) {
        var o = document.createElement('option');
        o.value = String(y); o.textContent = String(y);
        ui.selY.appendChild(o);
      });
      var oa = document.createElement('option');
      oa.value = 'all'; oa.textContent = 'Todos los años';
      ui.selY.appendChild(oa);
      if (!state.year || (state.year !== 'all' && opciones.indexOf(+state.year) < 0)) {
        state.year = years.length ? String(years[years.length - 1]) : 'all';
      }
    }
    ui.selY.value = state.year;
    return years;
  }

  function agrupar(docs, years) {
    var etiquetas = [], v = [], c = [], i;
    var filtroAnio = state.year === 'all' ? null : +state.year;

    function sumar(lista, arr, idxFn) {
      lista.forEach(function (d) {
        var f = parseFecha(d && d.fecha);
        if (!f) return;
        if (filtroAnio !== null && f.y !== filtroAnio) return;
        var idx = idxFn(f);
        if (idx >= 0 && idx < arr.length) arr[idx] += docTotal(d);
      });
    }

    if (state.period === 'anual') {
      var ys = filtroAnio !== null ? [filtroAnio] : years;
      ys.forEach(function (y) { etiquetas.push(String(y)); v.push(0); c.push(0); });
      var ix = function (f) { return ys.indexOf(f.y); };
      sumar(docs.ventas, v, ix);
      sumar(docs.compras, c, ix);
    } else {
      var paso = STEP[state.period];
      var n = 12 / paso;
      for (i = 0; i < n; i++) {
        etiquetas.push(paso === 1 ? MESES[i] : PREF[state.period] + (i + 1));
        v.push(0); c.push(0);
      }
      var ixp = function (f) { return Math.floor(f.m / paso); };
      sumar(docs.ventas, v, ixp);
      sumar(docs.compras, c, ixp);
    }
    return { labels: etiquetas, ventas: v, compras: c };
  }

  function nice(max) {
    if (max <= 0) return { max: 100, step: 25 };
    var exp = Math.pow(10, Math.floor(Math.log10(max / 4)));
    var f = (max / 4) / exp;
    var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    var step = nf * exp;
    return { max: Math.ceil(max / step) * step, step: step };
  }

  /* ---------- dibujo ---------- */
  function rectRedondeado(ctx, x, y, w, h, r) {
    if (h <= 0) return;
    r = Math.min(r, w / 2, h);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  }

  function dibujar(datos) {
    var cv = ui.canvas, wrap = ui.wrap;
    var W = Math.max(240, Math.floor(wrap.clientWidth));
    var H = Math.max(220, Math.floor(wrap.clientHeight));
    lastW = Math.round(wrap.clientWidth);
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var txt = '#5b6b82', grid = 'rgba(120,135,155,.22)';
    var fs = W < 420 ? 10 : 12;
    var maxV = Math.max.apply(null, datos.ventas.concat(datos.compras).concat([0]));
    var esc = nice(maxV);

    ctx.font = fs + 'px ' + (getComputedStyle(ui.root).fontFamily || 'sans-serif');
    var wEje = 0, t;
    for (t = 0; t <= esc.max + 1e-9; t += esc.step) wEje = Math.max(wEje, ctx.measureText(fmtEje(t)).width);
    var padL = Math.ceil(wEje) + 14, padR = 12, padT = 12, padB = 30;
    var pw = W - padL - padR, ph = H - padT - padB;

    // Rejilla + eje Y
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (t = 0; t <= esc.max + 1e-9; t += esc.step) {
      var y = Math.round(padT + ph - (t / esc.max) * ph) + 0.5;
      ctx.strokeStyle = t === 0 ? 'rgba(90,105,125,.55)' : grid;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = txt;
      ctx.fillText(fmtEje(t), padL - 8, y);
    }

    // Barras
    var n = datos.labels.length;
    var gw = pw / n;
    var bw = Math.max(6, Math.min(gw * 0.34, 42));
    var gap = Math.max(2, bw * 0.12);
    hitAreas = [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var i = 0; i < n; i++) {
      var cx = padL + gw * i + gw / 2;
      var hv = (datos.ventas[i] / esc.max) * ph;
      var hc = (datos.compras[i] / esc.max) * ph;
      ctx.fillStyle = COL_VENTAS;
      rectRedondeado(ctx, cx - bw - gap / 2, padT + ph - hv, bw, hv, 4);
      ctx.fillStyle = COL_COMPRAS;
      rectRedondeado(ctx, cx + gap / 2, padT + ph - hc, bw, hc, 4);
      ctx.fillStyle = txt;
      ctx.fillText(datos.labels[i], cx, padT + ph + 9);
      hitAreas.push({ x0: padL + gw * i, x1: padL + gw * (i + 1), cx: cx, i: i });
    }
    ui.datos = datos;
    ui.padT = padT;
  }

  /* ---------- tooltip ---------- */
  function onMove(ev) {
    if (!ui || !ui.datos || !hitAreas.length) return;
    var pt = ev.touches ? ev.touches[0] : ev;
    var r = ui.canvas.getBoundingClientRect();
    var x = pt.clientX - r.left, y = pt.clientY - r.top;
    var h = null;
    for (var k = 0; k < hitAreas.length; k++) {
      if (x >= hitAreas[k].x0 && x < hitAreas[k].x1) { h = hitAreas[k]; break; }
    }
    var tip = ui.tip;
    if (!h) { tip.style.display = 'none'; return; }
    var d = ui.datos, i = h.i;
    var dif = d.ventas[i] - d.compras[i];
    tip.innerHTML =
      '<div style="font-weight:700;margin-bottom:3px;color:#D4AF37">' + d.labels[i] +
      (state.period !== 'anual' && state.year !== 'all' ? ' ' + state.year : '') + '</div>' +
      '<div>Ventas $: <b>' + fmtUSD(d.ventas[i]) + '</b></div>' +
      '<div>Compras $: <b>' + fmtUSD(d.compras[i]) + '</b></div>' +
      '<div style="border-top:1px solid rgba(255,255,255,.25);margin-top:3px;padding-top:3px">Diferencia $: <b style="color:' +
      (dif >= 0 ? '#7ee2a8' : '#ff9b9b') + '">' + fmtUSD(dif) + '</b></div>';
    tip.style.display = 'block';
    var tw = tip.offsetWidth, th = tip.offsetHeight, W = ui.wrap.clientWidth;
    var left = h.cx + 14;
    if (left + tw > W) left = h.cx - tw - 14;
    if (left < 0) left = Math.max(0, Math.min(W - tw, x - tw / 2));
    var top = Math.max(0, Math.min(y - th / 2, ui.wrap.clientHeight - th));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  /* ---------- ciclo principal ---------- */
  function firma(docs, cli) {
    var sv = 0, sc = 0;
    docs.ventas.forEach(function (d) { sv += docTotal(d); });
    docs.compras.forEach(function (d) { sc += docTotal(d); });
    var id = cli ? (cli.id || cli.ruc || cli.nombre || '') : '';
    return [id, docs.ventas.length, docs.compras.length, sv.toFixed(2), sc.toFixed(2),
      state.year, state.period].join('|');
  }

  function render() {
    if (!ui) return;
    var cli = getCliActivo();
    var docs = getDocs(cli);
    var years = actualizarAnios(docs);
    var datos = agrupar(docs, years);
    dibujar(datos);
    var nom = cli ? (cli.nombre || cli.razonSocial || cli.name || '') : '';
    ui.sub.textContent = (nom ? nom + ' · ' : '') + 'Valores en USD · ' +
      (state.year === 'all' ? 'Todos los años' : 'Año fiscal ' + state.year);
    lastSig = firma(docs, cli);
    /* Emite 'jv:anio-fiscal' al fijarse o cambiar el año (incluye el año por defecto de la primera carga). */
    var clave = (cli ? (cli.id || cli.ruc || '') : '') + '|' + state.year;
    if (state.emit !== clave) {
      state.emit = clave;
      try { window.dispatchEvent(new CustomEvent('jv:anio-fiscal', { detail: { anio: window.JVAnioFiscal() } })); } catch (e) {}
    }
  }

  function ciclo() {
    var sec = findSeccion();
    if (!sec) return;

    // Verifica que nuestro contenedor siga en el DOM de la sección activa
    if (ui && (!document.body.contains(ui.root) || !sec.contains(ui.root))) {
      if (ro) ro.disconnect();
      ui = null;
    }
    if (!ui) {
      if (!montar(sec)) return;
      render();
      return;
    }
    if (!visible(ui.root)) return;

    // Mantener oculto el canvas anterior si la app lo vuelve a mostrar/crear
    var viejo = findCanvasViejo(sec);
    if (viejo) {
      var btn = findBtnReset(sec);
      ocultarViejo(viejo, btn);
    }

    var cli = getCliActivo();
    var docs = getDocs(cli);
    if (firma(docs, cli) !== lastSig || Math.round(ui.wrap.clientWidth) !== lastW) render();
  }

  function iniciar() {
    ciclo();
    setInterval(ciclo, 1000);
    window.addEventListener('resize', function () { if (ui) render(); });
    window.addEventListener('hashchange', function () { setTimeout(ciclo, 150); });
    document.addEventListener('click', function () { setTimeout(ciclo, 250); }, true);
  }

  /* Año fiscal elegido en el selector del gráfico (número, o null si es «Todos los años»). Lo consumen Umbrales LRTI y Recalcular. */
  window.JVAnioFiscal = function () { return state.year && state.year !== 'all' ? +state.year : null; };

  window.JVGraficoResumenPro = { refrescar: function () { lastSig = ''; ciclo(); } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
