# Benchmark — FraturaBR

Gerado por `node benchmark/executar.js 60000`. Leia junto com `docs/METODOS.md` (seção 8), que explica o que cada parte prova e o que não prova.

## 1. Conferência dos comparadores reimplementados

- **Garvan** (equações do Apêndice S1 de Ahmed 2014): caso de teste do apêndice — mulher, 60 anos, T-score −2,5, 1 fratura, 1 queda; quadril em 10 anos esperado 0,109; obtido **0,10865**.
- **QFracture-2012** (porte do código aberto da ClinRisk, LGPL-3): sem caso de teste oficial publicado; o porte foi conferido linha a linha com o código C, mas **não** contra o executável original. Aviso da licença: ver `benchmark/comparadores/qfracture2012.js`.
- **FRAX**: algoritmo fechado. Entram aqui apenas valores publicados (tabelas em papel do modelo original e artigo do modelo atualizado em 2023).

## 2. Valores publicados do FRAX Brasil ao lado do FraturaBR

Mesmo paciente nas duas ferramentas; no FraturaBR, só as perguntas que o FRAX faz foram respondidas (quedas e diabetes ficam "não informado"). Probabilidade em 10 anos, % (fratura maior / quadril).

**2a. FRAX atualizado (2023): 65 anos, fratura prévia, IMC 25, sem DMO**

| Sexo | FRAX 2023 (publicado) | FraturaBR base BRAVOS | FraturaBR base consenso | FraturaBR base SIH/SUS 2022 |
|---|---|---|---|---|
| Mulher | 5,9 / 1,4 | 6,5 / 1,8 | 7,2 / 2,0 | 7,9 / 2,2 |
| Homem | 3,4 / 0,8 | 3,5 / 1,2 | 3,8 / 1,3 | 4,1 / 1,4 |

**2b. FRAX atualizado (2023): mulher com fratura prévia, IMC 25, sem DMO, por idade (valores do FRAX lidos da Fig. 3 do artigo)**

| Idade | FRAX 2023 | FraturaBR BRAVOS | FraturaBR consenso | FraturaBR SIH |
|---|---|---|---|---|
| 70 | 7,3 / 2,1 | 8,0 / 2,8 | 9,2 / 3,3 | 10,6 / 3,8 |
| 75 | 8,3 / 3,5 | 9,3 / 4,1 | 11,2 / 5,0 | 13,6 / 6,1 |
| 80 | 9,2 / 4,4 | 9,7 / 5,1 | 12,2 / 6,5 | 15,2 / 8,2 |
| 85 | 11 / 4,9 | 9,4 / 5,7 | 11,9 / 7,3 | 14,9 / 9,2 |
| 90 | 12,3 / 4,7 | 8,9 / 6,0 | 11,1 / 7,6 | 13,8 / 9,4 |

**2c. FRAX original (2015), sem fatores de risco, IMC 25, sem DMO**

| Idade | Mulher: FRAX original | Mulher: FraturaBR consenso | Homem: FRAX original | Homem: FraturaBR consenso |
|---|---|---|---|---|
| 50 | 2,3 / 0,2 | 1,4 / 0,1 | 1,8 / 0,1 | 1,3 / 0,2 |
| 55 | 2,6 / 0,2 | 1,9 / 0,2 | 1,8 / 0,1 | 1,5 / 0,3 |
| 60 | 3 / 0,4 | 2,8 / 0,5 | 1,9 / 0,3 | 1,7 / 0,4 |
| 65 | 3,5 / 0,8 | 3,9 / 0,9 | 2 / 0,5 | 2,0 / 0,6 |
| 70 | 4,8 / 1,5 | 5,3 / 1,7 | 2,5 / 0,9 | 2,5 / 1,0 |
| 75 | 7 / 2,9 | 6,9 / 2,9 | 3,5 / 1,6 | 3,1 / 1,5 |
| 80 | 9,7 / 4,7 | 7,9 / 4,1 | 4,6 / 2,6 | 3,6 / 2,0 |
| 85 | 13 / 6,3 | 8,2 / 5,0 | 5,9 / 3,5 | 3,9 / 2,6 |
| 90 | 16 / 6,8 | 7,9 / 5,4 | 7,2 / 4 | 4,1 / 3,0 |

## 3. O motor reproduz o FRAX quando recebe a epidemiologia do FRAX?

Teste de método: troca-se apenas a incidência de quadril pela usada no FRAX Brasil original (Zerbini 2015, Tabela 1, faixas de 10 anos interpoladas) e mantém-se todo o resto (razões de risco, razão fratura maior/quadril, mortalidade de 2025). Resultado: em homens o motor reproduz o quadril do FRAX original com diferença de até 0,3 ponto percentual; em mulheres fica 1,3 a 1,8 vez acima. Como o FRAX é fechado, a causa não pode ser isolada; candidatas: a suavização que o FRAX aplicou ao salto das taxas femininas entre 60–69 e 70–79 anos (80 para 390 por 100 mil), a mortalidade mais alta da época e a diferença entre as razões de risco antigas e as atualizadas. A fratura maior difere também pela razão sueca usada pelo FRAX.

| Idade | M quadril FRAX | M quadril motor | M maior FRAX | M maior motor | H quadril FRAX | H quadril motor | H maior FRAX | H maior motor |
|---|---|---|---|---|---|---|---|---|
| 50 | 0,2 | 0,3 | 2,3 | 2,9 | 0,1 | 0,2 | 1,8 | 1,6 |
| 55 | 0,2 | 0,4 | 2,6 | 3,2 | 0,1 | 0,3 | 1,8 | 1,7 |
| 60 | 0,4 | 0,7 | 3 | 4,0 | 0,3 | 0,5 | 1,9 | 2,0 |
| 65 | 0,8 | 1,4 | 3,5 | 5,7 | 0,5 | 0,6 | 2 | 2,1 |
| 70 | 1,5 | 2,7 | 4,8 | 8,2 | 0,9 | 1,0 | 2,5 | 2,5 |
| 75 | 2,9 | 4,7 | 7 | 11,0 | 1,6 | 1,8 | 3,5 | 3,6 |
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
| Santa Maria-RS, mulheres ≥55 a — quadril | 9 | 3,7 (2,40) | 4,4 (2,03) | 5,3 (1,71) | 0,93 a 3,86 |
| Santa Maria-RS, mulheres ≥55 a — fratura maior | 41 | 11,9 (3,44) | 13,7 (2,99) | 15,8 (2,59) | 2,15 a 4,06 |

Santa Maria-RS: 2732 pessoas-ano; a distribuição por idade não foi publicada e foi aproximada por uma normal truncada (média 66,8; DP 7,5 anos; ≥55). Eventos derivados das taxas publicadas (quadril 3,3 e fratura maior 15 por mil pessoas-ano). É uma coorte de atenção primária com perfil de risco acima da média (quedas no ano em 48%).

## 5. Simulação: desempenho das calculadoras em populações sintéticas brasileiras

População de 60000 pessoas por cenário, 50 a 89 anos, com a estrutura etária do Brasil (IBGE 2025) e as prevalências de fatores de risco descritas em `src/dados/parametros.js`. Em cada cenário define-se uma "verdade" (taxas individuais de fratura e morte), calcula-se a probabilidade verdadeira em 10 anos de cada pessoa e sorteia-se o desfecho. **A verdade de cada cenário é sempre recalibrada para reproduzir a incidência brasileira da fonte indicada, por sexo e faixa etária.** O cenário 1 usa as premissas do próprio FraturaBR — é circular por construção e mede o teto; os demais violam essas premissas de propósito.

Calculadoras: **FraturaBR** com e sem DMO (base consenso); **emulador tipo FRAX** = o motor do FraturaBR restrito às perguntas do FRAX e à base BRAVOS, como o FRAX 2023 (não é o FRAX, cujo algoritmo é fechado; representa "a mesma informação que o FRAX usa"); **Garvan** com DMO ("qualquer fratura" comparada à fratura maior, o que o desfavorece na calibração); **QFracture-2012**; e **só idade e sexo**.

Métricas: P/O = soma das probabilidades previstas ÷ soma das verdadeiras (1,00 é o ideal); AUC global; AUC dentro de estratos de sexo e faixa de 5 anos (discriminação além da idade); Brier escalado (1 − Brier/Brier do modelo nulo; maior é melhor); erro absoluto médio da probabilidade individual, em pontos percentuais; benefício líquido por mil pessoas no limiar de 3% (quadril) e 10% (fratura maior).

### Cenário 1 — Referência: premissas do FraturaBR, incidência de consenso

Incidência cumulativa verdadeira em 10 anos: quadril 1,19% (729 eventos); fratura maior 3,39% (2035 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,00 | 0,841 | 0,772 | 0,039 | 0,03 | 3,36 |
| FraturaBR sem DMO | 1,04 | 0,786 | 0,660 | 0,018 | 0,76 | 1,55 |
| Emulador tipo FRAX com DMO | 0,81 | 0,831 | 0,757 | 0,034 | 0,31 | 3,01 |
| Emulador tipo FRAX sem DMO | 0,90 | 0,775 | 0,635 | 0,016 | 0,75 | 1,48 |
| Garvan com DMO | 3,12 | 0,817 | 0,753 | -0,323 | 2,56 | 1,15 |
| QFracture-2012 | 1,71 | 0,774 | 0,638 | -0,037 | 1,32 | 1,16 |
| Só idade e sexo | 1,09 | 0,749 | 0,529 | 0,011 | 0,90 | 0,90 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,841 | 0,772 | 0,039 | 0,00 | 3,40 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,00 | 0,736 | 0,681 | 0,035 | 0,05 | 2,43 |
| FraturaBR sem DMO | 1,02 | 0,692 | 0,612 | 0,017 | 1,39 | 0,35 |
| Emulador tipo FRAX com DMO | 0,84 | 0,725 | 0,665 | 0,031 | 0,64 | 2,13 |
| Emulador tipo FRAX sem DMO | 0,90 | 0,677 | 0,585 | 0,015 | 1,42 | 0,39 |
| Garvan com DMO | 3,83 | 0,702 | 0,665 | -0,537 | 9,64 | -23,84 |
| QFracture-2012 | 1,32 | 0,670 | 0,589 | -0,019 | 2,27 | -2,77 |
| Só idade e sexo | 1,06 | 0,655 | 0,517 | 0,010 | 1,68 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,736 | 0,681 | 0,035 | 0,00 | 2,48 |

### Cenário 2 — Incidência real igual à do BRAVOS (a mais baixa)

Incidência cumulativa verdadeira em 10 anos: quadril 1,00% (588 eventos); fratura maior 2,92% (1735 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,17 | 0,844 | 0,760 | 0,029 | 0,17 | 2,13 |
| FraturaBR sem DMO | 1,20 | 0,788 | 0,633 | 0,012 | 0,73 | 0,98 |
| Emulador tipo FRAX com DMO | 0,96 | 0,840 | 0,754 | 0,029 | 0,22 | 1,94 |
| Emulador tipo FRAX sem DMO | 1,05 | 0,786 | 0,624 | 0,013 | 0,69 | 1,05 |
| Garvan com DMO | 3,61 | 0,820 | 0,746 | -0,444 | 2,64 | -0,83 |
| QFracture-2012 | 1,98 | 0,779 | 0,607 | -0,057 | 1,34 | 0,03 |
| Só idade e sexo | 1,28 | 0,765 | 0,552 | 0,008 | 0,86 | 0,25 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,845 | 0,760 | 0,031 | 0,00 | 2,19 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 1,15 | 0,716 | 0,662 | 0,023 | 0,44 | 0,84 |
| FraturaBR sem DMO | 1,17 | 0,671 | 0,581 | 0,009 | 1,38 | -0,48 |
| Emulador tipo FRAX com DMO | 0,97 | 0,712 | 0,654 | 0,023 | 0,47 | 0,84 |
| Emulador tipo FRAX sem DMO | 1,03 | 0,666 | 0,565 | 0,010 | 1,30 | -0,13 |
| Garvan com DMO | 4,37 | 0,695 | 0,653 | -0,676 | 9,86 | -27,53 |
| QFracture-2012 | 1,50 | 0,654 | 0,555 | -0,039 | 2,31 | -4,32 |
| Só idade e sexo | 1,22 | 0,650 | 0,526 | 0,005 | 1,67 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,718 | 0,662 | 0,026 | 0,00 | 1,14 |

### Cenário 3 — Incidência real igual à do SIH/SUS 2022 (a mais alta)

Incidência cumulativa verdadeira em 10 anos: quadril 1,38% (879 eventos); fratura maior 3,90% (2343 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,85 | 0,853 | 0,764 | 0,050 | 0,21 | 4,96 |
| FraturaBR sem DMO | 0,88 | 0,801 | 0,637 | 0,024 | 0,83 | 3,45 |
| Emulador tipo FRAX com DMO | 0,69 | 0,845 | 0,754 | 0,039 | 0,46 | 4,25 |
| Emulador tipo FRAX sem DMO | 0,77 | 0,791 | 0,614 | 0,020 | 0,86 | 2,58 |
| Garvan com DMO | 2,62 | 0,834 | 0,755 | -0,179 | 2,32 | 3,34 |
| QFracture-2012 | 1,44 | 0,791 | 0,614 | -0,005 | 1,29 | 3,29 |
| Só idade e sexo | 0,93 | 0,777 | 0,531 | 0,019 | 0,97 | 3,16 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,855 | 0,764 | 0,053 | 0,00 | 5,24 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,86 | 0,739 | 0,676 | 0,041 | 0,54 | 4,02 |
| FraturaBR sem DMO | 0,88 | 0,694 | 0,600 | 0,022 | 1,53 | 1,42 |
| Emulador tipo FRAX com DMO | 0,73 | 0,725 | 0,660 | 0,031 | 1,08 | 2,62 |
| Emulador tipo FRAX sem DMO | 0,77 | 0,676 | 0,566 | 0,016 | 1,67 | 0,39 |
| Garvan com DMO | 3,29 | 0,708 | 0,664 | -0,386 | 9,04 | -19,01 |
| QFracture-2012 | 1,13 | 0,676 | 0,578 | 0,004 | 2,26 | 0,54 |
| Só idade e sexo | 0,92 | 0,666 | 0,520 | 0,017 | 1,79 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,740 | 0,676 | 0,044 | 0,00 | 4,30 |

### Cenário 4 — Efeitos reais 40% mais fracos, fatores correlacionados (ρ = 0,3) e fragilidade não medida (DP 0,5)

Incidência cumulativa verdadeira em 10 anos: quadril 1,25% (745 eventos); fratura maior 3,47% (2171 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,99 | 0,799 | 0,691 | 0,009 | 0,62 | 2,20 |
| FraturaBR sem DMO | 1,03 | 0,774 | 0,620 | 0,012 | 0,74 | 1,76 |
| Emulador tipo FRAX com DMO | 0,78 | 0,790 | 0,676 | 0,014 | 0,60 | 1,68 |
| Emulador tipo FRAX sem DMO | 0,87 | 0,772 | 0,612 | 0,015 | 0,68 | 1,68 |
| Garvan com DMO | 2,94 | 0,780 | 0,679 | -0,401 | 2,60 | 0,73 |
| QFracture-2012 | 1,68 | 0,769 | 0,609 | -0,052 | 1,29 | 1,58 |
| Só idade e sexo | 1,03 | 0,759 | 0,533 | 0,014 | 0,76 | 1,63 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,823 | 0,732 | 0,031 | 0,00 | 3,14 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,99 | 0,691 | 0,612 | 0,014 | 1,49 | 0,35 |
| FraturaBR sem DMO | 1,02 | 0,673 | 0,572 | 0,011 | 1,68 | -0,18 |
| Emulador tipo FRAX com DMO | 0,82 | 0,687 | 0,604 | 0,015 | 1,46 | 0,44 |
| Emulador tipo FRAX sem DMO | 0,88 | 0,671 | 0,561 | 0,013 | 1,59 | -0,06 |
| Garvan com DMO | 3,71 | 0,676 | 0,605 | -0,518 | 9,46 | -22,62 |
| QFracture-2012 | 1,31 | 0,664 | 0,563 | -0,023 | 2,46 | -2,23 |
| Só idade e sexo | 1,03 | 0,662 | 0,511 | 0,013 | 1,72 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,735 | 0,679 | 0,035 | 0,00 | 2,66 |

### Cenário 5 — Adverso: quedas e diabetes sem efeito real; demais efeitos 20% mais fracos

Incidência cumulativa verdadeira em 10 anos: quadril 1,25% (781 eventos); fratura maior 3,48% (2143 eventos).

**Fratura de quadril**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,94 | 0,804 | 0,687 | 0,025 | 0,31 | 2,52 |
| FraturaBR sem DMO | 0,97 | 0,766 | 0,576 | 0,014 | 0,71 | 1,60 |
| Emulador tipo FRAX com DMO | 0,77 | 0,806 | 0,691 | 0,027 | 0,31 | 2,50 |
| Emulador tipo FRAX sem DMO | 0,85 | 0,775 | 0,599 | 0,015 | 0,64 | 1,51 |
| Garvan com DMO | 2,91 | 0,785 | 0,679 | -0,314 | 2,44 | 0,99 |
| QFracture-2012 | 1,60 | 0,762 | 0,566 | -0,032 | 1,22 | 1,33 |
| Só idade e sexo | 1,03 | 0,769 | 0,548 | 0,015 | 0,74 | 1,56 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,811 | 0,691 | 0,029 | 0,00 | 2,80 |

**Fratura maior**

| Calculadora | P/O | AUC | AUC no estrato | Brier escalado | Erro abs. médio (p.p.) | Benefício líquido por mil |
|---|---|---|---|---|---|---|
| FraturaBR com DMO | 0,97 | 0,709 | 0,634 | 0,024 | 0,64 | 1,28 |
| FraturaBR sem DMO | 0,98 | 0,668 | 0,555 | 0,014 | 1,31 | 0,20 |
| Emulador tipo FRAX com DMO | 0,82 | 0,709 | 0,635 | 0,024 | 0,67 | 1,36 |
| Emulador tipo FRAX sem DMO | 0,87 | 0,671 | 0,557 | 0,014 | 1,18 | -0,01 |
| Garvan com DMO | 3,67 | 0,685 | 0,625 | -0,495 | 9,33 | -22,26 |
| QFracture-2012 | 1,27 | 0,653 | 0,534 | -0,014 | 2,15 | -1,91 |
| Só idade e sexo | 1,03 | 0,667 | 0,527 | 0,014 | 1,33 | 0,00 |
| *Probabilidade verdadeira (teto)* | 1,00 | 0,712 | 0,635 | 0,027 | 0,00 | 1,56 |
