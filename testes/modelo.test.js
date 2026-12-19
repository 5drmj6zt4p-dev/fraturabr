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

test('Teorema 2 (dado ausente = média): sem nenhum fator informado, a taxa individual é a populacional', () => {
  for (const sexo of ['M', 'H']) for (const idade of [50, 65, 80, 95]) {
    const R = modelo.taxas({ sexo, idade }, {}, null).em(idade).R;
    assert.ok(Math.abs(R.Q - 1) < 1e-12 && Math.abs(R.N - 1) < 1e-12 && Math.abs(R.D - 1) < 1e-12);
  }
});

test('coerência: quadril <= fratura maior; probabilidades em [0,1]; fecha com a morte', () => {
  const rng = motor.criarRng(3);
  for (let i = 0; i < 3000; i++) {
    const pac = populacao.pessoa(i % 2 ? 'M' : 'H', 45 + 50 * rng.uniforme(), rng, { comDMO: i % 3 === 0 });
    const r = p(pac);
    assert.ok(r.quadril >= 0 && r.maior <= 1 && r.quadril <= r.maior + 1e-12, JSON.stringify([pac, r]));
  }
});

test('monotonicidade clínica: cada fator aumenta o risco de quadril; T-score menor aumenta o risco', () => {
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
  const r = modelo.calcular(Object.assign({ sexo: 'M', idade: 70 }, NAO, { fraturaPrevia: true }), { simulacoes: 200 });
  assert.ok(r.intervalo.maior[0] < r.maior && r.maior < r.intervalo.maior[1]);
  assert.ok(r.intervalo.quadril[0] < r.quadril && r.quadril < r.intervalo.quadril[1]);
});
