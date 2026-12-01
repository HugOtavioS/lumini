/**
 * SCRUM-93 — métricas do funil de vendas (RF21), a partir das transições de
 * status registradas pelo REV-5 (painel) e pela sincronização.
 *
 * Etapas: Gerada → Em negociação → Aprovada | Recusada ("Reaberta" volta ao
 * técnico e segue em aberto). Uma proposta está **encerrada** quando chega a
 * Aprovada ou Recusada — status finais, somente leitura pela RN11.
 *
 * - taxa de conversão: aprovadas ÷ encerradas (como no Dashboard);
 * - taxa de aprovação geral: aprovadas ÷ todas as geradas do período;
 * - tempo de fechamento: da geração (data_geracao) até o status final;
 * - conversão por etapa: quantas chegaram a cada etapa do funil.
 */

export type StatusFunil = 'Em elaboração' | 'Gerada' | 'Em negociação' | 'Reaberta' | 'Aprovada' | 'Recusada';

export interface TransicaoStatus {
  status: string;
  /** ISO da mudança. */
  em: string;
}

export interface PropostaFunil {
  id: string;
  status: string;
  idTecnico?: string | null;
  /** ISO da primeira passagem para "Gerada"; sem ela usa a primeira transição "Gerada". */
  dataGeracao: string | null;
  valorTotal?: number;
  /** Histórico de status em qualquer ordem (a função ordena). */
  transicoes: readonly TransicaoStatus[];
}

export interface MetricasFunil {
  total: number;
  emAberto: number;
  encerradas: number;
  aprovadas: number;
  recusadas: number;
  /** aprovadas ÷ encerradas; `null` sem nenhuma encerrada. */
  taxaConversao: number | null;
  /** aprovadas ÷ total; `null` sem propostas. */
  taxaAprovacaoGeral: number | null;
  /** Média de dias entre a geração e o status final; `null` sem encerradas com data. */
  tempoMedioFechamentoDias: number | null;
  medianaFechamentoDias: number | null;
  /** Só as aprovadas: quanto tempo leva para fechar negócio. */
  tempoMedioAprovacaoDias: number | null;
  /** Média de dias entre a geração e a entrada em negociação. */
  tempoMedioAteNegociacaoDias: number | null;
  /** Quantas chegaram a cada etapa (uma aprovada também passou por "Gerada"). */
  etapas: {
    geradas: number;
    negociadas: number;
    aprovadas: number;
    /** negociadas ÷ geradas */
    taxaGeradaParaNegociacao: number | null;
    /** aprovadas ÷ negociadas (entre as que chegaram a negociar) */
    taxaNegociacaoParaAprovacao: number | null;
  };
  /** Valor das aprovadas ÷ quantidade de aprovadas. */
  ticketMedioAprovado: number | null;
}

const DIA_MS = 86_400_000;
const FINAIS = new Set(['Aprovada', 'Recusada']);
const NEGOCIACAO_OU_ALEM = new Set(['Em negociação', 'Aprovada']);

const arred = (v: number, casas = 1) => Math.round(v * 10 ** casas) / 10 ** casas;
const media = (xs: number[]) => (xs.length === 0 ? null : arred(xs.reduce((s, x) => s + x, 0) / xs.length));
const razao = (a: number, b: number) => (b > 0 ? a / b : null);

function mediana(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return arred(o.length % 2 === 1 ? o[m]! : (o[m - 1]! + o[m]!) / 2);
}

function ordenadas(t: readonly TransicaoStatus[]): TransicaoStatus[] {
  return [...t].filter((x) => Number.isFinite(Date.parse(x.em))).sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
}

/** Início da contagem: data de geração ou, sem ela, a primeira transição para "Gerada". */
function inicioDe(p: PropostaFunil, t: TransicaoStatus[]): number | null {
  const d = p.dataGeracao ? Date.parse(p.dataGeracao) : NaN;
  if (Number.isFinite(d)) return d;
  const g = t.find((x) => x.status === 'Gerada');
  return g ? Date.parse(g.em) : null;
}

/** Dias da geração até o status final (a primeira vez que chegou a ele); `null` se não fechou. */
export function diasAteFechar(p: PropostaFunil): number | null {
  if (!FINAIS.has(p.status)) return null;
  const t = ordenadas(p.transicoes);
  const inicio = inicioDe(p, t);
  const fim = t.find((x) => FINAIS.has(x.status));
  if (inicio === null || !fim) return null;
  return Math.max(0, (Date.parse(fim.em) - inicio) / DIA_MS);
}

/** Calcula as métricas agregadas do funil (SCRUM-93). Ignora propostas "Em elaboração". */
export function calcularMetricasFunil(propostas: readonly PropostaFunil[]): MetricasFunil {
  const validas = propostas.filter((p) => p.status !== 'Em elaboração');
  const aprovadas = validas.filter((p) => p.status === 'Aprovada');
  const recusadas = validas.filter((p) => p.status === 'Recusada');
  const encerradas = aprovadas.length + recusadas.length;

  const fechamento: number[] = [];
  const aprovacao: number[] = [];
  const ateNegociacao: number[] = [];
  let negociadas = 0;
  for (const p of validas) {
    const t = ordenadas(p.transicoes);
    const passouNegociacao = NEGOCIACAO_OU_ALEM.has(p.status) || t.some((x) => x.status === 'Em negociação');
    if (passouNegociacao) negociadas += 1;
    const dias = diasAteFechar(p);
    if (dias !== null) {
      fechamento.push(dias);
      if (p.status === 'Aprovada') aprovacao.push(dias);
    }
    const inicio = inicioDe(p, t);
    const neg = t.find((x) => x.status === 'Em negociação');
    if (inicio !== null && neg) ateNegociacao.push(Math.max(0, (Date.parse(neg.em) - inicio) / DIA_MS));
  }

  const valorAprovado = aprovadas.reduce((s, p) => s + (Number.isFinite(p.valorTotal) ? Number(p.valorTotal) : 0), 0);
  return {
    total: validas.length,
    emAberto: validas.length - encerradas,
    encerradas,
    aprovadas: aprovadas.length,
    recusadas: recusadas.length,
    taxaConversao: razao(aprovadas.length, encerradas),
    taxaAprovacaoGeral: razao(aprovadas.length, validas.length),
    tempoMedioFechamentoDias: media(fechamento),
    medianaFechamentoDias: mediana(fechamento),
    tempoMedioAprovacaoDias: media(aprovacao),
    tempoMedioAteNegociacaoDias: media(ateNegociacao),
    etapas: {
      geradas: validas.length,
      negociadas,
      aprovadas: aprovadas.length,
      taxaGeradaParaNegociacao: razao(negociadas, validas.length),
      // Aprovada sem passar por negociação conta como negociada (acima), então a razão fica ≤ 1.
      taxaNegociacaoParaAprovacao: razao(aprovadas.length, negociadas),
    },
    ticketMedioAprovado: aprovadas.length > 0 ? arred(valorAprovado / aprovadas.length, 2) : null,
  };
}

/** Métricas por técnico, na ordem de `tecnicos`. */
export function metricasPorTecnico<T extends { id: string; nome: string }>(
  propostas: readonly PropostaFunil[],
  tecnicos: readonly T[],
): Array<{ id: string; nome: string } & MetricasFunil> {
  return tecnicos.map((t) => ({ id: t.id, nome: t.nome, ...calcularMetricasFunil(propostas.filter((p) => p.idTecnico === t.id)) }));
}
