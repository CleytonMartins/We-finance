import { describe, expect, it } from "vitest";
import { validarBackup, planejarRestauracao, type EstadoExistente } from "@/lib/backupRestore";
import { converterBackupMeuControle } from "@/lib/meuControleBackup";

const backup = {
  app: "meu-controle-financeiro",
  exportedAt: "2026-12-22T22:39:00.000Z",
  db: {
    pix: "NAO-COPIAR",
    cats: ["Salário", "Alimentação"],
    contas: [
      { id: "c1", nome: "Conta", tipo: "Conta", saldoInicial: 1000 },
      { id: "c2", nome: "Cartão", tipo: "Cartão", saldoInicial: 0, limite: 5000, fech: 4, venc: 10 },
      { id: "c3", nome: "Cofrinho", tipo: "Investimento", saldoInicial: 5000, cdiPct: 130, cdiAcum: 2.56, cdiTaxa: 0.050788, cdiLoteInicial: "2026-12-19" },
    ],
    lanc: [
      { id: "l1", data: "2026-12-01", tipo: "R", cat: "Salário", desc: "Salário", valor: 3000, conta: "c1", pago: true },
      { id: "l2", data: "2026-12-02", tipo: "D", cat: "Alimentação", desc: "Café", valor: 4, conta: "c2", pago: false },
      { id: "l3", data: "2026-12-03", tipo: "R", cat: "Estorno", desc: "Estorno café", valor: 4, conta: "c2", pago: false, estorno: true },
      { id: "l4", data: "2026-12-05", tipo: "T", cat: "Transferência", desc: "Guardar", valor: 500, conta: "c1", dest: "c3", pago: true },
      { id: "l5", data: "2026-12-06", tipo: "D", cat: "Alimentação", desc: "Jantar", valor: 120, conta: "c1", pago: true, div: { nome: "Pessoa", pct: 50, acertado: false } },
      { id: "l6", data: "2026-12-10", tipo: "D", cat: "Moradia", desc: "Aluguel", valor: 800, conta: "c1", pago: false, rec: "r1" },
      { id: "l7", data: "2026-12-10", tipo: "D", cat: "Pagamento de Fatura", desc: "Pagamento fatura", valor: 300, conta: "c1", pago: true, ignorarNoDashboard: true, fatCid: "c2", fatK: "2026-11" },
    ],
    rec: [{ id: "r1", tipo: "D", desc: "Aluguel", cat: "Moradia", valor: 800, dia: 10, conta: "c1", inicio: "2026-01", fim: "", parcelas: 0 }],
    metas: [{ id: "m1", nome: "Viagem", alvo: 2000, atual: 250, aporte: 100, prazo: "2027-06" }],
    pag: [{ id: "p1", cid: "c2", conta: "c1", k: "2026-11", valor: 300, data: "2026-12-10" }],
    orc: { "Alimentação": 600 },
  },
};

const estado: EstadoExistente = {
  householdId: "casa-clone", userIdAtual: "u1", membrosAtuais: [{ id: "u1", email: null }],
  idsNaCasa: {}, idsOcupados: {}, categoriasUtilizaveis: [],
  fingerprintsExistentes: new Map(), fixasMesesExistentes: new Map(),
  orcamentosExistentes: [], chavesRecusadasExistentes: [],
};

describe("backup Meu Controle -> WeFinance", () => {
  it("converte sem Pix e preserva estruturas", () => {
    const convertido = converterBackupMeuControle(backup);
    expect(JSON.stringify(convertido)).not.toContain("NAO-COPIAR");
    expect(convertido.contas).toHaveLength(3);
    expect(convertido.contas[1]).toMatchObject({ type: "CARTAO", closing_day: 4, due_day: 10 });
    expect(convertido.contasAPagar).toHaveLength(1);
    expect(convertido.metas[0]).toMatchObject({ target_amount: "200000", current_amount: "25000" });
    expect(convertido.divisoesDeGastos[0]).toMatchObject({ share_cents: "6000", status: "pendente" });
    expect(convertido.pagamentosDeFatura[0]).toMatchObject({ fatura_month: "2026-11", amount_cents: "30000" });
    expect(convertido.cofrinhoConfig[0]).toMatchObject({ pct_cdi: "130", saldo_inicial_cents: "550000" });
  });

  it("valida, planeja e estorno vincula compra", () => {
    const validado = validarBackup(backup);
    const estorno = validado.secoes.transacoes.find((t) => t.type === "estorno")!;
    expect(estorno.estorno_of_id).toBe("mc-lanc-l2");
    const plano = planejarRestauracao(validado, estado, "2026-12-22T23:00:00.000Z");
    expect(plano.secoes.contas.criar).toBe(3);
    expect(plano.secoes.transacoes.criar).toBeGreaterThanOrEqual(9);
    expect(plano.secoes.pagamentosDeFatura.criar).toBe(1);
  });
});
