import type { NextFunction, Request, Response } from 'express';

// SCRUM-100 (RNF06) — HTTPS/TLS obrigatório.
//
// A API pode receber TLS de dois jeitos:
// 1. atrás do ALB/Nginx na EC2, que termina o TLS e avisa com
//    `X-Forwarded-Proto: https` (exige CONFIAR_PROXY=sim, senão o Express
//    ignora o cabeçalho e qualquer cliente poderia forjá-lo);
// 2. direto, com TLS_CERT e TLS_KEY (Nest sobe em HTTPS).
//
// Com EXIGIR_HTTPS ligado (padrão em produção), requisição que chegou em HTTP
// puro é recusada com 403 — não redireciona, porque o redirecionamento só
// acontece depois que o token JWT já viajou aberto. Respostas em HTTPS levam
// HSTS, para o navegador do painel nunca mais tentar HTTP.

export interface ConfigHttps {
  exigirHttps: boolean;
  /** max-age do Strict-Transport-Security, em segundos (0 desliga). */
  hstsMaxAgeS: number;
}

/** A verificação de saúde do balanceador costuma vir em HTTP interno. */
const CAMINHOS_LIVRES = new Set(['/saude']);

export const MENSAGEM_HTTPS = 'HTTPS obrigatório (RNF06). Use o endereço https:// da API.';

export function middlewareHttps(cfg: ConfigHttps) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.secure) {
      if (cfg.hstsMaxAgeS > 0) res.setHeader('Strict-Transport-Security', `max-age=${cfg.hstsMaxAgeS}; includeSubDomains`);
      return next();
    }
    if (!cfg.exigirHttps || CAMINHOS_LIVRES.has(req.path)) return next();
    res.status(403).json({ statusCode: 403, error: 'Forbidden', message: MENSAGEM_HTTPS });
  };
}
