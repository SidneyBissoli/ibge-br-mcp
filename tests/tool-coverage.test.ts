/**
 * Layer 1 of the four: every tool the server advertises in `tools/list` is covered by every layer —
 * a content-checked case (layers 2 and 3), a recording of the SAME call (layer 3), a tool-selection
 * query (4a) and an answer-eval question (4b) — and nothing names a tool that no longer exists.
 * Derived from the live `tools/list`, so a new tool fails here until it is covered.
 *
 * The guards are `@sbissoli/mcp-tool-tests`' (`problemasDeCobertura`, `problemasDeGravacao`); this
 * file only names the tables. Until 02/12/2026 it was a hand copy of the senado's checks, and the
 * copy had lost one: a case recorded both as `.json` and `.json.gz`.
 */

import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { problemasDeCobertura, problemasDeGravacao } from "@sbissoli/mcp-tool-tests";
import { ANSWER_QUESTIONS } from "../evals/answers.js";
import { FIXTURES } from "../evals/fixtures/queries.js";
import { fecharCliente, nomesDasTools } from "./support/chamar-tool.js";
import { TOOL_CASES } from "./support/tool-cases.js";

let tools: string[] = [];

beforeAll(async () => {
  tools = await nomesDasTools();
});

afterAll(async () => {
  await fecharCliente();
});

describe("Camada 1 — toda tool é coberta por todas as camadas", () => {
  it("casos (2+3), consultas de escolha (4a) e perguntas de resposta (4b) cobrem toda tool", () => {
    expect(
      problemasDeCobertura(
        tools,
        [
          { onde: "tests/support/tool-cases.ts", cobre: TOOL_CASES.map((c) => c.tool), ids: TOOL_CASES.map((c) => c.id) },
          { onde: "evals/fixtures/queries.ts", cobre: FIXTURES.flatMap((f) => f.expectedTools), ids: FIXTURES.map((f) => f.id) },
          {
            onde: "evals/answers.ts",
            cobre: ANSWER_QUESTIONS.map((q) => q.tool),
            cita: ANSWER_QUESTIONS.flatMap((q) => [q.tool, ...(q.alsoOk ?? [])]),
            ids: ANSWER_QUESTIONS.map((q) => q.id),
          },
        ],
        { minimoDeTools: 23 },
      ),
    ).toEqual([]);
  });

  it("camada 3: todo caso tem gravação da MESMA chamada, nenhuma órfã, nenhuma em .json E .json.gz", () => {
    expect(problemasDeGravacao({ casos: TOOL_CASES, pasta: join(process.cwd(), "tests", "fixtures", "tools") })).toEqual([]);
  });
});
