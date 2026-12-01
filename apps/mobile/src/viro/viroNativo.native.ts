import { NativeModules, Platform } from 'react-native';

import type { SuporteRA } from './viroNativo';

export type { SuporteRA };

// Ponte com o ViroReact (@reactvision/react-viro) no Android/iOS. A biblioteca
// só é carregada se os módulos nativos estiverem na build: no Expo Go eles não
// existem (o ViroReact exige development build — Stacks Mobile, 2.4) e o app
// cai na cena simulada em vez de quebrar.

type Viro = typeof import('@reactvision/react-viro');

/** O ViroReact nativo está nesta build? (Expo Go: não.) */
export function viroNativoPresente(): boolean {
  return Platform.OS === 'ios' ? Boolean(NativeModules.VRTARUtils) : Boolean(NativeModules.VRTARSceneNavigatorModule);
}

let viro: Viro | null | undefined;
/** Carrega o ViroReact sob demanda (é pesado e só a tela de medição usa). */
export function carregarViro(): Viro | null {
  if (viro !== undefined) return viro;
  if (!viroNativoPresente()) return (viro = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    viro = require('@reactvision/react-viro') as Viro;
  } catch (erro) {
    console.warn('[RA] ViroReact não carregou.', erro);
    viro = null;
  }
  return viro;
}

let cache: Promise<SuporteRA> | null = null;

/**
 * RF19 / RNF09: o aparelho tem ARCore/ARKit? Verificação inconclusiva conta
 * como "não" (RF19, 1a: Modo Leve por padrão). O resultado fica em cache.
 */
export function verificarSuporteRA(): Promise<SuporteRA> {
  cache ??= (async (): Promise<SuporteRA> => {
    const v = carregarViro();
    if (!v) return { suportado: false, semModuloNativo: true, motivo: 'Esta build não inclui o módulo de Realidade Aumentada (Expo Go). Use o development build.' };
    try {
      const r = await Promise.race([
        v.isARSupportedOnDevice(),
        new Promise<never>((_, rejeitar) => setTimeout(() => rejeitar(new Error('tempo esgotado')), 8000)),
      ]);
      return r.isARSupported
        ? { suportado: true }
        : { suportado: false, motivo: Platform.OS === 'ios' ? 'Este iPhone não tem ARKit.' : 'Este aparelho não é compatível com o ARCore.' };
    } catch (erro) {
      const texto = erro instanceof Error ? erro.message : String(erro);
      // Android: UNSUPPORTED_DEVICE_NOT_CAPABLE, UNKNOWN, TRANSIENT, …
      return { suportado: false, motivo: `Não foi possível confirmar o suporte a RA (${texto}). Usando o Modo Leve.` };
    }
  })();
  return cache;
}

/** Pede a permissão de câmera (RF04, passo 1; 1a se negada). */
export async function pedirPermissaoCamera(): Promise<boolean> {
  const v = carregarViro();
  if (!v) return false;
  try {
    const r = await v.requestRequiredPermissions(['camera']);
    return r.camera !== false;
  } catch {
    return false;
  }
}
