"use client";

// Cofrinho rendendo % do CDI (paridade Meu Controle): configurar o
// %CDI de cada conta de investimento e ver o rendimento ja creditado
// (liquido de IR, dia util a dia util), a projecao e o IOF estimado
// de retirar tudo hoje. Abrir a tela chama GET /api/cofrinho, que
// sincroniza/credita os dias decorridos antes de responder.
//
// Se a API falhar (ex.: migration ainda nao aplicada) ou nao houver
// conta de investimento, o card simplesmente nao aparece - ele nunca
// quebra a tela de Contas.

import { useEffect, useState } from "react";
import Money from "@/components/Money";
import { getJson, postJson, mensagemDeErro } from "@/lib/http";
import { lerValorBR } from "@/lib/rules";
import { formatDateBR } from "@/lib/formato";

type ContaCofrinho = {
  accountId: string;
  nome: string;
  saldo: number;
  isManual: boolean;
  configurado: boolean;
  pctCdi: number;
  taxaDiaManualPct: number | null;
  ativo: boolean;
  inicio: string | null;
  fonteTaxa: "bcb" | "manual" | "indisponivel" | null;
  taxaDiaAtualPct?: number | null;
  ultimaDataOficial?: string | null;
  semTaxa?: boolean;
  rendimentoTotal: number;
  rendimentoMes: number;
  creditosProvisorios?: number;
  projecao6Meses?: number | null;
  projecao12Meses?: number | null;
  iofRetiradaTotal?: number;
  lotes?: { dataAporte: string; valor: number }[];
  ultimosCreditos?: { data: string; valor: number; provisorio: boolean }[];
};

type Estado = { contas: ContaCofrinho[]; hoje: string };

function pctTexto(v: number | null | undefined, casas = 4): string {
  if (v == null) return "—";
  return `${v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
}

function ContaItem({ conta, aoSalvar }: { conta: ContaCofrinho; aoSalvar: (e: Estado) => void }) {
  const [pct, setPct] = useState(String(conta.pctCdi).replace(".", ","));
  const [taxaManual, setTaxaManual] = useState(
    conta.taxaDiaManualPct == null ? "" : String(conta.taxaDiaManualPct).replace(".", ",")
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(ativo: boolean) {
    const pctCdi = lerValorBR(pct);
    const taxa = taxaManual.trim() === "" ? null : lerValorBR(taxaManual);
    if (pctCdi == null || pctCdi <= 0) {
      setErro("Informe o % do CDI (ex.: 110).");
      return;
    }
    if (taxaManual.trim() !== "" && (taxa == null || taxa <= 0)) {
      setErro("Taxa manual inválida: use % ao dia (ex.: 0,0508) ou deixe vazia para a taxa oficial.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      const estado = await postJson<Estado>("/api/cofrinho", {
        accountId: conta.accountId,
        pctCdi,
        taxaDiaManualPct: taxa,
        ativo,
      });
      aoSalvar(estado);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-sage">{conta.nome} · cofrinho</p>
          <p className="mt-1 font-serif text-2xl text-ink">
            <Money valor={conta.saldo} fluxo="auto" />
          </p>
          <p className="text-xs text-sage">
            {conta.configurado
              ? `rendendo ${pctTexto(conta.pctCdi, conta.pctCdi % 1 === 0 ? 0 : 2)} do CDI desde ${formatDateBR(conta.inicio)}${conta.ativo ? "" : " (pausado)"}`
              : "ainda não rende: informe o % do CDI para começar"}
          </p>
        </div>
        {conta.configurado && (
          <div className="text-right text-sm">
            <p>
              Rendimento creditado: <Money valor={conta.rendimentoTotal} fluxo="entrada" />
            </p>
            <p className="text-sage">
              neste mês <Money valor={conta.rendimentoMes} fluxo="neutro" semCor />
            </p>
          </div>
        )}
      </div>

      {conta.configurado && (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-sage">Projeção 6 meses</dt>
            <dd>{conta.projecao6Meses == null ? "—" : <Money valor={conta.projecao6Meses} fluxo="entrada" />}</dd>
          </div>
          <div>
            <dt className="text-xs text-sage">Projeção 12 meses</dt>
            <dd>{conta.projecao12Meses == null ? "—" : <Money valor={conta.projecao12Meses} fluxo="entrada" />}</dd>
          </div>
          <div>
            <dt className="text-xs text-sage">IOF se retirar tudo hoje (estimado)</dt>
            <dd><Money valor={conta.iofRetiradaTotal ?? 0} fluxo="neutro" semCor /></dd>
          </div>
          <div>
            <dt className="text-xs text-sage">Taxa CDI do dia</dt>
            <dd>
              {conta.fonteTaxa === "indisponivel"
                ? "indisponível"
                : `${pctTexto(conta.taxaDiaAtualPct)}${conta.fonteTaxa === "manual" ? " (informada)" : " (BCB)"}`}
            </dd>
          </div>
        </dl>
      )}

      {conta.configurado && conta.semTaxa && (
        <p className="mt-3 rounded-xl bg-honey/10 px-3 py-2 text-sm text-ink/80">
          Não consegui a taxa oficial do CDI agora, então nenhum rendimento novo foi creditado.
          Tente de novo mais tarde ou informe a taxa do dia abaixo.
        </p>
      )}
      {conta.configurado && (conta.creditosProvisorios ?? 0) > 0 && (
        <p className="mt-2 text-xs text-sage">
          {conta.creditosProvisorios} crédito(s) provisório(s) pela última taxa oficial — ajustam
          sozinhos quando o Banco Central publicar a taxa do dia.
        </p>
      )}
      {conta.configurado && (conta.ultimosCreditos?.length ?? 0) > 0 && (
        <p className="mt-2 text-xs text-sage">
          Últimos créditos:{" "}
          {conta.ultimosCreditos!.map((c, i) => (
            <span key={c.data}>
              {i > 0 ? " · " : ""}
              {formatDateBR(c.data)}{" "}
              <Money valor={c.valor} fluxo="neutro" semCor />
              {c.provisorio ? " (provisório)" : ""}
            </span>
          ))}
        </p>
      )}

      {conta.isManual ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            salvar(true);
          }}
        >
          <label className="text-sm">
            <span className="mb-1 block text-sage">% do CDI</span>
            <input
              className="input w-28"
              inputMode="decimal"
              placeholder="Ex.: 110"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-sage">Taxa do dia % (opcional)</span>
            <input
              className="input w-36"
              inputMode="decimal"
              placeholder="vazia = BCB"
              value={taxaManual}
              onChange={(e) => setTaxaManual(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={salvando}>
            {salvando ? "Salvando…" : conta.configurado ? "Salvar" : "Começar a render"}
          </button>
          {conta.configurado && conta.ativo && (
            <button
              type="button"
              className="text-sm text-sage underline"
              disabled={salvando}
              onClick={() => salvar(false)}
            >
              pausar
            </button>
          )}
        </form>
      ) : (
        <p className="mt-3 text-sm text-sage">
          Conta conectada ao banco: saldo e rendimento vêm do banco.
        </p>
      )}
      {erro && <p className="mt-2 text-sm text-clay">{erro}</p>}
      <p className="mt-3 text-xs text-sage">
        Rendimento de dia útil, já líquido de IR pela idade de cada aporte. IOF só aparece se
        retirar antes de 30 dias do aporte — não abate o rendimento diário.
      </p>
    </div>
  );
}

export default function CofrinhoCard({ semTitulo = false }: { semTitulo?: boolean } = {}) {
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    let vivo = true;
    getJson<Estado>("/api/cofrinho")
      .then((e) => {
        if (vivo) setEstado(e);
      })
      .catch(() => {
        /* sem cofrinho/sem migration: card some, tela segue */
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (!estado || estado.contas.length === 0) return null;
  return (
    <section className="space-y-3">
      {!semTitulo && <h2 className="font-serif text-2xl text-ink">Cofrinho rendendo</h2>}
      <div className="grid gap-3">
        {estado.contas.map((c) => (
          <ContaItem key={c.accountId} conta={c} aoSalvar={setEstado} />
        ))}
      </div>
    </section>
  );
}
