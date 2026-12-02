import { z } from "zod";
import { IBGE_API } from "../types.js";
import { cacheKey, CACHE_TTL, cachedFetch } from "../cache.js";
import { withMetrics } from "../metrics.js";
import { createMarkdownTable, truncate } from "../utils/index.js";
import { erroDoCatch, erroNaoEncontrado } from "../errors.js";
import type { StructuredToolResult } from "../structured.js";
import { provenienciaIbge } from "../provenance.js";

// Schema for the tool input
export const pesquisasSchema = z.object({
  busca: z.string().optional().describe("Termo para buscar no nome ou ID da pesquisa"),
  detalhes: z
    .string()
    .optional()
    .describe("Código da pesquisa para ver detalhes e tabelas disponíveis"),
});

export type PesquisasInput = z.infer<typeof pesquisasSchema>;

/** Structured output payload (validated against this schema by the MCP SDK). */
export const pesquisasOutputSchema = z.object({
  modo: z
    .enum(["lista", "detalhes"])
    .describe(
      "Modo de consulta que originou este resultado: lista de pesquisas ou detalhes de uma"
    ),

  // Modo lista
  pesquisas: z
    .array(
      z.object({
        id: z.string().describe("Código da pesquisa"),
        nome: z.string().describe("Nome da pesquisa"),
        totalTabelas: z.number().describe("Quantidade de tabelas (agregados) da pesquisa"),
      })
    )
    .optional()
    .describe("Lista de pesquisas (modo lista)"),
  total: z.number().optional().describe("Total de pesquisas encontradas (modo lista)"),
  busca: z.string().optional().describe("Termo de busca aplicado, se houver (modo lista)"),

  // Modo detalhes
  pesquisa: z
    .object({
      id: z.string().describe("Código da pesquisa"),
      nome: z.string().describe("Nome da pesquisa"),
      totalTabelas: z.number().describe("Quantidade de tabelas da pesquisa"),
      tabelas: z
        .array(
          z.object({
            id: z.string().describe("Código da tabela (agregado)"),
            nome: z.string().describe("Nome da tabela"),
          })
        )
        .describe("Tabelas disponíveis na pesquisa"),
    })
    .optional()
    .describe("Detalhes de uma pesquisa específica (modo detalhes)"),
});

interface AgregadoSimples {
  id: string;
  nome: string;
}

interface PesquisaCompleta {
  id: string;
  nome: string;
  agregados: AgregadoSimples[];
}

/**
 * Lists IBGE surveys (pesquisas)
 */
export async function ibgePesquisas(input: PesquisasInput): Promise<StructuredToolResult> {
  return withMetrics("ibge_pesquisas", "agregados", async () => {
    try {
      const url = IBGE_API.AGREGADOS;

      // Use cache for surveys data (24 hours TTL - static data)
      const key = cacheKey(url);
      const data = await cachedFetch<PesquisaCompleta[]>(url, key, CACHE_TTL.STATIC);

      // If detalhes is specified, show details of a specific pesquisa
      if (input.detalhes) {
        const detalhes = input.detalhes;
        const pesquisa = data.find(
          (p) =>
            p.id.toLowerCase() === detalhes.toLowerCase() ||
            p.nome.toLowerCase().includes(detalhes.toLowerCase())
        );

        if (!pesquisa) {
          return erroNaoEncontrado(
            `Pesquisa "${input.detalhes}" não encontrada. Use ibge_pesquisas() sem parâmetros para listar todas.`
          );
        }

        return {
          ...formatPesquisaDetalhes(pesquisa),
          provenance: provenienciaIbge({
            fonte: "AGREGADOS",
            url,
            chaveCache: key,
            pesquisa: `API de Agregados (tabelas da pesquisa ${pesquisa.id})`,
            dataset: pesquisa.id,
          }),
        };
      }

      // Filter by busca if specified
      let filtered = data;
      if (input.busca) {
        const busca = input.busca;
        filtered = data.filter((p) => casaPesquisa(p, busca));
      }

      if (filtered.length === 0) {
        return erroNaoEncontrado(
          input.busca
            ? `Nenhuma pesquisa encontrada para: "${input.busca}"`
            : "Nenhuma pesquisa encontrada."
        );
      }

      return {
        ...formatPesquisasLista(filtered, input),
        provenance: provenienciaIbge({
          fonte: "AGREGADOS",
          url,
          chaveCache: key,
          pesquisa: "API de Agregados (catálogo de pesquisas do IBGE)",
        }),
      };
    } catch (error) {
      return erroDoCatch(error, "ibge_pesquisas", { busca: input.busca }, [
        "ibge_sidra_tabelas",
        "ibge_sidra",
      ]);
    }
  });
}

function formatPesquisasLista(
  pesquisas: PesquisaCompleta[],
  input: PesquisasInput
): StructuredToolResult {
  let output = `## Pesquisas do IBGE\n\n`;

  if (input.busca) {
    output += `**Busca:** "${input.busca}"\n`;
  }

  output += `**Total:** ${pesquisas.length} pesquisas\n\n`;

  // Summary table using createMarkdownTable
  const headers = ["Código", "Pesquisa", "Tabelas"];
  const rows = pesquisas.map((p) => [p.id, truncate(p.nome, 60), p.agregados.length]);

  output += createMarkdownTable(headers, rows, {
    alignment: ["left", "left", "right"],
  });

  output += "\n---\n\n";

  // Category groups (common prefixes)
  const categorias = categorizarPesquisas(pesquisas);
  if (Object.keys(categorias).length > 1) {
    output += "### Pesquisas por Categoria\n\n";
    for (const [categoria, items] of Object.entries(categorias)) {
      output += `**${categoria}:** ${items.length} pesquisas\n`;
    }
    output += "\n";
  }

  output += '_Use `ibge_pesquisas(detalhes="CODIGO")` para ver as tabelas de uma pesquisa._\n';
  output += '_Use `ibge_sidra_tabelas(pesquisa="CODIGO")` para buscar tabelas específicas._\n';

  return {
    markdown: output,
    structured: {
      modo: "lista",
      pesquisas: pesquisas.map((p) => ({
        id: p.id,
        nome: p.nome,
        totalTabelas: p.agregados.length,
      })),
      total: pesquisas.length,
      ...(input.busca ? { busca: input.busca } : {}),
    },
  };
}

function formatPesquisaDetalhes(pesquisa: PesquisaCompleta): StructuredToolResult {
  let output = `## Pesquisa: ${pesquisa.nome}\n\n`;

  output += `**Código:** ${pesquisa.id}\n`;
  output += `**Total de tabelas:** ${pesquisa.agregados.length}\n\n`;

  // List all tables using createMarkdownTable
  output += "### Tabelas Disponíveis\n\n";

  const headers = ["Código", "Nome da Tabela"];
  const rows = pesquisa.agregados.map((ag) => [ag.id, truncate(ag.nome, 70)]);

  output += createMarkdownTable(headers, rows, {
    alignment: ["right", "left"],
  });

  output += "\n---\n\n";
  output += '_Use `ibge_sidra_metadados(tabela="CODIGO")` para ver detalhes de uma tabela._\n';
  output += '_Use `ibge_sidra(tabela="CODIGO")` para consultar os dados._\n';

  return {
    markdown: output,
    structured: {
      modo: "detalhes",
      pesquisa: {
        id: pesquisa.id,
        nome: pesquisa.nome,
        totalTabelas: pesquisa.agregados.length,
        tabelas: pesquisa.agregados.map((ag) => ({ id: ag.id, nome: ag.nome })),
      },
    },
  };
}

function categorizarPesquisas(pesquisas: PesquisaCompleta[]): Record<string, PesquisaCompleta[]> {
  const categorias: Record<string, PesquisaCompleta[]> = {};

  const keywords: Record<string, string[]> = {
    Censos: ["censo", "contagem"],
    "Trabalho e Renda": ["pnad", "trabalho", "emprego", "rendimento", "ocupação"],
    Economia: ["pib", "contas", "produção", "industrial", "comércio", "serviços"],
    Agropecuária: ["agrícola", "agropecuária", "pecuária", "safra", "abate"],
    Preços: ["preço", "inflação", "ipca", "inpc", "custo"],
    Saúde: ["saúde", "pns"],
    Educação: ["educação", "ensino"],
    Demografia: ["população", "natalidade", "mortalidade", "nupcialidade"],
    Outras: [],
  };

  for (const p of pesquisas) {
    const nomeLower = p.nome.toLowerCase();
    let categorized = false;

    for (const [cat, terms] of Object.entries(keywords)) {
      if (cat === "Outras") continue;
      if (terms.some((t) => nomeLower.includes(t))) {
        if (!categorias[cat]) categorias[cat] = [];
        categorias[cat].push(p);
        categorized = true;
        break;
      }
    }

    if (!categorized) {
      if (!categorias["Outras"]) categorias["Outras"] = [];
      categorias["Outras"].push(p);
    }
  }

  // Remove empty categories
  for (const key of Object.keys(categorias)) {
    if (categorias[key].length === 0) {
      delete categorias[key];
    }
  }

  return categorias;
}

const semAcento = (t: string): string => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const PALAVRAS_DE_LIGACAO = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "por",
  "e",
  "a",
  "o",
  "em",
  "para",
  "na",
  "no",
]);

/** "Pesquisa Nacional por Amostra de Domicílios Contínua" → "pnadc". */
export function siglaDaPesquisa(nome: string): string {
  return semAcento(nome)
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !PALAVRAS_DE_LIGACAO.has(w))
    .map((w) => w[0])
    .join("");
}

/**
 * The source lists surveys by full name only, and people search by the acronym: "PNAD" found
 * nothing (2026-12-02). Accent-insensitive on id and name, plus the acronym of the name's initials
 * for a one-word term of 3+ letters (PNAD, PNADC, POF, PIA).
 */
export function casaPesquisa(p: { id: string; nome: string }, busca: string): boolean {
  const termo = semAcento(busca.trim());
  if (!termo) return true;
  if (semAcento(p.id).includes(termo) || semAcento(p.nome).includes(termo)) return true;
  return /^[a-z0-9]{3,}$/.test(termo) && siglaDaPesquisa(p.nome).startsWith(termo);
}
