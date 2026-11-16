import { describe, expect, it } from "vitest";
import { detectarOrgao, sincronizarDiagrama } from "./deteccao-orgao";

describe("deteção do órgão", () => {
  it("gastrectomia → estômago", () => expect(detectarOrgao("Peça de gastrectomia total com 20 cm")).toBe("estomago"));
  it("colectomia direita", () => expect(detectarOrgao("Recebida peça de hemicolectomia direita")).toBe("colectomia-direita"));
  it("colecistectomia → vesícula", () => expect(detectarOrgao("Produto de colecistectomia")).toBe("vesicula-biliar"));
  it("marca bloco na zona ditada", () => {
    const d = sincronizarDiagrama("Hemicolectomia direita", [{ bloco: 1, descricao: "Cego" }], null);
    expect(d?.orgao).toBe("colectomia-direita");
    expect(d?.marcadores[0]?.zona).toBe("Cego");
  });
  it("deteta órgão pelas zonas sem texto", () => {
    const d = sincronizarDiagrama("", [{ bloco: 2, descricao: "flexura hepática" }], null);
    expect(d?.marcadores[0]?.bloco).toBe(2);
  });
});
