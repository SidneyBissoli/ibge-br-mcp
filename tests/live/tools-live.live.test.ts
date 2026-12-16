/**
 * Layer 2 of the four: every tool, through the real server (`createServer` of the stdio channel,
 * as an MCP client), against the REAL IBGE APIs, with its case's CONTENT check
 * (`tests/support/tool-cases.ts`). Runs on the weekly integration cron (`integration.yml`) with
 * INTEGRATION_TESTS=1; skipped in `npm test`.
 *
 * Reading a red: the same case runs in `tests/tools/tool-replay.test.ts` against the recorded
 * answer. Replay green + live red = the SOURCE changed (re-record with `npm run fixtures:record --
 * <id>` after understanding the change); replay red = our code.
 *
 * A tool that answers `isError` arrives here as a plain `Error` (not an assertion), and `aoVivo`
 * reads it as the source failing — a warning, not a red; our own errors are the replay's job. A
 * failing check is an assertion: a real defect or a real change in the data.
 */

import { afterAll, describe, expect } from "vitest";
import { suiteAoVivo } from "@sbissoli/mcp-live-source/vitest";
import { CATALOG } from "../../evals/catalog.js";
import { chamarTool, fecharCliente } from "../support/chamar-tool.js";
import { TOOL_CASES } from "../support/tool-cases.js";
import { CASO_FERRAMENTA, SUITE_AO_VIVO } from "../integration-fetch.js";

const LIVE = process.env.INTEGRATION_TESTS === "1" || process.env.INTEGRATION_TESTS === "true";
const { aoVivo } = suiteAoVivo(SUITE_AO_VIVO);

afterAll(async () => {
  await fecharCliente();
});

describe.skipIf(!LIVE)("Camada 2 — toda tool, ao vivo, com conteúdo conferido", () => {
  for (const c of TOOL_CASES) {
    aoVivo(
      `${c.tool} — ${c.protege}`,
      async () => {
        const r = await chamarTool(c.tool, c.args);
        c.check(r.estruturado, r.texto);
      },
      { endpoint: c.id, ...CASO_FERRAMENTA }
    );
  }
});

/** The `- label: arg="value", ...` examples a tool's description offers to the model. */
function exemplos(tool: string): Array<{ rotulo: string; args: Record<string, string> }> {
  const descricao = CATALOG.tools.find((t) => t.name === tool)?.description ?? "";
  return [...descricao.matchAll(/^- ([^:\n]+): (tabela=".*)$/gm)].map(([, rotulo, args]) => ({
    rotulo: rotulo as string,
    args: Object.fromEntries(
      [...(args as string).matchAll(/(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v])
    ),
  }));
}

/** What the source's table name must say for the subject an example's label announces. */
const ASSUNTO: Array<[RegExp, RegExp]> = [
  [/unemployment/i, /desocupa/i],
  [/population|census/i, /popula/i],
];

describe.skipIf(!LIVE)("Os exemplos SIDRA das descrições trazem o que o rótulo promete", () => {
  // Until 6.4.1 "PNAD unemployment" pointed at the density table (it answered, off-subject) and
  // "Brazil population 2023" at a year table 6579 does not publish (it came back empty).
  for (const tool of ["ibge_sidra", "ibge_sidra_metadados"]) {
    for (const { rotulo, args } of exemplos(tool)) {
      aoVivo(
        `${tool} — ${rotulo}`,
        async () => {
          const assunto = ASSUNTO.find(([r]) => r.test(rotulo))?.[1];
          expect(assunto, "rótulo sem assunto em ASSUNTO").toBeDefined();
          const meta = await chamarTool("ibge_sidra_metadados", { tabela: args.tabela });
          expect(meta.texto.split("\n").slice(0, 8).join("\n")).toMatch(assunto as RegExp);
          if (tool === "ibge_sidra") {
            const { estruturado } = await chamarTool(tool, args);
            expect((estruturado as { registros: unknown[] }).registros.length).toBeGreaterThan(0);
          }
        },
        { endpoint: `exemplo-${tool}`, ...CASO_FERRAMENTA }
      );
    }
  }
  // The regex above must keep finding them, or this block passes by testing nothing.
  aoVivo(
    "há exemplos a conferir",
    async () => {
      expect(exemplos("ibge_sidra").length).toBeGreaterThanOrEqual(3);
      expect(exemplos("ibge_sidra_metadados").length).toBeGreaterThanOrEqual(3);
    },
    CASO_FERRAMENTA
  );
});
