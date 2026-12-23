import { describe, expect, it } from "vitest";
import {
  cacheFresco,
  chaveCacheInicio,
  gravarCacheInicio,
  lerCacheInicio,
  ordenarUltimosDesc,
  separarVencendo,
  totalFaturasReservado,
} from "@/lib/inicio";

describe("inicio - pendentes e faturas separados", () => {
  it("fatura nao entra no card de pendentes (e vice-versa), ordenado por vencimento", () => {
    const { pendentes, faturas } = separarVencendo([
      { descricao: "Fatura Nubank", valor: 900, vencimento: "2026-12-28", tipo: "Fatura" },
      { descricao: "Aluguel", valor: 2200, vencimento: "2026-12-27", tipo: "Conta fixa" },
      { descricao: "Parcela sofa", valor: 300, vencimento: "2026-12-26", tipo: "Parcela" },
      { descricao: "Fatura Itau", valor: 500, vencimento: "2026-12-25", tipo: "Fatura" },
    ]);
    expect(pendentes.map((i) => i.descricao)).toEqual(["Parcela sofa", "Aluguel"]);
    expect(faturas.map((i) => i.descricao)).toEqual(["Fatura Itau", "Fatura Nubank"]);
  });

  it("lista vazia nao quebra", () => {
    expect(separarVencendo([])).toEqual({ pendentes: [], faturas: [] });
  });

  it("total de faturas e a soma dos baldes do servidor, sem poeira de float", () => {
    expect(totalFaturasReservado(0.1, 0.2)).toBe(0.3);
    expect(totalFaturasReservado(1050, 950)).toBe(2000);
    expect(totalFaturasReservado(0, 0)).toBe(0);
  });
});

describe("inicio - ultimos lancamentos decrescentes", () => {
  it("mais recente primeiro, desempate estavel, sem mutar a original", () => {
    const original = [
      { id: "b", date: "2026-12-20" },
      { id: "a", date: "2026-12-22" },
      { id: "c", date: "2026-12-22" },
      { id: "d", date: "2026-12-01" },
    ];
    expect(ordenarUltimosDesc(original).map((i) => i.id)).toEqual(["c", "a", "b", "d"]);
    expect(original.map((i) => i.id)).toEqual(["b", "a", "c", "d"]);
  });
});

describe("inicio - cache de sessao (hero sem skeleton ao voltar)", () => {
  function storageFalso() {
    const mapa = new Map<string, string>();
    return {
      getItem: (k: string) => mapa.get(k) ?? null,
      setItem: (k: string, v: string) => void mapa.set(k, v),
      mapa,
    };
  }

  it("grava e le o payload do mesmo mes", () => {
    const s = storageFalso();
    gravarCacheInicio(s, "2026-12", { month: "2026-12", saldo: { disponivel: 4080 } }, 1000);
    const lido = lerCacheInicio<{ month: string; saldo: { disponivel: number } }>(s, "2026-12");
    expect(lido?.em).toBe(1000);
    expect(lido?.dados.saldo.disponivel).toBe(4080);
    expect(s.mapa.has(chaveCacheInicio("2026-12"))).toBe(true);
  });

  it("payload de outro mes nunca e reaproveitado", () => {
    const s = storageFalso();
    gravarCacheInicio(s, "2026-12", { month: "2026-11" }, 1000);
    expect(lerCacheInicio(s, "2026-12")).toBeNull();
    expect(lerCacheInicio(s, "2026-11")).toBeNull();
  });

  it("cache corrompido ou ausente volta null (skeleton curto, sem erro)", () => {
    const s = storageFalso();
    expect(lerCacheInicio(s, "2026-12")).toBeNull();
    s.setItem(chaveCacheInicio("2026-12"), "{quebrado");
    expect(lerCacheInicio(s, "2026-12")).toBeNull();
    expect(lerCacheInicio(null, "2026-12")).toBeNull();
  });

  it("fresco dentro do TTL nao busca de novo; velho revalida", () => {
    expect(cacheFresco(1000, 1000 + 59_999)).toBe(true);
    expect(cacheFresco(1000, 1000 + 60_001)).toBe(false);
  });
});
