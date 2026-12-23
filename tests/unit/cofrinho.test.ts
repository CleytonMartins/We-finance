import { describe, expect, it } from "vitest";
import { aliquotaIOF, aliquotaIR, iofRetiradaCents, projetarCofrinhoCents, rendimentoDiaCents } from "@/lib/cofrinho";

describe("cofrinho CDI (paridade Meu Controle)", () => {
  it("IR regressivo por idade do aporte", () => {
    expect(aliquotaIR(30)).toBe(0.225); expect(aliquotaIR(200)).toBe(0.2);
    expect(aliquotaIR(400)).toBe(0.175); expect(aliquotaIR(800)).toBe(0.15);
  });
  it("dia útil líquido: R$ 5.007,55 a 130% CDI, taxa 0,050788% => ~R$ 2,56", () => {
    expect(rendimentoDiaCents(500755, 130, 0.00050788, 2)).toBe(256);
  });
  it("IOF zera aos 30 dias e não entra na projeção", () => {
    expect(aliquotaIOF(2)).toBe(0.93); expect(aliquotaIOF(30)).toBe(0);
    expect(projetarCofrinhoCents(500000, 130, 0.00050788, 21)).toBeGreaterThan(5000);
  });
  it("IOF de retirada parcial no dia 2", () => {
    const iof = iofRetiradaCents([{ valorCents: 500755, dataAporte: "2026-12-19" }], 331, 100000, "2026-12-21");
    expect(iof).toBe(61);
  });
});
