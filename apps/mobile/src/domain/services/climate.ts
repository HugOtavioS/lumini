// Base climática de contingência (RN02): usada quando a API de clima (NASA
// POWER, src/data/climate) não responde ou a instalação não tem coordenadas.
// A versão em uso é atualizada pelo job do SCRUM-85 (src/data/contingency).

import { getActiveContingencyBase, type ClimateReference } from '@/data/contingency/contingencyBase';

const fallback: ClimateReference = { hsp: 5.0, latitude: -15.78 };

export interface ClimateData extends ClimateReference {
  source: 'api' | 'contingencia';
  approximate: boolean;
  /** Versão da base de contingência usada (vazio quando o HSP veio da API). */
  baseVersion: string;
  /** Origem do valor, para exibir ao técnico. */
  description: string;
}

export function getClimateData(state: string): ClimateData {
  const base = getActiveContingencyBase();
  const reference = base.hspByState[state.toUpperCase()];
  return {
    ...(reference ?? fallback),
    source: 'contingencia',
    approximate: reference === undefined,
    baseVersion: base.version,
    description: reference === undefined ? 'Base de contingência local (referência nacional)' : 'Base de contingência local',
  };
}
