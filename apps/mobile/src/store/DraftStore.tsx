import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { resolveClimate } from '@/data/climate/climateService';
import { locateInstallation } from '@/data/climate/locateInstallation';

import type {
  Client,
  Equipment,
  Installation,
  PaymentCondition,
  Proposal,
  ProposalItem,
  ProposalStatus,
  RoofMeasurement,
} from '@/domain/entities';
import { commercialParameters, technicalParameters } from '@/domain/parameters';
import type { ClimateData } from '@/domain/services/climate';
import { calculateProposal, type ProposalCalculation } from '@/domain/services/proposalCalculator';
import { proposalNumber } from '@/domain/services/proposalRules';
import { useAppStore } from '@/store/AppStore';
import { generateId } from '@/utils/format';

// Rascunho da instalação em andamento (RF02 → RF12). Criado ao tocar em
// "Nova Instalação" e descartado ao voltar para o início.

interface DraftState {
  id: string;
  client: Client | null;
  installation: Installation | null;
  measurement: RoofMeasurement | null;
  shadingPct: number | null;
  items: ProposalItem[];
  validityDays: number;
  /** SCRUM-399. */
  paymentCondition: PaymentCondition;
  /** Status da proposta de origem ao editar; null para uma instalação nova. */
  sourceStatus: ProposalStatus | null;
  /**
   * Proposta de origem ao editar (RN11: "Em elaboração" ou "Reaberta"). Gerar
   * de novo mantém o número e a data da primeira geração e cria uma nova
   * versão (Dicionário 7.1 `numero_versao`).
   */
  source: Proposal | null;
}

interface DraftContextValue extends DraftState {
  calculation: ProposalCalculation | null;
  /** HSP resolvido para a instalação (NASA POWER ou contingência) — RF08. */
  climate: ClimateData | null;
  /** Busca de HSP em andamento. */
  climateLoading: boolean;
  start: () => void;
  /** Carrega uma proposta para edição (RN11) ou como base de uma nova (duplicar). */
  load: (proposal: Proposal, mode: 'edit' | 'duplicate') => void;
  setClientData: (client: Client, installation: Installation) => void;
  setMeasurement: (measurement: RoofMeasurement) => void;
  setShading: (pct: number) => void;
  addEquipment: (selection: { equipment: Equipment; quantity: number }[]) => void;
  updateItem: (equipmentId: string, patch: Partial<ProposalItem>) => void;
  removeItem: (equipmentId: string) => void;
  setValidityDays: (days: number) => void;
  setPaymentCondition: (condition: PaymentCondition) => void;
  toProposal: (technicianId: string, sequence: number, status: ProposalStatus) => Proposal | null;
}

const emptyDraft = (): DraftState => ({
  id: generateId(),
  client: null,
  installation: null,
  measurement: null,
  shadingPct: null,
  items: [],
  validityDays: commercialParameters.defaultValidityDays,
  paymentCondition: { type: 'a_vista', installments: 1, downPaymentPct: 0 },
  sourceStatus: null,
  source: null,
});

const DraftContext = createContext<DraftContextValue | null>(null);

export function DraftStoreProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const { isOnline } = useAppStore();
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;
  const [climate, setClimate] = useState<ClimateData | null>(null);
  const [climateLoading, setClimateLoading] = useState(false);

  // RF08: assim que a instalação é cadastrada, localiza (GPS ou cidade) e busca
  // o HSP na NASA POWER em segundo plano. Enquanto não chega — ou sem
  // internet — o cálculo usa a base de contingência (RN02).
  const city = draft.installation?.city ?? '';
  const state = draft.installation?.state ?? '';
  useEffect(() => {
    setClimate(null);
    if (!city || !state) return;
    let active = true;
    setClimateLoading(true);
    (async () => {
      const installation = draft.installation;
      const coords =
        installation?.latitude != null && installation.longitude != null
          ? { latitude: installation.latitude, longitude: installation.longitude }
          : await locateInstallation(city, state);
      if (!active) return;
      if (coords && (installation?.latitude == null || installation.longitude == null)) {
        setDraft((d) => (d.installation ? { ...d, installation: { ...d.installation, ...coords } } : d));
      }
      const result = await resolveClimate({ ...coords, city, state }, { isOnline: () => isOnlineRef.current });
      if (active) setClimate(result);
    })().finally(() => {
      if (active) setClimateLoading(false);
    });
    return () => {
      active = false;
    };
    // A busca depende só de onde fica a instalação.
  }, [city, state]);

  const calculation = useMemo(() => {
    if (!draft.installation || !draft.measurement) return null;
    return calculateProposal({
      installation: draft.installation,
      measurement: draft.measurement,
      shadingPct: draft.shadingPct ?? technicalParameters.defaultShadingPct,
      items: draft.items,
      climate,
    });
  }, [draft.installation, draft.measurement, draft.shadingPct, draft.items, climate]);

  const addEquipment = useCallback((selection: { equipment: Equipment; quantity: number }[]) => {
    setDraft((current) => {
      const items = [...current.items];
      for (const { equipment, quantity } of selection) {
        const index = items.findIndex((i) => i.equipmentId === equipment.id);
        if (index >= 0) {
          items[index] = { ...items[index], quantity: items[index].quantity + quantity };
        } else {
          items.push({
            equipmentId: equipment.id,
            category: equipment.category,
            name: equipment.name,
            quantity,
            catalogPrice: equipment.price,
            discountPct: 0,
            markupPct: 0,
            supplier: equipment.suppliers[0] ?? '',
            notes: '',
            powerW: equipment.powerW,
            phases: equipment.phases,
          });
        }
      }
      return { ...current, items };
    });
  }, []);

  const toProposal = useCallback(
    (technicianId: string, sequence: number, status: ProposalStatus): Proposal | null => {
      const { client, installation, measurement, source } = draft;
      if (!client || !installation || !measurement || !calculation) return null;
      const now = new Date().toISOString();
      const firstGeneration = source?.generatedAt ?? (status === 'gerada' ? now : undefined);
      return {
        id: draft.id,
        number: source?.number ?? proposalNumber(new Date().getFullYear(), sequence),
        technicianId,
        client,
        installation,
        measurement,
        shadingPct: draft.shadingPct ?? technicalParameters.defaultShadingPct,
        items: draft.items,
        ...calculation,
        validityDays: draft.validityDays,
        paymentCondition: draft.paymentCondition,
        status,
        syncStatus: 'pendente',
        // Nova versão a cada novo PDF: ao gerar de novo uma proposta reaberta.
        version: source ? source.version + (status === 'gerada' && source.status !== 'em_elaboracao' ? 1 : 0) : 1,
        createdAt: source?.createdAt ?? now,
        generatedAt: firstGeneration,
        updatedAt: now,
        syncBase: source?.syncBase,
      };
    },
    [draft, calculation],
  );

  const value = useMemo<DraftContextValue>(
    () => ({
      ...draft,
      calculation,
      climate,
      climateLoading,
      start: () => setDraft(emptyDraft()),
      load: (proposal, mode) =>
        setDraft({
          id: mode === 'edit' ? proposal.id : generateId(),
          client: proposal.client,
          installation: proposal.installation,
          measurement: proposal.measurement,
          shadingPct: proposal.shadingPct,
          items: proposal.items,
          validityDays: proposal.validityDays,
          paymentCondition: proposal.paymentCondition,
          sourceStatus: mode === 'edit' ? proposal.status : null,
          source: mode === 'edit' ? proposal : null,
        }),
      setClientData: (client, installation) => setDraft((d) => ({ ...d, client, installation })),
      setMeasurement: (measurement) => setDraft((d) => ({ ...d, measurement, shadingPct: null })),
      setShading: (shadingPct) => setDraft((d) => ({ ...d, shadingPct })),
      addEquipment,
      updateItem: (equipmentId, patch) =>
        setDraft((d) => ({
          ...d,
          items: d.items.map((i) => (i.equipmentId === equipmentId ? { ...i, ...patch } : i)),
        })),
      removeItem: (equipmentId) =>
        setDraft((d) => ({ ...d, items: d.items.filter((i) => i.equipmentId !== equipmentId) })),
      setValidityDays: (validityDays) => setDraft((d) => ({ ...d, validityDays })),
      setPaymentCondition: (paymentCondition) => setDraft((d) => ({ ...d, paymentCondition })),
      toProposal,
    }),
    [draft, calculation, climate, climateLoading, addEquipment, toProposal],
  );

  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft(): DraftContextValue {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useDraft deve ser usado dentro de DraftStoreProvider');
  return context;
}
