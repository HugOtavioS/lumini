import type { RoofARViewProps } from './RoofARView.types';

export type { EstadoRastreamento, RoofARViewProps } from './RoofARView.types';

// Web/testes: não há câmera de RA. O Metro usa `RoofARView.native.tsx` no
// Android/iOS; a tela só monta este componente quando o modo é "nativo".
export function RoofARView(_props: RoofARViewProps): null {
  return null;
}
