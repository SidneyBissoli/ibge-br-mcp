import { describe, expect, it } from "vitest";
import { casaPesquisa, siglaDaPesquisa } from "../src/tools/pesquisas.js";

// Names as the Agregados API lists them (read 2026-12-02).
const PNAD = { id: "PD", nome: "Pesquisa Nacional por Amostra de Domicílios" };
const PNADC = { id: "DD", nome: "Pesquisa Nacional por Amostra de Domicílios Contínua trimestral" };
const POF = { id: "XX", nome: "Pesquisa de Orçamentos Familiares" };

describe("ibge_pesquisas — busca por sigla e sem acento", () => {
  it("a sigla sai das iniciais, sem as palavras de ligação", () => {
    expect(siglaDaPesquisa(PNAD.nome)).toBe("pnad");
    expect(siglaDaPesquisa(PNADC.nome)).toBe("pnadct");
    expect(siglaDaPesquisa(POF.nome)).toBe("pof");
  });
  it("PNAD acha a PNAD e as Contínuas; PNADC só as Contínuas", () => {
    expect(casaPesquisa(PNAD, "PNAD")).toBe(true);
    expect(casaPesquisa(PNADC, "pnad")).toBe(true);
    expect(casaPesquisa(PNADC, "PNADC")).toBe(true);
    expect(casaPesquisa(PNAD, "PNADC")).toBe(false);
  });
  it("nome sem acento acha o nome com acento", () => {
    expect(casaPesquisa(PNAD, "domicilios")).toBe(true);
    expect(casaPesquisa(POF, "orcamentos")).toBe(true);
  });
  it("sigla curta ou com espaço não vira sigla (evita casar tudo)", () => {
    expect(casaPesquisa(POF, "po")).toBe(false);
    expect(casaPesquisa(PNAD, "p n")).toBe(false);
  });
});
