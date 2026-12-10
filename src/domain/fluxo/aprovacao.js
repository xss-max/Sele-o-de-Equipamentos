// APROVAÇÃO POR EQUIPAMENTO em duas marcações:
//   1) Conferido  – engenharia revisou o item
//   2) Aprovado   – aprovador libera para compras (outra pessoa, e só depois do Conferido)
// Qualquer mudança de dado técnico derruba as duas marcações.
import { avaliar } from '../regras/motor';

const CAMPOS_CONTROLE = new Set([
  'id', 'obraId', 'status', 'conferido', 'aprovado', 'justificativas', 'lote', 'liberacao', 'historicoLotes', 'compra',
  'criadoEm', 'atualizadoEm', 'atualizadoPor', 'flowRateCfm', 'staticPressurePa', 'motorPowerKw', 'typeName'
]);

const igual = (a, b) => {
  const va = a === '' || a === null || a === undefined ? undefined : a;
  const vb = b === '' || b === null || b === undefined ? undefined : b;
  if (typeof va === 'number' || typeof vb === 'number') return Number(va) === Number(vb);
  if (typeof va === 'object' || typeof vb === 'object') return JSON.stringify(va) === JSON.stringify(vb);
  return va === vb;
};

/** Lista dos campos técnicos alterados entre duas versões do equipamento. */
export function camposAlterados(antes, depois) {
  if (!antes) return [];
  const chaves = new Set([...Object.keys(antes), ...Object.keys(depois)]);
  return [...chaves].filter((k) => !CAMPOS_CONTROLE.has(k) && !igual(antes[k], depois[k]));
}

/** Ao salvar uma edição: se mudou dado técnico, volta para conferência. */
export function aplicarEdicao(antes, depois) {
  if (!antes) return { ...depois, conferido: null, aprovado: null };
  if (camposAlterados(antes, depois).length === 0) return depois;
  return { ...depois, conferido: null, aprovado: null, status: depois.status === 'draft' ? 'draft' : 'pending_review' };
}

const registro = (usuario) => ({ por: usuario.nome, perfil: usuario.perfil, em: new Date().toISOString() });

/** @returns {{ ok: boolean, motivo?: string, eq?: object }} */
export function marcarConferido(eq, usuario) {
  if (eq.status === 'draft') return { ok: false, motivo: 'Item em rascunho. Mude para "Em conferência" antes.' };
  return { ok: true, eq: { ...eq, conferido: registro(usuario) } };
}

const travado = (eq) => !!(eq.lote || eq.compra) && !eq.liberacao;
const MOTIVO_TRAVA = 'Equipamento já enviado para Compras. Peça a liberação do gerente para alterar.';

export function desmarcarConferido(eq) {
  if (travado(eq)) return { ok: false, motivo: MOTIVO_TRAVA };
  return { ok: true, eq: { ...eq, conferido: null, aprovado: null, status: eq.status === 'approved' ? 'pending_review' : eq.status } };
}

export function marcarAprovado(eq, usuario, obra) {
  if (!eq.conferido) return { ok: false, motivo: 'Marque o item como Conferido antes de aprovar.' };
  if (eq.conferido.por === usuario.nome) return { ok: false, motivo: 'Quem conferiu não pode aprovar o mesmo item. A aprovação precisa ser de outra pessoa.' };
  const av = avaliar(eq, obra);
  if (!av.podeAprovar) {
    return { ok: false, motivo: `${av.pendentes.length} pendência(s) da conferência automática sem justificativa:\n` + av.pendentes.map((p) => `• ${p.titulo}`).join('\n') };
  }
  return { ok: true, eq: { ...eq, status: 'approved', aprovado: registro(usuario) } };
}

export function desmarcarAprovado(eq) {
  if (travado(eq)) return { ok: false, motivo: MOTIVO_TRAVA };
  return { ok: true, eq: { ...eq, status: 'pending_review', aprovado: null } };
}

/** Situação para exibir: aprovado > conferido > em conferência > rascunho */
export function situacaoItem(eq) {
  if (eq.status === 'approved') return 'aprovado';
  if (eq.conferido) return 'conferido';
  if (eq.status === 'draft') return 'rascunho';
  return 'em_conferencia';
}
