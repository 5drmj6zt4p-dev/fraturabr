'use strict';
/*
 * Garvan Fracture Risk Calculator — reimplementação dos modelos COM DMO.
 * Fonte das equações: Appendix S1 de Ahmed LA, Nguyen ND, et al. PLoS One 2014;9(9):e107695 (CC BY),
 * que reproduz Nguyen ND et al., Osteoporos Int 2007;18:1109 e 2008;19:1431.
 *   risco(t) = 1 - S0(t)^exp(a*idade + b*Tscore + c*fraturasPrevias + d*quedas)
 * fraturasPrevias: nº desde os 50 anos (0-3); quedas: nº em 12 meses (0-3). Cox simples, SEM risco competitivo de morte.
 * Teste do apêndice: mulher, 60 anos, T -2,5, 1 fratura, 1 queda -> quadril em 10 anos = 0,109.
 * "Qualquer fratura" do Garvan é mais ampla que a "fratura maior" (MOF) das demais ferramentas.
 */
const C = {
  quadril:  { M: { s0: 0.999793070, a: 0.0507, b: -0.8417, c: 0.8127, d: 0.3614 }, H: { s0: 0.999997778, a: 0.107, b: -1.007, c: 0.599, d: 0.211 } },
  qualquer: { M: { s0: 0.990905138, a: 0.0321, b: -0.4022, c: 0.5691, d: 0.2038 }, H: { s0: 0.999848975, a: 0.0883, b: -0.2986, c: 0.8454, d: 0.0981 } }
};
function garvan(p) { // p: { sexo, idade, tScoreColo, fraturasPrevias, quedas }
  if (typeof p.tScoreColo !== 'number') return null;
  const f = Math.min(3, p.fraturasPrevias || 0), q = Math.min(3, p.quedas || 0), r = {};
  for (const k of ['quadril', 'qualquer']) { const c = C[k][p.sexo]; r[k] = 1 - Math.pow(c.s0, Math.exp(c.a * p.idade + c.b * p.tScoreColo + c.c * f + c.d * q)); }
  return r;
}
module.exports = { garvan };
