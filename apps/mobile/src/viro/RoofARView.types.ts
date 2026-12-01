import type { Mira, Ponto3D } from './medicaoRA';

export type EstadoRastreamento = 'iniciando' | 'normal' | 'limitado' | 'indisponivel';

/** Contrato entre a tela de medição e a cena de RA (boundary do módulo `viro/`). */
export interface RoofARViewProps {
  /** Vértices já marcados na seção atual (metros, coordenadas da cena). */
  vertices: Ponto3D[];
  fechada: boolean;
  /** Seções já confirmadas, desenhadas mais apagadas. */
  secoesAnteriores: Ponto3D[][];
  /** Ponto onde o centro da câmera está acertando uma superfície. */
  mira: Mira | null;
  /** Mira e o eixo de cima do aparelho na cena (para cruzar com a bússola do Android). */
  onMira: (mira: Mira | null, upCamera: Ponto3D) => void;
  onRastreamento: (estado: EstadoRastreamento, motivo: string | null) => void;
}
