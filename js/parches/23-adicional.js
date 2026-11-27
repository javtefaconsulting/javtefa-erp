/* js/parches/23-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 39098-39175 ==== */
/* JAVTEFA · Fix F104 compras: desglose base tarifa≠0 / base 0% (casillas 500/507) */
(function(){
'use strict';
function r2(x){var n=Number(x);return isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0}
function tasaFecha(f){return String(f||'')>='2024-04-01'?15:12}
function esRiseNP(g){return /rise|negocio\s*popular|\brimpe\s*n/.test([g.tipoDoc,g.tipoComprobante,g.regimenProv,g.prov,g.obs,g.tipoGasto].map(function(x){return String(x||'').toLowerCase()}).join(' '))}
function esAF(g){return typeof esActivoFijoCompra==='function'?esActivoFijoCompra(g):/activo\s*fijo|ppe|propiedad\s*planta/i.test(String((g&&g.tipoGasto)||''))}
function tx(n,t){var e=n.getElementsByTagName(t)[0];return e?e.textContent.trim():''}

/* 1) Exacto: totalImpuesto del XML autorizado */
function desdeXml(txt){
  var d=new DOMParser().parseFromString(txt,'text/xml'),ti=d.getElementsByTagName('totalImpuesto'),b15=0,b0=0,f=false;
  for(var i=0;i<ti.length;i++){
    if(tx(ti[i],'codigo')!=='2')continue;f=true;
    var cp=tx(ti[i],'codigoPorcentaje'),base=+tx(ti[i],'baseImponible')||0,val=+tx(ti[i],'valor')||0;
    if(val>0||['2','3','4','5','8','10'].indexOf(cp)>=0)b15+=base;else b0+=base;
  }
  return f?{b15:r2(b15),b0:r2(b0)}:null;
}
/* 2) Sin XML: busca qué líneas suman la base 0% de modo que IVA = tarifa × base gravada */
function porLineas(x,sin,iv,t){
  var L=(x.lineas||[]).map(function(l){return Math.round(r2(l.total)*100)}).filter(function(c){return c>0});
  if(!L.length||L.length>22)return null;
  if(Math.abs(L.reduce(function(a,b){return a+b},0)-Math.round(sin*100))>3)return null;
  var cap=Math.round(sin*100),m=new Map();m.set(0,[]);
  L.forEach(function(c,i){var add=[];m.forEach(function(v,k){var n=k+c;if(n<=cap&&!m.has(n))add.push([n,v.concat(i)])});add.forEach(function(p){m.set(p[0],p[1])})});
  var est=sin-iv*100/t,best=null;
  m.forEach(function(idx,k){var b0=k/100;if(Math.abs(b0-est)>0.08)return;var b15=r2(sin-b0);if(r2(b15*t/100)!==iv)return;
    var sc=idx.length+Math.abs(b0-est);if(!best||sc<best.sc)best={b0:b0,b15:b15,sc:sc}});
  return best;
}
function splitCompra(x){
  if(x._sf==='xml'||x._sf==='manual')return false;
  var tot=r2(x.total),iv=r2(x.iva),b=r2(x.base),b0=r2(x.base0),sin=r2(tot-iv),r=null,fuente='',a=[x.base,x.base0];
  if(x.xmlRaw&&typeof DOMParser!=='undefined'){try{r=desdeXml(x.xmlRaw);fuente='xml'}catch(e){r=null}}
  if(!r){
    if(iv<=0)return false;
    var t=tasaFecha(x.fecha);
    if(b>0&&b0>0&&Math.abs(b+b0-sin)<=0.03){x._sf=x._sf||'registro';return false}      /* ya viene desglosada */
    if(b0<=0.02&&Math.abs(r2(b*t/100)-iv)<=0.02){x._sf='registro';return false}        /* toda gravada */
    r=porLineas(x,sin,iv,t);fuente='lineas';
    if(!r){var g=Math.min(sin,r2(iv*100/t));r={b15:g,b0:r2(sin-g)};fuente='iva'}
  }
  x.base=r.b15;x.base0=r.b0;x._sf=fuente;x._rev=(fuente!=='xml');
  return a[0]!==x.base||a[1]!==x.base0;
}
window.splitCompraIVA=splitCompra;

window.sumComprasF104=function(perOrDesde,hasta){
  if(!activeCli)return{c15:0,c0:0,ci:0,af15:0,af0:0,afi:0,rise:0,nC:0,nAF:0,nRise:0,nRev:0};
  var d=activeCli.contData||{};
  var en=hasta?function(f){return !!f&&(!perOrDesde||f>=perOrDesde)&&(!hasta||f<=hasta)}:function(f){return String(f||'').startsWith(String(perOrDesde||''))};
  var c15=0,c0=0,ci=0,af15=0,af0=0,afi=0,rise=0,nC=0,nAF=0,nRise=0,nRev=0,chg=0;
  (d.compras||[]).forEach(function(x){
    if(!en(x.fecha))return;
    var cl=typeof clasifDe==='function'?clasifDe(x):(x.clasificacion||'NEGOCIO');
    if(cl!=='NEGOCIO')return;
    nC++;
    if(esRiseNP(x)){nRise++;rise=r2(rise+(r2(x.total)>0?r2(x.total):r2(r2(x.base)+r2(x.base0))));return}
    if(r2(x.iva)>0&&splitCompra(x))chg++;
    var b15=r2(x.base),b0=r2(x.base0),iv=r2(x.iva),tot=r2(x.total),af=esAF(x);
    if(x._rev)nRev++;
    if(iv===0){   /* sin IVA: todo el comprobante es base 0% */
      var m0=tot>0?tot:r2(b15+b0);if(m0<=0)return;
      if(r2(x.base0)!==m0||r2(x.base)!==0){x.base=0;x.base0=m0;x.iva=0;x.total=m0}
      if(af){nAF++;af0=r2(af0+m0)}else c0=r2(c0+m0);return;
    }
    if(af){nAF++;af15=r2(af15+b15);afi=r2(afi+iv);af0=r2(af0+b0)}
    else{c15=r2(c15+b15);ci=r2(ci+iv);c0=r2(c0+b0)}   /* la base 0% de una factura mixta va a la 507 */
  });
  if(chg&&typeof sv==='function')setTimeout(function(){try{sv()}catch(e){}},500);
  if(nRev&&window._f104RevN!==nRev){window._f104RevN=nRev;if(typeof toast==='function')setTimeout(function(){toast(nRev+' compra(s) con IVA tienen la base 0% inferida: verifique con el XML/RIDE',true)},400)}
  return{c15:r2(c15),c0:r2(c0),ci:r2(ci),af15:r2(af15),af0:r2(af0),afi:r2(afi),rise:r2(rise),nC:nC,nAF:nAF,nRise:nRise,nRev:nRev};
};
})();

