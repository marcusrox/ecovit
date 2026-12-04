# T-052 — Pisos com contrapiso e catálogo de acabamentos

**Tipo** — Implementação

**Resumo** — Desenhe pisos ortogonais com contrapiso, acabamento e nível configuráveis. Escolha entre 30 padrões nativos com prévia e representação detalhada na Planta e no 3D, acompanhando a referência da laje.

**Execução** — Verificada

**Data de execução** — 2026-12-04

**Aceite manual** — Pendente

## Alteração e limites

Task inicialmente solicitada como documentação e posteriormente autorizada para implementação pelo solicitante em 2026-12-04. Commit, push, publicação e aceite manual não foram autorizados ou confirmados por esse pedido.

Adicionar ao aplicativo um elemento **Piso**, pertencente a um pavimento e desenhado pelo usuário por contorno, com interação semelhante à criação de lajes. O conjunto possui contrapiso e piso de acabamento, com espessuras independentes, dimensões das peças, escolha de padrão e deslocamento vertical.

O contorno usa segmentos ortogonais e ângulos retos, como no desenho de lajes; pode formar polígonos ortogonais além de retângulos. Por esclarecimento do solicitante, **suave** se refere à espessura fina/discreta da linha do contorno, não a curvas ou cantos arredondados. As decisões D01–D04 estão definidas abaixo.

O catálogo será pesquisado e preparado pelo **Codex**, durante a execução desta task. O usuário do Ecovit escolherá entre opções já disponíveis nativamente; não precisará pesquisar na internet, fornecer links, importar imagens ou acessar catálogos externos para usar os padrões.

Não incluir dimensionamento estrutural, caimentos, paginação executiva, plano de cortes, reaproveitamento de sobras, contagem de peças, compras ou orçamento nesta entrega. As dimensões declaradas das peças orientam a representação do acabamento, sem afirmar um projeto de assentamento. Não alterar automaticamente paredes, vãos, lajes, composição de tijolos ou quantitativos existentes.

### Referências e evolução dos contratos

- [PRD](../Ecovit-PRD.md), especialmente RF-13 e contexto de pavimentos: o Piso será um elemento próprio, distinto da laje estrutural.
- [Elementos construtivos](../arquitetura/Elementos-Construtivos.md): identidade, proprietário, camadas, dimensões e operações do novo elemento.
- [Editor e interação](../arquitetura/Editor-e-Interacao.md) e [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md): desenho por contorno, seleção, edição e propriedades no aplicativo existente.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md), CT-13 e representação arquitetônica 3D: consultar antes de definir a geometria e aproveitar as convenções pertinentes de anéis ortogonais, sem introduzir curvas.
- [Visualização 3D](../arquitetura/Visualizacao-3D.md): volumes das camadas, acabamento e referência altimétrica.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md) e [Persistência e compatibilidade](../arquitetura/Persistencia-e-Compatibilidade.md): confirmação, desfazer/refazer, salvamento, cópias e arquivo.

Durante a implementação autorizada, atualizar as regras nos documentos responsáveis, preservando IDs e aceites anteriores. Registrar a execução real e os critérios verificados nesta task, separadamente do aceite manual.

## Camadas e propriedades

| Propriedade | Comportamento solicitado |
|---|---|
| Contrapiso | Camada inferior com espessura editável em cm; padrão **3 cm**, substituindo expressamente a indicação inicial de 3 mm. |
| Aparência do contrapiso | Sempre concreto, sem seletor de cor ou padrão próprio. |
| Piso de acabamento | Camada superior com espessura editável em cm; padrão **2 cm**. |
| Informação da espessura | Informar ao usuário que a espessura do acabamento corresponde ao **piso incluindo o rejunte**, conforme pedido. Não substituir essa expressão por outra composição de camadas sem confirmação. |
| Dimensões da peça | Comprimento e largura editáveis, inicialmente **40 × 40 cm**, com unidades explícitas e edição independente do contorno e das espessuras. |
| Padrão do acabamento | Escolha por nome entre 30 opções nativas pesquisadas pelo Codex, com prévia do padrão selecionado. |
| Deslocamento de nível | Valor em cm, com sinal; padrão **0 cm**. Positivo sobe e negativo desce o conjunto inteiro. |

Manter as espessuras e dimensões positivas, finitas e representáveis na precisão existente; deslocamento pode ser negativo, zero ou positivo. Validar também as cotas derivadas contra os limites do editor. Recusar valores inválidos com mensagem local, sem arredondamento silencioso nem alteração parcial do elemento. Não introduzir mínimos construtivos ou exigência de modulação de tijolos para essas medidas.

## Desenho e edição

Disponibilizar criação, seleção e propriedades do Piso no editor do Ecovit. O usuário desenha o contorno ortogonal com assistência semelhante ao Terreno, preservando a malha e os ângulos retos: primeiro ponto destacado, indicação de fechamento, comprimento/direção do segmento, área em preenchimento leve e avisos imediatos de trechos ou áreas inválidas. Fechar uma área válida cria o novo piso diretamente, sem clicar em Aplicar; o fechamento corresponde à confirmação e pode ser desfeito. Valores editados durante o desenho são respeitados. Aplicar permanece para alterações de propriedades e para confirmar o redesenho de um piso existente. Escape cancela o gesto sem criar piso. Na Planta, mostrar o padrão detalhado do acabamento, recortado ao contorno, com linha fina e seleção reconhecível.

Permitir vários pisos independentes no mesmo pavimento. Seus interiores não podem se sobrepor em Planta, mesmo com deslocamentos verticais diferentes; contato de bordas não constitui sobreposição. Quando desenhados sobre uma laje, os pisos devem permanecer inteiramente dentro do contorno dela. Validar essas regras na criação e edição, sem recortar, mover ou excluir automaticamente pisos para ajustar um candidato inválido. A existência de vários pisos não autoriza criar várias lajes no mesmo pavimento.

Permitir editar o contorno e as propriedades do elemento confirmado e excluí-lo, pelos padrões de interação existentes. Não gerar o piso automaticamente ao criar uma laje nem obrigar a existência de laje para desenhar o piso. Reutilizar controles, unidades, organização de propriedades e iconografia central pertinentes.

A prévia do acabamento deve permitir reconhecer o padrão selecionado, como ocorre com o cobogó. Identificar visualmente uma amostra esquemática; ela não representa um quantitativo ou plano de corte. As dimensões declaradas das peças precisam orientar a escala de repetição detalhada tanto na Planta quanto no 3D, sem esticar uma imagem única pelo contorno inteiro. Usar a mesma identidade de padrão nas duas vistas. Não acrescentar largura de junta, rotação ou opções de paginação sem definição solicitada.

Prévia e alterações ainda não confirmadas permanecem transitórias. Confirmações válidas participam de histórico e salvamento; desfazer/refazer restaura contorno, dimensões, espessuras, padrão e deslocamento. Respeitar somente leitura, processamento, cancelamento e falhas pelos fluxos existentes.

## Catálogo nativo de 30 padrões

Na execução, o Codex deverá pesquisar referências reais na internet, podendo usar catálogos de fabricantes, e preparar **30 padrões distintos de acabamento** para integrar ao Ecovit. Não delegar essa pesquisa ao usuário nem entregar somente uma lista de links ou imagens externas.

Cada opção terá identificador estável, nome legível, prévia e representação nativa detalhada utilizável no acabamento da Planta e do 3D. Registrar as fontes consultadas, seus links e a correspondência entre referência e padrão preparado, em recurso de catálogo ou documentação responsável. Distinguir nome comercial de uma referência e nome descritivo de uma adaptação visual, sem apresentar uma reprodução aproximada como produto exato de fabricante.

Preparar recursos locais reutilizáveis, sejam texturas adequadas para incorporação ou representações procedurais baseadas nas referências, respeitando as condições de uso dos materiais obtidos. O uso normal do catálogo não pode depender de requisições aos sites de fabricantes, serviços de imagens ou pesquisa em tempo real. Não introduzir serviço externo ou biblioteca sem necessidade concreta e compatibilidade arquitetural.

Os 30 padrões preparados e as fontes pesquisadas em 2026-12-04 estão registrados em [Catálogo de pisos](../catalogos/Pisos.md), como adaptações procedurais originais. Recursos são locais e compartilhados entre prévia, Planta e 3D.

## Nível e representação 3D

Usar como referência a **face superior da laje do mesmo pavimento**, quando existente. Sem laje, usar a **cota do pavimento**. Posicionar a base do contrapiso sobre essa referência e acrescentar as duas camadas para cima:

- `base do contrapiso = referência + deslocamento`;
- `topo do contrapiso = base do contrapiso + espessura do contrapiso`;
- `topo do acabamento = topo do contrapiso + espessura do piso incluindo o rejunte`.

Converter as unidades para o modelo existente antes de calcular; não misturar valores em cm com unidades internas. O deslocamento move ambas as camadas pelo mesmo valor, sem mudar suas espessuras ou o contorno.

Com padrões de 3 cm e 2 cm e deslocamento zero, o topo do conjunto fica **5 cm acima da referência**. Deslocamento de +10 cm leva esse topo a +15 cm; deslocamento de −5 cm faz o topo coincidir com a referência. Esses exemplos são geométricos, sem comprovar apoio ou compatibilidade construtiva.

Na arquitetura atual, o topo da laje coincide com a cota do pavimento e sua espessura cresce para baixo. Não somar a espessura da laje novamente à referência. Preservar essa regra e não deslocar a laje para acomodar o Piso.

O piso acompanha a referência altimétrica da laje e as mudanças de cota do pavimento, conservando seu deslocamento em cm e as espessuras declaradas. Criar uma laje passa a usar seu topo como referência; excluí-la retorna à cota do pavimento, sem apagar o piso ou zerar seu deslocamento. Acompanhamento de nível não constitui vínculo estrutural. Alterações de contorno precisam preservar a contenção dos pisos sobre a laje, sem correção geométrica silenciosa.

Exibir o contrapiso com aparência de concreto e o acabamento com o padrão escolhido. Respeitar o contorno confirmado e as cotas derivadas, sem superfícies cintilantes por faces coincidentes ou tampa adicional que oculte o acabamento. O Piso é parte da consulta do projeto; não criar editor separado ou edição diretamente pelas malhas 3D.

## Decisões definidas pelo solicitante

- **D01 — Contorno e linha:** ângulos retos e segmentos ortogonais. “Suave” significa espessura fina/discreta da linha; não incluir curvas ou arredondamento de cantos.
- **D02 — Quantidade e relação com a laje:** vários pisos por pavimento, sem sobreposição entre eles. Pisos desenhados sobre uma laje devem permanecer dentro de seu contorno.
- **D03 — Alterações da referência:** o piso acompanha a laje, mantendo seu deslocamento. Aplicar o acompanhamento de nível e a referência alternativa da cota do pavimento conforme a seção de posicionamento.
- **D04 — Apresentação na Planta:** mostrar o acabamento com padrão detalhado no 2D e no 3D, além da prévia nas propriedades.

As quatro decisões foram esclarecidas e incorporadas antes da autorização posterior de implementação. O aceite manual continua separado.

## Integridade e preservação

Persistir intenção por identidade e pavimento: contorno, espessuras, dimensões das peças, identificador do padrão e deslocamento. Não persistir malhas, prévias, áreas derivadas ou cópias de texturas por elemento. Arquivos anteriores continuam abrindo sem pisos inventados; introduzir a evolução de formato necessária ao novo elemento sem perda silenciosa em leitores antigos.

Salvar/reabrir, baixar/importar, desfazer/refazer e copiar projetos/pavimentos preservam as configurações de Piso conforme os contratos existentes. Validar contorno, referências, IDs, medidas e padrão conhecido antes de substituir o projeto aberto. Falha ou cancelamento não podem apagar elementos, confirmar parte das camadas ou apresentar salvamento inexistente.

Piso não cria fiadas, peças de alvenaria, canaletas, grautes, aço ou novas quantidades de orçamento. Reaproveitar o resultado construtivo dos aspectos inalterados conforme a arquitetura, sem recalcular ou alterar sua intenção por troca de acabamento.

## Critérios de aceite

- [x] **A01** — Existe um elemento Piso no próprio Ecovit, associado ao pavimento, com criação por contorno ortogonal, seleção, edição e exclusão; a linha do contorno é fina/discreta, sem curvas ou cantos arredondados.
- [x] **A02** — Novos pisos começam com contrapiso de 3 cm em concreto, acabamento de 2 cm e deslocamento de 0 cm; os campos são editáveis nas unidades declaradas e a informação de que o acabamento inclui o rejunte está disponível ao usuário.
- [x] **A03** — O usuário informa comprimento e largura de cada peça; o padrão detalhado na Planta e no 3D respeita essas dimensões e o contorno, sem modificar automaticamente as espessuras ou a geometria da laje.
- [x] **A04** — O Codex entrega 30 padrões nativos distintos, com nomes, identificadores, prévias e fontes de pesquisa registradas; usar o catálogo no aplicativo não exige pesquisa, importação de imagens ou acesso a sites de fabricantes pelo usuário.
- [x] **A05** — As propriedades mostram uma prévia reconhecível do padrão selecionado, no fluxo do editor existente.
- [x] **A06** — No 3D, as duas camadas aparecem na ordem correta, com concreto no contrapiso e acabamento escolhido acima; a referência é o topo da laje existente ou a cota do pavimento na ausência dela, conforme os exemplos de cotas.
- [x] **A07** — Vários pisos podem existir no mesmo pavimento, sem sobreposição; pisos sobre uma laje ficam contidos em seu contorno. Deslocamentos positivos e negativos movem todo o conjunto, e o acompanhamento da referência mantém o deslocamento e as espessuras.
- [x] **A08** — Histórico, salvamento, reabertura, transporte e cópias preservam os pisos; arquivos anteriores continuam compatíveis sem criar pisos automaticamente. Dados inválidos são recusados sem substituir o projeto aberto.
- [x] **A09** — Cancelamento, valores inválidos, somente leitura, processamento e falhas mantêm os bloqueios e estados reais do aplicativo; paredes, lajes, composição nominal e orçamento existentes conservam seus resultados nos aspectos não alterados.

- [x] **A10** — Revisão do desenho: peças iniciais 40 × 40 cm, criação direta ao fechar área válida, assistência de fechamento/medida/direção/preenchimento, indicação imediata de invalidez e preservação de ângulos retos/malha. Criação respeita valores editados antes do fechamento e gera uma operação desfazível; Aplicar continua confirmando alterações e redesenho de elemento existente.

- [x] **A11** — Divisórias das peças são legíveis na Planta perto de 100% de zoom, com espaçamento correspondente às dimensões declaradas, recorte ao contorno e origem consistente com a textura. Nenhuma alteração de dimensão ou padrão salvo por essa correção visual.

- [x] **A12** — Em Selecionar, clicar no nome ou na metragem de um Ambiente sobre o piso seleciona o Ambiente; clicar fora da caixa da etiqueta, no restante da superfície, seleciona o Piso. Preservar edição por duplo clique, consulta em somente leitura e desenho/redesenho de pisos.

Selecionar a conferência pela [política de validação proporcional](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração), conforme os contratos efetivamente implementados. Esta especificação não exige suíte completa, matriz de navegadores/resoluções ou homologação ampla por formalidade.

## Resultado

Implementação autorizada e verificada em 2026-12-04 no aplicativo existente, sem commit, push ou publicação. Aceite manual permanece pendente.

### Entrega inicial por critério — registro preservado

- **A01:** ferramenta Piso na Planta, desenho ortogonal com fechamento por clique, seleção pelo corpo/lista, translação, alças de aresta, redesenho, cancelamento e exclusão. Linha normal de 0,7 px e seleção de 1 px.
- **A02:** campos em cm com contrapiso inicial de 3 cm, acabamento de 2 cm e deslocamento zero; dimensões das peças exigidas antes da aplicação. Informação de que o acabamento inclui o rejunte no painel.
- **A03:** padrão local repetido conforme comprimento/largura da peça, recortado pelo contorno nas duas vistas. Projeção UV conferida para as 30 opções; sem alterar laje ou medidas físicas por troca de padrão.
- **A04/A05:** 30 adaptações procedurais originais, com IDs, nomes, prévias e correspondência de fontes em [Catálogo de pisos](../catalogos/Pisos.md). Pesquisa feita pelo Codex em fontes Eliane e Portobello; não foram incorporados bitmaps de fabricantes. Cache local reutilizável, sem pesquisa/requisição externa para usar os padrões. Conferência visual das 30 imagens e distinção das 30 prévias automatizada.
- **A06/A07:** duas camadas 3D com faces comuns, contrapiso em concreto e acabamento acima; referências/cotas derivadas mantêm offset e espessuras. Múltiplos pisos com bordas compartilhadas aceitos; sobreposição, saída da laje e cobertura de abertura recusadas antes da confirmação. Mudanças de laje incompatíveis preservam a intenção anterior.
- **A08:** formato 48 com coleção opcional floorFinishes, leitor compartilhado estrito, preservação em arquivo/histórico/reabertura/cópias, IDs novos na duplicação de pavimento e remoção conjunta ao excluir pavimento. Dados anteriores normalizam sem pisos inventados.
- **A09:** estados de edição, somente leitura e salvamento preservados; falha de gravação mantém intenção em memória e estado real de erro. Pisos excluídos dos insumos de alvenaria; teste de edição/histórico confirma que não chamam o motor e conservam o resultado. Sem quantitativos ou orçamento novos.

### Verificação técnica

Recorte escolhido por impacto: domínio geométrico, cotas, histórico, persistência, cópias e 3D, com regressões pertinentes de lajes/pavimentos e fluxo direcionado no Chrome; sem suíte completa ou matriz de resoluções.

- Testes de Piso: **37 aprovados**, 3,49 s; log `.tools/t052-unit-second.log`. A primeira execução encontrou dois imports incorretos no próprio teste, corrigidos antes desta reexecução. Os três arquivos de dependências (lajes, pavimentos e formato) passaram na execução inicial de 6,63 s; evidência preservada em `.tools/t052-unit-first.log`.
- `test:formats`: **98 aprovados**, 30 arquivos, 18,59 s; log `.tools/t052-formats.log`. Casos fora do filtro mantido não foram executados nem contabilizados como cobertura.
- Chrome, `tests/e2e/floor-finishes.spec.ts`: **4 cenários aprovados**, 1,5 min, com criação, edição, campos, histórico, reabertura, cancelamento, sobreposição, exclusão, movimento, ajuste de aresta, somente leitura, catálogo e consulta 3D; log `.tools/t052-e2e-first.log`. Servidor/banco isolados do runner, porta 5174; 5173 preservada.
- Tipos aprovados em `.tools/t052-types-final.log`; lint aprovado em `.tools/t052-lint-first.log` e conferência do último cenário acrescentado em `.tools/t052-lint-final.log`.
- Revisão visual das capturas `.tools/t052-catalogo.png`, `.tools/t052-planta.png` e `.tools/t052-3d.png`: catálogo distinto, campos legíveis, padrão detalhado nas duas vistas e camadas sem cintilação observável. Evidência técnica não representa aceite manual.
- Contratos de produto, geometria, elementos, interação, iconografia, estado, 3D e persistência atualizados; diff e referências conferidos.


### Revisão do desenho e criação direta — 2026-12-04

Por novo pedido explícito, o desenho ganhou assistência semelhante ao Terreno, mantendo ângulos retos e a malha: marcador do início com realce de fechamento, comprimento e direção do segmento efetivo junto ao cursor, área em formação com preenchimento leve e indicação vermelha/mensagem quando o segmento ou área possível é inválido. Prévia e clique usam o mesmo ponto, incluindo prioridade de fechamento na proximidade do início.

Novos pisos começam com peças de 40 × 40 cm e são confirmados diretamente ao fechar uma área válida, sem botão Aplicar na etapa de criação. Valores editados durante o desenho são transitórios e respeitados no fechamento. Criação gera uma única operação de histórico; desfazer remove e refazer restaura o mesmo piso. Propriedades e redesenho de piso existente continuam dependendo de Aplicar. Cancelamento e recusa de sobreposição/saída da laje mantêm a intenção anterior.

A10 verificado. O registro inicial acima foi preservado como histórico; a exigência anterior de preencher dimensões e aplicar para criar foi substituída por esta revisão. Aceite manual permanece pendente.

Verificação proporcional: eventos, prévia e confirmação inicial foram alterados, sem mudança no formato 48, catálogo ou contratos geométricos do domínio. Reaproveitada a evidência anterior desses aspectos; executados os cinco cenários do arquivo de Piso, incluindo regressões de edição e leitura, sem suíte ampla adicional.

- Chrome: **5 cenários aprovados em 1,6 min**, log .tools/t052-desenho-e2e.log; confirma defaults 40 × 40, criação automática, persistência de valores informados antes de fechar, snap efetivo, medidas/direções, prioridade de fechamento, uma operação desfazível, Aplicar nas alterações, recusa de sobreposição e saída da laje, histórico/reabertura, edição, catálogo, 3D e somente leitura. Ambiente isolado na 5174; 5173 preservada.
- Tipos e lint aprovados, logs .tools/t052-desenho-types.log e .tools/t052-desenho-lint.log.
- Revisão visual das capturas .tools/t052-desenho-assistido.png e .tools/t052-fechamento-assistido.png: medida legível, marcador do início, realce próximo do fechamento e preenchimento discreto conferidos.
- Task, PRD, interação e estado atualizados; diff conferido. Sem commit, push ou publicação.


### Legibilidade das divisórias do piso — 2026-12-04

Investigação da imagem do solicitante: as divisórias estavam desenhadas dentro da textura de 512 px (duas peças por direção). Em peças de 40 cm a 100%, a redução levava o traço de 1,5 px da textura para aproximadamente 0,28 px de tela; a reamostragem tornava os limites pouco visíveis ou irregulares. A escala das peças permanecia declarada corretamente.

Correção: sobrepor divisórias vetoriais na Planta, no espaçamento exato das peças e mesma origem da textura, com espessura legível em tela e recorte no contorno. Trabalho limitado ao trecho visível; espaçamento projetado inferior a 4 px omite os traços dessa direção para evitar moiré/custo excessivo. A regra gráfica não define largura física de rejunte. Preservados dados, histórico, formato, texturas de prévia/3D e catálogo.

A11 verificado por cenário direcionado no Chrome: nove limites verticais internos e sete horizontais de piso 400 × 300 cm, peças 40 × 40 cm, padrão Mármore Veios Finos e zoom exato 104%. Todas as divisórias tiveram contraste de pixels conferido em relação ao preenchimento vizinho, sem mudar a intenção. Teste aprovado em **33,3 s**; log .tools/t052-divisorias-e2e.log e imagem .tools/t052-divisorias-104.png, revisada visualmente. Tipos e lint aprovados em .tools/t052-divisorias-types.log e .tools/t052-divisorias-lint.log.

Recorte ampliado para conferência visual por falha concreta de renderização; evidência anterior cobre domínio, transporte e 3D preservados. Sem suíte ampla ou nova homologação. Aceite manual continua pendente; sem commit, push ou publicação.


### Prioridade da etiqueta do Ambiente sobre o Piso — 2026-12-04

Implementada a pedido explícito do solicitante. O Canvas consulta a etiqueta do Ambiente antes de testar o corpo/arestas do Piso em modo Selecionar, sem interceptar contorno de piso em andamento. Nome e metragem usam a caixa gráfica calculada pelo mesmo layout do desenho; a prioridade não abrange a região inteira do cômodo. Rooms.tsx compartilha a identificação da etiqueta entre seleção normal, prioridade sobre Piso e duplo clique, conservando o arraste existente. Somente leitura permite selecionar a etiqueta sem habilitar edição.

A12 verificado por um cenário direcionado no Chrome, **aprovado em 36,8 s**: piso inicialmente selecionado, clique no nome, clique no restante da superfície, clique na metragem, clique fora da etiqueta dentro do mesmo cômodo, duplo clique para focar o nome e alternância de seleção em somente leitura. Intenção do modelo permaneceu idêntica após os cliques. Log .tools/t052-prioridade-e2e.log; captura .tools/t052-prioridade-ambiente.png.

Tipos e lint aprovados em .tools/t052-prioridade-types.log e .tools/t052-prioridade-lint.log. Recorte selecionado pela alteração de prioridade de eventos; reutilizada a evidência anterior dos aspectos de geometria, dados, catálogo, desenho e 3D preservados, sem repetir a suíte ampla. Contrato de interação e task atualizados; diff conferido. Aceite manual permanece pendente; sem commit, push ou publicação.
