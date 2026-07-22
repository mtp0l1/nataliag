// Harness de teste (Google Maps): stubs de DOM + google.maps, carrega data.js/config.js/app.js reais.
const fs = require('fs'), vm = require('vm');

function El(id){ this.id=id; this.innerHTML=''; this.textContent=''; this.value='ALL'; this._ls={}; }
El.prototype.addEventListener=function(t,f){ this._ls[t]=f; };
El.prototype.getAttribute=function(){ return null; };

const els = {};
['subtitle','btn-csv','btn-geojson','btn-copy','city-select','format-chips','search-input','btn-reset','map','summary-title','counters','format-counts','legend-items','list-title','point-list'].forEach(id => els[id] = new El(id));

const markers = [];
let iwContent = null;
const gm = {
  Map: function(){ this.setCenter=()=>{}; this.setZoom=()=>{}; this.fitBounds=()=>{}; },
  Marker: function(o){
    this.opts=o; this.position=o.position; this._ls={};
    this.addListener=(t,f)=>{ this._ls[t]=f; };
    this.setMap=(m)=>{ if(m===null){ const i=markers.indexOf(this); if(i>=0) markers.splice(i,1); } };
    markers.push(this);
  },
  InfoWindow: function(){ this.setContent=(h)=>{ iwContent=h; }; this.open=()=>{}; },
  LatLngBounds: function(){ this.extend=()=>{}; },
  Size: function(){}, Point: function(){}
};

const sandbox = {
  document: {
    getElementById: (id)=>els[id],
    createElement: ()=>({ set src(v){}, onerror:null, async:true, click(){}, href:'', download:'' }),
    head: { appendChild(){} }
  },
  navigator: { clipboard: { writeText: ()=>Promise.resolve() } },
  alert(){}, prompt(){}, console, google: { maps: gm },
  URL: { createObjectURL:()=>'', revokeObjectURL(){} }, Blob: function(){},
  setTimeout, clearTimeout, encodeURIComponent
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('data.js','utf8'), sandbox);
vm.runInContext('const GOOGLE_MAPS_API_KEY = "CHAVE_DE_TESTE";', sandbox); // simula config.js preenchido
vm.runInContext(fs.readFileSync('app.js','utf8'), sandbox);
sandbox.window.__initOOHMap(); // simula callback do Google Maps carregado

const D = vm.runInContext("OOH_DATA", sandbox);
let fail = 0;
const ok = (cond, msg) => { if(!cond){ fail++; console.log('FAIL:', msg); } };
const popupOf = (m) => { iwContent=null; m._ls['click'](); return iwContent; };

// 1. Todos os pontos válidos plotados (agrupados por coordenada)
const coordSet = new Set(D.pontos.map(p=>p.latitude.toFixed(6)+','+p.longitude.toFixed(6)));
ok(markers.length === coordSet.size, `markers ${markers.length} != coords unicas ${coordSet.size}`);
const totalInMarkers = markers.reduce((s,m)=> s + (popupOf(m).match(/Linha \d+ da planilha/g)||[]).length, 0);
ok(totalInMarkers === D.pontos.length, `pontos em popups ${totalInMarkers} != ${D.pontos.length}`);

// 2. CRITICO: cada ponto -> popup do seu marcador contém endereco E formato da MESMA linha
const escHtml = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const byCoord = {};
markers.forEach(m => byCoord[m.position.lat.toFixed(6)+','+m.position.lng.toFixed(6)] = m);
let checked = 0;
D.pontos.forEach(p => {
  const m = byCoord[p.latitude.toFixed(6)+','+p.longitude.toFixed(6)];
  ok(m, `sem marcador para ${p.id}`);
  if(!m) return;
  const pop = popupOf(m);
  const idx = pop.indexOf('<h4>'+escHtml(p.endereco)+'</h4>');
  ok(idx >= 0, `${p.id} linha ${p.sourceRow}: endereco ausente no popup`);
  if(idx>=0){
    const nextH4 = pop.indexOf('<h4>', idx+4);
    const block = nextH4 === -1 ? pop.slice(idx) : pop.slice(idx, nextH4);
    ok(block.includes('>'+escHtml(p.formatoOriginal)+'</span>'), `${p.id} linha ${p.sourceRow}: formato "${p.formatoOriginal}" nao vinculado ao endereco "${p.endereco}"`);
    ok(pop.includes('Linha '+p.sourceRow+' da planilha'), `${p.id}: sourceRow ausente no popup`);
    checked++;
  }
  // titulo do marcador (tooltip nativo) inclui o formato
  ok(m.opts.title.includes(p.formatoOriginal), `${p.id}: formato ausente no title do marcador`);
});
console.log('pares endereco<->formato verificados em popups:', checked, '/', D.pontos.length);

// 3. Coordenadas compartilhadas listam TODOS os formatos
Object.entries(D.coordenadasCompartilhadas).forEach(([k, ids]) => {
  const m = byCoord[k.split(',').map(Number).map(n=>n.toFixed(6)).join(',')] || byCoord[k];
  ok(m, `coord compartilhada ${k} sem marcador`);
  if(!m) return;
  const pop = popupOf(m);
  ids.forEach(id => {
    const p = D.pontos.find(x=>x.id===id);
    ok(pop.includes(escHtml(p.formatoOriginal)), `coord ${k}: formato de ${id} ausente`);
  });
  ok(pop.includes('na mesma coordenada'), `coord ${k}: popup sem seção multi`);
});

// 4. Lista lateral: cada item tem endereco + badge de formato correto
const list = els['point-list'].innerHTML;
const items = list.split('<li class="point-item">').slice(1);
ok(items.length === D.pontos.length, `lista ${items.length} != ${D.pontos.length}`);
let listOk = 0;
D.pontos.forEach(p => {
  const it = items.find(i => i.includes('data-id="'+p.id+'"'));
  if(it && it.includes(escHtml(p.endereco)) && it.includes('>'+escHtml(p.formatoOriginal)+'</span>')) listOk++;
  else { fail++; console.log('FAIL lista:', p.id); }
});
console.log('pares endereco<->formato verificados na lista:', listOk, '/', D.pontos.length);

// 5. Filtro por cidade
els['city-select'].value = 'NOVA IGUAÇU';
els['city-select']._ls['change']();
const niPts = D.pontos.filter(p=>p.cidade==='NOVA IGUAÇU');
const niInPopups = markers.reduce((s,m)=> s + (popupOf(m).match(/Linha \d+ da planilha/g)||[]).length, 0);
ok(niInPopups === niPts.length, `filtro NOVA IGUAÇU: ${niInPopups} != ${niPts.length}`);
ok(els['summary-title'].textContent === 'NOVA IGUAÇU', 'titulo cidade errado');
ok(els['list-title'].textContent.includes('('+niPts.length+')'), 'contador lista errado');
const niFmts = [...new Set(niPts.map(p=>p.formatoNormalizado))];
const legendCount = (els['legend-items'].innerHTML.match(/legend-item/g)||[]).length;
ok(legendCount === niFmts.length, `legenda ${legendCount} != formatos da cidade ${niFmts.length}`);

// 6. Busca por endereço (dentro do RIO DE JANEIRO)
els['city-select'].value = 'RIO DE JANEIRO';
els['city-select']._ls['change']();
els['search-input']._ls['input']({ target: { value: 'VISCONDE DE PIRAJ' } });
setTimeout(() => {
  const expected = D.pontos.filter(p=>p.cidade==='RIO DE JANEIRO' && p.endereco.toLowerCase().includes('visconde de piraj')).length;
  const got = markers.reduce((s,m)=> s + (popupOf(m).match(/Linha \d+ da planilha/g)||[]).length, 0);
  ok(got === expected, `busca: ${got} != ${expected}`);
  console.log('busca "VISCONDE DE PIRAJ":', got, 'pontos (esperado', expected + ')');
  console.log(fail === 0 ? '\n=== TODOS OS TESTES PASSARAM ===' : `\n=== ${fail} FALHAS ===`);
  process.exit(fail === 0 ? 0 : 1);
}, 300);
