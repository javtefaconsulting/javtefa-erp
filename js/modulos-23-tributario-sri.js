/* js/modulos-23-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 19933-20296 ==== */
/* ===== JAVTEFA ERP v9.0 · MÓDULO DE CUMPLIMIENTO NORMATIVO ECUADOR 2026 =====
   Base legal principal:
   - LRTI y Reglamento
   - Ficha Técnica Comprobantes Electrónicos Esquema Off-line v2.34 (Jul 2026)
   - Res. NAC-DGERCGC26-00000027 (RUC proveedor software)
   - Res. NAC-DGERCGC26-00000009 / 00000010 (retenciones marzo 2026)
   - Transmisión inmediata desde 01-ene-2026
   - IVA tarifa general 15 % (código 4)
   - Bancarización > USD 500
   Este ERP es herramienta de control interno y contabilidad.
   La emisión, firma y transmisión al SRI se realiza en facturador autorizado.
*/
(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var r2 = function(x){ return Math.round((+x + Number.EPSILON) * 100) / 100; };

/* ---------- 1. TARIFAS IVA vigentes (Tabla 17 Ficha Técnica) ---------- */
window.TARIFAS_IVA_SRI = {
  '0':  { pct: 0,    label: '0 %' },
  '2':  { pct: 0.12, label: '12 % (histórica)' },
  '3':  { pct: 0.14, label: '14 % (histórica)' },
  '4':  { pct: 0.15, label: '15 % (general vigente)' },
  '5':  { pct: 0.05, label: '5 %' },
  '6':  { pct: 0,    label: 'No objeto de impuesto' },
  '7':  { pct: 0,    label: 'Exento de IVA' },
  '8':  { pct: 0.08, label: 'IVA diferenciado / feriado' },
  '10': { pct: 0.13, label: '13 % (histórica)' }
};
window.tarifaIvaVigente = function(fecha){
  // Desde 1 abr 2024 la tarifa general es 15 %
  return 0.15;
};
window.codigoTarifaIva = function(pct){
  var p = r2(pct);
  if(p === 0) return '0';
  if(Math.abs(p - 0.15) < 0.001) return '4';
  if(Math.abs(p - 0.05) < 0.001) return '5';
  if(Math.abs(p - 0.12) < 0.001) return '2';
  if(Math.abs(p - 0.08) < 0.001) return '8';
  return '4';
};

/* ---------- 2. Validación clave de acceso 49 dígitos (módulo 11) ---------- */
window.dvModulo11 = function(s48){
  var w = 2, sum = 0;
  for(var i = s48.length - 1; i >= 0; i--){
    sum += (+s48[i]) * w;
    w = w === 7 ? 2 : w + 1;
  }
  var d = 11 - (sum % 11);
  return d === 11 ? 0 : (d === 10 ? 1 : d);
};
window.validarClaveAccesoSRI = function(clave){
  clave = String(clave || '').replace(/\D/g, '');
  if(clave.length !== 49) return { ok: false, msg: 'La clave debe tener exactamente 49 dígitos (Ficha Técnica Tabla 1).' };
  var dv = window.dvModulo11(clave.slice(0, 48));
  if(dv !== +clave.charAt(48)) return { ok: false, msg: 'Dígito verificador (módulo 11) incorrecto.' };
  var amb = clave.charAt(23);
  if(amb !== '1' && amb !== '2') return { ok: false, msg: 'Tipo de ambiente inválido (1=pruebas, 2=producción).' };
  var tipo = clave.slice(8, 10);
  var tiposOk = { '01':1, '03':1, '04':1, '05':1, '06':1, '07':1 };
  if(!tiposOk[tipo]) return { ok: false, msg: 'Tipo de comprobante no reconocido: ' + tipo };
  return {
    ok: true,
    fecha: clave.slice(4,8) + '-' + clave.slice(2,4) + '-' + clave.slice(0,2),
    tipo: tipo,
    ruc: clave.slice(10, 23),
    ambiente: amb === '2' ? 'PRODUCCIÓN' : 'PRUEBAS',
    num: clave.slice(24,27) + '-' + clave.slice(27,30) + '-' + clave.slice(30,39),
    estab: clave.slice(24,27),
    pto: clave.slice(27,30),
    sec: +clave.slice(30,39)
  };
};

/* ---------- 3. Retenciones IR actualizadas marzo 2026 (Res. NAC-DGERCGC26-00000009) ---------- */
/* ========================================================================
 * CATÁLOGO OFICIAL RETENCIONES IR — vigente desde MARZO 2026
 * Fuente: tabla SRI "Porcentajes de retención Impuesto a la Renta"
 * Actualizable: edite window.RETENCIONES_IR o importe JSON desde Configuración
 * ======================================================================== */
window.RETENCIONES_IR_VERSION = '2026-03';
window.RETENCIONES_IR = [
  // Honorarios y servicios intelectuales
  {cod:'303',  pct:10,   iva:null, concepto:'Honorarios profesionales y demás pagos por servicios relacionados con el título profesional', form103:'303', anexo:'303'},
  {cod:'303A', pct:5,    iva:null, concepto:'Servicios profesionales prestados por sociedades residentes', form103:'3030', anexo:'303A'},
  {cod:'304',  pct:10,   iva:null, concepto:'Servicios predomina el intelecto no relacionados con el título profesional', form103:'304', anexo:'304'},
  {cod:'304A', pct:10,   iva:null, concepto:'Comisiones y demás pagos por servicios predomina intelecto no relacionados con el título profesional', form103:'304', anexo:'304A'},
  {cod:'304B', pct:10,   iva:null, concepto:'Pagos a notarios y registradores de la propiedad y mercantil', form103:'304', anexo:'304B'},
  {cod:'304C', pct:10,   iva:null, concepto:'Pagos a deportistas, entrenadores, árbitros, miembros del cuerpo técnico', form103:'304', anexo:'304C'},
  {cod:'304D', pct:10,   iva:null, concepto:'Pagos a artistas por sus actividades ejercidas como tales', form103:'304', anexo:'304D'},
  {cod:'304E', pct:10,   iva:null, concepto:'Honorarios y demás pagos por servicios de docencia', form103:'304', anexo:'304E'},
  {cod:'307',  pct:3,    iva:null, concepto:'Servicios predomina la mano de obra', form103:'307', anexo:'307'},
  {cod:'308',  pct:10,   iva:null, concepto:'Utilización o aprovechamiento de la imagen o renombre (PN, sociedades, influencers)', form103:'308', anexo:'308'},
  {cod:'309',  pct:3,    iva:null, concepto:'Servicios prestados por medios de comunicación y agencias de publicidad', form103:'309', anexo:'309'},
  {cod:'310',  pct:1,    iva:null, concepto:'Servicio de transporte privado de pasajeros o transporte público o privado de carga', form103:'310', anexo:'310'},
  {cod:'311',  pct:3,    iva:null, concepto:'Pagos a través de liquidación de compra (nivel cultural o rusticidad)', form103:'311', anexo:'311'},
  // Bienes
  {cod:'312',  pct:2,    iva:null, concepto:'Transferencia de bienes muebles de naturaleza corporal', form103:'312', anexo:'312'},
  {cod:'312A', pct:1,    iva:null, concepto:'COMPRAS AL PRODUCTOR: bienes de origen bioacuático, forestal y art.27.1 LRTI', form103:'3120', anexo:'312A'},
  {cod:'312C', pct:1.75, iva:null, concepto:'COMPRAS AL COMERCIALIZADOR: bienes de origen bioacuático, forestal y art.27.1 LRTI', form103:'3121', anexo:'312C'},
  // Propiedad intelectual / arrendamientos / seguros / financieros
  {cod:'314A', pct:10,   iva:null, concepto:'Regalías por franquicias (COESCCI) — personas naturales', form103:'314', anexo:'314A'},
  {cod:'314B', pct:10,   iva:null, concepto:'Cánones, derechos de autor, marcas, patentes (COESCCI) — personas naturales', form103:'314', anexo:'314B'},
  {cod:'314C', pct:10,   iva:null, concepto:'Regalías por franquicias (COESCCI) — sociedades', form103:'314', anexo:'314C'},
  {cod:'314D', pct:10,   iva:null, concepto:'Cánones, derechos de autor, marcas, patentes (COESCCI) — sociedades', form103:'314', anexo:'314D'},
  {cod:'319',  pct:2,    iva:null, concepto:'Cuotas de arrendamiento mercantil (sociedades), inclusive opción de compra', form103:'319', anexo:'319'},
  {cod:'320',  pct:10,   iva:null, concepto:'Arrendamiento de bienes inmuebles', form103:'320', anexo:'320'},
  {cod:'322',  pct:2,    iva:null, concepto:'Seguros y reaseguros (primas y cesiones)', form103:'322', anexo:'322'},
  {cod:'323',  pct:3,    iva:null, concepto:'Rendimientos financieros pagados a naturales y sociedades (No a IFIs)', form103:'323', anexo:'323'},
  // Sin retención / especiales frecuentes
  {cod:'332',  pct:0,    iva:null, concepto:'Otras compras de bienes y servicios no sujetas a retención (incluye RIMPE Negocios Populares)', form103:'332', anexo:'332'},
  {cod:'332B', pct:0,    iva:null, concepto:'Compra de bienes inmuebles', form103:'332', anexo:'332B'},
  {cod:'332C', pct:0,    iva:null, concepto:'Transporte público de pasajeros', form103:'332', anexo:'332C'},
  {cod:'332G', pct:0,    iva:null, concepto:'Pagos con tarjeta de crédito', form103:'332', anexo:'332G'},
  {cod:'343',  pct:1,    iva:null, concepto:'Otras retenciones aplicables el 1% (incluye RIMPE Emprendedores)', form103:'343', anexo:'343'},
  {cod:'343A', pct:2,    iva:null, concepto:'Energía eléctrica', form103:'343', anexo:'343A'},
  {cod:'343B', pct:2,    iva:null, concepto:'Actividades de construcción de obra material inmueble, urbanización, lotización', form103:'3430', anexo:'343B'},
  {cod:'3440', pct:3,    iva:null, concepto:'Otras retenciones aplicables el 3%', form103:'3440', anexo:'3440'},
  // IVA (porcentajes de retención de IVA — independientes)
  {cod:'IVA10',  pct:null, iva:10,  concepto:'Retención IVA 10%'},
  {cod:'IVA20',  pct:null, iva:20,  concepto:'Retención IVA 20%'},
  {cod:'IVA30',  pct:null, iva:30,  concepto:'Retención IVA 30%'},
  {cod:'IVA70',  pct:null, iva:70,  concepto:'Retención IVA 70%'},
  {cod:'IVA100', pct:null, iva:100, concepto:'Retención IVA 100%'}
];
// Compatibilidad con nombre anterior
window.RETENCIONES_IR_2026 = window.RETENCIONES_IR;

/** Carga / actualiza catálogo desde localStorage (permite actualizar sin tocar el HTML) */
window.cargarCatalogoRetenciones = function(){
  try{
    var raw = localStorage.getItem('javtefa_retenciones_ir');
    if(raw){
      var o = JSON.parse(raw);
      if(o && Array.isArray(o.items) && o.items.length){
        window.RETENCIONES_IR = o.items;
        window.RETENCIONES_IR_VERSION = o.version || window.RETENCIONES_IR_VERSION;
        window.RETENCIONES_IR_2026 = window.RETENCIONES_IR;
        return true;
      }
    }
  }catch(e){}
  return false;
};
window.guardarCatalogoRetenciones = function(items, version){
  try{
    localStorage.setItem('javtefa_retenciones_ir', JSON.stringify({
      version: version || window.RETENCIONES_IR_VERSION,
      actualizado: new Date().toISOString().slice(0,10),
      items: items || window.RETENCIONES_IR
    }));
    if(items){ window.RETENCIONES_IR = items; window.RETENCIONES_IR_2026 = items; }
    if(version) window.RETENCIONES_IR_VERSION = version;
    return true;
  }catch(e){ return false; }
};
window.cargarCatalogoRetenciones();

/** Sugiere % IR según tipo de gasto / régimen del proveedor */
window.pctRetencionSugerido = function(tipoGasto, regimenProv, tipoProv){
  var t = String(tipoGasto || '').toUpperCase();
  var r = String(regimenProv || '').toUpperCase();
  var tp = String(tipoProv || '').toUpperCase();
  // RIMPE
  if(/RIMPE.*POPULAR|NEGOCIO POPULAR/.test(r)) return {pct:0, cod:'332', concepto:'RIMPE Negocio Popular — no sujeta a retención'};
  if(/RIMPE.*EMPRENDEDOR/.test(r)) return {pct:1, cod:'343', concepto:'RIMPE Emprendedor — 1%'};
  // Por tipo de gasto
  if(/HONORARIO|PROFESIONAL|CONSULTOR|DOCENCIA/.test(t)){
    if(/SOCIEDAD|CIA|COMPAÑ|S\.A|LTDA|RUC/.test(tp+r) || tp==='RUC') return {pct:5, cod:'303A', concepto:'Servicios profesionales sociedades'};
    return {pct:10, cod:'303', concepto:'Honorarios profesionales PN'};
  }
  if(/MANO DE OBRA|OBRA|CONSTRUCC/.test(t)) return {pct:3, cod:'307', concepto:'Servicios predomina mano de obra'};
  if(/PUBLICIDAD|COMUNICACI[OÓ]N|MEDIOS/.test(t)) return {pct:3, cod:'309', concepto:'Medios de comunicación / publicidad'};
  if(/TRANSPORTE|CARGA|PASAJERO/.test(t)) return {pct:1, cod:'310', concepto:'Transporte pasajeros/carga'};
  if(/ARRIENDO|ARRENDAMIENTO.*INMUEBLE|LOCAL|OFICINA/.test(t)) return {pct:10, cod:'320', concepto:'Arrendamiento de inmuebles'};
  if(/ARRENDAMIENTO MERCANTIL|LEASING/.test(t)) return {pct:2, cod:'319', concepto:'Arrendamiento mercantil'};
  if(/SEGURO|REASEGURO/.test(t)) return {pct:2, cod:'322', concepto:'Seguros y reaseguros'};
  if(/ACTIVO FIJO|MAQUINARIA|EQUIPO|VEH[IÍ]CULO/.test(t)) return {pct:2, cod:'312', concepto:'Bienes muebles / activos fijos'};
  if(/BIEN|MERCADER|PRODUCTO|INVENTARIO|MATERIA PRIMA|INSUMO|COMPRA/.test(t)) return {pct:2, cod:'312', concepto:'Transferencia de bienes muebles'};
  if(/SERVICIO/.test(t)) return {pct:3, cod:'307', concepto:'Servicios (mano de obra / residual)'};
  // Default bienes
  return {pct:2, cod:'312', concepto:'Transferencia de bienes muebles (default)'};
};

/** ¿El cliente activo es agente de retención? */
window.esAgenteRetencionActivo = function(){
  try{
    if(!window.activeCli) return false;
    if(typeof esAgenteRet === 'function') return !!esAgenteRet(activeCli);
    return !!(activeCli.agenteRetencion || activeCli.contribuyenteEspecial ||
      (activeCli.flags && (activeCli.flags.agenteRetencion || activeCli.flags.contribuyenteEspecial)));
  }catch(e){ return false; }
};


/* ---------- 4. Bancarización (LRTI / Reglamento) ---------- */
window.LIMITE_BANCARIZACION = 500; // USD con IVA incluido
window.requiereBancarizacion = function(total){
  return r2(total) > window.LIMITE_BANCARIZACION;
};
window.mediosPagoFinancieros = {
  '01': { financiero: false, label: 'Sin utilización del sistema financiero (efectivo)' },
  '15': { financiero: true,  label: 'Compensación de deudas' },
  '16': { financiero: true,  label: 'Tarjeta de débito' },
  '17': { financiero: true,  label: 'Dinero electrónico' },
  '18': { financiero: true,  label: 'Tarjeta prepago' },
  '19': { financiero: true,  label: 'Tarjeta de crédito' },
  '20': { financiero: true,  label: 'Otros con utilización del sistema financiero' },
  '21': { financiero: true,  label: 'Endoso de títulos' }
};

/* ---------- 5. Límite consumidor final (verificar ficha técnica vigente) ---------- */
window.LIMITE_CONSUMIDOR_FINAL = 50; // valor de referencia; actualizar según Res. vigente
window.esConsumidorFinalValido = function(total, ident){
  var id = String(ident || '').replace(/\D/g, '');
  if(id === '9999999999999'){
    return r2(total) <= window.LIMITE_CONSUMIDOR_FINAL;
  }
  return true;
};

/* ---------- 6. Calendario de vencimientos según 9º dígito del RUC ---------- */
window.diaVencimientoPorDigito = function(digito){
  var d = parseInt(digito, 10);
  if(isNaN(d)) return 28;
  // Tabla SRI habitual (puede variar por resolución anual)
  var mapa = { 1:10, 2:12, 3:14, 4:16, 5:18, 6:20, 7:22, 8:24, 9:26, 0:28 };
  return mapa[d] || 28;
};
window.generarObligacionesSRIMes = function(cli, anio, mes){
  if(!cli) return [];
  var ruc = String(cli.ident || '').replace(/\D/g, '');
  var dig = ruc.length >= 10 ? ruc.charAt(8) : '0'; // 9º dígito (índice 8)
  var dia = window.diaVencimientoPorDigito(dig);
  var ym = anio + '-' + String(mes).padStart(2, '0');
  var fechaLim = ym + '-' + String(dia).padStart(2, '0');
  var list = [
    { titulo: 'Declaración IVA (F104)', tipo: 'Tributario SRI', prioridad: 'Alta', fecha: fechaLim, detalle: 'Formulario 104 · noveno dígito RUC ' + dig },
    { titulo: 'Retenciones en la fuente (F103)', tipo: 'Tributario SRI', prioridad: 'Alta', fecha: fechaLim, detalle: 'Formulario 103' },
    { titulo: 'Anexo Transaccional Simplificado (ATS)', tipo: 'Tributario SRI', prioridad: 'Alta', fecha: fechaLim, detalle: 'ATS mensual' }
  ];
  if(cli.obligCont || /sociedad|cia|compañ/i.test(cli.regimen || '')){
    list.push({ titulo: 'Cierre contable del mes', tipo: 'Contable', prioridad: 'Media', fecha: fechaLim, detalle: 'Libros y asientos del período' });
  }
  return list;
};

/* ---------- 7. RUC del proveedor de software (Res. NAC-DGERCGC26-00000027) ---------- */
window.RUC_PROVEEDOR_SOFTWARE_DEFAULT = '1790000000001'; // Reemplazar por el RUC real del facturador autorizado que use el cliente
window.infoAdicionalSRI = function(){
  return [
    { nombre: 'RUC Proveedor Sistema FE', valor: window.RUC_PROVEEDOR_SOFTWARE_DEFAULT },
    { nombre: 'ERP', valor: 'JAVTEFACONSULTING v8.2' }
  ];
};

/* ---------- 8. Automatización contable reforzada ---------- */
window.asegurarAsientosPeriodo = function(){
  if(typeof repararAsientosOperativos === 'function'){
    var n = repararAsientosOperativos();
    if(n > 0 && typeof toast === 'function') toast('Automatización: ' + n + ' asientos generados/reparados');
    return n;
  }
  return 0;
};

/* ---------- 9. Banner de cumplimiento en Dashboard cliente ---------- */
function inyectarBannerNormativa(){
  var sec = $('sec-cDash');
  if(!sec || $('bannerNormaV8')) return;
  var div = document.createElement('div');
  div.id = 'bannerNormaV8';
  div.className = 'panel mb-3';
  div.style.borderLeft = '4px solid #c9a227';
  div.innerHTML =
    '<h3 class="font-semibold text-navy-800 mb-2"><i class="fas fa-scale-balanced text-gold-500 mr-1"></i> Cumplimiento normativo Ecuador 2026 (v8.0)</h3>' +
    '<ul class="text-xs text-slate-600 space-y-1 list-disc pl-4">' +
    '<li><b>IVA general 15 %</b> (código tarifa 4 · Ficha Técnica Tabla 17).</li>' +
    '<li><b>Transmisión inmediata</b> al SRI desde 01-ene-2026: este ERP prepara datos; la emisión/firma/transmisión se hace en facturador autorizado.</li>' +
    '<li><b>Clave de acceso 49 dígitos</b> con dígito verificador módulo 11 · ambiente producción = 2.</li>' +
    '<li><b>Bancarización</b>: pagos &gt; USD 500 deben usar medio del sistema financiero para deducibilidad y crédito IVA.</li>' +
    '<li><b>Retenciones IR</b> actualizadas (mar-2026): bienes 2 %, servicios profesionales sociedades 5 %, RIMPE Emprendedor 1 %, Negocio Popular 0 % (nota de venta).</li>' +
    '<li><b>RUC del proveedor de software</b> debe constar en información adicional del comprobante (Res. NAC-DGERCGC26-00000027).</li>' +
    '<li>Sociedades siempre obligadas a llevar contabilidad; PN según umbrales LRTI.</li>' +
    '</ul>' +
    '<p class="text-[10px] text-slate-400 mt-2">Fuente: SRI · Ficha Técnica Off-line v2.34 · LRTI · Resoluciones 2026. Herramienta de apoyo interno; no sustituye asesoría profesional ni la validación del SRI.</p>';
  sec.insertBefore(div, sec.firstChild.nextSibling);
}

/* ---------- 10. Hook al entrar a cliente / módulos contables ---------- */
var _navCliOrig = window.navCli;
window.navCli = function(e, s){
  var r = typeof _navCliOrig === 'function' ? _navCliOrig.apply(this, arguments) : undefined;
  setTimeout(function(){
    try{
      if(s === 'cDash') inyectarBannerNormativa();
      if(['cDiario','cMayor','cBG','cER','cIva','cRet','cComp','cFact'].indexOf(s) >= 0){
        window.asegurarAsientosPeriodo();
      }
      if(s === 'cCal' && typeof generarObligacionesMes === 'function' && activeCli){
        // reforzar con generador normativo
      }
    }catch(err){ console.warn('v8 norma', err); }
  }, 80);
  return r;
};

/* ---------- 11. Validación al registrar venta ---------- */
var _svVentaOrig = window.svVenta;
window.svVenta = function(){
  try{
    var total = parseFloat(($('vTotal') || {}).textContent.replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0;
    var ident = ($('vIdent') || {}).value || '';
    var tipoId = ($('vTipoId') || {}).value || '';
    if(tipoId === 'CONSUMIDOR_FINAL' || ident.replace(/\D/g, '') === '9999999999999'){
      if(!window.esConsumidorFinalValido(total, ident)){
        if(typeof toast === 'function') toast('Monto supera el límite de consumidor final vigente. Use identificación del comprador.', true);
        return;
      }
    }
    if(window.requiereBancarizacion(total)){
      var pago = ($('vPago') || {}).value || '';
      if(/efectivo/i.test(pago)){
        var el = $('vBanc');
        if(el){ el.classList.add('show'); el.style.display = 'block'; }
        if(typeof toast === 'function') toast('Aviso bancarización: total > USD 500. Prefiera medio electrónico para deducibilidad del comprador.', true);
      }
    }
    var clave = ($('vClaveAcceso') || {}).value || '';
    if(clave && clave.replace(/\D/g, '').length === 49){
      var val = window.validarClaveAccesoSRI(clave);
      if(!val.ok){
        if(typeof toast === 'function') toast('Clave de acceso: ' + val.msg, true);
        // no bloqueamos, solo advertimos
      } else if(val.ambiente === 'PRUEBAS'){
        if(typeof toast === 'function') toast('Advertencia: la clave es de ambiente PRUEBAS. No sirve para declaración.', true);
      }
    }
  }catch(e){ console.warn(e); }
  if(typeof _svVentaOrig === 'function') return _svVentaOrig.apply(this, arguments);
};

/* ---------- 12. Actualizar textos de límites en facturación ---------- */
function actualizarTextosLimiteCF(){
  var el = $('cfLimiteTxt');
  if(el){
    el.innerHTML = 'Límite de referencia para <b>Consumidor Final</b>: USD ' + window.LIMITE_CONSUMIDOR_FINAL.toFixed(2) +
      ' (verificar monto exacto en la ficha técnica SRI vigente). Identificación 9999999999999.';
  }
}

setTimeout(function(){
  try{
    actualizarTextosLimiteCF();
    if(typeof activeCli !== 'undefined' && activeCli) inyectarBannerNormativa();
    console.log('JAVTEFA ERP v9.0 · Módulo normativa Ecuador 2026 cargado');
  }catch(e){}
}, 1200);

})();
