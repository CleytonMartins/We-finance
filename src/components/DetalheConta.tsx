"use client";

// Folha de detalhe da conta (tocar no card em Contas e cartões):
// saldo e de onde ele vem, ações (lançar, transferir, ajustar,
// editar, extrato) e os movimentos da conta, mais recentes primeiro,
// reaproveitando GET /api/transacoes?accountId=… que já existia.
// Conta de investimento mostra também o rendimento do cofrinho
// (GET /api/cofrinho, o mesmo do card) antes dos movimentos.

import { useCallback, useEffect, useState } from "react";
import FolhaDetalhe from "@/components/FolhaDetalhe";
import Money from "@/components/Money";
import ErroBanner from "@/components/ErroBanner";
import { getJson, mensagemDeErro } from "@/lib/http";
import { formatDateBR } from "@/lib/formato";
import { resumoMovimentos, rotuloMovimento } from "@/lib/contasCartoes";

export type ContaDetalhe = {
  id: string;
  name: string;
  type: string;
  balance: number;
  composicao?: { inicial: number; entrou: number; saiu: number; ajustes: number; atual: number };
  institution?: string | null;
  isManual: boolean;
  entity?: { id: string; name: string } | null;
};

type Movimento = {
  id: string;
  description: string;
  amount: number;
  date: string;
  type?: string | null;
  transferDirection?: string | null;
  estornoOfId?: string | null;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
  category?: { name: string; icon?: string | null } | null;
};

type CofrinhoResumo = {
  accountId: string;
  configurado: boolean;
  pctCdi: number;
  ativo: boolean;
  rendimentoTotal: number;
  rendimentoMes: number;
  projecao6Meses?: number | null;
  projecao12Meses?: number | null;
  iofRetiradaTotal?: number;
};

const PAGINA = 50;

export function FolhaConta({
  conta,
  rotuloTipo,
  aoFechar,
  aoLancar,
  aoTransferir,
  aoAjustarSaldo,
  aoEditar,
}: {
  conta: ContaDetalhe;
  rotuloTipo: string;
  aoFechar: () => void;
  aoLancar: () => void;
  aoTransferir: () => void;
  aoAjustarSaldo?: () => void;
  aoEditar: () => void;
}) {
  const [movimentos, setMovimentos] = useState<Movimento[] | null>(null);
  const [fim, setFim] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState("");
  const [cofrinho, setCofrinho] = useState<CofrinhoResumo | null>(null);

  const carregar = useCallback(
    async (offset: number) => {
      const pagina = await getJson<Movimento[]>(
        `/api/transacoes?accountId=${encodeURIComponent(conta.id)}&limit=${PAGINA}&offset=${offset}`
      );
      setFim(pagina.length < PAGINA);
      setMovimentos((atual) => {
        if (offset === 0) return pagina;
        // Offset pode repetir linha se algo entrou no meio: não duplica.
        const vistos = new Set((atual ?? []).map((m) => m.id));
        return [...(atual ?? []), ...pagina.filter((m) => !vistos.has(m.id))];
      });
    },
    [conta.id]
  );

  useEffect(() => {
    let vivo = true;
    carregar(0).catch((e) => {
      if (vivo) setErro(mensagemDeErro(e));
    });
    if (conta.type === "INVESTIMENTO") {
      getJson<{ contas: CofrinhoResumo[] }>("/api/cofrinho")
        .then((estado) => {
          if (vivo) {
            setCofrinho(estado.contas.find((c) => c.accountId === conta.id) ?? null);
          }
        })
        .catch(() => {
          /* sem cofrinho: a folha segue só com os movimentos */
        });
    }
    return () => {
      vivo = false;
    };
  }, [carregar, conta.type, conta.id]);

  async function verMais() {
    if (!movimentos || carregandoMais) return;
    setCarregandoMais(true);
    setErro("");
    try {
      await carregar(movimentos.length);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregandoMais(false);
    }
  }

  const resumo = movimentos ? resumoMovimentos(movimentos) : null;
  const comp = conta.composicao;

  return (
    <FolhaDetalhe
      eyebrow={conta.type === "INVESTIMENTO" ? "Investimento / cofrinho" : "Conta"}
      titulo={conta.name}
      subtitulo={
        <>
          {rotuloTipo}
          {conta.entity ? ` · ${conta.entity.name}` : ""}
          {conta.institution ? ` · ${conta.institution}` : ""}
          {conta.isManual ? "" : " · Pluggy"}
        </>
      }
      aoFechar={aoFechar}
    >
      <p className="font-serif text-3xl text-ink">
        <Money valor={conta.balance} fluxo="auto" />
      </p>
      <p className="text-xs text-sage">Saldo atual</p>
      {comp && (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-sage">Inicial</dt>
            <dd><Money valor={comp.inicial} fluxo="neutro" semCor /></dd>
          </div>
          <div>
            <dt className="text-xs text-sage">Entrou</dt>
            <dd><Money valor={comp.entrou} fluxo="entrada" /></dd>
          </div>
          <div>
            <dt className="text-xs text-sage">Saiu</dt>
            <dd><Money valor={comp.saiu} fluxo="saida" /></dd>
          </div>
          {comp.ajustes !== 0 && (
            <div>
              <dt className="text-xs text-sage">Ajustes</dt>
              <dd><Money valor={comp.ajustes} fluxo="auto" /></dd>
            </div>
          )}
        </dl>
      )}

      {/* Ações: as mesmas do card, sem precisar fechar e caçar. */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={aoLancar}>
          + Lançar nesta conta
        </button>
        <button type="button" className="btn-ghost" onClick={aoTransferir}>
          Transferir
        </button>
        {aoAjustarSaldo && (
          <button type="button" className="btn-ghost" onClick={aoAjustarSaldo}>
            Ajustar saldo
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={aoEditar}>
          Editar conta
        </button>
        <a
          className="btn-ghost"
          href={`/api/extrato/exportar?formato=pdf&escopo=conta&contaId=${encodeURIComponent(conta.id)}&atalho=tudo`}
        >
          Extrato em PDF
        </a>
      </div>

      {cofrinho && (
        <section className="card mt-5 p-4" aria-label="Rendimento do cofrinho">
          <h3 className="font-medium text-ink">Rendimento do cofrinho</h3>
          {cofrinho.configurado ? (
            <>
              <p className="mt-1 text-sm text-ink/80">
                Rendendo {cofrinho.pctCdi.toLocaleString("pt-BR")}% do CDI
                {cofrinho.ativo ? "" : " (pausado)"} · já rendeu{" "}
                <Money valor={cofrinho.rendimentoTotal} fluxo="entrada" /> no total,{" "}
                <Money valor={cofrinho.rendimentoMes} fluxo="neutro" semCor /> neste mês.
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-sage">Projeção 6 meses</dt>
                  <dd>
                    {cofrinho.projecao6Meses == null ? (
                      "—"
                    ) : (
                      <Money valor={cofrinho.projecao6Meses} fluxo="entrada" />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-sage">Projeção 12 meses</dt>
                  <dd>
                    {cofrinho.projecao12Meses == null ? (
                      "—"
                    ) : (
                      <Money valor={cofrinho.projecao12Meses} fluxo="entrada" />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-sage">IOF se retirar tudo hoje (estimado)</dt>
                  <dd><Money valor={cofrinho.iofRetiradaTotal ?? 0} fluxo="neutro" semCor /></dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-sage">
                Para mudar o % do CDI, toque no card do cofrinho na tela de Contas.
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-ink/80">
              Ainda não rende: toque no card do cofrinho na tela de Contas e informe o % do CDI
              para começar.
            </p>
          )}
        </section>
      )}

      <h3 className="mt-6 font-medium text-ink">Movimentos</h3>
      {resumo && resumo.quantidade > 0 && (
        <p className="mt-1 text-sm text-sage">
          Nos {resumo.quantidade} movimentos mostrados: entrou{" "}
          <Money valor={resumo.entrouCents / 100} fluxo="entrada" /> · saiu{" "}
          <Money valor={resumo.saiuCents / 100} fluxo="saida" /> · saldo do recorte{" "}
          <Money valor={resumo.saldoCents / 100} fluxo="auto" />
        </p>
      )}

      <ErroBanner mensagem={erro} />

      {movimentos === null && !erro && (
        <p className="card mt-3 px-5 py-6 text-center text-sm text-sage" aria-busy="true">
          Carregando os movimentos…
        </p>
      )}
      {movimentos !== null && movimentos.length === 0 && (
        <p className="card mt-3 px-5 py-6 text-center text-sm text-sage">
          Nenhum movimento nesta conta ainda. Toque em “+ Lançar nesta conta” para começar.
        </p>
      )}
      {movimentos !== null && movimentos.length > 0 && (
        <ul className="card mt-3 divide-y divide-pine/8 overflow-hidden">
          {movimentos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
              <span className="text-sage">{formatDateBR(m.date)}</span>
              <span className="min-w-0 flex-1">
                {m.description}
                <span className="ml-2 chip bg-pine/8 text-pine/70">{rotuloMovimento(m)}</span>
                {m.installmentTotal != null && m.installmentTotal > 1 && (
                  <span className="ml-2 chip bg-pine/8 text-pine/70">
                    {m.installmentNumber}/{m.installmentTotal}
                  </span>
                )}
                {m.category?.name && (
                  <span className="ml-2 text-xs text-sage">
                    {m.category.icon ? `${m.category.icon} ` : ""}
                    {m.category.name}
                  </span>
                )}
              </span>
              <span className="font-medium">
                <Money valor={m.amount} fluxo="auto" />
              </span>
            </li>
          ))}
        </ul>
      )}
      {movimentos !== null && movimentos.length > 0 && !fim && (
        <button
          type="button"
          className="btn-ghost mt-3 w-full"
          onClick={verMais}
          disabled={carregandoMais}
        >
          {carregandoMais ? "Carregando…" : "Ver movimentos mais antigos"}
        </button>
      )}
      {erro && movimentos === null && (
        <button
          type="button"
          className="btn-ghost mt-3"
          onClick={() => {
            setErro("");
            carregar(0).catch((e) => setErro(mensagemDeErro(e)));
          }}
        >
          Tentar de novo
        </button>
      )}
    </FolhaDetalhe>
  );
}
