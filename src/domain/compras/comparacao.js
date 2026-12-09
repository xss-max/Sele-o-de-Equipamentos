// CONFERÊNCIA DA PROPOSTA: ofertado × especificado, por tipo de equipamento.
// Qualquer divergência reprova o item; só o aprovador pode aceitar com justificativa.
import { tipoPorId, opcoesDoCampo } from '../tipos/registro';
import { formatarValor } from '../tipos/formatar';
import { avaliar } from '../regras/motor';

// Campos que não entram na comparação (identificação e texto livre)
const FORA = new Set(['tag', 'quantidade', 'application', 'manufacturer', 'model', 'comments']);

// Ofertado pode ser MENOR ou igual (ex.: ruído, perda de carga, consumo)
const MAXIMO = /ruido|noise|perda|kwPorTR|iplv|npshRequerido|potenciaAbsorvida|consumo|potenciaEletrica|vazamento|tempoFechamento|velocidade/i;
// Ofertado pode ser MAIOR ou igual (ex.: vazão, pressão, capacidade, motor, resistência ao fogo)
const MINIMO = /vazao|flowRate|pressao|Pressure|capacidade|motorPower|alturaManometrica|resistencia|classePressao|npshDisponivel|rendimento|torque|alcance|largura|eficiencia|potenciaFimCurva/i;
const TOLERANCIA_IGUAL = 0.05; // ±5% para condições de projeto (temperaturas, rotação etc.)

export function sentidoDoCampo(campo) {
  if (campo.tipo !== 'numero') return 'igual';
  if (MAXIMO.test(campo.id)) return 'maximo';
  if (MINIMO.test(campo.id)) return 'minimo';
  return 'igual';
}

const vazio = (v) => v === undefined || v === null || v === '';

/** Campos que a proposta precisa informar: os técnicos preenchidos na especificação. */
export function camposDaProposta(eq) {
  const tipo = tipoPorId(eq.typeId);
  if (!tipo) return [];
  return tipo.campos.filter((c) => !FORA.has(c.id) && c.tipo !== 'texto' && !vazio(eq[c.id]));
}

export function explicarSentido(campo) {
  const s = sentidoDoCampo(campo);
  if (s === 'minimo') return 'não pode ser menor que o especificado';
  if (s === 'maximo') return 'não pode ser maior que o especificado';
  if (campo.tipo === 'numero') return 'deve ser igual (±5%)';
  if (campo.tipo === 'simnao') return 'se especificado “Sim”, a proposta precisa atender';
  return 'deve ser igual ao especificado';
}

function comparaCampo(campo, esp, ofe) {
  if (vazio(ofe)) return 'Não informado na proposta.';
  if (campo.tipo === 'numero') {
    const e = Number(esp);
    const o = Number(ofe);
    if (isNaN(o)) return 'Valor ofertado inválido.';
    const s = sentidoDoCampo(campo);
    if (s === 'minimo' && o < e) return `Ofertado ${formatarValor(campo, o)} abaixo do especificado.`;
    if (s === 'maximo' && o > e) return `Ofertado ${formatarValor(campo, o)} acima do especificado.`;
    if (s === 'igual' && Math.abs(o - e) > Math.abs(e) * TOLERANCIA_IGUAL + 1e-9) return `Ofertado ${formatarValor(campo, o)} diferente do especificado.`;
    return null;
  }
  if (campo.tipo === 'simnao') {
    if (esp === true && ofe !== true) return 'Especificado “Sim”, proposta não atende.';
    return null;
  }
  if (campo.tipo === 'lista') {
    const norm = (v) => String(opcoesDoCampo(campo).find((x) => x.valor === v || x.rotulo === v)?.valor ?? v);
    return norm(esp) === norm(ofe) ? null : `Ofertado “${formatarValor(campo, ofe)}” diferente do especificado.`;
  }
  return null;
}

/**
 * Compara um item da proposta com o equipamento especificado.
 * @returns {{ linhas: Array<{campo, rotulo, especificado, ofertado, regra, problema}>, divergencias: number,
 *            regras: Array, ok: boolean }}
 */
export function compararItem(eq, ofertado = {}, obra = {}) {
  const campos = camposDaProposta(eq);
  const linhas = campos.map((c) => ({
    campo: c.id,
    rotulo: c.rotulo,
    especificado: formatarValor(c, eq[c.id]),
    ofertado: vazio(ofertado[c.id]) ? '—' : formatarValor(c, ofertado[c.id]),
    regra: explicarSentido(c),
    problema: comparaCampo(c, eq[c.id], ofertado[c.id])
  }));
  // Regras de conferência aplicadas ao equipamento COMO OFERTADO
  const comoOfertado = { ...eq, ...Object.fromEntries(Object.entries(ofertado).filter(([, v]) => !vazio(v))), justificativas: {} };
  const regras = avaliar(comoOfertado, obra).resultados.filter((r) => r.nivel === 'bloqueio');
  const divergencias = linhas.filter((l) => l.problema).length;
  return { linhas, divergencias, regras, ok: divergencias === 0 && regras.length === 0 };
}

/** Valores ofertados = cópia da especificação (para o usuário só corrigir o que difere). */
export function copiarEspecificacao(eq) {
  return Object.fromEntries(camposDaProposta(eq).map((c) => [c.id, eq[c.id]]));
}
