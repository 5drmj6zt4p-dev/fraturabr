'use strict';
/*
 * QFracture-2012 — porte para JavaScript, para uso EXCLUSIVO neste benchmark.
 *
 * Copyright 2012 ClinRisk Ltd. Este arquivo deriva de QFracture-2012 (arquivos Q74_qfracture4_2012_2_{0,1}.c e
 * Q74_qnof_2012_2_{0,1}.c; espelho em github.com/nhsland/clinrisk-modules, commit 4e7cb71e), distribuído sob a
 * GNU Lesser General Public License, versão 3 ou posterior. ESTE ARQUIVO E qfracture_parametros.json são
 * distribuídos sob a mesma LGPL-3.0-or-later (texto em LGPL-3.0.txt), sem qualquer garantia.
 *
 * Aviso exigido pelos termos adicionais da licença, a ser exibido junto de qualquer escore gerado por este código:
 *   "The initial version of this file, to be found at http://svn.clinrisk.co.uk/qfracture, faithfully implements
 *    QFracture-2012. We have released this code under the GNU Lesser General Public License to enable others to
 *    implement the algorithm faithfully. However, the nature of the GNU Lesser General Public License is such that
 *    we cannot prevent, for example, someone altering the coefficients. We stress, therefore, that it is the
 *    responsibility of the end user to check that the source that they receive produces the same results as the
 *    original code. Inaccurate implementations of risk scores can lead to wrong patients being given the wrong treatment."
 *
 * ATENÇÃO: este porte NÃO foi conferido contra o executável original nem contra o site (cujo uso para testar
 * software é proibido pelos seus termos). Serve só para comparação de pesquisa; não use para decisão clínica.
 * QFracture é marca registrada da ClinRisk Ltd. O algoritmo foi derivado e calibrado na população do Reino Unido.
 */
const PAR = require('./qfracture_parametros.json');
const AVISO = '"The initial version of this file, to be found at http://svn.clinrisk.co.uk/qfracture, faithfully implements QFracture-2012. We have released this code under the GNU Lesser General Public License to enable others to implement the algorithm faithfully. However, the nature of the GNU Lesser General Public License is such that we cannot prevent, for example, someone altering the coefficients. We stress, therefore, that it is the responsibility of the end user to check that the source that they receive produces the same results as the original code. Inaccurate implementations of risk scores can lead to wrong patients being given the wrong treatment."';
const TR = { // transformações de idade (dage = idade/10) e IMC (dbmi = IMC/10), como no código C
  '2012_osteo_F': (a, b) => ({ age_1: a * a, age_2: a * a * a, bmi_1: 1 / b }),
  '2012_osteo_M': (a, b) => ({ age_1: Math.sqrt(a), age_2: a, bmi_1: 1 / b, bmi_2: Math.pow(b, -0.5) }),
  '2012_hip_F': (a, b) => ({ age_1: a * a, age_2: a * a * a, bmi_1: 1 / (b * b) }),
  '2012_hip_M': (a, b) => ({ age_1: a * a * a, age_2: a * a * a * Math.log(a), bmi_1: 1 / (b * b) })
};
function escore(chave, e, anos) {
  const m = PAR[chave], t = TR[chave](e.idade / 10, Math.max(20, Math.min(40, e.imc)) / 10);
  let a = Number(m.arrays.Ialcohol[e.alcohol_cat6 || 0]) + Number(m.arrays.Iethrisk[e.ethrisk || 1]) + Number(m.arrays.Ismoke[e.smoke_cat || 0]);
  for (const k of Object.keys(t)) a += (t[k] - Number(m.centering[k])) * Number(m.coef[k]);
  for (const k of Object.keys(m.coef)) if (!(k in t) && e[k]) a += Number(m.coef[k]);
  return 1 - Math.pow(Number(m.arrays.survivor[anos]), Math.exp(a));
}
/** p: paciente no formato deste projeto. Variáveis que o projeto não coleta entram como ausentes (0). */
function qfracture(p, anos) {
  if (!(p.imc > 0) || p.idade < 30 || p.idade > 100) return null;
  const e = { idade: Math.floor(p.idade), imc: p.imc, ethrisk: 1,
    smoke_cat: p.tabagismo ? 3 : 0,            // fumante de 10-19 cigarros/dia (categoria intermediária)
    alcohol_cat6: p.alcool ? 3 : 0,            // 3-6 unidades/dia
    b_falls: p.quedas > 0, b_fracture4: !!p.fraturaPrevia, b_corticosteroids: p.glicocorticoide && p.glicocorticoide !== 'nao',
    b_ra_sle: !!p.artriteReumatoide, b_type2: p.diabetes && p.diabetes !== 'nao', fh_osteoporosis: !!p.parental };
  const s = p.sexo === 'M' ? 'F' : 'M';
  return { quadril: escore('2012_hip_' + s, e, anos || 10), maior: escore('2012_osteo_' + s, e, anos || 10) };
}
module.exports = { qfracture, AVISO };
