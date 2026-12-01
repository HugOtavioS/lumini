import { medirPoligono, type Ponto3D } from '@lumini/domain';

import type { Orientation, RoofSection } from '@/domain/entities';

// Núcleo da medição do telhado por RA (RF04, passo 4), sem React Native: a cena
// do ViroReact entrega pontos 3D (metros, Y para cima, −Z = frente da câmera
// no início da sessão) e esta camada transforma em seção do telhado com a
// mesma geometria do @lumini/domain usada na calibração (SCRUM-79).
//
// A cena simulada (web, Expo Go, aparelho sem ARCore/ARKit em demonstração)
// gera pontos 3D equivalentes, então os dois caminhos passam pela mesma conta.

export type { Ponto3D };

/** Tipos de acerto que o ARCore/ARKit devolve, do mais confiável para o menos. */
const PRIORIDADE_ACERTO = ['ExistingPlaneUsingExtent', 'ExistingPlane', 'DepthPoint', 'FeaturePoint', 'EstimatedHorizontalPlane'] as const;
export type TipoAcerto = (typeof PRIORIDADE_ACERTO)[number];

export interface AcertoRA {
  type: string;
  transform: { position: readonly number[] };
}

export interface Mira {
  ponto: Ponto3D;
  tipo: TipoAcerto;
  /** Plano detectado (estável) ou estimativa (ponto solto / plano estimado). */
  confiavel: boolean;
}

/** Escolhe o melhor acerto do hit test no centro da tela; `null` se não acertou nada. */
export function escolherMira(acertos: readonly AcertoRA[] | null | undefined): Mira | null {
  if (!acertos || acertos.length === 0) return null;
  for (const tipo of PRIORIDADE_ACERTO) {
    const a = acertos.find((x) => x.type === tipo);
    const p = a?.transform?.position;
    if (p && p.length >= 3 && p.slice(0, 3).every((n) => Number.isFinite(n))) {
      return { ponto: { x: p[0]!, y: p[1]!, z: p[2]! }, tipo, confiavel: tipo === 'ExistingPlaneUsingExtent' || tipo === 'ExistingPlane' || tipo === 'DepthPoint' };
    }
  }
  return null;
}

export const distancia = (a: Ponto3D, b: Ponto3D) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Vértices mais próximos que isso viram toque duplo, não canto do telhado. */
export const DISTANCIA_MINIMA_VERTICE_M = 0.2;
export const MAX_VERTICES_SECAO = 12;
/** Acima disso os vértices não estão no mesmo plano: provável marcação errada (RF04, 6.1). */
export const DESVIO_PLANARIDADE_ALERTA_M = 0.15;
/** Abaixo disso o telhado é praticamente plano: a orientação não importa. */
export const INCLINACAO_PLANA_GRAUS = 3;

/** Pode marcar este vértice? Devolve o motivo quando não pode. */
export function validarNovoVertice(vertices: readonly Ponto3D[], novo: Ponto3D): string | null {
  if (vertices.length >= MAX_VERTICES_SECAO) return `Uma seção aceita até ${MAX_VERTICES_SECAO} vértices.`;
  const perto = vertices.find((v) => distancia(v, novo) < DISTANCIA_MINIMA_VERTICE_M);
  if (perto) return 'Este ponto está muito perto de um vértice já marcado. Mire em outro canto do telhado.';
  return null;
}

export interface SecaoMedida {
  secao: Omit<RoofSection, 'id'>;
  azimuteGraus: number | null;
  ladosM: number[];
  perimetroM: number;
  desvioPlanaridadeM: number;
  /** Sem bússola (ou ela falhou) num telhado inclinado: o técnico escolhe a orientação. */
  orientacaoManual: boolean;
  avisos: string[];
}

/**
 * Converte os vértices marcados em seção do telhado (área real no plano
 * inclinado, inclinação e orientação). `rumoInicialGraus` é para onde a
 * câmera apontava (Norte = 0) quando a sessão começou; no iOS com
 * `worldAlignment="GravityAndHeading"` o −Z já é o Norte, então vale 0.
 *
 * @throws ErroValidacao com menos de 3 vértices ou pontos alinhados.
 */
export function medirSecao(vertices: readonly Ponto3D[], rumoInicialGraus?: number | null): SecaoMedida {
  const m = medirPoligono(vertices, rumoInicialGraus == null ? {} : { rumoInicialGraus });
  const avisos: string[] = [];
  if (m.desvioPlanaridadeM > DESVIO_PLANARIDADE_ALERTA_M) {
    avisos.push(`Os cantos marcados não estão no mesmo plano (desvio de ${Math.round(m.desvioPlanaridadeM * 100)} cm). Confira se todos são da mesma água do telhado ou refaça a captura.`);
  }
  const plano = m.inclinacaoGraus < INCLINACAO_PLANA_GRAUS;
  // Telhado plano: orientação indiferente; usa Norte, a melhor no hemisfério sul.
  const orientacao: Orientation | null = plano ? 'N' : m.orientacao;
  if (!orientacao) avisos.push('A bússola não respondeu: escolha para onde esta água do telhado está voltada.');
  return {
    secao: {
      areaM2: Math.round(m.areaM2 * 10) / 10,
      inclinationDeg: Math.round(m.inclinacaoGraus),
      orientation: orientacao ?? 'N',
    },
    azimuteGraus: plano ? null : m.azimuteGraus,
    ladosM: m.ladosM,
    perimetroM: m.perimetroM,
    desvioPlanaridadeM: m.desvioPlanaridadeM,
    orientacaoManual: !orientacao,
    avisos,
  };
}

/** Comprimento de cada lado (m) enquanto a seção ainda está aberta. */
export function ladosAbertos(vertices: readonly Ponto3D[], fechada: boolean): number[] {
  const n = vertices.length;
  const lados = vertices.slice(0, fechada ? n : n - 1).map((v, i) => distancia(v, vertices[(i + 1) % n]!));
  return lados.map((l) => Math.round(l * 100) / 100);
}

const RAD = Math.PI / 180;
const GRAU = 180 / Math.PI;
const norm360 = (g: number) => ((g % 360) + 360) % 360;

/** Abaixo disso o eixo de cima do aparelho está quase vertical e o rumo do Android não vale. */
const HORIZONTAL_MINIMA_EIXO_Y = Math.sin(15 * RAD);

/**
 * Rumo (Norte = 0) da direção −Z da cena, a partir de uma leitura da bússola do
 * Android. O Android mede o azimute do eixo Y do aparelho (a borda de cima),
 * que é o vetor `up` da câmera na cena; comparar os dois dá o rumo da cena em
 * qualquer inclinação do celular. `null` com o aparelho quase em pé (o azimute
 * do eixo Y fica indefinido).
 */
export function estimarRumoInicial(rumoEixoYGraus: number, upCamera: Ponto3D): number | null {
  const horizontal = Math.hypot(upCamera.x, upCamera.z);
  if (!Number.isFinite(rumoEixoYGraus) || horizontal < HORIZONTAL_MINIMA_EIXO_Y) return null;
  // Mesmo sentido do @lumini/domain: −Z = frente (rumo inicial), +X = rumo + 90°.
  const anguloNaCena = Math.atan2(upCamera.x, -upCamera.z) * GRAU;
  return norm360(rumoEixoYGraus - anguloNaCena);
}

/** Média de ângulos (0° e 359° dão 359,5°, não 179,5°). */
export function mediaCircular(angulos: readonly number[]): number | null {
  if (angulos.length === 0) return null;
  const s = angulos.reduce((t, a) => t + Math.sin(a * RAD), 0);
  const c = angulos.reduce((t, a) => t + Math.cos(a * RAD), 0);
  if (Math.hypot(s, c) < 1e-9) return null;
  return norm360(Math.atan2(s, c) * GRAU);
}

const AZIMUTE: Record<Orientation, number> ={ N: 0, NE: 45, L: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315 };

/**
 * Vértices 3D de uma água retangular para a cena simulada: largura × comprimento
 * no plano inclinado, voltada para `orientacao`, com −Z = Norte (rumo 0).
 */
export function verticesSimulados(larguraM: number, comprimentoM: number, inclinacaoGraus: number, orientacao: Orientation): Ponto3D[] {
  const t = AZIMUTE[orientacao] * RAD;
  const i = inclinacaoGraus * RAD;
  // r: horizontal, ao longo da beirada; u: subindo a água (oposto ao lado para onde ela olha).
  const r = { x: Math.cos(t), y: 0, z: Math.sin(t) };
  const u = { x: -Math.sin(t) * Math.cos(i), y: Math.sin(i), z: Math.cos(t) * Math.cos(i) };
  const p = (a: number, b: number): Ponto3D => ({ x: a * r.x + b * u.x, y: 1 + a * r.y + b * u.y, z: -3 + a * r.z + b * u.z });
  return [p(0, 0), p(larguraM, 0), p(larguraM, comprimentoM), p(0, comprimentoM)];
}
