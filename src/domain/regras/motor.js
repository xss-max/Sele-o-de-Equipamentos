import { REGRAS } from './catalogo';

export const NIVEIS = {
  bloqueio: { rotulo: 'Bloqueio', ordem: 0 },
  alerta: { rotulo: 'Alerta', ordem: 1 },
  dica: { rotulo: 'Dica', ordem: 2 }
};

export const FONTES = {
  norma: 'Norma',
  bp: 'Boa prática'
};

export const STATUS_REGRA = {
  a_validar: 'a validar',
  validada: 'validada'
};

// Uma pendência está resolvida quando há justificativa válida:
// - bloqueio: só vale justificativa de quem tem perfil Aprovador
// - alerta: qualquer justificativa escrita
export function justificativaValida(resultado, justificativa) {
  if (!justificativa || !String(justificativa.texto || '').trim()) return false;
  if (resultado.nivel === 'bloqueio') return justificativa.perfil === 'aprovador';
  return true;
}

export function avaliar(equipamento, obra = {}, regras = REGRAS) {
  const ctx = { obra: obra || {} };
  const justificativas = equipamento.justificativas || {};
  const resultados = [];
  const atendidas = [];

  for (const regra of regras) {
    let aplica = false;
    try {
      aplica = regra.aplica(equipamento, ctx);
    } catch {
      aplica = false;
    }
    if (!aplica) continue;

    let mensagem = null;
    try {
      mensagem = regra.verifica(equipamento, ctx);
    } catch (err) {
      mensagem = `Erro ao verificar: ${err.message}`;
    }

    const base = {
      regraId: regra.id,
      grupo: regra.grupo,
      titulo: regra.titulo,
      nivel: regra.nivel,
      fonte: regra.fonte,
      status: regra.status,
      referencia: regra.referencia,
      porQue: regra.porQue
    };

    if (mensagem) {
      const justificativa = justificativas[regra.id] || null;
      resultados.push({ ...base, mensagem, justificativa, resolvida: justificativaValida(base, justificativa) });
    } else {
      atendidas.push(base);
    }
  }

  resultados.sort((a, b) => NIVEIS[a.nivel].ordem - NIVEIS[b.nivel].ordem);

  const bloqueios = resultados.filter((r) => r.nivel === 'bloqueio');
  const alertas = resultados.filter((r) => r.nivel === 'alerta');
  const dicas = resultados.filter((r) => r.nivel === 'dica');
  const pendentes = resultados.filter((r) => r.nivel !== 'dica' && !r.resolvida);

  return {
    resultados,
    atendidas,
    bloqueios,
    alertas,
    dicas,
    pendentes,
    podeAprovar: pendentes.length === 0
  };
}
