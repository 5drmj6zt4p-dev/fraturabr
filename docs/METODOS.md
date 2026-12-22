# FraturaBR — métodos, provas e limitações

Versão do modelo: 0.3.0. Este documento descreve o que a ferramenta calcula, de onde vem cada número, o que está matematicamente provado, o que foi verificado por computador e o que continua sem prova.

## 1. O que está e o que não está demonstrado

| Afirmação | Situação | Onde |
|---|---|---|
| O cálculo da probabilidade em 10 anos com risco competitivo de morte está correto | Provado (Teorema 3) e verificado por testes, inclusive microssimulação | seção 6, `testes/motor.test.js` |
| A média das taxas individuais, antes dos refinamentos, reproduz a incidência brasileira de fratura e a mortalidade brasileira, por sexo e idade | Provado sob as premissas P1–P3 (Teorema 1) e verificado em população sintética | seção 6, `testes/modelo.test.js` |
| Deixar um campo em branco equivale a usar a média da população, e não a supor ausência do fator | Provado, com e sem DMO, sob P1–P3 (Teorema 2) e verificado | seção 6, `testes/modelo.test.js` |
| Usar mais informação verdadeira nunca piora e, se a informação tem efeito, melhora a previsão | Provado **condicionalmente** a os efeitos publicados valerem no Brasil (Teorema 4) | seção 6 |
| O FraturaBR prevê melhor que o FRAX em pacientes brasileiros reais | **Não demonstrado.** Exige coorte brasileira com desfechos; nenhuma está disponível, e nenhuma calibração do FRAX em coorte brasileira foi publicada | seção 9 |

Em resumo: a ferramenta é internamente correta, é calibrada à epidemiologia brasileira publicada, usa evidência mais recente e mais informação que o FRAX, e é aberta. A superioridade clínica é uma hipótese bem fundamentada, não um fato medido.

## 2. Estrutura do modelo

Três desfechos concorrentes: fratura de quadril (Q), fratura maior não-quadril (N: coluna clínica, antebraço distal, úmero proximal) e morte (D). Para uma pessoa de sexo *s*, com fatores *x*, na idade *a*:

```
h_k(a | x) = h_k^pop(a, s) × R_k(a, x),      k ∈ {Q, N, D}
R_k(a, x)  = Π_j  m_jk(x_j, a) / E_jk(a),    E_jk(a) = Σ_v  p_j(v | a₀, s) · m_jk(v, a)
```

- `h_k^pop` é a taxa populacional brasileira (seção 3);
- `m_jk(v, a)` é a razão de taxas do fator *j* no nível *v* (seção 4);
- `a₀` é a idade na avaliação: *x* descreve a pessoa na linha de base e não é atualizado durante o horizonte;
- `p_j(v | a₀, s)` é a prevalência brasileira do nível *v* na idade da avaliação (seção 4.4);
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
R_k ← R_k × exp( −g_k(a)·y − g_k(a)²·σ²/2 ),     y = T − μ(a₀, s) + δ̄(a₀)
E_jk(a) = Σ_v p_j(v | a₀)·m_jk(v, a)·exp(−g_k(a)·δ_j(v))
```

- `g_k = ln(gradiente de risco por desvio-padrão)`;
- `μ` é a média do T-score na população brasileira de mesma idade e sexo, linear na idade entre 45 e 90 anos e constante fora desse intervalo;
- `δ_j(v)` é quanto o nível *v* do fator *j* desloca o T-score médio, e `δ̄ = Σ_j Σ_v p_j(v | a₀)·δ_j(v)`;
- `σ² = DP² − Var[δ(X)]` é a variância do T-score **condicional** aos fatores, obtida da variância marginal publicada (`DP` = 1,03 em mulheres e 1,09 em homens) pela lei da variância total.

`y` é a posição da pessoa em relação aos pares e é mantida constante ao longo dos 10 anos.

**Fatores não informados com DMO.** O T-score traz informação sobre os fatores que se associam à DMO (IMC, diabetes, fratura prévia, história parental, tabagismo). Por isso, um fator desses deixado em branco não pode simplesmente sair do produto: calcula-se a média de `Π m` sobre a distribuição conjunta dos fatores ausentes **dado o T-score** (regra de Bayes, soma exata sobre no máximo 80 combinações):

```
R_k = [Π_{j∈O} m_jk(x_j)/E_jk] · [Π_{j∈A} 1/E_jk] · [Σ_v w(v)·Π_{j∈A} m_jk(v_j)] · exp(−g_k·y − g_k²σ²/2)
w(v) ∝ Π_{j∈A} p_j(v_j) · exp( −(y − δ_O − δ_A(v))² / 2σ² )
```

com *O* os fatores informados, *A* os ausentes, e `δ_O`, `δ_A(v)` as somas dos respectivos deslocamentos. Fatores sem associação com a DMO (`δ = 0`) reduzem-se ao caso sem DMO.

### Refinamentos individuais

Dose de glicocorticoide, número de fraturas prévias e fratura recente por sítio foram publicados como razões de **probabilidade em 10 anos**, por idade na avaliação, em relação ao caso médio da categoria. São aplicados assim: multiplicam a probabilidade final (limitada a 95%), com a razão lida na idade da avaliação. Decisões deste modelo:

- **Piso de 1,0 para a recência.** Em idosos as razões publicadas ficam abaixo de 1 (por exemplo 0,73 para quadril recente em mulher de 90 anos) porque já embutem a morte precoce após a fratura. Reproduzi-las faria a tela mostrar que uma fratura recente "protege". Com o piso, a fratura recente nunca fica abaixo da fratura prévia não recente, e a interface avisa que o risco imediato é alto. O preço é superestimar um pouco a probabilidade em 10 anos nessas idades.
- **Número e recência não se multiplicam.** Vêm da mesma coorte e não foram estimados em conjunto; usa-se o maior dos dois.
- A mortalidade exibida não é ajustada pela fratura recente.
- Em horizontes menores que 10 anos (validação) a mesma razão é usada, o que subestima o efeito da recência, concentrado nos dois primeiros anos.

A discordância coluna–colo é razão de taxas e multiplica `R_N`; só é usada se o T-score do colo também for informado, e a diferença entre os dois sítios é limitada a ±3 unidades de T-score.

## 3. Epidemiologia brasileira

### 3.1 Mortalidade
IBGE, Tábua Completa de Mortalidade 2025 (40–89 anos; `μ = −ln(1−q)`); 90–110 anos pela forma da ONU (WPP 2024, Brasil) multiplicada por um fator que reproduz exatamente a esperança de vida aos 90 anos do IBGE. Gerador: `ferramentas/gerar_demografia.js`. A taxa da faixa aberta de 100 anos ou mais é usada como constante de 100 a 110 anos, o que cria um degrau de +16% (mulheres) e +28% (homens) aos 100 anos; só afeta quem é avaliado depois dos 90. A mortalidade regional difere da nacional em até ±8%; não há ajuste regional.

### 3.2 Incidência de fratura de quadril
Duas fontes independentes, que divergem:

| Fonte | Abrangência | Pontos fortes | Pontos fracos |
|---|---|---|---|
| **BRAVOS** (Albergaria 2022) — a base do FRAX Brasil 2023 | Belém, Vitória e Joinville, 2010–2012, 1.025 fraturas, hospitais públicos e privados | Verificação de casos; inclui setor privado | Três cidades; dados de 2010–12; poucos eventos acima de 85 anos |
| **SIH/SUS 2022** (Januário 2026) | Nacional, 55.643 internações em 2022 | Nacional e recente | Só o SUS (denominador: população dependente do SUS); internações e não pessoas; **não separa trauma de alta energia**, o que pesa em homens jovens: aos 40–44 anos a taxa masculina é 4 vezes a feminina |

O SIH dá taxas 20% a 60% maiores que o BRAVOS, sobretudo acima de 80 anos, e mostra aumento de 25,8% na taxa bruta entre 2008 e 2022. O padrão do FraturaBR é o **consenso** (média geométrica das duas curvas suavizadas); a metade da diferença logarítmica entre elas entra como incerteza da linha de base. O usuário pode escolher qualquer uma das três. Suavização e fechamento das faixas: `ferramentas/gerar_incidencia.js` (o fechamento reproduz exatamente as taxas publicadas de cada faixa do SIH).

**Abaixo de 50 anos** o SIH tem dados (40–44 e 45–49); o BRAVOS não, e sua curva é extrapolada com a forma da curva do SIH. Portanto, em homens com menos de 50 anos as duas curvas carregam o trauma de alta energia do SIH; dos 50 aos 54, só a do SIH e, por consequência, a de consenso. Nesses casos o risco pode estar superestimado, e a interface avisa.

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
| IMC | Harvey 2025 | Cinco categorias, interpoladas; valores fora de 15–38 kg/m² são tratados como o limite; entre 17 e 15 a razão segue a inclinação de 22 para 17 |
| Glicocorticoide, com dose | OMS 2007; Kanis 2004, 2011 | Sem meta-análise nova |
| Álcool ≥3 doses/dia | OMS 2007 | Sem meta-análise nova; sem ajuste da mortalidade |
| Diabetes tipo 2, com duração | Leslie 2018; Vilaca 2020 | **Não entra no FRAX**; sem a DMO o efeito aparente é menor |
| Nº de fraturas, sítio e recência | Kanis 2020, 2022 | Coorte única (Islândia) |
| Discordância coluna–colo | Leslie 2011 | Só para fraturas não-quadril |

### 4.2 Do "MOF" ao componente não-quadril
As meta-análises publicam a razão para fratura maior (que inclui o quadril). O modelo precisa da razão para o componente não-quadril. Se uma fração *w* das fraturas maiores das coortes é de quadril, `RR_MOF ≈ w·RR_Q + (1−w)·RR_N`, logo `RR_N = (RR_MOF − w·RR_Q)/(1−w)`, com *w* = 0,25. É uma aproximação: *w* varia com a idade e entre coortes. Onde ela produz um artefato, o valor é corrigido: três ou mais quedas em homens não podem ter razão menor que duas (1,93 → 2,03) e baixo peso com DMO não pode proteger (0,98 → 1,00). Na fratura prévia não se aplica, porque a fonte informa que a razão sem quadril é igual à global (1,80). Na artrite reumatoide usa-se a razão de MOF por idade, sem decompor.

### 4.3 Com e sem DMO
Parte do efeito de vários fatores passa pela DMO. Com T-score informado usam-se as razões ajustadas pela DMO; sem ele, as não ajustadas. Os dois modos são coerentes se, para cada fator, `m_com · exp(−g·δ) ≈ m_sem`. Os testes conferem isso fator a fator: diferença de até 12%, exceto no IMC (até 35%), cujas razões com e sem DMO vêm de conjuntos diferentes de coortes. Na população, a média do risco com DMO difere menos de 6% da média sem DMO.

O deslocamento `δ` do diabetes é a diferença média de T-score entre diabéticos e não diabéticos (+0,2 DP, Manitoba), e não o +0,59/+0,38 de Schwartz 2011, que é a diferença de T-score **para o mesmo risco**. O do tabagismo (−0,08) é o que concilia as razões com e sem DMO usadas.

### 4.4 Prevalências brasileiras (normalizador)
PNS 2019, ELSI-Brasil, BRAZOS, SPAH e Vigitel (tabagismo, IMC, diabetes, quedas, álcool, história parental); prevalência de fratura prévia por idade das coortes da meta-análise, coerente com BRAZOS e SPAH. Valores aproximados estão marcados `[APROX]` no arquivo de parâmetros. A prevalência afeta apenas o normalizador: errar a prevalência de um fator em 20% altera o risco em cerca de 0,2 × p × (RR − 1), em geral menos de 2%. Com DMO, a prevalência entra também na distribuição condicional dos fatores não informados.

A distribuição do T-score na população brasileira está ancorada no SPAH (São Paulo, ≥65 anos) com inclinações por idade de estudos brasileiros de referência; não existe amostra nacional de DMO. É a prevalência mais frágil do modelo (seção 9, item 4).

### 4.4 Versão conservadora
Se os efeitos publicados forem mais fracos no Brasil, o modelo principal exagera o risco de quem soma muitos fatores. A versão conservadora eleva todas as razões de **fratura** (fatores, DMO, coluna–colo e refinamentos) a 0,8, ou seja, efeitos 20% menores em escala log; as razões de morte não mudam. Os normalizadores `E_jk` são recalculados com as razões reduzidas, de modo que o Teorema 1 continua valendo (verificado nos testes) e só muda a dispersão do risco em torno da média.

O valor 0,8 é **julgamento, não estimativa**, fixado antes de qualquer dado de coorte. Na simulação ele custa pouco se os efeitos publicados valerem (Brier escalado do quadril 0,033 contra 0,034, cenário 1) e ajuda se forem 40% mais fracos, com fatores correlacionados e fragilidade não medida (0,018 contra 0,008, cenário 4). Os cenários foram criados por nós e não dizem qual situação é a brasileira. O resultado principal da calculadora continua a usar os efeitos publicados; a versão conservadora aparece no aviso exibido a partir de três fatores somados (limite também de julgamento) e na validação externa, como análise secundária pré-especificada.

## 5. Incerteza

Cada resultado traz um intervalo de 95% obtido por 300 simulações em que se sorteiam, simultaneamente:

- o logaritmo de cada razão de taxa de fratura (normal, erro-padrão derivado do IC publicado); no IMC, `ln(razão) × (1 + 0,15 z)`, comum às categorias;
- a incidência de base: no consenso, a meia distância entre as duas fontes; com uma só fonte, 10% em escala logarítmica (julgamento deste modelo);
- a razão fratura maior/quadril (20% em escala logarítmica sobre razão − 1);
- as razões de mortalidade: erro-padrão de 0,15 em escala log (0,30 no diabetes; 0,05 por DP de DMO; no IMC, `ln(razão) × (1 + 0,25 z)`). É julgamento deste modelo, mais largo que os IC publicados, para incluir a transposição para o Brasil;
- a média do T-score na população, com erro-padrão de 0,15 DP (julgamento deste modelo, pela extrapolação do SPAH para o Brasil).

**Não entram** no intervalo: a dose de glicocorticoide (a fonte não publica IC), o DP do T-score, os deslocamentos `δ` e as prevalências. O intervalo mede a imprecisão dos **insumos** listados; não mede o erro de **estrutura** (multiplicatividade, independência, transportabilidade dos efeitos para o Brasil). O intervalo verdadeiro é mais largo.

## 6. Resultados matemáticos

**Premissas.** (P1) Os efeitos dos fatores sobre cada taxa são multiplicativos. (P2) Na população de cada sexo e idade `a₀`, os fatores são independentes entre si. (P3) Dado *x*, o T-score na avaliação é normal com média `μ(a₀) + δ(x) − δ̄(a₀)`, `δ(x) = Σ_j δ_j(x_j)`, e variância `σ²` que não depende de *x*. Os teoremas 1 e 2 tratam de `R_k` antes dos refinamentos individuais.

### Teorema 1 — calibração populacional
*Seja X o perfil, na linha de base, de uma pessoa sorteada da população de sexo s e idade a₀. Sob P1–P2 (e P3 quando há DMO), para todo desfecho k e toda idade a = a₀ + t, t ≥ 0: `E[h_k(a | X)] = h_k^pop(a, s)`.*

*Prova (sem DMO).* `E[R_k(a)] = Π_j E[m_jk(X_j, a)]/E_jk(a) = 1`, pela independência (P2) e porque `E_jk(a)` é a média de `m_jk(·, a)` sob a mesma distribuição `p_j(· | a₀)` da qual X foi sorteado. ∎

*Prova (com DMO).* Por P3, dado *x*, `y = T − μ(a₀) + δ̄(a₀)` é normal com média `δ(x)` e variância `σ²`; logo `E[exp(−g·y) | x] = exp(−g·δ(x) + g²σ²/2)`, com `g = g_k(a)`. Assim `E[R_k(a) | x] = Π_j m_jk(x_j, a)·exp(−g·δ_j(x_j)) / E_jk(a)`. Tomando a esperança em *x* sob P2 e usando a definição de `E_jk` com DMO, `E[R_k(a)] = 1`. ∎

*Alcance.* O teorema vale para as **taxas**, na população definida pela linha de base. Não vale exatamente: (i) para a média das **probabilidades em 10 anos**, porque os de maior risco saem antes da população em risco; (ii) quando atuam o teto de 3 no multiplicador de mortalidade ou os limites do T-score (−5 a +3); (iii) depois dos refinamentos individuais. Os pisos de 1,0 (artrite reumatoide, quedas) não a afetam, pois entram também em `E_jk`. Nos testes, as razões médias ficam dentro de 2% (sem DMO) e 4% (com DMO), em `t` = 0, 5 e 9,5 anos.

### Teorema 2 — campo em branco é marginalização
*Sob P1–P2 (e P3 quando há DMO), a taxa calculada com um conjunto A de fatores não informados é a esperança da taxa sobre a distribuição populacional desses fatores, condicionada a tudo o que foi informado: `h_k(a | x_O) = E[h_k(a | x_O, X_A)]` sem DMO e `h_k(a | x_O, T) = E[h_k(a | x_O, X_A, T) | x_O, T]` com DMO.*

*Prova.* Sem DMO, X_A é independente de x_O e `E[Π_{j∈A} m_jk(X_j)/E_jk] = 1`. Com DMO, só `Π_{j∈A} m_jk(X_j)` depende de X_A depois de fixados x_O e T; sua esperança é `Σ_v P(X_A = v | x_O, T)·Π m_jk(v_j)`, e por Bayes, P2 e P3, `P(X_A = v | x_O, T) ∝ Π p_j(v_j)·exp(−(y − δ_O − δ_A(v))²/2σ²)`, que são os pesos `w(v)` da seção 2. Para um fator com `δ_j ≡ 0` o peso não depende de `v_j` e a esperança de `m_jk` é `E_jk`, que se cancela. ∎

*Corolário.* Pela lei da esperança total, o Teorema 1 continua valendo com qualquer conjunto de campos em branco.

Consequência prática: "não sei" é tratado como "média das pessoas com os mesmos dados informados", não como "não". No FRAX, um campo deixado em "não" reduz o risco abaixo da média. As exceções são as do Teorema 1 (na mortalidade, o teto de 3). Deixar o **próprio T-score** em branco usa as razões sem DMO; aí a coerência é aproximada (seção 4.3).

*Verificação.* Um teste refaz a conta por Bayes direto, sobre perfis completos, e obtém a mesma taxa com erro relativo menor que 10⁻⁹.

### Teorema 3 — correção e limites do integrador
*Sejam λ ≥ 0 e μ ≥ 0 as taxas e h > 0 o passo. Considere o esquema de `src/motor.js`, que divide o horizonte em passos de tamanho h, toma as taxas no ponto médio de cada passo e soma `S·λ/(λ+μ)·(1−e^{−(λ+μ)h})`. Então: (a) o resultado é exato se as taxas são constantes em cada passo; (b) para taxas duas vezes diferenciáveis o erro é O(h²); (c) `0 ≤ P ≤ 1` e `P_fratura + P_morte sem fratura + P_livre = 1`; (d) P é não decrescente em λ e não crescente em μ.*

*Prova.* (a) Com taxas constantes no passo, o tempo até o primeiro evento é exponencial de taxa λ+μ e o evento é fratura com probabilidade λ/(λ+μ); a fórmula do passo é a integral exata, e a sobrevivência livre de eventos se atualiza por `e^{−(λ+μ)h}`. (b) A regra do ponto médio aproxima `∫λ` e `∫μ` em cada passo com erro local O(h³); somando 10/h passos, O(h²). (c) Cada passo reparte `S·(1−e^{−(λ+μ)h})` entre fratura e morte, em proporções que somam 1; por indução a soma dos três termos é 1 e cada um é não negativo. (d) Escreva `P_fratura = 1 − P_livre − P_morte`. A função `(1−e^{−Λh})/Λ` é decrescente em Λ = λ+μ; logo, aumentar λ em um passo reduz a parcela de morte daquele passo, `μ·(1−e^{−Λh})/Λ`, reduz a sobrevivência que chega aos passos seguintes (e com ela todas as parcelas de morte posteriores) e reduz `P_livre`; portanto `P_fratura` aumenta. Para μ o argumento é direto: aumentar μ em um passo reduz a parcela de fratura daquele passo, `λ·(1−e^{−Λh})/Λ`, e a sobrevivência dos seguintes. ∎

*Verificação.* Forma fechada com taxas constantes; convergência com taxas de Gompertz (razão de erros ≈ 4 ao dividir h por 2; erro < 2×10⁻⁶ com passo de 0,125 ano); microssimulação de 400.000 trajetórias.

*No modelo.* As taxas populacionais são constantes em cada ano de idade (funções em degrau). Com idade inteira os degraus coincidem com os limites dos passos e só a parte suave (razões de risco) contribui com erro O(h²); com idade fracionária, o passo que contém um degrau contribui com erro O(h). A calculadora usa passo de 0,25 ano; as simulações do intervalo e o benchmark, 0,5 ano.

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

`node --test "testes/*.test.js"` (Node.js 22 ou superior) — 33 testes: calibração da versão conservadora e inclinação de calibração; integrador (forma fechada, convergência, microssimulação, monotonicidade); Teorema 1 com e sem DMO, também 5 e 9,5 anos após a avaliação; Teorema 2 com DMO contra uma conta independente; T-score sintético com a média e o DP publicados; coerência entre probabilidades e com a morte; monotonicidade da probabilidade para sete fatores e das **taxas** para todos, inclusive artrite reumatoide e diabetes; fratura recente e razões publicadas; coerência de cada fator com e sem DMO; validação de entrada, avisos e intervalo de incerteza; e estatística da validação externa (censura com empates, identidade exata entre a ponderação pela censura e Aalen–Johansen, códigos de sexo, exclusão de linhas).

Testes assim verificam o código contra as próprias premissas; não substituem dados de pacientes.

**Efeito competitivo.** Um fator pode aumentar a taxa de fratura e, ainda assim, pouco alterar ou até reduzir a probabilidade em 10 anos em idades muito avançadas, porque também aumenta a morte. Isso ocorre com artrite reumatoide a partir de cerca de 80 anos (0,98 vez aos 80 e 0,89 aos 90 em mulheres, no benchmark, seção 3) e com tabagismo aos 90. Não significa proteção. A calculadora compara o resultado com e sem cada fator informado (quedas: também com cada número menor; IMC: com 22 kg/m²) e avisa na tela quando a probabilidade cai sem que a taxa de fratura caia.

Varredura de 40 a 95 anos, um fator por vez, demais ausentes, sem DMO e com T-score −2, menor razão de probabilidades encontrada: artrite reumatoide 0,83 (mulheres a partir de 71 anos) e 0,91 (homens a partir de 73); tabagismo 0,87 (mulheres com DMO a partir de 82) e 0,99 (homens com DMO a partir de 89); IMC 17 com DMO 0,90 (homens a partir de 82); quedas em mulheres: 0,91 com duas (a partir de 84) e 0,96 com três ou mais (a partir de 90). Nos demais fatores não ocorre.

Nas quedas, parte do efeito está na própria fonte: em Kanis 2023, aos 85 e 90 anos, a razão com duas quedas (1,10 para fratura maior) é menor que com uma (1,15 e 1,14), porque a mortalidade sobe de 1,05 para 1,54 entre uma e duas quedas. Lá, porém, duas quedas nunca ficam abaixo de nenhuma: aos 90 anos, as razões publicadas são 1,10 com duas quedas e 0,94 sem quedas. No FraturaBR ficam, em mulheres muito idosas, porque o modelo também atenua com a idade o efeito das quedas sobre a fratura, e não há valor publicado de mortalidade por idade para atenuá-la do mesmo modo. Nesse grupo, o resultado com duas ou mais quedas provavelmente está subestimado.

O diabetes também aumenta a morte, mas, com a razão de mortalidade decrescente com a idade, a probabilidade sobe em todas as combinações testadas de sexo, idade (60 a 90 anos) e duração. Com DMO, o fator multiplica a probabilidade por 1,2 a 1,5 (fratura maior) e 1,6 a 1,7 (quadril); em Manitoba, a razão observado/previsto pelo FRAX nos diabéticos, dividida pela dos não diabéticos, foi 1,15 e 1,58 (1,85/1,17). A concordância é só uma checagem de coerência, porque Manitoba é a fonte das razões de risco usadas.

## 8. Benchmark

`node benchmark/executar.js` gera `benchmark/RESULTADOS.md`. Cinco partes:

1. **Conferência dos comparadores.** Garvan reproduz o caso de teste do apêndice original. O QFracture-2012 foi portado do código aberto, com todos os coeficientes conferidos com o código C, mas sem conferência contra o executável original.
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
6. **Independência e multiplicatividade** (P1–P2): os fatores coexistem (o cenário 4 do benchmark mede o impacto) e interações além da idade não foram modeladas. Em perfis com muitos fatores o risco pode estar exagerado; a calculadora avisa e mostra o resultado da versão conservadora (seção 4.4).
7. **Refinamentos** (dose, número, sítio e recência) vêm de coortes únicas; em Manitoba, parte deles não se confirmou. O piso de 1,0 na recência é decisão deste modelo.
8. **Mortalidade**: as razões de mortalidade vêm de fontes distintas; há teto de 3 para o produto. A das quedas não varia com a idade (seção 7). A do diabetes cai com a idade (2,6 até 56 anos; 1,80 aos 68; 1,0 a partir dos 86), combinando o nível de um consórcio de países ricos com a inclinação etária da Cidade do México; não há estimativa brasileira por idade, e se a mortalidade do diabético brasileiro for próxima da mexicana (3,1 aos 60–74 anos), a probabilidade de fratura está superestimada nele. Álcool não ajusta a morte.
9. **Não incluídos**: TBS (algoritmo oficial proprietário), comprimento do eixo do quadril, causas de osteoporose secundária além das listadas, tratamento em curso (como no FRAX, o modelo destina-se a pessoas não tratadas), menopausa precoce.
10. **Idades**: 40 a 95 anos; abaixo de 50 anos o BRAVOS e a razão fratura maior/quadril são extrapolados (o SIH tem dados), e em homens até cerca de 55 anos a incidência hospitalar inclui trauma de alta energia (seção 3.2).
11. **Limiares de tratamento**: os limiares brasileiros publicados foram derivados com o FRAX e não se transferem; os da ferramenta ficam recolhidos na tela, reaplicam o método NOGG a este modelo e não foram validados nem avaliados quanto a custo-efetividade.

## 10. Aspectos regulatórios e de uso

Software que calcula risco para apoiar decisão clínica pode ser enquadrado como dispositivo médico (ANVISA, RDC 657/2022). Esta versão é material de pesquisa e ensino. Antes de uso assistencial rotineiro são necessários validação em coorte brasileira e avaliação regulatória.

## 11. Como validar de verdade

O caminho mais curto: aplicar o FraturaBR e o FRAX aos dados individuais do SPAH e de Santa Maria-RS (que já têm fatores de risco e fraturas incidentes) ou a registros de densitometria ligados ao SIH e ao SIM. Métricas: razão observado/esperado com Aalen–Johansen, curva de calibração, índice C com risco competitivo, Brier ponderado e curva de decisão, conforme TRIPOD+AI. O código do benchmark está pronto para receber esses dados.

## 12. Referências principais

A lista completa está em `docs/REFERENCIAS.md`. Cada parâmetro cita sua fonte em `src/dados/parametros.js`; as fontes de demografia e incidência estão nos scripts de `ferramentas/` e as dos comparadores, nos arquivos de `benchmark/comparadores/`. As notas completas da revisão de literatura não são distribuídas porque contêm trechos longos de publicações protegidas por direito autoral.
