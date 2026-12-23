"use client";

// Registra o service worker e garante atualizacao do app instalado:
// updateViaCache "none", checagem ao abrir/voltar pro app e a cada
// 30 min, banner "Atualizar" sem recarregar no meio de um lancamento.
// Recarregar nao desloga nem apaga dados.

import { useEffect, useState } from "react";

export default function RegistrarSW() {
  const [novaVersao, setNovaVersao] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    let registro: ServiceWorkerRegistration | undefined;
    let tinhaControlador = Boolean(navigator.serviceWorker.controller);
    const aoTrocar = () => {
      if (tinhaControlador) setNovaVersao(true);
      tinhaControlador = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", aoTrocar);
    const checar = () => registro?.update().catch(() => {});
    const aoVoltar = () => {
      if (document.visibilityState === "visible") checar();
    };
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        registro = reg;
        checar();
        reg.addEventListener("updatefound", () => {
          const novo = reg.installing;
          novo?.addEventListener("statechange", () => {
            if (novo.state === "installed" && navigator.serviceWorker.controller) setNovaVersao(true);
          });
        });
      })
      .catch((e: unknown) => {
        console.warn(`Falha ao registrar o service worker: ${e instanceof Error ? e.message : String(e)}`);
      });
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", checar);
    const intervalo = window.setInterval(checar, 30 * 60 * 1000);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", aoTrocar);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", checar);
      window.clearInterval(intervalo);
    };
  }, []);

  if (!novaVersao) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-pine px-4 py-3 text-sm text-cream shadow-hero"
      style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
    >
      <span>Nova versão disponível</span>
      <span className="flex items-center gap-2">
        <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-honey px-3 py-1.5 font-semibold text-pine-deep">
          Atualizar
        </button>
        <button type="button" aria-label="Fechar aviso de atualização" onClick={() => setNovaVersao(false)} className="rounded-lg px-2 py-1.5 text-cream/80">
          ✕
        </button>
      </span>
    </div>
  );
}
