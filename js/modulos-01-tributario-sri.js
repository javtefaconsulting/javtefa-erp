/* js/modulos-01-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 12354-12462 ==== */
/* ===== V6.36 · F104 COMPLETO (casilleros SRI) + correcciones de importación TXT ===== */
(function(){
const _r=x=>Math.round((+x+Number.EPSILON)*100)/100, $=id=>document.getElementById(id);
const tarifa=f=>String(f||'')<'2024-04-01'?0.12:0.15;
/* 1) Importación TXT: separar base 15% / base 0% a partir del IVA real (evita IVA inflado) */
const _rci=registrarCompraImportada;
registrarCompraImportada=function(rec,o){
  if(rec&&rec.origen==='TXT'&&rec.iva>0&&!rec.exacto){const b=_r(rec.iva/tarifa(rec.fecha));rec.base=b;rec.base0=Math.max(0,_r(rec.total-rec.iva-b))}
  return _rci.call(this,rec,o)};
/* 2) Depurar duplicados y recalcular bases de compras TXT ya importadas */
window.f104Depurar=function(){
  if(!activeCli)return;const d=activeCli.contData;let n=0;
  ['compras','ventas'].forEach(k=>{const seen={};d[k]=(d[k]||[]).filter(x=>{
    const nd=String(x.num||'').replace(/\D/g,''),cl=String(x.claveAcceso||'');
    if(cl.length<40&&!nd)return true;
    const key=cl.length>=40?cl:[x.provIdent||x.ident||'',nd,x.fecha].join('|');
    if(seen[key]){n++;if(x.asientoId)d.asientos=(d.asientos||[]).filter(a=>a.id!==x.asientoId);return false}
    seen[key]=1;return true})});
  let m=0;(d.compras||[]).forEach(g=>{if(g.origen==='TXT'&&g.iva>0&&!g.exacto){const b=_r(g.iva/tarifa(g.fecha)),b0=Math.max(0,_r(g.total-g.iva-b));if(b!==g.base||b0!==g.base0){g.base=b;g.base0=b0;m++}}});
  sv();bit('Depuró F104',n+' duplicados · '+m+' compras recalculadas');toast(n+' duplicados eliminados · '+m+' compras recalculadas');rF104Full()};
/* 3) Motor F104 */
const prev=p=>{const[y,m]=p.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+String(m-1).padStart(2,'0')};
window.f104Calc=function(per){
  const d=activeCli.contData,H=d.f104H||{},M=Object.assign({},(d.f104M||{})[per]||{}),P=H[prev(per)]||{},C={};
  const en=f=>String(f||'').startsWith(per),g=k=>C[k]||0;
  const S=(k,v)=>{C[k]=_r(M[k]!=null&&M[k]!==''?+M[k]:v)};
  let v15=0,v0=0,vi=0,nV=0,nA=0,c15=0,c0=0,ci=0,nC=0,rIva=0;
  (d.ventas||[]).forEach(v=>{if(!en(v.fecha))return;if(v.estado==='ANULADA'){nA++;return}nV++;v15+=+v.base||0;v0+=+v.base0||0;vi+=+v.iva||0});
  (d.compras||[]).forEach(x=>{if(!en(x.fecha)||clasifDe(x)!=='NEGOCIO')return;nC++;c15+=+x.base||0;c0+=+x.base0||0;ci+=+x.iva||0});
  (d.retenciones||[]).forEach(r=>{if(en(r.fecha)&&String(r.tipo||'').includes('recibida'))rIva+=+r.retIva||0});
  S(401,v15);S(411,v15);S(421,vi);S(423,0);S(424,0);S('V0',v0);
  S(409,g(401)+g('V0'));S(419,g(411)+g('V0'));S(429,g(421)+g(423)-g(424));
  S(434,0);S(444,0);S(454,0);S(431,0);S(441,0);S(443,0);S(453,0);
  S(482,g(429));S(483,0);S(486,0);S(484,g(482)-g(486));S(499,g(483)+g(484));S(111,nV);S(113,nA);
  S(500,c15);S(510,c15);S(520,ci);S(502,0);S(512,0);S(522,0);S(526,0);S(527,0);
  S(507,c0);S(517,c0);S(508,0);S(518,0);S(506,0);S(516,0);
  S(509,g(500)+g(502)+g(507)+g(508)+g(506));S(519,g(510)+g(512)+g(517)+g(518)+g(516));S(529,g(520)+g(522)+g(526)-g(527));
  S(531,0);S(541,0);S(532,0);S(542,0);S(535,0);S(545,0);S(555,0);
  const fac=g(419)>0?Math.min(1,g(411)/g(419)):1;C[563]=M[563]!=null&&M[563]!==''?+M[563]:Math.round(fac*1e4)/1e4;
  const base=g(520)+g(526)-g(527);S(564,base*C[563]);S(565,base-g(564));
  S(115,nC);S(117,0);S(119,0);
  S(601,Math.max(g(499)-g(564),0));S(602,Math.max(g(564)-g(499),0));S(603,0);S(604,0);
  S(605,P.c615||0);S(606,P.c617||0);S(607,P.c618||0);S(608,P.c619||0);S(609,rIva);
  S(622,0);[610,611,612,613,614,625].forEach(k=>S(k,0));
  const sub=_r(g(601)-g(602)-g(603)-g(604)-g(605)-g(606)-g(607)-g(608)-g(609)+g(610)+g(611)+g(612)+g(613)+g(614));
  C[620]=Math.max(sub,0);
  let use=Math.max(g(601)-g(603)-g(604),0);const rem={};
  [605,606,607,608,609].forEach(k=>{const t=Math.min(use,g(k));rem[k]=_r(g(k)-t);use=_r(use-t)});
  S(615,g(602)+rem[605]);S(617,rem[606]+rem[609]);S(618,rem[607]);S(619,rem[608]);
  S(699,g(620));S(801,0);S(859,g(699)+g(801));S(898,0);S(902,g(859)-g(898));
  C._M=M;return C};
const ROWS=[
['h','VENTAS'],['t','Ventas locales (excluye activos fijos) gravadas tarifa diferente de cero',401,411,421],
['t','Ventas gravadas tarifa 0% (casillero sin numeración verificada*)','V0','V0',null],
['t','IVA generado en la diferencia entre ventas y NC con distinta tarifa (ajuste a pagar)',null,null,423],
['t','IVA generado en la diferencia entre ventas y NC con distinta tarifa (ajuste a favor)',null,null,424],
['T','TOTAL VENTAS Y OTRAS OPERACIONES',409,419,429],
['t','Transferencias no objeto o exentas de IVA',431,441,null],['t','Casilleros 443 / 453 (ver formulario completo)',443,453,null],
['t','Ingresos por reembolso como intermediario (informativo)',434,444,454],
['h','LIQUIDACIÓN DEL IVA EN EL MES'],['s','Total impuesto generado (482)',null,null,482],['s','Impuesto ventas netas liquidar meses anteriores (483)',null,null,483],
['s','Mes a pagar IVA diferente de cero por ventas a crédito de este mes (486)',null,null,486],['s','Impuesto a liquidar en este mes (484)',null,null,484],
['T','TOTAL IMPUESTO A LIQUIDAR EN ESTE MES (483+484)',null,null,499],['s','Total comprobantes de venta emitidos (111)',null,null,111],['s','Comprobantes de venta anulados (113)',null,null,113],
['h','COMPRAS'],['t','Adquisiciones y pagos (excluye AF) gravados tarifa diferente de cero (con derecho a crédito)',500,510,520],
['t','Otras adquisiciones gravadas tarifa diferente de cero (sin derecho a crédito)',502,512,522],
['t','IVA en diferencia entre adquisiciones y NC con distinta tarifa (ajuste positivo / negativo)',null,null,526],['s','(ajuste negativo) 527',null,null,527],
['t','Importaciones de bienes (incluye AF) gravados tarifa 0%',506,516,null],
['t','Adquisiciones y pagos (incluye AF) gravados tarifa 0%',507,517,null],['t','Adquisiciones a RISE / Negocios Populares',508,518,null],
['T','TOTAL ADQUISICIONES Y PAGOS',509,519,529],
['t','Adquisiciones no objeto de IVA',531,541,null],['t','Adquisiciones exentas del pago de IVA',532,542,null],['t','Pagos netos por reembolso como intermediario',535,545,555],
['s','Factor de proporcionalidad para crédito tributario (563)',null,null,563],['s','Crédito tributario aplicable en este período (564)',null,null,564],['s','IVA no considerado como crédito por factor (565)',null,null,565],
['s','Comprobantes de venta recibidos por adquisiciones (115)',null,null,115],['s','Notas de venta recibidas (117)',null,null,117],['s','Liquidaciones de compra emitidas (119)',null,null,119],
['h','RESUMEN IMPOSITIVO · AGENTE DE PERCEPCIÓN DEL IVA'],['s','Impuesto causado (601)',null,null,601],['s','Crédito tributario aplicable en este período (602)',null,null,602],
['s','(-) Compensación IVA ventas medio electrónico / devuelto adultos mayores y discapacidad (603)',null,null,603],
['s','Saldo crédito mes anterior · adquisiciones e importaciones (605)',null,null,605],['s','Saldo crédito mes anterior · retenciones en la fuente de IVA (606)',null,null,606],
['s','Saldo crédito mes anterior · compensación medio electrónico (607)',null,null,607],['s','Saldo crédito mes anterior · zonas afectadas (608)',null,null,608],
['s','(-) Retenciones en la fuente de IVA que le han efectuado en este período (609)',null,null,609],
['s','(+) Ajuste IVA devuelto/rechazado · adquisiciones (610)',null,null,610],['s','(+) Ajuste IVA devuelto/rechazado · retenciones (611)',null,null,611],
['s','(+) Ajustes 612 / 613 / 614',null,null,612],['s','(-) IVA devuelto o descontado a adultos mayores / discapacidad (622)',null,null,622],
['s','Ajuste crédito tributario IVA pagado en adquisiciones > 5 años (625)',null,null,625],
['s','Saldo crédito próximo mes · adquisiciones e importaciones (615)',null,null,615],['s','Saldo crédito próximo mes · retenciones (617)',null,null,617],
['s','Saldo crédito próximo mes · compensación medio electrónico (618)',null,null,618],['s','Saldo crédito próximo mes · zonas afectadas (619)',null,null,619],
['T','SUBTOTAL A PAGAR (620)',null,null,620],['T','TOTAL IMPUESTO A PAGAR POR PERCEPCIÓN Y RETENCIONES (699)',null,null,699],
['h','TOTALES'],['T','TOTAL CONSOLIDADO DE IVA (699+801) · 859',null,null,859],['s','Imputación al pago (898)',null,null,898],['T','TOTAL IMPUESTO A PAGAR (859-898) · 902',null,null,902]];
const MAN=[423,424,434,444,454,431,441,443,453,483,486,502,512,522,526,527,506,516,508,518,531,541,532,542,535,545,555,563,603,604,605,606,607,608,610,611,612,613,614,622,625,115,117,119,898];
window.f104Set=function(per,k,v){const d=activeCli.contData;d.f104M=d.f104M||{};d.f104M[per]=d.f104M[per]||{};if(v==='')delete d.f104M[per][k];else d.f104M[per][k]=+v;sv();rF104Full()};
window.f104Guardar=function(){const per=$('f104Per').value,C=f104Calc(per),d=activeCli.contData;d.f104H=d.f104H||{};d.f104H[per]={c615:C[615],c617:C[617],c618:C[618],c619:C[619]};sv();bit('Guardó saldos F104',per);toast('Saldos 615/617/618/619 guardados: se trasladarán a 605-608 del mes siguiente')};
window.f104Comparar=function(){const per=$('f104Per').value,C=f104Calc(per),out=[];
  ($('f104Sri').value||'').split(/\n/).forEach(l=>{const m=l.match(/^\s*(\d{3})\s*[=:]\s*([\d.,]+)/);if(!m)return;const v=parseFloat(m[2].replace(/,/g,'')),e=C[m[1]],ok=Math.abs((e||0)-v)<0.015;out.push(`<tr class="${ok?'':'bg-red-50'}"><td>${m[1]}</td><td class="text-right">${v.toFixed(2)}</td><td class="text-right">${(e||0).toFixed(2)}</td><td class="text-right">${ok?'✔':'✘ '+((e||0)-v).toFixed(2)}</td></tr>`)});
  $('f104Cmp').innerHTML='<table class="tbl"><thead><tr><th>Cas.</th><th>SRI</th><th>ERP</th><th>Dif.</th></tr></thead><tbody>'+out.join('')+'</tbody></table>'};
const f=(C,k)=>k==null?'':(typeof C[k]==='number'?(k===563?C[k].toFixed(4):(k>=111&&k<=119?C[k]:C[k].toFixed(2))):'');
const cell=(C,k,per)=>{if(k==null)return'<td></td><td></td>';const man=MAN.includes(k);return`<td class="font-mono text-[10px] text-slate-400">${String(k).startsWith('V')?'*':k}</td><td class="text-right">${man?`<input class="inp text-right" style="width:110px" value="${C._M[k]!=null?C._M[k]:''}" placeholder="${f(C,k)}" onchange="f104Set('${per}',${k},this.value)">`:f(C,k)}</td>`};
window.rF104Full=function(){
  if(!activeCli||!$('sec-cIva'))return;let box=$('f104Full');
  if(!box){box=document.createElement('div');box.id='f104Full';box.className='panel mt-4';$('sec-cIva').appendChild(box)}
  const per=($('f104Per')||{}).value||new Date(Date.now()-32*864e5).toISOString().slice(0,7),C=f104Calc(per);
  box.innerHTML=`<h3 class="font-bold text-navy-900 mb-2">Formulario 104 · casilleros SRI (cálculo en línea)</h3>
  <div class="flex flex-wrap gap-2 items-end mb-3"><div><label class="lbl">Período fiscal</label><input id="f104Per" type="month" class="inp" value="${per}" onchange="rF104Full()"></div>
  <button class="btn btn-o btn-sm" onclick="f104Depurar()"><i class="fas fa-broom"></i> Depurar duplicados y recalcular bases TXT</button>
  <button class="btn btn-o btn-sm" onclick="f104Guardar()"><i class="fas fa-save"></i> Guardar saldos 615-619 para el mes siguiente</button></div>
  <div style="overflow-x:auto"><table class="tbl text-xs"><thead><tr><th>Descripción</th><th>Cas.</th><th class="text-right">Valor bruto</th><th>Cas.</th><th class="text-right">Valor neto</th><th>Cas.</th><th class="text-right">Impuesto / valor</th></tr></thead><tbody>`+
  ROWS.map(r=>r[0]==='h'?`<tr><td colspan="7" class="font-bold text-white" style="background:#0c1e33">${r[1]}</td></tr>`:`<tr class="${r[0]==='T'?'bg-amber-50 font-bold':''}"><td>${r[1]}</td>${cell(C,r[2],per)}${cell(C,r[3],per)}${cell(C,r[4],per)}</tr>`).join('')+
  `</tbody></table></div><p class="text-[10px] text-slate-500 mt-1">Casilleros con campo editable = datos que el ERP no puede inferir (se guardan por período). *Numeración por validar contra «Ver formulario completo» del SRI.</p>
  <h4 class="font-bold text-sm mt-3">Conciliar con la declaración precargada del SRI</h4>
  <textarea id="f104Sri" class="inp w-full" rows="5" placeholder="401=4287.82&#10;421=643.17&#10;500=13991.73&#10;520=2098.76&#10;507=24551.81&#10;602=1455.59&#10;605=6987.28&#10;615=8442.87&#10;902=0"></textarea>
  <button class="btn btn-o btn-sm mt-1" onclick="f104Comparar()">Comparar</button><div id="f104Cmp" class="mt-2"></div>`};
const _ci=cargarIva;cargarIva=function(){const r=_ci.apply(this,arguments);try{rF104Full()}catch(e){console.error(e)}return r};
})();
