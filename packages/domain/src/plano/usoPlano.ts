/**
 * SCRUM-95 / SCRUM-94 — uso do plano da empresa e catálogo de planos.
 *
 * RN05 / D11: o Freemium permite 25 propostas geradas por mês, **por empresa**
 * (não por técnico), contadas na primeira passagem para "Gerada". O contador
 * zera no primeiro dia do mês seguinte (UTC, igual à API).
 *
 * As mesmas funções alimentam o app (cartão "Plano Free" da Home e o bloqueio
 * antes de gerar), o painel web (Dashboard e "Plano e Assinatura") e a API
 * (`GET /sync/plano`), para que os três mostrem o mesmo número.
 */

export type TipoPlano = 'Freemium' | 'Mensal' | 'Anual';

export interface DefinicaoPlano {
  tipo: TipoPlano;
  /** Propostas geradas por mês, por empresa; `null` = ilimitado. */
  limitePropostasMes: number | null;
  /** Valor cobrado por ciclo, em reais. No MVP a cobrança é simulada (D07). */
  preco: number;
  ciclo: 'mensal' | 'anual' | null;
  beneficios: readonly string[];
}

/**
 * Planos oferecidos no MVP. Os valores dos planos pagos são de exemplo (protótipo
 * "Web Plano e Assinatura"); a cobrança é simulada, sem pagamento real.
 */
export const PLANOS: Readonly<Record<TipoPlano, DefinicaoPlano>> = Object.freeze({
  Freemium: {
    tipo: 'Freemium',
    limitePropostasMes: 25,
    preco: 0,
    ciclo: null,
    beneficios: ['Até 25 propostas comerciais por mês', 'Catálogo de equipamentos', 'Técnicos ilimitados no app', 'Suporte por e-mail'],
  },
  Mensal: {
    tipo: 'Mensal',
    limitePropostasMes: 100,
    preco: 290,
    ciclo: 'mensal',
    beneficios: ['Até 100 propostas por mês', 'Catálogo completo integrado', 'Simulação de sombreamento', 'Suporte prioritário'],
  },
  Anual: {
    tipo: 'Anual',
    limitePropostasMes: null,
    preco: 2900,
    ciclo: 'anual',
    beneficios: ['Propostas ilimitadas', 'Integração por API (ERP/CRM)', 'Treinamento da equipe', 'Gerente de conta'],
  },
});

export const TIPOS_PLANO: readonly TipoPlano[] = ['Freemium', 'Mensal', 'Anual'];

export const ehTipoPlano = (valor: unknown): valor is TipoPlano => typeof valor === 'string' && (TIPOS_PLANO as readonly string[]).includes(valor);

/** Fração do limite a partir da qual o app e a web avisam que o limite está perto. */
export const FRACAO_ALERTA_PLANO = 0.8;

/** Primeiro instante (UTC) do mês de `agora`. */
export function inicioDoMesUtc(agora: Date = new Date()): Date {
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1));
}

/** Primeiro instante (UTC) do mês seguinte — quando o contador zera. */
export function inicioDoProximoMesUtc(agora: Date = new Date()): Date {
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 1));
}

export interface EntradaUsoPlano {
  /** Propostas da empresa que já passaram para "Gerada" neste mês. */
  usadas: number;
  /** Limite do plano; `null` = ilimitado. */
  limite: number | null;
  agora?: Date;
}

export interface UsoPlano {
  usadas: number;
  limite: number | null;
  /** Quantas ainda podem ser geradas no mês; `null` = ilimitado. Nunca negativo. */
  restantes: number | null;
  /** Fração usada (0–1, limitada a 1); 0 quando ilimitado. */
  fracaoUsada: number;
  /** Já não dá para gerar outra proposta neste mês. */
  atingido: boolean;
  /** Passou de 80% do limite (avisar antes do bloqueio). */
  perto: boolean;
  /** Geradas além do limite (offline, aceitas e sinalizadas — SCRUM-436). */
  excedentes: number;
  /** ISO do instante em que o contador zera. */
  reiniciaEm: string;
  /** Dias inteiros (arredondados para cima) até zerar. */
  diasParaReiniciar: number;
}

/** Uso do plano no mês: usadas, restantes, se atingiu e quando zera (SCRUM-95). */
export function calcularUsoPlano({ usadas, limite, agora = new Date() }: EntradaUsoPlano): UsoPlano {
  const u = Math.max(0, Math.floor(Number.isFinite(usadas) ? usadas : 0));
  const l = limite === null || !Number.isFinite(limite) ? null : Math.max(0, Math.floor(limite));
  const reinicia = inicioDoProximoMesUtc(agora);
  const dias = Math.max(0, Math.ceil((reinicia.getTime() - agora.getTime()) / 86_400_000));
  if (l === null) {
    return { usadas: u, limite: null, restantes: null, fracaoUsada: 0, atingido: false, perto: false, excedentes: 0, reiniciaEm: reinicia.toISOString(), diasParaReiniciar: dias };
  }
  const fracao = l === 0 ? 1 : Math.min(1, u / l);
  return {
    usadas: u,
    limite: l,
    restantes: Math.max(0, l - u),
    fracaoUsada: fracao,
    atingido: u >= l,
    perto: fracao >= FRACAO_ALERTA_PLANO,
    excedentes: Math.max(0, u - l),
    reiniciaEm: reinicia.toISOString(),
    diasParaReiniciar: dias,
  };
}

/** Texto curto para o app e a web: "18 de 25 usadas · restam 7". */
export function descreverUsoPlano(uso: UsoPlano): string {
  if (uso.limite === null) return `${uso.usadas} ${uso.usadas === 1 ? 'proposta gerada' : 'propostas geradas'} no mês · plano ilimitado`;
  const restam = uso.restantes === 1 ? 'resta 1' : `restam ${uso.restantes}`;
  return `${uso.usadas} de ${uso.limite} usadas · ${uso.atingido ? 'limite atingido' : restam}`;
}
