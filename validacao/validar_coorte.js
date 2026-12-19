'use strict';
/*
 * Validação externa com dados individuais de uma coorte.
 * Uso:  node validacao/validar_coorte.js dados.csv [horizonte em anos, padrão 3] [reamostragens, padrão 300]
 *
 * CSV (separador , ou ;  — decimal com ponto ou vírgula quando o separador é ;). Colunas (vazio = não informado):
 *   sexo (M = mulher, H = homem), idade, imc  (ou peso e altura_cm),
 *   fratura_previa, parental, tabagismo, alcool, artrite_reumatoide   (0/1)
 *   glicocorticoide (0/1 ou nao/baixa/media/alta), diabetes (0/1 ou nao/sim/menos5/de5a10/mais10), quedas (0..3),
 *   tscore_colo, tscore_coluna,
 *   tempo_anos  (até o primeiro evento ou a censura),
 *   evento      (0 = censurado; 1 = fratura de quadril; 2 = outra fratura maior; 3 = morte sem fratura maior)
 *   frax_maior, frax_quadril   (opcionais: probabilidade em 10 anos do FRAX, em %, calculada pelos autores da coorte)
 * Limitação: registra-se só o primeiro evento; quadril após outra fratura maior não é contado para o desfecho quadril.
 *
 * Métricas no horizonte t (TRIPOD+AI; riscos competitivos):
 *   O/E  = incidência cumulativa observada (Aalen-Johansen) / média das probabilidades previstas;
 *   AUC(t) e Brier(t) ponderados pelo inverso da probabilidade de censura (IPCW); IC95% por bootstrap.
 * O FRAX só fornece 10 anos; para t < 10 sua probabilidade é convertida por 1-(1-p)^(t/10) (taxa constante),
 * aproximação que afeta apenas O/E e Brier do FRAX, não a AUC.
 */
const fs = require('fs'), path = require('path');
const motor = require('../src/motor.js'), modelo = require('../src/modelo.js');

function lerCSV(arq) {
  const linhas = fs.readFileSync(arq, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ';' : ',';
  const cab = linhas[0].split(sep).map(c => c.trim().toLowerCase());
  return linhas.slice(1).map(l => { const v = l.split(sep), o = {}; cab.forEach((c, i) => { o[c] = (v[i] || '').trim(); }); if (sep === ';') Object.keys(o).forEach(k => { if (/^-?\d+,\d+$/.test(o[k])) o[k] = o[k].replace(',', '.'); }); return o; });
}
const n = v => v === '' || v === undefined ? undefined : Number(v);
const b = v => v === '' || v === undefined ? undefined : (v === '1' || /^s/i.test(v));
function paciente(r) {
  const p = { sexo: /^(m|f)/i.test(r.sexo) && !/^masc/i.test(r.sexo) ? 'M' : 'H', idade: n(r.idade) };
  p.imc = n(r.imc) || (n(r.peso) && n(r.altura_cm) ? n(r.peso) / Math.pow(n(r.altura_cm) / 100, 2) : undefined);
  p.fraturaPrevia = b(r.fratura_previa); p.parental = b(r.parental); p.tabagismo = b(r.tabagismo); p.alcool = b(r.alcool); p.artriteReumatoide = b(r.artrite_reumatoide);
  if (r.glicocorticoide) p.glicocorticoide = r.glicocorticoide === '1' ? 'media' : r.glicocorticoide === '0' ? 'nao' : r.glicocorticoide;
  if (r.diabetes) p.diabetes = r.diabetes === '1' ? 'sim' : r.diabetes === '0' ? 'nao' : r.diabetes;
  p.quedas = n(r.quedas); p.tScoreColo = n(r.tscore_colo); p.tScoreColuna = n(r.tscore_coluna);
  return p;
}

/* ---- estatística ---- */
function censuraKM(tempo, evento) { // G(t) = P(censura > t), Kaplan-Meier da censura
  const ord = tempo.map((t, i) => i).sort((a, c) => tempo[a] - tempo[c]); let G = 1, emRisco = ord.length; const pts = [];
  for (let i = 0; i < ord.length;) { let j = i, c = 0; while (j < ord.length && tempo[ord[j]] === tempo[ord[i]]) { if (evento[ord[j]] === 0) c++; j++; } pts.push([tempo[ord[i]], G]); /* G imediatamente antes de t */ G *= 1 - c / emRisco; emRisco -= j - i; i = j; }
  return t => { let g = 1; for (const [tt, gg] of pts) { if (tt <= t) g = gg; else break; } return Math.max(g, 0.02); };
}
function aalenJohansen(tempo, evento, interesse, t) {
  const ord = tempo.map((x, i) => i).sort((a, c) => tempo[a] - tempo[c]); let S = 1, F = 0, emRisco = ord.length;
  for (let i = 0; i < ord.length && tempo[ord[i]] <= t;) { let j = i, d1 = 0, d = 0; while (j < ord.length && tempo[ord[j]] === tempo[ord[i]]) { const e = evento[ord[j]]; if (e !== 0) { d++; if (interesse(e)) d1++; } j++; } F += S * d1 / emRisco; S *= 1 - d / emRisco; emRisco -= j - i; i = j; }
  return F;
}
function metricas(pred, tempo, evento, interesse, t) {
  const G = censuraKM(tempo, evento), N = pred.length, w = new Array(N).fill(0), y = new Array(N).fill(0);
  for (let i = 0; i < N; i++) { if (tempo[i] <= t && evento[i] !== 0) { w[i] = 1 / G(tempo[i]); y[i] = interesse(evento[i]) ? 1 : 0; } else if (tempo[i] > t) { w[i] = 1 / G(t); } }
  const obs = aalenJohansen(tempo, evento, interesse, t), esp = pred.reduce((a, v) => a + v, 0) / N;
  let brier = 0, sw = 0; for (let i = 0; i < N; i++) { brier += w[i] * (pred[i] - y[i]) ** 2; sw += w[i]; }
  // AUC ponderada: casos (evento de interesse até t) contra os demais com situação conhecida em t
  const idx = pred.map((p, i) => i).filter(i => w[i] > 0).sort((a, c) => pred[a] - pred[c]); let acW0 = 0, num = 0, W1 = 0, W0 = 0;
  for (let i = 0; i < idx.length;) { let j = i, w0 = 0, w1 = 0; while (j < idx.length && pred[idx[j]] === pred[idx[i]]) { if (y[idx[j]]) w1 += w[idx[j]]; else w0 += w[idx[j]]; j++; } num += w1 * (acW0 + w0 / 2); acW0 += w0; W1 += w1; W0 += w0; i = j; }
  return { eventos: evento.filter((e, i) => interesse(e) && tempo[i] <= t).length, observado: obs, esperado: esp, OE: obs / esp, auc: num / (W1 * W0), brier: brier / sw };
}
function avaliar(preds, tempo, evento, interesse, t, B, rng) {
  const ponto = {}; Object.keys(preds).forEach(k => { ponto[k] = metricas(preds[k], tempo, evento, interesse, t); });
  const boot = {}; Object.keys(preds).forEach(k => { boot[k] = { OE: [], auc: [], brier: [] }; }); const dif = {};
  const N = tempo.length, nomes = Object.keys(preds);
  for (let r = 0; r < B; r++) {
    const ids = Array.from({ length: N }, () => Math.floor(rng.uniforme() * N)), tt = ids.map(i => tempo[i]), ee = ids.map(i => evento[i]), m = {};
    nomes.forEach(k => { m[k] = metricas(ids.map(i => preds[k][i]), tt, ee, interesse, t); ['OE', 'auc', 'brier'].forEach(q => boot[k][q].push(m[k][q])); });
    nomes.slice(1).forEach(k => { (dif[k] = dif[k] || []).push(m[nomes[0]].auc - m[k].auc); });
  }
  const ic = a => { const v = a.filter(isFinite); return v.length ? [motor.quantil(v, 0.025), motor.quantil(v, 0.975)] : [NaN, NaN]; };
  nomes.forEach(k => { ponto[k].icOE = ic(boot[k].OE); ponto[k].icAuc = ic(boot[k].auc); ponto[k].icBrier = ic(boot[k].brier); });
  nomes.slice(1).forEach(k => { ponto[k].difAucVsPrimeiro = [ponto[nomes[0]].auc - ponto[k].auc].concat(ic(dif[k])); });
  return ponto;
}

function executar(registros, t, B) {
  const tempo = registros.map(r => Number(r.tempo_anos)), evento = registros.map(r => Number(r.evento)), pacs = registros.map(paciente);
  const semDMO = p => { const q = Object.assign({}, p); delete q.tScoreColo; delete q.tScoreColuna; return q; };
  const temT = pacs.some(p => typeof p.tScoreColo === 'number' && isFinite(p.tScoreColo)), temFrax = registros.every(r => r.frax_maior !== '' && r.frax_maior !== undefined);
  const conv = v => 1 - Math.pow(1 - Number(v) / 100, t / 10);
  const saida = {};
  for (const [d, interesse, col] of [['Fratura de quadril', e => e === 1, 'frax_quadril'], ['Fratura maior', e => e === 1 || e === 2, 'frax_maior']]) {
    const k = d === 'Fratura de quadril' ? 'quadril' : 'maior', preds = {};
    if (temT) preds['FraturaBR (com DMO quando disponível)'] = pacs.map(p => modelo.probabilidades(p, { horizonte: t }, null)[k]);
    preds['FraturaBR sem DMO'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t }, null)[k]);
    preds['FraturaBR sem DMO, base BRAVOS'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t, fonte: 'bravos' }, null)[k]);
    preds['FraturaBR sem DMO, base SIH'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t, fonte: 'sih' }, null)[k]);
    if (temFrax) preds['FRAX (valor fornecido na planilha)'] = registros.map(r => conv(r[col]));
    preds['Só idade e sexo'] = pacs.map(p => modelo.probabilidades({ sexo: p.sexo, idade: p.idade }, { horizonte: t }, null)[k]);
    saida[d] = avaliar(preds, tempo, evento, interesse, t, B, motor.criarRng(7));
  }
  return saida;
}
function relatorio(res, N, t) {
  const f = (x, d) => isFinite(x) ? x.toFixed(d === undefined ? 2 : d).replace('.', ',') : '–', L = ['# Validação externa — ' + N + ' participantes, horizonte de ' + t + ' anos', ''];
  for (const d of Object.keys(res)) {
    const r = res[d], um = Object.values(r)[0];
    L.push('## ' + d, '', 'Eventos até o horizonte: ' + um.eventos + '. Incidência cumulativa observada (Aalen-Johansen): ' + f(100 * um.observado) + '%.', '');
    L.push('| Calculadora | Previsto médio (%) | O/E (IC95%) | AUC (IC95%) | Brier ×1000 | Diferença de AUC em relação à 1ª linha (IC95%) |', '|---|---|---|---|---|---|');
    for (const k of Object.keys(r)) { const m = r[k]; L.push('| ' + [k, f(100 * m.esperado), f(m.OE) + ' (' + f(m.icOE[0]) + ' a ' + f(m.icOE[1]) + ')', f(m.auc, 3) + ' (' + f(m.icAuc[0], 3) + ' a ' + f(m.icAuc[1], 3) + ')', f(1000 * m.brier, 1), m.difAucVsPrimeiro ? f(m.difAucVsPrimeiro[0], 3) + ' (' + f(m.difAucVsPrimeiro[1], 3) + ' a ' + f(m.difAucVsPrimeiro[2], 3) + ')' : '—'].join(' | ') + ' |'); }
    L.push('');
    if (um.eventos < 100) L.push('**Atenção:** menos de 100 eventos. As recomendações metodológicas pedem ao menos 100 (idealmente 200) para validar um modelo; os intervalos acima são largos e uma diferença entre calculadoras só é interpretável se o IC da diferença excluir zero.', '');
  }
  L.push('O/E acima de 1 significa que a calculadora subestima o risco. Para t < 10 anos, o FRAX foi convertido por 1−(1−p)^(t/10).');
  return L.join('\n');
}
module.exports = { executar, relatorio, metricas, aalenJohansen, lerCSV };
if (require.main === module) {
  const arq = process.argv[2]; if (!arq) { console.error('Uso: node validacao/validar_coorte.js dados.csv [horizonte] [reamostragens]'); process.exit(1); }
  const t = Number(process.argv[3]) || 3, B = Number(process.argv[4]) || 300, reg = lerCSV(arq);
  const txt = relatorio(executar(reg, t, B), reg.length, t), destino = path.join(path.dirname(arq), path.basename(arq).replace(/\.[^.]+$/, '') + '_validacao.md');
  fs.writeFileSync(destino, txt, 'utf8'); console.log(txt);
}
