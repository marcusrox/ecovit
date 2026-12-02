# T-050 — Visualização 3D da construção

**Tipo** — Implementação

**Resumo** — Visualize a construção em 3D, com paredes, lajes, telhados e portas e janelas genéricas. Gire a câmera, aproxime a vista e oculte coberturas ou pavimentos para consultar os interiores do projeto.

**Execução** — Verificada

**Data de execução** — 2026-12-02

**Aceite manual** — Pendente

## Alteração e limites

Especificação solicitada em 2026-12-01, expressamente sem implementação nesta etapa. A aprovação da proposta e a criação da task não constituem implementação, verificação técnica nem aceite manual da funcionalidade.

Adicionar uma vista de consulta 3D no próprio Ecovit, com Three.js e React Three Fiber, a partir da intenção confirmada do projeto. Mostrar paredes contínuas com vãos e padrão superficial de tijolo ecológico aparente, lajes com aberturas, telhados com suas águas e portas/janelas genéricas fechadas geradas por geometria parametrizada. Respeitar dimensões, alturas e cotas de todos os pavimentos, incluindo cotas negativas. Incluir o terreno existente como superfície plana na cota 0, sem presumir relevo ou espessura. Permitir giro orbital, aproximação, deslocamento lateral, enquadramento e ocultação de terreno, telhados, lajes e pavimentos para consulta dos interiores.

Não incluir edição ou medição pelo 3D, mobiliário/objetos, imagens personalizadas, relevo ou edição da altura do terreno, visualização de tijolos/ferragens individuais, estrutura do telhado, fundações, instalações, animações de abertura, fotorealismo ou exportação/importação de modelos 3D. Não unir coberturas, completar/cortar paredes até o telhado, corrigir colisões ou acrescentar dados construtivos ausentes. Sobreposições e descontinuidades reais do modelo permanecem visíveis. Não mudar quantitativos, orçamento ou regras do motor.

### Decisões da revisão de 2026-12-02

O solicitante escolheu paredes com tijolo ecológico aparente por padrão superficial leve, sem peças individuais; portas e janelas fechadas; inclusão do terreno plano existente na cota 0 com controle para ocultá-lo. Essas decisões substituem a exclusão inicial do terreno e detalham a aparência, sem autorizar implementação ou confirmar aceite manual da funcionalidade.

## Referências e decisões

- [RF-26 no PRD](../Ecovit-PRD.md#rf-26--visualização-3d-da-construção) define a experiência e seus limites. A implementação foi autorizada em 2026-12-02; situação técnica e aceite manual registrados nesta task.
- [Visualização 3D](../arquitetura/Visualizacao-3D.md) concentra stack, derivação, cena, materiais, estado, falhas e custo de renderização. Usar Three.js com React Three Fiber estável compatível com React 19 (linha 9), WebGL 2 e OrbitControls. Fixar versões compatíveis no lockfile durante a implementação; não usar versões alfa ou acrescentar biblioteca auxiliar sem necessidade concreta.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md#representação-arquitetônica-3d--t-050) define coordenadas, projeções de volumes, vãos, lajes e cobertura, exemplos independentes e limites de representação.
- [Editor e interação](../arquitetura/Editor-e-Interacao.md#vista-de-consulta-3d--t-050) e [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md#vista-de-consulta-3d--t-050) definem entrada, retorno, guardas, câmera e acessibilidade.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md#consulta-3d--t-050) preserva a separação entre navegação e intenção. Não há novo campo persistido nem migração do arquivo ou do documento remoto por esta entrega.
- A escolha de verificações segue exclusivamente [Qualidade e desempenho](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração). Os critérios abaixo descrevem resultados, sem impor homologação ampla nesta etapa documental.

## Critérios de aceite

- [x] **A01** — A opção 3D abre uma vista integrada ao editor com a construção confirmada, sem aplicativo/protótipo separado; entrar e retornar respeitam os rascunhos e preservam contexto e câmera 2D. Consulta funciona também em somente leitura.
- [x] **A02** — Paredes contínuas respeitam posição, espessura nominal, altura e cota do pavimento e exibem padrão superficial leve de tijolo ecológico aparente, sem peças/furos individuais ou dependência da composição. Portas, janelas e vãos são aberturas reais na geometria, sem faces atravessando o vazio. Exemplos do Caderno confirmam alturas globais, inclusive negativas.
- [x] **A03** — Portas e janelas possuem representação genérica fechada, proporcional ao vão, com folhas/quadros/vidros conforme os dados disponíveis e os limites do contrato; ausência de aparência/material não impede a consulta nem gera dados novos. Vão livre permanece vazio. Não há mobiliário ou dependência de imagens/modelos externos.
- [x] **A04** — Lajes preservam contorno, aberturas e espessura com topo na cota do pavimento. Telhados preservam faces, inclinação e beirais, posicionados pela cota do proprietário; materiais distinguem coberturas. Não há fechamento automático, espessura estrutural presumida ou recorte entre entidades independentes.
- [x] **A05** — Câmera permite giro, zoom, deslocamento lateral e enquadramento; visibilidade por pavimento, telhados e lajes permite consultar interiores. Controles possuem acesso por teclado e a navegação não move elementos. Câmera/visibilidade independentes são conservadas durante a sessão por projeto, sem alterar o pavimento ativo do editor.
- [x] **A06** — Alterações confirmadas, desfazer/refazer e troca de projeto atualizam a cena corretamente; rascunhos não aparecem como confirmados. Consultar, navegar e ocultar elementos não alteram documento, histórico, salvamento, composição, diagnósticos ou orçamento. Arquivos existentes permanecem compatíveis sem migração adicional.
- [x] **A07** — Carregamento do 3D acontece sob demanda; renderização cessa quando a vista está parada e recursos são liberados ao sair/trocar de projeto. Não há malha por tijolo ou recálculo de geometria por gesto de câmera; o custo é observado no recorte pertinente, sem prometer desempenho não medido.
- [x] **A08** — Indisponibilidade/perda de WebGL 2 ou falha de construção da cena é informada com possibilidade de retorno ao 2D, sem perda do documento. Projeto vazio tem estado compreensível; geometria incompatível não é corrigida silenciosamente nem apresentada como completa sem aviso.
- [x] **A09** — Terreno existente conserva contorno e identificação do material como superfície plana na cota 0, com controle independente para ocultar/mostrar, inclusive para consultar pavimentos negativos. Ausência de terreno não gera chão automaticamente; o enquadramento segue a geometria visível, incluindo o terreno quando ligado. Não há relevo, espessura ou nova altura persistida.
- [x] **A10** — Ajuste posterior solicitado: terreno no 3D conserva o tile e a cor do material selecionado na planta, incluindo os seis materiais e o Verde suave uniforme, sem a iluminação alterar essa identificação.
- [x] **A11** — Ajuste posterior solicitado: cobertura recebe espessura ilustrativa normal à água de 5 cm para sanduíche/fibrocimento/Outra/não informada e 10 cm para metálica/cerâmica, preservando a face superior e fechando somente o perímetro. Padrões de painéis, ondulações, nervuras e cerâmica alongada identificam as coberturas conhecidas, sem espessura ou peças persistidas nem efeitos no orçamento/medidas.

## Resultado

Etapa documental: task e contratos definidos em 2026-12-01 e revisados em 2026-12-02 com as decisões explícitas do solicitante. Naquela etapa, a implementação e A01–A09 permaneciam pendentes, sem instalação de dependências ou testes do aplicativo. O aceite manual continua pendente.

Conferência documental: 150 referências locais nos documentos revisados apontam para arquivos existentes; diff sem erros de whitespace. Registro em `.tools/t050-doc-review.log`. As alterações de código anteriores desta sessão não pertencem à T-050 e não foram modificadas por esta etapa documental.

Revisão de 2026-12-02: decisões do solicitante incorporadas ao PRD, à arquitetura, à interação e ao Caderno Técnico. Acrescentado A09 para o terreno; corrigida a descrição da opacidade das coberturas e retirada a exigência prematura de atualização incremental por entidade. Conferidos 79 links locais e nove âncoras de T-050/RF-26, sem erro, além do diff. Registro em `.tools/t050-review-20261202.log`. Nenhum código alterado nesta revisão e nenhuma decisão de produto permanece pendente para este recorte.

### Implementação e verificação — 2026-12-02

Implementação autorizada pelo solicitante nesta data e concluída no aplicativo, sem commit, push ou publicação. A01–A09 tecnicamente conferidos; aceite manual continua pendente. Incluídas a opção 3D, câmera orbital independente com controles HTML e painel recolhível, visibilidade por pavimento/categoria, paredes contínuas com padrão aparente, vãos reais, esquadrias genéricas fechadas, lajes com furos, coberturas e terreno na cota 0. Dados e guardas de edição existentes foram preservados; modo 3D e câmera são somente sessão, sem migração.

| Critérios | Evidência |
|---|---|
| A01, A05, A06 | Cenário de navegação confere documento/histórico/pavimento preservados, câmera e filtros restaurados ao reabrir, controles por botão, recolhimento e atualização da cena após remover cobertura e desfazer. Cenário de rascunho confere cancelamento/descartar da guarda de Telhado e retorno ao modo de origem; consulta exercitada em somente leitura. |
| A02–A04 | Nove testes novos de projeção/renderer verificam volumes, recorte e união de vãos, sentido/lado de parede, folhas de esquadrias, cotas de telhado e abertura real da laje por interseção de raios, incluindo topo/fundo negativos. Capturas interna/externa inspecionadas em `.tools/t050-interior.png` e `.tools/t050-exterior.png`. |
| A07 | Cenário confere ausência de carregamento do módulo antes de abrir o 3D, pausa dos quadros em repouso e reentrada sem erros. Recursos são descartados no ciclo de desmontagem; sem geometrias por tijolo ou recálculo por câmera. Build confirma pacote 3D separado: 957,48 kB minificado, 256,28 kB gzip, carregado sob demanda. Não se declara meta geral de desempenho ou ensaio de carga ampla. |
| A08 | Cenários de perda real de contexto e ausência de WebGL conferem mensagem, retorno e preservação do documento. Projeção inválida/sem elementos e mensagens de consulta parcial verificadas por teste específico e inspeção. |
| A09 | Teste do terreno confere cota 0, material e filtro independente de pavimentos; origem, UVs e textura reutilizada da planta conferidas por inspeção. Ocultação e enquadramento exercitados no navegador. |

Validação proporcional: recorte de geometria/estado e cenários de navegador da nova vista; Edge acrescentado pelo uso novo de WebGL 2, e build pela nova dependência e divisão de pacote. Não foi executada homologação completa.

| Verificação | Resultado e duração | Log |
|---|---|---|
| Unitários de construção 3D, estado de pavimentos e referências | 50 testes aprovados em 3,00 s | `.tools/t050-unit-final.log` |
| Chrome — guarda/somente leitura/perda de contexto e ausência de WebGL | Dois cenários aprovados na execução inicial; evidência preservada após correção localizada da restauração da câmera | `.tools/t050-e2e-chrome.log` |
| Chrome — navegação final, visibilidade, edição/desfazer e repouso | Aprovado; cenário 10,9 s, execução com servidor 21,2 s | `.tools/t050-e2e-chrome-navigation.log` |
| Edge — mesmo cenário de navegação final | Aprovado; cenário 12,5 s, execução com servidor 22,8 s | `.tools/t050-e2e-edge.log` |
| ESLint dos arquivos afetados | Aprovado, sem erros; aproximadamente 7,5 s | `.tools/t050-lint-final.log` |
| Build, incluindo tipos, frontend e API | Aprovado; Vite 17,94 s | `.tools/t050-build.log` |

A execução inicial no Chrome detectou alteração numérica do alvo da câmera na reabertura. Corrigida a inicialização do cursor de OrbitControls sobre o alvo restaurado; o cenário passou mantendo a asserção exata de preservação. As reexecuções foram do cenário afetado, sem somá-las como cobertura adicional. O build apresenta avisos de tamanho de pacotes e comentários de dependência removidos pelo empacotador, sem erro de compilação; o pacote novo permanece separado e não é carregado na entrada do editor. Nenhum timeout ou asserção foi enfraquecido.

### Revisão da implementação — 2026-12-02

Revisão solicitada antes do teste manual. Corrigidos quatro problemas pertinentes, mantendo escopo e aceite manual pendente:

- A05/A07: planos de recorte da câmera agora acompanham aproximação/afastamento e geometria visível, evitando cortes ao aproximar após enquadrar terreno extenso. Limites espaciais são calculados apenas quando a cena muda; gestos atualizam a projeção em tempo constante. Recentragem conserva também o cursor orbital.
- A08: aviso de consulta parcial permanece visível com o painel recolhido; todos os elementos omitidos por incompatibilidade não são confundidos com projeto vazio. Status de perda de contexto deixa de sugerir navegação disponível.
- A01/A06: Diagnósticos no rodapé sai do 3D, ativa Planta e mostra o painel existente, sem acionar apenas conteúdo oculto. Documento e histórico permanecem preservados.
- A03: folhas fixas de esquadrias de correr não recebem puxadores; no modelo de quatro folhas, laterais fixas compartilham um trilho, internas móveis outro, com puxadores junto ao encontro central.

| Conferência da revisão | Resultado |
|---|---|
| Projeção/renderer e esquadrias | 13 testes aprovados em 1,03 s; `.tools/t050-review-unit-final.log` |
| Chrome: navegação/restauração/edição-desfazer/repouso e aviso parcial/diagnósticos | Dois cenários aprovados na execução do recorte; `.tools/t050-review-browser.log` |
| Chrome: zoom após terreno extenso e reabertura | Aprovado, cenário 11,2 s, execução 23,1 s; `.tools/t050-review-zoom.log` |
| Tipos e lint dos arquivos afetados | Aprovados; `.tools/t050-review-types.log` e `.tools/t050-review-lint.log` |

O teste novo de zoom inicialmente usou um limite distante absoluto sem derivação geométrica. Sua conferência foi corrigida para exigir cobertura das distâncias reais aos quatro cantos do terreno, mantendo a exigência de aproximação sem recorte; somente esse cenário foi reexecutado. Evidências anteriores dos caminhos de ausência/perda de WebGL, Edge, estado dos pavimentos e build permanecem aplicáveis aos aspectos preservados; não houve nova API, dependência ou empacotamento nesta revisão. Não foram repetidas a homologação ampla ou a suíte inteira. Aceite manual continua pendente.

### Materiais do terreno e coberturas — ajuste solicitado após a publicação

Implementados A10/A11 no aplicativo, com os valores de espessura solicitados, incluindo 5 cm para Outra/não informada após resposta explícita do solicitante. A parte inferior da cobertura é derivada por afastamento normal dos planos, com bordas externas fechadas e sem divisórias na cumeeira; a intenção e sua superfície superior permanecem intactas. Texturas procedurais por tipo compartilham recursos na cena e usam coordenadas conforme a queda e a distância sobre a água. O terreno mantém o mesmo tile da planta, agora com material sem iluminação/tone mapping sobre suas cores. Sem mudança de formato, dependências, domínio de orçamento ou medidas; sem commit/push/publicação nesta etapa.

Verificação proporcional: 20 testes de projeção/renderer aprovados em 2,64 s (`.tools/roof-materials-unit.log`), incluindo todos os tipos/ausência de identificação, distância entre planos a 45°, topo preservado e raio atravessando topo/fundo sem paredes de cumeeira. Dois cenários no Chrome aprovados em 47,0 s (`.tools/roof-materials-browser.log`): seis materiais de terreno em 17,3 s e quatro coberturas em 15,0 s. O Verde suave foi conferido por pixel RGB 238/243/232 no centro da superfície; os seis materiais e quatro coberturas produzem capturas distintas. As trocas foram feitas pelos controles 2D e a consulta preservou o documento confirmado. Capturas das quatro coberturas em `.tools/roof-material-<tipo>.png` inspecionadas visualmente; terreno em `.tools/terrain-soft-3d.png`.

Tipos, lint e diff aprovados (`.tools/roof-materials-types-final.log`, `.tools/roof-materials-lint.log`, `.tools/roof-materials-diff.log`). A ampliação de geometria exigiu testes de planos/fechamento e a mudança de materiais exigiu conferência direcionada no Chrome. APIs e dependências existentes foram preservadas, sem nova matriz de navegadores ou suíte completa. Aceite manual dos ajustes permanece pendente.

### Mensagem compacta e zoom no canvas — ajuste posterior

Mensagem inferior passa a ocupar somente a largura do texto, com fonte/fundo discretos e quebra sem sobreposição aos controles. Reduzir/ampliar/enquadrar foram transferidos do painel para o canto inferior direito da superfície 3D, reutilizando estilos e ícones dos outros modos, sem percentual associado à escala 2D. Permanecem disponíveis com o painel recolhido e preservam acionamento por teclado e bloqueios de indisponibilidade. Giro, inclinação, deslocamento e visibilidade continuam no painel; estados parciais/vazios/falhas conservam mensagens acessíveis.

Conferência direcionada no Chrome em 1366 × 700: aprovada, cenário em 8,4 s e execução em 23,2 s (`.tools/3d-controls-browser-final.log`). O cenário verifica largura/altura compactas, alinhamento no canto, ausência de sobreposição, zoom por Enter e disponibilidade com painel recolhido. Captura `.tools/3d-compact-controls.png` inspecionada. Lint e diff aprovados (`.tools/3d-controls-lint.log`, `.tools/3d-controls-diff.log`). Os seletores dos cenários de navegação existentes acompanham os nomes acessíveis dos botões agora no canvas.

O ensaio inicial não chegou ao 3D: a importação da cena com alvenaria ainda estava em andamento ao vencer a espera do estado Salvo (`.tools/3d-controls-browser.log`). O cenário de interface foi recortado para uma superfície de terreno, sem cálculo de peças irrelevante para posição/teclado dos controles, preservando tempos e asserções; os demais cenários mantêm sua cena completa. Não foi repetida a validação de geometria ou de navegadores dos aspectos preservados. Sem commit/push/publicação; aceite manual permanece pendente.

### Percentual de zoom 3D

Adicionado percentual entre reduzir e ampliar, com 100% relativo ao último enquadramento da própria vista 3D. O valor acompanha a distância da câmera ao alvo, por botões ou roda, com uma casa decimal quando necessária; Enquadrar redefine 100%. A referência é conservada junto à câmera ao alternar modos na sessão, sem compartilhar escala 2D ou criar dado persistido. Giro/deslocamento não alteram o percentual; sem geometria/consulta disponível, o indicador fica indisponível.

Conferência direcionada no Chrome aprovada em 14,2 s, execução em 31,0 s (`.tools/3d-zoom-percent-browser.log`): 100% ao enquadrar, 125% ao aproximar pelo botão, retorno a 100% ao afastar, atualização por roda, redefinição por enquadramento, preservação de 125% ao voltar do 2D e controles compactos sem sobreposição. Captura atualizada `.tools/3d-compact-controls.png` inspecionada. Tipos, lint e diff aprovados (`.tools/3d-zoom-percent-types.log`, `.tools/3d-zoom-percent-lint.log`, `.tools/3d-zoom-percent-diff.log`). Aceite manual permanece pendente; solicitante autorizou commit e push ao concluir este ajuste, incluindo os ajustes locais relacionados desta sequência.
