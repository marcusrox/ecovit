# T-047 — Exportar vistas construtivas das paredes em PDF

**Tipo** — Implementação

**Resumo** — Exporte as vistas construtivas de um pavimento em PDF, com cores, fiadas, ferragens e legenda. Paredes contíguas na mesma reta compõem uma única vista, preservando os perfis dos encontros.

**Execução** — Verificada

**Data de execução** — 2026-11-30

**Aceite manual** — Confirmado pelo solicitante em 2026-12-01

## Alteração e limites

Acrescentar **Vistas construtivas das paredes** ao campo **Conteúdo** da exportação de desenhos existente. Exportar todas as vistas do pavimento escolhido, sem seleção, filtro ou intervalo de paredes. Cada cadeia de paredes contíguas colineares gera uma única folha com sua extensão completa, conforme a consulta construtiva já mostra; uma parede isolada constitui uma cadeia de uma parede.

Reutilizar a apresentação e as regras vigentes da [T-045](T-045-Vista-Construtiva-da-Parede.md), integradas ao fluxo de geração, prévia e download da [T-037](T-037-Impressao-de-Planta-e-Fiadas.md). A nova opção gera somente vistas construtivas; combinar essas vistas com Planta ou Fiadas em um mesmo arquivo fica fora desta versão. Preservar as opções e comportamentos atuais de Planta, Fiadas e Planta e fiadas.

Referências: [Editor e interação](../arquitetura/Editor-e-Interacao.md), [Estado, histórico e operações](../arquitetura/Estado-Historico-e-Operacoes.md), [Interface e iconografia](../arquitetura/Interface-e-Iconografia.md), [Motor e diagnósticos](../arquitetura/Motor-e-Diagnosticos.md) e [Caderno Técnico](../Ecovit-Caderno-Tecnico.md). Atualizar os contratos responsáveis junto da implementação; esta especificação não altera o comportamento vigente.

## Interface e comportamento

### Acesso e configuração

- Usar o botão **Exportar desenhos** e a tela de preparação existentes. Não exigir abrir uma vista construtiva nem selecionar uma parede antes de exportar.
- Manter o seletor **Pavimento da exportação**, com um pavimento por arquivo. A escolha fica restrita à exportação e não muda o pavimento ativo do editor.
- O campo **Conteúdo** mantém Planta, Fiadas e Planta e fiadas e acrescenta **Vistas construtivas das paredes**. A nova opção está disponível independentemente do modo de origem; não alterar as escolhas iniciais atuais dos demais conteúdos.
- Ao escolher o novo conteúdo, ocultar seleção de fiadas, camadas da planta e escalas dos outros conteúdos. Mostrar **Escala das vistas construtivas**, inicialmente 1:20, com as escalas numéricas já oferecidas pelo exportador, comuns ao conjunto, e a opção Máxima com ajuste por página.
- Manter papel A4/A3, orientação retrato/paisagem e margens de 10 mm, comuns ao arquivo. Apresentar a quantidade de vistas a gerar, já descontadas as repetições colineares; após gerar, informar o total real de páginas, incluindo eventuais observações complementares.
- Não apresentar caixas de seleção, lista filtrável ou controles para escolher paredes. A seleção atual da parede no editor não limita nem modifica a saída.
- Manter **Cancelar**, **Gerar PDF** e **Baixar PDF**, com prévia do próprio arquivo, navegação e ampliação. Alterações de configuração invalidam o resultado anterior conforme a T-037.

Trocar o pavimento recalcula automaticamente as cadeias e a quantidade de vistas, mantendo papel, orientação e escala escolhidos. Essa troca invalida o PDF anterior, sem selecionar paredes ou gerar outro arquivo automaticamente. Separar na interface a contagem de vistas da contagem total de páginas: observações complementares não são vistas adicionais. Mensagens e controles continuam acessíveis por teclado e em janelas menores, conforme o diálogo existente.

### Agrupamento, encontros e ordem

Gerar uma folha de desenho por cadeia colinear, incluindo todas as paredes do pavimento exatamente uma vez como participantes frontais de uma cadeia. Usar o mesmo critério da vista construtiva: mesma reta/faixa transversal e extremidades contíguas, incluindo continuidade transitiva. Não unir por proximidade, contato apenas por vértice, folga, sobreposição inválida, faixa paralela diferente ou conexão por uma perpendicular. Preservar alturas, vãos e identidades de cada participante; o agrupamento existe somente na preparação da saída e não funde paredes no projeto.

Determinar as cadeias a partir das paredes confirmadas, independentemente da presença de peças no resultado. Deduplicar pela participação frontal, sem usar os perfis como integrantes da cadeia ou deduplicar apenas pela aparência do desenho. Consultar qualquer parede de uma cadeia deve resultar no mesmo conjunto frontal e contexto para exportação. Uma abertura na alvenaria não divide a cadeia: o que delimita a continuidade são as paredes e os critérios geométricos já existentes.

Incluir os perfis das paredes perpendiculares diretamente conectadas à cadeia, conforme a T-045, sem desdobrar seu comprimento. Uma perpendicular mostrada de perfil continua tendo sua própria folha frontal, sozinha ou com sua cadeia colinear. Sua presença como contexto não suprime essa folha nem cria uma folha extra para cada encontro.

Exemplos de contagem:

- Duas paredes contíguas na mesma reta: uma vista frontal conjunta.
- Duas paredes em L: duas vistas, cada uma com o perfil da vizinha pertinente.
- Duas paredes na mesma reta separadas por folga: duas vistas.
- Três paredes em T, sendo duas colineares contíguas: duas vistas, uma da cadeia e outra da perpendicular, com os perfis pertinentes.

Usar a ordem das paredes já adotada pelo editor para ordenar as cadeias, pela primeira participante nessa ordem. Identificar sequencialmente as vistas no arquivo, como **Vista construtiva 1**, e listar suas paredes frontais da esquerda para a direita. Essa numeração identifica a vista, não renumera paredes nem depende da quantidade de páginas de observações. Não apresentar o conjunto apenas como a parede usada internamente para calcular a projeção. Identificar separadamente as participantes de perfil. Conservar os nomes/IDs existentes e os nomes das aberturas por hospedeira, sem renumerar entidades.

Usar orientação longitudinal crescente da esquerda para a direita, conforme a orientação inicial da vista interativa, com indicação do sentido na miniatura. Não herdar a inversão, câmera, fiada destacada, seleção ou filtros de camadas da consulta em tela. Não oferecer inversão individual ou ajustes de composição de páginas nesta versão.

### Conteúdo das folhas

Cada vista ocupa uma folha inteira, com geometria completa e escala igual nos dois eixos. Incluir:

- Cabeçalho com projeto, pavimento/cota, identificação da vista e paredes frontais, além da escala.
- Alvenaria, preenchimentos, ferragens e identificações ligados, preservando paginação e alturas individuais, vãos, números das fiadas e cotas essenciais relativas ao piso. A numeração das fiadas permanece a do pavimento, sem reiniciar por parede ou perfil; não desenhar material acima do topo de cada participante.
- Cores e símbolos vigentes: meios tijolos diferenciados pelo tipo real da peça, canaletas, grautes verticais, preenchimentos horizontais, armaduras e grampos. Recorte de peça inteira no perfil não se torna meio tijolo.
- Continuidade gráfica do aço nos encontros até os pontos de perfil, inclusive o limite esquerdo, conforme as regras atuais, sem extensão até a borda nem alteração dos trechos nominais.
- Nomes das aberturas junto aos vazios e nas cotas; indicação da hospedeira quando necessária para distinguir nomes locais iguais.
- Miniatura de localização no pavimento, destacando a cadeia frontal, os perfis e o sentido de observação.
- Legenda de cores e símbolos presentes, explicando em texto o círculo com X como **grampo perpendicular à vista** e distinguindo material, preenchimento e aço sem depender somente da cor.
- Aviso de representação nominal e esquemática, com elementos internos revelados, sem comprovação estrutural ou detalhamento de fabricação.
- Rodapé com data e paginação contínua, incluindo as páginas complementares.

Excluir controles, painéis de inspeção, alças, hover, destaques de seleção e faixa da fiada consultada. Não acrescentar lajes, telhados, mobiliários ou elementos externos ao conteúdo construtivo já previsto na T-045. Não criar detalhamento de barras, cobrimentos, ancoragens ou entidades construtivas novas.

Manter cabeçalho, rodapé, lista de participantes, miniatura e legenda em áreas reservadas fora do desenho. Nomes das aberturas e identificações das paredes permanecem junto aos elementos correspondentes; números de fiadas e cotas ficam nas margens do desenho, sem encobrir peças ou ferragens. Distribuir cotas e textos considerando o espaço do papel para evitar sobreposições; preservar a altura real indicada pelas linhas de referência. Dimensionar textos e símbolos para leitura no papel, sem herdar tamanhos dependentes do zoom da tela. Cabeçalhos e listas extensas devem comportar todas as identificações, sem reticências que ocultem participantes.

Explicações extensas e pendências podem continuar em folhas finais de observações, vinculadas ao número da vista e às paredes pertinentes; manter a indicação e a referência da observação na folha de origem. Incluir os diagnósticos pertinentes ao pavimento mesmo quando não exista peça ou posição para desenhá-los. Avisos sem associação segura a uma vista ficam identificados como observações do pavimento, sem inventar vínculo geométrico. Não depender de painéis ou dicas da consulta interativa para comunicar pendências no PDF.

### Escala, disponibilidade e integridade

Enquadrar a extensão completa da cadeia e dos perfis, incluindo textos e cotas, independentemente do viewport, zoom ou deslocamento do editor. Em escala numérica, manter escala comum ao conjunto e permitir centralizar cada vista em sua própria folha; em Máxima, enquadrar cada vista individualmente. Não dividir uma vista em mosaico ou juntar várias vistas na mesma folha.

Em escala numérica, se alguma vista, incluindo suas cotas e áreas obrigatórias de identificação/legenda, não couber no papel/orientação/escala escolhidos, identificar a cadeia afetada e impedir a conclusão e o download de todo o arquivo até ajuste explícito. Não disponibilizar um PDF parcial contendo somente as vistas que couberam. Não cortar, omitir uma vista ou reduzir silenciosamente a escala. Manter a orientação existente para impressão em tamanho real/100%.

Exigir composição vigente, como a exportação de Fiadas. Resultado anterior retido para consulta em tela não habilita a exportação como atual. Não chamar o motor para exportar. Resultado parcial vigente conserva os elementos efetivamente gerados e suas pendências; não completar peças ausentes nem omitir silenciosamente cadeias sem peças. Pavimento sem paredes informa que não há vistas disponíveis e não gera folha fictícia.

Quando a composição vigente for parcial e uma cadeia não tiver peças geradas, manter sua folha com contornos e vãos confirmados, identificando a ausência de composição naquela vista e suas pendências disponíveis. Referências geométricas não devem parecer peças calculadas. Ausência de peças, por si só, não autoriza criar um diagnóstico específico ou reutilizar resultado antigo.

Capturar revisão confirmada e opções uma única vez ao iniciar a geração; tratar edições pendentes, alterações confirmadas ainda não salvas, somente leitura, cancelamento, falhas de recursos e nova tentativa conforme a T-037. Prévia e download usam os mesmos bytes. Mudança de opções durante a geração não libera arquivo divergente como atual.

Gerar, visualizar, baixar ou cancelar preserva documento, histórico, quantitativos, salvamento e contexto do editor, incluindo modo, pavimento, parede selecionada, câmeras, orientação e camadas da consulta construtiva. Configurações e agrupamentos são locais à exportação, sem novos campos persistidos.

### Organização da implementação futura

Estender a configuração, preparação de páginas e geração existentes em `src/app/drawing-export/`. Reutilizar as projeções, geometria, regras gráficas e paleta da vista construtiva; compartilhar somente os trechos necessários, sem manter uma cópia independente do renderizador. A saída usa transformação própria para o papel, sem navegar temporariamente pelo editor ou capturar sua área visível.

Preservar a geração local e o processamento sequencial das páginas. Não exigir saída vetorial nem reescrita geral do desenho; manter os padrões de PDF da T-037. Não criar editor de pranchas, serviço de PDF, persistência de vistas, filtros por parede ou revisão do motor construtivo.

### Ajuste máximo à folha — extensão autorizada em 2026-11-30

Adicionar **Máxima** como primeira opção dos seletores de escala de Planta, Fiadas e Vistas construtivas, inclusive na saída combinada Planta e fiadas. Cada desenho usa a maior transformação proporcional que o comporte inteiro na área útil, centralizado, reservando cabeçalho, cotas, identificações, miniatura/legenda e rodapé. As páginas podem ter escalas diferentes, inclusive entre Fiadas do mesmo conjunto; indicar a escala efetiva aproximada em cada cabeçalho. Não alterar os denominadores numéricos disponíveis, seus padrões iniciais nem o bloqueio de conteúdo que não cabe nessas escalas.

Preparar a representação em alto detalhe, usando como referência os 167% da vista construtiva, antes do redimensionamento para o papel. Conservar peças, canaletas, números de fiadas, preenchimentos e múltiplos traços de aço do resultado nominal, sem simplificar por causa da escala final pequena. Redimensionar pode tornar esses detalhes fisicamente pequenos, sem justificar cortar desenhos, inventar material ou mudar quantitativos. Rasterizar somente a folha final na resolução vigente, sem criar um bitmap enorme para a referência de detalhe. Papel e orientação continuam escolhidos explicitamente, sem mosaico, recortes ou novos dados persistidos. A prévia continua sendo o próprio PDF e mudanças de configuração exigem nova geração.

## Critérios de aceite

- [x] **A01** — A nova opção aparece em Conteúdo e usa o fluxo existente de geração, prévia e download. Ao selecioná-la, aparecem pavimento, papel, orientação, escala própria inicialmente 1:20 e quantidade de vistas, sem filtros por parede nem controles exclusivos de Planta/Fiadas. Trocar pavimento recalcula a contagem sem mudar o editor nem gerar automaticamente; vistas e total de páginas são distinguíveis, com controles e mensagens acessíveis.
- [x] **A02** — Todas as paredes do pavimento são incluídas frontalmente uma vez em suas cadeias, independentemente das peças disponíveis; paredes contíguas colineares geram uma só folha completa, inclusive cadeias com mais de duas paredes, alturas e vãos diferentes. Vãos não dividem cadeias; folgas, faixas distintas e conexões perpendiculares não as unem. A escolha interna de qualquer participante frontal não modifica o conjunto exportado.
- [x] **A03** — Encontros perpendiculares mostram os perfis previstos na T-045. A presença como perfil não suprime a vista frontal própria da vizinha; os exemplos de contagem em reta, L, T e com folga são respeitados.
- [x] **A04** — Ordem, numeração das vistas, identificação completa das paredes frontais/perfis e sentido de observação são claros e determinísticos, independentes da parede selecionada e da inversão da consulta. Nomes de aberturas continuam associados às hospedeiras corretas, inclusive quando há nomes locais iguais em paredes distintas.
- [x] **A05** — O PDF preserva geometria e linguagem gráfica vigentes, incluindo meios reais, canaletas, grautes, grampos e terminação do aço nos pontos de perfil. Todas as camadas previstas estão presentes sem destaques transitórios da interface.
- [x] **A06** — Cada folha contém cabeçalho, miniatura, fiadas na numeração do pavimento, cotas, legenda, indicação nominal e paginação, com textos legíveis no papel e sem sobreposição, inclusive alturas coincidentes e listas extensas de participantes. A legenda explica o grampo perpendicular sem depender de hover; observações extensas mantêm vínculo com as vistas e paredes.
- [x] **A07** — A geometria completa respeita a escala declarada e independe da câmera do editor, com a mesma proporção nos dois eixos e escala numérica comum às vistas. Em escala numérica, qualquer vista que não caiba com suas anotações obrigatórias é identificada e bloqueia o arquivo inteiro até ajuste explícito, sem corte, redução silenciosa, omissão ou mosaico.
- [x] **A08** — Composição indisponível/desatualizada e pavimento sem paredes recebem mensagem apropriada, sem arquivo enganoso ou folha fictícia. Composição parcial vigente mantém pendências e ausência real de elementos identificadas; cadeias sem peças conservam sua folha como referência confirmada, sem simular composição. Avisos sem posição ou peça aparecem nas observações pertinentes, sem vínculo geométrico inventado.
- [x] **A09** — Prévia e download correspondem ao mesmo PDF e revisão confirmada; alterações de opções invalidam o arquivo anterior. Falhas, cancelamento e nova tentativa preservam o trabalho e o contexto do editor.
- [x] **A10** — Em escalas numéricas, Planta, Fiadas e Planta e fiadas mantêm os comportamentos existentes. A extensão compartilha as regras da vista construtiva sem alterar motor, quantitativos, histórico, persistência ou salvamento.
- [x] **A11** — Máxima é a primeira opção em todos os seletores de escala de desenhos. Cada folha enquadra e centraliza seu desenho completo com alto detalhe e escala efetiva indicada, podendo diferir das outras folhas, inclusive Fiadas. Preserva o espaço das informações da folha, a identidade entre prévia/download e a integridade do projeto; alternativas numéricas mantêm o comportamento anterior.

## Resultado

Especificação criada em 2026-11-30 a pedido do solicitante. Incorporada a decisão de exportar todo o pavimento sem filtro por parede e gerar uma única folha por cadeia colinear completa, preservando os perfis dos encontros. Implementação, verificação técnica e aceite manual permanecem pendentes. A criação desta task não autoriza implementação, commit, push ou publicação.

Revisão documental em 2026-11-30: esclarecidos agrupamento independente das peças e da parede de referência, numeração das vistas/fiadas, troca de pavimento, contagem de páginas, disposição das identificações, bloqueio do arquivo inteiro quando houver vista que não caiba e tratamento de resultados parciais/avisos sem posição. Critérios A01, A02, A04 e A06–A08 detalhados, preservando os IDs e o recorte aprovado. Conferência de consistência com T-037/T-045, referências e diferenças do texto; sem implementação ou execução de testes do aplicativo. Estados de execução e aceite manual permanecem pendentes.

Implementação autorizada pelo solicitante e verificada tecnicamente em 2026-11-30. Os registros anteriores descrevem as etapas de especificação; a situação atual é a do cabeçalho. Aceite manual permanece pendente, sem commit, push ou publicação nesta entrega.

- **A01–A04** — Nova opção no diálogo, escala própria e contagem por cadeia, sem filtros de paredes. Preparação inclui cada frontal uma vez e mantém folhas próprias das perpendiculares. Casos unitários cobrem cadeia transitiva em T com alturas diferentes, L, folga, faixa paralela, outro pavimento, aberturas com nomes locais iguais e independência da referência interna. Fluxo no Chrome confirmou duas vistas para uma cadeia de três paredes e uma perpendicular, além de troca para pavimento vazio sem alterar o editor.
- **A05–A07** — Primitivas, paleta, miniatura e legenda compartilhadas em `construction-drawing.tsx`; navegação/seleção continuam na consulta. PDF usa transformação física própria, orientação crescente e camadas ligadas. Distribuição dos nomes das participantes e quebra dos nomes de aberturas reservam espaço no papel; chamadas apontam para o topo visível na posição de cada participante, incluindo paredes mais baixas. Conferidos PDF normal, perfil e referência parcial renderizados com Poppler. Medição do contorno de uma cadeia de 300 cm em 1:20: 150,199 mm no raster de 150 dpi, diferença de aproximadamente 1,18 pixel para os 150 mm esperados; sem mudança da escala para enquadrar. Vista que não cabe bloqueou a saída inteira no ensaio.
- **A08–A09** — Composição desatualizada, escala inválida e pavimento vazio bloqueiam a saída; composição parcial conserva a folha de referência e observações vinculadas. PDF parcial de duas páginas conferido com ausência de peças, diagnóstico da parede e aviso do pavimento sem posição. Falha da fonte incorporada foi informada, seguida de nova tentativa aprovada. Mudança de opções invalida o download; prévia usa o próprio arquivo. Documento, histórico, seleção, modo, pavimento, câmera, inversão e camadas foram preservados no fluxo da consulta.
- **A10** — Duas regressões de T-037 e três de T-045 aprovadas, cobrindo PDF de Planta/Fiadas, geração ultrapassada/falha, aço no perfil esquerdo, contexto com alturas diferentes e acesso/retorno/câmera. Sem alteração de motor, quantitativos, schema, banco ou persistência. Contratos de produto, editor e interface atualizados.

Validação proporcional ampliada pelo novo conteúdo PDF e pela extração do desenho compartilhado: 44 testes unitários aprovados em três arquivos (2,20 s); sete cenários distintos no Chrome aprovados, contando cinco regressões e os dois novos, sem somar reexecuções como cobertura adicional. Os dois cenários novos passaram na conferência do rodapé final em 43,7 s, incluindo preparo. Ajuste final das chamadas para o topo das participantes revalidado por inspeção e pelo recorte de sete testes de preparação/layout (1,77 s), aproveitando as evidências preservadas de geração. Build com typecheck e lint dos arquivos alterados aprovados; permanece o aviso de tamanho do chunk principal do build. Conferência de diferenças e referências realizada.

Correções durante a validação: fixtures completadas conforme o tipo Diagnostic e cota do pavimento de teste alinhada à altura-base, sem enfraquecer asserções ou ampliar timeouts. Uma execução perdeu o estado local da consulta por HMR durante edição; a repetição com arquivos estáveis passou. O sandbox bloqueou inicialmente o acesso ao PostgreSQL de teste; execução autorizada fora do sandbox usou banco isolado e servidor próprio em 5174, sem tocar em 5173. A medição inicial considerava somente preenchimentos; a conferência final considera o contorno real, preservando a tolerância de dois pixels.

Logs e evidências locais ignorados pelo Git em `.tools/t047/`: `unit-final.log`, `annotations-unit.log`, `e2e-final.log` (cinco regressões aprovadas e falhas iniciais descritas acima), `e2e-delivery.log` (dois cenários novos aprovados), `build-final.log`, `lint.log`, `diff.log`, `scale-final.log`, PDFs normal/parcial e PNGs da prévia/renderização. Aceite manual e publicação não são inferidos desses resultados técnicos.

Melhoria posterior solicitada em 2026-11-30: consulta construtiva recebeu controle de zoom no canto inferior direito, com reduzir/ampliar, percentual na referência de Planta/Fiada e Enquadrar. Botões ampliam pelo centro; roda mantém o ponteiro como âncora, usando a mesma câmera local. Cenário específico no Chrome aprovado (7,9 s; 19,9 s com preparo), verificando âncora, percentual, roda, teclado, enquadramento, retorno e integridade do documento. Lint dos arquivos afetados e inspeção visual aprovados; logs `zoom-e2e.log`, `zoom-lint.log`, `zoom-diff.log` e imagem `zoom-controls.png` no mesmo diretório de evidências. Commit e push da T-047 e dessa melhoria autorizados expressamente pelo solicitante; aceite manual continua pendente.

Correção após teste do solicitante em 2026-11-30: rótulos no PDF passam a acompanhar o topo visível de cada participante, incluindo as paredes mais baixas, em vez de permanecerem ancorados perto do cabeçalho. Manter afastamento adicional somente para evitar sobreposição de textos ou invasão de paredes mais altas. Nomes das frontais usam negrito e tamanho discretamente maior; perfis conservam distinção textual. Validação dirigida a A04/A06: oito testes de preparação/layout aprovados (2,86 s), cenário de exportação no Chrome aprovado (18,3 s; 31,2 s com preparo), inspeção da prévia do próprio PDF e lint aprovados. Logs `labels-unit.log`, `labels-e2e.log`, `labels-lint.log` e `labels-diff.log` em `.tools/t047/`.

Sobre o tamanho impresso, o solicitante esclareceu que a referência de 167% pertence ao zoom do editor e que o PDF foi testado em aproximadamente 1:70, A4 paisagem. A referência do editor corresponde aproximadamente a 1:19 no papel; 1:20 é a opção existente mais próxima. Foi escolhida explicitamente a manutenção da vista inteira, usando A3 quando couber, sem divisão em folhas. Orientação fornecida: selecionar 1:20, A3 paisagem e imprimir em tamanho real/100%. Não acrescentado ajuste automático de escala, mudança silenciosa do papel ou mosaico; permanecem o seletor existente e o bloqueio explícito quando a vista não cabe. Estas correções não confirmam aceite manual nem representam novo commit/push/publicação.

Extensão Máxima implementada por autorização expressa do solicitante em 2026-11-30. Antes da implementação foi criado o commit local `ad0e6cb`, contendo somente a correção anterior dos rótulos, conforme pedido. A decisão posterior de ajuste automático substitui a restrição histórica acima somente quando Máxima for escolhida; papel/orientação permanecem explícitos e não há mosaico.

- **A11** — Todos os seletores oferecem Máxima, mantendo padrões e alternativas numéricos. Planta/Fiadas usam enquadramento próprio por desenho; a união das extensões das Fiadas fica restrita às escalas numéricas. Vistas construtivas enquadram a projeção de alto detalhe junto com rótulos, cotas, traços e pendências, preservando cabeçalho/miniatura/legenda/rodapé. Cada cabeçalho identifica o denominador efetivo aproximado, sem arredondar a transformação. Representação ampliada é transformada diretamente no canvas ou SVG da folha, sem bitmap intermediário gigante nem alteração do motor/documento.
- Validação proporcional: 51 testes unitários aprovados em três arquivos (3,64 s), incluindo ajuste/centralização, escalas distintas, integridade e preservação das alternativas numéricas. Sete cenários distintos no Chrome aprovados: quatro para os conteúdos em Máxima e três regressões numéricas. Os quatro cenários finais de Máxima passaram em aproximadamente 1,1 min com preparo; verificaram o PDF baixado, escala indicada em cada folha, duas Fiadas com escalas diferentes, três paredes de tamanhos diferentes, todos os números de fiadas e múltiplos traços de aço, invalidação e contexto preservado. PDFs e rasterizações Poppler conferidos visualmente. Build com typecheck e lint dos arquivos alterados aprovados; permanece o aviso conhecido de tamanho do chunk principal. Sem validação adicional de banco ou motor, pois seus contratos não foram alterados.
- Um cenário intermediário esperava escalas diferentes para duas Fiadas que atingiam o mesmo limite de largura, portanto podiam corretamente usar o mesmo denominador. O fixture foi ajustado para que uma folha fosse limitada pela largura e outra pela altura; a asserção foi preservada e o recorte final passou, sem mudança de timeout. O limite ocupado da imagem construtiva inclui também extremos dos elementos e símbolos pendentes; conferência final dos testes unitários aproveita a evidência visual dos demais aspectos preservados.

Evidências locais ignoradas pelo Git em `.tools/pdf-maximum/`: `unit-final.log`, `e2e-final.log` (quatro conteúdos), `regression.log` (três regressões numéricas aprovadas e o caso intermediário descrito acima), `build.log`, `lint.log`, `diff.log`, PDFs e imagens de prévia/renderização. A opção Máxima permanece sem novo commit ou push nesta entrega; o pedido foi criar um commit antes da implementação. Aceite manual continua pendente.

Revisão solicitada em 2026-11-30: reproduzidos e corrigidos dois problemas. O enquadramento máximo usava a descida nominal de um grampo perpendicular, embora a vista desenhe somente círculo/X; uma descida pendente muito longa podia reduzir a parede sem necessidade. Passou a considerar somente o símbolo visível. A medição dos limites de Planta/Fiadas podia ignorar rótulos de aberturas em coordenadas negativas; agora posiciona a câmera de medição em região positiva, com espaço para as linhas de rótulos, e inclui os contornos visíveis dos vãos. Transladar o projeto conserva os limites relativos das anotações. Eliminada também a derivação duplicada da projeção no modo Máxima, compartilhando a mesma projeção com o layout de referência.

Conferência dirigida: o novo teste de grampo reproduziu a redução indevida e passou após a correção; o teste com fontes reais reproduziu a perda de rótulos em coordenadas negativas e passou após o ajuste. Foram aprovados 52 testes unitários em três arquivos (4,75 s) e quatro cenários no Chrome (1,7 min com preparo), cobrindo o caso negativo, Máxima em Planta/vista construtiva e a regressão numérica de Planta/Fiadas. O ajuste final dos limites do símbolo foi revalidado no recorte de dez testes construtivos (4,95 s), aproveitando as evidências dos aspectos preservados. Evidências em `.tools/pdf-review/`: `clamp-before.log`, `negative-before.log`, `unit.log`, `unit-final.log` e `e2e.log`. Nenhuma asserção ou timeout foi enfraquecido. Aceite manual permanece pendente.

Build com typecheck e lint dos arquivos revisados aprovados (`build.log` e `lint.log` no mesmo diretório). A compilação conserva o aviso conhecido de tamanho de chunk e os avisos de comentários de anotações das dependências; nenhum impediu a geração. Pedido adicional incorporado: Máxima passou a ser a primeira opção em todos os seletores, por reordenação da lista compartilhada, conferida por inspeção; valores iniciais controlados e alternativas numéricas preservados. Sem commit ou push adicional.

### Confirmação de aceite manual — 2026-12-01

Solicitante confirmou expressamente o aceite das tasks T-041, T-045, T-046 e T-047 nesta data. Aceite manual registrado para a entrega atual, incluindo os ajustes documentados acima. As menções anteriores a aceite pendente preservam a situação histórica de cada etapa; o estado vigente é o do cabeçalho. Evidências e datas de execução técnica preservadas.
