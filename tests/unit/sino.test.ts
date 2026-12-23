import { describe, expect, it } from "vitest";
import {
  agruparSino,
  contaEhAlerta,
  faturasAlerta,
  resumoSino,
  type ContaAlerta,
} from "@/lib/sino";

function conta(parcial: Partial<ContaAlerta>): ContaAlerta {
  return {
    id: "c1",
    name: "Aluguel",
    amount: 100,
    pagoEsteMes: false,
    vencido: false,
    diasAteVencer: 3,
    ...parcial,
  };
}

describe("sino - so vencidos e proximos 7 dias reais", () => {
  it("conta paga nao alerta, mesmo vencida", () => {
    expect(contaEhAlerta(conta({ pagoEsteMes: true, vencido: true }))).toBe(false);
  });

  it("vencida e 0..7 dias alertam; 8 dias nao", () => {
    expect(contaEhAlerta(conta({ vencido: true, diasAteVencer: -2 }))).toBe(true);
    expect(contaEhAlerta(conta({ diasAteVencer: 0 }))).toBe(true);
    expect(contaEhAlerta(conta({ diasAteVencer: 7 }))).toBe(true);
    expect(contaEhAlerta(conta({ diasAteVencer: 8 }))).toBe(false);
    expect(contaEhAlerta(conta({ diasAteVencer: null }))).toBe(false);
  });

  it("fatura: so configurada, com restante e vencendo em ate 7 dias", () => {
    const cartoes = [
      {
        id: "a",
        name: "Cartao A",
        configurado: true,
        faturas: [
          { restante: 50, vencimento: "2026-12-20", mesFatura: "2026-12" }, // vencida
          { restante: 60, vencimento: "2026-12-30", mesFatura: "2027-01" }, // 7 dias
          { restante: 70, vencimento: "2026-12-31", mesFatura: "2027-01" }, // 8 dias: fora
          { restante: 0, vencimento: "2026-12-24", mesFatura: "2026-12" }, // paga: fora
        ],
      },
      {
        id: "b",
        name: "Sem config",
        configurado: false,
        faturas: [{ restante: 10, vencimento: "2026-12-24", mesFatura: "2026-12" }],
      },
    ];
    const alertas = faturasAlerta(cartoes, "2026-12-23");
    expect(alertas.map((f) => f.valor)).toEqual([50, 60]);
    expect(alertas[0].vencida).toBe(true);
    expect(alertas[1].diasAteVencer).toBe(7);
  });

  it("agrupa vencidos/hoje/proximos com total por grupo e resumo", () => {
    const grupos = agruparSino(
      [
        conta({ id: "vencida", amount: 100, vencido: true, diasAteVencer: -3 }),
        conta({ id: "hoje", amount: 40, diasAteVencer: 0 }),
        conta({ id: "depois", amount: 30, diasAteVencer: 5 }),
        conta({ id: "longe", amount: 999, diasAteVencer: 20 }),
        conta({ id: "paga", amount: 888, pagoEsteMes: true, vencido: true }),
      ],
      [
        {
          accountId: "a",
          cartao: "Cartao A",
          mesFatura: "2026-12",
          valor: 200,
          vencimento: "2026-12-21",
          vencida: true,
          diasAteVencer: -2,
        },
      ],
    );
    expect(grupos.map((g) => g.chave)).toEqual(["vencidos", "hoje", "proximos7"]);
    expect(grupos[0].itens).toHaveLength(2);
    expect(grupos[0].total).toBe(300);
    // Mais urgente primeiro dentro do grupo.
    expect(grupos[0].itens[0].dias).toBe(-3);
    expect(resumoSino(grupos)).toEqual({
      totalItens: 4,
      vencidos: 2,
      proximos: 2,
      totalValor: 370,
    });
  });

  it("salario/receita nunca alerta como a pagar", () => {
    expect(contaEhAlerta(conta({ name: "Salário", tipo: "receita", amount: -4145.56, vencido: true }))).toBe(false);
    expect(agruparSino([conta({ tipo: "receita", vencido: true })], [])).toEqual([]);
  });

  it("sem nada vencendo, nenhum grupo", () => {
    expect(agruparSino([conta({ diasAteVencer: 30 })], [])).toEqual([]);
    expect(resumoSino([])).toEqual({
      totalItens: 0,
      vencidos: 0,
      proximos: 0,
      totalValor: 0,
    });
  });
});
