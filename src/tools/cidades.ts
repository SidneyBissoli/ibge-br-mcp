import { z } from "zod";
import { IBGE_API, PesquisaResultado, PesquisaIndicador, PesquisaDetalhe } from "../types.js";
import { cacheKey, CACHE_TTL, cachedFetch, cachedFetchOne } from "../cache.js";
import { RETRY_PRESETS } from "../retry.js";
import { withMetrics } from "../metrics.js";
import { createMarkdownTable, formatNumber } from "../utils/index.js";
import { ValidationErrors, erroDoCatch, erroContrato } from "../errors.js";
import { isValidIbgeCode, formatValidationError } from "../validation.js";
import type { StructuredToolResult } from "../structured.js";
import { provenienciaIbge } from "../provenance.js";

// Schema for the tool input
export const cidadesSchema = z.object({
  tipo: z
    .enum(["panorama", "indicador", "pesquisas", "historico"])
    .optional()
    .default("panorama")
    .describe(
      "Tipo de consulta: panorama (resumo geral), indicador (específico), pesquisas (listar), historico"
    ),
  municipio: z.string().optional().describe("Código IBGE do município (7 dígitos)"),
  uf: z.string().optional().describe("Código ou sigla da UF para filtrar (ex: 35 ou SP)"),
  indicador: z.string().optional().describe("ID do indicador ou nome para busca"),
  pesquisa: z.string().optional().describe("ID da pesquisa para filtrar indicadores"),
});

export type CidadesInput = z.infer<typeof cidadesSchema>;

/** Structured output payload (validated against this schema by the MCP SDK). */
export const cidadesOutputSchema = z.object({
  tipo: z.string().describe("Tipo de consulta (panorama, indicador, pesquisas, historico)"),
  municipio: z.string().optional().describe("Código IBGE do município"),
  nome: z.string().optional().describe("Nome do município/indicador"),
  indicadores: z
    .array(
      z.object({
        nome: z.string(),
        valor: z.string(),
        ano: z.string().optional(),
      })
    )
    .describe("Indicadores retornados (vazio para respostas de catálogo)"),
});

/** Minimal valid payload for catalog/listing responses. */
function listingPayload(tipo: string): Record<string, unknown> {
  return { tipo, indicadores: [] };
}

/** Where one series of an indicator is read. */
interface FonteIndicador {
  /** Id in the source: the indicator of the Pesquisas API, or "table/variable" of the SIDRA. */
  id: string;
  fonte: "PESQUISAS" | "AGREGADOS";
  url: (municipio: string) => string;
  /** Name of this series, when it is not comparable with the others of the same indicator. */
  nome?: string;
}

interface Indicador {
  nome: string;
  /** The current series first: it is the one the panel shows. */
  fontes: [FonteIndicador, ...FonteIndicador[]];
}

const daPesquisa = (pesquisa: string, id: number | string, nome?: string): FonteIndicador => ({
  id: String(id),
  fonte: "PESQUISAS",
  url: (municipio) => `${IBGE_API.PESQUISAS}/${pesquisa}/indicadores/${id}/resultados/${municipio}`,
  nome,
});

const doSidra = (tabela: string, variavel: string): FonteIndicador => ({
  id: `${tabela}/${variavel}`,
  fonte: "AGREGADOS",
  url: (municipio) =>
    `${IBGE_API.AGREGADOS}/${tabela}/periodos/all/variaveis/${variavel}?localidades=N6%5B${municipio}%5D`,
});

// Indicadores do painel, cada um conferido na fonte pelo nome e pelo valor em
// 16/12/2026 (Belo Horizonte, São Paulo, Brasília, Amajari). A pesquisa "-" é
// o curinga da API: o CEMPRE (19) responde 400 pelo próprio código, porque a
// série mudou de versão em 2022. A densidade do Censo 2022 só existe no SIDRA.
const INDICADORES_PANORAMA: Record<string, Indicador> = {
  populacao: { nome: "População estimada", fontes: [daPesquisa("33", 29171)] },
  densidade: {
    nome: "Densidade demográfica",
    fontes: [doSidra("4714", "614"), daPesquisa("33", 29168)],
  },
  escolarizacao: {
    nome: "Taxa de escolarização 6-14 anos",
    fontes: [daPesquisa("10058", 60045)],
  },
  idh: { nome: "IDH Municipal", fontes: [daPesquisa("10111", 329756)] },
  mortalidade: { nome: "Mortalidade infantil", fontes: [daPesquisa("39", 30279)] },
  pib_per_capita: { nome: "PIB per capita", fontes: [daPesquisa("38", 47001)] },
  salario_medio: {
    nome: "Salário médio mensal (salários mínimos)",
    fontes: [
      daPesquisa("-", 143558),
      daPesquisa("-", 29765, "Salário médio mensal (salários mínimos), série até 2021"),
    ],
  },
  populacao_ocupada: {
    nome: "Pessoal ocupado",
    fontes: [daPesquisa("-", 143514), daPesquisa("-", 29763, "Pessoal ocupado, série até 2021")],
  },
  receitas: {
    nome: "Receitas orçamentárias brutas realizadas (R$)",
    fontes: [daPesquisa("21", 28141)],
  },
  despesas: {
    nome: "Despesas orçamentárias brutas empenhadas (R$)",
    fontes: [daPesquisa("21", 29749)],
  },
  area: { nome: "Área territorial", fontes: [daPesquisa("33", 29167)] },
};

// Pesquisas principais disponíveis, com o nome que a fonte dá a cada código
// (`/api/v1/pesquisas`, 16/12/2026).
const PESQUISAS_PRINCIPAIS = [
  { id: "10058", nome: "Panorama municipal" },
  { id: "33", nome: "Sinopse municipal" },
  { id: "10101", nome: "Panorama censo 2022" },
  { id: "10111", nome: "Índice de Desenvolvimento Humano municipal" },
  { id: "38", nome: "Produto Interno Bruto dos Municípios" },
  { id: "39", nome: "Taxa de mortalidade infantil" },
  { id: "40", nome: "Índice de Desenvolvimento da Educação Básica" },
  { id: "21", nome: "Finanças públicas" },
  { id: "19", nome: "Cadastro Central de Empresas" },
  { id: "1", nome: "MUNIC - Perfil dos Municípios Brasileiros" },
];

/** What either source answers for one municipality. */
type RespostaDaFonte = Array<
  | PesquisaResultado
  | { resultados: Array<{ series: Array<{ serie: Record<string, string | null> }> }> }
>;

type Linha = { nome: string; ano: string; valor: string };

/** Symbols the IBGE writes where there is no number. */
const SEM_VALOR = new Set(["-", "..", "...", "X"]);

/** Year → value of the answer, latest first, without the years that carry no number. */
function serieDe(data: RespostaDaFonte | null, nome: string): Linha[] {
  const item = data?.[0];
  if (!item) return [];
  const serie = "resultados" in item ? item.resultados[0]?.series[0]?.serie : item.res?.[0]?.res;
  return Object.entries(serie ?? {})
    .filter(([, v]) => v !== null && !SEM_VALOR.has(String(v)))
    .map(([ano, v]) => ({ nome, ano, valor: String(v) }))
    .sort((a, b) => b.ano.localeCompare(a.ano));
}

/** Every series of an indicator, latest year first, with the provenance of each read. */
async function lerIndicador(
  indicador: Indicador,
  municipio: string,
  pesquisa: string
): Promise<{ linhas: Linha[]; provenance: ReturnType<typeof provenienciaIbge> }> {
  const lidas = await Promise.all(
    indicador.fontes.map(async (fonte) => {
      const url = fonte.url(municipio);
      const data = await cachedFetch<RespostaDaFonte>(url, cacheKey(url), CACHE_TTL.MEDIUM);
      return { fonte, url, linhas: serieDe(data, fonte.nome ?? indicador.nome) };
    })
  );
  const comDado = lidas.filter((l) => l.linhas.length > 0);
  const principal = comDado[0] ?? lidas[0];
  return {
    linhas: lidas.flatMap((l) => l.linhas).sort((a, b) => b.ano.localeCompare(a.ano)),
    provenance: provenienciaIbge({
      fonte: principal?.fonte.fonte ?? "PESQUISAS",
      url: principal?.url ?? IBGE_API.PESQUISAS,
      chaveCache: principal && cacheKey(principal.url),
      pesquisa,
      dataset: principal?.fonte.id,
      ...(comDado.length > 1
        ? {
            partes: comDado.map((l) => ({
              fields: l.linhas.map((linha) => `indicadores[${linha.nome}, ${linha.ano}]`),
              url: l.url,
              dataset: l.fonte.id,
            })),
          }
        : {}),
    }),
  };
}

/** Year/value table; names the series when there is more than one. */
function tabelaPorAno(linhas: Linha[]): string {
  const variasSeries = new Set(linhas.map((l) => l.nome)).size > 1;
  return createMarkdownTable(
    variasSeries ? ["Ano", "Valor", "Série"] : ["Ano", "Valor"],
    linhas.map((l) => (variasSeries ? [l.ano, l.valor, l.nome] : [l.ano, l.valor])),
    { alignment: variasSeries ? ["center", "right", "left"] : ["center", "right"] }
  );
}

/** The value as the panel writes it, with its unit. */
function valorNoPainel(indKey: string, valor: string): string {
  // The source itself mixes "3,8" and "3.7" in the same series.
  const num = Number(valor.replace(",", "."));
  if (Number.isNaN(num)) return valor;
  const ate = (casas: number): string => formatNumber(num, { maximumFractionDigits: casas });
  switch (indKey) {
    case "populacao":
      return `${formatNumber(num)} pessoas`;
    case "area":
      return `${ate(2)} km²`;
    case "densidade":
      return `${ate(2)} hab/km²`;
    case "pib_per_capita":
      return `R$ ${ate(2)}`;
    case "salario_medio":
      return `${ate(1)} salários mínimos`;
    case "idh":
      return ate(3);
    case "escolarizacao":
      return `${ate(1)}%`;
    case "mortalidade":
      // A unidade do IBGE é óbitos por mil nascidos vivos, não porcentagem:
      // "14,5%" lia como 14,5% das crianças, ~15x o valor real.
      return `${ate(1)} óbitos por mil nascidos vivos`;
    default:
      return formatNumber(num);
  }
}

/**
 * Consulta indicadores municipais via API de Pesquisas do IBGE
 */
export async function ibgeCidades(input: CidadesInput): Promise<StructuredToolResult> {
  return withMetrics("ibge_cidades", "cidades", async () => {
    try {
      switch (input.tipo) {
        case "panorama":
          if (!input.municipio) {
            return erroContrato(
              ValidationErrors.invalidCode(
                "",
                "ibge_cidades",
                "Informe o código IBGE do município (7 dígitos)"
              )
            );
          }
          return await panoramaMunicipio(input.municipio);
        case "indicador":
          if (!input.indicador) {
            return listarIndicadoresDisponiveis();
          }
          return await consultarIndicador(input.indicador, input.municipio, input.uf);
        case "pesquisas":
          return await listarPesquisas(input.pesquisa);
        case "historico":
          if (!input.municipio || !input.indicador) {
            return erroContrato(
              formatValidationError(
                "municipio/indicador",
                "",
                "Informe o código do município e o ID do indicador para ver histórico"
              )
            );
          }
          return await historicoIndicador(input.municipio, input.indicador);
        default:
          return listarIndicadoresDisponiveis();
      }
    } catch (error) {
      return erroDoCatch(
        error,
        "ibge_cidades",
        {
          tipo: input.tipo,
          municipio: input.municipio,
          indicador: input.indicador,
        },
        ["ibge_comparar", "ibge_censo"]
      );
    }
  });
}

async function panoramaMunicipio(codigoMunicipio: string): Promise<StructuredToolResult> {
  // Validar código do município
  if (!isValidIbgeCode(codigoMunicipio) || codigoMunicipio.length !== 7) {
    return erroContrato(
      formatValidationError(
        "municipio",
        codigoMunicipio,
        "Código IBGE de 7 dígitos (ex: 3550308 para São Paulo)"
      )
    );
  }

  // Buscar nome do município
  let nomeMunicipio = codigoMunicipio;
  const localidadeUrl = `${IBGE_API.LOCALIDADES}/municipios/${codigoMunicipio}`;
  let nomeDaFonte = false;
  try {
    const localidadeKey = cacheKey(localidadeUrl);
    const localidade = await cachedFetchOne<{
      nome: string;
      microrregiao?: { mesorregiao?: { UF?: { nome: string; sigla: string } } };
    }>(localidadeUrl, localidadeKey, "Município", codigoMunicipio, CACHE_TTL.STATIC);
    if (localidade?.nome) {
      const uf = localidade.microrregiao?.mesorregiao?.UF?.sigla || "";
      nomeMunicipio = `${localidade.nome}${uf ? ` (${uf})` : ""}`;
      nomeDaFonte = true;
    }
  } catch {
    // Usar código como fallback
  }

  let output = `## Panorama: ${nomeMunicipio}\n\n`;
  output += `**Código IBGE:** ${codigoMunicipio}\n\n`;

  // Buscar indicadores do panorama
  const indicadoresParaBuscar = [
    "populacao",
    "area",
    "densidade",
    "pib_per_capita",
    "idh",
    "escolarizacao",
    "mortalidade",
    "salario_medio",
  ];

  const resultados: Array<{ nome: string; valor: string; ano: string }> = [];

  // Os indicadores do panorama são buscados EM PARALELO e com retry curto.
  // Em série e com o retry padrão (4 tentativas, backoff a partir de 2s), um
  // indicador que a origem devolve com 500 consome ~30s sozinho: dois deles
  // estouram o tempo do cliente e derrubam o painel INTEIRO, mesmo com os
  // demais respondendo em ~0,2s. Medido em 28/08/2026, quando `escolarizacao`
  // (pesquisa 40, indicador 60045) e `salario_medio` (33/29765) estavam nesse
  // estado — o panorama não respondia para município nenhum. Painel com 6 de 8
  // indicadores é muito melhor que painel nenhum.
  type BuscaPanorama = { indKey: string; nome: string; id: string; url: string; linhas: Linha[] };

  const respostas: BuscaPanorama[] = await Promise.all(
    indicadoresParaBuscar.map(async (indKey) => {
      const { nome, fontes } = INDICADORES_PANORAMA[indKey];
      const [atual] = fontes;
      const url = atual.url(codigoMunicipio);
      try {
        const data = await cachedFetch<RespostaDaFonte>(
          url,
          cacheKey(url),
          CACHE_TTL.MEDIUM,
          RETRY_PRESETS.QUICK
        );
        return { indKey, nome, id: atual.id, url, linhas: serieDe(data, nome) };
      } catch {
        // Indicador indisponível sai do painel; não leva os outros junto.
        return { indKey, nome, id: atual.id, url, linhas: [] };
      }
    })
  );

  // The indicators that actually produced a row of the panel — the only ones
  // the provenance may point at (one that failed or came empty is not here).
  const noPainel = respostas.filter((r) => r.linhas.length > 0);
  for (const { indKey, nome, linhas } of noPainel) {
    const [ultima] = linhas;
    resultados.push({ nome, valor: valorNoPainel(indKey, ultima.valor), ano: ultima.ano });
  }

  // Provenance: the panorama merges up to nine reads — the name (Localidades,
  // cached 24 h) and one per indicator (Pesquisas, 1 h) — so each one that is
  // IN the response is a part, and the block sits at the oldest (contract §3).
  // The headline URL is the first indicator that made it to the panel
  // (populacao when it did): until 5.8.0 it was always populacao, and when
  // populacao failed the block named — and dated, from an older call's cache
  // record — a datum the response did not carry. No `chaveCache` on purpose:
  // with nothing read, the fallback is "now", never a stale record.
  const principal = noPainel[0]?.url ?? respostas[0]?.url ?? localidadeUrl;
  const provenance = provenienciaIbge({
    fonte: "PESQUISAS",
    url: principal,
    pesquisa: "Cidades@ — panorama municipal",
    partes: [
      ...noPainel.map((r) => ({
        fields: [`indicadores[${r.nome}]`],
        url: r.url,
        dataset: r.id,
      })),
      ...(nomeDaFonte ? [{ fields: ["nome"], url: localidadeUrl }] : []),
    ],
  });

  if (resultados.length === 0) {
    return {
      markdown: ValidationErrors.emptyResult(
        "ibge_cidades",
        `Nenhum indicador encontrado para o município ${codigoMunicipio}`
      ),
      structured: {
        tipo: "panorama",
        municipio: codigoMunicipio,
        nome: nomeMunicipio,
        indicadores: [],
      },
      provenance,
    };
  }

  output += "### Indicadores\n\n";
  output += createMarkdownTable(
    ["Indicador", "Valor", "Ano"],
    resultados.map((r) => [r.nome, r.valor, r.ano]),
    { alignment: ["left", "right", "center"] }
  );

  output += "\n### Ferramentas Relacionadas\n\n";
  output += `- \`ibge_cidades tipo="historico" municipio="${codigoMunicipio}" indicador="29171"\` - Histórico de população\n`;
  output += `- \`ibge_cidades tipo="pesquisas"\` - Ver pesquisas disponíveis\n`;
  output += `- \`ibge_cidades tipo="indicador"\` - Ver indicadores disponíveis\n`;

  return {
    markdown: output,
    structured: {
      tipo: "panorama",
      municipio: codigoMunicipio,
      nome: nomeMunicipio,
      indicadores: resultados,
    },
    provenance,
  };
}

async function consultarIndicador(
  indicador: string,
  municipio?: string,
  _uf?: string
): Promise<StructuredToolResult> {
  // Verificar se é um alias conhecido
  const indicadorInfo = INDICADORES_PANORAMA[indicador.toLowerCase()];

  if (indicadorInfo) {
    if (!municipio) {
      return erroContrato(
        formatValidationError(
          "municipio",
          "",
          "Informe o código do município para consultar o indicador"
        )
      );
    }

    const { linhas, provenance } = await lerIndicador(
      indicadorInfo,
      municipio,
      `Cidades@ — indicador ${indicadorInfo.nome}`
    );
    const indicadores = linhas.slice(0, 20);

    if (indicadores.length === 0) {
      return {
        markdown: ValidationErrors.emptyResult("ibge_cidades"),
        structured: { tipo: "indicador", municipio, nome: indicadorInfo.nome, indicadores: [] },
        provenance,
      };
    }

    return {
      markdown:
        `## ${indicadorInfo.nome}\n\n**Município:** ${municipio}\n\n` + tabelaPorAno(indicadores),
      structured: { tipo: "indicador", municipio, nome: indicadorInfo.nome, indicadores },
      provenance,
    };
  }

  // Se não for alias, mostrar lista de indicadores disponíveis
  return listarIndicadoresDisponiveis();
}

async function listarPesquisas(pesquisaId?: string): Promise<StructuredToolResult> {
  if (pesquisaId) {
    // Buscar detalhes de uma pesquisa específica
    try {
      const url = `${IBGE_API.PESQUISAS}/${pesquisaId}`;
      const key = cacheKey(url);
      const pesquisa = await cachedFetch<PesquisaDetalhe>(url, key, CACHE_TTL.STATIC);

      let output = `## Pesquisa: ${pesquisa.nome}\n\n`;
      output += `**ID:** ${pesquisa.id}\n`;
      if (pesquisa.periodicidade) {
        output += `**Periodicidade:** ${pesquisa.periodicidade}\n`;
      }

      // Buscar indicadores da pesquisa
      // A survey whose periods do not share a version (the CEMPRE, 19) answers 400 to the
      // plain listing: then it is the listing of the latest period.
      const periodos = pesquisa.periodos ?? [];
      const ultimo = periodos.at(-1);
      const doPeriodo =
        ultimo && new Set(periodos.map((p) => p.versao)).size > 1
          ? `/periodos/${ultimo.periodo}`
          : "";
      const indicadoresUrl = `${IBGE_API.PESQUISAS}/${pesquisaId}${doPeriodo}/indicadores`;
      const indicadoresKey = cacheKey(indicadoresUrl);
      const indicadores = await cachedFetch<PesquisaIndicador[]>(
        indicadoresUrl,
        indicadoresKey,
        CACHE_TTL.STATIC
      );

      if (indicadores && indicadores.length > 0) {
        output += `\n### Indicadores (${indicadores.length})\n\n`;

        const rows = indicadores
          .slice(0, 30)
          .map((ind) => [String(ind.id), ind.indicador, unidadeComEscala(ind.unidade)]);

        output += createMarkdownTable(["ID", "Indicador", "Unidade"], rows, {
          alignment: ["center", "left", "center"],
        });

        if (indicadores.length > 30) {
          output += `\n_Mostrando 30 de ${indicadores.length} indicadores._\n`;
        }
      }

      return {
        markdown: output,
        structured: listingPayload("pesquisas"),
        provenance: provenienciaIbge({
          fonte: "PESQUISAS",
          url,
          chaveCache: key,
          pesquisa: `Cidades@ — pesquisa ${pesquisaId} (indicadores disponíveis)`,
          dataset: pesquisaId,
        }),
      };
    } catch (error) {
      return erroDoCatch(error, "ibge_cidades", { pesquisa: pesquisaId }, [
        "ibge_comparar",
        "ibge_censo",
      ]);
    }
  }

  // Listar pesquisas principais
  let output = "## Pesquisas Disponíveis\n\n";
  output += "As seguintes pesquisas fornecem indicadores municipais:\n\n";

  const rows = PESQUISAS_PRINCIPAIS.map((p) => [p.id, p.nome]);
  output += createMarkdownTable(["ID", "Pesquisa"], rows, {
    alignment: ["center", "left"],
  });

  output += "\n### Exemplo de Uso\n\n";
  output += "```\n";
  output += 'ibge_cidades tipo="pesquisas" pesquisa="33"\n';
  output += "```\n";

  // Static catalog maintained in code — no upstream fetch, no cache key.
  return {
    markdown: output,
    structured: listingPayload("pesquisas"),
    provenance: provenienciaIbge({
      fonte: "PESQUISAS",
      url: IBGE_API.PESQUISAS,
      pesquisa: "Cidades@ — catálogo de pesquisas principais",
    }),
  };
}

async function historicoIndicador(
  municipio: string,
  indicador: string
): Promise<StructuredToolResult> {
  // Alias do painel, ou o ID de qualquer indicador da API de Pesquisas
  const indicadorInfo: Indicador = INDICADORES_PANORAMA[indicador.toLowerCase()] ?? {
    nome: `Indicador ${indicador}`,
    fontes: [daPesquisa("-", indicador)],
  };
  const { nome } = indicadorInfo;
  const { linhas, provenance } = await lerIndicador(
    indicadorInfo,
    municipio,
    `Cidades@ — histórico do indicador ${nome}`
  );

  if (linhas.length === 0) {
    return {
      markdown: ValidationErrors.emptyResult(
        "ibge_cidades",
        `Nenhum histórico encontrado para o indicador ${indicador}`
      ),
      structured: { tipo: "historico", municipio, nome, indicadores: [] },
      provenance,
    };
  }

  return {
    markdown: `## Histórico: ${nome}\n\n**Município:** ${municipio}\n\n` + tabelaPorAno(linhas),
    structured: { tipo: "historico", municipio, nome, indicadores: linhas },
    provenance,
  };
}

function listarIndicadoresDisponiveis(): StructuredToolResult {
  let output = "## Indicadores Disponíveis\n\n";
  output += "Os seguintes indicadores podem ser consultados por município:\n\n";

  const rows = Object.entries(INDICADORES_PANORAMA).map(([alias, info]) => [
    info.fontes[0].id,
    info.nome,
    alias,
  ]);

  output += createMarkdownTable(["ID", "Indicador", "Alias"], rows, {
    alignment: ["center", "left", "left"],
  });

  output += "\n### Exemplo de Uso\n\n";
  output += "```\n";
  output += 'ibge_cidades tipo="panorama" municipio="3550308"\n';
  output += 'ibge_cidades tipo="indicador" indicador="populacao" municipio="3550308"\n';
  output += 'ibge_cidades tipo="historico" municipio="3550308" indicador="29171"\n';
  output += "```\n";

  // Static catalog maintained in code — no upstream fetch, no cache key.
  return {
    markdown: output,
    structured: listingPayload("indicador"),
    provenance: provenienciaIbge({
      fonte: "PESQUISAS",
      url: IBGE_API.PESQUISAS,
      pesquisa: "Cidades@ — catálogo de indicadores municipais suportados",
    }),
  };
}

/**
 * Unit cell of the Pesquisas listing, with the source's multiplier when it is
 * not 1. Measured on 2026-10-15: the PIB dos Municípios survey (38) publishes
 * 19 indicators in R$ with `multiplicador: 1000` — showing only "R$" made a
 * value in thousands read as reais.
 */
export function unidadeComEscala(unidade?: { id?: string; multiplicador?: number }): string {
  const id = unidade?.id || "-";
  const mult = unidade?.multiplicador;
  if (typeof mult !== "number" || mult === 1) return id;
  return `${id} (× ${mult.toLocaleString("pt-BR")})`;
}
