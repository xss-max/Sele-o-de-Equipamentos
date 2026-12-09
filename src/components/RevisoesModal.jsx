import React, { useState } from 'react';
import { X, History, ChevronDown, ChevronRight } from 'lucide-react';
import { etapaPorId } from '../domain/fluxo/etapas';

function Revisao({ r }) {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="border border-slate-200 rounded-xl">
      <button onClick={() => setAberta(!aberta)} className="w-full p-3 flex items-center gap-2 text-left">
        {aberta ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <span className="font-mono font-black text-sky-700">{r.rev}</span>
        <span className="text-xs text-slate-600 flex-1">
          {new Date(r.em).toLocaleString('pt-BR')} · {r.por}{r.arquivo ? ` · ${r.arquivo}` : ''}
        </span>
        <span className="text-[11px] font-semibold text-slate-600">{r.novos.length} novo(s) · {r.alterados.length} alterado(s) · {r.ausentes.length} ausente(s)</span>
      </button>
      {aberta && (
        <div className="px-4 pb-3 text-[11px] space-y-2">
          {r.projetista && <p><b>Projetista:</b> {r.projetista}</p>}
          {r.descricao && <p><b>O que mudou (segundo a planilha):</b> {r.descricao}</p>}
          {r.novos.length > 0 && <p><b>Novos:</b> {r.novos.join(', ')}</p>}
          {r.alterados.map((a) => (
            <div key={a.tag}>
              <b className="font-mono">{a.tag}</b>
              <ul className="ml-4 list-disc text-slate-700">
                {a.mudancas.map((m) => <li key={m.campo}>{m.rotulo}: <span className="line-through text-rose-700">{m.antes}</span> → <span className="text-emerald-700 font-semibold">{m.depois}</span></li>)}
              </ul>
            </div>
          ))}
          {r.ausentes.length > 0 && <p className="text-amber-800"><b>Não constavam na planilha:</b> {r.ausentes.join(', ')}</p>}
        </div>
      )}
    </div>
  );
}

export default function RevisoesModal({ aberto, obra, onFechar }) {
  if (!aberto) return null;
  const revisoes = [...(obra.revisoes || [])].reverse();
  const etapas = [...(obra.historicoEtapas || [])].reverse();
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><History className="w-5 h-5 text-sky-600" /> Revisões e histórico · revisão atual {obra.revision || 'R00'}</h2>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-5">
          <section className="space-y-2">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">Revisões do levantamento</h3>
            {revisoes.length === 0 ? <p className="text-xs text-slate-500">Nenhuma planilha importada ainda.</p> : revisoes.map((r, i) => <Revisao key={i} r={r} />)}
          </section>
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">Mudanças de etapa</h3>
            {etapas.length === 0 ? <p className="text-xs text-slate-500">A obra ainda está na primeira etapa.</p> : etapas.map((h, i) => (
              <p key={i} className="text-xs text-slate-700">
                <span className="text-slate-500">{new Date(h.em).toLocaleString('pt-BR')}</span> · {etapaPorId(h.de).nome} → <b>{etapaPorId(h.para).nome}</b> · {h.por}{h.motivo ? ` (${h.motivo})` : ''}
              </p>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
