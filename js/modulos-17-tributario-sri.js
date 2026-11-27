/* js/modulos-17-tributario-sri.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 18646-18879 ==== */
/* ===== JAVTEFA v6.50 · VENTAS: importación TXT/XML con base, IVA y total EXACTOS del SRI ===== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var r2=function(x){return Math.round((+x+Number.EPSILON)*100)/100};
var tarifa=function(f){return String(f||'')<'2024-04-01'?0.12:0.15};
function nm(x){
  if(x==null)return null;
  var s=String(x).replace(/\s/g,'').replace(/[^\d,.\-]/g,'');
  if(s===''||s==='-')return null;
  var lc=s.lastIndexOf(','),ld=s.lastIndexOf('.');
  if(lc>=0&&ld>=0){ if(lc>ld)s=s.replace(/\./g,'').replace(',','.'); else s=s.replace(/,/g,''); }
  else if(lc>=0){ if(/,\d{1,2}$/.test(s))s=s.replace(',','.'); else s=s.replace(/,/g,''); }
  var n=parseFloat(s);return isNaN(n)?null:n;
}
function normH(h){return String(h||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_\-\s]+/g,' ').trim()}
function fechaISO(s){
  s=String(s||'').trim();var m;
  if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/)))return m[1]+'-'+m[2]+'-'+m[3];
  if((m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/)))return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);
  if(/^\d{8}$/.test(s))return s.slice(4,8)+'-'+s.slice(2,4)+'-'+s.slice(0,2);
  return '';
}
function clave49(p){
  for(var k=0;k<p.length;k++){var d=String(p[k]).replace(/\D/g,'');if(d.length===49)return d}
  return '';
}
function infoClave(c){
  if(!c||c.length!==49)return null;
  return{fecha:c.slice(4,8)+'-'+c.slice(2,4)+'-'+c.slice(0,2),tipoDoc:c.slice(8,10),estab:c.slice(24,27),pto:c.slice(27,30),sec:c.slice(30,39),
    num:c.slice(24,27)+'-'+c.slice(27,30)+'-'+c.slice(30,39)};
}
/* ---- Detección de columnas por nombre de cabecera ---- */
function mapCols(hdr){
  var H=hdr.map(normH),M={};
  function first(fn){for(var i=0;i<H.length;i++){if(fn(H[i],i))return i}return -1}
  M.total=first(function(h){return /^(importe total|valor total|total|monto total|importe)$/.test(h)});
  if(M.total<0)M.total=first(function(h){return /importe total|valor total|monto total/.test(h)});
  M.sin=first(function(h){return /^(valor sin impuestos?|total sin impuestos?|base imponible|subtotal|base)$/.test(h)});
  if(M.sin<0)M.sin=first(function(h){return /sin impuesto|base imponible|subtotal|base iva|base 15|base 12/.test(h)});
  M.iva=first(function(h){return /^(iva|valor iva|monto iva|impuesto iva|total iva|iva 15|iva 15 ?%?|iva 12)$/.test(h)});
  if(M.iva<0)M.iva=first(function(h){return /(^| )iva( |$)/.test(h)&&!/sin|base|porcent|tarifa|^iva 0$/.test(h)});
  M.base0=first(function(h){return /base 0|tarifa 0|exento|no objeto|iva 0$/.test(h)&&!/^iva$/.test(h)});
  M.fecha=first(function(h){return /fecha.*emision/.test(h)});
  if(M.fecha<0)M.fecha=first(function(h){return /^fecha/.test(h)&&!/autoriz|caduc/.test(h)});
  M.clave=first(function(h){return /clave/.test(h)});
  M.serie=first(function(h){return /^(serie comprobante|serie|numero comprobante|nro comprobante|num comprobante)$/.test(h)});
  M.ident=first(function(h){return /identificacion.*(receptor|comprador)|ruc.*(receptor|comprador)|^identificacion$|^cedula$/.test(h)});
  M.cliente=first(function(h){return /razon social.*(receptor|comprador)|nombre.*(receptor|comprador)|^cliente$|^comprador$|^receptor$/.test(h)});
  M.tipo=first(function(h){return /^(comprobante|tipo comprobante|tipo doc|tipo documento)$/.test(h)});
  return M;
}
/* ---- Cálculo base / IVA / total de una fila ---- */
function calcMontos(total,sin,iva,b0,fecha){
  var out={base:0,base0:0,iva:0,total:0,estimado:false,fuente:''};
  if(total==null&&sin!=null&&iva!=null)total=r2(sin+iva+(b0||0));
  if(total==null&&sin!=null){total=sin;}
  if(total==null)return null;
  out.total=r2(total);
  if(iva!=null){                                   /* el TXT trae la columna IVA: se usa tal cual */
    out.iva=r2(iva);
    if(out.iva>0){
      out.base=sin!=null?r2(sin):r2(out.total-out.iva-(b0||0));
      out.base0=r2(Math.max(0,out.total-out.base-out.iva));
    }else{
      out.base=0;out.base0=sin!=null?r2(sin):out.total;
    }
    out.fuente='columna IVA';
  }else if(sin!=null){                              /* trae base e importe total: IVA = total - base */
    var d=r2(out.total-sin);
    if(d>0.004){out.base=r2(sin);out.iva=d;}else{out.base0=out.total;}
    out.fuente='total − valor sin impuestos';
  }else{                                            /* solo total: se estima con la tarifa vigente */
    var t=tarifa(fecha);
    out.base=r2(out.total/(1+t));out.iva=r2(out.total-out.base);out.estimado=true;out.fuente='ESTIMADO ('+Math.round(t*100)+'%)';
  }
  return out;
}
/* ---- Parser del TXT/CSV de comprobantes emitidos ---- */
window._leerTxtVarios=async function(inp){
  var fs=Array.from((inp&&inp.files)||[]),out=[],hdr=null;
  for(var i=0;i<fs.length;i++){
    var t=await fs[i].text();if(t.charCodeAt(0)===0xFEFF)t=t.slice(1);
    var ls=t.split(/\r?\n/);
    if(i===0){hdr=normH(ls[0]);out=ls}else{if(normH(ls[0])===hdr)ls=ls.slice(1);out=out.concat(ls)}
  }
  return out.join('\n');
};
window._txtVentasParse=function(text){
  if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
  var lines=text.split(/\r?\n/).map(function(l){return l.trim()}).filter(function(l){return l&&l.charAt(0)!=='#'&&!/^={3,}/.test(l)});
  if(!lines.length)return{recs:[],omit:0,M:{},cab:false,sep:'',logs:[]};
  var sample=lines.slice(0,3).join('\n'),sep='\t';
  if((sample.match(/\t/g)||[]).length>=2)sep='\t';
  else if((sample.match(/\|/g)||[]).length>=3)sep='|';
  else if((sample.match(/;/g)||[]).length>=3)sep=';';
  else if((sample.match(/,/g)||[]).length>=4)sep=',';
  function split(l){
    if(sep===','){var o=[],c='',q=false;for(var i=0;i<l.length;i++){var ch=l[i];if(ch==='"'){q=!q;continue}if(ch===','&&!q){o.push(c.trim());c='';continue}c+=ch}o.push(c.trim());return o}
    return l.split(sep).map(function(c){return c.trim().replace(/^"|"$/g,'')});
  }
  var rows=lines.map(split);
  var cab=/fecha|clave|ruc|cliente|total|secuencial|comprobante|autoriz|valor|importe|receptor|iva/.test(rows[0].map(normH).join(' '));
  var M=cab?mapCols(rows[0]):{total:-1,sin:-1,iva:-1,base0:-1,fecha:-1,clave:-1,serie:-1,ident:-1,cliente:-1,tipo:-1};
  var recs=[],omit=0,logs=[];
  for(var r=cab?1:0;r<rows.length;r++){
    var p=rows[r];if(!p||p.length<2)continue;
    var clave=(M.clave>=0&&String(p[M.clave]).replace(/\D/g,'').length===49)?String(p[M.clave]).replace(/\D/g,''):clave49(p);
    var ic=infoClave(clave);
    var tipoTxt=M.tipo>=0?String(p[M.tipo]||''):'';
    if((ic&&ic.tipoDoc&&ic.tipoDoc!=='01'&&ic.tipoDoc!=='03')||/retenci|cr[eé]dito|d[eé]bito|gu[ií]a/i.test(tipoTxt)){omit++;logs.push('Fila '+(r+1)+': no es factura ('+(tipoTxt||('tipo '+ic.tipoDoc))+')');continue}
    var fecha=fechaISO(M.fecha>=0?p[M.fecha]:'')||(ic?ic.fecha:'');
    var num='';
    if(M.serie>=0&&/\d{3}-\d{3}-\d+/.test(p[M.serie]))num=p[M.serie].match(/\d{3}-\d{3}-\d+/)[0];
    if(!num&&ic)num=ic.num;
    if(!num){for(var k=0;k<p.length;k++){var mm=String(p[k]).match(/^\d{3}-\d{3}-\d{7,9}$/);if(mm){num=mm[0];break}}}
    var ident=M.ident>=0?String(p[M.ident]||'').replace(/\D/g,''):'';
    if(!ident){for(var k2=0;k2<p.length;k2++){var d=String(p[k2]).replace(/\D/g,'');if(d==='9999999999999'||((d.length===10||d.length===13)&&!/[-\/]/.test(p[k2])&&String(p[k2]).replace(/\D/g,'')===String(p[k2]).trim())){ident=d;break}}}
    var cliente=(M.cliente>=0?p[M.cliente]:'')||'';
    var total=null,sin=null,iva=null,b0=null;
    if(cab){
      total=M.total>=0?nm(p[M.total]):null;sin=M.sin>=0?nm(p[M.sin]):null;iva=M.iva>=0?nm(p[M.iva]):null;b0=M.base0>=0?nm(p[M.base0]):null;
    }else{                                         /* sin cabecera: últimas 3 cifras = base, IVA, total */
      var ns=[];for(var j=0;j<p.length;j++){if(String(p[j]).replace(/\D/g,'').length>=10||/[\/]/.test(p[j])||/^\d{3}-\d{3}-/.test(p[j]))continue;var v=nm(p[j]);if(v!=null&&v>=0&&v<1e7)ns.push(v)}
      if(ns.length>=3&&Math.abs(ns[ns.length-3]+ns[ns.length-2]-ns[ns.length-1])<=0.02){sin=ns[ns.length-3];iva=ns[ns.length-2];total=ns[ns.length-1]}
      else if(ns.length)total=ns[ns.length-1];
    }
    var mo=calcMontos(total,sin,iva,b0,fecha);
    if(!mo||mo.total<=0||(!clave&&!num)){omit++;logs.push('Fila '+(r+1)+': sin monto o sin número/clave');continue}
    recs.push({fecha:fecha||new Date().toISOString().slice(0,10),num:num,clave:clave,ident:ident,cliente:cliente||ident||'Cliente no indicado (TXT SRI)',
      base:mo.base,base0:mo.base0,iva:mo.iva,total:mo.total,estimado:mo.estimado,fuente:mo.fuente,ic:ic});
  }
  return{recs:recs,omit:omit,M:M,cab:cab,sep:sep,logs:logs,hdr:cab?rows[0]:[]};
};
function nombreCols(res){
  if(!res.cab)return 'sin cabecera (se usan las 3 últimas cifras de cada fila)';
  var h=res.hdr,M=res.M;
  function n(i){return i>=0?h[i]:'—'}
  return 'Base←'+n(M.sin)+' · IVA←'+n(M.iva)+' · Total←'+n(M.total);
}
function buscarVenta(rec){
  return (activeCli.contData.ventas||[]).find(function(v){
    return (rec.clave&&v.claveAcceso===rec.clave)||(rec.num&&v.num===rec.num&&v.fecha===rec.fecha);
  });
}
function reAsiento(v){
  try{
    activeCli.contData.asientos=(activeCli.contData.asientos||[]).filter(function(a){return a.ref!=='venta-'+v.id});
    if(typeof postAsiento==='function'&&v.total>0){
      var L=[{cuenta:'Caja',debe:v.total,haber:0},{cuenta:'Ventas',debe:0,haber:r2(v.total-(v.iva||0))}];
      if(v.iva>0)L.push({cuenta:'IVA por Pagar',debe:0,haber:v.iva});
      postAsiento(v.fecha,'Venta SRI '+v.num,L,'venta-'+v.id);
    }
  }catch(e){console.warn(e)}
}
function cambia(v,m){return r2(v.base)!==r2(m.base)||r2(v.base0)!==r2(m.base0)||r2(v.iva)!==r2(m.iva)||r2(v.total)!==r2(m.total)}
/* ---- Previsualización ---- */
window.previsualizarTxtVentasSRI=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=$('impTxtEmitidos');
  if(!inp||!inp.files||!inp.files.length){toast('Seleccione archivo TXT/CSV',true);return}
  var res=window._txtVentasParse(await window._leerTxtVarios(inp));
  var est=res.recs.filter(function(x){return x.estimado}).length;
  var show=res.recs.slice(0,60).map(function(x){
    return '<tr'+(x.estimado?' class="bg-amber-50"':'')+'><td class="text-xs">'+x.fecha+'</td><td class="text-xs font-mono">'+(x.num||'—')+'</td>'+
    '<td class="text-xs max-w-[160px] truncate">'+x.cliente+'</td><td class="text-right text-xs">'+fM(x.base+x.base0)+'</td><td class="text-right text-xs font-semibold">'+fM(x.iva)+'</td>'+
    '<td class="text-right text-xs font-semibold">'+fM(x.total)+'</td><td class="text-[10px]">'+x.fuente+'</td></tr>'}).join('');
  var box=$('impXmlPreviewBox');
  if(!box){var par=$('impEmitStatus')||inp;box=document.createElement('div');box.id='impXmlPreviewBox';par.parentNode.insertBefore(box,par.nextSibling)}
  box.classList.remove('hidden');
  box.innerHTML='<div class="p-3 rounded-lg border border-sky-200 bg-white mt-2"><p class="text-xs font-bold mb-1"><i class="fas fa-eye"></i> Previsualización TXT ('+inp.files.length+' archivo(s) · '+res.recs.length+' facturas'+(res.omit?', '+res.omit+' omitidas':'')+')</p>'+
  '<p class="text-[11px] text-slate-600 mb-2">Columnas detectadas: <b>'+nombreCols(res)+'</b></p>'+
  (est?'<div class="alert-w show mb-2">'+est+' fila(s) no traen IVA ni base en el TXT: el IVA se <b>estima</b> con la tarifa vigente (filas amarillas). Para valores exactos use el XML autorizado.</div>':'')+
  '<div class="overflow-x-auto max-h-56 overflow-y-auto"><table class="tbl text-xs"><thead><tr><th>Fecha</th><th>N°</th><th>Cliente</th><th class="text-right">Base</th><th class="text-right">IVA</th><th class="text-right">Total</th><th>Origen del IVA</th></tr></thead><tbody>'+show+'</tbody></table></div>'+
  '<div class="flex gap-2 mt-3"><button class="btn btn-g btn-sm" onclick="importarTxtVentasSRI()"><i class="fas fa-check"></i> Confirmar e importar TXT</button>'+
  '<button class="btn btn-o btn-sm" onclick="document.getElementById(\'impXmlPreviewBox\').classList.add(\'hidden\')">Cancelar</button></div></div>';
  toast('TXT previsualizado · '+res.recs.length+' facturas');
};
/* ---- Importación (nuevas + corrección de las ya importadas con IVA en cero) ---- */
window.importarTxtVentasSRI=async function(){
  if(!activeCli){toast('Entre a un cliente primero',true);return}
  var inp=$('impTxtEmitidos');
  if(!inp||!inp.files||!inp.files.length){toast('Seleccione archivo TXT/CSV del facturador SRI',true);return}
  ensure(activeCli);
  var res=window._txtVentasParse(await window._leerTxtVarios(inp));
  var n=0,fixed=0,same=0,est=0;
  res.recs.forEach(function(x,i){
    var v=buscarVenta(x);
    var m={base:x.base,base0:x.base0,iva:x.iva,total:x.total};
    if(v){
      /* no pisar valores exactos con una estimación */
      if(x.estimado&&r2(v.iva)!==0){same++;return}
      if(cambia(v,m)){v.base=m.base;v.base0=m.base0;v.iva=m.iva;v.total=m.total;v.cobrado=m.total;v.ivaEstimado=!!x.estimado;v.claveAcceso=v.claveAcceso||x.clave;reAsiento(v);fixed++;if(x.estimado)est++}else same++;
      return;
    }
    var id=typeof nId==='function'?nId(activeCli.contData.ventas):Date.now()+i;
    var venta={id:id,fecha:x.fecha,cliente:x.cliente,ident:x.ident,
      tipoId:x.ident==='9999999999999'?'CONSUMIDOR_FINAL':(x.ident.length===13?'RUC':'CEDULA'),
      num:x.num,estab:x.ic?x.ic.estab:(x.num.split('-')[0]||'001'),ptoEmi:x.ic?x.ic.pto:(x.num.split('-')[1]||'001'),codDoc:'01',
      base:m.base,base0:m.base0,iva:m.iva,total:m.total,pago:'Importado SRI',cobrado:m.total,lineas:[],estado:'EMITIDA',
      claveAcceso:x.clave,nroAuth:x.clave,origenImport:'SRI_EMITIDOS',ivaEstimado:!!x.estimado};
    activeCli.contData.ventas.push(venta);reAsiento(venta);n++;if(x.estimado)est++;
  });
  if(typeof bit==='function')bit('Importó ventas SRI',n+' nuevas, '+fixed+' corregidas');
  if(typeof sv==='function')sv();
  if(typeof rVentas==='function')rVentas();
  var msg=inp.files.length+' archivo(s) · Nuevas: '+n+' · Corregidas: '+fixed+' · Sin cambios: '+same+' · Omitidas: '+res.omit+' · '+nombreCols(res)+(est?' · ⚠ '+est+' con IVA ESTIMADO (el TXT no trae IVA)':'');
  var st=$('impEmitStatus');if(st)st.textContent=msg;
  toast((n||fixed)?('Ventas: '+n+' nuevas · '+fixed+' corregidas'+(est?' (IVA estimado en '+est+')':'')):'No hubo cambios',!(n||fixed));
  var box=$('impXmlPreviewBox');if(box)box.classList.add('hidden');
  inp.value='';
};
/* ---- XML: si la factura ya existía con IVA distinto (p. ej. en cero), se corrige con el XML ---- */
var _cx=window.confirmarImportXmlVentas;
window.confirmarImportXmlVentas=function(){
  var fixed=0;
  try{
    if(activeCli&&window._xmlVentasPendientes){
      window._xmlVentasPendientes.forEach(function(rec){
        var v=buscarVenta({clave:rec.claveAcceso||'',num:rec.num||'',fecha:rec.fecha});
        var m={base:+rec.base||0,base0:+rec.base0||0,iva:+rec.iva||0,total:+rec.total||0};
        if(v&&m.total>0&&cambia(v,m)){v.base=m.base;v.base0=m.base0;v.iva=m.iva;v.total=m.total;v.cobrado=m.total;v.ivaEstimado=false;reAsiento(v);fixed++}
      });
    }
  }catch(e){console.warn(e)}
  var r=typeof _cx==='function'?_cx.apply(this,arguments):undefined;
  if(fixed){try{sv();rVentas();var st=$('impEmitStatus');if(st)st.textContent=(st.textContent||'')+' · '+fixed+' corregidas con IVA del XML';toast(fixed+' ventas corregidas con el IVA del XML')}catch(e){}}
  return r;
};
console.log('JAVTEFA v6.50 OK — ventas TXT/XML con IVA exacto');
})();

