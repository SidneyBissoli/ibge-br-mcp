import { z } from "zod";
import { IBGE_API } from "../types.js";
import { cacheKey, CACHE_TTL, cachedFetch } from "../cache.js";
import { withMetrics } from "../metrics.js";
import { createMarkdownTable, truncate, buildQueryString } from "../utils/index.js";
import { parseUserDate, toIbgeApiDate } from "../validation.js";
import {
  erroDaExcecao,
  ValidationErrors,
  erroContrato,
  erroNaoEncontrado,
  erroDefeito,
} from "../errors.js";
import type { StructuredToolResult } from "../structured.js";
import { provenienciaIbge } from "../provenance.js";
import {
  comProdutosDoCalendario,
  produtosDoTermo,
  type ProdutoIbge,
} from "../calendario-produtos.js";

// Types for calendar data — field names match the IBGE v3 /calendario API response.
interface CalendarioItem {
  id: number;
  titulo: string;
  descricao: string;
  data_divulgacao: string; // "DD/MM/AAAA HH:MM:SS"
  tipo_id: number;
  tipo: string;
  produto_id: number;
  nome_produto: string;
  link: string;
}

interface CalendarioResponse {
  count: number;
  page: number;
  totalPages: number;
  items: CalendarioItem[];
}

/** Page size that brings the whole calendar in one request (2,454 events on 2026-12-16). */
const TODOS_OS_EVENTOS = 10000;

export const calendarioSchema = z.object({
  de: z.string().optional().describe("Data inicial no formato DD/MM/AAAA (ex: '01/01/2024')"),
  ate: z.string().optional().describe("Data final no formato DD/MM/AAAA (ex: '31/12/2024')"),
  produto: z
    .string()
    .optional()
    .describe("Filtrar por produto/pesquisa (ex: 'IPCA', 'PNAD', 'PIB')"),
  tipo: z
    .enum(["divulgacao", "coleta", "todos"])
    .optional()
    .default("divulgacao")
    .describe(
      "Tipo de evento: 'divulgacao' (publicações), 'coleta' (pesquisas de campo), ou 'todos'"
    ),
  pagina: z.number().optional().default(1).describe("Número da página (padrão: 1)"),
  quantidade: z
    .number()
    .optional()
    .default(20)
    .describe("Quantidade de resultados por página (padrão: 20)"),
});

export type CalendarioInput = z.infer<typeof calendarioSchema>;

/** Structured output payload (validated against this schema by the MCP SDK). */
export const calendarioOutputSchema = z.object({
  eventos: z
    .array(
      z.object({
        id: z.number().describe("Identificador do evento no calendário"),
        titulo: z.string().describe("Título do evento"),
        produto: z.string().describe("Nome do produto/pesquisa associado"),
        dataDivulgacao: z
          .string()
          .describe("Data/hora de divulgação no formato 'DD/MM/AAAA HH:MM:SS'"),
        tipoId: z.number().describe("ID do tipo (1 = divulgação, 2 = coleta)"),
        tipo: z.string().describe("Descrição do tipo do evento"),
        link: z.string().optional().describe("Link para mais informações, quando disponível"),
      })
    )
    .describe("Lista de eventos do calendário (divulgações/coletas)"),
  total: z.number().describe("Total de eventos disponíveis para os critérios"),
  pagina: z.number().optional().describe("Página atual retornada"),
  totalPaginas: z.number().optional().describe("Total de páginas disponíveis"),
  produto: z.string().optional().describe("Filtro de produto aplicado, quando informado"),
});

/**
 * Fetches IBGE release calendar
 */
export async function ibgeCalendario(input: CalendarioInput): Promise<StructuredToolResult> {
  return withMetrics("ibge_calendario", "calendario", async () => {
    try {
      // Build URL with query parameters
      const tipoValue =
        input.tipo && input.tipo !== "todos"
          ? input.tipo === "divulgacao"
            ? "1"
            : "2"
          : undefined;

      let de: string | undefined;
      if (input.de) {
        const parsed = parseUserDate(input.de);
        if (!parsed) {
          return erroContrato(ValidationErrors.invalidDate(input.de, "ibge_calendario"));
        }
        de = toIbgeApiDate(parsed);
      }

      let ate: string | undefined;
      if (input.ate) {
        const parsed = parseUserDate(input.ate);
        if (!parsed) {
          return erroContrato(ValidationErrors.invalidDate(input.ate, "ibge_calendario"));
        }
        ate = toIbgeApiDate(parsed);
      }

      // The source has no text filter here: it IGNORES `busca` and answers the whole calendar
      // (measured 2026-12-16). What it filters by is ONE product id, in the path: given several
      // ("9171|9173") it counts right but answers one row per product, with the title of one event
      // and the date of another. So several products are filtered here, over the whole period.
      const termo = input.produto?.trim();
      let caminho = "";
      let varios: Set<number> | undefined;
      if (termo) {
        const catalogo = await cachedFetch<ProdutoIbge[]>(
          IBGE_API.PRODUTOS,
          cacheKey(IBGE_API.PRODUTOS),
          CACHE_TTL.STATIC
        );
        const produtos = produtosDoTermo(comProdutosDoCalendario(catalogo), termo);
        const [primeiro, ...outros] = produtos;
        if (!primeiro) {
          return erroNaoEncontrado(formatProdutoDesconhecido(termo));
        }
        if (outros.length === 0) caminho = `/${primeiro.id}`;
        else varios = new Set(produtos.map((p) => p.id));
      }

      const pagina = input.pagina || 1;
      const quantidade = input.quantidade || 20;
      const queryString = buildQueryString({
        de,
        ate,
        tipo: tipoValue,
        page: varios ? 1 : pagina,
        qtd: varios ? TODOS_OS_EVENTOS : quantidade,
      });

      const url = `${IBGE_API.CALENDARIO}${caminho}?${queryString}`;
      const key = cacheKey(url);

      const lido = await cachedFetch<CalendarioResponse>(url, key, CACHE_TTL.SHORT);
      const data = varios ? paginaDosProdutos(lido, varios, pagina, quantidade) : lido;

      if (!data.items || data.items.length === 0) {
        return erroNaoEncontrado(formatNoResults(input));
      }

      const eventos = data.items.map((item) => ({
        id: item.id,
        titulo: item.titulo,
        produto: item.nome_produto || "",
        dataDivulgacao: item.data_divulgacao,
        tipoId: item.tipo_id,
        tipo: item.tipo,
        ...(item.link ? { link: item.link } : {}),
      }));

      return {
        markdown: formatCalendarioResponse(data, input),
        structured: {
          eventos,
          total: data.count,
          pagina: data.page,
          totalPaginas: data.totalPages,
          ...(input.produto ? { produto: input.produto } : {}),
        },
        provenance: provenienciaIbge({
          fonte: "CALENDARIO",
          url,
          chaveCache: key,
          pesquisa: "API de Calendário de Divulgações",
        }),
      };
    } catch (error) {
      if (error instanceof Error) {
        return erroDaExcecao(formatCalendarioError(error.message, input), error);
      }
      return erroDefeito("Erro desconhecido ao consultar calendário do IBGE.");
    }
  });
}

/** Page of the events of several products, cut from the whole period (the source's order is kept). */
function paginaDosProdutos(
  lido: CalendarioResponse,
  produtos: ReadonlySet<number>,
  pagina: number,
  quantidade: number
): CalendarioResponse {
  if (lido.items.length < lido.count) {
    throw new Error(
      `a fonte devolveu ${lido.items.length} de ${lido.count} eventos; o filtro ficaria incompleto`
    );
  }
  const doTermo = lido.items.filter((i) => produtos.has(i.produto_id));
  const inicio = (pagina - 1) * quantidade;
  return {
    count: doTermo.length,
    page: pagina,
    totalPages: Math.max(1, Math.ceil(doTermo.length / quantidade)),
    items: doTermo.slice(inicio, inicio + quantidade),
  };
}

/**
 * Splits an IBGE "DD/MM/AAAA HH:MM:SS" divulgation timestamp into zero-padded
 * day/month/year string parts.
 */
function splitDivulgacao(value: string): { day: string; month: string; year: string } {
  const datePart = (value || "").split(" ")[0] ?? "";
  const [day = "00", month = "00", year = "0000"] = datePart.split("/");
  return { day, month, year };
}

function formatCalendarioResponse(data: CalendarioResponse, input: CalendarioInput): string {
  let output = "## Calendário de Divulgações do IBGE\n\n";

  if (input.produto) {
    output += `**Filtro:** ${input.produto}\n`;
  }
  if (input.de || input.ate) {
    output += `**Período:** ${input.de || "início"} a ${input.ate || "atual"}\n`;
  }
  output += `**Total:** ${data.count} eventos | Página ${data.page} de ${data.totalPages}\n\n`;

  // Group by month for better readability.
  // data_divulgacao comes as "DD/MM/AAAA HH:MM:SS" — parse it directly rather
  // than via new Date(), which does not reliably parse that non-ISO format.
  const byMonth: Record<string, CalendarioItem[]> = {};

  for (const item of data.items) {
    const { month, year } = splitDivulgacao(item.data_divulgacao);
    const monthKey = `${year}-${month}`;
    if (!byMonth[monthKey]) {
      byMonth[monthKey] = [];
    }
    byMonth[monthKey].push(item);
  }

  const monthNames: Record<string, string> = {
    "01": "Janeiro",
    "02": "Fevereiro",
    "03": "Março",
    "04": "Abril",
    "05": "Maio",
    "06": "Junho",
    "07": "Julho",
    "08": "Agosto",
    "09": "Setembro",
    "10": "Outubro",
    "11": "Novembro",
    "12": "Dezembro",
  };

  for (const [monthKey, items] of Object.entries(byMonth).sort()) {
    const [year, month] = monthKey.split("-");
    output += `### ${monthNames[month]} ${year}\n\n`;

    const rows = items.map((item) => {
      const { day, month } = splitDivulgacao(item.data_divulgacao);
      const dateStr = `${day}/${month}`;
      const titulo = truncate(item.titulo, 40);
      const produto = item.nome_produto || "-";
      // tipo_id 1 = divulgação de indicadores, 2 = coleta de campo
      const tipo = item.tipo_id === 2 ? "📋" : "📊";
      return [dateStr, produto, titulo, tipo];
    });

    output += createMarkdownTable(["Data", "Produto", "Título", "Tipo"], rows, {
      alignment: ["left", "left", "left", "left"],
    });
    output += "\n";
  }

  output += "---\n";
  output += "**Legenda:** 📊 Divulgação | 📋 Coleta\n";

  if (data.totalPages > data.page) {
    output += `\n_Use pagina=${data.page + 1} para ver mais resultados._\n`;
  }

  return output;
}

function formatProdutoDesconhecido(termo: string): string {
  return (
    "## Calendário de Divulgações do IBGE\n\n" +
    `Nenhum produto do IBGE corresponde a "${termo}".\n\n` +
    "Use a sigla ou o nome da pesquisa (ex.: IPCA, INPC, PNAD, PIB, PMC, Censo), ou consulte sem o filtro de produto.\n"
  );
}

function formatNoResults(_input: CalendarioInput): string {
  let output = "## Calendário de Divulgações do IBGE\n\n";
  output += "Nenhum evento encontrado para os critérios informados.\n\n";

  output += "### Sugestões\n\n";
  output += "- Verifique o formato das datas (DD/MM/AAAA)\n";
  output += "- Tente um período maior\n";
  output += "- Remova o filtro de produto\n\n";

  output += "### Exemplos de uso\n\n";
  output += "```\n";
  output += "# Próximas divulgações\n";
  output += "ibge_calendario()\n\n";
  output += "# Divulgações do IPCA\n";
  output += 'ibge_calendario(produto="IPCA")\n\n';
  output += "# Calendário de 2024\n";
  output += 'ibge_calendario(de="01/01/2024", ate="31/12/2024")\n\n';
  output += "# Apenas coletas de campo\n";
  output += 'ibge_calendario(tipo="coleta")\n';
  output += "```\n";

  return output;
}

function formatCalendarioError(message: string, input: CalendarioInput): string {
  let output = "## Erro ao consultar calendário\n\n";
  output += `**Erro:** ${message}\n\n`;

  if (input.de || input.ate) {
    output += "**Dica:** Verifique se as datas estão no formato DD/MM/AAAA.\n";
  }

  return output;
}
