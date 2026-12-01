# Documentação do Lumini

Índice dos documentos do projeto, organizados conforme a arquitetura planejada em `Estrutura.txt` / DAS v1.2. Estes são as versões vigentes em 15–16/09/2026 (Sprint 1); as versões `.docx`/`.pdf` originais e os diagramas `.drawio` continuam no Claude Project / Drive da equipe e podem ser adicionados aqui depois.

## Escopo e Roteiro do Produto

- [`Lumini_MVP_v1.4.md`](Lumini_MVP_v1.4.md) — Documento de Escopo do MVP (versão vigente)
- [`Roteiro_de_Produto.md`](Roteiro_de_Produto.md) — visão de produto, problema, solução e riscos
- [`Registro_de_Decisoes_v1.0.md`](Registro_de_Decisoes_v1.0.md) — decisões de escopo e arquitetura de 15/09/2026 (D01–D23) — **ler antes de revisitar qualquer decisão de escopo**

## ERS (Especificação de Requisitos de Software)

- [`ERS/ERS_Adendo_1.md`](ERS/ERS_Adendo_1.md) — Adendo 1 à ERS v1.0 (RF27–RF29, RN11) — a ERS v1.0 original (`Lumini_ERS.pdf`) permanece fora deste repositório por enquanto
- [`ERS/Especificacao_Fluxos_RF_RNF_v1.1.md`](ERS/Especificacao_Fluxos_RF_RNF_v1.1.md) — especificação textual de fluxos (RF01–RF29) e cenários de verificação (RNF01–RNF14)
- [`ERS/Lista_Priorizada_RF_RNF_RN_v1.1.md`](ERS/Lista_Priorizada_RF_RNF_RN_v1.1.md) — lista priorizada de requisitos e regras de negócio

## Arquitetura

- [`arquitetura/Lumini_Arquitetura_v1.2.md`](arquitetura/Lumini_Arquitetura_v1.2.md) — Documento de Arquitetura de Software (DAS)
- [`arquitetura/Stacks_Mobile_v1.1.md`](arquitetura/Stacks_Mobile_v1.1.md) — documentação das stacks do aplicativo mobile (React Native + ViroReact)
- [`arquitetura/Sincronizacao_Offline_v1.0.md`](arquitetura/Sincronizacao_Offline_v1.0.md) — fila de sincronização, conflito de edição offline e limite de armazenamento local (SCRUM-82, SCRUM-83, SCRUM-86 e SCRUM-87)
- [`integracao/Pontos_Integracao_ERP_CRM_v1.0.md`](integracao/Pontos_Integracao_ERP_CRM_v1.0.md) — especificação (não implementada) dos pontos de integração futura com ERP/CRM: eventos, webhooks, API de entrada, autenticação e modelo de dados (SCRUM-96)
- [`api/openapi.yaml`](api/openapi.yaml) — contrato da API (inclui filtros de propostas, métricas do funil, upgrade de plano e a política de HTTPS)

## Dados

- [`dicionario-dados/Dicionario_de_Dados_v1.4.md`](dicionario-dados/Dicionario_de_Dados_v1.4.md) — dicionário de dados (17 tabelas); a v1.3 detalhou os campos técnicos usados pelo pacote `packages/domain`, e a v1.4 acrescenta a fila de sincronização e os ajustes do log de auditoria usados pelo `packages/sync`

## Backlog

- [`backlog/backlog-lumini-reestruturado.md`](backlog/backlog-lumini-reestruturado.md) — backlog completo por épico
- [`backlog/backlog-novas-tarefas-2026-09-15.md`](backlog/backlog-novas-tarefas-2026-09-15.md) — tarefas novas e ajustes de 15/09/2026 (NOVO-101 a NOVO-109)

## Testes

- [`testes/SCRUM-79_Protocolo_Calibracao_RA.md`](testes/SCRUM-79_Protocolo_Calibracao_RA.md) — protocolo de calibração da medição por RA contra medida manual conhecida, com modelo de registro (`SCRUM-79_modelo_registro_calibracao.csv`)

## Avaliações técnicas

- [`avaliacoes/SCRUM-81_Visualizacao_Sombreamento_2D_x_3D.md`](avaliacoes/SCRUM-81_Visualizacao_Sombreamento_2D_x_3D.md) — decisão 2D × 3D para a visualização do sombreamento, com diagrama de exemplo

## Diagramas e protótipo

Os diagramas (`Lumini_Diagramas.drawio`) e o protótipo Figma ainda não estão versionados neste repositório — pendente da atualização prevista na tarefa NOVO-108.
