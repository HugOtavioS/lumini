import { criarCacheHspEmMemoria, type ProvedorHspOnline } from '@lumini/domain';
import { describe, expect, it, vi } from 'vitest';

import { resolveClimate } from './climateService';

const goiania = { latitude: -16.68, longitude: -49.25, city: 'Goiânia', state: 'GO' };

const provider = (hsp: number): ProvedorHspOnline => ({
  nome: 'teste',
  buscar: vi.fn(async () => ({ hspMedio: hsp, hspMensal: null, descricao: 'NASA POWER — 2001-2020' })),
});

describe('resolveClimate (RF08)', () => {
  it('usa a NASA POWER quando há coordenadas e internet', async () => {
    const r = await resolveClimate(goiania, { provider: provider(5.61), cache: criarCacheHspEmMemoria(), isOnline: () => true });
    expect(r).toMatchObject({ hsp: 5.61, source: 'api', description: 'NASA POWER (média histórica)' });
  });

  it('sem internet cai na base de contingência da UF (RN02)', async () => {
    const p = provider(5.61);
    const r = await resolveClimate(goiania, { provider: p, cache: criarCacheHspEmMemoria(), isOnline: () => false });
    expect(r.source).toBe('contingencia');
    expect(r.hsp).toBe(5.3);
    expect(p.buscar).not.toHaveBeenCalled();
  });

  it('falha da API não trava: volta para a contingência (RNF12)', async () => {
    const failing: ProvedorHspOnline = { nome: 'x', buscar: async () => Promise.reject(new Error('HTTP 503')) };
    const r = await resolveClimate(goiania, { provider: failing, cache: criarCacheHspEmMemoria(), isOnline: () => true });
    expect(r.source).toBe('contingencia');
  });

  it('API lenta respeita o tempo-limite', async () => {
    const slow: ProvedorHspOnline = { nome: 'x', buscar: () => new Promise(() => {}) };
    const r = await resolveClimate(goiania, { provider: slow, cache: criarCacheHspEmMemoria(), isOnline: () => true, timeoutMs: 50 });
    expect(r.source).toBe('contingencia');
  });

  it('reaproveita o cache do ponto sem nova chamada', async () => {
    const cache = criarCacheHspEmMemoria();
    const p = provider(5.5);
    await resolveClimate(goiania, { provider: p, cache, isOnline: () => true });
    const r = await resolveClimate(goiania, { provider: p, cache, isOnline: () => false });
    expect(r).toMatchObject({ hsp: 5.5, source: 'api' });
    expect(p.buscar).toHaveBeenCalledTimes(1);
  });

  it('sem coordenadas usa a contingência', async () => {
    const r = await resolveClimate({ city: 'Goiânia', state: 'GO' });
    expect(r.source).toBe('contingencia');
  });
});
