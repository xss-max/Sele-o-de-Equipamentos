import React, { useState, useEffect } from 'react';
import { X, Save, AlertTriangle } from 'lucide-react';
import { tipoPorId, opcoesDoCampo } from '../domain/tipos/registro';
import { agruparCampos } from '../domain/tipos/formatar';
import { avaliar } from '../domain/regras/motor';
import CampoComAjuda from './CampoComAjuda';
import PainelAlertas from './PainelAlertas';

const ESTILO_INPUT = 'w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500';

function sugerirTag(tipo, todos) {
  const n = todos.filter((e) => e.typeId === tipo.id).length + 1;
  return `${tipo.prefixo}-01-${n < 10 ? '0' + n : n}`;
}

function Campo({ campo, valor, onChange }) {
  if (campo.tipo === 'simnao') {
    return (
      <div className="flex gap-1.5">
        {[{ v: true, r: 'Sim' }, { v: false, r: 'Não' }].map((o) => (
          <button
            key={o.r}
            type="button"
            onClick={() => onChange(valor === o.v ? undefined : o.v)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border ${valor === o.v ? 'bg-sky-500 text-white border-sky-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
          >
            {o.r}
          </button>
        ))}
      </div>
    );
  }
  if (campo.tipo === 'lista') {
    return (
      <select value={valor ?? ''} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)} className={ESTILO_INPUT}>
        <option value="">— selecione —</option>
        {opcoesDoCampo(campo).map((o) => (
          <option key={o.valor} value={o.valor}>{o.rotulo}</option>
        ))}
      </select>
    );
  }
  if (campo.tipo === 'numero') {
    return (
      <div className="relative">
        <input
          type="number"
          step="any"
          value={valor ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
          className={`${ESTILO_INPUT} ${campo.unidade ? 'pr-14' : ''}`}
        />
        {campo.unidade && <span className="absolute right-3 top-2.5 text-[11px] font-bold text-slate-400">{campo.unidade}</span>}
      </div>
    );
  }
  if (campo.largo) {
    return <textarea rows={3} value={valor ?? ''} onChange={(e) => onChange(e.target.value)} className={ESTILO_INPUT} />;
  }
  return <input type="text" value={valor ?? ''} onChange={(e) => onChange(e.target.value)} className={ESTILO_INPUT} />;
}

// Formulário montado a partir do registro de tipos (todos os tipos fora da ventilação)
export default function GenericEquipmentModal({ isOpen, onClose, onSave, equipmentToEdit, tipoId, allEquipments = [], podeAprovar = false, obra = {} }) {
  const tipo = tipoPorId(equipmentToEdit?.typeId || tipoId);
  const [form, setForm] = useState({});
  const [grupoAtivo, setGrupoAtivo] = useState(0);

  useEffect(() => {
    if (!isOpen || !tipo) return;
    setGrupoAtivo(0);
    if (equipmentToEdit) {
      setForm({ ...equipmentToEdit });
    } else {
      const inicial = { typeId: tipo.id, typeName: tipo.nome, tag: sugerirTag(tipo, allEquipments), status: 'pending_review' };
      tipo.campos.forEach((c) => {
        if (c.padrao !== undefined) inicial[c.id] = c.padrao;
      });
      setForm(inicial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, equipmentToEdit, tipoId]);

  if (!isOpen || !tipo) return null;

  const grupos = agruparCampos(tipo.campos);
  const faltando = tipo.campos.filter((c) => c.obrigatorio && (form[c.id] === undefined || form[c.id] === ''));
  const avaliacao = avaliar(form, obra);

  const salvar = (e) => {
    e.preventDefault();
    if (faltando.length) {
      alert('Preencha os campos obrigatórios:\n' + faltando.map((c) => `• ${c.rotulo}`).join('\n'));
      return;
    }
    onSave({ ...form, typeId: tipo.id, typeName: tipo.nome });
  };

  const grupo = grupos[grupoAtivo] || grupos[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <form onSubmit={salvar} className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[95vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-black bg-slate-900 text-white rounded px-1.5 py-0.5">{tipo.prefixo}</span>
              <h2 className="text-lg font-black text-slate-900 truncate">{equipmentToEdit ? `Editar ${form.tag || ''}` : `Novo: ${tipo.nome}`}</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{tipo.nome}. Campos com * são obrigatórios. Clique em “Por que importa?” para entender cada critério.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="px-5 pt-3 flex flex-wrap gap-1.5 shrink-0 border-b border-slate-100 pb-3">
          {grupos.map((g, i) => (
            <button
              key={g.nome}
              type="button"
              onClick={() => setGrupoAtivo(i)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${i === grupoAtivo ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {i + 1}. {g.nome}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setGrupoAtivo(grupos.length)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${grupoAtivo === grupos.length ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            Status
          </button>
        </nav>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {grupoAtivo < grupos.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {grupo.campos.map((c) => (
                <CampoComAjuda
                  key={c.id}
                  rotulo={`${c.rotulo}${c.obrigatorio ? ' *' : ''}`}
                  porQue={c.porQue}
                  className={c.largo ? 'sm:col-span-2' : ''}
                >
                  <Campo campo={c} valor={form[c.id]} onChange={(v) => setForm((f) => ({ ...f, [c.id]: v }))} />
                </CampoComAjuda>
              ))}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Status de Conferência & Aprovação</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'draft', label: 'Rascunho' },
                  { id: 'pending_review', label: 'Em Conferência' },
                  { id: 'approved', label: 'Aprovado Compras' }
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={st.id === 'approved' && !podeAprovar}
                    title={st.id === 'approved' && !podeAprovar ? 'Somente o perfil Aprovador pode aprovar para compras.' : undefined}
                    onClick={() => setForm({ ...form, status: st.id })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border disabled:opacity-40 disabled:cursor-not-allowed ${form.status === st.id ? 'bg-sky-500 text-white border-sky-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {avaliacao.resultados.length > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Conferência em tempo real: {avaliacao.bloqueios.length} bloqueio(s), {avaliacao.alertas.length} alerta(s), {avaliacao.dicas.length} dica(s). Clique em um item para ver o porquê.
              </span>
              <div className="max-h-56 overflow-y-auto pr-1">
                <PainelAlertas avaliacao={avaliacao} />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            {faltando.length ? `${faltando.length} campo(s) obrigatório(s) faltando` : 'Campos obrigatórios preenchidos'}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Cancelar</button>
            <button type="submit" className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 font-black rounded-xl text-xs shadow-md flex items-center gap-2">
              <Save className="w-4 h-4 stroke-[3]" /> Salvar Especificação
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export { Campo as CampoEntrada };
