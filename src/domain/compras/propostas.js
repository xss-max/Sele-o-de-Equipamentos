// PROPOSTAS, REVISÕES, DECISÃO POR ITEM E REGISTRO DE COMPRA
import { compararItem } from './comparacao';

const registro = (usuario) => ({ por: usuario.nome, perfil: usuario.perfil, em: new Date().toISOString() });

export const SITUACOES_COMPRA = {
  sem_proposta: { rotulo: 'Sem proposta', classe: 'bg-slate-100 text-slate-700 border-slate-300' },
  em_analise: { rotulo: 'Proposta em análise', classe: 'bg-amber-100 text-amber-800 border-amber-300' },
  reprovada: { rotulo: 'Proposta reprovada', classe: 'bg-rose-100 text-rose-800 border-rose-300' },
  proposta_aprovada: { rotulo: 'Proposta aprovada', classe: 'bg-sky-100 text-sky-800 border-sky-300' },
  comprado: { rotulo: 'Comprado', classe: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
};

export const vigente = (p) => p.status !== 'substituida';

/** Próxima revisão: copia a proposta, aumenta a revisão e limpa as decisões. */
export function novaRevisao(proposta) {
  const n = (Number(String(proposta.revisao || 'R0').replace(/\D/g, '')) || 0) + 1;
  const { id, criadoEm, criadoPor, atualizadoEm, anexo, ...resto } = proposta;
  return {
    ...resto,
    serieId: proposta.serieId || proposta.id,
    revisao: `R${n}`,
    revisaoAnterior: proposta.id,
    data: new Date().toISOString().slice(0, 10),
    status: 'em_analise',
    anexo: null,
    itens: proposta.itens.map(({ decisao, ...i }) => ({ ...i }))
  };
}

export function marcarSubstituida(proposta) {
  return { ...proposta, status: 'substituida' };
}

/** Item aprovado para o equipamento (no máximo um, entre as propostas vigentes). */
export function propostaAprovadaDo(eqId, propostas) {
  for (const p of propostas.filter(vigente)) {
    const item = p.itens.find((i) => i.equipamentoId === eqId && i.decisao?.situacao === 'aprovado');
    if (item) return { proposta: p, item };
  }
  return null;
}

export function situacaoCompra(eq, propostas) {
  if (eq.compra) return 'comprado';
  if (propostaAprovadaDo(eq.id, propostas)) return 'proposta_aprovada';
  const itens = propostas.filter(vigente).flatMap((p) => p.itens.filter((i) => i.equipamentoId === eq.id));
  if (itens.length === 0) return 'sem_proposta';
  if (itens.every((i) => i.decisao?.situacao === 'reprovado')) return 'reprovada';
  return 'em_analise';
}

/**
 * Decide um item da proposta. Aprovar com divergência exige justificativa do aprovador.
 * @returns {{ ok, motivo?, proposta? }}
 */
export function decidirItem(proposta, eq, decisao, usuario, obra, propostas = []) {
  if (usuario.perfil !== 'aprovador') return { ok: false, motivo: 'Somente o Aprovador decide a proposta.' };
  const idx = proposta.itens.findIndex((i) => i.equipamentoId === eq.id);
  if (idx < 0) return { ok: false, motivo: 'Item não está nesta proposta.' };
  if (!vigente(proposta)) return { ok: false, motivo: 'Esta revisão foi substituída. Decida na revisão mais recente.' };
  if (eq.compra) return { ok: false, motivo: 'Item já comprado.' };
  const item = proposta.itens[idx];
  let nova;
  if (decisao.situacao === 'aprovado') {
    const outra = propostaAprovadaDo(eq.id, propostas.filter((p) => p.id !== proposta.id));
    if (outra) return { ok: false, motivo: `Já existe proposta aprovada para ${eq.tag} (${outra.proposta.fornecedor}). Desfaça aquela decisão antes.` };
    const cmp = compararItem(eq, item.ofertado, obra);
    const just = (decisao.justificativa || '').trim();
    if (!cmp.ok && !just) {
      return { ok: false, motivo: `${cmp.divergencias} divergência(s) e ${cmp.regras.length} bloqueio(s) de regra. Para aprovar mesmo assim, escreva a justificativa técnica.` };
    }
    nova = { situacao: 'aprovado', justificativa: just, comDivergencia: !cmp.ok, ...registro(usuario) };
  } else if (decisao.situacao === 'reprovado') {
    nova = { situacao: 'reprovado', justificativa: (decisao.justificativa || '').trim(), ...registro(usuario) };
  } else {
    nova = null; // desfazer
  }
  const itens = proposta.itens.map((i, j) => (j === idx ? { ...i, decisao: nova } : i));
  const decididos = itens.filter((i) => i.decisao).length;
  const status = decididos === 0 ? 'em_analise' : decididos < itens.length ? 'parcial' : itens.some((i) => i.decisao.situacao === 'aprovado') ? 'aprovada' : 'reprovada';
  return { ok: true, proposta: { ...proposta, itens, status } };
}

/** Registro de compra no equipamento (precisa de proposta aprovada). */
export function registrarCompra(eq, dados, propostas, usuario) {
  const ap = propostaAprovadaDo(eq.id, propostas);
  if (!ap) return { ok: false, motivo: 'O item precisa ter uma proposta aprovada.' };
  if (!String(dados.pedido || '').trim()) return { ok: false, motivo: 'Informe o número do pedido.' };
  return {
    ok: true,
    eq: {
      ...eq,
      compra: {
        pedido: String(dados.pedido).trim(),
        data: dados.data || new Date().toISOString().slice(0, 10),
        valor: dados.valor === '' || dados.valor === undefined ? (ap.item.valorUnitario || 0) * (ap.item.quantidade || 1) : Number(dados.valor),
        fornecedor: ap.proposta.fornecedor,
        propostaId: ap.proposta.id,
        propostaNumero: `${ap.proposta.numero || ''} ${ap.proposta.revisao || ''}`.trim(),
        ...registro(usuario)
      }
    }
  };
}

export function valorTotal(proposta) {
  return proposta.itens.reduce((s, i) => s + (Number(i.valorUnitario) || 0) * (Number(i.quantidade) || 1), 0);
}
