import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search, X } from 'lucide-react';
import { STATUS_PROPOSTA } from '@lumini/sync';

import { api, query } from '../api';
import { Aviso, Carregando, SeloStatus, Topo, useDados } from '../components/comum';
import { brl, data, num } from '../formato';
import type { PropostaLista, UsuarioEquipe } from '../tipos';

function exportarCsv(linhas: PropostaLista[]) {
  const cab = ['Número', 'Cliente', 'Cidade', 'Técnico', 'Potência (kWp)', 'Valor (R$)', 'Status', 'Data'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const corpo = linhas.map((p) => [p.numero, p.cliente, p.cidade, p.tecnico, num(p.potenciaKwp), p.valorTotal.toFixed(2).replace('.', ','), p.status, data(p.dataGeracao)].map(esc).join(';'));
  const blob = new Blob([`﻿${[cab.join(';'), ...corpo].join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `propostas-lumini-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

type Coluna = 'cliente' | 'numero' | 'tecnico' | 'potencia' | 'valor' | 'data' | 'status';
const COLUNAS: Array<{ campo: Coluna; rotulo: string; direita?: boolean }> = [
  { campo: 'cliente', rotulo: 'Cliente' },
  { campo: 'numero', rotulo: 'Número' },
  { campo: 'tecnico', rotulo: 'Técnico' },
  { campo: 'potencia', rotulo: 'Potência', direita: true },
  { campo: 'valor', rotulo: 'Valor', direita: true },
  { campo: 'data', rotulo: 'Data' },
  { campo: 'status', rotulo: 'Status' },
];
const FILTROS = ['status', 'tecnico', 'de', 'ate', 'busca'] as const;

// SCRUM-92 (RF22): a API filtra e ordena (GET /admin/propostas). Os filtros
// ficam na URL, então o link do Dashboard ("?status=Gerada") e o voltar do
// navegador mantêm a seleção.
export function Propostas() {
  const [params, setParams] = useSearchParams();
  const ler = (k: string) => params.get(k) ?? '';
  const ordenar = (ler('ordenar') || 'data') as Coluna;
  const direcao = ler('direcao') || (ordenar === 'data' ? 'desc' : 'asc');
  const [busca, setBusca] = useState(ler('busca'));
  const navegar = useNavigate();

  const definir = (mudancas: Record<string, string>) => {
    const novo = new URLSearchParams(params);
    for (const [k, v] of Object.entries(mudancas)) {
      if (v) novo.set(k, v);
      else novo.delete(k);
    }
    setParams(novo, { replace: true });
  };

  // Busca com espera curta, para não chamar a API a cada tecla.
  useEffect(() => {
    const t = setTimeout(() => {
      if (busca.trim() !== ler('busca')) definir({ busca: busca.trim() });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  const filtro = query({ status: ler('status'), tecnico: ler('tecnico'), de: ler('de'), ate: ler('ate'), busca: ler('busca'), ordenar, direcao });
  const lista = useDados(() => api.get<PropostaLista[]>(`/admin/propostas${filtro}`), [filtro]);
  const equipe = useDados(() => api.get<UsuarioEquipe[]>('/admin/usuarios'));
  const linhas = lista.dados ?? [];
  const temFiltro = FILTROS.some((k) => ler(k));

  // Clicar na coluna ordena por ela; clicar de novo inverte. O padrão fica fora da URL.
  const ordenarPor = (campo: Coluna) => {
    const padrao = campo === 'data' ? 'desc' : 'asc';
    const nova = campo === ordenar ? (direcao === 'asc' ? 'desc' : 'asc') : padrao;
    definir({ ordenar: campo === 'data' ? '' : campo, direcao: nova === padrao ? '' : nova });
  };
  const limpar = () => {
    setBusca('');
    definir(Object.fromEntries(FILTROS.map((k) => [k, ''])));
  };

  return (
    <>
      <Topo titulo="Propostas comerciais">
        <button className="botao" onClick={() => exportarCsv(linhas)} disabled={linhas.length === 0}>
          <Download size={18} /> Exportar CSV
        </button>
      </Topo>
      <div className="conteudo">
        <div className="filtros">
          <select className="entrada" style={{ width: 200 }} value={ler('tecnico')} onChange={(e) => definir({ tecnico: e.target.value })} aria-label="Técnico">
            <option value="">Todos os técnicos</option>
            {(equipe.dados ?? []).filter((u) => u.papel === 'Tecnico').map((u) => (
              <option key={u.id} value={u.id}>{u.nome}</option>
            ))}
          </select>
          <select className="entrada" style={{ width: 190 }} value={ler('status')} onChange={(e) => definir({ status: e.target.value })} aria-label="Status">
            <option value="">Todos os status</option>
            <option value="Gerada,Em negociação,Reaberta">Em aberto</option>
            <option value="Aprovada,Recusada">Encerradas</option>
            {STATUS_PROPOSTA.filter((s) => s !== 'Em elaboração').map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label className="contagem" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            De
            <input className="entrada" type="date" style={{ width: 160 }} value={ler('de')} max={ler('ate') || undefined} onChange={(e) => definir({ de: e.target.value })} aria-label="Gerada a partir de" />
          </label>
          <label className="contagem" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            até
            <input className="entrada" type="date" style={{ width: 160 }} value={ler('ate')} min={ler('de') || undefined} onChange={(e) => definir({ ate: e.target.value })} aria-label="Gerada até" />
          </label>
          <label className="busca">
            <Search size={17} />
            <input className="entrada" placeholder="Buscar cliente, número ou cidade…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          {temFiltro && (
            <button className="botao pequeno" onClick={limpar}>
              <X size={16} /> Limpar filtros
            </button>
          )}
        </div>
        <span className="contagem" style={{ marginTop: -12 }}>
          {linhas.length} {linhas.length === 1 ? 'proposta encontrada' : 'propostas encontradas'}
          {(ler('de') || ler('ate')) && ' · período pela data de geração (horário de Brasília)'}
        </span>
        {lista.erro && <Aviso tipo="erro">{lista.erro}</Aviso>}
        {lista.carregando && !lista.dados ? (
          <Carregando />
        ) : (
          <div className="tabela-caixa">
            <table>
              <thead>
                <tr>
                  {COLUNAS.map((c) => {
                    const ativa = c.campo === ordenar;
                    const Icone = !ativa ? ArrowUpDown : direcao === 'asc' ? ArrowUp : ArrowDown;
                    return (
                      <th key={c.campo} className={c.direita ? 'direita' : undefined} aria-sort={ativa ? (direcao === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" className="ordenar" onClick={() => ordenarPor(c.campo)}>
                          {c.rotulo} <Icone size={13} style={{ opacity: ativa ? 1 : 0.4 }} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {linhas.map((p) => (
                  <tr key={p.id} className="clicavel" onClick={() => navegar(`/propostas/${p.id}`)}>
                    <td className="forte">
                      {p.cliente ?? '—'}
                      <div className="contagem" style={{ fontWeight: 400 }}>{p.cidade}</div>
                    </td>
                    <td className="mono">{p.numero}{p.versao > 1 ? ` · v${p.versao}` : ''}</td>
                    <td>{p.tecnico ?? '—'}</td>
                    <td className="direita mono">{num(p.potenciaKwp)} kWp</td>
                    <td className="direita mono" style={{ fontWeight: 600 }}>{brl(p.valorTotal)}</td>
                    <td>{data(p.dataGeracao ?? p.atualizadaEm)}</td>
                    <td><SeloStatus status={p.status} />{p.excedeuLimite && <> <span className="selo limite" title="Gerada além do limite mensal do plano (RN05)">Acima do limite</span></>}</td>
                  </tr>
                ))}
                {linhas.length === 0 && !lista.erro && (
                  <tr>
                    <td colSpan={7} className="vazio">
                      Nenhuma proposta com esses filtros.{' '}
                      {temFiltro && <button type="button" className="link" onClick={limpar}>Ampliar o período ou limpar os filtros</button>}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
