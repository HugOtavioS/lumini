import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { lerConfig } from '../src/config';
import { criarApp } from '../src/criarApp';

// SCRUM-100 (RNF06) — HTTPS/TLS obrigatório.

describe('configuração', () => {
  it('em produção exige HTTPS por padrão; em desenvolvimento, não', () => {
    expect(lerConfig({ NODE_ENV: 'production', JWT_SECRET: 'x' }).seguranca.exigirHttps).toBe(true);
    expect(lerConfig({}).seguranca.exigirHttps).toBe(false);
    expect(lerConfig({ EXIGIR_HTTPS: 'sim' }).seguranca.exigirHttps).toBe(true);
  });

  it('não sobe em produção com a validação de certificado desligada', () => {
    expect(() => lerConfig({ NODE_ENV: 'production', JWT_SECRET: 'x', NODE_TLS_REJECT_UNAUTHORIZED: '0' })).toThrow(/validação de certificados/);
  });

  it('TLS_CERT e TLS_KEY andam juntas', () => {
    expect(() => lerConfig({ TLS_CERT: '/tmp/cert.pem' })).toThrow(/TLS_CERT e TLS_KEY/);
    expect(lerConfig({ TLS_CERT: '/c.pem', TLS_KEY: '/k.pem' }).seguranca.tls).toEqual({ cert: '/c.pem', chave: '/k.pem' });
  });
});

describe('API atrás do balanceador com EXIGIR_HTTPS=sim', () => {
  let app: INestApplication;
  let url: string;
  let pasta: string;
  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'lumini-https-'));
    const cfg = lerConfig({ EXIGIR_HTTPS: 'sim', CONFIAR_PROXY: 'sim' });
    app = await criarApp({ ...cfg, caminhoBanco: join(pasta, 'lumini.db'), segredoJwt: 'teste' }, false);
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  });
  afterAll(async () => {
    await app?.close();
    rmSync(pasta, { recursive: true, force: true });
  });

  it('HTTP puro é recusado com 403 antes de ler o login', async () => {
    const r = await fetch(`${url}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'carlos@lumini.com', senha: 'lumini123' }) });
    expect(r.status).toBe(403);
    expect(((await r.json()) as { message: string }).message).toMatch(/HTTPS obrigatório/);
  });

  it('a verificação de saúde do balanceador continua em HTTP', async () => {
    expect((await fetch(`${url}/saude`)).status).toBe(200);
  });

  it('com X-Forwarded-Proto: https passa e devolve HSTS', async () => {
    const r = await fetch(`${url}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
      body: JSON.stringify({ email: 'carlos@lumini.com', senha: 'lumini123' }),
    });
    expect(r.status).toBe(200);
    expect(r.headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains');
  });
});

describe('sem CONFIAR_PROXY o cabeçalho X-Forwarded-Proto não é aceito', () => {
  let app: INestApplication;
  let url: string;
  let pasta: string;
  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'lumini-https2-'));
    app = await criarApp({ ...lerConfig({ EXIGIR_HTTPS: 'sim' }), caminhoBanco: join(pasta, 'lumini.db'), segredoJwt: 'teste' }, false);
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  });
  afterAll(async () => {
    await app?.close();
    rmSync(pasta, { recursive: true, force: true });
  });

  it('cliente não consegue forjar HTTPS', async () => {
    expect((await fetch(`${url}/auth/me`, { headers: { 'x-forwarded-proto': 'https' } })).status).toBe(403);
  });
});
