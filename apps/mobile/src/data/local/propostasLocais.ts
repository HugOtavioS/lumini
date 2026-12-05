import type { BancoSql } from '@lumini/sync';

import type { Migracao } from '@/data/database/migracoes';
import type { Proposal } from '@/domain/entities';

// Histórico de propostas gravado no SQLite do aparelho (RF13 / RF15): o app
// fechado — ou reaberto sem internet — não perde as propostas, inclusive as
// que ainda não foram sincronizadas. Cada proposta é guardada inteira, como o
// app a usa; o contrato de sincronização continua sendo montado por
// registros.ts na hora do envio.

export const migracaoPropostaLocal: Migracao = {
  versao: 2026112401,
  nome: 'proposta_local',
  up: [
    `CREATE TABLE IF NOT EXISTS proposta_local (
      id_proposta TEXT PRIMARY KEY NOT NULL,
      id_usuario  TEXT NOT NULL,
      dados       TEXT NOT NULL,
      sync_status TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS ix_proposta_local_usuario ON proposta_local (id_usuario, updated_at)',
  ],
  down: ['DROP TABLE IF EXISTS proposta_local'],
};

export async function listarPropostasLocais(banco: BancoSql, idUsuario: string): Promise<Proposal[]> {
  const linhas = await banco.consultar<{ dados: string }>(
    'SELECT dados FROM proposta_local WHERE id_usuario = ? ORDER BY updated_at DESC',
    [idUsuario],
  );
  const propostas: Proposal[] = [];
  for (const { dados } of linhas) {
    try {
      propostas.push(JSON.parse(dados) as Proposal);
    } catch {
      // Linha corrompida não derruba o histórico.
    }
  }
  return propostas;
}

/** Grava (insere ou atualiza) as propostas do técnico numa transação. */
export async function salvarPropostasLocais(banco: BancoSql, idUsuario: string, propostas: readonly Proposal[]): Promise<void> {
  if (propostas.length === 0) return;
  await banco.emTransacao(async () => {
    for (const p of propostas) {
      await banco.executar(
        `INSERT INTO proposta_local (id_proposta, id_usuario, dados, sync_status, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (id_proposta) DO UPDATE SET dados = excluded.dados, sync_status = excluded.sync_status, updated_at = excluded.updated_at`,
        [p.id, idUsuario, JSON.stringify(p), p.syncStatus, p.updatedAt],
      );
    }
  });
}

/**
 * Junta o histórico do servidor com o do aparelho. O que ainda não foi
 * sincronizado (criado ou editado offline) prevalece sobre a cópia do
 * servidor; o resto vem do servidor, que pode ter mudanças do gestor.
 */
export function mesclarComServidor(locais: readonly Proposal[], doServidor: readonly Proposal[]): Proposal[] {
  const pendentes = new Map(locais.filter((p) => p.syncStatus !== 'sincronizado').map((p) => [p.id, p]));
  const resultado = doServidor.map((p) => pendentes.get(p.id) ?? p);
  const noServidor = new Set(doServidor.map((p) => p.id));
  for (const p of pendentes.values()) if (!noServidor.has(p.id)) resultado.push(p);
  return resultado.sort((a, b) => (b.generatedAt ?? b.createdAt).localeCompare(a.generatedAt ?? a.createdAt));
}
