import { describe, expect, it } from "vitest";
import { comProdutosDoCalendario, produtosDoTermo, type ProdutoIbge } from "../src/calendario-produtos.js";

// Entries as the catalogue /api/v1/produtos lists them (read 2026-12-16).
const CATALOGO: ProdutoIbge[] = [
  { id: 9256, sigla: "IPCA", titulo: "Índice Nacional de Preços ao Consumidor Amplo", catTitle: "NP-IPCA" },
  { id: 9260, sigla: "IPCA-15", titulo: "Índice Nacional de Preços ao Consumidor Amplo 15", catTitle: "NP-IPCA-15" },
  { id: 9262, sigla: "IPCA-E", titulo: "Índice Nacional de Preços ao Consumidor Amplo Especial", catTitle: "NP-IPCA-E" },
  { id: 9171, sigla: "PNAD Contínua", titulo: "Divulgação mensal#pnadc1", catTitle: "NP-Pesquisa Nacional por Amostra de Domicílios Contínua" },
  { id: 9173, sigla: "PNAD Contínua", titulo: "Divulgação trimestral#pnadc2", catTitle: "NP-Pesquisa Nacional por Amostra de Domicílios Contínua" },
  { id: 9127, sigla: "PNAD", titulo: "Volume Brasil#PNAD1", catTitle: "NP-Pesquisa Nacional por Amostra de Domicílios" },
  { id: 9294, sigla: "PIM-PF", titulo: "PIM-PF Brasil#pimpf1", catTitle: "NP-Pesquisa Industrial Mensal - Produção Física" },
  { id: 9300, sigla: "SCNT", titulo: "Sistema de Contas Nacionais Trimestrais", catTitle: "NP-Sistema de Contas Nacionais Trimestrais" },
  { id: 9054, sigla: "SCR", titulo: "Contas Regionais do Brasil", catTitle: "NP-Sistema de Contas Regionais" },
  { id: 9088, sigla: "", titulo: "Produto Interno Bruto dos Municípios", catTitle: "NP-Produto Interno Bruto dos Municípios" },
  { id: 22827, sigla: "", titulo: "Censo 2022#3", catTitle: "NP-Censo Demográfico" },
];
const ids = (termo: string): number[] => produtosDoTermo(CATALOGO, termo).map((p) => p.id);

describe("ibge_calendario — do termo aos produtos do IBGE", () => {
  it("IPCA é só o IPCA, por sigla ou por nome, sem os índices irmãos", () => {
    expect(ids("IPCA")).toEqual([9256]);
    expect(ids("indice nacional de precos ao consumidor amplo")).toEqual([9256]);
    expect(ids("ipca-15")).toEqual([9260]);
  });
  it("PNAD traz a PNAD e as Contínuas; PNADC, só as Contínuas", () => {
    expect(ids("PNAD")).toEqual([9171, 9173, 9127]);
    expect(ids("PNADC")).toEqual([9171, 9173]);
    expect(ids("PNAD trimestral")).toEqual([9173]);
  });
  it("PIB e GDP trazem as contas nacionais, regionais e municipais", () => {
    expect(ids("PIB")).toEqual([9300, 9054, 9088]);
    expect(ids("GDP")).toEqual([9300, 9054, 9088]);
  });
  it("começo de sigla com hífen e palavra do nome da pesquisa", () => {
    expect(ids("PIM")).toEqual([9294]);
    expect(ids("censo")).toEqual([22827]);
  });
  it("o abate, que só o calendário conhece, entra sem duplicar o que o catálogo já tem", () => {
    const abate = { id: 19111, titulo: "Pesquisas Trimestrais do Abate de Animais" };
    expect(produtosDoTermo(comProdutosDoCalendario(CATALOGO), "abate").map((p) => p.id)).toEqual([19111, 19120]);
    expect(comProdutosDoCalendario([abate]).filter((p) => p.id === 19111)).toEqual([abate]);
  });
  it("termo sem produto não casa com nada (e não vira calendário inteiro)", () => {
    expect(ids("xyzq")).toEqual([]);
    expect(ids("  ")).toEqual([]);
  });
});
