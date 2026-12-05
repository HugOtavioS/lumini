# Backlog Final — Lumini

Situação em 05/12/2026, conferida no código da branch main. 123 concluídos · 2 retirados · 1 futuro · 2 pendentes da equipe.

## EPIC 1 — Fundação Técnica & Documentação (Sprint 0)

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-34 | Redigir ERS (requisitos funcionais, não funcionais, regras de negócio) | 21 | Concluído |  |
| SCRUM-36 | Diagrama de Casos de Uso (atores: Técnico, Vendedor, Gestor Comercial) | 21 | Concluído |  |
| SCRUM-53 | Diagrama de Classes (renomear — não confundir com "Casos de Uso") | 13 | Concluído |  |
| SCRUM-54 | Diagrama de sequência dos processos críticos (medição → cálculo → PDF) | 13 | Concluído |  |
| SCRUM-37 | Refinar Histórias de Usuário e Critérios de Aceite no Jira | 13 | Concluído |  |
| SCRUM-39 | Modelo Conceitual e Lógico (DER) — SQLite local + PostgreSQL nuvem | 21 | Concluído |  |
| SCRUM-41 | Dicionário de Dados (kWp, HSP, tarifas, identificadores) | 13 | Concluído |  |
| SCRUM-35 | Documento de Arquitetura de Software (topologia offline-first ↔ API ↔ nuvem) | 34 | Concluído |  |
| SCRUM-65 (NOVO-1) | Diagrama de componentes/deployment (mobile, API, banco nuvem, serviços externos de clima) | 21 | Concluído |  |
| SCRUM-66 (NOVO-2) | Definir estratégia de versionamento de schema local (migrações SQLite) | 21 | Concluído |  |
| SCRUM-67 (NOVO-3) | Definir contrato de payload de sincronização (schema JSON de upload/download) | 13 | Concluído |  |
| SCRUM-10 | Configurar ambiente mobile — decisão fechada: React Native + Expo Prebuild (não Expo Go, pois o ViroReact exige código nativo/ARKit-ARCore) | 13 | Concluído |  |
| SCRUM-68 (NOVO-4) | Configurar linter, formatter e convenções de código (mobile e backend) | 13 | Concluído |  |
| SCRUM-69 (NOVO-5) | Configurar repositório Git: branching strategy, PR template, CI básico (GitHub Actions rodando lint + testes a cada PR, sem deploy automático por enquanto) | 8 | Concluído |  |
| SCRUM-396 (NOVO-70) | Estruturar pastas do projeto mobile: `src/app`, `src/features`, `src/domain`, `src/data`, `src/viro`, `src/components`, `src/assets` | 3* | Concluído |  |
| SCRUM-397 (NOVO-71) | Fechar stack de backend — decisão: NestJS (API REST) + PostgreSQL no Amazon RDS, autenticação JWT com refresh token carregando o `role` | 5* | Concluído |  |
| NOVO-107 | Configurar o pacote de cálculo compartilhado (`packages/domain`) e os casos de referência | 3* | Concluído |  |
| NOVO-108 | Atualizar os diagramas (casos de uso, classes, DER) conforme o Adendo 1 à ERS | 5* | Concluído |  |

## EPIC 2 — Design & Experiência do Usuário

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-43 | Identidade Visual e Guia de Estilos (paleta, tipografia, componentes) | 13 | Concluído |  |
| SCRUM-44 | Wireframes de baixa fidelidade (mobile + painel web) | 13 | Concluído |  |
| SCRUM-45 | Protótipo navegável de alta fidelidade (Figma), fluxo completo até o PDF | 13 | Concluído |  |
| SCRUM-46 | Modelar template visual do PDF comercial | 13 | Concluído |  |
| SCRUM-70 (NOVO-6) | Especificar biblioteca/design system de componentes reutilizáveis (botões, inputs, cards) | 8 | Concluído |  |
| SCRUM-71 (NOVO-7) | Como técnico instalador, quero uma interface tão simples que eu não precise de treinamento, para começar a usar o app no primeiro dia | 5* | Concluído |  |
| SCRUM-72 (NOVO-8) | Teste de usabilidade do protótipo com 2–3 usuários reais (técnico/vendedor) antes de codar as telas | 5* | Concluído |  |
| SCRUM-73 (NOVO-9) | Especificar estados de UI: loading, offline, erro de sincronização, erro de API externa | 5* | Concluído |  |
| SCRUM-378 (REV-2) | Especificar e implementar tela de edição de perfil do Técnico (RF14) | 3* | Concluído |  |
| SCRUM-401 (REV-6) | Especificar e desenhar a tela "Notificações" referenciada no menu de Perfil | 3* | Concluído |  |
| SCRUM-402 (REV-7) | Especificar e desenhar a tela "Preferências" referenciada no menu de Perfil | 3* | Concluído |  |
| NOVO-109 | Ajustar a tela de Equipamentos: remover o "Kit Sugerido" e exibir a seleção feita pelo técnico | 2* | Concluído |  |

## EPIC 3 — Medição e Dimensionamento Técnico (Coleta de Dados)

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-7 | Como técnico instalador, quero inserir área/inclinação manualmente em "modo leve", para gerar orçamentos em smartphones sem suporte 3D | 5 | Concluído |  |
| SCRUM-8 | Como técnico, quero que o app calcule o HSP automaticamente pela minha localização | 8 | Concluído |  |
| SCRUM-9 | Como engenheiro/técnico, quero que o app calcule kWp necessário e perdas do sistema automaticamente | 8 | Concluído |  |
| SCRUM-12 | Implementar lógica matemática de dimensionamento fotovoltaico (client-side) | 8 | Concluído |  |
| SCRUM-74 (NOVO-10) | Implementar cálculo de perdas do sistema (temperatura, sujeira, cabeamento) como módulo isolado e testável | 5 | Concluído |  |
| SCRUM-75 (NOVO-11) | Validar a compatibilidade dos equipamentos escolhidos pelo técnico com o kWp calculado | 8 | Concluído |  |
| SCRUM-76 (NOVO-12) | Modelar e popular catálogo local de equipamentos (módulos, inversores, estruturas: potência, preço, fabricante) | 13 | Concluído |  |
| SCRUM-77 (NOVO-13) | Implementar validação de inputs manuais no modo leve (limites plausíveis de área/inclinação) | 3 | Concluído |  |
| SCRUM-5 | Como técnico instalador, quero usar a câmera (RA) para medir área/inclinação/orientação do telhado | 55 | Concluído |  |
| SCRUM-11 | Integrar bibliotecas de RA (ARKit iOS / ARCore Android) | 34 | Concluído |  |
| SCRUM-78 (NOVO-14) | Implementar fallback automático para "modo leve" quando o dispositivo não suportar RA | 5 | Concluído |  |
| REV-8 | Remover/ocultar menção a "modo AR" na tela Medição Manual | — | Retirado | Com a RA de volta ao MVP, o texto do protótipo já estava certo |
| SCRUM-79 (NOVO-15) | Calibração/validação da medição RA contra medida manual conhecida (teste de precisão) | 5 | Concluído |  |
| SCRUM-27 | Como técnico, quero simular o sombreamento (sun path) do telhado para validar a viabilidade técnica ainda em campo | 13 | Concluído |  |
| SCRUM-80 (NOVO-16) | Implementar cálculo de trajetória solar (sun path) por coordenadas geográficas e data | 8 | Concluído |  |
| SCRUM-81 (NOVO-17) | Renderizar visualização 2D/3D simplificada de sombreamento sobre o telhado medido | 13 | Concluído |  |
| SCRUM-391 (NOVO-72) | Suportar múltiplas seções de telhado (telhados de duas ou mais águas): somar área total para o kit, mas calcular perdas por orientação separadamente | 8* | Concluído |  |
| SCRUM-392 (NOVO-73) | Implementar alerta de espaço insuficiente: comparar área exigida pelo kit dimensionado com a área medida do telhado e avisar o técnico se não couber | 3* | Concluído |  |
| SCRUM-394 (NOVO-74) | Implementar alerta de superdimensionamento: se a geração estimada exceder o consumo em ~15–20%, avisar que a concessionária pode recusar a homologação (Lei 14.300) | 3* | Concluído |  |
| SCRUM-395 (NOVO-75) | Implementar validação de compatibilidade elétrica inversor × módulos (tensão/corrente — string sizing), bloqueando ou alertando sobre combinações incompatíveis | 8* | Concluído |  |
| NOVO-103 | Selecionar o serviço externo de clima/irradiação e mapear o payload de HSP | 2* | Concluído |  |

## EPIC 4 — Arquitetura Offline-First & Sincronização

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-13 | Como usuário em campo, quero realizar todo o fluxo sem internet, usando banco local pré-carregado | 21 | Concluído |  |
| SCRUM-17 | Script de carga inicial de contingência (dados climáticos e HSP base) | 13 | Concluído |  |
| SCRUM-18 | Rotina de sincronização em background (upload ao detectar rede) | 13 | Concluído |  |
| SCRUM-82 (NOVO-18) | Implementar fila de sincronização persistente (retry com backoff exponencial em falha de rede) | 8 | Concluído |  |
| SCRUM-83 (NOVO-19) | Estratégia de resolução de conflito — last-write-wins por timestamp, com log de auditoria de quem alterou o quê | 8 | Concluído |  |
| SCRUM-84 (NOVO-20) | Indicador visual de status de sincronização (pendente / sincronizado / erro) na UI | 5 | Concluído |  |
| SCRUM-85 (NOVO-21) | Job periódico/rotina de verificação de atualização do banco de contingência quando online | 5 | Concluído |  |
| SCRUM-86 (NOVO-22) | Testes de integração do fluxo completo offline → reconexão → sincronização | 8 | Concluído |  |
| SCRUM-87 (NOVO-23) | Definir e implementar limite de armazenamento local (política de retenção/limpeza de propostas antigas sincronizadas) | 3 | Concluído |  |
| SCRUM-404 (NOVO-76) | Implementar botão "Forçar sincronização agora" no app (tela de Perfil/Histórico), para o técnico esvaziar a fila manualmente sem depender só do listener automático | 2* | Concluído |  |
| SCRUM-405 (REV-3) | Implementar validação de máquina de estados da proposta (RN07): bloquear sincronização até que o status seja "Gerada" | 5* | Concluído |  |
| SCRUM-406 (NOVO-106) | Implementar a regra de edição por status da proposta (RN11) no app, na web e na API | 3* | Concluído |  |

## EPIC 5 — Geração de Propostas Comerciais

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-20 | Como vendedor, quero que o app consolide dados técnicos e financeiros em proposta com layout profissional | 13 | Concluído |  |
| SCRUM-21 | Como vendedor, quero exportar a proposta em PDF para enviar via WhatsApp/e-mail | 8 | Concluído |  |
| SCRUM-22 | Integrar biblioteca de geração de PDF no ambiente mobile | 8 | Concluído |  |
| SCRUM-23 | Desenvolver template visual do relatório técnico e comercial | 5 | Concluído |  |
| REV-1 | Implementar motor de precificação da proposta (RF10/RN03): consolidar equipamentos, materiais, mão de obra, ART/homologação, logística e margem em preço final | 13* | Concluído |  |
| SCRUM-24 | Implementar lógica de cálculo financeiro (payback, ROI, economia acumulada) | 5 | Concluído |  |
| SCRUM-88 (NOVO-24) | Implementar cálculo de impacto ambiental (CO₂ evitado) exigido no Apêndice A | 3 | Concluído |  |
| SCRUM-89 (NOVO-25) | Implementar botão de compartilhamento nativo (WhatsApp/e-mail) com o PDF anexado | — | Retirado | Duplicava SCRUM-21 (compartilhar PDF), já concluído |
| SCRUM-90 (NOVO-26) | Versionamento de propostas (permitir gerar nova versão da mesma proposta sem perder a anterior) | 5 | Concluído |  |
| SCRUM-91 (NOVO-27) | Testes automatizados de renderização do PDF (valores corretos, sem overflow de layout) | 5 | Concluído |  |
| NOVO-78 | Implementar campo editável "Validade da proposta" (dias), estampado no PDF ("Proposta válida até DD/MM/AAAA") | 2* | Concluído |  |
| NOVO-79 | Implementar "Duplicar proposta" a partir de uma já existente, mantendo dados do cliente e permitindo trocar equipamentos/preços | 3* | Concluído |  |
| NOVO-80 | Como técnico, quero reenviar o PDF de uma proposta já gerada a partir do histórico, para atender pedidos do cliente sem refazer o orçamento | 3* | Concluído |  |

## EPIC 6 — Backend, Interface Web & Gestão Comercial

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-29 | Modelar banco de dados relacional em nuvem (PostgreSQL) | 21 | Concluído | Banco central no PostgreSQL (Supabase) |
| SCRUM-30 | Desenvolver API REST (NestJS) para recebimento de dados sincronizados | 13 | Concluído | API NestJS |
| SCRUM-40 | Documentar API REST (Swagger/OpenAPI): endpoints, payloads, erros | 13 | Concluído | OpenAPI + Swagger |
| SCRUM-31 | Construir front-end web do painel gerencial | 13 | Concluído | Painel web (React + Vite) |
| SCRUM-26 | Como gestor comercial, quero visualizar dashboard com histórico de propostas e funil de vendas | 21 | Concluído | Dashboard com funil |
| REV-5 | Implementar transição de status da proposta no painel web (Aprovada/Recusada/Em negociação) | 5* | Concluído | SCRUM-418 no Jira |
| SCRUM-92 (NOVO-28) | Implementar endpoints de listagem/filtro de propostas por período, vendedor e status | 8 | Concluído | Filtros por período, técnico e status |
| SCRUM-93 (NOVO-29) | Implementar cálculo de métricas do funil (taxa de conversão, tempo médio de fechamento) | 8 | Concluído | Conversão e tempo médio de fechamento |
| SCRUM-28 | Como usuário do modelo freemium, quero acesso limitado às funcionalidades para viabilizar custo de infraestrutura | 21 | Concluído | Freemium 25 propostas/mês |
| SCRUM-32 | Estruturar sistema de controle de requisições e limitação de uso (API Gateway/Rate Limiting) | 13 | Concluído | Limite por minuto, bloqueio de login, 413/429 |
| SCRUM-94 (NOVO-30) | Implementar tela/fluxo de upgrade de plano (free → pago) no painel web | 8 | Concluído | Upgrade com cobrança simulada |
| SCRUM-95 (NOVO-31) | Implementar contagem e exibição de uso restante do plano gratuito para o usuário | 5 | Concluído | Uso do plano no app e no painel |
| SCRUM-96 (NOVO-32) | Especificar (documentar, não implementar) pontos de integração futura com ERP/CRM | 3 | Concluído | docs/integracao/Pontos_Integracao_ERP_CRM_v1.0.md |
| NOVO-81 | Desenvolver tela web "Editor de Proposta": gestor troca equipamento, aplica desconto comercial, recalcula total em tempo real, reabre para o técnico ou aprova e gera novo PDF | 8* | Concluído | SCRUM-419 no Jira |
| NOVO-82 | Desenvolver formulário web "Adicionar Equipamento ao Catálogo" (categoria, fabricante, modelo, especificações técnicas, fornecedor, preço de custo, margem %, preço de venda auto-calculado, status ativo/oculto) | 8* | Concluído | SCRUM-423 no Jira |
| NOVO-83 | Implementar edição inline de preço na tabela de catálogo web (duplo clique), registrando "última atualização" e "atualizado por" para auditoria | 5* | Concluído | SCRUM-424 no Jira |
| NOVO-101 | Definir framework do frontend web (painel do gestor) | 2* | Concluído |  |
| NOVO-102 | Definir e configurar a hospedagem AWS da API NestJS e da interface web | 5* | Concluído | EC2 + Supabase (SCRUM-414) |
| NOVO-104 | Como técnico, quero solicitar ao gestor um upgrade de plano pelo app, para não ficar travado quando o limite mensal for atingido (RF28) | 3* | Concluído | Pedido de upgrade pelo app |
| NOVO-105 | Gestão de usuários e parâmetros comerciais da empresa (RF29) | 5* | Concluído | SCRUM-430 no Jira |

## EPIC 7 — Segurança & Conformidade de Dados

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-97 (NOVO-33) | Implementar criptografia do banco local (SQLite com **SQLCipher**) em repouso | 8 | Futuro | Criptografia SQLCipher do banco local — próxima versão (RNF05) |
| SCRUM-98 (NOVO-34) | Implementar autenticação de usuário (login técnico/gestor) | 8 | Concluído | JWT com refresh token |
| SCRUM-99 (NOVO-35) | Implementar autorização por papel (RBAC: **Técnico e Gestor Comercial**) na API e no app | 8 | Concluído | Técnico × Gestor na API e no painel |
| SCRUM-100 (NOVO-36) | Implementar HTTPS/TLS obrigatório e validação de certificado na sincronização | 5 | Concluído | HTTPS obrigatório e HSTS |
| SCRUM-101 (NOVO-37) | Implementar hashing seguro de senha e política de expiração de sessão/token | 5 | Concluído | scrypt; token com expiração e revogação |
| SCRUM-102 (NOVO-38) | Levantamento de conformidade com a LGPD para dados de clientes coletados (consumo, endereço) | 5 | Concluído | Levantamento no Registro de Limitações (seção 4) |
| SCRUM-103 (NOVO-39) | Log de auditoria de alterações em preços/tarifas (rastreabilidade de quem editou o quê) | 3 | Concluído | log_auditoria no painel |

## EPIC 8 — Qualidade, Testes & CI/CD

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-104 (NOVO-40) | Escrever testes unitários do motor de cálculo (kWp, HSP, perdas, payback, ROI) | 8 | Concluído | 229 testes no @lumini/domain |
| SCRUM-105 (NOVO-41) | Escrever testes unitários da lógica de sincronização e resolução de conflito | 5 | Concluído | 123 testes no @lumini/sync |
| SCRUM-106 (NOVO-42) | Escrever testes de integração API ↔ banco em nuvem | 5 | Concluído | api.test.ts (ponta a ponta com banco) |
| SCRUM-107 (NOVO-43) | Criar matriz de testes manuais de RA em diferentes aparelhos (top/médio/entrada) | 5 | Pendente (equipe) | Roteiros MT-04 a MT-09 definidos; execução no aparelho pela equipe |
| SCRUM-108 (NOVO-44) | Configurar pipeline de CI (build + testes automatizados a cada PR) | 5 | Concluído | GitHub Actions a cada PR |
| SCRUM-109 (NOVO-45) | Criar plano de testes de aceitação do MVP mapeado aos critérios do Apêndice A | 5 | Concluído | Relatório de Testes + Matriz |
| SCRUM-110 (NOVO-46) | Teste de carga básico na API (simulação de picos de sincronização) | 3 | Concluído | npm run carga -w @lumini/api |
| REV-4 | Escrever teste de desempenho do motor de dimensionamento (RNF01) | 3* | Concluído | fluxo.test.ts (RNF01) |

## EPIC 9 — Resiliência a Falhas Externas & Onboarding

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-111 (NOVO-47) | Implementar tratamento de falha da API de clima com fallback silencioso para base de contingência | 5 | Concluído | ClimateService com contingência |
| SCRUM-112 (NOVO-48) | Implementar mensagens de erro amigáveis (sem travar o app) para falhas de API externa | 3 | Concluído | Mensagens por campo e avisos |
| SCRUM-113 (NOVO-49) | Como técnico com pouca familiaridade digital, quero um onboarding guiado no primeiro uso, para entender o fluxo sem treinamento | 3 | Concluído | Onboarding |
| SCRUM-114 (NOVO-50) | Implementar tela de onboarding (3–4 passos) na primeira execução do app | 5 | Concluído | Onboarding de 3 passos |
| SCRUM-115 (NOVO-51) | Implementar tooltips/ajuda contextual nos campos técnicos (HSP, kWp, inclinação) | 3 | Concluído | Ajuda "?" nos campos técnicos |

## EPIC 10 — Gestão do Projeto & Entrega Final

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-48 | Elaborar Relatório Técnico Final (especificações, decisões, resultados) | 8 | Concluído | Documento de Entrega da Sprint 3 |
| SCRUM-49 | Montar apresentação de pitch para banca avaliadora | 8 | Concluído | Apresentação da Mostra |
| SCRUM-50 | Gravar vídeo de demonstração do MVP | 8 | Pendente (equipe) | Vídeo de demonstração — gravar antes da Mostra |
| SCRUM-51 | Atualizar e manter backlog no Jira (grooming semanal) | 8 | Concluído | Encerrado com este backlog final |
| SCRUM-116 (NOVO-52) | Checklist de rastreabilidade: cada requisito da ERS ↔ ticket(s) que o implementam | 5 | Concluído | Matriz de Rastreabilidade Final |
| SCRUM-117 (NOVO-53) | Revisão final do escopo entregue vs. tabela Obrigatório/Desejável/Fora do escopo do Apêndice A | 5 | Concluído | Documento de Entrega, seção 3 |

## EPIC 11 — Cadastro Completo do Cliente e do Local (B2B)

| ID | Item | SP | Situação final | Observação |
|---|---|---|---|---|
| SCRUM-371 (NOVO-84) | Expandir formulário "Novo Cliente" com: Número da Instalação (UC/NIS), Modalidade Tarifária (Convencional/Branca), Tipo de Telhado (Cerâmica/Fibrocimento/Laje/Metálico), Amperagem do Disjuntor Principal | 8* | Concluído |  |
| SCRUM-372 (NOVO-85) | Adicionar campos de endereço completo (CEP, logradouro, cidade, estado) — obrigatórios tanto para a busca de HSP quanto para constar no PDF | 3* | Concluído |  |
| SCRUM-398 (NOVO-86) | Adicionar campo de contato do cliente (WhatsApp/e-mail) — necessário para o botão de compartilhamento do PDF funcionar | 2* | Concluído |  |
| SCRUM-399 (NOVO-87) | Adicionar campo de condição de pagamento (à vista, parcelado, entrada + parcelas), refletido no PDF final | 3* | Concluído |  |
| SCRUM-375 (NOVO-88) | Adicionar campos de distância do telhado ao quadro de carga e necessidade de adequação do quadro — usados no cálculo de custo de material elétrico complementar | 3* | Concluído |  |
| SCRUM-400 (REV-9) | Adicionar campo "Tipo de conexão" (Monofásica/Bifásica/Trifásica) ao cadastro do cliente, alimentando a validação de compatibilidade elétrica (NOVO-75) | 2* | Concluído |  |
