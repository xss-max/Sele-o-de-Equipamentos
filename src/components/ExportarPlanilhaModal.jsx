import React, { useEffect, useMemo, useState } from 'react';
import { X, FileSpreadsheet, Loader2, CheckSquare, Square } from 'lucide-react';
import { FAMILIAS, TIPOS } from '../domain/tipos/registro';

// Escolha dos tipos de equipamento que vão para a planilha padrão
export default function ExportarPlanilhaModal({ aberto, onFechar, equipamentos = [], onGerar }) {
  const contagem = useMemo(() => {
    const c = {};
    equipamentos.forEach((e) => {
      c[e.typeId] = (c[e.typeId] || 0) + 1;
    });
    return c;
  }, [equipamentos]);
  const existentes = TIPOS.filter((t) => contagem[t.id]).map((t) => t.id);

  const [sel, setSel] = useState(new Set());
  const [comDados, setComDados] = useState(true);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setSel(new Set(existentes.length ? existentes : []));
      setComDados(existentes.length > 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  if (!aberto) return null;

  const alternar = (id) => {
    const n = new Set(sel);
    n.has(id) ? n.delete(id) : n.add(id);
    setSel(n);
  };
  const alternarFamilia = (fid) => {
    const ids = TIPOS.filter((t) => t.familia === fid).map((t) => t.id);
    const todos = ids.every((id) => sel.has(id));
    const n = new Set(sel);
    ids.forEach((id) => (todos ? n.delete(id) : n.add(id)));
    setSel(n);
  };

  const gerar = async () => {
    setGerando(true);
    try {
      await onGerar({ tipos: TIPOS.filter((t) => sel.has(t.id)), comDados });
      onFechar();
    } finally {
      setGerando(false);
    }
  };

  const qtdItens = comDados ? equipamentos.filter((e) => sel.has(e.typeId)).length : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><FileSpreadsheet className="w-5 h-5 text-emerald-600" /> Exportar planilha padrão</h2>
            <p className="text-xs text-slate-500">Marque os equipamentos que devem ter aba na planilha. Cada tipo vira uma aba para o projetista preencher.</p>
          </div>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="px-5 pt-4 flex flex-wrap gap-2 shrink-0">
          <button onClick={() => setSel(new Set(TIPOS.map((t) => t.id)))} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700">Marcar todos</button>
          {existentes.length > 0 && (
            <button onClick={() => setSel(new Set(existentes))} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700">Só os que já existem na obra</button>
          )}
          <button onClick={() => setSel(new Set())} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700">Limpar</button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {FAMILIAS.map((f) => {
            const tipos = TIPOS.filter((t) => t.familia === f.id);
            const todos = tipos.every((t) => sel.has(t.id));
            return (
              <div key={f.id}>
                <button onClick={() => alternarFamilia(f.id)} className="text-[11px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 mb-2 flex items-center gap-1.5">
                  {todos ? <CheckSquare className="w-3.5 h-3.5 text-emerald-600" /> : <Square className="w-3.5 h-3.5" />} {f.nome}
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {tipos.map((t) => {
                    const on = sel.has(t.id);
                    return (
                      <button
                        key={t.id}
                        onClick={() => alternar(t.id)}
                        className={`text-left px-3 py-2 rounded-xl border flex items-center gap-2 transition-all ${on ? 'bg-emerald-50 border-emerald-400' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}
                      >
                        {on ? <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                        <span className="font-mono text-[10px] font-black bg-slate-900 text-white rounded px-1.5 py-0.5 shrink-0">{t.prefixo}</span>
                        <span className="text-xs font-bold text-slate-800 flex-1">{t.nome}</span>
                        {contagem[t.id] > 0 && <span className="text-[10px] font-bold text-sky-700 bg-sky-100 rounded-full px-1.5">{contagem[t.id]}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <label className={`flex items-center gap-2 text-xs font-semibold ${equipamentos.length ? 'text-slate-700' : 'text-slate-400'}`}>
            <input type="checkbox" disabled={!equipamentos.length} checked={comDados && equipamentos.length > 0} onChange={(e) => setComDados(e.target.checked)} className="rounded" />
            Já preencher com os equipamentos desta obra{comDados && qtdItens ? ` (${qtdItens})` : ''}
          </label>
          <div className="flex gap-2">
            <button onClick={onFechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Cancelar</button>
            <button
              disabled={!sel.size || gerando}
              onClick={gerar}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black disabled:opacity-40 flex items-center gap-1.5"
            >
              {gerando ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />} Gerar planilha ({sel.size} {sel.size === 1 ? 'aba' : 'abas'})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
