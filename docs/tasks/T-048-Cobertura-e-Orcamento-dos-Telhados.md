# T-048 — Cobertura e orçamento dos telhados

**Tipo** — Implementação

**Resumo** — Identifique a cobertura de cada telhado e estime cobertura e estrutura com preços por m² no Orçamento, usando a área inclinada com beirais e incluindo os custos e pendências no relatório PDF.

**Execução** — Verificada

**Data de execução** — 2026-12-01

**Aceite manual** — Confirmado pelo solicitante em 2026-12-01

## Alteração e limites

Especificação solicitada em 2026-12-01 após definição da proposta. O solicitante confirmou o uso da área inclinada com beirais para cobertura e estrutura, com preços editados no Orçamento, e pediu somente a criação desta task, sem implementação. A aprovação da proposta não constitui aceite manual da funcionalidade nem autorização de implementação, commit, push ou publicação.

Estender os telhados existentes com identificação da cobertura e dois preços por m² independentes, próprios de cada telhado. Apresentar os custos de cobertura e estrutura na tela Orçamento e no seu relatório PDF. Entregar no aplicativo existente, reutilizando seus padrões de edição, pendências e totais.

Não incluir quantitativos por unidade de telha/painel, dimensões comerciais, rendimento, perdas, compra ou catálogo administrativo de produtos/preços. Não desenhar, gerar, dimensionar ou quantificar peças da estrutura, definir apoios/espaçamentos ou recomendar materiais e inclinações. Não acrescentar automaticamente mão de obra, frete, fixações ou acessórios. Cada preço por m² representa o escopo informado pelo usuário para sua parcela.

### Referências e contratos responsáveis

- [PRD](../Ecovit-PRD.md): RF-11 e RF-25, orçamento e telhados.
- [T-046 — Modo Telhado](T-046-Modo-Telhado.md): geometria e edição vigentes, incluindo os ajustes posteriores documentados.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md): superfícies das águas e extensão pelos beirais; documentar a derivação da área inclinada antes de implementar o cálculo.
- [Quantitativos](../arquitetura/Quantitativos.md): projeções financeiras, arredondamento, parcialidade e integração dos totais.
- [Editor e interação](../arquitetura/Editor-e-Interacao.md) e [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md): propriedades, formulários e navegação para pendências.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md) e [Persistência e compatibilidade](../arquitetura/Persistencia-e-Compatibilidade.md): confirmação, salvamento, cópias, formato e transporte cliente/API.
- [T-041 — Pendências do Orçamento](T-041-Pendencias-do-Orcamento.md) e [T-038 — Relatório de Orçamento em PDF](T-038-Relatorio-de-Orcamento-em-PDF.md): integração com os fluxos existentes.

Na etapa de especificação, os contratos vigentes foram preservados. Na implementação autorizada em 2026-12-01, as regras foram atualizadas nos documentos responsáveis, preservando IDs e evidências anteriores; a extensão usa formato 42.

## Identificação da cobertura

Adicionar às propriedades de cada telhado um grupo **Cobertura**:

| Campo | Comportamento |
|---|---|
| Tipo | Seleção entre cerâmica, sanduíche, fibrocimento, metálica simples e outra. Inicialmente não informado. |
| Modelo/descrição | Texto opcional para identificação, como Colonial, produto ou fabricante. Não exige cadastro prévio. |

Permitir voltar o tipo ao estado não informado. A opção outra não torna a descrição obrigatória. Descrição admite até 160 caracteres após remoção dos espaços nas extremidades, conforme o padrão de descrições orçamentárias; texto vazio equivale a ausência. Trocar ou limpar o tipo preserva a descrição opcional e os preços. Identificar explicitamente o tipo não informado na tela e no PDF.

Não colocar campos financeiros nesse grupo. Escolher ou alterar tipo/descrição não modifica geometria, inclinação ou preços. A identificação não determina consumo, composição estrutural ou adequação construtiva.

Reutilizar a confirmação conjunta das propriedades do telhado e seus comportamentos de prévia/cancelamento. Preços permanecem editáveis somente no Orçamento, pelo fluxo de confirmação existente nessa tela.

## Área para cobertura e estrutura

Usar, para ambas as parcelas, a soma das áreas inclinadas das águas do telhado confirmado, incluindo toda a extensão dos beirais. Não usar somente a projeção horizontal ou somente a base sem beirais.

A derivação deve partir das mesmas superfícies geométricas da planta/perfil, incluindo uma, duas e quatro águas, base quadrada e beirais assimétricos. Alterações confirmadas em dimensões, inclinação ou beirais atualizam a área e os custos; rascunhos não alteram o orçamento confirmado. A consulta independe da câmera e da composição de alvenaria.

Telhados independentes sobrepostos são contabilizados integralmente, cada um uma vez. Não descontar interseções nem fundir suas superfícies automaticamente. Altura de referência e cota do pavimento não acrescentam área por si mesmas.

Na convenção atual, todas as águas de um telhado têm a mesma inclinação e suas projeções particionam o retângulo externo. A área inclinada equivale à área horizontal desse retângulo multiplicada por sqrt(1 + s²), com s igual à inclinação percentual dividida por 100. A derivação no Caderno Técnico deve explicitar essa equivalência com a soma das superfícies, inclusive em quatro águas com beirais assimétricos. A raiz pode produzir valor irracional: não exigir área inteira/exata em m² nem arredondá-la para duas casas antes dos custos. Definir precisão numérica e limites coerentes com o arredondamento monetário, sem reutilizar a escala inteira de área horizontal como se representasse exatamente a área inclinada.

Exemplo de referência: base de 4 × 3 m, beirais de 0,50 m nos quatro lados e inclinação de 20% resultam em projeção de 20 m² e área inclinada de aproximadamente 20,39607805 m². Cobertura a R$ 100/m² custa R$ 2.039,61; estrutura a R$ 50/m² custa R$ 1.019,80; subtotal R$ 3.059,41. O tipo e a direção das águas não alteram essa área para os mesmos parâmetros externos na convenção vigente. Não aplicar margem de perdas adicional.

## Seção Telhados no Orçamento

Apresentar cada telhado identificado por nome e pavimento, de forma distinguível mesmo com nomes iguais, com:

| Informação | Origem |
|---|---|
| Tipo e modelo/descrição da cobertura | Identificação configurada nas propriedades |
| Área inclinada com beirais (m²) | Geometria confirmada |
| Preço da cobertura (R$/m²) | Informado no Orçamento, próprio do telhado |
| Custo da cobertura (R$) | Área × preço da cobertura |
| Custo da estrutura por área (R$/m²) | Informado no Orçamento, próprio do telhado |
| Custo da estrutura (R$) | Mesma área × custo da estrutura por área |
| Subtotal do telhado (R$) | Soma das duas parcelas, com indicação de parcialidade quando pertinente |

Os dois preços são independentes e começam não informados. Permitir valores não negativos com até duas casas decimais, seguindo os padrões vigentes de entrada monetária, erros de campo e limites seguros. Zero é um valor válido e explícito; vazio não equivale a zero. Limpar um preço confirmado volta a deixá-lo pendente. Não consultar ou incorporar referências administrativas.

Preços seguem Enter/perda de foco e operação budget do formulário vigente, com prévia válida sem escrita; entrada inválida permanece rascunho com erro e não apresenta o custo anterior como atual. Confirmar parte do documento corrente e modifica somente o campo do telhado identificado. Respeitar bloqueios de processamento/somente leitura e recuperação de salvamento. Durante processamento que altera dados, não apresentar derivados anteriores como atuais; durante salvamento exclusivo de preços, conservar a consulta conforme o contrato existente. Composição de alvenaria ausente ou desatualizada, por si só, não impede calcular a parcela dos telhados a partir de sua intenção confirmada; os demais grupos conservam suas próprias regras de disponibilidade.

Calcular com a área anterior ao arredondamento de apresentação. Arredondar cada custo de cobertura/estrutura a centavos e somar essas parcelas para obter subtotais conciliáveis. Não multiplicar o preço pela área já arredondada na tela. Manter limites numéricos seguros e informar impossibilidade de calcular uma parcela sem apresentar custo incorreto.

Ausência de tipo de cobertura gera pendência de identificação, sem impedir custos quando área e preços estiverem disponíveis. Descrição vazia é válida e não gera pendência. Preço ausente impede somente sua parcela; preservar área e custos conhecidos e indicar subtotal parcial, sem tratar parcela desconhecida como gratuita. Encaminhar cada pendência ao campo correspondente pelo padrão da T-041.

Pendências de identificação e financeiras são distintas: tipo ausente não torna um custo conhecido financeiramente parcial nem bloqueia a exportação, mas permanece registrado. Com uma parcela financeira desconhecida, uma eventual soma dos valores conhecidos deve ser identificada como parcial; com ambas desconhecidas, não apresentar zero como subtotal. O subtotal completo dos telhados e o total geral completo ficam indisponíveis enquanto houver preço ausente, entrada financeira inválida ou limite numérico que impeça uma parcela, preservando os custos conhecidos das demais parcelas. Arredondar meio centavo para cima, como nos custos existentes; verificar também os limites seguros das somas globais.

Localizar preço abre o grupo/linha correspondente no próprio Orçamento, independentemente do filtro atual, e foca o campo. Localizar tipo encerra o Orçamento, ativa o pavimento e o modo Telhado, seleciona o telhado por identidade, abre Propriedades e foca Tipo de cobertura. Respeitar as guardas de rascunho e confirmações em andamento; cancelar uma guarda preserva o contexto. Navegação não confirma ajustes automaticamente nem cria histórico. Reavaliar o alvo no documento corrente; telhado removido ou pendência já resolvida não pode direcionar a outro elemento de mesmo nome. Somente leitura permite consulta ao destino, sem habilitar edição; falhas sem campo corrigível levam à seção, sem foco fictício.

Somar cobertura e estrutura uma única vez ao total do Orçamento, identificando-as como parcelas dos telhados e preservando os demais grupos. Filtros seguem o contrato existente e não alteram o total global. Projeto sem telhados não gera pendências ou custos fictícios desse grupo.

O relatório PDF do Orçamento inclui todos os telhados da revisão capturada, com identificação, área, preços, parcelas, subtotais e pendências coerentes com a tela. Reutilizar o fluxo de geração existente; esta task não altera a exportação de desenhos ou cria exportação gráfica de telhados.

Manter as garantias da T-038: aguardar somente confirmações locais já disparadas, exigir resolução de rascunhos inválidos/pendentes antes da captura e capturar documento e estado de salvamento juntos, sem confirmar outros rascunhos ou aguardar a rede por iniciativa da exportação. Edições posteriores não alteram o relatório capturado. Custos e pendências usam a mesma projeção na tela e no PDF; consulta/exportação não incorpora preços nem modifica o documento.

## Estado e compatibilidade

Salvar somente identificação e preços informados; área e custos são derivados. Edições confirmadas participam de desfazer/refazer e salvamento, respeitando somente leitura, processamento e falhas existentes. Alterações financeiras ou de identificação não recalculam a composição da alvenaria.

Aplicar parâmetros geométricos ou identificação no painel deve preservar os preços atuais do telhado, inclusive quando o formulário foi aberto antes da edição financeira. Alterar um preço preserva geometria, identificação e o outro preço. Giro, movimento e redimensionamento conservam os novos campos. Prévia geométrica válida usa os dados atuais de identificação/preços sem gravá-los novamente; cancelamento não restaura uma cópia antiga dessas informações. A implementação deve integrar os dados aos caminhos existentes de criação, formulário, operações e leitor compartilhado, sem substituir o registro completo por uma reconstrução que descarte campos.

Duplicação de telhado, cópia de pavimento, cópia de projeto, reabertura e arquivo nativo preservam os novos dados sem compartilhar estado editável entre entidades. Remover telhado/pavimento retira suas parcelas e pendências; desfazer restaura os dados e valores correspondentes.

Projetos e telhados anteriores conservam a geometria e iniciam sem identificação/preços presumidos. Adequar o leitor compartilhado, a versão do formato e a validação cliente/API segundo o contrato vigente, sem persistir projeções ou resultados financeiros derivados.

## Critérios de aceite

- [x] **A01** — Propriedades oferecem os cinco tipos de cobertura e descrição opcional por telhado, sem campos orçamentários, preservando geometria, preços e confirmação/cancelamento existentes.
- [x] **A02** — Cobertura e estrutura usam a mesma área inclinada com beirais, coerente com as superfícies de uma, duas e quatro águas, incluindo beirais assimétricos; telhados sobrepostos permanecem independentes e contabilizados integralmente.
- [x] **A03** — Orçamento identifica cada telhado e permite editar seus dois preços por m² independentemente, com valores ausentes distintos de zero, validação de entradas e preservação do confirmado em cancelamento/falha.
- [x] **A04** — Custos usam a área sem arredondamento de apresentação, parcelas arredondadas a centavos e subtotais conciliáveis; alterações confirmadas de geometria atualizam os derivados sem depender da câmera ou da composição de alvenaria.
- [x] **A05** — Tipo ausente e preços ausentes geram pendências com acesso aos campos pertinentes; ausência de descrição não gera pendência, custos conhecidos são preservados e parcelas desconhecidas não aparecem como gratuitas.
- [x] **A06** — Totais incluem cada parcela uma vez, preservam os demais grupos e os filtros vigentes, distinguem parcialidade e tratam projeto sem telhados sem pendências fictícias.
- [x] **A07** — PDF do Orçamento apresenta identificação, área, preços, parcelas, subtotais e pendências de todos os telhados, coerentes com a revisão capturada e os comportamentos existentes de geração.
- [x] **A08** — Salvamento, reabertura, histórico, duplicações, cópias, exclusão/restauração, arquivo nativo e transporte cliente/API preservam os novos dados com independência; projetos anteriores mantêm a geometria e não recebem tipo ou preços presumidos.
- [x] **A09** — Identificação incompleta é distinguida de custo incompleto; soma conhecida não se apresenta como total completo, ambos os custos ausentes não viram zero e limites de parcelas/somas preservam valores independentes. O exemplo numérico de área e custos é respeitado com arredondamento de meio centavo para cima.
- [x] **A10** — Localizar pendência leva ao preço no Orçamento ou ao tipo nas propriedades do telhado correto, atravessando filtro/modo/pavimento quando necessário e respeitando guardas, somente leitura e alvo removido/resolvido, sem escrita por navegação.
- [x] **A11** — Aplicar geometria/identificação preserva preços atuais e editar um preço preserva os demais dados, inclusive com formulário previamente aberto; giro, movimento, redimensionamento e cancelamento não descartam nem restauram versões antigas dos novos campos.
- [x] **A12** — Processamento, salvamento exclusivo de preços, composição de alvenaria indisponível e rascunhos financeiros seguem as regras explícitas de disponibilidade; exportação captura a revisão após confirmações locais normais e exige resolver rascunhos, sem escrita ou incorporação de referências.

Selecionar a validação proporcional pelos contratos afetados conforme [Qualidade e desempenho](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração), sem exigir homologação ampla nesta especificação. Conferência técnica e aceite manual são registros separados.

## Resultado

Task criada em 2026-12-01, somente como especificação da proposta aprovada. Conferidos escopo, referências e consistência documental. Implementação, verificação técnica e aceite manual da entrega permanecem pendentes. Nenhum código do aplicativo foi alterado por esta task; as alterações locais anteriores pertencem aos pedidos anteriores. Sem autorização de implementação, commit, push ou publicação.

Revisão documental solicitada em 2026-12-01: esclarecidos descrição/limpeza, derivação e precisão da área inclinada, exemplo numérico, arredondamento e limites globais, distinção entre pendência de identificação e custo, total incompleto, disponibilidade durante processamento/salvamento, captura do PDF e destino de navegação para telhado. Explicitada a preservação de preços nas reconstruções do formulário geométrico e de identificação nas edições financeiras. Preservados A01–A08 e acrescentados A09–A12 para conferir essas fronteiras. Conferência por leitura dos contratos e dos fluxos existentes, verificação das contas e referências locais; sem implementação ou testes do aplicativo. Execução e aceite manual permanecem pendentes.

### Implementação autorizada e verificada — 2026-12-01

Solicitante autorizou implementar a especificação revisada, expressamente sem commit nem push. Os registros anteriores descrevem a especificação e sua revisão; o estado atual é o do cabeçalho. Aceite manual da entrega permanece pendente.

- **A01/A11** — Grupo Cobertura no formulário conjunto, com cinco tipos, retorno a não informado, descrição opcional/trim/limite de 160 e validação acessível. Preços ficam somente no Orçamento. Aplicar geometria mescla os preços do documento corrente; editar preço atualiza somente seu campo. Cenários no Chrome conferiram formulário geométrico em rascunho durante edição financeira, preservação dos preços ao aplicar, cancelamento de descrição inválida, limpeza de tipo, opção Outra sem descrição, duplicação e giro com os dados copiados independentes.
- **A02/A04/A09** — Projeção por telhado usa área inclinada com beirais; testes confrontam a área com triangulação das faces de uma, duas e quatro águas, beirais assimétricos e invariância sob giro/cota/altura. Cálculo financeiro usa raiz inteira e comparação exata do limiar de meio centavo em bigint, sem arredondar a área. Conferidos o exemplo de R$ 3.059,41, empate exato em meio centavo, zero, ausências, inválidos, sobreposição e limites de parcelas/soma. Valores conhecidos são preservados sem anunciar total completo.
- **A03/A05/A06/A10/A12** — Dois preços independentes por telhado, confirmação Enter/blur, prévia válida e bloqueio de rascunho inválido na exportação, sem consulta administrativa. Grupo global e subtotal entram uma vez no total; tipo ausente é pendência de identificação separada do cálculo financeiro. Localizar respeita identidade, pavimento/modo, guardas e somente leitura; foco é consumido uma vez por pedido e não reaparece ao retornar ao modo Telhado. Falhas sem campo têm destino na seção. Botão de localização no editor segue o bloqueio de processamento/referências/exportação já usado pelos destinos externos ao Orçamento.
- **A07/A08** — Tela e PDF compartilham componentes/projeção. PDF real baixado pelo Chrome, conteúdo preparado conferido e páginas de totais/telhado rasterizadas com Poppler e inspecionadas: identificação, duas parcelas, área, preço e subtotais legíveis, sem cortes. Exportação preservou documento/contexto/histórico. Reabertura remota pelo fluxo normal preservou identificação/preços. Testes cobrem arquivo nativo, hidratação/transporte, formato 41 sem novos campos, rejeição dos novos campos em envelope antigo, validação estrita, cópias profundas, exclusão e histórico. Formato 42 sem alteração de esquema SQL, envelope remoto ou convenção do motor.

Validação proporcional ampliada pelo novo grupo financeiro, cálculo de área/custos, navegação entre contextos e extensão do formato compartilhado: **105 testes aprovados em oito arquivos**, duração Vitest 1,86 s. **Quatro cenários distintos no Chrome aprovados**: três novos (edição/PDF/reabertura em 13,7 s; localização/guardas/somente leitura/foco em 7,4 s; cobertura/duplicação/giro em 5,6 s) e uma regressão da criação de telhados em 9,1 s. Rodadas finais correspondentes: 23,8 s, 17,1 s e 24,1 s, com preparo, sem somar repetições como cobertura adicional. Tipos frontend/API e lint dos arquivos afetados aprovados; ajuste final do foco revalidado por tipos frontend/lint e seu cenário, e predicado final de bloqueio do botão por inspeção/lint. Sem build ou homologação ampla, pois empacotamento/dependências e motor não foram alterados.

Correções na validação: expectativas do índice de subtotais e contagem de links atualizadas para o novo grupo, preservando ordem e destinos; fixture de arquivo ajustada ao retorno `{ text }` do serializador e aos argumentos existentes de transporte. O primeiro cenário de PDF comparou updatedAt antes de um salvamento remoto terminar; passou a aguardar Salvo antes de medir ausência de efeitos da exportação. A checagem adicional de recarga precisou reabrir o projeto pela lista, conforme o fluxo normal do aplicativo. Nenhuma asserção ou timeout foi enfraquecido. A navegação foi refinada para consumir o foco uma vez por solicitação, com regressão específica aprovada.

Ambiente isolado: a primeira preparação no sandbox informou porta 55432 indisponível; identificado o PID do PostgreSQL gerenciado em .tools/test-environment/pgdata, a única reexecução fora do sandbox aprovou em 2,42 s. Chrome usou servidor próprio na 5174, API 3002 e banco ecovit_test, sem intervenção na 5173.

Evidências locais ignoradas pelo Git em `.tools/t048/`: `unit-delivery.log`, `types-delivery.log`, `lint-delivery.log`, `types-focus.log`, `lint-focus.log`, `lint-navigation.log`, `e2e.log` (rodada inicial e localização aprovada), `e2e-delivery.log`, `e2e-copy-regression.log`, `e2e-focus-final.log`, `environment.log`, `environment-retry.log`, `diff-final.log`, `budget.pdf`, `budget.png` e `pdf-page-*.png`. Registros intermediários de falhas conservados no mesmo diretório. Contratos de produto, caderno, orçamento, editor/interface, estado e persistência atualizados. Sem commit, push ou publicação.

### Revisão da implementação — 2026-12-01

Revisão e correção solicitadas expressamente, sem commit nem push. Conferidos cálculo de área/custos e limites, validação/formato compartilhado, preservação dos dados no formulário, navegação de pendências e captura do PDF. Encontrada e corrigida uma falha no ciclo de vida dos rascunhos financeiros (**A03/A08/A11/A12**): a exclusão de um telhado apenas ocultava os rascunhos de preço, conservando-os no estado do Orçamento. Desfazer a exclusão voltava a exibir o rascunho antigo sobre o preço confirmado, podendo apresentar custo inválido e impedir a exportação.

Regressão dirigida reproduziu a falha antes da correção: preço de cobertura confirmado em 100,00, rascunho inválido -1, excluir e desfazer; esperado 100,00, recebido -1 (`review-draft-before.log`). A limpeza agora remove do estado os rascunhos cujos IDs/campos não existem mais, sem escrita no documento ou histórico. Desfazer restaura os valores confirmados; rascunhos dos demais telhados são preservados. A seleção dos campos válidos usa um conjunto de alvos completos, evitando a busca repetida por prefixos. Contrato de Estado, histórico e operações esclarecido.

Validação proporcional ao estado de edição alterado: **20 testes aprovados** em roof-budget.test.ts e budget-report.test.ts, duração Vitest 1,45 s; **dois cenários distintos no Chrome aprovados** em 21,4 s com preparo (edição/prévia/PDF/reabertura em 10,0 s e a nova regressão de exclusão/desfazer com outro telhado em rascunho em 4,1 s). Tipos frontend e lint dos dois arquivos alterados aprovados, saída 0. Reaproveitadas as evidências anteriores de geometria, formatos, API e apresentação do PDF, cujos algoritmos/contratos não foram alterados por esta correção. Sem build, matriz visual ou homologação ampla. Nenhuma asserção ou timeout foi enfraquecido.

Ambiente isolado previamente preparado, sem novo diagnóstico ou alteração de infraestrutura; runner com servidor próprio na 5174 e banco ecovit_test, preservando a 5173. Evidências em `.tools/t048/`: `review-draft-before.log`, `review-e2e.log`, `review-types.log`, `review-unit.log`, `review-lint.log`, `review-format.log` e `review-diff.log`. Revisão não identificou outra falha pertinente no recorte conferido. Execução permanece Verificada e aceite manual permanece Pendente. Sem commit, push ou publicação.

### Aceite manual e integração autorizada — 2026-12-01

Solicitante confirmou expressamente o aceite das tasks T-048 e T-049, incluindo as correções das revisões registradas acima, e autorizou commit e push. Aceite manual confirmado nesta data; as menções anteriores a pendência preservam a situação histórica de cada etapa. Autorizada integração na main de marcusrox/ecovit e publicação pelo workflow existente, conforme AGENTS.md. Evidências e datas de execução técnica preservadas; a confirmação da publicação depende do resultado do workflow da revisão enviada.
