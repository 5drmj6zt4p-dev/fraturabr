'use strict';
/*
 * Valores PUBLICADOS do FRAX Brasil, usados como referência de comparação. O algoritmo do FRAX é
 * proprietário e não pode ser executado aqui; estes números foram transcritos das fontes abaixo.
 * FRAX é marca registrada (Osteoporosis Research Ltd / Universidade de Sheffield).
 *
 * ORIGINAL (2015): tabelas em papel "Brazil" do site do FRAX (© University of Sheffield), que coincidem com
 *   Zerbini et al., Arch Osteoporos 2015;10:28, Tabela 2, e Clark et al., Osteoporos Int 2018;29:707.
 *   Probabilidade em 10 anos (%), sem DMO, IMC 25 salvo indicação.
 * ATUALIZADO (2023): Albergaria et al., Arch Osteoporos 2023;18:144 — Tabela 2 (publicada) e Fig. 3
 *   (valores lidos da figura, erro de leitura até cerca de 0,3 ponto percentual).
 */
const idades = [50, 55, 60, 65, 70, 75, 80, 85, 90];
module.exports = {
  original: {
    idades,
    // sem fatores de risco, IMC 25
    semFatores: { M: { maior: [2.3, 2.6, 3.0, 3.5, 4.8, 7.0, 9.7, 13, 16], quadril: [0.2, 0.2, 0.4, 0.8, 1.5, 2.9, 4.7, 6.3, 6.8] },
                  H: { maior: [1.8, 1.8, 1.9, 2.0, 2.5, 3.5, 4.6, 5.9, 7.2], quadril: [0.1, 0.1, 0.3, 0.5, 0.9, 1.6, 2.6, 3.5, 4.0] } },
    // sem fatores de risco, IMC 20 e IMC 30 (fratura maior)
    imc20: { M: [2.4, 2.8, 3.3, 4.1, 5.7, 8.5, 12, 14, 16], H: [1.8, 1.8, 2.0, 2.2, 2.8, 3.9, 5.2, 6.4, 7.3] },
    imc30: { M: [2.0, 2.3, 2.6, 3.0, 4.1, 5.9, 8.1, 11, 13], H: [1.6, 1.6, 1.7, 1.7, 2.1, 2.8, 3.7, 4.8, 5.8] },
    // um fator de risco isolado, fratura maior (Zerbini 2015, Tabela 2), idades 50, 60, 70, 80, 90
    umFator: { idades: [50, 60, 70, 80, 90],
      alcool:            { H: [2.1, 2.4, 3.2, 6.2, 9.6], M: [2.8, 3.7, 6.1, 13, 20] },
      artriteReumatoide: { H: [2.4, 2.7, 3.7, 7.1, 11], M: [3.1, 4.2, 6.9, 14, 23] },
      glicocorticoide:   { H: [2.8, 3.0, 3.9, 6.9, 9.8], M: [3.7, 5.0, 8.0, 15, 21] },
      tabagismo:         { H: [1.8, 2.0, 2.7, 5.1, 7.4], M: [2.4, 3.3, 5.4, 11, 16] },
      parental:          { H: [3.6, 3.7, 4.2, 11, 16], M: [4.6, 5.9, 8.0, 20, 29] },
      fraturaPrevia:     { H: [3.8, 4.0, 4.9, 7.5, 12], M: [4.9, 6.3, 9.2, 16, 25] } },
    // mulheres, sem fatores, por T-score do colo (tabela em papel; IMC fixado em 24): idades 50, 60, 70, 80
    porTScore: { idades: [50, 60, 70, 80], t: [-4, -3, -2.5, -2, -1, 0],
      maior:   [[12, 5.7, 4.3, 3.4, 2.4, 2.1], [13, 6.5, 5.0, 3.9, 2.7, 2.3], [16, 8.5, 6.3, 4.8, 3.3, 2.5], [21, 12, 9.1, 7.1, 4.9, 3.5]],
      quadril: [[8.4, 2.3, 1.2, 0.6, 0.2, 0.0], [7.9, 2.5, 1.4, 0.8, 0.3, 0.1], [11, 4.0, 2.4, 1.5, 0.6, 0.2], [13, 6.3, 4.3, 2.9, 1.4, 0.7]] }
  },
  atualizado: {
    // 65 anos, fratura prévia, IMC 25, sem DMO (Tabela 2)
    ancora65: { M: { maior: 5.9, quadril: 1.4 }, H: { maior: 3.4, quadril: 0.8 } },
    // mulher com fratura prévia, IMC 25, sem DMO (Fig. 3, leitura de figura)
    mulherFraturaPrevia: { idades: [70, 75, 80, 85, 90], maior: [7.3, 8.3, 9.2, 11.0, 12.3], quadril: [2.1, 3.5, 4.4, 4.9, 4.7] }
  },
  // taxas de fratura de quadril usadas no FRAX Brasil ORIGINAL (Zerbini 2015, Tabela 1), por 100 mil, faixas de 10 anos
  incidenciaOriginal: { centros: [45, 55, 65, 75, 85, 92.5], M: [13, 29, 80, 390, 1263, 2252], H: [21, 24, 66, 138, 618, 1144] }
};
