"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Money from "@/components/Money";
import NavIcon from "@/components/NavIcons";
import { getJson, postJson } from "@/lib/http";
import {
  agruparSino,
  contaEhAlerta,
  faturasAlerta,
  resumoSino,
  type ContaAlerta,
  type FaturaAlerta,
  type ItemSino,
} from "@/lib/sino";
import {
  CHAVE_NOVIDADES_LIDAS,
  NOVIDADES_3_0,
  VERSAO_ATUAL,
  novidadesNaoLidas,
} from "@/lib/novidades";

// Sininho: vencidos + proximos 7 dias reais PRIMEIRO (prioridade),
// novidades da versao DEPOIS. Badge conta so vencimentos; novidade nao
// lida ganha pontinho discreto. Pagar rapido de conta ja existia e fica.
// Painel rolavel por dentro, com cabecalho/rodape fixos, sem cobrir a barra
// de abas nem estourar a tela (safe-area dos dois lados).
//
// Performance: o NavBar remonta a cada troca de tela; sem cache o sino
// refazia 2 chamadas (/api/contas-a-pagar + /api/cartoes) a cada navegacao,
// disputando com os dados da tela. Cache de modulo (60s) + deduplicacao da
// chamada em voo: trocar de aba nao refaz essas chamadas.

type DadosSino = { contas: ContaAlerta[]; faturas: FaturaAlerta[]; em: number };

const TTL_MS = 60_000;
let cache: DadosSino | null = null;
let emVoo: Promise<DadosSino> | null = null;

function hojeISO(): string {
  const agora = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
}

function buscarDados(): Promise<DadosSino> {
  if (cache && Date.now() - cache.em < TTL_MS) return Promise.resolve(cache);
  if (emVoo) return emVoo;
  emVoo = Promise.all([
    getJson<ContaAlerta[]>("/api/contas-a-pagar"),
    getJson<{ cartoes: Parameters<typeof faturasAlerta>[0] }>("/api/cartoes?leve=1"),
  ])
    .then(([contas, cartoes]) => {
      cache = {
        contas: (contas ?? []).filter(contaEhAlerta),
        faturas: faturasAlerta(cartoes?.cartoes ?? [], hojeISO()),
        em: Date.now(),
      };
      return cache;
    })
    .finally(() => {
      emVoo = null;
    });
  return emVoo;
}

function textoStatus(item: ItemSino): string {
  if (item.dias < 0) {
    const dias = Math.abs(item.dias);
    return `vencida há ${dias} dia${dias === 1 ? "" : "s"}`;
  }
  if (item.dias === 0) return "vence hoje";
  return `vence em ${item.dias} dia${item.dias === 1 ? "" : "s"}`;
}

export default function SinoNotificacoes() {
  const [dados, setDados] = useState<DadosSino | null>(cache);
  const [carregando, setCarregando] = useState(!cache);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [pagando, setPagando] = useState<string | null>(null);
  const [novidadeNova, setNovidadeNova] = useState(false);
  const [novidadesAbertas, setNovidadesAbertas] = useState(false);

  useEffect(() => {
    try {
      setNovidadeNova(
        novidadesNaoLidas(window.localStorage.getItem(CHAVE_NOVIDADES_LIDAS)),
      );
    } catch {
      setNovidadeNova(false);
    }
  }, []);

  function marcarNovidadesLidas() {
    try {
      window.localStorage.setItem(CHAVE_NOVIDADES_LIDAS, VERSAO_ATUAL);
    } catch {}
    setNovidadeNova(false);
  }

  const carregar = useCallback(() => {
    if (!cache) setCarregando(true);
    buscarDados()
      .then((d) => {
        setDados(d);
        setErro(false);
      })
      .catch(() => setErro(true)) // sino nunca quebra a navegacao
      .finally(() => setCarregando(false));
  }, []);

  // Carga inicial em idle: o sino nao pode disputar rede/pool com os
  // dados da tela que a pessoa abriu (Inicio). Abrir o sino antes
  // disso carrega na hora (efeito do `aberto` abaixo). Com cache
  // fresco nem agenda.
  useEffect(() => {
    if (cache && Date.now() - cache.em < TTL_MS) return;
    let idleId: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(() => carregar(), { timeout: 3000 });
    } else {
      timer = setTimeout(carregar, 1200);
    }
    return () => {
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timer) clearTimeout(timer);
    };
  }, [carregar]);

  // Ao abrir, se o cache ja venceu, confere de novo (sem piscar a lista).
  useEffect(() => {
    if (aberto && (!cache || Date.now() - cache.em >= TTL_MS)) carregar();
  }, [aberto, carregar]);

  useEffect(() => {
    if (!aberto) return;
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto]);

  const grupos = useMemo(
    () => agruparSino(dados?.contas ?? [], dados?.faturas ?? []),
    [dados],
  );
  const resumo = useMemo(() => resumoSino(grupos), [grupos]);
  const n = resumo.totalItens;

  async function pagarRapido(id: string) {
    setPagando(id);
    try {
      await postJson("/api/contas-a-pagar", { id, pagar: true });
      if (cache) {
        cache = { ...cache, contas: cache.contas.filter((c) => c.id !== id) };
        setDados(cache);
      }
    } catch {
      setErro(true);
    } finally {
      setPagando(null);
    }
  }

  function linha(item: ItemSino) {
    if (item.tipo === "conta") {
      const b = item.conta;
      return (
        <li key={`conta-${b.id}`} className="flex items-center gap-2 px-4 py-3">
          <Link
            href="/a-pagar"
            prefetch={false}
            onClick={() => setAberto(false)}
            className="min-w-0 flex-1"
          >
            <p className="truncate text-sm font-medium text-ink">{b.name}</p>
            <p className={`text-xs ${item.dias < 0 ? "font-semibold text-clay" : "text-sage"}`}>
              {textoStatus(item)}
              {b.entity?.name ? ` · ${b.entity.name}` : ""}
            </p>
            <p className="mt-0.5 text-sm font-semibold tnum text-ink">
              <Money valor={b.amount} fluxo="saida" />
            </p>
          </Link>
          <button
            disabled={pagando === b.id}
            onClick={() => pagarRapido(b.id)}
            className="shrink-0 rounded-lg bg-pine px-3 py-1.5 text-xs font-semibold text-cream transition-opacity disabled:opacity-60"
          >
            {pagando === b.id ? "Pagando..." : "Pagar agora"}
          </button>
        </li>
      );
    }
    const f = item.fatura;
    return (
      <li key={`fatura-${f.accountId}-${f.mesFatura}`}>
        <Link
          href="/contas#cartoes"
          prefetch={false}
          onClick={() => setAberto(false)}
          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-pine/[0.03]"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">Fatura {f.cartao}</p>
            <p className={`text-xs ${item.dias < 0 ? "font-semibold text-clay" : "text-sage"}`}>
              {textoStatus(item)}
            </p>
          </div>
          <span className="shrink-0 text-sm font-semibold tnum text-ink">
            <Money valor={f.valor} fluxo="saida" />
          </span>
        </Link>
      </li>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setAberto((v) => !v)}
        aria-label={`Contas a vencer${n ? `: ${n}` : ""}`}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        className="relative rounded-lg p-1.5 text-cream/70 transition-colors hover:bg-cream/10 hover:text-cream"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {n > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-honey px-1 text-[0.65rem] font-bold text-pine-deep">
            {n > 9 ? "9+" : n}
          </span>
        )}
        {n === 0 && novidadeNova && (
          <span
            aria-label="Novidades da versão"
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-honey ring-2 ring-pine-deep"
          />
        )}
      </button>

      {aberto && (
        <>
          <button
            aria-label="Fechar"
            onClick={() => setAberto(false)}
            className="fixed inset-0 z-40 cursor-default bg-ink/25"
          />
          <div
            role="dialog"
            aria-label="Contas a vencer"
            className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4.25rem)] z-50 flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-9.5rem)] flex-col overflow-hidden rounded-2xl border border-pine/10 bg-cream text-ink shadow-hero sm:inset-x-auto sm:right-4 sm:w-96"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-pine/10 px-4 py-3">
              <div>
                <p className="eyebrow">Contas a vencer</p>
                {n > 0 && (
                  <p className="mt-1 text-xs leading-snug text-sage">
                    {resumo.vencidos > 0 && (
                      <span className="font-semibold text-clay">
                        {resumo.vencidos} vencida{resumo.vencidos === 1 ? "" : "s"}
                      </span>
                    )}
                    {resumo.vencidos > 0 && resumo.proximos > 0 && " · "}
                    {resumo.proximos > 0 &&
                      `${resumo.proximos} nos próximos 7 dias`}
                    {" · total "}
                    <span className="font-semibold tnum text-ink">
                      <Money valor={resumo.totalValor} fluxo="saida" />
                    </span>
                  </p>
                )}
              </div>
              <button
                onClick={() => setAberto(false)}
                aria-label="Fechar"
                className="rounded-full p-1.5 text-sage transition-colors hover:bg-pine/5 hover:text-ink"
              >
                <NavIcon nome="fechar" tamanho={17} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {carregando && n === 0 ? (
                <div className="space-y-3 px-4 py-4" aria-busy="true">
                  <div className="h-9 animate-pulse rounded-md bg-pine/10" />
                  <div className="h-9 animate-pulse rounded-md bg-pine/10" />
                </div>
              ) : n === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-sage">
                  {erro
                    ? "Não consegui conferir agora. Tente de novo em instantes."
                    : "Nada vencido nem vencendo nos próximos 7 dias."}
                </p>
              ) : (
                grupos.map((grupo) => (
                  <div key={grupo.chave}>
                    <div className="flex items-baseline justify-between px-4 pb-1 pt-3">
                      <p
                        className={`text-[0.68rem] font-semibold uppercase tracking-[0.14em] ${
                          grupo.chave === "vencidos" ? "text-clay" : "text-sage"
                        }`}
                      >
                        {grupo.titulo}
                      </p>
                      <p className="text-xs font-semibold tnum text-ink/70">
                        <Money valor={grupo.total} fluxo="saida" />
                      </p>
                    </div>
                    <ul className="divide-y divide-pine/[0.07]">{grupo.itens.map(linha)}</ul>
                  </div>
                ))
              )}
              {erro && n > 0 && (
                <p className="px-4 py-2 text-center text-xs text-clay">
                  Não consegui atualizar agora; mostrando a última conferência.
                </p>
              )}

              <div className="border-t border-pine/10 px-4 py-3">
                <button
                  type="button"
                  aria-expanded={novidadesAbertas}
                  onClick={() => {
                    setNovidadesAbertas((v) => !v);
                    marcarNovidadesLidas();
                  }}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      ✨ Novas atualizações · versão {VERSAO_ATUAL}
                    </span>
                    <span className="mt-0.5 block text-xs text-sage">
                      {novidadeNova
                        ? "Toque para ver tudo o que mudou nesta versão."
                        : "Tudo o que mudou nesta versão."}
                    </span>
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-honey-deep">
                    {novidadesAbertas ? "−" : "+"}
                  </span>
                </button>
                {novidadesAbertas && (
                  <>
                    <ul className="mt-3 space-y-3">
                      {NOVIDADES_3_0.map((item) => (
                        <li key={item.titulo}>
                          <p className="text-sm font-semibold text-ink">{item.titulo}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-sage">
                            {item.texto}
                          </p>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/versao-3-0"
                      prefetch={false}
                      onClick={() => setAberto(false)}
                      className="mt-3 block text-center text-sm font-semibold text-honey-deep"
                    >
                      Ver a documentação completa da 3.0
                    </Link>
                  </>
                )}
              </div>
            </div>

            <Link
              href="/a-pagar"
              prefetch={false}
              onClick={() => setAberto(false)}
              className="block shrink-0 border-t border-pine/10 px-4 py-3 text-center text-sm font-semibold text-honey-deep hover:bg-pine/[0.03]"
            >
              Ver todas em A pagar
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
