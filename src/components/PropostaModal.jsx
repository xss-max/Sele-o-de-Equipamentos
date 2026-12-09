import React, { useEffect, useMemo, useState } from 'react';
import { X, Save, Paperclip, Copy, CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronRight, Undo2, FileText } from 'lucide-react';
import { compararItem, camposDaProposta, copiarEspecificacao, explicarSentido } from '../domain/compras/comparacao';
import { vigente } from '../domain/compras/propostas';
import { resumoEquipamento } from '../domain/tipos/registro';
import { CampoEntrada } from './GenericEquipmentModal';

const INPUT = 'w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500';
const moeda = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function Rotulo({ t, children }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{t}</span>
      {children}
    </label>
  );
}

function Item({ eq, item, obra, editavel, onChange, onRemover, decisao, podeDecidir, onDecidir }) {
  const [aberto, setAberto] = useState(editavel);
  const [just, setJust] = useState(item.decisao?.justificativa || '');
  const cmp = useMemo(() => compararItem(eq, item.ofertado || {}, obra), [eq, item.ofertado, obra]);
  const campos = camposDaProposta(eq);
  const set = (k, v) => onChange({ ...item, [k]: v });
  const setOfe = (k, v) => onChange({ ...item, ofertado: { ...(item.ofertado || {}), [k]: v } });
  const d = item.decisao;

  return (
    <div className={`border rounded-xl ${d?.situacao === 'aprovado' ? 'border-emerald-300' : d?.situacao === 'reprovado' ? 'border-rose-300' : 'border-slate-200'}`}>
      <div className="p-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setAberto(!aberto)} className="flex items-center gap-2 text-left flex-1 min-w-0">
          {aberto ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          <span className="font-mono font-black text-xs">{eq.tag}</span>
          <span className="text-xs text-slate-600 truncate">{eq.typeName} · {resumoEquipamento(eq)}</span>
        </button>
        {cmp.ok ? (
          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Atende</span>
        ) : (
          <span className="text-[11px] font-bold text-rose-700 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> {cmp.divergencias} divergência(s){cmp.regras.length ? ` · ${cmp.regras.length} bloqueio(s)` : ''}</span>
        )}
        {d && (
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${d.situacao === 'aprovado' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
            {d.situacao === 'aprovado' ? 'Aprovado' : 'Reprovado'} por {d.por} em {new Date(d.em).toLocaleString('pt-BR')}
          </span>
        )}
        {editavel && <button type="button" onClick={onRemover} className="text-[11px] font-bold text-rose-600 hover:underline">remover</button>}
      </div>

      {aberto && (
        <div className="px-3 pb-3 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Rotulo t="Modelo ofertado"><input disabled={!editavel} className={INPUT} value={item.modelo || ''} onChange={(e) => set('modelo', e.target.value)} /></Rotulo>
            <Rotulo t="Quantidade"><input disabled={!editavel} type="number" className={INPUT} value={item.quantidade ?? ''} onChange={(e) => set('quantidade', e.target.value === '' ? '' : Number(e.target.value))} /></Rotulo>
            <Rotulo t="Valor unitário (R$)"><input disabled={!editavel} type="number" step="any" className={INPUT} value={item.valorUnitario ?? ''} onChange={(e) => set('valorUnitario', e.target.value === '' ? '' : Number(e.target.value))} /></Rotulo>
            <Rotulo t="Prazo de entrega (dias)"><input disabled={!editavel} type="number" className={INPUT} value={item.prazoDias ?? ''} onChange={(e) => set('prazoDias', e.target.value === '' ? '' : Number(e.target.value))} /></Rotulo>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="text-slate-500 uppercase tracking-wider text-[10px]">
                <tr className="border-b border-slate-200">
                  <th className="text-left py-1.5 pr-2">Campo</th>
                  <th className="text-left py-1.5 pr-2">Especificado</th>
                  <th className="text-left py-1.5 pr-2 min-w-[180px]">Ofertado</th>
                  <th className="text-left py-1.5">Conferência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campos.map((c) => {
                  const linha = cmp.linhas.find((l) => l.campo === c.id);
                  return (
                    <tr key={c.id} className={linha.problema ? 'bg-rose-50/60' : ''}>
                      <td className="py-1.5 pr-2 font-semibold text-slate-700">{c.rotulo}</td>
                      <td className="py-1.5 pr-2 text-slate-800">{linha.especificado}</td>
                      <td className="py-1.5 pr-2">
                        {editavel ? (
                          <div className="scale-[0.92] origin-left"><CampoEntrada campo={c} valor={item.ofertado?.[c.id]} onChange={(v) => setOfe(c.id, v)} /></div>
                        ) : (
                          <span className="font-semibold">{linha.ofertado}</span>
                        )}
                      </td>
                      <td className="py-1.5" title={linha.regra}>
                        {linha.problema ? <span className="text-rose-700 font-semibold">{linha.problema}</span> : <span className="text-emerald-700">ok</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {campos.length === 0 && <p className="text-[11px] text-slate-500">A especificação deste item não tem dados técnicos para comparar.</p>}
          </div>
          {editavel && campos.length > 0 && (
            <button type="button" onClick={() => onChange({ ...item, ofertado: copiarEspecificacao(eq) })} className="text-[11px] font-bold text-sky-700 flex items-center gap-1 hover:underline">
              <Copy className="w-3.5 h-3.5" /> Preencher ofertado igual ao especificado (depois corrija o que a proposta tiver diferente)
            </button>
          )}
          {cmp.regras.length > 0 && (
            <div className="text-[11px] bg-rose-50 border border-rose-200 rounded-lg p-2 space-y-0.5">
              <p className="font-bold text-rose-800">Regras de conferência com os dados ofertados:</p>
              {cmp.regras.map((r) => <p key={r.regraId} className="text-rose-700">• {r.titulo}: {r.mensagem}</p>)}
            </div>
          )}
          <Rotulo t="Observações do item"><input disabled={!editavel} className={INPUT} value={item.observacao || ''} onChange={(e) => set('observacao', e.target.value)} /></Rotulo>

          {decisao && (
            <div className="border-t border-slate-200 pt-3 space-y-2">
              {d?.justificativa && <p className="text-[11px] text-slate-700"><b>Justificativa:</b> {d.justificativa}</p>}
              {podeDecidir ? (
                <>
                  {!d && (
                    <textarea
                      rows={2}
                      value={just}
                      onChange={(e) => setJust(e.target.value)}
                      placeholder={cmp.ok ? 'Observação (opcional)' : 'Justificativa técnica obrigatória para aprovar com divergência'}
                      className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"
                    />
                  )}
                  <div className="flex gap-2">
                    {!d ? (
                      <>
                        <button type="button" onClick={() => onDecidir('aprovado', just)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Aprovar item</button>
                        <button type="button" onClick={() => onDecidir('reprovado', just)} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold flex items-center gap-1"><XCircle className="w-4 h-4" /> Reprovar</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => onDecidir(null, '')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold flex items-center gap-1"><Undo2 className="w-4 h-4" /> Desfazer decisão</button>
                    )}
                  </div>
                </>
              ) : (
                !d && <p className="text-[11px] text-slate-500">Aguardando decisão do Aprovador.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Lançar / editar / analisar proposta.
 * modo: 'editar' (lançamento) ou 'analisar' (decisão do aprovador)
 */
export default function PropostaModal({ aberto, proposta, equipamentos, obra, propostas, modo, podeEditar, podeDecidir, onFechar, onSalvar, onDecidir, onAbrirAnexo }) {
  const [p, setP] = useState(null);
  const [arquivo, setArquivo] = useState(null);

  useEffect(() => {
    if (aberto) {
      setP(proposta || { fornecedor: '', numero: '', revisao: 'R0', data: new Date().toISOString().slice(0, 10), validadeDias: 30, condicaoPagamento: '', status: 'em_analise', itens: [] });
      setArquivo(null);
    }
  }, [aberto, proposta]);

  if (!aberto || !p) return null;

  const editavel = modo === 'editar' && podeEditar && vigente(p) && !p.itens.some((i) => i.decisao);
  const elegiveis = equipamentos.filter((e) => e.status === 'approved' && !e.compra);
  const noItem = new Set(p.itens.map((i) => i.equipamentoId));
  const porId = new Map(equipamentos.map((e) => [e.id, e]));
  const total = p.itens.reduce((s, i) => s + (Number(i.valorUnitario) || 0) * (Number(i.quantidade) || 1), 0);

  const adicionar = (eq) => setP({ ...p, itens: [...p.itens, { equipamentoId: eq.id, tag: eq.tag, quantidade: eq.quantidade || 1, ofertado: {} }] });
  const salvar = (e) => {
    e.preventDefault();
    if (!p.fornecedor.trim()) return alert('Informe o fornecedor.');
    if (!p.itens.length) return alert('Inclua pelo menos um equipamento na proposta.');
    onSalvar(p, arquivo);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <form onSubmit={salvar} className="bg-white rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[95vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {proposta?.id ? `${modo === 'analisar' ? 'Analisar' : 'Proposta'}: ${p.fornecedor} ${p.numero || ''} ${p.revisao || ''}` : 'Nova proposta'}
            </h2>
            <p className="text-xs text-slate-500">
              {modo === 'analisar' ? 'Confira cada item. Divergência reprova; para aprovar mesmo assim, o Aprovador justifica.' : 'Digite o que o fornecedor ofertou. O app compara com a especificação aprovada.'}
              {!vigente(p) && ' Esta revisão foi substituída (somente leitura).'}
            </p>
          </div>
          <button type="button" onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <div className="col-span-2"><Rotulo t="Fornecedor *"><input disabled={!editavel} className={INPUT} value={p.fornecedor} onChange={(e) => setP({ ...p, fornecedor: e.target.value })} /></Rotulo></div>
            <Rotulo t="Nº proposta"><input disabled={!editavel} className={INPUT} value={p.numero || ''} onChange={(e) => setP({ ...p, numero: e.target.value })} /></Rotulo>
            <Rotulo t="Revisão"><input disabled={!editavel} className={INPUT} value={p.revisao || ''} onChange={(e) => setP({ ...p, revisao: e.target.value })} /></Rotulo>
            <Rotulo t="Data"><input disabled={!editavel} type="date" className={INPUT} value={p.data || ''} onChange={(e) => setP({ ...p, data: e.target.value })} /></Rotulo>
            <Rotulo t="Validade (dias)"><input disabled={!editavel} type="number" className={INPUT} value={p.validadeDias ?? ''} onChange={(e) => setP({ ...p, validadeDias: e.target.value })} /></Rotulo>
            <div className="col-span-2 sm:col-span-3"><Rotulo t="Condição de pagamento"><input disabled={!editavel} className={INPUT} value={p.condicaoPagamento || ''} onChange={(e) => setP({ ...p, condicaoPagamento: e.target.value })} /></Rotulo></div>
            <div className="col-span-2 sm:col-span-3 flex items-end gap-2">
              {p.anexo && (
                <button type="button" onClick={() => onAbrirAnexo(p.anexo)} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 truncate">
                  <FileText className="w-4 h-4 text-rose-600" /> {p.anexo.nome}
                </button>
              )}
              {editavel && (
                <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Paperclip className="w-4 h-4" /> {arquivo ? arquivo.name : p.anexo ? 'Trocar PDF' : 'Anexar PDF da proposta'}
                  <input type="file" accept=".pdf,application/pdf,image/*" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
                </label>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Itens da proposta ({p.itens.length}) · total {moeda(total)}</h3>
            {editavel && elegiveis.some((e) => !noItem.has(e.id)) && (
              <select className="bg-sky-50 border border-sky-200 rounded-lg px-2 py-1.5 text-xs font-bold text-sky-800" value="" onChange={(e) => { const eq = porId.get(e.target.value); if (eq) adicionar(eq); }}>
                <option value="">+ Incluir equipamento aprovado...</option>
                {elegiveis.filter((e) => !noItem.has(e.id)).map((e) => <option key={e.id} value={e.id}>{e.tag} · {e.typeName}</option>)}
              </select>
            )}
          </div>
          {editavel && elegiveis.length === 0 && p.itens.length === 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">Nenhum equipamento aprovado e ainda não comprado nesta obra. Só entram em cotação os itens aprovados.</p>
          )}
          <div className="space-y-2">
            {p.itens.map((item, i) => {
              const eq = porId.get(item.equipamentoId);
              if (!eq) return <p key={i} className="text-xs text-slate-500">{item.tag}: equipamento removido da obra.</p>;
              return (
                <Item
                  key={item.equipamentoId}
                  eq={eq}
                  item={item}
                  obra={obra}
                  editavel={editavel}
                  decisao={modo === 'analisar' && !!proposta?.id}
                  podeDecidir={podeDecidir && vigente(p)}
                  onChange={(novo) => setP({ ...p, itens: p.itens.map((x, j) => (j === i ? novo : x)) })}
                  onRemover={() => setP({ ...p, itens: p.itens.filter((_, j) => j !== i) })}
                  onDecidir={async (situacao, justificativa) => {
                    const r = await onDecidir(p, eq, { situacao, justificativa });
                    if (r) setP(r);
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button type="button" onClick={onFechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Fechar</button>
          {editavel && (
            <button type="submit" className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5"><Save className="w-4 h-4" /> Salvar proposta</button>
          )}
        </div>
      </form>
    </div>
  );
}
