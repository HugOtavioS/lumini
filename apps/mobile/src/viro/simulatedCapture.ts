import type { Orientation } from '@/domain/entities';
import type { ScenePoint } from './ARMeasurementScene';
import { verticesSimulados, type Ponto3D } from './medicaoRA';

// Capturas simuladas (web, Expo Go): cada seção do telhado tem 4 vértices na
// ilustração e os pontos 3D equivalentes que a RA real entregaria. A cena
// simulada é alinhada ao Norte (rumo inicial 0), então a área, a inclinação e a
// orientação saem do mesmo `medirSecao` da câmera de verdade.
export interface SimulatedSection {
  points: ScenePoint[];
  edgeLengths: number[];
  inclinationDeg: number;
  orientation: Orientation;
  /** Vértices na cena 3D (metros), na mesma ordem de `points`. */
  vertices3d: Ponto3D[];
}

function secao(points: ScenePoint[], edgeLengths: number[], inclinationDeg: number, orientation: Orientation): SimulatedSection {
  const [a = 0, b = 0, c = 0, d = 0] = edgeLengths;
  return { points, edgeLengths, inclinationDeg, orientation, vertices3d: verticesSimulados((a + c) / 2, (b + d) / 2, inclinationDeg, orientation) };
}

export const simulatedSections: SimulatedSection[] = [
  secao([{ x: 8, y: 400 }, { x: 214, y: 334 }, { x: 300, y: 545 }, { x: 70, y: 588 }], [8.5, 5.3, 8.5, 5.3], 15, 'N'),
  secao([{ x: 262, y: 322 }, { x: 382, y: 292 }, { x: 382, y: 452 }, { x: 322, y: 490 }], [5.0, 4.2, 3.1, 4.4], 12, 'L'),
];

/** Área aproximada do quadrilátero a partir dos lados opostos médios. */
export function sectionArea(edgeLengths: number[]): number {
  const [a = 0, b = 0, c = 0, d = 0] = edgeLengths;
  return ((a + c) / 2) * ((b + d) / 2);
}
