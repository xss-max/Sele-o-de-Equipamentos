import React, { useMemo, useState } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, ChevronDown, ChevronRight, Loader2, Download } from 'lucide-react';
import { lerPlanilhaPadrao, prepararImportacao, compararRevisao } from '../domain/planilha/importar';

function Aba({ a }) {
  const [aberta, setAberta] = useState(false);
  const comErro = a.linhas.filter((l) => l.erros.length);
  return (
    <div className="border border-slate-200 rounded-xl">
      <button type="button" onClick={() => setAberta(!aberta)} className="w-full px-3 py-2 flex items-center gap-2 text-left">
        {aberta ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        <span className="font-mono text-[10px] font-black bg-slate-900 text-white rounded px-1.5 py-0.5">{a.tipo.prefixo}</span>
        <span className="text-xs font-bold text-slate-800 flex-1">{a.tipo.nome}</span>
        <span className="text-[11px] font-semibold text-emerald-700">{a.linhas.length - comErro.length} ok</span>
        {comErro.length > 0 && <span className="text-[11px] font-semibold text-rose-700">{comErro.length} com erro</span>}
      </button>
      {aberta && (
        <div className="border-t border-slate-100 max-h-64 overflow-y-auto">
          <table className="w-full text-[11px]">
            <tbody className="divide-y divide-slate-100">
              {a.linhas.map((l) => (
                <tr key={l.linha} className={l.erros.length ? 'bg-rose-50/60' : ''}>
                  <td className="px-3 py-1.5 text-slate-400 whitespace-nowrap align-top">linha {l.linha}</td>
                  <td className="px-2 py-1.5 font-mono font-bold whitespace-nowrap align-top">{l.tag || '(sem TAG)'}</td>
                  <td className="px-2 py-1.5 align-top">
                    {l.erros.length ? (
                      <ul className="text-rose-700 space-y-0.5">{l.erros.map((e, i) => <li key={i}>• {e}</li>)}</ul>
                    ) : (
                      <span className="text-emerald-700 font-semibold">pronto para importar</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ImportarPlanilhaModal({ aberto, onFechar, equipamentos, obra = {}, onImportar, onBaixarModelo }) {
  const [arquivo, setArquivo] = useState(null);
  const [leitura, setLeitura] = useState(null);
  const [erro, setErro] = useState(null);
  const [lendo, setLendo] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [atualizar, setAtualizar] = useState(true);

  const prep = useMemo(() => (leitura ? prepararImportacao(leitura, equipamentos, { atualizarExistentes: atualizar }) : null), [leitura, equipamentos, atualizar]);

  const rev = leitura ? compararRevisao(leitura.cabecalho?.revisao, obra.revision) : null;
  const porId = useMemo(() => new Map(equipamentos.map((e) => [e.id, e])), [equipamentos]);

  if (!aberto) return null;

  const fechar = () => {
    setArquivo(null);
    setLeitura(null);
    setErro(null);
    onFechar();
  };

  const escolher = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setArquivo(f.name);
    setErro(null);
    setLeitura(null);
    setLendo(true);
    try {
      const buf = await f.arrayBuffer();
      setLeitura(lerPlanilhaPadrao(new Uint8Array(buf)));
    } catch (err) {
      setErro('Não foi possível ler o arquivo: ' + err.message);
    } finally {
      setLendo(false);
    }
  };

  const importar = async () => {
    setGravando(true);
    try {
      await onImportar([...prep.novos, ...prep.atualizados], { cabecalho: leitura.cabecalho || {}, prep, arquivo, revisao: rev });
      fechar();
    } finally {
      setGravando(false);
    }
  };

  const total = prep ? prep.novos.length + prep.atualizados.length : 0;
  const totalLinhas = leitura ? leitura.abas.reduce((s, a) => s + a.linhas.length, 0) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><FileSpreadsheet className="w-5 h-5 text-emerald-600" /> Importar planilha padrão</h2>
            <p className="text-xs text-slate-500">O app lê a planilha, mostra os erros por linha e só grava depois da sua confirmação.</p>
          </div>
          <button onClick={fechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" /> Escolher arquivo .xlsx
              <input type="file" accept=".xlsx,.xlsm" onChange={escolher} className="hidden" />
            </label>
            {arquivo && <span className="text-xs font-semibold text-slate-700">{arquivo}</span>}
            <button type="button" onClick={onBaixarModelo} className="ml-auto text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> Exportar planilha padrão
            </button>
          </div>

          {lendo && <p className="text-xs text-slate-500 flex items-center gap-1.5"><Loader2 className="w-4 h-4 animate-spin" /> Lendo planilha...</p>}
          {erro && <p className="text-xs text-rose-700 font-semibold">{erro}</p>}

          {leitura && (
            <>
              {leitura.avisos.map((a, i) => (
                <p key={i} className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 flex gap-1.5"><AlertCircle className="w-4 h-4 shrink-0" /> {a}</p>
              ))}
              {totalLinhas === 0 ? (
                <p className="text-xs text-slate-600">Nenhuma linha preenchida encontrada. Preencha as linhas brancas abaixo do cabeçalho de cada aba.</p>
              ) : (
                <div className="space-y-2">
                  {leitura.abas.map((a) => <Aba key={a.aba} a={a} />)}
                </div>
              )}
              {rev && (
                <div className={`text-xs rounded-xl p-3 border ${rev.situacao === 'nova' ? 'bg-sky-50 border-sky-200 text-sky-900' : rev.situacao === 'igual' && prep && prep.atualizados.length ? 'bg-amber-50 border-amber-200 text-amber-900' : rev.situacao === 'anterior' || rev.situacao === 'sem' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                  <p className="font-bold">Revisão: {rev.mensagem}</p>
                  {rev.situacao === 'igual' && prep && prep.atualizados.length > 0 && (
                    <p className="mt-1">Atenção: há {prep.atualizados.length} item(ns) com dados diferentes, mas a revisão não mudou. Confira se o projetista esqueceu de aumentar a revisão.</p>
                  )}
                  {leitura.cabecalho?.descricao && <p className="mt-1"><b>O que mudou (planilha):</b> {leitura.cabecalho.descricao}</p>}
                  {leitura.cabecalho?.projetista && <p className="mt-0.5"><b>Projetista:</b> {leitura.cabecalho.projetista}</p>}
                </div>
              )}
              {prep && prep.atualizados.length > 0 && (
                <details className="text-xs border border-sky-200 rounded-xl">
                  <summary className="px-3 py-2 font-bold text-sky-800 cursor-pointer">O que muda em {prep.atualizados.length} equipamento(s) existente(s) (eles voltam para conferência)</summary>
                  <div className="px-3 pb-3 space-y-2 max-h-64 overflow-y-auto">
                    {prep.atualizados.map((eq) => (
                      <div key={eq.id}>
                        <span className="font-mono font-bold">{eq.tag}</span>
                        {porId.get(eq.id)?.status === 'approved' && <span className="ml-2 text-[10px] font-bold text-rose-700">perde a aprovação</span>}
                        <ul className="ml-4 list-disc text-[11px] text-slate-700">
                          {(prep.mudancas[eq.id] || []).map((m) => (
                            <li key={m.campo}>{m.rotulo}: <span className="line-through text-rose-700">{m.antes}</span> → <span className="text-emerald-700 font-semibold">{m.depois}</span></li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              )}
              {prep && prep.travados?.length > 0 && (
                <p className="text-[11px] text-violet-900 bg-violet-50 border border-violet-200 rounded-lg p-2">
                  <b>Não serão alterados</b> por já estarem enviados para Compras: {prep.travados.map((t) => `${t.tag}${t.lote ? ` (Lote ${t.lote})` : ''}`).join(', ')}. Para alterar, peça a liberação do gerente e importe de novo.
                </p>
              )}
              {prep && prep.ausentes.length > 0 && (
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <b>Não constam na planilha</b> (dos mesmos tipos): {prep.ausentes.map((e) => e.tag).join(', ')}. O app não exclui nada; verifique se saíram do projeto.
                </p>
              )}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={atualizar} onChange={(e) => setAtualizar(e.target.checked)} className="rounded" />
                Atualizar equipamentos que já existem na obra com a mesma TAG (voltam para “Em conferência”)
              </label>
              {prep && (
                <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap gap-x-5 gap-y-1">
                  <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> {prep.novos.length} novo(s)</span>
                  <span className="text-sky-700 font-bold">{prep.atualizados.length} atualizado(s)</span>
                  {prep.semAlteracao > 0 && <span className="text-slate-500 font-bold">{prep.semAlteracao} sem alteração (mantidos como estão)</span>}
                  <span className="text-slate-500 font-bold">{prep.ignorados} não importado(s) (erro ou TAG existente)</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button onClick={fechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Cancelar</button>
          <button
            disabled={!total || gravando}
            onClick={importar}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black disabled:opacity-40 flex items-center gap-1.5"
          >
            {gravando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Importar {total} equipamento(s)
          </button>
        </div>
      </div>
    </div>
  );
}
