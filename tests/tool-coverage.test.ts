/**
 * Layer 1 of the four: every tool the server advertises in `tools/list` is covered by every layer —
 * a content-checked case (layers 2 and 3), a recording of the SAME call (layer 3), a tool-selection
 * query (4a) and an answer-eval question (4b) — and nothing names a tool that no longer exists.
 * Derived from the live `tools/list`, so a new tool fails here until it is covered.
 */

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gravacoesOrfas, lerGravacao } from "@sbissoli/mcp-tool-tests";
import { ANSWER_QUESTIONS } from "../evals/answers.js";
import { FIXTURES } from "../evals/fixtures/queries.js";
import { fecharCliente, nomesDasTools } from "./support/chamar-tool.js";
import { TOOL_CASES } from "./support/tool-cases.js";

const DIR = join(process.cwd(), "tests", "fixtures", "tools");

let tools: string[] = [];

beforeAll(async () => {
  tools = await nomesDasTools();
});

afterAll(async () => {
  await fecharCliente();
});

const faltando = (cobertas: Iterable<string>): string[] => {
  const set = new Set(cobertas);
  return tools.filter((t) => !set.has(t));
};
const inexistentes = (citadas: Iterable<string>): string[] => [...new Set(citadas)].filter((n) => !tools.includes(n));

describe("Camada 1 — toda tool é coberta por todas as camadas", () => {
  it("o registro não está vazio (o guarda passaria no vazio)", () => {
    expect(tools.length).toBeGreaterThanOrEqual(23);
  });

  it("camadas 2+3: toda tool tem um caso com conteúdo conferido; ids únicos", () => {
    expect(faltando(TOOL_CASES.map((c) => c.tool)), "tools sem caso em tests/support/tool-cases.ts").toEqual([]);
    expect(inexistentes(TOOL_CASES.map((c) => c.tool))).toEqual([]);
    const ids = TOOL_CASES.map((c) => c.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it("camada 3: todo caso tem gravação da MESMA chamada, e nenhuma gravação está órfã", () => {
    const problemas: string[] = [];
    for (const c of TOOL_CASES) {
      const g = lerGravacao(join(DIR, c.id));
      if (!g) problemas.push(`${c.id}: sem gravação — npm run fixtures:record -- ${c.id}`);
      else if (g.tool !== c.tool || JSON.stringify(g.args) !== JSON.stringify(c.args)) {
        problemas.push(`${c.id}: gravado para ${g.tool} ${JSON.stringify(g.args)} — o caso mudou, regravar`);
      }
    }
    const arquivos = existsSync(DIR) ? readdirSync(DIR) : [];
    for (const id of gravacoesOrfas(arquivos, TOOL_CASES.map((c) => c.id))) {
      problemas.push(`${id}: gravação sem caso — apagar`);
    }
    expect(problemas).toEqual([]);
  });

  it("4a: toda tool tem consulta de seleção (evals/fixtures/queries.ts)", () => {
    const citadas = FIXTURES.flatMap((f) => f.expectedTools);
    expect(faltando(citadas), "tools sem consulta de seleção").toEqual([]);
    expect(inexistentes(citadas)).toEqual([]);
  });

  it("4b: toda tool tem pergunta de resposta (evals/answers.ts); ids únicos", () => {
    expect(faltando(ANSWER_QUESTIONS.map((q) => q.tool)), "tools sem pergunta em evals/answers.ts").toEqual([]);
    expect(inexistentes(ANSWER_QUESTIONS.flatMap((q) => [q.tool, ...(q.alsoOk ?? [])]))).toEqual([]);
    const ids = ANSWER_QUESTIONS.map((q) => q.id);
    expect(ids.length).toBe(new Set(ids).size);
  });
});
