import { NextRequest } from "next/server";
import { handle, requireHousehold, ApiError } from "@/lib/api";
import { dashboardMonth } from "@/lib/repo";
import { sincronizarCofrinhos } from "@/lib/cofrinhoRepo";
import { mesDeHojeSP } from "@/lib/rules";

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

// Tudo do mes num request so, ja agregado pelas views. O cliente nao soma nada.
export async function GET(req: NextRequest) {
  return handle(async () => {
    const { session, householdId } = await requireHousehold();
    const pedido = new URL(req.url).searchParams.get("mes");
    const mes = pedido ?? mesDeHojeSP();
    if (!MES.test(mes)) throw new ApiError("Mês inválido: use o formato AAAA-MM.");
    // Abrir o Inicio sincroniza o cofrinho CDI (credita dias uteis
    // decorridos, idempotente). Best-effort: taxa fora do ar ou
    // migration ainda nao aplicada nao derrubam o Inicio.
    try {
      await Promise.race([
        sincronizarCofrinhos(householdId, session.user.id),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
    } catch {
      // segue sem creditar nesta abertura; Contas tenta de novo
    }
    return dashboardMonth(householdId, mes, session.user.id);
  });
}
