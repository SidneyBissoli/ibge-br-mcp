/**
 * Medição de obtenção na telemetria (blob11/double4/double5, src/analytics.ts).
 *
 * Contrato de proveniência 2.0: a dificuldade de obtenção (idas, tentativas,
 * anomalias) é gravada na linha da chamada de tool do Analytics Engine, nas
 * posições fixas da frota (`colunasDeObtencao`, do @sbissoli/mcp-telemetry) —
 * desde o tempo 1 (6.0.0). No tempo 2 (6.1.0) o contrato 2.0 foi ligado: o
 * `retrieval` SAI da resposta (structuredContent, _meta e rodapé) e a medição
 * fica só na telemetria. Aqui se prova o caminho inteiro — tool real do registerAll, fetch
 * mockado, hook `record` do Worker, `withAnalytics` — e não só a função de
 * gravação.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { buildServer } from "../src/server.js";
import { withAnalytics, type RequestTag } from "../src/analytics.js";
import { cache } from "../../dist/cache.js";

interface DataPoint {
  indexes?: string[];
  blobs?: string[];
  doubles?: number[];
}

const TAG: RequestTag = { self: false, country: "BR", asOrg: "Claro NXT", sessao: "" };

const ESTADOS = [
  {
    id: 35,
    sigla: "SP",
    nome: "São Paulo",
    regiao: { id: 3, sigla: "SE", nome: "Sudeste" },
  },
];

function fakeDataset(): { points: DataPoint[]; dataset: AnalyticsEngineDataset } {
  const points: DataPoint[] = [];
  return {
    points,
    dataset: {
      writeDataPoint: (p?: unknown) => {
        points.push(p as DataPoint);
      },
    } as AnalyticsEngineDataset,
  };
}

async function connect(server: McpServer) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "worker-test", version: "0.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

/** Espera o flush do "ok" (microtask) do withAnalytics. */
const microtasks = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.unstubAllGlobals();
  cache.clear();
});

describe("medição de obtenção na linha da chamada de tool", () => {
  it("chamada que foi à origem grava anomalias/idas/tentativas medidas; a resposta não leva retrieval", async () => {
    // 1ª tentativa: 429 com Retry-After 0 (repetível, sem espera); 2ª: 200.
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429, headers: { "Retry-After": "0" } }))
      .mockResolvedValue(new Response(JSON.stringify(ESTADOS), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { points, dataset } = fakeDataset();
    const client = await connect(buildServer(withAnalytics(() => {}, dataset, TAG)));
    const result = await client.callTool({ name: "ibge_estados", arguments: {} });
    await microtasks();

    expect(result.isError).not.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(points).toHaveLength(1);
    const linha = points[0]!;
    expect(linha.blobs?.[0]).toBe("ibge_estados");
    expect(linha.blobs?.[1]).toBe("ok");
    expect(linha.blobs?.[10]).toBe("rate_limited:1"); // blob11
    expect(linha.doubles).toEqual([0, 0, 0, 1, 2]); // erro, cache, cache, idas, tentativas

    // Contrato 2.0 (tempo 2): a medição acima — instável, 2 tentativas — NÃO
    // chega ao leitor por nenhum dos três canais; o resto da proveniência sim.
    const prov = (result.structuredContent as { provenance?: Record<string, unknown> }).provenance;
    expect(prov).toBeDefined();
    expect(prov).toHaveProperty("source");
    expect(prov).toHaveProperty("revision");
    expect(prov).not.toHaveProperty("retrieval");
    const meta = result._meta as Record<string, Record<string, unknown>>;
    const metaProv = meta["br.com.sidneybissoli.ibge/provenance"];
    expect(metaProv).toBeDefined();
    expect(metaProv).not.toHaveProperty("retrieval");
    const texto = (result.content as Array<{ type: string; text?: string }>)
      .map((c) => c.text ?? "")
      .join(" ");
    expect(texto).toContain("Fonte: IBGE");
    expect(texto).not.toMatch(/Obten[cç][aã]o inst[aá]vel/i);
    expect(JSON.stringify(result)).not.toContain("retrieval");
    expect(JSON.stringify(result)).not.toContain("rate_limited");
    await client.close();
  });

  it("chamada servida do cache (sem ida à origem) grava \"\", 0, 0", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(ESTADOS), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { points, dataset } = fakeDataset();
    const client = await connect(buildServer(withAnalytics(() => {}, dataset, TAG)));
    await client.callTool({ name: "ibge_estados", arguments: {} }); // aquece o cache
    await microtasks();
    const result = await client.callTool({ name: "ibge_estados", arguments: {} });
    await microtasks();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(points).toHaveLength(2);
    expect(points[0]!.blobs?.[10]).toBe("");
    expect(points[0]!.doubles).toEqual([0, 0, 0, 1, 1]);
    expect(points[1]!.blobs?.[10]).toBe("");
    expect(points[1]!.doubles).toEqual([0, 0, 0, 0, 0]);
    // A resposta do cache também não leva retrieval (nem o null de "não mediu").
    const prov = (result.structuredContent as { provenance?: Record<string, unknown> }).provenance;
    expect(prov).toBeDefined();
    expect(prov).not.toHaveProperty("retrieval");
    await client.close();
  });

  it("chamada que falhou na origem grava a linha de erro COM a medição", async () => {
    // 404 não repete: uma ida, uma tentativa, anomalia http_4xx.
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not found", { status: 404 })));

    const { points, dataset } = fakeDataset();
    const client = await connect(buildServer(withAnalytics(() => {}, dataset, TAG)));
    const result = await client.callTool({ name: "ibge_estados", arguments: {} });
    await microtasks();

    expect(result.isError).toBe(true);
    expect(points).toHaveLength(1);
    expect(points[0]!.blobs?.[1]).toBe("error");
    expect(points[0]!.doubles?.[0]).toBe(1);
    expect(points[0]!.doubles?.slice(3)).toEqual([1, 1]);
    await client.close();
  });

  it("search (registrado pelo @sbissoli/mcp-search) também leva a medição da chamada", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { points, dataset } = fakeDataset();
    const client = await connect(buildServer(withAnalytics(() => {}, dataset, TAG)));
    await client.callTool({ name: "search", arguments: { query: "população" } });
    await microtasks();

    const linha = points.find((p) => p.blobs?.[0] === "search");
    expect(linha).toBeDefined();
    const idas = fetchMock.mock.calls.length;
    expect(idas).toBeGreaterThan(0);
    expect(linha!.doubles?.slice(3)).toEqual([idas, idas]);
    await client.close();
  });
});
