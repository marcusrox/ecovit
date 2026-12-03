# Visualização 3D

## Situação e responsabilidade — T-050

Contrato de [RF-26](../Ecovit-PRD.md#rf-26--visualização-3d-da-construção), implementado pela [T-050](../tasks/T-050-Visualizacao-3D-da-Construcao.md). A situação da verificação técnica e do aceite manual está registrada na task. A vista é arquitetônica e somente de consulta: deriva volumes da intenção confirmada, sem representar a composição peça a peça nem comprovar apoio, resistência ou viabilidade construtiva.

## Stack e integração

Usar Three.js com React Three Fiber estável compatível com React 19, linha 9, e WebGLRenderer/WebGL 2. OrbitControls atende giro orbital, aproximação e deslocamento lateral. Three.js faz a renderização; Fiber integra cena, ciclo de vida e atualizações ao React. Instalar/fixar versões compatíveis e tipos durante a implementação; esta decisão não autoriza atualização ampla das dependências existentes. Não adotar versões alfa, WebGPU como requisito, física, CSG genérico, carregador GLB ou biblioteca adicional de componentes sem necessidade concreta desta entrega.

Carregar o módulo e suas dependências apenas quando a vista for aberta. Integrar ao editor existente; não substituir Konva/SVG nas vistas 2D nem criar aplicação paralela. Projeção geométrica deve ser pura, testável e independente de React, Zustand e Three.js; a camada de cena converte seus resultados em recursos gráficos. Preservar IDs do modelo para rastreabilidade interna, sem persistir nós, malhas ou materiais. Não criar infraestrutura ou serviço de renderização remoto.

Fontes técnicas da decisão: [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html), [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html), [React Three Fiber e compatibilidade com React](https://r3f.docs.pmnd.rs/getting-started/introduction) e [renderização sob demanda](https://r3f.docs.pmnd.rs/advanced/scaling-performance). Versões exatas devem ser verificadas na implementação.

Implementação T-050: Three.js 0.187.0, React Three Fiber 9.8.2 e @types/three 0.187.0, fixados no lockfile. `src/domain/construction-view.ts` projeta a intenção em volumes e superfícies sem dependências gráficas; `ThreeView.tsx` mantém câmera/visibilidade na sessão e carrega `three/ConstructionScene.tsx` sob demanda. Esse renderer cria materiais, geometrias e OrbitControls, com descarte ao desmontar e tratamento de perda de contexto. Paredes usam intervalos sólidos entre a união dos vãos da mesma parede; lajes usam extrusão do contorno com furos e coberturas usam triangulação das faces. Nenhuma nova entidade ou versão de arquivo foi introduzida.

## Origem da cena e geometria

Ler somente a intenção confirmada do projeto atual. Exibir todos os pavimentos inicialmente; filtros de visibilidade não mudam o pavimento ativo do editor. Paredes são volumes contínuos com subtração dos intervalos dos vãos; lajes incluem seus furos; telhados usam as faces/alturas derivadas já existentes. Incluir o terreno existente como superfície horizontal na cota 0, sem espessura ou relevo, independente dos pavimentos e com controle próprio de visibilidade. Ausência de terreno não cria um automaticamente. Convenções de coordenadas, cotas, espessuras e exemplos pertencem ao [Caderno Técnico](../Ecovit-Caderno-Tecnico.md#representação-arquitetônica-3d--t-050). Reutilizar funções de domínio pertinentes, sem duplicar fórmulas de telhado no renderer.

A conversão gráfica deve conservar a orientação da planta vista por cima, com correspondência de lados verificável em planta assimétrica. Usar a convenção do Caderno também nas extrusões, UVs e recentragem da câmera; não corrigir o espelhamento apenas girando a câmera ou alterando dados do projeto. A câmera inicial continua em perspectiva oblíqua, com estado próprio de sessão; a correção de coordenadas não muda formato, orçamento ou vistas 2D.

A consulta não chama o motor nominal. Corpos retangulares e complementos recortados são derivados da intenção; complementos em degraus usam somente a composição atual para obter seu contorno efetivo. Se indisponível ou incompatível, informar consulta parcial e conservar a representação da altura original, sem usar resultado antigo. Rascunhos e arrastes de outros modos não alimentam a cena como intenção confirmada. Mudanças confirmadas e desfazer/refazer atualizam a projeção; câmera e visibilidade não recompõem a geometria. Não exigir mecanismo de atualização incremental por entidade antes de haver necessidade concreta de desempenho. Não usar peças de resultado antigo para completar a vista.

Não mostrar mobiliário/objetos, imagens de referência/personalizadas, medidas, textos, etiquetas, rosa dos ventos ou ferragens nesta primeira versão. Ausência desses elementos no 3D não os remove do documento. Não criar piso, relevo, escavação ou fundações como se fossem elementos projetados. O terreno na cota 0 é convenção gráfica, sem definir a implantação vertical real. Fundo e iluminação são apenas apresentação.

## Portas, janelas e materiais

Gerar representações genéricas por geometria parametrizada nos vãos, sem imagens ou catálogo externo. Respeitar largura, altura, base e localização; aparência existente orienta quantidade/disposição de folhas e orientação aplicável. Mostrar esquadrias fechadas, sem animação ou ângulo novo de abertura; símbolos/arcos de planta não são volumes. Aparência ausente usa representação genérica, sem preencher o documento. Vão livre não recebe folha ou caixilho. Material existente pode orientar a aparência visual; ausência usa acabamento neutro, sem inferir modelo comercial.

Espessuras de folhas, quadros e detalhes que não existem no domínio são convenções gráficas ilustrativas, contidas no vão e explicitamente sem significado construtivo. Não reduzir o vão bruto do modelo, alterar composição ou inventar especificações de compra. Representações genéricas não equivalem a detalhamento executivo de esquadrias. A aparência do material cadastrado deve distinguir madeira, alumínio, vidro e suas combinações de forma genérica; material ausente ou Outro usa acabamento neutro, sem interpretar a descrição livre como especificação visual.

Usar materiais leves, predominantemente opacos, iluminação simples e vidro visualmente distinto. Paredes usam tijolo ecológico aparente em tom terroso com padrão superficial leve, sem peças, furos ou juntas em volume; escala e limites de representação seguem o Caderno Técnico. Não incluir alternância para acabamento liso nesta versão. Terreno conserva a identificação do material existente por aparência leve, com repetição ancorada em textureOrigin, sem incluir a rosa dos ventos. Coberturas conservam a identificação cromática adotada na planta e podem receber marcas procedurais discretas, sem modelar telhas/painéis individuais nem usar sua repetição como quantidade real. A opacidade de 80% (transparência de 20%) das faces de telhado na planta não é transposta para as superfícies 3D: ocultação de camadas permite consultar interiores. Não incluir renderização fotorrealista, texturas remotas ou sombras dispendiosas como requisito inicial.

Traços e contraste das texturas de paredes e coberturas são reforçados para favorecer a leitura nas vistas gerais, mantendo dimensões e repetição dos padrões. Aplicar filtragem anisotrópica de até 4× nessas texturas e no terreno, limitada à capacidade gráfica disponível e mantendo mipmaps. A referência visual de 150%–200% depende do enquadramento, da tela e do ângulo; não constitui garantia de detalhe em qualquer distância. Não aumentar resolução, número de malhas ou renderização em repouso para esse ajuste.

### Ajuste de coberturas e terreno após a T-050

O terreno 3D reutiliza o tile do material confirmado na planta, inclusive Verde suave, Grama, Terra, Areia, Brita e Piso intertravado, mantendo escala e textureOrigin. Usar material sem influência da iluminação/tone mapping sobre suas cores: Verde suave conserva #eef3e8, sem granulação. Trocar o material confirmado atualiza a textura ao voltar à consulta, sem modificar terreno ou criar material próprio do 3D.

Todos os materiais de terreno exibem contorno fino em verde acinzentado escuro no perímetro confirmado, sem arestas internas da triangulação. O contorno acompanha a visibilidade do terreno e respeita a oclusão pela construção, preservando cor, textura e coordenadas da superfície.

Coberturas têm espessura somente ilustrativa, derivada do tipo e aplicada acima da face inferior fixa, com os valores e a medição normal à água definidos no [Caderno Técnico](../Ecovit-Caderno-Tecnico.md#representação-arquitetônica-3d--t-050). A derivação dos planos superiores e o fechamento apenas do perímetro externo pertencem ao Caderno Técnico. Essa apresentação substitui a superfície sem espessura da entrega inicial, sem gravar campo novo, alterar geometria de domínio, perfil 2D, medidas, área inclinada ou orçamento.

Na face superior, usar texturas procedurais locais: cerâmica com módulos alongados desencontrados e indicação de canais; fibrocimento com faixas suaves de ondulação em cinza; metálica com nervuras em cinza prateado; sanduíche com juntas de painéis. Outra e não informada mantêm acabamento uniforme. A repetição acompanha a direção da queda de cada água, com escala no espaço do projeto e sem esticar pela caixa envolvente. Não desenhar telhas/painéis individuais em volume. Face inferior e bordas têm a cor do material sem repetir as marcas da face superior. Compartilhar texturas por tipo na cena e liberar os recursos ao desmontar.

### Complementos de paredes — T-051

A [T-051](../tasks/T-051-Completar-Paredes-ate-o-Telhado.md) usa a superfície cadastrada como face inferior fixa, acrescentando a espessura acima conforme o Caderno. Não deslocar altura/cota cadastradas nem usar aparência/espessura para alterar o limite da alvenaria. Representar o perfil comum confirmado em degraus ou recortado; ambas as faces têm alturas iguais e a folga transversal permanece visível. Não criar malha por tijolo: projetar um prisma do complemento por parede com textura na escala nominal. A consulta continua sem edição; estado técnico e aceite manual estão na task.

## Estado e interação

Entrada/retorno, gestos e guardas seguem [Editor e interação](Editor-e-Interacao.md#vista-de-consulta-3d--t-050). Câmera e visibilidade ficam em estado transitório por projeto, conservado ao alternar vistas durante a sessão; abrir outro projeto inicializa seu próprio estado. Não salvar esses dados no documento ou introduzir novas preferências persistentes para a navegação. Não alterar revisão, histórico, metadados, orçamento, composição ou diagnósticos do projeto ao consultar. A navegação não acrescenta formato ou campo persistente; o complemento de parede da T-051 segue seu próprio contrato de intenção e persistência.

## Renderização, disponibilidade e falhas

Planos próximo/distante acompanham a distância da câmera e a extensão dos elementos visíveis: enquadrar um terreno extenso não pode impedir a aproximação para inspecionar a construção, nem cortar os elementos distantes. Recalcular limites da cena somente quando geometria/visibilidade mudar; gestos de câmera ajustam a projeção sem percorrer novamente todas as malhas. Recentragem desloca posição, alvo e cursor de OrbitControls pelo mesmo delta.

O aviso de consulta parcial deve permanecer visível mesmo com o painel recolhido, inclusive quando todos os elementos forem omitidos por incompatibilidade. Esse caso não é apresentado como projeto vazio. Após perda de contexto, a mensagem de status não deve continuar convidando à navegação indisponível.

Renderizar sob demanda: invalidar ao mudar cena, câmera, tamanho ou visibilidade, mantendo quadros enquanto houver movimento/amortecimento. Parar quando estabilizar e suspender ao ocultar/fechar a vista. Reutilizar materiais/geometrias quando pertinente; liberar buffers, texturas, controles e contexto ao desmontar, evitando duplicação de recursos em entradas repetidas. Não construir um objeto por tijolo nem manter cena renderizando escondida.

WebGL 2 indisponível, perda de contexto ou falha ao gerar a cena não podem impedir acesso ao 2D ou modificar o projeto. Informar o problema e oferecer retorno; se houver reconstrução após restauração do contexto, usar o documento atual. Não apresentar cena antiga como atual. Projeto vazio tem mensagem própria e enquadramento seguro. Elementos com geometria incompatível devem ser identificados como omitidos/incompletos na consulta, sem reparo silencioso ou novos diagnósticos estruturais. Não prometer que uma cena sem erro gráfico comprova a validade construtiva.

A [política de qualidade](Qualidade-e-Desempenho.md#validação-proporcional-à-alteração) continua sendo a fonte única para seleção de verificações. Na implementação, observar custo de abertura, navegação e reentrada com projeto representativo; ampliar investigação somente pelo impacto observado, sem pressupor homologação completa ou criar metas numéricas sem evidência.
