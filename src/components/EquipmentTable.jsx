import React, { useMemo, useState } from 'react';
import { Copy, Edit2, Trash2, FileText, ShieldAlert, ShieldCheck, ArrowUpDown, ArrowUp, ArrowDown, Check, Lock, LockOpen } from 'lucide-react';
import { avaliar } from '../domain/regras/motor';
import { resumoEquipamento } from '../domain/tipos/registro';
import { situacaoItem } from '../domain/fluxo/aprovacao';
import { SITUACOES, situacaoGeral, estaTravado } from '../domain/fluxo/envio';

const ORDEM_SITUACAO = { rascunho: 0, em_conferencia: 1, conferido: 2, aprovado: 3 };
const quando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

function Ticagem({ rotulo, marcado, registro, habilitado, titulo, cor, onClick, legado }) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[56px]">
      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{rotulo}</span>
      <button
        type="button"
        disabled={!habilitado}
        onClick={onClick}
        title={titulo}
        className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${marcado ? `${cor} text-white` : 'bg-white border-slate-300 hover:border-slate-500'} disabled:cursor-not-allowed ${!habilitado && !marcado ? 'opacity-40' : ''}`}
      >
        {marcado && <Check className="w-4 h-4 stroke-[3]" />}
      </button>
      {registro ? (
        <span className="text-[10px] leading-tight text-slate-500 text-center" title={`${registro.por} em ${new Date(registro.em).toLocaleString('pt-BR')}`}>
          {registro.por.replace(' (teste)', '')}<br />{quando(registro.em)}
        </span>
      ) : legado ? (
        <span className="text-[10px] text-slate-400">sem registro</span>
      ) : null}
    </div>
  );
}

const fmt = (v, casas = 0) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
};

const COLUNAS = [
  { id: 'tag', rotulo: 'TAG', valor: (l) => l.eq.tag || '' },
  { id: 'situacao', rotulo: 'Situação', valor: (l) => SITUACOES[situacaoGeral(l.eq)].ordem },
  { id: 'tipo', rotulo: 'Equipamento', valor: (l) => l.eq.typeName || '' },
  { id: 'fabricante', rotulo: 'Fabricante', valor: (l) => l.eq.manufacturer || '' },
  { id: 'qtd', rotulo: 'Qtd', valor: (l) => Number(l.eq.quantidade) || 1, numero: true },
  { id: 'dados', rotulo: 'Dados principais', valor: (l) => l.resumo },
  { id: 'conferencia', rotulo: 'Conferência', valor: (l) => l.bloq * 100 + l.alert },
  { id: 'marcacoes', rotulo: 'Conferido / Aprovado', valor: (l) => ORDEM_SITUACAO[situacaoItem(l.eq)], centro: true }
];

export default function EquipmentTable({ equipments, obra, podeEditar, podeConferir, podeAprovar, onConferir, onAprovar, selecionados = new Set(), onSelecionar, onEdit, onDuplicate, onDelete, onViewDataSheet, onTravado }) {
  const [ordem, setOrdem] = useState({ coluna: 'tag', asc: true });

  const linhas = useMemo(() => {
    const base = equipments.map((eq) => {
      const av = avaliar(eq, obra);
      return {
        eq,
        resumo: resumoEquipamento(eq),
        bloq: av.bloqueios.filter((b) => !b.resolvida).length,
        alert: av.alertas.filter((a) => !a.resolvida).length
      };
    });
    const col = COLUNAS.find((c) => c.id === ordem.coluna);
    return base.sort((a, b) => {
      const va = col.valor(a);
      const vb = col.valor(b);
      const r = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR', { numeric: true });
      return ordem.asc ? r : -r;
    });
  }, [equipments, obra, ordem]);

  const alternar = (id) => setOrdem((o) => ({ coluna: id, asc: o.coluna === id ? !o.asc : true }));

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
          <tr>
            {onSelecionar && (
              <th className="pl-3 pr-1 py-2.5 w-6">
                <input
                  type="checkbox"
                  className="rounded"
                  title="Selecionar todos"
                  checked={equipments.length > 0 && equipments.every((e) => selecionados.has(e.id))}
                  onChange={(ev) => onSelecionar(ev.target.checked ? equipments.map((e) => e.id) : [])}
                />
              </th>
            )}
            {COLUNAS.map((c) => {
              const ativa = ordem.coluna === c.id;
              const Seta = !ativa ? ArrowUpDown : ordem.asc ? ArrowUp : ArrowDown;
              return (
                <th key={c.id} className={`px-2.5 py-2.5 font-bold whitespace-nowrap ${c.numero ? 'text-right' : c.centro ? 'text-center' : 'text-left'}`}>
                  <button type="button" onClick={() => alternar(c.id)} className={`inline-flex items-center gap-1 hover:text-slate-800 ${ativa ? 'text-slate-800' : ''}`}>
                    {c.rotulo}
                    <Seta className="w-3 h-3" />
                  </button>
                </th>
              );
            })}
            <th className="px-2.5 py-2.5 font-bold text-right sticky right-0 bg-slate-50">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {linhas.map(({ eq, resumo, bloq, alert }) => {
            const sit = situacaoItem(eq);
            const geral = situacaoGeral(eq);
            const travado = estaTravado(eq);
            const sel = selecionados.has(eq.id);
            return (
              <tr key={eq.id} className={`transition-colors ${sel ? 'bg-sky-50' : 'hover:bg-sky-50/40'}`}>
                {onSelecionar && (
                  <td className="pl-3 pr-1 py-2.5">
                    <input
                      type="checkbox"
                      className="rounded"
                      checked={sel}
                      onChange={(ev) => {
                        const n = new Set(selecionados);
                        ev.target.checked ? n.add(eq.id) : n.delete(eq.id);
                        onSelecionar([...n]);
                      }}
                    />
                  </td>
                )}
                <td className="px-2.5 py-2.5 font-mono font-black text-slate-900 whitespace-nowrap">{eq.tag}</td>
                <td className="px-2.5 py-2.5 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${SITUACOES[geral].cor}`}>
                    {(geral === 'enviado' || geral === 'comprado') && (travado ? <Lock className="w-3 h-3" /> : <LockOpen className="w-3 h-3" />)}
                    {SITUACOES[geral].rotulo}
                  </span>
                  {eq.lote && (
                    <div className="text-[10px] text-slate-500 mt-0.5" title={`Enviado por ${eq.lote.por} em ${new Date(eq.lote.em).toLocaleString('pt-BR')}`}>
                      Lote {eq.lote.numero} · obra em {new Date(`${eq.lote.dataNecessaria}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                    </div>
                  )}
                  {eq.compra && <div className="text-[10px] text-slate-500 mt-0.5">Pedido {eq.compra.pedido}</div>}
                  {eq.liberacao && <div className="text-[10px] font-bold text-amber-700 mt-0.5" title={eq.liberacao.motivo}>Liberado p/ edição por {eq.liberacao.por.replace(' (teste)', '')}</div>}
                </td>
                <td className="px-2.5 py-2.5 max-w-[170px]">
                  <div className="font-bold text-slate-800">{eq.typeName}</div>
                  <div className="text-[11px] text-slate-500">{eq.application}</div>
                </td>
                <td className="px-2.5 py-2.5">
                  <div className="font-semibold text-slate-800">{eq.manufacturer}</div>
                  <div className="text-[11px] text-slate-500 truncate max-w-[130px]" title={eq.model}>{eq.model || 'Modelo sob consulta'}</div>
                </td>
                <td className="px-2.5 py-2.5 text-right font-mono font-bold text-slate-900">{fmt(eq.quantidade || 1)}</td>
                <td className="px-2.5 py-2.5 font-semibold text-slate-800 min-w-[150px]">{resumo || '—'}</td>
                <td className="px-2.5 py-2.5 whitespace-nowrap">
                  {bloq === 0 && alert === 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> OK</span>
                  ) : (
                    <span className="inline-flex flex-col gap-0.5 font-semibold">
                      {bloq > 0 && <span className="inline-flex items-center gap-1 text-rose-700"><ShieldAlert className="w-3.5 h-3.5" /> {bloq} bloqueio(s)</span>}
                      {alert > 0 && <span className="inline-flex items-center gap-1 text-amber-700"><ShieldAlert className="w-3.5 h-3.5" /> {alert} alerta(s)</span>}
                    </span>
                  )}
                </td>
                <td className="px-2.5 py-2">
                  {sit === 'rascunho' ? (
                    <span className="block text-center text-[11px] font-bold text-slate-500">Rascunho</span>
                  ) : (
                    <div className="flex items-start justify-center gap-0.5">
                      <Ticagem
                        rotulo="Conferido"
                        marcado={!!eq.conferido || sit === 'aprovado'}
                        registro={eq.conferido}
                        legado={sit === 'aprovado' && !eq.conferido}
                        habilitado={podeConferir && sit !== 'aprovado' && !travado}
                        cor="bg-sky-600 border-sky-600"
                        titulo={travado ? 'Enviado para Compras: travado' : sit === 'aprovado' ? 'Desmarque a aprovação antes' : eq.conferido ? 'Desmarcar conferido' : 'Marcar como conferido'}
                        onClick={() => onConferir(eq, !eq.conferido)}
                      />
                      <Ticagem
                        rotulo="Aprovado"
                        marcado={sit === 'aprovado'}
                        registro={eq.aprovado}
                        legado={sit === 'aprovado' && !eq.aprovado}
                        habilitado={podeAprovar && !travado && (sit === 'aprovado' || !!eq.conferido)}
                        cor="bg-emerald-600 border-emerald-600"
                        titulo={travado ? 'Enviado para Compras: travado' : sit === 'aprovado' ? 'Desmarcar aprovação' : eq.conferido ? 'Aprovar para compras' : 'Precisa estar conferido'}
                        onClick={() => onAprovar(eq, sit !== 'aprovado')}
                      />
                    </div>
                  )}
                </td>
                <td className={`px-2.5 py-2.5 sticky right-0 ${sel ? 'bg-sky-50' : 'bg-white'}`}>
                  <div className="flex items-center justify-end gap-0.5">
                    <button onClick={() => onViewDataSheet(eq)} title="Folha de Dados" className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg">
                      <FileText className="w-4 h-4" />
                    </button>
                    {!podeEditar && travado && onTravado && (
                      <button onClick={() => onTravado(eq)} title="Enviado para Compras: travado" className="p-1.5 text-violet-700 hover:bg-violet-50 rounded-lg"><Lock className="w-4 h-4" /></button>
                    )}
                    {podeEditar && (
                      <>
                        <button onClick={() => onDuplicate(eq)} title="Duplicar" className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"><Copy className="w-4 h-4" /></button>
                        {travado ? (
                          <button onClick={() => onTravado?.(eq)} title="Enviado para Compras: travado. Clique para pedir ou dar liberação." className="p-1.5 text-violet-700 hover:bg-violet-50 rounded-lg"><Lock className="w-4 h-4" /></button>
                        ) : (
                          <>
                            <button onClick={() => onEdit(eq)} title="Editar especificação" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                            {!eq.lote && !eq.compra && <button onClick={() => onDelete(eq.id)} title="Excluir" className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
