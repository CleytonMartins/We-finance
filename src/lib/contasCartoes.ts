// Regras puras da tela Contas e cartões (modernização): agrupamento,
// fatura principal do card compacto, abas da folha de fatura e a
// composição que tem que bater ao centavo. Sem I/O: a tela só desenha.

export type ContaAgrupavel = { id: string; type: string };

export type GruposContas<T extends ContaAgrupavel> = {
  /** Conta corrente, poupança, dinheiro, VA/VR e outros. */
  contas: T[];
  /** Contas do tipo cartão de crédito. */
  cartoes: T[];
  /** Investimento/cofrinho rendendo CDI. */
  investimentos: T[];
};

export function agruparContas<T extends ContaAgrupavel>(accounts: T[]): GruposContas<T> {
  const grupos: GruposContas<T> = { contas: [], cartoes: [], investimentos: [] };
  for (const a of accounts) {
    if (a.type === "CARTAO") grupos.cartoes.push(a);
    else if (a.type === "INVESTIMENTO") grupos.investimentos.push(a);
    else grupos.contas.push(a);
  }
  return grupos;
}

export type ItemFaturaSimples = {
  valor: number; // reais; estorno vem negativo ou positivo conforme a origem
  tipo: "compra" | "estorno";
  legado?: boolean;
};

export type FaturaSimples = {
  mesFatura: string; // 'YYYY-MM' (mês do vencimento)
  vencimento: string;
  total: number;
  pago: number;
  restante: number;
  legado?: number;
  restanteReal?: number;
  status: string;
  itens: ItemFaturaSimples[];
};

const cents = (reais: number) => Math.round(reais * 100);

/**
 * A fatura que o card compacto mostra: a que está para pagar; senão a
 * aberta (recebendo compras); senão a mais recente com valor a pagar;
 * senão a mais recente de todas. Legado sozinho não vira "a pagar".
 */
export function faturaPrincipal<T extends FaturaSimples>(cartao: {
  resumo?: { faturaAPagar: T | null; faturaAberta: T | null } | null;
  faturas: T[];
}): T | null {
  if (cartao.resumo?.faturaAPagar) return cartao.resumo.faturaAPagar;
  if (cartao.resumo?.faturaAberta) return cartao.resumo.faturaAberta;
  const ordenadas = [...cartao.faturas].sort((a, b) => b.mesFatura.localeCompare(a.mesFatura));
  return (
    ordenadas.find((f) => (f.restanteReal ?? f.restante) > 0) ?? ordenadas[0] ?? null
  );
}

export type AbaFatura = "a_pagar" | "pagos" | "todas";

/**
 * Faturas da folha: aba A pagar = ainda falta pagar; Pagos = quitadas;
 * Todas = tudo. Mês opcional filtra uma fatura só. Sempre da mais
 * recente para a mais antiga (lista decrescente, padrão do app).
 */
export function filtrarFaturas<T extends FaturaSimples>(
  faturas: T[],
  aba: AbaFatura,
  mes: string | null
): T[] {
  return faturas
    .filter((f) => !mes || f.mesFatura === mes)
    .filter((f) =>
      aba === "todas" ? true : aba === "pagos" ? f.status === "paga" : f.restante > 0
    )
    .sort((a, b) => b.mesFatura.localeCompare(a.mesFatura));
}

export type ComposicaoFatura = {
  comprasCents: number;
  estornosCents: number; // positivo: quanto voltou
  totalCents: number;
  pagoCents: number;
  restanteCents: number;
  /** Crédito a favor quando pagou/estornou mais que o total. */
  creditoCents: number;
  /** Parte do total que é legado importado aguardando limpeza do restore. */
  legadoCents: number;
  /** compras − estornos = total E pago + restante − crédito = total. */
  bate: boolean;
};

/**
 * Composição da fatura em centavos (float de reais não soma exato):
 * compras menos estornos tem que dar o total, e já pago mais falta
 * pagar (menos crédito a favor) também. Se não bater, a tela mostra
 * os números do servidor mesmo assim — nunca inventa ajuste.
 */
export function composicaoFatura(f: FaturaSimples): ComposicaoFatura {
  let comprasCents = 0;
  let estornosCents = 0;
  for (const item of f.itens) {
    const v = cents(item.valor);
    if (item.tipo === "estorno") estornosCents += Math.abs(v);
    else comprasCents += v;
  }
  const totalCents = cents(f.total);
  const pagoCents = cents(f.pago);
  const restanteCents = cents(f.restante);
  const creditoCents = Math.max(0, pagoCents + restanteCents - totalCents);
  const legadoCents = cents(f.legado ?? 0);
  const bate =
    comprasCents - estornosCents === totalCents &&
    pagoCents + restanteCents - creditoCents === totalCents;
  return {
    comprasCents,
    estornosCents,
    totalCents,
    pagoCents,
    restanteCents,
    creditoCents,
    legadoCents,
    bate,
  };
}

/** Rótulo simples do status, sem chamar legado de vencida. */
export function rotuloStatusFatura(f: Pick<FaturaSimples, "status" | "legado" | "restanteReal" | "restante">): string {
  const soLegado = (f.legado ?? 0) > 0 && (f.restanteReal ?? f.restante) <= 0 && f.restante > 0;
  if (soLegado) return "Importado antigo — a conferir";
  switch (f.status) {
    case "aberta":
      return "Aberta — ainda dá pra comprar nela";
    case "fechada":
      return "Fechada — pronta pra pagar";
    case "vencida":
      return "Vencida — pague o quanto antes";
    case "parcial":
      return "Parcialmente paga";
    case "paga":
      return "Paga";
    case "futura":
      return "Futura";
    default:
      return f.status;
  }
}
