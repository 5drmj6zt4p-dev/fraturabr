'use strict';
// Verificação numérica do núcleo matemático (docs/METODOS.md, seção 2).
const test = require('node:test');
const assert = require('node:assert');
const m = require('../src/motor.js');

test('hazards constantes: coincide com a forma fechada', () => {
  const lam = 0.02, mu = 0.05, T = 10;
  const r = m.probabilidade(() => lam, () => mu, 70, T);
  const exato = lam / (lam + mu) * (1 - Math.exp(-(lam + mu) * T));
  assert.ok(Math.abs(r.pFratura - exato) < 1e-12);
  assert.ok(Math.abs(r.pFratura + r.pMorteSemFratura + r.pLivre - 1) < 1e-12);
});

test('sem mortalidade: P = 1 - exp(-∫lambda)', () => {
  const haz = a => 0.001 * Math.exp(0.09 * (a - 50));
  const r = m.probabilidade(haz, () => 0, 65, 10, 0.01);
  assert.ok(Math.abs(r.pFratura - r.pSemCompeticao) < 1e-9);
});

test('convergência O(h^2) com hazards de Gompertz', () => {
  const lam = a => 0.0005 * Math.exp(0.11 * (a - 50));
  const mu = a => 0.004 * Math.exp(0.095 * (a - 50));
  const ref = m.probabilidade(lam, mu, 75, 10, 0.0005).pFratura;
  const e1 = Math.abs(m.probabilidade(lam, mu, 75, 10, 0.5).pFratura - ref);
  const e2 = Math.abs(m.probabilidade(lam, mu, 75, 10, 0.25).pFratura - ref);
  const e3 = Math.abs(m.probabilidade(lam, mu, 75, 10, 0.125).pFratura - ref);
  assert.ok(e1 / e2 > 3.5 && e1 / e2 < 4.5, 'razão de erro ~4 ao reduzir o passo à metade: ' + e1 / e2);
  assert.ok(e3 < 2e-6, 'erro com o passo padrão: ' + e3);
});

test('microssimulação reproduz a integral (riscos competitivos)', () => {
  const lam = a => 0.002 * Math.exp(0.10 * (a - 50));
  const mu = a => 0.006 * Math.exp(0.09 * (a - 50));
  const esperado = m.probabilidade(lam, mu, 70, 10).pFratura;
  const rng = m.criarRng(12345);
  const N = 400000, dt = 0.05;
  let fraturas = 0;
  for (let i = 0; i < N; i++) {
    for (let t = 0; t < 10; t += dt) {
      const a = 70 + t + dt / 2;
      const u = rng.uniforme();
      const pl = 1 - Math.exp(-lam(a) * dt), pm = 1 - Math.exp(-mu(a) * dt);
      if (u < pl) { fraturas++; break; }
      if (u < pl + pm) break;
    }
  }
  const obs = fraturas / N;
  const ep = Math.sqrt(esperado * (1 - esperado) / N);
  assert.ok(Math.abs(obs - esperado) < 4 * ep + 2e-4, `sim=${obs} integral=${esperado}`);
});

test('monotonicidade: mais hazard de fratura => mais risco; mais mortalidade => menos risco', () => {
  const lam = a => 0.003 * Math.exp(0.1 * (a - 60));
  const mu = a => 0.01 * Math.exp(0.09 * (a - 60));
  const base = m.probabilidade(lam, mu, 70).pFratura;
  assert.ok(m.probabilidade(a => 1.5 * lam(a), mu, 70).pFratura > base);
  assert.ok(m.probabilidade(lam, a => 1.5 * mu(a), 70).pFratura < base);
  assert.ok(base <= m.probabilidade(lam, mu, 70).pSemCompeticao);
});

test('interpolação log-linear e FDA normal', () => {
  assert.ok(Math.abs(m.interpLogLinear([50, 60], [1, 100], 55) - 10) < 1e-9);
  assert.ok(Math.abs(m.interpLogLinear([50, 60], [1, 100], 65) - 1000) < 1e-6);
  assert.strictEqual(m.interpLogLinear([50, 60], [1, 100], 65, 'plana'), 100);
  assert.ok(Math.abs(m.fdaNormal(1.959964) - 0.975) < 1e-6);
});
