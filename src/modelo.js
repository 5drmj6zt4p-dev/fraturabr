/*
 * modelo.js — probabilidade de fratura em 10 anos para a população brasileira.
 *
 * Estrutura (docs/METODOS.md, seções 2 a 5):
 *   taxa individual_k(a) = taxa populacional_k(a) x  PRODUTO_j [ m_jk(x_j, a) / E_jk(a) ]
 * para k = Q (quadril), N (fratura maior não-quadril) e D (morte), onde m_jk é a razão de taxas do
 * fator j e E_jk(a) é a média populacional de m_jk na idade a (normalizador). Assim, a média
 * populacional da taxa individual é igual à taxa observada no Brasil (Teorema 1).
 * Um fator não informado é marginalizado: sem DMO, m/E = 1; com DMO, toma-se a média de m sobre a
 * distribuição do fator condicionada ao T-score observado (Teorema 2).
 * Prevalências e distribuição do T-score são as da idade na avaliação e ficam fixas no horizonte.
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

  var IDADE_MIN = 40, IDADE_MAX = 95, TETO_MORTE = 3, TETO_PROB = 0.95;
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
      logDP: function (a) { return fonte && fonte !== 'consenso' ? P.incertezaFonteUnica : dp[idx(a, dp.length)]; },
      razaoMOF: function (a) { return r[idx(a, r.length)]; },
      morte: function (a) { return m[idx(a, m.length)]; }
    };
  }

  /* ---------- fatores de risco ----------
   * Cada fator devolve, para um nível v na idade a: {Q, N, D, dT}
   * (razões de taxa e deslocamento médio do T-score associado ao nível). */
  function criarFatores(sexo, comDMO, z) {
    function pert(nome, valor, ep) { return !z ? valor : valor * Math.exp(ep * z(nome)); }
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
        return { Q: pert('arQ', logInterp(r.idades, r.Q, a), r.epQ), N: pert('arN', logInterp(r.idades, r.N, a), r.epN), D: r.D[sexo], dT: 0 };
      }
    };
    F.imc = {
      pop: function (a) { var p = faixa(P.imc.prevalencia.faixas, P.imc.prevalencia[sexo], a); return P.imc.pontos.map(function (x, i) { return [x, p[i]]; }); },
      nivel: function (v) {
        var t = (comDMO ? P.imc.comDMO : P.imc.semDMO)[sexo], xs = P.imc.pontos;
        var x = Math.max(15, Math.min(38, v));
        function curva(ys) { // log-linear entre os pontos; abaixo de 17 segue a inclinação 17->22 (até 15)
          var val = x < xs[0] ? Math.exp(Math.log(ys[0]) + (Math.log(ys[0]) - Math.log(ys[1])) * (xs[0] - x) / (xs[1] - xs[0])) : logInterp(xs, ys, x);
          return z ? Math.exp(Math.log(val) * (1 + P.imc.epRelativo * z('imc'))) : val; // incerteza proporcional ao efeito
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
        return { Q: pert('quedasQ', Math.max(1, t.Q[n] * logInterp(q.idades, q.porIdade[sexo].Q, a)), q.ep[sexo]),
                 N: pert('quedasN', Math.max(1, t.N[n] * logInterp(q.idades, q.porIdade[sexo].N, a)), q.ep[sexo]), D: q.D[n], dT: 0 };
      }
    };
    F.diabetes = {
      pop: function (a) { var p = faixa(P.diabetes.prevalencia.faixas, P.diabetes.prevalencia[sexo], a); return [['nao', 1 - p], ['sim', p]]; },
      nivel: function (v, a) {
        if (!v || v === 'nao') return null; var d = P.diabetes, k = d.comDMO.Q[v] !== undefined ? v : 'sim';
        var eQ = comDMO ? 1 : d.expoenteSemDMO.Q, eN = comDMO ? 1 : d.expoenteSemDMO.N;
        return { Q: Math.pow(pert('diabetesQ', d.comDMO.Q[k], d.epQ), eQ), N: Math.pow(pert('diabetesN', d.comDMO.N[k], d.epN), eN), D: Math.pow(logInterp(d.D.idades, d.D.v, a), k === 'menos5' ? d.D.expoenteMenos5 : 1), dT: d.deltaT[sexo] };
      }
    };
    return { F: F, pert: pert };
  }

  var NOMES = ['fraturaPrevia', 'parental', 'tabagismo', 'glicocorticoide', 'alcool', 'artriteReumatoide', 'imc', 'quedas', 'diabetes'];

  var NEUTRO = { Q: 1, N: 1, D: 1, dT: 0 };

  /** Distribuição do T-score do colo na população de sexo e idade dados:
   *  T | x ~ Normal(media + delta(x) - dBarra, dpCond²), com dpCond² = dpT² - Var[delta(X)] (variância total). */
  function distribuicaoT(sexo, idade) {
    var F = criarFatores(sexo, true, null).F, dBarra = 0, varD = 0;
    NOMES.forEach(function (n) {
      var m1 = 0, m2 = 0;
      F[n].pop(idade).forEach(function (e) { var d = (F[n].nivel(e[0], idade) || NEUTRO).dT; m1 += e[1] * d; m2 += e[1] * d * d; });
      dBarra += m1; varD += m2 - m1 * m1;
    });
    var mm = P.dmo.mediaT[sexo], dp = P.dmo.dpT[sexo];
    return { media: mm.ancora + mm.inclinacao * (Math.min(Math.max(idade, 45), 90) - mm.idade), dBarra: dBarra, dpCond: Math.sqrt(dp * dp - varD) };
  }

  function valorDoPaciente(nome, pac) {
    switch (nome) {
      case 'fraturaPrevia': return pac.fraturaPrevia === undefined || pac.fraturaPrevia === null ? undefined : (pac.fraturaPrevia && !(pac.fraturaPrevia.numero === 0 && !pac.fraturaPrevia.recente) ? 1 : 0);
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
    var s = opcoes.encolhimento === undefined ? 1 : opcoes.encolhimento, iM = P.incertezaMorte;
    if (!(s > 0 && s <= 1)) throw new Error('encolhimento deve estar entre 0 (exclusive) e 1');
    // nível do fator com os efeitos de fratura elevados a s (1 = publicados) e, na simulação, a mortalidade perturbada
    function nivel(n, v, a) {
      var e = F[n].nivel(v, a); if (!e) return NEUTRO;
      if (s === 1 && !z) return e;
      var D = !z ? e.D : n === 'imc' ? Math.pow(e.D, 1 + iM.imc * z('morte_imc')) : e.D * Math.exp((iM[n] || iM.padrao) * z('morte_' + n));
      return { Q: Math.pow(e.Q, s), N: Math.pow(e.N, s), D: D, dT: e.dT };
    }
    var valores = {};
    NOMES.forEach(function (n) { valores[n] = valorDoPaciente(n, pac); });
    var T = temT ? Math.max(-5, Math.min(3, pac.tScoreColo)) : null;
    var zInc = z ? z('incidencia') : 0, zRaz = z ? z('razaoMOF') : 0;

    // níveis e prevalências na idade da avaliação (fixos no horizonte: o perfil é o da linha de base)
    var pops = {}; NOMES.forEach(function (n) { pops[n] = F[n].pop(pac.idade); });
    var dt = null, y = 0, combos = null, ausentes = [];
    if (temT) {
      dt = distribuicaoT(sexo, pac.idade);
      y = T - (dt.media + (z ? P.dmo.epMediaT * z('mediaT') : 0)) + dt.dBarra; // y = delta(x) + erro
      var dObs = 0;
      NOMES.forEach(function (n) {
        if (valores[n] !== undefined) dObs += (F[n].nivel(valores[n], pac.idade) || NEUTRO).dT;
        else if (pops[n].some(function (e) { return (F[n].nivel(e[0], pac.idade) || NEUTRO).dT !== 0; })) ausentes.push(n);
      });
      // distribuição conjunta dos fatores ausentes que deslocam a DMO, condicionada ao T-score (Bayes)
      combos = [{ v: [], p: 1, d: 0 }];
      ausentes.forEach(function (n) {
        var novo = [];
        combos.forEach(function (c) { pops[n].forEach(function (e) { novo.push({ v: c.v.concat([e[0]]), p: c.p * e[1], d: c.d + (F[n].nivel(e[0], pac.idade) || NEUTRO).dT }); }); });
        combos = novo;
      });
      var soma = 0;
      combos.forEach(function (c) { var r = (y - dObs - c.d) / dt.dpCond; c.p *= Math.exp(-r * r / 2); soma += c.p; });
      combos.forEach(function (c) { c.p /= soma; });
    }

    function razoes(a) {
      var g = null, R = { Q: 1, N: 1, D: 1 };
      if (temT) {
        var d = P.dmo;
        g = { Q: s * Math.log(ctx.pert('dmoQ', logInterp(d.idades, d.Q[sexo], a), d.epQ)), N: s * Math.log(ctx.pert('dmoN', d.N[sexo], d.epN)), D: Math.log(ctx.pert('morte_dmo', d.D, iM.dmo)) };
      }
      for (var j = 0; j < NOMES.length; j++) {
        var nome = NOMES[j], pop = pops[nome], v = valores[nome], E = { Q: 0, N: 0, D: 0 };
        // ausente que não se associa à DMO (ou sem T-score): a média de m sobre a população é E, e m/E = 1
        if (v === undefined && ausentes.indexOf(nome) < 0) continue;
        for (var i = 0; i < pop.length; i++) {
          var nv = nivel(nome, pop[i][0], a), p = pop[i][1];
          if (temT) { E.Q += p * nv.Q * Math.exp(-g.Q * nv.dT); E.N += p * nv.N * Math.exp(-g.N * nv.dT); E.D += p * nv.D * Math.exp(-g.D * nv.dT); }
          else { E.Q += p * nv.Q; E.N += p * nv.N; E.D += p * nv.D; }
        }
        var m = v === undefined ? NEUTRO : nivel(nome, v, a); // m dos ausentes entra na soma condicional abaixo
        R.Q *= m.Q / E.Q; R.N *= m.N / E.N; R.D *= m.D / E.D;
      }
      if (temT) {
        // A posição da pessoa em relação aos pares é mantida ao longo do horizonte: supõe-se que a DMO
        // individual acompanhe a perda média da população com a idade.
        if (ausentes.length) {
          var niveis = ausentes.map(function (n) { var t = {}; pops[n].forEach(function (e) { t[e[0]] = nivel(n, e[0], a); }); return t; }), M = { Q: 0, N: 0, D: 0 };
          combos.forEach(function (c) {
            var q = c.p, n = c.p, dd = c.p;
            for (var u = 0; u < c.v.length; u++) { var w = niveis[u][c.v[u]]; q *= w.Q; n *= w.N; dd *= w.D; }
            M.Q += q; M.N += n; M.D += dd;
          });
          R.Q *= M.Q; R.N *= M.N; R.D *= M.D;
        }
        var s2 = dt.dpCond * dt.dpCond;
        ['Q', 'N', 'D'].forEach(function (k) { R[k] *= Math.exp(-g[k] * y - g[k] * g[k] * s2 / 2); });
      }
      // discordância coluna-colo (razão de taxas; não entra no normalizador)
      if (temT && typeof pac.tScoreColuna === 'number' && isFinite(pac.tScoreColuna)) {
        var dif = Math.max(-3, Math.min(3, T - pac.tScoreColuna));
        R.N *= Math.pow(ctx.pert('coluna', P.colunaLombar.N, P.colunaLombar.ep), dif * s);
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

  /**
   * Refinamentos publicados como razões de PROBABILIDADE em 10 anos, na idade da avaliação, em relação ao caso
   * médio da categoria (dose de glicocorticoide: K11; número: K22; recência e sítio: K20). Multiplicam a
   * probabilidade final, como definidos nas fontes. Duas decisões deste modelo:
   *  - recência tem piso 1,0: em idosos as razões publicadas ficam abaixo de 1 pela morte precoce após a fratura,
   *    e exibir "fratura recente reduz o risco" induziria a erro;
   *  - número e recência não foram estimados em conjunto: usa-se o maior dos dois, não o produto.
   */
  function refinamentos(pac, z) {
    var pert = criarFatores(pac.sexo, false, z).pert, r = { quadril: 1, maior: 1 }, fp = pac.fraturaPrevia, a = pac.idade;
    if (fp && typeof fp === 'object') {
      var tab = fp.recente && fp.sitio && P.fraturaPrevia.recente[pac.sexo][fp.sitio];
      var mn = fp.numero >= 1 ? pert('numeroFraturas', P.fraturaPrevia.numero[Math.min(4, Math.floor(fp.numero)) - 1], P.fraturaPrevia.epNumero) : null;
      if (tab) {
        var id = P.fraturaPrevia.recente.idades, ep = P.fraturaPrevia.recente.ep;
        r.maior = Math.max(mn || 0, pert('recente', Math.max(1, logInterp(id, tab.map(function (t) { return t[0]; }), a)), ep));
        r.quadril = Math.max(mn || 0, pert('recente', Math.max(1, logInterp(id, tab.map(function (t) { return t[1]; }), a)), ep));
      } else if (mn !== null) { r.quadril = r.maior = mn; }
    }
    var dose = pac.glicocorticoide, gd = P.glicocorticoide.dose;
    if (dose === 'baixa' || dose === 'alta') { r.quadril *= logInterp(gd.idades, gd[dose].Q, a); r.maior *= logInterp(gd.idades, gd[dose].N, a); }
    return r;
  }

  function probabilidades(pac, opcoes, z) {
    var t = taxas(pac, opcoes, z), h = (opcoes && opcoes.horizonte) || 10, passo = (opcoes && opcoes.passo) || 0.25;
    var q = motor.probabilidade(function (a) { return t.em(a).Q; }, function (a) { return t.em(a).D; }, pac.idade, h, passo);
    var m = motor.probabilidade(function (a) { var e = t.em(a); return e.Q + e.N; }, function (a) { return t.em(a).D; }, pac.idade, h, passo);
    var ref = refinamentos(pac, z), s = opcoes && opcoes.encolhimento;
    if (s !== undefined && s !== null) ref = { quadril: Math.pow(ref.quadril, s), maior: Math.pow(ref.maior, s) };
    var pq = Math.min(TETO_PROB, q.pFratura * ref.quadril);
    return { quadril: pq, maior: Math.max(pq, Math.min(TETO_PROB, m.pFratura * ref.maior)), refinamentos: ref, morte: 1 - motor.probabilidade(function () { return 0; }, function (a) { return t.em(a).D; }, pac.idade, h, passo).pLivre, razoesNaIdade: t.em(pac.idade + passo / 2).R, comDMO: t.comDMO };
  }

  function validar(pac) {
    var erros = [];
    [['idade', 'idade'], ['imc', 'IMC'], ['tScoreColo', 'T-score do colo femoral'], ['tScoreColuna', 'T-score da coluna lombar'], ['quedas', 'número de quedas']].forEach(function (c) {
      var v = pac[c[0]]; if (v !== undefined && v !== null && !(typeof v === 'number' && isFinite(v))) erros.push(c[1] + ' deve ser um número');
    });
    if (erros.length) return erros;
    if (pac.sexo !== 'M' && pac.sexo !== 'H') erros.push('sexo deve ser "M" (mulher) ou "H" (homem)');
    if (!(pac.idade >= IDADE_MIN && pac.idade <= IDADE_MAX)) erros.push('idade deve estar entre ' + IDADE_MIN + ' e ' + IDADE_MAX + ' anos');
    if (pac.imc !== undefined && pac.imc !== null && !(pac.imc >= 10 && pac.imc <= 70)) erros.push('IMC fora do intervalo plausível (10 a 70 kg/m²)');
    if (pac.tScoreColo !== undefined && pac.tScoreColo !== null && !(pac.tScoreColo >= -6 && pac.tScoreColo <= 4)) erros.push('T-score do colo femoral fora do intervalo plausível (-6 a +4)');
    var dado = function (v) { return v !== undefined && v !== null; };
    if (dado(pac.tScoreColuna) && !(pac.tScoreColuna >= -7 && pac.tScoreColuna <= 5)) erros.push('T-score da coluna lombar fora do intervalo plausível (-7 a +5)');
    if (dado(pac.quedas) && !(pac.quedas >= 0 && Math.floor(pac.quedas) === pac.quedas)) erros.push('número de quedas deve ser inteiro (0, 1, 2, 3 ou mais)');
    if (dado(pac.diabetes) && ['nao', 'sim', 'menos5', 'de5a10', 'mais10', true, false].indexOf(pac.diabetes) < 0) erros.push('valor de diabetes não reconhecido');
    if (dado(pac.glicocorticoide) && ['nao', 'baixa', 'media', 'alta', true, false].indexOf(pac.glicocorticoide) < 0) erros.push('valor de glicocorticoide não reconhecido');
    var fp = pac.fraturaPrevia;
    if (fp && typeof fp === 'object') {
      if (dado(fp.numero) && !(isFinite(fp.numero) && fp.numero >= 0 && Math.floor(fp.numero) === fp.numero)) erros.push('número de fraturas prévias deve ser inteiro');
      if (fp.recente && !(fp.numero !== 0 && P.fraturaPrevia.recente.M[fp.sitio])) erros.push('fratura recente exige sítio reconhecido e número de fraturas diferente de zero');
    }
    return erros;
  }

  /** Versão conservadora: mesmos dados e taxas de base, efeitos de fratura 20% menores em escala log. */
  function conservador(pac, opcoes) { return probabilidades(pac, Object.assign({}, opcoes, { encolhimento: P.encolhimentoConservador }), null); }

  /** Fatores informados que não reduzem as taxas de fratura, mas com os quais a probabilidade em 10 anos cai, por
   *  aumento da mortalidade. Vale para qualquer fator: compara com a ausência dele (IMC: com 22 kg/m²; quedas: também
   *  com cada número menor de quedas). */
  var TEXTOS = { fraturaPrevia: 'a fratura prévia', parental: 'a história parental', tabagismo: 'o tabagismo', glicocorticoide: 'o glicocorticoide', alcool: 'o álcool',
                 artriteReumatoide: 'a artrite reumatoide', imc: 'o IMC informado', quedas: 'as quedas', diabetes: 'o diabetes' };
  function efeitoCompetitivo(pac, opcoes) {
    var com = null;
    return NOMES.filter(function (n) {
      var v = valorDoPaciente(n, pac);
      if (v === undefined || v === 0 || v === 'nao') return false;
      com = com || probabilidades(pac, opcoes, null);
      var refs = n === 'imc' ? [22] : n === 'diabetes' || n === 'glicocorticoide' ? ['nao'] : n === 'quedas' ? [0, 1, 2].slice(0, v) : [false];
      return refs.some(function (r) {
        var q = Object.assign({}, pac); q[n] = r;
        var sem = probabilidades(q, opcoes, null), a = com.razoesNaIdade, b = sem.razoesNaIdade, e = 1e-9;
        return a.Q >= b.Q * (1 - e) && a.N >= b.N * (1 - e) && (com.maior < sem.maior * (1 - e) || com.quadril < sem.quadril * (1 - e));
      });
    }).map(function (n) { return { fator: n, texto: TEXTOS[n] }; });
  }

  /** Situações válidas em que o usuário precisa saber como o cálculo foi feito. */
  /** Fatores que elevam o risco de fratura presentes no perfil (contagem usada só no aviso de efeitos somados). */
  function contarFatores(pac) {
    return [pac.fraturaPrevia, pac.parental, pac.tabagismo, pac.alcool, pac.artriteReumatoide, pac.glicocorticoide && pac.glicocorticoide !== 'nao',
            pac.diabetes && pac.diabetes !== 'nao', pac.quedas > 0, pac.imc < 20, pac.tScoreColo <= -2.5].filter(Boolean).length;
  }

  function avisos(pac, opcoes) {
    var L = [], fp = pac.fraturaPrevia, fonte = (opcoes && opcoes.fonte) || 'consenso';
    var caem = efeitoCompetitivo(pac, opcoes);
    if (caem.length) L.push('Neste perfil, a probabilidade em 10 anos aparece menor com ' + caem.map(function (c) { return c.texto; }).join(' e ') + ' porque a mortalidade também aumenta, embora a taxa de fratura não diminua. Isso não significa proteção.');
    var nf = contarFatores(pac);
    if (nf >= 3 && !(opcoes && opcoes.encolhimento)) {
      var c = conservador(pac, opcoes), a1 = probabilidades(pac, opcoes, null), pc = function (x) { return (100 * x).toFixed(1).replace('.', ',') + '%'; };
      if (c.maior < a1.maior) L.push(nf + ' fatores de risco somados: o modelo multiplica os efeitos e pode exagerar o risco. Se os efeitos no Brasil forem 20% menores que os publicados, a fratura maior seria ' + pc(c.maior) + ' em vez de ' + pc(a1.maior) + ', e a de quadril ' + pc(c.quadril) + ' em vez de ' + pc(a1.quadril) + '.');
    }
    if (typeof pac.tScoreColuna === 'number' && typeof pac.tScoreColo !== 'number') L.push('O T-score da coluna lombar foi ignorado: ele só ajusta o cálculo quando o do colo femoral também é informado.');
    if (fp && fp.recente && pac.idade >= 75) L.push('Fratura recente em idade avançada: o risco de nova fratura nos próximos 2 anos é alto. A probabilidade em 10 anos pode subir pouco ou nada, porque a mortalidade após a fratura também aumenta; não a interprete como risco imediato baixo.');
    if (pac.sexo === 'H' && pac.idade < (fonte === 'bravos' ? 50 : 55)) L.push('Homem com menos de ' + (fonte === 'bravos' ? 50 : 55) + ' anos: a incidência hospitalar do SIH/SUS, que dá forma à curva nessas idades, inclui trauma de alta energia, e o risco pode estar superestimado.');
    return L;
  }

  /**
   * Cálculo completo.
   * @param {object} pac  { sexo:'M'|'H', idade, imc, fraturaPrevia: false | true | {numero, sitio, recente},
   *                        parental, tabagismo, glicocorticoide: 'nao'|'baixa'|'media'|'alta', alcool,
   *                        artriteReumatoide, diabetes: 'nao'|'sim'|'menos5'|'de5a10'|'mais10',
   *                        quedas: 0..3, tScoreColo, tScoreColuna }   (campo ausente = não informado)
   * @param {object} [opcoes] { fonte:'consenso'|'sih'|'bravos', horizonte, simulacoes, semente, base, encolhimento (0 a 1; padrão 1) }
   */
  function calcular(pac, opcoes) {
    opcoes = opcoes || {};
    var erros = validar(pac);
    if (erros.length) throw new Error(erros.join('; '));
    var central = probabilidades(pac, opcoes, null);
    var media = probabilidades({ sexo: pac.sexo, idade: pac.idade }, opcoes, null);
    var res = {
      quadril: central.quadril, maior: central.maior, morte: central.morte, comDMO: central.comDMO,
      mediaPopulacional: { quadril: media.quadril, maior: media.maior },
      razoesNaIdade: central.razoesNaIdade, refinamentos: central.refinamentos, avisos: avisos(pac, opcoes)
    };
    var n = opcoes.simulacoes === undefined ? 300 : opcoes.simulacoes;
    if (n > 0) {
      var rng = motor.criarRng(opcoes.semente || 20261219), aq = [], am = [];
      for (var i = 0; i < n; i++) {
        var zs = {}, z = function (nome) { if (!(nome in zs)) zs[nome] = rng.normal(); return zs[nome]; };
        var p = probabilidades(pac, { fonte: opcoes.fonte, base: opcoes.base, horizonte: opcoes.horizonte, encolhimento: opcoes.encolhimento, passo: 0.5 }, z);
        aq.push(p.quadril); am.push(p.maior);
      }
      res.intervalo = { quadril: [motor.quantil(aq, 0.025), motor.quantil(aq, 0.975)], maior: [motor.quantil(am, 0.025), motor.quantil(am, 0.975)] };
    }
    return res;
  }

  /** Limiares pelo método do NOGG, recalculados com este modelo (mulher da mesma idade, IMC 25, sem DMO).
   *  Quedas e diabetes ficam não informados (média populacional), como no FRAX, que não os pergunta. */
  function limiares(idade, opcoes) {
    var o = { fonte: opcoes && opcoes.fonte, base: opcoes && opcoes.base };
    var semFatores = { sexo: 'M', idade: idade, imc: 25, fraturaPrevia: false, parental: false, tabagismo: false, glicocorticoide: 'nao', alcool: false, artriteReumatoide: false };
    var comFratura = Object.assign({}, semFatores, { fraturaPrevia: true });
    var a = probabilidades(semFatores, o, null), b = probabilidades(comFratura, o, null);
    return { avaliacaoInferior: a.maior, intervencao: b.maior, avaliacaoSuperior: 1.2 * b.maior, intervencaoQuadril: b.quadril };
  }

  var api = { calcular: calcular, probabilidades: probabilidades, taxas: taxas, limiares: limiares, validar: validar, avisos: avisos, efeitoCompetitivo: efeitoCompetitivo, conservador: conservador, contarFatores: contarFatores, distribuicaoT: distribuicaoT, basePadrao: basePadrao,
              criarFatores: criarFatores, NOMES: NOMES, IDADE_MIN: IDADE_MIN, IDADE_MAX: IDADE_MAX, versao: '0.3.0' };
  root.FBR = root.FBR || {};
  root.FBR.modelo = api;
  if (node) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
