'use strict';
/* Gera uma coorte FICTÍCIA no formato esperado, só para testar o programa de validação. NÃO são dados reais.
 * Uso: node validacao/gerar_exemplo_sintetico.js [N, padrão 854] [multiplicador da taxa verdadeira, padrão 1] */
const fs = require('fs'), path = require('path'), motor = require('../src/motor.js'), modelo = require('../src/modelo.js'), populacao = require('../src/populacao.js');
const N = Number(process.argv[2]) || 854, mult = Number(process.argv[3]) || 1, rng = motor.criarRng(42), L = ['id,sexo,idade,imc,fratura_previa,parental,tabagismo,alcool,artrite_reumatoide,glicocorticoide,diabetes,quedas,tscore_colo,tempo_anos,evento'];
for (let i = 1; i <= N; i++) {
  const p = populacao.pessoa('M', 55 + 30 * Math.pow(rng.uniforme(), 1.8), rng, { comDMO: true }), t = modelo.taxas(p, {}, null);
  const cens = Math.max(0.3, 3.2 + 1.05 * rng.normal()); let tempo = cens, ev = 0;
  for (let a = 0; a < cens; a += 0.05) { const e = t.em(p.idade + a), u = rng.uniforme(), hq = e.Q * mult * 0.05, hn = e.N * mult * 0.05, hd = e.D * 0.05; if (u < hq) { ev = 1; tempo = a + 0.025; break; } if (u < hq + hn) { ev = 2; tempo = a + 0.025; break; } if (u < hq + hn + hd) { ev = 3; tempo = a + 0.025; break; } }
  L.push([i, 'mulher', p.idade.toFixed(1), p.imc, +p.fraturaPrevia, +p.parental, +p.tabagismo, +p.alcool, +p.artriteReumatoide, p.glicocorticoide === 'nao' ? 0 : 1, p.diabetes === 'nao' ? 0 : 1, p.quedas, p.tScoreColo.toFixed(2), tempo.toFixed(3), ev].join(','));
}
const destino = path.join(__dirname, 'exemplo_sintetico.csv'); fs.writeFileSync(destino, L.join('\n'), 'utf8'); console.log('gerado: ' + destino + ' (dados fictícios)');
