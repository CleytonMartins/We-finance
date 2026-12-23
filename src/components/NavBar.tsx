"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import SinoNotificacoes from "./SinoNotificacoes";
import AvisoDesfazer from "./AvisoDesfazer";
import AdicionarApp from "./AdicionarApp";
import TemaToggle from "./TemaToggle";
import { t, type ChaveI18n } from "@/lib/i18n";

// Menus da 1.1.0: nomes em linguagem do dia a dia, orientados a acao.
// A barra principal tem no maximo 5 itens (Início, Extrato, A pagar,
// Dividir gastos, Mais) e o "+ Lançar" fica sempre visivel - lancar e'
// a acao mais frequente do app, nao pode morar dentro de menu nenhum.
// Cada item carrega um subtitulo curto dizendo para que serve.

const principais: { href: string; label: ChaveI18n; desc: ChaveI18n }[] = [
  { href: "/inicio", label: "nav.inicio", desc: "nav.inicioDesc" },
  { href: "/extrato", label: "nav.extrato", desc: "nav.extratoDesc" },
  { href: "/a-pagar", label: "nav.aPagar", desc: "nav.aPagarDesc" },
  { href: "/dividir", label: "nav.dividirGastos", desc: "nav.dividirDesc" },
];

// O resto vive no "Mais": o que se olha de vez em quando e o que se
// configura uma vez so.
const mais: { href: string; label: ChaveI18n; desc: ChaveI18n }[] = [
  { href: "/limites", label: "nav.limites", desc: "nav.limitesDesc" },
  { href: "/metas", label: "nav.metas", desc: "nav.metasDesc" },
  { href: "/contas", label: "nav.contasECartoes", desc: "nav.contasDesc" },
  { href: "/casa-e-pessoas", label: "nav.casaEPessoas", desc: "nav.casaPessoasDesc" },
  { href: "/categorias", label: "nav.categorias", desc: "nav.categoriasDesc" },
  { href: "/importar-extrato", label: "nav.importarExtrato", desc: "nav.importarDesc" },
  { href: "/reparar", label: "nav.repararImportacoes", desc: "nav.repararDesc" },
  { href: "/gerar-extrato", label: "nav.gerarExtratoPdf", desc: "nav.gerarPdfDesc" },
  { href: "/minha-casa", label: "nav.minhaCasa", desc: "nav.minhaCasaDesc" },
];

export default function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const [maisAberto, setMaisAberto] = useState(false);
  const [sidebarAberta, setSidebarAberta] = useState(true);
  const maisRef = useRef<HTMLDivElement>(null);

  // Menu suspenso precisa fechar clicando fora e no Esc; sem isso ele fica
  // preso aberto por cima do conteudo.
  useEffect(() => {
    if (!maisAberto) return;
    function foraOuEsc(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") setMaisAberto(false);
        return;
      }
      if (maisRef.current && !maisRef.current.contains(e.target as Node)) {
        setMaisAberto(false);
      }
    }
    document.addEventListener("mousedown", foraOuEsc);
    document.addEventListener("keydown", foraOuEsc);
    return () => {
      document.removeEventListener("mousedown", foraOuEsc);
      document.removeEventListener("keydown", foraOuEsc);
    };
  }, [maisAberto]);

  // Senha temporaria ainda ativa: nada de navegar pelo app antes de trocar.
  useEffect(() => {
    if (session?.user?.mustChangePassword) router.replace("/trocar-senha");
  }, [session?.user?.mustChangePassword, router]);

  useEffect(() => {
    setMaisAberto(false);
  }, [pathname]);

  async function sair() {
    // redirect:false + push manual: no celular o retorno acompanha a origem
    // por onde a pessoa acessa, em vez do NEXTAUTH_URL fixo.
    await signOut({ redirect: false });
    router.push("/login");
  }

  const primeiroNome = session?.user?.name?.split(" ")[0];
  const maisAtivo = mais.some((a) => a.href === pathname);

  return (
    <>
      <header className="sticky top-0 z-40 bg-pine pt-[env(safe-area-inset-top)] text-cream shadow-hero">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/inicio" className="flex items-baseline gap-1 leading-none">
            <span className="font-serif text-2xl italic text-honey-soft">We</span>
            <span className="font-serif text-2xl text-cream">Finance</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:hidden">
            {principais.map((link) => {
              const ativo = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  title={t(link.desc)}
                  className={`relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    ativo ? "text-honey-soft" : "text-cream/70 hover:text-cream"
                  }`}
                >
                  {t(link.label)}
                  {ativo && (
                    <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-honey-soft" />
                  )}
                </Link>
              );
            })}

            <div className="relative" ref={maisRef}>
              <button
                onClick={() => setMaisAberto((v) => !v)}
                aria-expanded={maisAberto}
                aria-haspopup="true"
                className={`relative flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  maisAtivo ? "text-honey-soft" : "text-cream/70 hover:text-cream"
                }`}
              >
                {t("nav.mais")}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {maisAtivo && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-honey-soft" />
                )}
              </button>

              {maisAberto && (
                <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-pine-700 bg-pine shadow-hero">
                  {mais.map((a) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      className={`block px-4 py-3 transition-colors hover:bg-cream/10 ${
                        pathname === a.href ? "bg-cream/10" : ""
                      }`}
                    >
                      <span
                        className={`block text-sm font-medium ${
                          pathname === a.href ? "text-honey-soft" : "text-cream"
                        }`}
                      >
                        {t(a.label)}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-cream/60">{t(a.desc)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/novo"
              className="inline-flex rounded-xl bg-honey px-3.5 py-2 text-sm font-semibold text-pine-deep transition-colors hover:bg-honey-soft"
            >
              {t("nav.lancar")}
            </Link>
            <button onClick={()=>setSidebarAberta(v=>!v)} aria-label={sidebarAberta?t("nav.recolherMenu"):t("nav.abrirMenu")} className="hidden rounded-lg px-2 py-1.5 text-cream/80 hover:bg-cream/10 lg:inline">{sidebarAberta?"◀":"☰"}</button><TemaToggle /><SinoNotificacoes />
            {primeiroNome && (
              <span className="hidden text-sm text-cream/70 md:inline">{t("nav.ola", { nome: primeiroNome })}</span>
            )}
            <button
              onClick={sair}
              className="hidden text-sm text-cream/60 transition-colors hover:text-cream lg:inline"
            >
              {t("nav.sair")}
            </button>
          </div>
        </div>
      </header>

      {/* Barra inferior do celular: os 5 itens principais sempre a mao.
          O "Mais" abre a lista completa por cima, com subtitulo em cada
          item - e' onde a duvida aparece. */}
      {maisAberto && (
        <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setMaisAberto(false)}>
          <div
            className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-pine px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 text-cream"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-cream/40">{t("nav.mais")}</p>
            <div className="mt-1">
              {mais.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`block rounded-lg px-3 py-2.5 ${
                    pathname === link.href ? "bg-cream/10" : "hover:bg-cream/5"
                  }`}
                >
                  <span
                    className={`block text-sm font-medium ${
                      pathname === link.href ? "text-honey-soft" : "text-cream/90"
                    }`}
                  >
                    {t(link.label)}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-cream/55">{t(link.desc)}</span>
                </Link>
              ))}
            </div>
            <AdicionarApp />
            <button
              onClick={sair}
              className="mt-4 w-full rounded-lg px-3 py-2 text-left text-sm text-cream/60 hover:bg-cream/5"
            >
              {t("nav.sair")}
            </button>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-pine-700 bg-pine pb-[env(safe-area-inset-bottom)] text-cream shadow-hero lg:hidden">
        <div className="grid grid-cols-5">
          {principais.map((link) => {
            const ativo = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium ${
                  ativo ? "text-honey-soft" : "text-cream/70"
                }`}
              >
                <span className={`h-1 w-6 rounded-full ${ativo ? "bg-honey-soft" : "bg-transparent"}`} />
                {t(link.label)}
              </Link>
            );
          })}
          <button
            onClick={() => setMaisAberto((v) => !v)}
            aria-expanded={maisAberto}
            className={`flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium ${
              maisAtivo || maisAberto ? "text-honey-soft" : "text-cream/70"
            }`}
          >
            <span className={`h-1 w-6 rounded-full ${maisAtivo || maisAberto ? "bg-honey-soft" : "bg-transparent"}`} />
            {t("nav.mais")}
          </button>
        </div>
      </nav>

      {sidebarAberta && (
        <aside className="fixed bottom-0 left-0 top-[57px] z-30 hidden w-60 overflow-y-auto bg-pine px-3 py-4 text-cream lg:block" aria-label={t("nav.menuCompleto")}>
          {[...principais, ...mais].map((link) => (
            <Link key={link.href} href={link.href} className={`block rounded-lg px-3 py-2 ${pathname===link.href?"bg-cream/10 text-honey-soft":"text-cream/85 hover:bg-cream/5"}`}>
              <span className="block text-sm font-medium">{t(link.label)}</span>
              <span className="mt-0.5 block text-xs leading-snug text-cream/50">{t(link.desc)}</span>
            </Link>
          ))}
          <div className="mt-2 border-t border-cream/10 pt-2"><AdicionarApp /></div>
          <button onClick={sair} className="mt-2 w-full rounded-lg px-3 py-2 text-left text-sm text-cream/60 hover:bg-cream/5">{t("nav.sair")}</button>
        </aside>
      )}
      <style>{`@media (min-width:1024px){ body{ padding-left:${sidebarAberta ? 15 : 0}rem; } }`}</style>
      <AvisoDesfazer />
    </>
  );
}
