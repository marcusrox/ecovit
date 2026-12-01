# T-049 — Medidas horizontais e sobre as águas no modo Telhado

**Tipo** — Implementação

**Resumo** — Meça no modo Telhado a distância horizontal e o comprimento acompanhando as águas, inclusive ao atravessar cumeeiras. As cotas ficam separadas das medidas de Planta e acompanham a geometria confirmada.

**Execução** — Verificada

**Data de execução** — 2026-12-01

**Aceite manual** — Confirmado pelo solicitante em 2026-12-01

## Alteração e limites

Especificação solicitada em 2026-12-01. O solicitante confirmou que o segundo valor deve representar o comprimento acompanhando a superfície das águas e pediu a criação da task, expressamente sem implementação. A criação desta especificação não autoriza implementação, commit, push ou publicação, nem constitui aceite manual da entrega.

Adicionar a ferramenta **Medida** ao modo Telhado no próprio editor, com uma entidade de medida contendo dois resultados: distância horizontal XY e comprimento sobre a cobertura de um telhado identificado. Medidas de Telhado e Planta são independentes, por modo e pavimento. Reutilizar os gestos, a linguagem gráfica e os contratos de medidas existentes nos aspectos preservados.

Não incluir ferramenta na prévia lateral de perfil, editor 3D, caminho livre com vários pontos, percurso mínimo sobre a cobertura, medição entre telhados diferentes, geração de peças ou novas exportações de desenhos de telhado. Medidas não modificam geometria, inclinação, área orçamentária, quantitativos ou custos. Não alterar o comportamento das medidas de Planta.

### Referências e contratos responsáveis

- [PRD](../Ecovit-PRD.md): ferramenta de medidas e RF-25.
- [Medidas e imagens](../arquitetura/Medidas-e-Imagens.md): dados, precisão, atração, criação, edição e representação das medidas atuais.
- [T-046 — Modo Telhado](T-046-Modo-Telhado.md) e [Editor e interação](../arquitetura/Editor-e-Interacao.md): canvas, câmera, referências, seleção, gestos e guardas de rascunhos.
- [Caderno Técnico](../Ecovit-Caderno-Tecnico.md): superfícies das águas e beirais. Documentar a derivação do percurso sobre essas superfícies antes de implementar o algoritmo.
- [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md): ferramenta Medida, rótulos, propriedades e acessibilidade.
- [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md) e [Persistência e compatibilidade](../arquitetura/Persistencia-e-Compatibilidade.md): confirmação, histórico, cópias, formato e validação cliente/API.
- [T-048 — Cobertura e orçamento](T-048-Cobertura-e-Orcamento-dos-Telhados.md): preservar independência das anotações em relação ao cálculo orçamentário.

Na etapa documental, os contratos vigentes foram preservados. A implementação foi autorizada em 2026-12-01; regras atualizadas nos documentos responsáveis, mantendo IDs e evidências anteriores. A extensão usa o formato 43.

## Ferramenta, criação e edição

Disponibilizar Medida na barra de ferramentas de Telhado com o ícone semântico central measure/Ruler, nome acessível e dica, no padrão do aplicativo. Seleção, criação de telhado e medição têm estados distintos; um clique de medida não pode criar, mover ou redimensionar um telhado inadvertidamente.

Manter o fluxo de três cliques: primeiro fixa início, segundo fixa fim, terceiro define afastamento e confirma a cota. O afastamento é somente gráfico e não muda os pontos medidos ou os dois comprimentos. Prévia é transitória; confirmar cria uma operação de histórico/salvamento. Pontos coincidentes não confirmam segmento. Escape, perda de foco e troca de contexto cancelam o gesto sem resíduos, conforme o contrato vigente. Navegação e zoom permanecem disponíveis.

Cada medida possui um telhado de referência escolhido por identidade, no mesmo pavimento. Usar o telhado selecionado como referência identificável; quando não houver seleção, permitir escolher entre os telhados candidatos no ponto inicial. Havendo sobreposição, exigir escolha explícita em vez de presumir o telhado mais alto ou o último desenhado. Se não houver candidato sob o ponto, exigir seleção explícita de um telhado do pavimento antes de confirmar a medida. O telhado de referência deve estar identificado durante a criação e nas propriedades da medida. Sem telhados no pavimento, informar a necessidade de criar um telhado para iniciar esse tipo de medida.

A seleção explícita prévia de um telhado já resolve a referência, mesmo se houver outros sobrepostos; não pedir a mesma escolha novamente. Sem referência prévia, um único candidato no ponto inicial pode ser adotado com identificação visível, e vários candidatos exigem escolha. Resolver a referência antes de efetivar o primeiro ponto: se não houver candidato, oferecer o seletor e aguardar um novo clique inicial após a escolha, sem guardar um início oculto. Cancelar o seletor não cria medida. Após fixar o início, conservar a referência durante os três cliques; trocar a referência nessa etapa cancela o candidato antes de iniciar outro. Nomes iguais devem ser distinguíveis pela identificação do elemento no pavimento.

Permitir selecionar e excluir a medida, arrastar o corpo e ajustar as duas pontas, conservando o afastamento e a ponta oposta conforme a ferramenta atual. Incluir medidas na seleção acessível do modo Telhado, com identificação distinguível e acesso aos dois resultados e ao telhado de referência. Prioridade de alças e resolução de sobreposição preservam a edição intencional. Reutilizar as guardas para não descartar ou aplicar silenciosamente um rascunho de telhado ao entrar na ferramenta.

Confirmar uma medida mantém a ferramenta ativa e permite iniciar outra, sem transformar o próximo clique em edição automática da recém-criada, conforme o fluxo atual. Não acrescentar campos numéricos de coordenadas ou nova edição do afastamento após a criação. A troca de referência de uma medida confirmada usa seletor nas suas propriedades e confirma a escolha válida em uma operação, sem alterar pontos/afastamento; Escape no seletor cancela a navegação não confirmada. Rejeitar referência de outro pavimento e preservar o confirmado em falha. Sem telhados disponíveis, bloquear somente a criação e a escolha de nova referência: medidas já existentes continuam consultáveis, selecionáveis, editáveis em XY e excluíveis, inclusive órfãs. Recolher/reabrir Propriedades conserva seleção e estado da ferramenta.

## Comprimentos e associação geométrica

**Horizontal:** distância euclidiana XY entre os pontos a/b, independente do afastamento da cota e das alturas. Não restringir a medida a eixos ortogonais.

**Sobre a cobertura:** seguir a projeção do segmento reto a/b sobre as superfícies do telhado de referência, incluindo beirais. Dividir o segmento nos encontros de águas efetivamente atravessados e somar os comprimentos 3D de cada trecho sobre sua face. Não usar apenas a reta espacial entre as duas pontas nem aplicar a inclinação nominal a toda direção sem considerar o percurso. Uma medida paralela à cumeeira pode ter os dois valores iguais; uma medida oblíqua depende da variação real de altura ao longo do segmento.

Usar as mesmas superfícies da planta/perfil, suportando uma, duas e quatro águas, base quadrada, beirais assimétricos, segmento sobre uma aresta e passagem pelo encontro superior. Trechos coincidentes com encontros e interseções repetidas não podem duplicar comprimento ou produzir segmentos fictícios. O afastamento gráfico da cota não determina quais águas são medidas.

Exemplos aritméticos, sem recomendação construtiva:

- Em uma água, 400 cm horizontais no sentido da subida com inclinação de 20% correspondem a aproximadamente 407,92 cm sobre a cobertura.
- Na direção de altura constante, 400 cm horizontais correspondem a 400 cm sobre a cobertura.
- Em uma água com variação de altura somente no eixo X e inclinação de 20%, um segmento com deslocamentos de 300 cm em X e 400 cm em Y mede 500 cm em XY e aproximadamente 503,59 cm sobre a cobertura, pois a variação vertical é de 60 cm. Aplicar 20% aos 500 cm diretamente daria um resultado incorreto.
- Em duas águas simétricas, um segmento transversal de 400 cm, com 200 cm horizontais de cada lado da cumeeira e inclinação de 20%, mede aproximadamente 407,92 cm sobre as águas, mesmo com as duas pontas na mesma altura. A reta entre essas pontas, de 400 cm, não representa o percurso solicitado.

Calcular antes do arredondamento de apresentação; mostrar unidades e até duas casas decimais em cm, seguindo o padrão atual. Não persistir comprimentos, alturas amostradas, encontros ou rótulos derivados. A precisão dos pontos de Telhado deve admitir as meias unidades internas já presentes na geometria dos telhados, sem deslocar silenciosamente um canto para fora da cobertura; preservar a precisão e validação atuais de Planta. Coordenadas/afastamentos e derivados respeitam os limites seguros existentes e não podem produzir valores não finitos.

Precisão acordada para esta extensão: pontos a/b de Telhado admitem múltiplos de meia unidade interna (0,05 mm, ou 0,005 cm), validados por inteiros seguros em dobro. Criação livre, atração e ajuste de pontas efetivam essa mesma grade; translação do corpo usa deltas nessa precisão para preservar o segmento. Afastamento permanece inteiro em unidades de 0,1 mm, com sinal, como na ferramenta atual. Pontos de Planta permanecem inteiros de 0,1 mm. Coordenadas derivadas da linha afastada e interseções do percurso podem ser fracionárias e não são quantizadas nem persistidas. Precisão de apresentação não redefine a precisão dos pontos salvos.

O contorno da cobertura é fechado: pontos nas bordas, cantos, cumeeiras e encontros são válidos. O comprimento sobre a cobertura deve ser invariável à inversão a/b e à câmera; não confundir o raio visual de atração com tolerância geométrica do cálculo. Tratamento de erros de ponto flutuante deve ser documentado com limites computacionais independentes do zoom, sem aceitar trechos externos reais. Um percurso degenerado ou não representável indica falha no segundo valor, conservando o XY válido e sem emitir NaN/Infinity.

Se o segmento não estiver inteiramente sobre o contorno efetivo do telhado de referência, manter a distância horizontal e indicar o comprimento sobre a cobertura como indisponível, com motivo claro. Não completar o percurso com outro telhado, prolongar superfícies para além dos beirais ou mostrar zero/valor anterior como válido. Permitir corrigir os pontos ou escolher explicitamente outro telhado do mesmo pavimento nas propriedades, sem reatribuição automática.

Pontos a/b permanecem em coordenadas XY do projeto: a associação fornece a superfície para o segundo cálculo e não constitui vínculo de movimentação das pontas. Alterações confirmadas de inclinação, dimensões, orientação ou beirais recalculam o valor sobre a cobertura nas coordenadas existentes; mover/girar o telhado não move a medida junto e pode tornar seu segundo valor indisponível. Altura de referência ou cota alteradas uniformemente não mudam o comprimento por si mesmas. Prévias não substituem o resultado correspondente à revisão confirmada.

Na criação/edição da própria medida, a prévia dos dois valores usa os pontos candidatos e a geometria confirmada do telhado de referência, sem salvar. Um rascunho de geometria do telhado não altera os valores das medidas confirmadas; entrar na ferramenta exige resolver esse rascunho pela guarda existente. Cancelar a medida restaura seus pontos/resultados confirmados, sem desfazer alterações de telhado já confirmadas por outra operação. Indisponibilidade do comprimento sobre a cobertura não impede confirmar uma medida XY válida com referência escolhida: a mensagem deve explicar o motivo e permitir correção posterior.

Excluir o telhado de referência preserva a medida e sua distância horizontal, limpa a associação removida e informa a necessidade de escolher outra referência para o comprimento sobre a cobertura. Não deixar ID inexistente no documento nem ligar a medida a outro telhado por nome. Desfazer restaura associação, telhado e resultados correspondentes. Remover o pavimento remove suas medidas junto com os demais elementos.

## Atração, representação e separação dos modos

Adaptar a atração às extremidades e segmentos da base, contorno com beirais, cumeeiras e encontros das águas dos telhados confirmados do pavimento ativo. Incluir extremidades de outras medidas de Telhado do pavimento. Não usar medidas de Planta, linhas de cota afastadas, textos, alças transitórias ou rascunhos como alvos. Atração não troca o telhado de referência: o cálculo continua associado ao ID escolhido.

Preservar prioridade de vértices, raio visual constante de 9 px, desempate estável, indicação do ponto efetivado e suspensão por Alt na criação e no ajuste das pontas. Paredes/laje visíveis no modo Telhado permanecem referências do editor; esta task não amplia seus alvos de atração além da geometria de telhados e medidas descrita acima. Não mudar o encaixe usado para criar/editar telhados.

Excluir a própria medida dos alvos durante edição. No terceiro clique, calcular somente o afastamento perpendicular, sem atração e sem alterar a/b. Alt pressionado/solto atualiza a prévia também com o cursor parado; atalhos não capturam digitação em campos ou diálogos. Soltar fora do canvas durante arraste cancela o gesto, conforme Planta. Medida confirmada sem referência continua oferecendo suas extremidades como alvos de outras medidas de Telhado, pois elas ainda têm coordenadas XY válidas.

Desenhar uma cota com linha, auxiliares, marcas e alças seguindo a linguagem das medidas atuais. Apresentar os dois valores juntos, distinguindo **Horizontal** e **Cobertura**, inclusive quando iguais. Indisponibilidade do segundo valor deve permanecer distinguível da distância horizontal válida. Rótulos seguem fonte/zoom e legibilidade atuais; reutilizar a preferência existente de exibição dos rótulos de medidas para ambos os modos, sem compartilhar as entidades. Ocultar o rótulo conserva linha/alças, e a prévia operacional permanece disponível.

Planta mostra, seleciona, edita, atrai e enquadra somente suas próprias medidas; Telhado faz o mesmo com as suas, no pavimento ativo. Medidas não aparecem em Fiada, na consulta construtiva ou no perfil lateral de telhado. O enquadramento de Telhado inclui os pontos medidos e as extremidades da linha afastada, conforme a regra atual de medidas, sem alterar a câmera ao simplesmente trocar de modo. Preservar a câmera compartilhada entre os modos.

A separação precisa alcançar todos os consumidores da coleção, incluindo as ferramentas de ambientes/segmentos que reutilizam a atração de Planta, indicadores de canvas vazio e seleção contextual; filtrar apenas a camada visual não atende ao contrato. Um pavimento contendo somente medidas de Telhado não cria conteúdo enquadrável fictício em Planta. No modo Telhado, medidas órfãs continuam enquadráveis mesmo após excluir a última cobertura. O enquadramento explícito altera a câmera compartilhada normalmente; a troca de modo, por si só, não enquadra ou reposiciona.

Exportações existentes de Planta/Fiadas incluem somente as medidas que seu conteúdo já suporta: medidas de Telhado não podem vazar para o PDF de Planta ou mudar seus limites de enquadramento. Não criar exportação de desenhos de Telhado nesta task. O PDF do Orçamento e seus totais permanecem inalterados.

## Estado, arquivo e compatibilidade

Reutilizar o modelo de medida e identificar explicitamente sua origem Planta/Telhado, pavimento e, quando aplicável, telhado de referência. Medidas existentes são de Planta, sem conversão, duplicação ou associação presumida a telhados. A separação deve valer também para seletores, hit-testing, atração, exclusão e renderizadores de exportação.

Salvar somente intenção: identidade, origem, pavimento, pontos, afastamento e associação aplicável. Validar no leitor compartilhado cliente/API unicidade de IDs, origem, precisão por modo e referência a telhado do mesmo pavimento; associação ausente é permitida no estado documentado de referência removida. Planta não aceita associação a telhado. Não persistir câmera, prévias ou comprimentos derivados.

A ausência de referência em medida de Telhado é um estado serializável válido, apresentado como sem telhado de referência; o leitor não exige provar uma exclusão histórica. Criar uma nova medida pela interface continua exigindo a escolha inicial descrita acima. ID informado mas inexistente/de outro pavimento é inválido, não deve ser silenciosamente apagado na importação. Origem ausente em formato legado corresponde a Planta; envelopes anteriores à extensão não aceitam os novos campos explícitos de origem/associação nem os pontos fracionários novos. Migrar sem materializar associação ou converter as medidas existentes. Estender também a aplicação/mesclagem de operações por pavimento para preservar os campos e referências dos demais elementos.

Criação/edição/exclusão e troca explícita de referência participam de histórico e salvamento, sem recalcular a alvenaria ou alterar o Orçamento. Somente leitura permite consulta/seleção, com edição bloqueada; processamento, falhas e recuperação seguem o mecanismo existente. Navegar/consultar não escreve.

Cópia de projeto, arquivo nativo e transporte preservam os dados. Duplicar pavimento copia as medidas independentemente e remapeia suas referências para os IDs dos telhados copiados daquele pavimento, sem apontar ao original. Alterar a cópia não modifica a medida ou telhado de origem. Não estender a duplicação isolada de um telhado para copiar automaticamente suas medidas nesta task.

## Critérios de aceite

- [x] **A01** — Medida está disponível na barra de Telhado, com criação por três cliques, prévia, confirmação, cancelamento e coexistência correta com seleção/criação de telhados, navegação e guardas de rascunhos.
- [x] **A02** — Cada medida exibe distância horizontal e comprimento sobre a cobertura em uma só cota, com unidades e identificação distintas; seleção/propriedades, exclusão, translação e ajuste das pontas seguem os contratos descritos.
- [x] **A03** — O percurso sobre as águas respeita as superfícies de uma, duas e quatro águas, beirais assimétricos e encontros/cumeeiras, incluindo segmentos coincidentes com arestas e passagem por ápice, sem duplicar trechos. Os exemplos numéricos são respeitados.
- [x] **A04** — Associação por ID é clara e ambiguidade em sobreposição exige escolha; falta de cobertura integral/referência conserva XY e indica segundo valor indisponível, sem completar por outros telhados ou exibir valor antigo como atual.
- [x] **A05** — Alterações confirmadas no telhado recalculam o comprimento sobre a cobertura, sem movimentar as pontas XY nem modificar o orçamento; exclusão da referência e desfazer seguem as regras de preservação/restauração da medida.
- [x] **A06** — Atração considera somente os alvos previstos para Telhado, com prioridade, raio, desempate, precisão e Alt coerentes; cantos com meia unidade interna não sofrem deslocamento silencioso que invalide o segundo cálculo.
- [x] **A07** — Medidas de Planta e Telhado são independentes por modo/pavimento em desenho, edição, seleção, atração e enquadramento; rótulos/preferência e câmera seguem as regras definidas, sem presença em Fiada ou no perfil lateral.
- [x] **A08** — Exportações existentes preservam as medidas de Planta e excluem as de Telhado de conteúdo e enquadramento; PDF do Orçamento e custos não mudam.
- [x] **A09** — Histórico, salvamento, reabertura, arquivo nativo, transporte cliente/API e cópias preservam intenção e independência, incluindo remapeamento das referências ao duplicar pavimento; formatos anteriores mantêm suas medidas como Planta.
- [x] **A10** — Leitor/validação rejeitam origem, referência ou precisão incompatíveis, pontos coincidentes e valores fora dos limites; somente leitura/processamento/falhas respeitam bloqueios e preservam dados confirmados e resultados independentes.
- [x] **A11** — Escolha prévia de referência, candidato único, sobreposição e ausência de candidato seguem a ordem descrita; trocar referência na criação cancela o candidato e a troca nas propriedades confirma só a associação, sem movimentar pontos ou perder dados em cancelamento/falha.
- [x] **A12** — Prévia da medida usa pontos candidatos sobre telhado confirmado, com confirmação XY válida mesmo quando o segundo valor está indisponível; medidas órfãs permanecem editáveis/enquadráveis e serializáveis após remover o último telhado, enquanto nova criação exige referência.
- [x] **A13** — Limites fechados, inversão das pontas, precisão de meia unidade e independência da câmera são respeitados, sem usar tolerância visual no cálculo; alvos de ambientes/segmentos, canvas vazio e demais consumidores de Planta excluem medidas de Telhado.

Selecionar a validação proporcional pelos contratos afetados conforme [Qualidade e desempenho](../arquitetura/Qualidade-e-Desempenho.md#validação-proporcional-à-alteração). Não impor homologação ampla, matriz visual ou novos serviços nesta especificação. Evidência técnica e aceite manual são registros separados.

## Resultado

Task criada em 2026-12-01, somente como especificação. Conferidos escopo aprovado, contratos vigentes de medidas e superfícies dos telhados, exemplos aritméticos, referências locais e whitespace. Implementação, verificação técnica e aceite manual permanecem pendentes. Nenhum código do aplicativo foi alterado por este pedido; as alterações locais anteriores pertencem aos pedidos anteriores. Sem implementação, commit, push ou publicação.

Revisão documental solicitada em 2026-12-01: esclarecidos precedência da referência selecionada/candidatos em sobreposição, momento da escolha e cancelamento, confirmação da troca de referência, precisão de pontos/afastamento, validade das bordas e invariâncias do percurso, prévia da medida versus rascunho do telhado e confirmação de XY com segundo valor indisponível. Explicitadas consulta/edição das medidas órfãs sem telhados no pavimento, serialização sem referência e filtragem de consumidores indiretos de Planta, além de captura de Alt, exclusão da própria medida dos alvos e preservação da câmera. Preservados A01–A10 e acrescentados A11–A13. Conferidos contratos e fluxos atuais, referências e consistência documental; sem implementação ou testes do aplicativo. Execução e aceite manual permanecem pendentes.

### Implementação autorizada e verificada — 2026-12-01

Solicitante autorizou a implementação da especificação revisada, expressamente sem commit nem push. Os registros anteriores descrevem a etapa documental; o estado atual é o do cabeçalho. Aceite manual da entrega permanece pendente.

- **A01/A02/A11** — Ferramenta Medida integrada à barra Telhado com o ícone central e estados próprios, três cliques, prévia, seleção acessível/contextual, propriedades e referência por identidade. Seleção prévia resolve sobreposição; sem referência, candidato único é adotado e múltiplos/ausência de candidato abrem escolha antes de guardar o início. Troca em criação cancela o candidato; seletor de medida confirmada conserva pontos/offset e permite Enter/clique ou Escape sem aplicar navegação. Corpo/alças seguem a precisão do modo, com limiar de 3 px, cancelamento fora, exclusão por botão/Delete e bloqueios de leitura. Recolhimento usa estado compartilhado existente.
- **A03/A04/A05/A06/A13** — Cálculo parametriza o segmento sobre os planos ativos, divide nos cruzamentos e integra o gradiente de cada trecho. Testes confrontam o resultado com recorte independente das faces em uma, duas e quatro águas, beirais assimétricos, bordas, ápice, encontros coincidentes, inversão das pontas e alturas uniformes; exemplos de 407,92 cm e oblíqua 503,59 cm aprovados. Pontos em meia unidade mantêm cantos de telhados girados, offset continua inteiro e derivados não são persistidos. Fora da cobertura/referência, XY permanece disponível e a Cobertura informa o motivo. Atração usa geometria confirmada e extremos de outras medidas de Telhado, com exclusão da própria, Alt e mesma prioridade/raio visual. Pontos não acompanham movimento da referência.
- **A07/A08** — Separação por origem aplicada aos consumidores de Planta: camada, hit-testing, seletor, alças, enquadramento, vazio, atração reutilizada por ambientes/segmentos e exportação. Medidas não aparecem em Fiada/perfil/consulta construtiva. Regressão específica conferiu que uma medida de Telhado não produz traços/textos nem altera limites na cena de Planta, enquanto a de Planta continua desenhada. Câmera compartilhada e labels.measure preservados. Conferência visual da captura final mostrou as duas linhas de valores legíveis na cota; sobreposição dos nomes de duas coberturas independentes do fixture não foi tratada como alteração desta entrega.
- **A09/A10/A12** — Formato 43 estende a coleção existente com mode opcional plan/roof (ausência mantém Planta) e roofId opcional. Validação cliente/API cobre precisão por modo, referências inválidas/de outro pavimento, origem, limites e pontos coincidentes; formato anterior com campos novos é recusado. Arquivo, hidratação/transporte, cópia importada profunda, duplicação de pavimento com remapeamento de roofId, mesclagem de operação local e histórico conferidos. Excluir telhado preserva medida/XY e limpa referência na mesma operação; desfazer restaura ambos. Chrome confirmou edição XY/enquadramento de órfã sem nenhum telhado, consulta somente leitura, guarda de rascunho, cancelamento, atualização após mudar inclinação e reabertura remota com as duas origens preservadas.

Validação proporcional ampliada pela nova interação SVG, cálculo de percurso, precisão por modo e formato/consumidores compartilhados: **142 testes unitários distintos aprovados em dez arquivos**. A rodada principal aprovou 141 em 1,52 s (`unit-final.log`); o caso adicional de exportação foi concluído no recorte de dez testes de roof-measurements.test.ts em 769 ms (`unit-export-final.log`), aproveitando os demais resultados preservados, sem somar repetições. **Seis cenários distintos no Chrome aprovados** na rodada final de aproximadamente um minuto: quatro da T-049 (8,0 s, 6,0 s, 7,8 s e 6,1 s) e duas regressões de Planta (atração/Alt/cancelamento em 10,8 s e cota afastada/histórico/transporte em 9,9 s). Tipos frontend/API aprovados; lint dos arquivos afetados aprovado e avisos finais de dependência de callback resolvidos e revalidados no arquivo correspondente. Diff e referências conferidos. Sem build ou matriz visual ampla: dependências/empacotamento não foram alterados e a rodada cobre os contextos de interação efetivamente modificados.

Correções durante a validação: o teste de independência da cópia importada detectou compartilhamento dos objetos a/b; importedCopy agora copia esses pontos por valor, também preservando Planta. O quarto cenário inicial detectou Escape não cancelando uma prévia, em conflito com manipuladores de Planta montados ao fundo; o cancelamento de Telhado passou a capturar teclado antes das atualizações desses manipuladores, respeitando campos/diálogos. O cenário específico passou após a correção em 8,8 s (18,9 s com preparo), seguido pela rodada final completa do recorte de seis. Incluídos cancelamento antes de undo/troca de contexto e Delete da medida selecionada, conferidos na rodada final; somente leitura não altera dados. Nenhuma asserção ou timeout foi enfraquecido.

Ambiente isolado já disponível, sem novo diagnóstico/preparo ou infraestrutura alternativa. Runners iniciaram servidor próprio em 5174, API 3002 e banco ecovit_test, sem tocar em 5173. Evidências locais ignoradas pelo Git em `.tools/t049/`: `unit.log`, `unit-copy-final.log`, `unit-final.log`, `unit-export-final.log`, `types-final.log`, `lint-final.log`, `lint-delivery.log`, `e2e.log`, `e2e-escape.log`, `e2e-final.log`, `diff-final.log` e `editor.png`. Caderno Técnico, PRD e contratos de medidas, editor/interface, estado e persistência atualizados. Sem commit, push ou publicação.


### Revisão da implementação — 2026-12-01

Revisão e correção solicitadas expressamente, sem commit nem push. Conferidos cálculo por planos, precisão e validação, ciclo de referência/cópia, separação de Planta e integração de eventos do editor. Encontrada e corrigida uma falha de edição (**A02/A06/A07**): pressionar e soltar uma alça sem arrastar reaplicava atração no ponto final, podendo deslocar uma ponta livre e gerar histórico. A regressão reproduziu, antes da correção, a mudança de a.x=200 para a.x=0 após clicar numa ponta posicionada com Alt perto da borda (`review-handle-before.log`).

Corpo e pontas agora exigem deslocamento de ao menos 3 px para efetivar a edição. Clique simples ou oscilação menor não grava nem atrai o ponto. Arraste efetivo continua aplicando atração/precisão, preservando ponta oposta e afastamento. A prévia temporária dos rótulos ocultos também passa a depender do início efetivo do arraste: simples pressão na alça não reexibe os valores. Criação por três cliques mantém sua prévia própria. Regra esclarecida no contrato responsável de Medidas e imagens; dados, fórmula, formato e comportamentos de Planta não mudaram nesta correção.

Validação proporcional ao gesto alterado: **dez testes de roof-measurements.test.ts aprovados em 474 ms**; **dois cenários distintos no Chrome aprovados em 22,8 s com preparo**. A nova regressão (5,5 s) confere clique sem alteração, pequena oscilação, arraste efetivo com uma só operação de histórico, ponta oposta/afastamento preservados e rótulos ocultos antes/depois do gesto, com prévia visível durante o arraste. A regressão de órfã sem telhado (7,1 s) confirma edição real de ponta, enquadramento e somente leitura. Tipos frontend e lint dos dois arquivos alterados aprovados, saída 0. Diff e referências conferidos. Evidências anteriores dos contratos preservados de geometria, API/formatos e exportação foram aproveitadas; sem repetir build, suíte ampla ou matriz visual. Nenhuma asserção ou timeout foi enfraquecido.

Ambiente isolado já preparado; testes com servidor próprio em 5174 e ecovit_test, sem novo diagnóstico ou intervenção na 5173. Evidências em `.tools/t049/`: `review-handle-before.log`, `review-e2e.log`, `review-types-final.log`, `review-lint-final.log`, `review-unit.log`, `review-format.log` e `review-diff.log`. Revisão não identificou outra falha pertinente no recorte conferido. Execução permanece Verificada; aceite manual permanece Pendente. Sem commit, push ou publicação.

### Aceite manual e integração autorizada — 2026-12-01

Solicitante confirmou expressamente o aceite das tasks T-048 e T-049, incluindo as correções das revisões registradas acima, e autorizou commit e push. Aceite manual confirmado nesta data; as menções anteriores a pendência preservam a situação histórica de cada etapa. Autorizada integração na main de marcusrox/ecovit e publicação pelo workflow existente, conforme AGENTS.md. Evidências e datas de execução técnica preservadas; a confirmação da publicação depende do resultado do workflow da revisão enviada.
