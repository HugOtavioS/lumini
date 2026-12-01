// Versão para a web (e para os testes): não existe ViroReact aqui. O Metro usa
// `viroNativo.native.ts` no Android/iOS. Os dois arquivos exportam a mesma API.

export interface SuporteRA {
  suportado: boolean;
  /** Por que a RA não está disponível (mostrado ao técnico). */
  motivo?: string;
  /** Biblioteca nativa ausente (Expo Go ou web): a tela usa a cena simulada. */
  semModuloNativo?: boolean;
}

/** O ViroReact nativo está nesta build? */
export const viroNativoPresente = (): boolean => false;

export async function verificarSuporteRA(): Promise<SuporteRA> {
  return { suportado: false, semModuloNativo: true, motivo: 'A Realidade Aumentada só roda no app instalado (Android com ARCore ou iPhone com ARKit).' };
}

/** Pede a permissão de câmera (RF04, passo 1). */
export async function pedirPermissaoCamera(): Promise<boolean> {
  return false;
}
