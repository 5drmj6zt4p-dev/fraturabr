'use strict';
/*
 * Benchmark do FraturaBR. Uso:  node benchmark/executar.js [N por cenário, padrão 60000]
 * Gera benchmark/RESULTADOS.md e benchmark/resultados.json. Tudo é determinístico (semente fixa).
 */
const fs = require('fs'), path = require('path');
const motor = require('../src/motor.js'), modelo = require('../src/modelo.js'), populacao = require('../src/populacao.js');
const { garvan } = require('./comparadores/garvan.js'), { qfracture } = require('./comparadores/qfracture2012.js');
const FRAX = require('./comparadores/frax_referencia.js'), { avaliar } = require('./metricas.js');
const N = Number(process.argv[2]) || 60000;
const dec = (x, d) => x.toFixed(d).replace('.', ','), v = x => String(x).replace('.', ','); // vírgula decimal só nos números formatados
const pc = (x, d) => dec(100 * x, d === undefined ? 1 : d), f2 = x => dec(x, 2), f3 = x => dec(x, 3);
const L = []; const out = s => L.push(s); const json = {};
const tabela = (cab, linhas) => { out('| ' + cab.join(' | ') + ' |'); out('|' + cab.map(() => '---').join('|') + '|'); linhas.forEach(l => out('| ' + l.join(' | ') + ' |')); out(''); };
const SO_FRAX = { imc: 25, fraturaPrevia: false, parental: false, tabagismo: false, glicocorticoide: 'nao', alcool: false, artriteReumatoide: false };
const prob = (pac, op) => modelo.probabilidades(pac, op || {}, null);

out('# Benchmark — FraturaBR');
out('');
out('Gerado por `node benchmark/executar.js ' + N + '`. Leia junto com `docs/METODOS.md` (seção 8), que explica o que cada parte prova e o que não prova.');
out('');

/* ---------- 1. Conferência dos comparadores ---------- */
out('## 1. Conferência dos comparadores reimplementados');
out('');
const g = garvan({ sexo: 'M', idade: 60, tScoreColo: -2.5, fraturasPrevias: 1, quedas: 1 }).quadril;
out('- **Garvan** (equações do Apêndice S1 de Ahmed 2014): caso de teste do apêndice — mulher, 60 anos, T-score −2,5, 1 fratura, 1 queda; quadril em 10 anos esperado 0,109; obtido **' + dec(g, 5) + '**.');
out('- **QFracture-2012** (porte do código aberto da ClinRisk, LGPL-3): sem caso de teste oficial publicado; coeficientes, transformações e centragens foram conferidos com os quatro arquivos C, mas o porte **não** foi conferido contra o executável original. A versão 2012 em código aberto não tem interações com a idade: nos quatro arquivos a seção "Sum from interaction terms" está vazia.');
out('');
out('> Aviso exigido pela licença do QFracture-2012, válido para todos os escores QFracture deste relatório: ' + require('./comparadores/qfracture2012.js').AVISO);
out('');
out('- **FRAX**: algoritmo fechado. Entram aqui apenas valores publicados (tabelas em papel do modelo original e artigo do modelo atualizado em 2023).');
out('');
json.garvanTeste = g;

/* ---------- 2. FRAX publicado x FraturaBR ---------- */
out('## 2. Valores publicados do FRAX Brasil ao lado do FraturaBR');
out('');
out('Mesmo paciente nas duas ferramentas; no FraturaBR, só as perguntas que o FRAX faz foram respondidas (quedas e diabetes ficam "não informado"). Probabilidade em 10 anos, % (fratura maior / quadril).');
out('');
out('**2a. FRAX atualizado (2023): 65 anos, fratura prévia, IMC 25, sem DMO**');
out('');
tabela(['Sexo', 'FRAX 2023 (publicado)', 'FraturaBR base BRAVOS', 'FraturaBR base consenso', 'FraturaBR base SIH/SUS 2022'],
  ['M', 'H'].map(s => [s === 'M' ? 'Mulher' : 'Homem', v(FRAX.atualizado.ancora65[s].maior) + ' / ' + v(FRAX.atualizado.ancora65[s].quadril)]
    .concat(['bravos', 'consenso', 'sih'].map(f => { const r = prob(Object.assign({ sexo: s, idade: 65 }, SO_FRAX, { fraturaPrevia: true }), { fonte: f }); return pc(r.maior) + ' / ' + pc(r.quadril); }))));
out('**2b. FRAX atualizado (2023): mulher com fratura prévia, IMC 25, sem DMO, por idade (valores do FRAX lidos da Fig. 3 do artigo)**');
out('');
const mf = FRAX.atualizado.mulherFraturaPrevia;
tabela(['Idade', 'FRAX 2023', 'FraturaBR BRAVOS', 'FraturaBR consenso', 'FraturaBR SIH'],
  mf.idades.map((id, k) => [id, v(mf.maior[k]) + ' / ' + v(mf.quadril[k])].concat(['bravos', 'consenso', 'sih'].map(f => { const r = prob(Object.assign({ sexo: 'M', idade: id }, SO_FRAX, { fraturaPrevia: true }), { fonte: f }); return pc(r.maior) + ' / ' + pc(r.quadril); }))));
out('**2c. FRAX original (2015), sem fatores de risco, IMC 25, sem DMO**');
out('');
tabela(['Idade', 'Mulher: FRAX original', 'Mulher: FraturaBR consenso', 'Homem: FRAX original', 'Homem: FraturaBR consenso'],
  FRAX.original.idades.map((id, k) => { const l = [id]; ['M', 'H'].forEach(s => { const r = prob(Object.assign({ sexo: s, idade: id }, SO_FRAX)); l.push(v(FRAX.original.semFatores[s].maior[k]) + ' / ' + v(FRAX.original.semFatores[s].quadril[k]), pc(r.maior) + ' / ' + pc(r.quadril)); }); return l; }));

/* ---------- 3. Reprodução do FRAX original com a epidemiologia original ---------- */
out('## 3. O motor reproduz o FRAX quando recebe a epidemiologia do FRAX?');
out('');
out('Teste de método: troca-se apenas a incidência de quadril pela usada no FRAX Brasil original (Zerbini 2015, Tabela 1, faixas de 10 anos interpoladas) e mantém-se todo o resto (razões de risco, razão fratura maior/quadril, mortalidade de 2025). Resultado: em homens o motor reproduz o quadril do FRAX original com diferença de até 0,3 ponto percentual; em mulheres fica 1,3 a 1,8 vez acima. Como o FRAX é fechado, a causa não pode ser isolada; candidatas: a suavização que o FRAX aplicou ao salto das taxas femininas entre 60–69 e 70–79 anos (80 para 390 por 100 mil), a mortalidade mais alta da época e a diferença entre as razões de risco antigas e as atualizadas. A fratura maior difere também pela razão sueca usada pelo FRAX.');
out('');
const io = FRAX.incidenciaOriginal;
const baseOriginal = s => { const b = modelo.basePadrao(s); return { quadril: a => motor.interpLogLinear(io.centros, io[s].map(v => v / 1e5), a, 'plana'), razaoMOF: b.razaoMOF, morte: b.morte, logDP: () => 0 }; };
const linhas3 = []; json.reproducaoOriginal = [];
FRAX.original.idades.forEach((id, k) => { const l = [id]; ['M', 'H'].forEach(s => { const r = prob(Object.assign({ sexo: s, idade: id }, SO_FRAX), { base: baseOriginal(s) }); l.push(v(FRAX.original.semFatores[s].quadril[k]), pc(r.quadril), v(FRAX.original.semFatores[s].maior[k]), pc(r.maior)); json.reproducaoOriginal.push({ sexo: s, idade: id, fraxQ: FRAX.original.semFatores[s].quadril[k], nossoQ: 100 * r.quadril, fraxM: FRAX.original.semFatores[s].maior[k], nossoM: 100 * r.maior }); }); linhas3.push(l); });
tabela(['Idade', 'M quadril FRAX', 'M quadril motor', 'M maior FRAX', 'M maior motor', 'H quadril FRAX', 'H quadril motor', 'H maior FRAX', 'H maior motor'], linhas3);
out('**Efeito relativo de um fator isolado sobre a fratura maior (razão entre a probabilidade com o fator e sem fatores), FRAX original × FraturaBR (base consenso), mulheres:**');
out('');
const uf = FRAX.original.umFator, semM = [2.3, 3.0, 4.8, 9.7, 16];
tabela(['Fator'].concat(uf.idades.map(i => i + ' a: FRAX / FraturaBR')),
  [['fraturaPrevia', 'Fratura prévia', true], ['parental', 'Fratura de quadril em pai ou mãe', true], ['glicocorticoide', 'Glicocorticoide', 'media'], ['tabagismo', 'Tabagismo', true], ['alcool', 'Álcool ≥3 doses/dia', true], ['artriteReumatoide', 'Artrite reumatoide', true]]
    .map(([k, nome, v]) => [nome].concat(uf.idades.map((id, j) => { const a = prob(Object.assign({ sexo: 'M', idade: id }, SO_FRAX)), b = prob(Object.assign({ sexo: 'M', idade: id }, SO_FRAX, { [k]: v })); return f2(uf[k].M[j] / semM[j]) + ' / ' + f2(b.maior / a.maior); }))));

// Pessoas-ano do SPAH: Domiciano et al., Osteoporos Int 2014;25:2805 (tabela de incidência por sexo e faixa 65-69, 70-79 e >=80 anos).
/* ---------- 4. Validação externa agregada ---------- */
out('## 4. Validação externa agregada em coortes brasileiras');
out('');
out('As duas coortes brasileiras com fraturas incidentes publicaram só dados agregados. Compara-se o número de fraturas observadas com o esperado pelas taxas populacionais de cada base (pessoas-ano × taxa na idade), sem ajuste pelo perfil de risco da coorte. IC95% exato de Poisson para a razão observado/esperado. Poucos eventos: serve como checagem de plausibilidade, não como validação.');
out('');
function poissonIC(k) { // IC95% exato (Garwood) por busca
  const cdf = (kk, mu) => { let s = 0, t = Math.exp(-mu); for (let i = 0; i <= kk; i++) { s += t; t *= mu / (i + 1); } return s; };
  const raiz = (fn, a, b) => { for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (fn(m) > 0) a = m; else b = m; } return (a + b) / 2; };
  return [k === 0 ? 0 : raiz(mu => 0.025 - (1 - cdf(k - 1, mu)), 0, 5 * k + 20), raiz(mu => cdf(k, mu) - 0.025, 0, 5 * k + 20)];
}
const coortes = [
  { nome: 'SPAH (São Paulo), mulheres ≥65 a — quadril', sexo: 'M', tipo: 'quadril', obs: 8, pa: [[67.5, 538], [75, 1170], [84, 192]] },
  { nome: 'SPAH (São Paulo), homens ≥65 a — quadril', sexo: 'H', tipo: 'quadril', obs: 1, pa: [[67.5, 384], [75, 625], [84, 104]] },
  { nome: 'Santa Maria-RS, mulheres ≥55 a — quadril', sexo: 'M', tipo: 'quadril', obs: 9, pa: [[57.5, 546], [62.5, 601], [67.5, 546], [72.5, 464], [77.5, 301], [82.5, 191], [87.5, 83]] },
  { nome: 'Santa Maria-RS, mulheres ≥55 a — fratura maior', sexo: 'M', tipo: 'maior', obs: 41, pa: [[57.5, 546], [62.5, 601], [67.5, 546], [72.5, 464], [77.5, 301], [82.5, 191], [87.5, 83]] }
];
json.validacaoExterna = [];
tabela(['Coorte e desfecho', 'Observado', 'Esperado BRAVOS (O/E)', 'Esperado consenso (O/E)', 'Esperado SIH (O/E)', 'IC95% da O/E (consenso)'], coortes.map(c => {
  const l = [c.nome, c.obs], ic = poissonIC(c.obs); let eCons = 0;
  ['bravos', 'consenso', 'sih'].forEach(f => { const b = modelo.basePadrao(c.sexo, f); const e = c.pa.reduce((s, [a, py]) => s + py * b.quadril(a) * (c.tipo === 'maior' ? b.razaoMOF(a) : 1), 0); if (f === 'consenso') eCons = e; l.push(dec(e, 1) + ' (' + f2(c.obs / e) + ')'); json.validacaoExterna.push({ coorte: c.nome, base: f, observado: c.obs, esperado: e }); });
  l.push(f2(ic[0] / eCons) + ' a ' + f2(ic[1] / eCons)); return l;
}));
out('SPAH: pessoas-ano por faixa etária publicadas em Domiciano et al., Osteoporos Int 2014;25:2805. Santa Maria-RS (Copês et al., Arch Osteoporos 2021;16:126): 2732 pessoas-ano; a distribuição por idade não foi publicada e foi aproximada por uma normal truncada (média 66,8; DP 7,5 anos; ≥55). Eventos derivados das taxas publicadas (quadril 3,3 e fratura maior 15 por mil pessoas-ano). É uma coorte de atenção primária com perfil de risco acima da média (quedas no ano em 48%).');
out('');

/* ---------- 5. Simulação ---------- */
out('## 5. Simulação: desempenho das calculadoras em populações sintéticas brasileiras');
out('');
out('População de ' + N + ' pessoas por cenário, 50 a 89 anos, com a estrutura etária do Brasil (IBGE 2025) e as prevalências de fatores de risco descritas em `src/dados/parametros.js`. Em cada cenário define-se uma "verdade" (taxas individuais de fratura e morte), calcula-se a probabilidade verdadeira em 10 anos de cada pessoa e sorteia-se o desfecho. **A verdade de cada cenário é sempre recalibrada para reproduzir a incidência brasileira da fonte indicada, por sexo e faixa etária.** O cenário 1 usa as premissas do próprio FraturaBR — é circular por construção e mede o teto; os demais violam essas premissas de propósito.');
out('');
out('Calculadoras: **FraturaBR** com e sem DMO (base consenso); **conservador** = o mesmo, com os efeitos de fratura 20% menores em escala log; **emulador tipo FRAX** = o motor do FraturaBR restrito às perguntas do FRAX e à base BRAVOS, como o FRAX 2023 (não é o FRAX, cujo algoritmo é fechado; representa "a mesma informação que o FRAX usa"); **Garvan** com DMO ("qualquer fratura" comparada à fratura maior, o que o desfavorece na calibração); **QFracture-2012**; e **só idade e sexo**.');
out('');
out('Métricas: P/O = soma das probabilidades previstas ÷ soma das verdadeiras (1,00 é o ideal); AUC global; AUC dentro de estratos de sexo e faixa de 5 anos (discriminação além da idade); Brier escalado (1 − Brier/Brier do modelo nulo; maior é melhor); erro absoluto médio da probabilidade individual, em pontos percentuais; benefício líquido por mil pessoas no limiar de 3% (quadril) e 10% (fratura maior).');
out('');
const CENARIOS = [
  { id: 1, nome: 'Referência: premissas do FraturaBR, incidência de consenso', fonte: 'consenso' },
  { id: 2, nome: 'Incidência real igual à do BRAVOS (a mais baixa)', fonte: 'bravos' },
  { id: 3, nome: 'Incidência real igual à do SIH/SUS 2022 (a mais alta)', fonte: 'sih' },
  { id: 4, nome: 'Efeitos reais 40% mais fracos, fatores correlacionados (ρ = 0,3) e fragilidade não medida (DP 0,5)', fonte: 'consenso', gama: 0.6, correlacao: 0.3, fragilidade: 0.5 },
  { id: 5, nome: 'Adverso: quedas e diabetes sem efeito real; demais efeitos 20% mais fracos', fonte: 'consenso', gama: 0.8, semExtras: true }
];
const CALC = {
  'FraturaBR com DMO': p => prob(p, { passo: 0.5 }),
  'FraturaBR conservador com DMO': p => prob(p, { passo: 0.5, encolhimento: 0.8 }),
  'FraturaBR sem DMO': p => { const q = Object.assign({}, p); delete q.tScoreColo; return prob(q, { passo: 0.5 }); },
  'Emulador tipo FRAX com DMO': p => prob({ sexo: p.sexo, idade: p.idade, imc: p.imc, fraturaPrevia: p.fraturaPrevia, parental: p.parental, tabagismo: p.tabagismo, glicocorticoide: p.glicocorticoide, alcool: p.alcool, artriteReumatoide: p.artriteReumatoide, tScoreColo: p.tScoreColo }, { fonte: 'bravos', passo: 0.5 }),
  'Emulador tipo FRAX sem DMO': p => prob({ sexo: p.sexo, idade: p.idade, imc: p.imc, fraturaPrevia: p.fraturaPrevia, parental: p.parental, tabagismo: p.tabagismo, glicocorticoide: p.glicocorticoide, alcool: p.alcool, artriteReumatoide: p.artriteReumatoide }, { fonte: 'bravos', passo: 0.5 }),
  'Garvan com DMO': p => { const r = garvan({ sexo: p.sexo, idade: p.idade, tScoreColo: p.tScoreColo, fraturasPrevias: p.fraturaPrevia ? 1 : 0, quedas: p.quedas }); return { quadril: r.quadril, maior: r.qualquer }; },
  'QFracture-2012': p => qfracture(p),
  'Só idade e sexo': p => prob({ sexo: p.sexo, idade: p.idade }, { passo: 0.5 })
};
json.simulacao = [];
for (const c of CENARIOS) {
  const rng = motor.criarRng(1000 + c.id), pessoas = populacao.amostra(N, rng, { comDMO: true, correlacao: c.correlacao || 0 });
  const gama = c.gama || 1, grupo = p => p.sexo + Math.floor(p.idade / 5);
  // 1ª passada: razões individuais na idade inicial, para recalibrar a verdade por sexo e faixa etária
  const T = pessoas.map(p => { const v = c.semExtras ? Object.assign({}, p, { quedas: undefined, diabetes: undefined }) : p; return { t: modelo.taxas(v, { fonte: c.fonte }, null), u: c.fragilidade ? Math.exp(c.fragilidade * rng.normal() - c.fragilidade * c.fragilidade / 2) : 1 }; });
  const norma = {};
  pessoas.forEach((p, i) => { const R = T[i].t.em(p.idade).R, n = norma[grupo(p)] || (norma[grupo(p)] = { Q: 0, N: 0, D: 0, n: 0 }); n.Q += Math.pow(R.Q, gama) * T[i].u; n.N += Math.pow(R.N, gama) * T[i].u; n.D += Math.pow(R.D, gama); n.n++; });
  const pv = { quadril: [], maior: [] }, y = { quadril: [], maior: [] }, estrato = pessoas.map(grupo);
  pessoas.forEach((p, i) => {
    const n = norma[grupo(p)], t = T[i].t, u = T[i].u;
    const hQ = a => { const e = t.em(a); return e.Q * Math.pow(e.R.Q, gama - 1) * u / (n.Q / n.n); };
    const hN = a => { const e = t.em(a); return e.N * Math.pow(e.R.N, gama - 1) * u / (n.N / n.n); };
    const hD = a => { const e = t.em(a); return e.D * Math.pow(e.R.D, gama - 1) / (n.D / n.n); };
    const q = motor.probabilidade(hQ, hD, p.idade, 10, 0.5).pFratura, m = Math.max(q, motor.probabilidade(a => hQ(a) + hN(a), hD, p.idade, 10, 0.5).pFratura);
    const s = rng.uniforme(); pv.quadril.push(q); pv.maior.push(m); y.quadril.push(s < q ? 1 : 0); y.maior.push(s < m ? 1 : 0);
  });
  const soma = a => a.reduce((x, v) => x + v, 0);
  out('### Cenário ' + c.id + ' — ' + c.nome);
  out('');
  out('Incidência cumulativa verdadeira em 10 anos: quadril ' + pc(soma(pv.quadril) / N, 2) + '% (' + soma(y.quadril) + ' eventos); fratura maior ' + pc(soma(pv.maior) / N, 2) + '% (' + soma(y.maior) + ' eventos).');
  out('');
  const reg = { cenario: c.id, nome: c.nome, calculadoras: {} };
  const preds = {}; Object.keys(CALC).forEach(k => { preds[k] = pessoas.map(CALC[k]); });
  for (const [d, rot, lim] of [['quadril', 'Fratura de quadril', 0.03], ['maior', 'Fratura maior', 0.10]]) {
    out('**' + rot + '**');
    out('');
    const linhas = Object.keys(CALC).map(k => { const m = avaliar(preds[k].map(r => r[d]), y[d], pv[d], lim, estrato); (reg.calculadoras[k] = reg.calculadoras[k] || {})[d] = m; return [k, f2(m.previstoObservado), f3(m.auc), f3(m.aucEstrato), f3(m.brierEscalado), pc(m.erroAbsolutoMedio, 2), f2(m.beneficioLiquido)]; });
    const oraculo = avaliar(pv[d], y[d], pv[d], lim, estrato);
    linhas.push(['*Probabilidade verdadeira (teto)*', '1,00', f3(oraculo.auc), f3(oraculo.aucEstrato), f3(oraculo.brierEscalado), '0,00', f2(oraculo.beneficioLiquido)]);
    tabela(['Calculadora', 'P/O', 'AUC', 'AUC no estrato', 'Brier escalado', 'Erro abs. médio (p.p.)', 'Benefício líquido por mil'], linhas);
  }
  json.simulacao.push(reg);
  process.stderr.write('cenário ' + c.id + ' concluído\n');
}
fs.writeFileSync(path.join(__dirname, 'RESULTADOS.md'), L.join('\n'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'resultados.json'), JSON.stringify(json, null, 1), 'utf8');
console.log('ok: benchmark/RESULTADOS.md');
