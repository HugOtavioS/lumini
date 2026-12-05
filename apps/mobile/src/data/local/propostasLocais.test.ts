import { describe, expect, it } from 'vitest';

import { executarMigracoes } from '@/data/database/migracoes';
import { bancoEmMemoria } from '@/data/database/testing';
import { seedProposals } from '@/data/mock/proposals';
import type { Proposal } from '@/domain/entities';
import { listarPropostasLocais, mesclarComServidor, salvarPropostasLocais } from './propostasLocais';

const base = seedProposals[0]!;
const proposta = (id: string, patch: Partial<Proposal> = {}): Proposal => ({ ...base, id, ...patch });

describe('propostas no SQLite do aparelho (RF13 / RF15)', () => {
  it('grava, relê e atualiza sem duplicar', async () => {
    const banco = bancoEmMemoria();
    await executarMigracoes(banco);
    await salvarPropostasLocais(banco, 'tec-001', [proposta('a', { syncStatus: 'pendente' }), proposta('b')]);
    await salvarPropostasLocais(banco, 'tec-001', [proposta('a', { syncStatus: 'sincronizado' })]);
    const lidas = await listarPropostasLocais(banco, 'tec-001');
    expect(lidas.map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(lidas.find((p) => p.id === 'a')!.syncStatus).toBe('sincronizado');
    expect(lidas[0]).toMatchObject({ client: base.client, pricing: base.pricing });
  });

  it('separa o histórico por técnico', async () => {
    const banco = bancoEmMemoria();
    await executarMigracoes(banco);
    await salvarPropostasLocais(banco, 'tec-001', [proposta('a')]);
    await salvarPropostasLocais(banco, 'tec-002', [proposta('z')]);
    expect((await listarPropostasLocais(banco, 'tec-002')).map((p) => p.id)).toEqual(['z']);
  });

  it('na mescla, o que não foi sincronizado vence a cópia do servidor', () => {
    const locais = [
      proposta('offline', { syncStatus: 'pendente' }),
      proposta('editada', { syncStatus: 'erro', validityDays: 30 }),
      proposta('antiga', { syncStatus: 'sincronizado', validityDays: 7 }),
    ];
    const servidor = [proposta('editada', { syncStatus: 'sincronizado', validityDays: 15 }), proposta('antiga', { syncStatus: 'sincronizado', validityDays: 20 })];
    const r = mesclarComServidor(locais, servidor);
    expect(r.map((p) => p.id).sort()).toEqual(['antiga', 'editada', 'offline']);
    expect(r.find((p) => p.id === 'editada')!.validityDays).toBe(30);
    expect(r.find((p) => p.id === 'antiga')!.validityDays).toBe(20);
  });
});
