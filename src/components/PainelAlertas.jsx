import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Lightbulb, CheckCircle2, ChevronDown, ChevronRight, MessageSquareText } from 'lucide-react';
import { NIVEIS, FONTES, STATUS_REGRA } from '../domain/regras/motor';

const ESTILO = {
  bloqueio: { caixa: 'bg-rose-50 border-rose-200', texto: 'text-rose-800', icone: AlertCircle, cor: 'text-rose-600', badge: 'bg-rose-600 text-white' },
  alerta: { caixa: 'bg-amber-50 border-amber-200', texto: 'text-amber-900', icone: AlertTriangle, cor: 'text-amber-600', badge: 'bg-amber-500 text-white' },
  dica: { caixa: 'bg-sky-50 border-sky-200', texto: 'text-sky-900', icone: Lightbulb, cor: 'text-sky-600', badge: 'bg-sky-600 text-white' }
};

function ItemResultado({ r, onJustificar, usuario }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState(r.justificativa?.texto || '');
  const e = ESTILO[r.nivel];
  const Icone = r.resolvida ? CheckCircle2 : e.icone;
  const exigeAprovador = r.nivel === 'bloqueio';
  const podeJustificar = onJustificar && r.nivel !== 'dica' && (!exigeAprovador || usuario?.perfil === 'aprovador');

  return (
    <div className={`border rounded-xl ${r.resolvida ? 'bg-emerald-50/60 border-emerald-200' : e.caixa}`}>
      <button type="button" onClick={() => setAberto(!aberto)} className="w-full text-left p-2.5 flex items-start gap-2">
        <Icone className={`w-4 h-4 shrink-0 mt-0.5 ${r.resolvida ? 'text-emerald-600' : e.cor}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${e.badge}`}>{NIVEIS[r.nivel].rotulo}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
              {FONTES[r.fonte]}{r.status === 'a_validar' ? ` · ${STATUS_REGRA.a_validar}` : ''}
            </span>
            <span className={`text-xs font-bold ${e.texto}`}>{r.titulo}</span>
          </div>
          <p className={`text-xs mt-1 ${e.texto}`}>{r.mensagem}</p>
          {r.justificativa?.texto && (
            <p className="text-[11px] mt-1 text-emerald-800">
              Justificado por {r.justificativa.por} ({r.justificativa.perfil === 'aprovador' ? 'Aprovador' : 'Engenharia'}) em {new Date(r.justificativa.em).toLocaleString('pt-BR')}: “{r.justificativa.texto}”
              {exigeAprovador && !r.resolvida && ' — bloqueio exige justificativa do Aprovador.'}
            </p>
          )}
        </div>
        {aberto ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>
      {aberto && (
        <div className="px-3 pb-3 pl-8 space-y-2 text-[11px]">
          <p className="text-slate-700"><span className="font-bold">Por que importa: </span>{r.porQue}</p>
          <p className="text-slate-500"><span className="font-bold">Referência: </span>{r.referencia}</p>
          {podeJustificar && (
            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={texto}
                onChange={(ev) => setTexto(ev.target.value)}
                placeholder={exigeAprovador ? 'Justificativa técnica do Aprovador para liberar este bloqueio' : 'Explique por que este alerta pode ser aceito'}
                className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                disabled={!texto.trim()}
                onClick={() => onJustificar(r.regraId, texto.trim())}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 disabled:opacity-40"
              >
                <MessageSquareText className="w-3.5 h-3.5" /> Registrar justificativa
              </button>
            </div>
          )}
          {onJustificar && exigeAprovador && usuario?.perfil !== 'aprovador' && (
            <p className="text-rose-700 font-semibold">Corrija o dado ou peça ao Aprovador para justificar.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function PainelAlertas({ avaliacao, onJustificar, usuario, mostrarDicas = true, vazio = 'Nenhum ponto de atenção encontrado.' }) {
  const lista = mostrarDicas ? avaliacao.resultados : avaliacao.resultados.filter((r) => r.nivel !== 'dica');
  if (lista.length === 0) {
    return (
      <div className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium">
        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {vazio}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {lista.map((r) => (
        <ItemResultado key={r.regraId} r={r} onJustificar={onJustificar} usuario={usuario} />
      ))}
    </div>
  );
}
