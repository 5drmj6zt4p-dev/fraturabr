'use strict';
const test = require('node:test'), assert = require('node:assert');
const { aalenJohansen, metricas } = require('../validacao/validar_coorte.js'), motor = require('../src/motor.js');

test('Aalen-Johansen: sem censura, é a proporção de eventos de interesse até t', () => {
  const tempo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], evento = [1, 3, 1, 0, 2, 1, 3, 0, 1, 0].map((e, i) => i === 3 || i === 7 || i === 9 ? 3 : e);
  assert.ok(Math.abs(aalenJohansen(tempo, evento, e => e === 1, 6) - 3 / 10) < 1e-12);
});

test('IPCW: com censura independente, O/E ~ 1 e AUC ~ verdadeira quando a previsão é a probabilidade verdadeira', () => {
  const rng = motor.criarRng(9), N = 40000, t = 3, tempo = [], evento = [], pred = [];
  for (let i = 0; i < N; i++) {
    const lam = 0.02 * Math.exp(0.8 * rng.normal()), mu = 0.03, tf = -Math.log(rng.uniforme()) / lam, tm = -Math.log(rng.uniforme()) / mu, tc = 1 + 5 * rng.uniforme();
    const m = Math.min(tf, tm, tc); tempo.push(m); evento.push(m === tc ? 0 : m === tf ? 1 : 3);
    pred.push(lam / (lam + mu) * (1 - Math.exp(-(lam + mu) * t)));
  }
  const r = metricas(pred, tempo, evento, e => e === 1, t);
  assert.ok(Math.abs(r.OE - 1) < 0.06, 'O/E ' + r.OE);
  assert.ok(r.auc > 0.66 && r.auc < 0.76, 'AUC ' + r.auc);
});
