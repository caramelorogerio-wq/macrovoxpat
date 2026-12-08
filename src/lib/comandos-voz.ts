/**
 * Reconhecimento de comandos de voz em pt-PT para o fluxo de Patologia Geral.
 *
 * Cada frase captada pelo navegador é normalizada (sem acentos, sem
 * pontuação) e comparada com os padrões abaixo. Só as frases iniciadas pela
 * palavra de activação ("App") são tratadas como comando — tudo o resto
 * é ditado normal e é ignorado por este módulo.
 */

export type ResumoComando = {
  fragmentos?: number;
  blocos?: number;
  seccionado?: boolean;
  inclusao?: "total" | "reserva";
  codigoFaturacao?: "31057" | "31077";
};

export type Comando =
  | { tipo: "analise"; valor: string }
  | { tipo: "iniciar-gravacao" }
  | { tipo: "parar-gravacao" }
  | { tipo: "nova-amostra" }
  | { tipo: "ir-amostra"; indice: number }
  | { tipo: "apagar-amostra" }
  | { tipo: "resumo"; resumo: ResumoComando }
  | { tipo: "resumo-guiado" }
  | { tipo: "legenda-bloco"; blocos: number[]; descricao: string }
  | { tipo: "apagar-legenda-bloco"; bloco: number }
  | { tipo: "diagrama"; aberto: boolean }
  | { tipo: "separar" }
  | { tipo: "otimizar" }
  | { tipo: "guardar" }
  | { tipo: "exportar" }
  | { tipo: "copiar" }
  | { tipo: "novo-relatorio" }
  | { tipo: "sair" }
  | { tipo: "ajuda" }
  | { tipo: "confirmar" }
  | { tipo: "cancelar" }
  | { tipo: "repetir" };

/** Acções que só executam depois de um "confirmar". */
export const COMANDOS_DESTRUTIVOS: ReadonlySet<Comando["tipo"]> = new Set([
  "apagar-amostra",
  "novo-relatorio",
  "sair",
]);

/**
 * Comandos inequívocos e não destrutivos: executam logo que ouvidos
 * (sem esperar pela pausa) e são aceites sem "App" fora da gravação.
 */
export const COMANDOS_IMEDIATOS: ReadonlySet<Comando["tipo"]> = new Set([
  "iniciar-gravacao",
  "resumo-guiado",
  "resumo",
  "parar-gravacao",
  "nova-amostra",
  "separar",
  "otimizar",
  "exportar",
  "copiar",
  "ajuda",
]);

export const PALAVRA_ACTIVACAO = "App";

const NUMEROS: Record<string, number> = {
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  meia: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  catorze: 14,
  quatorze: 14,
  quinze: 15,
  dezasseis: 16,
  dezesseis: 16,
  dezassete: 17,
  dezessete: 17,
  dezoito: 18,
  dezanove: 19,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500,
  seiscentos: 600,
  setecentos: 700,
  oitocentos: 800,
  novecentos: 900,
  mil: 1000,
};


const LETRAS_DITADAS: Record<string, string> = {
  alfa: "A",
  bravo: "B",
  charlie: "C",
  delta: "D",
  eco: "E",
  echo: "E",
  foxtrot: "F",
  golf: "G",
  hotel: "H",
  india: "I",
  juliet: "J",
  kilo: "K",
  lima: "L",
  mike: "M",
  november: "N",
  oscar: "O",
  papa: "P",
  quebec: "Q",
  romeu: "R",
  romeo: "R",
  sierra: "S",
  tango: "T",
  uniform: "U",
  victor: "V",
  whiskey: "W",
  xray: "X",
  yankee: "Y",
  zulu: "Z",

  // Nomes das letras em português (já normalizados, sem acentos).
  be: "B",
  ce: "C",
  de: "D",
  efe: "F",
  ge: "G",
  je: "G",
  aga: "H",
  aca: "H",
  jota: "J",
  capa: "K",
  ka: "K",
  ele: "L",
  eme: "M",
  ene: "N",
  pe: "P",
  que: "Q",
  erre: "R",
  esse: "S",
  te: "T",
  ve: "V",
  dablio: "W",
  dabliu: "W",
  xis: "X",
  ipsilon: "Y",
  ze: "Z",
};

/** Separadores que podem ser ditados dentro de um código. */
const SEPARADORES: Record<string, string> = {
  traco: "-",
  hifen: "-",
  menos: "-",
  barra: "/",
  ponto: ".",
};


export const normalizar = (frase: string) =>
  frase
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Ordenadas da mais longa para a mais curta, para "apps" não ser lido como "ap".
const VARIANTES_ACTIVACAO = [
  "comando",
  "comanda",
  "camando",
  "com ando",
  "patologia geral app",
  "patologia geral",
  "patologia",
  "ditado",
  "ditados",
  "ditar",
  "dita",
  "dite",
  "aplicacao",
  "app",
  "apps",
  "apo",
  "ape",
  "api",
  "hap",
  "epa",
  "ap",
  "up",
  "ep",
].sort((a, b) => b.length - a.length);

/** Palavras de enchimento que podem envolver o comando. */
const FILLERS = [
  "por favor",
  "agora",
  "ja",
  "entao",
  "ok",
  "obrigado",
  "obrigada",
  "faz favor",
];

const limparFillers = (t: string) => {
  let saida = t;
  let mudou = true;

  while (mudou) {
    mudou = false;
    for (const f of FILLERS) {
      if (saida.startsWith(`${f} `)) {
        saida = saida.slice(f.length + 1).trim();
        mudou = true;
      }
      if (saida.endsWith(` ${f}`)) {
        saida = saida.slice(0, -(f.length + 1)).trim();
        mudou = true;
      }
      if (saida === f) {
        saida = "";
        mudou = true;
      }
    }
  }

  return saida;
};

/** Devolve o texto do comando quando a frase começa pela palavra de activação. */
export function extrairComando(frase: string): string | null {
  const n = normalizar(frase);
  for (const v of VARIANTES_ACTIVACAO) {
    if (n === v) return "";
    if (n.startsWith(`${v} `)) return n.slice(v.length + 1).trim();
  }
  return null;
}

const numeroDe = (palavra: string | undefined): number | undefined => {
  if (!palavra) return undefined;
  if (/^\d+$/.test(palavra)) return Number(palavra);
  return NUMEROS[palavra];
};

/**
 * Converte a leitura soletrada de um código em texto.
 *
 * "á vinte e cinco zero zero um"            → "A25001"
 * "dê eme pê traço zero zero um"            → "DMP-001"
 */
/**
 * Prefixo fixo do n.º da análise: "C" + ano (2 dígitos) + "H".
 * É posto automaticamente; o patologista só dita o número.
 */
export function prefixoAnalise(
  ano: number = new Date().getFullYear(),
): string {
  return `C${String(ano % 100).padStart(2, "0")}H`;
}

/**
 * A parte que se dita: o número, sem o prefixo C + ano + H.
 * "C26H0001" → "0001"   |   "0001" → "0001"
 */
export function soNumeroAnalise(valor: string): string {
  const v = valor.toUpperCase().replace(/\s/g, "");
  const m = v.match(/^C\d{2}H(.*)$/);
  return m?.[1] ?? v;
}

/**
 * As análises são "C" + ano (2 dígitos) + "H" + número (ex.: C26H0001).
 * Basta dizer o número: o resto é acrescentado.
 * Corrige o "C" mal ouvido e acrescenta o que faltar.
 */
export function normalizarNumeroAnalise(
  valor: string,
  ano: number = new Date().getFullYear(),
): string {
  const aa = String(ano % 100).padStart(2, "0");
  let v = valor.toUpperCase().replace(/^(?:SE|CE|SÊ|SÉ|CÊ|SI|S)(?=\d)/, "C");
  if (!v) return v;
  // Sem C nem ano: "H0001" ou "0001".
  if (/^H?\d/.test(v) && !/^\d{2}H/.test(v) && !/^C/.test(v)) v = `C${aa}H` + v.replace(/^H/, "");
  if (/^\d{2}H/.test(v)) v = "C" + v;
  // C sem ano: "CH0001".
  if (/^CH?\d/.test(v) && !/^C\d{2}H/.test(v) && !/^C\d{2}\d/.test(v)) v = `C${aa}H` + v.slice(1).replace(/^H/, "");
  // C + ano sem H: "C260001".
  v = v.replace(/^C(\d{2})(?=\d)/, "C$1H");
  return v;
}

function juntarCodigo(texto: string): string {
  const partes = texto.split(" ").filter(Boolean);

  let saida = "";
  let pendente: number | null = null;

  const descarregar = () => {
    if (pendente !== null) {
      saida += String(pendente);
      pendente = null;
    }
  };

  for (const p of partes) {
    // "vinte e seis" — o "e" liga dois números, senão é ignorado.
    if (p === "e") continue;

    if (p === "espaco") {
      descarregar();
      continue;
    }

    if (p in SEPARADORES) {
      descarregar();
      saida += SEPARADORES[p];
      continue;
    }

    if (/^\d+$/.test(p)) {
      descarregar();
      saida += p;
      continue;
    }

    const valor = NUMEROS[p];

    if (valor !== undefined) {
      if (
        pendente !== null &&
        pendente >= 20 &&
        pendente % 10 === 0 &&
        valor < pendente
      ) {
        pendente += valor;
      } else {
        descarregar();
        pendente = valor;
      }
      continue;
    }

    descarregar();

    const letra = LETRAS_DITADAS[p];
    saida += letra ?? p.toUpperCase();
  }

  descarregar();

  return saida.replace(/\s+/g, "").toUpperCase();
}


function lerResumoLivre(texto: string): ResumoComando | null {
  const resumo: ResumoComando = {};

  const frag = texto.match(/(\d+|[a-z]+)\s+fragmentos?/);
  const fragN = numeroDe(frag?.[1]);
  if (fragN !== undefined) resumo.fragmentos = fragN;

  const blo = texto.match(/(\d+|[a-z]+)\s+blocos?/);
  const bloN = numeroDe(blo?.[1]);
  if (bloN !== undefined) resumo.blocos = bloN;

  if (/nao seccionado/.test(texto)) resumo.seccionado = false;
  else if (/seccionado/.test(texto)) resumo.seccionado = true;

  if (/inclusao total|total/.test(texto)) resumo.inclusao = "total";
  if (/reserva/.test(texto)) resumo.inclusao = "reserva";

  if (/31057|31 057/.test(texto)) resumo.codigoFaturacao = "31057";
  if (/31077|31 077/.test(texto)) resumo.codigoFaturacao = "31077";

  return Object.keys(resumo).length > 0 ? resumo : null;
}

/** Atalhos curtos: "3 fragmentos", "não seccionado", "código 31077"… */
function lerAtalhoResumo(texto: string): ResumoComando | null {
  const resumo: ResumoComando = {};

  const frag = texto.match(/^(?:sao |são )?(\d+|[a-z]+)\s+fragmentos?$/);
  const fragN = numeroDe(frag?.[1]);
  if (fragN !== undefined) resumo.fragmentos = fragN;

  const blo = texto.match(/^(?:sao |são )?(\d+|[a-z]+)\s+blocos?$/);
  const bloN = numeroDe(blo?.[1]);
  if (bloN !== undefined) resumo.blocos = bloN;

  if (/^nao seccionado$/.test(texto)) resumo.seccionado = false;
  else if (/^seccionado$/.test(texto)) resumo.seccionado = true;

  if (/^(inclusao total|total)$/.test(texto)) resumo.inclusao = "total";
  if (/^(reserva|com reserva|inclusao com reserva)$/.test(texto))
    resumo.inclusao = "reserva";

  if (/^(codigo\s+)?(31057|31 057)$/.test(texto))
    resumo.codigoFaturacao = "31057";
  if (/^(codigo\s+)?(31077|31 077)$/.test(texto))
    resumo.codigoFaturacao = "31077";

  return Object.keys(resumo).length > 0 ? resumo : null;
}

/** Campos do resumo técnico, pela ordem do modo guiado. */
export const CAMPOS_RESUMO = [
  "fragmentos",
  "blocos",
  "seccionado",
  "inclusao",
] as const;

export type CampoResumo = (typeof CAMPOS_RESUMO)[number];

export const PERGUNTAS_RESUMO: Record<
  CampoResumo,
  { pergunta: string; exemplos: string }
> = {
  fragmentos: { pergunta: "Fragmentos?", exemplos: "diga o número — “três”" },
  blocos: { pergunta: "Blocos?", exemplos: "diga o número — “dois”" },
  seccionado: {
    pergunta: "Seccionado?",
    exemplos: "“seccionado” ou “não seccionado”",
  },
  inclusao: { pergunta: "Inclusão?", exemplos: "“total” ou “reserva”" },
};

export type RespostaResumo =
  | { tipo: "valor"; resumo: ResumoComando }
  | { tipo: "saltar" }
  | { tipo: "voltar" }
  | { tipo: "repetir" }
  | { tipo: "sair" };

/**
 * Interpreta uma resposta solta dentro do modo guiado do resumo técnico.
 * Não exige a palavra de activação.
 */
export function interpretarRespostaResumo(
  campo: CampoResumo,
  texto: string,
): RespostaResumo | null {
  const t = normalizar(texto);
  if (!t) return null;

  if (/^(saltar|salta|seguinte|proximo|proxima|passar)$/.test(t))
    return { tipo: "saltar" };
  if (/^(voltar|volta|anterior|atras)$/.test(t)) return { tipo: "voltar" };
  if (/^(repetir|repete|outra vez)$/.test(t)) return { tipo: "repetir" };
  if (/^(sair|terminar|termina|fechar|cancelar|pronto|fim)$/.test(t))
    return { tipo: "sair" };

  if (campo === "fragmentos" || campo === "blocos") {
    const limpo = t
      .replace(/^(?:sao|foram|tem|temos|e|sim|ficam|fica)\s+/, "")
      .replace(/\s+(fragmentos?|blocos?|cassetes?|pecas?)$/, "")
      .trim();
    const n =
      numeroDe(limpo) ??
      numeroDe(limpo.split(" ").find((p) => numeroDe(p) !== undefined));
    if (n !== undefined) return { tipo: "valor", resumo: { [campo]: n } };
    return null;
  }

  if (campo === "seccionado") {
    if (/^(nao|nao seccionado|nao e seccionado)$/.test(t))
      return { tipo: "valor", resumo: { seccionado: false } };
    if (/^(sim|seccionado|e seccionado)$/.test(t))
      return { tipo: "valor", resumo: { seccionado: true } };
    return null;
  }

  if (campo === "inclusao") {
    if (/^(total|inclusao total|um|1)$/.test(t))
      return { tipo: "valor", resumo: { inclusao: "total" } };
    if (/^(reserva|com reserva|inclusao com reserva|dois|2)$/.test(t))
      return { tipo: "valor", resumo: { inclusao: "reserva" } };
    return null;
  }

  if (/^(31057|31 057|um|1|primeiro)$/.test(t))
    return { tipo: "valor", resumo: { codigoFaturacao: "31057" } };
  if (/^(31077|31 077|dois|2|segundo)$/.test(t))
    return { tipo: "valor", resumo: { codigoFaturacao: "31077" } };

  return null;
}

/** Distância de Levenshtein normalizada (0 a 1, onde 1 = igual). */
function semelhanca(a: string, b: string): number {
  const s1 = normalizar(a).replace(/\s+/g, "");
  const s2 = normalizar(b).replace(/\s+/g, "");
  if (s1 === s2) return 1;
  if (!s1.length || !s2.length) return 0;

  const m = s1.length;
  const n = s2.length;
  const dp = Array<number>(n + 1).fill(0);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j]!;
      if (s1[i - 1] === s2[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j]!, dp[j - 1]!);
      }
      prev = temp;
    }
  }

  const dist = dp[n] ?? 0;
  return 1 - dist / Math.max(m, n);
}

export type SugestaoComando = {
  frase: string;
  comando: Comando;
  score: number;
};

const FRASES_COMANDO: { frase: string; comando: Comando }[] = [
  { frase: "análise", comando: { tipo: "ajuda" } }, // placeholder; analise tem valor dinâmico
  { frase: "iniciar gravação", comando: { tipo: "iniciar-gravacao" } },
  { frase: "começar a gravar", comando: { tipo: "iniciar-gravacao" } },
  { frase: "gravar", comando: { tipo: "iniciar-gravacao" } },
  { frase: "parar gravação", comando: { tipo: "parar-gravacao" } },
  { frase: "terminar gravação", comando: { tipo: "parar-gravacao" } },
  { frase: "nova amostra", comando: { tipo: "nova-amostra" } },
  { frase: "próxima amostra", comando: { tipo: "nova-amostra" } },
  { frase: "amostra", comando: { tipo: "ir-amostra", indice: 1 } },
  { frase: "apagar amostra", comando: { tipo: "apagar-amostra" } },
  { frase: "remover amostra", comando: { tipo: "apagar-amostra" } },
  { frase: "separar amostras", comando: { tipo: "separar" } },
  { frase: "dividir amostras", comando: { tipo: "separar" } },
  { frase: "otimizar relatório", comando: { tipo: "otimizar" } },
  { frase: "optimizar", comando: { tipo: "otimizar" } },
  { frase: "guardar relatório", comando: { tipo: "guardar" } },
  { frase: "guardar", comando: { tipo: "guardar" } },
  { frase: "exportar word", comando: { tipo: "exportar" } },
  { frase: "exportar", comando: { tipo: "exportar" } },
  { frase: "copiar texto", comando: { tipo: "copiar" } },
  { frase: "copiar", comando: { tipo: "copiar" } },
  { frase: "novo relatório", comando: { tipo: "novo-relatorio" } },
  { frase: "limpar tudo", comando: { tipo: "novo-relatorio" } },
  { frase: "terminar sessão", comando: { tipo: "sair" } },
  { frase: "sair", comando: { tipo: "sair" } },
  { frase: "ajuda", comando: { tipo: "ajuda" } },
  { frase: "comandos", comando: { tipo: "ajuda" } },
  { frase: "confirmar", comando: { tipo: "confirmar" } },
  { frase: "sim", comando: { tipo: "confirmar" } },
  { frase: "cancelar", comando: { tipo: "cancelar" } },
  { frase: "não", comando: { tipo: "cancelar" } },
  { frase: "repetir", comando: { tipo: "repetir" } },
  { frase: "outra vez", comando: { tipo: "repetir" } },
];

/**
 * Devolve os comandos mais parecidos com o texto ouvido.
 * Limiares: ≥0.9 executa directamente; ≥0.6 sugere; abaixo só lista genérica.
 */
export function sugerirComandos(texto: string): SugestaoComando[] {
  const t = normalizar(texto);
  if (!t) return [];

  const scored = FRASES_COMANDO.map(({ frase, comando }) => ({
    frase,
    comando,
    score: semelhanca(t, frase),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score >= 0.45).slice(0, 3);
}

/**
 * Interpreta o texto que vem depois da palavra de activação.
 * Devolve `null` quando nenhum comando é reconhecido.
 */
export function interpretarComando(texto: string): Comando | null {
  const t = limparFillers(normalizar(texto));
  if (!t) return null;

  if (/^(confirmar|confirmo|sim|confirma)$/.test(t)) return { tipo: "confirmar" };
  if (/^(cancelar|cancela|nao|anular)$/.test(t)) return { tipo: "cancelar" };
  if (/^(repetir|repete|outra vez|diz outra vez)$/.test(t))
    return { tipo: "repetir" };

  if (/^(ajuda|que comandos|comandos|lista de comandos)$/.test(t))
    return { tipo: "ajuda" };

  if (/^(abrir|mostrar|ver|abre) (o |do )?(diagrama|esquema)( do orgao| do órgão| da peca| da peça)?$/.test(t))
    return { tipo: "diagrama", aberto: true };

  if (/^(fechar|esconder|fecha|ocultar) (o )?(diagrama|esquema)$/.test(t))
    return { tipo: "diagrama", aberto: false };

  const apagarLegenda = t.match(
    /^(?:apagar|remover|eliminar) (?:a )?legenda (?:do )?bloco (\d+|[a-z]+)$/,
  );
  const blocoApagar = numeroDe(apagarLegenda?.[1]);
  if (blocoApagar !== undefined && blocoApagar >= 1)
    return { tipo: "apagar-legenda-bloco", bloco: blocoApagar };

  const legenda = t.match(
    /^(?:legenda(?: de| do| da)?\s+)?blocos?\s+(?:numero\s+|n\s+)?(\d+|[a-z]+)(?:\s+(?:a|ate|e)\s+(\d+|[a-z]+))?\s+(.+)$/,
  );

  if (legenda) {
    const inicio = numeroDe(legenda[1]);
    const fim = numeroDe(legenda[2]) ?? inicio;
    const descricao = (legenda[3] ?? "").trim();

    if (
      inicio !== undefined &&
      inicio >= 1 &&
      fim !== undefined &&
      fim >= inicio &&
      fim - inicio < 50 &&
      descricao
    ) {
      const blocos: number[] = [];
      for (let b = inicio; b <= fim; b++) blocos.push(b);

      return {
        tipo: "legenda-bloco",
        blocos,
        descricao: descricao.charAt(0).toUpperCase() + descricao.slice(1),
      };
    }
  }


  const analise = t.match(
    /^(?:(?:numero|n|numero de|codigo|codigo de|referencia|referencia de)\s+)?(?:da\s+|de\s+|do\s+)?analise(?:\s+numero)?\s+(.+)$/,
  );
  if (analise?.[1]) {
    const valor = normalizarNumeroAnalise(juntarCodigo(analise[1]));
    if (valor) return { tipo: "analise", valor };
  }

  if (/^(iniciar|comecar|comeca|inicia|gravar|grava|retomar|continuar)(\s+(a\s+)?(gravacao|gravar|ditado|o ditado))?$/.test(t))
    return { tipo: "iniciar-gravacao" };

  if (/^(parar|para|pare|parem|terminar|termina|termine|stop|fim|acabar|acaba)(\s+(a\s+|de\s+|o\s+)?(gravacao|gravar|ditado|ditar))?$/.test(t))
    return { tipo: "parar-gravacao" };

  if (/^(nova amostra|adicionar amostra|proxima amostra|mais uma amostra|outra amostra|amostra seguinte|amostra nova|proxima)$/.test(t))
    return { tipo: "nova-amostra" };

  const ORDINAIS: Record<string, number> = {
    primeira: 1, segunda: 2, terceira: 3, quarta: 4, quinta: 5,
    sexta: 6, setima: 7, oitava: 8, nona: 9, decima: 10,
  };
  const ordinal = t.match(/^(?:ir para |passa para |passar para |passa a |abrir )?(?:a )?(primeira|segunda|terceira|quarta|quinta|sexta|setima|oitava|nona|decima) amostra$/);
  if (ordinal?.[1]) return { tipo: "ir-amostra", indice: ORDINAIS[ordinal[1]]! };

  const irAmostra = t.match(/^(?:ir para |passa para |passar para |passa a |abrir |seleccionar |selecionar )?(?:a )?amostra (?:numero )?(\d+|[a-z]+)$/);
  const indice = numeroDe(irAmostra?.[1]);
  if (indice !== undefined && indice >= 1)
    return { tipo: "ir-amostra", indice };

  if (/^(apagar|remover|eliminar) (a )?amostra$/.test(t))
    return { tipo: "apagar-amostra" };

  if (/^(separar amostras|separar|dividir amostras|dividir)$/.test(t))
    return { tipo: "separar" };

  if (/^(otimizar|optimizar|otimiza|optimiza|otimizar relatorio|optimizar relatorio|otimizar texto|otimizar com ia|optimizar com ia|rever texto)$/.test(t))
    return { tipo: "otimizar" };

  if (/^(guardar|guarda|gravar relatorio|guardar relatorio)$/.test(t))
    return { tipo: "guardar" };

  if (/^(exportar|esportar|exporta|esporta|descarregar|descarrega|gerar (o )?(word|documento|ficheiro|relatorio)|fazer (o )?word|passar (para|pra) (o )?word|(exportar|esportar|descarregar) (o |para |pra )?(o )?(word|documento|ficheiro|relatorio))$/.test(t))
    return { tipo: "exportar" };

  if (/^(resumo|resumo tecnico|preencher resumo|fazer resumo|resumo guiado)$/.test(t))
    return { tipo: "resumo-guiado" };

  if (/^resumo tecnico\b/.test(t)) {
    const livre = lerResumoLivre(t);
    if (livre) return { tipo: "resumo", resumo: livre };
  }

  const atalho = lerAtalhoResumo(t);
  if (atalho) return { tipo: "resumo", resumo: atalho };

  if (/^(copiar|copia|copiar texto|copiar tudo|copia tudo)$/.test(t)) return { tipo: "copiar" };

  if (/^(novo relatorio|nova analise|outra analise|proxima analise|limpar|limpa|apagar tudo)$/.test(t))
    return { tipo: "novo-relatorio" };

  if (/^(terminar sessao|sair|fechar sessao|logout)$/.test(t))
    return { tipo: "sair" };

  // Tolerância final: frases com palavras a mais ("parar a gravação já", …).
  if (/\b(parar|pare|para|terminar|termina|termine|stop|fim)\b/.test(t))
    return { tipo: "parar-gravacao" };

  if (/\b(iniciar|comecar|inicia|comeca)\b.*\b(gravacao|gravar|ditado)\b/.test(t))
    return { tipo: "iniciar-gravacao" };

  return null;
}

/** Lista mostrada no diálogo de ajuda. */
export const LISTA_COMANDOS: { dizer: string; faz: string }[] = [
  { dizer: "Comando, análise <número>", faz: "Preenche o n.º da análise" },
  {
    dizer: "Comando, análise dê eme pê traço zero zero um",
    faz: "Códigos ditados letra a letra, com traço ou barra",
  },

  { dizer: "Comando, iniciar gravação", faz: "Começa a gravar" },
  { dizer: "Comando, parar", faz: "Pára e transcreve" },
  { dizer: "Comando, nova amostra", faz: "Cria uma amostra" },
  { dizer: "Comando, amostra dois", faz: "Muda para essa amostra" },
  { dizer: "Comando, apagar amostra", faz: "Remove a amostra activa (confirmar)" },
  { dizer: "Comando, separar amostras", faz: "Separa o ditado em amostras" },
  { dizer: "Comando, bloco um margem proximal", faz: "Escreve a legenda desse bloco" },
  { dizer: "Comando, legenda blocos dois a quatro parede posterior", faz: "Mesma legenda para vários blocos" },
  { dizer: "Comando, apagar legenda bloco três", faz: "Remove a legenda desse bloco" },
  { dizer: "Comando, abrir diagrama", faz: "Mostra o esquema do órgão" },
  { dizer: "Comando, fechar diagrama", faz: "Esconde o esquema" },
  { dizer: "Comando, otimizar", faz: "Otimiza o relatório com IA" },
  { dizer: "Comando, guardar", faz: "Guarda o relatório" },
  { dizer: "Comando, exportar", faz: "Gera o ficheiro Word" },
  { dizer: "Comando, copiar", faz: "Copia o texto" },
  { dizer: "Comando, repetir", faz: "Repete a última frase ouvida" },
  { dizer: "Comando, novo relatório", faz: "Limpa tudo (confirmar)" },
  { dizer: "Comando, terminar sessão", faz: "Sai da conta (confirmar)" },
  { dizer: "Comando, resumo técnico", faz: "Preenche o resumo passo a passo" },
  { dizer: "3 fragmentos · 2 blocos · seccionado · inclusão total", faz: "Atalhos do resumo" },
  { dizer: "Sem gravar: análise 0001, exportar, otimizar, copiar…", faz: "Funcionam sem dizer «Comando»" },
  { dizer: "Comando, ajuda", faz: "Mostra esta lista" },
];

/** Palavras que param a gravação mesmo sem a palavra de activação. */
export const PALAVRAS_PARAGEM = [
  "parar",
  "stop",
  "terminar",
  "termina",
  "fim de ditado",
  "fim do ditado",
  "parar gravacao",
  "parar gravação",
];

/**
 * Durante a gravação aceita-se uma paragem directa: a frase é só uma
 * palavra de paragem (com ou sem "app" à frente).
 */
export function ehParagemDirecta(texto: string): boolean {
  const t = normalizar(texto).replace(/^(app|comando|ditado|ditados|ditar|patologia)[,\s]+/, "").trim();
  if (!t) return false;
  return PALAVRAS_PARAGEM.some((p) => normalizar(p) === t);
}

/**
 * Interpreta uma frase ditada directamente no campo de legenda
 * (sem palavra de activação): "bloco três margem distal".
 */
export function interpretarLegendaDitada(
  frase: string,
): { blocos: number[]; descricao: string } | null {
  const c = interpretarComando(normalizar(frase));
  if (c?.tipo === "legenda-bloco") return { blocos: c.blocos, descricao: c.descricao };
  return null;
}
