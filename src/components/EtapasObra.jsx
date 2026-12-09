import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, AlertTriangle, PauseCircle, ArrowRight, Mail, History, ShoppingCart } from 'lucide-react';
import { ETAPAS, situacaoPrazo, verificarAvanco, proximaEtapa } from '../domain/fluxo/etapas';

// Barra de etapas da obra: onde está, há quanto tempo, prazo, avançar e cobrar.
export default function EtapasObra({ obra, equipamentos, pode, onAvancar, onCobrar, onRevisoes }) {
  const s = situacaoPrazo(obra);
  const iAtual = ETAPAS.findIndex((e) => e.id === s.etapa.id);
  const prox = proximaEtapa(obra);
  const av = verificarAvanco(obra, equipamentos);
  const temPermissao = s.etapa.permissao && pode(s.etapa.permissao);
  const aprovados = equipamentos.filter((e) => e.status === 'approved').length;
  const conferidos = equipamentos.filter((e) => e.status !== 'approved' && e.conferido).length;

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
      <ol className="flex flex-wrap items-center gap-1.5">
        {ETAPAS.map((e, i) => {
          const feito = i < iAtual;
          const atual = i === iAtual;
          return (
            <React.Fragment key={e.id}>
              <li
                title={e.descricao}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  atual ? (s.atrasada ? 'bg-rose-600 text-white border-rose-700' : 'bg-sky-600 text-white border-sky-700') : feito ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${atual ? 'bg-white/25' : feito ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                  {feito ? <Check className="w-3 h-3 stroke-[3]" /> : i + 1}
                </span>
                {e.nome}
              </li>
              {i < ETAPAS.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-300" />}
            </React.Fragment>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {s.etapa.id !== 'comprada' && (
            <span className="flex items-center gap-1.5 font-semibold text-slate-700">
              <Clock className="w-4 h-4 text-slate-400" />
              {s.diasNaEtapa} dia(s) nesta etapa{s.prazo ? ` · prazo ${s.prazo} dias` : ''}
            </span>
          )}
          {s.atrasada && (
            <span className="flex items-center gap-1 font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-full px-2 py-0.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Atrasada {s.diasNaEtapa - s.prazo} dia(s)
            </span>
          )}
          {s.parada && (
            <span className="flex items-center gap-1 font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
              <PauseCircle className="w-3.5 h-3.5" /> Parada há {s.diasSemMovimento} dia(s)
            </span>
          )}
          {s.etapa.id === 'conferencia' && (
            <span className="font-semibold text-slate-600">
              {aprovados}/{equipamentos.length} aprovados · {conferidos} conferido(s) aguardando aprovação
            </span>
          )}
          <span className="text-slate-500">Responsável: <span className="font-semibold text-slate-700">{s.etapa.responsavel}</span></span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/obras/${obra.id}/compras`} className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl font-bold text-emerald-800 flex items-center gap-1.5">
            <ShoppingCart className="w-3.5 h-3.5" /> Cotação e compras
          </Link>
          <button onClick={onRevisoes} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl font-bold text-slate-700 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Revisões ({(obra.revisoes || []).length})
          </button>
          {s.etapa.id !== 'comprada' && (
            <button onClick={onCobrar} className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl font-bold text-amber-800 flex items-center gap-1.5" title="Gera um e-mail de cobrança para o responsável da etapa">
              <Mail className="w-3.5 h-3.5" /> Cobrar
            </button>
          )}
          {prox && (
            <button
              onClick={onAvancar}
              disabled={!av.ok || !temPermissao}
              title={!temPermissao ? `Somente ${s.etapa.responsavel} pode avançar esta etapa.` : av.ok ? '' : av.motivo}
              className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-black flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Avançar para “{prox.nome}” <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      {prox && !av.ok && <p className="text-[11px] text-slate-500">Para avançar: {av.motivo}</p>}
    </div>
  );
}
