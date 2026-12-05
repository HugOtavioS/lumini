# Lumini — App Mobile (Técnico)

Aplicativo React Native (Expo, SDK 57, Expo Router) usado pelo técnico de instalação em campo, com arquitetura **offline-first**.

## Como rodar

O app faz parte do monorepo (npm workspaces) e usa os pacotes `@lumini/sync` e `@lumini/domain`. Instale **na raiz** do repositório:

```bash
npm install            # na raiz (Node.js 22.13+). No PowerShell, use npm.cmd
npm run start -w lumini-mobile      # ou: cd apps/mobile && npx expo start
npm test -w lumini-mobile           # testes da lógica (vitest)
npx tsc --noEmit -p apps/mobile     # typecheck
```

### Modo de demonstração × API

- **Sem** `EXPO_PUBLIC_API_URL`: modo de demonstração. Os dados são de exemplo e a sincronização é simulada (o Perfil avisa).
- **Com** `EXPO_PUBLIC_API_URL` (arquivo `apps/mobile/.env.local` ou variável de ambiente):
  - **login real** (RF01) em `POST /auth/login` — técnicos de demonstração `carlos@lumini.com` e `ana@solarvale.com.br`, senha `lumini123`;
  - ao entrar, o app baixa o **catálogo da empresa** (`GET /sync/catalogo`, RF17) e o **histórico do técnico** gravado no banco central (`POST /sync/pull`, convertido por `src/data/sync/doServidor.ts`);
  - no aparelho, a fila real do `@lumini/sync` envia o que for gerado — SQLite (`expo-sqlite`), retentativa com backoff, RN07 e conflito; no navegador, sem SQLite, o `DirectSyncService` envia direto para `POST /sync/push`;
  - o que o gestor muda no painel (status) volta ao app no pull.
- Depois de mudar a URL, rode `npx expo start --clear`: sem o `--clear` o Metro reaproveita o cache e o app continua no modo de demonstração.
- No Windows, `scripts/rodar-tudo.cmd` (na raiz) sobe API, painel e app já com a URL certa (IP do PC, para o celular achar a API).
- **HTTPS (SCRUM-100 / RNF06):** o build de produção só aceita `https://`. Em desenvolvimento (`__DEV__`) aceita também `http://` em localhost, no emulador (`10.0.2.2`) e no IP da rede local. Uma URL recusada deixa o app em modo de demonstração e gera um aviso no console (`src/data/config.ts`).

## Realidade Aumentada (RF04)

A medição do telhado usa o **ViroReact** (`@reactvision/react-viro` 3.1.1, a última versão compatível com Expo 57 / RN 0.86) sobre ARCore (Android) e ARKit (iOS). Tudo fica isolado em `src/viro/`:

| Arquivo | Papel |
|---|---|
| `medicaoRA.ts` | Núcleo puro e testado. Escolhe a mira do hit test, valida os vértices e mede a seção com `medirPoligono` do `@lumini/domain` (a mesma geometria da calibração SCRUM-79): área real no plano inclinado, inclinação e orientação. Também estima o rumo da cena pela bússola do Android |
| `RoofARView.native.tsx` | Cena ViroReact: hit test contínuo no centro da câmera, vértices, contorno, medida de cada lado e mira (verde = plano detectado, amarela = estimativa) |
| `viroNativo.native.ts` | Carrega o ViroReact sob demanda, verifica ARCore/ARKit (`isARSupportedOnDevice`) e pede a permissão de câmera |
| `bussola.ts` | Orientação: no iOS a cena usa `worldAlignment="GravityAndHeading"` (o −Z é o Norte). No Android, `expo-location` + o vetor `up` da câmera |
| `capabilities.ts` | `useARAvailability()`: `nativo`, `simulado` (web/Expo Go), `indisponivel` (Modo Leve ou aparelho sem RA → medição manual, RN09) ou `verificando` |
| `*.ts` / `RoofARView.tsx` | Versões para web e testes, sem código nativo. O bundle web não inclui o ViroReact |

**Para rodar a RA de verdade** é preciso um *development build*, porque o ViroReact não roda no Expo Go:

```bash
cd apps/mobile
npx expo run:android          # aparelho com ARCore, via USB
npx expo run:ios              # iPhone com ARKit (macOS)
# ou na nuvem: npx eas-cli@latest build --profile development
```

No Expo Go e no navegador, a tela de medição usa a **cena simulada**. Ela gera vértices 3D equivalentes, que passam pelo mesmo cálculo. O fluxo segue a RF04: permissão negada → oferta do Modo Leve (1a); aparelho sem ARCore/ARKit → medição manual automática (1b); rastreamento perdido → alerta e, depois de 3 perdas, oferta do Modo Leve (3a); desfazer e refazer vértices (3.1); várias águas do telhado (3.2); o técnico confirma ou corrige a orientação.

## Estrutura

```
src/
  app/          # rotas (Expo Router): (tabs), instalacao/, proposta/[id], conta/
  features/     # telas por funcionalidade (auth, clients, measurement, equipment, pricing, proposal, profile, plan)
  domain/       # entidades, regras e cálculos do app (RN07/RN11 vêm do @lumini/sync)
  data/
    sync/         # ponte com o @lumini/sync: registros do contrato, serviço de sincronização
    contingency/  # base de contingência versionada e o job de atualização (SCRUM-85)
    mock/         # dados de demonstração
  store/        # AppStore (sessão, propostas, sync, notificações, preferências) e DraftStore (instalação em andamento)
  components/   # design system (SCRUM-70)
  viro/         # cenas de RA
```

## Tarefas do Hugo (SCRUM) neste app

| Tarefa | Onde |
|---|---|
| SCRUM-371, 372, 375, 398, 400 — cadastro completo do cliente e da instalação | `features/clients/screens/NewClientScreen.tsx`, `domain/entities.ts` |
| SCRUM-375 — custo de material elétrico complementar | `domain/services/pricing.ts` (`electricalComplement`) |
| SCRUM-399 — condição de pagamento | `features/pricing/screens/PricingScreen.tsx`, `domain/labels.ts` |
| SCRUM-378 — editar perfil (RF14) | `features/profile/screens/EditProfileScreen.tsx` |
| SCRUM-401 / 402 — Notificações e Preferências | `features/profile/screens/` |
| SCRUM-404 — "Forçar sincronização agora" (Perfil e Histórico) | `store/AppStore.tsx` (`syncNow`), `data/sync/syncService.ts` |
| SCRUM-84 — indicadores de sincronização | Home (faixa de pendências), Histórico (resumo), Perfil (alerta de falha) |
| SCRUM-85 — atualização da base de contingência | `data/contingency/` |
| SCRUM-406 — RN11 no app | `domain/services/proposalRules.ts` (usa `@lumini/sync`) |

## Realidade Aumentada (RF04) — development build

A medição por RA usa o **ViroReact 3.1.1** (`@reactvision/react-viro`, a última versão para Expo 57 / RN 0.86),
que tem código nativo: **não roda no Expo Go**. Para testar no celular, gere um development build:

```bash
cd apps/mobile
npx expo prebuild --clean          # gera android/ e ios/ a partir do app.json (não versionar)
npx expo run:android --device      # Android com ARCore (Google Play Services for AR)
npx expo run:ios --device          # iOS com ARKit (precisa de Mac)
# ou na nuvem: npx eas-cli@latest build --profile development
```

- Como funciona: a mira no centro faz hit test contínuo nos planos detectados; "Capturar Posição" marca um canto;
  com 4 cantos a seção é medida por `readSection` (área no plano inclinado, inclinação e orientação — a mesma conta
  da calibração SCRUM-79). No iOS a cena é alinhada ao Norte (`GravityAndHeading`); no Android a orientação vem da
  bússola e o técnico confere na folha inferior.
- Sem ARKit/ARCore, sem permissão de câmera ou no Expo Go, o app cai no **Modo Leve** (RF19) com aviso.
- No preview web a cena é uma simulação (aparece "Simulação" no lugar de "AR Ativo").
- Calibração: siga `docs/testes/SCRUM-79_Protocolo_Calibracao_RA.md` num aparelho Android e num iOS.
- `bundleIdentifier`/`package` estão como `br.com.unisa.lumini` no `app.json`; troque se a equipe tiver outro.

## HSP pela API de clima (RF08)

NASA POWER (gratuita, sem chave). As coordenadas vêm do GPS do aparelho ou da cidade geocodificada; sem internet,
erro ou demora (8 s), o cálculo usa a base de contingência por UF. O Resumo Técnico mostra a origem do HSP.

## Dados no aparelho

- **Histórico de propostas** no SQLite do app (`proposta_local`): reabrir sem internet mostra tudo, inclusive o que
  ainda não sincronizou. No login, junta com o servidor (o pendente local vence).
- **Sessão** (tokens da API) no Keychain/Keystore (`expo-secure-store`): o app reabre logado mesmo offline.
- O banco local **não é criptografado** (decisão da equipe: SQLite simples). O `expo-sqlite` permite ligar o
  SQLCipher depois com `["expo-sqlite", { "useSQLCipher": true }]` no `app.json` + `PRAGMA key` ao abrir.
- A URL da API precisa ser `https://` fora do desenvolvimento (SCRUM-100); `http://` só para localhost/rede local.

## Pendências conhecidas

- O perfil editado (RF14) fica no aparelho: o contrato de sincronização ainda não tem a entidade Usuário (SCRUM-67).
- As tabelas normalizadas do DER local (`data/database/bancoLocalCompleto.ts`) continuam fora das migrações;
  o histórico usa `proposta_local` (documento por proposta).
