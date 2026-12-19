/*
 * motor.js — núcleo matemático (independente de dados)
 *
 * Probabilidade de um primeiro evento (fratura) em um horizonte de tempo,
 * com a morte como risco competitivo. Funciona no navegador (script clássico)
 * e no Node (require).
 *
 * Definições (ver docs/METODOS.md, seção 2):
 *   lambda(a)  taxa instantânea (hazard) de fratura na idade a
 *   mu(a)      taxa instantânea de morte na idade a
 *   S(t)       = exp(-∫0..t [lambda(a0+s) + mu(a0+s)] ds)   (vivo e sem fratura)
 *   P(T)       = ∫0..T lambda(a0+t) S(t) dt                  (fratura antes da morte)
 *
 * Integração: em cada subintervalo de largura h os hazards são tomados como
 * constantes e iguais ao valor no ponto médio; dentro do subintervalo a
 * integral é então EXATA:
 *   dP = S_inicio * lambda/(lambda+mu) * (1 - exp(-(lambda+mu) h))
 * O erro global é O(h^2) e é verificado nos testes contra h -> 0 e contra
 * microssimulação.
 */
(function (root) {
  'use strict';

  /** Interpolação linear de ln(y) em x (extrapola com a inclinação do extremo
   *  ou, se extrap === 'plana', mantém o valor do extremo). */
  function interpLogLinear(xs, ys, x, extrap) {
    var n = xs.length;
    if (n === 1) return ys[0];
    var i;
    if (x <= xs[0]) {
      if (extrap === 'plana') return ys[0];
      i = 0;
    } else if (x >= xs[n - 1]) {
      if (extrap === 'plana') return ys[n - 1];
      i = n - 2;
    } else {
      i = 0;
      while (x > xs[i + 1]) i++;
    }
    var t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return Math.exp(Math.log(ys[i]) * (1 - t) + Math.log(ys[i + 1]) * t);
  }

  /** Interpolação linear simples (com extremos planos). */
  function interpLinear(xs, ys, x) {
    var n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    var i = 0;
    while (x > xs[i + 1]) i++;
    var t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return ys[i] * (1 - t) + ys[i + 1] * t;
  }

  /**
   * Probabilidade de fratura antes da morte em [0, horizonte].
   * @param {function(number):number} hazFratura  lambda(idade), por pessoa-ano
   * @param {function(number):number} hazMorte    mu(idade), por pessoa-ano
   * @param {number} idade0
   * @param {number} [horizonte=10]
   * @param {number} [passo=0.125] largura do subintervalo, em anos
   * @returns {{pFratura:number, pMorteSemFratura:number, pLivre:number, pSemCompeticao:number}}
   */
  function probabilidade(hazFratura, hazMorte, idade0, horizonte, passo) {
    if (horizonte === undefined) horizonte = 10;
    if (passo === undefined) passo = 0.125;
    var n = Math.max(1, Math.round(horizonte / passo));
    var h = horizonte / n;
    var S = 1, pF = 0, pM = 0, acumLambda = 0;
    for (var i = 0; i < n; i++) {
      var a = idade0 + (i + 0.5) * h;
      var lam = hazFratura(a);
      var mu = hazMorte(a);
      var tot = lam + mu;
      if (tot > 0) {
        var saida = S * (1 - Math.exp(-tot * h));
        pF += saida * (lam / tot);
        pM += saida * (mu / tot);
        S -= saida;
      }
      acumLambda += lam * h;
    }
    return {
      pFratura: pF,
      pMorteSemFratura: pM,
      pLivre: S,
      pSemCompeticao: 1 - Math.exp(-acumLambda)
    };
  }

  /** Gerador pseudoaleatório determinístico (mulberry32). */
  function criarRng(semente) {
    var s = semente >>> 0;
    var reserva = null;
    function uniforme() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function normal() {
      if (reserva !== null) { var r = reserva; reserva = null; return r; }
      var u, v, q;
      do {
        u = 2 * uniforme() - 1;
        v = 2 * uniforme() - 1;
        q = u * u + v * v;
      } while (q >= 1 || q === 0);
      var f = Math.sqrt(-2 * Math.log(q) / q);
      reserva = v * f;
      return u * f;
    }
    return { uniforme: uniforme, normal: normal };
  }

  /** Função de distribuição acumulada da normal padrão (Abramowitz-Stegun 7.1.26, erro < 1,5e-7). */
  function fdaNormal(z) {
    var x = Math.abs(z) / Math.SQRT2;
    var t = 1 / (1 + 0.3275911 * x);
    var erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
  }

  /** Quantil de um vetor (interpolação linear); não altera o vetor original. */
  function quantil(valores, p) {
    var v = Array.prototype.slice.call(valores).sort(function (a, b) { return a - b; });
    var pos = (v.length - 1) * p;
    var i = Math.floor(pos), f = pos - i;
    return i + 1 < v.length ? v[i] * (1 - f) + v[i + 1] * f : v[i];
  }

  var api = {
    interpLogLinear: interpLogLinear,
    interpLinear: interpLinear,
    probabilidade: probabilidade,
    criarRng: criarRng,
    fdaNormal: fdaNormal,
    quantil: quantil
  };

  root.FBR = root.FBR || {};
  root.FBR.motor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
