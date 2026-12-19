'use strict';
/* Métricas de desempenho para desfecho binário em horizonte fixo (seguimento completo, morte como evento competitivo
 * já incorporada ao desfecho: quem morre sem fraturar conta como "sem fratura", que é a definição de incidência cumulativa). */
function auc(pred, y) { // Mann-Whitney com empates
  const idx = pred.map((p, i) => i).sort((a, b) => pred[a] - pred[b]);
  let soma = 0, n1 = 0, i = 0;
  while (i < idx.length) { let j = i; while (j < idx.length && pred[idx[j]] === pred[idx[i]]) j++; const posto = (i + j + 1) / 2; for (let k = i; k < j; k++) if (y[idx[k]]) { soma += posto; n1++; } i = j; }
  const n0 = idx.length - n1; return n1 && n0 ? (soma - n1 * (n1 + 1) / 2) / (n1 * n0) : NaN;
}
function aucEstratificada(pred, y, estrato) { // média das AUC dentro de cada estrato (sexo x faixa etária), ponderada pelo nº de pares
  const g = new Map(); estrato.forEach((e, i) => { if (!g.has(e)) g.set(e, []); g.get(e).push(i); });
  let num = 0, den = 0;
  for (const ids of g.values()) { const yy = ids.map(i => y[i]), n1 = yy.reduce((a, b) => a + b, 0), w = n1 * (ids.length - n1); if (!w) continue; num += w * auc(ids.map(i => pred[i]), yy); den += w; }
  return num / den;
}
function avaliar(pred, y, pVerdade, limiar, estrato) {
  const n = y.length; let sp = 0, sv = 0, sy = 0, brier = 0, tp = 0, fp = 0, ici = 0;
  for (let i = 0; i < n; i++) { sp += pred[i]; sv += pVerdade[i]; sy += y[i]; brier += (pred[i] - y[i]) ** 2; ici += Math.abs(pred[i] - pVerdade[i]); if (pred[i] >= limiar) { if (y[i]) tp++; else fp++; } }
  const prev = sy / n, w = limiar / (1 - limiar);
  return { previstoObservado: sp / sv, auc: auc(pred, y), aucEstrato: aucEstratificada(pred, y, estrato),
    brierEscalado: 1 - (brier / n) / (prev * (1 - prev)), erroAbsolutoMedio: ici / n,
    beneficioLiquido: 1000 * (tp / n - w * fp / n), beneficioTratarTodos: 1000 * (prev - w * (1 - prev)) };
}
module.exports = { auc, aucEstratificada, avaliar };
