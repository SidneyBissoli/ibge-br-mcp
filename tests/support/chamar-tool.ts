/**
 * One MCP test client over the real `createServer` (stdio channel), shared by the live layer,
 * the replay layer, the coverage guard and the recorder (`@sbissoli/mcp-tool-tests/cliente`).
 *
 * Before EVERY call: the request cache is cleared and the Deep Research index dropped — otherwise
 * the second case that asks the same URL is served from memory, its recording comes out empty and
 * the replay passes without ever reaching the "source".
 */

import { criarClienteDeTeste } from "@sbissoli/mcp-tool-tests/cliente";
import { cache } from "../../src/cache.js";
import { createServer } from "../../src/server.js";
import { limparIndice } from "../../src/tools/deep-research.js";

const cliente = criarClienteDeTeste({
  criarServidor: () => createServer() as never,
  antesDeCadaChamada: () => {
    cache.clear();
    limparIndice();
  },
});

export const chamarTool = (nome: string, args: Record<string, unknown>) => cliente.chamarTool(nome, args);
export const nomesDasTools = () => cliente.nomesDasTools();
export const fecharCliente = () => cliente.fechar();
