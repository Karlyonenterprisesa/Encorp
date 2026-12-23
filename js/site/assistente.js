/* ENCORP: pesquisa única da página inicial: aceita palavras ou perguntas (PT/EN) e mostra só os títulos, com ligação. */
(function () {
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var VAZIAS = /^(o|a|os|as|um|uma|de|do|da|dos|das|em|no|na|nos|nas|por|para|pra|com|sem|sobre|que|se|ao|e|ou|como|onde|quando|porque|porqu|quanto|quantos|quantas|quem|qual|quais|posso|pode|devo|fazer|faz|feito|sao|ser|esta|the|an|of|in|on|at|to|for|with|about|is|are|do|does|did|how|where|when|why|what|which|who|can|should|may|much|many|i|you|it|my|be|and|or|me|we|given|done|used|take|taken)$/;
  /* inglês → português (acrescente aqui os termos que faltarem) */
  var EN = { 'blood pressure': 'pressao arterial', 'heart rate': 'frequencia cardiaca', 'vital signs': 'sinais vitais', 'first aid': 'primeiros socorros', 'hand washing': 'lavagem maos', 'blood sugar': 'glicemia', pulse: 'pulso', temperature: 'temperatura', fever: 'febre', breathing: 'respiracao', pain: 'dor', wound: 'ferida', dressing: 'curativo', injection: 'injeccao', catheter: 'cateter', bath: 'banho', bed: 'leito', nurse: 'enfermeiro', patient: 'doente', bleeding: 'hemorragia', burn: 'queimadura', fracture: 'fractura', choking: 'engasgamento', seizure: 'convulsao', shock: 'choque', drug: 'medicamento', medicine: 'medicamento', hands: 'maos', wash: 'lavagem', oxygen: 'oxigenio', diabetes: 'diabetes', malaria: 'malaria', hypertension: 'hipertensao', measure: 'medir', pressure: 'pressao', ulcer: 'ulcera', urine: 'urina', feeding: 'alimentacao' };
  /* grafias de Portugal/Moçambique e do Brasil */
  var VAR = { injeccao: 'injecao', fractura: 'fratura', oxigenio: 'oxigenio', tensao: 'pressao', utente: 'paciente', doente: 'paciente', penso: 'curativo', algaliacao: 'sondagem' };
  function analisar(q) {
    var n = norm(q).replace(/[^a-z0-9 ]+/g, ' ');
    Object.keys(EN).forEach(function (k) { n = n.replace(new RegExp('\\b' + k + 's?\\b', 'g'), EN[k]); });
    var p = n.split(/\s+/).filter(Boolean), uteis = p.filter(function (w) { return w.length > 1 && !VAZIAS.test(w); });
    return (uteis.length ? uteis : p).map(function (w) { return VAR[w] ? [w, VAR[w]] : [w]; });
  }
  function tem(txt, g) { return g.some(function (w) { return txt.indexOf(w) >= 0; }); }
  function procurar(q, docs) {
    var grupos = analisar(q); if (!grupos.length) return [];
    /* palavras raras valem mais; o título vale mais do que o texto */
    var peso = grupos.map(function (g) { return Math.log(1 + docs.length / (1 + docs.filter(function (d) { return tem(d.n, g) || tem(d.nt, g); }).length)); });
    var total = peso.reduce(function (s, p) { return s + p; }, 0);
    return docs.map(function (d) {
      var achado = 0, pontos = 0;
      grupos.forEach(function (g, i) {
        var t = tem(d.nt, g), x = tem(d.n, g);
        if (t || x) achado += peso[i];
        pontos += peso[i] * ((t ? 4 : 0) + (x ? 1 + Math.min(5, d.n.split(g[0]).length - 1) / 5 : 0));
      });
      return achado >= total * 0.7 ? { t: d.t, u: d.u, p: pontos } : null;
    }).filter(Boolean).sort(function (a, b) { return b.p - a.p; }).slice(0, 10);
  }
  if (typeof module !== 'undefined') { module.exports = procurar; return; }

  var inp = document.getElementById('searchInputGlobal'); if (!inp) return;
  var barra = inp.closest('.searchbar'), base, espera;
  inp.placeholder = 'Pesquisar ou perguntar…';
  var doencas = document.createElement('p'); doencas.style.margin = '6px 14px';
  doencas.innerHTML = '<a href="/doencas/">Doenças comuns: tratamento e cuidados</a>';
  barra.parentNode.insertBefore(doencas, barra.nextSibling);
  function json(u) { return fetch(u).then(function (x) { if (!x.ok) throw 0; return x.json(); }); }
  function carregar() {
    return base || (base = Promise.all([json('/search-index.json'), json('/search-texto.json'), json('/js/dados/manual-texto.json')]).then(function (v) {
      return v[0].map(function (d, i) { return { t: d.t, u: d.u, x: v[1][i] || d.d || '' }; }).concat(v[2]).map(function (d) { d.n = norm(d.x); d.nt = norm(d.t); return d; });
    }).catch(function (e) { base = null; throw e; }));
  }
  function caixa() {
    var c = document.getElementById('globalSearchResults');
    if (!c) { c = document.createElement('div'); c.id = 'globalSearchResults'; c.className = 'gs-results'; c.setAttribute('aria-live', 'polite'); barra.parentNode.insertBefore(c, barra.nextSibling); }
    return c;
  }
  function aviso(txt) { var e = document.createElement('div'); e.className = 'gs-empty'; e.textContent = txt; caixa().appendChild(e); }
  function mostrar() {
    var q = inp.value.trim(), c = document.getElementById('globalSearchResults');
    if (q.length < 2) { if (c) c.remove(); return; }
    carregar().then(function (docs) {
      if (q !== inp.value.trim()) return;
      var res = procurar(q, docs); caixa().textContent = '';
      if (!res.length) return aviso('Sem resultados. Tente outras palavras.');
      res.forEach(function (m) {
        var a = document.createElement('a'); a.className = 'gs-hit'; a.href = m.u;
        a.appendChild(document.createElement('span')).textContent = m.t;
        a.appendChild(document.createElement('b')).textContent = '›';
        caixa().appendChild(a);
      });
    }).catch(function () { caixa().textContent = ''; aviso('Sem ligação. Tente novamente.'); });
  }
  window.runGlobalSearch = mostrar;
  inp.addEventListener('input', function () { clearTimeout(espera); espera = setTimeout(mostrar, 250); });
})();
