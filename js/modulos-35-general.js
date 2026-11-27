/* js/modulos-35-general.js - generado por dividir_erp.ps1 desde JAVTEFA_ERP (21).html */
/* ==== bloque original: lineas 25073-25125 ==== */
/* v9.3.1 layout PE: una sola fila de controles, sin margen suelto */
(function(){
  var style = document.createElement('style');
  style.textContent = [
    '#pePanelHost .pe-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.5rem;align-items:end;margin-bottom:.5rem}',
    '@media (max-width:1100px){#pePanelHost .pe-row{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    '@media (max-width:700px){#pePanelHost .pe-row{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '#pePanelHost .pe-row .lbl{margin-bottom:.15rem}',
    '#pePanelHost .pe-checks{display:flex;flex-wrap:wrap;gap:.75rem 1.25rem;align-items:center;margin-bottom:.5rem;font-size:12px}',
    '#pePanelHost .pe-kpi{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.5rem}',
    '@media (max-width:900px){#pePanelHost .pe-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}'
  ].join('\n');
  document.head.appendChild(style);

  var _pintar = window.pintarPanelPE;
  window.pintarPanelPE = function(){
    if(typeof _pintar === 'function') _pintar.apply(this, arguments);
    setTimeout(function(){
      try{
        var host = document.getElementById('pePanelHost');
        if(!host) return;
        // Unificar fila de inputs: localizar peFicha y subir hermanos a una pe-row
        var ficha = document.getElementById('peFicha');
        if(!ficha) return;
        var row = ficha.closest('div.grid') || ficha.parentElement && ficha.parentElement.parentElement;
        if(row && row.classList){
          row.classList.add('pe-row');
          // Asegurar que margen esté dentro de la misma grid
          var margen = document.getElementById('peMargen');
          if(margen){
            var mWrap = margen.closest('div');
            if(mWrap && row && !row.contains(mWrap)){
              row.appendChild(mWrap);
            }
          }
        }
        // Compactar checkboxes
        var uf = document.getElementById('peUsarFijosWrap');
        var ig = document.getElementById('peIgnorarCvuWrap');
        if(uf || ig){
          var box = document.createElement('div');
          box.className = 'pe-checks';
          if(uf && uf.parentNode){ uf.style.display = uf.style.display; box.appendChild(uf); }
          if(ig && ig.parentNode){ box.appendChild(ig); }
          if(row && row.parentNode) row.parentNode.insertBefore(box, row.nextSibling);
        }
      }catch(e){ console.warn('layout PE', e); }
    }, 30);
  };
  console.log('v9.3.1 layout PE una fila');
})();
