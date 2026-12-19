import { describe, expect, it } from "vitest";

import { extrairComando, interpretarComando } from "./comandos-voz";

/** Simula a frase tal como o navegador a entrega e devolve o comando. */
const ouvir = (frase: string) => {
  const texto = extrairComando(frase);
  return texto === null ? null : interpretarComando(texto);
};

describe("palavra de activação", () => {
  it("aceita as variantes de activação", () => {
    for (const frase of [
      "App, parar",
      "Ap parar",
      "Apps, parar",
      "Patologia Geral, parar",
      "patologia parar",
    ]) {
      expect(ouvir(frase)?.tipo).toBe("parar-gravacao");
    }
  });

  it("ignora ditado normal sem palavra de activação", () => {
    expect(ouvir("peça cirúrgica com margens livres")).toBeNull();
    expect(ouvir("parar de sangrar na superfície")).toBeNull();
  });
});

describe("parar gravação", () => {
  const exemplos = [
    "App, parar",
    "App, para",
    "App pare",
    "App, parar gravação",
    "App, parar a gravação",
    "App, parar a gravação já",
    "App, terminar",
    "App, terminar o ditado",
    "App, termina a gravação por favor",
    "App, stop",
    "App, fim",
    "App, acabar",
    "App, parar de ditar",
    "App, por favor parar agora",
  ];

  it.each(exemplos)("reconhece %s", (frase) => {
    expect(ouvir(frase)).toEqual({ tipo: "parar-gravacao" });
  });
});

describe("iniciar gravação", () => {
  const exemplos = [
    "App, iniciar gravação",
    "App, iniciar",
    "App, começar a gravar",
    "App, gravar",
    "App, continuar",
    "App, iniciar o ditado",
    "App, retomar",
  ];

  it.each(exemplos)("reconhece %s", (frase) => {
    expect(ouvir(frase)).toEqual({ tipo: "iniciar-gravacao" });
  });
});

describe("número de análise", () => {
  it("aceita o código dito de forma directa", () => {
    expect(ouvir("App, análise C26H0000")).toEqual({
      tipo: "analise",
      valor: "C26H0000",
    });
  });

  it("aceita só o número, com o prefixo automático", () => {
    expect(ouvir("App, análise 0001")).toEqual({
      tipo: "analise",
      valor: "C26H0001",
    });
    expect(ouvir("App, análise zero zero zero um")).toEqual({
      tipo: "analise",
      valor: "C26H0001",
    });
  });

  it("aceita o código soletrado", () => {
    expect(ouvir("App, análise cê vinte e seis agá zero zero zero zero")).toEqual(
      { tipo: "analise", valor: "C26H0000" },
    );
  });

  it("aceita separadores ditados", () => {
    expect(ouvir("App, análise dê eme pê traço zero zero um")).toEqual({
      tipo: "analise",
      valor: "DMP-001",
    });
  });

  it("aceita prefixos como número da análise", () => {
    expect(ouvir("App, número da análise C26H0001")).toEqual({
      tipo: "analise",
      valor: "C26H0001",
    });
  });
});

describe("amostras", () => {
  it("cria nova amostra", () => {
    expect(ouvir("App, nova amostra")).toEqual({ tipo: "nova-amostra" });
  });

  it("muda de amostra por número escrito ou dito", () => {
    expect(ouvir("App, amostra 2")).toEqual({ tipo: "ir-amostra", indice: 2 });
    expect(ouvir("App, ir para amostra três")).toEqual({
      tipo: "ir-amostra",
      indice: 3,
    });
  });

  it("apaga a amostra activa", () => {
    expect(ouvir("App, apagar amostra")).toEqual({ tipo: "apagar-amostra" });
    expect(ouvir("App, eliminar a amostra")).toEqual({ tipo: "apagar-amostra" });
  });

  it("separa amostras", () => {
    expect(ouvir("App, separar amostras")).toEqual({ tipo: "separar" });
  });
});

describe("acções do relatório", () => {
  it.each([
    ["App, otimizar", "otimizar"],
    ["App, optimizar com IA", "otimizar"],
    ["App, guardar", "guardar"],
    ["App, exportar para Word", "exportar"],
    ["App, copiar texto", "copiar"],
    ["App, novo relatório", "novo-relatorio"],
    ["App, terminar sessão", "sair"],
    ["App, ajuda", "ajuda"],
    ["App, confirmar", "confirmar"],
    ["App, cancelar", "cancelar"],
  ])("reconhece %s", (frase, tipo) => {
    expect(ouvir(frase)?.tipo).toBe(tipo);
  });
});

describe("resumo técnico", () => {
  it("lê fragmentos, blocos, secção e inclusão", () => {
    expect(
      ouvir("App, resumo técnico 3 fragmentos 2 blocos seccionado total"),
    ).toEqual({
      tipo: "resumo",
      resumo: {
        fragmentos: 3,
        blocos: 2,
        seccionado: true,
        inclusao: "total",
      },
    });
  });

  it("lê números ditados e não seccionado", () => {
    expect(
      ouvir("App, resumo técnico dois fragmentos um bloco não seccionado reserva"),
    ).toEqual({
      tipo: "resumo",
      resumo: {
        fragmentos: 2,
        blocos: 1,
        seccionado: false,
        inclusao: "reserva",
      },
    });
  });

  it("lê o código de faturação", () => {
    expect(ouvir("App, resumo técnico 31057")?.tipo).toBe("resumo");
    expect(
      (ouvir("App, resumo técnico 2 blocos 31077") as {
        resumo: { codigoFaturacao?: string };
      }).resumo.codigoFaturacao,
    ).toBe("31077");
  });
});

describe("frases não reconhecidas", () => {
  it.each([
    "App, faz um café",
    "App, xpto",
  ])("devolve null para %s", (frase) => {
    expect(ouvir(frase)).toBeNull();
  });
});

import { interpretarLegendaDitada } from "./comandos-voz";
describe("legenda ditada", () => {
  it("bloco sem palavra legenda", () => {
    expect(interpretarComando("bloco tres margem distal")).toEqual({ tipo: "legenda-bloco", blocos: [3], descricao: "Margem distal" });
  });
  it("ditado directo com intervalo", () => {
    expect(interpretarLegendaDitada("Blocos 2 a 4 parede posterior")?.blocos).toEqual([2, 3, 4]);
  });
});

import { extrairComando as _ext } from "./comandos-voz";
import { describe as _d, it as _i, expect as _e } from "vitest";
_d("activação ditar", () => {
  _i("aceita Ditar como prefixo", () => {
    _e(_ext("Ditar, parar")).toBe("parar");
    _e(_ext("Ditar, bloco um margem proximal")).toBe("bloco um margem proximal");
  });
});

import {
  normalizarNumeroAnalise,
  prefixoAnalise,
  soNumeroAnalise,
} from "./comandos-voz";
describe("formato C + ano", () => {
  it("corrige e completa o número", () => {
    expect(normalizarNumeroAnalise("SE26H0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("26H0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("CH0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("C26H0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("H0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("C260001", 2026)).toBe("C26H0001");
  });

  it("basta o número: C, ano e H são automáticos", () => {
    expect(normalizarNumeroAnalise("0001", 2026)).toBe("C26H0001");
    expect(normalizarNumeroAnalise("7", 2026)).toBe("C26H7");
    expect(normalizarNumeroAnalise("", 2026)).toBe("");
    expect(prefixoAnalise(2026)).toBe("C26H");
    expect(soNumeroAnalise("C26H0001")).toBe("0001");
    expect(soNumeroAnalise("0001")).toBe("0001");
    expect(soNumeroAnalise("")).toBe("");
  });
});


describe("ordens directas sem prefixo", () => {
  it.each([
    ["amostra dois", { tipo: "ir-amostra", indice: 2 }],
    ["apagar amostra", { tipo: "apagar-amostra" }],
    ["novo relatório", { tipo: "novo-relatorio" }],
    ["terminar sessão", { tipo: "sair" }],
    ["sim", { tipo: "confirmar" }],
    ["confirmar", { tipo: "confirmar" }],
    ["não", { tipo: "cancelar" }],
    ["cancelar", { tipo: "cancelar" }],
    ["repetir", { tipo: "repetir" }],
    ["ajuda", { tipo: "ajuda" }],
    ["abrir diagrama", { tipo: "diagrama", aberto: true }],
    ["fechar diagrama", { tipo: "diagrama", aberto: false }],
    ["bloco um antro", { tipo: "legenda-bloco", blocos: [1], descricao: "Antro" }],
    ["análise 0001", { tipo: "analise", valor: `${prefixoAnalise()}0001` }],
  ])("aceita %s", (frase, esperado) => {
    expect(ouvir(frase as string)).toEqual(esperado);
  });
});
