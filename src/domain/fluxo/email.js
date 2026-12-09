// E-MAILS DO FLUXO: texto pronto explicando o que aconteceu, o fluxo e o próximo passo.
// Por enquanto abre como rascunho no Outlook (mailto). Envio automático virá com o servidor.
import { ETAPAS, etapaPorId, prazoDaEtapa, situacaoPrazo } from './etapas';

export const PAPEIS = [
  { id: 'emailsEngenharia', rotulo: 'Engenharia' },
  { id: 'emailsAprovador', rotulo: 'Aprovador' },
  { id: 'emailsCompras', rotulo: 'Compras' }
];

// Quem recebe em cada etapa (principal) e em cópia
const DESTINO = {
  levantamento: { para: ['emailsEngenharia'], cc: ['emailsAprovador'] },
  conferencia: { para: ['emailsEngenharia', 'emailsAprovador'], cc: [] },
  aprovada: { para: ['emailsCompras'], cc: ['emailsEngenharia', 'emailsAprovador'] },
  cotacao: { para: ['emailsCompras', 'emailsEngenharia'], cc: ['emailsAprovador'] },
  comprada: { para: ['emailsEngenharia', 'emailsAprovador', 'emailsCompras'], cc: [] }
};

export function listaEmails(obra, papeis) {
  const todos = papeis.flatMap((p) => String(obra?.[p] || '').split(/[;,\s]+/)).map((s) => s.trim()).filter((s) => /@/.test(s));
  return [...new Set(todos)];
}

function nomeObra(obra) {
  return [obra.codigo, obra.projectName].filter(Boolean).join(' - ') || 'Obra';
}

function blocoFluxo(obra, etapaId) {
  const i = ETAPAS.findIndex((e) => e.id === etapaId);
  return ETAPAS.map((e, j) => {
    const marca = j < i ? '[x]' : j === i ? '[>]' : '[ ]';
    const prazo = prazoDaEtapa(obra, e.id);
    return `${marca} ${j + 1}. ${e.nome}${prazo ? ` (prazo ${prazo} dias)` : ''} - responsável: ${e.responsavel}`;
  }).join('\n');
}

function resumoItens(equipamentos) {
  const ap = equipamentos.filter((e) => e.status === 'approved').length;
  const conf = equipamentos.filter((e) => e.status !== 'approved' && e.conferido).length;
  return `Equipamentos: ${equipamentos.length} no total | ${ap} aprovado(s) | ${conf} conferido(s) aguardando aprovação | ${equipamentos.length - ap - conf} em conferência`;
}

function destinatarios(obra, etapaId) {
  const d = DESTINO[etapaId] || DESTINO.levantamento;
  const para = listaEmails(obra, d.para);
  const cc = listaEmails(obra, d.cc).filter((e) => !para.includes(e));
  return { para, cc };
}

/** E-mail enviado ao mudar de etapa */
export function emailMudancaEtapa({ obra, equipamentos = [], usuario, link = '' }) {
  const etapa = etapaPorId(obra.etapa);
  const prazo = prazoDaEtapa(obra, etapa.id);
  const assunto = `[${nomeObra(obra)}] Etapa: ${etapa.nome}`;
  const corpo = [
    'Prezados,',
    '',
    `A obra ${nomeObra(obra)}${obra.clientName ? ` (${obra.clientName})` : ''} passou para a etapa "${etapa.nome}".`,
    `Registrado por ${usuario?.nome || '-'} em ${new Date().toLocaleString('pt-BR')}.`,
    '',
    'O QUE FAZER AGORA',
    `${etapa.descricao}`,
    `Responsável: ${etapa.responsavel}.${prazo ? ` Prazo: ${prazo} dias (até ${new Date(Date.now() + prazo * 864e5).toLocaleDateString('pt-BR')}).` : ''}`,
    etapa.paraAvancar ? `Para seguir para a próxima etapa: ${etapa.paraAvancar}` : '',
    '',
    'SITUAÇÃO',
    resumoItens(equipamentos),
    `Revisão atual do levantamento: ${obra.revision || 'R00'}`,
    '',
    'FLUXO DE TRABALHO',
    blocoFluxo(obra, etapa.id),
    '',
    link ? `Acesse a obra no app: ${link}` : '',
    '',
    'Mensagem gerada pelo app de Seleção de Equipamentos - Climapress.'
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
  return { ...destinatarios(obra, etapa.id), assunto, corpo };
}

/** E-mail de cobrança (atraso ou processo parado) */
export function emailCobranca({ obra, equipamentos = [], link = '' }) {
  const s = situacaoPrazo(obra);
  const etapa = s.etapa;
  const motivo = s.atrasada
    ? `está ${s.diasNaEtapa - s.prazo} dia(s) além do prazo de ${s.prazo} dias`
    : s.parada
      ? `está sem nenhuma movimentação há ${s.diasSemMovimento} dia(s)`
      : `está há ${s.diasNaEtapa} dia(s) nesta etapa`;
  const pendentes = etapa.id === 'conferencia'
    ? equipamentos.filter((e) => e.status !== 'approved').map((e) => `- ${e.tag} (${e.conferido ? 'conferido, falta aprovar' : 'falta conferir'})`)
    : [];
  const assunto = `[${nomeObra(obra)}] Pendência na etapa ${etapa.nome}`;
  const corpo = [
    'Prezados,',
    '',
    `A obra ${nomeObra(obra)} ${motivo} na etapa "${etapa.nome}".`,
    `Responsável pela etapa: ${etapa.responsavel}.`,
    `O que falta: ${etapa.paraAvancar || etapa.descricao}`,
    ...(pendentes.length ? ['', 'Itens pendentes:', ...pendentes.slice(0, 30), pendentes.length > 30 ? `... e mais ${pendentes.length - 30}` : ''] : []),
    '',
    'FLUXO DE TRABALHO',
    blocoFluxo(obra, etapa.id),
    '',
    link ? `Acesse a obra no app: ${link}` : '',
    '',
    'Mensagem gerada pelo app de Seleção de Equipamentos - Climapress.'
  ].join('\n');
  return { ...destinatarios(obra, etapa.id), assunto, corpo };
}

/** E-mail de nova revisão importada */
export function emailRevisao({ obra, revisao, link = '' }) {
  const assunto = `[${nomeObra(obra)}] Nova revisão do levantamento: ${revisao.rev}`;
  const linhas = [
    'Prezados,',
    '',
    `Foi importada a revisão ${revisao.rev} do levantamento da obra ${nomeObra(obra)} por ${revisao.por || '-'} em ${new Date(revisao.em).toLocaleString('pt-BR')}.`,
    `Novos: ${revisao.novos.length} | Alterados: ${revisao.alterados.length} | Não constam na planilha: ${revisao.ausentes.length}`,
    ''
  ];
  if (revisao.alterados.length) {
    linhas.push('ALTERAÇÕES (os itens alterados voltaram para conferência):');
    revisao.alterados.slice(0, 25).forEach((a) => linhas.push(`- ${a.tag}: ${a.mudancas.map((m) => `${m.rotulo} ${m.antes} -> ${m.depois}`).join('; ')}`));
    linhas.push('');
  }
  if (revisao.novos.length) linhas.push(`Novos: ${revisao.novos.join(', ')}`, '');
  if (revisao.ausentes.length) linhas.push(`Não constam na nova planilha (verificar se foram excluídos do projeto): ${revisao.ausentes.join(', ')}`, '');
  linhas.push('FLUXO DE TRABALHO', blocoFluxo(obra, etapaPorId(obra.etapa).id), '', link ? `Acesse a obra no app: ${link}` : '', '', 'Mensagem gerada pelo app de Seleção de Equipamentos - Climapress.');
  return { ...destinatarios(obra, 'conferencia'), assunto, corpo: linhas.join('\n') };
}

export function mailtoUrl({ para = [], cc = [], assunto, corpo }) {
  const p = new URLSearchParams();
  if (cc.length) p.set('cc', cc.join(';'));
  p.set('subject', assunto);
  // URLSearchParams usa "+" para espaço; o Outlook espera %20
  let q = p.toString().replace(/\+/g, '%20');
  let body = encodeURIComponent(corpo.replace(/\n/g, '\r\n'));
  // limite prático de tamanho do mailto
  if (body.length > 1800) body = encodeURIComponent(corpo.slice(0, 1200).replace(/\n/g, '\r\n') + '\r\n\r\n(texto completo: use "Copiar texto" no app)');
  return `mailto:${para.join(';')}?${q}&body=${body}`;
}

/** E-mail de proposta lançada (para análise) ou decidida (para compras) */
export function emailProposta({ obra, proposta, equipamentos = [], evento, link = '' }) {
  const porId = new Map(equipamentos.map((e) => [e.id, e]));
  const nome = `${proposta.fornecedor} ${proposta.numero || ''} ${proposta.revisao || ''}`.replace(/\s+/g, ' ').trim();
  const itens = proposta.itens.map((i) => {
    const tag = porId.get(i.equipamentoId)?.tag || i.tag;
    const d = i.decisao;
    return `- ${tag}${d ? `: ${d.situacao === 'aprovado' ? 'APROVADO' : 'REPROVADO'}${d.comDivergencia ? ' (com divergência justificada)' : ''}${d.justificativa ? ` - ${d.justificativa}` : ''}` : ''}`;
  });
  const lancada = evento === 'lancada';
  const assunto = `[${nomeObra(obra)}] ${lancada ? 'Proposta para análise' : 'Proposta analisada'}: ${nome}`;
  const corpo = [
    'Prezados,',
    '',
    lancada
      ? `Foi lançada no app a proposta ${nome} para a obra ${nomeObra(obra)}. A engenharia deve conferir cada item (o app já compara o ofertado com o especificado) e o Aprovador decide.`
      : `A proposta ${nome} da obra ${nomeObra(obra)} foi analisada pela engenharia. Itens aprovados podem seguir para compra; registre o número do pedido no app.`,
    '',
    'ITENS',
    ...itens,
    '',
    'FLUXO DE TRABALHO',
    blocoFluxo(obra, etapaPorId(obra.etapa).id),
    '',
    link ? `Acesse no app: ${link}` : '',
    '',
    'Mensagem gerada pelo app de Seleção de Equipamentos - Climapress.'
  ].join('\n');
  const papeis = lancada ? { para: ['emailsEngenharia', 'emailsAprovador'], cc: ['emailsCompras'] } : { para: ['emailsCompras'], cc: ['emailsEngenharia', 'emailsAprovador'] };
  const para = listaEmails(obra, papeis.para);
  return { para, cc: listaEmails(obra, papeis.cc).filter((e) => !para.includes(e)), assunto, corpo };
}
