import { normalizeText } from "./config.js";

/** One entry of the IBGE product catalogue (`/api/v1/produtos`), only the fields read here. */
export interface ProdutoIbge {
  id: number;
  titulo: string;
  sigla?: string;
  catTitle?: string;
}

/**
 * Products the calendar releases under ids the catalogue does not list (measured 2026-12-16: every
 * calendar event since 2025 that names a product is in the catalogue or here).
 */
const FORA_DO_CATALOGO: readonly ProdutoIbge[] = [
  {
    id: 19111,
    titulo:
      "Pesquisas Trimestrais do Abate de Animais, do Leite, do Couro e da Produção de Ovos de Galinha",
  },
  {
    id: 19120,
    titulo:
      "Pesquisas Trimestrais do Abate de Animais, do Leite, do Couro e da Produção de Ovos de Galinha: Primeiros Resultados",
  },
  { id: 14748, titulo: "Tipologias do território" },
];

/** The catalogue as the source lists it, plus the products only the calendar knows. */
export function comProdutosDoCalendario(catalogo: readonly ProdutoIbge[]): ProdutoIbge[] {
  const ids = new Set(catalogo.map((p) => p.id));
  return [...catalogo, ...FORA_DO_CATALOGO.filter((p) => !ids.has(p.id))];
}

/**
 * Terms people use that are neither the acronym nor the name of a product: the GDP comes out in the
 * national, regional and municipal accounts.
 */
const PIB = ["SCNT", "SCN", "SCR", "Produto Interno Bruto dos Municípios"];
const APELIDOS: Record<string, readonly string[]> = {
  pib: PIB,
  gdp: PIB,
  pnadc: ["PNAD Contínua"],
};

/** Product title without the catalogue's internal tag ("Divulgação mensal#pnadc1"). */
function nomeDoProduto(p: ProdutoIbge): string {
  return normalizeText(p.titulo.replace(/#\S*/g, " "));
}

/**
 * Products matching a free-text term, the most specific criterion that matches anything winning:
 * exact acronym or name, then the first word(s) of the acronym ("PNAD" → "PNAD Contínua"; "IPCA"
 * never reaches "IPCA-15"), then every word of the term in acronym + name + survey.
 */
export function produtosDoTermo(catalogo: readonly ProdutoIbge[], termo: string): ProdutoIbge[] {
  const alvo = normalizeText(termo);
  if (!alvo) return [];

  const apelidos = APELIDOS[alvo];
  if (apelidos) {
    const ids = new Set(apelidos.flatMap((a) => produtosDoTermo(catalogo, a).map((p) => p.id)));
    return catalogo.filter((p) => ids.has(p.id));
  }

  const sigla = (p: ProdutoIbge): string => normalizeText(p.sigla ?? "");
  const exatos = catalogo.filter(
    (p) => sigla(p) === alvo || sigla(p).startsWith(`${alvo} `) || nomeDoProduto(p) === alvo
  );
  if (exatos.length > 0) return exatos;

  const familia = catalogo.filter((p) => sigla(p).startsWith(`${alvo}-`));
  if (familia.length > 0) return familia;

  const palavras = alvo.split(" ");
  return catalogo.filter((p) => {
    const texto = `${sigla(p)} ${nomeDoProduto(p)} ${normalizeText((p.catTitle ?? "").replace(/^NP-/, ""))}`;
    return palavras.every((w) => texto.includes(w));
  });
}
