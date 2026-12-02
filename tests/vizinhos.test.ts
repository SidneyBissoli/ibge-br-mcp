import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ibgeVizinhos } from "../src/tools/vizinhos.js";
import { cache } from "../src/cache.js";
import { mockResponse } from "./helpers.js";

const mockFetch = vi.fn();
global.fetch = mockFetch;

// Minimal Municipio shape used by the tool — with the mesoregion id, which is what decides.
function mun(id: number, nome: string, meso: number, sigla = "SP") {
  return {
    id,
    nome,
    microrregiao: { mesorregiao: { id: meso, UF: { sigla } } },
  };
}

const municipioMatriz = mun(3550308, "São Paulo", 3515);

// Real codes and mesoregions (Localidades API, read 2026-12-02). Until then the tool compared
// the first 4 digits of the code, which do not encode the mesoregion, and this fixture pinned
// that defect. São Manuel shares the "3550" prefix and is in Bauru (3504): it must stay out;
// Osasco and Guarulhos share nothing in the code and are in Metropolitana de São Paulo (3515).
const stateMunicipios = [
  mun(3550308, "São Paulo", 3515),
  mun(3518800, "Guarulhos", 3515),
  mun(3534401, "Osasco", 3515),
  mun(3550100, "São Manuel", 3504),
];

const malhaFeature = { type: "Feature", geometry: { type: "MultiPolygon", coordinates: [] } };

describe("ibge_vizinhos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cache.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("by code", () => {
    it("returns neighbors in the same mesoregion", async () => {
      // 1. /municipios/3550308  2. /estados/35/municipios
      // 3. malha (fetchWithRetry)  4. /estados/35/municipios (cache hit)
      mockFetch
        .mockResolvedValueOnce(mockResponse(municipioMatriz))
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));

      const { markdown: result } = await ibgeVizinhos({ municipio: "3550308", incluir_dados: false });

      expect(result).toContain("Municípios Próximos: São Paulo");
      expect(result).toContain("**Código IBGE:** 3550308");
      // the same MESOREGION shows up (not the same code prefix); the matriz doesn't
      expect(result).toContain("Guarulhos");
      expect(result).toContain("Osasco");
      expect(result).not.toContain("São Manuel");
      expect(result).toContain("mesma mesorregião");
    });

    it("enriches with population when incluir_dados=true", async () => {
      // base 3 fetches, then ONE SIDRA query for every neighbour (rows keyed by D1C)
      mockFetch
        .mockResolvedValueOnce(mockResponse(municipioMatriz))
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature))
        .mockResolvedValueOnce(
          mockResponse([
            { V: "Valor", D1C: "Município (Código)" },
            { V: "1291771", D1C: "3518800" },
            { V: "728615", D1C: "3534401" },
          ])
        );

      const { markdown: result } = await ibgeVizinhos({ municipio: "3550308", incluir_dados: true });

      expect(result).toContain("População");
      expect(result).toContain("1.291.771");
      expect(result).toContain("728.615");
      const sidra = mockFetch.mock.calls.map((c) => String(c[0])).filter((u) => u.includes("/agregados/4709"));
      expect(sidra).toHaveLength(1);
      expect(decodeURIComponent(sidra[0]!)).toContain("3518800,3534401");
    });

    it("says the radius was NOT applied instead of ignoring it", async () => {
      mockFetch
        .mockResolvedValueOnce(mockResponse(municipioMatriz))
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));
      const { markdown: result } = await ibgeVizinhos({ municipio: "3550308", raio: 30 });
      expect(result).toContain("raio de 30 km NÃO foi aplicado");
    });

    it("falls back when the malha is absent (no neighbors)", async () => {
      // municipio ok, state list ok, malha 404 -> getVizinhosFromMalha returns []
      mockFetch
        .mockResolvedValueOnce(mockResponse(municipioMatriz))
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse({}, 404));

      const { markdown: result } = await ibgeVizinhos({ municipio: "3550308" });

      expect(result).toContain("Municípios Vizinhos: São Paulo");
      expect(result).toContain("Não foi possível determinar os municípios vizinhos");
    });

    it("a malha que FALHA não vira 'sem vizinhos' — sobe como erro da fonte", async () => {
      // Até 30/09/2026 um 5xx/rede na malha virava `[]` e a resposta dizia
      // "Não foi possível determinar os municípios vizinhos".
      mockFetch
        .mockResolvedValueOnce(mockResponse(municipioMatriz))
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockRejectedValueOnce(new Error("HTTP 500: boom"));

      const { markdown: result, isError } = await ibgeVizinhos({ municipio: "3550308" });

      expect(isError).toBe(true);
      expect(result).not.toContain("Não foi possível determinar os municípios vizinhos");
      expect(result).toContain("**Código HTTP:** 500");
    });

    it("reports a not-found municipality when the lookup fails", async () => {
      // Code with a valid UF prefix (35) so it passes isValidIbgeCode, but the
      // lookup 404s -> getMunicipioInfo swallows the error and returns null.
      // A API responde ausência com `[]` e HTTP 200 (medido em 22/09/2026).
      mockFetch.mockResolvedValueOnce(mockResponse([]));
      const { markdown: result } = await ibgeVizinhos({ municipio: "3599999" });
      expect(result).toContain("não encontrado");
    });

    it("rejects a 7-digit code with an invalid UF prefix", async () => {
      const { markdown: result } = await ibgeVizinhos({ municipio: "9999999" });
      expect(result).toContain("inválido");
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe("by name + uf", () => {
    it("requires uf when searching by name", async () => {
      const { markdown: result } = await ibgeVizinhos({ municipio: "Campinas" });
      expect(result).toContain("uf");
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("rejects an unrecognizable uf", async () => {
      const { markdown: result } = await ibgeVizinhos({ municipio: "Campinas", uf: "ZZ" });
      expect(result).toContain("uf");
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("resolves a municipality by name and lists its neighbors", async () => {
      // 1. /estados/35/municipios (findMunicipioByName)
      // 2. /estados/35/municipios (getMunicipiosByUf — cache hit, same url)
      // 3. malha  (4. cache hit)
      mockFetch
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));

      const { markdown: result } = await ibgeVizinhos({ municipio: "São Paulo", uf: "SP" });

      expect(result).toContain("Municípios Próximos: São Paulo");
      expect(result).toContain("Osasco");
    });

    it("accepts uf as sigla, name or code interchangeably", async () => {
      // sigla SP -> /estados/35/...
      mockFetch
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));
      await ibgeVizinhos({ municipio: "São Paulo", uf: "SP" });
      expect(String(mockFetch.mock.calls[0]?.[0])).toContain("/estados/35/municipios");

      cache.clear();
      vi.clearAllMocks();
      // numeric code 35
      mockFetch
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));
      await ibgeVizinhos({ municipio: "São Paulo", uf: "35" });
      expect(String(mockFetch.mock.calls[0]?.[0])).toContain("/estados/35/municipios");

      cache.clear();
      vi.clearAllMocks();
      // full name
      mockFetch
        .mockResolvedValueOnce(mockResponse(stateMunicipios))
        .mockResolvedValueOnce(mockResponse(malhaFeature));
      await ibgeVizinhos({ municipio: "São Paulo", uf: "São Paulo" });
      expect(String(mockFetch.mock.calls[0]?.[0])).toContain("/estados/35/municipios");
    });

    it("reports not-found when the named municipality is absent", async () => {
      mockFetch.mockResolvedValueOnce(mockResponse(stateMunicipios));
      const { markdown: result } = await ibgeVizinhos({ municipio: "Xyzqqq", uf: "SP" });
      expect(result).toContain("não encontrado");
    });
  });
});
