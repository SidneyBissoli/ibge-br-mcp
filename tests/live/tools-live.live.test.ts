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

import { afterAll, describe } from "vitest";
import { suiteAoVivo } from "@sbissoli/mcp-live-source/vitest";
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
