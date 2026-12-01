import { describe, it, expect } from "vitest";
import { construirPistasMacroscopia, LIMITE_PISTAS, TERMOS_MACROSCOPIA } from "./pistas-macroscopia";
import { aplicarCorreccoesDitado } from "./correccoes-ditado";
import { normalizarDitado } from "./normalizar-ditado";
import { extrairComando, ehParagemDirecta } from "./comandos-voz";

describe("Melhorias da DermaVoz adaptadas à Patologia Geral", () => {
  it("inclui peças de múltiplos órgãos em todas as gravações", () => {
    const pistas = construirPistasMacroscopia();
    for (const termo of TERMOS_MACROSCOPIA) expect(pistas).toContain(termo);
    expect(pistas).toContain("Patologia Geral");
    expect(pistas).not.toContain("dermatopatológica");
    expect(pistas).toContain("gastrectomia");
    expect(pistas).toContain("nefrectomia");
  });
  it("preserva termos pessoais inteiros sem duplicações e dentro do limite", () => {
    const pistas = construirPistasMacroscopia(`${"a".repeat(1200)}, CÓLON, bordo cruento`);
    expect(pistas.length).toBeLessThanOrEqual(LIMITE_PISTAS);
    expect(pistas).toContain(", bordo cruento");
    expect(pistas).not.toContain("a".repeat(1200));
    expect(pistas.toLowerCase().split("cólon")).toHaveLength(2);
  });
  it("aplica uma correção aprendida de Patologia Geral antes da normalização", () => {
    const r = aplicarCorreccoesDitado("mesenterio com dois por três centímetros", [
      { termo: "mesentério", correcao_de: "mesenterio" },
    ], true);
    expect(normalizarDitado(r.texto)).toBe("Mesentério com 2 × 3 cm");
    expect(r.substituicoes).toBe(1);
  });
  it.each(["Ditado", "Ditados"])("aceita a ativação %s e a paragem", prefixo => {
    expect(extrairComando(`${prefixo}, parar`)).toBe("parar");
    expect(ehParagemDirecta(`${prefixo}, parar`)).toBe(true);
  });
});