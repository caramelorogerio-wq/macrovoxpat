import { useEffect, useRef } from "react";
import { ScanLine, Barcode } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { prefixoAnalise, soNumeroAnalise } from "@/lib/comandos-voz";

type Props = {
  valor: string;
  onChange: (valor: string) => void;
};

const limpar = (valor: string) =>
  valor.replace(/[\u0000-\u001f]/g, "").trim();

/**
 * Só o número se dita ou escreve: o prefixo C + ano + H é automático.
 * Um código completo (por exemplo lido do código de barras) mantém-se tal e qual.
 */
function compor(prefixo: string, bruto: string): string {
  const v = limpar(bruto).toUpperCase();

  if (!v) return "";
  if (/^C\d{2}H/.test(v)) return v;
  if (/^[\d\s]+$/.test(v)) return prefixo + v.replace(/\s/g, "");

  return v;
}

export function CampoAnalise({ valor, onChange }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  const prefixoAutomatico = prefixoAnalise();
  const guardado = limpar(valor).toUpperCase();
  const prefixo = guardado.match(/^C\d{2}H/)?.[0] ?? prefixoAutomatico;
  const numero = soNumeroAnalise(guardado);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <section className="panel space-y-3 p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-clinical/20 text-clinical">
          <Barcode className="size-5" />
        </span>

        <div>
          <h2 className="text-lg font-semibold text-foreground">Análise</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Diga ou escreva só o número. Ou leia o código de barras com o leitor.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="numero-analise">N.º da análise</Label>

        <div className="flex items-stretch gap-2">
          <span
            aria-hidden="true"
            className="flex select-none items-center rounded-md border border-input bg-muted/60 px-3 font-mono text-sm tracking-wide text-muted-foreground"
          >
            {prefixo}
          </span>

          <Input
            id="numero-analise"
            ref={ref}
            autoFocus
            autoComplete="off"
            inputMode="numeric"
            className="font-mono"
            value={numero}
            onChange={(e) => onChange(compor(prefixo, e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();

                const final = compor(prefixo, e.currentTarget.value);
                onChange(final);

                if (final) {
                  toast.success(`Análise ${final} registada.`);
                }
              }
            }}
            onPaste={(e) => {
              const colado = e.clipboardData.getData("text");

              if (/[\r\n]/.test(colado)) {
                e.preventDefault();
                onChange(compor(prefixo, colado));
              }
            }}
            placeholder="Só o número, por exemplo 0001"
          />
        </div>

        <p className="text-xs text-muted-foreground">
          O <span className="font-mono">{prefixoAutomatico}</span> é o prefixo
          automático: C, ano e H. Só precisa de dizer o número.
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full gap-2"
        onClick={() => ref.current?.focus()}
      >
        <ScanLine className="size-4" />
        Preparar leitura
      </Button>
    </section>
  );
}
