// ETAPAS DA OBRA, prazos e sinais de atraso / processo parado.
// Tudo é calculado a partir da obra e dos equipamentos (sem servidor).

export const DIAS_PARADA = 5; // sem nenhuma movimentação há N dias = "parada"

export const ETAPAS = [
  {
    id: 'levantamento', nome: 'Levantamento', prazoPadrao: 10, responsavel: 'Engenharia', permissao: 'avancarEtapaEngenharia',
    descricao: 'A engenharia preenche a planilha padrão (ou o app) com os equipamentos do projeto.',
    paraAvancar: 'Ter pelo menos um equipamento cadastrado.'
  },
  {
    id: 'conferencia', nome: 'Conferência', prazoPadrao: 10, responsavel: 'Engenharia / Aprovador', permissao: 'avancarEtapaAprovador',
    descricao: 'Cada equipamento é marcado como Conferido pela engenharia e depois Aprovado pelo aprovador.',
    paraAvancar: 'Todos os equipamentos aprovados.'
  },
  {
    id: 'aprovada', nome: 'Aprovada p/ compras', prazoPadrao: 5, responsavel: 'Compras', permissao: 'avancarEtapaCompras',
    descricao: 'Compras recebe o pacote aprovado e envia para cotação com os fornecedores.',
    paraAvancar: 'Compras confirma o envio para cotação.'
  },
  {
    id: 'cotacao', nome: 'Em cotação', prazoPadrao: 15, responsavel: 'Compras / Engenharia', permissao: 'avancarEtapaCompras',
    descricao: 'Fornecedores enviam propostas; a engenharia confere as propostas e o comprador negocia.',
    paraAvancar: 'Compra registrada (pedido) em todos os equipamentos.'
  },
  {
    id: 'comprada', nome: 'Comprada', prazoPadrao: null, responsavel: '-', permissao: null,
    descricao: 'Compra concluída. Fim do fluxo.',
    paraAvancar: ''
  }
];

const DIA = 24 * 60 * 60 * 1000;

export function etapaPorId(id) {
  return ETAPAS.find((e) => e.id === id) || ETAPAS[0];
}

export function etapaAtual(obra) {
  return etapaPorId(obra?.etapa);
}

export function proximaEtapa(obra) {
  const i = ETAPAS.findIndex((e) => e.id === etapaAtual(obra).id);
  return ETAPAS[i + 1] || null;
}

export function prazoDaEtapa(obra, etapaId) {
  const p = obra?.prazos?.[etapaId];
  return p !== undefined && p !== '' && p !== null ? Number(p) : etapaPorId(etapaId).prazoPadrao;
}

const dias = (deIso, agora) => (deIso ? Math.floor((agora - new Date(deIso).getTime()) / DIA) : 0);

/**
 * Situação de prazo da obra.
 * @returns {{ etapa, diasNaEtapa, prazo, restante, atrasada, diasSemMovimento, parada, final }}
 */
export function situacaoPrazo(obra, agora = Date.now()) {
  const etapa = etapaAtual(obra);
  const desde = obra?.etapaDesde || obra?.criadoEm;
  const diasNaEtapa = dias(desde, agora);
  const prazo = prazoDaEtapa(obra, etapa.id);
  const final = etapa.id === 'comprada';
  const diasSemMovimento = dias(obra?.atualizadoEm || desde, agora);
  return {
    etapa,
    diasNaEtapa,
    prazo,
    restante: prazo ? prazo - diasNaEtapa : null,
    atrasada: !final && !!prazo && diasNaEtapa > prazo,
    diasSemMovimento,
    parada: !final && diasSemMovimento >= DIAS_PARADA
  };
}

/** Pode passar para a próxima etapa? */
export function verificarAvanco(obra, equipamentos) {
  const atual = etapaAtual(obra);
  const prox = proximaEtapa(obra);
  if (!prox) return { ok: false, motivo: 'A obra já está na última etapa.' };
  if (atual.id === 'levantamento' && equipamentos.length === 0) {
    return { ok: false, motivo: 'Cadastre ou importe pelo menos um equipamento.' };
  }
  if (atual.id === 'conferencia') {
    const faltam = equipamentos.filter((e) => e.status !== 'approved');
    if (faltam.length) return { ok: false, motivo: `${faltam.length} equipamento(s) ainda sem aprovação.`, faltam };
  }
  if (atual.id === 'cotacao') {
    const faltam = equipamentos.filter((e) => !e.compra);
    if (faltam.length) return { ok: false, motivo: `${faltam.length} equipamento(s) ainda sem compra registrada.`, faltam };
  }
  return { ok: true, proxima: prox };
}

/** Obra na etapa seguinte, com histórico. */
export function avancarEtapa(obra, usuario, agora = new Date()) {
  const prox = proximaEtapa(obra);
  if (!prox) return obra;
  return moverPara(obra, prox.id, usuario, agora);
}

export function moverPara(obra, etapaId, usuario, agora = new Date(), motivo = '') {
  const em = agora.toISOString();
  return {
    ...obra,
    etapa: etapaId,
    etapaDesde: em,
    historicoEtapas: [
      ...(obra.historicoEtapas || []),
      { de: etapaAtual(obra).id, para: etapaId, por: usuario?.nome || null, perfil: usuario?.perfil || null, em, motivo }
    ]
  };
}
