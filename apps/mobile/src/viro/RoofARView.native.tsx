import { useRef } from 'react';
import { StyleSheet } from 'react-native';

import { BUSSOLA_PELO_ARKIT } from './bussola';
import { distancia, escolherMira, ladosAbertos, type Ponto3D } from './medicaoRA';
import type { EstadoRastreamento, RoofARViewProps } from './RoofARView.types';
import { carregarViro } from './viroNativo.native';

export type { EstadoRastreamento, RoofARViewProps } from './RoofARView.types';

// Cena de RA real (RF04) com ViroReact sobre ARCore/ARKit. A tela de medição só
// conhece `RoofARViewProps`: os pontos marcados entram, a mira e o estado do
// rastreamento saem. O cálculo de área/inclinação/orientação fica no
// @lumini/domain (medicaoRA.ts), igual para a cena real e a simulada.

const COR = { vertice: '#F97316', linha: '#F97316', anterior: '#FDBA74', miraBoa: '#22C55E', miraFraca: '#EAB308' };
/** No máximo 10 atualizações de mira por segundo, para não re-renderizar a cada quadro. */
const INTERVALO_MIRA_MS = 100;
const ROTULO_RASTREAMENTO: Record<number, string> = {
  2: 'Movimento rápido demais',
  3: 'Pouca textura na superfície: mire nas telhas, não no céu',
  4: 'Pouca luz',
};

type Viro = NonNullable<ReturnType<typeof carregarViro>>;
let materiaisCriados = false;
function criarMateriais(v: Viro) {
  if (materiaisCriados) return;
  v.ViroMaterials.createMaterials({
    luminiVertice: { diffuseColor: COR.vertice, lightingModel: 'Constant' },
    luminiLinha: { diffuseColor: COR.linha, lightingModel: 'Constant' },
    luminiAnterior: { diffuseColor: COR.anterior, lightingModel: 'Constant' },
    luminiMiraBoa: { diffuseColor: COR.miraBoa, lightingModel: 'Constant' },
    luminiMiraFraca: { diffuseColor: COR.miraFraca, lightingModel: 'Constant' },
  });
  materiaisCriados = true;
}

const vetor = (p: Ponto3D): [number, number, number] => [p.x, p.y, p.z];

interface PropsCena {
  sceneNavigator?: { viroAppProps?: RoofARViewProps };
}

function CenaTelhado({ sceneNavigator }: PropsCena) {
  const v = carregarViro()!;
  const app = sceneNavigator?.viroAppProps;
  const ultimaMira = useRef({ em: 0, ponto: null as Ponto3D | null });
  const { ViroARScene, ViroAmbientLight, ViroNode, ViroPolyline, ViroSphere, ViroText } = v;
  if (!app) return <ViroARScene />;

  const { vertices, fechada, secoesAnteriores, mira } = app;
  const lados = ladosAbertos(vertices, fechada);
  // Linha elástica do último vértice até a mira enquanto a seção está aberta.
  const contorno = fechada && vertices.length > 2 ? [...vertices, vertices[0]!] : !fechada && mira && vertices.length > 0 ? [...vertices, mira.ponto] : vertices;

  return (
    <ViroARScene
      anchorDetectionTypes={['PlanesHorizontal', 'PlanesVertical']}
      onCameraARHitTest={(e) => {
        const agora = Date.now();
        if (agora - ultimaMira.current.em < INTERVALO_MIRA_MS) return;
        const nova = escolherMira(e.hitTestResults);
        const anterior = ultimaMira.current.ponto;
        // Ignora tremidas de menos de 1 cm.
        if (nova && anterior && distancia(nova.ponto, anterior) < 0.01) return;
        if (!nova && !anterior) return;
        ultimaMira.current = { em: agora, ponto: nova?.ponto ?? null };
        const [ux = 0, uy = 1, uz = 0] = e.cameraOrientation.up;
        app.onMira(nova, { x: ux, y: uy, z: uz });
      }}
      onTrackingUpdated={(estado, motivo) => {
        // 3 = normal, 2 = limitado, 1 = indisponível (ViroTrackingStateConstants).
        const e: EstadoRastreamento = estado === 3 ? 'normal' : estado === 2 ? 'limitado' : 'indisponivel';
        app.onRastreamento(e, estado === 3 ? null : (ROTULO_RASTREAMENTO[Number(motivo)] ?? null));
      }}
    >
      <ViroAmbientLight color="#FFFFFF" />

      {secoesAnteriores.map((s, i) =>
        s.length > 2 ? <ViroPolyline key={`ant-${i}`} points={[...s, s[0]!].map(vetor)} thickness={0.01} materials={['luminiAnterior']} /> : null,
      )}

      {contorno.length > 1 && <ViroPolyline points={contorno.map(vetor)} thickness={0.015} materials={['luminiLinha']} />}

      {vertices.map((p, i) => (
        <ViroSphere key={`v-${i}`} position={vetor(p)} radius={0.04} materials={['luminiVertice']} />
      ))}

      {lados.map((l, i) => {
        const a = vertices[i]!;
        const b = vertices[(i + 1) % vertices.length]!;
        return (
          <ViroNode key={`l-${i}`} position={[(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.08, (a.z + b.z) / 2]} transformBehaviors={['billboard']}>
            <ViroText
              text={`${l.toFixed(2).replace('.', ',')} m`}
              scale={[0.25, 0.25, 0.25]}
              width={2}
              height={0.5}
              style={{ fontSize: 26, color: '#FFFFFF', textAlign: 'center', textAlignVertical: 'center' }}
              outerStroke={{ type: 'Outline', width: 2, color: '#C2410C' }}
            />
          </ViroNode>
        );
      })}

      {mira && !fechada && <ViroSphere position={vetor(mira.ponto)} radius={0.025} materials={[mira.confiavel ? 'luminiMiraBoa' : 'luminiMiraFraca']} />}
    </ViroARScene>
  );
}

export function RoofARView(props: RoofARViewProps) {
  const v = carregarViro();
  if (!v) return null;
  criarMateriais(v);
  const { ViroARSceneNavigator } = v;
  return (
    <ViroARSceneNavigator
      style={StyleSheet.absoluteFill}
      autofocus
      // iOS: o ARKit alinha o −Z ao Norte verdadeiro (orientação sem bússola separada).
      worldAlignment={BUSSOLA_PELO_ARKIT ? 'GravityAndHeading' : 'Gravity'}
      initialScene={{ scene: CenaTelhado as unknown as () => React.JSX.Element }}
      viroAppProps={props}
    />
  );
}
