// ENVIO PARA COMPRAS EM LOTES, conforme o cronograma da obra.
//   - Quem envia: Engenharia (e Aprovador/Admin).
//   - Só vão equipamentos APROVADOS que ainda não foram enviados.
//   - Cada lote tem uma "data necessária na obra" (cronograma).
//   - Depois de enviado, o equipamento fica TRAVADO. Para alterar, o GERENTE libera
//     (com motivo). Se a alteração mexer em dado técnico, o item sai do lote,
//     volta para conferência e Compras deve ser avisado.

const DIA = 24 * 60 * 60 * 1000;
export const DIAS_ALERTA_LOTE = 7; // lote com data necessária nos próximos N dias = "próximo"

const registro = (usuario, agora = new Date()) => ({ por: usuario?.nome || '-', perfil: usuario?.perfil || null, em: agora.toISOString() });

/** Situação completa do equipamento, do levantamento até a compra. */
export const SITUACOES = {
  rascunho: { rotulo: 'Rascunho', ordem: 0, cor: 'bg-slate-100 text-slate-600 border-slate-200' },
  em_conferencia: { rotulo: 'Pendente', ordem: 1, cor: 'bg-amber-50 text-amber-800 border-amber-200' },
  conferido: { rotulo: 'Conferido', ordem: 2, cor: 'bg-sky-50 text-sky-800 border-sky-200' },
  aprovado: { rotulo: 'Aprovado', ordem: 3, cor: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  enviado: { rotulo: 'Enviado p/ Compras', ordem: 4, cor: 'bg-violet-50 text-violet-800 border-violet-200' },
  comprado: { rotulo: 'Comprado', ordem: 5, cor: 'bg-slate-800 text-white border-slate-800' }
};

export function situacaoGeral(eq) {
  if (eq.compra) return 'comprado';
  if (eq.lote) return 'enviado';
  if (eq.status === 'approved') return 'aprovado';
  if (eq.conferido) return 'conferido';
  if (eq.status === 'draft') return 'rascunho';
  return 'em_conferencia';
}

/** Enviado para Compras e sem liberação do gerente = não pode ser alterado. */
export const estaTravado = (eq) => !!(eq?.lote || eq?.compra) && !eq?.liberacao;

/** Pode entrar num novo lote? */
export function elegivelParaEnvio(eq) {
  if (eq.compra) return { ok: false, motivo: 'Já comprado.' };
  if (eq.lote) return { ok: false, motivo: `Já enviado no Lote ${eq.lote.numero}.` };
  if (eq.status !== 'approved') return { ok: false, motivo: 'Ainda não aprovado (precisa de Conferido + Aprovado).' };
  return { ok: true };
}

export function proximoNumeroLote(obra) {
  return (obra?.lotes || []).reduce((m, l) => Math.max(m, Number(l.numero) || 0), 0) + 1;
}

/**
 * Cria um lote com os equipamentos escolhidos.
 * @returns {{ ok, motivo?, obra?, equipamentos?, lote? }} equipamentos = só os alterados
 */
export function criarLote(obra, equipamentos, dados, usuario, agora = new Date()) {
  const nome = String(dados?.nome || '').trim();
  const dataNecessaria = dados?.dataNecessaria || '';
  if (!dataNecessaria) return { ok: false, motivo: 'Informe a data necessária na obra (cronograma).' };
  if (!equipamentos.length) return { ok: false, motivo: 'Escolha pelo menos um equipamento.' };
  const recusados = equipamentos.map((e) => ({ e, r: elegivelParaEnvio(e) })).filter((x) => !x.r.ok);
  if (recusados.length) {
    return { ok: false, motivo: recusados.map((x) => `• ${x.e.tag}: ${x.r.motivo}`).join('\n') };
  }
  const numero = proximoNumeroLote(obra);
  const reg = registro(usuario, agora);
  const lote = {
    id: `lote-${numero}-${agora.getTime().toString(36)}`,
    numero,
    nome: nome || `Lote ${numero}`,
    dataNecessaria,
    observacao: String(dados?.observacao || '').trim(),
    equipamentoIds: equipamentos.map((e) => e.id),
    enviadoPor: reg.por,
    enviadoEm: reg.em
  };
  const marca = { id: lote.id, numero, nome: lote.nome, dataNecessaria, por: reg.por, em: reg.em };
  return {
    ok: true,
    lote,
    obra: { ...obra, lotes: [...(obra.lotes || []), lote] },
    equipamentos: equipamentos.map((e) => ({ ...e, lote: marca, liberacao: null }))
  };
}

/** Gerente libera a edição de um item travado (precisa de motivo). */
export function liberarEdicao(eq, usuario, motivo, agora = new Date()) {
  if (!eq.lote && !eq.compra) return { ok: false, motivo: 'Este equipamento não está travado.' };
  if (usuario?.perfil !== 'gerente' && usuario?.perfil !== 'admin') return { ok: false, motivo: 'Somente o gerente pode liberar um equipamento já enviado para Compras.' };
  const texto = String(motivo || '').trim();
  if (texto.length < 5) return { ok: false, motivo: 'Escreva o motivo da liberação.' };
  return { ok: true, eq: { ...eq, liberacao: { ...registro(usuario, agora), motivo: texto } } };
}

export function cancelarLiberacao(eq) {
  return { ok: true, eq: { ...eq, liberacao: null } };
}

/**
 * Depois de a função aplicarEdicao derrubar (ou não) as marcações: se o item estava
 * enviado e houve alteração técnica, ele sai do lote e volta para conferência.
 * @param {boolean} mudouTecnico resultado de camposAlterados(...).length > 0
 * @returns {{ eq, saiuDoLote: boolean }}
 */
export function aplicarEdicaoEnviado(antes, depois, mudouTecnico, agora = new Date()) {
  if (!antes?.lote) return { eq: depois, saiuDoLote: false };
  if (!mudouTecnico) return { eq: { ...depois, lote: antes.lote, liberacao: null }, saiuDoLote: false };
  const saida = { ...antes.lote, saiuEm: agora.toISOString(), liberadoPor: antes.liberacao?.por || null, motivo: antes.liberacao?.motivo || '' };
  return {
    eq: {
      ...depois,
      lote: null,
      liberacao: null,
      conferido: null,
      aprovado: null,
      status: 'pending_review',
      historicoLotes: [...(antes.historicoLotes || []), saida]
    },
    saiuDoLote: true
  };
}

/** Acompanhamento dos lotes pelo cronograma. */
export function situacaoLotes(obra, equipamentos, agora = Date.now()) {
  const porId = new Map(equipamentos.map((e) => [e.id, e]));
  return (obra?.lotes || [])
    .map((lote) => {
      const itens = equipamentos.filter((e) => e.lote?.id === lote.id);
      const retirados = lote.equipamentoIds.filter((id) => porId.has(id) && !itens.some((e) => e.id === id)).length;
      const comprados = itens.filter((e) => e.compra).length;
      const concluido = itens.length > 0 && comprados === itens.length;
      const data = new Date(`${lote.dataNecessaria}T00:00:00`).getTime();
      const diasParaData = Math.ceil((data - agora) / DIA);
      return {
        lote,
        itens,
        comprados,
        retirados,
        concluido,
        diasParaData,
        atrasado: !concluido && diasParaData < 0,
        proximo: !concluido && diasParaData >= 0 && diasParaData <= DIAS_ALERTA_LOTE
      };
    })
    .sort((a, b) => a.lote.dataNecessaria.localeCompare(b.lote.dataNecessaria));
}

/** Contagem por situação, para a faixa do cabeçalho. */
export function contagemSituacoes(equipamentos) {
  const c = Object.fromEntries(Object.keys(SITUACOES).map((k) => [k, 0]));
  equipamentos.forEach((e) => c[situacaoGeral(e)]++);
  return c;
}
