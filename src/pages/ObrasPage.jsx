import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Plus, MapPin, Trash2, Loader2, CheckCircle2, AlertTriangle, PauseCircle, Clock } from 'lucide-react';
import { situacaoPrazo } from '../domain/fluxo/etapas';
import SeletorPerfil from '../components/SeletorPerfil';
import ObraFormModal from '../components/ObraFormModal';
import { usePerfil } from '../perfis/PerfilContext';
import { aoMudar, listarObras, listarEquipamentos, salvarObra, removerObra } from '../dados/repositorio';

export default function ObrasPage() {
  const { usuario, pode } = usePerfil();
  const navigate = useNavigate();
  const [obras, setObras] = useState(null);
  const [formAberto, setFormAberto] = useState(false);

  const carregar = useCallback(async () => {
    const lista = await listarObras();
    const comContagem = await Promise.all(lista.map(async (o) => {
      const eqs = await listarEquipamentos(o.id);
      return {
        ...o,
        total: eqs.length,
        situacao: situacaoPrazo(o),
        aprovados: eqs.filter((e) => e.status === 'approved').length
      };
    }));
    setObras(comContagem);
  }, []);

  useEffect(() => {
    carregar();
    return aoMudar(() => carregar());
  }, [carregar]);

  const criar = async (dados) => {
    const nova = await salvarObra(dados, usuario);
    setFormAberto(false);
    navigate(`/obras/${nova.id}`);
  };

  const excluir = async (obra) => {
    const texto = prompt(`Excluir a obra "${obra.projectName}" e todos os seus equipamentos?\nEsta ação não pode ser desfeita. Digite EXCLUIR para confirmar.`);
    if (texto === 'EXCLUIR') await removerObra(obra.id, usuario);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans">
      <header className="bg-slate-900 text-white border-b border-slate-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-400 flex items-center justify-center text-slate-950 font-black text-xl">CP</div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">Climapress Engenharia</span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">Obras</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SeletorPerfil />
            {pode('criarObra') && (
              <button onClick={() => setFormAberto(true)} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 rounded-xl text-xs font-extrabold">
                <Plus className="w-4 h-4 stroke-[3]" /> Nova obra
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {obras === null ? (
          <div className="flex items-center gap-2 text-slate-500 text-sm"><Loader2 className="w-5 h-5 animate-spin" /> Carregando...</div>
        ) : obras.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-300">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <h3 className="font-bold text-slate-800">Nenhuma obra cadastrada</h3>
            <p className="text-xs text-slate-500 mt-1">Crie a primeira obra para começar a seleção de equipamentos.</p>
          </div>
        ) : (
          <>
          {(() => {
            const atrasadas = obras.filter((o) => o.situacao.atrasada).length;
            const paradas = obras.filter((o) => o.situacao.parada).length;
            if (!atrasadas && !paradas) return null;
            return (
              <div className="mb-4 bg-white border border-rose-200 rounded-2xl px-4 py-3 text-xs font-semibold flex flex-wrap gap-4">
                {atrasadas > 0 && <span className="text-rose-700 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> {atrasadas} obra(s) com etapa atrasada</span>}
                {paradas > 0 && <span className="text-amber-800 flex items-center gap-1"><PauseCircle className="w-4 h-4" /> {paradas} obra(s) parada(s) há 5 dias ou mais</span>}
              </div>
            );
          })()}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {obras.map((o) => (
              <div key={o.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col">
                <Link to={`/obras/${o.id}`} className="p-5 flex-1 block">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {o.codigo && <span className="font-mono text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">{o.codigo}</span>}
                      <h2 className="text-base font-black text-slate-900 mt-1">{o.projectName || 'Obra sem nome'}</h2>
                      <p className="text-xs text-slate-500">{o.clientName}</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-500">{o.revision}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${o.situacao.etapa.id === 'comprada' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}`}>
                      {o.situacao.etapa.nome}
                    </span>
                    {o.situacao.etapa.id !== 'comprada' && (
                      <span className="text-[11px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" /> {o.situacao.diasNaEtapa}{o.situacao.prazo ? `/${o.situacao.prazo}` : ''} dias</span>
                    )}
                    {o.situacao.atrasada && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">Atrasada</span>}
                    {o.situacao.parada && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Parada há {o.situacao.diasSemMovimento} dias</span>}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-3">
                    <MapPin className="w-3.5 h-3.5" /> {[o.location, o.uf].filter(Boolean).join(' / ') || 'Local não informado'}
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-xs font-semibold">
                    <span className="text-slate-700">{o.total} equipamento(s)</span>
                    <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" />{o.aprovados}</span>
                    <span className="flex items-center gap-1 text-amber-700"><AlertTriangle className="w-3.5 h-3.5" />{o.total - o.aprovados}</span>
                  </div>
                </Link>
                <div className="px-5 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Atualizada em {o.atualizadoEm ? new Date(o.atualizadoEm).toLocaleString('pt-BR') : '-'}</span>
                  {pode('excluirObra') && (
                    <button onClick={() => excluir(o)} title="Excluir obra" className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </main>

      {formAberto && <ObraFormModal aberto onFechar={() => setFormAberto(false)} onSalvar={criar} />}
    </div>
  );
}
