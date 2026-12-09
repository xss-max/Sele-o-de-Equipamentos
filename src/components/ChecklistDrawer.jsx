import React from 'react';
import { X, ShieldCheck, CheckCircle2, AlertCircle, Check, ArrowRight } from 'lucide-react';
import { avaliar } from '../domain/regras/motor';
import PainelAlertas from './PainelAlertas';

export default function ChecklistDrawer({
  isOpen,
  onClose,
  equipments,
  onApproveAll,
  onSelectEquipment,
  onJustificar,
  obra = {},
  usuario,
  podeAprovar = false,
  podeEditar = false
}) {
  if (!isOpen) return null;

  const lista = equipments.map((eq) => ({ equipment: eq, av: avaliar(eq, obra) }));
  const totalPendentes = lista.reduce((acc, i) => acc + i.av.pendentes.length, 0);
  const liberaveis = lista.filter((i) => i.av.podeAprovar && i.equipment.status !== 'approved' && i.equipment.conferido && i.equipment.conferido.por !== usuario?.nome).length;
  const podeJustificar = podeEditar || podeAprovar;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/60 backdrop-blur-xs flex justify-end">
      <div className="bg-white w-full max-w-2xl h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-sky-500/20 text-sky-400 rounded-xl border border-sky-500/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Conferência de Folhas de Dados</h2>
              <p className="text-xs text-slate-400">Bloqueios precisam ser corrigidos ou justificados pelo Aprovador; alertas exigem justificativa.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          {totalPendentes === 0 ? (
            <span className="flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nenhuma pendência
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-rose-700 font-bold bg-rose-100 px-2.5 py-1 rounded-full border border-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600" /> {totalPendentes} pendência(s) a resolver
            </span>
          )}
          {podeAprovar && (
            <button
              onClick={onApproveAll}
              disabled={liberaveis === 0}
              title="Aprova para compras somente os itens sem pendências"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" /> Aprovar conferidos sem pendências ({liberaveis})
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {lista.map(({ equipment, av }) => (
            <div
              key={equipment.id}
              className={`p-4 rounded-2xl border ${av.bloqueios.some((b) => !b.resolvida) ? 'bg-rose-50/30 border-rose-200' : av.pendentes.length ? 'bg-amber-50/30 border-amber-200' : 'bg-white border-slate-200'}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">{equipment.tag}</span>
                    <span className="text-xs font-bold text-slate-700">{equipment.typeName}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    {equipment.application} • {equipment.manufacturer} {equipment.model || ''}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${equipment.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {equipment.status === 'approved' ? 'Aprovado' : `${av.pendentes.length} pendência(s)`}
                  </span>
                  {podeEditar && (
                    <button
                      onClick={() => { onSelectEquipment(equipment); onClose(); }}
                      className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"
                      title="Editar equipamento"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <PainelAlertas
                avaliacao={av}
                usuario={usuario}
                onJustificar={podeJustificar ? (regraId, texto) => onJustificar(equipment, regraId, texto) : undefined}
                vazio="Todos os critérios verificados foram atendidos."
              />
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500">Total de {equipments.length} equipamento(s)</span>
          <button onClick={onClose} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800">Fechar</button>
        </div>
      </div>
    </div>
  );
}
