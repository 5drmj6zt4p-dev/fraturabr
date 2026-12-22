# Pedido de dados para validação externa — minuta

Os dados individuais das duas coortes brasileiras com fraturas incidentes não estão em repositório público.

- **Santa Maria-RS** (Copês, Comim, Barrios, Premaor. Arch Osteoporos 2021;16:126; de Oliveira et al. 2025;20:6): a seção "Data availability" do artigo informa que as planilhas podem ser solicitadas aos autores. É o caminho mais curto. Contato: autora correspondente indicada no artigo (Universidade Federal de Santa Maria / UFMG).
- **SPAH** (Domiciano et al. Osteoporos Int 2014 e 2021; Freitas et al. Arch Osteoporos 2024;19:59): sem declaração de disponibilidade localizada. Contato: Disciplina de Reumatologia da Faculdade de Medicina da USP (autores correspondentes dos artigos de 2021 e 2024).

## O que pedir (mínimo, sem identificação)

Uma linha por participante, sem nome, documento, endereço ou datas completas:

| Coluna | Conteúdo |
|---|---|
| sexo, idade, peso e altura (ou IMC) | linha de base; sexo escrito como mulher/homem ou feminino/masculino |
| fratura_previa, parental, tabagismo, alcool, artrite_reumatoide, glicocorticoide, diabetes | 0/1 |
| quedas | número no ano anterior (0, 1, 2, 3 ou mais) |
| tscore_colo, tscore_coluna | quando houver densitometria |
| tempo_anos | da linha de base até o primeiro evento ou o fim do seguimento |
| evento | 0 = sem evento; 1 = quadril; 2 = outra fratura maior; 3 = morte |
| tempo_quadril, evento_quadril (opcionais) | tempo até a fratura de quadril, a morte ou o fim do seguimento, ignorando outras fraturas; 0 = sem evento, 1 = quadril, 3 = morte. Sem elas, quem teve antes outra fratura maior é censurado nessa data na análise do quadril |
| frax_maior, frax_quadril | os valores do FRAX já calculados pelos autores (%), com a indicação de qual versão do FRAX Brasil foi usada |

Os valores do FRAX já existem nas planilhas dos dois grupos (foram publicados em forma agregada); não é preciso consultar o site do FRAX.

## Minuta de mensagem

> Assunto: Pedido de dados anonimizados da coorte [nome] para validação externa de calculadora aberta de risco de fratura
>
> Prezada Dra./Prezado Dr. [nome],
>
> Desenvolvo uma calculadora aberta e gratuita de probabilidade de fratura em 10 anos calibrada à população brasileira, construída apenas com literatura publicada (código e métodos integralmente disponíveis). Ela ainda não foi validada em pacientes. A sua coorte é uma das duas no país com fraturas incidentes e fatores de risco medidos na linha de base.
>
> Gostaria de solicitar os dados individuais anonimizados descritos na lista anexa, ou, se preferir não compartilhá-los, que o programa de validação (um único arquivo, que roda localmente e produz apenas tabelas agregadas) seja executado pela sua equipe. Em qualquer dos casos, proponho coautoria na publicação dos resultados, quaisquer que sejam, inclusive se a calculadora tiver desempenho inferior ao do FRAX.
>
> Comprometo-me a usar os dados apenas para essa validação, a não redistribuí-los e a submeter o projeto ao comitê de ética que for indicado.
>
> Atenciosamente,
> [nome, instituição, contato]

## Antes de pedir

- Verificar a necessidade de aprovação por Comitê de Ética em Pesquisa (uso secundário de dados) e de termo de compartilhamento compatível com a LGPD.
- A alternativa "os autores rodam o programa" dispensa a transferência de dados: `node validacao/validar_coorte.js planilha.csv 3` gera só o relatório agregado.

## Plano de análise, definido antes de receber os dados

Vale a versão do repositório publicada antes do recebimento da planilha (0.3.0 ou posterior, identificada pelo commit). O modelo não será alterado com base nos dados e depois apresentado como validado neles.

- **Análise principal:** fratura maior; modelo principal, com DMO quando disponível, base consenso; razão observado/esperado (Aalen–Johansen) e IC95%.
- **Secundárias:** inclinação de calibração (1 = ideal; abaixo de 1 = efeitos exagerados), AUC e Brier; fratura de quadril; comparação com o FRAX; bases BRAVOS e SIH; e **versão conservadora**, com os efeitos de fratura 20% menores (`docs/METODOS.md`, seção 4.4).
- **Horizonte:** 3 anos.
- **Publicação:** todos os resultados acima, favoráveis ou não. A escolha futura entre a versão principal e a conservadora exigirá confirmação em outra coorte.

Com cerca de 40 eventos, a inclinação terá intervalo largo e provavelmente não bastará, sozinha, para escolher entre as duas versões.

## O que esperar do resultado

Santa Maria tem cerca de 9 fraturas de quadril e 41 fraturas maiores; o SPAH, 9 de quadril e cerca de 100 fraturas osteoporóticas (a maioria vertebrais radiográficas). Com esses números é possível medir a calibração da fratura maior com precisão razoável, mas **não** distinguir as calculadoras quanto ao quadril nem detectar diferenças de AUC menores que cerca de 0,08. Uma resposta conclusiva exigiria ligar registros de densitometria ao SIH e ao SIM, com milhares de eventos.
