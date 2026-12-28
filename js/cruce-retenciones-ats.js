/* js/cruce-retenciones-ats.js · Bloque 2: cruce compras vs retenciones emitidas (07) y pre-validador ATS.
   Solo lectura sobre contData. No redefine funciones existentes: usa window.generarATSXML. */
(function () {
  'use strict';
  if (window.JV_CRUCE_ATS) return;
  var P = null;
  fetch(window.JAVTEFA_PARAMS_URL || 'parametros_sri.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) { P = j.tributario_sri || null; })
    .catch(function (e) { console.warn('Cruce ATS: parámetros no cargados', e); });

  function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function c(x) { return Math.round((+x || 0) * 100); }
  function fm(n) { return (n / 100).toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (k) { return '&#' + k.charCodeAt(0) + ';'; }); }
  function cliente() { try { return typeof activeCli !== 'undefined' ? activeCli : null; } catch (e) { return null; } }
  function esCliente() { try { return typeof curRole !== 'undefined' && curRole === 'CLIENT'; } catch (e) { return false; } }

  /* Tabla del ejercicio: JSON (tabla_retenciones_fuente.por_ejercicio.AAAA = [{cod,pct}]) o catálogo del ERP */
  function tabla(anio) {
    var t = P && P.tabla_retenciones_fuente, l = t && t.activo === true && t.por_ejercicio && t.por_ejercicio[anio];
    var m = {}, lista = l || window.RETENCIONES_IR || [];
    if (Array.isArray(lista)) lista.forEach(function (x) { if (x && x.cod != null && x.pct != null) m[x.cod] = +x.pct; });
    return { m: m, fuente: l ? 'parametros_sri.json ' + anio : 'catálogo del ERP (no verificado para ' + anio + ')' };
  }

  function cruce(cli, per) {
    var d = cli.contData || {}, t = tabla(per.slice(0, 4)), filas = [], usados = {};
    var rets = (d.compSRI || []).filter(function (x) { return x.codDoc === '07' && x.rol === 'E'; });
    (d.compras || []).forEach(function (k) {
      if (!k || String(k.fecha).slice(0, 7) !== per) return;
      var rec = dig(k.idReceptor);
      if (rec ? rec !== dig(cli.ruc || cli.ident) : k.clasificacion !== 'NEGOCIO') return;
      var ref = (k.num || 's/n') + ' · ' + (k.provIdent || ''), lineas = [], msgs = [];
      rets.forEach(function (r) {
        if (dig(r.idTercero).slice(0, 10) !== dig(k.provIdent).slice(0, 10)) return;
        (r.ret || []).forEach(function (f) {
          if (dig(f.sustento) && dig(f.sustento) === dig(k.num)) { lineas.push(f); usados[r.clave] = 1; }
        });
      });
      if (!lineas.length) msgs.push('Sin comprobante de retención 07 emitido (verifique si aplica)');
      else {
        var renta = 0;
        lineas.forEach(function (f) {
          if (String(f.codigo) !== '1') return;
          renta += c(f.valor);
          var pct = t.m[f.codRet];
          if (pct === undefined) msgs.push('Código ' + f.codRet + ' sin porcentaje en la tabla');
          else if (Math.abs(Math.round(c(f.base) * pct / 100) - c(f.valor)) > 1)
            msgs.push('Cód. ' + f.codRet + ': XML ' + fm(c(f.valor)) + ' vs calculado ' + fm(Math.round(c(f.base) * pct / 100)) + ' (' + pct + '%)');
        });
        if (Math.abs(renta - c(k.retRenta)) > 1) msgs.push('Renta en compra ' + fm(c(k.retRenta)) + ' vs XML ' + fm(renta));
      }
      if (msgs.length) filas.push(ref + ': ' + msgs.join('; '));
    });
    rets.forEach(function (r) {
      if (String(r.fecha).slice(0, 7) === per && !usados[r.clave]) filas.push('Retención ' + r.num + ' sin compra del mes que la respalde');
    });
    return { filas: filas, fuente: t.fuente };
  }

  function cedulaOk(id) {
    if (!/^\d{10}$/.test(id)) return false;
    var s = 0; for (var i = 0; i < 9; i++) { var v = +id[i] * (i % 2 ? 1 : 2); s += v > 9 ? v - 9 : v; }
    return (10 - s % 10) % 10 === +id[9];
  }
  function validarXML(xml) {
    var doc = new DOMParser().parseFromString(xml, 'text/xml'), err = [];
    if (doc.getElementsByTagName('parsererror').length) return ['XML mal formado'];
    function tx(n, tag) { var e = n.getElementsByTagName(tag)[0]; return e ? e.textContent.trim() : ''; }
    var compras = Array.prototype.slice.call(doc.getElementsByTagName('detalleCompras'));
    if (!compras.length) err.push('El XML no contiene compras');
    var iva = +(P && P.iva_general) || 15; if (iva < 1) iva *= 100;
    compras.forEach(function (n, i) {
      var id = tx(n, 'idProv'), tp = tx(n, 'tpIdProv'), aut = tx(n, 'autorizacion');
      var ref = 'Compra ' + (i + 1) + ' (' + id + ', ' + tx(n, 'secuencial') + '): ';
      if (tp === '01' && !/^(0[1-9]|1\d|2[0-4]|30)\d{8}(?!000)\d{3}$/.test(id)) err.push(ref + 'RUC con estructura inválida');
      if (tp === '02' && !cedulaOk(id)) err.push(ref + 'cédula inválida');
      if ([10, 37, 49].indexOf(aut.length) < 0 || /\D/.test(aut)) err.push(ref + 'autorización debe tener 10, 37 o 49 dígitos');
      var grav = c(tx(n, 'baseImpGrav')), mIva = c(tx(n, 'montoIva'));
      if (Math.abs(Math.round(grav * iva / 100) - mIva) > 2) err.push(ref + 'IVA ' + fm(mIva) + ' no cuadra con base gravada ' + fm(grav) + ' al ' + iva + '% (revise si hay otra tarifa)');
      var total = grav + c(tx(n, 'baseImponible')) + c(tx(n, 'baseNoGraIva')) + c(tx(n, 'baseImpExe')), air = 0;
      Array.prototype.forEach.call(n.getElementsByTagName('detalleAir'), function (a) {
        var b = c(tx(a, 'baseImpAir')); air += b;
        if (Math.abs(Math.round(b * (+tx(a, 'porcentajeAir') || 0) / 100) - c(tx(a, 'valRetAir'))) > 1) err.push(ref + 'retención ' + tx(a, 'codRetAir') + ' no cuadra con su base y porcentaje');
      });
      if (air > total + 1) err.push(ref + 'base de retención ' + fm(air) + ' supera las bases de la compra ' + fm(total));
    });
    return err;
  }

  function abrir() {
    var cli = cliente();
    if (!cli || esCliente()) return alert(cli ? 'Función exclusiva del contador' : 'Seleccione un cliente');
    var v = document.createElement('div');
    v.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:99999;display:flex;align-items:center;justify-content:center';
    v.innerHTML = '<div style="background:#fff;color:#0F294A;width:min(760px,94vw);max-height:88vh;overflow:auto;padding:20px;border-radius:12px">' +
      '<b>Revisión previa F103 / ATS</b><p><input type="month" value="' + new Date().toISOString().slice(0, 7) + '"> ' +
      '<button class="btn btn-g" data-a="rev">Revisar</button> <button class="btn btn-o" data-a="x">Cerrar</button></p><div data-r></div></div>';
    document.body.appendChild(v);
    v.addEventListener('click', function (ev) {
      var a = ev.target.getAttribute('data-a');
      if (a === 'x') return v.remove();
      if (a !== 'rev' && a !== 'xml') return;
      var per = v.querySelector('input').value, out = v.querySelector('[data-r]');
      if (!per) return;
      if (!P) { out.textContent = 'Parámetros SRI aún no cargados; intente de nuevo.'; return; }
      var xml = typeof window.generarATSXML === 'function' ? window.generarATSXML(+per.slice(0, 4), +per.slice(5)) : null;
      if (a === 'xml') {
        if (!xml) return;
        var l = document.createElement('a');
        l.href = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
        l.download = 'BORRADOR_AT-' + per.slice(5) + per.slice(0, 4) + '.xml'; l.click(); URL.revokeObjectURL(l.href);
        return;
      }
      var r = cruce(cli, per), e = xml ? validarXML(xml) : ['No se pudo generar el XML del ATS'];
      var ul = function (x) { return x.length ? '<ul style="list-style:disc;padding-left:20px">' + x.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : '<p>Sin observaciones.</p>'; };
      out.innerHTML = '<p><b>Cruce de retenciones</b> · tabla: ' + esc(r.fuente) + '</p>' + ul(r.filas) +
        '<p><b>Validación ATS</b></p>' + ul(e) + (xml ? '<button class="btn btn-o" data-a="xml">Descargar borrador XML</button>' : '');
    });
  }

  function boton() {
    var ref = document.querySelector('button[onclick="descargarATSMes()"]');
    if (!ref || document.getElementById('jvRevAts')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'jvRevAts'; b.className = 'btn btn-o'; b.textContent = 'Revisar retenciones y ATS'; b.onclick = abrir;
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boton); else boton();

  window.JV_CRUCE_ATS = { abrir: abrir, cruce: cruce, validarXML: validarXML };
})();
