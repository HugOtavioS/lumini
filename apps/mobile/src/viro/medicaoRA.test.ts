import { describe, expect, it } from 'vitest';

import { escolherMira, estimarRumoInicial, ladosAbertos, mediaCircular, medirSecao, validarNovoVertice, verticesSimulados } from './medicaoRA';

describe('medição do telhado por RA (RF04)', () => {
  it('água de 8 × 5 m, 20°, voltada para o Norte', () => {
    const r = medirSecao(verticesSimulados(8, 5, 20, 'N'), 0);
    expect(r.secao).toEqual({ areaM2: 40, inclinationDeg: 20, orientation: 'N' });
    expect(r.azimuteGraus).toBeCloseTo(0, 0);
    expect(r.ladosM).toEqual([8, 5, 8, 5]);
    expect(r.avisos).toEqual([]);
  });

  it('orientação vem do rumo da câmera no início da sessão (bússola)', () => {
    // Água voltada para o Leste da cena; se a câmera começou olhando para o Sul (180°), ela olha para o Oeste.
    const vertices = verticesSimulados(6, 4, 15, 'L');
    expect(medirSecao(vertices, 0).secao.orientation).toBe('L');
    expect(medirSecao(vertices, 180).secao.orientation).toBe('O');
    expect(medirSecao(vertices, 45).secao.orientation).toBe('SE');
  });

  it('sem bússola num telhado inclinado, pede a orientação ao técnico', () => {
    const r = medirSecao(verticesSimulados(6, 4, 15, 'NE'), null);
    expect(r.orientacaoManual).toBe(true);
    expect(r.avisos.join(' ')).toMatch(/escolha para onde/);
  });

  it('laje plana: orientação indiferente (Norte) mesmo sem bússola', () => {
    const r = medirSecao(verticesSimulados(10, 10, 0, 'S'), null);
    expect(r.secao).toMatchObject({ areaM2: 100, inclinationDeg: 0, orientation: 'N' });
    expect(r.orientacaoManual).toBe(false);
  });

  it('avisa quando os cantos não estão no mesmo plano', () => {
    const v = verticesSimulados(8, 5, 20, 'N');
    // 1 m fora do plano num quadrilátero ≈ 25 cm de cada canto até o plano médio.
    v[2] = { ...v[2]!, y: v[2]!.y + 1 };
    expect(medirSecao(v, 0).avisos[0]).toMatch(/mesmo plano/);
  });

  it('recusa menos de 3 vértices e pontos alinhados', () => {
    expect(() => medirSecao([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], 0)).toThrow(/3 vértices/);
    expect(() => medirSecao([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }], 0)).toThrow(/alinhados/);
  });

  it('não aceita vértice em cima de outro', () => {
    const v = [{ x: 0, y: 0, z: 0 }];
    expect(validarNovoVertice(v, { x: 0.05, y: 0, z: 0.05 })).toMatch(/muito perto/);
    expect(validarNovoVertice(v, { x: 1, y: 0, z: 0 })).toBeNull();
  });

  it('lados da seção aberta e fechada', () => {
    const v = verticesSimulados(8, 5, 0, 'N');
    expect(ladosAbertos(v.slice(0, 3), false)).toEqual([8, 5]);
    expect(ladosAbertos(v, true)).toEqual([8, 5, 8, 5]);
  });
});

describe('rumo da cena pela bússola do Android', () => {
  it('celular deitado, borda de cima para a frente da cena (−Z): rumo da cena = rumo da bússola', () => {
    expect(estimarRumoInicial(30, { x: 0, y: 0, z: -1 })).toBeCloseTo(30);
  });

  it('celular inclinado para trás (olhando o telhado de baixo): borda de cima aponta para o técnico', () => {
    // O eixo Y vai para +Z (trás) e a bússola lê 210°: a frente da cena (−Z) é 30°.
    expect(estimarRumoInicial(210, { x: 0, y: 0.8, z: 0.6 })).toBeCloseTo(30);
  });

  it('borda de cima para a direita da cena (+X = rumo + 90°)', () => {
    expect(estimarRumoInicial(100, { x: 0.5, y: 0.8, z: 0 })).toBeCloseTo(10);
  });

  it('celular em pé: sem leitura', () => {
    expect(estimarRumoInicial(90, { x: 0.05, y: 0.99, z: 0.05 })).toBeNull();
  });

  it('média circular de ângulos em volta do Norte', () => {
    expect(mediaCircular([350, 10])).toBeCloseTo(0);
    expect(mediaCircular([359, 1, 0])).toBeCloseTo(0);
    expect(mediaCircular([80, 100])).toBeCloseTo(90);
    expect(mediaCircular([])).toBeNull();
  });
});

describe('escolherMira (hit test no centro da câmera)', () => {
  const acerto = (type: string, x: number) => ({ type, transform: { position: [x, 0, -2] } });

  it('prefere plano detectado a ponto solto', () => {
    expect(escolherMira([acerto('FeaturePoint', 1), acerto('ExistingPlaneUsingExtent', 2)])).toEqual({ ponto: { x: 2, y: 0, z: -2 }, tipo: 'ExistingPlaneUsingExtent', confiavel: true });
    expect(escolherMira([acerto('FeaturePoint', 1)])?.confiavel).toBe(false);
  });

  it('nada acertado ou posição inválida = sem mira', () => {
    expect(escolherMira([])).toBeNull();
    expect(escolherMira(undefined)).toBeNull();
    expect(escolherMira([{ type: 'ExistingPlane', transform: { position: [Number.NaN, 0, 0] } }])).toBeNull();
  });
});
