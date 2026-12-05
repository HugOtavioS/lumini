import * as SecureStore from 'expo-secure-store';

import type { SessaoSalva } from './sessaoSalva';

// Keychain (iOS) / Keystore (Android): o refresh token não fica em texto puro
// no aparelho (RNF05).
const CHAVE = 'lumini.sessao';

export async function carregarSessao(): Promise<SessaoSalva | null> {
  try {
    const texto = await SecureStore.getItemAsync(CHAVE);
    return texto ? (JSON.parse(texto) as SessaoSalva) : null;
  } catch {
    return null;
  }
}

export async function salvarSessao(dados: SessaoSalva): Promise<void> {
  try {
    await SecureStore.setItemAsync(CHAVE, JSON.stringify(dados));
  } catch (erro) {
    console.warn('[sessão] Não foi possível guardar a sessão.', erro);
  }
}

export async function limparSessao(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CHAVE);
  } catch {
    // Nada guardado.
  }
}
