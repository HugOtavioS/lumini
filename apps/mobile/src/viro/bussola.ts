import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

// Bússola para a orientação do telhado (RF04, passo 4) no Android.
//
// No iPhone a cena de RA usa `worldAlignment="GravityAndHeading"`: o ARKit já
// alinha o eixo −Z ao Norte verdadeiro, então o rumo inicial é 0 e não
// precisamos da bússola. O ARCore não tem esse alinhamento: lemos o rumo do
// aparelho e cruzamos com o vetor `up` da câmera na cena
// (`estimarRumoInicial`), porque o Android mede o azimute da borda de cima do
// celular — não para onde a câmera aponta.
//
// Com o celular totalmente em pé esse azimute fica indefinido; a amostra é
// descartada. A tela sempre deixa o técnico corrigir a orientação.

export interface LeituraBussola {
  /** Graus a partir do Norte verdadeiro (ou magnético, se o verdadeiro não vier). */
  rumo: number;
  /** Android: 0 (não confiável) a 3 (alta). */
  precisao: number;
}

export type EstadoBussola = { estado: 'desligada' | 'sem_permissao' | 'indisponivel' } | ({ estado: 'ok' } & LeituraBussola);

/** O iOS já entrega a cena alinhada ao Norte. */
export const BUSSOLA_PELO_ARKIT = Platform.OS === 'ios';

export function useBussola(ativa: boolean): EstadoBussola {
  const [leitura, setLeitura] = useState<EstadoBussola>({ estado: 'desligada' });
  const assinatura = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    if (!ativa || BUSSOLA_PELO_ARKIT || Platform.OS === 'web') return;
    let cancelado = false;
    void (async () => {
      try {
        const permissao = await Location.requestForegroundPermissionsAsync();
        if (cancelado) return;
        if (permissao.status !== 'granted') {
          setLeitura({ estado: 'sem_permissao' });
          return;
        }
        const sub = await Location.watchHeadingAsync(
          (h) => {
            const rumo = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
            if (Number.isFinite(rumo)) setLeitura({ estado: 'ok', rumo, precisao: h.accuracy });
          },
          () => setLeitura({ estado: 'indisponivel' }),
        );
        if (cancelado) sub.remove();
        else assinatura.current = sub;
      } catch {
        if (!cancelado) setLeitura({ estado: 'indisponivel' });
      }
    })();
    return () => {
      cancelado = true;
      assinatura.current?.remove();
      assinatura.current = null;
    };
  }, [ativa]);

  return leitura;
}
