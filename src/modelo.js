/*
 * modelo.js — probabilidade de fratura em 10 anos para a população brasileira.
 *
 * Estrutura (docs/METODOS.md, seções 2 a 5):
 *   taxa individual_k(a) = taxa populacional_k(a) x  PRODUTO_j [ m_jk(x_j, a) / E_jk(a) ]
 * para k = Q (quadril), N (fratura maior não-quadril) e D (morte), onde m_jk é a razão de taxas do
 * fator j e E_jk(a) é a média populacional de m_jk na idade a (normalizador). Assim, a média
 * populacional da taxa individual é igual à taxa observada no Brasil (Teorema 1).
 * Um fator não informado vale m/E = 1: equivale a tomar a média da população (marginalização).
 *
 * Funciona no navegador (script clássico) e no Node (require).
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var motor = node ? require('./motor.js') : root.FBR.motor;
  var demografia = node ? require('./dados/demografia.js') : root.FBR.demografia;
  var incidencia = node ? require('./dados/incidencia.js') : root.FBR.incidencia;
  var P = node ? require('./dados/parametros.js') : root.FBR.parametros;

  var IDADE_MIN = 40, IDADE_MAX = 95, TETO_MORTE = 3;
  var il = motor.interpLogLinear, lin = motor.interpLinear;

  function faixa(limites, valores, a) { var i = 0; while (i < limites.length && a >= limites[i]) i++; return valores[i]; }
  function logInterp(xs, ys, x) { return il(xs, ys, x, 'plana'); }

  /* ---------- taxas populacionais ---------- */
  function basePadrao(sexo, fonte) {
    var q = incidencia.quadril[sexo][fonte || 'consenso'], dp = incidencia.quadril[sexo].logDP;
    var r = incidencia.razaoMOF[sexo], m = demografia.mortalidade[sexo];
    function idx(a, n) { return Math.max(0, Math.min(n - 1, Math.floor(a) - 40)); }
    return {
      quadril: function (a) { return q[idx(a, q.length)]; },
      logDP: function (a) { return fonte && fonte !== 'consenso' ? 0 : dp[idx(a, dp.length)]; },
      razaoMOF: function (a) { return r[idx(a, r.length)]; },
      morte: function (a) { return m[idx(a, m.length)]; }
    };
  }

  /* ---------- fatores de risco ----------
   * Cada fator devolve, para um nível v na idade a: {Q, N, D, dT}
   * (razões de taxa e deslocamento médio do T-score associado ao nível). */
  function criarFatores(sexo, comDMO, z) {
    function pert(nome, valor, ep) { return valor === 1 || !z ? valor : valor * Math.exp(ep * z(nome)); }
    var F = {};

    F.fraturaPrevia = {
      pop: function (a) { var p = faixa(P.fraturaPrevia.prevalencia.faixas, P.fraturaPrevia.prevalencia[sexo], a); return [[0, 1 - p], [1, p]]; },
      nivel: function (v, a) {
        if (!v) return null;
        var f = P.fraturaPrevia, eQ = comDMO ? f.expoenteComDMO.Q : 1, eN = comDMO ? f.expoenteComDMO.N : 1;
        return { Q: Math.pow(pert('fraturaQ', logInterp(f.idades, f.Q, a), f.epQ), eQ),
                 N: Math.pow(pert('fraturaN', logInterp(f.idades, f.N, a), f.epN), eN), D: f.D[sexo], dT: f.deltaT };
      }
    };
    F.parental = {
      pop: function () { var p = P.parental.prevalencia[sexo]; return [[0, 1 - p], [1, p]]; },
      nivel: function (v) {
        if (!v) return null; var t = comDMO ? P.parental.comDMO : P.parental.semDMO;
        return { Q: pert('parentalQ', t.Q, P.parental.epQ), N: pert('parentalN', t.N, P.parental.epN), D: P.parental.D, dT: P.parental.deltaT };
      }
    };
    F.tabagismo = {
      pop: function (a) { var p = faixa(P.tabagismo.prevalencia.faixas, P.tabagismo.prevalencia[sexo], a); return [[0, 1 - p], [1, p]]; },
      nivel: function (v) {
        if (!v) return null; var t = (comDMO ? P.tabagismo.comDMO : P.tabagismo.semDMO)[sexo];
        return { Q: pert('tabagismoQ', t.Q, P.tabagismo.epQ), N: pert('tabagismoN', t.N, P.tabagismo.epN), D: P.tabagismo.D[sexo], dT: P.tabagismo.deltaT[sexo] };
      }
    };
    F.glicocorticoide = {
      pop: function () { var p = P.glicocorticoide.prevalencia; return [[0, 1 - p], [1, p]]; },
      nivel: function (v, a) {
        if (!v) return null; var g = P.glicocorticoide;
        return { Q: pert('glicoQ', logInterp(g.idades, g.Q, a), g.epQ), N: pert('glicoN', logInterp(g.idades, g.N, a), g.epN),
                 D: Math.min(g.D.teto, logInterp(g.D.idades, g.D.v, a)), dT: 0 };
      }
    };
    F.alcool = {
      pop: function () { var p = P.alcool.prevalencia[sexo]; return [[0, 1 - p], [1, p]]; },
      nivel: function (v) {
        if (!v) return null; var t = comDMO ? P.alcool.comDMO : P.alcool.semDMO;
        return { Q: pert('alcoolQ', t.Q, P.alcool.epQ), N: pert('alcoolN', t.N, P.alcool.epN), D: P.alcool.D, dT: 0 };
      }
    };
    F.artriteReumatoide = {
      pop: function () { var p = P.artriteReumatoide.prevalencia[sexo]; return [[0, 1 - p], [1, p]]; },
      nivel: function (v, a) {
        if (!v) return null; var r = P.artriteReumatoide;
        return { Q: Math.max(1, pert('arQ', logInterp(r.idades, r.Q, a), r.epQ)), N: pert('arN', logInterp(r.idades, r.N, a), r.epN), D: r.D[sexo], dT: 0 };
      }
    };
    F.imc = {
      pop: function (a) { var p = faixa(P.imc.prevalencia.faixas, P.imc.prevalencia[sexo], a); return P.imc.pontos.map(function (x, i) { return [x, p[i]]; }); },
      nivel: function (v) {
        var t = (comDMO ? P.imc.comDMO : P.imc.semDMO)[sexo], xs = P.imc.pontos;
        var x = Math.max(15, Math.min(38, v));
        function curva(ys) { // log-linear entre os pontos; abaixo de 17 segue a inclinação 17->22 (até 15)
          var val = x < xs[0] ? Math.exp(Math.log(ys[0]) + (Math.log(ys[0]) - Math.log(ys[1])) * (xs[0] - x) / (xs[1] - xs[0])) : logInterp(xs, ys, x);
          return z ? Math.exp(Math.log(val) * (1 + 2.5 * P.imc.ep * z('imc'))) : val; // incerteza proporcional ao efeito
        }
        return { Q: curva(t.Q), N: curva(t.N), D: logInterp(xs, P.imc.D[sexo], x), dT: lin(xs, P.imc.deltaT[sexo], x) };
      }
    };
    F.quedas = {
      pop: function (a) {
        var p = faixa(P.quedas.prevalencia.faixas, P.quedas.prevalencia[sexo], a), r = P.quedas.prevalencia.reparticao;
        return [[0, 1 - p], [1, p * r[0]], [2, p * r[1]], [3, p * r[2]]];
      },
      nivel: function (v, a) {
        if (!v) return null; var q = P.quedas, t = q[sexo], n = Math.min(3, v) - 1;
        return { Q: Math.max(1, pert('quedasQ', t.Q[n], q.ep[sexo]) * logInterp(q.idades, q.porIdade[sexo].Q, a)),
                 N: Math.max(1, pert('quedasN', t.N[n], q.ep[sexo]) * logInterp(q.idades, q.porIdade[sexo].N, a)), D: q.D[n], dT: 0 };
      }
    };
    F.diabetes = {
      pop: function (a) { var p = faixa(P.diabetes.prevalencia.faixas, P.diabetes.prevalencia[sexo], a); return [['nao', 1 - p], ['sim', p]]; },
      nivel: function (v) {
        if (!v || v === 'nao') return null; var d = P.diabetes, k = d.comDMO.Q[v] !== undefined ? v : 'sim';
        var eQ = comDMO ? 1 : d.expoenteSemDMO.Q, eN = comDMO ? 1 : d.expoenteSemDMO.N;
        return { Q: Math.pow(pert('diabetesQ', d.comDMO.Q[k], d.epQ), eQ), N: Math.pow(pert('diabetesN', d.comDMO.N[k], d.epN), eN), D: d.D, dT: d.deltaT[sexo] };
      }
    };
    return { F: F, pert: pert };
  }

  var NOMES = ['fraturaPrevia', 'parental', 'tabagismo', 'glicocorticoide', 'alcool', 'artriteReumatoide', 'imc', 'quedas', 'diabetes'];

  function valorDoPaciente(nome, pac) {
    switch (nome) {
      case 'fraturaPrevia': return pac.fraturaPrevia === undefined || pac.fraturaPrevia === null ? undefined : (pac.fraturaPrevia ? 1 : 0);
      case 'glicocorticoide': return pac.glicocorticoide === undefined || pac.glicocorticoide === null ? undefined : (pac.glicocorticoide && pac.glicocorticoide !== 'nao' ? 1 : 0);
      case 'imc': return pac.imc > 0 ? pac.imc : undefined;
      case 'quedas': return pac.quedas === undefined || pac.quedas === null ? undefined : Math.max(0, Math.min(3, pac.quedas));
      case 'diabetes': return pac.diabetes === undefined || pac.diabetes === null ? undefined : (pac.diabetes === true ? 'sim' : pac.diabetes === false ? 'nao' : pac.diabetes);
      default: return pac[nome] === undefined || pac[nome] === null ? undefined : (pac[nome] ? 1 : 0);
    }
  }

  /** Devolve as funções de taxa individual lambdaQ(a), lambdaN(a), mu(a). */
  function taxas(pac, opcoes, z) {
    opcoes = opcoes || {};
    var sexo = pac.sexo;
    var base = opcoes.base || basePadrao(sexo, opcoes.fonte);
    var temT = typeof pac.tScoreColo === 'number' && isFinite(pac.tScoreColo);
    var ctx = criarFatores(sexo, temT, z), F = ctx.F;
    var valores = {};
    NOMES.forEach(function (n) { valores[n] = valorDoPaciente(n, pac); });
    var T = temT ? Math.max(-5, Math.min(3, pac.tScoreColo)) : null;
    var zInc = z ? z('incidencia') : 0, zRaz = z ? z('razaoMOF') : 0;

    function razoes(a) {
      var g = null, R = { Q: 1, N: 1, D: 1 }, dBarra = 0;
      if (temT) {
        var d = P.dmo;
        g = { Q: Math.log(ctx.pert('dmoQ', logInterp(d.idades, d.Q[sexo], a), d.epQ)), N: Math.log(ctx.pert('dmoN', d.N[sexo], d.epN)), D: Math.log(d.D) };
      }
      for (var j = 0; j < NOMES.length; j++) {
        var nome = NOMES[j], f = F[nome], pop = f.pop(a), E = { Q: 0, N: 0, D: 0 };
        for (var i = 0; i < pop.length; i++) {
          var nv = f.nivel(pop[i][0], a) || { Q: 1, N: 1, D: 1, dT: 0 }, p = pop[i][1];
          if (temT) { E.Q += p * nv.Q * Math.exp(-g.Q * nv.dT); E.N += p * nv.N * Math.exp(-g.N * nv.dT); E.D += p * nv.D * Math.exp(-g.D * nv.dT); dBarra += p * nv.dT; }
          else { E.Q += p * nv.Q; E.N += p * nv.N; E.D += p * nv.D; }
        }
        var v = valores[nome];
        if (v === undefined) continue; // não informado: média populacional
        var m = f.nivel(v, a) || { Q: 1, N: 1, D: 1 };
        R.Q *= m.Q / E.Q; R.N *= m.N / E.N; R.D *= m.D / E.D;
      }
      if (temT) {
        // A posição da pessoa em relação aos pares (T - média da idade na avaliação) é mantida ao longo do
        // horizonte: supõe-se que a DMO individual acompanhe a perda média da população com a idade.
        var d2 = P.dmo, mm = d2.mediaT[sexo], mu = mm.ancora + mm.inclinacao * (Math.min(Math.max(pac.idade, 45), 90) - mm.idade), s2 = d2.dpT[sexo] * d2.dpT[sexo];
        ['Q', 'N', 'D'].forEach(function (k) { R[k] *= Math.exp(-g[k] * (T - mu) - g[k] * dBarra - g[k] * g[k] * s2 / 2); });
      }
      // refinamentos individuais (razões de probabilidade publicadas; não entram no normalizador)
      var fp = pac.fraturaPrevia;
      if (fp && typeof fp === 'object') {
        if (fp.numero >= 1) { var mn = ctx.pert('numeroFraturas', P.fraturaPrevia.numero[Math.min(4, fp.numero) - 1], P.fraturaPrevia.epNumero); R.Q *= mn; R.N *= mn; }
        var tab = fp.recente && fp.sitio && P.fraturaPrevia.recente[sexo][fp.sitio];
        if (tab) {
          var id = P.fraturaPrevia.recente.idades, ep = P.fraturaPrevia.recente.ep;
          R.N *= ctx.pert('recenteN', logInterp(id, tab.map(function (t) { return t[0]; }), a), ep);
          R.Q *= ctx.pert('recenteQ', logInterp(id, tab.map(function (t) { return t[1]; }), a), ep);
        }
      }
      var dose = pac.glicocorticoide;
      if (dose === 'baixa' || dose === 'alta') {
        var gd = P.glicocorticoide.dose;
        R.Q *= logInterp(gd.idades, gd[dose].Q, a); R.N *= logInterp(gd.idades, gd[dose].N, a);
      }
      if (temT && typeof pac.tScoreColuna === 'number' && isFinite(pac.tScoreColuna)) {
        var dif = Math.max(-3, Math.min(3, T - pac.tScoreColuna));
        R.N *= Math.pow(ctx.pert('coluna', P.colunaLombar.N, P.colunaLombar.ep), dif);
      }
      // As razões de mortalidade vêm de fontes distintas e não foram estimadas em conjunto:
      // teto para o produto, evitando extrapolação em perfis com muitos fatores (decisão deste modelo).
      R.D = Math.min(R.D, TETO_MORTE);
      return R;
    }

    var cache = {};
    function em(a) {
      var chave = Math.round(a * 1000);
      if (cache[chave]) return cache[chave];
      var R = razoes(a), hq = base.quadril(a) * Math.exp((base.logDP ? base.logDP(a) : 0) * zInc);
      var hn = hq * Math.max(0, base.razaoMOF(a) - 1) * Math.exp(P.incertezaRazaoMOF * zRaz);
      return (cache[chave] = { Q: hq * R.Q, N: hn * R.N, D: base.morte(a) * R.D, R: R });
    }
    return { em: em, comDMO: temT };
  }

  function probabilidades(pac, opcoes, z) {
    var t = taxas(pac, opcoes, z), h = (opcoes && opcoes.horizonte) || 10, passo = (opcoes && opcoes.passo) || 0.25;
    var q = motor.probabilidade(function (a) { return t.em(a).Q; }, function (a) { return t.em(a).D; }, pac.idade, h, passo);
    var m = motor.probabilidade(function (a) { var e = t.em(a); return e.Q + e.N; }, function (a) { return t.em(a).D; }, pac.idade, h, passo);
    return { quadril: q.pFratura, maior: m.pFratura, morte: 1 - motor.probabilidade(function () { return 0; }, function (a) { return t.em(a).D; }, pac.idade, h, passo).pLivre, razoesNaIdade: t.em(pac.idade + passo / 2).R, comDMO: t.comDMO };
  }

  function validar(pac) {
    var erros = [];
    if (pac.sexo !== 'M' && pac.sexo !== 'H') erros.push('sexo deve ser "M" (mulher) ou "H" (homem)');
    if (!(pac.idade >= IDADE_MIN && pac.idade <= IDADE_MAX)) erros.push('idade deve estar entre ' + IDADE_MIN + ' e ' + IDADE_MAX + ' anos');
    if (pac.imc !== undefined && pac.imc !== null && !(pac.imc >= 10 && pac.imc <= 70)) erros.push('IMC fora do intervalo plausível (10 a 70 kg/m²)');
    if (pac.tScoreColo !== undefined && pac.tScoreColo !== null && !(pac.tScoreColo >= -6 && pac.tScoreColo <= 4)) erros.push('T-score do colo femoral fora do intervalo plausível (-6 a +4)');
    return erros;
  }

  /**
   * Cálculo completo.
   * @param {object} pac  { sexo:'M'|'H', idade, imc, fraturaPrevia: false | true | {numero, sitio, recente},
   *                        parental, tabagismo, glicocorticoide: 'nao'|'baixa'|'media'|'alta', alcool,
   *                        artriteReumatoide, diabetes: 'nao'|'sim'|'menos5'|'de5a10'|'mais10',
   *                        quedas: 0..3, tScoreColo, tScoreColuna }   (campo ausente = não informado)
   * @param {object} [opcoes] { fonte:'consenso'|'sih'|'bravos', horizonte, simulacoes, semente, base }
   */
  function calcular(pac, opcoes) {
    opcoes = opcoes || {};
    var erros = validar(pac);
    if (erros.length) throw new Error(erros.join('; '));
    var central = probabilidades(pac, opcoes, null);
    var media = probabilidades({ sexo: pac.sexo, idade: pac.idade }, opcoes, null);
    var res = {
      quadril: central.quadril, maior: Math.max(central.maior, central.quadril), morte: central.morte, comDMO: central.comDMO,
      mediaPopulacional: { quadril: media.quadril, maior: media.maior },
      razoesNaIdade: central.razoesNaIdade
    };
    var n = opcoes.simulacoes === undefined ? 300 : opcoes.simulacoes;
    if (n > 0) {
      var rng = motor.criarRng(opcoes.semente || 20261219), aq = [], am = [];
      for (var i = 0; i < n; i++) {
        var zs = {}, z = function (nome) { if (!(nome in zs)) zs[nome] = rng.normal(); return zs[nome]; };
        var p = probabilidades(pac, { fonte: opcoes.fonte, base: opcoes.base, horizonte: opcoes.horizonte, passo: 0.5 }, z);
        aq.push(p.quadril); am.push(Math.max(p.maior, p.quadril));
      }
      res.intervalo = { quadril: [motor.quantil(aq, 0.025), motor.quantil(aq, 0.975)], maior: [motor.quantil(am, 0.025), motor.quantil(am, 0.975)] };
    }
    return res;
  }

  /** Limiares pelo método do NOGG, recalculados com este modelo (mulher da mesma idade, IMC 25, sem DMO). */
  function limiares(idade, opcoes) {
    var o = { fonte: opcoes && opcoes.fonte, base: opcoes && opcoes.base };
    var semFatores = { sexo: 'M', idade: idade, imc: 25, fraturaPrevia: false, parental: false, tabagismo: false, glicocorticoide: 'nao', alcool: false, artriteReumatoide: false, diabetes: 'nao', quedas: 0 };
    var comFratura = Object.assign({}, semFatores, { fraturaPrevia: true });
    var a = probabilidades(semFatores, o, null), b = probabilidades(comFratura, o, null);
    return { avaliacaoInferior: a.maior, intervencao: b.maior, avaliacaoSuperior: 1.2 * b.maior, intervencaoQuadril: b.quadril };
  }

  var api = { calcular: calcular, probabilidades: probabilidades, taxas: taxas, limiares: limiares, validar: validar, basePadrao: basePadrao,
              criarFatores: criarFatores, NOMES: NOMES, IDADE_MIN: IDADE_MIN, IDADE_MAX: IDADE_MAX, versao: '0.1.0' };
  root.FBR = root.FBR || {};
  root.FBR.modelo = api;
  if (node) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
