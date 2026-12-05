import {
  criarCacheHspEmMemoria,
  criarProvedorNasaPower,
  obterHsp,
  type CacheHsp,
  type EventoHsp,
  type ProvedorHspOnline,
} from '@lumini/domain';

import { getClimateData, type ClimateData } from '@/domain/services/climate';

// HSP da instalação (RF08 / NOVO-103). Serviço escolhido: NASA POWER —
// gratuito, sem chave de API, cobre todo o Brasil e responde JSON (a
// integração está no @lumini/domain). Ordem: cache do ponto → NASA POWER →
// base de contingência por UF. Nunca lança erro e nunca espera mais que o
// tempo-limite (RN02 / RNF12): sem internet o cálculo segue com a contingência.

export interface ClimateQuery {
  latitude?: number | null;
  longitude?: number | null;
  city: string;
  state: string;
}

export interface ClimateDeps {
  provider?: ProvedorHspOnline;
  cache?: CacheHsp;
  isOnline?: () => boolean;
  timeoutMs?: number;
  log?: (evento: EventoHsp) => void;
}

const defaultProvider = criarProvedorNasaPower();
// A climatologia não muda: o cache vale enquanto o app estiver aberto.
const defaultCache = criarCacheHspEmMemoria();

export async function resolveClimate(query: ClimateQuery, deps: ClimateDeps = {}): Promise<ClimateData> {
  const fallback = getClimateData(query.state);
  if (query.latitude == null || query.longitude == null) return fallback;

  const result = await obterHsp(
    { latitude: query.latitude, longitude: query.longitude, cidade: query.city, estado: query.state },
    {
      // A contingência do app é por UF (fallback acima); aqui só cache e API.
      baseContingencia: [],
      provedor: deps.provider ?? defaultProvider,
      cache: deps.cache ?? defaultCache,
      estaOnline: deps.isOnline,
      timeoutMs: deps.timeoutMs ?? 8000,
      registrarLog: deps.log,
    },
  );

  if (result.status !== 'ok' || result.dados.fonte === 'Contingência') return fallback;
  return {
    hsp: result.dados.hspMedio,
    latitude: query.latitude,
    source: 'api',
    approximate: false,
    baseVersion: '',
    description: result.dados.fonte === 'Cache' ? 'NASA POWER (consulta anterior)' : 'NASA POWER (média histórica)',
  };
}
