import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ibgeDatasaude, datasaudeOutputSchema } from "../src/tools/datasaude.js";
import { sidraRecords } from "../src/structured.js";
import { cache } from "../src/cache.js";
import { mockResponse } from "./helpers.js";

const mockFetch = vi.fn();
global.fetch = mockFetch;

// Table 7362 as the Agregados API publishes it (read 2026-12-02): the period is the 2018
// EDITION, the projected year is classification 1933 "Ano", with non-sequential ids.
const metadados7362 = {
  id: 7362,
  nome: "Esperança de vida ao nascer e Taxa de mortalidade infantil, por sexo",
  classificacoes: [
    { id: 2, nome: "Sexo", categorias: [{ id: 6794, nome: "Total" }] },
    {
      id: 1933,
      nome: "Ano",
      categorias: [
        { id: 116338, nome: "2000" },
        { id: 4336, nome: "2010" },
        { id: 49042, nome: "2026" },
        { id: 49046, nome: "2030" },
        { id: 49076, nome: "2060" },
      ],
    },
  ],
};

const CAB = {
  NC: "Nível Territorial (Código)", NN: "Nível Territorial", MC: "Unidade de Medida (Código)",
  MN: "Unidade de Medida", V: "Valor", D1C: "Unidade da Federação (Código)", D1N: "Unidade da Federação",
  D2C: "Ano (Código)", D2N: "Ano", D3C: "Variável (Código)", D3N: "Variável",
  D4C: "Ano (Código)", D4N: "Ano", D5C: "Sexo (Código)", D5N: "Sexo",
};
const linha = (cat: string, ano: string, v: string) => ({
  NC: "3", NN: "Unidade da Federação", MC: "1750", MN: "‰", V: v, D1C: "53", D1N: "Distrito Federal",
  D2C: "2018", D2N: "2018", D3C: "1940", D3N: "Taxa de mortalidade infantil",
  D4C: cat, D4N: ano, D5C: "6794", D5N: "Total",
});

function porUrl(dados: unknown[]) {
  mockFetch.mockImplementation(async (u: string) =>
    String(u).endsWith("/7362/metadados") ? mockResponse(metadados7362) : mockResponse(dados)
  );
}

describe("ibge_datasaude — indicadores de projeção (tabela 7362)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cache.clear();
  });
  afterEach(() => vi.restoreAllMocks());

  it("pede UMA variável e os anos projetados como classificação — sem isso a fonte devolve '..'", async () => {
    porUrl([CAB, linha("4336", "2010", "11.99"), linha("49046", "2030", "8.11")]);
    const r = await ibgeDatasaude({
      indicador: "mortalidade_infantil",
      nivel_territorial: "3",
      localidade: "53",
      periodo: "2010,2030",
    } as never);

    const dados = mockFetch.mock.calls.map((c) => decodeURIComponent(String(c[0]))).find((u) => u.includes("view=flat"))!;
    expect(dados).toContain("/variaveis/1940");
    expect(dados).toContain("classificacao=1933[4336,49046]");
    expect(r.markdown).toContain("Projeção, não dado observado");
    expect(r.markdown).toContain("ano projetado 2010, 2030");
    expect(r.markdown).toContain("11,99");
    expect(datasaudeOutputSchema.safeParse(r.structured).success).toBe(true);
  });

  it("'last' é o ano corrente, dentro do intervalo projetado", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    try {
      porUrl([CAB, linha("49042", "2026", "9.80")]);
      const r = await ibgeDatasaude({ indicador: "esperanca_vida" } as never);
      const dados = mockFetch.mock.calls.map((c) => decodeURIComponent(String(c[0]))).find((u) => u.includes("view=flat"))!;
      expect(dados).toContain("/variaveis/2503");
      expect(dados).toContain("classificacao=1933[49042]");
      expect(r.markdown).toContain("ano projetado 2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("ano fora da projeção é erro de contrato que diz o intervalo, sem consultar os dados", async () => {
    porUrl([]);
    const r = await ibgeDatasaude({ indicador: "esperanca_vida", periodo: "1990" } as never);
    expect(r.isError).toBe(true);
    expect(r.markdown).toContain("projeta de 2000 a 2060");
    expect(mockFetch.mock.calls.some((c) => String(c[0]).includes("view=flat"))).toBe(false);
  });
});

describe("sidraRecords — rótulo repetido não apaga a coluna anterior", () => {
  it("o segundo 'Ano' vira 'Ano (2)'", () => {
    const r = sidraRecords([CAB, linha("4336", "2010", "11.99")]);
    expect(r.colunas.filter((c) => c.startsWith("Ano"))).toEqual(["Ano (Código)", "Ano", "Ano (Código) (2)", "Ano (2)"]);
    expect(r.registros[0]!["Ano"]).toBe("2018");
    expect(r.registros[0]!["Ano (2)"]).toBe("2010");
  });
});
