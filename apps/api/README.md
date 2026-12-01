# Lumini — API (NestJS)

Autenticação (JWT com refresh token e papel), sincronização (`POST /sync/push` e `/sync/pull`) com as regras do `@lumini/sync` (RN07, RN11, conflito com Log de Auditoria), base de contingência (`/contingencia/*`) e rotas do painel do gestor (`/admin/*`). **A API não calcula** (D15).

## Rodar local (banco SQLite)

```bash
npm install          # na raiz do monorepo
npm run api          # http://localhost:3000  (banco em apps/api/dados/lumini.db)
npm run painel       # outro terminal: http://localhost:5173
```

Na primeira execução a API cria a empresa de demonstração **Solar Vale Energia** com 8 propostas e o catálogo inicial. Senha de desenvolvimento `lumini123`:

| E-mail | Papel |
|---|---|
| gestora@solarvale.com.br | Gestora (painel web) |
| carlos@lumini.com | Técnico (mesmo id do app: `tec-001`) |
| ana@solarvale.com.br | Técnica |

Para o app sincronizar de verdade: `EXPO_PUBLIC_API_URL=http://<ip-do-computador>:3000` em `apps/mobile/.env.local`.

Variáveis (opcional, `apps/api/.env`): `PORT`, `LUMINI_DB`, `JWT_SECRET` (obrigatória em produção), `LUMINI_SEED=nao`, `CORS_ORIGENS`, e os limites de uso (SCRUM-32): `LIMITE_REQ_MINUTO` (300), `LIMITE_TENTATIVAS_LOGIN` (5), `LIMITE_CORPO` (2mb) e `CONFIAR_PROXY=sim` quando estiver atrás de Nginx/ALB na EC2.

### HTTPS/TLS (SCRUM-100 / RNF06)

| Variável | Efeito |
|---|---|
| `EXIGIR_HTTPS=sim` | Requisição em HTTP puro recebe **403** (sem redirecionar: o token já teria viajado aberto). Padrão: `sim` com `NODE_ENV=production` e `nao` em desenvolvimento. `GET /saude` fica livre para o health check |
| `CONFIAR_PROXY=sim` | Atrás do ALB/Nginx que termina o TLS: a API passa a confiar no `X-Forwarded-Proto`. **Sem ela, o cabeçalho é ignorado**, para um cliente não conseguir "fingir" HTTPS |
| `TLS_CERT` / `TLS_KEY` | Caminhos do certificado e da chave (PEM): a API sobe direto em HTTPS (TLS 1.2+) |
| `HSTS_MAX_AGE_S` | `Strict-Transport-Security` nas respostas HTTPS (padrão 1 ano; `0` desliga) |

Em produção a API **não sobe** com `NODE_TLS_REJECT_UNAUTHORIZED=0`, que desligaria a validação de certificados. Os clientes também recusam `http://` fora da rede local: o painel e o app nos builds de produção, e a fila do `@lumini/sync` (`exigirUrlSegura`).

### Rotas novas (Sprint 5)

- `GET /admin/propostas?de&ate&tecnico&status=A,B&busca&ordenar&direcao`: listagem e filtro (SCRUM-92 / RF22).
- `GET /admin/metricas?de&ate&tecnico`: taxa de conversão, tempo médio de fechamento e conversão por etapa (SCRUM-93).
- `POST /admin/plano/upgrade` `{ plano }` e `POST /admin/plano/solicitacoes/:id` `{ status }`: upgrade com cobrança simulada e resolução dos pedidos dos técnicos (SCRUM-94). Migração 7: `historico_assinatura`.
- `GET /sync/plano`: uso do limite mensal da empresa para o app (SCRUM-95).

Contrato completo em `docs/api/openapi.yaml`.

## Banco

`src/db/migracoes.ts` (SCRUM-29): empresa, usuário, assinatura, catálogo, `registro_sync` (registros versionados do contrato) com views `vw_cliente`, `vw_instalacao`, `vw_proposta`, `vw_item_proposta`, logs de auditoria e de sincronização, base de contingência. Toda tabela de negócio tem `id_empresa`.

## Migrar para o Amazon RDS (PostgreSQL)

Só a pasta `src/db/` muda:
1. `banco.ts`: trocar `node:sqlite` por `pg` (Pool com `DATABASE_URL`, SSL).
2. `migracoes.ts`: `TEXT` JSON → `JSONB`, `json_extract(dados,'$.x')` → `dados->>'x'`, `json_each` → `jsonb_array_elements`, datas → `TIMESTAMPTZ`, `INTEGER 0/1` → `BOOLEAN`.
3. `armazenamentoSqlite.ts` → `armazenamentoPostgres.ts` implementando a mesma porta `ArmazenamentoServidor` do `@lumini/sync`. Como o `pg` é assíncrono, a porta e o `ServidorSincronizacao` passam a ter versão `async` (mudança mecânica: `await` nas chamadas).
4. Os testes de `test/api.test.ts` rodam iguais contra o RDS de homologação.

## Testes

`npm test -w @lumini/api` — testes de ponta a ponta: login, 401/403, a fila real do app enviando por HTTP, RN11 no painel, carteira do técnico no pull, multi-tenant, catálogo, usuários, persistência após reiniciar, editor e limitador. Também `test/painel.test.ts` (filtros, métricas, plano e upgrade) e `test/https.test.ts` (HTTPS obrigatório, HSTS, proxy).
