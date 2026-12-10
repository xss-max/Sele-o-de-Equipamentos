import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, FileText, Eye, Edit2, Trash2, GitBranch, ShoppingCart, Undo2, X, Save } from 'lucide-react';
import SeletorPerfil from '../components/SeletorPerfil';
import PropostaModal from '../components/PropostaModal';
import EmailModal from '../components/EmailModal';
import { useObra } from '../dados/useObra';
import { usePerfil } from '../perfis/PerfilContext';
import { aoMudar, listarPropostas, salvarProposta, removerProposta, salvarAnexo, obterAnexo, salvarEquipamento } from '../dados/repositorio';
import { SITUACOES_COMPRA, situacaoCompra, propostaAprovadaDo, decidirItem, registrarCompra, novaRevisao, marcarSubstituida, vigente, valorTotal } from '../domain/compras/propostas';
import { compararItem } from '../domain/compras/comparacao';
import { resumoEquipamento } from '../domain/tipos/registro';
import { etapaAtual } from '../domain/fluxo/etapas';
import { emailProposta } from '../domain/fluxo/email';

const moeda = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const STATUS_PROPOSTA = {
  em_analise: ['Em análise', 'bg-amber-100 text-amber-800'],
  parcial: ['Análise parcial', 'bg-amber-100 text-amber-800'],
  aprovada: ['Aprovada', 'bg-emerald-100 text-emerald-800'],
  reprovada: ['Reprovada', 'bg-rose-100 text-rose-800'],
  substituida: ['Substituída', 'bg-slate-100 text-slate-500']
};

function CompraModal({ eq, aprovada, onFechar, onSalvar }) {
  const [d, setD] = useState({ pedido: '', data: new Date().toISOString().slice(0, 10), valor: (aprovada?.item.valorUnitario || 0) * (aprovada?.item.quantidade || 1) });
  if (!eq) return null;
  const inp = 'w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold';
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black flex items-center gap-2"><ShoppingCart className="w-5 h-5 text-emerald-600" /> Registrar compra · {eq.tag}</h2>
          <button onClick={onFechar} className="p-1 text-slate-400 hover:text-slate-900"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-xs text-slate-600">Fornecedor: <b>{aprovada?.proposta.fornecedor}</b> · proposta {aprovada?.proposta.numero} {aprovada?.proposta.revisao}</p>
        <label className="block text-xs font-bold text-slate-600">Número do pedido *<input autoFocus className={inp} value={d.pedido} onChange={(e) => setD({ ...d, pedido: e.target.value })} /></label>
        <label className="block text-xs font-bold text-slate-600">Data<input type="date" className={inp} value={d.data} onChange={(e) => setD({ ...d, data: e.target.value })} /></label>
        <label className="block text-xs font-bold text-slate-600">Valor total (R$)<input type="number" step="any" className={inp} value={d.valor} onChange={(e) => setD({ ...d, valor: e.target.value })} /></label>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onFechar} className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Cancelar</button>
          <button onClick={() => onSalvar(d)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5"><Save className="w-4 h-4" /> Registrar</button>
        </div>
      </div>
    </div>
  );
}

export default function ComprasPage() {
  const { obraId } = useParams();
  const { usuario, pode } = usePerfil();
  const { carregando, obra, equipamentos } = useObra(obraId);
  const [propostas, setPropostas] = useState([]);
  const [modal, setModal] = useState(null); // { proposta, modo }
  const [compraDe, setCompraDe] = useState(null);
  const [emailAtual, setEmailAtual] = useState(null);
  const link = typeof window !== 'undefined' ? window.location.href : '';

  const carregar = useCallback(async () => setPropostas(await listarPropostas(obraId)), [obraId]);
  useEffect(() => {
    carregar();
    return aoMudar((m) => m.obraId === obraId && carregar());
  }, [obraId, carregar]);

  const erro = (e) => alert('Não foi possível salvar: ' + e.message);

  if (carregando) return <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Carregando...</div>;
  if (!obra) return <div className="p-10 text-center">Obra não encontrada. <Link to="/obras" className="text-sky-600 font-bold">Voltar</Link></div>;

  // Compras vê só o que a engenharia ENVIOU (em lotes); aprovados ainda não enviados ficam na obra
  const aprovados = equipamentos
    .filter((e) => e.lote || e.compra)
    .sort((a, b) => (a.lote?.dataNecessaria || '9').localeCompare(b.lote?.dataNecessaria || '9') || String(a.tag).localeCompare(String(b.tag), 'pt-BR', { numeric: true }));
  const aguardandoEnvio = equipamentos.filter((e) => e.status === 'approved' && !e.lote && !e.compra).length;
  const hoje = new Date().toISOString().slice(0, 10);
  const podeLancar = pode('lancarProposta');
  const podeDecidir = pode('aprovarProposta');
  const podeComprar = pode('registrarCompra');

  const salvar = async (p, arquivo) => {
    try {
      let anexo = p.anexo || null;
      if (arquivo) anexo = await salvarAnexo(obraId, arquivo);
      const nova = !p.id;
      const salva = await salvarProposta(obraId, { ...p, anexo }, usuario);
      if (p.revisaoAnterior && nova) {
        const anterior = propostas.find((x) => x.id === p.revisaoAnterior);
        if (anterior) await salvarProposta(obraId, marcarSubstituida(anterior), usuario, `substituiu a proposta ${anterior.fornecedor} ${anterior.numero || ''} ${anterior.revisao} pela ${salva.revisao}`);
      }
      setModal(null);
      if (nova) setEmailAtual({ titulo: 'Avisar a engenharia: proposta para análise', email: emailProposta({ obra, proposta: salva, equipamentos, evento: 'lancada', link }) });
    } catch (e) {
      erro(e);
    }
  };

  const decidir = async (p, eq, decisao) => {
    const r = decidirItem(p, eq, decisao, usuario, obra, propostas);
    if (!r.ok) {
      alert(r.motivo);
      return null;
    }
    const acao = `${decisao.situacao === 'aprovado' ? 'aprovou' : decisao.situacao === 'reprovado' ? 'reprovou' : 'desfez a decisão de'} ${eq.tag} na proposta ${p.fornecedor} ${p.revisao}`;
    const salva = await salvarProposta(obraId, r.proposta, usuario, acao).catch(erro);
    if (salva && salva.itens.every((i) => i.decisao)) {
      setEmailAtual({ titulo: 'Avisar compras: proposta analisada', email: emailProposta({ obra, proposta: salva, equipamentos, evento: 'decidida', link }) });
    }
    return salva;
  };

  const comprar = async (eq, dados) => {
    const r = registrarCompra(eq, dados, propostas, usuario);
    if (!r.ok) return alert(r.motivo);
    await salvarEquipamento(obraId, r.eq, usuario).catch(erro);
    setCompraDe(null);
  };

  const desfazerCompra = async (eq) => {
    if (!confirm(`Desfazer o registro de compra de ${eq.tag} (pedido ${eq.compra.pedido})?`)) return;
    await salvarEquipamento(obraId, { ...eq, compra: null }, usuario).catch(erro);
  };

  const abrirAnexo = async (anexo) => {
    const a = await obterAnexo(anexo.id);
    if (!a) return alert('Anexo não encontrado neste navegador.');
    window.open(URL.createObjectURL(a.dados), '_blank');
  };

  const excluir = async (p) => {
    if (p.itens.some((i) => i.decisao)) return alert('Proposta com itens já decididos não pode ser excluída. Desfaça as decisões antes.');
    if (confirm(`Excluir a proposta ${p.fornecedor} ${p.numero || ''} ${p.revisao}?`)) await removerProposta(obraId, p.id, usuario);
  };

  const comprados = aprovados.filter((e) => e.compra).length;
  const totalComprado = aprovados.reduce((s, e) => s + (Number(e.compra?.valor) || 0), 0);
  const ordenadas = [...propostas].sort((a, b) => (vigente(b) - vigente(a)) || (b.criadoEm || '').localeCompare(a.criadoEm || ''));

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans">
      <header className="bg-slate-900 text-white border-b border-slate-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to={`/obras/${obraId}`} className="text-xs text-slate-300 hover:text-sky-300 font-semibold flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /> Voltar para a obra</Link>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-0.5">Cotação e compras · {obra.projectName}</h1>
            <p className="text-xs text-slate-400">Etapa atual: {etapaAtual(obra).nome} · {comprados}/{aprovados.length} comprados · {moeda(totalComprado)}</p>
          </div>
          <div className="flex items-center gap-2">
            <SeletorPerfil />
            {podeLancar && (
              <button onClick={() => setModal({ proposta: null, modo: 'editar' })} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 rounded-xl text-xs font-extrabold">
                <Plus className="w-4 h-4 stroke-[3]" /> Nova proposta
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-x-auto">
          <h2 className="px-4 pt-4 text-xs font-black uppercase tracking-wider text-slate-500">Equipamentos enviados pela engenharia ({aprovados.length})</h2>
          {aguardandoEnvio > 0 && <p className="px-4 text-[11px] text-slate-500">{aguardandoEnvio} aprovado(s) na obra ainda não foram enviados pela engenharia.</p>}
          {aprovados.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Nenhum equipamento enviado ainda. Os itens entram aqui quando a engenharia clica em “Enviar para Compras” na obra (por lotes, conforme o cronograma).</p>
          ) : (
            <table className="w-full text-xs mt-2">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-3 py-2">TAG</th>
                  <th className="text-left px-3 py-2">Equipamento</th>
                  <th className="text-left px-3 py-2">Lote / necessário na obra</th>
                  <th className="text-left px-3 py-2">Situação</th>
                  <th className="text-left px-3 py-2">Proposta aprovada</th>
                  <th className="text-left px-3 py-2">Compra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aprovados.map((eq) => {
                  const sit = situacaoCompra(eq, propostas);
                  const ap = propostaAprovadaDo(eq.id, propostas);
                  return (
                    <tr key={eq.id}>
                      <td className="px-3 py-2.5 font-mono font-black">{eq.tag}</td>
                      <td className="px-3 py-2.5"><div className="font-bold">{eq.typeName}</div><div className="text-[11px] text-slate-500">{resumoEquipamento(eq)}</div></td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {eq.lote ? (
                          <>
                            <div className="font-semibold">{eq.lote.nome}</div>
                            <div className={`text-[11px] ${!eq.compra && eq.lote.dataNecessaria < hoje ? 'text-rose-700 font-bold' : 'text-slate-500'}`}>
                              {new Date(eq.lote.dataNecessaria + 'T12:00').toLocaleDateString('pt-BR')}{!eq.compra && eq.lote.dataNecessaria < hoje ? ' · atrasado' : ''}
                            </div>
                          </>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${SITUACOES_COMPRA[sit].classe}`}>{SITUACOES_COMPRA[sit].rotulo}</span></td>
                      <td className="px-3 py-2.5">
                        {ap ? (
                          <div>
                            <div className="font-semibold">{ap.proposta.fornecedor} · {ap.proposta.numero} {ap.proposta.revisao}</div>
                            <div className="text-[11px] text-slate-500">{moeda((ap.item.valorUnitario || 0) * (ap.item.quantidade || 1))} · aprovado por {ap.item.decisao.por}{ap.item.decisao.comDivergencia ? ' (com divergência justificada)' : ''}</div>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {eq.compra ? (
                          <div className="flex items-start gap-2">
                            <div>
                              <div className="font-semibold">Pedido {eq.compra.pedido} · {new Date(eq.compra.data + 'T12:00').toLocaleDateString('pt-BR')}</div>
                              <div className="text-[11px] text-slate-500">{moeda(eq.compra.valor)} · {eq.compra.por}</div>
                            </div>
                            {podeComprar && <button onClick={() => desfazerCompra(eq)} title="Desfazer registro" className="p-1 text-slate-400 hover:text-rose-600"><Undo2 className="w-3.5 h-3.5" /></button>}
                          </div>
                        ) : podeComprar && ap ? (
                          <button onClick={() => setCompraDe(eq)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"><ShoppingCart className="w-3.5 h-3.5" /> Registrar compra</button>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">Propostas ({propostas.length})</h2>
          {ordenadas.length === 0 && <p className="text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center">Nenhuma proposta lançada.</p>}
          {ordenadas.map((p) => {
            const [rot, cls] = STATUS_PROPOSTA[p.status] || STATUS_PROPOSTA.em_analise;
            const porId = new Map(equipamentos.map((e) => [e.id, e]));
            const divergentes = p.itens.filter((i) => porId.get(i.equipamentoId) && !compararItem(porId.get(i.equipamentoId), i.ofertado, obra).ok).length;
            return (
              <div key={p.id} className={`bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 ${vigente(p) ? '' : 'opacity-60'}`}>
                <div className="flex-1 min-w-[220px]">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm">{p.fornecedor}</span>
                    <span className="font-mono text-xs text-slate-500">{p.numero} {p.revisao}</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${cls}`}>{rot}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {p.data && new Date(p.data + 'T12:00').toLocaleDateString('pt-BR')} · {p.itens.length} item(ns): {p.itens.map((i) => porId.get(i.equipamentoId)?.tag || i.tag).join(', ')} · {moeda(valorTotal(p))}
                    {divergentes > 0 && <span className="text-rose-700 font-semibold"> · {divergentes} item(ns) com divergência</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {p.anexo && <button onClick={() => abrirAnexo(p.anexo)} title={p.anexo.nome} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"><FileText className="w-4 h-4" /></button>}
                  <button onClick={() => setModal({ proposta: p, modo: 'analisar' })} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {podeDecidir && vigente(p) ? 'Analisar e decidir' : 'Ver análise'}</button>
                  {podeLancar && vigente(p) && !p.itens.some((i) => i.decisao) && (
                    <button onClick={() => setModal({ proposta: p, modo: 'editar' })} title="Editar" className="p-2 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                  )}
                  {podeLancar && vigente(p) && (
                    <button onClick={() => setModal({ proposta: novaRevisao(p), modo: 'editar' })} title="Lançar nova revisão desta proposta" className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1"><GitBranch className="w-3.5 h-3.5" /> Nova revisão</button>
                  )}
                  {podeLancar && <button onClick={() => excluir(p)} title="Excluir" className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <PropostaModal
        aberto={!!modal}
        proposta={modal?.proposta}
        modo={modal?.modo}
        equipamentos={equipamentos}
        obra={obra}
        propostas={propostas}
        podeEditar={podeLancar}
        podeDecidir={podeDecidir}
        onFechar={() => setModal(null)}
        onSalvar={salvar}
        onDecidir={decidir}
        onAbrirAnexo={abrirAnexo}
      />
      {compraDe && <CompraModal eq={compraDe} aprovada={propostaAprovadaDo(compraDe.id, propostas)} onFechar={() => setCompraDe(null)} onSalvar={(d) => comprar(compraDe, d)} />}
      <EmailModal email={emailAtual?.email} titulo={emailAtual?.titulo} onFechar={() => setEmailAtual(null)} />
    </div>
  );
}
