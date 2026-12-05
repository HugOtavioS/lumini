// Configuração da API, lida das variáveis de ambiente (arquivo .env, opcional).
//
//   PORT=3000
//   LUMINI_DB=./dados/lumini.db       (SQLite local; ":memory:" nos testes)
//   JWT_SECRET=troque-isto            (obrigatório fora do desenvolvimento)
//   LUMINI_SEED=sim                    (cria a empresa de demonstração se o banco estiver vazio)
//   CORS_ORIGENS=http://localhost:5173,http://localhost:8081
//   LIMITE_REQ_MINUTO=300              (SCRUM-32; 0 desliga)
//   LIMITE_TENTATIVAS_LOGIN=5          (senhas erradas por e-mail + IP em 15 min)
//   LIMITE_CORPO=2mb                   (tamanho máximo do corpo das requisições)
//   CONFIAR_PROXY=sim                  (atrás de Nginx/ALB na EC2: usa o IP do X-Forwarded-For)
//   EXIGIR_HTTPS=sim                   (SCRUM-100; padrão: sim em produção, não em desenvolvimento)
//   TLS_CERT=/caminho/cert.pem         (opcional: a API sobe direto em HTTPS)
//   TLS_KEY=/caminho/chave.pem
//   DATABASE_URL=postgres://usuario:senha@HOST:5432/postgres
//                                      (com ela, usa o PostgreSQL (Supabase) no lugar do SQLite)
//   DB_SSL=sim                         ("nao" para um PostgreSQL local sem TLS)
//   DB_SSL_CA=/caminho/prod-ca-2021.crt (certificado do Supabase: confere o servidor do banco)

export interface ConfigApi {
  porta: number;
  caminhoBanco: string;
  /** PostgreSQL (Supabase/RDS). Vazio = SQLite em `caminhoBanco`. */
  urlBanco: string | null;
  sslBanco: boolean;
  /** Caminho do certificado da CA do banco; com ele o certificado do servidor é conferido. */
  caBanco: string | null;
  segredoJwt: string;
  semear: boolean;
  origensCors: string[] | true;
  /** Validade do token de acesso e do refresh token, em segundos. */
  validadeAcessoS: number;
  validadeRefreshS: number;
  /** SCRUM-32 — limitação de uso. */
  limites: { requisicoesPorMinuto: number; tentativasLogin: number; janelaLoginS: number; corpoMaximo: string; confiarProxy: boolean };
  /** SCRUM-100 (RNF06) — HTTPS/TLS obrigatório. */
  seguranca: { exigirHttps: boolean; hstsMaxAgeS: number; tls: { cert: string; chave: string } | null };
}

export const CONFIG = Symbol('CONFIG');

const SEGREDO_DESENVOLVIMENTO = 'lumini-dev-segredo-nao-usar-em-producao';

export function lerConfig(env: NodeJS.ProcessEnv = process.env): ConfigApi {
  const segredoJwt = env.JWT_SECRET?.trim() || SEGREDO_DESENVOLVIMENTO;
  if (segredoJwt === SEGREDO_DESENVOLVIMENTO && env.NODE_ENV === 'production') {
    throw new Error('Defina JWT_SECRET para rodar em produção.');
  }
  const producao = env.NODE_ENV === 'production';
  // RNF06: validação de certificado nunca desligada em produção (afeta todo fetch/https do Node).
  if (producao && env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('NODE_TLS_REJECT_UNAUTHORIZED=0 desliga a validação de certificados TLS. Remova-a para rodar em produção (RNF06).');
  }
  const cert = env.TLS_CERT?.trim() ?? '';
  const chave = env.TLS_KEY?.trim() ?? '';
  if ((cert === '') !== (chave === '')) throw new Error('Defina TLS_CERT e TLS_KEY juntas para a API subir em HTTPS.');
  const origens = env.CORS_ORIGENS?.split(',').map((o) => o.trim()).filter(Boolean);
  return {
    porta: Number(env.PORT) || 3000,
    caminhoBanco: env.LUMINI_DB?.trim() || './dados/lumini.db',
    urlBanco: env.DATABASE_URL?.trim() || null,
    sslBanco: (env.DB_SSL ?? 'sim').toLowerCase() !== 'nao',
    caBanco: env.DB_SSL_CA?.trim() || null,
    segredoJwt,
    semear: (env.LUMINI_SEED ?? 'sim').toLowerCase() !== 'nao',
    origensCors: origens && origens.length > 0 ? origens : true,
    validadeAcessoS: 60 * 60,
    validadeRefreshS: 30 * 24 * 60 * 60,
    limites: {
      requisicoesPorMinuto: inteiro(env.LIMITE_REQ_MINUTO, 300),
      tentativasLogin: Math.max(1, inteiro(env.LIMITE_TENTATIVAS_LOGIN, 5)),
      janelaLoginS: 15 * 60,
      corpoMaximo: env.LIMITE_CORPO?.trim() || '2mb',
      confiarProxy: (env.CONFIAR_PROXY ?? 'nao').toLowerCase() === 'sim',
    },
    seguranca: {
      exigirHttps: (env.EXIGIR_HTTPS ?? (producao ? 'sim' : 'nao')).toLowerCase() === 'sim',
      hstsMaxAgeS: inteiro(env.HSTS_MAX_AGE_S, 31_536_000),
      tls: cert && chave ? { cert, chave } : null,
    },
  };
}

function inteiro(valor: string | undefined, padrao: number): number {
  const n = Number(valor);
  return valor !== undefined && valor.trim() !== '' && Number.isInteger(n) && n >= 0 ? n : padrao;
}
