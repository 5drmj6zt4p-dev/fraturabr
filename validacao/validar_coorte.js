'use strict';
/*
 * Validação externa com dados individuais de uma coorte.
 * Uso:  node validacao/validar_coorte.js dados.csv [horizonte em anos, padrão 3] [reamostragens, padrão 300]
 *
 * CSV (separador , ou ;  — decimal com ponto ou vírgula quando o separador é ;). Colunas (vazio = não informado):
 *   sexo (use mulher/homem ou feminino/masculino; pares F/M e M/H também são aceitos quando os dois códigos
 *        aparecem no arquivo; "M" sozinho é ambíguo e o programa recusa), idade, imc  (ou peso e altura_cm),
 *   fratura_previa, parental, tabagismo, alcool, artrite_reumatoide   (0/1)
 *   glicocorticoide (0/1 ou nao/baixa/media/alta), diabetes (0/1 ou nao/sim/menos5/de5a10/mais10), quedas (0..3),
 *   tscore_colo, tscore_coluna,
 *   tempo_anos  (até o primeiro evento ou a censura),
 *   evento      (0 = censurado; 1 = fratura de quadril; 2 = outra fratura maior; 3 = morte sem fratura maior)
 *   frax_maior, frax_quadril   (opcionais: probabilidade em 10 anos do FRAX, em %, calculada pelos autores da coorte)
 *   tempo_quadril, evento_quadril (opcionais, recomendados: tempo até a fratura de quadril, a morte ou o fim do
 *        seguimento, ignorando outras fraturas; evento_quadril 0, 1 ou 3)
 * Sem as colunas de quadril, só o primeiro evento é conhecido. Para o desfecho quadril, quem teve antes outra
 * fratura maior é então censurado nessa data (não é tratado como evento competitivo, pois ainda pode ter quadril).
 * Linhas inválidas são excluídas e listadas no relatório, com o motivo.
 *
 * Métricas no horizonte t (TRIPOD+AI; riscos competitivos):
 *   O/E  = incidência cumulativa observada (Aalen-Johansen) / média das probabilidades previstas;
 *   inclinação de calibração = coeficiente de logit(previsto) em regressão logística do evento até t, com intercepto e
 *          pesos IPCW (1 = ideal; < 1 = efeitos exagerados, previsões extremas demais; > 1 = efeitos fracos);
 *   AUC(t) e Brier(t) ponderados pelo inverso da probabilidade de censura (IPCW); IC95% por bootstrap.
 * O FRAX só fornece 10 anos. Para t < 10 sua probabilidade é multiplicada por P_pop(t)/P_pop(10), a fração do risco
 * de 10 anos que ocorre até t em pessoa de mesmo sexo e idade nas taxas brasileiras (supor taxa constante
 * superestimaria o FRAX, pois a taxa cresce com a idade). A AUC do FRAX usa o valor original, sem conversão.
 */
const fs = require('fs'), path = require('path');
const motor = require('../src/motor.js'), modelo = require('../src/modelo.js');

function lerCSV(arq) {
  const linhas = fs.readFileSync(arq, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map((txt, i) => ({ txt, num: i + 1 })).filter(l => l.txt.trim()), cab0 = linhas[0].txt;
  const sep = (cab0.match(/;/g) || []).length > (cab0.match(/,/g) || []).length ? ';' : ',';
  const cab = cab0.split(sep).map(c => c.trim().toLowerCase());
  return linhas.slice(1).map(l => { const v = l.txt.split(sep), o = {}; Object.defineProperty(o, 'linhaCSV', { value: l.num }); cab.forEach((c, i) => { o[c] = (v[i] || '').trim(); }); if (sep === ';') Object.keys(o).forEach(k => { if (/^-?\d+,\d+$/.test(o[k])) o[k] = o[k].replace(',', '.'); }); return o; });
}
const vazio = v => v === '' || v === undefined;
function n(v, nome) { if (vazio(v)) return undefined; const x = Number(v); if (!isFinite(x)) throw new Error(nome + ' não numérico ("' + v + '")'); return x; }
function b(v, nome) { if (vazio(v)) return undefined; if (/^(1|s|sim)$/i.test(v)) return true; if (/^(0|n|nao|não)$/i.test(v)) return false; throw new Error(nome + ' deve ser 0 ou 1 ("' + v + '")'); }
const categoria = (v, sim) => /^(1|s|sim)$/i.test(v) ? sim : /^(0|n|nao|não)$/i.test(v) ? 'nao' : { media: 'media', 'média': 'media', baixa: 'baixa', alta: 'alta', menos5: 'menos5', de5a10: 'de5a10', mais10: 'mais10' }[v.toLowerCase()] || v;
/** Decide o significado dos códigos de sexo olhando o arquivo inteiro; devolve uma função código -> 'M' (mulher) | 'H'. */
function codificacaoSexo(registros) {
  const cod = new Set(registros.map(r => (r.sexo || '').trim().toLowerCase()).filter(Boolean)), tem = c => cod.has(c);
  if (tem('m') && tem('f') && tem('h')) throw new Error('coluna sexo mistura M, F e H; use mulher/homem');
  if (tem('m') && !tem('f') && !tem('h')) throw new Error('coluna sexo só tem "M" como letra isolada, que pode ser mulher ou masculino; use mulher/homem');
  const mapa = { mulher: 'M', feminino: 'M', fem: 'M', f: 'M', homem: 'H', masculino: 'H', masc: 'H', h: 'H', m: tem('f') ? 'H' : 'M' };
  return v => { const s = mapa[(v || '').trim().toLowerCase()]; if (!s) throw new Error('sexo não reconhecido ("' + (v || '') + '"); use mulher/homem'); return s; };
}
function paciente(r, sexoDe) {
  const p = { sexo: sexoDe(r.sexo), idade: n(r.idade, 'idade') }, peso = n(r.peso, 'peso'), alt = n(r.altura_cm, 'altura_cm');
  p.imc = n(r.imc, 'imc'); if (p.imc === undefined && peso && alt) p.imc = peso / Math.pow(alt / 100, 2);
  p.fraturaPrevia = b(r.fratura_previa, 'fratura_previa'); p.parental = b(r.parental, 'parental'); p.tabagismo = b(r.tabagismo, 'tabagismo'); p.alcool = b(r.alcool, 'alcool'); p.artriteReumatoide = b(r.artrite_reumatoide, 'artrite_reumatoide');
  if (!vazio(r.glicocorticoide)) p.glicocorticoide = categoria(r.glicocorticoide, 'media');
  if (!vazio(r.diabetes)) p.diabetes = categoria(r.diabetes, 'sim');
  p.quedas = n(r.quedas, 'quedas'); p.tScoreColo = n(r.tscore_colo, 'tscore_colo'); p.tScoreColuna = n(r.tscore_coluna, 'tscore_coluna');
  const erros = modelo.validar(p); if (erros.length) throw new Error(erros.join('; '));
  return p;
}
/** Separa linhas válidas e inválidas. */
function preparar(registros) {
  const sexoDe = codificacaoSexo(registros), validos = [], excluidos = [];
  registros.forEach((r, i) => {
    try {
      const p = paciente(r, sexoDe), par = (ct, ce, aceitos) => {
        const t = n(r[ct], ct), e = n(r[ce], ce);
        if (!(t > 0)) throw new Error(ct + ' deve ser maior que zero'); if (aceitos.indexOf(e) < 0) throw new Error(ce + ' deve ser ' + aceitos.join(', '));
        return { tempo: t, evento: e };
      };
      const maior = par('tempo_anos', 'evento', [0, 1, 2, 3]), quadril = vazio(r.evento_quadril) && vazio(r.tempo_quadril) ? null : par('tempo_quadril', 'evento_quadril', [0, 1, 3]);
      if (quadril && quadril.tempo < maior.tempo) throw new Error('tempo_quadril menor que tempo_anos (o quadril não pode preceder o primeiro evento)');
      if (quadril && maior.evento === 1 && !(quadril.evento === 1 && quadril.tempo === maior.tempo)) throw new Error('primeiro evento é quadril, mas as colunas de quadril não o registram na mesma data');
      if (quadril && maior.evento === 3 && !(quadril.evento === 3 && quadril.tempo === maior.tempo)) throw new Error('óbito em tempo_anos, mas as colunas de quadril não registram o óbito na mesma data');
      const frax = {}; ['frax_maior', 'frax_quadril'].forEach(c => { frax[c] = n(r[c], c); if (frax[c] !== undefined && !(frax[c] >= 0 && frax[c] <= 100)) throw new Error(c + ' deve estar entre 0 e 100 (%)'); });
      validos.push({ p, maior, quadril, frax });
    } catch (e) { excluidos.push({ linha: r.linhaCSV || i + 2, motivo: e.message }); }
  });
  return { validos, excluidos };
}

/* ---- estatística ---- */
/** Kaplan-Meier da censura: devolve G(t-) = P(C >= t), contínua à esquerda. Em tempos empatados os eventos precedem as
 *  censuras (mesma convenção de Aalen-Johansen), logo quem teve evento em t sai do denominador da censura em t. */
function censuraKM(tempo, evento) {
  const ord = tempo.map((t, i) => i).sort((a, c) => tempo[a] - tempo[c]), saltos = []; let G = 1, emRisco = ord.length;
  for (let i = 0; i < ord.length;) {
    const tt = tempo[ord[i]]; let j = i, c = 0, d = 0;
    while (j < ord.length && tempo[ord[j]] === tt) { if (evento[ord[j]] === 0) c++; else d++; j++; }
    if (c) { G *= 1 - c / (emRisco - d); saltos.push([tt, G]); }
    emRisco -= j - i; i = j;
  }
  return t => { let lo = 0, hi = saltos.length; while (lo < hi) { const m = (lo + hi) >> 1; if (saltos[m][0] < t) lo = m + 1; else hi = m; } return lo ? saltos[lo - 1][1] : 1; };
}
function aalenJohansen(tempo, evento, interesse, t) {
  const ord = tempo.map((x, i) => i).sort((a, c) => tempo[a] - tempo[c]); let S = 1, F = 0, emRisco = ord.length;
  for (let i = 0; i < ord.length && tempo[ord[i]] <= t;) { let j = i, d1 = 0, d = 0; while (j < ord.length && tempo[ord[j]] === tempo[ord[i]]) { const e = evento[ord[j]]; if (e !== 0) { d++; if (interesse(e)) d1++; } j++; } F += S * d1 / emRisco; S *= 1 - d / emRisco; emRisco -= j - i; i = j; }
  return F;
}
/** Pesos IPCW no horizonte t. Situação conhecida: evento em T <= t (peso 1/G(T-)) ou livre de eventos até t, o que
 *  inclui a censura exatamente em t (peso 1/G(t-)). Com esta convenção a média ponderada do desfecho é idêntica à
 *  estimativa de Aalen-Johansen, propriedade verificada nos testes. */
function pesosIPCW(tempo, evento, t) {
  const G = censuraKM(tempo, evento), gt = G(t);
  return tempo.map((x, i) => x <= t && evento[i] !== 0 ? 1 / G(x) : x >= t ? 1 / gt : 0);
}
/** Inclinação de calibração: regressão logística ponderada y ~ a + b·logit(p), por Newton-Raphson. NaN se não estimável. */
function inclinacaoCalibracao(pred, y, w) {
  const x = pred.map(p => { const q = Math.min(1 - 1e-9, Math.max(1e-9, p)); return Math.log(q / (1 - q)); }), N = x.length;
  let sw = 0, sx = 0, sy = 0; for (let i = 0; i < N; i++) { sw += w[i]; sx += w[i] * x[i]; sy += w[i] * y[i]; }
  if (!(sy > 0 && sy < sw)) return NaN;
  const mx = sx / sw; let a = Math.log(sy / (sw - sy)), b = 0;
  for (let it = 0; it < 50; it++) {
    let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
    for (let i = 0; i < N; i++) { if (!w[i]) continue; const d = x[i] - mx, m = 1 / (1 + Math.exp(-a - b * d)), v = w[i] * m * (1 - m), r = w[i] * (y[i] - m); g0 += r; g1 += r * d; h00 += v; h01 += v * d; h11 += v * d * d; }
    const det = h00 * h11 - h01 * h01; if (!(det > 1e-12)) return NaN;
    const da = (h11 * g0 - h01 * g1) / det, db = (h00 * g1 - h01 * g0) / det; a += Math.max(-2, Math.min(2, da)); b += Math.max(-2, Math.min(2, db));
    if (Math.abs(da) + Math.abs(db) < 1e-8) return b;
  }
  return NaN;
}
/** ordem (opcional): escore usado só para a AUC, quando a probabilidade passou por conversão de horizonte. */
function metricas(pred, tempo, evento, interesse, t, ordem) {
  ordem = ordem || pred;
  const N = pred.length, w = pesosIPCW(tempo, evento, t), y = tempo.map((x, i) => x <= t && interesse(evento[i]) ? 1 : 0);
  const obs = aalenJohansen(tempo, evento, interesse, t), esp = pred.reduce((a, v) => a + v, 0) / N;
  let brier = 0, sw = 0; for (let i = 0; i < N; i++) { brier += w[i] * (pred[i] - y[i]) ** 2; sw += w[i]; }
  // AUC ponderada: casos (evento de interesse até t) contra os demais com situação conhecida em t
  const idx = pred.map((p, i) => i).filter(i => w[i] > 0).sort((a, c) => ordem[a] - ordem[c]); let acW0 = 0, num = 0, W1 = 0, W0 = 0;
  for (let i = 0; i < idx.length;) { let j = i, w0 = 0, w1 = 0; while (j < idx.length && ordem[idx[j]] === ordem[idx[i]]) { if (y[idx[j]]) w1 += w[idx[j]]; else w0 += w[idx[j]]; j++; } num += w1 * (acW0 + w0 / 2); acW0 += w0; W1 += w1; W0 += w0; i = j; }
  return { eventos: evento.filter((e, i) => interesse(e) && tempo[i] <= t).length, observado: obs, esperado: esp, OE: obs / esp, auc: num / (W1 * W0), brier: brier / sw, inclinacao: inclinacaoCalibracao(pred, y, w) };
}
function avaliar(preds, tempo, evento, interesse, t, B, rng, ordens) {
  ordens = ordens || {};
  const ponto = {}; Object.keys(preds).forEach(k => { ponto[k] = metricas(preds[k], tempo, evento, interesse, t, ordens[k]); });
  const boot = {}; Object.keys(preds).forEach(k => { boot[k] = { OE: [], auc: [], brier: [], inclinacao: [] }; }); const dif = {};
  const N = tempo.length, nomes = Object.keys(preds);
  for (let r = 0; r < B; r++) {
    const ids = Array.from({ length: N }, () => Math.floor(rng.uniforme() * N)), tt = ids.map(i => tempo[i]), ee = ids.map(i => evento[i]), m = {};
    nomes.forEach(k => { m[k] = metricas(ids.map(i => preds[k][i]), tt, ee, interesse, t, ordens[k] && ids.map(i => ordens[k][i])); ['OE', 'auc', 'brier', 'inclinacao'].forEach(q => boot[k][q].push(m[k][q])); });
    nomes.slice(1).forEach(k => { (dif[k] = dif[k] || []).push(m[nomes[0]].auc - m[k].auc); });
  }
  const ic = a => { const v = a.filter(isFinite); return v.length ? [motor.quantil(v, 0.025), motor.quantil(v, 0.975)] : [NaN, NaN]; };
  nomes.forEach(k => { ponto[k].icOE = ic(boot[k].OE); ponto[k].icAuc = ic(boot[k].auc); ponto[k].icBrier = ic(boot[k].brier); ponto[k].icInclinacao = ic(boot[k].inclinacao); });
  nomes.slice(1).forEach(k => { ponto[k].difAucVsPrimeiro = [ponto[nomes[0]].auc - ponto[k].auc].concat(ic(dif[k])); });
  return ponto;
}

function executar(registros, t, B) {
  const { validos, excluidos } = preparar(registros), pacs = validos.map(v => v.p), notas = [];
  if (!validos.length) throw new Error('nenhuma linha válida. Primeiro motivo: linha ' + excluidos[0].linha + ', ' + excluidos[0].motivo);
  const semDMO = p => { const q = Object.assign({}, p); delete q.tScoreColo; delete q.tScoreColuna; return q; };
  const temT = pacs.some(p => p.tScoreColo !== undefined), temQuadril = validos.every(v => v.quadril);
  const nQ = validos.filter(v => v.quadril).length, outras = validos.filter(v => v.maior.evento === 2 && v.maior.tempo <= t).length;
  if (excluidos.length) notas.push(excluidos.length + ' linha(s) excluída(s): ' + excluidos.slice(0, 20).map(e => 'linha ' + e.linha + ' (' + e.motivo + ')').join('; ') + (excluidos.length > 20 ? '; …' : '') + '.');
  if (!temQuadril) notas.push('Desfecho quadril: ' + (nQ ? 'colunas tempo_quadril/evento_quadril incompletas (' + nQ + ' de ' + validos.length + ') e por isso não usadas; ' : '') + outras + ' participante(s) com outra fratura maior antes foram censurados nessa data. Se o risco de quadril aumenta após outra fratura, o observado fica subestimado.');
  const desf = { maior: validos.map(v => v.maior), quadril: validos.map(v => temQuadril ? v.quadril : v.maior.evento === 2 ? { tempo: v.maior.tempo, evento: 0 } : v.maior) };
  const pop = (p, h) => modelo.probabilidades({ sexo: p.sexo, idade: p.idade }, { horizonte: h }, null), pt = pacs.map(p => pop(p, t)), p10 = pacs.map(p => pop(p, 10));
  const saida = {};
  for (const [d, interesse, col] of [['Fratura de quadril', e => e === 1, 'frax_quadril'], ['Fratura maior', e => e === 1 || e === 2, 'frax_maior']]) {
    const k = d === 'Fratura de quadril' ? 'quadril' : 'maior', preds = {}, ordens = {}, tempo = desf[k].map(v => v.tempo), evento = desf[k].map(v => v.evento);
    const nFrax = validos.filter(v => v.frax[col] !== undefined).length;
    if (nFrax && nFrax < validos.length) notas.push(d + ': ' + col + ' ausente em ' + (validos.length - nFrax) + ' participante(s); o FRAX não foi comparado, para que todas as calculadoras sejam avaliadas nas mesmas pessoas.');
    if (!tempo.some(x => x >= t)) notas.push(d + ': ninguém foi seguido até ' + t + ' anos; escolha um horizonte menor.');
    if (temT) preds['FraturaBR (com DMO quando disponível)'] = pacs.map(p => modelo.probabilidades(p, { horizonte: t }, null)[k]);
    preds['FraturaBR conservador (efeitos 20% menores)'] = pacs.map(p => modelo.conservador(p, { horizonte: t })[k]);
    preds['FraturaBR sem DMO'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t }, null)[k]);
    preds['FraturaBR sem DMO, base BRAVOS'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t, fonte: 'bravos' }, null)[k]);
    preds['FraturaBR sem DMO, base SIH'] = pacs.map(p => modelo.probabilidades(semDMO(p), { horizonte: t, fonte: 'sih' }, null)[k]);
    if (nFrax && t > 10) notas.push(d + ': o FRAX só prevê 10 anos; não foi comparado no horizonte de ' + t + ' anos.');
    if (nFrax === validos.length && t <= 10) {
      const nome = 'FRAX (valor fornecido na planilha)'; ordens[nome] = validos.map(v => v.frax[col] / 100);
      preds[nome] = ordens[nome].map((v, i) => v * pt[i][k] / p10[i][k]);
    }
    preds['Só idade e sexo'] = pt.map(v => v[k]);
    saida[d] = avaliar(preds, tempo, evento, interesse, t, B, motor.criarRng(7), ordens);
  }
  return { desfechos: saida, notas, n: validos.length };
}
function relatorio(resultado, t) {
  const res = resultado.desfechos, N = resultado.n;
  const f = (x, d) => isFinite(x) ? x.toFixed(d === undefined ? 2 : d).replace('.', ',') : '–', L = ['# Validação externa — ' + N + ' participantes, horizonte de ' + t + ' anos', ''];
  if (resultado.notas.length) L.push('## Avisos sobre os dados', '', ...resultado.notas.map(x => '- ' + x), '');
  for (const d of Object.keys(res)) {
    const r = res[d], um = Object.values(r)[0];
    L.push('## ' + d, '', 'Eventos até o horizonte: ' + um.eventos + '. Incidência cumulativa observada (Aalen-Johansen): ' + f(100 * um.observado) + '%.', '');
    L.push('| Calculadora | Previsto médio (%) | O/E (IC95%) | Inclinação de calibração (IC95%) | AUC (IC95%) | Brier ×1000 | Diferença de AUC em relação à 1ª linha (IC95%) |', '|---|---|---|---|---|---|---|');
    for (const k of Object.keys(r)) { const m = r[k]; L.push('| ' + [k, f(100 * m.esperado), f(m.OE) + ' (' + f(m.icOE[0]) + ' a ' + f(m.icOE[1]) + ')', f(m.inclinacao) + ' (' + f(m.icInclinacao[0]) + ' a ' + f(m.icInclinacao[1]) + ')', f(m.auc, 3) + ' (' + f(m.icAuc[0], 3) + ' a ' + f(m.icAuc[1], 3) + ')', f(1000 * m.brier, 1), m.difAucVsPrimeiro ? f(m.difAucVsPrimeiro[0], 3) + ' (' + f(m.difAucVsPrimeiro[1], 3) + ' a ' + f(m.difAucVsPrimeiro[2], 3) + ')' : '—'].join(' | ') + ' |'); }
    L.push('');
    if (um.eventos < 100) L.push('**Atenção:** menos de 100 eventos. As recomendações metodológicas pedem ao menos 100 (idealmente 200) para validar um modelo; os intervalos acima são largos e uma diferença entre calculadoras só é interpretável se o IC da diferença excluir zero.', '');
  }
  L.push('O/E acima de 1 significa que a calculadora subestima o risco. Inclinação de calibração abaixo de 1 significa efeitos exagerados (risco alto demais em quem tem muitos fatores e baixo demais em quem tem poucos); acima de 1, o contrário. Para t < 10 anos, a probabilidade do FRAX foi multiplicada pela fração do risco de 10 anos que ocorre até t em pessoa de mesmo sexo e idade nas taxas brasileiras; a AUC do FRAX usa o valor original.');
  return L.join('\n');
}
module.exports = { inclinacaoCalibracao, executar, relatorio, metricas, aalenJohansen, censuraKM, pesosIPCW, codificacaoSexo, preparar, lerCSV };
if (require.main === module) {
  const arq = process.argv[2]; if (!arq) { console.error('Uso: node validacao/validar_coorte.js dados.csv [horizonte] [reamostragens]'); process.exit(1); }
  const t = Number(process.argv[3]) || 3, B = Number(process.argv[4]) || 300, reg = lerCSV(arq);
  const txt = relatorio(executar(reg, t, B), t), destino = path.join(path.dirname(arq), path.basename(arq).replace(/\.[^.]+$/, '') + '_validacao.md');
  fs.writeFileSync(destino, txt, 'utf8'); console.log(txt);
}
