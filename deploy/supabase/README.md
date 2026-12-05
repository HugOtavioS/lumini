# Lumini — banco central no Supabase

O Supabase é um PostgreSQL gerenciado. A Lumini usa **só o banco**: o app e o painel falam com a nossa API
(NestJS, na EC2), e a API conecta no banco. A API REST automática do Supabase fica bloqueada.

```
app (SQLite no celular) ─┐
                         ├─► API na EC2 (nginx + NestJS) ─► PostgreSQL no Supabase
painel web ──────────────┘
```

## 1. Criar o projeto

1. Em [supabase.com](https://supabase.com) → **New project**.
2. **Database password**: gere uma senha forte e guarde (é a senha do `DATABASE_URL`).
3. **Region**: `East US (North Virginia)`, a mesma região da EC2 (`us-east-1`), para a latência ser baixa.

## 2. Criar as tabelas

Duas opções (o resultado é o mesmo):

- **Automática (recomendada)**: não faça nada. Na primeira subida, a API aplica
  `apps/api/src/db/postgres/001_schema.sql` sozinha.
- **Manual**: Supabase → **SQL Editor** → **New query** → cole o conteúdo de
  `apps/api/src/db/postgres/001_schema.sql` → **Run**. Pode rodar de novo sem erro.

O schema termina com o bloco **8. Supabase**: liga o RLS em todas as tabelas, sem nenhuma política, e tira os
privilégios dos papéis `anon` e `authenticated`. Assim, quem tiver a chave pública do projeto não lê nem grava
nada pela API do Supabase. A nossa API não é afetada, porque conecta como o dono das tabelas (`postgres`).

Conferir no **SQL Editor**:
```sql
SELECT versao, nome FROM schema_migracoes ORDER BY versao;          -- de 1 a 8
SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace
   AND relkind = 'r' AND NOT relrowsecurity;                         -- nenhuma linha
```
Em **Advisors → Security Advisor** não deve aparecer "RLS disabled in public".

## 3. Endereço de conexão (DATABASE_URL)

Supabase → botão **Connect** (no topo) → **Connection String** → em *Method*, escolha **Session pooler**.

```
postgres://postgres.SEU_PROJECT_REF:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:5432/postgres
```

- Use o **Session pooler**, não a *Direct connection*. A conexão direta só tem IPv6, e a EC2 normalmente só tem IPv4.
- Use a porta **5432** (modo sessão). A 6543 (*Transaction pooler*) quebra as transações da API.
- O usuário é `postgres.SEU_PROJECT_REF`, com o ponto. Não é só `postgres`.
- Senha com `@`, `:`, `/` ou `#` precisa ser codificada (`@` → `%40`, `#` → `%23`).

## 4. Certificado (DB_SSL_CA)

Supabase → **Project Settings → Database → SSL Configuration → Download certificate** (`prod-ca-2021.crt`).
Copie o arquivo para a EC2 em `~/lumini/deploy/supabase/` e aponte `DB_SSL_CA` para ele no `apps/api/.env`.

Com o certificado, a API confere que o servidor é mesmo o Supabase. Sem `DB_SSL_CA`, a conexão continua
cifrada, mas sem essa conferência. Se a API não subir e o log falar de `certificate`, confira o caminho do
arquivo. Como último recurso, comente `DB_SSL_CA` para seguir sem a conferência.

## 5. Dados iniciais

- **Demonstração**: `LUMINI_SEED=sim` no `.env`. Cria a empresa Solar Vale com usuários de senha `lumini123`
  (gestora `gestora@solarvale.com.br`, técnico `carlos@lumini.com`).
- **Empresa real**: `LUMINI_SEED=nao` e rode `dados_iniciais.exemplo.sql` (preenchido) no SQL Editor.
  Gere o hash de cada senha com `node apps/api/scripts/hash-senha.mjs 'senha'`. Não suba o arquivo preenchido.

## 6. Plano grátis: pausa por inatividade

Projeto gratuito **pausa depois de 7 dias sem uso**. Pausado, a API não conecta e o app fica só offline.
Antes de uma apresentação, abra o painel do Supabase e, se estiver pausado, clique em **Restore project**
(leva alguns minutos). A API em uso já conta como atividade.

## Recomeçar do zero

SQL Editor: `DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO postgres;`
e reinicie a API (`sudo systemctl restart lumini-api`). Ela recria tudo.
