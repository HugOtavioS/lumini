import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Camera, Check, CheckCheck, Plus, ScanLine, Undo2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Callout, Chip } from '@/components';
import type { Orientation, RoofSection } from '@/domain/entities';
import { orientationLabels, orientations } from '@/domain/labels';
import { useDraft } from '@/store/DraftStore';
import { colors, navy, orange, radius, semantic, shadows } from '@/theme';
import { formatNumber, generateId } from '@/utils/format';
import { notify } from '@/utils/notify';
import { ARMeasurementScene } from '@/viro/ARMeasurementScene';
import { BUSSOLA_PELO_ARKIT, useBussola } from '@/viro/bussola';
import { useARAvailability } from '@/viro/capabilities';
import { estimarRumoInicial, mediaCircular, medirSecao, validarNovoVertice, type Mira, type Ponto3D, type SecaoMedida } from '@/viro/medicaoRA';
import { RoofARView, type EstadoRastreamento } from '@/viro/RoofARView';
import { simulatedSections } from '@/viro/simulatedCapture';
import { pedirPermissaoCamera } from '@/viro/viroNativo';

const VERTICES_SIMULADOS = 4;
/** Depois de tantas perdas de rastreamento, oferece o Modo Leve (RF04, 3a). */
const PERDAS_PARA_MODO_LEVE = 3;
const AMOSTRAS_BUSSOLA = 60;

interface SecaoConfirmada {
  secao: RoofSection;
  vertices: Ponto3D[];
}

// Medição do telhado por RA (RF04). Com o ViroReact nativo (development build
// com ARCore/ARKit) os vértices vêm do hit test da câmera; sem ele (web, Expo
// Go) a cena simulada entrega vértices 3D equivalentes. Nos dois casos a
// área, a inclinação e a orientação saem de `medirSecao` (@lumini/domain).
export default function ARMeasurementScreen() {
  const insets = useSafeAreaInsets();
  const draft = useDraft();
  const disponibilidade = useARAvailability();
  const nativo = disponibilidade.modo === 'nativo';

  const [permissao, setPermissao] = useState<'pendente' | 'ok' | 'negada'>('pendente');
  const [secoes, setSecoes] = useState<SecaoConfirmada[]>([]);
  const [vertices, setVertices] = useState<Ponto3D[]>([]);
  const [fechada, setFechada] = useState(false);
  const [rumoSecao, setRumoSecao] = useState<number | null>(null);
  const [orientacaoEscolhida, setOrientacaoEscolhida] = useState<Orientation | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [mira, setMira] = useState<Mira | null>(null);
  const [rastreamento, setRastreamento] = useState<{ estado: EstadoRastreamento; motivo: string | null }>({ estado: 'iniciando', motivo: null });
  const [perdas, setPerdas] = useState(0);
  const bussola = useBussola(nativo);
  const amostrasRumo = useRef<number[]>([]);
  const estadoRastreamentoRef = useRef<EstadoRastreamento>('iniciando');

  // RF04 1b / RN09: sem ARCore/ARKit (ou Modo Leve), a medição é manual.
  useEffect(() => {
    if (disponibilidade.modo !== 'indisponivel') return;
    notify('Medição manual', disponibilidade.motivo ?? 'A Realidade Aumentada não está disponível neste aparelho.');
    router.replace('/instalacao/medicao-manual');
  }, [disponibilidade.modo, disponibilidade.motivo]);

  // RF04, passo 1: permissão de câmera antes de abrir a cena.
  useEffect(() => {
    if (!nativo) return;
    void pedirPermissaoCamera().then((ok) => setPermissao(ok ? 'ok' : 'negada'));
  }, [nativo]);

  const preset = simulatedSections[secoes.length % simulatedSections.length]!;
  const sectionNumber = secoes.length + 1;

  /** Rumo do −Z da cena: iOS e simulação já vêm alinhados ao Norte; Android usa a bússola. */
  function rumoAtual(): number | null {
    if (!nativo || BUSSOLA_PELO_ARKIT) return 0;
    return mediaCircular(amostrasRumo.current);
  }

  const medida: SecaoMedida | { erro: string } | null = useMemo(() => {
    if (!fechada) return null;
    try {
      return medirSecao(vertices, rumoSecao);
    } catch (e) {
      return { erro: e instanceof Error ? e.message : String(e) };
    }
  }, [fechada, vertices, rumoSecao]);
  const medidaOk = medida && !('erro' in medida) ? medida : null;
  const precisaOrientacao = Boolean(medidaOk?.orientacaoManual && !orientacaoEscolhida);
  const current: RoofSection | null = medidaOk
    ? { id: `sec-${sectionNumber}`, ...medidaOk.secao, orientation: orientacaoEscolhida ?? medidaOk.secao.orientation }
    : null;
  const allSections = current ? [...secoes.map((s) => s.secao), current] : secoes.map((s) => s.secao);
  const shown = current ?? secoes[secoes.length - 1]?.secao ?? null;
  const sectionLabel = (n: number, s: RoofSection | null) =>
    `Seção ${n}${s ? ` — ${orientationLabels[s.orientation]}` : nativo ? '' : ` — ${orientationLabels[preset.orientation]}`}`;

  function fechar(lista: Ponto3D[]) {
    if (lista.length < 3) return;
    setRumoSecao(rumoAtual());
    setFechada(true);
    setExpanded(true);
  }

  function capture() {
    if (fechada) return;
    if (!nativo) {
      const proximo = preset.vertices3d[vertices.length];
      if (!proximo) return;
      const lista = [...vertices, proximo];
      setVertices(lista);
      if (lista.length === VERTICES_SIMULADOS) fechar(lista);
      return;
    }
    if (rastreamento.estado !== 'normal') {
      notify('Aguarde o rastreamento', rastreamento.motivo ?? 'Mova o celular devagar até a RA reconhecer o ambiente.');
      return;
    }
    if (!mira) {
      notify('Nenhuma superfície na mira', 'Aponte o centro da tela para o canto do telhado até aparecer o ponto verde.');
      return;
    }
    const motivo = validarNovoVertice(vertices, mira.ponto);
    if (motivo) {
      notify('Vértice não marcado', motivo);
      return;
    }
    setVertices([...vertices, mira.ponto]);
  }

  // RF04, 3.1: desfaz o último vértice (ou reabre a seção fechada).
  function undo() {
    if (fechada) {
      setFechada(false);
      setOrientacaoEscolhida(null);
      if (!nativo) setVertices(vertices.slice(0, -1));
      return;
    }
    if (vertices.length > 0) setVertices(vertices.slice(0, -1));
  }

  function podeAvancar(): boolean {
    if (medida && 'erro' in medida) {
      notify('Medição inválida', `${medida.erro} Desfaça e marque de novo.`);
      return false;
    }
    if (precisaOrientacao) {
      notify('Escolha a orientação', 'Toque na direção para onde esta água do telhado está voltada.');
      setExpanded(true);
      return false;
    }
    return true;
  }

  // RF04, 3.2: outra água do telhado.
  function addSection() {
    if (!current) {
      notify('Seção incompleta', nativo ? 'Marque pelo menos 3 cantos e feche a seção antes de adicionar outra.' : 'Marque os 4 vértices da seção atual antes de adicionar outra.');
      return;
    }
    if (!podeAvancar()) return;
    setSecoes((lista) => [...lista, { secao: { ...current, id: generateId() }, vertices }]);
    setVertices([]);
    setFechada(false);
    setOrientacaoEscolhida(null);
    setExpanded(false);
  }

  function confirm() {
    if (allSections.length === 0) return;
    if (current && !podeAvancar()) return;
    draft.setMeasurement({ source: 'RA', sections: allSections, measuredAt: new Date().toISOString() });
    router.push('/instalacao/sombreamento');
  }

  function aoMudarMira(nova: Mira | null, up: Ponto3D) {
    setMira(nova);
    // Android: cada leitura confiável da bússola vira uma amostra do rumo da cena.
    if (bussola.estado === 'ok' && bussola.precisao >= 1) {
      const r = estimarRumoInicial(bussola.rumo, up);
      if (r !== null) amostrasRumo.current = [...amostrasRumo.current.slice(-(AMOSTRAS_BUSSOLA - 1)), r];
    }
  }

  function aoMudarRastreamento(estado: EstadoRastreamento, motivo: string | null) {
    if (estadoRastreamentoRef.current === 'normal' && estado !== 'normal') setPerdas((n) => n + 1);
    estadoRastreamentoRef.current = estado;
    setRastreamento({ estado, motivo });
    if (estado !== 'normal') setMira(null);
  }

  const statCards = [
    { label: 'Área', value: shown ? formatNumber(shown.areaM2, shown.areaM2 < 100 ? 1 : 0) : '—', unit: 'm²' },
    { label: 'Inclinação', value: shown ? String(shown.inclinationDeg) : '—', unit: 'graus (°)' },
    { label: 'Orientação', value: shown ? orientationLabels[shown.orientation] : '—', unit: 'azimute' },
  ];

  const status = !nativo
    ? { texto: 'Simulação', cor: semantic.warning }
    : rastreamento.estado === 'normal'
      ? { texto: 'RA ativa', cor: semantic.success }
      : rastreamento.estado === 'iniciando'
        ? { texto: 'Iniciando RA', cor: semantic.warning }
        : { texto: 'Rastreamento limitado', cor: semantic.error };
  const pontos2d = preset.points.slice(0, vertices.length);
  const minimoParaFechar = nativo && !fechada && vertices.length >= 3;
  const capturaTexto = fechada
    ? 'Seção capturada'
    : nativo
      ? vertices.length === 0
        ? 'Mire num canto e capture'
        : `Capturar vértice (${vertices.length})`
      : `Capturar Posição (${vertices.length}/${VERTICES_SIMULADOS})`;

  // ---- Estados antes da cena ----
  if (disponibilidade.modo === 'verificando' || (nativo && permissao === 'pendente')) {
    return (
      <View style={[styles.root, styles.centro]}>
        <StatusBar style="light" />
        <ActivityIndicator color={orange[500]} size="large" />
        <AppText variant="body" color="#FFFFFF">Preparando a Realidade Aumentada…</AppText>
      </View>
    );
  }
  if (nativo && permissao === 'negada') {
    // RF04, 1a: permissão negada → instrução e oferta do Modo Leve.
    return (
      <View style={[styles.root, styles.centro, { paddingHorizontal: 32 }]}>
        <StatusBar style="light" />
        <Camera size={40} color={orange[500]} />
        <AppText variant="h3" weight="bold" color="#FFFFFF" align="center">Precisamos da câmera</AppText>
        <AppText variant="body" color={navy[300]} align="center">
          A medição por RA usa a câmera para encontrar o telhado. Permita o acesso nas configurações do aparelho ou meça manualmente.
        </AppText>
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 12 }}>
          <Button label="Tentar de novo" onPress={() => { setPermissao('pendente'); void pedirPermissaoCamera().then((ok) => setPermissao(ok ? 'ok' : 'negada')); }} />
          <Button label="Usar Modo Leve (manual)" variant="neutral" onPress={() => router.replace('/instalacao/medicao-manual')} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {nativo ? (
        <RoofARView
          vertices={vertices}
          fechada={fechada}
          secoesAnteriores={secoes.map((s) => s.vertices)}
          mira={mira}
          onMira={aoMudarMira}
          onRastreamento={aoMudarRastreamento}
        />
      ) : (
        <ARMeasurementScene points={pontos2d} edgeLengths={preset.edgeLengths} closed={fechada} />
      )}

      {/* Retícula central da RA real (a simulada desenha a própria). */}
      {nativo && !fechada && (
        <View pointerEvents="none" style={styles.reticula}>
          <View style={[styles.reticulaPonto, { backgroundColor: mira ? (mira.confiavel ? semantic.success : semantic.warning) : '#FFFFFF' }]} />
        </View>
      )}

      <View style={[styles.topBar, { top: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back}>
          <ArrowLeft size={22} color={navy[900]} />
        </Pressable>
        <View style={styles.pill}>
          <View style={[styles.dot, { backgroundColor: orange[500] }]} />
          <AppText variant="caption" weight="semibold" color="#FFFFFF" numberOfLines={1}>
            {fechada ? 'Capturado' : 'Medindo...'} {sectionLabel(sectionNumber, current)}
          </AppText>
        </View>
        <View style={[styles.pill, styles.pillStatus]}>
          <View style={[styles.dot, { backgroundColor: status.cor }]} />
          <AppText variant="caption" weight="semibold" color="#FFFFFF">
            {status.texto}
          </AppText>
        </View>
      </View>

      {/* RF04, 3a: rastreamento perdido → alerta; depois de várias perdas, Modo Leve. */}
      {nativo && rastreamento.estado !== 'normal' && rastreamento.estado !== 'iniciando' && (
        <View style={[styles.alerta, { top: insets.top + 64 }]}>
          <AppText variant="bodySmall" weight="semibold" color="#FFFFFF">
            {rastreamento.motivo ?? 'Rastreamento perdido: mova o celular devagar apontando para o telhado.'}
          </AppText>
          {perdas >= PERDAS_PARA_MODO_LEVE && (
            <Pressable onPress={() => router.replace('/instalacao/medicao-manual')} accessibilityRole="button">
              <AppText variant="bodySmall" weight="bold" color={orange[300]} style={styles.underline}>
                Medir manualmente (Modo Leve)
              </AppText>
            </Pressable>
          )}
        </View>
      )}
      {nativo && !BUSSOLA_PELO_ARKIT && bussola.estado === 'ok' && bussola.precisao < 2 && !expanded && (
        <View style={[styles.alerta, { top: insets.top + 64, backgroundColor: 'rgba(15, 23, 42, 0.8)' }]}>
          <AppText variant="caption" color="#FFFFFF">Bússola imprecisa: mova o celular em "8" para calibrar a orientação.</AppText>
        </View>
      )}

      {!expanded && (
        <>
          <View style={[styles.tools, { top: insets.top + 230 }]}>
            <ToolButton label={fechada ? 'Reabrir seção' : 'Desfazer ponto'} onPress={undo}>
              <Undo2 size={20} color={navy[900]} />
            </ToolButton>
            {minimoParaFechar && (
              <ToolButton label="Fechar seção" onPress={() => fechar(vertices)}>
                <CheckCheck size={20} color={semantic.success} />
              </ToolButton>
            )}
            <ToolButton label="Adicionar seção" onPress={addSection}>
              <Plus size={20} color={orange[500]} />
            </ToolButton>
            <ToolButton label="Registrar foto" onPress={() => notify('Foto registrada', 'A foto do telhado foi anexada à medição.')}>
              <Camera size={20} color={navy[900]} />
            </ToolButton>
          </View>

          <View style={styles.captureArea}>
            <Pressable
              onPress={capture}
              disabled={fechada}
              accessibilityRole="button"
              accessibilityLabel="Capturar posição"
              style={({ pressed }) => [styles.capture, (pressed || fechada) && { opacity: 0.8 }]}
            >
              <ScanLine size={28} color="#FFFFFF" />
            </Pressable>
            <AppText variant="bodySmall" weight="bold" color="#FFFFFF" style={styles.captureLabel}>
              {capturaTexto}
            </AppText>
            {minimoParaFechar && (
              <AppText variant="caption" color="#FFFFFF" style={styles.captureLabel}>
                Marcou todos os cantos? Toque em ✓✓ para fechar a seção.
              </AppText>
            )}
          </View>
        </>
      )}

      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Recolher painel' : 'Expandir painel'}
          style={styles.handleArea}
        >
          <View style={styles.handle} />
        </Pressable>

        {expanded ? (
          <View style={styles.expanded}>
            <View>
              <AppText variant="h3" weight="bold">
                {shown ? 'Medição Capturada' : 'Aguardando captura'}
              </AppText>
              <AppText variant="bodySmall" color={colors.textSecondary}>
                {shown
                  ? nativo
                    ? `Área real no plano inclinado · ${medidaOk ? `perímetro ${formatNumber(medidaOk.perimetroM, 1)} m` : ''}`
                    : 'Os dados do telhado foram mapeados automaticamente'
                  : nativo
                    ? 'Marque os cantos da água do telhado com o botão de captura'
                    : 'Marque os 4 vértices da seção com o botão de captura'}
              </AppText>
            </View>
            <View style={styles.statRow}>
              {statCards.map((stat) => (
                <View key={stat.label} style={styles.statCard}>
                  <AppText variant="bodySmall" color={colors.textSecondary}>
                    {stat.label}
                  </AppText>
                  <AppText variant={stat.value.length > 4 ? 'h2' : 'display'} weight="bold" numberOfLines={1}>
                    {stat.value}
                  </AppText>
                  <AppText variant="caption" color={navy[400]}>
                    {stat.unit}
                  </AppText>
                </View>
              ))}
            </View>
            {medida && 'erro' in medida && <Callout tone="error" message={`${medida.erro} Desfaça e marque de novo.`} />}
            {medidaOk?.avisos.map((a) => <Callout key={a} tone="warning" message={a} />)}
            {/* Orientação: a bússola sugere; o técnico confirma ou corrige (RF04, 3.1). */}
            {nativo && medidaOk && (
              <View style={{ gap: 6 }}>
                <AppText variant="bodySmall" weight="semibold">
                  {medidaOk.orientacaoManual ? 'Para onde esta água está voltada?' : 'Orientação (toque para corrigir)'}
                </AppText>
                <View style={styles.sectionChips}>
                  {orientations.map((o) => (
                    <Chip key={o} label={o} selected={(orientacaoEscolhida ?? (medidaOk.orientacaoManual ? null : medidaOk.secao.orientation)) === o} onPress={() => setOrientacaoEscolhida(o)} />
                  ))}
                </View>
              </View>
            )}
            <SectionChips sections={allSections} label={sectionLabel} />
            <Pressable onPress={addSection} accessibilityRole="button" style={styles.addSection}>
              <Plus size={18} color={orange[500]} />
              <AppText variant="body" weight="semibold" color={orange[500]}>
                Adicionar Seção do Telhado
              </AppText>
            </Pressable>
            {fechada && (
              <Pressable onPress={undo} accessibilityRole="button" style={styles.lightMode}>
                <AppText variant="bodySmall" weight="semibold" color={navy[600]} style={styles.underline}>
                  Repetir a captura desta seção
                </AppText>
              </Pressable>
            )}
            <Pressable
              onPress={() => router.replace('/instalacao/medicao-manual')}
              accessibilityRole="button"
              style={styles.lightMode}
            >
              <AppText variant="bodySmall" weight="semibold" color={orange[500]} style={styles.underline}>
                Usar Modo Leve (sem AR)
              </AppText>
            </Pressable>
            <Button label="Confirmar Medição" onPress={confirm} disabled={allSections.length === 0} />
          </View>
        ) : (
          <View style={styles.collapsed}>
            <View style={styles.summaryRow}>
              <SummaryChip label="Área:" value={shown ? `${formatNumber(shown.areaM2, 0)} m²` : '—'} />
              <SummaryChip label="Inclinação:" value={shown ? `${shown.inclinationDeg}°` : '—'} />
              <SummaryChip label="Orie.:" value={shown ? orientationLabels[shown.orientation] : '—'} />
            </View>
            <View style={styles.collapsedActions}>
              <SectionChips sections={allSections} label={sectionLabel} fallback={sectionLabel(sectionNumber, null)} />
              <Pressable
                onPress={confirm}
                disabled={allSections.length === 0}
                accessibilityRole="button"
                style={[styles.confirmSmall, allSections.length === 0 && styles.confirmDisabled]}
              >
                <AppText variant="body" weight="bold" color="#FFFFFF">
                  Confirmar
                </AppText>
                <Check size={16} color="#FFFFFF" strokeWidth={3} />
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function ToolButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.tool}>
      {children}
    </Pressable>
  );
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryChip}>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="bodySmall" weight="bold" numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

function SectionChips({
  sections,
  label,
  fallback,
}: {
  sections: RoofSection[];
  label: (n: number, s: RoofSection | null) => string;
  fallback?: string;
}) {
  const items = sections.length > 0 ? sections.map((s, i) => label(i + 1, s)) : fallback ? [fallback] : [];
  return (
    <View style={styles.sectionChips}>
      {items.map((text, i) => (
        <View key={`${i}-${text}`} style={styles.sectionChip}>
          <AppText variant="bodySmall" weight="semibold" color={orange[500]}>
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: navy[900] },
  centro: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  reticula: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  reticulaPonto: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: navy[900] },
  alerta: {
    position: 'absolute',
    left: 20,
    right: 20,
    gap: 4,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(185, 28, 28, 0.88)',
  },
  topBar: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level2,
  },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
  },
  pillStatus: { flexShrink: 0, backgroundColor: 'rgba(51, 65, 85, 0.9)' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tools: { position: 'absolute', right: 20, gap: 14 },
  tool: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level2,
  },
  captureArea: { position: 'absolute', left: 0, right: 0, bottom: 150, alignItems: 'center', gap: 8 },
  capture: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: orange[500],
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.level3,
  },
  captureLabel: { textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl + 4,
    borderTopRightRadius: radius.xxl + 4,
    paddingHorizontal: 20,
    ...shadows.level3,
  },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: navy[300] },
  expanded: { gap: 14 },
  statRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 12,
    ...shadows.level2,
  },
  addSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: orange[400],
  },
  lightMode: { alignSelf: 'center', paddingVertical: 2 },
  underline: { textDecorationLine: 'underline' },
  collapsed: { gap: 12 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: navy[100],
    borderRadius: radius.md,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  collapsedActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flexShrink: 1 },
  sectionChip: {
    borderWidth: 1,
    borderColor: orange[400],
    backgroundColor: orange[50],
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  confirmSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: orange[500],
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    height: 40,
  },
  confirmDisabled: { backgroundColor: navy[300] },
});
