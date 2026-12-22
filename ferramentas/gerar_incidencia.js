'use strict';
// Gera src/dados/incidencia.js. Uso: node ferramentas/gerar_incidencia.js
// Método descrito em docs/METODOS.md, seção 3.
const fs = require('fs');
const path = require('path');
const demo = require('../src/dados/demografia.js');
const IDADE_MIN = 40, IDADE_MAX = 105;

/* ---------- Fonte 1: BRAVOS (Albergaria et al., Arch Osteoporos 2022;17:90, Tabela 1) ----------
 * [fraturas no período, população ≥50 do Censo 2010], faixas 50-54 ... 95-99.
 * Período: 1 fev 2010 a 30 mai 2012 = 2,33 anos. Hospitais públicos e privados. */
const BRAVOS = {
  M: { belem: [[8,50627],[21,39264],[29,30372],[26,22381],[32,16778],[46,11772],[62,7996],[57,3851],[12,1924],[10,948]],
       joinville: [[2,15457],[4,12512],[9,8807],[6,5829],[10,4607],[30,3250],[34,2215],[32,1055],[13,382],[3,96]],
       vitoria: [[5,26293],[13,21002],[15,15555],[11,11068],[42,8896],[65,6949],[48,4661],[39,2237],[25,962],[6,384]] },
  H: { belem: [[5,42996],[6,32365],[13,23673],[12,16425],[12,11500],[13,7076],[29,4236],[13,1972],[5,756],[3,253]],
       joinville: [[2,15043],[8,11541],[6,7779],[10,4864],[8,3440],[11,2103],[12,1109],[8,526],[3,164],[2,43]],
       vitoria: [[10,22381],[10,17533],[11,12277],[22,8498],[14,6186],[26,4281],[16,2535],[15,1128],[4,382],[1,85]] }
};
const ANOS_BRAVOS = 2.33;
// Pesos regionais (participação na população; Zerbini & Albergaria, Rev Assoc Med Bras 2018):
// Belém representa Norte + Nordeste; Vitória, Sudeste + Centro-Oeste; Joinville, Sul.
const PESO = { belem: 0.365, vitoria: 0.491, joinville: 0.144 };

/* ---------- Fonte 2: SIH/SUS 2022 (Januário et al., Arch Osteoporos 2026;21, Supl. Tabela 2) ----------
 * Taxa por 100 mil, denominador = população dependente do SUS. Faixas 40-44 ... 75-79 e ≥80. */
const SIH = { M: [3.68, 5.58, 12.03, 21.45, 44.22, 95.54, 193.13, 383.65, 983.06],
              H: [14.55, 18.91, 26.47, 37.40, 54.25, 79.69, 122.17, 205.91, 518.54] };

/* ---------- Razão (primeira fratura maior)/(quadril): Islândia ----------
 * Siggeirsdottir et al., Osteoporos Int 2014;25:2445, Tabelas 2 e 3, faixas 50-54 ... 85-89:
 * [primeira fratura maior (qualquer dos 4 sítios), primeira fratura de quadril] por 100 mil. */
const ISLANDIA = { M: [[670,52],[1056,96],[1097,126],[1501,217],[1803,453],[2380,892],[3487,1482],[4688,2904]],
                   H: [[207,13],[241,24],[298,71],[473,99],[614,239],[886,395],[1359,774],[2307,1585]] };

/* Suécia (Malmö), incidências do FRAX sueco original lidas da Fig. 3 de Axelsson et al.,
 * Osteoporos Int 2026;37:1233 (valores DIGITALIZADOS de figura; peso 0,5 onde o marcador estava encoberto):
 * [idade central, razão fratura maior/quadril, peso] */
const MALMO = { M: [[52,9,0.5],[57,9,0.5],[62,4.9,1],[67,4.4,0.5],[72,3.4,1],[77,2.35,1],[82,1.87,1],[87,1.84,1]],
                H: [[52,4.2,0.5],[57,4.4,0.5],[62,5.7,0.5],[67,3.3,1],[72,2.5,1],[77,2.0,1],[82,1.65,1],[87,2.0,1]] };

const popIdade = (s, x) => { const p = demo.populacao[s]; return x >= 90 ? p[50] * Math.exp(-0.25 * (x - 90)) * (1 - Math.exp(-0.25)) : p[x - 40]; };

function regressaoPonderada(xs, ys, ws, grau) {
  // mínimos quadrados ponderados, polinômio de grau 1 ou 2 (equações normais)
  const n = grau + 1, A = [], b = [];
  for (let i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
  for (let k = 0; k < xs.length; k++) for (let i = 0; i < n; i++) {
    b[i] += ws[k] * ys[k] * Math.pow(xs[k], i);
    for (let j = 0; j < n; j++) A[i][j] += ws[k] * Math.pow(xs[k], i + j);
  }
  for (let i = 0; i < n; i++) { // eliminação de Gauss
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const c = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * c[j]; c[i] = s / A[i][i]; }
  return x => c.reduce((s, ci, i) => s + ci * Math.pow(x, i), 0);
}

function curvaSIH(s) {
  // nós em escala log nos pontos médios das faixas 40-44..75-79 e, acima de 77,5 anos,
  // ln(taxa) = ln(nó final) + s0 (x-77,5) + k (x-77,5)^2, com k calibrado para reproduzir a taxa ≥80.
  const meios = [42.5, 47.5, 52.5, 57.5, 62.5, 67.5, 72.5, 77.5];
  let nos = SIH[s].slice(0, 8).map(Math.log), k = 0;
  const curva = x => {
    if (x <= 77.5) {
      if (x <= meios[0]) return Math.exp(nos[0] + (nos[1] - nos[0]) / 5 * (x - meios[0]));
      let i = 0; while (x > meios[i + 1]) i++;
      return Math.exp(nos[i] + (nos[i + 1] - nos[i]) * (x - meios[i]) / 5);
    }
    const s0 = (nos[7] - nos[6]) / 5, d = Math.min(x, 95.5) - 77.5; // platô após os 95 anos (sem dados), já dentro do fechamento
    const dPico = k < 0 ? -s0 / (2 * k) : Infinity; // não deixa a curva cair
    const de = Math.min(d, dPico);
    return Math.exp(nos[7] + s0 * de + k * de * de);
  };
  const mediaFaixa = (a, b) => { let n = 0, d = 0; for (let x = a; x <= b; x++) { const p = popIdade(s, x); n += p * curva(x + 0.5); d += p; } return n / d; };
  for (let it = 0; it < 60; it++) {
    for (let i = 0; i < 8; i++) nos[i] += Math.log(SIH[s][i] / mediaFaixa(40 + 5 * i, 44 + 5 * i)); // fecha cada faixa
    let lo = -0.02, hi = 0.02;
    for (let j = 0; j < 60; j++) { k = (lo + hi) / 2; if (mediaFaixa(80, 104) > SIH[s][8]) hi = k; else lo = k; }
  }
  return { curva, k, verif: [0,1,2,3,4,5,6,7].map(i => mediaFaixa(40 + 5 * i, 44 + 5 * i)).concat([mediaFaixa(80, 104)]) };
}

function curvaBRAVOS(s, sih) {
  // taxa combinada por faixa, ponderada por região; suavização: regressão quadrática ponderada de ln(taxa)
  const xs = [], ys = [], ws = [], brutas = [];
  for (let i = 0; i < 9; i++) {
    let taxa = 0, eventos = 0;
    for (const c of Object.keys(PESO)) {
      let f = BRAVOS[s][c][i][0], p = BRAVOS[s][c][i][1];
      if (i === 8) { f += BRAVOS[s][c][9][0]; p += BRAVOS[s][c][9][1]; }
      taxa += PESO[c] * f / p / ANOS_BRAVOS * 1e5; eventos += f;
    }
    xs.push(i === 8 ? 93 : 52.5 + 5 * i); ys.push(Math.log(taxa)); ws.push(eventos); brutas.push(taxa);
  }
  const f = regressaoPonderada(xs, ys, ws, 2);
  const base50 = Math.exp(f(50));
  const curva = x => x < 50 ? base50 * sih(x) / sih(50) : Math.exp(f(x)); // abaixo de 50 anos: forma do SIH
  return { curva, brutas };
}

function razaoMOF(s) {
  // ln(R - 1) linear na idade, R = (primeira fratura maior)/(primeira fratura de quadril)
  const xs = [], ys = [], ws = [];
  ISLANDIA[s].forEach((v, i) => { xs.push(52.5 + 5 * i); ys.push(Math.log(v[0] / v[1] - 1)); ws.push(i < 2 ? 0.5 : 1); });
  MALMO[s].forEach(v => { xs.push(v[0]); ys.push(Math.log(v[1] - 1)); ws.push(v[2]); });
  const f = regressaoPonderada(xs, ys, ws, 1);
  return x => 1 + Math.exp(f(Math.min(Math.max(x, 50), 95)));
}

const saida = { M: {}, H: {} }, relatorio = [];
for (const s of ['M', 'H']) {
  const sih = curvaSIH(s), brav = curvaBRAVOS(s, sih.curva), rz = razaoMOF(s);
  const a = { sih: [], bravos: [], consenso: [], logDP: [], razaoMOF: [] };
  let mB = 0;
  for (let x = IDADE_MIN; x <= IDADE_MAX; x++) {
    const xe = Math.min(x, 95); // platô após os 95 anos
    const vS = sih.curva(xe + 0.5); let vB = brav.curva(xe + 0.5);
    mB = Math.max(mB, vB); // não decrescente
    if (x >= 60) vB = mB;
    a.sih.push(+(vS / 1e5).toPrecision(5)); a.bravos.push(+(vB / 1e5).toPrecision(5));
    a.consenso.push(+(Math.sqrt(vS * vB) / 1e5).toPrecision(5));
    a.logDP.push(+(Math.abs(Math.log(vS / vB)) / 2).toFixed(4)); // meia distância entre as fontes
    a.razaoMOF.push(+rz(x + 0.5).toFixed(4));
  }
  saida[s] = a;
  relatorio.push({ sexo: s, kSIH: sih.k, fechamentoSIH: sih.verif.map(v => +v.toFixed(2)), alvoSIH: SIH[s], bravosBrutas: brav.brutas.map(v => +v.toFixed(1)) });
}
const txt = `/*
 * incidencia.js — GERADO por ferramentas/gerar_incidencia.js. Não editar à mão.
 *
 * Taxa de fratura de quadril (por pessoa-ano), por sexo e idade simples ${IDADE_MIN}..${IDADE_MAX}:
 *   bravos   — estudo BRAVOS, 2010-2012, Belém/Vitória/Joinville ponderadas por região
 *              (Albergaria et al., Arch Osteoporos 2022;17:90) — mesma base do FRAX Brasil de 2023
 *   sih      — SIH/SUS 2022, nacional, denominador dependente do SUS
 *              (Januário et al., Arch Osteoporos 2026;21, suplemento)
 *   consenso — média geométrica das duas (padrão do modelo)
 *   logDP    — metade de |ln(sih/bravos)|: incerteza entre fontes, em escala logarítmica
 * razaoMOF — (primeira fratura maior: quadril, coluna clínica, antebraço distal, úmero proximal)
 *            / (primeira fratura de quadril): ln(R-1) linear na idade, ajustado em conjunto a
 *            Islândia (Siggeirsdottir et al., Osteoporos Int 2014;25:2445) e Suécia/Malmö
 *            (FRAX sueco original, lido da Fig. 3 de Axelsson et al., Osteoporos Int 2026;37:1233)
 */
(function (root) {
  'use strict';
  var dados = ${JSON.stringify({ idadeInicial: IDADE_MIN, quadril: { M: { sih: saida.M.sih, bravos: saida.M.bravos, consenso: saida.M.consenso, logDP: saida.M.logDP }, H: { sih: saida.H.sih, bravos: saida.H.bravos, consenso: saida.H.consenso, logDP: saida.H.logDP } }, razaoMOF: { M: saida.M.razaoMOF, H: saida.H.razaoMOF } })};
  root.FBR = root.FBR || {};
  root.FBR.incidencia = dados;
  if (typeof module !== 'undefined' && module.exports) module.exports = dados;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'dados', 'incidencia.js'), txt);
for (const r of relatorio) console.log(JSON.stringify(r));
console.log('idade  M:sih  bravos  cons  razMOF | H:sih bravos cons razMOF');
for (let x = 40; x <= 100; x += 5) { const i = x - 40, f = v => (v * 1e5).toFixed(0).padStart(6);
  console.log(x, f(saida.M.sih[i]), f(saida.M.bravos[i]), f(saida.M.consenso[i]), saida.M.razaoMOF[i].toFixed(2), '|', f(saida.H.sih[i]), f(saida.H.bravos[i]), f(saida.H.consenso[i]), saida.H.razaoMOF[i].toFixed(2)); }
