# Pontos de Integração Futura com ERP/CRM — v1.0

**Tarefa:** SCRUM-96 (NOVO-32) · **Prioridade:** Desejável · **Data:** 01/12/2026
**Situação:** especificação. **Nada aqui está implementado.** A integração com ERP/CRM está fora do escopo do MVP (ERS 1.2; `Lumini_MVP_v1.4.md`, "Integração futura com ERP/CRM"). Este documento registra **onde** e **como** o Lumini se integraria, para que a próxima fase não precise mudar o modelo de dados nem o contrato de sincronização.

---

## 1. Objetivo e limites

Empresas integradoras de energia solar costumam usar:

- um **CRM**, onde o comercial acompanha os leads e o funil;
- um **ERP**, onde ficam o cadastro de produtos, os preços de custo, o estoque, os pedidos de venda e o faturamento.

O Lumini gera a proposta em campo e acompanha o funil até "Aprovada" ou "Recusada". Os pontos de integração são as **fronteiras** entre esses três sistemas:

| Direção | O que passa | Sistema típico |
|---|---|---|
| Lumini → CRM | Cliente, proposta gerada, mudanças de status (funil), ganho/perda | RD Station CRM, Pipedrive, HubSpot, Salesforce |
| Lumini → ERP | Proposta aprovada vira orçamento/pedido de venda, com os itens | Bling, Omie, Tiny, SAP Business One, TOTVS |
| ERP → Lumini | Catálogo de equipamentos, preço de custo, disponibilidade | Mesmo ERP |
| CRM → Lumini | Lead/cliente já cadastrado no CRM (opcional) | Mesmo CRM |

**Fora deste documento:** conectores prontos para cada fornecedor, cobrança real (D07), emissão de nota fiscal e pós-venda (instalação e homologação).

## 2. Princípios (herdados da arquitetura)

1. **A API não calcula** (D15/D23). A integração exporta os valores que o app ou o editor web gravaram. Ela nunca recalcula preço nem dimensionamento.
2. **Multi-tenant.** Cada credencial de integração pertence a uma empresa (`id_empresa`). Nenhum evento sai com dados de outra empresa (RNF07).
3. **HTTPS/TLS obrigatório** (RNF06, SCRUM-100). Webhooks só são entregues em URLs `https://`, e as chamadas de entrada seguem a mesma regra da API.
4. **Idempotência.** Os IDs do Lumini são UUIDs gerados no aparelho. Todo evento tem um `id_evento` único, e toda gravação de entrada usa uma chave externa estável.
5. **Mesma fonte de verdade.** Os eventos nascem das gravações que já existem: o `registro_sync` (versões), o `status_versao` (transições do funil) e o `log_auditoria` (quem mudou o quê). Não há uma segunda escrita paralela.
6. **Disponível só em plano pago.** No catálogo de planos (`PLANOS`, `@lumini/domain`), "Integração por API" é benefício do plano **Anual**.

## 3. Saída: eventos (webhooks)

### 3.1 Catálogo de eventos

| Evento | Quando acontece | Onde o gancho entraria no código atual | Origem dos dados |
|---|---|---|---|
| `cliente.criado` / `cliente.atualizado` | Push aplicado da entidade `Cliente` | `ServidorSincronizacao.push` → resultado `aplicada` (`apps/api/src/sync/sync.controller.ts`) | `registro_sync` (entidade Cliente) |
| `proposta.gerada` | Primeira passagem para "Gerada" (mesmo marco do limite RN05) | Push aplicado com `status_proposta = 'Gerada'` e sem transição anterior em `status_versao` | `vw_proposta`, `vw_item_proposta` |
| `proposta.status_alterado` | Qualquer transição do funil (RF27 / REV-5) | `AdminService.mudarStatus` e push do app (técnico em "Reaberta") | `status_versao` + `log_auditoria` |
| `proposta.nova_versao` | O número de versão muda (editor web, SCRUM-419; "gerar nova versão") | `AdminService.editarProposta` | `proposta_versao` (versão anterior) |
| `proposta.aprovada` | Status final "Aprovada" (**ganho** no CRM; **pedido** no ERP) | Mesmo gancho do status, filtrando o status final | Proposta completa com itens |
| `proposta.recusada` | Status final "Recusada" (**perda** no CRM) | Idem | Proposta + motivo (`log_auditoria.motivo`) |
| `proposta.limite_excedido` | Proposta gerada offline acima do limite (SCRUM-436) | `SyncController.revalidarLimite` | `log_auditoria` (`excedeu_limite_plano`) |
| `plano.alterado` | Upgrade contratado (SCRUM-94) | `AdminService.contratarPlano` | `historico_assinatura` |

Os eventos de proposta carregam o **estado completo** do registro naquela versão, e não apenas a diferença. Assim o receptor não precisa consultar a API para processar o evento.

### 3.2 Formato do envelope

```json
{
  "id_evento": "evt_6f1c1c0e-6a3e-4c5b-9a0e-2b1f0d6f1a10",
  "tipo": "proposta.status_alterado",
  "versao_contrato": 1,
  "ocorrido_em": "2026-11-28T14:02:11.000Z",
  "id_empresa": "emp-001",
  "sequencia": 18342,
  "origem": "Web",
  "autor": { "id_usuario": "ges-001", "papel": "Gestor" },
  "dados": {
    "id_proposta": "seed-35",
    "numero_proposta": "LUM-2026-0035",
    "numero_versao": 2,
    "status_anterior": "Gerada",
    "status_novo": "Em negociação",
    "valor_total": 22300.0,
    "potencia_kwp": 4.95,
    "cliente": { "id_cliente": "cli-seed-35", "nome_razao_social": "Fernanda Costa" },
    "tecnico": { "id_usuario": "tec-001", "nome": "Carlos Campos" },
    "codigos_externos": { "crm": "deal-99812" }
  }
}
```

- `sequencia` vem de `registro_sync.seq`, que já é estritamente crescente por empresa (é o cursor do pull). O receptor usa esse número para **descartar eventos fora de ordem**.
- Os nomes dos campos em `dados` seguem o Dicionário de Dados v1.4 (snake_case), como no contrato do `@lumini/sync`.

### 3.3 Entrega

| Item | Regra proposta |
|---|---|
| Transporte | `POST` JSON para a URL `https://` cadastrada pelo gestor |
| Autenticidade | Cabeçalho `X-Lumini-Assinatura: sha256=<HMAC-SHA256(segredo, corpo)>`, com o segredo gerado por assinatura de webhook |
| Rastreio | `X-Lumini-Evento` (tipo), `X-Lumini-Entrega` (id da tentativa), `X-Lumini-Id-Evento` |
| Garantia | **Pelo menos uma vez**. O receptor deduplica por `id_evento` |
| Retentativa | Mesma política exponencial da fila do app (`@lumini/sync`, `fila/backoff.ts`): até 24 h, respeitando `Retry-After` |
| Sucesso | Qualquer resposta 2xx em até 10 s |
| Desativação | 3 dias seguidos falhando → a assinatura é pausada e o gestor é avisado no painel |
| Reenvio manual | O painel lista as entregas e permite reenviar (a partir do `webhook_entrega`) |

Os eventos seriam gravados numa tabela de saída (*outbox*) **na mesma transação** que a gravação do registro. Um processo separado faz as entregas. Assim nenhum evento se perde se a API cair entre a gravação e o envio.

## 4. Entrada: API de integração

Prefixo separado e versionado: `/integracoes/v1`. A autenticação é por **chave da empresa**, e não pelo JWT de pessoa (seção 5).

| Rota | Uso | Observações |
|---|---|---|
| `GET /integracoes/v1/propostas?desde_sequencia=N&limite=100` | Alternativa a webhooks (polling) | Mesmo cursor do pull (`seq`); devolve `proxima_sequencia` |
| `GET /integracoes/v1/propostas/{id}` | Proposta completa, com itens e a versão atual | Inclui `codigos_externos` |
| `GET /integracoes/v1/propostas/{id}/pdf` | PDF da versão atual | Para anexar no CRM |
| `PUT /integracoes/v1/equipamentos/{codigo_externo}` | ERP → catálogo: cria ou atualiza um equipamento pelo código do ERP | Passa pelas mesmas validações do painel (`validarEquipamento`, `@lumini/domain`). O preço de venda é recalculado pela margem da empresa (RN06), e o ERP manda só o **custo** |
| `PATCH /integracoes/v1/equipamentos/{codigo_externo}` | Disponibilidade (`status: Ativo/Oculto`) e custo | Equipamento oculto não entra em propostas novas, igual ao painel |
| `PUT /integracoes/v1/vinculos` | Grava o ID externo de um registro do Lumini (ex.: `deal` do CRM criado a partir de `proposta.gerada`) | Usado para o evento seguinte já levar `codigos_externos` |

Regras de entrada:

- A importação de catálogo **nunca** altera propostas já geradas. Os itens guardam `preco_catalogo` da época (mesma regra do Editor de Proposta, SCRUM-419).
- Toda mudança vinda da integração entra no `log_auditoria` com `origem = 'API'` (valor que já existe no enum) e `motivo = 'Integração <sistema>'`.
- O limite de uso (SCRUM-32) vale para cada chave de integração.

## 5. Autenticação e permissões

| Item | Regra proposta |
|---|---|
| Credencial | Chave por empresa (`lum_live_…`), criada pelo gestor no painel. Só o *hash* fica no banco, como as senhas |
| Escopos | `propostas:ler`, `catalogo:escrever`, `vinculos:escrever`, `webhooks:gerir` |
| Papel | Novo papel técnico `Integracao` no guard (`@Papeis`), sem acesso a `/admin/*` nem a `/sync/*` |
| Rotação | Até duas chaves ativas ao mesmo tempo, para trocar sem parada |
| Revogação | Imediata, pelo painel (igual à revogação de `sessao_refresh`) |

## 6. Mudanças de modelo de dados (para a fase de implementação)

Nenhuma tabela existente muda. Seriam criadas:

| Tabela | Campos principais | Para quê |
|---|---|---|
| `integracao_chave` | `id_chave`, `id_empresa`, `nome`, `hash_chave`, `escopos` (JSON), `criada_em`, `revogada_em` | Credenciais da seção 5 |
| `webhook_assinatura` | `id_assinatura`, `id_empresa`, `url`, `eventos` (JSON), `segredo_hash`, `ativa`, `pausada_em` | Destinos dos eventos |
| `evento_saida` (outbox) | `id_evento`, `id_empresa`, `tipo`, `sequencia`, `dados` (JSON), `criado_em` | Eventos gravados na mesma transação |
| `webhook_entrega` | `id_entrega`, `id_evento`, `id_assinatura`, `tentativa`, `status_http`, `erro`, `proxima_tentativa_em` | Histórico e reenvio |
| `vinculo_externo` | `id_empresa`, `entidade`, `id_registro`, `sistema` (`crm`/`erp`), `id_externo` | De-para de IDs (único por `entidade` + `sistema` + `id_externo`) |

No PostgreSQL (RDS), os campos JSON viram `JSONB`, como no resto do schema (`apps/api/src/db/postgres/001_schema.sql`).

## 7. Mapeamento de campos (referência)

| Lumini (Dicionário v1.4) | CRM (negócio/lead) | ERP (orçamento/pedido) |
|---|---|---|
| `Cliente.nome_razao_social` | Nome do contato / empresa | Cliente |
| `Cliente.contato_whatsapp`, `contato_email` | Telefone, e-mail | Contato do cliente |
| `Instalacao.cidade`, `estado`, `cep` | Endereço | Endereço de entrega |
| `Proposta.numero_proposta` | Título do negócio | Número de referência do orçamento |
| `Proposta.status_proposta` | Etapa do funil (de-para configurável) | — |
| `Proposta.valor_total` | Valor do negócio | Total do pedido |
| `Proposta.potencia_kwp` | Campo personalizado | Observação técnica |
| `ItemProposta.id_equipamento` + `vinculo_externo` | — | Código do produto |
| `ItemProposta.quantidade`, `preco_unitario` | — | Itens do pedido |
| `Proposta.condicao_pagamento`, `parcelas` | — | Condição de pagamento |
| `Usuario` (técnico responsável) | Responsável pelo negócio | Vendedor |

O de-para de status de funil é configurado por empresa. Exemplo: "Gerada" → "Proposta enviada", "Em negociação" → "Negociação", "Aprovada" → "Ganho", "Recusada" → "Perdido". "Reaberta" não gera mudança de etapa no CRM.

## 8. LGPD

- Os eventos carregam dados pessoais do cliente final (nome, WhatsApp, e-mail). O gestor escolhe, por assinatura, se os eventos levam os **dados de contato** ou só os IDs (minimização).
- A empresa integradora é a controladora. O Lumini atua como operador e só envia para destinos que o gestor cadastrou.
- As entregas ficam registradas (`webhook_entrega`) por 90 dias, sem o corpo dos eventos que contêm dados pessoais.

## 9. Riscos e decisões pendentes

| Risco / decisão | Encaminhamento |
|---|---|
| Cada ERP tem um modelo de produto diferente (kits, variações) | Começar só com produto simples. Kits ficam como observação do item |
| Preço de custo vindo do ERP mudando a margem sem o gestor ver | O painel mostra "atualizado pela integração" no catálogo, e a mudança vai para o Log de Auditoria |
| Ordem dos eventos vs. edição offline (last-write-wins, SCRUM-83) | `sequencia` crescente e estado completo no evento. O receptor sempre fica com a maior sequência |
| Conectores prontos (Bling, RD Station…) ou só webhooks genéricos? | **Pendente.** Recomendação: webhooks e API genéricos primeiro, conectores depois, conforme a demanda dos clientes |

## 10. Próximos passos (quando sair do "Desejável")

1. Outbox `evento_saida` e eventos `proposta.*`, gravados no mesmo ponto do `status_versao` (sem entrega ainda).
2. Chaves de integração, rota `GET /integracoes/v1/propostas` (polling) e tela "Integrações" no painel.
3. Entrega de webhooks com assinatura HMAC, retentativa e reenvio manual.
4. Entrada de catálogo pelo ERP (`PUT /integracoes/v1/equipamentos/{codigo_externo}`) e `vinculo_externo`.

---

**Referências:** `Lumini_MVP_v1.4.md` (escopo, item "Integração futura com ERP/CRM") · `arquitetura/Lumini_Arquitetura_v1.2.md` (rota `/integracoes`, especificação) · `arquitetura/Sincronizacao_Offline_v1.0.md` (cursor, conflito, backoff) · `dicionario-dados/Dicionario_de_Dados_v1.4.md` · `api/openapi.yaml`.
