"use client";

import { useEffect, useState } from "react";
import NavBar from "@/components/NavBar";
import ErroBanner from "@/components/ErroBanner";
import { getJson, postJson, deleteJson, mensagemDeErro } from "@/lib/http";
import Modal from "@/components/Modal";
import AcoesDaLinha from "@/components/AcoesDaLinha";
import TransferirForm, { type TransferenciaEditavel } from "@/components/TransferirForm";
import CartaoVisual, { type CartaoResumo } from "@/components/CartaoVisual";
import { lerValorBR } from "@/lib/rules";
import { formatDateBR } from "@/lib/formato";
import Money from "@/components/Money";
import LancamentoForm from "@/components/LancamentoForm";
import { t, type ChaveI18n } from "@/lib/i18n";
import CofrinhoCard from "@/components/CofrinhoCard";

type Transferencia = {
  groupId: string;
  descricao: string;
  valor: number;
  data: string;
  deContaId: string;
  deConta: string | null;
  paraContaId: string;
  paraConta: string | null;
};

type Programada = {
  id: string;
  deConta: string | null;
  paraConta: string | null;
  valor: number;
  descricao: string;
  dataProgramada: string;
  status: string;
};

type Entity = { id: string; name: string; type: string };
type Account = {
  id: string;
  name: string;
  type: string;
  balance: number;
  composicao?: { inicial: number; entrou: number; saiu: number; ajustes: number; atual: number };
  institution?: string | null;
  isManual: boolean;
  entityId?: string | null;
  entity?: Entity | null;
  cardLimit?: number | null;
  closingDay?: number | null;
  dueDay?: number | null;
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const accountTypes = [
  "CORRENTE",
  "POUPANCA",
  "CARTAO",
  "INVESTIMENTO",
  "DINHEIRO",
  "VALE_ALIMENTACAO",
  "VALE_REFEICAO",
  "OUTRO",
];

// VALE_ALIMENTACAO -> "Vale alimentação (VA)"
const accountTypeLabel: Record<string, ChaveI18n> = {
  CORRENTE: "contas.tipoCorrente",
  POUPANCA: "contas.tipoPoupanca",
  CARTAO: "contas.tipoCartao",
  INVESTIMENTO: "contas.tipoInvestimento",
  DINHEIRO: "contas.tipoDinheiro",
  VALE_ALIMENTACAO: "contas.tipoValeAlimentacao",
  VALE_REFEICAO: "contas.tipoValeRefeicao",
  OUTRO: "contas.tipoOutro",
};

export default function ContasPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [erro, setErro] = useState("");
  const [form, setForm] = useState({ name: "", type: "CORRENTE", entityId: "", balance: "", cardLimit: "", closingDay: "", dueDay: "" });
  const [cartoes, setCartoes] = useState<CartaoResumo[]>([]);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [transferindoDe, setTransferindoDe] = useState<string | null>(null);
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [programadas, setProgramadas] = useState<Programada[]>([]);
  const [editandoTransf, setEditandoTransf] = useState<TransferenciaEditavel | null>(null);
  const [ajustando, setAjustando] = useState<Account | null>(null);
  const [novoSaldoTexto, setNovoSaldoTexto] = useState("");
  const [lancandoEm, setLancandoEm] = useState<Account | null>(null);
  const [aviso, setAviso] = useState("");

  function editar(a: Account) {
    setEditandoId(a.id);
    setForm({
      name: a.name,
      type: a.type,
      entityId: a.entityId ?? "",
      balance: String(a.balance),
      cardLimit: a.cardLimit != null ? String(a.cardLimit) : "",
      closingDay: a.closingDay != null ? String(a.closingDay) : "",
      dueDay: a.dueDay != null ? String(a.dueDay) : "",
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setForm({ name: "", type: "CORRENTE", entityId: "", balance: "", cardLimit: "", closingDay: "", dueDay: "" });
    setShowForm(false);
  }

  function ajustarSaldoConta(a: Account) {
    setAjustando(a);
    setNovoSaldoTexto(String(a.balance));
  }

  async function confirmarAjuste() {
    if (!ajustando) return;
    const valor = lerValorBR(novoSaldoTexto);
    if (valor == null) { setErro(t("contas.valorInvalido")); return; }
    setOcupado(ajustando.id);
    try {
      const res = await fetch("/api/contas/ajustar-saldo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: ajustando.id, novoSaldo: valor }) });
      if (!res.ok) throw new Error((await res.json()).message ?? t("contas.falhaAjustar"));
      setAjustando(null);
      await load();
    } catch (e) { setErro(e instanceof Error ? e.message : t("contas.falhaAjustar")); } finally { setOcupado(null); }
  }

  async function apagar(a: Account) {
    setOcupado(a.id);
    try {
      const r = await deleteJson<{ exclusaoId?: string }>(`/api/contas?id=${a.id}`);
      await load();
      setErro("");
      return r.exclusaoId;
    } catch (err) {
      // Se houver lançamento, o servidor recusa e já explica a saída (arquivar).
      setErro(mensagemDeErro(err));
    } finally {
      setOcupado(null);
    }
  }

  async function load() {
    try {
      const [accRes, entRes, transfRes, cartoesRes] = await Promise.all([
        getJson<Account[]>("/api/contas"),
        getJson<Entity[]>("/api/entidades"),
        getJson<{ transferencias: Transferencia[]; programadas: Programada[] }>(
          "/api/transferencias"
        ).catch(() => ({ transferencias: [], programadas: [] })),
        getJson<{ cartoes: CartaoResumo[] }>("/api/cartoes").catch(() => ({ cartoes: [] })),
      ]);
      setAccounts(accRes);
      setEntities(entRes);
      setTransferencias(transfRes.transferencias ?? []);
      setProgramadas(transfRes.programadas ?? []);
      setCartoes(cartoesRes.cartoes ?? []);
      setErro("");
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  async function apagarTransferencia(t: Transferencia) {
    setOcupado(t.groupId);
    try {
      const r = await deleteJson<{ exclusaoId?: string }>(`/api/transferencias?groupId=${t.groupId}`);
      await load();
      setErro("");
      return r.exclusaoId;
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setOcupado(null);
    }
  }

  async function cancelarProgramada(p: Programada) {
    setOcupado(p.id);
    try {
      await deleteJson(`/api/transferencias?programadaId=${p.id}`);
      await load();
      setErro("");
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setOcupado(null);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // O mesmo formulario cria e edita, para nao existir uma segunda tela a
  // aprender so porque a pessoa quer corrigir um nome.
  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    try {
      const ehCartao = form.type === "CARTAO";
      const dia = (v: string) => {
        const n = Number(v);
        return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
      };
      await postJson("/api/contas", {
        ...(editandoId ? { id: editandoId } : {}),
        name: form.name,
        type: form.type,
        entityId: form.entityId || null,
        balance: lerValorBR(form.balance || "0") ?? 0,
        ...(ehCartao
          ? {
              cardLimit: form.cardLimit ? lerValorBR(form.cardLimit) : null,
              closingDay: dia(form.closingDay),
              dueDay: dia(form.dueDay),
            }
          : {}),
      });
      cancelarEdicao();
      await load();
      setErro("");
    } catch (err) {
      setErro(mensagemDeErro(err));
    }
  }

  async function assignEntity(accountId: string, entityId: string) {
    try {
      await postJson("/api/contas", { id: accountId, entityId: entityId || null });
      await load();
    } catch (err) {
      setErro(mensagemDeErro(err));
    }
  }

  const unassigned = accounts.filter((a) => !a.entityId);

  return (
    <div>
      <NavBar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-3xl text-ink">{t("nav.contasECartoes")}</h1>
          <button
            onClick={() => (showForm ? cancelarEdicao() : setShowForm(true))}
            className="btn-primary"
          >
            {showForm ? t("comum.cancelar") : t("contas.novaContaManual")}
          </button>
        </div>

        <ErroBanner mensagem={erro} />

        {showForm && (
          <form
            onSubmit={handleSalvar}
            className="grid gap-3 card p-5 sm:grid-cols-4"
          >
            <input
              required
              placeholder={t("contas.nomePlaceholder")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input sm:col-span-2"
            />
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="input"
            >
              {accountTypes.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {accountTypeLabel[tipo] ? t(accountTypeLabel[tipo]) : tipo}
                </option>
              ))}
            </select>
            <select
              value={form.entityId}
              onChange={(e) => setForm({ ...form, entityId: e.target.value })}
              className="input"
            >
              <option value="">{t("contas.semDivisao")}</option>
              {entities.map((en) => (
                <option key={en.id} value={en.id}>
                  {en.name}
                </option>
              ))}
            </select>
            <input
              placeholder={t("contas.saldoInicial")}
              type="number"
              step="0.01"
              value={form.balance}
              onChange={(e) => setForm({ ...form, balance: e.target.value })}
              className="input"
            />
            {form.type === "CARTAO" && (
              <>
                <p className="text-sm text-sage sm:col-span-4">
                  Para o cartão mostrar a fatura e o limite disponível, informe o limite e os
                  dias de fechamento e vencimento (estão no app do banco).
                </p>
                <label className="text-sm">
                  <span className="mb-1 block text-sage">{t("contas.limiteCartao")}</span>
                  <input
                    placeholder={t("contas.ex5000")}
                    inputMode="decimal"
                    value={form.cardLimit}
                    onChange={(e) => setForm({ ...form, cardLimit: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-sage">{t("contas.diaFechamento")}</span>
                  <input
                    placeholder={t("contas.ex28")}
                    inputMode="numeric"
                    value={form.closingDay}
                    onChange={(e) => setForm({ ...form, closingDay: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-sage">{t("contas.diaVencimento")}</span>
                  <input
                    placeholder={t("contas.ex5")}
                    inputMode="numeric"
                    value={form.dueDay}
                    onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
                    className="input w-full"
                  />
                </label>
              </>
            )}
            <button type="submit" className="btn-primary sm:col-span-4">
              {t("contas.salvarConta")}
            </button>
          </form>
        )}

        {unassigned.length > 0 && (
          <section className="rounded-2xl border border-honey/25 bg-honey/8 p-5">
            <h2 className="font-semibold text-pine">{t("contas.sincronizadasSemDivisao")}</h2>
            <p className="mt-1 text-sm text-ink/70">
              Classifique cada conta puxada da Pluggy como Casa, Pessoal ou PJ.
            </p>
            <div className="mt-3 space-y-2">
              {unassigned.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-cream px-3 py-2">
                  <span className="text-sm font-medium">
                    {a.name} <span className="text-sage">({a.institution})</span>
                  </span>
                  <select
                    onChange={(e) => assignEntity(a.id, e.target.value)}
                    defaultValue=""
                    className="rounded-md border border-pine/15 px-2 py-1 text-sm"
                  >
                    <option value="" disabled>
                      {t("contas.escolherDivisao")}
                    </option>
                    {entities.map((en) => (
                      <option key={en.id} value={en.id}>
                        {en.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Cartoes visuais (1.2.0): toque para virar e ver fechamento,
            vencimento e faturas; pagar e estornar acontecem aqui. */}
        {cartoes.length > 0 && (
          <section id="cartoes" className="space-y-4">
            <div>
              <h2 className="font-serif text-2xl text-ink">{t("inicio.meusCartoes")}</h2>
              <p className="text-sm text-sage">
                Toque no cartão para virar e ver o fechamento, o vencimento e as faturas.
              </p>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              {cartoes.map((c) => (
                <div key={c.id} className="relative">
                <button type="button" aria-label={t("contas.lancarRapidoCartaoAria", { nome: c.name })} title={t("contas.lancamentoRapido")} onClick={()=>{const a=accounts.find(x=>x.id===c.id); if(a) setLancandoEm(a);}} className="absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream/25 text-lg font-medium text-cream backdrop-blur-sm">+</span></button>
                <CartaoVisual
                  key={c.id}
                  cartao={c}
                  contas={accounts}
                  aoAtualizar={load}
                  aoConfigurar={() => {
                    const conta = accounts.find((a) => a.id === c.id);
                    if (conta) editar(conta);
                  }}
                />
                </div>
              ))}
            </div>
          </section>
        )}

        {aviso && <p className="rounded-xl bg-pine/10 px-4 py-3 text-sm font-medium text-pine">{aviso}</p>}
        <section className="space-y-3"><h2 className="font-serif text-2xl text-ink">{t("contas.contas")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">{accounts.filter(a=>a.type!=="CARTAO").map(a=>(
            <div key={a.id} className="card relative p-4">
              <button type="button" aria-label={t("contas.lancarRapidoContaAria", { nome: a.name })} title={t("contas.lancamentoRapido")} onClick={()=>setLancandoEm(a)} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-pine/[0.07] text-lg font-medium text-pine">+</span></button>
              <p className="pr-10 text-sm text-sage">{a.name}{a.entity?` · ${a.entity.name}`:""}</p>
              <p className="mt-1 font-serif text-2xl text-ink"><Money valor={a.balance} fluxo="auto"/></p>
              <p className="text-xs text-sage">{t("contas.saldoAtual")}</p>
            </div>))}</div>
        </section>
        {/* Cofrinho CDI: so aparece se houver conta de investimento;
            abrir a tela credita os dias uteis decorridos. */}
        <CofrinhoCard />
        {/* No celular a tabela rola na horizontal em vez de espremer as colunas. */}
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-pine/[0.04] text-left text-sage">
              <tr>
                <th className="px-4 py-2">{t("comum.conta")}</th>
                <th className="px-4 py-2">{t("contas.tipo")}</th>
                <th className="px-4 py-2">{t("contas.divisao")}</th>
                <th className="px-4 py-2">{t("contas.origem")}</th>
                <th className="px-4 py-2 text-right">{t("contas.saldo")}</th>
                <th className="px-4 py-2 text-right">{t("comum.acoes")}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className="border-t border-pine/8">
                  <td className="px-4 py-2 font-medium">{a.name}</td>
                  <td className="px-4 py-2 text-sage">{accountTypeLabel[a.type] ? t(accountTypeLabel[a.type]) : a.type}</td>
                  <td className="px-4 py-2 text-sage">{a.entity?.name || "-"}</td>
                  <td className="px-4 py-2 text-sage">{a.isManual ? t("contas.manual") : "Pluggy"}</td>
                  <td className="px-4 py-2 text-right font-medium">
                    <Money valor={a.balance} fluxo="auto" />
                    {a.composicao && (
                      <span className="block text-xs font-normal text-sage">
                        inicial {a.composicao.inicial.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · entrou {a.composicao.entrou.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · saiu {a.composicao.saiu.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        {a.composicao.ajustes !== 0 && <> · ajustes {a.composicao.ajustes.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</>}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {a.isManual && (
                        <button onClick={() => ajustarSaldoConta(a)} className="btn-ghost text-xs">
                          {t("contas.ajustarSaldo")}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setTransferindoDe(a.id);
                          setEditandoTransf(null);
                        }}
                        className="btn-ghost text-xs"
                      >
                        {t("comum.transferir")}
                      </button>
                      <AcoesDaLinha tipo="a conta" nome={a.name} ocupado={ocupado === a.id} aoEditar={() => editar(a)} aoApagar={() => apagar(a)} />
                    </div>
                  </td>
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-sage">
                    {t("contas.nenhumaConta")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Transferencias: mover dinheiro entre contas (inclusive
            investimento/reserva e entre Casa/Pessoal/PJ) sem virar
            gasto nem receita. */}
        <section id="transferencias" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-ink">{t("contas.transferencias")}</h2>
              <p className="text-sm text-sage">
                Dinheiro que só mudou de lugar — não entra no resumo do mês.
              </p>
            </div>
            <button
              onClick={() => {
                setTransferindoDe(transferindoDe === "" ? null : "");
                setEditandoTransf(null);
              }}
              className="btn-primary"
            >
              {transferindoDe !== null ? t("comum.cancelar") : t("contas.novaTransferencia")}
            </button>
          </div>

          {(transferindoDe !== null || editandoTransf) && (
            <TransferirForm
              key={editandoTransf ? `editar-${editandoTransf.groupId}` : `nova-${transferindoDe}`}
              contas={accounts}
              deContaIdInicial={transferindoDe ?? ""}
              editando={editandoTransf}
              aoSalvar={async () => {
                setTransferindoDe(null);
                setEditandoTransf(null);
                await load();
              }}
              aoCancelar={() => {
                setTransferindoDe(null);
                setEditandoTransf(null);
              }}
            />
          )}

          {programadas.filter((p) => p.status === "pendente").length > 0 && (
            <div className="card overflow-x-auto">
              <h3 className="px-4 pt-4 font-medium text-ink">{t("contas.programadas")}</h3>
              <table className="w-full min-w-[600px] text-sm">
                <tbody>
                  {programadas
                    .filter((p) => p.status === "pendente")
                    .map((p) => (
                      <tr key={p.id} className="border-t border-pine/8">
                        <td className="px-4 py-2 text-sage">{formatDateBR(p.dataProgramada)}</td>
                        <td className="px-4 py-2">
                          {p.deConta} → {p.paraConta}
                          <span className="ml-2 chip bg-honey/15 text-honey-deep">{t("contas.programada")}</span>
                        </td>
                        <td className="px-4 py-2 text-right font-medium">
                          <Money valor={p.valor} fluxo="neutro" semCor />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            onClick={() => cancelarProgramada(p)}
                            disabled={ocupado === p.id}
                            className="btn-ghost text-xs text-clay disabled:opacity-60"
                          >
                            {t("comum.cancelar")}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-pine/[0.04] text-left text-sage">
                <tr>
                  <th className="px-4 py-2">{t("comum.data")}</th>
                  <th className="px-4 py-2">{t("contas.dePara")}</th>
                  <th className="px-4 py-2 text-right">{t("comum.valor")}</th>
                  <th className="px-4 py-2 text-right">{t("comum.acoes")}</th>
                </tr>
              </thead>
              <tbody>
                {transferencias.map((t) => (
                  <tr key={t.groupId} className="border-t border-pine/8">
                    <td className="px-4 py-2 text-sage">{formatDateBR(t.data)}</td>
                    <td className="px-4 py-2">
                      {t.deConta} → {t.paraConta}
                      {t.descricao !== "Transferência" && (
                        <span className="ml-2 text-xs text-sage">{t.descricao}</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-medium">
                      <Money valor={t.valor} fluxo="neutro" semCor />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <AcoesDaLinha
                        tipo="a transferência"
                        nome={`${t.deConta} → ${t.paraConta}`}
                        consequencia="Os dois lados serão apagados e os saldos voltam ao que eram."
                        ocupado={ocupado === t.groupId}
                        aoEditar={() => {
                          setTransferindoDe(null);
                          setEditandoTransf({
                            groupId: t.groupId,
                            deContaId: t.deContaId,
                            paraContaId: t.paraContaId,
                            valor: t.valor,
                            data: t.data,
                            descricao: t.descricao,
                          });
                        }}
                        aoApagar={() => apagarTransferencia(t)}
                      />
                    </td>
                  </tr>
                ))}
                {transferencias.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sage">
                      {t("contas.nenhumaTransferencia")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      {lancandoEm && (
        <div className="fixed inset-0 z-[70] bg-ink/45" role="dialog" aria-modal="true" aria-label={t("contas.lancamentoRapidoEmAria", { nome: lancandoEm.name })} onClick={()=>setLancandoEm(null)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-ivory px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:inset-x-auto sm:right-6 sm:top-16 sm:bottom-6 sm:w-[480px] sm:rounded-3xl" onClick={e=>e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">{t("contas.lancamentoRapido")}</p><h2 className="font-serif text-2xl text-ink">{lancandoEm.name}</h2></div>
            <button type="button" aria-label={t("comum.fechar")} onClick={()=>setLancandoEm(null)} className="flex h-11 w-11 items-center justify-center rounded-full bg-pine/[0.07] text-xl">×</button></div>
            <LancamentoForm contaInicialId={lancandoEm.id} aoSalvar={async(m)=>{setLancandoEm(null);setAviso(m);await load();setTimeout(()=>setAviso(""),3000);}}/>
          </div>
        </div>)}
    </div>
  );
}
