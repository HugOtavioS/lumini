/**
 * teste-carga.ts — SCRUM-110 / RNF08: teste de carga básico da sincronização.
 *
 * Simula técnicos sincronizando ao mesmo tempo (pico do fim do dia): cada
 * usuário virtual faz login e repete o ciclo do app — push de uma proposta
 * nova (Cliente, Instalação, Proposta) seguido de pull. Mede a vazão e a
 * latência (p50/p95/p99) com 1 usuário (linha de base) e com N usuários, e
 * confere a métrica do RNF08: degradação do p95 ≤ 2× a de baixa carga.
 *
 * Uso:
 *   npm run carga -w @lumini/api                       # sobe uma API local (SQLite) só para o teste
 *   API_URL=https://lumini.exemplo.com/api npm run carga -w @lumini/api
 *
 * Variáveis: USUARIOS (padrão 30), DURACAO_S (padrão 20), PAUSA_MS entre ciclos de
 * cada técnico (padrão 0 = estresse contínuo), EMAIL e SENHA do técnico.
 * Contra uma API real, a limitação de uso (SCRUM-32) conta por usuário: use um
 * ambiente de homologação com LIMITE_REQ_MINUTO=0, senão aparecerão 429.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { lerConfig } from '../src/config';
import { criarApp } from '../src/criarApp';
import { EMPRESA_DEMO, SENHA_DEMO } from '../src/db/seed';

const USUARIOS = Number(process.env.USUARIOS) || 30;
const DURACAO_S = Number(process.env.DURACAO_S) || 20;
const PAUSA_MS = Number(process.env.PAUSA_MS) || 0;
const EMAIL = process.env.EMAIL ?? 'carlos@lumini.com';
const SENHA = process.env.SENHA ?? SENHA_DEMO;
const ID_TECNICO = process.env.ID_TECNICO ?? 'tec-001';
const ID_EMPRESA = process.env.ID_EMPRESA ?? EMPRESA_DEMO;

interface Medicao {
  latenciasMs: number[];
  status: Map<number, number>;
  ciclos: number;
}

async function pedir(url: string, caminho: string, token: string | null, corpo?: unknown): Promise<{ status: number; json: unknown }> {
  const r = await fetch(`${url}${caminho}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });
  const texto = await r.text();
  let json: unknown = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    json = null;
  }
  return { status: r.status, json };
}

async function entrar(url: string): Promise<string> {
  const r = await fetch(`${url}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
    body: JSON.stringify({ email: EMAIL, senha: SENHA }),
  });
  if (!r.ok) throw new Error(`Login falhou (HTTP ${r.status}). Confira EMAIL/SENHA.`);
  return ((await r.json()) as { tokenAcesso: string }).tokenAcesso;
}

/** Mesmo formato que o app envia (apps/mobile/src/data/sync/registros.ts). */
function operacoes(id: string) {
  const em = new Date().toISOString();
  const v = (idRegistro: string, dados: Record<string, unknown>) => ({ id: idRegistro, idEmpresa: ID_EMPRESA, updatedAt: em, updatedBy: ID_TECNICO, dados });
  const versoes = [
    ['Cliente', v(`cli-${id}`, { id_cliente: `cli-${id}`, id_usuario_responsavel: ID_TECNICO, nome_razao_social: 'Cliente da carga', contato_whatsapp: null, contato_email: null })],
    ['Instalacao', v(`ins-${id}`, { id_instalacao: `ins-${id}`, id_cliente: `cli-${id}`, cidade: 'Goiânia', estado: 'GO', tarifa_kwh: 0.85, consumo_mensal_kwh: 450 })],
    ['Proposta', v(id, { id_proposta: id, id_instalacao: `ins-${id}`, id_usuario_responsavel: ID_TECNICO, numero_proposta: `CARGA-${id}`, numero_versao: 1, status_proposta: 'Gerada', potencia_kwp: 3.85, valor_total: 21000, data_geracao: em, itens: [] })],
  ] as const;
  return versoes.map(([entidade, versao]) => ({ idOperacao: `${entidade}:${versao.id}`, entidade, baseUpdatedAt: null, versao }));
}

async function usuarioVirtual(url: string, indice: number, ate: number, m: Medicao): Promise<void> {
  const token = await entrar(url);
  let n = 0;
  // Como o app: o primeiro pull baixa a carteira; os seguintes só o que mudou desde o cursor.
  let cursor: unknown = null;
  while (Date.now() < ate) {
    n += 1;
    const id = `carga-${process.pid}-${indice}-${n}`;
    for (const [caminho, corpo] of [
      ['/sync/push', { idDispositivo: `carga-${indice}`, operacoes: operacoes(id) }],
      ['/sync/pull', { cursor }],
    ] as const) {
      const inicio = performance.now();
      let status = 0;
      try {
        const r = await pedir(url, caminho, token, corpo);
        status = r.status;
        if (caminho === '/sync/pull' && r.json && typeof r.json === 'object' && 'cursor' in r.json) cursor = r.json.cursor;
      } catch {
        status = 0; // falha de rede
      }
      m.latenciasMs.push(performance.now() - inicio);
      m.status.set(status, (m.status.get(status) ?? 0) + 1);
    }
    m.ciclos += 1;
    if (PAUSA_MS > 0) await new Promise((resolve) => setTimeout(resolve, PAUSA_MS));
  }
}

function percentil(valores: number[], p: number): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.floor((p / 100) * ordenados.length))]!;
}

async function rodada(url: string, usuarios: number, duracaoS: number) {
  const m: Medicao = { latenciasMs: [], status: new Map(), ciclos: 0 };
  const ate = Date.now() + duracaoS * 1000;
  await Promise.all(Array.from({ length: usuarios }, (_, i) => usuarioVirtual(url, i, ate, m)));
  const total = m.latenciasMs.length;
  const erros = [...m.status].filter(([s]) => s === 0 || s >= 400).reduce((soma, [, q]) => soma + q, 0);
  return {
    usuarios,
    requisicoes: total,
    porSegundo: Math.round(total / duracaoS),
    p50: Math.round(percentil(m.latenciasMs, 50)),
    p95: Math.round(percentil(m.latenciasMs, 95)),
    p99: Math.round(percentil(m.latenciasMs, 99)),
    erros,
    status: Object.fromEntries(m.status),
  };
}

async function principal(): Promise<void> {
  let url = process.env.API_URL?.trim().replace(/\/+$/, '') ?? '';
  let encerrar = async () => {};
  if (!url) {
    // API local descartável, com SQLite e sem limitação de uso.
    const pasta = mkdtempSync(join(tmpdir(), 'lumini-carga-'));
    const cfg = lerConfig({ LIMITE_REQ_MINUTO: '0', LIMITE_TENTATIVAS_LOGIN: '1000' });
    const app = await criarApp({ ...cfg, caminhoBanco: join(pasta, 'lumini.db'), urlBanco: null, segredoJwt: 'carga' }, false);
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()).replace('[::1]', '127.0.0.1');
    encerrar = async () => {
      await app.close();
      rmSync(pasta, { recursive: true, force: true });
    };
  }
  console.log(`Teste de carga em ${url} — ${USUARIOS} usuários por ${DURACAO_S}s (push + pull por ciclo, pausa de ${PAUSA_MS} ms)\n`);
  try {
    const base = await rodada(url, 1, Math.max(5, Math.round(DURACAO_S / 2)));
    const pico = await rodada(url, USUARIOS, DURACAO_S);
    console.table([base, pico].map(({ status, ...r }) => ({ ...r, status: JSON.stringify(status) })));
    const degradacao = base.p95 > 0 ? pico.p95 / base.p95 : 0;
    const ok = degradacao <= 2 && pico.erros === 0;
    console.log(`\nRNF08: p95 com ${USUARIOS} usuários = ${pico.p95} ms; com 1 usuário = ${base.p95} ms (${degradacao.toFixed(2)}×). Erros: ${pico.erros}.`);
    console.log(ok ? 'RESULTADO: dentro da meta (≤ 2× e sem erros).' : 'RESULTADO: fora da meta — veja os números acima.');
    process.exitCode = ok ? 0 : 1;
  } finally {
    await encerrar();
  }
}

principal().catch((erro) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exitCode = 1;
});
