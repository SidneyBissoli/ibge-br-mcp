/**
 * Layer 3 of the four-layer test plan: every case of `tests/support/tool-cases.ts` runs inside
 * `npm test`, offline, against the source's own recorded answer (`tests/fixtures/tools/<id>.json[.gz]`,
 * written only by `scripts/record-tool-fixtures.ts`).
 *
 * Red here = OUR code changed what a tool answers to the same source bytes. The live layer
 * (`tests/live/tools-live.live.test.ts`) runs the same checks against the real APIs.
 *
 * Replay (`@sbissoli/mcp-tool-tests`) matches method + URL + body, fails on a request with no
 * recording, and every recorded request must be consumed — a leftover means the tool stopped
 * asking the source something it used to ask (re-record). Also the SIZE gate: no replayed answer
 * may exceed what the client receives (`LIMITE_RESPOSTA_CARACTERES`, ~80k characters).
 */

import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { LIMITE_RESPOSTA_CARACTERES, lerGravacao, reproduzirFetch } from "@sbissoli/mcp-tool-tests";
import { chamarTool, fecharCliente } from "../support/chamar-tool.js";
import { TOOL_CASES } from "../support/tool-cases.js";

const DIR = join(process.cwd(), "tests", "fixtures", "tools");

vi.setConfig({ testTimeout: 30_000 });

afterAll(async () => {
  await fecharCliente();
});

describe("Camada 3 — toda tool reproduzida contra a resposta gravada da fonte", () => {
  for (const c of TOOL_CASES) {
    it(`${c.tool} — ${c.protege}`, async () => {
      const g = lerGravacao(join(DIR, c.id));
      expect(g, `sem gravação — npm run fixtures:record -- ${c.id}`).toBeDefined();
      expect(g!.args, "os args do caso mudaram desde a gravação — regravar").toEqual(c.args);

      const r = reproduzirFetch(g!.interacoes);
      try {
        const res = await chamarTool(c.tool, c.args);
        c.check(res.estruturado, res.texto);
        expect(res.texto.length, "resposta maior do que o cliente recebe — pagine, filtre ou pode").toBeLessThan(
          LIMITE_RESPOSTA_CARACTERES
        );
      } finally {
        r.parar();
      }
      expect(r.naoGravados, "pedidos sem gravação — a tool pergunta outra coisa à fonte; regravar").toEqual([]);
      expect(r.pendentes(), "idas gravadas que a tool não faz mais — regravar").toEqual([]);
    });
  }
});
