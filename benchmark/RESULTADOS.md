# Benchmark — FraturaBR

Gerado por `node benchmark/executar.js 60000`. Leia junto com `docs/METODOS.md` (seção 8), que explica o que cada parte prova e o que não prova.

## 1. Conferência dos comparadores reimplementados

- **Garvan** (equações do Apêndice S1 de Ahmed 2014): caso de teste do apêndice — mulher, 60 anos, T-score −2,5, 1 fratura, 1 queda; quadril em 10 anos esperado 0,109; obtido **0,10865**.
- **QFracture-2012** (porte do código aberto da ClinRisk, LGPL-3): sem caso de teste oficial publicado; coeficientes, transformações e centragens foram conferidos com os quatro arquivos C, mas o porte **não** foi conferido contra o executável original. A versão 2012 em código aberto não tem interações com a idade: nos quatro arquivos a seção "Sum from interaction terms" está vazia.

> Aviso exigido pela licença do QFracture-2012, válido para todos os escores QFracture deste relatório: "The initial version of this file, to be found at http://svn.clinrisk.co.uk/qfracture, faithfully implements QFracture-2012. We have released this code under the GNU Lesser General Public License to enable others to implement the algorithm faithfully. However, the nature of the GNU Lesser General Public License is such that we cannot prevent, for example, someone altering the coefficients. We stress, therefore, that it is the responsibility of the end user to check that the source that they receive produces the same results as the original code. Inaccurate implementations of risk scores can lead to wrong patients being given the wrong treatment."

- **FRAX**: algoritmo fechado. Entram aqui apenas valores publicados (tabelas em papel do modelo original e artigo do modelo atualizado em 2023).

## 2. Valores publicados do FRAX Brasil ao lado do FraturaBR

Mesmo paciente nas duas ferramentas; no FraturaBR, só as perguntas que o FRAX faz foram respondidas (quedas e diabetes ficam "não informado"). Probabilidade em 10 anos, % (fratura maior / quadril).

**2a. FRAX atualizado (2023): 65 anos, fratura prévia, IMC 25, sem DMO**

| Sexo | FRAX 2023 (publicado) | FraturaBR base BRAVOS | FraturaBR base consenso | FraturaBR base SIH/SUS 2022 |
|---|---|---|---|---|
| Mulher | 5,9 / 1,4 | 6,8 / 1,8 | 7,4 / 2,0 | 8,2 / 2,2 |
| Homem | 3,4 / 0,8 | 3,6 / 1,2 | 3,9 / 1,3 | 4,2 / 1,4 |

**2b. FRAX atualizado (2023): mulher com fratura prévia, IMC 25, sem DMO, por idade (valores do FRAX lidos da Fig. 3 do artigo)**

| Idade | FRAX 2023 | FraturaBR BRAVOS | FraturaBR consenso | FraturaBR SIH |
|---|---|---|---|---|
| 70 | 7,3 / 2,1 | 8,0 / 2,8 | 9,2 / 3,3 | 10,6 / 3,8 |
| 75 | 8,3 / 3,5 | 9,3 / 4,1 | 11,3 / 5,0 | 13,7 / 6,1 |
| 80 | 9,2 / 4,4 | 9,7 / 5,1 | 12,2 / 6,5 | 15,3 / 8,2 |
| 85 | 11 / 4,9 | 9,4 / 5,7 | 11,9 / 7,3 | 15,0 / 9,3 |
| 90 | 12,3 / 4,7 | 8,9 / 6,0 | 11,1 / 7,6 | 13,8 / 9,5 |

**2c. FRAX original (2015), sem fatores de risco, IMC 25, sem DMO**

| Idade | Mulher: FRAX original | Mulher: FraturaBR consenso | Homem: FRAX original | Homem: FraturaBR consenso |
|---|---|---|---|---|
| 50 | 2,3 / 0,2 | 1,4 / 0,1 | 1,8 / 0,1 | 1,3 / 0,2 |
| 55 | 2,6 / 0,2 | 2,0 / 0,3 | 1,8 / 0,1 | 1,5 / 0,3 |
| 60 | 3 / 0,4 | 2,8 / 0,5 | 1,9 / 0,3 | 1,7 / 0,4 |
| 65 | 3,5 / 0,8 | 4,1 / 1,0 | 2 / 0,5 | 2,1 / 0,6 |
| 70 | 4,8 / 1,5 | 5,3 / 1,7 | 2,5 / 0,9 | 2,5 / 1,0 |
| 75 | 7 / 2,9 | 6,9 / 2,9 | 3,5 / 1,6 | 3,1 / 1,5 |
| 80 | 9,7 / 4,7 | 7,9 / 4,1 | 4,6 / 2,6 | 3,6 / 2,1 |
| 85 | 13 / 6,3 | 8,2 / 5,0 | 5,9 / 3,5 | 4,0 / 2,6 |
| 90 | 16 / 6,8 | 7,9 / 5,4 | 7,2 / 4 | 4,3 / 3,1 |

## 3. O motor reproduz o FRAX quando recebe a epidemiologia do FRAX?

Teste de método: troca-se apenas a incidência de quadril pela usada no FRAX Brasil original (Zerbini 2015, Tabela 1, faixas de 10 anos interpoladas) e mantém-se todo o resto (razões de risco, razão fratura maior/quadril, mortalidade de 2025). Resultado: em homens o motor reproduz o quadril do FRAX original com diferença de até 0,3 ponto percentual; em mulheres fica 1,3 a 1,8 vez acima. Como o FRAX é fechado, a causa não pode ser isolada; candidatas: a suavização que o FRAX aplicou ao salto das taxas femininas entre 60–69 e 70–79 anos (80 para 390 por 100 mil), a mortalidade mais alta da época e a diferença entre as razões de risco antigas e as atualizadas. A fratura maior difere também pela razão sueca usada pelo FRAX.

| Idade | M quadril FRAX | M quadril motor | M maior FRAX | M maior motor | H quadril FRAX | H quadril motor | H maior FRAX | H maior motor |
|---|---|---|---|---|---|---|---|---|
| 50 | 0,2 | 0,3 | 2,3 | 2,9 | 0,1 | 0,2 | 1,8 | 1,6 |
| 55 | 0,2 | 0,4 | 2,6 | 3,3 | 0,1 | 0,3 | 1,8 | 1,7 |
| 60 | 0,4 | 0,7 | 3 | 4,0 | 0,3 | 0,5 | 1,9 | 2,0 |
| 65 | 0,8 | 1,4 | 3,5 | 5,9 | 0,5 | 0,7 | 2 | 2,2 |
| 70 | 1,5 | 2,7 | 4,8 | 8,2 | 0,9 | 1,0 | 2,5 | 2,5 |
| 75 | 2,9 | 4,7 | 7 | 11,0 | 1,6 | 1,8 | 3,5 | 3,7 |
| 80 | 4,7 | 6,9 | 9,7 | 13,1 | 2,6 | 2,9 | 4,6 | 5,0 |
| 85 | 6,3 | 8,5 | 13 | 13,8 | 3,5 | 3,8 | 5,9 | 5,7 |
| 90 | 6,8 | 8,9 | 16 | 13,0 | 4 | 3,9 | 7,2 | 5,5 |

**Efeito relativo de um fator isolado sobre a fratura maior (razão entre a probabilidade com o fator e sem fatores), FRAX original × FraturaBR (base consenso), mulheres:**

| Fator | 50 a: FRAX / FraturaBR | 60 a: FRAX / FraturaBR | 70 a: FRAX / FraturaBR | 80 a: FRAX / FraturaBR | 90 a: FRAX / FraturaBR |
|---|---|---|---|---|---|
| Fratura prévia | 2,13 / 2,08 | 2,10 / 1,91 | 1,92 / 1,74 | 1,65 / 1,54 | 1,56 / 1,40 |
| Fratura de quadril em pai ou mãe | 2,00 / 1,15 | 1,97 / 1,17 | 1,67 / 1,21 | 2,06 / 1,27 | 1,81 / 1,34 |
| Glicocorticoide | 1,61 / 2,22 | 1,67 / 1,77 | 1,67 / 1,55 | 1,55 / 1,62 | 1,31 / 1,82 |
| Tabagismo | 1,04 / 1,12 | 1,10 / 1,14 | 1,13 / 1,16 | 1,13 / 1,08 | 1,00 / 0,98 |
| Álcool ≥3 doses/dia | 1,22 / 1,28 | 1,23 / 1,31 | 1,27 / 1,37 | 1,34 / 1,43 | 1,25 / 1,49 |
| Artrite reumatoide | 1,35 / 1,27 | 1,40 / 1,20 | 1,44 / 1,09 | 1,44 / 0,98 | 1,44 / 0,89 |

## 4. Validação externa agregada em coortes brasileiras

As duas coortes brasileiras com fraturas incidentes publicaram só dados agregados. Compara-se o número de fraturas observadas com o esperado pelas taxas populacionais de cada base (pessoas-ano × taxa na idade), sem ajuste pelo perfil de risco da coorte. IC95% exato de Poisson para a razão observado/esperado. Poucos eventos: serve como checagem de plausibilidade, não como validação.

| Coorte e desfecho | Observado | Esperado BRAVOS (O/E) | Esperado consenso (O/E) | Esperado SIH (O/E) | IC95% da O/E (consenso) |
|---|---|---|---|---|---|
| SPAH (São Paulo), mulheres ≥65 a — quadril | 8 | 4,0 (1,98) | 4,8 (1,68) | 5,6 (1,42) | 0,73 a 3,31 |
| SPAH (São Paulo), homens ≥65 a — quadril | 1 | 1,5 (0,65) | 1,7 (0,60) | 1,8 (0,55) | 0,02 a 3,35 |
| Santa Maria-RS, mulheres ≥55 a — quadril | 9 | 3,7 (2,40) | 4,4 (2,03) | 5,3 (1,71) | 0,93 a 3,85 |
| Santa Maria-RS, mulheres ≥55 a — fratura maior | 41 | 11,9 (3,44) | 13,7 (2,99) | 15,8 (2,59) | 2,15 a 4,06 |

SPAH: pessoas-ano por faixa etária publicadas em Domiciano et al., Osteoporos Int 2014;25:2805. Santa Maria-RS (Copês et al., Arch Osteoporos 2021;16:126): 2732 pessoas-ano; a distribuição por idade não foi publicada e foi aproximada por uma normal truncada (média 66,8; DP 7,5 anos; ≥55). Eventos derivados das taxas publicadas (quadril 3,3 e fratura maior 15 por mil pessoas-ano). É uma coorte de atenção primária com perfil de risco acima da média (quedas no ano em 48%).

## 5. Simulação: desempenho das calculadoras em populações sintéticas brasileiras

População de 60000 pessoas por cenário, 50 a 89 anos, com a estrutura etária do Brasil (IBGE 2025) e as prevalências de fatores de risco descritas em `src/dados/parametros.js`. Em cada cenário define-se uma "verdade" (taxas individuais de fratura e morte), calcula-se a probabilidade verdadeira em 10 anos de cada pessoa e sorteia-se o desfecho. **A verdade de cada cenário é sempre recalibrada para reproduzir a incidência brasileira da fonte indicada, por sexo e faixa etária.** O cenário 1 usa as premissas do próprio FraturaBR — é circular por construção e mede o teto; os demais violam essas premissas de propósito.

Calculadoras: **FraturaBR** com e sem DMO (base consenso); **conservador** = o mesmo, com os efeitos de fratura 20% menores em escala log; **emulador tipo FRAX** = o motor do FraturaBR restrito às perguntas do FRAX e à base BRAVOS, como o FRAX 2023 (não é o FRAX, cujo algoritmo é fechado; representa "a mesma informação que o FRAX usa"); **Garvan** com DMO ("qualquer fratura" comparada à fratura maior, o que o desfavorece na calibração); **QFracture-2012**; e **só idade e sexo**.

Métricas: P/O = soma das probabilidades previstas ÷ soma das verdadeiras (1,00 é o ideal); AUC global; AUC dentro de estratos de sexo e faixa de 5 anos (discriminação além da idade); Brier escalado (1 − Brier/Brier do modelo nulo; maior é melhor); erro absoluto médio da probabilidade individual, em pontos percentuais; benefício líquido por mil pessoas no limiar de 3% (quadril) e 10% (fratura maior).

### Cenário 1 — Referência: premissas do FraturaBR, incidência de consenso

Incidência cumulativa verdadeira em 10 anos: quadril 1,22% (731 eventos); fratura maior 3,47% (2068 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,00 | 0,835 | 0,764 | 0,034 | 0,03 | 3,15 |
| FraturaBR conservador com DMO | 1,02 | 0,833 | 0,763 | 0,033 | 0,19 | 3,16 |
| FraturaBR sem DMO | 1,04 | 0,786 | 0,665 | 0,018 | 0,74 | 1,62 |
| Emulador tipo FRAX com DMO | 0,87 | 0,824 | 0,746 | 0,030 | 0,31 | 2,83 |
| Emulador tipo FRAX sem DMO | 0,89 | 0,773 | 0,633 | 0,016 | 0,74 | 1,54 |
| Garvan com DMO | 2,90 | 0,810 | 0,743 | -0,288 | 2,38 | 1,11 |
| QFracture-2012 | 1,66 | 0,775 | 0,648 | -0,033 | 1,27 | 1,25 |
| Só idade e sexo | 1,07 | 0,748 | 0,528 | 0,011 | 0,88 | 0,83 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,836 | 0,764 | 0,034 | 0,00 | 3,19 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,00 | 0,732 | 0,676 | 0,034 | 0,04 | 2,53 |
| FraturaBR conservador com DMO | 1,02 | 0,730 | 0,675 | 0,032 | 0,35 | 2,12 |
| FraturaBR sem DMO | 1,02 | 0,692 | 0,614 | 0,018 | 1,35 | 0,51 |
| Emulador tipo FRAX com DMO | 0,88 | 0,721 | 0,659 | 0,030 | 0,63 | 2,06 |
| Emulador tipo FRAX sem DMO | 0,89 | 0,678 | 0,587 | 0,015 | 1,40 | 0,48 |
| Garvan com DMO | 3,71 | 0,699 | 0,659 | -0,511 | 9,46 | -23,38 |
| QFracture-2012 | 1,29 | 0,671 | 0,592 | -0,016 | 2,20 | -2,64 |
| Só idade e sexo | 1,04 | 0,656 | 0,519 | 0,010 | 1,63 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,732 | 0,676 | 0,034 | 0,00 | 2,49 |

### Cenário 2 — Incidência real igual à do BRAVOS (a mais baixa)

Incidência cumulativa verdadeira em 10 anos: quadril 1,03% (604 eventos); fratura maior 2,99% (1789 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,17 | 0,834 | 0,750 | 0,027 | 0,17 | 2,13 |
| FraturaBR conservador com DMO | 1,20 | 0,833 | 0,750 | 0,027 | 0,26 | 2,06 |
| FraturaBR sem DMO | 1,21 | 0,783 | 0,635 | 0,013 | 0,71 | 1,16 |
| Emulador tipo FRAX com DMO | 1,02 | 0,829 | 0,741 | 0,026 | 0,28 | 1,86 |
| Emulador tipo FRAX sem DMO | 1,04 | 0,778 | 0,621 | 0,013 | 0,68 | 1,03 |
| Garvan com DMO | 3,36 | 0,806 | 0,735 | -0,380 | 2,47 | -0,79 |
| QFracture-2012 | 1,92 | 0,773 | 0,611 | -0,051 | 1,30 | 0,09 |
| Só idade e sexo | 1,25 | 0,758 | 0,545 | 0,008 | 0,85 | 0,30 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,835 | 0,750 | 0,029 | 0,00 | 2,17 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,15 | 0,713 | 0,658 | 0,023 | 0,45 | 0,91 |
| FraturaBR conservador com DMO | 1,17 | 0,711 | 0,658 | 0,023 | 0,57 | 1,03 |
| FraturaBR sem DMO | 1,17 | 0,671 | 0,585 | 0,010 | 1,34 | -0,45 |
| Emulador tipo FRAX com DMO | 1,01 | 0,707 | 0,648 | 0,022 | 0,55 | 0,84 |
| Emulador tipo FRAX sem DMO | 1,02 | 0,665 | 0,569 | 0,010 | 1,27 | -0,00 |
| Garvan com DMO | 4,23 | 0,690 | 0,648 | -0,633 | 9,70 | -26,84 |
| QFracture-2012 | 1,47 | 0,655 | 0,563 | -0,033 | 2,24 | -3,97 |
| Só idade e sexo | 1,19 | 0,647 | 0,527 | 0,006 | 1,62 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,714 | 0,658 | 0,025 | 0,00 | 1,19 |

### Cenário 3 — Incidência real igual à do SIH/SUS 2022 (a mais alta)

Incidência cumulativa verdadeira em 10 anos: quadril 1,42% (875 eventos); fratura maior 3,99% (2403 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,85 | 0,844 | 0,754 | 0,045 | 0,21 | 4,86 |
| FraturaBR conservador com DMO | 0,87 | 0,844 | 0,754 | 0,042 | 0,26 | 4,63 |
| FraturaBR sem DMO | 0,88 | 0,795 | 0,643 | 0,023 | 0,82 | 3,11 |
| Emulador tipo FRAX com DMO | 0,74 | 0,835 | 0,743 | 0,036 | 0,44 | 4,08 |
| Emulador tipo FRAX sem DMO | 0,76 | 0,782 | 0,616 | 0,018 | 0,85 | 2,26 |
| Garvan com DMO | 2,44 | 0,823 | 0,745 | -0,170 | 2,15 | 3,09 |
| QFracture-2012 | 1,40 | 0,785 | 0,626 | -0,007 | 1,23 | 3,10 |
| Só idade e sexo | 0,91 | 0,769 | 0,534 | 0,018 | 0,95 | 2,90 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,845 | 0,755 | 0,047 | 0,00 | 4,83 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,86 | 0,735 | 0,670 | 0,040 | 0,55 | 3,68 |
| FraturaBR conservador com DMO | 0,87 | 0,734 | 0,670 | 0,038 | 0,57 | 3,46 |
| FraturaBR sem DMO | 0,88 | 0,695 | 0,605 | 0,023 | 1,49 | 1,68 |
| Emulador tipo FRAX com DMO | 0,76 | 0,721 | 0,654 | 0,031 | 1,02 | 2,50 |
| Emulador tipo FRAX sem DMO | 0,77 | 0,677 | 0,568 | 0,016 | 1,66 | 0,54 |
| Garvan com DMO | 3,19 | 0,705 | 0,657 | -0,359 | 8,86 | -18,44 |
| QFracture-2012 | 1,11 | 0,679 | 0,585 | 0,007 | 2,17 | 0,91 |
| Só idade e sexo | 0,90 | 0,667 | 0,525 | 0,017 | 1,76 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,736 | 0,670 | 0,043 | 0,00 | 4,17 |

### Cenário 4 — Efeitos reais 40% mais fracos, fatores correlacionados (ρ = 0,3) e fragilidade não medida (DP 0,5)

Incidência cumulativa verdadeira em 10 anos: quadril 1,27% (752 eventos); fratura maior 3,52% (2189 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,02 | 0,796 | 0,688 | 0,008 | 0,64 | 2,28 |
| FraturaBR conservador com DMO | 1,01 | 0,799 | 0,688 | 0,018 | 0,53 | 2,33 |
| FraturaBR sem DMO | 1,06 | 0,774 | 0,627 | 0,013 | 0,74 | 1,98 |
| Emulador tipo FRAX com DMO | 0,84 | 0,789 | 0,674 | 0,014 | 0,59 | 1,83 |
| Emulador tipo FRAX sem DMO | 0,87 | 0,771 | 0,614 | 0,015 | 0,68 | 1,74 |
| Garvan com DMO | 2,80 | 0,777 | 0,676 | -0,360 | 2,48 | 0,79 |
| QFracture-2012 | 1,65 | 0,771 | 0,620 | -0,048 | 1,25 | 1,77 |
| Só idade e sexo | 1,02 | 0,757 | 0,537 | 0,014 | 0,76 | 1,67 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,822 | 0,731 | 0,030 | 0,00 | 3,14 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,01 | 0,689 | 0,611 | 0,013 | 1,52 | 0,37 |
| FraturaBR conservador com DMO | 1,01 | 0,692 | 0,611 | 0,019 | 1,39 | 0,61 |
| FraturaBR sem DMO | 1,04 | 0,672 | 0,574 | 0,011 | 1,69 | -0,27 |
| Emulador tipo FRAX com DMO | 0,87 | 0,686 | 0,604 | 0,016 | 1,46 | 0,41 |
| Emulador tipo FRAX sem DMO | 0,89 | 0,670 | 0,562 | 0,013 | 1,59 | -0,08 |
| Garvan com DMO | 3,64 | 0,675 | 0,604 | -0,502 | 9,36 | -22,36 |
| QFracture-2012 | 1,29 | 0,665 | 0,566 | -0,021 | 2,42 | -2,14 |
| Só idade e sexo | 1,02 | 0,661 | 0,513 | 0,013 | 1,72 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,734 | 0,679 | 0,035 | 0,00 | 2,87 |

### Cenário 5 — Adverso: quedas e diabetes sem efeito real; demais efeitos 20% mais fracos

Incidência cumulativa verdadeira em 10 anos: quadril 1,26% (798 eventos); fratura maior 3,53% (2153 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,95 | 0,798 | 0,682 | 0,023 | 0,36 | 2,41 |
| FraturaBR conservador com DMO | 0,97 | 0,802 | 0,682 | 0,025 | 0,26 | 2,56 |
| FraturaBR sem DMO | 0,99 | 0,764 | 0,581 | 0,013 | 0,67 | 1,76 |
| Emulador tipo FRAX com DMO | 0,83 | 0,801 | 0,684 | 0,026 | 0,25 | 2,40 |
| Emulador tipo FRAX sem DMO | 0,85 | 0,772 | 0,598 | 0,015 | 0,59 | 1,54 |
| Garvan com DMO | 2,74 | 0,778 | 0,673 | -0,265 | 2,27 | 1,16 |
| QFracture-2012 | 1,58 | 0,761 | 0,574 | -0,029 | 1,16 | 1,43 |
| Só idade e sexo | 1,02 | 0,765 | 0,546 | 0,014 | 0,69 | 1,62 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,806 | 0,685 | 0,027 | 0,00 | 2,54 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,98 | 0,705 | 0,628 | 0,022 | 0,69 | 0,87 |
| FraturaBR conservador com DMO | 0,99 | 0,708 | 0,628 | 0,024 | 0,50 | 1,22 |
| FraturaBR sem DMO | 1,00 | 0,669 | 0,556 | 0,014 | 1,26 | -0,02 |
| Emulador tipo FRAX com DMO | 0,86 | 0,707 | 0,630 | 0,023 | 0,56 | 1,23 |
| Emulador tipo FRAX sem DMO | 0,87 | 0,672 | 0,558 | 0,014 | 1,11 | 0,00 |
| Garvan com DMO | 3,60 | 0,683 | 0,618 | -0,478 | 9,19 | -22,33 |
| QFracture-2012 | 1,25 | 0,655 | 0,536 | -0,012 | 2,07 | -1,82 |
| Só idade e sexo | 1,01 | 0,668 | 0,527 | 0,015 | 1,25 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,710 | 0,630 | 0,026 | 0,00 | 1,43 |
