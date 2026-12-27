-- 0049: SEG-01 (PR #56) - membership da role wefinance_app para o
-- usuario da conexao (correcao do login quebrado em 2026-12-27).
--
-- O SEG-01 fez comAuth/comCasa/comUsuario (src/lib/db.ts) abrirem toda
-- transacao com `SET LOCAL ROLE wefinance_app`, para o RLS valer de
-- verdade. Mas no Postgres o SET ROLE exige que o usuario da conexao
-- seja MEMBRO da role alvo (superuser dispensa - por isso o CI, que
-- roda como superuser/PGlite, nao pegou). Nenhuma migration concedia
-- essa membership: no Supabase real o usuario da DATABASE_URL e'
-- `postgres`, que NAO e' superuser -> "permission denied to set role"
-- na primeira consulta do login -> login recusado com qualquer senha.
--
-- Esta migration concede a membership ao `postgres`. Sem ela, o merge
-- da PR #56 quebra o login em producao do mesmo jeito.
--
-- Idempotente: GRANT repetido e' no-op.
-- Rollback: revoke wefinance_app from postgres; (so junto da reversao
-- do SET LOCAL ROLE no codigo - sem o codigo, o grant e' inofensivo).

grant wefinance_app to postgres;
