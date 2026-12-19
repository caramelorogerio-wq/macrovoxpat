import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { extrairComando, interpretarComando } from "@/lib/comandos-voz";
import { mensagemErroTesteVoz } from "@/lib/teste-comandos";

type MotorVoz = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }> }) => void) | null;
};

export function TesteComandosVoz({ ocupado }: { ocupado: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [aTestar, setATestar] = useState(false);
  const [mensagem, setMensagem] = useState("Diga ajuda. O teste apenas mostra o resultado: não executa nenhuma ordem.");
  const motor = useRef<MotorVoz | null>(null);
  const prazo = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpar = () => {
    if (prazo.current) clearTimeout(prazo.current);
    prazo.current = null;
    const actual = motor.current;
    motor.current = null;
    if (actual) {
      actual.onstart = actual.onend = actual.onerror = actual.onresult = null;
      actual.abort();
    }
  };

  useEffect(() => () => limpar(), []);
  useEffect(() => {
    if (ocupado) {
      limpar();
      setATestar(false);
    }
  }, [ocupado]);

  const iniciar = () => {
    if (ocupado) return;
    limpar();
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]) as (new () => MotorVoz) | undefined;
    if (!Ctor) {
      setMensagem("Este navegador não disponibiliza o reconhecimento de comandos por voz.");
      return;
    }
    const terminar = (texto: string) => {
      limpar();
      setATestar(false);
      setMensagem(texto);
    };
    try {
      const instancia = new Ctor();
      motor.current = instancia;
      instancia.lang = "pt-PT";
      instancia.continuous = false;
      instancia.interimResults = false;
      instancia.onstart = () => setMensagem("Teste à escuta — diga ajuda.");
      instancia.onerror = (e) => terminar(mensagemErroTesteVoz(e.error));
      instancia.onend = () => terminar("A escuta terminou sem devolver texto. Tente novamente; isto não confirma um bloqueio de rede.");
      instancia.onresult = (e) => {
        const resultado = e.results[0];
        const frase = resultado?.[0]?.transcript?.trim();
        if (!resultado?.isFinal || !frase) return;
        const comando = interpretarComando(extrairComando(frase) ?? frase);
        terminar(`Ouvido no teste: «${frase}». ${comando ? "Comando reconhecido, mas não executado." : "A frase foi ouvida, mas não corresponde a um comando."}`);
      };
      setATestar(true);
      setMensagem("A iniciar o teste…");
      prazo.current = setTimeout(() => terminar("Sem resposta em 12 segundos. Verifique o microfone e tente novamente. Não é possível concluir se existe um bloqueio da rede."), 12_000);
      instancia.start();
    } catch {
      terminar("Não foi possível iniciar o teste. Verifique as permissões e tente novamente.");
    }
  };

  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" size="sm" aria-expanded={aberto} onClick={() => {
        limpar();
        setATestar(false);
        setAberto(!aberto);
      }}>
        {aberto ? "Fechar teste dos comandos" : "Testar comandos de voz"}
      </Button>
      {aberto && (
        <div className="space-y-3 rounded-md border border-border p-3 text-sm">
          <p>Teste seguro: nenhuma ordem será executada. Use apenas frases de teste, sem dados de doentes.</p>
          {ocupado && <p>Desligue o modo mãos livres e termine a gravação antes de iniciar o teste.</p>}
          <p role="status" className="text-muted-foreground">{mensagem}</p>
          <Button type="button" size="sm" disabled={ocupado} onClick={() => {
            if (aTestar) {
              limpar();
              setATestar(false);
              setMensagem("Teste cancelado.");
            } else iniciar();
          }}>{aTestar ? "Cancelar teste" : "Iniciar teste de voz"}</Button>
        </div>
      )}
    </div>
  );
}