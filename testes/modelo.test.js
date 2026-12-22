'use strict';
// Verificação numérica dos teoremas de docs/METODOS.md (seção 6).
const test = require('node:test');
const assert = require('node:assert');
const motor = require('../src/motor.js');
const modelo = require('../src/modelo.js');
const populacao = require('../src/populacao.js');

const NAO = { imc: 25, fraturaPrevia: false, parental: false, tabagismo: false, glicocorticoide: 'nao', alcool: false, artriteReumatoide: false, diabetes: 'nao', quedas: 0 };
const p = (pac, op) => modelo.probabilidades(pac, op || {}, null);

test('Teorema 1 (calibração): a média populacional da taxa individual reproduz a taxa brasileira — sem DMO', () => {
  const rng = motor.criarRng(1);
  for (const sexo of ['M', 'H']) for (const idade of [55, 70, 85]) {
    const base = modelo.basePadrao(sexo);
    const N = 150000, s = { Q: 0, N: 0, D: 0 };
    for (let i = 0; i < N; i++) { const e = modelo.taxas(populacao.pessoa(sexo, idade, rng), {}, null).em(idade); s.Q += e.R.Q; s.N += e.R.N; s.D += e.R.D; }
    for (const k of ['Q', 'N', 'D']) assert.ok(Math.abs(s[k] / N - 1) < 0.02, `${sexo} ${idade} ${k}: razão média ${s[k] / N}`);
    assert.ok(base.quadril(idade) > 0);
  }
});

test('Teorema 1 (calibração) — com DMO: T-score sorteado de forma coerente com os fatores', () => {
  const rng = motor.criarRng(2);
  for (const sexo of ['M', 'H']) for (const idade of [55, 70, 85]) {
    const N = 300000, s = { Q: 0, N: 0, D: 0 };
    for (let i = 0; i < N; i++) { const e = modelo.taxas(populacao.pessoa(sexo, idade, rng, { comDMO: true }), {}, null).em(idade); s.Q += e.R.Q; s.N += e.R.N; s.D += e.R.D; }
    for (const k of ['Q', 'N', 'D']) assert.ok(Math.abs(s[k] / N - 1) < 0.04, `${sexo} ${idade} ${k}: razão média ${s[k] / N}`);
  }
});

test('Teorema 1 ao longo do horizonte: o perfil da linha de base continua calibrado 5 e 9,5 anos depois', () => {
  const rng = motor.criarRng(12);
  for (const sexo of ['M', 'H']) for (const idade of [57, 73]) {
    const N = 80000, s = { 5: { Q: 0, N: 0, D: 0 }, 9.5: { Q: 0, N: 0, D: 0 } };
    for (let i = 0; i < N; i++) { const t = modelo.taxas(populacao.pessoa(sexo, idade, rng, { comDMO: true }), {}, null); for (const d of [5, 9.5]) { const R = t.em(idade + d).R; s[d].Q += R.Q; s[d].N += R.N; s[d].D += R.D; } }
    for (const d of [5, 9.5]) for (const k of ['Q', 'N', 'D']) assert.ok(Math.abs(s[d][k] / N - 1) < 0.04, `${sexo} ${idade}+${d} ${k}: ${s[d][k] / N}`);
  }
});

test('o T-score da população sintética tem a média e o desvio-padrão marginais publicados', () => {
  const rng = motor.criarRng(13);
  for (const [sexo, idade, media, dp] of [['M', 73, -1.68, 1.03], ['H', 72, -0.91, 1.09]]) {
    const N = 60000; let a = 0, b = 0;
    for (let i = 0; i < N; i++) { const T = populacao.pessoa(sexo, idade, rng, { comDMO: true }).tScoreColo; a += T; b += T * T; }
    a /= N; assert.ok(Math.abs(a - media) < 0.02 && Math.abs(Math.sqrt(b / N - a * a) - dp) < 0.02, `${sexo}: ${a} ${Math.sqrt(b / N - a * a)}`);
  }
});

test('Teorema 2 com DMO: omitir fatores = média da taxa sobre a distribuição deles condicionada ao T-score', () => {
  // conta independente: Bayes direto sobre IMC e diabetes, com as taxas dos perfis completos
  for (const sexo of ['M', 'H']) for (const idade of [52, 65, 83]) for (const T of [-3.5, -1.5, 0.5]) for (const d of [0, 7]) {
    const F = modelo.criarFatores(sexo, true, null).F, dist = modelo.distribuicaoT(sexo, idade), ref = Object.assign({ sexo, idade, tScoreColo: T }, NAO);
    const num = { Q: 0, N: 0, D: 0 }; let den = 0, teto = false;
    for (const [vi, pi] of F.imc.pop(idade)) for (const [vd, pd] of F.diabetes.pop(idade)) for (const [vq, pq] of F.quedas.pop(idade)) {
      const delta = F.imc.nivel(vi, idade).dT + (vd === 'sim' ? F.diabetes.nivel(vd, idade).dT : 0), r = (T - dist.media - delta + dist.dBarra) / dist.dpCond;
      const w = pi * pd * pq * Math.exp(-r * r / 2), e = modelo.taxas(Object.assign({}, ref, { imc: vi, diabetes: vd, quedas: vq }), {}, null).em(idade + d).R;
      den += w; teto = teto || e.D >= 3; for (const k of ['Q', 'N', 'D']) num[k] += w * e[k];
    }
    const o = modelo.taxas(Object.assign({}, ref, { imc: undefined, diabetes: undefined, quedas: undefined }), {}, null).em(idade + d).R;
    // na morte, o teto de 3 quebra a igualdade exata em perfis extremos (exceção declarada em docs/METODOS.md)
    for (const k of teto ? ['Q', 'N'] : ['Q', 'N', 'D']) assert.ok(Math.abs(o[k] / (num[k] / den) - 1) < 1e-9, `${sexo} ${idade} ${T} ${k}: ${o[k]} x ${num[k] / den}`);
  }
});

test('campo em branco com DMO fica entre os extremos do fator e mantém a calibração populacional', () => {
  const ref = { sexo: 'M', idade: 65, tScoreColo: -1.4 }, q = x => modelo.taxas(Object.assign({}, ref, x), {}, null).em(65).R.Q;
  const imcs = [17, 22, 27.5, 32.5, 38].map(imc => q({ imc })); assert.ok(q({}) > Math.min(...imcs) && q({}) < Math.max(...imcs));
  const rng = motor.criarRng(14), N = 80000; let s = 0;
  for (let i = 0; i < N; i++) { const p = populacao.pessoa('M', 65, rng, { comDMO: true }); s += q({ tScoreColo: p.tScoreColo, fraturaPrevia: p.fraturaPrevia }); }
  assert.ok(Math.abs(s / N - 1) < 0.03, 'média com só T-score e fratura prévia: ' + s / N);
});

test('Teorema 2 (dado ausente = média): sem nenhum fator informado, a taxa individual é a populacional', () => {
  for (const sexo of ['M', 'H']) for (const idade of [50, 65, 80, 95]) {
    const R = modelo.taxas({ sexo, idade }, {}, null).em(idade).R;
    assert.ok(Math.abs(R.Q - 1) < 1e-12 && Math.abs(R.N - 1) < 1e-12 && Math.abs(R.D - 1) < 1e-12);
  }
});

test('coerência: quadril <= fratura maior; probabilidades em [0,1]; morte e fratura coerentes', () => {
  const rng = motor.criarRng(3);
  for (let i = 0; i < 3000; i++) {
    const pac = populacao.pessoa(i % 2 ? 'M' : 'H', 45 + 50 * rng.uniforme(), rng, { comDMO: i % 3 === 0 });
    const r = p(pac);
    assert.ok(r.quadril >= 0 && r.maior <= 1 && r.quadril <= r.maior + 1e-12, JSON.stringify([pac, r]));
    const t = modelo.taxas(pac, {}, null), m = motor.probabilidade(a => t.em(a).Q + t.em(a).N, a => t.em(a).D, pac.idade, 10, 0.25);
    assert.ok(Math.abs(m.pFratura + m.pMorteSemFratura + m.pLivre - 1) < 1e-9);
    assert.ok(r.morte > 0 && r.morte < 1 && m.pMorteSemFratura <= r.morte + 1e-9, 'morte sem fratura <= morte por qualquer trajetória');
  }
});

test('monotonicidade da PROBABILIDADE de quadril para os sete fatores sem excesso de morte dominante (artrite reumatoide e diabetes: ver teste das taxas); T-score menor aumenta o risco', () => {
  for (const sexo of ['M', 'H']) for (const idade of [50, 60, 70, 80]) {
    const ref = Object.assign({ sexo, idade }, NAO), r0 = p(ref);
    const variantes = { fraturaPrevia: true, parental: true, tabagismo: true, glicocorticoide: 'media', alcool: true, quedas: 2, imc: 18 };
    for (const k of Object.keys(variantes)) {
      const r = p(Object.assign({}, ref, { [k]: variantes[k] }));
      assert.ok(r.quadril > r0.quadril, `${sexo} ${idade} ${k}`);
    }
    let ant = 0;
    for (let T = 1; T >= -4; T -= 0.5) { const r = p(Object.assign({}, ref, { tScoreColo: T })); assert.ok(r.quadril > ant && r.maior > 0); ant = r.quadril; }
    const baixa = p(Object.assign({}, ref, { glicocorticoide: 'baixa' })), media = p(Object.assign({}, ref, { glicocorticoide: 'media' })), alta = p(Object.assign({}, ref, { glicocorticoide: 'alta' }));
    assert.ok(baixa.maior < media.maior && media.maior < alta.maior);
    const q = [0, 1, 2, 3].map(n => p(Object.assign({}, ref, { quedas: n })).maior);
    assert.ok(q[0] < q[1] && q[1] < q[2] && q[2] <= q[3] + 1e-9, `${sexo} ${idade} quedas ${q}`);
  }
});

test('monotonicidade das TAXAS: nenhum fator, inclusive artrite reumatoide e diabetes, reduz a taxa de fratura', () => {
  for (const sexo of ['M', 'H']) for (const idade of [45, 60, 75, 90]) for (const T of [undefined, -2]) {
    const ref = Object.assign({ sexo, idade, tScoreColo: T }, NAO), R = x => modelo.taxas(Object.assign({}, ref, x), {}, null).em(idade).R, r0 = R({});
    for (const x of [{ fraturaPrevia: true }, { parental: true }, { tabagismo: true }, { glicocorticoide: 'media' }, { alcool: true }, { artriteReumatoide: true }, { diabetes: 'sim' }, { diabetes: 'menos5' }, { diabetes: 'mais10' }, { quedas: 1 }, { quedas: 3 }]) {
      const r = R(x); assert.ok(r.Q >= r0.Q - 1e-12 && r.N >= r0.N - 1e-12, `${sexo} ${idade} ${JSON.stringify(x)}`);
    }
    const q = [0, 1, 2, 3].map(n => R({ quedas: n })); for (let i = 1; i < 4; i++) assert.ok(q[i].Q >= q[i - 1].Q && q[i].N >= q[i - 1].N, `${sexo} ${idade} quedas ${i}`);
  }
});

test('efeito competitivo: aos 85 anos a artrite reumatoide aumenta a taxa, mas a morte limita a probabilidade (comportamento documentado)', () => {
  const ref = Object.assign({ sexo: 'M', idade: 85 }, NAO), a = p(ref), b = p(Object.assign({}, ref, { artriteReumatoide: true }));
  assert.ok(b.morte > a.morte && Math.abs(b.maior / a.maior - 1) < 0.15);
});

test('aviso de efeito competitivo: em toda idade, sexo e fator, aparece se e só se a probabilidade cai sem queda das taxas', () => {
  const casos = [['fraturaPrevia', true, false], ['parental', true, false], ['tabagismo', true, false], ['glicocorticoide', 'alta', 'nao'], ['alcool', true, false],
    ['artriteReumatoide', true, false], ['imc', 17, 22], ['quedas', 1, 0], ['quedas', 2, 0], ['quedas', 2, 1], ['quedas', 3, 0], ['quedas', 3, 1], ['quedas', 3, 2], ['diabetes', 'sim', 'nao']];
  const deve = {}, avisou = {}; let positivos = 0;
  for (const sexo of ['M', 'H']) for (let idade = 40; idade <= 95; idade += 5) for (const T of [undefined, -2]) for (const [fator, com, sem] of casos) {
    const ref = Object.assign({}, NAO, { sexo, idade, imc: 22, tScoreColo: T }), pac = Object.assign({}, ref, { [fator]: com }), a = p(pac), b = p(Object.assign({}, ref, { [fator]: sem }));
    const id = [sexo, idade, T, fator, com].join(), r = a.razoesNaIdade, s = b.razoesNaIdade;
    if (r.Q >= s.Q * (1 - 1e-9) && r.N >= s.N * (1 - 1e-9) && (a.maior < b.maior * (1 - 1e-9) || a.quadril < b.quadril * (1 - 1e-9))) deve[id] = true;
    avisou[id] = /aparece menor/.test(modelo.avisos(pac).join());
  }
  for (const id of Object.keys(avisou)) { assert.strictEqual(avisou[id], !!deve[id], id); if (avisou[id]) positivos++; }
  assert.ok(positivos > 0);
  for (const id of ['M,85,,artriteReumatoide,true', 'M,90,,quedas,2']) assert.ok(avisou[id], id);
  assert.match(modelo.avisos(Object.assign({}, NAO, { sexo: 'M', idade: 90, quedas: 2 })).join(), /as quedas/);
});

test('versão conservadora: preserva a calibração populacional (Teorema 1) e aproxima o risco da média; encolhimento 1 não altera nada', () => {
  const rng = motor.criarRng(21), N = 100000;
  for (const sexo of ['M', 'H']) for (const comDMO of [false, true]) {
    const s = { Q: 0, N: 0, D: 0 };
    for (let i = 0; i < N; i++) { const e = modelo.taxas(populacao.pessoa(sexo, 70, rng, { comDMO }), { encolhimento: 0.8 }, null).em(70); for (const k of ['Q', 'N', 'D']) s[k] += e.R[k]; }
    for (const k of ['Q', 'N', 'D']) assert.ok(Math.abs(s[k] / N - 1) < 0.04, `${sexo} ${comDMO} ${k}: ${s[k] / N}`);
    const ref = Object.assign({ sexo, idade: 70 }, NAO, comDMO ? { tScoreColo: -3 } : {}), alto = Object.assign({}, ref, { fraturaPrevia: true, parental: true, quedas: 2 }), a = p(alto), c = modelo.conservador(alto);
    assert.ok(c.maior < a.maior && c.quadril < a.quadril && c.maior > p({ sexo, idade: 70 }).maior);
    assert.ok(Math.abs(p(alto, { encolhimento: 1 }).maior - a.maior) < 1e-15);
  }
  assert.throws(() => p({ sexo: 'M', idade: 70 }, { encolhimento: 0 }));
});

test('aviso de fatores somados: a partir de três; intervalo de incerteza inclui a mortalidade', () => {
  const dois = Object.assign({ sexo: 'M', idade: 70 }, NAO, { fraturaPrevia: true, quedas: 1 }), tres = Object.assign({}, dois, { parental: true });
  assert.ok(!/fatores de risco somados/.test(modelo.avisos(dois).join())); assert.match(modelo.avisos(tres).join(), /3 fatores de risco somados/);
  const so = nome => { const z = n => n === nome ? 1 : 0; return modelo.probabilidades(Object.assign({ sexo: 'M', idade: 80 }, NAO, { diabetes: 'sim' }), {}, z).maior; };
  assert.ok(so('morte_diabetes') < so('nenhum') * 0.99);
});

test('diabetes: a razão de morte cai com a idade, é menor no diagnóstico recente, e a tela avisa quando a probabilidade cai', () => {
  const F = modelo.criarFatores('M', false, null).F.diabetes, D = (v, a) => F.nivel(v, a).D;
  assert.ok(D('sim', 50) > D('sim', 68) && D('sim', 68) > D('sim', 80) && D('sim', 80) >= D('sim', 90) && D('sim', 90) >= 1);
  assert.ok(Math.abs(D('sim', 68) - 1.8) < 1e-9 && D('menos5', 68) < D('sim', 68) && D('menos5', 90) >= 1);
  for (const sexo of ['M', 'H']) for (const idade of [60, 70, 80, 90]) for (const diabetes of ['sim', 'menos5', 'mais10']) for (const T of [undefined, -2]) {
    const ref = Object.assign({ sexo, idade, tScoreColo: T }, NAO), a = p(ref), pac = Object.assign({}, ref, { diabetes }), b = p(pac), cai = b.maior < a.maior || b.quadril < a.quadril;
    assert.ok(b.maior > 0.9 * a.maior && b.quadril > 0.95 * a.quadril, `${sexo} ${idade} ${diabetes} ${T}: ${b.maior / a.maior} ${b.quadril / a.quadril}`);
    assert.strictEqual(/aparece menor com o diabetes/.test(modelo.avisos(pac).join()), cai);
  }
});

test('fratura recente nunca fica abaixo da fratura prévia não recente; número e recência não se multiplicam', () => {
  for (const sexo of ['M', 'H']) for (const idade of [45, 60, 75, 85, 92]) for (const sitio of ['vertebral', 'quadril', 'umero', 'antebraco']) for (const numero of [undefined, 1, 3]) {
    const ref = Object.assign({ sexo, idade }, NAO), a = p(Object.assign({}, ref, { fraturaPrevia: { numero } })), b = p(Object.assign({}, ref, { fraturaPrevia: { numero, recente: true, sitio } }));
    assert.ok(b.quadril >= a.quadril - 1e-12 && b.maior >= a.maior - 1e-12, `${sexo} ${idade} ${sitio} ${numero}`);
  }
  // reproduz a razão publicada (K20, Tabela 5): mulher, 60 anos, quadril recente: 3,26 (quadril) e 1,60 (maior)
  const base = Object.assign({ sexo: 'M', idade: 60 }, NAO), s = p(Object.assign({}, base, { fraturaPrevia: true })), r = p(Object.assign({}, base, { fraturaPrevia: { recente: true, sitio: 'quadril' } }));
  assert.ok(Math.abs(r.quadril / s.quadril - 3.26) < 1e-9 && Math.abs(r.maior / s.maior - 1.6) < 1e-9);
});

test('coerência de cada fator entre os modos com e sem DMO: m_com·exp(-g·δ) ≈ m_sem', () => {
  const limite = { imc: 0.35 }; // IMC: as razões com e sem DMO vêm de conjuntos diferentes de coortes (docs/METODOS.md, 4.3)
  for (const sexo of ['M', 'H']) {
    const g = { Q: Math.log({ M: 2.61, H: 2.73 }[sexo]), N: Math.log({ M: (1.58 - 0.25 * 2.03) / 0.75, H: (1.74 - 0.25 * 2.31) / 0.75 }[sexo]) };
    const com = modelo.criarFatores(sexo, true, null).F, sem = modelo.criarFatores(sexo, false, null).F;
    for (const n of modelo.NOMES) for (const [v] of com[n].pop(65)) {
      const c = com[n].nivel(v, 65), s = sem[n].nivel(v, 65); if (!c) continue;
      for (const k of ['Q', 'N']) { const q = c[k] * Math.exp(-g[k] * c.dT) / s[k]; assert.ok(Math.abs(q - 1) < (limite[n] || 0.12), `${sexo} ${n}=${v} ${k}: ${q}`); }
    }
  }
});

test('coerência com/sem DMO: a média, sobre o T-score, do risco com DMO aproxima o risco sem DMO', () => {
  // população inteira de mesma idade e sexo: média das probabilidades com DMO ~ média sem DMO
  const rng = motor.criarRng(5);
  for (const sexo of ['M', 'H']) {
    let a = 0, b = 0; const N = 20000;
    for (let i = 0; i < N; i++) {
      const pac = populacao.pessoa(sexo, 70, rng, { comDMO: true });
      a += p(pac, { passo: 1 }).quadril; const sem = Object.assign({}, pac); delete sem.tScoreColo; b += p(sem, { passo: 1 }).quadril;
    }
    assert.ok(Math.abs(a / b - 1) < 0.06, `${sexo}: com DMO/sem DMO = ${a / b}`);
  }
});

test('validação de entrada e intervalo de incerteza', () => {
  assert.throws(() => modelo.calcular({ sexo: 'X', idade: 60 }));
  assert.throws(() => modelo.calcular({ sexo: 'M', idade: 30 }));
  for (const x of [{ quedas: -1 }, { quedas: 1.5 }, { diabetes: 'talvez' }, { glicocorticoide: 'x' }, { tScoreColuna: -9 }, { tScoreColo: '-2.5' }, { quedas: Infinity }, { fraturaPrevia: { numero: Infinity } }, { imc: NaN }, { fraturaPrevia: { numero: 1.5 } }, { fraturaPrevia: { recente: true } }, { fraturaPrevia: { numero: 0, recente: true, sitio: 'quadril' } }]) assert.throws(() => modelo.calcular(Object.assign({ sexo: 'M', idade: 60 }, x)), JSON.stringify(x));
  assert.strictEqual(p({ sexo: 'M', idade: 60, fraturaPrevia: { numero: 0 } }).maior, p({ sexo: 'M', idade: 60, fraturaPrevia: false }).maior);
  assert.match(modelo.calcular({ sexo: 'M', idade: 60, tScoreColuna: -3 }, { simulacoes: 0 }).avisos.join(), /coluna lombar foi ignorado/);
  for (const fonte of ['bravos', 'sih']) { const i = modelo.calcular({ sexo: 'M', idade: 70 }, { fonte, simulacoes: 200 }).intervalo.quadril; assert.ok(i[1] / i[0] > 1.2, 'fonte única também tem incerteza'); }
  const r = modelo.calcular(Object.assign({ sexo: 'M', idade: 70 }, NAO, { fraturaPrevia: true }), { simulacoes: 200 });
  assert.ok(r.intervalo.maior[0] < r.maior && r.maior < r.intervalo.maior[1]);
  assert.ok(r.intervalo.quadril[0] < r.quadril && r.quadril < r.intervalo.quadril[1]);
});
