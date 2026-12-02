/**
 * Records, for each case of `tests/support/tool-cases.ts`, the IBGE APIs' REAL answers to that
 * call into `tests/fixtures/tools/<id>.json` (`.json.gz` above 64 KB) — the replay layer
 * (`tests/tools/tool-replay.test.ts`) serves them back.
 *
 *   npm run fixtures:record                  # every case
 *   npm run fixtures:record -- vizinhos ipca # cases whose id contains one of the terms
 *
 * A case is written only when its OWN check passes on the live answer: a recording that pins a
 * wrong answer would turn the replay into a guard of the defect. Recordings are never written by
 * hand — a fixture written from the parser's assumptions confirms the parser (this repository's
 * `ibge_vizinhos` tests pinned the prefix defect exactly that way until 2026-12-02).
 */

import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { escreverGravacao, gravarFetch } from "@sbissoli/mcp-tool-tests";
import { chamarTool, fecharCliente } from "../tests/support/chamar-tool.js";
import { TOOL_CASES } from "../tests/support/tool-cases.js";

export const DIR_GRAVACOES = join(process.cwd(), "tests", "fixtures", "tools");

const filtros = process.argv.slice(2);
mkdirSync(DIR_GRAVACOES, { recursive: true });

let escritos = 0;
let falhos = 0;
for (const c of TOOL_CASES) {
  if (filtros.length > 0 && !filtros.some((f) => c.id.includes(f))) continue;
  const gravadoEm = new Date().toISOString();
  const g = gravarFetch();
  let erro: string | undefined;
  try {
    const r = await chamarTool(c.tool, c.args);
    c.check(r.estruturado, r.texto);
  } catch (e) {
    erro = (e as Error).message;
  } finally {
    g.parar();
  }
  if (erro !== undefined) {
    falhos++;
    console.log(`FAIL  ${c.id} — not written: ${erro.slice(0, 300)}`);
    continue;
  }
  const base = join(DIR_GRAVACOES, c.id);
  for (const ext of [".json", ".json.gz"]) if (existsSync(base + ext)) rmSync(base + ext);
  const arquivo = escreverGravacao(base, { caso: c.id, tool: c.tool, args: c.args, gravadoEm, interacoes: g.interacoes });
  escritos++;
  console.log(`ok    ${c.id} (${g.interacoes.length} request(s) → ${arquivo.slice(DIR_GRAVACOES.length + 1)})`);
}
await fecharCliente();
console.log(`\n${escritos} written, ${falhos} failed`);
process.exit(falhos > 0 ? 1 : 0);
