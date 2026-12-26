"use client";

import { createAuthClient } from "better-auth/react";
import { AlertTriangle, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

const auth = createAuthClient();

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function Login({ configured, staging }: { configured: boolean; staging: boolean }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function login() {
    setPending(true);
    setError("");
    try {
      if (staging) {
        const res = await fetch("/api/staging-login", { method: "POST" });
        if (!res.ok) throw Error();
        router.push("/admin");
        router.refresh();
      } else {
        const result = await auth.signIn.social({
          provider: "google",
          callbackURL: "/admin",
        });
        if (result.error) throw Error();
      }
    } catch {
      setError("Não foi possível entrar.");
    } finally {
      setPending(false);
    }
  }

  const ctaDisabled = !configured || pending;

  return (
    <main className="login-screen">
      <div className="login-pane">
        <div className="login-brand">
          <div className="logo-mark">
            <Sparkles size={15} />
          </div>
          <strong>Arcana</strong>
          <span>CONTROL</span>
        </div>

        <section className="login-card">
          <div className="eyebrow">
            AURELION <span>/</span> {staging ? "HOMOLOGAÇÃO" : "OPERAÇÕES"}
          </div>
          <h1>Portal administrativo</h1>
          <p>
            {staging
              ? "Ambiente local de homologação, separado da produção. Apenas contas e personagens de teste."
              : "Área restrita à equipe de operações de Aurelion. Sua conta de jogador não concede acesso."}
          </p>

          <Button
            size="lg"
            disabled={ctaDisabled}
            className={ctaDisabled ? "w-full login-cta-disabled" : "w-full login-cta"}
            onClick={login}
          >
            {!staging && <GoogleMark />}
            <span>{staging ? "Entrar na homologação" : "Entrar com Google"}</span>
            <ArrowRight size={15} />
          </Button>

          {!configured && (
            <p className="login-notice warning" role="status">
              <AlertTriangle size={16} />
              <span>
                Autenticação independente aguardando a configuração OAuth do administrador.
              </span>
            </p>
          )}

          {error && (
            <p className="login-notice error" role="alert">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </p>
          )}
        </section>

        <div className="login-foot">CONTROLE DE ACESSO · SESSÕES AUDITADAS</div>
      </div>

      <aside className="login-editorial" aria-hidden="true">
        <div className="login-editorial-top">
          <span className="login-env-chip">
            <ShieldCheck size={13} />
            Acesso isolado · {staging ? "Homologação" : "Produção"}
          </span>
        </div>

        <div className="login-quote">
          <div className="login-quote-glyph">&ldquo;</div>
          <blockquote>
            Telemetria em tempo real, governança de economia e ações auditadas — separadas da
            identidade de jogador.
          </blockquote>
          <div className="login-quote-meta">
            <div>
              <strong>Arcana Control</strong>
              <span>Operações · Mundo Aurelion</span>
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
