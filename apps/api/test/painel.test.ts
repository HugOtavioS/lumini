import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { idOperacaoDe } from '@lumini/sync';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { lerConfig } from '../src/config';
import { criarApp } from '../src/criarApp';
import { EMPRESA_DEMO, SENHA_DEMO } from '../src/db/seed';

// SCRUM-92, 93, 94 e 95 — rotas do painel e do app sobre a empresa de demonstração.

let app: INestApplication;
let url: string;
let pasta: string;
let gestora: string;
let carlos: string;

async function chamar<T = any>(caminho: string, opcoes: { token?: string; corpo?: unknown } = {}): Promise<{ status: number; corpo: T }> {
  const r = await fetch(`${url}${caminho}`, {
    method: opcoes.corpo === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(opcoes.token ? { authorization: `Bearer ${opcoes.token}` } : {}) },
    ...(opcoes.corpo === undefined ? {} : { body: JSON.stringify(opcoes.corpo) }),
  });
  const texto = await r.text();
  return { status: r.status, corpo: (texto ? JSON.parse(texto) : null) as T };
}

const entrar = async (email: string) => (await chamar('/auth/login', { corpo: { email, senha: SENHA_DEMO } })).corpo.tokenAcesso as string;

beforeAll(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'lumini-painel-'));
  // Com TEST_DATABASE_URL roda contra um PostgreSQL vazio (como api.test.ts).
  const urlPg = process.env.TEST_DATABASE_URL?.trim() || null;
  app = await criarApp({ ...lerConfig({}), caminhoBanco: join(pasta, 'lumini.db'), segredoJwt: 'teste-painel', ...(urlPg ? { urlBanco: urlPg, sslBanco: false } : {}) }, false);
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  gestora = await entrar('gestora@solarvale.com.br');
  carlos = await entrar('carlos@lumini.com');
});

afterAll(async () => {
  await app?.close();
  rmSync(pasta, { recursive: true, force: true });
});

const dia = (diasAtras: number) => new Date(Date.now() - diasAtras * 86_400_000).toISOString().slice(0, 10);

describe('SCRUM-92 — listagem e filtro de propostas (RF22)', () => {
  it('filtra por período (data de geração)', async () => {
    const r = await chamar(`/admin/propostas?de=${dia(50)}&ate=${dia(10)}`, { token: gestora });
    expect(r.status).toBe(200);
    // Seed: propostas geradas há 41 e 18 dias.
    expect(r.corpo.map((p: { numero: string }) => p.numero).sort()).toEqual(['LUM-2026-0035', 'LUM-2026-0036']);
  });

  it('combina vários status, técnico e ordenação por valor', async () => {
    const r = await chamar('/admin/propostas?status=Aprovada,Recusada&tecnico=tec-001&ordenar=valor&direcao=asc', { token: gestora });
    expect(r.corpo.map((p: { numero: string; status: string }) => `${p.numero}:${p.status}`)).toEqual(['LUM-2026-0033:Recusada', 'LUM-2026-0031:Aprovada']);
    const porCliente = await chamar('/admin/propostas?ordenar=cliente', { token: gestora });
    const nomes = porCliente.corpo.map((p: { cliente: string }) => p.cliente);
    expect(nomes).toEqual([...nomes].sort((a: string, b: string) => a.localeCompare(b, 'pt-BR')));
  });

  it('sem filtro devolve tudo, da mais nova para a mais antiga', async () => {
    const r = await chamar('/admin/propostas', { token: gestora });
    expect(r.corpo).toHaveLength(8);
    expect(r.corpo[0].numero).toBe('LUM-2026-0038');
  });

  it('parâmetros inválidos dão 400 com mensagem clara', async () => {
    expect((await chamar('/admin/propostas?status=Fechada', { token: gestora })).corpo.message).toMatch(/Status inválido: Fechada/);
    expect((await chamar('/admin/propostas?de=31/10/2026', { token: gestora })).status).toBe(400);
    expect((await chamar(`/admin/propostas?de=${dia(1)}&ate=${dia(30)}`, { token: gestora })).corpo.message).toMatch(/depois do fim/);
    expect((await chamar('/admin/propostas?ordenar=senha', { token: gestora })).status).toBe(400);
  });

  it('técnico não acessa a listagem do painel (RNF07)', async () => {
    expect((await chamar('/admin/propostas', { token: carlos })).status).toBe(403);
  });
});

describe('SCRUM-93 — métricas do funil', () => {
  it('taxa de conversão e tempo médio de fechamento a partir das transições de status', async () => {
    const r = await chamar('/admin/metricas', { token: gestora });
    expect(r.status).toBe(200);
    // Seed: 2 aprovadas + 1 recusada, cada uma fechada 2 dias depois de gerada.
    expect(r.corpo.geral).toMatchObject({ total: 8, encerradas: 3, aprovadas: 2, recusadas: 1, tempoMedioFechamentoDias: 2, tempoMedioAteNegociacaoDias: 1 });
    expect(r.corpo.geral.taxaConversao).toBeCloseTo(2 / 3);
    expect(r.corpo.porTecnico.map((t: { nome: string; total: number }) => `${t.nome}:${t.total}`)).toEqual(['Ana Ribeiro:3', 'Carlos Campos:5']);
  });

  it('respeita o período e o técnico, e o dashboard usa a mesma conta', async () => {
    const recorte = await chamar(`/admin/metricas?de=${dia(30)}&tecnico=tec-001`, { token: gestora });
    expect(recorte.corpo.geral).toMatchObject({ total: 2, encerradas: 0, taxaConversao: null, tempoMedioFechamentoDias: null });
    expect(recorte.corpo.porTecnico).toHaveLength(1);
    const resumo = await chamar('/admin/resumo', { token: gestora });
    expect(resumo.corpo.funil.tempoMedioFechamentoDias).toBe(2);
    expect(resumo.corpo.propostas.taxaConversao).toBeCloseTo(2 / 3);
  });
});

describe('SCRUM-95 — uso do plano no app e na web', () => {
  it('o técnico vê o uso da empresa inteira, igual ao painel', async () => {
    const app = await chamar('/sync/plano', { token: carlos });
    const web = await chamar('/admin/plano', { token: gestora });
    expect(app.status).toBe(200);
    expect(app.corpo).toMatchObject({ tipo: 'Freemium', limite: 25, usadas: web.corpo.usadasMes, solicitacaoPendente: false });
    expect(app.corpo.restantes).toBe(25 - app.corpo.usadas);
    expect(Date.parse(app.corpo.reiniciaEm)).toBeGreaterThan(Date.now());
    expect(web.corpo.uso.restantes).toBe(app.corpo.restantes);
  });

  it('sem token = 401', async () => {
    expect((await chamar('/sync/plano')).status).toBe(401);
  });
});

describe('SCRUM-94 — upgrade de plano pelo gestor (cobrança simulada)', () => {
  const pedir = (id: string, em: string) =>
    chamar('/sync/push', {
      token: carlos,
      corpo: {
        idDispositivo: 'celular-carlos',
        operacoes: [{
          idOperacao: idOperacaoDe('SolicitacaoUpgrade', id),
          entidade: 'SolicitacaoUpgrade',
          baseUpdatedAt: null,
          versao: { id, idEmpresa: EMPRESA_DEMO, updatedAt: em, updatedBy: 'tec-001', dados: { id_solicitacao: id, id_usuario_solicitante: 'tec-001', mensagem: 'Acabou o limite', status: 'Pendente', criado_em: em } },
        }],
      },
    });

  it('o pedido do técnico aparece no painel com o nome dele', async () => {
    expect((await pedir('sol-1', new Date().toISOString())).corpo.resultados[0].situacao).toBe('aplicada');
    expect((await chamar('/sync/plano', { token: carlos })).corpo.solicitacaoPendente).toBe(true);
    const plano = await chamar('/admin/plano', { token: gestora });
    expect(plano.corpo.pendentes).toBe(1);
    expect(plano.corpo.solicitacoesUpgrade[0]).toMatchObject({ id_solicitacao: 'sol-1', status: 'Pendente', nomeSolicitante: 'Carlos Campos' });
    expect(plano.corpo.planos.map((p: { tipo: string }) => p.tipo)).toEqual(['Freemium', 'Mensal', 'Anual']);
  });

  it('recusa plano inválido, Freemium e técnico', async () => {
    expect((await chamar('/admin/plano/upgrade', { token: gestora, corpo: { plano: 'Pro' } })).status).toBe(400);
    expect((await chamar('/admin/plano/upgrade', { token: gestora, corpo: { plano: 'Freemium' } })).status).toBe(400);
    expect((await chamar('/admin/plano/upgrade', { token: carlos, corpo: { plano: 'Mensal' } })).status).toBe(403);
  });

  it('contratar o Mensal troca o limite na hora, registra a cobrança simulada e atende o pedido', async () => {
    const r = await chamar('/admin/plano/upgrade', { token: gestora, corpo: { plano: 'Mensal' } });
    expect(r.status).toBe(201);
    expect(r.corpo).toMatchObject({ tipo: 'Mensal', limiteMes: 100, pendentes: 0 });
    expect(r.corpo.uso.restantes).toBe(100 - r.corpo.usadasMes);
    expect(r.corpo.historico[0]).toMatchObject({ planoAnterior: 'Freemium', planoNovo: 'Mensal', valor: 290, ciclo: 'mensal', solicitacoesAtendidas: 1, usuario: 'Juliana Prado' });
    expect(r.corpo.historico[0].referencia).toMatch(/^SIMULADA-\d{8}-[0-9A-F]{8}$/);
    expect(r.corpo.solicitacoesUpgrade[0]).toMatchObject({ status: 'Atendida', resolvido_por: 'ges-001' });
    // O app passa a ver o novo limite.
    expect((await chamar('/sync/plano', { token: carlos })).corpo).toMatchObject({ tipo: 'Mensal', limite: 100, solicitacaoPendente: false });
    // Contratar o mesmo plano de novo não faz sentido.
    expect((await chamar('/admin/plano/upgrade', { token: gestora, corpo: { plano: 'Mensal' } })).status).toBe(409);
  });

  it('o gestor pode recusar um pedido, uma vez só', async () => {
    await pedir('sol-2', new Date().toISOString());
    const r = await chamar('/admin/plano/solicitacoes/sol-2', { token: gestora, corpo: { status: 'Recusada' } });
    expect(r.status).toBe(201);
    expect(r.corpo.solicitacoesUpgrade.find((s: { id_solicitacao: string }) => s.id_solicitacao === 'sol-2').status).toBe('Recusada');
    expect((await chamar('/admin/plano/solicitacoes/sol-2', { token: gestora, corpo: { status: 'Atendida' } })).status).toBe(409);
    expect((await chamar('/admin/plano/solicitacoes/nao-existe', { token: gestora, corpo: { status: 'Recusada' } })).status).toBe(404);
  });

  it('Anual é ilimitado', async () => {
    const r = await chamar('/admin/plano/upgrade', { token: gestora, corpo: { plano: 'Anual' } });
    expect(r.corpo).toMatchObject({ tipo: 'Anual', limiteMes: null });
    expect(r.corpo.uso).toMatchObject({ restantes: null, atingido: false });
    expect(r.corpo.historico).toHaveLength(2);
  });
});
