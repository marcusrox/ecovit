# Persistência e compatibilidade

## Recortes simplificados em encontros — nominal-v16

A composição vigente é nominal-v16. Resultados nominal-v15 e anteriores são descartados pelo leitor e recalculados a partir da intenção preservada; nominal-v16 continua sujeito à conferência exata por recomputação. O envelope permanece 48, sem campos novos de intenção ou migração SQL. Leitores anteriores recusam o resultado desconhecido em vez de interpretá-lo como nominal-v15. Alteração restrita ao corte horizontal mínimo dos tijolos compartilhados conforme o Caderno Técnico; canaletas conservam a validação existente.

## Complementos de paredes — T-051, formato 44 e nominal-v15

Formato 44 admite `model.walls[].roofCompletion` opcional estrito, conforme Modelo e geometria. Ausência conserva a parede retangular; não materializar vínculo em legados 9–43. Campos novos em envelopes anteriores são recusados. Cliente/API validam referência no mesmo pavimento e igualdade dos planos vinculados com a projeção pura do telhado. Perfil autônomo conserva seus planos sem UUID órfão. Cópias e transporte são independentes; duplicação de pavimento remapeia roofId.

Snapshots nominal-v9–v14 são antigos descartáveis, com intenção preservada e resultado marcado desatualizado antes da recomposição. Nominal-v15 acrescenta `pieces[].cut` opcional com eixo e polígono longitudinal/vertical derivado; ID e tipo continuam os da peça nominal de origem. Snapshots atuais exigem recomputação integral; não aceitar corte adulterado. Representação remota 1 e banco permanecem sem migração SQL, pois o documento transporta a intenção. Nenhum custo, área ou contagem é persistido no complemento.

## Medidas de telhado — formato 43

Formato 43 acrescenta model.measurements[].mode opcional plan/roof e roofId opcional. Ausência de mode mantém a medida como Planta. Planta conserva pontos inteiros de 0,1 mm e rejeita roofId; Telhado aceita a/b com valores finitos, limitados e inteiros seguros em dobro (meia unidade), com afastamento inteiro de 0,1 mm. Comprimentos derivados não são persistidos. Leitor compartilhado cliente/API valida unicidade de IDs, origem, precisão, pavimento e referência informada existente no mesmo pavimento. RoofId ausente é estado órfão legítimo; ID inválido não é apagado silenciosamente. Formatos 9–42 são normalizados sem converter medidas ou presumir vínculos; campos mode/roofId e precisão nova em envelopes anteriores a 43 são recusados.

Histórico, arquivo nativo e transporte preservam os campos; cópias e mesclagem por pavimento conservam independência. Duplicar pavimento usa mapa de novos IDs de telhado ao copiar referências das medidas. Excluir telhado limpa seus vínculos na mesma operação; excluir pavimento remove suas medidas. Sem migração SQL, mudança do envelope remoto ou da convenção do motor.

## Cobertura e orçamento dos telhados — formato 42

Formato 42 acrescenta model.roofs[].covering e budget opcionais/estritos. covering aceita type em ceramic/sandwich/fiber-cement/metal/other e description opcional com trim e até 160 caracteres. budget aceita coverPrice/structurePrice opcionais em centavos/m², inteiros seguros não negativos. Vazio não materializa preço zero. Validação compartilhada cliente/API preserva os limites e rejeita campos desconhecidos. Leitor normaliza 9–41 sem identificação/preços presumidos e recusa covering/budget em envelopes anteriores a 42. Não persistir área/custos derivados.

Arquivo, transporte, cópia de projeto/pavimento e histórico conservam os dados por valor. Envelope remoto 1 e composição nominal-v14 permanecem; sem migração SQL ou novas referências administrativas. Leitores anteriores recusam formato 42 pelo mecanismo de versões futuras existente.

## Telhados e formato 41 — T-046

Formato atual 41 inclui model.roofs com validação estrita compartilhada cliente/API e campos definidos em Elementos construtivos. Leitura de 9–40 migra sem telhados presumidos; telhados não vazios em envelopes anteriores a 41 são recusados. IDs participam da unicidade global; floorId deve existir. Validar limites da base expandida, produtos aritméticos e alturas globais derivadas; coordenadas de telhado admitem meia unidade interna para giro exato. Limite de 10.000 registros acompanha o limite de coleções de intenção, sem recomendação construtiva. Salvar somente parâmetros, sem faces/perfis/câmeras derivados. Arquivo, hidratação/transporte, cópia de projeto e histórico preservam a intenção; cópia de pavimento cria novos IDs e cópias profundas dos beirais. Remover pavimento remove seus telhados. Modelo legado sem coleção equivale a coleção vazia.

## Omissão de grampos por aberturas — composição nominal-v14

A composição nominal-v14 aplica a dispensa local de grampos impedidos por portas, janelas e vãos válidos conforme CT-17. Intenção, envelope 40 e representação remota 1 permanecem; sem migração SQL. Leitor compartilhado aceita snapshots nominal-v9 até v13 como resultados antigos descartáveis, preserva a intenção e marca o cálculo desatualizado antes da recomposição pelo motor atual. Snapshot nominal-v14 atual continua exigindo conferência integral por recomputação; adulteração é recusada. O fluxo remoto já transporta intenção sem resultado e recompõe em memória. Não reparar desenho, modificar programação nem salvar silenciosamente a recomposição.

## Concreto das lajes — formato 40

Formato 40 acrescenta model.slabs[].concrete opcional e estrito: consumption positivo em milésimos de L/m², loss não negativo em centésimos de %, class entre 30/40/50 (strings), price não negativo em centavos/m³ e source own/reference/cleared, todos opcionais. Números são inteiros seguros; cleared exige preço ausente, own/reference exigem preço e reference exige classe. Origens de concreto ficam na laje, nunca em project.priceSources. Leitor cliente/API normaliza 9–39 sem parâmetros presumidos e recusa concrete em envelopes anteriores. Não persiste área/volumes/custos. Cópia independente, arquivo e histórico preservam os parâmetros; representação remota 1 e nominal-v13 permanecem. Referências fixas concrete:30/40/50 reutilizam tabela, autorização, conflito, auditoria e repetição vigentes, sem migração SQL ou preços iniciais.

## Microconcreto — formato 39 e migração SQL 006

Formato 39 acrescenta project.groutBudget opcional/estrito, com cinco campos opcionais validados conforme Quantitativos, e identidades grout em priceSources. Leitor compartilhado cliente/API normaliza formatos 9–38 sem materializar parâmetros ou referências e recusa campos/identidades de microconcreto em envelopes anteriores. Leitores anteriores recusam 39; composição nominal-v13 e representação remota 1 permanecem. Parâmetros/origens/limpezas acompanham histórico, cópia independente e transporte; projeções não são persistidas.

A migração 006 insere somente os quatro padrões administrativos de consumo/perdas, sem preço de material e sem sobrescrever linhas existentes, inclusive nulas. Valores iniciais e unidades pertencem ao Caderno Técnico. As cinco referências independentes reutilizam ecovit_price_references: a coluna price guarda centavos apenas na chave price; nas demais, milésimos de L/m ou centésimos de %. API e Administração interpretam unidade pela identidade, validam consumos positivos e demais campos não negativos; não aceitam descrição/rendimento de superfície. Auditoria explicita a unidade escalada, com os mesmos controles de autorização, conflito esperado, repetição segura e CSRF da T-039. A migração é aplicada pelo workflow incremental existente; não requer alteração manual do banco do aplicativo.


[Índice da arquitetura](../Ecovit-Arquitetura-Tecnica.md) · [PRD](../Ecovit-PRD.md) · [Caderno técnico](../Ecovit-Caderno-Tecnico.md)

## Versão vigente e faixa suportada

### Rendimento nas referências de superfície — migração SQL 005

`ecovit_price_references.yield_milli` guarda rendimento positivo seguro em milésimos de m²/embalagem somente para itens `surface` com preço. NULL preserva referências antigas sem inventar rendimento; não converter zero em ausência. GET administrativo e lookup retornam `yield` quando cadastrado. POST administrativo exige, para preço presente, descrição e rendimento válidos; limpeza confirma preço/descrição/rendimento nulos juntos. Compara `expectedPrice`, `expectedDescription` e `expectedYield` na mesma transação, incluindo conflito por mudança exclusiva de rendimento, e conserva autorização, repetição segura e auditoria do conjunto. Outros grupos não admitem rendimento/descrição. Migração preserva preço/descrição existentes e é executada pelo fluxo incremental mantido, sem aplicação manual ao banco do aplicativo.

O projeto já comporta `yield` nas entradas de superfície: incorporação/cópia grava o conjunto com origem/descrições no formato 38, sem novo campo ou versão de envelope. Valores próprios e referências já capturadas permanecem estáveis; campos financeiros editáveis continuam preservados em histórico, cópia, transporte e PDF. Referência administrativa incompleta não é incorporada. Os snapshots legados com origem de referência e rendimento ausente continuam válidos, sem backfill automático.

`src/domain/project-format.ts` é a fonte única de CURRENT_PROJECT_FORMAT e MIN_SUPPORTED_PROJECT_FORMAT. Criação, tipo Project, schema do leitor e identificação de compatibilidade usam essas definições e isSupportedProjectFormat, que aceita somente inteiros na faixa inclusiva. O leitor verifica a versão original antes das migrações. Fronteiras e passos históricos continuam com números explícitos: aumentar a versão vigente não substitui a implementação da migração correspondente. Testes de versão atual usam a constante; testes de versão futura usam CURRENT_PROJECT_FORMAT + 1, preservando os casos históricos fixos.

## Impermeabilização de bases e lajes — formato 38

Formato 38 acrescenta `project.surface.wallBase/slabs`, com rendimento/preço/descrições no padrão T-040 e sem percentual global, e `waterproofingPercent` opcional em cada pavimento/laje, inteiro de 0–10000, ausência equivalente a 0%. As novas identidades de referência são `surface:wallBase/slabs`; captura, origem e limpeza seguem as referências de superfície. O leitor compartilhado cliente/API normaliza 9–37 para 38 sem materializar aplicação ou copiar a impermeabilização vertical, recusando campos/identidades novos declarados em formatos anteriores. Preservar versões históricas e rejeição de versões futuras; leitores até 37 recusam 38.

Os percentuais pertencem aos registros com IDs estáveis: renomear/reordenar não muda a associação; duplicar pavimento conserva o percentual e o da laje copiada com o novo ID. Exclusão remove a contribuição com o elemento; histórico restaura ambos. Cópia/transporte preservam os novos dados sem compartilhamento de mutações. Não muda o formato remoto nem requer migração SQL: as duas referências usam a tabela e a confirmação atômica de descrição/preço da migração 004. Edição exclusiva destes campos não altera insumos do motor ou estado da composição.

## Produto e embalagem editáveis — formato 37

Formato 37 acrescenta productDescription opcional às entradas de project.surface: texto com trim e até 160 caracteres, inclusive vazio para representar limpeza intencional. É a identificação editável do produto/embalagem no projeto, independente da origem do preço. Referências copiadas preenchem preço, referência capturada e descrição editável juntos; preço próprio ou limpeza preserva productDescription e remove somente referenceDescription. A identidade das referências e as fórmulas permanecem.

Normalizar envelopes 9–36 para 37 sem materializar productDescription: na ausência, a interface usa referenceDescription como valor inicial. Recusar productDescription em formatos anteriores, inclusive vazio, e preservar em histórico, cópia, transporte e PDF. Leitores anteriores recusam 37; sem migração SQL ou mudança da composição.

## Impermeabilizante e rejunte — formato 36

Formato 36 acrescenta `project.surface` opcional e estrito, com entradas opcionais waterproofing/jointing. Cada entrada admite percent inteiro 0–10000, yield inteiro positivo seguro em milésimos de m²/embalagem, price em centavos inteiros seguros não negativos e referenceDescription de 1–160 caracteres após trim. A união de identidades de `priceSources` inclui `{group:surface,key:waterproofing|jointing}`. Fonte reference exige preço e descrição capturada; own/cleared não conservam descrição. Cliente/API usam o mesmo leitor e validação de consistência. Parâmetros e descrições acompanham histórico, cópia e transporte; totais não são persistidos.

Normalizar envelopes 9–35 para 36 em memória sem materializar parâmetros, preços ou referências. Recusar surface e novas identidades em envelopes anteriores, inclusive grupo vazio. Leitores anteriores recusam 36 antes de substituir o desenho. Composição nominal-v13 e representação remota 1 permanecem.

A migração SQL 004 adiciona description ao cadastro de referências. Nos itens surface, preço presente exige descrição de produto e embalagem, e limpeza remove ambos; outros grupos não usam descrição. GET administrativo e lookup retornam o par. POST administrativo valida description e expectedDescription, confirma preço/descrição juntos e compara ambos os valores anteriores na transação; mantém autorização revalidada, CSRF, idempotência, conflito e auditoria com descrição anterior/nova. A migração 005 acrescenta rendimento ao conjunto; percentual continua fora do cadastro. Edições de projeto não contribuem referências destes produtos.

## Ambientes desconsiderados — formato 35

Formato 35 acrescenta `model.roomLabels[].excludedFromAreas` booleano opcional. Ausência/false mantém inclusão; true preserva o ambiente e sua identificação com contribuição útil zero e desconto interno na construída, conforme RF-21/CT-18. Leitor compartilhado normaliza envelopes 9–34 para 35 sem inventar a marca; rejeita esse campo em versões anteriores mesmo false, tipo inválido e propriedades extras. Leitores anteriores recusam 35. Arquivo, histórico, cópias e representação remota 1 conservam a intenção. Sem migração SQL; composição nominal-v13 e insumos construtivos permanecem.

## Preços de referência — formato 34

Formato 34 acrescenta `project.priceSources` opcional, array estrito de `{item,source}`. `source` é `own`, `reference` ou `cleared`. `item` é união estrita: `{group:bricks|steel|settlement,key}` com chave do catálogo correspondente, ou `{group:openings,option:{kind,type,width,height,material}}` validada pela identidade de preço da T-036. Rejeitar estados duplicados pela identidade normalizada, campos extras, null, chaves desconhecidas e inconsistência entre estado e preço efetivo: `cleared` exige ausência; `own`/`reference` exigem valor válido. Preço existente sem metadado continua próprio, inclusive zero; ausência sem metadado é elegível ao preenchimento. Não materializar estados ao apenas converter um legado.

Leitor compartilhado introduzido no formato 34 normaliza envelopes 9–33 para 34 em memória, sem inventar referência ou limpar preço. Recusar `priceSources` em 9–33 mesmo vazio; leitores anteriores recusam 34. Arquivo/cópia/transporte preservam estados, inclusive de combinações de esquadrias sem ocorrência retidas para reinserção. Composição nominal-v13 e representação remota 1 permanecem. A assinatura de insumos construtivos não inclui os estados ou preços.

A migração SQL 003 cria `ecovit_price_references`: chave textual canônica única, identidade comercial validada em jsonb, preço bigint opcional em centavos seguros e data de atualização. O jsonb deste cadastro contém somente descritores de materiais validados, não documentos/desenhos; projetos e seus metadados continuam em json. Sem usuário/projeto de origem no cadastro comum. A migração concede DML à role de execução, preservando separação de privilégios e histórico de migrações.

`POST /api/prices/lookup` recebe identidades e retorna somente referências correspondentes, com sessão, escopo de conta, origem/CSRF, limite de frequência e resposta privada sem cache. `GET /api/admin/prices` reúne catálogos fixos e esquadrias existentes paginadas; `POST` na mesma rota altera um preço com autorização administrativa revalidada na transação, valor anterior esperado, identificador de repetição e timestamp. Conflito exige atualizar a consulta; repetir o mesmo pedido não reaplica nem duplica auditoria. Esquadria sem registro de uso não pode ser criada pela manutenção. A ação `price` reutiliza a auditoria administrativa, vinculando responsável à própria conta e registrando item/valores, sem revelar projetos de origem.

Primeira contribuição de esquadria ocorre na transação que salva uma alteração de preço próprio em projeto validado; inserção com chave única e `ON CONFLICT DO NOTHING` mantém a primeira confirmação bem-sucedida. Ordenar identidades antes de inserir múltiplas combinações. Recibo/revisão e validação existentes impedem aprender de gravação recusada ou duplicar efeito por repetição. Não acessar banco de produção para preparar esta entrega; a migração segue o workflow vigente quando a publicação for autorizada.

## Esquadrias — formato 33

Formato 33 acrescenta `model.openings[].material` opcional em portas/janelas e `project.openingPrices` opcional, array estrito de `{kind,type,width,height,material,price}`. Cada entrada exige porta/janela, tipo permitido para kind, dimensões inteiras positivas até LIMIT, material válido e preço em centavos inteiros não negativos seguros. Rejeitar combinações normalizadas duplicadas, inclusive descrições de Outro equivalentes em caixa/espaços externos. Entradas sem ocorrência são permitidas para retenção de preços; não persistir quantidades/custos. Material/descrição seguem Elementos construtivos. Recusar null, campos extras, conteúdo novo em envelopes 9–32 (mesmo coleção vazia) e material em vão livre.

Leitor compartilhado cliente/API normaliza 9–32 para 33 em memória sem material/preço inventado, alteração da fonte ou gravação automática. Leitores anteriores recusam 33 antes de substituir o projeto aberto. Arquivo, cópias e representação remota 1 preservam materiais/preços, inclusive opções sem ocorrências. Composição nominal-v13 e SQL preservados.

## Assentamento — formato 32

O formato 32 acrescenta `project.settlement` opcional: objeto estrito com chaves opcionais `ac1`, `ac2`, `ac3`, `polymer`, `white-glue`, `special-glue`. Entradas são objetos estritos com campos opcionais `percent` (inteiro 0–10000), `yield` (inteiro positivo seguro, milésimos de kg/m² ou ml/m²) e `price` (centavos inteiros não negativos seguros por embalagem). Ausência segue padrões de Quantitativos sem gravação ao consultar. Soma diferente de 100% é configuração incompleta permitida, não corrupção. Recusar null, chaves desconhecidas, tipos inválidos, valores fracionários/fora dos limites e presença do grupo em envelopes 9–31, inclusive vazio.

Normalizar envelopes 9–31 para 32 somente em memória, preservando fonte, intenção, imagens e snapshots consistentes, sem inventar preço/produto ou gravar automaticamente. Leitores anteriores recusam 32 antes de substituir o trabalho aberto. Cliente/API compartilham o leitor estrito; versão antiga não pode aceitar gravação com perda silenciosa dos novos campos. Transporte remoto continua versão 1, composição nominal-v13 e SQL inalterado. Somente parâmetros declarativos persistem; áreas, consumo, embalagens, rateios e custos são projeções reconstruídas.


## M12 — persistência remota

O servidor mantém os projetos privados por conta. A identidade segue [Autenticação e acesso](Autenticacao-e-Acesso.md) e os formatos .ecovit seguem a matriz de leitores deste documento.

### Aplicação e infraestrutura

Frontend estático existente e API TypeScript/Node no mesmo repositório e domínio, publicada por proxy reverso HTTPS no servidor administrado pelo aaPanel. API acessa PostgreSQL e diretório privado de imagens no mesmo servidor. PostgreSQL não é exposto ao navegador; o cliente não recebe senha SQL. Reaproveitar domínio/validadores TypeScript sem importar UI/estado/Dexie na API. Não criar microserviços, Redis, fila, WebSocket ou serviço pago obrigatório sem necessidade da entrega.

Ambiente definido pelo solicitante: host emdia.idevs.com.br, Node 24.18 e PostgreSQL versão 18.0; homologação operacional confirmada pelo solicitante em 2026-11-13 na [T-002](../tasks/T-002-Homologacao-Operacional-Producao.md), sem inspeção direta do servidor pelo Codex nesta confirmação. Node 24.x LTS é a linha-alvo do backend, com patch completo fixado/testado na implementação. PostgreSQL 18.0 é o único banco-alvo desta entrega, sem camada de compatibilidade com outros produtos. M12 cria banco/schema próprios na instância disponibilizada pelo administrador; não instala ou migra automaticamente bancos de outros aplicativos. A escolha de versão não comprova instalação, acesso ou homologação.

A origem pública é https://ecovit.idevs.com.br, com frontend e /api no mesmo endereço e hospedagem em emdia.idevs.com.br. O DNS passa pelo Cloudflare. A validação da publicação e da saúde da API em HTTPS está registrada no [arquivo do M12](../arquivo/marcos/M12-Contas-e-Persistencia-Remota.md#aceite-e-verificações). A implementação foi verificada localmente com Fastify 5.12.7, pg 8.23.1 e Sharp 0.35.5 no Node 24.18.0. Os requisitos abaixo permanecem como referência operacional; a homologação funcional e de capacidade foi confirmada pelo solicitante em 2026-11-13, conforme o registro do M12.

### Requisitos para validação pelo administrador

**Referência de dimensionamento:** uso pequeno e uma importação pesada por vez. A capacidade depende do ensaio M12-T08, registrado como realizado na [task de homologação operacional](../tasks/T-002-Homologacao-Operacional-Producao.md). Em servidor compartilhado, considerar recursos disponíveis para Ecovit/API/validador/PostgreSQL, além dos já usados por aaPanel/outros sites.

| Item | Base proposta para homologação e implantação inicial |
|---|---|
| Sistema | Linux 64 bits suportado pelo Node 24, PostgreSQL 18.0 e aaPanel, com bibliotecas do decodificador raster escolhido; não exigir distribuição específica antes da seleção das dependências |
| CPU | Pelo menos 2 vCPU disponíveis para API e validação isolada |
| Memória | Orçamento inicial de 4 GiB para Ecovit + PostgreSQL; recomendar 8 GiB para folga em host compartilhado. Disponibilidade total/contenda serão validadas pelo administrador e ensaio; swap não comprova suficiência |
| Disco | SSD com pelo menos 20 GiB livres para início, incluindo dados, uploads temporários, logs e folga SQL; dimensionar expansão com cerca de 2 GiB adicionais por conta cheia como reserva conservadora, não como cota individual nova. Sem reserva para backups nesta especificação |
| Node | Linha 24.x LTS, versão 24.18 informada como ponto de partida; processo supervisionado com reinício e início no boot, bind em loopback; execução de processo filho permitida |
| PostgreSQL | Versão 18.0, banco com encoding UTF8, schema exclusivo e roles separadas de migração/execução; API sem superuser ou criação de schema. E-mail normalizado com unicidade determinística (collation C); acesso por socket/loopback ou rede privada com TLS e autenticação SCRAM-SHA-256 |
| Documento SQL | Coluna json nativa para intenção e metadados textuais derivados; validar ida/volta de documento de até 50 MiB no driver/API, sem ampliar o limite funcional. Não há ajuste de pacote específico de outro banco neste contrato |
| Proxy/HTTPS | Certificado válido e renovação para origem pública; proxy de mesmo domínio; corpo máximo de 64 MiB nas rotas de documento/importação, mantendo arquivo até 50 MiB e imagem até 10 MiB na API. Rotas de código/sessão têm corpo pequeno próprio |
| Tempo de requisição | Proxy com pelo menos 120 s nas rotas pesadas e timeout finito na API/validador abaixo desse valor; fixar limite final em ensaio. Envio Resend tem timeout próprio de 15 s, sem alongar login por causa da importação |
| Arquivos | Diretório privado fora da raiz estática, leitura/escrita/rename/remoção pelo usuário da API, sem privilégio root; cotas/reservas temporárias e detecção de falta de espaço |
| Rede | HTTPS público 443; saída HTTPS 443 para api.resend.com, DNS funcional e relógio sincronizado. PostgreSQL e porta interna da API não precisam ficar públicos; SMTP não é requisito quando usado HTTPS |
| Limpeza | Agendador executa comando do mesmo pacote a cada 15 min, com lock SQL e logs; reinício/atraso não impede retomar pendências nem cumpre automaticamente o prazo de exclusão de 24 h |
| Segredos | Configuração privada de backend para Resend, banco e sessão; valores ausentes do frontend, Git e logs |

Dimensionar shared_buffers, work_mem e max_connections para o orçamento do PostgreSQL em host compartilhado com API/painel; work_mem pode ser usado por múltiplas operações/conexões e não é uma reserva global única. Limitar pool SQL e concorrência do validador na implementação; medir pico de RSS/CPU/disco com fixtures reais, incluindo espaço para WAL e manutenção/autovacuum. Um ambiente que falhe no ensaio precisa de ajuste de recursos/configuração, sem reduzir silenciosamente os aceites do produto. Limites de capacidade pública e quantidade de usuários simultâneos não estão demonstrados por esses números.

### Documento remoto e resultado calculado

Para reduzir escritas e volume, persistir a intenção completa validada e os recursos necessários à sua reconstrução; resultado gerado é derivado e permanece em memória. Abertura remota obtém todos os bytes de recursos próprios necessários ao documento, valida/reconstrói a memória e recompõe no navegador; não marcar abertura concluída com imagens faltantes. Isso preserva download em memória após desconexão. Falha de cálculo não torna a intenção salva inexistente. Não salvar peças/diagnósticos derivados no PostgreSQL nem fazer a segunda gravação somente para armazenar cálculo. Isso muda a representação remota prevista, sem remover o contrato atual de snapshot dos arquivos .ecovit.

Representação remota versão 1, independente de schemaVersion=35 e da versão SQL: contém campos editáveis equivalentes ao documento vigente, com generated=null e estado outdated, e substitui bytes base64 por referências privadas aos recursos confirmados. Validar schema estrito próprio desta representação; não enviar esse DTO diretamente ao leitor de .ecovit. Um adaptador explícito reconstrói o documento vigente com imagens para domínio/exportação. Não inserir URLs, proprietário ou revisões de servidor no modelo geométrico. Recusar formatos remotos desconhecidos antes de alterar a memória.

Server-side: validar intenção, referências, modularidade, limites e conteúdo real de novos recursos em toda mutação. Não confiar apenas no Zod/frontend. Gravação comum não recebe resultado derivado. Importação de .ecovit com resultado presente passa também pela conferência integral vigente, inclusive recomputação para recusar adulteração; compartilhar a validação existente no servidor. Após validação, extrair intenção para o remoto. Não remover snapshot suspeito antes de validar.

Funções puras de parse/validação/serialização ficam em document.ts; File, Image e download permanecem na camada de navegador. Compartilhar arquivos por import não autoriza chamar APIs DOM na API. Conteúdo raster passa por inspeção e decodificação real com Sharp no servidor, sem reencodar os bytes. Decodificação em Chrome/Edge continua verificação do cliente, não substitui a do servidor; dimensões e memória têm limites próprios.

Importação com recomputação não pode bloquear o processo que atende sessões/saídas. Executar validação custosa em processo filho isolado da mesma API, com uma execução por instância inicialmente, sem fila; excesso recebe indisponibilidade temporária/Retry-After. Aplicar os limites de tempo/memória descritos em Operação e implantação, encerrando a validação sem commit quando excedidos. A homologação dos recursos no servidor segue M12-T01. Não prometer que toda entrada estruturalmente válida cabe no servidor. Isso não altera limites geométricos ou usa Worker no editor. Sem microserviço ou gerador alternativo.

Preservar envelope .ecovit 22 e leitores 9–22; API/SQL têm versões próprias. Exportação reúne intenção, uploads privados e resultado atual quando aplicável, seguindo a redução vigente sem resultado se necessário. Catálogos padrão permanecem referências estáticas. Importação ordinária cria novo projeto independente; nunca atualiza um remoto só porque o arquivo tem o mesmo UUID. IDs internos são preservados; identidade remota de projeto é um novo UUID gerado pelo cliente e aceito somente após validação de unicidade pela API; não representa permissão de acesso.

### Modelo de armazenamento

| Registro | Dados e restrições essenciais |
|---|---|
| Conta/desafio/sessão | Conforme Autenticação e acesso; UUID interno, unicidade do e-mail normalizado e estado active/deleting |
| Projeto | UUID, ownerId, nome/listagem, versão remota, versão de envelope de origem, intenção em coluna json nativa, revisão inteira crescente, datas do servidor e estado active/trashed/purging com trashedAt/purgeAfter; transações PostgreSQL |
| Upload temporário/recurso privado | UUID, conta/projeto de destino, caminho interno, MIME, tamanho/reserva, hash SHA-256 e dimensões; upload tem indicação de conclusão, recurso associado é imutável |
| Associação projeto–recurso | Recursos utilizados na revisão corrente; conferência de propriedade/pertencimento, sem referências livres a arquivos de outras contas |
| Recibo de mutação | ownerId, operationId UUID recebido do cliente, tipo/alvo, requestIssuedAt, horário do servidor, hash canônico e resultado/revisão; unicidade por conta/operação, sem registro prepared |

Não normalizar paredes, peças e vãos em tabelas. Metadados de lista são derivados da intenção validada, não valores concorrentes enviados livremente. IDs usam uuid; datas usam timestamptz, geradas no servidor e expostas como ISO-8601 UTC. Revisões/contadores usam bigint; revisão trafega como string decimal validada, sem conversão insegura para number em JavaScript. Credenciais/hashes binários usam bytea quando pertinente, nunca conteúdo do arquivo .ecovit. Conferir mapeamentos do driver antes de fixá-lo.

UUIDs de rotas, operações e referências privadas são normalizados para minúsculas na entrada, compatíveis com a representação do PostgreSQL e os nomes de arquivo em sistemas sensíveis a caixa. Isso não remapeia IDs internos do desenho nem altera o arquivo importado. DATA_DIR é exclusivo do Ecovit: a limpeza não deve receber um diretório compartilhado com arquivos de outros aplicativos.

Usar json, em vez de jsonb, para o documento e nomes/metadados textuais provenientes dele: não há consulta/indexação interna do desenho nesta entrega, e json preserva o JSON recebido, inclusive escapes Unicode aceitos pelo formato vigente que jsonb restringe. Não extrair nomes arbitrários para coluna text ou operador de conversão SQL que rejeite escape de caractere nulo; transportar os metadados de apresentação como json e decodificar no adaptador. E-mail normalizado é ASCII e pode usar text com comparação determinística. Não introduzir rejeição silenciosa de arquivo suportado por mudar o banco; testar caracteres escapados, números e geometria na ida/volta. Hash canônico é calculado pela API, sem depender da ordenação/conversão de JSON no banco. Escolha de jsonb futura exigiria rever esse contrato de compatibilidade.

Limite por projeto é verificado também como intenção de transporte reconstruída com base64; separar arquivos no servidor não autoriza ultrapassar os 50 MiB vigentes. Conferir limites do driver, corpo do proxy/API, memória e precisão de ida/volta dos números com fixtures reais máximas antes de publicar; limite físico do PostgreSQL não é limite funcional do Ecovit.

### Revisão, atomicidade e respostas perdidas

Um único mecanismo de gravação atende alterações construtivas, não construtivas, renomeação, undo/redo e recuperação. Em projeto já aberto e validado, manter no máximo um pedido em preparação/envio, inclusive uploads, e somente o snapshot local mais recente ainda não enviado. Consolidar envios não elimina passos de histórico. Criação, primeira gravação, importação, duplicação e abertura conservam o fluxo bloqueante.

Antes de qualquer preparação assíncrona, capturar documento local, recursos e histórico representados pelo pedido e ocupar a posição de envio. O cliente gera operationId UUID e captura requestIssuedAt e revisão esperada para o pedido; envia intenção e referências de imagens. Conteúdo, identidade e revisão não mudam ao repetir o mesmo pedido; edições posteriores modificam apenas o estado ainda não enviado. Não existe endpoint de preparação da operação nem emissão prévia de ID pelo servidor. O pedido seguinte usa identidade própria e a revisão confirmada pela gravação anterior, sem PUTs concorrentes. Login/desafios e saída seguem o contrato próprio de autenticação.

Sem gravação anterior no contexto, iniciar o primeiro preparo imediatamente. Havendo pendência, iniciar o próximo preparo no primeiro instante em que o anterior terminou e passou um segundo desde o início da última requisição de intenção POST/PUT. Não acrescentar espera se ambas as condições já foram cumpridas; gestos, uploads e confirmações não reiniciam o prazo. Consolidar durante a espera, sem atrasar aceitação local, exigir repouso do usuário, manter polling ou gravar estado vazio. Preservar o limite compartilhado de 120 mutações por conta/minuto, inclusive uploads e outras abas. Recusa suspende a sequência; Retry-After impede repetição antecipada e não dispara retomada automática.

Confirmação atualiza somente revisão e checkpoint do pedido correspondente, com seus recursos e histórico capturados; não substitui trabalho local posterior. Com pendência, seguir automaticamente para o próximo pedido enquanto sessão/projeto forem válidos. Em falha ou desconexão, preservar pedido e estado posterior e suspender envios. Tentar novamente primeiro concilia/repete o pedido original; sem pedido preparado, confere a revisão antes de preparar a pendência. Não pular rejeição definitiva nem liberar edição entre etapas da recuperação. Download usa documento e recursos locais mais recentes; descarte explícito restaura o checkpoint coerente, sem refazer descartados. Regras de bloqueio/cálculo pertencem a Estado, histórico e operações.

O identificador não concede acesso: o servidor deriva a conta da sessão e verifica propriedade/estado do alvo. Na mesma transação PostgreSQL que confirma a mutação, guardar recibo único por conta/operationId, hash canônico do pedido, revisão e horário. Mesmo ID e mesmo conteúdo retornam recibo anterior; mesmo ID com conteúdo diferente é recusado. Hash inclui tipo/rota, alvo, revisão esperada, requestIssuedAt e conteúdo; não inclui cookie, CSRF ou identificador de diagnóstico, permitindo reautenticação da mesma conta. Ordenar chaves dos objetos e preservar arrays; não depender da ordenação do JSON do banco.

Retenção de recibos: 30 dias. Para pedido ainda sem recibo, o servidor só aceita requestIssuedAt dentro das últimas 24 h e até cinco minutos no futuro, verificando novamente no commit. O cliente usa referência de horário já devolvida na sessão/leitura, sem chamada extra por alteração; preservar o horário original no retry. Essa data limita pedidos atrasados e não autentica usuário, autoriza recurso ou substitui cotas. Após 24 h, primeiro consultar eventual recibo; sem confirmação, tratar como expirado e conferir versão/estado antes de nova decisão. Nunca trocar ID/data automaticamente para contornar expiração ou tornar um pedido incerto executável. Idempotência tem janela documentada, não retenção infinita.

Usar BEGIN/COMMIT/ROLLBACK na mesma conexão do pool, isolamento READ COMMITTED, locks curtos em conta/sessão/projeto e UPDATE condicionado à revisão; UNIQUE/FK/CHECK completam as verificações. Cotas e referências são conferidas na transação, sem manter locks durante upload/validação. Revalidar conta active, sessão válida e estado do projeto no commit, coordenado com logout/lixeira/exclusão; escrita posterior à revogação não passa. Dois pedidos concorrentes com mesmo ID produzem um único efeito e recibo. Deadlock exige rollback completo e retry/consulta pelo mesmo ID, nunca repetir só metade da transação.

Timeout, resposta incompleta ou 5xx após envio pode ocorrer depois do commit. Manter candidato e bloquear novas mutações; consultar recibo ou repetir exatamente o pedido original. Recibo ausente pode significar pedido em andamento. Confirmar um recibo antigo não torna sua revisão a mais recente: conferir versão/estado atual antes de retomar edição. Rejeição íntegra com ausência de commit permite corrigir/descartar; não classificar todo 5xx como rejeição conhecida. Todos esses resultados passam pelo mesmo tratamento do editor em Estado, histórico e operações.

Criação/importação/duplicação usa novo UUID de projeto gerado pelo cliente no início da ação e conservado no retry; a API valida formato, unicidade e cota, sem upsert. UUID recebido nunca permite assumir propriedade nem substituir projeto existente. Abertura de projeto/recibo/imagens continua exigindo sessão e autorização. Exclusão da conta conserva apenas a exceção de consulta restrita descrita em Autenticação, necessária após revogar a própria sessão.

### Superfície lógica da API

Rotas HTTP implementadas; autenticação e exclusão da conta têm contrato próprio em Autenticação e acesso:

| Operação | Contrato |
|---|---|
| GET /api/session; POST /api/auth/code, /api/auth/verify, /api/logout | Sessão/códigos conforme Autenticação e acesso |
| GET /api/projects e /api/projects/:id | Metadados autorizados; documento com revisão e recursos privados; sem cálculo pela API na leitura comum |
| POST /api/projects/:id e /api/projects/:id/duplicate | POST idempotente; cópia usa revisão explícita da origem e novo ID; cancelamento não cria projeto |
| PUT /api/projects/:id; POST /api/projects/:id/trash, /restore, /purge | Revisão obrigatória, confirmação atômica; sem recriação implícita e sem edição na lixeira |
| GET /api/operations/:id | Recibo da própria conta; inexistente não comprova ausência de pedido ainda em execução |
| POST /api/uploads/:project/:asset; GET /api/images/:project/:asset | Somente para bytes novos: upload completo, validado e idempotente por uploadId; download privado autorizado |
| POST /api/account/delete e /api/account/deletion-receipt | Código novo de finalidade exclusiva, confirmação e revogação imediata; limpeza idempotente conforme D08 |

Erros estruturados com código estável, mensagem em português e requestId; sem stack/SQL/segredo. Distinguir 401, 404 privado uniforme, 409 de revisão/operação, 413 tamanho, 422 conteúdo, 429 limite de frequência e 5xx transitório. Cota de conta tem código próprio, não é confundida com falha de cálculo ou falta de conexão. Não repetir automaticamente toda falha 4xx.

### Imagens, cotas e limpeza

Documento sem imagem nova faz somente a chamada de gravação. Imagens já salvas são referências privadas, sem reenviar bytes a cada movimento, salvar ou recalcular. Quando houver bytes novos, enviar primeiro um upload completo e depois confirmar o documento. Sem upload por partes, retomada parcial ou máquina genérica de estados de recursos. O UUID do novo projeto já é conhecido pelo cliente, permitindo upload temporário antes da criação sem reservar cartão ou vaga antecipadamente.

Manter um registro pequeno de upload temporário por conta/uploadId, com projeto de destino, tamanho reservado, hash esperado, caminho interno e indicação de conclusão. A mesma chamada de upload reserva cota antes de gravar e valida bytes PNG/JPEG, dimensões e limites antes de marcar pronto; não há chamada separada para pedir autorização de upload. Mesmo uploadId/hash retorna o arquivo pronto ou permite reiniciar envio interrompido inteiro, sem reserva duplicada; dois pedidos não escrevem o mesmo arquivo simultaneamente. Conteúdo diferente com mesmo ID é recusado. Caminhos são gerados pela API, nunca usados a partir do nome enviado.

Salvar o documento associa os uploads prontos ao projeto na mesma transação de intenção/revisão/recibo, conferindo conta, destino, cota e presença do arquivo. Antes disso, não há projeto parcial nem referência confirmada a arquivo incompleto. Arquivos associados são privados e imutáveis; bytes novos geram novo recurso. Não há transação distribuída entre disco e SQL: publicar arquivo validado antes de associar e limpar sobras depois. Limpeza coordena com a associação no banco para não apagar arquivo que acaba de ser referenciado. Deduplicação/reuso fica limitado ao mesmo projeto; sem armazenamento compartilhado entre contas.

Upload temporário expira 24 h após sua criação no servidor. Falha definitiva/cancelamento inicia limpeza; reserva só é liberada após remover temporários, uma vez. Imagem associada e depois removida do documento permanece sete dias sem referência para facilitar undo. Se já tiver sido limpa, reenviar os bytes preservados na memória do histórico, sujeito a cota/conexão. Não manter heartbeat ou retenção infinita de histórico no servidor.

Uma única rotina agendada do mesmo aplicativo limpa temporários vencidos, imagens sem referência, lixeira expirada, contas em exclusão e registros vencidos de sessão/código/recibo, com as prioridades e coordenação da seção Lixeira e exclusão. Não criar serviço/fila por tipo de recurso.

Cotas: 20 projetos e 500 MiB (524.288.000 bytes) de imagens privadas por conta. Lixeira conta até eliminação. Upload em curso conta a reserva; arquivo pronto/associado/em retenção conta bytes sem somar reserva novamente. Catálogo não conta. Duplicação/importação cobra novo projeto e cópias de seus recursos. Conferir limites atomicamente sob concorrência. Conta acima de cota reduzida ainda pode renomear/remover sem aumento de uso; liberar bytes retidos só após limpeza efetiva, informando prazo. Não apagar projetos por redução de cota.

### Transição por arquivo e transporte

Para transferir um projeto salvo em uma instalação com armazenamento local, exporte o .ecovit nessa instalação e importe um arquivo suportado na conta de destino. O aplicativo remoto opera sobre arquivos importados e projetos do servidor. Os dados IndexedDB permanecem no navegador de origem.

Importação manual: mostrar conta de destino, validar envelope e imagens com as regras vigentes no cliente e servidor, verificar cotas, enviar recursos e confirmar projeto/recibo atomicamente. Novos IDs remotos, IDs internos preservados; arquivo de origem nunca é alterado. Repetir a mesma operação retorna recibo sem duplicar; nova seleção/importação explícita do mesmo arquivo pode criar nova cópia, sem deduplicação global ou correlação de origens. Não sobrescrever projeto existente pelo UUID do arquivo. Falha conserva o arquivo do usuário e os remotos anteriores.

Cancelamento antes do envio não cria projeto; após envio, tratar eventual commit com o contrato de operação incerta, sem anunciar cancelamento concluído enquanto a confirmação não for conhecida. Não implementar lote de importação nesta entrega; uma importação de cada vez reduz estados e mantém o fluxo sequencial vigente.

Arquivo incompatível/corrompido é recusado por inteiro, sem converter parcialmente. Envelope 1–8 não recebe novo conversor. Não há descoberta de projetos de outra origem/navegador nem recuperação de projeto não exportado pela nova versão. Download .ecovit autenticado reúne imagens mesmo que não estejam decodificadas no canvas; falha ao obter recurso impede anunciar arquivo completo. Se recursos necessários ao candidato já estiverem em memória após desconexão, permitir exportá-lo sem depender de nova leitura da rede.

### Lixeira e exclusão

Projeto removido vai à lixeira privada da conta; não abre no editor nem aceita save/duplicação/novos recursos. Lista ativa omite itens trashed, lista de lixeira oferece nome, momento de descarte/prazo, restaurar e excluir definitivamente. Decisão D07: expiração em 30 dias de relógio do servidor; restaurar antes da expiração muda para active, limpa prazo e incrementa revisão, sem recuperar número antigo. Nova ida à lixeira inicia novo prazo. Não há lixeira por pavimento/elemento.

Mandar para lixeira exige confirmação e expectedRevision; resposta informa prazo. Restaurar/excluir também exige revisão, acesso e estado esperado; corrida entre restauração e purga tem um vencedor transacional. Ao vencer prazo, estado é tratado como não restaurável mesmo antes da execução da rotina de limpeza. Nomes privados incluem UUID da conta e do recurso, derivados pelo servidor, permitindo limpar também arquivos sem linha SQL após exclusão da conta, sem esperar a retenção de órfãos de contas ativas. Rotina simples agendada marca purging e elimina documento/associações/arquivos, retomando se SQL/disco falharem; sem ressuscitar projeto por requisição antiga. Exclusão definitiva antes do prazo exige confirmação explícita e marca purging; acesso cessa imediatamente, limpeza física é assíncrona. Cota é liberada conforme a eliminação confirmada, sem anunciar liberação de bytes ainda existentes.

Rotina operacional do Ecovit executada por comando do mesmo pacote via agendador do aaPanel a cada 15 minutos; processar itens vencidos por relógio UTC do servidor e repetir com segurança após interrupção. Lock no banco impede duas limpezas de atuarem no mesmo lote. Alerta/log de falha e indicador de última execução permitem detectar atraso; a implantação verifica que a rotina roda antes da liberação. Prazo de 24 h da exclusão de conta é requisito a validar, não efeito presumido do agendamento. Esta rotina limpa dados ativos do aplicativo e não administra backup.

Enquanto em lixeira, manter intenção e recursos para restauração; não aplicar limpeza de imagens órfãs às referências do projeto descartado. Download .ecovit pela lixeira é permitido ao proprietário antes da expiração; não equivale a restaurar nem a consentir exclusão. Histórico de sessão antiga não permite restaurar projeto remoto purgado; conservar eventual documento em memória apenas para download e descarte explícito.

Exclusão da conta ignora o prazo da lixeira e inclui projetos descartados, uploads temporários e registros privados, conforme [Autenticação e acesso](Autenticacao-e-Acesso.md). Código e confirmação são distintos de excluir um projeto. Política de backup do servidor é exclusivamente do administrador, fora da especificação do Ecovit: sem tarefas/aceites de frequência, retenção, destino, restauração ou RPO/RTO em M12. Lixeira é funcionalidade do aplicativo e não representa backup de servidor.

Fontes: PostgreSQL 18 — [JSON](https://www.postgresql.org/docs/18/datatype-json.html), [isolamento](https://www.postgresql.org/docs/18/transaction-iso.html), [locks](https://www.postgresql.org/docs/18/explicit-locking.html), [conexões](https://www.postgresql.org/docs/18/runtime-config-connection.html), [limites físicos](https://www.postgresql.org/docs/18/limits.html) — e [linhas Node LTS](https://nodejs.org/en/about/previous-releases). Versão 18.0 definida pelo solicitante; as referências da linha 18 não comprovam instalação/homologação. Dimensionamento é recomendação própria a validar.

## Formato e leitores vigentes

Arquivo JSON UTF-8 com extensão .ecovit e format="ecovit". Gravação usa schemaVersion=48; leitura aceita somente envelopes 9–48. O envelope não versiona as regras construtivas: a composição vigente é nominal-v16. Versões 1–8 e desconhecidas são recusadas antes de substituir o trabalho aberto; arquivos incompatíveis não substituem o trabalho aberto; registros IndexedDB anteriores não são consultados nem apagados.

| Envelope lido | Normalização em memória para 30 |
|---|---|
| 9 | Acrescentar measurements, referenceImages, imageElements e customImageAssets vazios |
| 10 | Acrescentar referenceImages, imageElements e customImageAssets vazios |
| 11–12 | Acrescentar imageElements e customImageAssets vazios |
| 13–14 | Preservar ocorrências/recursos e geometria; sem espelhamento quando os campos estão ausentes |
| 15 | Preservar flags opcionais de espelhamento; medidas sem afastamento |
| 16 | Preservar afastamento opcional das medidas |
| 17 | Preservar terreno ou null, sem rosa dos ventos |
| 18 | Preservar rosa dos ventos opcional e acrescentar coleções de ambientes vazias |
| 19 | Preservar etiquetas, linhas de fechamento e contador opcional; graute de encontro Simples |
| 20 | Transferir junctionMode global opcional para groutMode em cada pavimento, retirando o campo global |
| 21 | Preservar modalidades por pavimento; preços não informados |
| 22 | Preservar project.unitPrices opcional; grampos ausentes/desativados |
| 23 | Preservar model.floors[].clamps opcional; armadura de canaletas ausente/desativada |
| 24 | Validar também model.floors[].channelReinforcement opcional |
| 25 | Validar model.floors[].groutDiameter opcional: 80/100/125 em unidades de 0,1 mm |
| 26 | Acrescentar steelBudget opcional por pavimento e steelPrices opcionais por material no projeto |
| 27 | Preservar construction opcional completo na laje e conferir sua soma com thickness |
| 28 | Preservar project.brickLossPercent opcional em centésimos de ponto percentual |
| 29 | Acrescentar quad-sliding à aparência de portas, com orientação 0/1 |
| 30 | Acrescentar double-sliding à aparência de portas, com orientação 0–3 |

Envelopes 9–16 recebem model.terrain=null em memória; recusar esse campo nesses formatos, inclusive null. O formato 17 persiste a intenção global do terreno e sua revisão de material, sem bytes de textura ou rasterização da área. O catálogo de aparências inclui soft (Verde suave) na revisão 1, já suportado no contrato 17 e preservado em 18. Leitores anteriores que não conheçam soft podem recusar essa aparência; não substituí-la silenciosamente. Os cinco materiais anteriores permanecem válidos. Revisão/material desconhecidos e anéis inválidos são recusados. O formato 17 conserva composição nominal-v10; aplicativos anteriores podem recusá-lo.

Preservar a origem, IDs internos, ajustes e aparência genérica opcional das esquadrias; não inferir tipo físico. Recusar campos novos disfarçados como formato anterior, UUIDs duplicados, referências órfãs, combinações inválidas e dados desconhecidos. Normalização não deve modificar o objeto original nem o arquivo fonte. O formato 14 introduziu dimensões independentes de objetos; arquivos 13 preservam sua geometria. O formato 15 acrescenta flipX/flipY opcionais booleanos por ocorrência; ausência significa false. Recusar esses campos em envelopes 9–14, mesmo com false, e valores não booleanos nos formatos vigentes. O formato 16 acrescenta `offset` opcional inteiro com sinal em cada medida; ausência significa zero, preservando medidas antigas sobre seus segmentos. Recusar esse campo em envelopes 9–15, inclusive zero; validar também os limites da linha deslocada. Leitura normaliza somente em memória, sem alterar a origem; gravação posterior usa 24. Aplicativos que só leem até 15 recusam arquivos 16, sem perda silenciosa do afastamento. Detalhes dos tipos têm fonte nos documentos de elementos.

O formato 20 acrescentou project.groutSettings.junctionMode opcional com valores simple/reinforced; ausência significa Simples. Recusar o campo em envelopes 9–19, inclusive simple, e recusar valores desconhecidos ou tipos inválidos em 20. A normalização de 19 para 20 altera somente a versão em memória, sem modificar fonte, imagens, intenção ou snapshots consistentes de Simples. Na introdução do formato 20, os resultados eram nominal-v10 e eram conferidos por recomposição com a configuração lida; resultado de Reforçado adulterado é recusado. Leitores anteriores que só aceitam até 19 recusam 20. A representação remota permanece versão 1, transportando a configuração no documento; nenhuma migração SQL é necessária.

O formato 21 move a modalidade para model.floors[].groutMode opcional (simple/reinforced); ausência significa Simples. Normalizar formatos 9–20 sem mutar a fonte: preservar a modalidade global válida de 20 em cada pavimento e retirar junctionMode das configurações globais; sem valor anterior, cada pavimento permanece Simples. Categorias e distância continuam no projeto. Recusar groutMode em formatos até 20, valores inválidos e junctionMode global em 21. Novos pavimentos independentes não herdam Reforçado de outro andar; cópias preservam a modalidade da origem por valor. Na introdução do formato 21, snapshots consistentes eram nominal-v10 e eram verificados com a modalidade de cada andar. Representação remota e banco mantêm suas versões, sem migração SQL. Leitores que só aceitam até 20 recusam 21.

O formato 22 acrescenta project.unitPrices opcional, objeto estrito com as chaves opcionais whole, half, channel e half-channel. Valores são centavos inteiros não negativos até Number.MAX_SAFE_INTEGER; ausência significa não informado, zero explícito é válido. Recusar o campo em envelopes até 21, chaves desconhecidas, valores fracionários/negativos, null e tipos inválidos. Normalizar 21 para 22 apenas em memória, sem inventar preços nem mutar a origem. Preços são comuns ao projeto e preservados em importação, cópia e representação remota; totais/perdas/filtros não são persistidos. Snapshots nominais não mudam por preço. Leitores que só aceitam até 21 recusam 22. Representação remota continua versão 1 e não há migração SQL.

## Envelope e validade

O formato 31 acrescenta `model.texts`, obrigatório mesmo vazio, validado pelo mesmo leitor compartilhado do cliente/API. Envelopes 9–30 normalizam para 31 com coleção vazia; textos não vazios em envelope anterior são recusados, sem adoção silenciosa de funcionalidade desconhecida. Coleção vazia em dados anteriores é equivalente à ausência. Conteúdo normaliza quebras antes da validação; IDs únicos, pavimento existente, coordenadas, dimensões, cor e aparência são validados junto da intenção. A representação remota continua versão 1 e a composição permanece nominal-v13; não há migração SQL por introduzir anotações. Reabertura, download/importação e cópias preservam textos; cópias de pavimento recebem IDs novos. Persistir somente parâmetros declarativos, sem altura/layout, rascunhos ou estado de seleção.

Campos obrigatórios: format, schemaVersion, project, model, adjustments, generated, generationState e metadata. project contém identificação, unidades/base, origem, referência inicial opcional de altura e configurações comuns; model contém terrain/floors/walls/openings/slabs/measurements/texts/roomLabels/roomBoundaries/referenceImages/imageElements/customImageAssets; adjustments contém junctions/channels/grout. Não persistir DOM/Konva, funções, câmera, histórico ou rascunhos. A versão de migração SQL e remoteVersion são independentes de schemaVersion.

Validar com Zod e funções de domínio a estrutura estrita, relações, conteúdo de imagens, transformações e limites antes de substituir o projeto atual. Pendência geométrica íntegra pode ser transportada; laje inválida não é rascunho persistível. Um documento current exige resultado completo nominal-v16 por pavimento, diagnósticos agregados iguais aos do estado e conferência exata por recomputação, não apenas contagem de peças. Outdated exige generated=null e diagnósticos derivados vazios.

O formato 18 acrescenta terrain.compass opcional, com visible, center, size e angle; ausência significa rosa desligada, sem transformação prévia. Ocultar conserva os ajustes no arquivo. Recusar compass em envelopes 9–17, inclusive null ou visible=false; normalizar os arquivos antigos somente em memória, sem alterar sua origem. Validar estrutura estrita, finitude, precisão, tamanho e caixa rotacionada mesmo quando oculta. Leitores limitados a 17 recusam arquivos 18, sem perda silenciosa da orientação gráfica. Não serializar desenho vetorial, alças ou estado do gesto. A rosa acompanha a cópia do projeto e o terreno global entre pavimentos; exclusão do terreno remove sua configuração, restaurável pelo histórico.

<a id="atualização-de-cálculo-e-somente-leitura"></a>
<a id="armazenamento-falhas-e-sessão-de-edição"></a>

## Abertura, cálculo e sessão de edição

Documento remoto tem generated=null e estado outdated. O editor valida a intenção e decodifica imagens antes de substituir o trabalho aberto; recompõe em memória sem escrever resultado. Importação de snapshot atual exige conferência por recomputação; nominal-v9/v10/v11/v12/v13 aceito é descartado e recomposto pelo motor atual, preservando intenção e arquivo original. Não existe gerador legado. Falha de cálculo conserva intenção/download e permite Recalcular sem nova gravação.

A lista chama useStore.open(projectId). O store ativa busy/openingProjectId sincronamente e permite pintar o feedback antes da leitura. Abertura repetida do ID ativo é idempotente e não substitui candidato/histórico. Criação/importação usam open(documento, true). Troca com candidato não salvo depende de descarte explícito na interface. Preparo, envio e estado ainda não enviado impedem fechamento/troca e saída da conta pelo aplicativo até resolução; beforeunload considera também essas pendências como aviso de melhor esforço, sem garantia após recarregar/fechar. Hot reload impede novas escritas do store descartado, aguarda preparo/envio e pendências agendadas e transfere memória/checkpoint/recuperação ao store substituto; não usa armazenamento persistente nem retoma uma falha automaticamente. Sem Web Lock por projeto; concorrência é arbitrada pela revisão remota.

Câmera e preferências podem ficar no armazenamento local, sem projeto, credencial, fila offline ou sincronização oculta. Histórico permanece somente na sessão, conforme Estado, histórico e operações.

## Transporte e limites

Download usa o documento em memória e recursos já carregados, inclusive quando o save falha. Serialização respeita 50 MiB; omite resultado dispensável se necessário, preservando intenção e informando a omissão. Se a intenção exceder o limite, recusar sem gerar arquivo truncado. Importação cria novo UUID e não modifica arquivo ou projeto remoto anterior; o servidor confere novamente estrutura, recursos, cotas e snapshot recebido. Bytes raster são preservados, sem reencodificação no servidor.

## Cópia de projeto

Duplicação parte da intenção e revisão confirmadas da origem, com nome e UUID novos. Copiar imagens para recursos privados independentes, conferir cotas e associar documento/recursos na transação. IDs internos da geometria/ajustes permanecem locais ao documento e são conservados. Resultado é recomposto ao abrir a cópia; histórico/câmera da origem não são copiados. Retry usa a mesma operação e devolve o mesmo projeto. Cancelamento antes do pedido não cria cartão; falha ou resultado incerto nunca anuncia cópia concluída sem confirmação.

<a id="exclusão-local"></a>

## Exclusão e lixeira

O diálogo da lista oferece Cancelar (foco inicial), Baixar backup e Enviar à lixeira, separados. Download não comprova que o arquivo foi salvo e não confirma remoção. A remoção segue a revisão/estado do servidor, inclusive quando existe outra aba aberta; uma aba antiga não pode recriar o projeto. Sucesso fecha o diálogo e retira o cartão com a animação existente, respeitando movimento reduzido. Falha conserva diálogo e ações de recuperação. Lixeira/exclusão física seguem a seção M12; não existe exclusão de registro local pela nova versão.

Implementação: src/persistence/document.ts, files.ts, remote-document.ts, http.ts, remote.ts; src/state/store.ts e server/.

## Operação e implantação

O ambiente de produção usa HTTPS, PostgreSQL 18 e Resend. A instalação e a homologação funcional incluem os recursos e as permissões da instância. Uma instância da API e no máximo uma validação pesada por vez, sem fila. Validador: 90 s e heap V8 de 1 GiB; raster até 16 milhões de pixels. Resposta da API limitada a 100 s, cliente a 110 s e proxy a pelo menos 120 s; recepção/conexão da API têm 120 s. Pool máximo de cinco conexões: conexão/lock SQL até 5 s, cada statement até 15 s e sessão ociosa em transação até 15 s. Falha/timeout pode exigir conciliação pelo mesmo identificador, sem afirmar rollback. Esse teto de heap não é limite de memória total do sistema. O dimensionamento proposto acima continua sujeito a ensaio no servidor compartilhado.

Antes de ler/interpretar os corpos, admitir no máximo dois pedidos simultâneos de documento, duplicação ou upload por instância; o excesso recebe 429, sem fila. Dentro desse orçamento, limitar a uma validação pesada e um upload em execução. Manter a vaga até terminar o trabalho, inclusive após timeout/desconexão. Imagens privadas têm no máximo quatro respostas simultâneas, com leitura cancelada quando a conexão fecha. Esses limites contêm carga/memória e não criam novos serviços; leituras comuns de metadados e autenticação permanecem separadas.

### Configuração e banco

Para desenvolvimento local, `npm run db:setup:local` executa o preparo descrito nesta seção. O comando solicita conexão administrativa superuser com senha oculta e aceita apenas `127.0.0.1`, `localhost` ou `::1`; `localhost` é conectado como `127.0.0.1`. Confere PostgreSQL da linha 18 e recursos existentes antes de alterar o banco. Roles com atributos privilegiados ou associações a outras roles, banco de outro proprietário/encoding e objetos incompatíveis no schema geram conflito explícito.

As perguntas do terminal exibem endereço, porta e usuário padrão entre colchetes e instruem o desenvolvedor a pressionar Enter para aceitá-los. O pedido da senha identifica a entrada oculta.

O setup cria os recursos ausentes, aplica a migração existente e as concessões da API e verifica os privilégios efetivos e operações de dados em transação revertida. A migração utiliza uma sessão administrativa com identidade efetiva `ecovit_owner` via `SET ROLE`. A credencial administrativa fica em memória. Roles novas recebem senha SCRAM; senhas existentes são preservadas. A credencial de execução já configurada é reutilizada, e uma senha existente ausente é solicitada localmente.

Para tabelas existentes, o setup compara tipos, colunas, defaults, collation, restrições e ativação de RLS com o schema da migração, além da propriedade. A descrição de referência vem da sequência de migrações até a versão registrada no banco, aplicada em schema isolado dentro de uma transação sempre revertida. A comparação não exige antecipadamente a estrutura de versões ainda pendentes. Banco vazio é aceito; objetos preexistentes sem histórico, histórico inconsistente e versões desconhecidas são recusados. Divergências encerram o preparo antes de alterar o arquivo de ambiente ou os dados existentes.

O `.env` é criado a partir de `.env.example` quando ausente. O setup configura `DATABASE_URL` e gera `SESSION_SECRET` com 32 bytes criptograficamente aleatórios em base64url se a variável estiver ausente, vazia ou contiver somente espaços. Preserva um segredo já preenchido, as outras configurações e comentários e mantém o segredo fora dos logs. Rejeita destino diferente, opções de conexão adicionais e definições duplicadas de `DATABASE_URL` ou `SESSION_SECRET`. Grava a credencial de execução antes da criação das roles para permitir retomada após interrupção. A substituição do arquivo é atômica e confere alterações concorrentes. Um lock administrativo impede dois setups simultâneos na mesma instância. Reexecuções preservam dados e credenciais e retomam os passos faltantes. O README descreve os campos de ambiente ainda preenchidos pelo desenvolvedor.

A edição do arquivo distingue definições ativas de texto dentro de valores entre aspas, inclusive multilinha. Preserva BOM UTF-8, quebras de linha, comentários e a representação de valores já configurados.

Usar Node 24.x e npm ci com o lockfile. Copiar .env.example para arquivo privado .env, preencher DATABASE_URL da role de execução, APP_ORIGIN, DATA_DIR absoluto fora de dist, SESSION_SECRET aleatório, RESEND_API_KEY e MAIL_FROM. Nunca usar prefixo VITE_ para esses valores. Restringir o arquivo e diretório ao usuário do serviço, sem root. Gerar o segredo com node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"; não compartilhar a saída em mensagens ou versioná-la.

Administrador cria banco UTF8 exclusivo ecovit e roles distintas ecovit_owner e ecovit, com senhas SCRAM e conexão privada. A role owner executa a migração; a role da API não é superuser, dona do banco/schema nem possui CREATE. Exemplo de concessões no banco dedicado, executadas pelo administrador após a migração (ajustar nomes se necessário):

Em uma instalação nova, conectado como administrador ao banco postgres, criar as roles e o banco antes de migrar. Substituir as senhas abaixo localmente, sem versionar ou compartilhar:

```sql
CREATE ROLE ecovit_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'SENHA_PRIVADA_OWNER';
CREATE ROLE ecovit LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'SENHA_PRIVADA_API';
CREATE DATABASE ecovit OWNER ecovit_owner ENCODING 'UTF8' TEMPLATE template0;
```

Configurar DATABASE_URL com ecovit e DATABASE_MIGRATION_URL com ecovit_owner no mesmo .env privado; aplicar db:migrate. Depois, conectado ao banco ecovit como administrador/proprietário, conceder:

```sql
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE ecovit TO ecovit;
GRANT USAGE ON SCHEMA public TO ecovit;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ecovit;
REVOKE ALL ON TABLE ecovit_migrations FROM ecovit;
```

A migração exige DATABASE_MIGRATION_URL no .env privado, com conexão da role ecovit_owner, proprietária do banco e sem superuser; não usa DATABASE_URL como alternativa. A CLI lê o arquivo como dados, sem executar shell, e não depende da configuração de e-mail. A variável permanece no mesmo .env da aplicação por decisão da T-017: não há arquivo adicional nem isolamento da credencial em relação à API, que também carrega esse arquivo. A API continua conectando exclusivamente por DATABASE_URL. O deploy não exporta os segredos globalmente nem os cadastra no PM2, GitHub, payload do webhook, argumentos ou logs. Manter .env ignorado pelo Git, fora de dist e com modo 0600. Não executar migração nas requisições ou no startup da API. Comandos no diretório do projeto:

```sh
npm run db:migrate
npm run build
npm run api:start
```

O build gera dist e dist-server, incluindo schema.sql, o diretório migrations e validate-worker.mjs. Instalar dependências no Linux do servidor para obter o binário de Sharp compatível. No aaPanel, cadastrar um projeto Node.js do tipo PM2, com app.js como Startup File e raiz do repositório como Run Directory. O app.js é também a entrada de npm run api:start. Ele carrega o .env do diretório de trabalho antes de iniciar dist-server/main.mjs. Usar Node da linha 24, NODE_ENV=production, uma instância, reinício e início no boot. Neste servidor, o usuário Linux de execução é www. O checkout, o .env com modo 0600 e o DATA_DIR com modo 0700 pertencem a www. Processos executados com o mesmo usuário Linux compartilham suas permissões de acesso. As roles PostgreSQL de migração e execução continuam independentes do usuário Linux. A API escuta em 127.0.0.1:3001 (API_PORT configurável). Validar /api/health e falha de conexão ao banco sem revelar detalhes.

O fluxo de atualização obtém a revisão aprovada, instala dependências com o lockfile, verifica tipos e compila frontend e API antes de reiniciar o processo `ecovit` na mesma instância do PM2 gerenciada pelo aaPanel. Conservar .env e DATA_DIR privados entre atualizações. O CD executa a CLI compilada de migração com a role proprietária após a compilação e antes do reinício; falha interrompe a publicação. A verificação após o reinício segue o procedimento abaixo.

Neste servidor, instalar dependências com `runuser -u www -- npm ci --include=dev --cache /www/wwwroot/ecovit/npm-cache`. O administrador cria esse diretório com `install -d -o www -g www -m 0700 /www/wwwroot/ecovit/npm-cache`. Ele fica fora do checkout e da raiz pública. O script de deploy usa o mesmo cache por padrão, configurável por `ECOVIT_NPM_CACHE`. Desativar a instalação de dependências pelo painel para que a instalação manual ou o webhook seja o único responsável pelo node_modules desse checkout.

### Migrações incrementais e atualização do banco

`server/schema.sql` é a migração inicial imutável, versão 1. Versões futuras ficam em `server/migrations/NNN-descricao.sql`, desde `002`, únicas e consecutivas. Não editar SQL já entregue nem atualizar o arquivo inicial para refletir uma estrutura futura. Nesta entrega, somente a versão 1 existe e a estrutura SQL não muda. O build substitui o diretório de migrações compiladas para não conservar arquivos removidos de builds anteriores.

O executor confere PostgreSQL 18 e adquire o lock de sessão 72120 antes de ler `ecovit_migrations`, mantendo-o até terminar a sequência. O histórico pertence ao schema corrente, inclusive nos testes isolados. Banco vazio recebe a versão inicial; versão 1 existente conserva dados, objetos e applied_at. Histórico vazio em tabela existente, lacunas e versão superior à disponível são conflitos. Objetos sem histórico não são adotados automaticamente: investigar/restaurar o histórico correspondente antes de retomar, sem apagar dados.

Cada versão pendente executa em sua própria transação, junto com o registro da versão. A falha reverte somente aquela transação, preservando versões anteriores concluídas. Uma reexecução aplica somente pendências. Limites de conexão, locks e statements continuam finitos; timeout encerra com erro, sem marcar sucesso. Arquivos não podem controlar transações, alterar o histórico ou usar comandos incompatíveis com transação. O histórico registra versão/data; não há checksum persistido: a imutabilidade dos arquivos entregues deve ser preservada na revisão do código.

Migrações futuras devem incluir as concessões de objetos novos à role `ecovit` dentro da própria transação, sem acesso a `ecovit_migrations`, CREATE ou propriedade. Não depender da reexecução do setup para conceder permissões. As concessões da instalação inicial continuam sendo aplicadas no provisionamento descrito acima. O setup mantém sua sessão administrativa transitória via SET ROLE e preserva senhas existentes; não grava a senha proprietária automaticamente. Para preencher a conexão de atualização quando essa senha não for conhecida, o administrador deve defini-la localmente, por exemplo com `\password ecovit_owner` no psql, e atualizar a variável privada correspondente. Isso é preparo administrativo explícito, não uma troca automática de senha pelo setup ou deploy.

**Em desenvolvimento:** criar a próxima migração, conferir instalação vazia e atualização com dados em banco isolado e preencher DATABASE_MIGRATION_URL no .env privado. `dev` e `api:dev` executam a CLI existente de migração, com ecovit_owner, antes de iniciar qualquer serviço; somente código de saída zero permite iniciar a API e, em `dev`, o Vite. Falha, interrupção ou impossibilidade de executar a CLI encerra o supervisor com código não zero e mensagem clara para conferir configuração/conexão/permissões e repetir o comando, sem iniciar os serviços nem trocar para a role da API. Não imprimir credenciais ou erro bruto de execução. `npm run db:migrate` permanece disponível para atualização isolada. Conferir histórico pela conexão proprietária, permissões da API e operações afetadas. Setup é provisionamento; migração é atualização. Não recriar o banco dev. Testes continuam usando exclusivamente .env.test/ecovit_test ou o cluster descartável marcado dos testes de setup, nunca .env ou dados pessoais.

**Em produção:** confirmar backup recuperável com o administrador antes de publicar uma mudança SQL. Na ativação desta automação, preencher DATABASE_MIGRATION_URL no .env existente e substituir no aaPanel o conteúdo do hook pelo script atualizado; manter CD bloqueado até esses pré-requisitos estarem prontos. A conexão deve usar ecovit_owner, com senha codificada corretamente na URL e sem parâmetros adicionais. O CD segue compilação → migração da mesma revisão → reinício → saúde/recibo. Para intervenção administrativa no checkout com os artefatos aprovados, executar `node dist-server/cli.mjs migrate` como o usuário autorizado a ler .env e conferir histórico/permissões. O segredo não deve ser passado no comando. Não usar a role da API para migrar.

A API anterior fica ativa enquanto a migração roda: alterações automáticas devem ser compatíveis com ela. Preferir adicionar estruturas compatíveis, publicar código que as usa, converter dados quando necessário e somente em revisão posterior remover estruturas antigas. Se a mudança exigir indisponibilidade, desabilitar AAPANEL_CD_ENABLED antes da integração, aguardar o término de deploys já iniciados, combinar manutenção, suspender as escritas/processos afetados, aplicar a migração e publicar a revisão compatível antes de reabrir o acesso. Reabilitar o CD após a conferência. Não existe detecção automática de compatibilidade do SQL.

Falha na migração ou credencial ausente/ilegível/inválida encerra o script antes do reinício, sem novo recibo ou mensagem de sucesso. Corrigir a causa e repetir o deploy da revisão aprovada, ou a CLI administrativa; versões anteriores concluídas não são reaplicadas. O checkout e os arquivos estáticos podem já ter sido atualizados: bloquear o reinício não restaura esses arquivos nem desfaz SQL concluído. Não há publicação atômica, garantia de disponibilidade contínua ou reversão automática. Voltar o código não reverte o banco; avaliar compatibilidade, migração corretiva ou restauração coordenada pelo administrador.

### GitHub Actions e webhook do aaPanel

1. No aaPanel, mantenha o processo `ecovit` online no PM2 e o cache npm gravável por `www`, conforme [Configuração e banco](#configuração-e-banco). O script usa por padrão o checkout `/www/wwwroot/ecovit/ecovit/ecovit`, o PM2 acessível a `www` e o Node identificado pelo processo existente. Para outra configuração, há os ajustes opcionais `ECOVIT_APP_DIR`, `ECOVIT_NPM_CACHE`, `ECOVIT_NODE_BIN`, `ECOVIT_PM2_USER` e `PM2_HOME`.
2. Em **App Store → Plug-ins → WebHook**, crie ou edite o hook dedicado ao Ecovit e cole o conteúdo integral de [scripts/deploy-aapanel.sh](../../scripts/deploy-aapanel.sh). Mantenha `BUILD` e `RECEIPT` no início de suas próprias linhas. O hook executa com permissão de alternar usuários. Copie a URL HTTPS gerada pelo painel, incluindo `access_key`.
3. No GitHub, em **Settings → Environments → production**, cadastre essa URL no segredo `AAPANEL_WEBHOOK_URL`, sem acrescentar `param`. Em **Settings → Secrets and variables → Actions → Variables**, configure a variável de repositório `AAPANEL_CD_ENABLED` com o valor `true`.
4. Envie a revisão para `main` ou, para publicar a revisão que já está nela, abra **Actions → CI e deploy do Ecovit no aaPanel → Run workflow** e selecione `main`. O workflow roda lint, testes de domínio e build com checagem de tipos somente em Node 24.22.1, a mesma versão informada pelo solicitante para produção. Sem matriz ou segunda execução em 24.x. Depois que o CI passa, envia `param=<sha>-<run_id>-<run_attempt>`. O aaPanel repassa esse valor como primeiro argumento do script. O SHA isolado continua aceito para compatibilidade com o workflow anterior, sem gerar recibo.

O script confere o socket e o processo do PM2, o checkout limpo, o remoto e a revisão na ponta da main. A obtenção do código, instalação e compilação rodam como `www`. O Vite preserva `dist/.user.ini` com `--no-emptyOutDir`, o que também conserva arquivos de builds anteriores. Um lock no servidor impede execuções simultâneas. O build ocorre no checkout em uso e pode causar indisponibilidade durante a atualização. A vigilância de arquivos fica desativada e o procedimento não inclui reversão automática.

Após o build, a migração bem-sucedida, o reinício do Ecovit e a resposta saudável da API local, o script publica atomicamente `dist/ecovit-deploy.txt` e registra `ECOVIT_DEPLOY_OK=<sha>` no log do aaPanel. O recibo público contém apenas o SHA, o identificador da execução e tentativa e o SHA-256 de `dist/index.html`.

O HTTP 2xx do webhook indica que o painel aceitou a chamada. O workflow consulta a produção por até 15 minutos. Para concluir, exige um recibo da própria tentativa com o SHA do CI, confere o hash do HTML servido e verifica `/api/health` por HTTPS. A comparação remove o bloco inline de detecção JavaScript do Cloudflare quando as duas assinaturas do serviço estão presentes. O sucesso aparece como `Revisão implantada e verificada em produção: <sha>` no job. Se a confirmação expirar, consulte a execução correspondente no log do WebHook do aaPanel e confira se o domínio serve o recibo da tentativa. Consulte a homologação concluída na [task de homologação operacional](../tasks/T-002-Homologacao-Operacional-Producao.md).

O Vite incorpora a versão e o histórico público no bundle do frontend. A configuração lê uma vez o SHA e a data do commit de `HEAD` e lê os arquivos de tasks pelo SHA capturado, diretamente dos objetos Git. O histórico usa o conteúdo registrado nessa revisão, inclusive em builds de desenvolvimento. O build requer checkout Git com histórico completo; checkout raso ou objetos necessários indisponíveis impedem a geração com diagnóstico explícito. A CI obtém os ancestrais com fetch-depth: 0. Para cada task elegível, usar o timestamp de committer do primeiro commit alcançável em ordem topológica em que ela já era implementação verificada e datada. Edições documentais ou aceites posteriores não substituem esse instante. Os objetos são lidos em lote, sem acesso ao Git no navegador. Incorporar somente ID, título, resumo público do campo Resumo da task na revisão compilada (vazio para registros legados sem esse campo), os sete primeiros caracteres do SHA do commit de entrega, instante de entrega e sua apresentação em DD/MM/AAAA HH:mm no fuso America/Sao_Paulo; ordenar pelo instante decrescente e depois pelo ID numérico decrescente. Datas de execução continuam sendo critério de elegibilidade, sem serem substituídas nos documentos históricos.

### Proxy e conteúdo estático

Servir somente dist como raiz pública, incluindo recursos do catálogo; não servir a raiz do repositório, dist-server, .env, .tools ou DATA_DIR. Encaminhar /api/ para a porta interna, sem remover o prefixo. Modelo para adaptar ao site HTTPS no Nginx/aaPanel:

No aaPanel, um site estático para ecovit.idevs.com.br pode servir a raiz `/www/wwwroot/ecovit/ecovit/ecovit/dist` enquanto o PM2 supervisiona a API. Usar um único site para o domínio. Se o Mapping do projeto Node já tiver gerado um site, adaptar a configuração existente para servir dist e encaminhar somente /api/. Preservar as diretivas do painel para o certificado e para o desafio de renovação.

```nginx
root /caminho/ecovit/dist;
client_max_body_size 64m;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy no-referrer always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://gravatar.com https://www.gravatar.com; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" always;
location /api/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_read_timeout 120s;
    proxy_send_timeout 120s;
}
location / { try_files $uri $uri/ /index.html; }
location = /index.html { expires -1; }
```

#### MIME de módulos JavaScript e cache da prévia PDF

Arquivos `.mjs`, incluindo o worker do PDF.js usado na prévia, devem ser servidos com `Content-Type: application/javascript` ou `text/javascript`. A resposta `application/octet-stream` impede a execução do módulo no navegador e causa falha de visualização do PDF.

No aaPanel, abrir **Files / Arquivos → /www/server/nginx/conf/**, fazer uma cópia de segurança de `mime.types` e editar a entrada JavaScript existente para incluir `mjs`, preservando as demais extensões e tipos:

```nginx
application/javascript    js mjs;
```

Se a entrada existente usar `text/javascript`, conservar esse tipo e acrescentar somente a extensão `mjs`. O `nginx.conf` deve incluir o arquivo `mime.types` no contexto `http`; não inserir uma tabela parcial de tipos no site que substitua os demais mapeamentos. Essa configuração deve ser conferida em cada instalação.

No Terminal do aaPanel, validar antes de aplicar:

```sh
/www/server/nginx/sbin/nginx -t
```

Somente após `syntax is ok` e `test is successful`, recarregar:

```sh
/www/server/nginx/sbin/nginx -s reload
```

Conferir a URL do worker da revisão publicada na aba **Rede / Network** do navegador e consultar seus cabeçalhos, substituindo a URL abaixo pela efetivamente carregada; o hash do nome muda entre builds:

```sh
curl -sS -I 'https://ecovit.idevs.com.br/assets/pdf.worker.min-HASH.mjs'
```

Exigir HTTP 200 e um dos tipos JavaScript acima. Depois, recarregar o aplicativo e verificar geração, prévia e download do PDF. Não é necessário reiniciar Node/PM2 ou publicar novamente para aplicar somente essa correção MIME.

Se o Console ainda indicar `application/octet-stream` após a resposta pública estar corrigida, abrir F12 → **Rede / Network**, marcar **Desabilitar cache / Disable cache** e recarregar com **Ctrl + Shift + R**, mantendo as ferramentas abertas. Gerar novamente e conferir os cabeçalhos da requisição do worker. Após validar prévia e download, desmarcar a opção. Se a resposta pública continuar antiga e `CF-Cache-Status` indicar `HIT`, invalidar no Cloudflare somente a URL afetada e conferir novamente.

A API confia em encaminhamento somente do proxy em loopback. O proxy deve substituir X-Forwarded-For pelo IP validado do visitante, sem concatenar valor arbitrário enviado pelo cliente. Se houver outro proxy/CDN, o administrador valida sua cadeia antes de aceitar IPs encaminhados. Headers de segurança devem permanecer efetivos também no HTML e em respostas de erro: no Nginx, add_header de um location pode substituir a herança; repetir/incluir o conjunto comum quando houver diretivas específicas, ou configurar cache por expires. Validar configuração efetiva, HTTPS e ausência de cache de /api. Não expor API/PostgreSQL ou imagens diretamente à internet.

### Limpeza e monitoramento

Agendar a cada 15 minutos o comando do mesmo pacote, usando usuário, diretório de trabalho e ambiente da API:

```sh
node --env-file=.env dist-server/cli.mjs cleanup
```

A limpeza usa DATABASE_URL da role de execução e um lock no PostgreSQL; remove arquivos antes de liberar as respectivas cotas/linhas. Falha preserva a possibilidade de repetir, com código de saída diferente de zero. Guardar stdout/stderr em log privado do agendador e alertar falhas/atrasos. A API registra falhas 5xx com horário, requestId, padrão da rota e código seguro, sem corpo, stack, endereço, SQL ou segredo; queda de conexão ociosa do pool é registrada sem derrubar a API. Consultar ecovit_maintenance.last_success; não publicar esse indicador junto com detalhes do banco. Validar primeira execução, repetição e retomada após falha antes de liberar o site. Verificar que contas em exclusão são eliminadas em até 24 h; agendamento existente sozinho não comprova esse prazo. Backups seguem exclusivamente a administração do servidor.

### Desenvolvimento e verificações isoladas

A prontidão HTTP do servidor isolado exige também o processamento inicial do grafo de imports estáticos de `/src/main.tsx`. Após iniciar o Vite, transformar essa entrada e aguardar `environments.client.waitForRequestsIdle()`; enquanto isso, o middleware de testes responde 503. Liberar as requisições somente depois dessa preparação, para que a sondagem do Playwright não confunda uma porta aberta com o cliente pronto. Preservar os timeouts dos cenários e do servidor, as asserções e a identificação/limpeza do processo, inclusive se a preparação falhar. Essa condição de prontidão pertence somente a `server/test-main.ts`.

Start-Ecovit.ps1 -Task dev aplica automaticamente migrações pendentes usando DATABASE_MIGRATION_URL do .env e, somente após sucesso, inicia frontend 5173 e API local. Essa porta pertence ao solicitante. api:dev usa o mesmo supervisor com --api-only: migra e inicia somente a API. Sem .env ou com falha da migração, nenhum desses serviços é iniciado. Testes do Codex usam 5174 e API 3002, com banco isolado chamado ecovit_test configurado em M12_TEST_DATABASE_URL. O runner cria schema m12_browser, captura e-mails em .tools/m12/browser-mail e usa diretório privado de imagens separado. Captura exige NODE_ENV=test e nunca é habilitada em produção; não existe endpoint que revele código.

Em dev e api:dev, iniciar a API com `node --watch --watch-preserve-output --import tsx`: alterações no ponto de entrada e nos módulos importados reiniciam a API, sem reiniciar o Vite. O supervisor acompanha o processo de monitoramento, que permanece ativo entre reinícios; encerrar o comando encerra os processos que ele iniciou. Frontend conserva o HMR do Vite. A etapa de migração ocorre uma vez antes dos serviços em cada execução do supervisor, não em cada reinício automático da API. Alterações no `.env`, no supervisor ou inclusão de SQL pendente exigem reinício explícito do comando; uma instância anterior à configuração precisa ser reiniciada uma vez pelo solicitante. Monitoramento não se aplica à produção nem aos runners de teste.

Isolar caches de dependências do Vite: `node_modules/.vite` para desenvolvimento e `node_modules/.vite-ecovit-tests` para testes. `server/test-main.ts` define o diretório de testes explicitamente no `createServer`; Vitest usa o modo `test` da configuração. Não inferir ambiente de cache por `API_PROXY`, que é usado também no desenvolvimento, nem pela forma dos argumentos de linha de comando. Preservar esse isolamento com os dois ambientes presentes no mesmo workspace, sem apagar o cache ou interferir nos processos do solicitante.

Para dev:test manual, preparar o ambiente conforme abaixo ou criar .env.test privado com M12_TEST_DATABASE_URL. O servidor de testes reinicializa apenas as contas/dados desse schema: não apontar para projetos pessoais. npm run test:api usa banco ecovit_test e fixtures próprias; Os comandos npm run test:e2e, test:e2e:edge e test:e2e:full seguem a [política de verificação em navegadores](Qualidade-e-Desempenho.md#verificação-em-navegadores) e iniciam e encerram sua API/Vite, sem reaproveitar outra instância 5174. O teardown identifica o processo por um identificador exclusivo da execução antes de encerrá-lo. O servidor Vite isolado da 5174 limita cada conexão HTTP/1.1 a uma requisição (maxRequestsPerSocket=1), evitando o travamento de reutilização de conexões observado no Chrome/Windows. Esse ajuste de transporte pertence somente a server/test-main.ts; não altera timeouts, cache do navegador, configuração de HMR, servidor 5173 ou produção. Não usar 5173 nem encerrar processos desconhecidos.

`npm run test:env` prepara e verifica o ambiente. Com M12_TEST_DATABASE_URL já definido no ambiente ou em .env.test, valida somente essa conexão, exigindo nome exato ecovit_test, PostgreSQL 18, UTF8 e permissão CREATE nesse banco. Sem conexão, usa os binários PostgreSQL 18 já instalados para criar cluster próprio em .tools/test-environment/pgdata, role ecovit_test, autenticação trust restrita ao loopback, escuta 127.0.0.1:55432 e banco ecovit_test. Não usa nem altera .env. Grava a conexão local em .env.test ignorado pelo Git, preservando conteúdo anterior e configurações existentes. Variáveis do ambiente têm precedência sobre .env.test nos comandos e runners de navegador/API; conexão explicitamente vazia é recusada, em vez de acionar provisionamento. A leitura de .env.test ocorre explicitamente nos pontos de entrada; importar helpers não modifica o ambiente. O servidor dev:test também carrega esse arquivo.

O preparo normal confere Node 24, dependências, conexão/permissões, portas 5174/3002 livres e inicialização do Chrome. --edge inclui Edge. Para API por injeção HTTP, --api confere somente runtime/banco, sem Playwright ou portas do frontend; --api e --edge são alternativas. Não repetir preparo de ambiente que já está disponível na sessão. Não instala dependências ou navegadores nem baixa PostgreSQL. Resolver binários da versão 18 pelo PATH ou instalação convencional; ignorar outras versões. ECOVIT_TEST_PG_BIN explícito restringe a busca ao diretório informado e falha se ele for inválido. Pré-requisitos e exemplos no [README](../../README.md#preparação-do-ambiente-de-testes).

Repetir o preparo reutiliza ou inicia somente o cluster identificado em managed.json, sem limpar schemas ou dados. Uma conexão externa configurada é apenas verificada, sem criar banco nem gerenciar seu processo. A limpeza de m12_browser continua responsabilidade do runner de navegador. Banco incompatível, porta ocupada ou diretório não identificado impedem o preparo; nenhum processo desconhecido é encerrado e nenhum diretório é apagado automaticamente.

`npm run test:env:check` apenas diagnostica, sem provisionar/iniciar banco ou gravar configuração. `npm run test:env:stop` verifica identificação/diretório real do cluster e a conexão com a instância antes de encerrar somente o PostgreSQL gerenciado, mantendo dados e .env.test. Se já estiver parado, apenas informa esse estado. Recusa encerrar um banco ativo enquanto 5174/3002 estiverem ocupadas. Nunca encerra PostgreSQL externo configurado. Logs de provisionamento ficam em .tools/test-environment; diagnósticos públicos omitem credenciais e pilhas.

Falhas na preparação ou inicialização de testes seguem o [limite de investigação ambiental](Qualidade-e-Desempenho.md#falhas-do-ambiente). Uma alteração simples não autoriza criar infraestrutura alternativa para contorná-las; registrar os critérios impedidos e manter sua validação pendente.

### Envelope 19 — ambientes

Envelopes 9–18 recebem `roomLabels=[]` e `roomBoundaries=[]` em memória; ausência de `floors[].roomSequence` significa zero. Recusar esses campos disfarçados em envelopes anteriores, mesmo vazios/zero. O envelope 19 exige as duas coleções; validação de geometria, nomes, UUIDs únicos e referências por pavimento segue Medidas e imagens. Contador opcional é inteiro seguro não negativo. Etiqueta válida exige região fechada exclusiva; etiqueta em revisão preserva intenção, sem exigir que a região ainda exista. Área/faces não são persistidas; revisão obrigatória, nome, referência e posição são preservados por transporte e cópia. Aplicativos anteriores podem recusar 19; não omitir entidades silenciosamente. Representação remota mantém remoteVersion=1 e SQL não muda: a evolução é do envelope editável validado pelo leitor compartilhado, com normalização de documentos 9–18 na abertura.

### Atualização do T simples — nominal-v11

A revisão de CT-10 acrescenta o primeiro furo do ramal ao centro do T simples. Não altera campos de intenção, formato nativo 22 ou representação remota 1. Snapshots nominal-v9 e nominal-v10 são descartados em memória na leitura, mantendo modelo, configurações, preços e ajustes, com resultado ausente e estado outdated para recomposição pelo fluxo existente. Não mutar a fonte nem validar o resultado antigo pela regra nova. Snapshots atuais nominal-v11 continuam exigindo conferência exata por recomposição; adulteração continua recusada.

### Formato 23 — grampos por pavimento

clamps opcional em cada pavimento contém enabled booleano, diameter e length positivos em unidades inteiras de 0,1 mm, schedule discriminado por mode: list com courses ordenados/únicos ou interval com first/every/last inteiros positivos. Validar comprimento maior que m, simetria representável das pontas e coerência da programação; ativado exige seleção não vazia. O alcance geométrico é conferido na confirmação inicial, mas uma edição posterior de paredes pode deixar fiadas não aplicadas: conservar intenção e diagnosticar, sem tornar o arquivo irrecuperável.

Normalizar envelopes 9–22 para 23 somente em memória, sem injetar grampos/periodicidade. Recusar clamps em envelopes até 22, mesmo desativado, e campos/tipos desconhecidos em 23. Ausência equivale a desativado com padrões de CT-17. Leitores limitados a 22 recusam 23. Resultado nominal-v12 inclui ligações/pendências por pavimento, conferidas por recomposição; snapshots v9/v10/v11 são descartados, sem alterar intenção, preços, ajustes ou fonte. Representação remota permanece versão 1; não há migração SQL. Cópia/importação/duplicação de pavimento preservam os parâmetros; resultados monetários/tijolos mantêm seus contratos.

### Formato 24 — armadura das canaletas por pavimento

channelReinforcement opcional no pavimento contém enabled booleano, count inteiro positivo seguro e diameter inteiro positivo em unidades de 0,1 mm, respeitando o limite numérico do editor. Objeto estrito, sem categorias de verga/contraverga ou outros parâmetros implícitos. Ausência significa desativado; a preferência atual do formulário é de duas barras de 10 mm. Valores explicitamente gravados são preservados. Recusar esse campo em envelopes até 23, mesmo desativado; normalizar 9–23 para 24 somente em memória, preservando fonte, IDs, preços, configurações de graute/grampos e ajustes. Novos leitores aceitam 9–24; leitores limitados a 23 recusam 24.

Resultado nominal-v13 acrescenta reinforcement por pavimento, derivado das canaletas finais e conferido por recomposição. Snapshots de v9 a v12 são descartados/recalculados; resultado atual adulterado é recusado. Transporte, cópia e operações de pavimentos conservam intenção, sem compartilhar mutações da configuração copiada. Representação remota continua versão 1, sem migração SQL.

## Bitolas das ferragens por pavimento

Formato 25 acrescenta groutDiameter opcional no pavimento, inteiro 80/100/125 em unidades de 0,1 mm; ausência significa 8 mm. Recusar esse campo em envelopes até 24 e valores fora do catálogo. Normalizar 9–24 para 25 somente em memória, sem alterar fonte, IDs ou bitolas existentes. Cópias, histórico, transporte e persistência remota preservam o valor por pavimento. Representação remota continua versão 1, sem migração SQL. nominal-v13 e símbolos de furos permanecem inalterados; a bitola de graute isolada não invalida a composição.

Grampos passam a sugerir 6,3 mm (opções 5/6,3/8); cintas sugerem 10 mm (opções 8/10/12,5). A validação legada de diâmetros positivos em precisão de 0,1 mm permanece para preservar projetos existentes; a interface conserva valores fora da lista como opção salva desabilitada e permite escolher explicitamente um dos novos valores. Não substituir bitolas ao abrir ou aplicar outro grupo.

## Orçamento de ferragens — formato 26

model.floors[].steelBudget opcional segue o objeto completo/estrito de Elementos construtivos. project.steelPrices opcional contém somente as chaves ca60-5, ca50-6.3, ca50-8, ca50-10 e ca50-12.5; cada valor opcional é centavo por kg inteiro não negativo seguro. Ausência difere de zero. Recusar campos novos em envelopes até 25 e chaves extras/valores inválidos. Normalizar 9–25 para 26 em memória, sem mutar fonte ou inventar preço; parâmetros ausentes usam padrões em consulta sem gravação.

Cópias, transporte e operações preservam intenção; parâmetros do pavimento são copiados por valor. Não persistir totais, massa calculada, custos ou filtros. Campos exclusivamente orçamentários não invalidam nominal-v13; snapshots atuais continuam sujeitos à mesma recomposição de integridade. Representação remota continua versão 1, sem migração SQL. Leitores até 25 recusam envelopes 26.

## Configuração nominal da laje — formato 27

model.slabs[].construction opcional segue o objeto completo e estrito de Elementos construtivos. O leitor compartilhado valida tipo, seis alturas H, capa positiva opcional, igualdade de thickness com a soma e limite da face inferior. Recusar campos extras, configuração parcial, total contraditório e construction em envelopes até 26, mesmo null. Normalizar envelopes 9–26 para 27 em memória, preservando integralmente espessuras livres e ausência de construction; não classificar ou decompor lajes antigas.

Exportação, reabertura, representação remota, importação, cópia de projeto e duplicação de pavimento preservam a configuração confirmada. Cópias não compartilham mutações dos parâmetros. Rascunhos, erros e prévia do formulário não são persistidos. Formato remoto continua versão 1, sem migração SQL ou alteração de nominal-v13. Leitores até 26 recusam envelopes 27; snapshots atuais mantêm a conferência de integridade vigente.

## Perdas de tijolos persistidas — formato 28

project.brickLossPercent opcional é inteiro seguro não negativo em centésimos de ponto percentual: 250 representa 2,50%. Ausência equivale a 0%, sem gravação automática de padrão. Recusar valores inválidos e o campo em envelopes 9–27, inclusive zero ou null. Normalizar 9–27 para 28 sem alterar a fonte nem inventar percentual. Preservar as configurações de laje do formato 27.

Arquivo, representação remota e cópia de projeto preservam o percentual confirmado, independentemente do filtro de pavimento. Não persistir rascunho textual, estimativas, totais ou filtros. O campo é exclusivamente orçamentário e não muda nominal-v13; leitores até 27 recusam envelopes 28. Representação remota permanece versão 1, sem migração SQL.

## Portas de correr de duas e quatro folhas — formato 29

appearance.type admite quad-sliding somente para kind=door, com orientation 0/1. Leitor compartilhado recusa esse tipo em janelas/vãos livres, orientações inválidas e envelopes 9–28. Normalizar 9–28 para 29 sem alterar a fonte, dimensões ou aparência existente. center-sliding mantém a opção de abertura central, seus dados e orientações, sem migração ou segunda opção equivalente.

Arquivo, reabertura, histórico, cópias e representação remota preservam a tipologia/orientação. Leitores até 28 recusam envelopes 29. Sem alteração de nominal-v13, migração SQL ou versão da representação remota; a aparência continua excluída dos insumos construtivos.

## Porta de correr de duas folhas independente — formato 30

appearance.type=double-sliding identifica somente uma porta, com uma folha fixa e uma móvel e orientation 0/1/2/3. O tipo não substitui sliding (porta de uma folha/janela de duas) nem center-sliding (abertura central existente). Não converter automaticamente nenhuma aparência. Recusar double-sliding em janelas/vãos livres ou envelopes 9–29, assim como orientações inválidas.

Normalizar envelopes 9–29 para 30 em memória, sem alterar fonte, dimensões ou tipos anteriores. Histórico, reabertura, arquivo, importação e cópias preservam o novo tipo e a orientação. Leitores até 29 recusam envelopes 30; aparência continua excluída da composição. Sem mudança de nominal-v13, migração SQL ou versão remota.

## Administração e observação — T-031

Migração incremental 002 amplia o estado da conta para `active/blocked/deleting`, acrescenta `is_admin` e `last_activity` e cria `ecovit_activity`, `ecovit_admin_audit`, `ecovit_operation_events` e `ecovit_observation`, com concessões à role de execução. Não altera schema.sql nem o formato do documento. Aplicar pelo fluxo de migração existente antes de iniciar o código novo.

Atividade é gravada na mesma transação da confirmação de alteração do projeto ou da abertura autorizada, uma linha por conta/dia em America/Sao_Paulo, sem identificadores de projetos. Abas e aberturas repetidas no dia contam uma vez. Listagem, sessão e navegação administrativa não contam. `last_activity` guarda somente o último horário. A cobertura começa em `ecovit_observation.started_at`, na migração; métricas anteriores não são reconstruídas. Janelas de 7/30 dias incluem o dia atual até a consulta. Contas eliminadas deixam de compor a atividade agregada.

Consultas administrativas são agregadas/paginadas no servidor (25 registros por página). Metadados de projetos vêm de list_meta, datas, revisão e soma dos bytes de imagens do projeto, sem ler o documento. Uso global e por conta é a soma das cotas de imagens existentes, incluindo temporários e lixeira, não o tamanho do disco. Projetos em eliminação são identificados separadamente no detalhe e incluídos no total de lixeira/em eliminação.

Ocorrências persistem categoria, código seguro, resultado, horário e identificador técnico de requisição, sem e-mail, identidade da conta, payload ou dados de projeto. Erros conhecidos distinguem recusa de falha operacional; envio de código distingue aceito e incerto, sem afirmar entrega. A coleta de ocorrências é de melhor esforço: falha de gravação gera aviso técnico seguro no log e não desfaz uma operação de produto já concluída. Indicadores da Operação refletem a consulta atual à API/banco e a última limpeza concluída, não monitoramento externo de disponibilidade.

Auditoria vincula responsável e alvo por FKs à conta com ON DELETE CASCADE. Ações de painel guardam operationId único por responsável, hash do conteúdo, ação, motivo limitado a 300 caracteres e resultado. Sucesso e registro são atômicos; repetição com outro conteúdo é recusada, e com o mesmo conteúdo devolve o resultado confirmado. Recusas de ações com responsável autorizado e alvo existente são registradas sem alteração; falhas que revertem a transação não deixam registro falso de sucesso. Reconhecimento do permanente e recuperação têm origem servidor, sem inventar responsável autenticado. O painel não edita nem apaga auditoria.

Limpeza remove atividade anterior ao dia atual menos 29, ocorrências com 30 dias completos e auditorias com 180 dias completos. Consultas aplicam o mesmo limite antes da limpeza física. Última atividade dura enquanto existir a conta. Eliminação da conta remove sua atividade e a auditoria inteira em que apareça como responsável ou alvo, inclusive a participação de terceiros no registro, em até 24 h conforme a rotina vigente; não manter pseudônimo substituto. Backups continuam sob administração externa ao fluxo de exclusão ativa. O aviso na área de conta informa finalidade e retenções.


## Cobogós — formato 45

O formato 45 acrescenta model.openings[].cobogo opcional, com os seis valores definidos em Elementos construtivos e somente para kind=opening. Leitor compartilhado cliente/API recusa valor desconhecido, nulo, portas/janelas e presença do campo em envelopes 9–44. Normalizar dados anteriores sem preenchimento em memória, sem modificar a origem. Arquivo, reabertura, histórico e cópias preservam a escolha; leitores até 44 recusam envelope 45. Sem alteração de composição nominal, esquema SQL ou versão de representação remota.


## Tamanho e cor dos cobogós — formato 46

O formato 46 acrescenta cobogoSize e cobogoColor opcionais em model.openings, conforme Elementos construtivos. Recusar valores inválidos, portas/janelas e presença desses campos em envelopes 9–45. Normalizar anteriores sem adicionar escolhas; ausência conserva o tamanho médio e a cor anteriores. Histórico, cópias e transporte preservam os campos, inclusive quando o padrão é removido. Não persistir geometria ou cor derivada, nem modificar composição, SQL ou versão remota.


## Padrões adicionais de cobogó — formato 47

O formato 47 amplia o enum cobogo com rectangular-weave, half-diagonal, square-corners, oblique-band, open-diagonal e floral-arcs. Recusar esses valores em envelopes 9–46; normalizar os anteriores preservando os seis padrões originais, tamanho e cor, sem inferir novo padrão. Novas escolhas continuam exclusivas de vão, com os mesmos contratos de histórico, cópias e transporte. Sem mudança de composição nominal, SQL ou representação remota.


## Pisos — formato 48

O formato 48 acrescenta model.floorFinishes opcional; ausência equivale a coleção vazia. Estrutura em Elementos construtivos. Recusar coleção não vazia ou valor malformado em envelopes 9–47; coleção vazia anterior pode ser normalizada sem inventar piso. Leitor compartilhado cliente/API valida identidade global, proprietário, anel ortogonal, medidas, cotas derivadas, padrão conhecido, sobreposição e contenção na área sólida da laje antes de substituir o aberto. Esquema estrito recusa campos extras. Sem migração SQL, nova representação remota ou mudança de nominal-v15. Histórico, reabertura, arquivos e cópias preservam pisos, sem transportar texturas derivadas.
