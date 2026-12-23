/* Pergunte ao ENCORP: sem IA e sem custos. Reconhece o tipo de pergunta (PT/EN) e mostra frases do próprio site. */
(function () {
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  /* [nome, palavras da pergunta, pistas que a resposta costuma ter]; a ordem conta */
  var TIPOS = [
    ['Quantidade ou valor', /\b(quanto|quantos|quantas|how much|how many|valor|valores|normal range)\b/, /\d|valor|mmhg|bpm|normal/],
    ['Porquê', /\b(porque|por que|para que|why)\b/, /porque|devido|causa|para (evitar|prevenir)|finalidade|objectiv|objetiv/],
    ['Como fazer', /\b(como|how)\b/, /passo|procedimento|deve|colocar|realizar|tecnica|material|lavar|verificar/],
    ['Onde', /\b(onde|where|local|locais)\b/, /local|regiao|sitio|braco|coxa|abdom|arteria|veia|musculo/],
    ['Quando', /\b(quando|when)\b/, /quando|antes|depois|apos|durante|hora|indicad|sempre/],
    ['Quem', /\b(quem|who)\b/, /enfermeir|medico|profissional|tecnico|equipa|equipe/],
    ['Posso fazer', /\b(posso|pode|devo|can|should|may)\b/, /contraindica|evitar|nao deve|cuidado|indicad/],
    ['Quais', /\b(quais|qual|which|list)\b/, /sao|incluem|tipos|sinais|sintomas|materiais/],
    ['O que é', /\b(o que|que e|what|define)\b/, / e a | e o | e um|consiste|define|chama-se/]
  ];
  var VAZIAS = /^(o|a|os|as|um|uma|de|do|da|dos|das|em|no|na|nos|nas|por|para|pra|com|sem|sobre|que|se|ao|e|ou|como|onde|quando|porque|porqu|quanto|quantos|quantas|quem|qual|quais|posso|pode|devo|fazer|faz|feito|sao|ser|esta|the|an|of|in|on|at|to|for|with|about|is|are|do|does|did|how|where|when|why|what|which|who|can|should|may|much|many|i|you|it|my|be|and|or|me|we|given|done|used|take|taken)$/;
  /* inglês → português (acrescente aqui os termos que faltarem) */
  var EN = { 'blood pressure': 'pressao arterial', 'heart rate': 'frequencia cardiaca', 'vital signs': 'sinais vitais', 'first aid': 'primeiros socorros', 'hand washing': 'lavagem maos', 'blood sugar': 'glicemia', pulse: 'pulso', temperature: 'temperatura', fever: 'febre', breathing: 'respiracao', pain: 'dor', wound: 'ferida', dressing: 'curativo', injection: 'injeccao', catheter: 'cateter', bath: 'banho', bed: 'leito', nurse: 'enfermeiro', patient: 'doente', bleeding: 'hemorragia', burn: 'queimadura', fracture: 'fractura', choking: 'engasgamento', seizure: 'convulsao', shock: 'choque', drug: 'medicamento', medicine: 'medicamento', hands: 'maos', wash: 'lavagem', oxygen: 'oxigenio', diabetes: 'diabetes', malaria: 'malaria', hypertension: 'hipertensao', measure: 'medir', pressure: 'pressao', ulcer: 'ulcera', urine: 'urina', feeding: 'alimentacao' };
  /* grafias de Portugal/Moçambique e do Brasil */
  var VAR = { injeccao: 'injecao', fractura: 'fratura', oxigenio: 'oxigenio', tensao: 'pressao', utente: 'paciente', doente: 'paciente', penso: 'curativo', algaliacao: 'sondagem' };
  function analisar(q) {
    var n = norm(q).replace(/[^a-z0-9 ]+/g, ' '), ingles = /\b(how|where|when|why|what|which|who|can|should|the|is)\b/.test(n);
    var tipo = TIPOS.filter(function (t) { return t[1].test(n); })[0];
    Object.keys(EN).forEach(function (k) { n = n.replace(new RegExp('\\b' + k + 's?\\b', 'g'), EN[k]); });
    var grupos = n.split(/\s+/).filter(function (w) { return w.length > 2 && !VAZIAS.test(w); })
      .map(function (w) { return VAR[w] ? [w, VAR[w]] : [w]; });
    return { tipo: tipo, grupos: grupos, ingles: ingles };
  }
  function tem(txt, g) { return g.some(function (w) { return txt.indexOf(w) >= 0; }); }
  function responder(q, docs) {
    var a = analisar(q); if (!a.grupos.length) return { a: a, res: [] };
    /* palavras raras valem mais do que palavras frequentes */
    var peso = a.grupos.map(function (g) { return Math.log(1 + docs.length / (1 + docs.filter(function (d) { return tem(d.n, g); }).length)); });
    var total = peso.reduce(function (s, p) { return s + p; }, 0);
    var res = docs.map(function (d) {
      var achado = 0, titulo = 0;
      a.grupos.forEach(function (g, i) { if (tem(d.n, g)) achado += peso[i]; if (tem(d.nt, g)) titulo += peso[i]; });
      if (achado < total * 0.7) return null;
      var melhor = null;
      (d.x.match(/[^.!?]+[.!?]*/g) || []).forEach(function (f, i, todas) {
        var n = norm(f), p = 0;
        a.grupos.forEach(function (g, j) { if (tem(n, g)) p += peso[j]; });
        if (!p) return;
        if (a.tipo && a.tipo[2].test(n)) p += 1.5;
        if (a.tipo && a.tipo[0] === "O que é" && a.grupos.some(function (g) { return g.some(function (w) { return new RegExp("\\b" + w + " (e|consiste|define)\\b").test(n); }); })) p += 4;
        if (f.length < 40 || f.length > 500) p -= 1;
        if (!melhor || p > melhor.p) melhor = { p: p, f: todas.slice(i, i + 3).join(' ').slice(0, 600).trim() };
      });
      return melhor && { t: d.t, u: d.u, f: melhor.f, p: melhor.p * 2 + achado + titulo };
    }).filter(Boolean).sort(function (x, y) { return y.p - x.p; }).slice(0, 3);
    return { a: a, res: res };
  }
  if (typeof module !== 'undefined') { module.exports = responder; return; }

  var alvo = document.querySelector('.sbb-band'); if (!alvo) return;
  var s = document.createElement('section');
  s.style.cssText = 'max-width:760px;margin:24px auto;padding:0 16px';
  s.innerHTML = '<p><a href="/doencas/">Doenças comuns: tratamento e cuidados</a></p><h2>Pergunte ao ENCORP / Ask ENCORP</h2><p>Mostra trechos desta plataforma. Não substitui um profissional de saúde.</p><p class="ini"></p><input type="search" list="ec-sug" aria-label="A sua pergunta" placeholder="Como medir a pressão arterial?" style="width:100%;box-sizing:border-box;padding:12px;font:inherit"><datalist id="ec-sug"></datalist><button type="button" class="sbb-btn">Perguntar</button><div aria-live="polite" style="margin-top:12px"></div>';
  alvo.parentNode.insertBefore(s, alvo);
  var t = s.querySelector('input'), b = s.querySelector('button'), r = s.querySelector('div'), dl = s.querySelector('datalist'), base;
  ['Como', 'Onde', 'Quando', 'O que é', 'Porque', 'Quanto', 'Quais', 'How', 'Where', 'What is'].forEach(function (w) {
    var c = document.createElement('button'); c.type = 'button'; c.textContent = w; c.style.cssText = 'margin:0 6px 6px 0;padding:6px 10px;font:inherit';
    c.onclick = function () { t.value = w + ' '; t.focus(); }; s.querySelector('.ini').appendChild(c);
  });
  function json(u) { return fetch(u).then(function (x) { if (!x.ok) throw 0; return x.json(); }); }
  function carregar() {
    return base || (base = Promise.all([json('/search-index.json'), json('/search-texto.json'), json('/js/dados/manual-texto.json')]).then(function (v) {
      return v[0].map(function (d, i) { return { t: d.t, u: d.u, x: v[1][i] || d.d || '' }; }).concat(v[2]).map(function (d) { d.n = norm(d.x); d.nt = norm(d.t); return d; });
    }).catch(function (e) { base = null; throw e; }));
  }
  function no(tag, txt) { var e = document.createElement(tag); e.textContent = txt; r.appendChild(e); return e; }
  /* antecipa a pergunta: sugere frases completas enquanto a pessoa escreve */
  t.oninput = function () {
    var q = t.value;
    carregar().then(function (docs) {
      var a = analisar(q), ini = a.ingles ? ['What is ', 'How to ', 'Where '] : ['O que é ', 'Como ', 'Onde ', 'Quando '];
      dl.textContent = ''; if (!a.grupos.length) return;
      docs.filter(function (d) { return a.grupos.every(function (g) { return tem(d.nt, g); }); }).slice(0, 3).forEach(function (d) {
        ini.forEach(function (p) { var o = document.createElement('option'); o.value = p + d.t.split(/[:|]/)[0].trim() + '?'; dl.appendChild(o); });
      });
    }).catch(function () {});
  };
  function perguntar() {
    r.textContent = 'A procurar…';
    carregar().then(function (docs) {
      var x = responder(t.value, docs); r.textContent = '';
      if (!x.res.length) return no('p', x.a.ingles ? 'Not found on ENCORP. Try other words.' : 'Não encontrei no ENCORP. Tente outras palavras.');
      if (x.a.tipo) no('p', 'Tipo de pergunta: ' + x.a.tipo[0]);
      if (x.a.ingles) no('p', 'The content below is in Portuguese.');
      x.res.forEach(function (m) { no('blockquote', m.f); var l = no('a', 'Ler mais: ' + m.t); l.href = m.u; });
    }).catch(function () { r.textContent = 'Sem ligação. Tente novamente.'; });
  }
  b.onclick = perguntar; t.onkeydown = function (e) { if (e.key === 'Enter') perguntar(); };
})();
