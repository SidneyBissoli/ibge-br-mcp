import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cache } from "../src/cache.js";
import { calendarioSchema, ibgeCalendario } from "../src/tools/calendario.js";

const vazio = { count: 1, page: 1, totalPages: 1, items: [{ id: 1, titulo: "x", data_divulgacao: "01/01/2026 09:00:00", tipo_id: 1, tipo: "Divulgação" }] };

describe("ibge_calendario — o cache distingue o que muda a resposta", () => {
  beforeEach(() => cache.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("outra `quantidade` é outra consulta (até a 6.3.0 voltava a página guardada)", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(vazio), { headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    await ibgeCalendario(calendarioSchema.parse({ quantidade: 3 }));
    await ibgeCalendario(calendarioSchema.parse({ quantidade: 20 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
