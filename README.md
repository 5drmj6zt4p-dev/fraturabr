# FraturaBR

Calculadora aberta da probabilidade de fratura em 10 anos (quadril e fratura osteoporótica maior) para a população brasileira, com risco competitivo de morte, construída apenas com literatura publicada.

> **Ferramenta de pesquisa, ainda não validada em pacientes.** Não há, até o momento, coorte brasileira com desfechos que permita afirmar que ela prevê melhor que o FRAX em pessoas reais. Não é dispositivo médico registrado na ANVISA e não deve, sozinha, definir tratamento. Leia `docs/METODOS.md`, seções 1 e 9.

## Usar

Abra `index.html` no navegador. Funciona offline, sem instalação; nenhum dado sai do computador.

## O que ela faz de diferente do FRAX

| | FRAX Brasil (2023) | FraturaBR |
|---|---|---|
| Código e coeficientes | Fechados | Abertos (MIT), cada número com a fonte |
| Incidência de quadril | BRAVOS, 3 cidades, 2010–12 | BRAVOS e SIH/SUS 2022 (nacional), com a divergência entre elas declarada |
| Mortalidade | ONU 2015–19 | IBGE 2025 |
| Razões de risco | Meta-análises de 2004–2007 | Meta-análises de 2023–2026, quando existem |
| Quedas, diabetes tipo 2 | Não entram | Entram (número de quedas; duração do diabetes) |
| Dose de corticoide, número e recência de fraturas, coluna × colo | Só em ajustes externos ou pagos | Embutidos |
| Campo não respondido | Tratado como "não" | Tratado como a média da população |
| Incerteza do resultado | Não informa | Intervalo de 95% |

## O que está provado e o que não está

- **Provado e testado:** o cálculo com risco competitivo; a calibração das taxas individuais à incidência e à mortalidade brasileiras; o tratamento de dados ausentes.
- **Provado sob condição:** usar mais informação melhora a previsão *se* os efeitos publicados valerem para brasileiros.
- **Não demonstrado:** superioridade sobre o FRAX em pacientes reais.

## Benchmark (resumo)

`node benchmark/executar.js` → `benchmark/RESULTADOS.md`. Populações sintéticas de 60 mil brasileiros sob cinco cenários; fratura de quadril, razão previsto/observado (ideal 1,00) e AUC:

| Cenário | FraturaBR com DMO | Modelo com as perguntas do FRAX, com DMO* | Garvan | QFracture-2012 |
|---|---|---|---|---|
| 1. Premissas do modelo (circular: mede o teto) | 1,00 · 0,841 | 0,81 · 0,831 | 3,12 · 0,817 | 1,71 · 0,774 |
| 2. Incidência real = BRAVOS | 1,17 · 0,844 | 0,96 · 0,840 | 3,61 · 0,820 | 1,98 · 0,779 |
| 3. Incidência real = SIH/SUS 2022 | 0,85 · 0,853 | 0,69 · 0,845 | 2,62 · 0,834 | 1,44 · 0,791 |
| 4. Efeitos mais fracos, fatores correlacionados | 0,99 · 0,799 | 0,78 · 0,790 | 2,94 · 0,780 | 1,68 · 0,769 |
| 5. Adverso: quedas e diabetes sem efeito real | 0,94 · 0,804 | 0,77 · 0,806 | 2,91 · 0,785 | 1,60 · 0,762 |

\* Não é o FRAX (algoritmo fechado): é o mesmo motor restrito às perguntas do FRAX e à incidência do BRAVOS.

Leitura honesta: (1) Garvan e QFracture, sem recalibração, superestimam o risco no Brasil em todos os cenários; (2) a escolha da incidência de base pesa mais que qualquer refinamento — se o BRAVOS estiver certo, o padrão do FraturaBR superestima em 17%; se o SIH estiver certo, quem usa o BRAVOS subestima em 31%; (3) o ganho de discriminação com os fatores extras é pequeno (cerca de 0,01 de AUC) e desaparece se esses fatores não tiverem efeito real (cenário 5). O relatório traz ainda a comparação com valores publicados do FRAX e a checagem contra as coortes SPAH e Santa Maria-RS.

## Estrutura

```
index.html                 calculadora
src/motor.js               integração com risco competitivo
src/modelo.js              modelo (taxas individuais, incerteza, limiares)
src/populacao.js           população sintética brasileira
src/dados/                 demografia, incidência e parâmetros (com as fontes)
ferramentas/               scripts que geram os dados a partir de dados_fonte/
testes/                    node --test "testes/*.test.js"  (15 testes)
benchmark/                 comparadores, métricas, execução e resultados
docs/METODOS.md            métodos, provas matemáticas e limitações
validacao/                 validação externa com dados individuais de coortes
```

## Licença

MIT (ver `LICENSE`). Exceção: o comparador QFracture-2012 do benchmark deriva de código da ClinRisk Ltd. e está sob LGPL-3.0, com o aviso exigido no cabeçalho. FRAX, QFracture e Garvan são nomes de seus respectivos titulares; este projeto é independente.

## Validação externa

A ferramenta precisa ser testada em coortes brasileiras com fraturas incidentes. `validacao/validar_coorte.js` recebe uma planilha anonimizada (uma linha por participante) e produz calibração, AUC e Brier com risco competitivo, para o FraturaBR e para o FRAX quando seus valores estiverem na planilha. O programa roda localmente e só gera tabelas agregadas, de modo que os responsáveis por uma coorte podem executá-lo sem transferir dados. Ver `validacao/PEDIDO_DE_DADOS.md`. Grupos com dados desse tipo são bem-vindos: abra uma *issue* neste repositório.

## Contribuir

Correções de dados, novas fontes e críticas ao método são bem-vindas por *issues* e *pull requests*. Cada parâmetro deve vir com a referência e, de preferência, a tabela de origem.
