/*
 * parametros.js — tamanhos de efeito e prevalências usados pelo modelo.
 *
 * Cada número traz a fonte. Notação:
 *   Q = fratura de quadril; N = fratura maior não-quadril (coluna clínica, antebraço distal,
 *   úmero proximal); D = morte (risco competitivo).
 *   "semDMO"/"comDMO": razão de taxas sem e com ajuste pela densidade mineral óssea do colo femoral.
 *   ep = erro-padrão de ln(razão), obtido do IC95% publicado: ep = ln(sup/inf)/3,92.
 *   [CALC] = valor derivado aqui a partir de números publicados (a conta está no comentário).
 *   [APROX] = prevalência brasileira aproximada a partir das fontes citadas (afeta só o normalizador).
 *
 * As meta-análises publicam razões para "fratura maior" (MOF, que inclui o quadril). A razão para o
 * componente não-quadril é obtida por  N = (MOF - w*Q)/(1 - w), com w = 0,25 (fração de quadril entre
 * as fraturas maiores nas coortes) [CALC]. Ver docs/METODOS.md, seção 4.2.
 *
 * Referências (lista completa em docs/REFERENCIAS.md):
 *  K23  Kanis et al. Osteoporos Int 2023;34:2027 (fratura prévia; 64 coortes)
 *  K26  Kanis et al. Osteoporos Int 2026;37:1067 (DMO; 53 coortes)
 *  V24  Vandenput et al. Osteoporos Int 2024;35:469 (quedas; 46 coortes)
 *  S26  Schini et al. Osteoporos Int 2026;37:839 (tabagismo; 58 coortes)
 *  M25  McCloskey et al. Osteoporos Int 2025;36:1725 (história parental; 42 coortes)
 *  K25  Kanis et al. Osteoporos Int 2025;36:653 (artrite reumatoide)
 *  H25  Harvey et al. J Bone Miner Res 2025;40:1144 (IMC; 63 coortes)
 *  OMS07 Kanis et al., relatório técnico da OMS 2007, Tabelas 5.23-5.26 (glicocorticoide, álcool)
 *  K04g Kanis et al. J Bone Miner Res 2004;19:893 (glicocorticoide por idade)
 *  K11  Kanis et al. Osteoporos Int 2011;22:809 (dose de glicocorticoide)
 *  K20  Kanis et al. Osteoporos Int 2020;31:1817 (recência e sítio da fratura)
 *  K22  Kanis et al. Osteoporos Int 2022;33:2507 (número de fraturas prévias)
 *  L18  Leslie et al. J Bone Miner Res 2018;33:1923 (diabetes tipo 2)
 *  L11  Leslie et al. Osteoporos Int 2011;22:839 (discordância coluna-colo)
 *  MC15 McCloskey et al. Calcif Tissue Int 2015;96:500 (mortalidade, Manitoba)
 *  K23q Kanis et al. Osteoporos Int 2023;34:479 (número de quedas e morte, Manitoba)
 */
(function (root) {
  'use strict';
  var w = 0.25;
  function nh(mof, q) { return (mof - w * q) / (1 - w); } // componente não-quadril [CALC]

  var P = {
    fracaoQuadrilNasCoortes: w,

    /* ---------- Fratura prévia por fragilidade na vida adulta (K23) ---------- */
    fraturaPrevia: {
      idades: [40, 50, 60, 70, 80, 90],
      Q: [3.57, 3.00, 2.53, 2.13, 1.79, 1.51], epQ: 0.09,   // K23, por idade, sem DMO (IC aos 70 a: 1,78-2,54)
      N: [2.32, 2.13, 1.97, 1.81, 1.67, 1.54], epN: 0.063,  // K23, MOF por idade ("MOF sem quadril" global = MOF global = 1,80)
      expoenteComDMO: { Q: 0.67, N: 0.83 },                 // K23: 33% (quadril) e 17% (demais) do efeito mediados pela DMO
      D: { M: 1.10, H: 1.11 },                              // K23
      deltaT: -0.22,                                        // K23: T-score médio 0,22 DP menor em quem tem fratura prévia
      prevalencia: { faixas: [50, 60, 70, 80], M: [0.035, 0.070, 0.110, 0.206, 0.237], H: [0.042, 0.059, 0.064, 0.141, 0.178] }, // K23 (coortes); Brasil: BRAZOS 15,1% M / 12,8% H ≥40 a; SPAH ≥65 a 17,5% M
      // K22 (Reykjavik): razão de probabilidade conforme o número de fraturas prévias (1, 2, 3, ≥4)
      numero: [0.95, 1.08, 1.21, 1.35], epNumero: 0.05,
      // K20 (Reykjavik): razão de probabilidade para fratura RECENTE (até 2 anos), por sítio, sexo e idade
      // [razão para fratura maior, razão para quadril]. Coorte única; em Manitoba o efeito observado foi menor.
      recente: {
        idades: [40, 50, 60, 70, 80, 90], ep: 0.15,
        H: { vertebral: [[4.18, 2.13], [1.92, 1.90], [1.57, 1.76], [1.48, 1.38], [1.24, 1.03], [0.89, 0.82]],
             quadril:   [[5.31, 11.83], [2.28, 7.36], [1.73, 4.66], [1.46, 2.46], [1.08, 1.24], [0.72, 0.74]],
             umero:     [[3.08, 2.38], [1.56, 2.27], [1.42, 2.23], [1.45, 1.84], [1.25, 1.35], [0.85, 0.98]],
             antebraco: [[2.61, 0.94], [1.33, 1.05], [1.23, 1.21], [1.33, 1.23], [1.22, 1.12], [0.80, 0.88]] },
        M: { vertebral: [[7.14, 2.08], [2.62, 1.88], [1.84, 1.75], [1.50, 1.40], [1.23, 1.10], [1.01, 0.98]],
             quadril:   [[6.77, 7.83], [2.38, 4.99], [1.60, 3.26], [1.23, 1.84], [0.95, 1.04], [0.74, 0.73]],
             umero:     [[4.79, 1.57], [1.96, 1.51], [1.54, 1.52], [1.39, 1.33], [1.26, 1.13], [1.08, 1.04]],
             antebraco: [[3.53, 0.73], [1.46, 0.82], [1.16, 0.95], [1.09, 0.99], [1.01, 0.98], [0.81, 0.94]] }
      }
    },

    /* ---------- Fratura de quadril em pai ou mãe (M25) ---------- */
    parental: {
      semDMO: { Q: 1.37, N: nh(1.19, 1.37) }, comDMO: { Q: 1.18, N: nh(1.11, 1.18) },
      epQ: 0.054, epN: 0.032, D: 0.90, deltaT: -0.12,
      prevalencia: { M: 0.09, H: 0.06 } // BRAZOS 8,2% (mulheres); SPAH 10,5% M / 5,8% H
    },

    /* ---------- Tabagismo atual (S26) ---------- */
    tabagismo: {
      semDMO: { M: { Q: 1.64, N: nh(1.23, 1.64) }, H: { Q: 1.78, N: nh(1.40, 1.78) } },
      comDMO: { M: { Q: 1.52, N: nh(1.17, 1.52) }, H: { Q: 1.65, N: nh(1.30, 1.65) } },
      epQ: 0.05, epN: 0.03, D: { M: 1.81, H: 1.69 },
      deltaT: { M: -0.08, H: -0.08 }, // [CALC] -ln(1,64/1,52)/ln(2,61) e -ln(1,78/1,65)/ln(2,73): diferença de T-score que concilia as razões de quadril com e sem DMO usadas acima
      prevalencia: { faixas: [60, 70, 80], M: [0.13, 0.11, 0.08, 0.05], H: [0.18, 0.16, 0.12, 0.08] } // [APROX] PNS 2019, ELSI-Brasil, Vigitel, SPAH
    },

    /* ---------- Glicocorticoide oral por 3 meses ou mais (OMS07, K04g, K11, MC15) ---------- */
    glicocorticoide: {
      idades: [50, 55, 60, 65, 70, 75, 80, 85],
      Q: [4.42, 4.15, 3.71, 2.98, 2.44, 2.22, 2.13, 2.48], epQ: 0.25,           // K04g, ajustado por DMO (DMO não medeia: 2,31 -> 2,25)
      N: [2.63, 2.32, 2.00, 1.81, 1.76, 1.70, 1.59, 1.71].map(function (v) { return v * 1.55 / 1.65; }), epN: 0.11, // K04g "osteoporótica" x (1,55/1,65) da OMS07 [CALC]
      dose: { idades: [40, 50, 60, 70, 80, 90], // K11: razões de probabilidade em relação à dose média (2,5-7,5 mg/dia de prednisona)
        baixa: { Q: [0.56, 0.57, 0.59, 0.63, 0.70, 0.75], N: [0.83, 0.83, 0.83, 0.82, 0.81, 0.82] },
        alta:  { Q: [1.27, 1.26, 1.23, 1.17, 1.10, 1.07], N: [1.19, 1.19, 1.17, 1.13, 1.08, 1.06] } },
      D: { idades: [50, 90], v: [5.34, 1.24], teto: 2.6 }, // MC15 (Manitoba): interação com a idade; teto = razão global 2,60 (decisão deste modelo)
      prevalencia: 0.015 // [APROX] SPAH 1,9%; estimativas internacionais 0,75-1,2%; BRAZOS 4% (definição frouxa)
    },

    /* ---------- Álcool, 3 ou mais doses por dia (OMS07) ---------- */
    alcool: {
      semDMO: { Q: 1.68, N: 1.24 }, comDMO: { Q: 1.70, N: 1.19 }, epQ: 0.175, epN: 0.106,
      D: 1.0, // sem razão de mortalidade verificada para esta definição: não ajusta a morte (limitação declarada)
      prevalencia: { M: 0.01, H: 0.06 } // [APROX] SPAH 0,5% M / 5,4% H; ELSI-Brasil 5,1% (definição mais ampla)
    },

    /* ---------- Artrite reumatoide (K25), ajustada pelo uso de glicocorticoide ---------- */
    artriteReumatoide: {
      idades: [40, 50, 60, 70, 80, 90],
      Q: [2.53, 1.99, 1.56, 1.23, 0.96, 0.76].map(function (v) { return Math.max(1, v * 1.74 / 1.93); }), epQ: 0.12, // piso em 1,0 no valor central (decisão deste modelo)
      // N: razão de MOF por idade, sem decompor o quadril: K25 não publica a parcela não-quadril por idade e, antes dos 65 anos, quadril é <20% das MOF
      N: [1.42, 1.37, 1.33, 1.28, 1.24, 1.20].map(function (v) { return v * 1.39 / 1.49; }), epN: 0.06,
      D: { M: 1.31, H: 1.13 },
      prevalencia: { M: 0.007, H: 0.0025 } // [APROX] Senna 2004 (Montes Claros): 0,46% no total
    },

    /* ---------- Índice de massa corporal (H25), categorias <18,5; 18,5-24,9; 25-29,9; 30-34,9; ≥35 ---------- */
    imc: {
      pontos: [17, 22, 27.5, 32.5, 38], // valor representativo de cada categoria, para interpolar
      semDMO: { M: { Q: [2.11, 1, 0.74, 0.63, 0.59], N: [nh(1.46, 2.11), 1, nh(0.90, 0.74), nh(0.82, 0.63), nh(0.77, 0.59)] },
                H: { Q: [2.58, 1, 0.71, 0.61, 0.81], N: [nh(2.08, 2.58), 1, nh(0.83, 0.71), nh(0.78, 0.61), nh(0.89, 0.81)] } },
      comDMO: { M: { Q: [1.69, 1, 0.99, 0.97, 1.24], N: [Math.max(1, nh(1.16, 1.69)), 1, // nh daria 0,98: artefato de w fixo; baixo peso não é tratado como protetor
                           nh(1.07, 0.99), nh(1.12, 0.97), nh(1.21, 1.24)] },
                H: { Q: [1.46, 1, 1.06, 1.10, 1.70], N: [nh(1.25, 1.46), 1, nh(1.06, 1.06), nh(1.14, 1.10), nh(1.54, 1.70)] } },
      epRelativo: 0.15, // incerteza proporcional: ln(razão) x (1 + 0,15 z), comum a todas as categorias (IC95% de ±30% do efeito; aproxima os IC de H25)
      D: { M: [1.60, 1, 0.92, 1.08, 1.31], H: [1.71, 1, 0.96, 1.07, 1.27] },
      deltaT: { M: [-0.5, 0, 0.2, 0.6, 1.0], H: [-0.8, 0, 0.5, 0.8, 1.1] }, // H25: T-score médio do colo por categoria, relativo ao peso normal
      // PNS 2019 (medidas aferidas): 40-59 a e ≥60 a; partição da obesidade em I e II+ pelo BRAZOS [APROX]
      prevalencia: { faixas: [60], M: [[0.007, 0.262, 0.351, 0.285, 0.095], [0.029, 0.318, 0.378, 0.206, 0.069]],
                                   H: [[0.009, 0.320, 0.369, 0.257, 0.045], [0.022, 0.345, 0.421, 0.180, 0.032]] }
    },

    /* ---------- Densidade mineral óssea do colo femoral, por desvio-padrão (K26) ---------- */
    dmo: {
      idades: [50, 65, 80],
      Q: { M: [3.23, 2.61, 2.11], H: [3.49, 2.73, 2.14] }, epQ: 0.05,
      // não-quadril: (1,58 - 0,25*2,03)/0,75 e (1,74 - 0,25*2,31)/0,75 [CALC]; coerente com OMS07 (1,39 aos 70 a)
      N: { M: nh(1.58, 2.03), H: nh(1.74, 2.31) }, epN: 0.04,
      D: 1.10,
      // T-score médio do colo (referência NHANES III, mulheres brancas de 20-29 a: 0,858 ± 0,120 g/cm²) na população brasileira:
      // âncora no SPAH (São Paulo, ≥65 a, Hologic): mulheres 0,656 ± 0,123 aos 72,9 a; homens 0,749 ± 0,131 aos 72,3 a (Domiciano 2014).
      // Inclinação por idade: mulheres 0,62%/ano após a menopausa (Szejnfeld 1995); homens, Zerbini 2000 convertido para Hologic [CALC].
      mediaT: { M: { ancora: -1.68, idade: 73, inclinacao: -0.039 }, H: { ancora: -0.91, idade: 72, inclinacao: -0.029 } },
      dpT: { M: 1.03, H: 1.09 }, // DP MARGINAL na população; o modelo usa o DP condicional aos fatores (modelo.js, distribuicaoT)
      epMediaT: 0.15,            // julgamento deste modelo: incerteza (em DP) de extrapolar o SPAH para o Brasil
    },

    /* ---------- Quedas nos últimos 12 meses (V24; morte: K23q) ---------- */
    quedas: {
      // razão conforme o número de quedas (1, 2, ≥3) contra nenhuma
      M: { Q: [1.28, 1.57, 1.73], N: [nh(1.27, 1.28), nh(1.48, 1.57), nh(1.68, 1.73)] },
      H: { Q: [1.58, 2.43, 4.00], N: [nh(1.48, 1.58), nh(2.13, 2.43), Math.max(nh(2.13, 2.43), nh(2.45, 4.00))] }, // nh(2,45; 4,00) = 1,93 < 2,03: artefato de w fixo; impõe-se monotonicidade
      ep: { M: 0.06, H: 0.15 },
      // modificação pela idade: razão "≥1 queda" por idade dividida pela razão global do mesmo sexo e desfecho
      idades: [40, 50, 60, 70, 80, 90],
      porIdade: { M: { Q: [2.63, 2.21, 1.85, 1.55, 1.30, 1.09].map(function (v) { return v / 1.36; }), N: [1.73, 1.61, 1.50, 1.40, 1.30, 1.21].map(function (v) { return v / 1.37; }) },
                  H: { Q: [2.21, 2.03, 1.87, 1.72, 1.58, 1.46].map(function (v) { return v / 1.59; }), N: [2.05, 1.90, 1.75, 1.62, 1.50, 1.38].map(function (v) { return v / 1.50; }) } },
      D: [1.05, 1.54, 1.66],               // Kanis 2023, Tabela 2 (sem DMO); a fonte não dá valores por idade: usado constante
      // ELSI-Brasil: ≥60 a 30,2% M / 18,4% H; ≥50 a: 10,4% uma queda e 10,8% recorrentes [APROX por faixa]
      prevalencia: { faixas: [60, 75], M: [0.22, 0.28, 0.36], H: [0.14, 0.17, 0.24], reparticao: [0.5, 0.25, 0.25] }
    },

    /* ---------- Diabetes tipo 2 (L18; sem DMO: Vilaca 2020) ---------- */
    diabetes: {
      comDMO: { Q: { sim: 1.76, menos5: 1.41, de5a10: 1.53, mais10: 2.12 },
                N: { sim: nh(1.32, 1.76), menos5: 1.0, de5a10: nh(1.24, 1.53), mais10: nh(1.54, 2.12) } },
      expoenteSemDMO: { Q: 0.50, N: 0.63 }, // [CALC] ln(1,33)/ln(1,76) e ln(1,19)/ln(1,32): sem a DMO o efeito aparente é menor
      epQ: 0.091, epN: 0.05,
      // Morte: 1,80 (Emerging Risk Factors Collaboration 2011) situado aos 68 anos, idade típica das mortes naquele
      // consórcio, com queda de 3,2% por ano de idade [CALC]: inclinação de Alegre-Díaz 2016 (Cidade do México: 5,4 aos
      // 35-59, 3,1 aos 60-74 e 1,9 aos 75-84 anos). Piso 1,0 nos mais velhos (Suécia, ≥75 anos com bom controle: 0,95) e
      // teto 2,6, como no glicocorticoide. Diagnóstico há menos de 5 anos: metade do efeito em escala log [CALC], de
      // Barnett 2006 (diagnóstico aos 60-70 anos: 1,38-1,40; aos 70 ou mais: 1,13-1,19).
      D: { idades: [56.5, 68, 86.4], v: [2.60, 1.80, 1.00], expoenteMenos5: 0.5 },
      deltaT: { M: 0.2, H: 0.2 },           // Manitoba (Leslie 2018): T-score médio 0,2 DP maior no diabético (-1,2 contra -1,4). Não confundir com os 0,59/0,38 de Schwartz 2011, que são equivalência de RISCO
      prevalencia: { faixas: [55, 65], M: [0.084, 0.158, 0.227], H: [0.069, 0.136, 0.202] } // PNS 2019 (autorreferido)
    },

    /* ---------- Discordância entre T-score da coluna lombar e do colo (L11) ---------- */
    colunaLombar: { N: 1.12, ep: 0.027 }, // por unidade de T-score em que a coluna está abaixo do colo; só fraturas não-quadril

    incertezaFonteUnica: 0.10, // julgamento: erro (em log) da incidência quando se escolhe uma só fonte (amostragem do BRAVOS; cobertura do SIH)
    // Julgamento deste modelo: erro-padrão (log) das razões de mortalidade. Os IC publicados são mais estreitos, mas não
    // incluem a transposição para o Brasil; no diabetes, 0,30 abrange a distância entre 1,80 (ERFC) e 3,1 (México).
    incertezaMorte: { padrao: 0.15, diabetes: 0.30, imc: 0.25, dmo: 0.05 },
    // Versão conservadora, fixada antes de qualquer dado de coorte: razões de fratura elevadas a 0,8 (efeitos 20% menores
    // em escala log). Valor de julgamento, não estimado; ver docs/METODOS.md, seção 4.4.
    encolhimentoConservador: 0.8,
    incertezaRazaoMOF: 0.20 // em escala log, sobre (razão - 1): divergência entre Islândia e Malmö
  };

  root.FBR = root.FBR || {};
  root.FBR.parametros = P;
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);
