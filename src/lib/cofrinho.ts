// Cofrinho rendendo % do CDI (paridade Meu Controle, validado 21/12/2026).
// Rendimento diário entra líquido só de IR regressivo por lote de aporte.
// IOF NÃO abate o rendimento diário: é simulação de retirada antes de 30 dias.
export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}
// Tabela regressiva do IOF sobre o rendimento, por dias corridos do aporte.
const IOF = [96,93,90,86,83,80,76,73,70,66,63,60,56,53,50,46,43,40,36,33,30,26,23,20,16,13,10,6,3,0];
export function aliquotaIOF(dias: number): number {
  if (dias >= 30) return 0;
  if (dias <= 0) return 0.96;
  return (IOF[dias - 1] ?? 0) / 100;
}
export type Lote = { valorCents: number; dataAporte: string };
function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}
/** Rendimento de 1 dia útil, líquido de IR, em centavos. */
export function rendimentoDiaCents(saldoCents: number, pctCDI: number, taxaDiaCDI: number, idadeDias: number): number {
  const bruto = saldoCents * (pctCDI / 100) * taxaDiaCDI;
  return Math.round(bruto * (1 - aliquotaIR(idadeDias)));
}
/** Projeção líquida de IR (sem IOF, supondo retirada após 30 dias de cada lote). */
export function projetarCofrinhoCents(saldoCents: number, pctCDI: number, taxaDiaCDI: number, diasUteis: number, idadeDias = 0): number {
  let saldo = saldoCents;
  for (let i = 0; i < diasUteis; i++) saldo += rendimentoDiaCents(saldo, pctCDI, taxaDiaCDI, idadeDias + Math.round(i * 1.4));
  return saldo - saldoCents;
}
/** IOF estimado se retirar `retiradaCents` hoje, por lote (FIFO). */
export function iofRetiradaCents(lotes: Lote[], rendimentoAcumuladoCents: number, retiradaCents: number, hoje: string): number {
  const total = lotes.reduce((s, l) => s + l.valorCents, 0);
  if (total <= 0 || retiradaCents <= 0 || rendimentoAcumuladoCents <= 0) return 0;
  let restante = Math.min(retiradaCents, total + rendimentoAcumuladoCents);
  let iof = 0;
  for (const lote of [...lotes].sort((a, b) => a.dataAporte.localeCompare(b.dataAporte))) {
    if (restante <= 0) break;
    const parte = Math.min(restante, lote.valorCents);
    const rendParte = rendimentoAcumuladoCents * (parte / total);
    iof += rendParte * aliquotaIOF(diasEntre(lote.dataAporte, hoje));
    restante -= parte;
  }
  return Math.round(iof);
}
