import React, { useMemo, useState } from 'react';
import { Copy, Edit2, Trash2, FileText, CheckCircle, Clock, AlertCircle, ShieldAlert, ShieldCheck, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { avaliar } from '../domain/regras/motor';

const STATUS = {
  approved: { rotulo: 'Aprovado', classe: 'bg-emerald-100 text-emerald-800 border-emerald-300', Icone: CheckCircle, ordem: 2 },
  pending_review: { rotulo: 'Em conferência', classe: 'bg-amber-100 text-amber-800 border-amber-300', Icone: Clock, ordem: 1 },
  draft: { rotulo: 'Rascunho', classe: 'bg-slate-100 text-slate-700 border-slate-300', Icone: AlertCircle, ordem: 0 }
};

const fmt = (v, casas = 0) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
};

const COLUNAS = [
  { id: 'tag', rotulo: 'TAG', valor: (l) => l.eq.tag || '' },
  { id: 'tipo', rotulo: 'Equipamento', valor: (l) => l.eq.typeName || '' },
  { id: 'fabricante', rotulo: 'Fabricante', valor: (l) => l.eq.manufacturer || '' },
  { id: 'vazao', rotulo: 'Vazão (m³/h)', valor: (l) => Number(l.eq.flowRateM3h) || 0, numero: true },
  { id: 'pressao', rotulo: 'Pressão (mmca)', valor: (l) => Number(l.eq.staticPressureMmca) || 0, numero: true },
  { id: 'motor', rotulo: 'Motor (CV)', valor: (l) => Number(l.eq.motorPowerCv) || 0, numero: true },
  { id: 'conferencia', rotulo: 'Conferência', valor: (l) => l.bloq * 100 + l.alert },
  { id: 'status', rotulo: 'Status', valor: (l) => STATUS[l.eq.status]?.ordem ?? 0 }
];

export default function EquipmentTable({ equipments, obra, podeEditar, onEdit, onDuplicate, onDelete, onViewDataSheet }) {
  const [ordem, setOrdem] = useState({ coluna: 'tag', asc: true });

  const linhas = useMemo(() => {
    const base = equipments.map((eq) => {
      const av = avaliar(eq, obra);
      return {
        eq,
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
            {COLUNAS.map((c) => {
              const ativa = ordem.coluna === c.id;
              const Seta = !ativa ? ArrowUpDown : ordem.asc ? ArrowUp : ArrowDown;
              return (
                <th key={c.id} className={`px-2.5 py-2.5 font-bold whitespace-nowrap ${c.numero ? 'text-right' : 'text-left'}`}>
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
          {linhas.map(({ eq, bloq, alert }) => {
            const st = STATUS[eq.status] || STATUS.draft;
            return (
              <tr key={eq.id} className="hover:bg-sky-50/40 transition-colors">
                <td className="px-2.5 py-2.5 font-mono font-black text-slate-900 whitespace-nowrap">{eq.tag}</td>
                <td className="px-2.5 py-2.5 max-w-[200px]">
                  <div className="font-bold text-slate-800">{eq.typeName}</div>
                  <div className="text-[11px] text-slate-500">{eq.application}</div>
                </td>
                <td className="px-2.5 py-2.5">
                  <div className="font-semibold text-slate-800">{eq.manufacturer}</div>
                  <div className="text-[11px] text-slate-500 truncate max-w-[160px]" title={eq.model}>{eq.model || 'Modelo sob consulta'}</div>
                </td>
                <td className="px-2.5 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">{fmt(eq.flowRateM3h)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">{fmt(eq.staticPressureMmca, 1)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">{fmt(eq.motorPowerCv, 1)}</td>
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
                <td className="px-2.5 py-2.5 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.classe}`}>
                    <st.Icone className="w-3 h-3" /> {st.rotulo}
                  </span>
                </td>
                <td className="px-2.5 py-2.5 sticky right-0 bg-white">
                  <div className="flex items-center justify-end gap-0.5">
                    <button onClick={() => onViewDataSheet(eq)} title="Folha de Dados" className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg">
                      <FileText className="w-4 h-4" />
                    </button>
                    {podeEditar && (
                      <>
                        <button onClick={() => onDuplicate(eq)} title="Duplicar" className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"><Copy className="w-4 h-4" /></button>
                        <button onClick={() => onEdit(eq)} title="Editar especificação" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => onDelete(eq.id)} title="Excluir" className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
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
