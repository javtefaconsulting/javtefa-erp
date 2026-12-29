/* Retenciones unificadas (contData + compSRI 07). Solo lectura. */
(function modulo() {
  'use strict';
  var sentido = 'T', base = null;
  var n = function (v) { var x = Number(v); return isFinite(x) ? x : 0; };
  var dig = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var iso = function (v) {
    var s = String(v || ''), m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? m[3] + '-' + m[2] + '-' + m[1] : s.slice(0, 10);
  };
  var clave = function (o) { var c = dig(o.claveAcceso || o.clave); return c.length === 49 ? c : ''; };
  var rucDe = function (o) { return dig(o.ruc || o.rucProv || o.rucEmisor || o.rucSujeto || o.rucCliente || o.identificacion); };
  var excluido = function (o) { return !!o.personal || /ANULAD/i.test(o.estado || ''); };

  function deContable(r) {
    var t = String(r.tipo || ''), isd = 0, renta = n(r.retRenta), iva = n(r.retIva);
    if (r.impuesto === 'ISD') { isd = n(r.retIsd) || renta || n(r.totalRet); renta = 0; iva = 0; }
    else isd = n(r.retIsd);
    var otro = renta || iva || isd ? 0 : n(r.totalRet);
    return {
      fecha: iso(r.fecha), num: r.numComp || r.numero || r.num || '', ruc: rucDe(r), clave: clave(r),
      tercero: r.razonSocial || r.proveedor || r.cliente || '',
      sentido: /recib|venta|client/i.test(t) ? 'R' : /emit|compra|proveed/i.test(t) ? 'E' : '',
      renta: renta, iva: iva, isd: isd, otro: otro, excluir: excluido(r), id: r.id
    };
  }

  function deSRI(x) {
    var o = {
      fecha: iso(x.fecha), num: x.num || x.numero || '', ruc: rucDe(x), clave: clave(x),
      tercero: x.razonSocial || x.emisor || x.proveedor || x.sujeto || x.cliente || '',
      sentido: x.rol === 'R' || x.rol === 'E' ? x.rol : '',
      renta: 0, iva: 0, isd: 0, otro: 0, excluir: excluido(x)
    };
    (x.ret || []).forEach(function (f) {
      var k = { '1': 'renta', '2': 'iva', '6': 'isd' }[String(f.codigo)] || 'otro';
      o[k] += n(f.valor);
    });
    return o;
  }

  var total = function (o) { return o.renta + o.iva + o.isd + o.otro; };

  function unificar() {
    var cli = activeCli || {};
    var cont = ((cli.contData || {}).retenciones || []).map(deContable);
    var usados = [], filas = [], omitidas = 0, vistas = {};
    (cli.compSRI || []).filter(function (x) { return String(x.codDoc) === '07'; }).forEach(function (x) {
      var s = deSRI(x);
      var llave = s.clave || [s.sentido, s.ruc, dig(s.num), s.fecha].join('|');
      if (dig(s.num) || s.clave) { if (vistas[llave]) return; vistas[llave] = true; }
      var pares = cont.filter(function (c) {
        if (usados.indexOf(c) >= 0) return false;
        if (s.clave && c.clave) return s.clave === c.clave;
        return !!(dig(s.num) && s.ruc && c.ruc) && dig(s.num) === dig(c.num) && s.fecha === c.fecha &&
          s.ruc === c.ruc && (!c.sentido || !s.sentido || c.sentido === s.sentido);
      });
      usados = usados.concat(pares);
      if (s.excluir || pares.some(function (c) { return c.excluir; })) { omitidas++; return; }
      s.origen = 'SRI';
      if (pares.length) {
        s.origen = 'SRI + Contable';
        s.id = pares[0].id;
        if (!s.tercero) s.tercero = pares[0].tercero;
        var suma = pares.reduce(function (a, c) { return a + total(c); }, 0);
        if (Math.abs(suma - total(s)) > 0.01) s.aviso = 'Contable difiere: ' + suma.toFixed(2);
      }
      filas.push(s);
    });
    cont.forEach(function (c) {
      if (usados.indexOf(c) >= 0) return;
      if (c.excluir) { omitidas++; return; }
      c.origen = 'Contable';
      if (filas.some(function (s) { return s.origen === 'SRI' && dig(c.num) && dig(s.num) === dig(c.num) && s.fecha === c.fecha; })) c.aviso = 'Posible duplicado: revisar';
      filas.push(c);
    });
    return { filas: filas, omitidas: omitidas };
  }

  function pintar(panel) {
    var desde = (document.getElementById('retDesde') || {}).value || '';
    var hasta = (document.getElementById('retHasta') || {}).value || '';
    var u = unificar();
    var lista = u.filas.filter(function (f) {
      return (!desde || f.fecha >= desde) && (!hasta || f.fecha <= hasta) && (sentido === 'T' || f.sentido === sentido);
    }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
    var nombre = { R: 'Recibida', E: 'Emitida', '': 'Sin dato' };
    var bloque = function (titulo, s) {
      var l = lista.filter(function (f) { return f.sentido === s; });
      if (!l.length) return '';
      var sum = function (k) { return l.reduce(function (a, f) { return a + f[k]; }, 0).toFixed(2); };
      return '<p class="text-sm"><b>' + titulo + ' (' + l.length + '):</b> Renta $' + sum('renta') + ' · IVA $' + sum('iva') +
        ' · ISD $' + sum('isd') + (n(sum('otro')) ? ' · Sin clasificar $' + sum('otro') : '') + '</p>';
    };
    var boton = function (v, t) {
      return '<button type="button" class="btn btn-sm ' + (sentido === v ? 'btn-n' : 'btn-o') + '" data-sentido="' + v + '">' + t + '</button> ';
    };
    var acciones = function (f) {
      if (f.id == null || !isFinite(Number(f.id))) return '';
      var id = Number(f.id);
      return '<button class="btn btn-o btn-sm" onclick="previewRetencion(' + id + ')"><i class="fas fa-eye"></i></button> ' +
        '<button class="btn btn-d btn-sm" title="Elimina solo el registro contable" onclick="if(confirm(\'¿Eliminar el registro contable?\'))delRetencion(' + id + ')"><i class="fas fa-trash"></i></button>';
    };
    panel.innerHTML = '<div class="mb-2">' + boton('T', 'Todas') + boton('R', 'Recibidas') + boton('E', 'Emitidas') + '</div>' +
      bloque('Recibidas', 'R') + bloque('Emitidas', 'E') + bloque('Sin sentido definido', '') +
      (u.omitidas ? '<p class="text-xs">Excluidas por anuladas o personales: ' + u.omitidas + '</p>' : '') +
      '<div style="overflow-x:auto"><table style="width:100%"><thead><tr><th>Fecha</th><th>Sentido</th><th>Número</th><th>Tercero</th>' +
      '<th>Renta</th><th>IVA</th><th>ISD</th><th>Total</th><th>Origen</th><th></th></tr></thead><tbody>' +
      (lista.map(function (f) {
        return '<tr><td>' + esc(f.fecha) + '</td><td><span class="badge">' + nombre[f.sentido] + '</span></td><td>' + esc(f.num) +
          '</td><td>' + esc(f.tercero || f.ruc) + '</td><td>' + f.renta.toFixed(2) + '</td><td>' + f.iva.toFixed(2) + '</td><td>' +
          f.isd.toFixed(2) + '</td><td>' + total(f).toFixed(2) + '</td><td>' + f.origen +
          (f.aviso ? '<br><small>⚠ ' + esc(f.aviso) + '</small>' : '') + '</td><td>' + acciones(f) + '</td></tr>';
      }).join('') || '<tr><td colspan="10">Sin retenciones para este filtro.</td></tr>') + '</tbody></table></div>';
    panel.onclick = function (e) {
      var b = e.target.closest('[data-sentido]');
      if (b) { sentido = b.getAttribute('data-sentido'); pintar(panel); }
    };
  }

  function envolver() {
    if (typeof window.rRet !== 'function' || window.rRet.unificada) return;
    base = window.rRet;
    window.rRet = function () {
      // Observa dónde escribe la pantalla original, para colocar ahí el conjunto unificado
      var obs = new MutationObserver(function () {});
      obs.observe(document.body, { childList: true, subtree: true });
      var res = base.apply(this, arguments);
      var cambios = obs.takeRecords();
      obs.disconnect();
      try {
        var destinos = cambios.map(function (c) { return c.target; }).filter(function (t) {
          return t.isConnected && t !== document.body && t.id !== 'retUnificadas' && !t.closest('#retUnificadas');
        }).sort(function (a, b) { return b.textContent.length - a.textContent.length; });
        var panel = document.getElementById('retUnificadas');
        var destino = destinos[0];
        if (destino) {
          destino = destino.closest('table') || destino;
          if (!panel) { panel = document.createElement('div'); panel.id = 'retUnificadas'; panel.className = 'panel mb-4'; }
          destino.parentNode.insertBefore(panel, destino.nextSibling);
          // Se oculta la tabla anterior solo si no contiene los filtros de fecha
          if (!destino.querySelector('#retDesde, #retHasta, input, select')) destino.style.display = 'none';
        }
        if (panel) pintar(panel);
        else console.warn('[retenciones-unificadas] No se detectó dónde dibuja rRet()');
      } catch (e) { console.error('[retenciones-unificadas]', e); }
      return res;
    };
    window.rRet.unificada = true;
    console.log('[retenciones-unificadas] activo');
  }

  if (document.readyState === 'complete') envolver();
  else window.addEventListener('load', envolver);
})();
