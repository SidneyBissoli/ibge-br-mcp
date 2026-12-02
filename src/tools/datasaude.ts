import { z } from "zod";
import { IBGE_API } from "../types.js";
import { CACHE_TTL, cacheKey, cachedFetch } from "../cache.js";
import { fetchSidra } from "../sidra-agregados.js";
import { porQueVazio, provenienciaDoVazio } from "./sidra.js";
import { withMetrics } from "../metrics.js";
import { createMarkdownTable } from "../utils/index.js";
import { ValidationErrors, erroDoCatch, erroContrato, erroComClasse } from "../errors.js";
import { territorialLevelHint, territorialLevelList } from "../config.js";
import {
  type StructuredToolResult,
  sidraRecords,
  sidraUnidades,
  notaUnidadesRemovidas,
  unidadesSidraSchema,
  selectSidraColumns,
  formatarCelulaSidra,
} from "../structured.js";
import {
  extrairPeriodoSidra,
  NOTA_DERIVACAO_ESTATISTICAS,
  provenienciaIbge,
  type Provenance,
} from "../provenance.js";
import {
  agruparPorParam,
  estatisticasBlocoSchema,
  estatisticasParam,
  estatisticasSidra,
  topNParam,
  TOP_N_DEFAULT,
} from "../stats.js";

// Health data is published by SIDRA down to the municipality level.
const DATASAUDE_NIVEIS = ["1", "2", "3", "6"];

// Health indicators available via IBGE SIDRA
export const INDICADORES_SAUDE: Record<
  string,
  {
    tabela: string;
    variaveis?: string;
    /**
     * The table's period is the projection EDITION and the projected year is a classification
     * (table 7362: period 2018, classification 1933 "Ano" = 2000…2060). Without the
     * classification the API answers ".." for every cell: until 2026-12-02 both indicators
     * below never returned a value, and each returned both variables.
     */
    anoProjetado?: { classificacao: string; edicao: string };
    nome: string;
    descricao: string;
    fonte: string;
  }
> = {
  mortalidade_infantil: {
    tabela: "7362",
    variaveis: "1940",
    anoProjetado: { classificacao: "1933", edicao: "2018" },
    nome: "Mortalidade Infantil",
    descricao: "Taxa de mortalidade infantil (por mil nascidos vivos), projetada",
    fonte: "IBGE - Projeções da População (edição 2018)",
  },
  esperanca_vida: {
    tabela: "7362",
    variaveis: "2503",
    anoProjetado: { classificacao: "1933", edicao: "2018" },
    nome: "Esperança de Vida",
    descricao: "Esperança de vida ao nascer, projetada",
    fonte: "IBGE - Projeções da População (edição 2018)",
  },
  nascidos_vivos: {
    tabela: "2612",
    nome: "Nascidos Vivos",
    descricao: "Nascidos vivos por local de residência da mãe",
    fonte: "IBGE - Estatísticas do Registro Civil",
  },
  obitos: {
    tabela: "2681",
    nome: "Óbitos",
    descricao: "Óbitos por local de residência",
    fonte: "IBGE - Estatísticas do Registro Civil",
  },
  fecundidade: {
    tabela: "3727",
    nome: "Taxa de Fecundidade",
    descricao: "Taxa de fecundidade total",
    fonte: "IBGE - Indicadores de Desenvolvimento Sustentável",
  },
  saneamento_agua: {
    tabela: "1395",
    nome: "Abastecimento de Água",
    descricao: "Domicílios por forma de abastecimento de água",
    fonte: "IBGE - Censo Demográfico / PNAD",
  },
  saneamento_esgoto: {
    tabela: "6805",
    nome: "Esgotamento Sanitário",
    descricao: "Domicílios por tipo de esgotamento sanitário",
    fonte: "IBGE - Censo Demográfico 2022",
  },
  plano_saude: {
    tabela: "4938",
    nome: "Cobertura de Plano de Saúde",
    descricao: "Pessoas que tinham algum plano de saúde (médico ou odontológico)",
    fonte: "IBGE - PNS",
  },
  autoavaliacao_saude: {
    tabela: "4751",
    nome: "Autoavaliação de Saúde",
    descricao: "Pessoas de 18 anos ou mais com autoavaliação de saúde boa ou muito boa",
    fonte: "IBGE - PNS",
  },
};

// Schema for the tool input
export const datasaudeSchema = z.object({
  indicador: z.string().describe(`Indicador de saúde. Disponíveis:
- mortalidade_infantil: Taxa de mortalidade infantil
- esperanca_vida: Esperança de vida ao nascer
- nascidos_vivos: Nascidos vivos
- obitos: Óbitos por local de residência
- fecundidade: Taxa de fecundidade
- saneamento_agua: Abastecimento de água
- saneamento_esgoto: Esgotamento sanitário
- plano_saude: Cobertura de plano de saúde
- listar: Lista indicadores disponíveis`),
  nivel_territorial: z
    .string()
    .optional()
    .default("1")
    .describe(territorialLevelHint(DATASAUDE_NIVEIS)),
  localidade: z.string().optional().default("all").describe("Código da localidade ou 'all'"),
  periodo: z
    .string()
    .optional()
    .default("last")
    .describe(
      "Período: 'last', 'all', ou ano específico. Em mortalidade_infantil e esperanca_vida é o ano PROJETADO (2000 a 2060, projeções de 2018; 'last' = o ano corrente; aceita lista '2020,2030')"
    ),
  formato: z.enum(["tabela", "json"]).optional().default("tabela").describe("Formato de saída"),
  campos: z
    .string()
    .optional()
    .describe(
      "Selecionar apenas algumas colunas por rótulo, separadas por vírgula (ex: 'Valor,Ano'). Reduz o volume da resposta."
    ),
  estatisticas: estatisticasParam,
  agruparPor: agruparPorParam,
  topN: topNParam,
});

export type DatasaudeInput = z.infer<typeof datasaudeSchema>;

/** Structured output payload (validated against this schema by the MCP SDK). */
export const datasaudeOutputSchema = z.object({
  indicador: z.string().optional().describe("Chave do indicador de saúde consultado"),
  nome: z.string().optional().describe("Nome do indicador"),
  fonte: z.string().optional().describe("Fonte do dado"),
  totalRegistros: z.number().describe("Total de registros de dados"),
  colunas: z.array(z.string()).describe("Rótulos das colunas, na ordem"),
  registros: z
    .array(z.record(z.string(), z.string()))
    .describe("Registros: cada um mapeia rótulo da coluna -> valor"),
  unidades: unidadesSidraSchema,
  estatisticas: estatisticasBlocoSchema.optional(),
});

/** Minimal valid payload for non-data success responses (e.g. the indicator catalog). */
function emptyMeta(): Record<string, unknown> {
  return { totalRegistros: 0, colunas: [], registros: [], unidades: [] };
}

/**
 * Fetches Brazilian health indicators from IBGE's SIDRA (some are originally
 * produced by DataSUS, e.g. mortality/births, but are read here via SIDRA).
 */
export async function ibgeDatasaude(input: DatasaudeInput): Promise<StructuredToolResult> {
  return withMetrics("ibge_datasaude", "sidra", async () => {
    // List indicators (catalog in the text channel)
    if (input.indicador === "listar") {
      return {
        markdown: listHealthIndicators(),
        structured: emptyMeta(),
        // Static catalog maintained in code — no upstream fetch (no cache key/dataset).
        provenance: provenienciaIbge({
          fonte: "SIDRA",
          url: IBGE_API.AGREGADOS,
          pesquisa: "catálogo de indicadores de saúde mantido pelo servidor",
        }),
      };
    }

    const indicadorInfo = INDICADORES_SAUDE[input.indicador.toLowerCase()];

    if (!indicadorInfo) {
      return erroContrato(
        `Indicador "${input.indicador}" não encontrado.\n\n` +
          `Use indicador="listar" para ver indicadores disponíveis.`
      );
    }

    const nivel = input.nivel_territorial ?? "1";
    if (!DATASAUDE_NIVEIS.includes(nivel)) {
      return erroContrato(
        ValidationErrors.invalidTerritory(
          nivel,
          "ibge_datasaude",
          territorialLevelList(DATASAUDE_NIVEIS)
        )
      );
    }

    const meta = {
      indicador: input.indicador.toLowerCase(),
      nome: indicadorInfo.nome,
      fonte: indicadorInfo.fonte,
    };

    try {
      // Projection tables: the requested period is the projected YEAR (a classification); the
      // table's own period is the edition.
      let classificacao: string | undefined;
      let notaProjecao = "";
      if (indicadorInfo.anoProjetado) {
        const r = await anosProjetados(
          indicadorInfo.tabela,
          indicadorInfo.anoProjetado.classificacao,
          input.periodo ?? "last"
        );
        if (!r.ok) return erroContrato(r.erro);
        classificacao = `${indicadorInfo.anoProjetado.classificacao}/${r.categorias}`;
        notaProjecao =
          `> **Projeção, não dado observado:** edição ${indicadorInfo.anoProjetado.edicao} das ` +
          `Projeções da População do IBGE, ano projetado ${r.rotulo}.\n\n`;
      }

      // Build SIDRA query
      const caminho = buildSidraPath(
        indicadorInfo.tabela,
        nivel,
        input.localidade ?? "all",
        indicadorInfo.anoProjetado ? "last" : (input.periodo ?? "last"),
        indicadorInfo.variaveis,
        classificacao
      );

      // Pela API de Agregados v3 (ver src/sidra-agregados.ts), cache curto.
      // Até 5.0.0 a falha era refeita sem cache, na mesma URL: repetia o mesmo
      // erro e jogava fora a frase da fonte. Agora o erro sobe inteiro para
      // parseHttpError, que é quem sabe dizer qual parâmetro ela recusou.
      const {
        url,
        chaveCache: key,
        data,
      } = await fetchSidra<SidraData[]>(caminho, CACHE_TTL.SHORT);

      const pesquisa = `SIDRA, Tabela ${indicadorInfo.tabela} (${indicadorInfo.nome})`;
      const proveniencia = (opts?: {
        dataVintage?: string | null;
        derivado?: { nota: string };
      }): Provenance =>
        provenienciaIbge({
          fonte: "SIDRA",
          url,
          chaveCache: key,
          pesquisa,
          dataset: indicadorInfo.tabela,
          ...opts,
        });

      // The SIDRA answers "no data" with the header row and nothing else: `data.length === 1`
      // passed the old guard and went out as an empty table with no explanation (2026-12-02:
      // esperanca_vida, periodo 2020 — table 7362 only publishes 2018).
      if (!data || sidraRecords(data).registros.length === 0) {
        const motivo = await porQueVazio(indicadorInfo.tabela, input.periodo ?? "last");
        return {
          markdown: motivo?.texto ?? `Nenhum dado encontrado para ${indicadorInfo.nome}.`,
          structured: { ...meta, ...sidraRecords(data ?? []), unidades: sidraUnidades(data ?? []) },
          provenance: motivo
            ? provenienciaDoVazio(
                { url, chaveCache: key, pesquisa, dataset: indicadorInfo.tabela },
                motivo
              )
            : proveniencia(),
        };
      }

      // Reference period from the FULL result, before field selection/truncation.
      const completo = sidraRecords(data);
      const dataVintage = extrairPeriodoSidra(completo.colunas, completo.registros);

      // Statistics mode (D2): full distribution over ALL data rows, before any
      // truncation or field selection — `campos`/`formato` are ignored.
      if (input.estatisticas) {
        let cabecalho = `## ${indicadorInfo.nome}\n\n`;
        cabecalho += `**Descrição:** ${indicadorInfo.descricao}\n`;
        cabecalho += `**Fonte:** ${indicadorInfo.fonte}\n\n`;
        cabecalho += notaProjecao;

        const dados = sidraRecords(data);
        const resultado = estatisticasSidra(dados, {
          agruparPor: input.agruparPor,
          topN: input.topN ?? TOP_N_DEFAULT,
        });
        if (!resultado.ok) {
          return erroComClasse(cabecalho + resultado.erro, resultado.classe);
        }
        return {
          markdown: cabecalho + resultado.markdown,
          structured: {
            ...meta,
            totalRegistros: dados.totalRegistros,
            colunas: dados.colunas,
            registros: [],
            unidades: sidraUnidades(data),
            estatisticas: resultado.bloco,
          },
          provenance: proveniencia({
            dataVintage,
            derivado: { nota: NOTA_DERIVACAO_ESTATISTICAS },
          }),
        };
      }

      // Apply optional field selection (1.2) to both channels.
      const filtered = selectSidraColumns(data, input.campos);
      const unidades = sidraUnidades(data);
      const registrosFiltrados = sidraRecords(filtered);
      return {
        markdown: formatResponse(
          filtered,
          indicadorInfo,
          input,
          notaProjecao + notaUnidadesRemovidas(unidades, registrosFiltrados.colunas)
        ),
        structured: { ...meta, ...registrosFiltrados, unidades },
        provenance: proveniencia({ dataVintage }),
      };
    } catch (error) {
      return erroDoCatch(error, "ibge_datasaude", { indicador: input.indicador }, [
        "ibge_sidra",
        "ibge_sidra_metadados",
      ]);
    }
  });
}

interface SidraData {
  [key: string]: string;
}

function buildSidraPath(
  tabela: string,
  nivel: string,
  localidade: string,
  periodo: string,
  variaveis = "allxp",
  classificacao?: string
): string {
  let path = `/t/${tabela}`;
  path += `/n${nivel}/${localidade}`;
  path += `/v/${variaveis}`;
  path += `/p/${periodo}`;
  if (classificacao) path += `/c${classificacao}`;

  return path;
}

/** First and last projected year of a projection table (fixed by the 2018 edition; checked against the metadata at run time). */
type AnosProjetados =
  { ok: true; categorias: string; rotulo: string } | { ok: false; erro: string };

/**
 * Projected years → category ids of the classification, read from the table's metadata (24 h;
 * ids are not sequential: 2000 = 116338, 2001 = 116336…). Resolving a name to a code is not a
 * provenance part. 'last' = the current calendar year, clamped to the projected range.
 */
async function anosProjetados(
  tabela: string,
  classificacao: string,
  periodo: string
): Promise<AnosProjetados> {
  const url = `${IBGE_API.AGREGADOS}/${tabela}/metadados`;
  const meta = await cachedFetch<{
    classificacoes?: Array<{
      id: number | string;
      categorias?: Array<{ id: number; nome: string }>;
    }>;
  }>(url, cacheKey(url), CACHE_TTL.STATIC);
  const cats = meta?.classificacoes?.find((c) => String(c.id) === classificacao)?.categorias ?? [];
  const porAno = new Map(cats.map((c) => [c.nome.trim(), String(c.id)]));
  const anos = [...porAno.keys()].filter((a) => /^\d{4}$/.test(a)).sort();
  if (anos.length === 0) {
    return { ok: false, erro: `A tabela ${tabela} não publicou a lista de anos projetados.` };
  }
  const primeiro = anos[0] ?? "";
  const ultimo = anos[anos.length - 1] ?? "";
  const pedido = periodo.trim().toLowerCase();
  if (pedido === "all") return { ok: true, categorias: "all", rotulo: `${primeiro} a ${ultimo}` };
  let pedidos: string[];
  if (pedido === "last") {
    const corrente = new Date().getUTCFullYear();
    pedidos = [String(Math.min(Math.max(corrente, Number(primeiro)), Number(ultimo)))];
  } else {
    pedidos = pedido
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
  }
  const fora = pedidos.filter((a) => !porAno.has(a));
  if (fora.length > 0) {
    return {
      ok: false,
      erro:
        `Ano projetado inválido: ${fora.join(", ")}. A tabela ${tabela} projeta de ${primeiro} a ` +
        `${ultimo} — use um ano nesse intervalo, uma lista ("2020,2030"), "last" (o ano corrente) ou "all".`,
    };
  }
  return {
    ok: true,
    categorias: pedidos.map((a) => porAno.get(a) ?? "").join(","),
    rotulo: pedidos.join(", "),
  };
}

function listHealthIndicators(): string {
  let output = "## Indicadores de Saúde Disponíveis\n\n";

  output += "### Mortalidade e Natalidade\n\n";
  output += createMarkdownTable(
    ["Indicador", "Nome", "Descrição"],
    [
      [
        "`mortalidade_infantil`",
        INDICADORES_SAUDE.mortalidade_infantil.nome,
        INDICADORES_SAUDE.mortalidade_infantil.descricao,
      ],
      [
        "`nascidos_vivos`",
        INDICADORES_SAUDE.nascidos_vivos.nome,
        INDICADORES_SAUDE.nascidos_vivos.descricao,
      ],
      ["`obitos`", INDICADORES_SAUDE.obitos.nome, INDICADORES_SAUDE.obitos.descricao],
    ],
    { alignment: ["left", "left", "left"] }
  );

  output += "\n### Indicadores Demográficos\n\n";
  output += createMarkdownTable(
    ["Indicador", "Nome", "Descrição"],
    [
      [
        "`esperanca_vida`",
        INDICADORES_SAUDE.esperanca_vida.nome,
        INDICADORES_SAUDE.esperanca_vida.descricao,
      ],
      [
        "`fecundidade`",
        INDICADORES_SAUDE.fecundidade.nome,
        INDICADORES_SAUDE.fecundidade.descricao,
      ],
    ],
    { alignment: ["left", "left", "left"] }
  );

  output += "\n### Saneamento\n\n";
  output += createMarkdownTable(
    ["Indicador", "Nome", "Descrição"],
    [
      [
        "`saneamento_agua`",
        INDICADORES_SAUDE.saneamento_agua.nome,
        INDICADORES_SAUDE.saneamento_agua.descricao,
      ],
      [
        "`saneamento_esgoto`",
        INDICADORES_SAUDE.saneamento_esgoto.nome,
        INDICADORES_SAUDE.saneamento_esgoto.descricao,
      ],
    ],
    { alignment: ["left", "left", "left"] }
  );

  output += "\n### Cobertura de Saúde\n\n";
  output += createMarkdownTable(
    ["Indicador", "Nome", "Descrição"],
    [
      [
        "`plano_saude`",
        INDICADORES_SAUDE.plano_saude.nome,
        INDICADORES_SAUDE.plano_saude.descricao,
      ],
      [
        "`autoavaliacao_saude`",
        INDICADORES_SAUDE.autoavaliacao_saude.nome,
        INDICADORES_SAUDE.autoavaliacao_saude.descricao,
      ],
    ],
    { alignment: ["left", "left", "left"] }
  );

  output += "\n### Níveis Territoriais\n\n";
  output += createMarkdownTable(
    ["Código", "Descrição"],
    [
      ["1", "Brasil"],
      ["2", "Grande Região"],
      ["3", "Unidade da Federação"],
      ["6", "Município"],
    ],
    { alignment: ["center", "left"] }
  );

  output += "\n### Exemplos de Uso\n\n";
  output += "```\n";
  output += "# Mortalidade infantil no Brasil\n";
  output += 'ibge_datasaude(indicador="mortalidade_infantil")\n\n';
  output += "# Esperança de vida por UF\n";
  output += 'ibge_datasaude(indicador="esperanca_vida", nivel_territorial="3")\n\n';
  output += "# Óbitos em São Paulo (código 35)\n";
  output += 'ibge_datasaude(indicador="obitos", nivel_territorial="3", localidade="35")\n\n';
  output += "# Série histórica de nascidos vivos\n";
  output += 'ibge_datasaude(indicador="nascidos_vivos", periodo="all")\n';
  output += "```\n";

  return output;
}

function formatResponse(
  data: SidraData[],
  indicadorInfo: (typeof INDICADORES_SAUDE)[string],
  input: DatasaudeInput,
  notaUnidades = ""
): string {
  let output = `## ${indicadorInfo.nome}\n\n`;
  output += `**Descrição:** ${indicadorInfo.descricao}\n`;
  output += `**Fonte:** ${indicadorInfo.fonte}\n\n`;

  if (data.length === 0) {
    return output + "Nenhum dado encontrado.\n";
  }

  // Get headers from first row
  const headerRow = data[0];
  const dataRows = data.slice(1);

  if (input.formato === "json") {
    // The notes (projection, units removed by `campos`) go in both formats: the JSON branch
    // returned before them, so a projected value went out without saying it was a projection.
    output += "### Dados\n\n";
    output += notaUnidades;
    output += "```json\n";
    output += JSON.stringify(dataRows, null, 2);
    output += "\n```\n";
    return output;
  }

  // Table format
  output += "### Dados\n\n";
  output += notaUnidades;

  const columns = Object.keys(headerRow);
  const headers = columns.map((col) => headerRow[col] || col);

  // Build table rows (limit to 30)
  const displayRows = dataRows.slice(0, 30);

  const rows = displayRows.map((row) =>
    columns.map((col) => formatarCelulaSidra(headerRow[col] || col, row[col]))
  );

  output += createMarkdownTable(headers, rows);

  if (dataRows.length > 30) {
    output += `\n_Mostrando 30 de ${dataRows.length} registros._\n`;
  }

  return output;
}
