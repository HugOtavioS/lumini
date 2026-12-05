import type { SessaoApi } from '@/data/api/luminiApi';
import type { Technician } from '@/domain/entities';

// Sessão guardada para reabrir o app sem internet (RF01: "sessão em cache";
// subfluxo 3.1 "Lembrar-me"). No aparelho fica no armazenamento seguro do
// sistema (Keychain/Keystore, sessaoSalva.native.ts). No preview web não é
// guardada: recarregar a página volta ao login.

export interface SessaoSalva {
  /** null no modo de demonstração (sem API). */
  sessao: SessaoApi | null;
  technician: Technician;
}

export async function carregarSessao(): Promise<SessaoSalva | null> {
  return null;
}

export async function salvarSessao(_dados: SessaoSalva): Promise<void> {}

export async function limparSessao(): Promise<void> {}
