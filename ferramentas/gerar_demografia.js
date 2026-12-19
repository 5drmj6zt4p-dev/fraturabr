'use strict';
// Gera src/dados/demografia.js a partir dos arquivos públicos em dados_fonte/.
// Uso: node ferramentas/gerar_demografia.js
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(raiz, 'dados_fonte', f), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(l => l.split(','));

// 1) IBGE, Tábua Completa de Mortalidade 2025: q(x) por mil, idades 40..89
const ibge = ler('ibge_tabua_completa_2025.csv');
const q = { M: {}, H: {} }, e90 = {};
for (const l of ibge.slice(1)) {
  const sexo = l[1] === 'mulheres' ? 'M' : l[1] === 'homens' ? 'H' : null;
  if (!sexo) continue;
  const idade = parseInt(l[0], 10);
  if (String(l[0]).includes('+') || idade >= 90) { e90[sexo] = parseFloat(l[7]); continue; }
  if (idade >= 40) q[sexo][idade] = parseFloat(l[2]) / 1000;
}

// 2) ONU WPP 2024 (variante média, 2025): forma da curva dos 90 aos 100+
function wpp(arquivo) {
  const t = ler(arquivo); const c = t[0];
  const iT = c.indexOf('Time'), iA = c.indexOf('AgeGrpStart'), iM = c.indexOf('mx');
  const mx = {};
  for (const l of t.slice(1)) if (l[iT] === '2025') mx[parseInt(l[iA], 10)] = parseFloat(l[iM]);
  return mx;
}
const mxWpp = { M: wpp('wpp2024_brazil_Female_2024-2100.csv'), H: wpp('wpp2024_brazil_Male_2024-2100.csv') };

// hazard (taxa instantânea) por idade inteira x, válido em [x, x+1)
function construir(sexo) {
  const mu = {};
  for (let x = 40; x <= 89; x++) mu[x] = -Math.log(1 - q[sexo][x]);
  // 90+: forma WPP x fator k, com k tal que e(90) = e(90) do IBGE
  const forma = x => mxWpp[sexo][Math.min(x, 100)];
  const e90de = k => { let S = 1, e = 0; for (let x = 90; x < 130; x++) { const m = k * forma(x); e += S * (1 - Math.exp(-m)) / m; S *= Math.exp(-m); } return e; };
  let a = 0.3, b = 3;
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (e90de(m) > e90[sexo]) a = m; else b = m; }
  const k = (a + b) / 2;
  for (let x = 90; x <= 110; x++) mu[x] = k * forma(x);
  return { mu, k, e90: e90de(k) };
}
const res = { M: construir('M'), H: construir('H') };

// 3) População 2025 por idade simples (IBGE, Projeções 2024), Brasil
const pop = { M: {}, H: {} };
const tp = ler('ibge_proj2024_pop_idade_simples_BR_regioes_2022_2025_2026.csv');
for (const l of tp.slice(1)) {
  if (l[3] !== 'BR') continue;
  const sexo = /^Mulher/i.test(l[1]) ? 'M' : /^Homem|^Homens/i.test(l[1]) ? 'H' : null;
  if (!sexo) continue;
  const idade = parseInt(l[0], 10);
  if (idade >= 40) pop[sexo][idade] = parseInt(l[6], 10);
}

const arr = (o, de, ate, casas) => { const v = []; for (let x = de; x <= ate; x++) v.push(+o[x].toPrecision(casas)); return v; };
const saida = `/*
 * demografia.js — GERADO por ferramentas/gerar_demografia.js. Não editar à mão.
 *
 * Fontes:
 *  - IBGE. Tábua Completa de Mortalidade 2025 (homens; mulheres), idades 40-89.
 *    https://ftp.ibge.gov.br/Tabuas_Completas_de_Mortalidade/Tabuas_Completas_de_Mortalidade_2025/
 *  - Idades 90-110: forma da curva da ONU (World Population Prospects 2024, Brasil,
 *    variante média, 2025) multiplicada por um fator k para reproduzir a
 *    esperança de vida aos 90 anos do IBGE (k mulheres = ${res.M.k.toFixed(4)}; k homens = ${res.H.k.toFixed(4)}).
 *  - IBGE. Projeções da População, Revisão 2024: população de 2025 por idade simples.
 *
 * mortalidade[sexo][i] = taxa instantânea de morte (por pessoa-ano) na idade 40+i.
 * populacao[sexo][i]   = pessoas com idade 40+i (o último elemento é 90 anos ou mais).
 */
(function (root) {
  'use strict';
  var dados = {
    idadeInicial: 40,
    mortalidade: {
      M: ${JSON.stringify(arr(res.M.mu, 40, 110, 6))},
      H: ${JSON.stringify(arr(res.H.mu, 40, 110, 6))}
    },
    populacao: {
      M: ${JSON.stringify(arr(pop.M, 40, 90, 9))},
      H: ${JSON.stringify(arr(pop.H, 40, 90, 9))}
    }
  };
  root.FBR = root.FBR || {};
  root.FBR.demografia = dados;
  if (typeof module !== 'undefined' && module.exports) module.exports = dados;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(raiz, 'src', 'dados', 'demografia.js'), saida);
console.log('k:', res.M.k, res.H.k, 'e90:', res.M.e90, res.H.e90, 'alvo', e90);
console.log('mu M 50,70,89,90,95:', res.M.mu[50], res.M.mu[70], res.M.mu[89], res.M.mu[90], res.M.mu[95]);
console.log('mu H 50,70,89,90,95:', res.H.mu[50], res.H.mu[70], res.H.mu[89], res.H.mu[90], res.H.mu[95]);
console.log('pop M 50, 90+:', pop.M[50], pop.M[90], 'H', pop.H[50], pop.H[90]);
