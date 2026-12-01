import { BadRequestException } from '@nestjs/common';
import { ehStatusProposta, type StatusProposta } from '@lumini/sync';

// SCRUM-92 (RF22) — listagem e filtro de propostas para o painel e o dashboard
// (SCRUM-26): período, vendedor (técnico), status, cliente/número/cidade e
// ordenação por qualquer coluna (RF22, 2.1).
//
// Query string de GET /admin/propostas e GET /admin/metricas:
//   status=Gerada,Em negociação   (um ou vários, separados por vírgula)
//   tecnico=tec-001               (id do técnico responsável)
//   de=2026-10-01&ate=2026-10-31  (dias no horário de Brasília, inclusive) ou ISO completo
//   busca=padaria                 (cliente, número ou cidade)
//   ordenar=valor&direcao=asc     (cliente | numero | tecnico | potencia | valor | data | status)
//
// O período vale sobre a data de geração (primeira passagem para "Gerada");
// rascunhos sem data usam a última atualização.

export const CAMPOS_ORDENACAO = ['cliente', 'numero', 'tecnico', 'potencia', 'valor', 'data', 'status'] as const;
export type CampoOrdenacao = (typeof CAMPOS_ORDENACAO)[number];

export interface FiltroPropostas {
  status?: StatusProposta[];
  tecnico?: string;
  /** ISO, inclusive. */
  de?: string;
  /** ISO, inclusive. */
  ate?: string;
  busca?: string;
  ordenar: CampoOrdenacao;
  direcao: 'asc' | 'desc';
}

/** Mínimo que a filtragem precisa de cada linha. */
export interface PropostaFiltravel {
  numero: string;
  status: StatusProposta;
  potenciaKwp: number;
  valorTotal: number;
  dataGeracao: string | null;
  atualizadaEm: string;
  idTecnico: string;
  tecnico: string | null;
  cliente: string | null;
  cidade: string | null;
}

/** Fuso do painel (Brasília, sem horário de verão desde 2019). */
const FUSO_PAINEL = '-03:00';
const SO_DIA = /^\d{4}-\d{2}-\d{2}$/;

function lerData(valor: unknown, campo: 'de' | 'ate'): string | undefined {
  if (valor === undefined || valor === null || String(valor).trim() === '') return undefined;
  const texto = String(valor).trim();
  const iso = SO_DIA.test(texto) ? `${texto}T${campo === 'de' ? '00:00:00.000' : '23:59:59.999'}${FUSO_PAINEL}` : texto;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new BadRequestException(`Data inválida em "${campo}": use AAAA-MM-DD.`);
  return new Date(ms).toISOString();
}

const texto = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

/** Lê e valida a query string (400 com mensagem clara em caso de erro). */
export function lerFiltroPropostas(query: Record<string, unknown> = {}): FiltroPropostas {
  const statusTexto = texto(query.status);
  let status: StatusProposta[] | undefined;
  if (statusTexto) {
    const lista = statusTexto.split(',').map((s) => s.trim()).filter(Boolean);
    const invalidos = lista.filter((s) => !ehStatusProposta(s));
    if (invalidos.length > 0) throw new BadRequestException(`Status inválido: ${invalidos.join(', ')}.`);
    status = [...new Set(lista)] as StatusProposta[];
  }
  const de = lerData(query.de, 'de');
  const ate = lerData(query.ate, 'ate');
  if (de && ate && de > ate) throw new BadRequestException('O início do período ("de") é depois do fim ("ate").');
  const ordenar = texto(query.ordenar) ?? 'data';
  if (!(CAMPOS_ORDENACAO as readonly string[]).includes(ordenar)) {
    throw new BadRequestException(`Não dá para ordenar por "${ordenar}". Use: ${CAMPOS_ORDENACAO.join(', ')}.`);
  }
  const direcaoTexto = (texto(query.direcao) ?? (ordenar === 'data' ? 'desc' : 'asc')).toLowerCase();
  if (direcaoTexto !== 'asc' && direcaoTexto !== 'desc') throw new BadRequestException('A direção da ordenação é "asc" ou "desc".');
  return {
    ...(status ? { status } : {}),
    ...(texto(query.tecnico) ? { tecnico: texto(query.tecnico) } : {}),
    ...(de ? { de } : {}),
    ...(ate ? { ate } : {}),
    ...(texto(query.busca) ? { busca: texto(query.busca)!.toLowerCase() } : {}),
    ordenar: ordenar as CampoOrdenacao,
    direcao: direcaoTexto,
  };
}

/** Data que o período e a ordenação usam. */
export const dataDaProposta = (p: Pick<PropostaFiltravel, 'dataGeracao' | 'atualizadaEm'>) => p.dataGeracao ?? p.atualizadaEm;

/** Só o recorte de período e técnico — base das métricas do funil. */
export function noPeriodoEDoTecnico<T extends PropostaFiltravel>(lista: readonly T[], f: Pick<FiltroPropostas, 'de' | 'ate' | 'tecnico'>): T[] {
  return lista.filter((p) => {
    const quando = Date.parse(dataDaProposta(p));
    if (f.de && quando < Date.parse(f.de)) return false;
    if (f.ate && quando > Date.parse(f.ate)) return false;
    return !f.tecnico || p.idTecnico === f.tecnico;
  });
}

const comparador = (campo: CampoOrdenacao) => {
  const txt = (a: string | null, b: string | null) => (a ?? '').localeCompare(b ?? '', 'pt-BR', { sensitivity: 'base', numeric: true });
  switch (campo) {
    case 'cliente': return (a: PropostaFiltravel, b: PropostaFiltravel) => txt(a.cliente, b.cliente);
    case 'numero': return (a: PropostaFiltravel, b: PropostaFiltravel) => txt(a.numero, b.numero);
    case 'tecnico': return (a: PropostaFiltravel, b: PropostaFiltravel) => txt(a.tecnico, b.tecnico);
    case 'status': return (a: PropostaFiltravel, b: PropostaFiltravel) => txt(a.status, b.status);
    case 'potencia': return (a: PropostaFiltravel, b: PropostaFiltravel) => a.potenciaKwp - b.potenciaKwp;
    case 'valor': return (a: PropostaFiltravel, b: PropostaFiltravel) => a.valorTotal - b.valorTotal;
    case 'data': return (a: PropostaFiltravel, b: PropostaFiltravel) => Date.parse(dataDaProposta(a)) - Date.parse(dataDaProposta(b));
  }
};

/** Aplica o filtro completo e a ordenação (estável: empate desempata pela data, mais nova primeiro). */
export function filtrarPropostas<T extends PropostaFiltravel>(lista: readonly T[], f: FiltroPropostas): T[] {
  const status = f.status ? new Set<string>(f.status) : null;
  const filtradas = noPeriodoEDoTecnico(lista, f)
    .filter((p) => !status || status.has(p.status))
    .filter((p) => !f.busca || [p.numero, p.cliente, p.cidade].some((t) => t?.toLowerCase().includes(f.busca!)));
  const cmp = comparador(f.ordenar);
  const sinal = f.direcao === 'asc' ? 1 : -1;
  const porData = comparador('data');
  return filtradas.sort((a, b) => sinal * cmp(a, b) || -porData(a, b));
}
