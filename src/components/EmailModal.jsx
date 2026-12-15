import React, { useEffect, useState } from 'react';
import { X, Mail, Copy, Check, AlertTriangle, Paperclip, Download } from 'lucide-react';
import { mailtoUrl, montarEml } from '../domain/fluxo/email';

// Mostra o e-mail pronto. "Abrir no Outlook" cria o rascunho; o envio é confirmado no Outlook.
export default function EmailModal({ email, onFechar, onEditarEquipe, titulo = 'E-mail do fluxo de trabalho' }) {
  const [corpo, setCorpo] = useState('');
  const [assunto, setAssunto] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (email) {
      setCorpo(email.corpo);
      setAssunto(email.assunto);
      setCopiado(false);
    }
  }, [email]);

  if (!email) return null;
  const semDestino = email.para.length === 0;
  const anexos = email.anexos || [];

  const baixar = (blob, nome) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const abrirComAnexo = () => {
    const eml = montarEml({ ...email, assunto, corpo }, anexos);
    const nome = `Email_${assunto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 70).replace(/_+$/, '') || 'Compras'}.eml`;
    baixar(new Blob([eml], { type: 'message/rfc822' }), nome);
  };
  const baixarAnexo = (a) => {
    const bin = atob(a.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    baixar(new Blob([bytes], { type: a.tipo || 'application/octet-stream' }), a.nome);
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`Assunto: ${assunto}\n\n${corpo}`);
      setCopiado(true);
    } catch {
      alert('Não foi possível copiar. Selecione o texto e use Ctrl+C.');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><Mail className="w-5 h-5 text-sky-600" /> {titulo}</h2>
            <p className="text-xs text-slate-500">Confira o texto e clique em “Abrir no Outlook”. O envio é confirmado por você no Outlook.</p>
          </div>
          <button onClick={onFechar} className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto text-xs">
          {semDestino && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                Nenhum e-mail cadastrado para esta etapa.{' '}
                {onEditarEquipe && <button onClick={onEditarEquipe} className="font-bold underline">Cadastrar a equipe da obra</button>}
              </div>
            </div>
          )}
          <div><span className="font-bold text-slate-500 w-12 inline-block">Para:</span> {email.para.join('; ') || '—'}</div>
          {email.cc.length > 0 && <div><span className="font-bold text-slate-500 w-12 inline-block">Cc:</span> {email.cc.join('; ')}</div>}
          {anexos.length > 0 && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 space-y-1">
              {anexos.map((a) => (
                <div key={a.nome} className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4" /> <b>Anexo:</b> {a.nome}
                  <button onClick={() => baixarAnexo(a)} className="ml-auto font-bold underline flex items-center gap-1"><Download className="w-3.5 h-3.5" /> baixar só a planilha</button>
                </div>
              ))}
              <p className="text-[11px] text-emerald-800">
                “Abrir no Outlook com anexo” baixa um arquivo <b>.eml</b>: clique nele (barra de downloads do navegador) e o Outlook abre o e-mail pronto, com a planilha anexada.
                Se o seu Outlook abrir sem o anexo, use “Abrir sem anexo” e anexe a planilha pelo link acima.
              </p>
            </div>
          )}
          <input value={assunto} onChange={(e) => setAssunto(e.target.value)} className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-bold text-slate-900" />
          <textarea value={corpo} onChange={(e) => setCorpo(e.target.value)} rows={16} className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-slate-800" />
        </div>
        <div className="p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button onClick={onFechar} className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl">Agora não</button>
          <button onClick={copiar} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5">
            {copiado ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />} {copiado ? 'Copiado' : 'Copiar texto'}
          </button>
          <a
            href={mailtoUrl({ ...email, assunto, corpo })}
            onClick={() => setTimeout(onFechar, 300)}
            className={anexos.length ? 'px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5' : 'px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5'}
          >
            <Mail className="w-4 h-4" /> {anexos.length ? 'Abrir sem anexo' : 'Abrir no Outlook'}
          </a>
          {anexos.length > 0 && (
            <button onClick={abrirComAnexo} className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5">
              <Paperclip className="w-4 h-4" /> Abrir no Outlook com anexo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
