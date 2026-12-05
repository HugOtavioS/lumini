import { criarApp } from './criarApp';
import { lerConfig } from './config';

const config = lerConfig();
const app = await criarApp(config);
await app.listen(config.porta, '0.0.0.0');
const protocolo = config.seguranca.tls ? 'https' : 'http';
const banco = config.urlBanco ? 'PostgreSQL ' + new URL(config.urlBanco).host : config.caminhoBanco;
console.log(`\n  Lumini API em ${protocolo}://localhost:${config.porta}  (banco: ${banco})`);
if (config.seguranca.exigirHttps) console.log('  HTTPS obrigatório (RNF06): requisições em HTTP puro são recusadas.');
console.log('  Saúde: GET /saude  ·  Login: POST /auth/login  ·  Painel: GET /admin/resumo\n');
