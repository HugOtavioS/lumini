import { describe, expect, it } from 'vitest';

import { calcularMetricasFunil, diasAteFechar, metricasPorTecnico, type PropostaFunil } from './metricasFunil';

const d = (dia: number, hora = 0) => new Date(Date.UTC(2026, 9, dia, hora)).toISOString();

const propostas: PropostaFunil[] = [
  // Aprovada em 10 dias, passando por negociação no dia 3.
  { id: 'a', status: 'Aprovada', idTecnico: 't1', dataGeracao: d(1), valorTotal: 20000, transicoes: [{ status: 'Aprovada', em: d(11) }, { status: 'Gerada', em: d(1) }, { status: 'Em negociação', em: d(3) }] },
  // Recusada em 4 dias, direto de "Gerada".
  { id: 'b', status: 'Recusada', idTecnico: 't1', dataGeracao: d(2), valorTotal: 15000, transicoes: [{ status: 'Gerada', em: d(2) }, { status: 'Recusada', em: d(6) }] },
  // Aprovada em 2 dias, sem data_geracao (usa a transição "Gerada").
  { id: 'c', status: 'Aprovada', idTecnico: 't2', dataGeracao: null, valorTotal: 40000, transicoes: [{ status: 'Gerada', em: d(5) }, { status: 'Em negociação', em: d(6) }, { status: 'Aprovada', em: d(7) }] },
  // Em aberto.
  { id: 'd', status: 'Em negociação', idTecnico: 't2', dataGeracao: d(8), valorTotal: 30000, transicoes: [{ status: 'Gerada', em: d(8) }, { status: 'Em negociação', em: d(9, 12) }] },
  { id: 'e', status: 'Gerada', idTecnico: 't1', dataGeracao: d(9), valorTotal: 10000, transicoes: [{ status: 'Gerada', em: d(9) }] },
  // Rascunho não entra no funil.
  { id: 'f', status: 'Em elaboração', idTecnico: 't1', dataGeracao: null, transicoes: [] },
];

describe('calcularMetricasFunil (SCRUM-93)', () => {
  const m = calcularMetricasFunil(propostas);

  it('conta etapas e taxas de conversão', () => {
    expect(m).toMatchObject({ total: 5, emAberto: 2, encerradas: 3, aprovadas: 2, recusadas: 1 });
    expect(m.taxaConversao).toBeCloseTo(2 / 3);
    expect(m.taxaAprovacaoGeral).toBeCloseTo(2 / 5);
    expect(m.etapas).toMatchObject({ geradas: 5, negociadas: 3, aprovadas: 2 });
    expect(m.etapas.taxaGeradaParaNegociacao).toBeCloseTo(3 / 5);
    expect(m.etapas.taxaNegociacaoParaAprovacao).toBeCloseTo(2 / 3);
  });

  it('tempo médio e mediana de fechamento, da geração ao status final', () => {
    // 10, 4 e 2 dias.
    expect(m.tempoMedioFechamentoDias).toBe(5.3);
    expect(m.medianaFechamentoDias).toBe(4);
    expect(m.tempoMedioAprovacaoDias).toBe(6);
    // 2, 1 e 1,5 dias até negociar.
    expect(m.tempoMedioAteNegociacaoDias).toBe(1.5);
    expect(m.ticketMedioAprovado).toBe(30000);
  });

  it('sem propostas encerradas, as taxas e tempos ficam nulos', () => {
    const vazio = calcularMetricasFunil([propostas[4]!]);
    expect(vazio.taxaConversao).toBeNull();
    expect(vazio.tempoMedioFechamentoDias).toBeNull();
    expect(vazio.ticketMedioAprovado).toBeNull();
    expect(calcularMetricasFunil([]).taxaAprovacaoGeral).toBeNull();
  });

  it('diasAteFechar: proposta em aberto ou sem data dá null', () => {
    expect(diasAteFechar(propostas[0]!)).toBe(10);
    expect(diasAteFechar(propostas[3]!)).toBeNull();
    expect(diasAteFechar({ id: 'x', status: 'Aprovada', dataGeracao: null, transicoes: [{ status: 'Aprovada', em: d(3) }] })).toBeNull();
  });

  it('por técnico', () => {
    const [t1, t2] = metricasPorTecnico(propostas, [{ id: 't1', nome: 'Carlos' }, { id: 't2', nome: 'Ana' }]);
    expect(t1).toMatchObject({ nome: 'Carlos', total: 3, aprovadas: 1, recusadas: 1, tempoMedioFechamentoDias: 7 });
    expect(t2).toMatchObject({ nome: 'Ana', total: 2, aprovadas: 1, taxaConversao: 1, tempoMedioFechamentoDias: 2 });
  });
});
