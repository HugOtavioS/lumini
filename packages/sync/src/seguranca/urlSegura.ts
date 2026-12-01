/**
 * SCRUM-100 (RNF06) — HTTPS/TLS obrigatório entre app/painel e API.
 *
 * Regra única para o app, o painel e o transporte da fila:
 * - `https://` sempre pode;
 * - `http://` só para endereços locais de desenvolvimento (localhost, emulador
 *   Android `10.0.2.2`, rede privada 10/8, 172.16/12, 192.168/16 e `*.local`),
 *   e apenas quando `permitirHttpLocal` está ligado — os builds de produção
 *   desligam;
 * - qualquer outro `http://` é recusado: token JWT e dados de clientes nunca
 *   trafegam em texto puro na internet.
 *
 * A validação do certificado fica com a pilha TLS de cada plataforma (Android,
 * iOS, navegador e Node): nenhum cliente do Lumini desliga essa verificação, e
 * a API se recusa a subir em produção com `NODE_TLS_REJECT_UNAUTHORIZED=0`.
 *
 * Não usa `URL` (o polyfill do React Native não implementa `hostname`).
 */

export class ErroUrlInsegura extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroUrlInsegura';
  }
}

export interface OpcoesUrlSegura {
  /** Aceita `http://` em endereços locais (desenvolvimento). Padrão: true. */
  permitirHttpLocal?: boolean;
}

export type AvaliacaoUrl =
  | { ok: true; url: string; protocolo: 'https' | 'http'; host: string }
  | { ok: false; motivo: string };

const PADRAO = /^(https?):\/\/(\[[^\]]+\]|[^/:?#\s]+)(?::(\d{1,5}))?(?:[/?#]|$)/i;

/** Endereço de desenvolvimento (loopback, emulador, rede privada ou mDNS). */
export function ehHostLocal(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local')) return true;
  if (h === '::1') return true;
  const ip = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ip) return false;
  const [a, b] = [Number(ip[1]), Number(ip[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** Avalia o endereço da API sem lançar erro. A URL devolvida vem sem a barra final. */
export function avaliarUrlApi(url: string, opcoes: OpcoesUrlSegura = {}): AvaliacaoUrl {
  const texto = String(url ?? '').trim().replace(/\/+$/, '');
  const m = texto.match(PADRAO);
  if (!m) return { ok: false, motivo: `Endereço da API inválido: "${texto}". Use https://servidor.` };
  const protocolo = m[1]!.toLowerCase() as 'https' | 'http';
  const host = m[2]!;
  if (protocolo === 'https') return { ok: true, url: texto, protocolo, host };
  const permitirLocal = opcoes.permitirHttpLocal ?? true;
  if (permitirLocal && ehHostLocal(host)) return { ok: true, url: texto, protocolo, host };
  return {
    ok: false,
    motivo: permitirLocal
      ? `A API precisa usar HTTPS (RNF06): "${texto}" não é um endereço local de desenvolvimento.`
      : `A API precisa usar HTTPS (RNF06): "${texto}" foi recusado neste build.`,
  };
}

/** Devolve a URL normalizada ou lança `ErroUrlInsegura`. */
export function exigirUrlSegura(url: string, opcoes: OpcoesUrlSegura = {}): string {
  const r = avaliarUrlApi(url, opcoes);
  if (!r.ok) throw new ErroUrlInsegura(r.motivo);
  return r.url;
}
