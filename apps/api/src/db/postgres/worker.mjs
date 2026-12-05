// Worker do BancoPostgres: mantém UMA conexão com o PostgreSQL e executa as consultas
// pedidas pela thread principal (ver bancoPostgres.ts).
import pg from 'pg';
import { runAsWorker } from 'synckit';

// Devolve os tipos no mesmo formato que o SQLite devolvia, para a API não mudar:
// JSON como texto, datas como ISO 8601, números como number.
const iso = (v) => {
  let s = v.replace(' ', 'T');
  if (/[+-]\d\d$/.test(s)) s += ':00';
  return new Date(s).toISOString();
};
pg.types.setTypeParser(114, (v) => v); // json
pg.types.setTypeParser(3802, (v) => v); // jsonb
pg.types.setTypeParser(1184, iso); // timestamptz
pg.types.setTypeParser(1114, (v) => iso(v + '+00')); // timestamp
pg.types.setTypeParser(1700, (v) => Number(v)); // numeric
pg.types.setTypeParser(20, (v) => Number(v)); // bigint (COUNT, seq)

let cliente = null;
let opcoes = null;
let emTransacao = false;

// O Supabase (pooler) e qualquer PostgreSQL na nuvem derrubam conexões paradas.
// Conexão caída é descartada e refeita na próxima consulta; fora de transação,
// a consulta que pegou a queda é repetida uma vez. Tempos-limite evitam que uma
// conexão morta deixe a API pendurada.
async function conectar() {
  const c = new pg.Client({
    connectionString: opcoes.url,
    // Com a CA (DB_SSL_CA), confere certificado e nome do servidor.
    ssl: !opcoes.ssl ? false : opcoes.ca ? { ca: opcoes.ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    keepAlive: true,
    connectionTimeoutMillis: 10_000,
    query_timeout: 20_000,
  });
  c.on('error', () => {
    if (cliente === c) cliente = null;
  });
  await c.connect();
  await c.query("SET TIME ZONE 'UTC'");
  cliente = c;
  emTransacao = false;
}

const ehQuedaDeConexao = (e) =>
  !e?.severity && /terminat|ECONNRESET|EPIPE|ETIMEDOUT|timeout|not queryable|closed|ended/i.test(String(e?.message ?? e));

async function consultar(sql, params) {
  if (!cliente) await conectar();
  const comando = sql.trimStart().slice(0, 8).toUpperCase();
  try {
    const r = await cliente.query(sql, params);
    if (comando.startsWith('BEGIN')) emTransacao = true;
    else if (comando.startsWith('COMMIT') || comando.startsWith('ROLLBACK')) emTransacao = false;
    return r;
  } catch (e) {
    if (!ehQuedaDeConexao(e)) throw e;
    const repetir = !emTransacao && !comando.startsWith('COMMIT') && !comando.startsWith('ROLLBACK');
    cliente?.end().catch(() => {});
    cliente = null;
    emTransacao = false;
    if (!repetir) throw e;
    await conectar();
    return cliente.query(sql, params);
  }
}

runAsWorker(async (pedido) => {
  if (pedido.acao === 'conectar') {
    opcoes = { url: pedido.url, ssl: pedido.ssl, ca: pedido.ca };
    await conectar();
    return { rows: [], rowCount: 0 };
  }
  if (pedido.acao === 'fechar') {
    await cliente?.end();
    cliente = null;
    return { rows: [], rowCount: 0 };
  }
  const r = await consultar(pedido.sql, pedido.params);
  const ultimo = Array.isArray(r) ? r[r.length - 1] : r;
  return { rows: ultimo?.rows ?? [], rowCount: ultimo?.rowCount ?? 0 };
});
