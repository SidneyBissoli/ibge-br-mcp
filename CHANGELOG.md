# Changelog

All notable changes to the IBGE MCP Server will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [6.4.2] - 2026-12-16

### Fixed

- **`ibge_sidra_metadados`: o exemplo de desemprego aponta a tabela certa.** A descrição dava a 4714, que é de população, área e densidade; a taxa de desocupação é a 4099.
- **`ibge_sidra`: o exemplo de população usa um ano que existe.** A descrição e o README pediam 2023 na tabela 6579, que pula de 2021 para 2024, e a consulta voltava vazia. Passou a 2025. A conferência semanal com a fonte agora roda os exemplos das descrições.

## [6.4.1] - 2026-12-16

### Fixed

- **`search`: o município vem antes das tabelas que o citam.** "São Paulo" abria com três tabelas, e 221 dos 5.298 nomes de município não abriam no próprio município. Nome que também é palavra comum do catálogo ("saúde", "natal") fica com a última vaga da página, depois do assunto.
- **`search`: ano na pergunta não é código de tabela.** "população censo 2022" abria com a tabela 2022, de moradores por dormitório. "2022" sozinho e "tabela 2022" seguem achando a tabela.

Os dois consertos vêm do `@sbissoli/mcp-search` 0.11.1.

## [6.4.0] - 2026-12-16

### Changed

- **`ibge_calendario` deixa de oferecer coletas de campo.** A fonte não publica nenhuma neste calendário (2.454 eventos conferidos em 16/12/2026), e a descrição prometia a consulta. Ela passa a dizer o que se obtém e em que ordem. A opção `tipo="coleta"` continua aceita, por compatibilidade, e volta vazia com a explicação.

## [6.3.3] - 2026-12-16

### Fixed

- **`ibge_calendario` começa pelo mais próximo.** A fonte ordena da data mais distante para trás, e a primeira página abria com divulgações de três meses adiante. Agora vem o que sai de hoje em diante, o mais próximo primeiro, e depois o que já saiu, o mais recente primeiro. O período é lido uma vez, e página e ordem se decidem no servidor.
- **`ibge_calendario`: o tipo filtra de verdade.** A fonte ignora `tipo`, e pedir coletas devolvia divulgações. Hoje ela não publica coleta nenhuma neste calendário, e a resposta diz isso.
- **`ibge_cidades`: o painel volta a ter os oito indicadores.** IDH, escolarização e salário médio saíam do painel em silêncio, porque eram pedidos à pesquisa errada. A densidade passa a ser a do Censo 2022 (SIDRA 4714); o histórico traz também a de 2010.
- **`ibge_cidades`: `despesas` devolvia a receita de capital.** O código era o 28142; as despesas orçamentárias empenhadas são o 29749. O rótulo das receitas passa a ser o da fonte.
- **`ibge_cidades`: salário médio em salários mínimos, não em reais,** e, como o pessoal ocupado, com a série anterior a 2022 nomeada à parte: o Cadastro Central de Empresas mudou de metodologia naquele ano.
- **`ibge_cidades tipo="pesquisas"`: os nomes são os da fonte.** A 21 aparecia como Censo Demográfico (é Finanças públicas), a 33 como Cadastro Central de Empresas (é a Sinopse municipal), a 39 como Pesquisa Nacional de Saúde (é a taxa de mortalidade infantil), a 40 como Censo Escolar (é o IDEB). A 19, o Cadastro de verdade, respondia erro e agora lista os indicadores.

### Removed

- **`ibge_cidades`: `idhm_renda`, `idhm_longevidade` e `idhm_educacao`,** que a API do IBGE não serve mais e só devolviam vazio.

## [6.3.2] - 2026-12-16

### Fixed

- **`ibge_calendario` com termo que abrange vários produtos (PNAD, PIB, PIM, Censo).** Na 6.3.1 os códigos iam juntos no caminho; a fonte conta certo, mas devolve uma linha por produto, com o título de um evento e a data de outro. Com mais de um produto, o calendário do período é lido inteiro e filtrado no servidor: cada evento sai como a fonte o publica, e a paginação é a dos eventos filtrados. Um produto só (IPCA) continua pelo caminho e não foi afetado.

## [6.3.1] - 2026-12-16

### Fixed

- **`ibge_calendario` filtra por produto de verdade.** O `produto` ia à fonte como `busca`, que a API de Calendário ignora: "IPCA" devolvia o calendário inteiro, com o filtro declarado na resposta. O termo passa a ser resolvido pelo catálogo de produtos do IBGE (`/api/v1/produtos`: sigla, nome e pesquisa) e o pedido vai pelos códigos, no caminho, que é o filtro que a fonte tem. "IPCA" não traz o IPCA-15 nem o IPCA-E; "PNAD" traz as Contínuas; "PIB" traz as contas nacionais, regionais e municipais. Termo sem produto correspondente vira "não encontrado", em vez do calendário inteiro.
- **`ibge_calendario`: outra `quantidade` é outra consulta.** A chave do cache não a incluía, e o segundo pedido recebia a página do primeiro.

## [6.3.0] - 2026-12-16

### Added

- **`annotations.title` em todas as tools**, igual ao `title` de cada uma. O Claude Connectors Directory lê o título ali (política do diretório, item 5E) e apontava "Missing title annotation" nas 23. O valor é derivado num ponto só (`mirrorTitleIntoAnnotations` em `src/server.ts`), então os dois não divergem, e `search`/`fetch` entram junto.

### Changed

- **`PRIVACY.md` completa**: passa a dizer o que a telemetria por chamada grava (tool, desfecho e classe do erro, nomes dos parâmetros, país e organização da rede, idas ao IBGE), sem IP nem conteúdo de consulta. O que se grava não mudou.
- **Sentinela dos `overrides` do npm**, pela peça comum (`@sbissoli/mcp-tool-tests` 0.6.0, `suiteDosOverrides`): o teste `overrides-sentinela.test.ts` reprova, dizendo qual remover, quando o terceiro consertou e um override ficou redundante, ou ninguém mais puxa a dependência. Todo remendo de terceiro passa a ter quem avise que pode sair (pedido do dono, 05/12/2026).
- **Removido o override `minimatch`**: a sentinela, na estreia, mostrou que todo pacote que o puxa já pede dentro da faixa consertada; o lock não mudou o que se instala.

## [6.2.0] - 2026-12-05

### Changed

- **Área e densidade de UM município apontam para o `ibge_cidades`.** A rodada paga de seleção de tool
  (Sonnet 5.5, 05/12/2026) mandou "área territorial e densidade demográfica de Palmas" ao `ibge_comparar`,
  que lista os mesmos indicadores; em 08/08/2026 a mesma pergunta tinha ido ao `ibge_geocodigo`. As
  descrições do `ibge_cidades` e do `ibge_comparar` passam a dizer que qualquer indicador de um município
  só é do painel. Superfície publicada nova, por isso minor; nenhum comportamento mudou.

### Fixed

- **Gabarito do eval `eco-06`.** "Variação mais recente da produção industrial" esperava o
  `ibge_indicadores`, que desde a 5.7.0 devolve só o número-índice (2022 = 100) da tabela 8888; a variação
  é outra variável e a descrição manda pedi-la ao `ibge_sidra`, que foi o que o modelo escolheu.

## [6.1.0] - 2026-12-04

Tempo 2 do contrato de proveniência 2.0: **liga o contrato 2.0** — a medição de obtenção (idas à
origem, tentativas, anomalias superadas) sai da resposta e fica só na telemetria.

### Changed

- **O servidor emite o contrato de proveniência 2.0** (`contractVersion: "2.0"` em `src/provenance.ts`).
  O bloco `retrieval` deixa de sair nos três canais: `structuredContent.provenance`, o espelho em
  `_meta` e o rodapé de texto (a linha "Obtenção instável" não aparece mais). O resto da proveniência
  não muda (`revision`, `derived`/`derivation_note`, `field_sources`). A medição continua sendo feita e
  segue gravada na telemetria do Worker (`blob11`/`double4`/`double5`), como desde a 6.0.0.
- Minor, e não major: o `outputSchema` publicado já declarava `retrieval` como opcional desde a 6.0.0,
  então um cliente que guardou o schema continua validando a resposta sem a chave. No schema, a
  descrição do bloco e a de `retrieval` deixam de apresentar o diagnóstico de origem como parte da
  resposta.
- O smoke pós-deploy (`scripts/smoke-mcp.mjs`) passa a exigir que o bloco NÃO traga `retrieval`.

## [6.0.1] - 2026-12-04

### Changed

- **`search`/`fetch` recebem o coletor de rede da chamada pela opção `withinCall` do
  `@sbissoli/mcp-search` 0.11.0**, que roda o handler e as duas chamadas do `record` dentro do mesmo
  escopo. Sai o `Proxy` local sobre `registerTool` (`servidorComColetor`) que a 6.0.0 usava para isso: o
  pacote passou a oferecer a costura, e o servidor não precisa mais interceptar o `McpServer`. A medição
  de obtenção gravada na telemetria é a mesma (o teste de `tests/call-shape.test.ts` prova, e falha se o
  `withinCall` sair). Superfície MCP inalterada.
- Dependências: `@sbissoli/mcp-search` ^0.11.0 e, no Worker, `@sbissoli/mcp-telemetry` ^0.2.1.

## [6.0.0] - 2026-12-04

Tempo 1 do contrato de proveniência 2.0: o servidor sobe para as bibliotecas do contrato 2.0 e **o fio
não muda** — continua emitindo o contrato 1.3, com o bloco `retrieval` em toda resposta, byte a byte como
antes.

### Changed

- **Major porque o schema do bloco de proveniência deixou de garantir `retrieval`.** Com
  `@sbissoli/mcp-provenance` 0.5.0 (preparação do contrato 2.0, em que a dificuldade de obtenção sai da
  resposta), o `outputSchema` publicado de todas as tools passa a declarar `retrieval` sem exigi-lo, e a
  descrição do bloco conciso deixa de falar em diagnóstico de origem. A trava de superfície
  (`quebrasDeContrato` do `@sbissoli/mcp-surface`) classifica um campo que deixa de ser garantido como
  quebra de contrato, por isso a versão é major. Nenhuma resposta mudou: o `retrieval` continua sendo
  emitido com a mesma medição.
- Dependências: `@sbissoli/mcp-provenance` ^0.5.0, `@sbissoli/mcp-upstream` ^0.5.3 e, no Worker,
  `@sbissoli/mcp-telemetry` ^0.2.0.

### Added

- **A telemetria do Worker passou a gravar a medição de obtenção** de cada chamada de tool nas posições
  fixas da frota: `blob11` = anomalias superadas (`"rate_limited:1"`), `double4` = idas à origem,
  `double5` = tentativas somadas (`double2`/`double3` gravam 0; este servidor não mede cache por
  chamada). A medição é lida dentro do escopo do coletor de rede da chamada: o `handle` do `registerAll`
  abre o coletor (o `withMetrics` de dentro o reusa) e a entrega ao hook de uso pela forma da chamada
  (`forma.obtencao`), um canal que não passa por `structuredContent`, `content` nem `_meta`. `search` e
  `fetch`, registrados pelo `@sbissoli/mcp-search`, recebem o mesmo escopo, porque o servidor passado ao
  pacote embrulha cada handler no coletor. Chamada servida do cache e linhas de protocolo gravam `""`, 0, 0.

## [5.13.0] - 2026-12-04

### Changed

- **A descrição do `ibge_sidra` deixa de contar história.** Dizia "since 2026-09-16 SIDRA tables are read
  through the Aggregates API, whose ceiling is lower than SIDRA's old 100,000-value cap"; agora diz só o que
  vale hoje (as tabelas são lidas pela API de Agregados, que limita o tamanho de cada consulta) e mantém o
  exemplo medido (todos os municípios × 12 períodos anuais falha, × 8 funciona). Superfície publicada nova,
  por isso minor; nenhum comportamento mudou.

### Internal

- **A guarda de cobertura (camada 1) passa a ser a do `@sbissoli/mcp-tool-tests` 0.3.0** (`problemasDeCobertura`,
  `problemasDeGravacao`). `tests/tool-coverage.test.ts` era cópia da do senado e tinha perdido uma checagem: caso
  gravado em `.json` E `.json.gz`. Agora a tem, como todo servidor que usa a peça. Só testes.

## [5.12.0] - 2026-12-02

Primeira publicação desde a 5.11.0. Reúne a 5.11.1 e a 5.11.2, numeradas e postas no Worker mas nunca publicadas no npm, renumeradas para 5.12.0: as descrições de `periodo` (`ibge_datasaude`), `raio` e `vizinhos` (`ibge_vizinhos`) mudaram, e pela convenção do repositório superfície publicada nova é versão minor.

### Fixed

- **`ibge_vizinhos` listava os 10 primeiros municípios do ESTADO, não os da mesorregião.** A "mesma mesorregião"
  era decidida pelos 4 primeiros dígitos do código, que não codificam mesorregião (UF + sequência): os
  "vizinhos" de Rio Branco incluíam Cruzeiro do Sul e Mâncio Lima, no Vale do Juruá. Agora o critério é o
  `mesorregiao.id` do registro da fonte, a lista vem inteira (o corte em 10 era calado) e, com `incluir_dados`,
  a população de todos sai de UMA consulta ao SIDRA (era uma por vizinho). O `raio` nunca foi aplicado (a API
  de Localidades não publica centróides): a descrição diz isso e a resposta avisa quando ele é informado.
- **`ibge_pesquisas` não achava "PNAD"**: a fonte só lista o nome por extenso. A busca passa a ignorar acento
  e a casar a sigla das iniciais do nome (PNAD, PNADC, POF).
- **`ibge_datasaude`, `ibge_censo` e `ibge_indicadores` devolviam tabela vazia sem explicação** quando o
  período não existe: o SIDRA responde só o cabeçalho, e a guarda antiga (`data.length === 0`) não pegava. Agora
  dizem que a tabela não publica o período e quais ela tem, como o `ibge_sidra` já fazia (ex.: `esperanca_vida`
  só tem 2018). Achados pela sonda das 23 tools do plano de quatro camadas de teste (02/12/2026).
- **`ibge_datasaude` nunca devolveu valor para `esperanca_vida` nem `mortalidade_infantil`.** A tabela 7362 é
  a edição 2018 das Projeções da População: o período dela é a EDIÇÃO e o ano projetado (2000 a 2060) é a
  classificação 1933. Sem a classificação, a fonte responde ".." em toda célula — e as duas tools ainda
  traziam as duas variáveis juntas. Agora cada uma pede a sua variável (2503, 1940) e lê `periodo` como o ano
  projetado ("last" = o ano corrente; lista "2020,2030"; "all"), com aviso de que é projeção, não dado
  observado; ano fora do intervalo é erro que diz o intervalo. Medido ao vivo: Brasil 2026 = 77,98 anos;
  DF 2010 = 11,99‰ e 2030 = 8,11‰. Os outros sete indicadores de saúde foram conferidos e devolvem valor.
- **Coluna do SIDRA com rótulo repetido apagava a anterior no resultado estruturado** (`sidraRecords`): na
  7362, o "Ano" da classificação sobrescrevia o "Ano" do período. O rótulo repetido ganha contador: "Ano (2)".
- **`ibge_datasaude` em `formato: "json"` omitia o aviso de projeção** (e a nota de unidades removidas por
  `campos`): o ramo JSON retornava antes das notas. Achado pelo gravador da camada 3, que recusou gravar o caso.
- A remoção de tags HTML do texto das notícias (`decodeHtmlEntities`) repete até estabilizar: uma passada só deixava uma tag inteira para trás quando ela vinha partida por outra (`<scr<b>ipt>`). Achado pelo code scanning (`js/incomplete-multi-character-sanitization`).

### Changed

- **A leitura do envelope para a telemetria passa a vir do `@sbissoli/mcp-telemetry` 0.1.0**
  (mcp-br-commons): os sete servidores copiavam o mesmo `worker/src/envelope.ts`, e as cópias
  divergiam. Ganha o PRAZO da leitura medido no senado em 01/12/2026: o `subscriptions/listen` do
  protocolo 2026-07-28 deixa o stream aberto, e a leitura em `waitUntil` era cancelada pela
  Cloudflare, perdendo a linha de telemetria. `worker/src/envelope.ts` vira adaptador (a regra de
  classe daqui ligada ao pacote, mesmos nomes); os testes do envelope passam sem alteração. Só o
  Worker muda.

### Security

- Os workflows `ci`, `integration`, `mcpscore` e `publish` declaram `permissions: contents: read` no topo (code scanning, `actions/missing-workflow-permissions`).

### Internal

- **Quatro camadas de teste por ferramenta** (`@sbissoli/mcp-tool-tests` 0.2.0): uma tabela de casos com conteúdo
  conferido (`tests/support/tool-cases.ts`, 23 tools), reprodução das respostas gravadas da fonte no `npm test`
  com portão de tamanho, a mesma tabela ao vivo no cron semanal, guarda de cobertura derivada do `tools/list` e
  avaliação de respostas pelo `@sbissoli/mcp-evals/answers` 0.3.0 (`npm run eval:answers`, 23/23 em produção).
  `search`/`fetch` ganharam consulta de seleção (4a). A sonda que escolheu os argumentos achou os cinco defeitos
  consertados na 5.11.1 e na 5.11.2.

## [5.11.0] - 2026-10-27

Renumerada de 5.10.1 (nunca publicada) para 5.11.0: a superfície publicada mudou (descrições no `outputSchema`), e pela convenção do repositório isso é versão minor.

### Fixed

- **Todo campo do `outputSchema` passa a ter descrição.** O mcpscore 1.29 criou a regra
  `tools_output_properties_documented`, e a produção caiu para 206/207: 36 campos sem
  `description` — a paginação do `ibge_sidra` (`pagina`, `porPagina`, `totalPaginas`,
  `temMais`), a distribuição do bloco `estatisticas` compartilhado por `ibge_sidra`,
  `ibge_censo`, `ibge_indicadores` e `ibge_datasaude` (`soma`, `minimo`, `maximo`, `media`,
  `mediana`, `desvioPadrao`, `percentis`) e as estatísticas do `ibge_comparar` (`maior`,
  `menor`, `media`, `variacaoPct`). A distribuição é descrita uma vez só, em `src/stats.ts`.
  Só descrições: nenhum campo, tipo ou valor muda. stdio 173/176 → 174/176 com a regra
  passando; `surface.lock.json`, `server.json` e `lhm.plugin.json` regenerados.
- **A falha de conexão da Cloudflare com a origem (520–524) passa a ser repetida.** Medido em
  produção em 27/10/2026: 3 de 7 chamadas responderam **522**, em agregados e em localidades,
  com chamadas do mesmo segundo divididas entre 522 e 200, enquanto as mesmas URLs respondiam
  200 em menos de 0,6 s de fora: é por conexão, não por endpoint, e a próxima ida pode passar.
  A lista de status repetíveis parava no 504 (`[429, 500, 502, 503, 504]`; no SIDRA,
  `[408, 429, 502, 503, 504]`), então o 522 encerrava a chamada na primeira tentativa — o
  ibge era o único servidor do portfólio com lista própria; os irmãos usam o `defaultRetryOn`
  do `@sbissoli/mcp-upstream`, que repete todo 5xx. Agora as duas listas incluem
  `STATUS_CONEXAO_CLOUDFLARE` (`src/retry.ts`); o 500 da API de Agregados continua sem
  repetir. A causa da falha é externa (a rede do IBGE descarta parte das conexões vindas de
  datacenter — nos runners do GitHub, todas); a repetição só devolve ao usuário a chamada que
  uma segunda conexão consegue completar.

### Changed

- **Smoke pós-deploy: tool que falhou com a fonte de pé é chamada de novo antes de ser
  julgada** (`@sbissoli/mcp-live-source` ^0.4.0, dev; só o lock e esta nota mudam aqui).
  Decisão do dono em 22/10/2026 sobre uma medição no bcb: a sonda mínima respondia do cache
  enquanto pedidos pesados caíam por timeout, e checks saíam vermelhos "com a fonte no ar"
  numa rodada e verdes na seguinte. Agora `verificar` repete a chamada uma vez: passou na 2ª
  = soluço da origem (aviso `Fonte indisponível`, linha `[AVISO] … passou na 2ª chamada`);
  falhou de novo = vermelho. Fonte fora na sonda, erro esperado e asserção que lança não
  repetem.
- **Smoke pós-deploy: fonte fora ≠ deploy quebrado.** `scripts/smoke-mcp.mjs`
  passa a correr sobre `criarSmoke` do `@sbissoli/mcp-live-source` (0.3.0,
  dev). Medido em 22/10/2026 (run 39853335263): o IBGE recusou conexões de
  parte das nuvens, o Worker estava no ar na versão certa, a tool degradou como
  devia (`isError` com explicação) e o smoke saía 1 com "ibge_estados retornou
  erro", sem o texto — o painel abriu "Deploy FALHOU" para um deploy que não
  falhou. Agora, tool com `isError` inesperado = SONDA direta na fonte (um GET
  mínimo em cada API que o roteiro usa: Localidades `estados/33` e Agregados
  `6579/…/9324`, 8 s, sem retry), veredito pelo `kind` do erro: fonte fora
  (timeout, rede, 429, 5xx, corpo que não é o esperado) = **aviso**
  (`::warning title=Fonte indisponível::<verificação>`, saída 0); fonte
  servindo = **falha**, com o texto da tool no log (antes saía só o rótulo).
  Cada verificação diz qual sonda a explica (`ibge_estados` → localidades;
  `ibge_sidra`/`ibge_censo` → agregados; `search`/`fetch` → as duas). Asserção
  que lança (proveniência, contagem de tools, contrato de sessão) continua
  vermelha sem sondar; o erro pedagógico (`agruparPor` inválido) é
  `esperaErro`. Novo `--sonda`: só pergunta ao IBGE se está servindo (sai 0/2;
  `SMOKE_SONDA_LOCALIDADES`/`SMOKE_SONDA_AGREGADOS` apontam a sonda para outro
  lugar). O resumo do job (`$GITHUB_STEP_SUMMARY`) ganha a tabela do pacote.
  Provado contra a produção (10/10, saída 0) e em STDIO (8/8).
- **Contrato semanal ao vivo: fonte fora ≠ deriva.** Os quatro arquivos de
  `integration.yml` (`catalog`, `malhas`, `malhas-tema`, `sidra-vazio`) passam
  a rodar cada caso em `aoVivo` do `@sbissoli/mcp-live-source/vitest` (0.2.0,
  dev): a ida vai pelo `@sbissoli/mcp-upstream` (o erro carrega o `kind`) e,
  depois de 3 idas, fonte fora (timeout, rede, 429, 5xx) = caso **pulado** e
  anotado `::warning title=Fonte indisponível::<endpoint>` — job verde, o
  painel do portfólio conta as noites por endpoint —; só o que a fonte
  RESPONDEU reprova (asserção = `Deriva de formato`, vermelho). Antes, um blip
  de uma conexão ou um 502 ficava vermelho igual a deriva (item
  `mcp:fonte-indisponivel-nao-e-deriva`). O disjuntor de 12/09/2026 (3 casos
  seguidos sem resposta e nenhuma leitura) é agora o do pacote: os casos
  seguintes pulam sem ir à rede, anotados `Fonte inalcançável`. Resposta 4xx
  continua chegando como `Response` (vários casos assertam um 400).
  Para isso, no servidor: os erros de `retry.ts` (`TimeoutError`,
  `UpstreamError`, `ErroDaOrigem`) carregam o erro do pacote em `cause`, e o
  resultado de erro de toda ferramenta leva a exceção numa chave-símbolo ao
  lado da classe (`CAUSA_DO_ERRO` / `causaAnexada`, `errors.ts`; fora do JSON,
  o cliente não a vê) — o teste relança a exceção real em vez de ler só
  `isError`. Mensagens, classes e respostas inalteradas; `@sbissoli/mcp-upstream`
  ^0.5.1 (a 0.5.x só acrescenta `entregaDaOrigem`). Rodada local de 22/10/2026:
  catálogo 65/65, malhas 21/21, sidra-vazio 3/3, malhas-tema 15 de 17 — os dois
  casos do WFS de biomas pularam como `Fonte indisponível` (antes, vermelho).

## [5.10.0] - 2026-10-15

`ibge_paises` volta a dar os indicadores do país. Desde a primeira versão, o modo `detalhes`
publicava `valor: "[object Object]"` e `ano: "9"` em todos eles, e o catálogo do modo
`indicadores` atribuía significados errados aos IDs (achado de 15/10/2026, medido ao vivo
no Brasil com a 5.9.0).

### Fixed

- **`ibge_paises tipo='detalhes'`: valor e ano dos indicadores.** A API de Países devolve a
  série como LISTA de objetos de uma chave (`[{"-": null}, {"1990": "3117.74"},
{"1990-1995": null}, …, {"2023": "10294.87"}]`) e o código a lia como objeto: o "último
  ano" era o índice "9" e o valor, o objeto inteiro. Agora vale o último ponto publicado, na
  ordem da fonte, ignorando nulos e a abertura `"-"`; um período em faixa ("2021-2023") vale
  como período, e o valor fica como texto da fonte (há `"<2.5"`). Indicador sem valor algum
  para o país não some mais calado: vai para `pais.indicadoresSemValor` (campo novo) e o
  texto diz "sem valor publicado para o país" (caso real, medido em 15/10/2026: a fonte
  devolve `series: []` em todos os indicadores da Argentina).
- **IDs trocados.** Os indicadores principais eram pedidos pelos IDs 77827, 77821, 77823 e
  77830, rotulados no catálogo como população, PIB, PIB per capita e IDH; na fonte são PIB
  total, investimento em P&D, PIB per capita e esperança de vida. O `detalhes` passa a pedir
  população (77849), PIB (77827), PIB per capita (77823), IDH (77831) e esperança de vida
  (77830).
- **Catálogo do modo `indicadores` derivado da fonte** (`/paises/indicadores/`, 34
  indicadores, com unidade e escala) em vez da lista escrita à mão, que tinha rótulos errados
  e dois IDs inexistentes (77828 não existe; 77832 é acesso à água potável, não mortalidade
  infantil). Os apelidos `area` e `mortalidade_infantil` saem: a área vem do registro do país
  e a fonte não publica mortalidade infantil (77850 é a taxa BRUTA de mortalidade).
- **Parâmetro `indicadores` passa a funcionar.** Era aceito e nunca lido. Agora escolhe os
  indicadores do `detalhes`, por ID ou apelido (`populacao`, `densidade`, `pib`,
  `pib_per_capita`, `idh`, `expectativa_vida`), separados por `|`; apelido desconhecido é
  erro de contrato antes de consultar a fonte, e falha da fonte ao buscar indicadores PEDIDOS
  vira erro em vez de ser engolida.
- **Área do país:** a fonte escreve vírgula decimal ("8509360,850") e o `parseFloat`
  truncava a fração; agora 8509360.85.

### Added

- `id`, `unidade` e `multiplicador` em cada item de `pais.indicadores`, e `unidade` e
  `multiplicador` em cada item do modo `indicadores` (como na 5.9.0 para o SIDRA: o servidor
  não converte). `unidade` é `null` onde a fonte não informa (o IDH); a escala é diferente de
  1 em dois indicadores (gás natural, × 10⁹ m³; petróleo, × 1.000 barris/dia).

- `pais.indicadoresSemValor` (`{id, indicador}`): indicadores pedidos cuja série a fonte
  publica inteira em branco para o país.

### Changed

- Modo `indicadores`: `alias` é o que se passa no parâmetro `indicadores` — o apelido, ou o
  próprio ID quando o indicador não tem apelido (28 dos 34). A tabela em texto mostra "-"
  nesses casos.
- Testes com as respostas REAIS da API (`tests/fixtures/paises-*.json`, gravadas por curl) no
  lugar do mock escrito a partir do tipo, que tinha a mesma forma errada do código; cada
  apelido é conferido contra o catálogo publicado.

## [5.9.0] - 2026-10-15

A unidade de medida passa a ter campo próprio. Até a 5.8.2 ela só chegava como a coluna
"Unidade de Medida" de cada registro do SIDRA, e o filtro `campos` podia tirá-la: o número
saía sem unidade nem escala, e o servidor não pode normalizá-las (achado da varredura de
29/09/2026, a partir da pergunta de um leitor sobre `unit` + `scale`).

### Added

- **`unidades` no `structuredContent` de `ibge_sidra`, `ibge_censo`, `ibge_indicadores`,
  `ibge_datasaude` e `ibge_comparar`** (obrigatório no `outputSchema`): um item por par
  (variável, unidade) — `variavel`, `nomeVariavel`, `unidade` e `multiplicador` —, lido da
  resposta INTEIRA antes de `campos`, da paginação e do modo estatística. `unidade` é o texto
  como a fonte publica, com a escala dentro ("Mil pessoas", "Milhões de Reais"); `null`
  quando vem em branco; lista vazia quando a resposta não tem unidade nem variável. Uma
  variável cuja unidade muda no período (moedas antigas) dá um item por unidade.
- `multiplicador` é sempre `null` no SIDRA, e o esquema diz por quê: medido em 15/10/2026 nos
  metadados das 63 tabelas que as tools usam (279 variáveis), a API de Agregados v3 não
  publica multiplicador à parte — a escala está no texto da unidade ("Mil pessoas" em 13
  variáveis, "Mil Reais" em 7, "Milhões de Reais" em 3). O servidor não converte esse texto
  em número.
- Quando `campos` tira a coluna da tabela, o texto ganha a linha "_Unidade de medida: …_"; o
  `ibge_comparar`, cuja tabela nunca teve coluna de unidade, passa a trazê-la sempre.

### Fixed

- **`ibge_cidades`, listagem de indicadores de uma pesquisa:** a coluna Unidade mostra o
  multiplicador da fonte quando ele não é 1 ("R$ (× 1.000)"). A API de Pesquisas é a única do
  IBGE usada aqui que publica multiplicador; medido em 15/10/2026, a pesquisa 38 (PIB dos
  Municípios) tem 19 indicadores em R$ × 1.000, e a coluna dizia só "R$". Os valores do
  panorama não mudam: dos 14 indicadores dele, os 5 que a fonte descreve com unidade têm
  multiplicador 1 (os outros 9 vêm sem unidade, ou nem aparecem, na árvore da pesquisa que o
  catálogo aponta — e o servidor não inventa unidade para eles).

### Surface

- `tools/list`: `outputSchema` das cinco tools acima ganha `unidades`; descrições e entradas
  iguais. Trava de superfície, `lhm.plugin.json`, `server.json` e baseline
  `baselines/surface-stdio-5.9.0.json` regenerados.

## [5.8.2] - 2026-10-15

Tempo 2 do contrato de proveniência 1.3: o que a 5.8.0 passou a ACEITAR no esquema passa a
SAIR nas respostas, sete dias depois, como manda o rollout em dois tempos. Nenhuma tool,
resource ou prompt muda no `tools/list` (trava de superfície idêntica); muda o bloco de
proveniência e, onde o servidor calcula, o rodapé.

### Changed

- **O servidor emite o contrato 1.3** (`contractVersion: "1.3"`). O bloco `concise` leva
  `revision` em toda resposta (`current` em todas as fontes do IBGE; as do SIDRA e da API de
  Agregados com a nota de que o IBGE revisa números já divulgados e a API não guarda a versão
  anterior) e `derived` + `derivation_note` quando o servidor calculou: os modos de
  estatística (`estatisticas`/`agruparPor`/`topN`) de `ibge_sidra`, `ibge_censo`,
  `ibge_indicadores` e `ibge_datasaude`, e o `ibge_comparar`. Nessas respostas o rodapé ganha
  a linha "Valores calculados pelo servidor a partir dos dados da fonte: …". Sem cálculo, as
  chaves ficam ausentes, não vazias. Nenhuma fonte do IBGE tem aviso próprio, então `notices`
  não aparece. O `field_sources` (1.2) segue saindo nas respostas que juntam leituras.
- O que cada número mede (variação no mês, acumulado no ano, acumulado em 12 meses, índice ou
  nível) já vem na coluna `Variável` de cada registro do SIDRA, dita pelas instruções do
  servidor; o contrato 1.3 não precisou de campo novo para isso.

## [5.8.1] - 2026-10-08

O `retrieved_at` de uma resposta que junta leituras de idades diferentes passa a ser o da
leitura MAIS ANTIGA (contrato de proveniência, §3). Até a 5.8.0 cada tool datava o bloco por
UMA chave de cache — a da leitura "principal" —, e uma resposta com uma parte em cache desde
ontem e outra buscada agora saía dizendo "extraído agora". Medido em 08/10/2026 com relógio e
fetch simulados: 2 h no `ibge_comparar` e no panorama do `ibge_cidades`, 20 h no
`ibge_sidra_metadados`, 25 h no `search`. A nota da 5.8.0 ("nenhuma tool do IBGE junta
sub-fontes") estava errada: sete juntam. Nenhuma tool, resource ou prompt muda no
`tools/list` (byte-idêntico a `baselines/surface-stdio-5.8.0.json`); muda o bloco de
proveniência dessas respostas.

### Fixed

- **`provenienciaIbge` aceita as partes da resposta** (`partes`): cada uma com os campos do
  payload que produziu e a sua URL. O instante e o `served_from_cache` de cada parte vêm do
  que ESTA chamada leu (o coletor de rede do `@sbissoli/mcp-upstream`, que agora também
  registra os acertos de cache do `cachedFetch` com o instante da extração original — sem
  contar como ida à origem no `retrieval`). O topo é o mais antigo entre as partes;
  `served_from_cache` é `true` só se todas vieram do cache; `field_sources` sai no fio com
  uma entrada por parte. Parte que a chamada não leu não está na resposta e não entra.
- Passam as partes: `ibge_comparar` (valores do SIDRA + nome de cada localidade),
  `ibge_cidades` panorama (nome + cada indicador que entrou no painel), `ibge_sidra_metadados`
  (metadados + lista de períodos), `ibge_sidra` no ramo vazio (dados + a lista de períodos
  que explica o vazio), `ibge_paises` detalhes (cadastro do país + indicadores),
  `ibge_vizinhos` (lista da UF + nome do município + população de cada vizinho, com
  `incluir_dados`) e o `fetch` de município (hierarquia + população).
- **Panorama do `ibge_cidades` sem população:** a proveniência apontava para o indicador de
  população mesmo quando ele falhou e não estava na resposta, e o datava por um registro de
  cache de uma chamada antiga. Agora aponta para o primeiro indicador que entrou no painel.
- **`search`:** o índice vive 24 h a partir de quando é montado, mais do que o cache das
  leituras que o montam; reler o registro de cache de `/agregados` na hora da busca datava o
  índice por quem buscou essa chave por último (o `ibge_sidra_tabelas` a compartilha). O
  índice agora guarda o instante das extrações que o montaram.

## [5.8.0] - 2026-10-08

Contrato de proveniência 1.2 no fio e 1.3 declarado no esquema (`@sbissoli/mcp-provenance`
0.4.0). **Nenhuma resposta de tool muda um byte**: nenhuma tool do IBGE junta sub-fontes,
então a 1.2 emite exatamente o que a 1.1 emitia; o que muda é o esquema publicado.

### Changed

- **O servidor emite o contrato 1.2** (`contractVersion: "1.2"`). Uma resposta que juntasse
  sub-fontes passaria a levar `field_sources`, com o `retrieved_at` do bloco igual ao mais
  antigo delas; hoje nenhuma junta.
- **`tools/list`: o bloco `provenance` declara as quatro chaves da v1.3** — `notices`,
  `derived`, `derivation_note`, `revision` —, todas opcionais (nenhuma em `required`), com
  descrição em pt-BR de linguagem simples. O enxerto de descrições passou a entrar nas
  chaves opcionais: o texto do pacote chega também aos filhos de `field_sources` e de
  `revision`, e os arrays mantêm o `minItems`. O resto da superfície é byte-idêntico
  (`baselines/surface-stdio-5.8.0.json`).
- **Os builders informam `revision`** (decisão do dono): `current` para todas as fontes do
  IBGE; as duas fontes do SIDRA (SIDRA e Agregados) levam como `note` a frase que as
  instructions do servidor já publicam sobre o IBGE revisar números divulgados; as demais,
  `null`. Só chega ao fio quando o servidor emitir a 1.3.
- As descrições deixam de citar número de versão do contrato ("contrato v1.1"/"v1.2"
  envelhecia a cada minor): o bloco é "Bloco de proveniência do portfólio".
- `@sbissoli/mcp-provenance` ^0.4.0, `@sbissoli/mcp-upstream` ^0.4.2.

## [5.7.0] - 2026-10-08

O que cada número é, e em que versão. Começou por duas lacunas apontadas por um leitor
(Daniel Oliveira, dev.to, 08/10/2026, sobre os dados XBRL da SEC): período e acumulação
precisam vir com o número, e o servidor tem de dizer se ele é a versão revista. Medir
isso aqui, contra a API de Agregados, achou defeitos de dado no catálogo de indicadores.

### Fixed

- **`ibge_indicadores`: cada indicador agora devolve a variável que o nome promete.**
  Nove entradas não fixavam variável e pediam `allxp`. O "IPCA - Variação Mensal" vinha
  com acumulado no ano, em 12 meses e o peso (100); `industria` e `pib_variacao`, com o
  índice ao lado das próprias variações acumuladas; `ocupacao`, com 36 variáveis; e o modo
  estatístico tirava a média de tudo junto. Variável fixada em todas: `ipca` 63, `inpc`
  44, `pib_variacao` 6561, `industria` 12606, `comercio` 7169, `servicos` 7167, `ocupacao`
  4090, `rendimento` 5935, `agricultura` 215, `populacao` 9324, `pecuaria` 105.
- **Cinco indicadores não devolviam número nenhum — só ".."**: `pib_variacao`,
  `industria`, `comercio`, `servicos` e `pecuaria`. Sem categoria na classificação da
  tabela ("Setores e subsetores", "Seções industriais", "Tipos de índice", "Tipo de
  rebanho"), a API responde a categoria 0, que não existe. Agora pedem o PIB a preços de
  mercado (90707), a indústria geral, o índice de volume (nos serviços, o total das
  atividades) e os tipos de rebanho. Medido com o teste novo contra o catálogo anterior:
  os cinco falham; com este, os 17 indicadores devolvem valor.
- **`pib_per_capita` lia a tabela 5938, que é o PIB dos municípios a preços correntes —
  não per capita.** Passa a ler a 6784 (Contas Nacionais Anuais, variável 9812, só
  Brasil). `pib` passa à 1846 (PIB trimestral a preços correntes, variável 585, só
  Brasil), que é o que o catálogo já dizia ("Trimestral"); antes lia a 6784 anual, com as 8
  variáveis dela. O mesmo rótulo errado da 5938 estava em `TABELAS_COMUNS`,
  `SIDRA_TABLES.PIB_PER_CAPITA` e na descrição do `ibge_sidra`, que ainda chamava a 6706
  (pirâmide etária da PNAD) de "GDP at current prices" — os três corrigidos.
- `pecuaria` pede uma linha por tipo de rebanho, sem os subconjuntos (matrizes de suínos,
  galinhas) que somariam duas vezes.
- **`data_vintage` em ordem cronológica.** O intervalo ordenava os rótulos como texto: um
  pedido de janeiro a dezembro de 2024 saía "abril 2024–setembro 2024", e "1º trimestre
  2024" vinha antes de "2º trimestre 2023". Agora ordena pelo código de período que o SIDRA
  manda ao lado do rótulo (mês, trimestre e trimestre móvel cobertos por teste).

### Changed

- `ibge_sidra`, `ibge_indicadores` e as `instructions` dizem o que cada número é: a coluna
  `Variável` é a única que diz se o valor é variação no mês, acumulado ou nível; trimestre
  móvel da PNAD não é trimestre do calendário; e todo valor é a versão vigente no
  `retrieved_at` — o IBGE revisa números já divulgados e a API não guarda a anterior. As
  descrições dos indicadores dizem a unidade e o nível territorial de cada um.
- README/LEIA-ME: tabela "Common tables" corrigida (também chamava a 4714 de "taxa de
  desemprego") e nota sobre período, acumulação e revisão na seção de proveniência.

### Tests

- O contrato do catálogo ao vivo (`INTEGRATION_TESTS=1`) passa a conferir a VARIÁVEL de
  cada indicador contra o que o nome dele promete — o contrato por tabela não via o erro
  da 5938, porque a expectativa descrevia a tabela e não o rótulo. `variavel` virou campo
  obrigatório do tipo do catálogo. E uma prova ATIVA: cada indicador é chamado pela tool
  e tem de devolver ao menos um valor numérico — os metadados estavam certos nos cinco que
  respondiam "..". Três testes novos do intervalo de período, que falham no código anterior.

## [5.6.2] - 2026-10-07

A impressão digital da superfície passa a ir **na entrada do MCP Registry**, para o
cliente conferir. **Nenhuma tool, resource, prompt ou resposta muda** — o sha da
superfície declarada é o mesmo travado em 5.6.0 (`25b044c8671d`).

### Added

- `server.json` publica, sob `_meta["io.modelcontextprotocol.registry/publisher-provided"]`,
  o sha256 da superfície declarada e quem responde sem credencial no endpoint
  publicado (forma `mcp-surface/1`, SPEC.md do `@sbissoli/mcp-surface` 0.5.0). Um host
  pode recalcular na primeira conexão e recusar, ou pedir nova aprovação, se divergir.
  Ideia de dois leitores do artigo do replay (Mike Dabydeen e Valentina Koniukhova, dev.to).
- `npm run surface:lock` grava o bloco (`mcp-surface registro`, com a mesma chamada
  `ibge_indicadores {"indicador":"listar"}` do deploy); o teste da trava reprova
  `server.json` que publique outra coisa que a trava.
- `publish.yml`: depois do `mcp-publisher publish`, `mcp-surface conferir-registro` lê
  a entrada desta versão no registro e a compara com o endpoint no ar, como um cliente
  faria, sem ler a trava.
- README / LEIA-ME: como conferir por conta própria (`verify.mjs`, sem dependência).

## [5.6.1] - 2026-10-06

Só dependências: SDK do MCP 2.1.0 → 2.3.0 na raiz e `agents` 0.24.0 →
0.26.0 no Worker. Nenhuma resposta e nenhum esquema mudam (a trava de
superfície passou sem regravar).

### Security

- **GHSA-6qxp-vccf-f47h (high) em `@modelcontextprotocol/client`
  2.0.0–2.1.0** ("OAuth client could send credentials to an authorization
  server chosen by the MCP server"): o `client` sobe a 2.3.0. Aqui ele é
  devDependency, importado só pelos testes (nenhum `src/` de runtime), e os
  testes não usam OAuth — o pacote publicado nunca o carregou. Era o alerta
  que deixava vermelho o gate `npm audit --audit-level=high` do CI.
- `source-map-js` 1.2.1 → 1.2.2 no Worker (GHSA-68fv-2mgg-jv7q), só de
  desenvolvimento.

### Changed

- **`@modelcontextprotocol/server` 2.1.0 → 2.3.0** e, no Worker,
  **`agents` 0.24.0 → 0.26.0**, `wrangler` 4.147.0. O `agents` ainda declara
  o SDK 2.0.0 como peer exato; com `legacy-peer-deps` o Worker resolve a
  MESMA cópia 2.3.0 da raiz — conferido em runtime, com os dois PRs juntos,
  antes do merge. Junto: `@sbissoli/mcp-evals` 0.2.1, eslint 10.12,
  vitest 5.0.3 (desenvolvimento).

Proveniência 0.3.0 (contrato v1.2) no tempo 1: o `outputSchema` declara a
chave opcional `field_sources`; nenhuma resposta muda; ligar a 1.2 é o
tempo 2. Inclui também o que estava em [Unreleased] desde a 5.5.1 (server
card e contrato de saída com forma de cliente, abaixo).

### Changed

- **`@sbissoli/mcp-provenance` 0.2.0 → 0.3.0 e `@sbissoli/mcp-upstream`
  0.3.0 → 0.4.0.** A 0.3.0 continua EMITINDO a versão 1.1 do contrato por
  padrão, byte a byte o que a 0.2.0 emitia: o servidor não passa
  `contractVersion`, então `contract_version` segue `"1.1"` e nenhum bloco
  de proveniência, `_meta` ou rodapé muda. `retrieved_at` e
  `served_from_cache` continuam vindo da camada de cache (`lastFetchMeta`).
- **Superfície: o bloco `provenance` de todo `outputSchema` declara
  `field_sources`** (8ª chave, opcional, não exigida), porque o
  `ConciseBlockSchema` do pacote passou a aceitar a 1.2 — o esquema do bloco
  continua sendo o do pacote, com descrições enxertadas, nunca transcrito.
  A chave ganhou descrição em pt-BR em `DESCRICOES_IBGE` (o mapa é tipado
  contra a forma do pacote e recusou compilar sem ela, como foi desenhado
  para fazer). É a única diferença do `surface.lock.json` (23 blocos
  idênticos, um por `outputSchema` com proveniência) e do `lhm.plugin.json`.
  Nenhuma resposta emite a chave ainda.

### Worker

- **Server card gerado pelo `@sbissoli/mcp-surface/card`** (0.3.0). O
  `/.well-known/mcp/server-card.json` deixa de vir do `worker/src/card.ts`
  copiado entre servidores: é montado pela mesma fábrica do `/mcp`
  (`buildServer()`) e passa a ter a forma documentada pela Smithery —
  `serverInfo: { name, version }` do `initialize` real (antes `name`/`version`
  soltos na raiz) e `authentication`, derivado da medição `semToken` do
  `surface.lock.json` (`required: false`: produção serve `tools/list` sem
  token). `worker/tests/server-card.test.ts` prova que o card, normalizado, tem
  o mesmo sha256 da superfície `declarada` da trava.

### Testes

- **O contrato de saída tem forma de cliente** (ideia de leitor,
  https://dev.to/arhancanli/comment/3g4i4). `tests/output-contract.test.ts` não
  valida mais com um validador escolhido por nós (`CfWorkerJsonSchemaValidator`)
  sobre um JSON serializado à mão. Agora o servidor de verdade (`createServer`)
  é interrogado pelo `Client` do SDK, que faz `tools/list` e `tools/call` e
  reprova o resultado contra o schema **listado**, como a sessão do usuário
  reprovaria; cada mensagem do servidor atravessa JSON antes de chegar ao
  cliente, como na rede. Quem faz o circuito é o `@sbissoli/mcp-surface/cliente`
  0.2.0, comum aos sete servidores.
- Entram controles negativos em `ibge_estados` (resultado quebrado no fio tem
  de reprovar, inclusive campo a mais, porque o nível de cima do schema listado
  é fechado; e a armadilha do `tools/list` fica fixada) no lugar do teste que
  validava um schema desonesto com o nosso validador. A asserção de cobertura
  (toda tool publicada com ao menos um caso) continua. Para provar que o portão
  pode falhar, anunciar `ranking.sexo` de `ibge_nomes` como `string` com uma
  checagem permissiva no servidor (`.catch("")`) faz o próprio `Client` recusar
  o ranking: "Structured content does not match the tool's output schema:
  data/ranking/sexo must be string".

Sem mudança de superfície nem de versão: só testes e dependência de
desenvolvimento.

## [5.5.1] - 2026-10-02

Só documentação e empacotamento: nenhuma tool, recurso, prompt ou esquema
mudou; a superfície é a da 5.5.0.

### Fixed

- **A página do pacote no npm mostrava o README em português.** O npm empacota
  SEMPRE todo `README*` da raiz, ignorando o campo `files` (aqui só `dist`) —
  até a negação `!README.pt-BR.md` é ignorada —, e entre os dois o registro
  escolheu o par traduzido. O README em português passa a se chamar
  `LEIA-ME.md` (continua na raiz, então os links relativos dele seguem
  valendo); o link "Leia em Português" do `README.md` e a referência em
  `examples/README.pt-BR.md` apontam para o nome novo. O teste novo
  `tests/pacote-npm-readme.test.ts` roda `npm pack --dry-run` e exige que o
  tarball leve exatamente um README, o `README.md`.

## [5.5.0] - 2026-10-02

Cobre tudo desde a 5.4.0, a última versão publicada (nenhuma versão foi
numerada sem chegar ao npm no meio). A única mudança de superfície é a de
`search`/`fetch`, que passam a recusar parâmetro desconhecido; o resto é
telemetria do canal hospedado e uma trava de CI que agora afirma, por teste
(`surface.lock.json`), o que mudou.

### Changed

- **`search` e `fetch` recusam parâmetro que não existe, nomeando a chave.**
  Eram as duas únicas tools fora da regra de 11/09/2026 (toda tool publica
  `additionalProperties: false`): o contrato Deep Research é da OpenAI e quem
  as registra é `@sbissoli/mcp-search`, cujo esquema descartava a chave
  desconhecida em silêncio — `search({ query, periodo })` respondia como se
  `periodo` não tivesse sido pedido. O pacote 0.9.0 passou os dois esquemas
  a `z.strictObject`; com a dependência em `^0.9.0` a recusa chega aqui sem
  código próprio. A guarda de `tests/server.test.ts` deixa de isentá-las e
  ganha um caso que chama `search` com `periodo` e exige erro que nomeie a
  chave. Ninguém que mande só `query`/`id` percebe diferença.

### Added

- **Impressão digital da superfície: mudou sem subir a versão = build vermelho
  e deploy recusado** (`@sbissoli/mcp-surface`). `surface.lock.json` trava o
  sha256 de `initialize` (instructions, capabilities, identidade sem a versão)
  - tools/resources/templates/prompts do `createServer` e, numa segunda seção,
    QUAIS MÉTODOS RESPONDEM SEM TOKEN em `/mcp` e na rota privada, com e sem
    `API_KEY`. `worker/tests/surface-lock.test.ts` prova ainda que o servidor
    que o Worker monta À PARTE serve a mesma superfície do stdio. O
    `deploy-worker.yml` passou a rodar as suítes da raiz e do worker ANTES do
    wrangler (até aqui só checava tipos) e termina conferindo o endpoint no ar
    contra a trava (`mcp-surface verificar`). Replay das versões publicadas em
    `docs/replay-superficie-2026-10-02.md`. Proposta de um leitor (dev.to, 3g5m4 e
    3g607); molde no bcb-br-mcp.

### Fixed

- **Falha da origem gravada com a classe errada na telemetria.** Medido em
  30/09/2026 rodando o classificador sobre o texto que `parseHttpError` monta:
  rede ("fetch failed"), abort, 403 e corpo HTML em 200 caíam em `outro`, e o
  429 caía em `contrato` ("Too Many Requests" casa "too many") — classe que o
  painel exclui da taxa de erro. O tipo da falha existia em `retry.ts` e morria
  no `catch` de cada tool. Agora os erros nascem com a classe
  (`TimeoutError`, `UpstreamError`, `RecursoAusenteError` e o novo
  `ErroDaOrigem`, que embrulha rede, abort e corpo não-JSON), `erroDaFonte`/
  `comClasse` a levam ao resultado, `toMcpResult` a copia como propriedade
  não enumerável e o hook a lê antes da frase. O que já estava certo não muda:
  400 → `contrato` (o SIDRA recusa parâmetro com 400 e diz qual), 404 e `[]`
  com 200 → `nao_encontrado`, 5xx e timeout → `fonte`. Mesmo conserto do
  bcb-br-mcp (#45), ilo-mcp-server (#24) e uis-mcp-server (#22). Gate em
  `tests/classe-do-erro.test.ts`.
- **Bug nosso gravado como `defeito`, e `search`/`fetch` classificadas pelo
  tipo** (`@sbissoli/mcp-search` 0.8.0). `TypeError`/`RangeError`/
  `ReferenceError`/`SyntaxError` lançados pelo nosso código saíam `outro`
  (ou `contrato`, quando o eco dos parâmetros dizia "inválido"); e
  `search`/`fetch` relançavam a falha da tool interna como `Error` de
  texto, perdendo a classe (429 → `contrato`). Id desconhecido em `fetch`
  passa a `nao_encontrado` pelo tipo.
- **Classe declarada em TODO resultado de erro (onda 2).** Dos 118
  `isError: true` em `src/tools`, só ~24 levavam a classe; o resto deixava a
  telemetria ler a frase, que ecoa argumento do chamador. Helpers com a classe
  obrigatória em `src/errors.ts`; texto ao cliente inalterado. A guarda
  `tests/sem-iserror-literal.test.ts` reprova `isError: true` literal fora
  de `errors.ts`/`structured.ts`. De carona: `ibge_geocodigo` só responde
  "não encontrado" para ausência respondida pela fonte, e `ibge_vizinhos`
  deixa de engolir falha da origem.
- **Smoke pós-deploy** lê as chaves do bloco `concise` do pacote do contrato
  em vez de um literal (reprovava a 5.4.0 por `retrieval`, que o contrato
  v1.1 acrescentou).

### Security

- `brace-expansion` 5.0.9 → 5.0.12 (GHSA-q2hr-2g5m-vwhr, GHSA-qhr7-859c-m2p7,
  GHSA-6j4f-fj2g-mc7p). Transitiva só de desenvolvimento (eslint); não chega
  ao pacote publicado.

## [5.4.0] - 2026-09-27

### Added

- **Diagnóstico de origem na proveniência (contrato v1.1): o bloco ganha
  `retrieval`.** Até aqui a proveniência dizia de onde e quando cada número
  veio (`retrieved_at` real, `served_from_cache`) e calava sobre _com que
  dificuldade_: um sucesso obtido depois de duas respostas anômalas da fonte
  era indistinguível de um sucesso na primeira tentativa. Agora toda resposta
  traz `retrieval: { requests, attempts, anomalies[], unstable }` —
  quantas idas à API do IBGE a chamada fez, quantas tentativas somou e que
  anomalias contornou (`timeout`, `network`, `rate_limited`, `http_5xx`,
  `http_4xx`, `malformed_body`), medido pelo coletor da chamada, nunca
  inventado. `null` quando nada foi medido (resposta servida só do cache).
  Sai em `structuredContent.provenance` e no espelho `_meta`, nas 23 tools
  (`tests/provenance-wiring.test.ts` passa a exigir o bloco medido em todas).
  Ideia de um leitor do artigo "Building an MCP server for financial data"
  (dev.to, 26/09/2026); a medição de se o agente USA o campo fica para o
  item de sessão longa do roadmap.

### Changed

- **A ida à origem é do `@sbissoli/mcp-upstream` (0.3.0), o fetch comum do
  portfólio.** `src/retry.ts` deixa de ter o próprio laço de retry: o pacote
  classifica (status, timeout, rede, corpo), e o servidor decide — os números
  (5 tentativas de 2 → 16 s, 30 s por tentativa, presets `QUICK`/`NONE`), a
  lista de status que repete (o 500 determinístico da API de Agregados
  continua fora, via `RETRY_SIDRA`), a regra "o fetch lançou só repete se for
  rede" e os erros tipados (`TimeoutError`, `UpstreamError` com o que a fonte
  disse, `RecursoAusenteError`) são os mesmos. O que mudou de comportamento:
  429 passa a honrar `Retry-After`; uma ida não ultrapassa o orçamento total
  (180 s) mesmo que a origem responda devagar a cada tentativa; e a política de
  repetição vira por ida (`retries`/`backoff`/`retryOn` por requisição — foi o
  que a adoção pediu ao pacote, 0.2.0 → 0.3.0). O coletor abre em
  `withMetrics`, que envolve toda tool; chamada aninhada (`search`/`fetch`)
  reusa o coletor aberto. 200 com corpo que não é JSON continua NÃO repetindo:
  nunca foi medido nas APIs do IBGE, e o pacote repetiria por padrão.
- `@sbissoli/mcp-provenance` sobe para 0.2.0 (contrato v1.1). O `outputSchema`
  do bloco deixa de ser transcrito à mão: a forma vem do `ConciseBlockSchema`
  do pacote (achado de 26/09/2026: subir o contrato com a transcrição antiga e
  `additionalProperties: false` derrubava TODA chamada — o SDK valida
  `structuredContent` em runtime), com as descrições em pt-BR enxertadas nó a
  nó (as do IBGE no topo, as do pacote em `retrieval`). Um campo novo do
  contrato sem descrição aqui não compila.
- Superfície: `baselines/surface-stdio-5.4.0.json`. Diferença contra a 5.2.0
  (a 5.3.0 não mudou a superfície): só o nó `provenance` das 23 tools — a
  descrição do bloco ("contrato v1.1 … diagnóstico de origem") e a chave
  `retrieval`. Ficha do LobeHub regenerada.

### Removed

- `RETRY_PRESETS.AGGRESSIVE` (6 retries até 30 s): nada usava, e não cabia no
  orçamento total de uma ida. `isRetryableStatus` e `calculateDelay` saem com
  o laço que os usava (o backoff é do pacote).

## [5.3.0] - 2026-09-25

Numerada em 22/09 e publicada em 25/09: a tag leva o branch inteiro, então
esta seção cobre tudo desde a 5.2.0.

### Fixed

- **A recusa de esquema não era contada — nem como chamada nem como erro
  (só o Worker; o canal stdio não muda).** A reconciliação entre o hook de
  tools e a camada HTTP era por status e supunha que 200 implica hook gravado;
  a recusa do zod é respondida antes do handler, então ninguém gravava.
  Medido em produção em 24/09/2026 pela rota do dono. Agora a reconciliação é
  por NOME contra o recibo do hook, e o desfecho sai do envelope da resposta
  casado por `id` JSON-RPC — erro JSON-RPC dentro de um 200 deixa de sair
  `ok`. Mesmo conserto dos seis servidores (nascido no ilo-mcp-server).
- **A busca casava o MIOLO de uma palavra, e devolvia o vizinho errado sem dar
  erro.** `@sbissoli/mcp-search` sobe para 0.6.0, que passou a exigir que o
  padrão COMECE uma palavra. Remedido nas 1.332 subclasses da CNAE em
  22/09/2026, e cada linha que encolheu só perdeu falso positivo:

  | busca       | antes | agora  | o que saiu                                                   |
  | ----------- | ----- | ------ | ------------------------------------------------------------ |
  | `moveis`    | 30    | **17** | `FABRICAÇÃO DE AUTOMÓVEIS` — quem pedia móveis recebia carro |
  | `reparacao` | 58    | **49** | `PREPARAÇÃO DE TERRENO`, `PREPARAÇÃO DO LEITE`               |
  | `producao`  | 49    | **44** | `REPRODUÇÃO DE SOM`, `REPRODUÇÃO DE VÍDEO`                   |
  | `locacao`   | 10    | **9**  | `COLOCAÇÃO DE PIERCING`                                      |
  | `uber`      | 1     | **0**  | `…RAÍZES, TUBÉRCULOS…` — era o único, e era errado           |

  Nos 9.336 agregados do SIDRA a mesma regra tira `idade` de dentro de
  `atividade`. O casamento por PREFIXO de palavra continua — é o que faz o
  radical da tabela funcionar (`dentista` → `odontolog` segue alcançando
  `ODONTOLÓGICA` e `ODONTOLOGIA`).

  A dívida registrada na 5.2.0 (`uber` casando `TUBÉRCULOS`) está paga: era da
  biblioteca, valia para os cinco servidores que a usam, e foi consertada lá.

### Changed

- Superfície **inalterada** contra `baselines/surface-stdio-5.2.0.json` — a
  mudança é de comportamento da busca, não de contrato.
- **A ficha do LobeHub passa a ser derivada da superfície e presa por
  teste.** `scripts/gen-lhm-manifest.mjs` (`npm run manifest:lhm`) regenera
  `lhm.plugin.json` do dump stdio; `tests/lhm-manifest.test.ts` compara o
  arquivo com o servidor real. A ficha ganhou `cloudEndpoint` (era "local",
  vira "hybrid"). Medido em 25/09/2026: a ficha publicada estava na 4.3.0 com
  o npm em 5.2.0 — o LobeHub só ingere o que `lhm plugin update` publica.
- `publish.yml`: a janela de espera até o npm expor a versão sobe de 100 s
  para 10 min, antes do passo do MCP Registry.

## [5.2.0] - 2026-09-22

### Fixed

- **`ibge_cnae(busca=...)` respondia com a palavra que a CNAE usa, e ninguém
  escreve assim.** `busca="software"` devolvia UM resultado, e era o errado:
  `1830003 REPRODUÇÃO DE SOFTWARE EM QUALQUER SUPORTE` — prensar mídia. As três
  subclasses de desenvolvimento existem, e a CNAE as escreve "PROGRAMAS DE
  COMPUTADOR". Não dava erro; devolvia resposta plausível, e quem perguntou ia
  embora com ela. São duas causas, medidas em 22/09/2026 contra os cinco níveis
  da API v2 (`scripts/medicoes/`):
  - **ACENTO.** O filtro fazia `descricao.toLowerCase().includes(termo)`, que
    resolve caixa e não resolve acento — e as descrições da CNAE são em CAIXA
    ALTA COM acento. Nas 1.332 subclasses: `comercio` achava **2 de 211**,
    `servicos` 0 de 109, `reparacao` 0 de 58, `manutencao` e `maquinas` 0 de 51,
    `producao` 0 de 49, `veiculos` 0 de 42, `construcao` 0 de 35. Agora os dois
    lados passam pela mesma normalização (NFD sem diacríticos, caixa baixa), e
    várias palavras casam em E, com as stopwords do pt-BR fora do E.
  - **VOCABULÁRIO.** 29 pares MEDIDOS entram em `VOCABULARIO_CNAE`
    (`src/vocabulario.ts`), cada um com o lado perguntado ausente do catálogo e
    o lado da fonte presente: farmácia/drogaria → produtos farmacêuticos (0→3),
    dentista → odontolog (0→5), advogado/advocacia → advocatícios (0→1),
    hotel → hotéis (0→2, só o plural existe), academia → condicionamento físico,
    salão/barbearia → cabeleireiro, teatro → artes cênicas (0→3), lixo →
    resíduos (0→8), faculdade/universidade → educação superior (0→3),
    propaganda → publicidade (0→5), pizzaria, petshop, caminhão/frete, delivery,
    jardinagem, reciclagem, app/aplicativo/site. A tradução é **dita** na
    resposta — sem isso o resultado parece vir da palavra que o usuário escreveu.

  A mecânica é a de `@sbissoli/mcp-search` 0.5.0, a mesma que `ibge_sidra_tabelas`
  usa desde a 5.1.0; aqui entra só a tabela. `busca` continua valendo para os
  cinco níveis: medido, o lado perguntado dos 29 pares é 0 em seções, divisões,
  grupos, classes e subclasses, então par nenhum REMOVE resultado — só acrescenta.

### Added

- `ibge_cnae` ganha, no modo de busca, `busca.encontrados` (quantas atividades
  casam o termo no catálogo inteiro) e `busca.notas_vocabulario` (opcional,
  presente quando o termo foi traduzido). `busca.total` continua sendo o que
  coube em `limite`: com o acento consertado `comercio` passa a casar 211
  subclasses, e apresentar as 20 exibidas como se fossem o total seria a mesma
  resposta plausível e errada que esta versão conserta.
- `tests/fixtures/cnae-catalogo.json` — cópia versionada dos cinco níveis da
  CNAE (2.398 registros), para a guarda afirmar contagens medidas contra o
  catálogo real sem ficar refém do portal externo.
- `scripts/medicoes/` — os três scripts que produziram as contagens acima
  (baixar o catálogo, contar atual vs normalizado, imprimir as descrições que
  casam um padrão). Entraram no repositório depois da tag `v5.1.2`, então saem
  no canal nesta versão. Sem eles a tabela de vocabulário vira opinião na
  próxima vez que alguém a ampliar.

### Changed

- **Superfície** (diff contra `baselines/surface-stdio-5.1.0.json`): três
  diferenças, todas em `ibge_cnae`, todas deliberadas — a descrição de `busca`
  no `inputSchema`, e os campos `encontrados` (obrigatório) e
  `notas_vocabulario` (opcional) em `busca` no `outputSchema`. Nenhuma outra
  tool, resource ou prompt mudou. Baseline recapturado em
  `baselines/surface-stdio-5.2.0.json`.
- A resposta de zero da busca CNAE deixa de dizer só "tente termos mais
  genéricos" e passa a ensinar a palavra da fonte, incluindo os dois casos que
  ficaram FORA da tabela por medição: oficina de carro (grupo 4520, "manutenção
  e reparação de veículos automotores") e comércio eletrônico (4790-3).

### Notes

- **`oficina` ficou de fora da tabela, medindo.** OR de "manutenção e reparação"
  com "veículos automotores" casa 63 subclasses, entre elas 12 de FABRICAÇÃO de
  peças e o comércio varejista de combustíveis; "veículos automotores" sozinho
  casa 26, metade fabricação e comércio; o AND das duas casaria 3 e perderia 5
  das 8 do grupo 4520 (borracharia, lanternagem, alinhamento, lavagem,
  capotaria). Par largo demais devolve resultado plausível e errado — o mesmo
  defeito que esta versão conserta —, então `oficina` foi para a dica do zero.
- **A tabela da CNAE é SEPARADA da do SIDRA, e é por medição.** A regra "só
  entra par medido" é medida contra UM catálogo, e o par bom num é falso
  positivo no outro: aplicados às 1.332 subclasses, os pares do SIDRA fariam
  `etaria → idade` casar 126 registros, e são "ATIVIDADE..."; `negro → preta`
  casaria "INTERPRETAÇÃO"; `emprego → ocupa`, "TERAPIA OCUPACIONAL".
  `faculdade` e `universidade` existem nas duas tabelas com grafias de fonte
  diferentes ("ensino superior" vs "educação superior") — cada catálogo escreve
  do seu jeito.
- **Medidos e deixados de fora**, para ninguém refazer: `startup`, `coworking`,
  `influencer`, `ecommerce`, `streaming` (0 dos DOIS lados — a CNAE 2.0 não
  publica esses rótulos, e inventar apelido para dado inexistente é prometer o
  que a fonte não tem); `marketing`, `loja`, `mercado`, `bar`, `banco` (a
  palavra de todo dia JÁ casa).
- **Armadilha conhecida e NÃO consertada aqui:** `uber` casa 1 subclasse por
  estar dentro de `TUBÉRCULOS`. A mecânica casa substring sem fronteira de
  palavra; isso é de `@sbissoli/mcp-search` e vale para os cinco servidores que
  a usam, não de uma tabela. Fica documentado em teste.

## [5.1.2] - 2026-09-22

### Fixed

- **`ibge_cnae` estourava `TypeError` no próprio código que devolve.** Medido e
  reproduzido em produção em 22/09/2026: `ibge_cnae(codigo="47211")` respondia
  `Cannot read properties of undefined (reading 'divisao')`. O valor "47211" é
  o que a hierarquia da própria ferramenta emite (`{"nivel":"Classe",
"id":"47211"}`), então realimentar a saída da tool quebrava a tool. A cadeia:
  o ramo de classe fazia `normalized.slice(0, 4)` e pedia `/cnae/classes/4721`,
  mas **o id de classe da CNAE tem cinco dígitos** (os quatro da classe mais o
  verificador); a API respondia `[]` com HTTP 200; o array atravessava a camada
  de rede com o tipo do chamador e chegava ao formatador, que lia
  `data.grupo.divisao`. Código de quatro dígitos continua aceito — é como bases
  cadastrais e gente escrevem a classe — e agora resolve pela lista do grupo:
  medido no catálogo, as 673 classes têm id de 5 dígitos e nenhum prefixo de 4
  dígitos é compartilhado por duas, então a resolução é inequívoca.
- **Ausência com HTTP 200 atravessava a camada de rede, em duas famílias de
  API.** A causa acima não é da CNAE: medido em 22/09/2026, as APIs de CNAE e
  de Localidades respondem identificador inexistente com `[]` e HTTP 200, não
  com 404 — em `/v2/cnae/classes/4721`, `/v2/cnae/subclasses/4721101`,
  `/v1/localidades/municipios/9999999` e `/v1/localidades/estados/99`. Como
  `cachedFetch` só olha `response.ok`, o array seguia com o tipo do chamador.
  Consertar só o endpoint que estourou deixaria a classe aberta, então a defesa
  ficou na borda: `cachedFetchOne` trata array como ausência em endpoint de
  identificador único e lança `RecursoAusenteError`, que o `parseHttpError`
  rende como "nenhum registro encontrado". A varredura do repositório achou o
  mesmo padrão em mais cinco pontos, todos convertidos: `ibge_geocodigo`
  (município e distrito), `ibge_vizinhos`, `ibge_comparar` (que gravava
  `undefined` como nome da localidade, calado) e `ibge_cidades`. O limite da
  classe também foi medido: Agregados v3 e Pesquisas v1 respondem ausência com
  HTTP 500 e já caíam no tratamento de `UpstreamError` — seguem em
  `cachedFetch`, como todo endpoint de LISTAGEM, onde `[]` é lista vazia e é
  resposta válida.
- **Exceção não prevista era anônima na telemetria.** O `TypeError` acima não
  casava com nenhum padrão de `classifyError` e caía em `outro`, que já era 13
  dos 23 erros da ferramenta na semana de 13/09 — o comentário do próprio
  vocabulário avisava que classe que cresce é classe que falta. Entra a classe
  `defeito` e o `classifyThrown`, que classifica pelo TIPO do erro
  (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError` são bug nosso,
  não condição da fonte) e não pela frase, que muda entre versões de Node.
  `classifyError` fica intacta para o erro que nós escrevemos.

### Changed

- Fixtures de `tests/cnae.test.ts` passam a usar os ids REAIS da CNAE 2.0
  (classe `62015`, subclasse `6201501`), conferidos contra a API. As antigas
  (`"6201"`, `"6201-5/01"`) eram formas que a fonte não emite, e eram elas que
  abençoavam o `slice` defeituoso. As asserções de URL viraram igualdade: a URL
  errada era PREFIXO da certa, e o `toContain` passava nas duas.

**Sem mudança de superfície:** `tools/list` sai idêntico ao baseline 5.1.0.

## [5.1.1] - 2026-09-16

### Changed

- **A mecânica do vocabulário da pergunta sobe para `@sbissoli/mcp-search` 0.5.0.**
  `src/vocabulario.ts` fica só com a tabela medida e os nomes de sempre (em
  português); normalização, AND por palavra, stopwords, singular, nota e ponta
  inversa vêm de `createVocabulary` (locale `pt-BR`, fonte "o IBGE"). Cinco
  servidores carregavam a mesma receita em cópia — regra da Fase 0. Sem mudança
  de comportamento nem de superfície: os 39 testes de `tests/vocabulario.test.ts`
  e o contrato de saída passam iguais.

## [5.1.0] - 2026-09-16

### Fixed

- **`ibge_sidra_tabelas` devolvia ZERO quando a palavra do usuário não era a
  do IBGE — e também quando era, sem acento.** A busca casava o que o usuário
  escreveu contra o nome do agregado por substring contígua, sem normalizar:
  `populacao` (sem til) achava **0** contra 520 nomes com "população";
  `ocupacao` 0 × 364, `instrucao` 0 × 698, `saude` 1 × 518, `area` 0 × 956,
  `agua` 0 × 256, `servicos` 0 × 474, `forca de trabalho` 0 × 332. E a palavra
  de todo dia contra a palavra do IBGE: `desemprego` 4 × desocupação 33;
  `renda` 72 × rendimento 1.126; `inflação` 0 × IPCA 37; `moradia` 14 ×
  domicílio 3.606; `cidade` 110 × município 455; `natalidade` 0 × nascidos
  vivos 84; `mortes` 1 × óbitos 33; `gênero` 40 × sexo 2.020; `negros` 0 ×
  cor ou raça 1.134; `universidade`/`faculdade` 0 × ensino superior 12;
  `luz`, `fábrica`, `tabagismo`, `convênio`, `idosos` 0. Medido nos 9.336
  agregados da API v3 em 16/09/2026 — a mesma classe medida e consertada no
  ilo (0.6.0) e no uis (0.3.0): zero calado é beco sem saída.

  Conserto em `src/vocabulario.ts`: os dois lados da busca são normalizados
  (NFD sem diacríticos, caixa baixa), as palavras casam em AND (não mais
  frase contígua: "idade sexo" acha "por sexo e grupo de idade") e cada
  palavra vira um OR das grafias que o IBGE usa para ela, a partir de uma
  tabela só de par **medido** (palavra perguntada ausente do catálogo,
  palavra da fonte presente). A tradução é **dita** na resposta
  (`notas_vocabulario` no estruturado, linha **Vocabulário** no Markdown) e
  zero resultado passa a dizer o que fazer (menos palavras; o vocabulário do
  IBGE; `ibge_pesquisas` + `pesquisa`). O filtro `pesquisa` também ignora
  acento. O índice de `search` (Deep Research) recebe a palavra perguntada
  como keyword do agregado cujo nome traz a palavra do IBGE. Termo que o IBGE
  não publica em agregado fica de fora (turismo, aposentadoria, frota):
  apelido para dado inexistente promete o que a fonte não tem. Rodado sobre o
  catálogo inteiro pelo código construído: populacao 0 → 520, desemprego
  4 → 53, renda 72 → 1.198, inflação 0 → 127, moradia 14 → 3.607, cidade
  110 → 563, natalidade 0 → 84, gênero 40 → 2.060, "idade sexo" 0 → 1.608;
  turismo e aposentadoria seguem em 0.
  39 testes novos em `tests/vocabulario.test.ts`, com pares código/nome reais
  conferidos contra `tests/fixtures/agregados-ids.txt` (gerado por
  `scripts/gen-agregados-fixture.mjs`). **Mudança de superfície:** a
  descrição de `busca` e da tool dizem a regra nova; o `outputSchema` ganha
  `notas_vocabulario` (opcional).

### Changed

- **Telemetria: sessão e cliente (blobs 9 e 10).** O servidor passa a emitir
  `Mcp-Session-Id` (UUID v4 aleatório) na resposta ao `initialize` e a gravar,
  em cada linha da telemetria, o id que o cliente devolve — o elo que faltava
  para o funil de sessão do painel contar sessões de verdade, e não a razão
  "chamadas por initialize". O handler continua stateless (o SDK não valida
  o cabeçalho nesse modo, conferido em 16/09/2026 nos sete servidores); nada é
  armazenado e o id não identifica pessoa nem máquina. O nome do software
  cliente declarado no `initialize` (`clientInfo.name`, normalizado) vai na
  linha do aperto de mão. PRIVACY.md atualizado.
- **A recusa por tamanho ganhou explicação.** Medido em 16/09/2026: a API de
  Agregados v3, que passou a servir o SIDRA na 5.0.1, tem teto abaixo dos
  100 mil valores do apisidra — todos os municípios × 12 períodos anuais
  responde 500 sem frase, × 8 passa (8 MB em 22 s). A mensagem de erro do
  caso residual (parâmetros conferidos nos metadados) passa a dizer isso e a
  apontar a saída (reduzir `periodos` ou subir o nível). **Mudança de
  superfície:** a descrição de `ibge_sidra` deixa de citar o teto antigo de
  100 mil valores e passa a citar o novo comportamento.

## [5.0.1] - 2026-09-16

### Fixed

- **O SIDRA emudeceu: `apisidra.ibge.gov.br` passou a responder 403 a todo
  cliente que não é navegador.** Medido em 16/09/2026: entre o último smoke
  verde (14/09, 22:11 UTC) e o primeiro vermelho (16/09, 01:12 UTC) o IBGE pôs
  o host atrás de um desafio gerenciado do Cloudflare (`cf-mitigated:
challenge`, a página "Just a moment..."); 60 de 60 requisições feitas com o
  `fetch` do Node voltaram 403, com qualquer User-Agent, da produção, do CI e
  do laptop. Seis ferramentas liam o SIDRA por lá (`ibge_sidra`, `ibge_censo`,
  `ibge_comparar`, `ibge_datasaude`, `ibge_indicadores` e a população de
  `ibge_vizinhos`), e todas falhavam com "HTTP 403: Forbidden". A causa é do
  lado do IBGE e não se contorna — o desafio exige JavaScript de navegador. O
  que se resolve é o acoplamento ao host: a API de Agregados v3
  (`servicodados.ibge.gov.br/api/v3/agregados`), que já servia metadados e
  catálogo, serve as mesmas tabelas e, com `view=flat`, no formato idêntico ao
  do apisidra (cabeçalho NC/NN/MC/MN/V/D1C…, código de unidade inclusive). As
  ferramentas continuam montando o caminho do SIDRA que a documentação
  publica; `src/sidra-agregados.ts` o traduz para a URL da v3, e é essa URL
  que vai para a proveniência. O que a v3 não dá de graça é a frase do erro
  (responde 500 sem dizer qual parâmetro recusou): ela é recomposta a partir
  dos metadados da tabela — tabela inválida, variável ou classificação fora da
  tabela, nível territorial que ela não publica —, preservando o que a 5.0.0
  tinha aprendido sobre o 400 do apisidra. `ibge_datasaude` deixou de refazer
  a chamada sem cache ao falhar (repetia o mesmo erro e descartava o motivo da
  fonte). **Mudança visível:** `source_url` e a citação das seis ferramentas
  apontam para `servicodados.ibge.gov.br/api/v3/agregados/...` em vez de
  `apisidra.ibge.gov.br/values/...`.

## [5.0.0] - 2026-09-11

### Fixed

- **`agruparPor` exigia adivinhar o rótulo exato da coluna, e recusava quem
  errasse o nome.** Medido em 11/09/2026: `ibge_sidra` era a ferramenta com
  mais erro do servidor (42% em 60 chamadas na janela de quatro semanas do
  painel) e, desde que a telemetria de forma ligou em 10/09, **todo** erro dela
  veio classificado `nao_encontrado`, com `agruparPor` presente em 11 dos 12.
  Reproduz em uma linha: `agruparPor: "UF"` numa consulta cuja coluna se chama
  "Unidade da Federação". O chamador não tem como saber o rótulo antes de
  consultar — é a consulta que o revela —, então o erro era de vocabulário e
  não de pedido. Agora o rótulo é resolvido por apelido curto (`UF`, `estado`,
  `cidade`, `região`, `gênero`, `indicador`) e por casamento parcial nas duas
  direções (`Federação` acha `Unidade da Federação`), e a resposta DIZ por qual
  coluna agrupou, em `aviso` e no Markdown — resolver calado seria o errar
  plausível que o projeto proíbe. "período" ficou de fora de propósito: tabela
  trimestral tem `Trimestre` e anual tem `Ano`, e escolher o eixo por conta
  própria é responder outra pergunta. Vale para as quatro ferramentas que
  compartilham `stats.ts` (`ibge_sidra`, `ibge_censo`, `ibge_indicadores`,
  `ibge_datasaude`). **Mudança de superfície:** a descrição de `agruparPor`.
- **Rótulo ambíguo escolhia a primeira coluna casada e respondia com cara de
  certo.** Achado ao consertar o item acima, e é a direção perigosa dele:
  `agruparPor: "Unidade"` agrupava por "Unidade de Medida" quando o pedido era
  "Unidade da Federação", sem aviso nenhum. Ambiguidade agora RECUSA e lista
  entre quais colunas ficou em dúvida. O par `X` / `X (Código)` do SIDRA não
  conta como ambiguidade: os dois produzem os mesmos grupos e o rótulo legível
  vence.
- **O servidor jogava fora a explicação da fonte em todo erro HTTP.**
  `cachedFetch` lançava `HTTP 400: Bad Request` e descartava o corpo da
  resposta. O SIDRA responde 400 a toda chamada malformada e o corpo é uma
  frase que resolve o caso sozinha — "Parâmetro N3 (Nível territorial)
  incompatível com a tabela", "Parâmetro V (Variável) com código 9999
  inexistente na tabela", "Tabela 99999: Tabela inválida" —, e quem chamava
  recebia "Parâmetros inválidos. Verifique se os parâmetros estão no formato
  correto", que não diz QUAL parâmetro nem por quê. Nasceu `UpstreamError`
  (`retry.ts`), que carrega status e detalhe, e o erro renderizado ganhou a
  linha **Resposta da fonte**. O corpo é limpo antes de viajar: HTML de página
  de erro é descartado, JSON tem a frase extraída da chave, quebras de linha
  viram espaço e o texto é cortado em 300 caracteres. Vale para as ~21
  ferramentas, porque o conserto é na camada de fetch, não na `ibge_sidra`.
- **Parâmetro que não existe era descartado em silêncio, e a ferramenta
  respondia OUTRA pergunta com cara de resposta.** Medido em 11/09/2026:
  `ibge_indicadores(indicador="populacao", periodo="2023")` — `periodo` no
  singular, que o esquema não tem — devolveu a população de **2026**, com
  `p/last` na URL de procedência e nenhum aviso. Um agente reporta isso como o
  número de 2023. Todo esquema de entrada passa a levar `.strict()`, então a
  chamada é recusada com `Unrecognized key: "periodo"`, que NOMEIA a chave.
  Vale para as 21 ferramentas `ibge_*`; `search`/`fetch` ficam de fora porque o
  contrato é da OpenAI. **Mudança de superfície:** todas publicam agora
  `additionalProperties: false`. O preço, consciente: erro de validação de
  esquema é respondido pelo SDK antes do callback e não aparece na telemetria —
  troca-se visibilidade por prevenção.
- **`ibge_sidra` voltava vazio sem dizer por quê.** `tabela=6579,
nivel_territorial=3, periodos=2023` — população por UF em 2023, a pergunta
  mais natural que existe — respondia `totalRegistros: 0` e nada mais, e no
  modo estatísticas morria acusando _marcador de ausência do SIDRA_ que não
  existia. A causa estava a uma chamada de distância: a tabela 6579 não publica
  2023, porque a série de estimativas pula os anos de Censo e de Contagem
  (2007, 2010, 2022, 2023). Agora a resposta nomeia o período ausente e lista,
  em faixas, os que a tabela tem. O diagnóstico é cortesia — se a fonte de
  metadados não responder, a resposta sai sem ele — e só fala quando tem
  certeza: se ALGUM dos períodos pedidos existe, a causa é outra e ele se cala.
- **A guarda de resposta vazia não pegava o caso real.** O SIDRA responde a
  consulta sem dados com o cabeçalho e mais nada, ou seja, um elemento e não
  zero — e a guarda era `data.length === 0`. O payload vazio também passa a
  preservar os **rótulos das colunas** quando o cabeçalho veio: resposta sem
  linha ainda diz o que a tabela tem.
- `estatisticasSidra` separa as duas causas que tratava como uma: "a consulta
  não retornou nenhum registro" e "os registros vieram todos com marcador de
  ausência". Acusar marcador onde não houve registro manda quem lê procurar o
  defeito no lugar errado.
- **`ibge_malhas` falhava 100% das vezes, desde sempre.** A ferramenta falava o
  vocabulário da API de malhas **v2** (`resolucao=0..5`, `qualidade=1..4`)
  apontando para a **v3**, que responde `400 O parâmetro qualidade aceita
apenas UM dos seguintes valores: minima, intermediaria ou maxima`. Como
  `qualidade` ia em toda chamada com o default `"4"`, nenhuma chamada de
  GeoJSON/TopoJSON podia dar certo — e o caminho SVG, que não chama a API,
  devolvia ao usuário uma URL que também dava 400. Agora `qualidade` aceita as
  três palavras da v3 (padrão `maxima`) e traduz os números antigos; `resolucao`
  é traduzido para `intrarregiao`, que é como a v3 pede divisões internas.
  Descoberto pela telemetria de forma da chamada (7 erros em 11 chamadas em 28
  dias, o resto sendo SVG) e reproduzido contra a API pública.
- **`ibge_malhas` recusa, com mensagem que ensina, a divisão que o nível não
  comporta** (ex.: município com `resolucao="2"`), em vez de repassar o 400 cru
  da v3. A mensagem lista as divisões aceitas e o número de `resolucao`
  correspondente.
- **`tipo="distritos"` saiu do esquema**: esse nível não existe na v3 (404).

### Changed

- **`ibge_malhas_tema` foi repontado para o WFS do IBGE Geosserviços, a única
  fonte que publica esses recortes.** A ferramenta anunciava sete temas
  (biomas, Amazônia Legal, semiárido, zona costeira, faixa de fronteira,
  regiões metropolitanas, RIDEs) e **não entregava nenhum**: pedia
  `/api/v3/malhas/biomas` e afins, caminhos que a API de malhas nunca teve —
  404 na v3, 500 na v2, e a documentação oficial da v3 não menciona tema
  nenhum. Os recortes existem como camadas WFS em
  `geoservicos.ibge.gov.br/geoserver/ows`; as camadas usadas são as da família
  `pbqg22_*` (Quadro Geográfico de Referência de 2022), cujo nome não carrega
  ano, mais `CGEO:RegioesMetropolitanas`, que traz RMs e RIDEs separadas pelo
  campo `FIRST_TIPO`.

  **A resposta mudou de forma, e de propósito: não traz geometria.** Um único
  polígono de bioma passa de 9 MB e o limite da Amazônia Legal, de 5,9 MB —
  baixar isso dentro do Worker para truncar na saída gasta memória e tempo para
  jogar fora, e um agente não faz nada com 9 MB de coordenadas. O WFS aceita
  `propertyName`, que traz só os atributos (os mesmos 9 MB viram 1,4 KB), então
  a ferramenta responde **o que o recorte contém** — quantas feições, com que
  códigos e nomes, em que caixa envolvente — e entrega a URL canônica do WFS
  para quem quiser a geometria. Malha administrativa com geometria continua em
  `ibge_malhas`.

  O esquema acompanha a fonte: saíram `formato`, `resolucao` e `qualidade`
  (o WFS não tem nenhum dos três), entrou `limite`, e `codigo` passa a ser
  aceito só onde existe código por feição — biomas e os dois recortes de
  município —, com mensagem que nomeia quais aceitam. Os códigos de bioma vêm
  da fonte: a descrição antiga afirmava `2 = Cerrado` e na camada 2 é Caatinga.

### Added

- `tests/malhas-tema-contract.integration.test.ts` — contrato dos sete recortes
  contra o WFS real, no mesmo cron semanal: cada camada ainda existe e responde,
  cada campo declarado é campo de verdade (é ele que vai no `propertyName`, e um
  nome errado ali derruba a requisição inteira), o filtro CQL ainda separa RM de
  RIDE, e a URL de geometria que a ferramenta entrega responde 200. As
  contagens não são pinadas — município entra e sai de faixa de fronteira.
- `tests/malhas-contract.integration.test.ts` — contrato de malhas contra a API
  real, no mesmo portão semanal do contrato de catálogo. Confere que a URL
  montada responde 200 em cada nível e **pergunta à própria API** quais valores
  de `intrarregiao` cada nível aceita, comparando com a tabela do código, para
  ela não fossilizar. Os testes offline de malhas mockam `fetch` e afirmavam
  `resolucao=2` na URL: passavam verdes sobre uma ferramenta que nunca
  funcionou.
- `tests/sidra-vazio.integration.test.ts` — contrato do resultado VAZIO contra
  a API real, também no cron semanal. O ano da lacuna não é pinado: o teste
  pergunta à fonte quais períodos a tabela tem, acha uma lacuna real e usa
  essa — se o IBGE preencher a série, ele passa dizendo isso em vez de reprovar
  por uma boa notícia.

- **Tutorial de conexão** publicado no site, em português e inglês
  ([Consultando o SIDRA por MCP no Claude e no ChatGPT](https://sidneybissoli.com/blog/posts/sidra-via-mcp/)):
  cliente por cliente (claude.ai, Claude Desktop, Claude Code, ChatGPT em
  modo desenvolvedor e Deep Research, Cursor, VS Code, Gemini CLI) e uma
  consulta de ponta a ponta com o bloco de procedência. Os READMEs linkam o
  tutorial e ganham a seção "Endpoint remoto"; a landing do Worker
  (`worker/src/config.ts` `tutorialUrl`) aponta para ele no "Como usar", na
  lista de links e na seção do segundo idioma — `worker/tests/landing.test.ts`
  vigia a presença.
- `README.pt-BR.md`: os dois trechos de configuração via `npx` estavam sem o
  `-y` (deriva em relação ao README em inglês; sem ele o `npx` para na
  primeira execução esperando uma confirmação que o cliente MCP não mostra).

## [4.3.0] - 2026-09-02

Entrega as duas ferramentas que o Deep Research do ChatGPT exige — `search` e
`fetch`, no contrato literal da OpenAI — sobre o catálogo do IBGE, e conserta
um defeito de formatação que o documento de município expôs em quatro tools.

### Added

- **`search` e `fetch` (contrato Deep Research do ChatGPT).** ChatGPT deep
  research, company knowledge e os workflows de pesquisa da API Responses só
  usam um servidor MCP que exponha exatamente essas duas tools, com esse
  formato: `search(query)` → `{ results: [{ id, title, url }] }`,
  `fetch(id)` → `{ id, title, text, url, metadata }`, o objeto em
  `structuredContent` e serializado em `content[0].text` (um bloco só — o
  rodapé de proveniência fica fora do texto, porque a doc descreve
  `content[0].text` como o objeto). São as ÚNICAS tools sem o prefixo `ibge_`
  (nomes fixados pela OpenAI; `tests/evals/fixtures.test.ts` abre a exceção
  por allowlist explícita). Contrato, envelope, ranking e registro vêm do
  pacote novo do portfólio `@sbissoli/mcp-search`; o adapter IBGE é
  `src/tools/deep-research.ts`: índice em memória (construído no primeiro
  uso, refeito a cada 24 h) com todas as tabelas SIDRA (`sidra:<cod>`, url
  sidra.ibge.gov.br/tabela), os 5.570 municípios (`mun:<cod7>`, url do
  panorama no Cidades@) e os indicadores conhecidos de `ibge_indicadores`
  (`ind:<chave>`). `fetch` renderiza com as tools reais — metadados da tabela
  (`ibge_sidra_metadados`), hierarquia + população estimada (`ibge_localidade`
  - `ibge_sidra` 6579) e série do indicador (`ibge_indicadores`) — e reutiliza
    o bloco de proveniência delas nos canais `structuredContent` e `_meta`.
    Título pt-BR, description em inglês dizendo que existem para o contrato e
    apontando para as `ibge_*`, mesmas annotations somente-leitura e mesma
    telemetria. Superfície: 23 tools (deriva contra o baseline 4.2.0 = só as
    duas). Medido em 02/09: índice de 14.886 documentos construído em ~770 ms na
    primeira chamada, buscas seguintes em <10 ms; `fetch` de tabela ~150 ms, de
    município ~340 ms, de indicador ~150 ms.
- Casos de contrato (`tests/output-contract.test.ts`, 7 pares/casos com mock
  despachado por URL — o índice faz dois GETs em paralelo) e de proveniência
  (`tests/provenance-wiring.test.ts`) para as duas.

### Changed

- O documento de município do `fetch` NÃO é o panorama do Cidades@
  (`ibge_cidades`): medido em 02/09, a API do Cidades@ levou de 24 s a mais de
  60 s por chamada, e o Deep Research busca documentos em série. O documento
  traz a hierarquia e a última estimativa de população e aponta `ibge_cidades`
  para o panorama completo. A lentidão do panorama fica registrada como achado
  (não é desta release).
- `tests/provenance-wiring.test.ts` deixou de pinar "21": a lista de casos é
  confrontada com o `tools/list` do servidor vivo — tool nova sem caso reprova,
  em vez de deixar um buraco silencioso na cobertura.
- Contagens nos textos públicos (README en/pt, `server.json`, landing do
  Worker) atualizadas para 23 pelo teste que as deriva; `worker/README.md`
  dizia "22 tools" (errado desde sempre) e perdeu a contagem.

### Fixed

- **Códigos e anos formatados como número nas tabelas Markdown de quatro
  tools** (`ibge_sidra`, `ibge_censo`, `ibge_datasaude`, `ibge_indicadores`):
  a mesma heurística copiada — "célula numérica com mais de 3 caracteres ganha
  separador de milhar" — transformava `Ano 2026` em `2.026` e `Município
(Código) 3106200` em `3.106.200`. Achado ao ler o documento de município do
  Deep Research. Regra única em `structured.ts` (`formatarCelulaSidra`): as
  colunas gêmeas "(Código)" e a família de período (Ano, Mês, Trimestre,
  Semestre, Período — a mesma que `extrairPeriodoSidra` lê) ficam como estão;
  quantidades seguem formatadas. O `structuredContent` nunca foi afetado.

## [4.2.0] - 2026-08-31

Conserta um defeito silencioso de `ibge_censo` que fazia a tool devolver dados
de OUTRA PESQUISA sob o rótulo do tema pedido, e publica a superfície do
produto em português.

### Fixed

- **15 das 41 tabelas do mapa de temas de `ibge_censo` apontavam para a
  pesquisa errada ou para o assunto errado.** A tool traduz `tema` + `ano` em
  código de tabela SIDRA por um mapa escrito à mão — o código de um lado, uma
  `descricao` também escrita à mão do outro — e nada jamais confrontou o par
  com o catálogo do IBGE. `tema="saneamento"` com `ano="2022"` respondia com a
  tabela 9696, que é da **PNAD Contínua** e mede rendimento em domicílio com
  televisão por assinatura; `fecundidade`/2010 apontava para o **INPC** de 1990;
  `rendimento`/2000, para o **Censo Agropecuário**; `quilombolas`/2022, para uso
  de Internet; `educacao`/2000, para nascidos vivos do Registro Civil;
  `deficiencia`/2000, para transportes da Pesquisa Anual de Serviços; e mais
  nove. Nada quebrava: a resposta vinha normal, com a descrição escrita à mão no
  cabeçalho.
  Onde havia substituta conferida, a tabela foi trocada (saneamento/2022 → 6803,
  quilombolas → 10089 e 10090, indígenas → 3452, 10395 e 10396, educação/2022 →
  10061, deficiência/2022 → 10125, fecundidade → 10075, nupcialidade → 1624 e
  1541, domicílios → 1310, rendimento/2022 → 10293). Onde não havia, a entrada
  foi **removida**: `alfabetizacao`/2000, `rendimento`/2000, `educacao`/2000,
  `deficiencia`/2000, `fecundidade`/2000 e `domicilios`/2022-detalhado deixam de
  existir. É melhor a tool dizer que não cobre aquele ano do que servir outra
  pesquisa com o rótulo do tema — e quem chamava essas combinações estava
  recebendo dado errado, não dado.
- A landing anunciava "22 ferramentas" com 21 registradas.
- O `README.pt-BR.md` não tinha a seção de procedência dos dados, que o inglês
  tem desde a v3.3.0.

### Added

- **`tests/censo-mapa-de-tabelas.test.ts`**, 88 casos, com duas provas por
  entrada contra a fonte: o código existe no catálogo do Censo Demográfico
  (espelho em `tests/fixtures/censo-agregados.json`, regenerável por
  `node scripts/atualiza-catalogo-censo.mjs`) e o NOME OFICIAL da tabela contém
  um termo do assunto que o tema promete. A segunda prova é a que pega o caso
  traiçoeiro — universo certo, assunto errado.
- **`tests/contagem-nos-textos.test.ts`**: toda afirmação "N ferramentas/tools"
  em texto público conferida contra a contagem derivada do `registerAll` real,
  mais paridade pt/en dos READMEs.
- **`docs/artigo-sidra-tabela-certa.pt-BR.md`**: como achar a tabela certa no
  SIDRA e como saber que é a certa, com um exemplo completo em dado de 2022 e
  todos os números capturados ao vivo.

### Changed

- **Landing page** com `meta description`, canonical, og:, JSON-LD
  `SoftwareApplication`, perguntas reais, destaques, links para repositório,
  pacote e artigo, e o segundo idioma como seção própria. Antes eram oito
  linhas de corpo, sem nada disso.

## [4.1.0] - 2026-08-30

Fecha os SETE achados de conformidade do `mcpscore`. Produção de **165/173
(95,4%) para 173/173 = 100%**; stdio de 137/148 para 146/148, com zero falhas —
os 2 pontos restantes são limite do SDK, não deste repositório.

### Added

- `serverInfo` do handshake passa a declarar `title`, `icons` e `websiteUrl`.
  Os três já existiam no `server.json` — que é o que o MCP Registry publica e os
  diretórios copiam — mas não no que o cliente MCP recebe ao conectar. São
  lugares diferentes, e é o handshake que o auditor mede.
- Cursor de paginação inválido passa a ser recusado com JSON-RPC `-32602` nos
  quatro endpoints de lista (`src/pagination.ts`). Toda lista deste servidor cabe
  numa página, então nenhum cursor é válido — mas os handlers do SDK ignoram
  `params.cursor` e devolviam a lista inteira, contra a spec §Pagination.
- `server/discover` passa a anunciar TODAS as revisões atendidas, não só as
  modernas que o SDK filtra (`src/discover.ts`). Anunciar a verdade em vez de
  desligar o ciclo legado, que trocaria 1 ponto por uma regressão de
  compatibilidade com quase todos os clientes.

### Fixed

- O `websiteUrl` do handshake apontava para o repositório no GitHub enquanto o
  `server.json` apontava para o domínio próprio — duas respostas para "onde fica
  este servidor", e o domínio é quem serve o ícone.
- `no-useless-assignment` (regra nova do `@eslint/js` 10) achou uma atribuição
  morta em `src/tools/censo.ts`: um `let periodos = "last"` cujo valor nunca era
  lido, porque os dois ramos seguintes atribuem incondicionalmente.

### Changed

- **TypeScript 7.0.2**. Este repositório é o único do portfólio com
  `typescript-eslint`, que RECUSA a 7 no import — daí o arranjo lado a lado
  recomendado pela própria equipe do TypeScript: `typescript` é o shim
  `@typescript/typescript6`, para o eslint, e `typescript-7` é o compilador.
  **`npx tsc` aqui é a 6.0.3**; quem compila é o binário chamado pelo caminho.
  Guarda derivado em `tests/toolchain-typescript.test.ts`.
- `zod` 4.5.4, `@types/node` 26.4.0, `eslint` 10, `agents` 0.22 no `worker/`, e
  o ferramental na última estável.

### CI

- Catraca do `mcpscore` em 98 (stdio) e **100** (produção).
- `worker/tests/serverinfo-sync.test.ts`: compara a identidade do Worker, da raiz
  e do `server.json` entre si. Existe porque corrigir só a raiz levou o stdio a
  146/148 e deixou produção em 169/173 — com CI verde e deploy bem-sucedido.
- `dependabot.yml` passa a vigiar o `worker/`; Actions agrupadas e em v7.

## [4.0.2] - 2026-08-29

### Changed

- The icon is now served from the server's OWN domain: a new public
  `GET /icon.png` route on the Worker, and `icons[0].src` in `server.json`
  pointing at `https://ibge.sidneybissoli.com/icon.png`. It previously pointed at
  `raw.githubusercontent.com`, which works but puts a third-party host in the
  path of every directory that renders the listing — and the MCP schema
  explicitly recommends the server's own domain. This matches the arrangement
  senado-br-mcp-cloudflare already used.

### Added

- `tests/icon-sync.test.ts` — a gate against icon drift: asset bytes vs. the
  base64 inlined in the Worker, manifest URL vs. the route the code serves, and
  `mimeType`/`sizes` checked against the PNG's real IHDR header. It lives in the
  root suite because this repo's CI does not run `worker/tests/`.

## [4.0.1] - 2026-08-29

### Added

- `icons` in `server.json`: a flat silhouette of Brazil in PNG, served from the
  repository itself (`assets/icon.png`). The mcpindex.ai Quality Score awards 5
  completeness points for a declared icon, and without the field the server
  stopped at 95/100 — measured 2026-08-29. A published version is immutable in
  the MCP Registry (`cannot publish duplicate version`), so new metadata only
  reaches it through a release.

## [4.0.0] - 2026-08-28

**Breaking:** `ibge_populacao` was removed — the server surface goes from 22 to
21 tools. Clients calling it must move to `ibge_censo` or `ibge_indicadores`
(`indicador='populacao'`).

### Removed

- **`ibge_populacao` retired.** The IBGE real-time population-projection API it
  depended on was taken down: `/api/v1/projecoes/populacao/BR` answers 404, the
  `/api/v1/projecoes` root answers 404 too, and `/api/docs/projecoes` now
  redirects to the docs index — it was withdrawn, not temporarily down.
  What survives in SIDRA is the **2018 revision** (aggregates 7358 and 7360):
  annual, eight years stale, and with no clock, birth interval, or daily
  increment. Repointing there would have kept the tool's name while quietly
  changing what it means — the "plausible wrong" this project refuses. The
  server surface goes from 22 to 21 tools; `SERVER_INSTRUCTIONS` no longer
  opens the population disambiguation with a dead tool, and routes to
  `ibge_censo` and `ibge_indicadores` (`indicador='populacao'`), which answer
  from live data.

### Fixed

- **`ibge_comparar` returned unusable data for every indicator pinned to
  `variaveis: "allxp"`.** On `pib` (table 5938, 46 variables) the query pulled
  the sectoral value-added series alongside the GDP total — 200 records instead
  of 5, the same municipality repeated, and Mil Reais mixed with percentages in
  one comparison, which made the aggregate statistics meaningless
  (`variacaoPct: 152403586328.6`). Every template now pins its variable id
  (`populacao` 9324, `populacao_censo` 93, `pib` 37, `alfabetizacao` 2513,
  `domicilios` 617), matching `area` and `densidade`, which always did.
  Table 5938 publishes no per-capita variable, so `pib` is now described for
  what it returns: GDP at current prices, in Mil Reais.
- **`ibge_comparar` tagged every locality with the wrong code.** The row's
  locality code was read by taking the first column whose label contained
  "código", which in a SIDRA response is `Unidade de Medida (Código)` — so the
  payload came back with the _unit_ code (28 = inhab./km², 40 = Mil Reais)
  where the IBGE locality code belonged. Anything joining `structuredContent`
  to another dataset joined on the wrong key.
- **`ibge_comparar` turned SIDRA absence markers into zero.** `"..."`, `"-"`,
  `".."` and `"X"` were coerced to `0` by a `parseFloat(...) || 0`, entering
  the ranking and the average as if they were measurements. Values now parse
  through the shared `valorSidra()` helper; an absent value is `null` (the
  `outputSchema` says so), sorts last in a ranking instead of at the bottom of
  a scale it never joined, and stays out of the statistics.
- **`ibge_cidades` (`tipo="panorama"`) timed out for every municipality.** The
  eight indicator lookups ran sequentially with the default retry policy (4
  attempts, backoff from 2s), so the two that the IBGE Pesquisas API was
  answering with HTTP 500 — `escolarizacao` (40/60045) and `salario_medio`
  (33/29765) — consumed roughly 30s each and blew the client's budget, while
  the other six answered in ~0.2s. The lookups now run in parallel with the
  quick retry preset: a failing indicator drops out of the panel instead of
  taking the panel down. Measured after the fix: 2.3–2.7s end to end, against
  the real API, with the two indicators still failing upstream.

### Added

- **`docs/demo.md` / `docs/demo.pt-BR.md`** — one real question worked end to
  end (which state grew most between the 2010 and 2022 Censuses, and what drove
  it), every figure captured live, including the cross-check that the 15
  Roraima municipalities sum exactly to the state total across two different
  SIDRA tables.
- **`examples/README.md` / `examples/README.pt-BR.md`** — six short recipes with
  real output, including a full distribution over all 5,570 municipalities in a
  single call.

## [3.3.0] - 2026-08-08

Dedicated provenance release: every successful response of the 22 tools now
carries the portfolio's provenance block (contract v1.0, via
[`@sbissoli/mcp-provenance`](https://www.npmjs.com/package/@sbissoli/mcp-provenance)).
No new tools; no tool renamed; the response surface changes ONLY by the block.

### Added

- **Provenance block on every successful tool response**, emitted on three
  channels: `structuredContent.provenance` (concise projection — `source`,
  `source_url`, `data_vintage`, `retrieved_at`, `citation`, `license`) plus
  `structuredContent.attribution` (canonical source-URL list, MCP RFC #711);
  an out-of-band mirror in `_meta` under `br.com.sidneybissoli.ibge/provenance`
  and `.../attribution`; and a compact pt-BR text footer appended to the
  Markdown for text-only clients. Every tool's `outputSchema` now declares the
  `provenance` + `attribution` fields.
  - `retrieved_at` is the **real upstream extraction instant**, preserved by
    the cache layer across hits (`cachedFetch` now records per-key fetch
    metadata; `served_from_cache` is tracked in the canonical block).
    Timestamps are serialized in Brasília time (`-03:00`).
  - `citation` follows the fixed pattern "Fonte: IBGE — [pesquisa/tabela],
    [URL], extraído em [data]." — the attribution required by Brazil's
    open-data regime.
  - `license` reflects the normative regime (no explicit upstream license):
    "Dados abertos do Poder Executivo federal (Lei 12.527/2011; Decreto
    8.777/2016)", verified 2026-08-08.
  - `data_vintage` carries the SIDRA reference period when the source exposes
    one (e.g. "2022", "1º trimestre 2023", "2020–2023"); `null` otherwise.
  - Statistics-mode responses (`estatisticas=true`) and `ibge_comparar` are
    marked `derived: true` with a `derivation_note` in the canonical block —
    the aggregates are computed server-side from raw IBGE values.
- Smoke script now verifies the provenance block (three channels) on both
  transports.

## [3.2.0] - 2026-08-08

Statistics engine over SIDRA plus usability: server-computed distributions and
rankings on the four tabular tools, pt-BR display titles on every tool, server
instructions on the handshake, and a smoke script for both transports. No new
tools; no tool was renamed.

### Added

- **Statistics mode (`estatisticas=true`) on `ibge_sidra`, `ibge_censo`,
  `ibge_indicadores`, and `ibge_datasaude`**, served by
  [`@sbissoli/mcp-stats`](https://www.npmjs.com/package/@sbissoli/mcp-stats):
  the server computes min/max/mean/median/std-dev/labeled percentiles over
  **all** rows of the query — before pagination/truncation — and returns
  `top`/`bottom` rankings (`topN`, default 10, cap 100). `agruparPor="<column
label>"` (accent/case-insensitive) ranks groups by descending sum, each with
  its own mini-distribution. SIDRA absence markers (`-`, `..`, `...`, `X`) are
  excluded from _n_ and reported via `registrosSemValor`; queries mixing
  several variables auto-group by "Variável" with an explanatory `aviso`.
  Extremes are identified by the columns that vary across the result (constant
  columns are context, not identity). In this mode `pagina`/`campos`/`formato`
  are ignored and `registros` comes empty; each tool's `outputSchema` gained
  the optional typed `estatisticas` block.
- **`title` on all 22 tools** — pt-BR display names (the description stays
  English, per repo convention; clients show the title to humans).
- **Server `instructions` on the MCP handshake** (STDIO and Worker): the
  disambiguation map across the overlapping tool clusters (population,
  economic, localities, SIDRA flow, meshes) plus guidance to reach the
  statistics modes and to verbalize percentiles from their `rotulo`.
- **Smoke script** `scripts/smoke-mcp.mjs` (ported from ilo-mcp-server):
  exercises initialize/tools/list/tool calls — including the statistics modes
  and a pedagogical-error path — against the hosted Worker
  (`node scripts/smoke-mcp.mjs`) or the local STDIO build
  (`node scripts/smoke-mcp.mjs --stdio`).

## [3.1.0] - 2026-08-08

Foundation release: MCP SDK v2 + zod 4, and the Cloudflare Worker rebuilt on
the portfolio's hosting template. The tool surface is unchanged — `tools/list`
is semantically identical to 3.0.2 (same names, descriptions, schemas, and
annotations; the advertised JSON Schema dialect changes from draft-07 to
2020-12 because SDK v2 emits schemas natively from zod 4).

### Changed

- **Migrated to MCP SDK v2** (`@modelcontextprotocol/server` ^2.0.0, replacing
  `@modelcontextprotocol/sdk` 1.x). Tools, resources, and prompts now register
  with whole zod schemas (Standard Schema); STDIO is served via `serveStdio`,
  which also answers 2025-era protocol openings, so existing clients keep
  working unchanged.
- **Upgraded zod 3 → 4** (4.4.3). Only internal schema code changed.
- **Node.js floor raised to >= 20** (`engines`) — required by MCP SDK v2. This
  only affects local STDIO installs on Node 18, which is end-of-life.

### Added

- **Worker rebuilt on the Fase 0 hosting template** (`createMcpHandler` +
  Durable Object): the hosted endpoint `https://ibge.sidneybissoli.com/mcp`
  gains a landing page, `/status` (version + deploy metadata), `/metrics`
  (aggregated usage statistics), a per-IP rate limit, and optional Bearer auth.
  Usage statistics are privacy-preserving by construction: event kind, tool
  name, and daily counts only — never tool arguments, results, or user data.
- **Worker test suite** (21 tests: auth, rate limit, usage aggregation, status,
  and the served MCP surface).

## [3.0.2] - 2026-06-21

Supply-chain hardening release (no functional changes).

### Changed

- **Pinned `@modelcontextprotocol/sdk` to `^1.29.0`** (was `^1.0.0`). The
  previous wildcard range let any 1.x resolve into the tree; narrowing it gives
  reproducible installs and a tighter supply-chain surface.

### Security

- **Published with npm provenance attestation** via the GitHub Actions release
  workflow (OIDC / SLSA). Earlier 3.0.x releases were published manually and
  carried no attestation; cutting this release through CI restores provenance,
  which Socket.dev and npm surface as a supply-chain trust signal.

## [3.0.0] - 2026-06-20

Naming consistency, structured output everywhere, and a hosted HTTP transport
(roadmap Phase 2 discoverability).

### Changed (BREAKING)

- **Renamed the `datasaude` tool to `ibge_datasaude`.** All 22 tools now share
  the `ibge_` prefix (the lone exception is gone), which improves naming
  consistency in directories/registries and for tool selection. Update any
  client configuration or calls that referenced `datasaude`. The function,
  schema, and behavior are unchanged — only the registered tool name.

### Added

- **Structured output for every tool.** The 15 catalog/locality/listing tools
  now declare an `outputSchema` and return a typed `structuredContent` payload
  alongside the Markdown (previously only the 7 tabular tools did). All 22 tools
  now expose structured output. Additive and non-breaking — clients that ignore
  `structuredContent` still receive the same Markdown. `malhas`/`malhas_tema`
  expose lightweight metadata only (the geometry stays in the Markdown channel).
- **Hosted HTTP transport.** An optional Cloudflare Worker serves the same
  surface over Streamable HTTP at `https://ibge.sidneybissoli.com/mcp`, declared
  as a `remotes` entry in `server.json` and advertised via
  `/.well-known/mcp/server-card.json`. STDIO remains the default.
- **`SECURITY.md`** (read-only security model + disclosure policy) and **npm
  publish provenance** (`--provenance`) for supply-chain attestation.
- A concise **"Behavior:" line** in every tool description stating it is
  read-only/idempotent, the IBGE API it calls, and its output shape.

### Fixed

- **`ibge_paises` was broken against the live IBGE API.** The code assumed the
  wrong response shapes: `nome` is an object (`{ abreviado }`), country `id` is
  keyed `ISO-3166-1-ALPHA-2/3`, currency `id` is an object, and
  `localizacao.regiao.id` is `{ M49 }`. As a result `tipo="buscar"` threw,
  region filtering always returned empty, and names/codes rendered as
  `[object Object]`/`-`. The `Pais`/`PaisLocalizacao` types and every accessor
  were corrected.
- **`ibge_sidra_metadados`**: the table code is returned as a number by the API;
  it is now coerced to a string so the structured payload validates.
- Repointed the Glama badge to its canonical URL and fixed the dead MseeP badge
  link in both READMEs.

## [2.0.0] - 2026-06-19

Refocus on the project's stated principle — **IBGE specialist, no scope creep
to other sources** — plus the first discoverability work (roadmap Phase 2).

### Removed (BREAKING)

- **The `bcb` tool** (Banco Central do Brasil data) has been removed. It was the
  only non-IBGE data source and contradicted the roadmap's "IBGE specialist"
  scope; dedicated Banco Central MCP servers cover this better. Also removed the
  accompanying `cruzar-ibge-bcb` prompt, the BCB API endpoints in `config.ts`
  (SGS/PTAX/EXPECTATIVAS), the `BCB_API` alias, and the `toBcbDate` helper.
  Tool count: 23 → 22. IPCA/INPC and other price indices remain available via
  `ibge_indicadores` (IBGE is their primary source).

### Added

- **README differentiator** (roadmap 2.1): both READMEs now lead with the
  "live, exact, sourced data vs. just asking an LLM" pitch, with a concrete
  example.
- **Registry metadata / SEO** (roadmap 2.4): value-oriented `package.json`
  description and expanded keywords; `server.json` description aligned and its
  malformed indentation fixed.

### Fixed

- **Accuracy:** removed the claim that the server queries a **DataSUS** API. It
  does not — health indicators are read from IBGE's SIDRA (the `datasaude`
  tool). DataSUS is credited only as the original producer of some stats
  (mortality/births) served via SIDRA. Corrected across README, metadata, the
  `datasaude` tool description, and internal comments.

## [1.10.0] - 2026-06-19

This release completes **Phase 1 (usability)** of the roadmap: structured
output, parameter consistency, reliability, errors that teach, and the MCP
protocol capabilities (resources, prompts, read-only annotations).

### Added

- **MCP resources** (roadmap item 1.6): five reference catalogs exposed as
  readable `ibge://catalogos/*` resources — `ufs`, `regioes`,
  `niveis-territoriais`, `tabelas-sidra`, `biomas` — returning JSON derived from
  `config.ts` (single source of truth). Lets an agent read the lookup tables it
  needs (UF/region codes, SIDRA territorial levels & table codes, biomes)
  without guessing a code or spending a tool round-trip. Lives in
  `src/resources.ts`.
- **MCP prompts** (roadmap item 1.6): three ready-made analysis templates —
  `comparar-municipios`, `perfil-demografico` and `cruzar-ibge-bcb` — that steer
  the model through chaining the right tools, with zod-validated arguments.
  Lives in `src/prompts.ts`.
- **Read-only tool annotations** (roadmap item 1.6): all 23 tools now declare
  `readOnlyHint`/`idempotentHint`/`openWorldHint` (and `destructiveHint: false`)
  via a shared `READ_ONLY` constant, so MCP clients can auto-approve or badge
  them as safe. Completes roadmap item 1.6.
- **Configurable request timeout** (roadmap item 1.4): every upstream request is
  now bounded by an `AbortController` (default 30s), overridable via the
  `IBGE_MCP_TIMEOUT_MS` environment variable or per call. A timed-out request is
  retried and, if it keeps failing, surfaces a clear "Tempo de resposta
  excedido" message instead of hanging indefinitely.
- **Structured output** (roadmap item 1.2). Data tools now declare an
  `outputSchema` and return a typed `structuredContent` payload alongside the
  Markdown text, so agents can consume data without parsing Markdown. Done for
  all seven data tools — `ibge_sidra`, `ibge_censo`, `ibge_indicadores`,
  `datasaude`, `ibge_populacao`, `ibge_comparar` and `ibge_cidades` (registered
  via `server.registerTool`). A reusable pattern lives in `src/structured.ts`
  (`StructuredToolResult` + `toMcpResult`, plus a shared `sidraRecords` helper
  that turns a SIDRA response into typed `colunas`/`registros`); the remaining
  data tools can adopt it the same way.
  - `ibge_sidra` paginates large results (100 rows/page) via a new `pagina`
    input, with continuation guidance in the text channel.
  - **Field selection**: the tabular tools (`ibge_sidra`, `ibge_censo`,
    `ibge_indicadores`, `datasaude`) accept a `campos` input to keep only
    matching columns (accent/case-insensitive), shrinking both the structured
    payload and the Markdown table. Completes roadmap item 1.2.
  - Convention: success returns `structuredContent`; errors return `isError`
    (the SDK skips output validation); an empty result is success-with-empty
    payload, not an error; non-data responses (e.g. `listar` catalogs) return a
    minimal valid payload with the listing in the text channel.
  - Note: `ibge_sidra` `formato="json"` now returns the structured payload as
    JSON (was the raw SIDRA array).

### Changed

- **Errors that teach the right alternative** (roadmap item 1.4): every tool's
  error path now points at the related tool(s) to try next (e.g. `bcb` →
  `ibge_indicadores`, `ibge_municipios` → `ibge_geocodigo`/`ibge_localidade`,
  `ibge_malhas` ↔ `ibge_malhas_tema`), following the disambiguation map. Tools
  with no natural sibling (`ibge_cnae`, `ibge_nomes`, `ibge_paises`) are
  intentionally left without related-tool noise. The "no data vs real failure"
  split (empty result → `ValidationErrors.emptyResult`; real error →
  `parseHttpError`) was verified across all tools. Completes roadmap item 1.4.
- **Server construction extracted** from `index.ts` into a side-effect-free
  `createServer()` in `src/server.ts`; `index.ts` is now a thin STDIO entry.
  This makes the full MCP protocol surface testable end-to-end.
- **Standardized territorial-level (`nivel_territorial`) nomenclature** across
  `ibge_sidra`, `ibge_censo`, `ibge_datasaude` and `ibge_indicadores`. A single
  `territorialLevelHint`/`territorialLevelList` helper in `config.ts` (backed by
  `TERRITORIAL_LEVEL_LABELS`) now generates every level description and error
  suggestion, ending naming drift (e.g. "Grande Região" vs "Região") and the
  inconsistent/incomplete level lists. Each tool now declares the levels it
  actually supports (roadmap item 1.3 — completes 1.3).

- **Unified locality (UF) input** across `ibge_municipios`, `ibge_vizinhos` and
  `ibge_geocodigo`: a state can now be given by sigla (`SP`), name (`São Paulo`,
  accent/case-insensitive) or IBGE code (`35`) interchangeably. New single
  resolver `resolveUf` in `config.ts` is the source of truth; `normalizeUf`
  delegates to it. Removes a sigla-only schema constraint on `ibge_municipios`
  and a duplicated lookup map in `ibge_geocodigo` (roadmap item 1.3).
- **Unified date input format** across all date-taking tools (`bcb`, `ibge_noticias`,
  `ibge_calendario`). All now accept the canonical Brazilian `DD/MM/AAAA` (plus
  `DD-MM-AAAA` and ISO `AAAA-MM-DD`) and convert internally to each upstream API's
  required format. Previously `ibge_noticias`/`ibge_calendario` required the
  ambiguous month-first `MM-DD-AAAA`, which silently produced wrong or empty
  results. New helpers `parseUserDate` / `toBcbDate` / `toIbgeApiDate` in
  `validation.ts` centralize this (roadmap item 1.3).

  Roadmap item 1.3 (parameter consistency) is now complete.

### Tests

- Raised coverage of the priority data tools well past the ≥50% target
  (`sidra` 0→86%, `malhas` 0→95%, `indicadores` 53→87%, `censo` 51→81%, plus
  `datasaude` 16→88%): URL building, table/JSON formatting, number formatting,
  parameter validation, and graceful handling of empty results vs upstream
  failures. Adds a shared `tests/helpers.ts` mock helper (roadmap item 1.5).
- Closed the remaining coverage long tail — every tool is now ≥50%, with the
  `src/tools` directory at ~89% (`cnae`, `geocodigo`, `sidra-tabelas`,
  `noticias`, `comparar`, `paises`, `nomes`, `malhas-tema`, `populacao`,
  `pesquisas`, `vizinhos`, `cidades`, `sidra-metadados`). `cidades`/`paises`
  previously had schema-only tests and now exercise the tool functions. Suite:
  290 → 436 tests, all green.
- Added end-to-end protocol tests (`tests/server.test.ts`) that drive the real
  server over an in-memory transport and client: tool annotations, resource
  listing/reads, and prompt expansion. Plus request-timeout tests
  (`retry.test.ts`/`errors.test.ts`) and related-tools error tests
  (`integration.test.ts`). Suite: 436 → 460 tests.

### Fixed

- `ibge_censo`, `ibge_datasaude` and `ibge_indicadores` now **validate**
  `nivel_territorial` against their supported levels and return a clear
  "Nível territorial inválido" message, instead of forwarding an unsupported
  level straight to the SIDRA API.
- `ibge_calendario` now reads the real IBGE API fields (`data_divulgacao`,
  `nome_produto`): month grouping and the date column previously rendered `NaN`
  because the code referenced non-existent `data_inicio`/`produto` fields.
- Invalid dates now return a clear "Data inválida" message with the accepted
  formats instead of being passed raw to the upstream API.

## [1.9.0] - 2024

### Added

- **Países tool** (`ibge_paises`): Query international country data from IBGE
  - List all countries (UN M49 methodology)
  - Search countries by name
  - Filter by region/continent (Americas, Europe, Africa, Asia, Oceania)
  - Get detailed country information (area, languages, currency, indicators)
- **Cidades tool** (`ibge_cidades`): Query municipal indicators (similar to Cidades@IBGE portal)
  - Municipal panorama with key indicators (population, GDP, HDI, etc.)
  - Historical indicator data over time
  - Research and indicator listing
- **Test suite**: Comprehensive unit tests for paises and cidades tools (36 new tests)
- **Package metadata**: Added homepage and bugs.url fields

### Changed

- All 23 tool descriptions standardized to English for MCP catalog compatibility
- README completely rewritten in English with comprehensive documentation

### Fixed

- Phase 4 tools (ibge_paises, ibge_cidades) now properly registered in main server
- SERVER_VERSION updated to 1.9.0
- Fixed 14 ESLint non-null assertion warnings using nullish coalescing

## [1.8.0] - 2024

### Added

- **LICENSE**: MIT license file
- **.npmignore**: Proper npm package exclusions

### Fixed

- All linter warnings resolved (0 warnings)

## [1.7.0] - 2024

### Added

- **Testing framework**: Vitest with comprehensive test suite
  - 173 unit tests covering validation, cache, errors, retry, and formatters
  - Test coverage configuration (v8 provider)
  - Test timeout settings for network operations

## [1.6.0] - 2024

### Added

- **Retry mechanism**: Exponential backoff for network failures
  - Configurable retry count and delay
  - Custom retry conditions
  - Retry utility for fetch operations

## [1.5.0] - 2024

### Added

- **Centralized validation**: Input validation with descriptive error messages
  - IBGE code validation (regions, states, municipalities, districts)
  - UF normalization (abbreviation to code conversion)
  - Date format validation
  - Period validation (years, ranges, quarters)
  - Territorial level validation
  - CNAE code validation

### Changed

- All tools now use centralized validation

## [1.4.0] - 2024

### Added

- **Centralized error handling**: Consistent error messages across all tools
  - HTTP error parsing with helpful suggestions
  - Validation error formatting
  - Tool-specific error context

### Changed

- All tools now use centralized error handling

## [1.3.0] - 2024

### Added

- **ESLint + Prettier**: Code quality and formatting
  - TypeScript-aware linting rules
  - Consistent code formatting
  - Pre-configured for ES modules

## [1.2.0] - 2024

### Added

- **Performance metrics**: Request tracking and performance monitoring
  - Request duration tracking
  - API endpoint categorization
  - Success/failure statistics
  - Average response times

### Changed

- All tools now report metrics via `withMetrics` wrapper

## [1.1.0] - 2024

### Added

- **Centralized utilities**: Common formatting functions
  - `formatNumber`: Locale-aware number formatting
  - `truncate`: String truncation with ellipsis
  - `createMarkdownTable`: Markdown table generation
  - `buildQueryString`: URL query string construction

### Changed

- All tools migrated to use centralized utilities
- Consistent number and date formatting across all tools

## [1.0.0] - 2024

### Added

- **Cache system**: In-memory caching with TTL
  - Configurable TTL levels (STATIC, MEDIUM, SHORT, REALTIME)
  - Cache key generation with parameter normalization
  - Automatic cache expiration

### Changed

- All tools now use caching for improved performance

## [0.9.0] - 2024

### Added

- **Phase 3 tools**:
  - `ibge_malhas_tematicas`: Thematic meshes (health regions, metropolitan areas)
  - `bcb_inflacao`: Central Bank inflation data (IPCA, IGP-M, INPC)
  - `datasaude`: Health indicators (mortality, life expectancy, sanitation)
  - `ibge_indicadores`: Economic and social indicators (GDP, unemployment, IPCA)

## [0.8.0] - 2024

### Added

- **Phase 2 tools**:
  - `ibge_noticias`: IBGE news and releases
  - `ibge_calendario`: IBGE release calendar
  - `ibge_sidra_metadados`: SIDRA table metadata
  - `ibge_pesquisas`: IBGE research surveys
  - `ibge_sidra_tabelas`: SIDRA table search
  - `ibge_censo`: Census data (2022 and 2010)
  - `ibge_cnae`: CNAE economic activity codes

## [0.7.0] - 2024

### Added

- **Phase 1 tools**:
  - `ibge_estados`: Brazilian states
  - `ibge_municipios`: Municipalities by state
  - `ibge_distritos`: Districts
  - `ibge_localidades`: Localities search
  - `ibge_regioes`: Geographic regions
  - `ibge_sidra`: SIDRA data queries
  - `ibge_nomes`: Name frequency statistics
  - `ibge_ranking_nomes`: Name rankings
  - `ibge_malhas`: Geographic meshes (GeoJSON/TopoJSON)

## [0.1.0] - 2024

### Added

- Initial MCP server setup
- Basic project structure
- TypeScript configuration
- Package configuration

---

For more details on each release, see the [commit history](https://github.com/SidneyBissoli/ibge-br-mcp/commits/main).
