// Gera o hash de senha no formato da API (scrypt$<sal>$<hash>, src/auth/senha.ts)
// para a carga inicial de usuários no banco (deploy/supabase/dados_iniciais.exemplo.sql).
//
//   node apps/api/scripts/hash-senha.mjs 'senha-provisoria'
import { randomBytes, scryptSync } from 'node:crypto';

const senha = process.argv[2];
if (!senha || senha.length < 8) {
  console.error('Uso: node apps/api/scripts/hash-senha.mjs <senha com 8 ou mais caracteres>');
  process.exit(1);
}
const sal = randomBytes(16).toString('base64url');
console.log(`scrypt$${sal}$${scryptSync(senha, sal, 64).toString('base64url')}`);
