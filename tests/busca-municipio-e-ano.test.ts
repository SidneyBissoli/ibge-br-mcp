import { createIndex } from "@sbissoli/mcp-search";
import { describe, expect, it } from "vitest";
import { entradasMunicipios, entradasSidra } from "../src/tools/deep-research.js";

/** Rows of the real catalogue (2026-12-16) that used to come first for the wrong question. */
const indice = createIndex([
  ...entradasSidra([
    {
      id: "CD",
      nome: "Censo Demográfico",
      agregados: [
        { id: "2022", nome: "Moradores em domicílios particulares permanentes por densidade de moradores por dormitório" },
        { id: "1288", nome: "População nos Censos Demográficos por situação do domicílio" },
      ],
    },
    {
      id: "PM",
      nome: "Pesquisa Mensal de Emprego",
      agregados: [{ id: "1168", nome: "Taxa média anual de desocupação, das Regiões Metropolitanas de Recife, Salvador, São Paulo e Porto Alegre" }],
    },
  ]),
  ...entradasMunicipios([
    { "municipio-id": 3550308, "municipio-nome": "São Paulo", "UF-sigla": "SP" },
    { "municipio-id": 1303908, "municipio-nome": "São Paulo de Olivença", "UF-sigla": "AM" },
  ]),
]);
const primeiro = (consulta: string) => indice.search(consulta)[0]?.id;

describe("search — município pelo nome e ano na pergunta (mcp-search >= 0.11.1)", () => {
  it("o nome do município traz o município, não a tabela que o cita", () => {
    expect(primeiro("São Paulo")).toBe("mun:3550308");
    expect(primeiro("sao paulo (SP)")).toBe("mun:3550308");
  });

  it("o ano da pergunta não traz a tabela de mesmo número; o código pedido, sim", () => {
    expect(primeiro("população censo 2022")).toBe("sidra:1288");
    expect(primeiro("2022")).toBe("sidra:2022");
    expect(primeiro("tabela 2022")).toBe("sidra:2022");
  });
});
