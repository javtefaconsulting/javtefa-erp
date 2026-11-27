/* js/parches/24-adicional.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 39176-39206 ==== */
/* JAVTEFA · Fix período F104: sigue al selector de IVA Mensual (los meses son nombres, no números) */
(function(){
'use strict';
var MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function $(i){return document.getElementById(i)}
function mesNum(v){var s=String(v==null?'':v).trim().toLowerCase(),n=parseInt(s,10);if(n>=1&&n<=12)return n;var i=MS.indexOf(s);return i>=0?i+1:0}
function perTop(){var m=$('ivaMes'),a=$('ivaAnio');if(!m||!a)return '';var n=mesNum(m.value),y=parseInt(a.value,10);return(n&&y)?y+'-'+String(n).padStart(2,'0'):''}
function normPer(p){var s=String(p||''),q=/^(\d{4})-(.+)$/.exec(s);if(!q)return s;var n=mesNum(q[2]);return n?q[1]+'-'+String(n).padStart(2,'0'):s}
window.f104PerTop=perTop;

/* f104Calc tolera períodos tipo "2025-Octubre" (antes creaba claves basura) */
var _fc=window.f104Calc;
if(typeof _fc==='function'&&!_fc._pn){window.f104Calc=function(per){var a=Array.prototype.slice.call(arguments);a[0]=normPer(per);return _fc.apply(this,a)};window.f104Calc._pn=1}

function limpiar(){try{var d=activeCli&&activeCli.contData;if(!d)return;['f104H','f104M'].forEach(function(k){if(!d[k])return;Object.keys(d[k]).forEach(function(p){if(/^\d{4}-[A-Za-zÁ-ú]/.test(p))delete d[k][p]})})}catch(e){}}

var manual=false,busy=false;
document.addEventListener('change',function(e){var id=e.target&&e.target.id;if(id==='f104Per')manual=true;else if(id==='ivaMes'||id==='ivaAnio')manual=false},true);
var _rf=window.rF104Full;
window.rF104Full=function(){
  var t=perTop(),r,el;limpiar();
  if(t&&!manual&&(el=$('f104Per'))&&el.value!==t)el.value=t;
  r=typeof _rf==='function'?_rf.apply(this,arguments):undefined;
  if(t&&!manual&&!busy&&(el=$('f104Per'))&&el.value!==t){el.value=t;busy=true;try{r=_rf.apply(this,arguments)}finally{busy=false}}
  return r;
};
window.JAV_F104PER={perTop:perTop,normPer:normPer};
})();

