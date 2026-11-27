/* js/parches/08-javtefa-v116b-patch.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 35529-35569 id=javtefa-v116b-patch ==== */
(function(){
'use strict';
var r2=function(n){return Math.round((+n||0)*100)/100};
function prevPeriod(p){
  var a=String(p||'').split('-').map(Number);
  if(a[1]===1) return (a[0]-1)+'-12';
  return a[0]+'-'+String(a[1]-1).padStart(2,'0');
}
// Si el usuario edita el casillero 605, es el saldo de APERTURA de ese mes
// → se guarda como 615 del mes ANTERIOR para que el arrastre sea consistente
var prevSet=window.f104Set;
window.f104Set=function(per,k,v){
  if(String(k)==='605' && activeCli && v!=='' && v!=null){
    var d=activeCli.contData;
    d.f104H=d.f104H||{};
    var pp=prevPeriod(per);
    d.f104H[pp]=Object.assign({}, d.f104H[pp]||{}, {c615:r2(+v)});
    // no dejar override en f104M que bloquee meses siguientes
    d.f104M=d.f104M||{};
    d.f104M[per]=d.f104M[per]||{};
    // para ESTE mes el calc tomará P.c615; no hace falta M[605]
    delete d.f104M[per][605];
    if(typeof sv==='function') sv();
    if(typeof window.f104Calc==='function') window.f104Calc(per);
    if(typeof rF104Full==='function') rF104Full();
    else if(typeof cargarIva==='function') cargarIva();
    if(typeof toast==='function') toast('605=$'+r2(+v).toFixed(2)+' registrado como saldo de apertura (arrastre desde '+pp+')');
    return;
  }
  if(typeof prevSet==='function') return prevSet.apply(this,arguments);
  // fallback
  if(!activeCli) return;
  var d=activeCli.contData; d.f104M=d.f104M||{}; d.f104M[per]=d.f104M[per]||{};
  if(v==='') delete d.f104M[per][k]; else d.f104M[per][k]=+v;
  if(typeof sv==='function') sv();
  if(typeof rF104Full==='function') rF104Full();
};
console.log('JAVTEFA v10.16b · f104Set 605 → historial mes anterior');
})();
