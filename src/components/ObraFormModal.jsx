import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { PAPEIS } from '../domain/fluxo/email';
import { ETAPAS } from '../domain/fluxo/etapas';

const VAZIA = {
  codigo: '',
  projectName: '',
  clientName: '',
  location: '',
  uf: '',
  altitudeM: '',
  possuiChuveiros: '',
  engineerName: '',
  revision: 'R00',
  date: new Date().toISOString().split('T')[0],
  notes: ''
};

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

function Campo({ rotulo, ajuda, children }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">{rotulo}</label>
      {children}
      {ajuda && <p className="text-[11px] text-slate-500 mt-1">{ajuda}</p>}
    </div>
  );
}

const estiloInput = 'w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500';

export default function ObraFormModal({ aberto, onFechar, onSalvar, obraInicial }) {
  const [dados, setDados] = useState({ ...VAZIA, ...(obraInicial || {}) });
  const [erro, setErro] = useState('');

  if (!aberto) return null;

  const set = (campo) => (e) => setDados({ ...dados, [campo]: e.target.value });

  const enviar = (e) => {
    e.preventDefault();
    if (!dados.projectName.trim()) {
      setErro('Informe o nome da obra.');
      return;
    }
    onSalvar({ ...dados, altitudeM: dados.altitudeM === '' ? '' : Number(dados.altitudeM) });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <form onSubmit={enviar} className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-black">{obraInicial?.id ? 'Editar obra' : 'Nova obra'}</h2>
          <button type="button" onClick={onFechar} className="p-1.5 text-slate-400 hover:text-white rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
          <Campo rotulo="Código da obra" ajuda="Código interno Climapress (ex.: PI ou centro de custo).">
            <input className={estiloInput} value={dados.codigo} onChange={set('codigo')} placeholder="Ex.: 2026-014" />
          </Campo>
          <Campo rotulo="Nome da obra *">
            <input className={estiloInput} value={dados.projectName} onChange={set('projectName')} placeholder="Ex.: Edifício Reserva" autoFocus />
          </Campo>
          <Campo rotulo="Cliente">
            <input className={estiloInput} value={dados.clientName} onChange={set('clientName')} />
          </Campo>
          <Campo rotulo="Responsável técnico">
            <input className={estiloInput} value={dados.engineerName} onChange={set('engineerName')} />
          </Campo>
          <Campo rotulo="Cidade">
            <input className={estiloInput} value={dados.location} onChange={set('location')} placeholder="Ex.: São Paulo" />
          </Campo>
          <Campo rotulo="UF" ajuda="Define qual instrução técnica do Corpo de Bombeiros será usada nas regras de incêndio.">
            <select className={estiloInput} value={dados.uf} onChange={set('uf')}>
              <option value="">Selecione</option>
              {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Altitude (m)" ajuda="Acima de cerca de 500 m o ar é menos denso: ventiladores entregam menos pressão e o motor absorve menos potência. A seleção deve ser corrigida.">
            <input type="number" min="0" className={estiloInput} value={dados.altitudeM} onChange={set('altitudeM')} placeholder="Ex.: 750" />
          </Campo>
          <Campo rotulo="Chuveiros automáticos (sprinklers)?" ajuda="Muda a exigência dos ventiladores de extração de fumaça: 70 °C com chuveiros, 300 °C sem (base IT 15).">
            <select className={estiloInput} value={dados.possuiChuveiros} onChange={set('possuiChuveiros')}>
              <option value="">Não informado</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </select>
          </Campo>
          <Campo rotulo="Revisão">
            <input className={estiloInput} value={dados.revision} onChange={set('revision')} />
          </Campo>
          <div className="sm:col-span-2">
            <Campo rotulo="Observações gerais">
              <textarea rows={3} className={estiloInput} value={dados.notes} onChange={set('notes')} />
            </Campo>
          </div>
          <div className="sm:col-span-2 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Equipe da obra (e-mails do fluxo)</h3>
            <p className="text-[11px] text-slate-500">Separe vários e-mails com ponto e vírgula. A cada mudança de etapa o app prepara um e-mail para quem é responsável.</p>
          </div>
          {PAPEIS.map((p) => (
            <Campo key={p.id} rotulo={p.rotulo}>
              <input className={estiloInput} value={dados[p.id] || ''} onChange={set(p.id)} placeholder="nome@climapress.com.br" />
            </Campo>
          ))}
          <div className="sm:col-span-2 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Prazos por etapa (dias)</h3>
            <p className="text-[11px] text-slate-500">Em branco = prazo padrão. Passou do prazo, a obra aparece como atrasada.</p>
          </div>
          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ETAPAS.filter((e) => e.prazoPadrao).map((e) => (
              <Campo key={e.id} rotulo={e.nome}>
                <input
                  type="number"
                  min="1"
                  className={estiloInput}
                  value={dados.prazos?.[e.id] ?? ''}
                  placeholder={String(e.prazoPadrao)}
                  onChange={(ev) => setDados({ ...dados, prazos: { ...(dados.prazos || {}), [e.id]: ev.target.value === '' ? '' : Number(ev.target.value) } })}
                />
              </Campo>
            ))}
          </div>
          {erro && <p className="sm:col-span-2 text-sm font-bold text-rose-600">{erro}</p>}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onFechar} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200">Cancelar</button>
          <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1.5">
            <Save className="w-4 h-4" /> Salvar obra
          </button>
        </div>
      </form>
    </div>
  );
}
