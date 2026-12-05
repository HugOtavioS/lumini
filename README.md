# ☀️ Lumini

**Demanda:** Otimização no Processo de Instalação de Placas Solares.
**Empresa / Área:** UNISA TECNOLOGIA — demanda cadastrada na Plataforma SAGA SENAI de Inovação.
**Contexto acadêmico:** Projeto Integrador Interdisciplinar IV — ADS, 4º semestre, Faculdade de Tecnologia SENAI Félix Guisard.
**Equipe:** Hugo Otávio dos Santos de Paula, Misael Bonifácio Morgado, Pedro Gabriel Moreira dos Santos.

---

## Índice

- [O Problema](#o-problema)
- [A Solução](#a-solução)
- [Escopo do MVP](#escopo-do-mvp)
- [Situação da Versão Final](#situação-da-versão-final)
- [Arquitetura e Tecnologias](#arquitetura-e-tecnologias)
- [Estrutura do Repositório](#estrutura-do-repositório)
- [Como Executar](#como-executar)
- [Testes](#testes)
- [Implantação na Nuvem](#implantação-na-nuvem)
- [Limitações Conhecidas](#limitações-conhecidas)
- [Documentação](#documentação)
- [Equipe](#equipe)
- [Como Contribuir](#como-contribuir)

## O Problema

Instaladoras e integradoras de energia solar ainda planejam e precificam seus projetos de forma manual, sem metodologia padronizada. Isso resulta em:

- até 3 horas de trabalho manual para gerar uma única proposta comercial;
- cálculos técnicos inconsistentes entre técnicos da mesma empresa;
- erros nas fórmulas de irradiação solar, perdas do sistema e dimensionamento;
- desconexão entre dados técnicos e comerciais, sem visão do funil de vendas;
- propostas com preços desatualizados por falta de integração com fornecedores.

## A Solução

O Lumini automatiza, em um aplicativo mobile **offline-first**, o dimensionamento técnico, a precificação e a geração de propostas comerciais de sistemas fotovoltaicos, padronizando o processo entre todos os técnicos. Uma **interface web** conecta esses dados à gestão comercial da empresa (funil de vendas, catálogo de equipamentos, editor de propostas e plano de assinatura).

**Metas mensuráveis:** reduzir o tempo de elaboração de propostas de até 3 horas para menos de 10 minutos; eliminar erros técnicos por meio de fórmulas automatizadas; manter funcionamento confiável mesmo sem conexão constante à internet.

## Escopo do MVP

O MVP cobre o fluxo completo do técnico em campo (cadastro do cliente/instalação, medição do telhado, dimensionamento, seleção de equipamentos, precificação, viabilidade e proposta em PDF — tudo funcionando offline) e a gestão comercial na interface web (propostas, catálogo, editor de propostas, funil de vendas e plano de assinatura).

Todas as funcionalidades da demanda original fazem parte do MVP, classificadas como **Obrigatórias** (precisam funcionar na entrega) ou **Desejáveis** (implementação prevista, cedem prioridade em caso de atraso). Destaque: a **medição por Realidade Aumentada é obrigatória**, por exigência da unidade curricular de Realidade Aumentada.

Detalhamento completo em [`docs/Lumini_MVP_v1.4.md`](docs/Lumini_MVP_v1.4.md).

## Situação da Versão Final

**Versão final do MVP — 05/12/2026 (Sprint 3).** Os 29 requisitos funcionais da ERS estão implementados e os **464 testes automatizados** passam.

| Frente | O que está pronto |
|---|---|
| App do técnico | Login, cadastro do cliente e da instalação, medição do telhado por RA (ViroReact) ou manual, sombreamento, dimensionamento, equipamentos, precificação (RN03), viabilidade, proposta em PDF de 3 páginas, histórico offline e sincronização automática |
| Painel do gestor | Dashboard com funil e métricas, lista com filtros e CSV, detalhe com versões, editor de proposta, mudança de status (RN11), catálogo, plano e upgrade, equipe, parâmetros comerciais e log de sincronização |
| API | Autenticação JWT, sincronização push/pull com conflito last-write-wins, auditoria, limitação de uso, HTTPS obrigatório e documentação OpenAPI |
| Dados | PostgreSQL no Supabase (banco central) e SQLite no aparelho (banco local) |


## Arquitetura e Tecnologias

Arquitetura client-server com estratégia **offline-first** no app: todo o cálculo (dimensionamento, precificação, viabilidade) acontece nos clientes (app e painel), com o mesmo pacote `@lumini/domain`; a API cuida de autenticação, autorização, sincronização e persistência.

```
app (SQLite no celular) ─┐
                         ├─► API NestJS na EC2 (nginx) ─► PostgreSQL no Supabase
painel web ──────────────┘
```

| Camada | Tecnologia |
|---|---|
| Linguagem | TypeScript em todas as frentes |
| App mobile | React Native 0.86 com Expo SDK 57 e Expo Router |
| Realidade Aumentada | ViroReact 3.1.1 (ARCore / ARKit), com Modo Leve (medição manual) como alternativa |
| Banco local | SQLite (expo-sqlite), com migrações versionadas |
| Painel web | React 19 + Vite 8 + React Router 7 |
| API | Node.js 22 com NestJS 11 |
| Banco central | PostgreSQL no Supabase, multi-tenant por `id_empresa`, RLS ligado |
| Hospedagem | AWS EC2 (API e painel atrás do nginx) |
| Autenticação | JWT com refresh token; papéis Técnico e Gestor Comercial |
| Cálculo compartilhado | `packages/domain` (usado pelo app e pelo painel; a API só confere) |
| Sincronização | `packages/sync`: fila persistente, retentativa com backoff, conflito last-write-wins e RN07/RN11 |
| Testes e CI | Vitest e GitHub Actions a cada pull request |

Detalhes no [Documento de Arquitetura](docs/arquitetura/Lumini_Arquitetura_v1.2.md), nas [stacks mobile](docs/arquitetura/Stacks_Mobile_v1.1.md) e na [sincronização offline](docs/arquitetura/Sincronizacao_Offline_v1.0.md). Diagramas (casos de uso, classes, DER e sequência) em [`docs/diagramas`](docs/diagramas).

## Estrutura do Repositório

```
lumini/
├── apps/
│   ├── mobile/     # App React Native do técnico (offline-first, RA)
│   ├── web/        # Painel do Gestor Comercial (React + Vite)
│   └── api/        # API NestJS (autenticação, sincronização, painel)
├── packages/
│   ├── domain/     # Regras de cálculo compartilhadas (app + painel)
│   └── sync/       # Fila de sincronização, conflitos e regras de status
├── deploy/
│   ├── ec2/        # Guia e arquivos de implantação da API e do painel
│   └── supabase/   # Guia do banco central e carga inicial
├── scripts/        # rodar-tudo.cmd (Windows): sobe API, painel e app
├── docs/           # ERS, arquitetura, diagramas, API, dados, backlog e testes
└── .github/        # Template de PR e CI
```

## Como Executar

Pré-requisito: **Node.js 22.13 ou mais novo** (recomendado 24 LTS). No PowerShell, use `npm.cmd` se a política de scripts bloquear o `npm`.

**Windows, um clique:** `scripts\rodar-tudo.cmd` sobe a API, o painel e o app já ligados.

**Passo a passo (qualquer sistema):**

```bash
npm ci              # instala tudo (npm workspaces)
npm run api         # API em http://localhost:3000 (SQLite local + dados de demonstração)
npm run painel      # painel em http://localhost:5173
cd apps/mobile && npx expo start --clear   # app (Expo Go ou tecla w para o navegador)
```

Para o app usar a API, crie `apps/mobile/.env.local` com `EXPO_PUBLIC_API_URL=http://IP_DO_COMPUTADOR:3000`. Sem essa variável, o app abre em modo de demonstração.

| Perfil | E-mail | Senha |
|---|---|---|
| Gestora (painel) | gestora@solarvale.com.br | lumini123 |
| Técnico (app) | carlos@lumini.com | lumini123 |

**RA de verdade:** o ViroReact não roda no Expo Go. Gere um development build com `cd apps/mobile && npx expo run:android` (aparelho com ARCore via USB) ou pelo EAS. Detalhes em [`apps/mobile/README.md`](apps/mobile/README.md).

## Testes

```bash
npm test                          # verificação de tipos + 464 testes automatizados
npm run test:detalhado            # cada teste, agrupado por item do backlog
npm run carga -w @lumini/api      # teste de carga da sincronização (30 técnicos)
npm run demo                      # demonstração dos cálculos no terminal
npm run demo:sync                 # demonstração da sincronização no terminal
```

## Implantação na Nuvem

1. **Banco:** projeto no Supabase, conexão pelo *Session pooler* e certificado TLS — [`deploy/supabase/README.md`](deploy/supabase/README.md).
2. **API e painel:** EC2 com Node 22, systemd e nginx — [`deploy/ec2/README.md`](deploy/ec2/README.md).
3. **HTTPS:** domínio + Certbot e `EXIGIR_HTTPS=sim`; sem domínio, `EXIGIR_HTTPS=nao` e app em development build.

A documentação da API (OpenAPI 3 + Swagger, funciona sem internet) está em [`docs/api`](docs/api).

## Limitações Conhecidas

- Banco local do aparelho ainda sem criptografia SQLCipher (RNF05).
- A API processa uma requisição por vez: zero erros com 30 técnicos, mas a latência sobe em estresse contínuo (RNF08).
- RA exige development build e superfície com textura; iPhone sem teste em aparelho.
- Cobrança do upgrade de plano é simulada.

Lista completa e propostas de evolução no Registro de Limitações (entrega da Sprint 3).

## Documentação

Índice em [`docs/README.md`](docs/README.md): ERS e adendo, arquitetura, dicionário de dados, diagramas, documentação da API, [backlog final](docs/backlog/Backlog_Final.md), integração ERP/CRM e registro de decisões.

## Equipe

| Integrante | Papel |
|---|---|
| Hugo Otávio dos Santos de Paula | Produto, app mobile, painel, API e integração |
| Pedro Gabriel Moreira dos Santos | Cálculo (`packages/domain`) e sincronização (`packages/sync`) |
| Misael Bonifácio Morgado | Back-end, funcionalidades de gestão, HTTPS e RA |

## Como Contribuir

Convenções de branching, commits e pull requests estão em [`CONTRIBUTING.md`](CONTRIBUTING.md).
