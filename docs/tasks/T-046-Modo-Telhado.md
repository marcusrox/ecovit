# T-046 — Modo Telhado

**Tipo** — Implementação

**Resumo** — Crie e edite telhados retangulares de uma, duas ou quatro águas em um modo próprio, com beirais por lado, altura e inclinação configuráveis e prévia de perfil para conferir a cobertura.

**Execução** — Verificada

**Data de execução** — 2026-11-30

**Aceite manual** — Confirmado pelo solicitante em 2026-12-01

## Alteração e limites

Especificação solicitada e refinada em 30/11/2026, inicialmente com autorização somente para documentação. Implementação autorizada posteriormente pelo solicitante em 30/11/2026, seguida de revisão e correções. Commit e push para main e publicação pelo workflow existente autorizados em pedido posterior, conforme AGENTS.md. A concordância com a proposta e os pedidos de implementação/integração não constituem aceite manual da funcionalidade.

Adicionar o modo **Telhado** ao editor do Ecovit, ao lado de Planta e Fiada, para criar e editar vários telhados retangulares independentes por pavimento. Suportar uma, duas e quatro águas, bases alinhadas aos eixos do projeto, giro em incrementos de 90°, beirais independentes por lado e prévia de perfil.

Não unir telhados automaticamente, recortar suas interseções ou gerar rincões entre entidades diferentes. Não incluir contornos livres, bases em L/U, giro livre, águas com inclinações diferentes dentro do mesmo telhado, cumeeira deslocada manualmente ou edição livre de vértices das águas. Uma casa de formato composto pode receber vários telhados retangulares, que continuam independentes.

O recorte é de modelagem geométrica e edição. Não incluir nesta entrega dimensionamento estrutural, estrutura de apoio, catálogo de telhas, espessura de camadas, quantitativos, orçamento, calhas, rufos, platibandas, aberturas no telhado, geração de alvenaria até a cobertura, visualização 3D ou novas exportações. A prévia de perfil faz parte do escopo e não implica um editor de cortes.

### Referências e evolução dos contratos

- [PRD](../Ecovit-PRD.md), especialmente RF-13, RF-25 e regras de pavimentos: a exclusão original de telhados é ampliada por RF-25, sem alterar a regra das lajes.
- [Editor e interação](../arquitetura/Editor-e-Interacao.md): modos, canvas, seleção, gestos e preservação do contexto.
- [Elementos construtivos](../arquitetura/Elementos-Construtivos.md): identidade, propriedade por pavimento e separação de lajes e paredes.
- [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md): controles, campos, acessibilidade e uso do catálogo central de ícones.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md): intenção, prévia, confirmação e histórico.
- [Persistência e compatibilidade](../arquitetura/Persistencia-e-Compatibilidade.md): validação, salvamento, cópias e arquivo nativo.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md): convenções geométricas e limites das representações nominais. As convenções de telhados deverão ser documentadas antes de implementar seus algoritmos, sem inventar regras construtivas ou inferir comprovação física.
- [Qualidade e desempenho](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração): seleção proporcional das verificações.

Na etapa inicial, PRD e arquitetura permaneceram descrevendo o produto vigente. Na implementação autorizada, atualizar os contratos responsáveis, preservando os IDs e aceites anteriores; não concentrar todas as regras na task.

## Modo e contexto de edição

1. Oferecer **Planta | Fiada | Telhado** na navegação de modos. Telhado é um modo de edição, enquanto a vista construtiva da parede permanece uma consulta contextual.
2. Compartilhar o pavimento ativo entre os modos. Entrar ou sair de Telhado não troca o pavimento, não cria outro nível e não altera cotas ou elementos.
3. Compartilhar centro e escala entre Planta, Fiada e a planta de Telhado, conforme solicitação posterior do usuário. Alternar modos mantém a mesma região e zoom; navegar em qualquer um deles atualiza a câmera compartilhada, ajustando a translação ao tamanho de sua área útil. O enquadramento explícito continua disponível. A preferência local por projeto conserva o centro/escala sem integrar documento ou histórico.
4. No modo Telhado, mostrar paredes e laje do pavimento ativo como referências atenuadas, com possibilidade de ocultação. Elas não são alvos de edição nesse modo.
5. Permitir encaixes nas faces e nos cantos das paredes para posicionar a base. Criar um telhado independe da existência de paredes ou laje; o encaixe não estabelece vínculo geométrico automático com elas.
6. Disponibilizar seleção e criação de telhados, com propriedades do elemento selecionado. Ferramentas e atalhos de edição de paredes, fiadas e lajes não atuam enquanto Telhado estiver ativo.
7. A edição dos telhados fica restrita ao modo Telhado. Uma camada de referência deles em Planta é uma possibilidade futura e não integra esta task.

## Criação e propriedades

Fluxo: escolher pavimento → entrar em Telhado → acionar criação → marcar dois cantos opostos da base → configurar parâmetros → conferir planta e perfil → confirmar.

Durante o desenho, apresentar retângulo e medidas em prévia. Após delimitar a base, permitir corrigir os parâmetros antes de criar. Cancelar descarta o candidato sem entidade salva ou operação no histórico. Não confirmar dimensão nula, configuração incompleta ou valores inválidos.

| Propriedade | Comportamento acordado |
|---|---|
| Identificação | Nome inicial como Telhado 1, editável, com identidade própria independente do nome. |
| Base | Retângulo de comprimento e largura positivos, alinhado aos eixos; dimensões editáveis numericamente. |
| Tipo | Escolha entre uma, duas ou quatro águas; criação inicia em duas águas, editável antes da confirmação. |
| Altura de referência | Distância vertical em relação à cota do pavimento proprietário, na linha de referência da base antes dos beirais. Inicia com a altura padrão das paredes do pavimento ativo, editável pelo usuário e sem vínculo posterior com o padrão. |
| Inclinação | Informada em porcentagem; inicia em 20%, editável e uniforme nas águas do mesmo telhado, sem recomendação por telha ou material. |
| Orientação | Escolha explícita aplicável ao tipo: em uma água, clicar no lado baixo destacado na planta; em duas águas, escolher uma das duas direções de cumeeira, inicialmente vertical na criação; em quatro águas, orientação calculada pela base, sem escolha manual adicional. |
| Beirais | Quatro valores independentes medidos horizontalmente em planta, não negativos, inclusive zero. Oferecer ação explícita para aplicar um valor aos quatro lados. |

O telhado pertence ao mesmo pavimento das paredes que o usuário pretende cobrir, sem exigir um pavimento exclusivo de cobertura. Não inferir a altura de referência a partir do topo das paredes: elas podem ter alturas diferentes. Alterar o telhado não modifica paredes ou lajes, e alterar essas referências não redimensiona o telhado automaticamente.

A altura de referência é relativa: uma mudança da cota do pavimento desloca verticalmente seus telhados pelo mesmo valor, conservando o parâmetro relativo e a forma. Essa dependência não representa ajuste automático ao topo das paredes.

### Forma das águas e referência vertical

- **Uma água:** plano com queda para o lado escolhido. A altura de referência corresponde à linha baixa da base, antes do beiral.
- **Duas águas:** cumeeira central em relação à base, paralela à direção escolhida, com as duas águas de mesma inclinação. A altura de referência corresponde às linhas baixas opostas da base, antes dos beirais.
- **Quatro águas:** faces com a mesma inclinação, partindo das quatro bordas da base na mesma altura de referência. Cumeeira e encontros são derivados da base; uma base quadrada deve admitir o encontro superior em ponto, sem exigir uma cumeeira de comprimento positivo.

Alturas resultantes são derivadas dos parâmetros. Não editar simultaneamente altura máxima e inclinação como entradas independentes. Esta é uma convenção geométrica do produto, sem definição de apoio ou solução estrutural.

Exemplos aritméticos para conferir a interpretação da inclinação, sem recomendar valores construtivos: em uma água, percurso horizontal de 4 m entre lados baixo e alto e inclinação de 25% produzem elevação de 1 m; em duas águas, distância de 4 m entre as linhas baixas e a mesma inclinação produzem elevação de 0,50 m até a cumeeira central. Esses valores são relativos à altura de referência, antes dos beirais.

### Beirais por lado

O retângulo desenhado define a base de referência, normalmente posicionada pelo usuário sobre o perímetro externo das paredes. Os beirais estendem a cobertura para fora dessa base; não são incluídos nas dimensões informadas da base.

Distinguir na planta a base e o contorno externo efetivo da cobertura. Destacar a borda correspondente ao focar ou selecionar seu campo, evitando ambiguidade entre os quatro lados. Valores acompanham suas bordas ao mover ou girar o telhado.

Definir as águas pela base e estender suas superfícies até os beirais. Alterar somente um beiral não desloca a cumeeira, não altera a inclinação nem a altura de referência. A altura da borda externa acompanha a extensão da superfície inclinada; não manter artificialmente todas as bordas externas na altura da base quando os beirais forem diferentes. Encontros derivados precisam continuar coerentes na região estendida, sem criar uma nova água ou unir outro telhado.

Em quatro águas, prolongar as quatro superfícies inclinadas definidas pela base até o contorno externo da cobertura. Calcular os encontros pelas interseções dessas superfícies e prolongar as linhas de encontro até o contorno externo. Beirais desiguais podem produzir bordas externas em alturas diferentes, que devem ser representadas no perfil. Não acrescentar fechamento vertical para compensar essas diferenças.

Na documentação geométrica da implementação, incluir exemplos com zero em um lado e extensões diferentes nos lados adjacentes, preservando a mesma cumeeira, inclinações e altura de referência. Essa conferência descreve a extensão de um único telhado, sem resolver encontros entre telhados independentes.

## Representação e prévia de perfil

Na planta do modo Telhado, mostrar o contorno da cobertura, a base de referência, divisões das águas, cumeeira quando existir e setas indicando o sentido de queda. Identificar o selecionado sem confundi-lo com as referências de paredes e laje.

No painel do telhado selecionado ou em criação/edição, oferecer uma pequena prévia de perfil como **projeção lateral, sem corte**, alternando entre as direções X e Y. Não exigir posição de corte ou oferecer controles de seção. Identificar a direção de observação e as unidades, mantendo relação clara com a planta.

Oferecer **Inverter observação** em cada direção para consultar os quatro lados, inclusive bordas distantes que possam ficar ocultas na observação oposta. Atualizar a indicação do sentido de observação e a projeção correspondente, sem girar ou alterar o telhado, seus parâmetros ou a orientação das águas. Alternar direção e inverter observação são ações de consulta, sem confirmação de edição.

Mostrar o contorno projetado da cobertura, as linhas visíveis dos encontros e as cotas de referência e altura máxima. Representar a linha da base tracejada; linhas ocultas de encontros não são apresentadas como visíveis e linhas coincidentes não devem gerar traços duplicados. Evidenciar as diferenças de altura dos beirais na projeção correspondente. Usar a mesma escala horizontal e vertical, sem exagero vertical que distorça a inclinação.

As duas direções permitem conferir alturas e inclinações; não prometer que todas as faces serão individualmente visíveis em cada projeção. Não é uma vista 3D nem ferramenta para editar vértices.

Atualizar planta, alturas e perfil a partir da mesma configuração em prévia. Alterar dimensões, tipo, orientação, altura, inclinação ou beirais não pode deixar uma representação antiga aparentando corresponder aos novos campos. Erros devem estar associados aos campos e impedir confirmação, preservando os dados confirmados.

## Seleção e edição

- Selecionar pelo desenho ou pela lista de elementos do pavimento, identificando telhados de nomes iguais de forma distinguível.
- Reabrir o painel com os parâmetros efetivamente salvos.
- Confirmar os campos do painel em conjunto pelo botão **Aplicar alterações**. Enquanto o usuário digita, planta e perfil mostram a prévia correspondente; sair de um campo não confirma nem salva aquele parâmetro individualmente. Aplicar confirma o conjunto válido em uma operação de histórico; cancelar descarta somente os ajustes ainda não confirmados. Na criação, a confirmação do conjunto ocorre pela ação de criar o telhado.
- Oferecer arraste para mover, alças para redimensionar a base retangular, edição numérica, giro de 90°, duplicação e exclusão.
- Conservar a forma retangular alinhada aos eixos após redimensionar ou girar; giro não habilita ângulo arbitrário.
- Girar 90° em torno do centro da base, sempre no mesmo sentido por acionamento. Levar junto sentido de queda, cumeeira e os quatro beirais; quatro acionamentos restauram exatamente a configuração original. Preservar coordenadas exatas, sem arredondamento silencioso para a malha.
- Ao redimensionar pelas alças, manter o canto ou lado oposto fixo. Ao alterar comprimento/largura pelos campos, manter fixo um canto de referência destacado no desenho, para não deslocar os dois lados simultaneamente.
- Recalcular forma e alturas ao alterar dimensões, tipo ou inclinação. Preservar os valores de beiral e sua associação às bordas nas operações geométricas.
- Ao trocar o tipo, conservar base, altura de referência, inclinação e beirais; apresentar a nova forma em prévia. Exigir escolha explícita da orientação quando o novo tipo for uma ou duas águas, sem reutilizar silenciosamente uma direção anterior. Em quatro águas, calcular a orientação pela base. Ao reabrir um telhado salvo sem trocar seu tipo, conservar a orientação confirmada, sem exigir nova escolha.
- Usar prévia, confirmação e cancelamento conforme os padrões do editor; um gesto cancelado não modifica o documento. Operações confirmadas participam de desfazer/refazer.
- Sobreposições são permitidas entre telhados independentes. Manter ambos completos e permitir escolher o alvo em regiões compartilhadas, sem cortar, fundir, resolver encontros ou alegar compatibilidade física.

Não acrescentar verificação de apoio, colisão volumétrica com paredes/lajes ou continuidade estrutural. Altura, sobreposição e desenho não comprovam viabilidade construtiva.

### Entradas e encaixes

| Parâmetro | Regra |
|---|---|
| Comprimento e largura | Positivos, em centímetros, com até duas casas decimais. |
| Altura de referência | Não negativa, em centímetros, com até duas casas decimais; zero é permitido e o valor é relativo ao pavimento. |
| Inclinação | Positiva, em porcentagem, com até duas casas decimais. Zero fica fora dos tipos desta versão. |
| Beirais | Não negativos, em centímetros, com até duas casas decimais; zero é permitido. |
| Limites máximos | Decorrentes da capacidade numérica segura do aplicativo, abrangendo os resultados derivados, sem indicação de adequação construtiva. |

Não preencher altura e inclinação automaticamente. Iniciar os quatro beirais em zero, explicitando a ausência de extensão. Os limites de entrada da altura de referência não impõem altura mínima à borda externa derivada do beiral.

No desenho por ponteiro, usar a malha existente e encaixes nas paredes. Quando ambos forem candidatos, priorizar o encaixe de parede, identificado visualmente. Uma entrada numérica exata prevalece sobre a malha e não pode resultar em outra medida após confirmação. Não arredondar silenciosamente entradas com precisão superior à permitida; associar o erro ao campo.

### Transições com prévia não confirmada

- Durante arraste ou marcação dos cantos, trocar modo, pavimento ou projeto cancela o gesto e restaura o estado confirmado.
- Quando já houver parâmetros alterados no painel, oferecer **Aplicar e continuar**, **Descartar e continuar** e **Continuar editando** antes de concluir a troca de contexto, inclusive ao selecionar outro telhado. A primeira opção confirma o conjunto no contexto de origem e só então continua; descartar não salva o candidato; continuar editando cancela a navegação ou troca de seleção solicitada.
- Com campos inválidos, aplicar fica indisponível e o motivo é indicado. Falha ao aplicar preserva os dados para correção ou recuperação e não conclui a navegação como se a confirmação tivesse ocorrido.
- `Esc` cancela o gesto ou a prévia atual conforme o padrão do editor. Uma prévia nunca acompanha a troca para outro pavimento ou projeto nem é confirmada silenciosamente.

A distinção é entre o gesto ainda em andamento e os parâmetros já alterados no painel; o cancelamento de um gesto de redimensionamento não autoriza descartar silenciosamente outro rascunho do painel.

## Estado, persistência e compatibilidade

Salvar intenção de cada telhado: identidade, nome, pavimento, base, tipo, orientação aplicável, altura de referência, inclinação e quatro beirais. Não persistir como intenção faces, perfis, alturas ou linhas derivadas.

Parâmetros acompanham salvamento/reabertura, desfazer/refazer, cópia de projeto e arquivo nativo. Duplicação de pavimento copia telhados com novas identidades e parâmetros independentes; remoção do pavimento remove seus telhados, com restauração coerente pelo histórico. Telhados sobrepostos continuam entidades separadas em todos esses fluxos.

Seleção, visibilidade das referências, direção do perfil e sentido de observação são estado de sessão, sem gravação no histórico do projeto. Centro/zoom são compartilhados com Planta/Fiada e reutilizam a preferência local por projeto. Consulta ou alternância de modo não cria alteração na intenção persistida. Projetos anteriores continuam utilizáveis sem telhados presumidos. Respeitar somente leitura, processamento, bloqueios de edição e recuperação de salvamento existentes, com validação coerente no cliente e no transporte/API.

### Convenções da implementação

As cinco decisões funcionais identificadas na revisão foram resolvidas pelo solicitante e incorporadas às seções responsáveis acima. Representação numérica, limites seguros e regras geométricas devem ser registrados nos contratos responsáveis antes dos algoritmos, respeitando as precisões de entrada e a exatidão das operações acordadas. Não inventar mínimos construtivos, valores iniciais de altura/inclinação ou padrões por material. A implementação foi autorizada posteriormente, conforme o registro de escopo; essa preparação não autoriza ampliá-lo.

## Critérios de aceite

- [x] **A01** — Modo Telhado aparece junto a Planta e Fiada, conserva o pavimento ativo e compartilha centro/zoom com Planta e Fiada, sem modificar o projeto ao alternar nem exigir mudança da relação atual entre Planta e Fiada.
- [x] **A02** — Paredes e laje são referências atenuadas e ocultáveis, sem edição no modo Telhado; encaixes ajudam a posicionar a base sem exigir essas referências ou vinculá-las ao telhado. Encaixe de parede tem prioridade visualmente indicada sobre a malha, e entrada numérica exata prevalece sem ajuste silencioso.
- [x] **A03** — Criação por dois cantos apresenta prévia e medidas, permite configuração e confirmação, e cancelamento não deixa entidade ou operação persistida.
- [x] **A04** — Telhados de uma, duas e quatro águas respeitam base retangular alinhada aos eixos, orientação e inclinação uniforme acordadas, incluindo a configuração quadrada de quatro águas. Criação inicia em duas águas, cumeeira vertical, altura padrão das paredes do pavimento e inclinação de 20%, editáveis antes de confirmar; troca para uma/duas águas exige nova escolha de orientação. Quatro águas tem orientação calculada pela base.
- [x] **A05** — Altura é relativa à cota do pavimento na referência definida para o tipo, sem presumir topo de paredes ou exigir novo pavimento; alturas derivadas são coerentes com a inclinação e acompanham mudanças da cota do pavimento mantendo a forma e a altura relativa.
- [x] **A06** — Quatro beirais independentes iniciam em zero, têm associação visual com suas bordas e ação de aplicação aos quatro lados; planta distingue base e cobertura. Alteração de beiral estende as superfícies sem deslocar cumeeira ou mudar inclinação/altura de referência. Em quatro águas, encontros seguem as interseções das superfícies prolongadas até o contorno, inclusive com zero em um lado e extensões adjacentes diferentes, sem fechamento vertical compensatório.
- [x] **A07** — Planta e perfil lateral sem corte nas direções X/Y mostram a mesma configuração atual, incluindo beirais e alturas. Inverter observação permite consultar os quatro lados, atualizando sentido e projeção sem alterar o telhado ou criar histórico. Perfil usa escalas iguais nos dois eixos, direção/unidades identificadas, linha da base tracejada e encontros visíveis sem duplicação; diferenças de altura nas bordas aparecem na projeção correspondente. Campos inválidos impedem confirmação sem substituir os dados confirmados.
- [x] **A08** — Seleção pelo desenho/lista, movimento, alças, dimensões numéricas, giro de 90°, duplicação e exclusão preservam identidade, retangularidade e associação dos beirais às bordas. Giro usa o centro da base e quatro acionamentos restauram exatamente o original; alças mantêm lado/canto oposto fixo e edição numérica mantém o canto de referência destacado. Confirmação/cancelamento seguem o editor.
- [x] **A09** — Vários telhados independentes podem coexistir e se sobrepor, com escolha inequívoca do alvo, sem união, recorte ou alteração automática de paredes/lajes.
- [x] **A10** — Dados sobrevivem a salvamento, reabertura, histórico, cópia e arquivo nativo; duplicação/exclusão de pavimento tratam identidades e independência; projetos legados abrem sem telhados presumidos.
- [x] **A11** — Somente leitura, bloqueios, recuperação de salvamento e validação de transporte preservam os dados; consulta, referências e estado de sessão não criam edições ou interferem em Planta/Fiada. Trocas de contexto cancelam gestos em andamento e, havendo parâmetros alterados no painel, oferecem aplicar/descartar/continuar editando, inclusive ao selecionar outro telhado; erros impedem aplicar e prévias nunca migram para outro contexto.
- [x] **A12** — Contratos responsáveis registram o comportamento e as convenções geométricas aprovadas, revendo a exclusão atual de telhados no PRD e preservando os limites desta task, sem introduzir orçamento, estrutura, união automática ou exportação nova.
- [x] **A13** — Dimensões positivas, altura relativa não negativa, inclinação positiva e beirais não negativos respeitam unidades e até duas casas decimais acordadas. Zero é válido para altura e beirais, inválido para dimensões e inclinação. Altura/inclinação não recebem valores automáticos; precisão excedida e limites numéricos seguros são validados sem arredondamento silencioso nem alegação de limite construtivo.
- [x] **A14** — Campos do painel atualizam a prévia sem confirmação individual por perda de foco. Aplicar alterações confirma o conjunto válido em uma operação de histórico; cancelar preserva os dados anteriormente confirmados. Na criação, a ação de criar confirma o conjunto. Nenhuma troca de seleção confirma campos silenciosamente.

Escolher a conferência proporcional ao impacto conforme a política central de qualidade. Os critérios descrevem resultados e não impõem suíte completa, matriz de navegadores ou homologação ampla.

## Resultado

Implementação autorizada e concluída em 30/11/2026. Critérios A01–A14 verificados tecnicamente; aceite manual permanece pendente de manifestação explícita do solicitante. Sem commit, push ou publicação desta implementação. A especificação foi criada após o commit local `85aed53` do ajuste anterior na Fiada; os registros abaixo preservam sua evolução antes da autorização de implementação.

Na etapa inicial de especificação, a conferência foi restrita ao documento, modelo e referências locais, sem testes do aplicativo ou build. As evidências da implementação estão registradas ao final.

### Revisão da especificação — 30/11/2026

Revisada a consistência de escopo, geometria, interação e persistência. Corrigida a exigência excessiva de câmeras separadas para todos os modos, preservando o comportamento atual de Planta/Fiada. Explicitados o efeito da mudança de cota do pavimento, a preservação dos parâmetros ao trocar o tipo e exemplos aritméticos de inclinação. Corrigida a promessa de visibilidade de todas as faces no perfil.

Na revisão, foram identificadas decisões ainda não fechadas para beirais assimétricos de quatro águas, natureza do perfil, pivô/ancoragem, entradas/encaixes e transições com prévia. Foram registradas como pendências explícitas naquele momento, sem aprovar soluções novas em nome do solicitante; a resolução posterior está registrada abaixo. Conferência restrita ao documento, referências e whitespace; sem código do aplicativo, testes ou build.

### Definições complementares aprovadas — 30/11/2026

Após concordância explícita do solicitante, incorporadas as cinco definições: extensão das superfícies e seus encontros em quatro águas, perfil como projeção lateral X/Y sem corte, giro pelo centro e ancoragem do redimensionamento, regras de entradas/encaixes e transições com alterações não confirmadas. Atualizados os critérios existentes e acrescentado A13 para entradas, preservando os IDs anteriores.

As pendências funcionais da revisão foram substituídas pelas regras aprovadas. O pedido continua restrito à especificação; aprovação das definições não autoriza implementar nem confirma aceite manual. Conferidos consistência, referências locais e whitespace, sem testes do aplicativo ou build.

### Experiência de edição e observação aprovada — 30/11/2026

Incorporadas, após concordância explícita do solicitante, a confirmação conjunta por Aplicar alterações sem confirmação individual ao sair dos campos, a escolha explícita de tipo/orientação e a ação Inverter observação no perfil. A proteção de rascunhos abrange selecionar outro telhado. Atualizados A04, A07 e A11 e acrescentado A14, preservando os IDs anteriores.

Mantido somente o trabalho de especificação. Conferidos consistência, referências locais e whitespace; nenhum código do aplicativo alterado e nenhum teste ou build executado.

### Implementação e verificação técnica — 30/11/2026

Entregue modo Telhado no aplicativo, com editor e painel próprios, câmera de sessão, base por dois cantos, referência ocultável de paredes/laje, encaixes e campos exatos. Modelo aceita uma/duas/quatro águas, beirais por lado e giro exato pelo centro, inclusive coordenadas intermediárias de meia unidade interna. Projeção das faces é derivada dos planos do Caderno Técnico; não há união entre telhados nem alteração da alvenaria.

| Critérios | Resultado técnico |
|---|---|
| A01–A02 | Modo e câmera independentes, pavimento preservado, referências não editáveis e encaixe de parede prioritário. Campos não são arredondados à malha. |
| A03–A04 | Criação por dois cantos e confirmação conjunta; tipo sem pré-seleção, escolha explícita do lado baixo/direção de cumeeira e quatro águas com ápice pontual em base quadrada. |
| A05–A06 | Altura relativa ao pavimento, forma e alturas da cobertura derivadas sem apoiar/recortar paredes; exemplos independentes de inclinação e faces com beirais assimétricos, inclusive zero, cobertos. |
| A07 | Perfil ortográfico X/Y com inversão de observação, linhas visíveis, base tracejada, escala uniforme e alturas relativas. Rascunho inválido retira a forma/perfil dependentes, conservando a base identificável e os dados confirmados. |
| A08–A09 | Movimento, alças, edição numérica ancorada, giro, cópia, exclusão, escolha de sobreposições e consulta por lista; identidades e ordem dos elementos preservadas nas edições. Quatro giros restauram o original. |
| A10–A11 | Formato 41, leitura de legados sem telhados, arquivo/API/cópia e histórico; duplicação de pavimento independente e exclusão sem órfãos. Somente leitura, falhas recuperáveis, rascunhos e gestos protegidos nas transições. Telhados não invalidam composição de alvenaria. |
| A12–A14 | PRD RF-25 e contratos responsáveis atualizados. Precisões, limites derivados e erros validados; campos do painel não confirmam no blur e Aplicar confirma o conjunto. Perfil/sentido são consulta sem histórico. |

Validação ampliada para domínio/estado, formatos, API, Chrome e build porque há nova geometria editável, modo de interação e intenção transportada. Evidências locais ignoradas em `.tools/t046/`, com códigos de saída em `checks.json`:

- `unit-final.log`: 37 testes de geometria/estado aprovados em 1,96 s. `geometry-final.log`: os 11 testes de geometria foram revalidados em 390 ms após acrescentar a proteção de produtos com coordenadas extremas; não somar como cobertura adicional. `unit-initial.log` mantém a conferência anterior de formatos/pavimentos preservados.
- `formats-final.log`: 82 cenários aprovados em 2,41 s, 264 fora do filtro. O recorte mantido agora inclui telhados. Ajustadas expectativas de migração para incluir a coleção vazia e fixada a fronteira histórica do concreto em 39, substituindo a expectativa móvel de versão atual menos um, sem remover asserções.
- `api.log`: um cenário por injeção HTTP aprovado em 2,40 s, abrangendo gravação, cópia, coordenadas fracionárias de giro e rejeição de inclinação inválida, pavimento ausente, ID duplicado e telhado em envelope anterior, preservando a revisão salva.
- Chrome, quatro cenários distintos aprovados em recortes direcionados: criação/formulários em `browser-forms-final.log` (dois cenários, 21,2 s); gestos, histórico/atalho, câmera, cópia/exclusão e contexto em `browser-keyboard-final.log` (um cenário, 19,3 s); falha antes de navegar e recuperação em `browser-final-contracts.log` (cenário de falha aprovado em 4,8 s; o outro cenário dessa execução falhou e foi corrigido/revalidado separadamente). Não declarar essa execução mista como suíte aprovada nem somar repetições como cobertura adicional.
- As falhas pertinentes identificaram captura tardia do valor do seletor após descarte, cancelamento nativo de arraste do SVG após alternar modos e necessidade de aguardar salvamento antes de navegar. Corrigidas no aplicativo e revalidadas. Corrigidos também os passos de reabertura pela lista e espera do estado Salvo no teste de atalho; sem ampliar timeouts ou enfraquecer asserções.
- `build.log`: tipos frontend/API, empacotamento e servidor aprovados, Vite em 13,05 s. Mantidos avisos existentes de anotações de dependências/tamanho de bundle. Após esse build, a correção pontual do atalho global no modo Telhado foi conferida pelo cenário Chrome de gestos/histórico e lint final, sem repetir empacotamento.
- `lint-final.log`: todos os arquivos de código/teste alterados aprovados, sem avisos. `diff-final.log`: diff sem erros; referências e whitespace da task conferidos. Capturas `editor.png` e `editor-900.png` inspecionadas, com campos e controles legíveis e rolagem interna do painel; sem homologação de uma matriz ampla de telas.

O preparo inicial do ambiente no sandbox acusou indisponibilidade da porta 55432. A inspeção CIM foi restrita; com permissão adequada, identificado o processo da porta e repetido uma vez o preparo mantido, que confirmou PostgreSQL 18/ecovit_test, Chrome e portas de teste. Logs `environment.log` e `environment-retry.log`. Nenhum processo desconhecido encerrado; cenários usaram schema isolado e servidor próprio na 5174, preservando a 5173.

Aceite manual sugerido: criar uma cobertura de cada tipo no modo Telhado, conferir beirais diferentes pelos quatro lados do perfil, editar/cancelar parâmetros, consultar a Planta e reabrir o projeto. Esse roteiro é sugestão para o solicitante; não foi registrado como aceite manual.

### Revisão antes do teste manual — 30/11/2026

Revisão solicitada pelo usuário, mantendo o escopo da T-046 e seu aceite manual pendente. Identificados e corrigidos:

- Marcas de orientação de uma água interceptavam as alças de um telhado confirmado. Agora ficam no rascunho, preservando a prioridade das alças.
- Alças após giro com posições de meia unidade podiam arredondar a dimensão no formulário e deslocar o canto oposto. O gesto agora conserva exatamente o canto fixo e a precisão das dimensões; cruzar esse canto não inverte lados/beirais.
- Movimento encaixava cursor e base em sequência, podendo produzir deslocamento extra em arrastes curtos. Agora o delta usa o cursor bruto e a base recebe somente um encaixe.
- Escape não encerrava o deslocamento da câmera. O gesto agora termina sem alterar o formulário ou criar histórico.
- Clique no telhado selecionado em região sobreposta era tratado como arraste e impedia a escolha contextual. Agora há distinção de clique/movimento, com o limiar existente de 3 px e sem escrita em um simples clique.
- Abertura da conta podia permitir que ações de sessão continuassem apesar do fechamento adiado pelo rascunho. A transição é resolvida antes de abrir o painel da conta, preservando continuar editando/aplicar/descartar.
- Prévia de base inválida podia encaminhar medidas não finitas ao SVG; passou a usar somente dimensões representáveis. Enquadramento também conserva escala positiva em área pequena.

Contratos de geometria/interação atualizados. Verificação proporcional ampliada para testes de alças e Chrome porque os problemas afetavam precisão geométrica, distinção de gestos e transições com rascunho:

- `review-unit.log`: 19 testes de geometria aprovados em 492 ms, incluindo as quatro alças após giro e recusa de inversão de lados ao cruzar o canto fixo.
- `review-browser.log`: três cenários Chrome aprovados em 30,6 s, cobrindo alças de uma água, precisão após giro, deslocamento curto, Escape na câmera, proteção ao abrir a conta e dimensões inválidas no SVG.
- `review-browser-selection.log`: dois cenários Chrome aprovados em 19,0 s, cobrindo clique sobreposto com alvo já selecionado e revalidação direcionada de movimento curto/Escape após introduzir a distinção clique/arraste. São quatro cenários distintos nesta revisão; não somar a repetição como cobertura adicional.
- `review-types.log`: tipos frontend/API aprovados. `review-lint.log`: lint dos arquivos alterados nesta revisão aprovado sem avisos. `review-diff.log`: diff sem erros e referências/whitespace da task conferidos. Códigos de saída registrados nos logs e em `review-checks.json`.

Nenhuma falha remanescente identificada nesse recorte. Evidências anteriores dos contratos preservados de transporte, persistência e empacotamento foram aproveitadas; não repetidos formatos, API, build ou homologação ampla sem alteração correspondente. O ambiente de testes já estava preparado e não foi rediagnosticado; Chrome usou servidor próprio na 5174, preservando a 5173. Aceite manual continua pendente. Sem commit, push ou publicação.

### Integração solicitada — 30/11/2026

Solicitante pediu commit e push após a implementação, revisão e explicação da altura de referência durante o teste manual. Autorizada integração das alterações da T-046 na main de marcusrox/ecovit e publicação pelo workflow existente. Mantidas as evidências técnicas anteriores; conferidos escopo e diff antes do commit. A confirmação da publicação depende do resultado do workflow da revisão enviada. Aceite manual permanece pendente; a pergunta sobre altura de referência não foi interpretada como aprovação.

O commit `75a63e9` foi enviado à main. O primeiro workflow aprovou lint, mas a suíte configurada encontrou uma expectativa de migração em `tests/unequal-heights.test.ts` que ainda não incluía `roofs: []`. Foram 860 testes aprovados, um com falha e 31 dispensados pela configuração existente, em 46,17 s; build e deploy não executados nessa revisão. Corrigida a expectativa para refletir a coleção vazia do formato 41, preservando a comparação integral do modelo e as asserções de composição. A nova revisão depende do workflow subsequente para confirmar publicação.

Revalidação local direcionada: os 11 testes de `tests/unequal-heights.test.ts` aprovados em 996 ms, saída 0, log `.tools/t046/release-migration-test.log`. Sem alteração do aplicativo, afrouxamento de asserções ou ampliação de timeouts; a suíte completa permanece configurada no CI.

### Nomes e câmera compartilhada — 30/11/2026

Pedidos posteriores do solicitante autorizam afastar os nomes dos telhados das setas, usar a mesma técnica tipográfica dos nomes dos ambientes e conservar posição/zoom ao alternar Planta, Fiada e Telhado. A decisão de câmera compartilhada substitui a independência de câmera prevista na especificação original, preservando A01 e as evidências históricas anteriores.

- Nomes usam IBM Plex Sans, peso normal e a base de 13 px em 61% por `label-font.ts`, sem fonte fixa na tela nem limites artificiais. Posição calculada acima das setas do próprio telhado, acompanhando o zoom; a geometria das setas foi preservada. Nomes são desenhados depois de todas as faces, para não serem cobertos pelo preenchimento de outro telhado sobreposto. Rascunhos e nomes confirmados seguem o mesmo desenho, sem alteração da intenção.
- `ProjectCameraProvider` mantém centro mundial/escala por ID do projeto. Planta/Fiada e a planta de Telhado usam esse mesmo estado, com translação própria para as dimensões de cada área útil. A superfície inativa não modifica a câmera. Zoom/deslocamento em qualquer modo passam aos demais, sem Enquadrar automático. O botão de enquadrar continua explícito; perfil lateral e consulta construtiva conservam suas apresentações próprias.
- Reutilizada a preferência local de visualização, com a mesma chave/formato, salvamento ao concluir navegação, sair ou ocultar a página e recuperação de falha de preferência. Não incluída câmera no arquivo nativo, histórico, API ou documento. Guardas de rascunhos e cancelamento de gestos foram preservados.

Validação proporcional pela alteração do compartilhamento da câmera: seis testes unitários de preferência/controles tipográficos aprovados (1,49 s). Seis cenários distintos no Chrome aprovados, sem somar repetições: nomes/família/tamanho/separação das setas/camada acima das coberturas; câmera entre os três modos, zoom e deslocamento nos dois sentidos, redimensionamento e reabertura; edição por alças/giro; rascunho antes da conta/prévia inválida; navegação e preferência entre projetos/janelas; preferência inválida/falha de gravação. Fluxo novo de câmera passou em 27,2 s; conferência final de nomes e alças passou em 39,7 s com preparo. Inspeção visual da imagem final confirmou os nomes legíveis acima dos preenchimentos.

Uma execução inicial do fluxo longo de preferência atingiu os 30 s; a repetição com os mesmos limites passou em 26,2 s. A primeira asserção de altura da caixa de tinta dos glifos encontrou arredondamento do renderizador; passou a conferir exatamente o tamanho tipográfico e a transformação SVG, mantendo a razão 1,1, a expansão visual e as demais asserções, sem ampliar tolerâncias/timeouts. Build com typecheck e lint aprovados antes do ajuste final da camada de nomes; esse ajuste usa a evidência de compilação dos aspectos preservados e a conferência final dirigida de tipos, lint e navegador.

Logs ignorados pelo Git em `.tools/roof-camera/`: `types.log`, `e2e.log` (três casos aprovados e falhas iniciais acima), `e2e-final.log` (preferência e primeira revisão dos nomes aprovadas), `unit.log`, `build.log` e `lint.log`. Conferência final dos nomes acima das coberturas e edição por alças em `.tools/roof-labels/e2e-final.log`; imagem `labels.png` no mesmo diretório. Tipos/lint finais em `.tools/roof-camera/types-final.log` e `lint-final.log`. Aceite manual continua pendente, sem novo commit, push ou publicação.

Enquadrar passou a incluir a extensão dos nomes, medida pela mesma referência tipográfica, preservando a margem em telhados pequenos cujos títulos fiquem acima da cobertura. Cenário específico aprovado em 9,1 s (28,1 s com preparo), sem alteração do documento/histórico; evidência `.tools/roof-labels/frame-e2e.log`. Total desta melhoria: sete cenários distintos no Chrome, aproveitando as verificações anteriores dos aspectos preservados. Conferência de tipos e lint da entrega em `.tools/roof-camera/types-delivery.log` e `lint-delivery.log`.

### Padronização da área de Telhado — 30/11/2026

Pedido adicional implementado: grade com o fundo, cores, eixos e espaçamento adaptativo de Planta/Fiada; quatro controles transferidos para a barra superior; Propriedades com largura e recolhimento compartilhados e grupos de identificação/base, geometria, beirais e perfil. Campos longos usam uma coluna, ações de confirmação e exclusão seguem os estilos centrais; seleção/rascunho permanecem no componente quando o painel é recolhido. Seleção/criação seguem a apresentação compacta por ícone e dica em largura reduzida.

Conferência direcionada no Chrome motivada pela transferência dos controles e redução da largura do painel: cenário aprovado em 7,1 s (18,5 s com preparo), com ferramentas fora do canvas, grade adaptativa, seleção preservada ao recolher/reabrir e trocar modo, mesma largura de Planta, integridade de documento/histórico e ausência de sobreposição dos controles ou transbordamento do painel em 900×680. A inspeção da primeira captura menor revelou textos sobrepostos nos botões compactos; corrigido com os rótulos/ícones compartilhados e revalidado. Tipos e lint aprovados. Logs e capturas em `.tools/roof-camera/layout-*`. O sandbox bloqueou inicialmente a conexão ao banco isolado; execução autorizada fora do sandbox resolveu o bloqueio, sem mudar ambiente ou limites. Aceite manual permanece pendente.

### Confirmação de aceite manual — 2026-12-01

Solicitante confirmou expressamente o aceite das tasks T-041, T-045, T-046 e T-047 nesta data. Aceite manual registrado para a entrega atual, incluindo os ajustes documentados acima. As menções anteriores a aceite pendente preservam a situação histórica de cada etapa; o estado vigente é o do cabeçalho. Evidências e datas de execução técnica preservadas.

### Padrões de criação — 2026-12-01

Por solicitação posterior ao aceite acima, a criação por dois cantos passa a iniciar em duas águas, cumeeira vertical (Y), altura de referência copiada de defaultHeight do pavimento ativo e inclinação de 20%. Todos os campos continuam editáveis antes da confirmação; a cópia inicial não acompanha mudanças posteriores do padrão das paredes. Esta decisão substitui a ausência de valores iniciais descrita nos registros históricos, preservando os IDs A03–A05 e o aceite anterior.

Conferência proporcional por inspeção do preenchimento inicial, conversão de unidades e uso do pavimento ativo, sem alteração dos algoritmos geométricos. Cenário existente de criação atualizado para conferir os quatro padrões e conservar a edição posterior; não executado nesta entrega. Confirmação manual deste ajuste permanece pendente.

Lint aprovado (saída 0); diff conferido sem erros. Logs locais ignorados pelo Git em .tools/roof-defaults/lint.log e .tools/roof-defaults/diff.log.
