import React, { useEffect, useState } from 'react';
import { X, Lock, LockOpen, Mail } from 'lucide-react';

// Equipamento enviado para Compras: o gerente libera; os demais pedem a liberação.
export default function TravadoModal({ equipamento, podeLiberar, onFechar, onLiberar, onPedir }) {
  const [motivo, setMotivo] = useState('');
  useEffect(() => setMotivo(''), [equipamento]);
  if (!equipamento) return null;
  const eq = equipamento;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2"><Lock className="w-5 h-5 text-violet-600" /> {eq.tag} está travado</h2>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-3 text-xs text-slate-700">
          <p>
            Este equipamento já foi enviado para Compras
            {eq.lote && <> no lote {eq.lote.numero} (<b>{eq.lote.nome}</b>), por {eq.lote.por} em {new Date(eq.lote.em).toLocaleString('pt-BR')}</>}
            {eq.compra && <> e já foi <b>comprado</b> (pedido {eq.compra.pedido})</>}.
          </p>
          <p className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
            <b>Por que travar?</b> Compras pode já estar cotando com os fornecedores. Uma alteração sem aviso faz comprar o equipamento errado.
            Com a liberação do gerente, a engenharia altera; se mudar dado técnico, o item <b>sai do lote, volta para conferência</b> e o app prepara o aviso para Compras.
          </p>
          <label className="block">
            <span className="font-bold text-slate-600">{podeLiberar ? 'Motivo da liberação *' : 'Motivo do pedido de liberação'}</span>
            <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} placeholder="Ex.: projetista revisou a vazão na R02" className="mt-1 w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold" />
          </label>
        </div>
        <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
          <button onClick={onFechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Fechar</button>
          {podeLiberar ? (
            <button onClick={() => onLiberar(eq, motivo)} className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-extrabold flex items-center gap-1.5">
              <LockOpen className="w-4 h-4" /> Liberar para edição
            </button>
          ) : (
            <button onClick={() => onPedir(eq, motivo)} className="px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
              <Mail className="w-4 h-4" /> Pedir liberação ao gerente
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
