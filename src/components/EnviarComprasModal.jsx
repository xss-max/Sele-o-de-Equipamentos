import React, { useEffect, useMemo, useState } from 'react';
import { X, Send, CalendarClock, Info, ChevronDown, FileSpreadsheet } from 'lucide-react';
import { elegivelParaEnvio, proximoNumeroLote, situacaoLotes } from '../domain/fluxo/envio';

const dataBR = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '-');

// Engenharia escolhe os equipamentos aprovados e monta um lote para Compras.
export default function EnviarComprasModal({ aberto, obra, equipamentos, selecionadosIds = [], onFechar, onEnviar, onSoExportar }) {
  const elegiveis = useMemo(() => equipamentos.filter((e) => elegivelParaEnvio(e).ok), [equipamentos]);
  const outros = useMemo(() => equipamentos.filter((e) => !elegivelParaEnvio(e).ok), [equipamentos]);
  const [marcados, setMarcados] = useState(new Set());
  const [nome, setNome] = useState('');
  const [data, setData] = useState('');
  const [obs, setObs] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const sel = elegiveis.filter((e) => selecionadosIds.includes(e.id)).map((e) => e.id);
    setMarcados(new Set(sel));
    setNome('');
    setData('');
    setObs('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  if (!aberto) return null;
  const numero = proximoNumeroLote(obra);
  const lotes = situacaoLotes(obra, equipamentos);
  const todos = elegiveis.length > 0 && elegiveis.every((e) => marcados.has(e.id));
  const alternar = (id) => {
    const n = new Set(marcados);
    n.has(id) ? n.delete(id) : n.add(id);
    setMarcados(n);
  };
  const porMotivo = outros.reduce((acc, e) => {
    const m = elegivelParaEnvio(e).motivo;
    (acc[m] = acc[m] || []).push(e.tag);
    return acc;
  }, {});

  const enviar = async () => {
    if (!marcados.size) return alert('Marque pelo menos um equipamento.');
    if (!data) return alert('Informe a data necessária na obra (cronograma).');
    setEnviando(true);
    try {
      await onEnviar({ ids: [...marcados], nome, dataNecessaria: data, observacao: obs });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><Send className="w-5 h-5 text-emerald-600" /> Enviar para Compras · Lote {numero}</h2>
            <p className="text-xs text-slate-500">Escolha os equipamentos aprovados que vão para cotação agora, conforme o cronograma da obra.</p>
          </div>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-900 flex gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              Ao enviar, o app <b>registra o lote</b> (quem enviou e quando), <b>gera a planilha</b> do lote e abre o <b>e-mail para Compras</b>.
              Os equipamentos ficam <b>travados</b>: para alterar depois, é preciso liberação do gerente, e Compras é avisado.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="font-bold text-slate-600">Nome do lote</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={`Lote ${numero} (ex.: Ventilação)`} className="mt-1 w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-semibold" />
            </label>
            <label className="block">
              <span className="font-bold text-slate-600">Data necessária na obra *</span>
              <input type="date" value={data} onChange={(e) => setData(e.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-semibold" />
            </label>
            <label className="block">
              <span className="font-bold text-slate-600">Observação para Compras</span>
              <input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="opcional" className="mt-1 w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-semibold" />
            </label>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-50 px-3 py-2 flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-slate-700">
                <input type="checkbox" className="rounded" checked={todos} disabled={!elegiveis.length} onChange={(e) => setMarcados(new Set(e.target.checked ? elegiveis.map((x) => x.id) : []))} />
                Aprovados ainda não enviados ({elegiveis.length})
              </label>
              <span className="font-bold text-emerald-700">{marcados.size} no lote</span>
            </div>
            {elegiveis.length === 0 ? (
              <p className="p-4 text-slate-500">Nenhum equipamento aprovado aguardando envio. Para entrar num lote, o item precisa estar <b>Conferido</b> e <b>Aprovado</b>.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {elegiveis.map((e) => (
                  <label key={e.id} className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${marcados.has(e.id) ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}>
                    <input type="checkbox" className="rounded" checked={marcados.has(e.id)} onChange={() => alternar(e.id)} />
                    <span className="font-mono font-black w-28 shrink-0">{e.tag}</span>
                    <span className="font-semibold text-slate-700 truncate">{e.typeName}</span>
                    <span className="text-slate-500 truncate">{e.application}</span>
                    <span className="ml-auto text-slate-500 shrink-0">qtd {e.quantidade || 1}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {outros.length > 0 && (
            <details className="border border-slate-200 rounded-xl">
              <summary className="px-3 py-2 font-bold text-slate-600 cursor-pointer flex items-center gap-1"><ChevronDown className="w-3.5 h-3.5" /> {outros.length} equipamento(s) não podem entrar neste lote</summary>
              <ul className="px-4 pb-3 space-y-1 text-slate-600">
                {Object.entries(porMotivo).map(([m, tags]) => (
                  <li key={m}><b>{m}</b> {tags.slice(0, 15).join(', ')}{tags.length > 15 ? ` e mais ${tags.length - 15}` : ''}</li>
                ))}
              </ul>
            </details>
          )}

          {lotes.length > 0 && (
            <div>
              <h3 className="font-black text-slate-600 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1"><CalendarClock className="w-3.5 h-3.5" /> Lotes já enviados</h3>
              <div className="flex flex-wrap gap-2">
                {lotes.map((l) => (
                  <span key={l.lote.id} className={`px-2.5 py-1 rounded-lg border font-semibold ${l.concluido ? 'bg-slate-50 border-slate-200 text-slate-500' : l.atrasado ? 'bg-rose-50 border-rose-200 text-rose-800' : l.proximo ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-violet-50 border-violet-200 text-violet-800'}`}>
                    {l.lote.nome} · {l.itens.length} itens · obra em {dataBR(l.lote.dataNecessaria)} · {l.comprados}/{l.itens.length} comprados
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex flex-wrap justify-between gap-2 shrink-0">
          <button onClick={onSoExportar} className="px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex items-center gap-1.5" title="Baixa a planilha sem registrar envio">
            <FileSpreadsheet className="w-4 h-4" /> Só baixar planilha (sem enviar)
          </button>
          <div className="flex gap-2">
            <button onClick={onFechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Cancelar</button>
            <button onClick={enviar} disabled={enviando || !marcados.size} className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
              <Send className="w-4 h-4" /> Enviar {marcados.size || ''} equipamento(s) para Compras
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
