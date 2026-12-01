import { useState } from 'react';
import { Award, CheckCircle2, Loader2, ReceiptText, X } from 'lucide-react';

import { api } from '../api';
import { Aviso, Carregando, Modal, Topo, toast, useDados } from '../components/comum';
import { brl, data, dataHora } from '../formato';
import type { DefinicaoPlano, Plano as PlanoDados } from '../tipos';

// RF24 / UC13 — SCRUM-94 (upgrade pelo gestor, cobrança simulada, D07) e
// SCRUM-95 (uso restante do limite mensal da empresa).

const precoTexto = (p: DefinicaoPlano) => (p.preco === 0 ? 'R$ 0' : brl(p.preco).replace(',00', ''));
const cicloTexto = (p: DefinicaoPlano) => (p.ciclo === 'anual' ? '/ano' : p.ciclo === 'mensal' ? '/mês' : '');
const limiteTexto = (p: DefinicaoPlano) => (p.limitePropostasMes === null ? 'Propostas ilimitadas' : `${p.limitePropostasMes} propostas/mês`);

export function Plano() {
  const { dados, erro, carregando, setDados } = useDados(() => api.get<PlanoDados>('/admin/plano'));
  const [escolhido, setEscolhido] = useState<DefinicaoPlano | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);

  if (carregando && !dados) return (<><Topo titulo="Plano e assinatura" /><Carregando /></>);
  if (erro || !dados) return (<><Topo titulo="Plano e assinatura" /><div className="conteudo"><Aviso tipo="erro">{erro}</Aviso></div></>);
  const { uso } = dados;

  async function contratar(plano: DefinicaoPlano) {
    setEnviando('upgrade');
    try {
      const novo = await api.post<PlanoDados>('/admin/plano/upgrade', { plano: plano.tipo });
      setDados(novo);
      setEscolhido(null);
      const atendidos = dados!.pendentes;
      toast(`Plano ${plano.tipo} ativo. ${atendidos > 0 ? `${atendidos} ${atendidos === 1 ? 'pedido foi atendido' : 'pedidos foram atendidos'}.` : ''}`.trim());
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    } finally {
      setEnviando(null);
    }
  }

  async function recusar(id: string) {
    setEnviando(id);
    try {
      setDados(await api.post<PlanoDados>(`/admin/plano/solicitacoes/${encodeURIComponent(id)}`, { status: 'Recusada' }));
      toast('Pedido recusado. O técnico é avisado na próxima sincronização.');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    } finally {
      setEnviando(null);
    }
  }

  return (
    <>
      <Topo titulo="Plano e assinatura" />
      <div className="conteudo">
        <section className="cartao" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <span className="kpi"><span className="icone" style={{ width: 48, height: 48, borderRadius: 12 }}><Award size={24} /></span></span>
          <div>
            <h2>Seu plano: Lumini {dados.tipo} <span className="selo Gerada" style={{ verticalAlign: 3 }}>{dados.status}</span></h2>
            <div className="sub">Assinatura desde {data(dados.inicioEm)} · o contador zera em {uso.diasParaReiniciar} {uso.diasParaReiniciar === 1 ? 'dia' : 'dias'} ({data(uso.reiniciaEm)})</div>
          </div>
          <div style={{ marginLeft: 'auto', minWidth: 280 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, marginBottom: 8 }}>
              Propostas no mês <span className="mono" style={{ color: 'var(--laranja-600)' }}>{uso.usadas} / {uso.limite ?? '∞'}</span>
            </div>
            <div className="barra"><i style={{ width: `${uso.fracaoUsada * 100}%`, background: uso.fracaoUsada >= 0.9 ? 'var(--vermelho)' : undefined }} /></div>
            <div className="contagem" style={{ marginTop: 6 }}>
              {uso.restantes === null ? 'Sem limite mensal' : uso.atingido ? 'Limite do mês atingido' : `Restam ${uso.restantes} ${uso.restantes === 1 ? 'proposta' : 'propostas'} para a empresa`}
            </div>
          </div>
        </section>
        {dados.acimaDoLimiteMes > 0 && <Aviso tipo="erro">{dados.acimaDoLimiteMes} {dados.acimaDoLimiteMes === 1 ? 'proposta foi gerada' : 'propostas foram geradas'} offline acima do limite neste mês. Elas aparecem sinalizadas na lista de propostas (RN05).</Aviso>}
        {uso.perto && !uso.atingido && <Aviso>Vocês já usaram {Math.round(uso.fracaoUsada * 100)}% do limite do mês. Quando o limite acabar, o app bloqueia novas propostas até o próximo mês (RN05).</Aviso>}
        {uso.atingido && <Aviso tipo="erro">O limite do mês acabou: os técnicos não conseguem gerar propostas até {data(uso.reiniciaEm)}, a não ser que a empresa faça upgrade.</Aviso>}

        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {dados.planos.map((p) => {
            const atual = p.tipo === dados.tipo;
            const pago = p.preco > 0;
            return (
              <section key={p.tipo} className="cartao" style={{ display: 'flex', flexDirection: 'column', gap: 16, borderColor: atual ? 'var(--laranja-500)' : undefined, borderWidth: atual ? 2 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><h2>{p.tipo}</h2>{atual && <span className="selo Gerada">Plano atual</span>}</div>
                <div>
                  <div style={{ fontSize: 32, fontWeight: 800 }}>{precoTexto(p)}<small style={{ fontSize: 15, fontWeight: 500, color: 'var(--texto-2)' }}>{cicloTexto(p)}</small></div>
                  <div className="contagem">{limiteTexto(p)}</div>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  {p.beneficios.map((i) => <li key={i} style={{ display: 'flex', gap: 8, color: 'var(--azul-600)' }}><CheckCircle2 size={18} color="var(--verde)" style={{ flex: 'none' }} />{i}</li>)}
                </ul>
                <button className={`botao ${atual || !pago ? '' : 'primario'}`} disabled={atual || !pago} onClick={() => setEscolhido(p)}>
                  {atual ? 'Plano atual' : pago ? `Contratar ${p.tipo}` : 'Plano gratuito'}
                </button>
              </section>
            );
          })}
        </div>

        <section className="cartao">
          <h2>Pedidos de upgrade dos técnicos {dados.pendentes > 0 && <span className="selo Reaberta" style={{ verticalAlign: 3 }}>{dados.pendentes} {dados.pendentes === 1 ? 'pendente' : 'pendentes'}</span>}</h2>
          <div className="sub">Enviados pelo app quando o limite do mês acaba (RF28). Contratar um plano atende todos os pendentes.</div>
          {dados.solicitacoesUpgrade.length === 0 ? <div className="vazio">Nenhum pedido até agora.</div> : (
            <table style={{ marginTop: 12 }}>
              <thead><tr><th>Técnico</th><th>Mensagem</th><th>Enviado em</th><th>Status</th><th /></tr></thead>
              <tbody>
                {dados.solicitacoesUpgrade.map((s) => (
                  <tr key={s.id_solicitacao}>
                    <td className="forte">{s.nomeSolicitante ?? 'Técnico removido'}</td>
                    <td>{s.mensagem || <span className="contagem">Sem mensagem</span>}{s.plano_desejado && <div className="contagem">Sugere: {s.plano_desejado}</div>}</td>
                    <td className="contagem">{dataHora(s.criadaEm)}</td>
                    <td>
                      <span className={`selo ${s.status === 'Pendente' ? 'Reaberta' : s.status === 'Atendida' ? 'Aprovada' : 'Recusada'}`}>{s.status}</span>
                      {s.status !== 'Pendente' && s.resolvido_em && <div className="contagem">{dataHora(s.resolvido_em)}</div>}
                    </td>
                    <td className="direita">
                      {s.status === 'Pendente' && (
                        <button className="botao pequeno perigo" disabled={enviando !== null} onClick={() => void recusar(s.id_solicitacao)}>
                          {enviando === s.id_solicitacao ? <Loader2 size={14} className="girar" /> : <X size={14} />} Recusar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="cartao">
          <h2>Histórico da assinatura</h2>
          <div className="sub">Trocas de plano e cobranças (simuladas no MVP)</div>
          {dados.historico.length === 0 ? <div className="vazio">Nenhuma troca de plano ainda.</div> : (
            <table style={{ marginTop: 12 }}>
              <thead><tr><th>Data</th><th>Mudança</th><th className="direita">Valor</th><th>Referência</th><th>Por</th></tr></thead>
              <tbody>
                {dados.historico.map((h) => (
                  <tr key={h.id}>
                    <td className="contagem">{dataHora(h.em)}</td>
                    <td className="forte">{h.planoAnterior} → {h.planoNovo}{h.solicitacoesAtendidas > 0 && <div className="contagem">atendeu {h.solicitacoesAtendidas} {h.solicitacoesAtendidas === 1 ? 'pedido' : 'pedidos'}</div>}</td>
                    <td className="direita mono">{brl(h.valor)}{h.ciclo === 'anual' ? '/ano' : h.ciclo === 'mensal' ? '/mês' : ''}</td>
                    <td className="mono">{h.referencia}</td>
                    <td>{h.usuario ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {escolhido && (
        <Modal titulo={`Contratar o plano ${escolhido.tipo}`} aoFechar={() => enviando === null && setEscolhido(null)}>
          <div className="cobranca">
            <div className="linha"><span>Plano</span><strong>Lumini {escolhido.tipo}</strong></div>
            <div className="linha"><span>Limite</span><strong>{limiteTexto(escolhido)}</strong></div>
            <div className="linha"><span>Valor</span><strong>{precoTexto(escolhido)}{cicloTexto(escolhido)}</strong></div>
            <div className="linha"><span>Vale a partir de</span><strong>agora (este mês já usa o novo limite)</strong></div>
          </div>
          <Aviso>
            <strong>Cobrança simulada.</strong> No MVP nenhum valor é cobrado e nenhum dado de pagamento é pedido: a troca fica registrada no histórico com uma referência de teste.
          </Aviso>
          {dados.pendentes > 0 && <p className="contagem" style={{ margin: 0 }}>{dados.pendentes} {dados.pendentes === 1 ? 'pedido pendente de técnico será marcado' : 'pedidos pendentes de técnicos serão marcados'} como atendido.</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="botao" disabled={enviando !== null} onClick={() => setEscolhido(null)}>Cancelar</button>
            <button className="botao primario" disabled={enviando !== null} onClick={() => void contratar(escolhido)}>
              {enviando === 'upgrade' ? <Loader2 size={18} className="girar" /> : <ReceiptText size={18} />} Confirmar upgrade
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
