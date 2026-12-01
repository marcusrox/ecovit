# T-045 — Vista construtiva da parede

**Tipo** — Implementação

**Resumo** — Consulte fiadas, grautes e ferragens da parede selecionada, com continuidade colinear e vizinhas de perfil nos encontros. Abra pela Planta ou Fiada e navegue até a fiada que deseja investigar.

**Execução** — Verificada

**Data de execução** — 2026-11-28

**Aceite manual** — Confirmado pelo solicitante em 2026-12-01

## Alteração e limites

Implementar no editor do Ecovit uma vista construtiva frontal a partir de uma parede de referência, somente para consulta, incluindo a continuidade colinear e as vizinhas perpendiculares de perfil no encontro. O objetivo é compreender a organização das fiadas e localizar canaletas, preenchimentos, armaduras e grampos, usando os resultados nominais já produzidos pelo motor.

O acesso é pela seleção de uma parede em **Fiada** ou **Planta**. A implementação original foi autorizada após a revisão da especificação; a extensão posterior para Planta foi solicitada explicitamente, com botão somente de ícone e dica.

### Referências e contratos preservados

- [PRD](../Ecovit-PRD.md): RF-04, RF-07 e RF-08, canaletas/armaduras e grampos nos requisitos e extensões vigentes.
- [Editor e interação](../arquitetura/Editor-e-Interacao.md#fiada): seleção real por parede, navegação de fiadas, câmeras e apresentação dos estados de cálculo.
- [Elementos construtivos](../arquitetura/Elementos-Construtivos.md): identidades, propriedade por pavimento e referências verticais.
- [Motor e diagnósticos](../arquitetura/Motor-e-Diagnosticos.md): peças finais, faixas de canaleta, intervalos de graute, grampos, armaduras e indisponibilidade da composição.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md): CT-01/02, CT-05/09/10/12/14 e seção Grampos nominais dos encontros. Preservar as convenções existentes, inclusive descida das pontas e limites físicos conhecidos.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md): separação entre intenção, resultado e sessão.
- [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md): componentes, acessibilidade e catálogo centralizado de ícones.
- [Qualidade e desempenho](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração): fonte única para seleção da conferência.

Atualizar os contratos responsáveis pelo comportamento entregue junto da implementação, sem duplicar as regras construtivas nesta task.

## Interface e comportamento

### Acesso e contexto

1. Em Fiada, selecionar uma parede pelos mecanismos existentes, preservando a resolução de múltiplas candidatas e a seleção por ID. O clique nas peças continua selecionando a parede conforme o contrato atual; seleção de conjunto, furo ou faixa, por si só, não identifica a parede a consultar.
2. No painel da parede selecionada em Fiada, manter o botão textual **Ver vista construtiva**. Em Planta, oferecer a mesma ação ao lado do título da parede, somente com ícone de inspeção, nome acessível e dica por mouse/foco. Sem botão global nem abertura sem parede.
3. Abrir a vista na área principal do editor, identificada como **Vista construtiva**, com a parede inteira inicialmente enquadrada. É uma consulta contextual, sem terceiro botão global ao lado de Planta/Fiada. Não criar aplicativo, protótipo ou editor paralelo.
4. Manter nome do pavimento, identificação da parede, orientação observada e ação de retorno ao contexto de origem visíveis: **Voltar à Planta** ou **Voltar à Fiada**. O modo de consulta oculta ferramentas de edição e não oferece edição construtiva.
5. Oferecer seletor das paredes do pavimento ativo, identificáveis e vinculadas aos IDs existentes, inclusive paredes com composição indisponível. Trocar de parede limpa a seleção interna e enquadra a nova parede; não muda o pavimento. Nomes ou posições iguais não podem tornar as opções indistinguíveis; usar a identificação contextual já adotada pelo editor.

O acesso não depende da existência de peças calculadas: uma parede selecionada pelos meios existentes pode abrir a referência geométrica e seus diagnósticos quando a composição estiver indisponível. Não acrescentar seleção de paredes fictícias nem alterar as prioridades de seleção de Fiada para viabilizar o acesso.

### Orientação, câmera e localização

- Comprimento da parede na horizontal da vista e altura na vertical, com escala geométrica igual nos dois eixos.
- Orientação inicial: coordenada longitudinal crescente da esquerda para a direita (x para parede horizontal, y para vertical), independentemente do sentido em que a parede foi desenhada.
- Uma pequena planta de localização, sem edição, identifica a parede no pavimento e o sentido de observação. Contexto atenuado nessa miniatura não adiciona paredes ao desenho principal.
- **Inverter vista** espelha a leitura horizontal e atualiza o sentido na miniatura, sem mudar coordenadas, identidades ou associações do modelo. A projeção interna continua revelada nos dois sentidos; não acrescentar cálculo de oclusão física.
- Reutilizar padrões de zoom e deslocamento do editor e oferecer **Enquadrar parede**. A câmera da vista construtiva é independente da câmera de Planta/Fiada.
- Conservar durante a sessão a câmera e a orientação da última parede consultada ao retornar da Fiada. Trocar de parede inicia novo enquadramento e orientação inicial; não é necessário manter um histórico de câmeras por parede. Reabrir o projeto não precisa restaurar a consulta.

### Conteúdo do desenho

Mostrar a parede consultada, as contíguas colineares e as faixas de perfil das perpendiculares diretamente conectadas, com seus elementos reais e alturas próprias. Paredes colineares contribuem com seus vãos; perpendiculares contribuem apenas com o módulo junto ao encontro, sem projetar aberturas distantes. Identificar cada parede e conservar suas identidades no projeto:

| Conteúdo | Resultado esperado |
|---|---|
| Tijolos, meios e canaletas | Paginação das peças finais de cada fiada, sem reconstruir uma alternância presumida ou criar peças para completar a vista. Preenchimento discreto e contornos legíveis. |
| Fiadas | Numeração lateral e destaque horizontal da fiada consultada somente nas seções que atingem sua altura. Ao abrir pela Fiada ou trocar de parede de referência, destacar a fiada corrente quando estiver dentro da altura do contexto; caso contrário, iniciar sem faixa destacada e permitir escolher uma fiada válida. |
| Vãos | Vazios nas posições, bases e topos confirmados, sem folhas, mecanismos ou ferragens de esquadria. |
| Canaletas | Distinção dos tijolos comuns e identificação consultável das origens finais, inclusive múltiplas demandas coincidentes. |
| Preenchimentos horizontais | Percurso esquemático dos trechos finais de canaleta, interrompido por vazios, supressões e fins reais de material. Sua visualização não depende da ativação de aço horizontal. |
| Grautes verticais | Destaque nos eixos nominais finais, com todos os intervalos de base/topo e interrupções existentes; sem unir trechos separados por vão. |
| Armaduras horizontais | Trechos finais gerados, restritos às seções consultadas, com quantidade e bitola consultáveis. Barras perpendiculares à vista aparecem de ponta no perfil. Não acrescentar barras quando a configuração estiver desativada nem prolongamentos resistentes. |
| Grampos no plano da vista | Trecho horizontal na cota programada e pontas descendentes conforme os dados nominais existentes. |
| Grampos perpendiculares | Símbolo distinto de ligação fora do plano, identificável na seleção; não representar um U completo nessa orientação. A consulta da Fiada esclarece os dois eixos ligados. |

Distinguir canaleta, preenchimento e aço por linguagem gráfica e legenda, sem depender somente de cor. Espessura gráfica dos grautes, dimensões internas de canais/furos e posição transversal das barras são esquemáticas; não inferir diâmetros físicos de cavidades, cobrimento ou acomodação de armaduras. Quantidade de barras e bitola permanecem consultáveis mesmo quando o zoom exigir simplificar traços.

Apresentar uma indicação curta de representação nominal com elementos internos revelados. A vista não constitui detalhamento de fabricação ou comprovação estrutural.

Não acrescentar novas entidades de preenchimento ao motor: o destaque horizontal é uma projeção dos percursos finais de canaleta, independente da ativação da armadura, aproveitando a derivação nominal já existente. Eixos de graute e extremidades de grampos usam os centros nominais das células; não interpretar suas coordenadas de origem como centros nem arredondar centros fracionários.

### Encontros e peças compartilhadas

- Usar a interseção geométrica das peças com as seções incluídas na consulta, preservando identidade e paginação. Unir recortes contíguos da mesma peça, sem duplicar ocupação compartilhada ou tomar `wallIds` como prova suficiente de presença geométrica.
- Quando a peça continuar numa parede perpendicular, indicar essa continuidade discretamente. O recorte visual não representa corte físico da peça nem cria um meio tijolo novo.
- Incluir grautes cujas células pertencem geometricamente às seções visíveis, exibindo somente seus intervalos reais dentro da altura de cada hospedeira. Não prolongar eixos nem projetar grautes de partes distantes da parede perpendicular.
- Incluir um grampo do encontro quando, na sua fiada programada, ao menos uma célula de ponta pertence à faixa da parede consultada. A lista de paredes associadas ao grampo pode abranger o conjunto e não é suficiente, isoladamente, para definir sua presença na vista. As duas pontas e o comprimento completo permanecem consultáveis; ligações perpendiculares conservam o símbolo fora do plano, sem projetar o braço inteiro como se pertencesse à parede.
- Restringir canaletas, preenchimentos e barras longitudinais à extensão consultada, mesmo quando o trecho derivado também atravessa paredes colineares. No painel, distinguir extensão exibida de extensão nominal completa quando diferentes. Recortar apenas a apresentação, sem modificar elementos, intervalos ou diagnósticos gerados; não duplicar um mesmo elemento por suas associações ou origens.
- Incluir a cadeia de paredes na mesma faixa e reta, com extremidades contíguas, sem atravessar folgas, duplicatas sobrepostas, mudança de faixa transversal ou outro pavimento. Perpendiculares em contato por face/área aparecem somente de perfil, na espessura nominal e no módulo mais próximo ao encontro. Contato por vértice não inclui uma vizinha; não percorrer outras paredes por meio das perpendiculares.
- Preservar alturas individuais por fiada. Na projeção coincidente, a seção frontal tem precedência; perfis complementam a região lateral ou superior disponível, sem duplicar peças. Identificar as participantes no desenho/painel e na miniatura; vãos de várias paredes levam a identificação da hospedeira. Barras de perfil vistas de ponta usam ponto azul e mantêm consulta de quantidade, bitola e extensão real.

### Camadas e informações

Quatro controles independentes, ligados na primeira abertura da consulta no projeto e preservados durante essa sessão ao alternar entre vista e Fiada ou trocar de parede:

- **Alvenaria** — peças comuns e canaletas.
- **Preenchimentos** — grautes verticais e preenchimentos horizontais.
- **Ferragens** — armaduras horizontais e grampos. A primeira versão não acrescenta representação separada das barras dos grautes verticais; os eixos e preenchimentos verticais permanecem consultáveis na camada Preenchimentos.
- **Identificações** — números de fiadas e cotas essenciais.

Ocultar Alvenaria permite ler preenchimentos e ferragens isoladamente. Legenda, contexto da parede, avisos de estado e controles continuam disponíveis. Elementos ocultos não interceptam a seleção; ocultar a camada de um elemento selecionado limpa seu destaque e painel específico. Simplificar detalhes pequenos no zoom distante sem mudar geometria ou alvos nominais.

Cotas essenciais abrangem base/topo da parede e base/topo dos vãos. Identificar o referencial: alturas relativas ao pavimento e cota global do pavimento no contexto. Não introduzir cotas livres ou editar medidas pela vista.

Clicar em um elemento visível destaca-o e mostra no painel:

- Peça: tipo, fiada e dimensões nominais da peça completa, distinguindo eventual recorte de apresentação.
- Canaleta/preenchimento horizontal: fiada, extensão consultada e origens finais (nível, faixa superior/inferior de vão ou combinação), distinguindo a peça individual do percurso de preenchimento.
- Graute vertical: intervalos de base/topo com referência explícita e origens automáticas/manuais.
- Armadura horizontal: fiada, quantidade, bitola e extensão nominal.
- Grampo: fiada, dois eixos ligados, bitola, comprimento nominal, descida das pontas e situação/motivo da pendência, quando houver.

Resolver sobreposições por escolha contextual dos candidatos visíveis, com identificação suficiente; não selecionar silenciosamente o último elemento desenhado. Controles e consulta das informações devem ser acessíveis por teclado, com rótulos e foco visível, seguindo os padrões do editor. A seleção da fiada e uma lista contextual dos seus elementos visíveis no painel oferecem o caminho por teclado; grautes que atravessam a fiada são incluídos. Selecionar pela lista destaca o mesmo elemento do canvas, sem montar um controle de foco por peça no desenho. Não exigir hover como único acesso a informações ou motivos de pendência.

### Navegação entre vista e Fiada

- Selecionar um número de fiada destaca a faixa correspondente e mostra seu número e intervalo de altura no painel. Manter também um seletor de fiada no painel, acessível mesmo com Identificações desligada. Essa escolha é local à vista até acionar Abrir na Fiada.
- **Abrir na Fiada** muda explicitamente para o modo Fiada e para o número escolhido do mesmo pavimento, inclusive quando a consulta foi aberta pela Planta. Entrar em inspeção/seleção, sem ativar Graute ou Encontro, conservando a identificação da parede quando válida e a câmera do editor.
- Após Abrir na Fiada ou voltar ao contexto de origem, a ação contextual da mesma parede permite reabrir a consulta com seu enquadramento e orientação preservados, destacando a fiada então corrente quando couber na parede. O acesso pela Planta permanece restrito às propriedades da parede selecionada, sem entrada geral.
- **Voltar à Planta** conserva o modo Planta, a parede selecionada e sua câmera. **Voltar à Fiada** conserva a última fiada válida daquele pavimento. Nenhuma das ações confirma a escolha local de fiada; o foco retorna ao acionador correspondente. Navegação não cria peças nem força uma fiada fictícia.

### Atualidade, pendências e ciclo de vida

- Com composição indisponível, manter contorno de referência e vãos confirmados, acompanhados dos diagnósticos pertinentes. Não preencher a parede com paginação presumida nem confundir contorno com peças calculadas.
- Elementos pendentes preservam a distinção visual e os motivos existentes; um grampo pendente não aparece como ligação executável. Ausências previstas pelo motor, inclusive dispensas por vãos, não recebem objetos fictícios.
- Durante processamento ou falha, seguir o contrato vigente de resultado anterior/desatualizado. Não misturar elementos derivados de revisões distintas nem afirmar atualidade sem resultado correspondente.
- Se houver desenho anterior, mantê-lo apenas como referência coerente e identificada, sem sobrepor contornos/vãos novos a peças antigas. Na ausência de referência coerente, usar apenas intenção confirmada e diagnósticos, sem elementos gerados. Avisos gerais de programação de grampos sem peça gerada continuam acessíveis no contexto do pavimento; não atribuí-los arbitrariamente a uma parede.
- Na volta após uma edição em Fiada, usar o documento/resultado corrente e reconciliar a consulta por identidade. Se a altura diminuiu, ajustar o destaque para a última fiada existente, quando houver, e informar; não manter seleção de elemento removido.
- Troca de projeto/pavimento ou exclusão da parede invalida a consulta contextual e limpa suas seleções. Em exclusão da parede, retornar ao contexto de origem com indicação da indisponibilidade, sem escolher outra parede silenciosamente. Cancelar gestos/prévias na transição conforme os padrões existentes, sem confirmá-los automaticamente.
- Consultar, selecionar, inverter, navegar e alternar camadas não muda intenção, resultado do motor, quantitativos, histórico, estado de salvamento ou arquivo. Somente leitura permite consulta quando os dados estão disponíveis, respeitados os bloqueios transitórios existentes.

### Custo de apresentação

Projetar somente a parede de referência e as seções conectadas necessárias à consulta, reutilizando as identidades existentes. Não montar todas as fiadas do pavimento como cenas em planta ocultas nem renderizar o pavimento inteiro para recortá-lo visualmente. Limitar o desenho à região visível e simplificar detalhes por zoom conforme a política de desempenho, sem novo motor, biblioteca ou requisito de benchmark amplo.

## Fora da primeira versão

- Lajes no desenho principal, cortes gerais do edifício e paredes ao fundo.
- Cortes inclinados, com desvios, perspectiva ou visualização 3D.
- Edição de paredes, vãos, peças, grautes, canaletas ou ferragens pela vista.
- Novas regras de paginação, preenchimento, ligação, apoio, colisão ou dimensionamento.
- Geometria física interna de tijolos, fabricação de grampos, dobras, ancoragens ou detalhamento executivo.
- Cotas livres, vistas nomeadas persistentes e restauração da consulta após reabrir o projeto.
- Exportação/impressão da vista em PDF ou outros formatos; preservar os desenhos exportados atualmente.
- Novas bibliotecas, serviços ou mudanças de formato de arquivo apenas para armazenar estado de visualização.

## Critérios de aceite

- [x] **A01 — Entrada contextual** — Uma parede selecionada em Fiada oferece o botão textual Ver vista construtiva; em Planta, suas propriedades oferecem somente ícone com dica e nome acessível. Ambos abrem a consulta dessa identidade, sem botão global ou abertura sem parede; prioridades e ambiguidades da seleção existente são preservadas.
- [x] **A02 — Contexto e orientação** — Parede/pavimento são identificados, a miniatura localiza a parede e o sentido observado, a orientação inicial independe do sentido de desenho e Inverter vista espelha corretamente peças, vãos e elementos associados sem alterar o modelo.
- [x] **A03 — Paginação fiel** — Peças comuns, meios e canaletas correspondem às peças finais em todas as fiadas da parede, com alternância, vãos e limites reais. Não aparecem peças presumidas, prolongamentos ou novas peças decorrentes do recorte de apresentação.
- [x] **A04 — Encontros** — Em L, T e cruz, peças/eixos compartilhados não são duplicados; continuidade perpendicular é indicada e os elementos exibidos pertencem geometricamente ao contexto da parede, inclusive com alturas diferentes. A continuidade colinear e o perfil perpendicular ampliam apenas a apresentação; recortes são identificados sem alterar o resultado.
- [x] **A05 — Preenchimentos e aço** — Canaletas, preenchimentos horizontais, grautes verticais e armaduras são distinguíveis. Intervalos, supressões, interrupções, origens, quantidade de barras e bitolas respeitam os resultados vigentes, inclusive quando o aço está desativado.
- [x] **A06 — Grampos** — Grampos paralelos mostram cota e descida das pontas; perpendiculares usam símbolo fora do plano. Eixos ligados e parâmetros são consultáveis. Pendências e dispensas preservam os resultados existentes, sem transformar ligação pendente em executável.
- [x] **A07 — Leitura e camadas** — As quatro camadas iniciam ligadas e funcionam independentemente; ocultar Alvenaria permite investigar preenchimentos/ferragens. Legenda, numeração, cotas com referencial e simplificação por zoom mantêm a leitura, distinguindo representação nominal de dimensões físicas desconhecidas.
- [x] **A08 — Inspeção acessível** — Seleção mostra as informações especificadas de cada tipo, resolve sobreposições explicitamente e oferece seleção de fiada e consulta dos elementos por teclado. Desligar Identificações não impede escolher uma fiada no painel; elementos ocultos não interceptam a consulta e motivos de pendência não dependem exclusivamente de hover.
- [x] **A09 — Navegação vinculada** — É possível destacar uma fiada localmente, consultar seu intervalo, abri-la no modo Fiada e reabrir a consulta pela mesma parede selecionada, com câmera/orientação preservadas e destaque da fiada corrente válida. Voltar preserva o modo de origem (Planta/Fiada), a câmera, a seleção e o foco no acionador, sem confirmar o número local; nenhuma das transições ativa ferramentas de edição construtiva.
- [x] **A10 — Estados incompletos** — Falta de composição, recálculo, resultado anterior e falha são identificados sem paginação inventada, mistura de revisões ou falsa indicação de atualidade. Contorno de referência não se confunde com composição gerada.
- [x] **A11 — Sessão e integridade** — Troca de parede, alterações de altura, remoção de elemento e troca de projeto/pavimento reconciliam ou invalidam corretamente a consulta. Navegação, câmera, camadas e seleção não geram escrita, recálculo, histórico ou mudança de quantitativos/arquivo; consulta permanece possível em somente leitura quando cabível.
- [x] **A12 — Limites e contratos** — A entrega permanece restrita à consulta da parede de referência e seu contexto diretamente conectado, sem lajes, edição ou exportação nova. Projeção e desenho limitam-se às seções necessárias e à região visível, sem cenas ocultas de todas as fiadas do pavimento. Contratos responsáveis são atualizados na implementação, preservando regras construtivas, exportações e navegação existentes.
- [x] **A13 — Vizinhas na composição** — Paredes contíguas na mesma faixa e reta aparecem em continuidade; perpendiculares em contato por face/área aparecem de perfil, com largura da espessura e amostragem restrita ao módulo do encontro. Respeitar alturas/vãos próprios, identificar as paredes e enquadrar todo o contexto. Não incluir paredes por folga, vértice, pavimento diferente ou mera associação ao componente, nem desdobrar a elevação da perpendicular. Peças compartilhadas aparecem uma vez, e a consulta não une paredes, recalcula o motor ou grava dados.

## Resultado

Implementada no editor, sem alteração de formato, dependências ou regras do motor. A01–A12 conferidos tecnicamente na entrega original; ampliações e conferências posteriores estão registradas abaixo. Aceite manual permanece pendente. Commit, push para main e publicação pelo workflow foram solicitados em 2026-11-30.

| Critérios | Resultado e evidência |
|---|---|
| A01, A02, A09 | Na verificação original, entrada contextual apenas em Fiada, troca de parede, inversão, retorno com foco no acionador, preservação das duas câmeras e abertura da fiada escolhida conferidos nos cenários Chrome. Extensão posterior para Planta registrada abaixo, preservando essa evidência. |
| A03, A04 | Projeção usa interseções reais e identidades das peças; testes independentes verificam A/B/A, orientação horizontal/vertical, peça perpendicular, L/T/cruz com alturas diferentes, cobertura e ausência de duplicação. |
| A05, A06 | Testes verificam intervalos globais e recortes de grautes, centros fracionários, preenchimento sem aço ativo, trecho colinear, barras com ID de pavimento e origens superior/inferior de janela. Grampos paralelos/perpendiculares e pendentes são filtrados pelas pontas, sem arrastar ligações de outras partes do conjunto. Chrome confirma quantidade/bitola das barras. |
| A07, A08 | Camadas, seleção pelo painel, numeração independente do seletor de fiada, informações, contexto e legenda implementados. Inspeção da captura Chrome confirma a leitura das peças, janela, preenchimentos, barras e grampos; controles HTML oferecem acesso por teclado e escolha contextual resolve sobreposições. |
| A10, A11 | Testes verificam ausência de escrita na consulta, resultado desatualizado sem mistura de revisões, referência explícita anterior, somente leitura e exclusão da parede. Reconciliação de altura, invalidação por projeto/pavimento e passagem para Planta conferidas por inspeção dos estados e transições. |
| A12 | PRD, Editor e interação e Estado/histórico atualizados. Projeção somente da parede, primitivas fora do viewport descartadas, sem cenas ocultas das fiadas do pavimento, lajes, edição ou exportação nova. |

### Verificações executadas

- `test -- tests/wall-construction.test.ts tests/clamps.test.ts tests/channel-reinforcement.test.ts tests/floors.test.ts`: 72 testes em quatro arquivos aprovados, 3,80 s, saída 0. Log: `.tools/t045/unit-final.log`. O recorte de dependências cobre os resultados existentes consumidos pela nova projeção, sem homologação ampla.
- `test:e2e:flows -- tests/e2e/wall-construction.spec.ts`: dois cenários Chrome aprovados, 48,7 s, saída 0. Log: `.tools/t045/browser-final.log`. A repetição direcionada verificou a correção da identidade das barras horizontais e sua asserção específica; não representa cobertura adicional da execução anterior.
- `build`: tipos de frontend/API e empacotamento aprovados, saída 0; etapa Vite em 16,80 s. Log: `.tools/t045/build.log`. Avisos de anotações de dependência e tamanho de bundle não impediram o build.
- ESLint dos arquivos de código/teste alterados: aprovado sem avisos, saída 0. Log: `.tools/t045/lint-affected.log`.
- Lint global: impedido por erro preexistente `no-unsafe-finally` em `.data/check-dev-watch.mjs:51`, fora do escopo; não declarado aprovado. Log: `.tools/t045/lint.log`. O aviso inicialmente encontrado na nova vista foi corrigido antes do lint direcionado final.
- Conferência documental e `git diff --check`: sem erros de whitespace; referências locais conferidas. Logs em `.tools/t045/` são locais e ignorados pelo Git.

O preparo inicial no sandbox acusou porta 55432 indisponível. A única repetição do comando mantido `test:env`, com permissão de execução adequada fora do sandbox, confirmou o ambiente PostgreSQL 18/ecovit_test, Chrome e portas de teste. Não houve alteração de infraestrutura ou intervenção em processo desconhecido; a porta 5173 foi preservada. Logs: `.tools/t045/environment.log` e `.tools/t045/environment-retry.log`.

### Ajuste visual — 2026-11-29

A pedido do solicitante, reduzida de 11 para 10 px a fonte dos números de fiadas. Rótulos de cotas à direita agora são ordenados pela posição em tela e separados verticalmente, inclusive quando vários vãos têm a mesma base/topo; linhas discretas ligam rótulos deslocados às suas alturas reais. Sem alteração das alturas, da composição ou dos dados do projeto.

Verificação proporcional: inspeção da integração SVG e teste específico das cotas coincidentes/próximas junto às bordas. `test -- tests/wall-construction.test.ts`: 12 testes aprovados em 1,33 s, saída 0; log `.tools/t045/labels-test.log`. A conferência do espaçamento cobre a sobreposição corrigida, sem repetir navegador, build ou homologação da funcionalidade. Aceite manual deste ajuste também permanece pendente.

### Identificação das aberturas — 2026-11-29

Substituídos os códigos V1/V2 das cotas por nomes conforme o tipo: Janela 1, Porta 1 ou Vão 1. A numeração é independente por tipo e local à parede, em ordem longitudinal, e permanece igual ao inverter a observação. O mesmo nome aparece dentro da abertura, próximo ao topo, nas cotas laterais e na consulta das origens de canaletas/grautes. Rótulos no desenho acompanham a camada Identificações; sem novos dados persistidos.

Verificação: inspeção da integração dos rótulos SVG e `test -- tests/wall-construction.test.ts`, com 13 testes aprovados em 1,51 s, saída 0. O caso acrescentado verifica tipos misturados, ordem de cadastro diferente da posição física, estabilidade na inversão e ausência de escrita. Log `.tools/t045/opening-label-test.log`. Preservada a evidência anterior de geometria e navegação; não repetida homologação ampla. Aceite manual pendente.

### Dica do grampo perpendicular — 2026-11-29

Adicionada dica nativa SVG ao passar o mouse sobre o círculo com X, explicando a orientação perpendicular do grampo e a consulta dos eixos na Fiada. O símbolo recebe eventos de ponteiro para permitir a dica; o clique continua propagando à inspeção existente, sem alterar seleção contextual, geometria ou dados. Informações por teclado permanecem no seletor de elementos e no painel.

Conferência mínima por inspeção do SVG: `title` restrito aos grampos perpendiculares, alvo com eventos habilitados e sem interceptação do clique. Sem repetição de testes de domínio, navegador ou build para esta alteração local. Avaliação de cores da referência TijoCAD apresentada apenas como proposta, sem alteração da paleta.

### Paleta construtiva e legenda — 2026-11-29

Aplicada a paleta autorizada: tijolos em terracota suave, meios com borda reforçada, canaletas com a peça inteira em verde claro, grautes verticais em faixas azul acinzentadas translúcidas, preenchimento horizontal verde, aço horizontal azul escuro e grampos roxos. Aberturas têm fundo azul claro e pendências conservam vermelho/tracejado. A largura dos grautes é gráfica e limitada em tela, sem novas dimensões físicas. A legenda passou a usar amostras SVG correspondentes às formas e cores do desenho, incluindo grampos perpendiculares e estados de referência/pendência. Alteração restrita à vista construtiva.

Verificação proporcional por lint dos dois arquivos TypeScript alterados (saída 0; `.tools/t045/colors-lint.log`) e um cenário Chrome de acesso/retorno/consulta sem gravação, filtrado em `tests/e2e/wall-construction.spec.ts`: aprovado em 25,1 s, saída 0, log `.tools/t045/colors-browser-final.log`. Capturas da vista e da legenda inspecionadas. A repetição do mesmo cenário foi necessária porque a primeira captura revelou corte das cotas longas na borda; ajustada a margem direita do enquadramento e confirmada a leitura integral na captura final. Sem build, matriz de telas ou suíte ampla; evidência anterior cobre os contratos geométricos preservados.

Contrato de apresentação atualizado em Interface e iconografia. Sem mudança do motor, do arquivo ou dos quantitativos; aceite manual continua pendente.

### Acesso discreto pela Planta — 2026-11-29

Ampliados A01/A09 a pedido do solicitante: ícone `ScanEye` centralizado como `wallConstruction`, ao lado do título da parede nas propriedades de Planta, sem texto visível e com dica/nome acessível. O modo de origem é preservado na consulta; Voltar à Planta restaura câmera, seleção e foco, enquanto Abrir na Fiada muda explicitamente para Fiada. O acesso textual por Fiada permanece. Ferramentas do editor ficam ocultas/inertes durante a consulta e não há nova escrita, formato ou regra do motor.

Conferência: lint dos arquivos de código/teste alterados aprovado, saída 0, log `.tools/t045/plan-entry-lint.log`. Dois cenários Chrome filtrados por `T-045 acesso` aprovados em 33,3 s, saída 0, log `.tools/t045/plan-entry-browser.log`: botão de ícone com dica, entrada pela Planta, retorno com foco/câmera, integridade do documento/histórico, transição explícita para a fiada escolhida e preservação do fluxo anterior. Captura do botão nas propriedades inspecionada. Contratos de produto, interação, estado e iconografia atualizados; nenhum aceite manual inferido.

Checagem de tipos de frontend/API aprovada, saída 0 (`.tools/t045/plan-entry-types.log`); diff conferido sem erros. A revisão de conclusão identificou e corrigiu as descrições antigas que ainda restringiam o acesso à Fiada, preservando os registros das verificações anteriores.

### Continuidade colinear e vizinhas de perfil — 2026-11-29

Implementado o contexto autorizado a partir da parede de referência: cadeia contígua na mesma faixa/reta e amostragem de um módulo das perpendiculares em contato por face/área. A13 acrescentado; A04/A12 e o recorte de apresentação foram ampliados, preservando os IDs e as evidências da versão original. Não houve união de entidades, mudança do motor, arquivo, orçamento ou quantitativos.

A projeção considera alturas individuais por fiada, une recortes da mesma peça sem duplicação e dá precedência à faixa frontal em projeções coincidentes. Grautes de perfil são consultados somente junto ao encontro, sem trazer eixos distantes; aço visto de ponta tem símbolo próprio. O enquadramento inclui o contexto inteiro e é renovado quando mudam seus limites. Painel, miniatura e rótulos identificam a selecionada, as continuidades e os perfis. Aberturas das colineares conservam suas hospedeiras. O destaque de fiada só cobre paredes que atingem a cota, sem sugerir alvenaria acima de paredes encerradas.

Verificação proporcional:

- `test -- tests/wall-construction.test.ts`: 21 testes aprovados em 719 ms, saída 0 (`.tools/t045/context-unit-final.log`). Cobertura da faixa original preservada, com expectativas ampliadas para o contexto: perfil nos dois eixos, antes/depois da referência, alturas diferentes, cadeia colinear/vãos, ausência de duplicação, exclusão de folgas/vértices/outro pavimento, eixo distante, módulo ímpar e aço visto de ponta. A primeira passagem identificou três expectativas antigas restritas à altura da parede selecionada; atualizadas para verificar a nova altura do contexto, mantendo a conferência exata da cobertura da referência.
- `test:e2e:flows -- tests/e2e/wall-construction.spec.ts --grep 'T-045 (contexto|acesso contextual)'`: dois cenários Chrome aprovados em 33,7 s, saída 0 (`.tools/t045/context-browser-final.log`). Contexto identificado com três paredes de alturas distintas, exclusão da parede distante, inspeção de peça do perfil acima da referência, inversão sem escrita, navegação à fiada correspondente e fluxo anterior preservado. Captura final inspecionada. A repetição direcionada ocorreu após o refinamento do destaque de fiada e do reenquadramento, sem somar a execução anterior como cobertura adicional.
- ESLint dos quatro arquivos de código/teste alterados: aprovado, saída 0 (`.tools/t045/context-lint-final.log`). Checagem de tipos de frontend/API: aprovada, saída 0 (`.tools/t045/context-types.log`). Diff documental/código conferido sem erros (`.tools/t045/context-diff.log`).

Contratos de produto, projeção/interação e apresentação atualizados. Sem build ou homologação ampla: o impacto é a projeção de consulta e sua interface; evidências anteriores cobrem os aspectos preservados do motor. Aceite manual da ampliação permanece pendente.

### Uniformidade visual das peças no perfil — 2026-11-29

Removidos a tonalização azul sobre o perfil e os contornos tracejados sobrepostos que delimitavam paredes na composição calculada. O perfil usa a mesma paleta das peças frontais, preservando a leitura contínua de um tijolo compartilhado, sem sugerir dois meios. A identificação das paredes continua por nomes, painel e miniatura; contorno neutro de referência permanece somente quando não há composição disponível. Legenda e contrato de apresentação atualizados.

Conferência proporcional por inspeção do SVG: removidas as camadas de preenchimento/contorno sobre as peças; cores, recortes, identidades e geometria calculada permanecem iguais. Sem novos testes espelhando estilos, navegador ou build para esta correção local. Aceite manual permanece pendente.

### Continuidade gráfica do aço até o perfil — 2026-11-29

A pedido do solicitante, o traço horizontal chega ao ponto azul do aço visto de ponta no perfil adjacente. Extensão somente gráfica, limitada a meio módulo entre a extremidade nominal e o ponto da mesma fiada/faixa vertical, também considerada na seleção por coordenadas. Coordenadas geradas, quantidades, comprimentos nominais e orçamento permanecem intactos; não há nova barra, dobra ou regra de ligação física. Não prolongar até pontos de outra fiada ou através de interrupções maiores.

Verificação: `test -- tests/wall-construction.test.ts`, 22 testes aprovados em 883 ms, saída 0 (`.tools/t045/bar-bridge-unit.log`), incluindo extensão nos dois sentidos, seleção do trecho estendido, recusa de cotas/distâncias incompatíveis e integridade dos objetos nominais. ESLint dos três arquivos de código/teste alterados aprovado, saída 0 (`.tools/t045/bar-bridge-lint.log`). Cenário Chrome `T-045 contexto`, aprovado em 23,1 s, saída 0 (`.tools/t045/bar-bridge-browser.log`); captura conferida e consulta sem escrita preservada. Contrato de projeção atualizado. Sem build ou homologação ampla; aceite manual pendente.

### Acabamento do aço no extremo esquerdo — 2026-11-29

**Situação — Desfeito a pedido do solicitante**, que informou interpretação incorreta do pedido. Revertidos somente o acabamento até a borda inicial, a mudança de visibilidade do aço em perfis coincidentes e os testes específicos desse ajuste. Preservados o prolongamento anterior até o ponto azul e as demais melhorias. O texto e os logs abaixo registram a execução anterior, já revertida.

Conferência da reversão: 22 testes da projeção aprovados em 644 ms, saída 0 (`.tools/t045/undo-left-unit.log`), restaurando o comportamento imediatamente anterior ao pedido do extremo esquerdo. Contrato correspondente restaurado; sem repetição de navegador ou build.

Aplicado o acabamento gráfico no início da canaleta: o traço alcança a borda inicial do perfil, passando pelo ponto azul sem movê-lo. O aço visto de ponta também permanece visível quando sua seção coincide com a alvenaria frontal, pois a precedência das peças não deve ocultar ferragens internas reveladas. Ponto, barras nominais, comprimentos e quantitativos permanecem preservados; seleção acompanha o trecho gráfico.

Verificação: 24 testes de projeção aprovados em 885 ms, saída 0 (`.tools/t045/left-bar-unit-final.log`), incluindo extremo esquerdo externo e canto compartilhado. Lint dos três arquivos de código/teste alterados aprovado, saída 0 (`.tools/t045/left-bar-lint.log`). Cenário Chrome específico dos dois extremos aprovado em 22,1 s, saída 0 (`.tools/t045/left-bar-browser.log`); captura inspecionada e consulta sem escrita confirmada. Contrato de apresentação atualizado; sem build ou homologação ampla. Aceite manual pendente.

### Continuidade à esquerda limitada ao ponto azul — 2026-11-29

Conforme esclarecimento do solicitante, corrigida somente a continuidade até o ponto azul do lado esquerdo. O aço perpendicular efetivamente gerado permanece disponível na projeção do perfil mesmo quando a alvenaria frontal ocupa a célula compartilhada; a regra anterior de prolongamento alcança esse ponto na mesma fiada. Não reintroduzido o acabamento até a borda inicial: o traço adicional termina na coordenada do ponto, sem ultrapassá-lo, e os trechos/quantidades nominais permanecem intactos.

Verificação proporcional: 24 testes da projeção aprovados em 765 ms, saída 0 (`.tools/t045/left-point-unit.log`). Os casos específicos incluem perfil esquerdo externo e canto compartilhado; no externo, verificam a extremidade nominal em 1250, o ponto/fim gráfico em 625 e ausência de seleção do ferro na região anterior ao ponto, em 100. Integridade do documento preservada. Conferência da ligação ao renderer por inspeção, aproveitando evidência anterior da renderização do prolongamento, que não foi alterada. Sem nova execução de navegador ou build. Contrato de interação atualizado; aceite manual pendente.

### Recorte do excesso antes do ponto interno — 2026-11-29

Corrigido o caso visual reportado após a tentativa anterior: o ponto do perfil esquerdo está dentro do início nominal da canaleta, e a regra que só prolongava para fora não retirava o traço anterior ao ponto. O início gráfico agora coincide com esse ponto interno, sem alterar a barra nominal ou seus quantitativos. Se outro fragmento frontal da mesma faixa/fiada chega pela esquerda, preservar a continuidade colinear, sem criar uma quebra artificial entre hospedeiras.

Verificação ampliada de forma direcionada por causa da falha visual relatada: 25 testes de projeção aprovados em 924 ms, saída 0 (`.tools/t045/inner-point-unit.log`). Os casos esquerdo externo e compartilhado agora exigem a extremidade gráfica em 625 e ausência de seleção do ferro em 100, preservando o início nominal em 1250 ou 0. Incluídos fragmentos colineares contínuos/separados e trecho curto que não pode desaparecer.

Cenário Chrome específico com duas paredes colineares e perfil esquerdo compartilhado aprovado em 22,0 s, saída 0 (`.tools/t045/inner-point-browser.log`). A asserção compara as coordenadas reais das linhas SVG da fiada 32 com o círculo azul: mínimo horizontal igual ao centro do ponto; após inverter a vista, máximo horizontal igual ao centro. Captura inspecionada e documento/histórico preservados. ESLint dos três arquivos alterados aprovado, saída 0 (`.tools/t045/inner-point-lint.log`); diff sem erros (`.tools/t045/inner-point-diff.log`). Sem homologação ampla ou build; aceite manual pendente.

### Cor diferenciada dos meios tijolos — 2026-11-29

A pedido do solicitante, meios tijolos comuns agora usam terracota mais escura, mantendo a borda reforçada. Inteiros permanecem em terracota suave e canaletas conservam verde. A legenda usa a mesma cor do desenho. A distinção segue o tipo nominal da peça, sem tratar o recorte de um inteiro no perfil como meio tijolo.

Conferência mínima por inspeção das condições de preenchimento no SVG e da amostra da legenda; geometria, seleção e dados preservados. Sem execução de navegador, testes que espelhem constantes de cor ou build para esta edição local de apresentação. Contrato de iconografia/apresentação atualizado; aceite manual pendente.

### Integração e correção de fixtures — 2026-11-30

Alterações integradas na main pelo commit `a677d4e`, conforme pedido de commit e push. O workflow inicial aprovou lint e os testes configurados (840 aprovados, 31 dispensados pela configuração existente, em 49,38 s), mas o build identificou dois objetos de teste sem o campo obrigatório `ConstructionElement.label`. Completados os dois objetos, sem mudar asserções, tornar o campo opcional ou alterar o código do aplicativo. A confirmação da publicação pertence ao resultado do workflow subsequente; o primeiro workflow não publicou a revisão.

Build local após a correção aprovado, incluindo tipos de frontend/API e empacotamento, saída 0 (`.tools/t045/release-build-fix.log`); etapa Vite em 26,46 s. Mantidos apenas os avisos de tamanho de bundle/dependência já existentes. Diff conferido sem erros (`.tools/t045/release-fix-diff.log`).

### Aceite manual da funcionalidade e ajustes

Pendente de manifestação do solicitante. Exemplo sugerido: em Fiada, selecionar uma parede com janela, canaletas, grautes e encontro em T com grampos; abrir a vista, localizar cada elemento por altura, consultar uma fiada em planta e reabrir a mesma parede. A aprovação do planejamento e a autorização de implementação não foram registradas como aceite manual.

### Confirmação de aceite manual — 2026-12-01

Solicitante confirmou expressamente o aceite das tasks T-041, T-045, T-046 e T-047 nesta data. Aceite manual registrado para a entrega atual, incluindo os ajustes documentados acima. As menções anteriores a aceite pendente preservam a situação histórica de cada etapa; o estado vigente é o do cabeçalho. Evidências e datas de execução técnica preservadas.
