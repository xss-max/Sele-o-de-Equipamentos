import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

// Rótulo de campo com o botão "Por que isso importa?" (explicação didática).
export default function CampoComAjuda({ rotulo, porQue, children, className = '' }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">{rotulo}</label>
        {porQue && (
          <button
            type="button"
            onClick={() => setAberto(!aberto)}
            className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 flex items-center gap-1 shrink-0"
            title="Por que isso importa?"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Por que importa?</span>
          </button>
        )}
      </div>
      {aberto && porQue && (
        <p className="mb-2 text-[11px] leading-relaxed text-sky-900 bg-sky-50 border border-sky-200 rounded-lg p-2">{porQue}</p>
      )}
      {children}
    </div>
  );
}
