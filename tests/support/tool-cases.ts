/**
 * ONE content-checked case per tool — the single table behind three of the four test layers
 * (portfolio plan of 2026-11-29, here since 2026-12-02; until then the deploy smoke called a
 * handful of the 23 tools and the per-tool tests ran on hand-written mocks):
 *
 *  - layer 1, coverage guard (`tests/tool-coverage.test.ts`): every tool in `tools/list` has a
 *    case here, a recording, a tool-selection query and an answer-eval question;
 *  - layer 2, live (`tests/live/tools-live.live.test.ts`): each case against the real IBGE APIs
 *    — red there and green in replay = the SOURCE changed;
 *  - layer 3, replay (`tests/tools/tool-replay.test.ts`): each case inside `npm test` against the
 *    source's RECORDED answer (`tests/fixtures/tools/<id>.json[.gz]`, written only by
 *    `scripts/record-tool-fixtures.ts`) — red there = OUR code.
 *
 * The `check` asserts CONTENT a reader would rely on (the code, the value, the name, the absence
 * of a wrong answer), never just "no isError". Arguments are FIXED and in the past wherever the
 * source allows (Censo 2022, IPCA of Jan/2023, news of Mar/2023); where it only publishes the
 * present (Cidades@ panorama), the check asserts the SHAPE of the content, not a value that moves.
 *
 * The probe that chose these arguments (2026-12-02) found five defects before a single case was
 * written — vizinhos by code prefix, PNAD not found, empty period unexplained, and the two
 * projection indicators that never returned a value (5.11.1, 5.11.2). Several checks below guard
 * exactly those.
 *
 * Checks use `node:assert/strict` (not vitest's `expect`) so the recorder can import this table
 * outside vitest.
 */

import assert from "node:assert/strict";
import { algum, contem, todos, type CasoDeTool, type Json } from "@sbissoli/mcp-tool-tests";

export type Fonte =
  | "localidades"
  | "agregados"
  | "nomes"
  | "noticias"
  | "calendario"
  | "malhas"
  | "geoservicos"
  | "cnae"
  | "paises"
  | "cidades";

export type ToolCase = CasoDeTool<Fonte>;

const num = (v: Json): number => Number(String(v).replace(",", "."));

export const TOOL_CASES: ToolCase[] = [
  // ── Localidades ──────────────────────────────────────────────────────────
  {
    id: "estados-norte",
    tool: "ibge_estados",
    args: { regiao: "N" },
    fontes: ["localidades"],
    protege: "os 7 estados da Região Norte, e só eles",
    check: (s) => {
      assert.equal(s.total, 7);
      assert.deepEqual(s.estados.map((e: Json) => e.sigla).sort(), ["AC", "AM", "AP", "PA", "RO", "RR", "TO"]);
      todos(s.estados, (e: Json) => e.regiao === "Norte", "todos da Região Norte");
    },
  },
  {
    id: "municipios-ac",
    tool: "ibge_municipios",
    args: { uf: "AC" },
    fontes: ["localidades"],
    protege: "os 22 municípios do Acre, Rio Branco = 1200401",
    check: (s) => {
      assert.equal(s.total, 22);
      assert.equal(s.municipios.length, 22);
      algum(s.municipios, (m: Json) => m.id === 1200401 && m.nome === "Rio Branco", "Rio Branco 1200401");
      todos(s.municipios, (m: Json) => String(m.id).startsWith("12"), "todos com código do AC");
    },
  },
  {
    id: "localidade-sao-paulo",
    tool: "ibge_localidade",
    args: { codigo: 3550308, tipo: "municipio" },
    fontes: ["localidades"],
    protege: "São Paulo: mesorregião Metropolitana (3515), UF SP, Sudeste",
    check: (s) => {
      assert.equal(s.nome, "São Paulo");
      assert.equal(s.mesorregiao.id, 3515);
      assert.equal(s.estado.sigla, "SP");
      assert.equal(s.regiao.sigla, "SE");
    },
  },
  {
    id: "geocodigo-sao-paulo",
    tool: "ibge_geocodigo",
    args: { codigo: "3550308" },
    fontes: ["localidades"],
    protege: "hierarquia de São Paulo e o código SIDRA de 6 dígitos (355030)",
    check: (s) => {
      assert.equal(s.nome, "São Paulo");
      assert.equal(s.codigoSidra, "355030");
      algum(s.hierarquia, (h: Json) => h.nivel === "UF" && h.codigo === 35, "UF 35");
      algum(s.hierarquia, (h: Json) => h.codigo === 3515, "mesorregião 3515");
    },
  },
  {
    id: "vizinhos-rio-branco",
    tool: "ibge_vizinhos",
    args: { municipio: "Rio Branco", uf: "AC" },
    fontes: ["localidades", "malhas"],
    protege: "os 13 da mesorregião Vale do Acre — nenhum do Vale do Juruá (defeito até 5.11.0)",
    check: (s, t) => {
      assert.equal(s.municipio.codigo, "1200401");
      assert.equal(s.total, 13);
      const nomes = s.vizinhos.map((v: Json) => v.nome);
      for (const n of ["Xapuri", "Brasiléia", "Sena Madureira", "Porto Acre"]) assert.ok(nomes.includes(n), n);
      for (const n of ["Cruzeiro do Sul", "Mâncio Lima", "Feijó", "Tarauacá"]) assert.ok(!nomes.includes(n), `${n} é do Vale do Juruá`);
      contem(t, "mesma mesorregião", "texto");
    },
  },
  // ── Agregados (SIDRA) ────────────────────────────────────────────────────
  {
    id: "sidra-6579-df-2021",
    tool: "ibge_sidra",
    args: { tabela: "6579", nivel_territorial: "3", localidades: "53", periodos: "2021", formato: "json" },
    fontes: ["agregados"],
    protege: "população estimada do DF em 2021 = 3.094.325",
    check: (s) => {
      assert.equal(s.totalRegistros, 1);
      assert.equal(s.registros[0].Valor, "3094325");
      assert.equal(s.registros[0]["Unidade da Federação"], "Distrito Federal");
    },
  },
  {
    id: "sidra_tabelas-pop-estimada",
    tool: "ibge_sidra_tabelas",
    args: { busca: "população residente estimada", limite: 5 },
    fontes: ["agregados"],
    protege: "a busca acha a tabela 6579 (Estimativas de População)",
    check: (s) => {
      algum(s.tabelas, (t: Json) => t.codigo === "6579" && /Estimativas de População/.test(t.pesquisa), "6579");
    },
  },
  {
    id: "sidra_metadados-6579",
    tool: "ibge_sidra_metadados",
    args: { tabela: "6579" },
    fontes: ["agregados"],
    protege: "6579 é anual desde 2001, tem município (N6) e a variável 9324",
    check: (s) => {
      assert.equal(s.periodicidade.frequencia, "anual");
      assert.equal(s.periodicidade.inicio, 2001);
      algum(s.niveisTerritoriais, (n: Json) => n.codigo === "N6", "nível N6");
      algum(s.variaveis, (v: Json) => v.id === 9324, "variável 9324");
    },
  },
  {
    id: "pesquisas-pnad",
    tool: "ibge_pesquisas",
    args: { busca: "PNAD" },
    fontes: ["agregados"],
    protege: "a sigla PNAD acha a PNAD e as três Contínuas (não achava até 5.11.0)",
    check: (s) => {
      assert.deepEqual(s.pesquisas.map((p: Json) => p.id).sort(), ["B5", "BB", "DD", "PD"]);
    },
  },
  {
    id: "censo-2022-df",
    tool: "ibge_censo",
    args: { ano: "2022", tema: "populacao", nivel_territorial: "3", localidades: "53", formato: "json" },
    fontes: ["agregados"],
    protege: "Censo 2022: DF tem 2.817.381 residentes",
    check: (s) => {
      assert.equal(s.tabela, "9514");
      algum(s.registros, (r: Json) => r.Valor === "2817381" && r.Sexo === "Total", "2.817.381 (total)");
    },
  },
  {
    id: "indicadores-ipca-2023-01",
    tool: "ibge_indicadores",
    args: { indicador: "ipca", periodos: "202301", formato: "json" },
    fontes: ["agregados"],
    protege: "IPCA de janeiro de 2023 = 0,53% (índice geral)",
    check: (s) => {
      assert.equal(s.tabela, "7060");
      assert.equal(s.registros.length, 1);
      assert.equal(s.registros[0].Valor, "0.53");
      assert.equal(s.registros[0]["Mês (Código)"], "202301");
    },
  },
  {
    id: "datasaude-esperanca-2030",
    tool: "ibge_datasaude",
    args: { indicador: "esperanca_vida", periodo: "2030", formato: "json" },
    fontes: ["agregados"],
    protege: "esperança de vida projetada para 2030 = 78,64 anos, com aviso de projeção (vinha '..' até 5.11.1)",
    check: (s, t) => {
      assert.equal(s.registros.length, 1);
      assert.equal(s.registros[0].Valor, "78.64");
      assert.equal(s.registros[0]["Ano (2)"], "2030");
      assert.equal(s.registros[0]["Variável (Código)"], "2503");
      contem(t, "Projeção, não dado observado", "texto");
    },
  },
  {
    id: "comparar-area-sp-rj",
    tool: "ibge_comparar",
    args: { localidades: "3550308,3304557", indicador: "area", formato: "json" },
    fontes: ["agregados"],
    protege: "área de São Paulo (1.521,202 km²) maior que a do Rio (1.200,329 km²)",
    check: (s) => {
      const sp = s.localidades.find((l: Json) => l.codigo === "3550308");
      const rj = s.localidades.find((l: Json) => l.codigo === "3304557");
      assert.equal(num(sp?.valor), 1521.202);
      assert.equal(num(rj?.valor), 1200.329);
      assert.equal(s.estatisticas.maior, 1521.202);
    },
  },
  // ── Outras APIs ──────────────────────────────────────────────────────────
  {
    id: "nomes-sidney",
    tool: "ibge_nomes",
    args: { tipo: "frequencia", nomes: "Sidney" },
    fontes: ["nomes"],
    protege: "Sidney: 45.889 registros no Censo 2010, pico na década de 1970",
    check: (s) => {
      const f = s.frequencia[0];
      assert.equal(f.nome, "SIDNEY");
      assert.equal(f.total, 45889);
      const pico = [...f.periodos].sort((a: Json, b: Json) => b.frequencia - a.frequencia)[0];
      assert.equal(pico.periodo, "[1970,1980[");
    },
  },
  {
    id: "noticias-censo-mar-2023",
    tool: "ibge_noticias",
    args: { busca: "censo", de: "01-03-2023", ate: "31-03-2023", quantidade: 3 },
    fontes: ["noticias"],
    protege: "7 notícias sobre censo em março de 2023, todas datadas no mês",
    check: (s) => {
      assert.equal(s.total, 7);
      assert.equal(s.noticias.length, 3);
      todos(s.noticias, (n: Json) => /\/03\/2023/.test(n.dataPublicacao), "datadas em março de 2023");
      todos(s.noticias, (n: Json) => /agenciadenoticias\.ibge\.gov\.br/.test(n.link), "link da Agência");
    },
  },
  {
    id: "calendario-mar-2023",
    tool: "ibge_calendario",
    args: { de: "01-03-2023", ate: "05-03-2023", quantidade: 5 },
    fontes: ["calendario"],
    protege: "02/03/2023 Contas Nacionais Trimestrais e 03/03/2023 IPP",
    check: (s) => {
      assert.equal(s.total, 2);
      algum(s.eventos, (e: Json) => /Contas Nacionais Trimestrais/.test(e.produto) && e.dataDivulgacao.startsWith("02/03/2023"), "SCNT em 02/03");
      algum(s.eventos, (e: Json) => /Preços ao Produtor/.test(e.produto) && e.dataDivulgacao.startsWith("03/03/2023"), "IPP em 03/03");
    },
  },
  {
    id: "calendario-ipca-2024",
    tool: "ibge_calendario",
    args: { produto: "IPCA", de: "01/01/2024", ate: "31/12/2024" },
    fontes: ["calendario"],
    protege: "as 12 divulgações do IPCA em 2024, a mais recente primeiro, e só elas (até a 6.3.0 o filtro era ignorado e vinha o calendário inteiro)",
    check: (s) => {
      assert.equal(s.total, 12);
      assert.equal(s.eventos[0].dataDivulgacao.slice(3, 10), "12/2024");
      todos(s.eventos, (e: Json) => e.produto === "Índice Nacional de Preços ao Consumidor Amplo", "só o IPCA");
    },
  },
  {
    id: "calendario-pnad-2024",
    tool: "ibge_calendario",
    args: { produto: "PNAD", de: "01/01/2024", ate: "31/12/2024", quantidade: 100 },
    fontes: ["calendario"],
    protege: "vários produtos: cada evento inteiro e todos eles (com vários códigos a fonte agrupa e mistura título e data)",
    check: (s) => {
      assert.equal(s.eventos.length, s.total, "todos os eventos, não um por produto");
      const mensais = s.eventos.filter((e: Json) => /Contínua Mensal/.test(e.titulo));
      assert.equal(mensais.length, 12);
      todos(s.eventos, (e: Json) => e.dataDivulgacao.slice(6, 10) === "2024", "datas de 2024");
    },
  },
  {
    id: "calendario-abate-2025",
    tool: "ibge_calendario",
    args: { produto: "abate", de: "01/01/2025", ate: "31/12/2025" },
    fontes: ["calendario"],
    protege: "as divulgações do abate, cujos produtos o catálogo do IBGE não lista",
    check: (s) => {
      assert.ok(s.total >= 4, `pelo menos uma por trimestre, veio ${s.total}`);
      assert.equal(s.eventos.length, Math.min(s.total, 20));
      todos(s.eventos, (e: Json) => /Abate de Animais/.test(e.produto), "só o abate");
    },
  },
  {
    id: "cnae-6201501",
    tool: "ibge_cnae",
    args: { codigo: "6201-5/01" },
    fontes: ["cnae"],
    protege: "6201-5/01 = desenvolvimento de software sob encomenda, seção J",
    check: (s) => {
      assert.equal(s.codigo.id, "6201501");
      assert.equal(s.codigo.nivel, "subclasse");
      contem(s.codigo.descricao, "PROGRAMAS DE COMPUTADOR SOB ENCOMENDA", "descrição");
      algum(s.codigo.hierarquia, (h: Json) => h.id === "J", "seção J");
    },
  },
  {
    id: "malhas-df",
    tool: "ibge_malhas",
    args: { localidade: "53", qualidade: "minima" },
    fontes: ["malhas"],
    protege: "a malha do DF é UMA feição com codarea 53",
    check: (s, t) => {
      assert.equal(s.localidade, "53");
      contem(s.url, "/malhas/estados/53", "url");
      contem(t, "**Número de features** | 1", "texto");
      contem(t, '"codarea": "53"', "GeoJSON");
    },
  },
  {
    id: "malhas_tema-amazonia-legal",
    tool: "ibge_malhas_tema",
    args: { tema: "amazonia_legal", limite: 5 },
    fontes: ["geoservicos"],
    protege: "Amazônia Legal: uma feição de ~5,02 milhões de km², sem geometria na resposta",
    check: (s, t) => {
      assert.equal(s.feicoes, 1);
      const a = num(s.registros[0].area_km2);
      assert.ok(a > 5_000_000 && a < 5_030_000, `área ${a}`);
      contem(s.url_geometria, "geoservicos.ibge.gov.br", "url_geometria");
      assert.ok(!t.includes('"coordinates"'), "não traz a geometria");
    },
  },
  {
    id: "paises-brasil",
    tool: "ibge_paises",
    args: { tipo: "detalhes", pais: "BR" },
    fontes: ["paises"],
    protege: "Brasil: M49 76, BRA, área 8.509.360,85 km², português",
    check: (s) => {
      assert.equal(s.pais.m49, 76);
      assert.equal(s.pais.isoAlpha3, "BRA");
      assert.equal(s.pais.areaTotalKm2, 8509360.85);
      assert.ok(s.pais.linguas.includes("português"));
    },
  },
  {
    id: "cidades-panorama-sp",
    tool: "ibge_cidades",
    args: { tipo: "panorama", municipio: "3550308" },
    fontes: ["cidades"],
    protege: "panorama de São Paulo: população estimada acima de 11 milhões, com ano",
    check: (s) => {
      assert.equal(s.nome, "São Paulo (SP)");
      const pop = s.indicadores.find((i: Json) => i.nome === "População estimada");
      assert.ok(pop, "População estimada");
      const n = Number(String(pop.valor).replace(/\D/g, ""));
      assert.ok(n > 11_000_000 && n < 13_000_000, `população ${n}`);
      assert.match(String(pop.ano), /^20\d\d$/);
    },
  },
  {
    id: "cidades-panorama-bh",
    tool: "ibge_cidades",
    args: { tipo: "panorama", municipio: "3106200" },
    fontes: ["cidades", "agregados"],
    protege: "o painel inteiro: os 8 indicadores, com IDH e a densidade do Censo 2022 (até a 6.3.2 faltavam três e a densidade era a de 2010)",
    check: (s) => {
      assert.equal(s.indicadores.length, 8, s.indicadores.map((i: Json) => i.nome).join(", "));
      const de = (nome: string) => s.indicadores.find((i: Json) => i.nome.startsWith(nome));
      assert.deepEqual(de("Densidade"), { nome: "Densidade demográfica", valor: "6.988,18 hab/km²", ano: "2022" });
      assert.deepEqual(de("IDH"), { nome: "IDH Municipal", valor: "0,81", ano: "2010" });
      assert.match(de("Taxa de escolarização").valor, /^9\d(,\d)?%$/);
      assert.match(de("Salário médio").valor, /^\d(,\d)? salários mínimos$/);
    },
  },
  {
    id: "cidades-densidade-bh",
    tool: "ibge_cidades",
    args: { tipo: "historico", municipio: "3106200", indicador: "densidade" },
    fontes: ["cidades", "agregados"],
    protege: "a densidade dos dois censos, 2022 (SIDRA 4714) e 2010",
    check: (s) => {
      assert.deepEqual(s.indicadores.map((i: Json) => [i.ano, i.valor]), [["2022", "6988.18"], ["2010", "7167.00"]]);
    },
  },
  {
    id: "cidades-despesas-bh",
    tool: "ibge_cidades",
    args: { tipo: "historico", municipio: "3106200", indicador: "despesas" },
    fontes: ["cidades"],
    protege: "despesas empenhadas (até a 6.3.2 vinha a receita de capital, ~1% do valor)",
    check: (s) => {
      const de2023 = s.indicadores.find((i: Json) => i.ano === "2023");
      assert.ok(Number(de2023.valor) > 16e9 && Number(de2023.valor) < 18e9, de2023.valor);
    },
  },
  {
    id: "cidades-salario-bh",
    tool: "ibge_cidades",
    args: { tipo: "historico", municipio: "3106200", indicador: "salario_medio" },
    fontes: ["cidades"],
    protege: "salário médio em salários mínimos, com a série antiga nomeada à parte (quebra do CEMPRE em 2022)",
    check: (s) => {
      const de = (ano: string) => s.indicadores.find((i: Json) => i.ano === ano);
      assert.equal(de("2022").valor, "3.4");
      assert.equal(de("2021").valor, "3.5");
      assert.notEqual(de("2021").nome, de("2022").nome);
    },
  },
  // ── Deep Research ────────────────────────────────────────────────────────
  {
    id: "search-ipca",
    tool: "search",
    args: { query: "IPCA" },
    fontes: ["agregados"],
    protege: "IPCA acha o indicador ipca no topo, com URL pública do SIDRA",
    check: (s) => {
      assert.equal(s.results[0].id, "ind:ipca");
      todos(s.results, (r: Json) => /^https:\/\/sidra\.ibge\.gov\.br\//.test(r.url), "URL pública do SIDRA");
    },
  },
  {
    id: "fetch-sidra-6579",
    tool: "fetch",
    args: { id: "sidra:6579" },
    fontes: ["agregados"],
    protege: "o documento da 6579 traz os metadados da tabela",
    check: (s) => {
      assert.equal(s.id, "sidra:6579");
      contem(s.title, "População residente estimada", "title");
      contem(s.text, "Estimativas de População", "text");
      assert.equal(s.url, "https://sidra.ibge.gov.br/tabela/6579");
    },
  },
];
