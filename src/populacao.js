/*
 * populacao.js — população sintética brasileira para verificação e benchmark.
 * Sorteia pessoas com as mesmas prevalências usadas nos normalizadores do modelo
 * (fatores independentes entre si, salvo quando `correlacao` > 0) e, opcionalmente,
 * um T-score do colo coerente com os fatores (T | x ~ Normal(mu + delta(x) - deltaMédio, dp)).
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var modelo = node ? require('./modelo.js') : root.FBR.modelo;
  var P = node ? require('./dados/parametros.js') : root.FBR.parametros;
  var demografia = node ? require('./dados/demografia.js') : root.FBR.demografia;
  var motor = node ? require('./motor.js') : root.FBR.motor;

  function sortear(pop, u) { var ac = 0; for (var i = 0; i < pop.length; i++) { ac += pop[i][1]; if (u < ac) return pop[i][0]; } return pop[pop.length - 1][0]; }

  /** Uma pessoa de sexo e idade dados. opcoes: { comDMO, correlacao (0..1), imcContinuo } */
  function pessoa(sexo, idade, rng, opcoes) {
    opcoes = opcoes || {};
    var F = modelo.criarFatores(sexo, true, null).F, pac = { sexo: sexo, idade: idade }, dT = 0, dBarra = 0;
    // fragilidade latente comum: com correlacao > 0, os fatores tendem a coexistir (cópula gaussiana)
    var comum = rng.normal(), rho = opcoes.correlacao || 0;
    modelo.NOMES.forEach(function (n) {
      var pop = F[n].pop(idade), u;
      if (rho > 0 && n !== 'imc') u = 1 - motor.fdaNormal(Math.sqrt(rho) * comum + Math.sqrt(1 - rho) * rng.normal());
      else u = rng.uniforme();
      var v = sortear(pop, u);
      pop.forEach(function (e) { var nv = F[n].nivel(e[0], idade); dBarra += e[1] * (nv ? nv.dT : 0); });
      var nvv = F[n].nivel(v, idade); dT += nvv ? nvv.dT : 0;
      if (n === 'glicocorticoide') pac[n] = v ? 'media' : 'nao';
      else if (n === 'imc') pac[n] = v;
      else if (n === 'diabetes') pac[n] = v;
      else if (n === 'quedas') pac[n] = v;
      else pac[n] = !!v;
    });
    if (opcoes.comDMO) {
      var mm = P.dmo.mediaT[sexo], mu = mm.ancora + mm.inclinacao * (Math.min(Math.max(idade, 45), 90) - mm.idade);
      pac.tScoreColo = mu + dT - dBarra + P.dmo.dpT[sexo] * rng.normal();
    }
    return pac;
  }

  /** Amostra com a estrutura etária do Brasil (IBGE, 2025) entre idadeMin e idadeMax. */
  function amostra(n, rng, opcoes) {
    opcoes = opcoes || {};
    var min = opcoes.idadeMin || 50, max = opcoes.idadeMax || 89, pesos = [], total = 0;
    ['M', 'H'].forEach(function (s) { for (var x = min; x <= max; x++) { var p = demografia.populacao[s][x - 40]; pesos.push([s, x, p]); total += p; } });
    var saida = [];
    for (var i = 0; i < n; i++) {
      var u = rng.uniforme() * total, ac = 0, j = 0;
      while (j < pesos.length - 1 && (ac += pesos[j][2]) < u) j++;
      saida.push(pessoa(pesos[j][0], pesos[j][1] + rng.uniforme(), rng, opcoes));
    }
    return saida;
  }

  var api = { pessoa: pessoa, amostra: amostra };
  root.FBR = root.FBR || {};
  root.FBR.populacao = api;
  if (node) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
