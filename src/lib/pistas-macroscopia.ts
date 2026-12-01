// Pistas de grafia, nunca instruções para acrescentar conteúdo clínico.
export const TERMOS_MACROSCOPIA = [
  "exame macroscópico", "peça operatória", "produto de ressecção", "biópsia incisional",
  "biópsia excisional", "fragmentos", "milímetros", "centímetros", "gramas",
  "margem proximal", "margem distal", "margem circunferencial", "margem profunda",
  "gânglios linfáticos", "mesentério", "epíplon", "mucosa", "submucosa", "muscular própria", "serosa",
  "colectomia direita", "colectomia esquerda", "gastrectomia", "mastectomia", "prostatectomia",
  "colecistectomia", "nefrectomia", "histerectomia", "orquiectomia",
  "cólon", "recto", "estômago", "intestino delgado", "fígado", "baço", "pâncreas", "rim",
  "bexiga", "próstata", "testículo", "útero", "ovário", "mama", "tiroide", "pulmão", "pele",
  "cortes seriados", "inclusão total", "reserva", "cassete", "bloco",
] as const;
export const LIMITE_PISTAS = 1200;
const CONTEXTO = "Ditado de macroscopia em Patologia Geral em português europeu. Pistas de grafia: ";
export function construirPistasMacroscopia(pistasPessoais = ""): string {
  let resultado = CONTEXTO + TERMOS_MACROSCOPIA.join(", ");
  const vistos = new Set<string>(TERMOS_MACROSCOPIA.map(t => t.toLocaleLowerCase("pt-PT")));
  for (const candidato of pistasPessoais.split(",")) {
    const termo = candidato.trim().normalize("NFC");
    const chave = termo.toLocaleLowerCase("pt-PT");
    if (!termo || vistos.has(chave) || resultado.length + 2 + termo.length > LIMITE_PISTAS) continue;
    resultado += `, ${termo}`;
    vistos.add(chave);
  }
  return resultado;
}
