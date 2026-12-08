import { describe, test } from "vitest";
import assert from "node:assert/strict";
import { normalizarDitado as n } from "./normalizar-ditado";
import { interpretarRespostaResumo } from "./comandos-voz";

test("dimensões por extenso viram algarismos com ×", () => {
  assert.equal(n("fuso com dez por cinco por quatro milímetros"), "Fuso com 10 × 5 × 4 mm");
});
test("numeração ditada com traço", () => {
  assert.equal(n("um traço fuso cutâneo. dois traço biópsia"), "1- Fuso cutâneo. 2- Biópsia");
});
test("aspas ditadas", () => {
  assert.equal(n("abre aspas lesão do dorso fecha aspas ponto fuso"), '"lesão do dorso". Fuso');
});
test("um gramatical mantém-se", () => {
  assert.equal(n("com um aspeto avermelhado"), "Com um aspeto avermelhado");
});
test("resumo técnico aceita 'são três'", () => {
  assert.deepEqual(interpretarRespostaResumo("fragmentos", "São três."), { tipo: "valor", resumo: { fragmentos: 3 } });
});

test("identificação completa da segunda amostra com pausas", () => {
  assert.equal(
    n("dois, traço, abrir aspas, dois, dorso, fechar aspas, traço, cilindro cutâneo com 4 mm de diâmetro e 5 mm de espessura, ponto."),
    '2- "2- dorso" - Cilindro cutâneo com 4 mm de diâmetro e 5 mm de espessura.',
  );
});

test("identificação com pausas funciona nas outras amostras e com algarismos", () => {
  for (const [ditado, numero] of [["um", 1], ["três", 3], ["doze", 12], ["vinte e dois", 22], ["2", 2]] as const) {
    assert.equal(n(`${ditado}, traço, abrir aspas, ${ditado}, dorso, fechar aspas, traço, cilindro cutâneo, ponto.`), `${numero}- "${numero}- dorso" - Cilindro cutâneo.`);
  }
});

test("não interpreta números gramaticais ou títulos divergentes como identificadores", () => {
  assert.equal(n('abrir aspas dois, dorso fechar aspas'), '"dois, dorso"');
  assert.equal(n('dois, traço, abrir aspas três, dorso fechar aspas traço cilindro'), '2- "três, dorso" - Cilindro');
  assert.equal(n('dois, traço, abrir aspas dorso fechar aspas traço cilindro'), '2- "dorso" - Cilindro');
  assert.equal(n('com um aspeto avermelhado, traçado regular'), 'Com um aspeto avermelhado, traçado regular');
});
describe("normalização alargada", () => {
  test("números por extenso em unidades, dimensões e contagens", () => {
    assert.equal(n("dois fragmentos com três por dois centímetros"), "2 fragmentos com 3 × 2 cm");
    assert.equal(n("amostra dois, bloco três"), "Amostra 2, bloco 3");
  });
  test("mantém um gramatical", () => {
    assert.equal(n("com um aspeto avermelhado"), "Com um aspeto avermelhado");
  });
  test("decimais falados e espaço do Whisper", () => {
    assert.equal(n("zero vírgula cinco milímetros"), "0,5 mm");
    assert.equal(n("um vírgula dois por zero vírgula oito centímetros"), "1,2 × 0,8 cm");
    assert.equal(n("0, 5 mm"), "0,5 mm");
  });
  test("intervalos", () => {
    assert.equal(n("blocos um a três"), "Blocos 1 a 3");
  });
  test("gramas", () => {
    assert.equal(n("peça com vinte gramas e 25 gramas"), "Peça com 20 g e 25 g");
  });
  test("parêntesis e traço", () => {
    assert.equal(n("lesão abrir parêntesis bloco um fechar parêntesis"), "Lesão (bloco 1)");
    assert.equal(n("nota abre parênteses margem"), "Nota (margem)");
    assert.equal(n("superfície traço área ulcerada"), "Superfície - área ulcerada");
  });
  test("aspas", () => {
    assert.equal(n('abrir aspas lesão do dorso fechar aspas ponto'), '"lesão do dorso".');
    assert.equal(n("abre aspas lesão pigmentada"), '"lesão pigmentada"');
  });
  test("parágrafo e mudança de linha", () => {
    assert.equal(n("pele parda novo parágrafo cortes seriados"), "Pele parda.\nCortes seriados");
    assert.equal(n("pele parda mudar de linha cortes"), "Pele parda\nCortes");
  });
  test("dois pontos de sutura preservado", () => {
    assert.equal(n("com dois pontos de sutura"), "Com 2 pontos de sutura".replace("2", "dois"));
  });
});
