// Loading leve de troca de tela: so aparece se a rota ainda nao estiver no
// cache do roteador (abas sao pre-carregadas em idle). Sem spinner pesado
// nem layout que pula - tres blocos pulsando no lugar do conteudo.
export default function Loading() {
  return (
    <main aria-busy="true" className="mx-auto max-w-6xl px-4 py-8">
      <span className="sr-only">Carregando...</span>
      <div className="h-3 w-28 animate-pulse rounded-md bg-pine/15" />
      <div className="mt-3 h-9 w-56 animate-pulse rounded-md bg-pine/15" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card p-5">
            <div className="h-3 w-24 animate-pulse rounded-md bg-pine/15" />
            <div className="mt-3 h-8 w-32 animate-pulse rounded-md bg-pine/15" />
          </div>
        ))}
      </div>
    </main>
  );
}
