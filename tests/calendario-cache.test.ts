import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cache } from "../src/cache.js";
import { calendarioSchema, ibgeCalendario } from "../src/tools/calendario.js";

type Evento = { id: number; dataDivulgacao: string };

const evento = (id: number, data: string, tipo_id = 1) => ({
  id,
  titulo: `evento ${id}`,
  data_divulgacao: data,
  tipo_id,
  tipo: "Divulgação de Indicadores",
  produto_id: 9256,
  nome_produto: "IPCA",
});

/** As the source sorts: from the furthest date back. */
const DA_FONTE = [
  evento(6, "02/03/2027 12:00:00"),
  evento(5, "12/01/2027 12:00:00"),
  evento(4, "16/12/2026 13:00:00"),
  evento(3, "16/12/2026 12:00:00"),
  evento(2, "15/12/2026 12:00:00"),
  evento(1, "10/11/2026 12:00:00"),
];

let buscas: ReturnType<typeof vi.fn>;
const servir = (items: unknown[], count = items.length): void => {
  buscas = vi.fn(
    async () =>
      new Response(JSON.stringify({ count, page: 1, totalPages: 1, items }), {
        headers: { "content-type": "application/json" },
      })
  );
  vi.stubGlobal("fetch", buscas);
};
const consultar = (args: Record<string, unknown> = {}) => ibgeCalendario(calendarioSchema.parse(args));
const ids = (r: Awaited<ReturnType<typeof consultar>>) =>
  (r.structured?.eventos as Evento[]).map((e) => e.id);

describe("ibge_calendario — ordem, página e tipo", () => {
  beforeEach(() => {
    cache.clear();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-16T18:00:00Z") });
    servir(DA_FONTE);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("de hoje em diante, o mais próximo primeiro; depois o já divulgado, o mais recente primeiro", async () => {
    const r = await consultar();
    expect(ids(r)).toEqual([3, 4, 5, 6, 2, 1]);
    expect(r.markdown.indexOf("Dezembro 2026 — a partir de hoje")).toBeLessThan(
      r.markdown.indexOf("Janeiro 2027")
    );
  });

  it("o dia é o de Brasília: às 23h de 15/12 o evento do dia 15 ainda é de hoje", async () => {
    vi.setSystemTime(new Date("2026-12-16T02:00:00Z"));
    expect(ids(await consultar())[0]).toBe(2);
  });

  it("páginas seguem a mesma ordem, sem repetir nem perder, e numa só ida à fonte", async () => {
    const todas: number[] = [];
    for (const pagina of [1, 2, 3]) todas.push(...ids(await consultar({ quantidade: 2, pagina })));
    expect(todas).toEqual([3, 4, 5, 6, 2, 1]);
    const r = await consultar({ quantidade: 4 });
    expect(r.structured).toMatchObject({ total: 6, totalPaginas: 2 });
    expect(ids(r)).toHaveLength(4);
    expect(buscas).toHaveBeenCalledTimes(1);
  });

  it("o tipo, que a fonte ignora, é filtrado aqui", async () => {
    servir([...DA_FONTE, evento(7, "20/12/2026 09:00:00", 2)]);
    expect(ids(await consultar({ tipo: "coleta" }))).toEqual([7]);
    expect(ids(await consultar({ tipo: "divulgacao" }))).not.toContain(7);
    expect(ids(await consultar({ tipo: "todos" }))).toContain(7);
  });

  it("sem coleta publicada, diz isso em vez de devolver divulgações", async () => {
    const r = await consultar({ tipo: "coleta" });
    expect(r.isError).toBe(true);
    expect(r.markdown).toContain("não está publicando coletas de campo");
  });

  it("lista cortada pela fonte é erro, não resposta incompleta", async () => {
    servir(DA_FONTE, 9);
    const r = await consultar();
    expect(r.isError).toBe(true);
    expect(r.markdown).toContain("6 de 9 eventos");
  });
});
