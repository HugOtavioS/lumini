import { describe, expect, it } from 'vitest';

import { criarTransporteHttp } from '../transporte';
import { avaliarUrlApi, ehHostLocal, ErroUrlInsegura, exigirUrlSegura } from './urlSegura';

describe('SCRUM-100 — URL da API só com HTTPS (RNF06)', () => {
  it('https sempre passa e perde a barra final', () => {
    expect(exigirUrlSegura('https://api.lumini.app/', { permitirHttpLocal: false })).toBe('https://api.lumini.app');
    expect(exigirUrlSegura('HTTPS://api.lumini.app:8443/v1')).toBe('HTTPS://api.lumini.app:8443/v1');
  });

  it('http na internet é recusado mesmo em desenvolvimento', () => {
    expect(() => exigirUrlSegura('http://api.lumini.app')).toThrow(ErroUrlInsegura);
    expect(() => exigirUrlSegura('http://54.207.10.20:3000')).toThrow(/HTTPS/);
  });

  it('http local só em desenvolvimento (localhost, emulador e rede privada)', () => {
    for (const url of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://10.0.2.2:3000', 'http://192.168.0.15:3000', 'http://172.20.1.2', 'http://[::1]:3000', 'http://note-do-hugo.local:3000']) {
      expect(avaliarUrlApi(url).ok, url).toBe(true);
      expect(avaliarUrlApi(url, { permitirHttpLocal: false }).ok, url).toBe(false);
    }
  });

  it('endereços que só parecem locais não passam', () => {
    expect(ehHostLocal('172.32.0.1')).toBe(false);
    expect(ehHostLocal('192.169.0.1')).toBe(false);
    expect(ehHostLocal('localhost.evil.com')).toBe(false);
    expect(avaliarUrlApi('ftp://api.lumini.app').ok).toBe(false);
    expect(avaliarUrlApi('api.lumini.app').ok).toBe(false);
  });

  it('o transporte da fila recusa criar com URL insegura', () => {
    expect(() => criarTransporteHttp({ urlBase: 'http://api.lumini.app', obterToken: () => null })).toThrow(ErroUrlInsegura);
    expect(() => criarTransporteHttp({ urlBase: 'http://localhost:3000', obterToken: () => null, permitirHttpLocal: false })).toThrow(ErroUrlInsegura);
    expect(() => criarTransporteHttp({ urlBase: 'https://api.lumini.app', obterToken: () => null, permitirHttpLocal: false })).not.toThrow();
  });
});
