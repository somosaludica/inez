"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

type Retorno = { ok: boolean; msg: string } | null;

/** Formulário com aviso de resultado (sucesso ou erro) logo acima do botão. */
export function Formulario({
  acao,
  children,
  botao,
  classe = "pilula pilula--cheia",
  style,
}: {
  acao: (antes: Retorno, form: FormData) => Promise<Retorno>;
  children: React.ReactNode;
  botao: string;
  classe?: string;
  style?: React.CSSProperties;
}) {
  const [estado, enviar] = useActionState(acao, null);
  return (
    <form action={enviar} style={{ display: "flex", flexDirection: "column", gap: 16, ...style }}>
      {children}
      {estado ? (
        <p className={`aviso ${estado.ok ? "aviso--ok" : "aviso--ruim"}`} role={estado.ok ? "status" : "alert"}>
          {estado.msg}
        </p>
      ) : null}
      <div>
        <Enviar classe={classe}>{botao}</Enviar>
      </div>
    </form>
  );
}

function Enviar({ children, classe }: { children: React.ReactNode; classe: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={classe} disabled={pending} aria-busy={pending || undefined}>
      {pending ? "um instante…" : children}
    </button>
  );
}

export function Copiar({ texto, rotulo = "copiar link" }: { texto: string; rotulo?: string }) {
  return (
    <button
      type="button"
      className="pilula"
      onClick={async (e) => {
        const b = e.currentTarget;
        try {
          await navigator.clipboard.writeText(texto);
          b.textContent = "copiado";
        } catch {
          b.textContent = "não deu, copie à mão";
        }
        setTimeout(() => (b.textContent = rotulo), 1800);
      }}
    >
      {rotulo}
    </button>
  );
}
