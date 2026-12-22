'use strict';
const test = require('node:test'), assert = require('node:assert');
const { aalenJohansen, metricas, censuraKM, pesosIPCW, codificacaoSexo, preparar, executar, relatorio, lerCSV } = require('../validacao/validar_coorte.js'), { inclinacaoCalibracao } = require('../validacao/validar_coorte.js'), motor = require('../src/motor.js');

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

test('Kaplan-Meier da censura: G(t-) correto entre saltos e em empates evento/censura', () => {
  // 10 pessoas: em t=2, 5 censuras; em t=5, 1 evento e 1 censura empatados; em t=7, 3 censuras
  const tempo = [2, 2, 2, 2, 2, 5, 5, 7, 7, 7], evento = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0], G = censuraKM(tempo, evento);
  assert.strictEqual(G(2), 1); assert.strictEqual(G(3), 0.5); assert.strictEqual(G(5), 0.5);
  assert.ok(Math.abs(G(6) - 0.5 * 3 / 4) < 1e-12, 'o evento empatado sai do denominador: ' + G(6));
});

test('identidade IPCW = Aalen-Johansen, exata, com tempos discretos, empates e censura administrativa em t', () => {
  const rng = motor.criarRng(11);
  for (let rep = 0; rep < 40; rep++) {
    const N = 200, tempo = [], evento = [];
    for (let i = 0; i < N; i++) { const x = 0.5 * (1 + Math.floor(8 * rng.uniforme())), u = rng.uniforme(); if (x >= 3) { tempo.push(3); evento.push(0); } else { tempo.push(x); evento.push(u < 0.2 ? 1 : u < 0.4 ? 2 : u < 0.6 ? 3 : 0); } }
    const w = pesosIPCW(tempo, evento, 3), soma = w.reduce((a, v) => a + v, 0);
    assert.ok(Math.abs(soma / N - 1) < 1e-10, 'os pesos somam N: ' + soma);
    for (const alvo of [1, 2, 3]) {
      const pond = w.reduce((a, v, i) => a + (evento[i] === alvo && tempo[i] <= 3 ? v : 0), 0) / N;
      assert.ok(Math.abs(pond - aalenJohansen(tempo, evento, e => e === alvo, 3)) < 1e-10);
    }
    assert.ok(tempo.every((x, i) => x !== 3 || w[i] > 0), 'quem completou o seguimento tem peso');
  }
});

test('código de sexo: F/M e M/H são inequívocos; "M" isolado e misturas são recusados', () => {
  const f = l => codificacaoSexo(l.map(sexo => ({ sexo })));
  assert.strictEqual(f(['F', 'M'])('M'), 'H'); assert.strictEqual(f(['F', 'M'])('F'), 'M');
  assert.strictEqual(f(['M', 'H'])('M'), 'M'); assert.strictEqual(f(['M', 'H'])('H'), 'H');
  assert.strictEqual(f(['Masculino', 'Feminino'])('Masculino'), 'H'); assert.strictEqual(f(['mulher'])('mulher'), 'M');
  assert.throws(() => f(['M', 'M'])); assert.throws(() => f(['M', 'F', 'H'])); assert.throws(() => f(['1', '2'])('1'));
});

test('planilha: linhas inválidas excluídas com motivo; FRAX por desfecho; quadril após outra fratura', () => {
  const base = { sexo: 'mulher', idade: '70', tempo_anos: '3', evento: '0', frax_maior: '10', frax_quadril: '' };
  const L = [];
  for (let i = 0; i < 60; i++) L.push(Object.assign({}, base, { idade: String(60 + i % 25), evento: String(i % 6 === 0 ? 2 : i % 7 === 0 ? 1 : 0), tempo_anos: i % 6 === 0 || i % 7 === 0 ? '1.5' : '3' }));
  L.push(Object.assign({}, base, { idade: '30' }), Object.assign({}, base, { evento: '9' }), Object.assign({}, base, { tabagismo: 'x' }));
  assert.deepStrictEqual(preparar(L).excluidos.map(e => e.linha), [62, 63, 64]);
  const r = executar(L, 3, 20), nome = 'FRAX (valor fornecido na planilha)';
  assert.ok(r.desfechos['Fratura maior'][nome] && !r.desfechos['Fratura de quadril'][nome]);
  assert.ok(isFinite(r.desfechos['Fratura maior'][nome].auc), 'completadores em t contam como controles');
  assert.ok(r.desfechos['Fratura maior'][nome].esperado < 0.03, 'conversão do FRAX para 3 anos: ' + r.desfechos['Fratura maior'][nome].esperado);
  assert.match(relatorio(r, 3), /censurados nessa data/);
});

test('planilha: colunas de quadril incoerentes são recusadas; Sim/Não aceitos em todas as colunas; linha do arquivo preservada', () => {
  const base = { sexo: 'mulher', idade: '70', tempo_anos: '2', evento: '2', glicocorticoide: 'Não', diabetes: 'Sim', tabagismo: 'Não' }, f = x => preparar([Object.assign({}, base, x)]);
  assert.strictEqual(f({ evento: '3', tempo_quadril: '2', evento_quadril: '3' }).validos.length, 1);
  assert.strictEqual(f({ tempo_quadril: '3', evento_quadril: '0' }).validos[0].p.diabetes, 'sim');
  for (const x of [{ tempo_quadril: '3' }, { tempo_quadril: '1', evento_quadril: '1' }, { evento: '1', tempo_quadril: '3', evento_quadril: '0' }, { evento: '3', tempo_quadril: '3', evento_quadril: '0' }, { evento: '3', tempo_quadril: '2', evento_quadril: '1' }]) assert.strictEqual(f(x).excluidos.length, 1, JSON.stringify(x));
  const arq = require('node:path').join(require('node:os').tmpdir(), 'fraturabr_teste_' + process.pid + '.csv'), fs = require('node:fs');
  fs.writeFileSync(arq, 'sexo;idade;tempo_anos;evento\nmulher;70;2,5;0\n\nmulher;20;2;0\n');
  try { const r = preparar(lerCSV(arq)); assert.strictEqual(r.excluidos[0].linha, 4); assert.strictEqual(r.validos[0].maior.tempo, 2.5); } finally { fs.unlinkSync(arq); }
});

test('inclinação de calibração: 1 com a probabilidade verdadeira; 0,5 com efeitos dobrados; 2 com efeitos pela metade', () => {
  const rng = motor.criarRng(31), N = 60000, L = [], y = [], w = [], exp = x => 1 / (1 + Math.exp(-x));
  for (let i = 0; i < N; i++) { const l = -2.5 + rng.normal(); L.push(l); y.push(rng.uniforme() < exp(l) ? 1 : 0); w.push(1); }
  for (const [f, alvo] of [[1, 1], [2, 0.5], [0.5, 2]]) { const b = inclinacaoCalibracao(L.map(l => exp(-2.5 + f * (l + 2.5))), y, w); assert.ok(Math.abs(b / alvo - 1) < 0.05, f + ': ' + b); }
  assert.ok(Number.isNaN(inclinacaoCalibracao([0.1, 0.2], [0, 0], [1, 1])));
});
