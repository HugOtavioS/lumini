import { useEffect, useState } from 'react';

import { useAppStore } from '@/store/AppStore';

import { verificarSuporteRA, type SuporteRA } from './viroNativo';

/**
 * Como a medição por RA vai rodar neste aparelho (RF04 / RF19 / RNF09):
 * - `nativo`: ViroReact com ARCore/ARKit, câmera de verdade;
 * - `simulado`: build sem o módulo nativo (web, Expo Go) — cena de
 *   demonstração, com a mesma geometria da RA real;
 * - `indisponivel`: Modo Leve ativo ou aparelho sem ARCore/ARKit → medição
 *   manual (RN09);
 * - `verificando`: consulta ao ARCore/ARKit em andamento.
 */
export type ModoRA = 'verificando' | 'nativo' | 'simulado' | 'indisponivel';

export interface DisponibilidadeRA {
  /** A tela de RA pode ser oferecida (nativa ou simulada). */
  supported: boolean;
  modo: ModoRA;
  motivo?: string;
}

function modoDe(s: SuporteRA): ModoRA {
  if (s.suportado) return 'nativo';
  return s.semModuloNativo ? 'simulado' : 'indisponivel';
}

export function useARAvailability(): DisponibilidadeRA {
  const { lightMode } = useAppStore();
  const [suporte, setSuporte] = useState<SuporteRA | null>(null);

  useEffect(() => {
    let ativo = true;
    void verificarSuporteRA().then((s) => {
      if (ativo) setSuporte(s);
    });
    return () => {
      ativo = false;
    };
  }, []);

  if (lightMode) return { supported: false, modo: 'indisponivel', motivo: 'Modo Leve ativo nas preferências.' };
  if (!suporte) return { supported: true, modo: 'verificando' };
  const modo = modoDe(suporte);
  return { supported: modo !== 'indisponivel', modo, ...(suporte.motivo ? { motivo: suporte.motivo } : {}) };
}
