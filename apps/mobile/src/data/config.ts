import { avaliarUrlApi } from '@lumini/sync';

// Configuração lida das variáveis EXPO_PUBLIC_* (arquivo .env.local do app).
//
// Sem EXPO_PUBLIC_API_URL o app roda em modo de demonstração: a sincronização é
// simulada e nada sai do aparelho. Com a API do Misael no ar (SCRUM-30), basta
// definir a URL para a fila real do @lumini/sync assumir:
//
//   EXPO_PUBLIC_API_URL=https://api.lumini.app
//
// SCRUM-100 (RNF06): o build de produção só aceita https://. Em desenvolvimento
// (`__DEV__`) também aceita http:// para localhost, emulador (10.0.2.2) e IP da
// rede local, que é como o rodar-tudo.cmd liga o Expo à API do computador.
// A validação do certificado é a do Android/iOS — o app nunca a desliga.

// EXPO_PUBLIC_LUMINI_API_URL é o nome usado na entrega do Misael (SCRUM-18);
// os dois funcionam. Acesso literal, para o bundler substituir o valor.
const urlConfigurada = (process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_LUMINI_API_URL || '').trim();

/** Build de desenvolvimento (Metro). Fora do React Native (testes), conta como desenvolvimento. */
export const emDesenvolvimento = typeof __DEV__ === 'undefined' ? true : __DEV__;

const avaliacao = urlConfigurada ? avaliarUrlApi(urlConfigurada, { permitirHttpLocal: emDesenvolvimento }) : null;
if (avaliacao && !avaliacao.ok) console.warn(`[config] ${avaliacao.motivo} O app vai rodar em modo de demonstração.`);

export const config = {
  /** Endereço da API, sem a barra final; vazio = modo de demonstração. */
  apiUrl: avaliacao?.ok ? avaliacao.url : '',
  hasApi: avaliacao?.ok === true,
  /** Motivo de a URL configurada ter sido recusada (HTTP fora de desenvolvimento). */
  apiUrlError: avaliacao && !avaliacao.ok ? avaliacao.motivo : null,
  /** Repassado ao transporte da fila (SCRUM-100). */
  permitirHttpLocal: emDesenvolvimento,
} as const;
