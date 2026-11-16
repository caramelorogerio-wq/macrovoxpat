/**
 * Deteção automática do órgão a partir do ditado e colocação dos marcadores
 * dos blocos nas zonas do esquema cujo nome corresponde à descrição ditada.
 */
import { ORGAOS, orgaoPorId, type Orgao, type ZonaOrgao } from "@/lib/orgaos";
import { novoMarcadorId, type Diagrama, type LinhaLegenda } from "@/lib/legendas";

export const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Ordem importa: termos mais específicos primeiro. */
const REGRAS: [string, RegExp][] = [
  ["dpc", /\b(duodenopancreatectomia|whipple|dpc|pancreatoduodenectomia)\b/],
  ["ra-recto", /\b(abdominoperineal|amputacao abdomino|miles)\b/],
  ["colectomia-total", /\b(colectomia total|proctocolectomia|colectomia subtotal)\b/],
  ["colectomia-direita", /\b(colectomia direita|hemicolectomia direita|ileocolectomia|ileocecal)\b/],
  ["colectomia-esquerda", /\b(colectomia esquerda|hemicolectomia esquerda)\b/],
  ["sigmoidectomia", /\b(sigmoidectomia|sigmoide|sigmoideia)\b/],
  ["ra-recto", /\b(rectal|retal|recto|reto|ressecao anterior)\b/],
  ["prostatectomia", /\b(prostatectomia|prostata)\b/],
  ["vesicula-biliar", /\b(colecistectomia|vesicula biliar)\b/],
  ["esofago", /\b(esofagectomia|esofago)\b/],
  ["estomago", /\b(gastrectomia|estomago|gastrica|gastrico)\b/],
  ["figado", /\b(hepatectomia|figado|hepatico|segmentectomia hepatica)\b/],
  ["mama", /\b(mastectomia|tumorectomia|mama|quadrantectomia|setorectomia)\b/],
  ["testiculo", /\b(orquidectomia|orquiectomia|testiculo)\b/],
  ["utero-anexos", /\b(histerectomia|utero|anexectomia|ovario)\b/],
  ["pulmao", /\b(lobectomia|pneumectomia|pulmao|pulmonar)\b/],
  ["tiroide", /\b(tiroidectomia|tireoidectomia|tiroide|tireoide)\b/],
  ["rim", /\b(nefrectomia|rim|renal)\b/],
  ["apendice", /\b(apendicectomia|apendice)\b/],
  ["baco", /\b(esplenectomia|baco)\b/],
  ["pancreas", /\b(pancreatectomia|pancreas)\b/],
  ["bexiga-ureter", /\b(cistectomia|bexiga|ureter)\b/],
  ["placenta", /\b(placenta)\b/],
  ["intestino-delgado", /\b(enterectomia|intestino delgado|jejuno|ileon)\b/],
  ["pele", /\b(pele|cutanea|cutaneo|fuso|elipse)\b/],
];

export function detectarOrgao(texto: string): string | null {
  const t = normalizar(texto.slice(0, 600));
  if (!t) return null;
  // Peça referida mais cedo no texto ganha.
  let melhor: { id: string; pos: number } | null = null;
  for (const [id, re] of REGRAS) {
    const m = re.exec(t);
    if (m && (!melhor || m.index < melhor.pos)) melhor = { id, pos: m.index };
  }
  return melhor && orgaoPorId(melhor.id) ? melhor.id : null;
}

const VAZIAS = new Set(["de", "do", "da", "dos", "das", "e", "a", "o", "com", "em", "no", "na", "margem", "secao", "ressecao"]);
const palavras = (t: string) =>
  normalizar(t).split(" ").filter((p) => p.length > 2 && !VAZIAS.has(p));
const raiz = (p: string) => p.slice(0, Math.max(4, p.length - 2));

/** Zona cujo nome melhor corresponde à descrição ditada. */
export function encontrarZona(orgao: Orgao, descricao: string): ZonaOrgao | null {
  const d = palavras(descricao).map(raiz);
  const dn = normalizar(descricao);
  if (d.length === 0) return null;
  let melhor: { z: ZonaOrgao; s: number } | null = null;
  for (const z of orgao.zonas) {
    const zp = palavras(z.nome).map(raiz);
    if (zp.length === 0) continue;
    let s = zp.filter((p) => d.includes(p)).length / zp.length;
    if (/margem/.test(dn) === /margem/.test(normalizar(z.nome))) s += 0.1;
    if (zp.every((p) => d.includes(p))) s += 0.3;
    if (!melhor || s > melhor.s) melhor = { z, s };
  }
  return melhor && melhor.s >= 0.5 ? melhor.z : null;
}

export function centroZona(d: string): { x: number; y: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  let x = 0, y = 0;
  for (const [, cmd, args] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/gi)) {
    const n = (args ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number);
    const c = cmd!.toUpperCase();
    if (c === "M" || c === "L") for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]!; y = n[i + 1]!; xs.push(x); ys.push(y); }
    else if (c === "H") for (const v of n) { x = v; xs.push(x); ys.push(y); }
    else if (c === "V") for (const v of n) { y = v; xs.push(x); ys.push(y); }
  }
  if (xs.length === 0) return { x: 50, y: 50 };
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/**
 * Garante o diagrama do órgão detetado e coloca um marcador na zona
 * correspondente a cada linha da legenda que ainda não tenha marcador.
 */
export function sincronizarDiagrama(
  texto: string,
  legenda: LinhaLegenda[],
  diagrama: Diagrama | null,
): Diagrama | null {
  let orgaoId = diagrama?.orgao ?? detectarOrgao(texto);
  if (!orgaoId) {
    // Tentar pelas zonas ditadas: órgão com mais correspondências.
    let melhor = { id: "", n: 0 };
    for (const o of ORGAOS) {
      const n = legenda.filter((l) => encontrarZona(o, l.descricao)).length;
      if (n > melhor.n) melhor = { id: o.id, n };
    }
    if (melhor.n === 0) return diagrama;
    orgaoId = melhor.id;
  }
  const orgao = orgaoPorId(orgaoId);
  if (!orgao) return diagrama;
  const marcadores = [...(diagrama?.marcadores ?? [])];
  let mudou = !diagrama;
  for (const l of legenda) {
    if (marcadores.some((m) => m.bloco === l.bloco)) continue;
    const z = encontrarZona(orgao, l.descricao);
    if (!z) continue;
    const c = centroZona(z.d);
    marcadores.push({ id: novoMarcadorId(), bloco: l.bloco, x: Number(c.x.toFixed(2)), y: Number(c.y.toFixed(2)), zona: z.nome });
    mudou = true;
  }
  return mudou ? { orgao: orgao.id, marcadores } : diagrama;
}
