import { describe, expect, it } from 'vitest';

import { calcularUsoPlano, descreverUsoPlano, ehTipoPlano, inicioDoMesUtc, PLANOS } from './usoPlano';

const agora = new Date('2026-11-20T15:00:00.000Z');

describe('calcularUsoPlano (SCRUM-95, RN05/D11)', () => {
  it('Freemium: mostra usadas, restantes e quando o contador zera', () => {
    const uso = calcularUsoPlano({ usadas: 18, limite: 25, agora });
    expect(uso).toMatchObject({ usadas: 18, limite: 25, restantes: 7, atingido: false, perto: false, excedentes: 0 });
    expect(uso.reiniciaEm).toBe('2026-12-01T00:00:00.000Z');
    expect(uso.diasParaReiniciar).toBe(11);
    expect(descreverUsoPlano(uso)).toBe('18 de 25 usadas · restam 7');
  });

  it('avisa a partir de 80% e bloqueia ao atingir o limite', () => {
    expect(calcularUsoPlano({ usadas: 20, limite: 25, agora }).perto).toBe(true);
    const cheio = calcularUsoPlano({ usadas: 25, limite: 25, agora });
    expect(cheio).toMatchObject({ restantes: 0, atingido: true, fracaoUsada: 1 });
    expect(descreverUsoPlano(cheio)).toBe('25 de 25 usadas · limite atingido');
    expect(descreverUsoPlano(calcularUsoPlano({ usadas: 24, limite: 25, agora }))).toBe('24 de 25 usadas · resta 1');
  });

  it('propostas geradas offline acima do limite aparecem como excedentes, sem restante negativo', () => {
    expect(calcularUsoPlano({ usadas: 28, limite: 25, agora })).toMatchObject({ restantes: 0, excedentes: 3, fracaoUsada: 1 });
  });

  it('plano ilimitado não tem restante nem bloqueio', () => {
    const uso = calcularUsoPlano({ usadas: 140, limite: null, agora });
    expect(uso).toMatchObject({ restantes: null, atingido: false, perto: false, fracaoUsada: 0 });
    expect(descreverUsoPlano(uso)).toBe('140 propostas geradas no mês · plano ilimitado');
  });

  it('valores inválidos viram zero', () => {
    expect(calcularUsoPlano({ usadas: Number.NaN, limite: 25, agora }).usadas).toBe(0);
    expect(calcularUsoPlano({ usadas: -3, limite: 25, agora }).restantes).toBe(25);
  });

  it('mês em UTC, igual à contagem da API', () => {
    expect(inicioDoMesUtc(new Date('2026-12-01T01:00:00.000Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});

describe('PLANOS', () => {
  it('Freemium = 25/mês por empresa; Anual é ilimitado', () => {
    expect(PLANOS.Freemium.limitePropostasMes).toBe(25);
    expect(PLANOS.Mensal.limitePropostasMes).toBe(100);
    expect(PLANOS.Anual.limitePropostasMes).toBeNull();
    expect(ehTipoPlano('Mensal')).toBe(true);
    expect(ehTipoPlano('Pro')).toBe(false);
  });
});
