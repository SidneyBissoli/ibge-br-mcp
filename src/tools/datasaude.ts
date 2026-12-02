import { z } from "zod";
import { IBGE_API } from "../types.js";
import { CACHE_TTL } from "../cache.js";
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
    nome: string;
    descricao: string;
    fonte: string;
  }
> = {
  mortalidade_infantil: {
    tabela: "7362",
    nome: "Mortalidade Infantil",
    descricao: "Taxa de mortalidade infantil (por mil nascidos vivos)",
    fonte: "IBGE - Projeções da População",
  },
  esperanca_vida: {
    tabela: "7362",
    nome: "Esperança de Vida",
    descricao: "Esperança de vida ao nascer",
    fonte: "IBGE - Projeções da População",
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
    .describe("Período: 'last', 'all', ou ano específico"),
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
      // Build SIDRA query
      const caminho = buildSidraPath(
        indicadorInfo.tabela,
        nivel,
        input.localidade ?? "all",
        input.periodo ?? "last"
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
          notaUnidadesRemovidas(unidades, registrosFiltrados.colunas)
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
  periodo: string
): string {
  let path = `/t/${tabela}`;
  path += `/n${nivel}/${localidade}`;
  path += `/v/allxp`;
  path += `/p/${periodo}`;

  return path;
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
    output += "### Dados\n\n```json\n";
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
