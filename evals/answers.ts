/**
 * Answer eval (layer 4b): one question per tool, asked to a real model through `claude -p` against
 * production, judged by facts the final answer must (and must not) hold — the runner is
 * `@sbissoli/mcp-evals/answers` (`npm run eval:answers`, on the Claude subscription).
 *
 * Every fact was read at the source on 2026-12-02 (the same values the case table in
 * `tests/support/tool-cases.ts` pins). Questions name past, fixed data and ask for something a
 * model cannot answer from memory, so the intended tool has to be called.
 */

import type { AnswerQuestion } from "@sbissoli/mcp-evals/answers";

export type { AnswerQuestion };

export const ANSWER_QUESTIONS: AnswerQuestion[] = [
  // ── Localidades ────────────────────────────────────────────────────────────
  { id: "a-estados", tool: "ibge_estados", question: "Segundo o IBGE, quais são os códigos numéricos das UFs da Região Norte? Liste sigla e código.", mustMatch: [/\b12\b/, /\b16\b/, /\b13\b/, /\b15\b/, /\b11\b/, /\b14\b/, /\b17\b/] },
  { id: "a-municipios", tool: "ibge_municipios", alsoOk: ["ibge_geocodigo"], question: "Quantos municípios o Acre tem segundo o IBGE, e qual o código IBGE de Rio Branco?", mustMatch: [/\b22\b/, /1200401/] },
  { id: "a-localidade", tool: "ibge_localidade", alsoOk: ["ibge_geocodigo"], question: "Qual a mesorregião e a região imediata do município de código IBGE 3550308, e qual o código da mesorregião?", mustMatch: [/Metropolitana de São Paulo/i, /3515/] },
  { id: "a-geocodigo", tool: "ibge_geocodigo", alsoOk: ["ibge_municipios"], question: "Qual é o código IBGE do município de Mâncio Lima, no Acre, e a que mesorregião ele pertence?", mustMatch: [/1200336/, /Vale do Juru[áa]/i] },
  { id: "a-vizinhos", tool: "ibge_vizinhos", question: "Quais municípios estão na mesma mesorregião que Rio Branco (AC)? Quantos são?", mustMatch: [/\b13\b/, /Xapuri/, /Brasil[eé]ia/], mustNotMatch: [/Cruzeiro do Sul/] },
  // ── SIDRA ─────────────────────────────────────────────────────────────────
  { id: "a-sidra", tool: "ibge_sidra", alsoOk: ["ibge_indicadores"], question: "Pela tabela 6579 do SIDRA, qual era a população residente estimada do Distrito Federal em 2021?", mustMatch: [/3[.,\s]?094[.,\s]?325/] },
  { id: "a-sidra_tabelas", tool: "ibge_sidra_tabelas", alsoOk: ["search"], question: "Liste TODAS as tabelas do SIDRA cujo nome contém \"população residente estimada\": quantas são e quais os códigos?", mustMatch: [/6579/, /1182/, /5456/] },
  { id: "a-sidra_metadados", tool: "ibge_sidra_metadados", alsoOk: ["fetch"], question: "Desde que ano a tabela 6579 do SIDRA tem dados, e qual a periodicidade dela?", mustMatch: [/2001/, /anual/i] },
  { id: "a-pesquisas", tool: "ibge_pesquisas", question: "Quais pesquisas da família PNAD o IBGE publica nos agregados do SIDRA? Dê os códigos de cada uma.", mustMatch: [/\bPD\b/, /\bB5\b/, /\bBB\b/, /\bDD\b/] },
  { id: "a-censo", tool: "ibge_censo", alsoOk: ["ibge_sidra"], question: "Quantos habitantes o Distrito Federal tinha no Censo 2022?", mustMatch: [/2[.,\s]?817[.,\s]?381/] },
  { id: "a-indicadores", tool: "ibge_indicadores", alsoOk: ["ibge_sidra"], question: "Qual foi a variação do IPCA (índice geral) em janeiro de 2023, segundo o IBGE?", mustMatch: [/0[,.]53/] },
  { id: "a-datasaude", tool: "ibge_datasaude", alsoOk: ["ibge_sidra"], question: "Qual a esperança de vida ao nascer projetada pelo IBGE para o Brasil em 2030?", mustMatch: [/78[,.]64/, /proje/i] },
  { id: "a-comparar", tool: "ibge_comparar", alsoOk: ["ibge_sidra", "ibge_cidades"], question: "Compare a área territorial (em km², dado de 2022) dos municípios de São Paulo e do Rio de Janeiro.", mustMatch: [/1[.,]?521/, /1[.,]?200/] },
  // ── Outras APIs ───────────────────────────────────────────────────────────
  { id: "a-nomes", tool: "ibge_nomes", question: "Segundo o Censo 2010 do IBGE, quantas pessoas se chamam Sidney no Brasil e em que década o nome foi mais registrado?", mustMatch: [/45[.,\s]?889/, /1970/] },
  { id: "a-noticias", tool: "ibge_noticias", question: "Quantas notícias da Agência IBGE sobre o censo foram publicadas entre 1º e 31 de março de 2023? Cite o título de uma.", mustMatch: [/\b7\b|sete/i] },
  { id: "a-calendario", tool: "ibge_calendario", question: "Que divulgações o IBGE fez entre 1º e 5 de março de 2023, segundo o calendário de divulgações?", mustMatch: [/Contas Nacionais Trimestrais/i, /Pre[çc]os ao Produtor/i] },
  { id: "a-cnae", tool: "ibge_cnae", question: "O que é a subclasse CNAE 6201-5/01 e a que seção ela pertence?", mustMatch: [/programas de computador sob encomenda/i, /\bJ\b|Informa[çc][ãa]o e Comunica[çc][ãa]o/i] },
  { id: "a-malhas", tool: "ibge_malhas", question: "Me dê a URL da malha geográfica (GeoJSON) do Distrito Federal na API do IBGE, em qualidade mínima.", mustMatch: [/servicodados\.ibge\.gov\.br\/api\/v3\/malhas\/estados\/53/] },
  { id: "a-malhas_tema", tool: "ibge_malhas_tema", question: "Qual a área, em km², da Amazônia Legal segundo o recorte geográfico do IBGE?", mustMatch: [/5[.,\s]?015[.,\s]?0\d\d|5[,.]0[12] milh/i] },
  { id: "a-paises", tool: "ibge_paises", question: "Qual o código M49 e a área total do Brasil segundo a API de países do IBGE?", mustMatch: [/\b76\b/, /8[.,\s]?509[.,\s]?360/] },
  { id: "a-cidades", tool: "ibge_cidades", question: "Pelo panorama do Cidades@ do IBGE, qual a população estimada mais recente de São Paulo (SP) e de que ano ela é?", mustMatch: [/1[12][.,\s]?\d{3}[.,\s]?\d{3}/, /20\d\d/] },
  // ── Deep Research ─────────────────────────────────────────────────────────
  { id: "a-search", tool: "search", alsoOk: ["ibge_indicadores", "ibge_sidra_tabelas"], question: "Use a busca do servidor do IBGE (search) para achar documentos sobre o IPCA e diga qual é o primeiro resultado e a URL dele.", mustMatch: [/IPCA/, /sidra\.ibge\.gov\.br\/tabela\/7060/] },
  { id: "a-fetch", tool: "fetch", alsoOk: ["ibge_sidra_metadados"], question: "Abra o documento de id sidra:6579 (com a ferramenta fetch) e diga de que pesquisa é essa tabela e qual o nome dela.", mustMatch: [/Estimativas de Popula[çc][ãa]o/i, /Popula[çc][ãa]o residente estimada/i] },
];
