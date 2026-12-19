# FraturaBR — métodos, provas e limitações

Versão do modelo: 0.1.0. Este documento descreve o que a ferramenta calcula, de onde vem cada número, o que está matematicamente provado, o que foi verificado por computador e o que continua sem prova.

## 1. O que está e o que não está demonstrado

| Afirmação | Situação | Onde |
|---|---|---|
| O cálculo da probabilidade em 10 anos com risco competitivo de morte está correto | Provado (Teorema 3) e verificado por testes, inclusive microssimulação | seção 6, `testes/motor.test.js` |
| A média das taxas individuais reproduz a incidência brasileira de fratura e a mortalidade brasileira, por sexo e idade | Provado sob as premissas P1–P3 (Teorema 1) e verificado em população sintética | seção 6, `testes/modelo.test.js` |
| Deixar um campo em branco equivale a usar a média da população, e não a supor ausência do fator | Provado (Teorema 2) | seção 6 |
| Usar mais informação verdadeira nunca piora e, se a informação tem efeito, melhora a previsão | Provado **condicionalmente** a os efeitos publicados valerem no Brasil (Teorema 4) | seção 6 |
| O FraturaBR prevê melhor que o FRAX em pacientes brasileiros reais | **Não demonstrado.** Exige coorte brasileira com desfechos; nenhuma está disponível, e nenhuma calibração do FRAX em coorte brasileira foi publicada | seção 9 |

Em resumo: a ferramenta é internamente correta, é calibrada à epidemiologia brasileira publicada, usa evidência mais recente e mais informação que o FRAX, e é aberta. A superioridade clínica é uma hipótese bem fundamentada, não um fato medido.

## 2. Estrutura do modelo

Três desfechos concorrentes: fratura de quadril (Q), fratura maior não-quadril (N: coluna clínica, antebraço distal, úmero proximal) e morte (D). Para uma pessoa de sexo *s*, com fatores *x*, na idade *a*:

```
h_k(a | x) = h_k^pop(a, s) × R_k(a, x),      k ∈ {Q, N, D}
R_k(a, x)  = Π_j  m_jk(x_j, a) / E_jk(a),    E_jk(a) = Σ_v  p_j(v | a, s) · m_jk(v, a)
```

- `h_k^pop` é a taxa populacional brasileira (seção 3);
- `m_jk(v, a)` é a razão de taxas do fator *j* no nível *v* (seção 4);
- `p_j(v | a, s)` é a prevalência brasileira do nível *v* (seção 4.4);
- `E_jk` é o normalizador: a média populacional de `m_jk`.

Probabilidades em 10 anos (incidência cumulativa, com a morte como evento competitivo):

```
P_quadril = ∫₀¹⁰ h_Q(a₀+t) · exp(−∫₀ᵗ [h_Q + h_D]) dt
P_maior   = ∫₀¹⁰ [h_Q + h_N](a₀+t) · exp(−∫₀ᵗ [h_Q + h_N + h_D]) dt
```

"Fratura maior" é o tempo até a primeira fratura entre os quatro sítios, por isso `h_N` é a taxa de primeira fratura maior menos a de quadril (seção 3.3).

### Com densitometria

Quando o T-score do colo femoral (*T*) é informado, usam-se as razões de taxa **ajustadas pela DMO** e acrescenta-se o termo

```
R_k ← R_k × exp( −g_k(a)·(T − μ(a₀, s)) − g_k(a)·δ̄(a) − g_k(a)²·σ²/2 ),     E_jk(a) = Σ_v p_j(v)·m_jk(v, a)·exp(−g_k(a)·δ_j(v))
```

onde `g_k = ln(gradiente de risco por desvio-padrão)`, `μ` e `σ` são a média e o desvio-padrão do T-score na população brasileira de mesma idade e sexo, `δ_j(v)` é quanto o nível *v* do fator *j* desloca o T-score médio, e `δ̄ = Σ_j Σ_v p_j(v)·δ_j(v)`. A posição da pessoa em relação aos pares (`T − μ(a₀)`) é mantida constante ao longo dos 10 anos.

### Refinamentos individuais

Número de fraturas prévias, fratura recente por sítio, dose de glicocorticoide e discordância coluna–colo multiplicam `R_Q` e `R_N` depois da normalização. As fontes os publicaram como razões de **probabilidade** em relação ao caso médio da categoria; aqui são aplicados como razões de taxa, uma aproximação que exagera levemente o efeito quando a mortalidade é alta (seção 9, item 7).

## 3. Epidemiologia brasileira

### 3.1 Mortalidade
IBGE, Tábua Completa de Mortalidade 2025 (40–89 anos; `μ = −ln(1−q)`); 90–110 anos pela forma da ONU (WPP 2024, Brasil) multiplicada por um fator que reproduz exatamente a esperança de vida aos 90 anos do IBGE. Gerador: `ferramentas/gerar_demografia.js`. A mortalidade regional difere da nacional em até ±8%; não há ajuste regional.

### 3.2 Incidência de fratura de quadril
Duas fontes independentes, que divergem:

| Fonte | Abrangência | Pontos fortes | Pontos fracos |
|---|---|---|---|
| **BRAVOS** (Albergaria 2022) — a base do FRAX Brasil 2023 | Belém, Vitória e Joinville, 2010–2012, 1.025 fraturas, hospitais públicos e privados | Verificação de casos; inclui setor privado | Três cidades; dados de 2010–12; poucos eventos acima de 85 anos |
| **SIH/SUS 2022** (Januário 2026) | Nacional, 55.643 internações em 2022 | Nacional e recente | Só o SUS (denominador: população dependente do SUS); internações e não pessoas |

O SIH dá taxas 20% a 60% maiores que o BRAVOS, sobretudo acima de 80 anos, e mostra aumento de 25,8% na taxa bruta entre 2008 e 2022. O padrão do FraturaBR é o **consenso** (média geométrica das duas curvas suavizadas); a metade da diferença logarítmica entre elas entra como incerteza da linha de base. O usuário pode escolher qualquer uma das três. Suavização e fechamento das faixas: `ferramentas/gerar_incidencia.js` (o fechamento reproduz exatamente as taxas publicadas de cada faixa do SIH).

### 3.3 Demais fraturas maiores
Não há incidência nacional de fratura vertebral clínica, de antebraço ou de úmero. Como o FRAX, o modelo usa uma razão "primeira fratura maior ÷ quadril" por idade e sexo de países com registro completo; diferentemente do FRAX (razões suecas de Malmö dos anos 1990), ajusta em conjunto Islândia (Siggeirsdottir 2014) e Suécia (Axelsson 2026). A razão cai de cerca de 15 aos 50 anos para 1,4 aos 95 em mulheres. Conferências com dados brasileiros: Santa Maria-RS (mulheres, 67 anos em média) 15/3,3 = 4,5, contra 5,3 aos 65 e 3,9 aos 70 anos no modelo; FRAX 2023 aos 65 anos 5,9/1,4 = 4,2. A incerteza dessa razão (20% em escala logarítmica sobre razão − 1) entra no intervalo. **Acima de 85 anos a razão do modelo é menor que a implícita no FRAX**, e por isso a fratura maior do FraturaBR fica abaixo da do FRAX nessas idades, mesmo com quadril maior (benchmark, seção 2b).

## 4. Fatores de risco

### 4.1 Fontes
Sempre que existe, usa-se a meta-análise de 2023–2026 do mesmo consórcio internacional de coortes que alimentará o FRAX 2 (até 64 coortes, cerca de 2 milhões de pessoas), que publica razões de taxa por sexo, por idade, com e sem ajuste pela DMO, e também para a morte. Tabela completa, com valores e citação de cada número: `src/dados/parametros.js`.

| Fator | Fonte | Observação |
|---|---|---|
| Fratura prévia | Kanis 2023 | Efeito cai com a idade (quadril 3,57 aos 40 → 1,51 aos 90) |
| DMO do colo femoral | Kanis 2026 | Gradiente por DP dependente da idade para o quadril |
| Quedas (0, 1, 2, ≥3 no ano) | Vandenput 2024; Kanis 2023 | **Não entra no FRAX**; efeito independente da DMO |
| Tabagismo | Schini 2026 | Por sexo |
| Fratura de quadril em pai ou mãe | McCloskey 2025 | Efeito menor que o do FRAX original (1,19 contra cerca de 2 para fratura maior) |
| Artrite reumatoide | Kanis 2025 | Forte interação com a idade; piso em 1,0 |
| IMC | Harvey 2025 | Cinco categorias, interpoladas |
| Glicocorticoide, com dose | OMS 2007; Kanis 2004, 2011 | Sem meta-análise nova |
| Álcool ≥3 doses/dia | OMS 2007 | Sem meta-análise nova; sem ajuste da mortalidade |
| Diabetes tipo 2, com duração | Leslie 2018; Vilaca 2020 | **Não entra no FRAX**; sem a DMO o efeito aparente é menor |
| Nº de fraturas, sítio e recência | Kanis 2020, 2022 | Coorte única (Islândia) |
| Discordância coluna–colo | Leslie 2011 | Só para fraturas não-quadril |

### 4.2 Do "MOF" ao componente não-quadril
As meta-análises publicam a razão para fratura maior (que inclui o quadril). O modelo precisa da razão para o componente não-quadril. Se uma fração *w* das fraturas maiores das coortes é de quadril, `RR_MOF ≈ w·RR_Q + (1−w)·RR_N`, logo `RR_N = (RR_MOF − w·RR_Q)/(1−w)`, com *w* = 0,25. É uma aproximação: *w* varia com a idade e entre coortes.

### 4.3 Com e sem DMO
Parte do efeito de vários fatores passa pela DMO. Com T-score informado usam-se as razões ajustadas pela DMO; sem ele, as não ajustadas. A coerência entre os dois modos (a média, sobre a distribuição do T-score, do risco com DMO ≈ risco sem DMO) é garantida pela construção da seção 2 e verificada por teste (diferença < 6%).

### 4.4 Prevalências brasileiras (normalizador)
PNS 2019, ELSI-Brasil, BRAZOS, SPAH e Vigitel (tabagismo, IMC, diabetes, quedas, álcool, história parental); prevalência de fratura prévia por idade das coortes da meta-análise, coerente com BRAZOS e SPAH. Valores aproximados estão marcados `[APROX]` no arquivo de parâmetros. A prevalência afeta apenas o normalizador: errar a prevalência de um fator em 20% altera o risco em cerca de 0,2 × p × (RR − 1), em geral menos de 2%.

A distribuição do T-score na população brasileira está ancorada no SPAH (São Paulo, ≥65 anos) com inclinações por idade de estudos brasileiros de referência; não existe amostra nacional de DMO. É a prevalência mais frágil do modelo (seção 9, item 4).

## 5. Incerteza

Cada resultado traz um intervalo de 95% obtido por 300 simulações em que se sorteiam, simultaneamente: o logaritmo de cada razão de taxa (normal, erro-padrão derivado do IC publicado), a incidência de base (entre as duas fontes) e a razão fratura maior/quadril. O intervalo mede a imprecisão dos **insumos**; não mede o erro de **estrutura** (multiplicatividade, independência, transportabilidade dos efeitos para o Brasil). O intervalo verdadeiro é mais largo.

## 6. Resultados matemáticos

**Premissas.** (P1) Os efeitos dos fatores sobre cada taxa são multiplicativos. (P2) Na população, em cada idade e sexo, os fatores são independentes entre si. (P3) Dado *x*, o T-score é normal com média `μ + Σ_j δ_j(x_j) − δ̄` e variância `σ²`.

### Teorema 1 — calibração populacional
*Sob P1–P2 (e P3 quando há DMO), para todo desfecho k, idade a e sexo s: `E[h_k(a | X)] = h_k^pop(a, s)`.*

*Prova (sem DMO).* `E[R_k] = E[Π_j m_jk(X_j)/E_jk] = Π_j E[m_jk(X_j)]/E_jk = Π_j E_jk/E_jk = 1`, pela independência (P2) e pela definição de `E_jk`. Multiplicando por `h_k^pop` obtém-se o resultado. ∎

*Prova (com DMO).* Condicionando em *x* e usando a função geradora de momentos da normal (P3):
`E[exp(−g(T−μ)) | x] = exp(−g(δ(x) − δ̄) + g²σ²/2)`, com `δ(x) = Σ_j δ_j(x_j)`. Substituindo na expressão da seção 2, os termos `g·δ̄` e `g²σ²/2` cancelam-se e resta
`E[R_k | x] = Π_j m_jk(x_j)·exp(−g·δ_j(x_j)) / E_jk`. Tomando a esperança em *x* sob P2 e usando a definição de `E_jk` com DMO, `E[R_k] = 1`. ∎

*Alcance.* O teorema vale para as **taxas** em cada idade, que é a quantidade que a epidemiologia mede. A média das **probabilidades em 10 anos** difere ligeiramente da incidência cumulativa populacional porque (i) os de maior risco saem antes da população em risco e (ii) três limites práticos do código (piso de 1,0 para artrite reumatoide e quedas, teto de 3 no multiplicador de mortalidade e limites do T-score) quebram a igualdade exata em casos extremos. Efeito medido: razão previsto/observado de 1,00 a 1,02 no cenário de referência do benchmark; razões médias dentro de 2% (sem DMO) e 4% (com DMO) nos testes.

### Teorema 2 — campo em branco é marginalização
*Sob P1–P2, a taxa calculada com o fator j não informado é igual à esperança da taxa sobre a distribuição populacional de X_j: `h_k(a | x_−j) = E_{X_j}[h_k(a | x_−j, X_j)]`.*

*Prova.* `E_{X_j}[m_jk(X_j)/E_jk] = 1`; os demais termos não dependem de `X_j`. ∎

Consequência prática: "não sei" é tratado como "média", não como "não". No FRAX, um campo deixado em "não" reduz o risco abaixo da média. Para o T-score, a propriedade é aproximada (seção 4.3).

### Teorema 3 — correção e limites do integrador
*Seja o esquema de `src/motor.js`, que divide o horizonte em passos de tamanho h, toma as taxas no ponto médio de cada passo e soma `S·λ/(λ+μ)·(1−e^{−(λ+μ)h})`. Então: (a) o resultado é exato se as taxas são constantes em cada passo; (b) para taxas duas vezes diferenciáveis o erro é O(h²); (c) `0 ≤ P ≤ 1` e `P_fratura + P_morte sem fratura + P_livre = 1`; (d) P é não decrescente em λ e não crescente em μ.*

*Prova.* (a) Com taxas constantes no passo, o tempo até o primeiro evento é exponencial de taxa λ+μ e o evento é fratura com probabilidade λ/(λ+μ); a fórmula do passo é a integral exata, e a sobrevivência livre de eventos se atualiza por `e^{−(λ+μ)h}`. (b) A regra do ponto médio aproxima `∫λ` e `∫μ` em cada passo com erro local O(h³); somando 10/h passos, O(h²). (c) Cada passo reparte `S·(1−e^{−(λ+μ)h})` entre fratura e morte, em proporções que somam 1; por indução a soma dos três termos é 1 e cada um é não negativo. (d) Escreva `P_fratura = 1 − P_livre − P_morte`. A função `(1−e^{−Λh})/Λ` é decrescente em Λ = λ+μ; logo, aumentar λ em um passo reduz a parcela de morte daquele passo, `μ·(1−e^{−Λh})/Λ`, reduz a sobrevivência que chega aos passos seguintes (e com ela todas as parcelas de morte posteriores) e reduz `P_livre`; portanto `P_fratura` aumenta. Para μ o argumento é direto: aumentar μ em um passo reduz a parcela de fratura daquele passo, `λ·(1−e^{−Λh})/Λ`, e a sobrevivência dos seguintes. ∎

*Verificação.* Forma fechada com taxas constantes; convergência com taxas de Gompertz (razão de erros ≈ 4 ao dividir h por 2; erro < 2×10⁻⁶ no passo padrão); microssimulação de 400.000 trajetórias.

### Teorema 4 — mais informação verdadeira não piora a previsão
*Sejam Y o desfecho em 10 anos, X as variáveis de um modelo e (X, Z) as de outro. Se ambos fornecem as probabilidades condicionais verdadeiras, `p₁ = P(Y=1 | X)` e `p₂ = P(Y=1 | X, Z)`, então:*

*(a) `E[(Y − p₂)²] = E[(Y − p₁)²] − E[(p₂ − p₁)²]` — o escore de Brier de p₂ é menor ou igual, com igualdade só se Z não muda o risco;*
*(b) a curva ROC de p₂ está em todos os pontos sobre ou acima da de p₁ (logo AUC₂ ≥ AUC₁);*
*(c) para qualquer limiar de decisão, o benefício líquido de decidir por p₂ é maior ou igual ao de decidir por p₁.*

*Prova.* (a) `Y − p₁ = (Y − p₂) + (p₂ − p₁)`; o termo cruzado tem esperança nula porque `E[Y − p₂ | X, Z] = 0` e `p₂ − p₁` é função de (X, Z). (b) p₂ é função monótona da razão de verossimilhança de (X, Z); pelo lema de Neyman–Pearson, o teste baseado nela tem a maior sensibilidade possível para cada especificidade entre todos os testes que usam (X, Z), e todo teste baseado em p₁ é um deles. (c) Tratar quando `p₂ ≥ t` é a regra de Bayes para a perda com razão de custos `t/(1−t)`; nenhuma regra mensurável em (X, Z) tem risco menor, e a regra baseada em p₁ é uma delas. ∎

*Magnitude aproximada.* Se o logaritmo do risco é aproximadamente normal com desvio-padrão σ e o desfecho é raro, `AUC ≈ Φ(σ/√2)`. Acrescentar um preditor independente de variância τ² leva σ² a σ² + τ². Exemplo: quedas em mulheres (prevalência ≈ 28%, razão ≈ 1,4 para ≥1 queda) acrescentam τ² ≈ 0,023.

*Alcance — o ponto central.* O teorema exige que as probabilidades sejam as **verdadeiras**. O FraturaBR usa quedas, diabetes, dose de corticoide, número e recência de fraturas, que o FRAX não usa; ele é melhor **se** os efeitos publicados (medidos sobretudo na Europa, América do Norte, Ásia e Oceania) valerem para brasileiros. Se um efeito for nulo ou muito diferente no Brasil, incluí-lo acrescenta ruído e pode piorar a previsão. O cenário 5 do benchmark mede exatamente esse caso.

### Proposição 5 — calculadora estrangeira sem recalibração
*Se uma calculadora foi calibrada a uma população com incidência média I′ e é aplicada, sem ajuste, a uma população com a mesma distribuição de fatores e incidência I ≠ I′, sua razão previsto/observado tende a I′/I, qualquer que seja sua discriminação.* É o caso do Garvan (Dubbo, Austrália) e do QFracture (Reino Unido) no Brasil: boa ordenação, probabilidades erradas.

## 7. Verificação por software

`node --test "testes/*.test.js"` — 15 testes: integrador (forma fechada, convergência, microssimulação, monotonicidade), Teorema 1 com e sem DMO em 6 combinações de sexo e idade, Teorema 2, coerência entre probabilidades, monotonicidade clínica de cada fator, coerência entre os modos com e sem DMO, validação de entrada, intervalo de incerteza e métricas de validação externa (Aalen–Johansen e ponderação pela censura).

## 8. Benchmark

`node benchmark/executar.js` gera `benchmark/RESULTADOS.md`. Cinco partes:

1. **Conferência dos comparadores.** Garvan reproduz o caso de teste do apêndice original. O QFracture-2012 foi portado do código aberto, sem conferência contra o original.
2. **FRAX publicado × FraturaBR.** O FRAX é fechado e seu site não deve ser consultado por programas; a comparação usa apenas valores publicados. Mostra em que perfis as duas ferramentas diferem. Diferença não é erro de nenhuma das duas: sem desfechos, não se sabe qual acerta.
3. **O motor com a epidemiologia do FRAX original.** Testa o método, não os dados.
4. **Validação externa agregada.** Compara fraturas observadas no SPAH e em Santa Maria-RS com o esperado pelas taxas populacionais. Poucos eventos (8, 1, 9 e 41); só detecta erros grosseiros.
5. **Simulação.** Mede P/O, AUC, Brier e benefício líquido em populações sintéticas sob cinco "verdades". **A simulação não prova superioridade no mundo real**: o cenário 1 é circular (a verdade é o próprio modelo) e mede o teto; os cenários 2 a 5 mostram quanto se perde quando as premissas falham. O "emulador tipo FRAX" não é o FRAX; representa um modelo com a informação que o FRAX usa.

O que o benchmark permite afirmar: (i) Garvan e QFracture, sem recalibração, superestimam o risco no Brasil se a incidência brasileira for a publicada; (ii) a escolha da incidência de base importa mais para a calibração do que qualquer refinamento dos fatores; (iii) o ganho de discriminação por fatores adicionais existe, é modesto e depende de os efeitos serem reais.

O benchmark aceita qualquer nova calculadora: basta acrescentar uma função em `CALC` em `benchmark/executar.js`. Com dados individuais de uma coorte brasileira, as mesmas métricas (`benchmark/metricas.js`) aplicam-se diretamente, com Aalen–Johansen para o observado e ponderação pela censura.

## 9. Limitações

1. **Sem validação empírica.** Nenhuma coorte brasileira foi usada para testar previsões individuais. É a limitação principal e só se resolve com dados.
2. **A incidência brasileira de fratura de quadril é incerta** em 20% a 60% conforme a fonte, e parece estar aumentando. A validação agregada (benchmark, seção 4) sugere que as coortes observaram mais fraturas que o esperado por qualquer das bases, mas com intervalos largos e coortes de risco acima da média.
3. **Fraturas não-quadril** vêm de razões islandesas e suecas; não há dado nacional.
4. **Distribuição da DMO**: ancorada em uma coorte de São Paulo; sem amostra nacional.
5. **Transportabilidade dos efeitos**: as razões de taxa vêm de coortes internacionais com pouca representação latino-americana; não há dados por raça/cor nem por região.
6. **Independência e multiplicatividade** (P1–P2): os fatores coexistem (o cenário 4 do benchmark mede o impacto) e interações além da idade não foram modeladas.
7. **Refinamentos** (dose, número, sítio e recência) vêm de coortes únicas e foram publicados como razões de probabilidade; em Manitoba, parte deles não se confirmou.
8. **Mortalidade**: as razões de mortalidade vêm de fontes distintas; há teto de 3 para o produto. Álcool não ajusta a morte.
9. **Não incluídos**: TBS (algoritmo oficial proprietário), comprimento do eixo do quadril, causas de osteoporose secundária além das listadas, tratamento em curso (como no FRAX, o modelo destina-se a pessoas não tratadas), menopausa precoce.
10. **Idades**: 40 a 95 anos; abaixo de 50 as taxas de base são extrapoladas.
11. **Limiares de tratamento**: os limiares brasileiros publicados foram derivados com o FRAX e não se transferem; os exibidos pela ferramenta reaplicam o método NOGG a este modelo e não foram validados nem avaliados quanto a custo-efetividade.

## 10. Aspectos regulatórios e de uso

Software que calcula risco para apoiar decisão clínica pode ser enquadrado como dispositivo médico (ANVISA, RDC 657/2022). Esta versão é material de pesquisa e ensino. Antes de uso assistencial rotineiro são necessários validação em coorte brasileira e avaliação regulatória.

## 11. Como validar de verdade

O caminho mais curto: aplicar o FraturaBR e o FRAX aos dados individuais do SPAH e de Santa Maria-RS (que já têm fatores de risco e fraturas incidentes) ou a registros de densitometria ligados ao SIH e ao SIM. Métricas: razão observado/esperado com Aalen–Johansen, curva de calibração, índice C com risco competitivo, Brier ponderado e curva de decisão, conforme TRIPOD+AI. O código do benchmark está pronto para receber esses dados.

## 12. Referências principais

Cada parâmetro cita sua fonte em `src/dados/parametros.js` (lista de referências no cabeçalho do arquivo); as fontes de demografia e incidência estão nos scripts de `ferramentas/` e as dos comparadores, nos arquivos de `benchmark/comparadores/`. As notas completas da revisão de literatura não são distribuídas porque contêm trechos longos de publicações protegidas por direito autoral.
