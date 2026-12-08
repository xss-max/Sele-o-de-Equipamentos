import React, { useState } from 'react';
import { X, Search } from 'lucide-react';
import { FAMILIAS, TIPOS } from '../domain/tipos/registro';

// Escolha do tipo ao cadastrar um novo equipamento (agrupado por família)
export default function TipoPickerModal({ aberto, onFechar, onEscolher }) {
  const [busca, setBusca] = useState('');
  if (!aberto) return null;
  const termo = busca.trim().toLowerCase();
  const filtra = (t) => !termo || t.nome.toLowerCase().includes(termo) || t.prefixo.toLowerCase().includes(termo);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900">Novo equipamento</h2>
            <p className="text-xs text-slate-500">Escolha o tipo. Cada tipo tem seus próprios campos e regras de conferência.</p>
          </div>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              autoFocus
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar tipo (ex.: bomba, damper, FC)..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>
        <div className="p-5 pt-2 overflow-y-auto space-y-5">
          {FAMILIAS.map((f) => {
            const tipos = TIPOS.filter((t) => t.familia === f.id && filtra(t));
            if (tipos.length === 0) return null;
            return (
              <div key={f.id}>
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">{f.nome}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {tipos.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onEscolher(t.id)}
                      className="text-left px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 transition-all flex items-center gap-2"
                    >
                      <span className="font-mono text-[10px] font-black bg-slate-900 text-white rounded px-1.5 py-0.5 shrink-0">{t.prefixo}</span>
                      <span className="text-xs font-bold text-slate-800">{t.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
