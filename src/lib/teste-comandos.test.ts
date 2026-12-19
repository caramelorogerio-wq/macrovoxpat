import { describe, expect, it } from "vitest";
import { mensagemErroTesteVoz } from "./teste-comandos";

describe("diagnóstico do teste de voz", () => {
  it("não atribui um erro de rede à firewall como certeza", () => {
    expect(mensagemErroTesteVoz("network")).toContain("não confirma um bloqueio");
  });
  it.each(["not-allowed", "service-not-allowed"])("identifica a recusa %s", (erro) => {
    expect(mensagemErroTesteVoz(erro)).toContain("foi recusado");
  });
  it("distingue ausência de fala de erro de rede", () => {
    expect(mensagemErroTesteVoz("no-speech")).toContain("Não foi detectada fala");
  });
});