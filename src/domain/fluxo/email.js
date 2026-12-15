// E-MAILS DO FLUXO: texto pronto explicando o que aconteceu, o fluxo e o próximo passo.
// Por enquanto abre como rascunho no Outlook (mailto). Envio automático virá com o servidor.
import { ETAPAS, etapaPorId, prazoDaEtapa, situacaoPrazo } from './etapas';

export const PAPEIS = [
  { id: 'emailsEngenharia', rotulo: 'Engenharia' },
  { id: 'emailsAprovador', rotulo: 'Aprovador' },
  { id: 'emailsCompras', rotulo: 'Compras' },
  { id: 'emailsGerente', rotulo: 'Gerente' }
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

const dataBR = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '-');
const RODAPE = 'Mensagem gerada pelo app de Seleção de Equipamentos - Climapress.';
const montar = (papeis, obra) => {
  const para = listaEmails(obra, papeis.para);
  return { para, cc: listaEmails(obra, papeis.cc).filter((e) => !para.includes(e)) };
};
const linhaEq = (e) => `- ${e.tag} | ${e.typeName || ''}${e.application ? ` | ${e.application}` : ''} | qtd ${e.quantidade || 1}`;

/** Engenharia envia um lote para Compras */
export function emailEnvioLote({ obra, lote, equipamentos = [], usuario, link = '' }) {
  const assunto = `[${nomeObra(obra)}] Lote ${lote.numero} enviado para Compras - necessário na obra em ${dataBR(lote.dataNecessaria)}`;
  const corpo = [
    'Prezados,',
    '',
    `A engenharia liberou para cotação o lote ${lote.numero} (${lote.nome}) da obra ${nomeObra(obra)}${obra.clientName ? ` (${obra.clientName})` : ''}.`,
    `Enviado por ${usuario?.nome || '-'} em ${new Date().toLocaleString('pt-BR')}.`,
    `DATA NECESSÁRIA NA OBRA (cronograma): ${dataBR(lote.dataNecessaria)}`,
    lote.observacao ? `Observação: ${lote.observacao}` : '',
    '',
    `EQUIPAMENTOS (${equipamentos.length}) - planilha em anexo`,
    ...equipamentos.map(linhaEq),
    '',
    'O QUE FAZER AGORA',
    '1. Compras envia a planilha para os fornecedores e lança as propostas no app (tela "Cotação e compras").',
    '2. A engenharia confere cada proposta: o app compara o ofertado com o especificado.',
    '3. Com a proposta aprovada, Compras registra o pedido (número, data e valor).',
    '',
    'IMPORTANTE: estes equipamentos ficaram travados no app. Qualquer alteração técnica precisa de liberação do gerente; se acontecer, Compras recebe um aviso.',
    '',
    link ? `Acesse a obra no app: ${link}` : '',
    '',
    RODAPE
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
  return { ...montar({ para: ['emailsCompras'], cc: ['emailsEngenharia', 'emailsAprovador'] }, obra), assunto, corpo };
}

/** Item enviado foi alterado (com liberação do gerente) e voltou para conferência */
export function emailRetiradoDoLote({ obra, itens = [], usuario, link = '' }) {
  const assunto = `[${nomeObra(obra)}] ATENÇÃO: ${itens.length} equipamento(s) alterado(s) após envio para Compras`;
  const corpo = [
    'Prezados,',
    '',
    `Os equipamentos abaixo já tinham sido enviados para Compras e foram alterados pela engenharia (com liberação do gerente) em ${new Date().toLocaleString('pt-BR')}${usuario ? `, por ${usuario.nome}` : ''}.`,
    'Eles SAÍRAM do lote e voltaram para conferência. Suspenda a cotação/compra desses itens até receberem um novo envio.',
    '',
    ...itens.map((i) => `- ${i.tag}${i.lote ? ` (era do lote ${i.lote})` : ''}${i.motivo ? ` - motivo: ${i.motivo}` : ''}`),
    '',
    link ? `Acesse a obra no app: ${link}` : '',
    '',
    RODAPE
  ].join('\n');
  return { ...montar({ para: ['emailsCompras'], cc: ['emailsEngenharia', 'emailsAprovador', 'emailsGerente'] }, obra), assunto, corpo };
}

/** Engenharia pede ao gerente para liberar um item travado */
export function emailPedidoLiberacao({ obra, equipamento, usuario, motivo = '', link = '' }) {
  const assunto = `[${nomeObra(obra)}] Pedido de liberação: ${equipamento.tag}`;
  const corpo = [
    'Prezado(a) gerente,',
    '',
    `Peço a liberação para alterar o equipamento ${equipamento.tag} (${equipamento.typeName || ''}) da obra ${nomeObra(obra)}.`,
    `Ele já foi enviado para Compras${equipamento.lote ? ` no lote ${equipamento.lote.numero} (${equipamento.lote.nome})` : ''}${equipamento.compra ? ` e já foi comprado (pedido ${equipamento.compra.pedido})` : ''}.`,
    '',
    `Motivo: ${motivo || '(descreva aqui)'}`,
    '',
    'Como liberar: entre no app com o perfil Gerente, abra a obra e clique no cadeado do equipamento.',
    'Depois da alteração, o item volta para conferência e Compras é avisado.',
    '',
    link ? `Acesse a obra no app: ${link}` : '',
    '',
    `${usuario?.nome || ''}`,
    RODAPE
  ].join('\n');
  return { ...montar({ para: ['emailsGerente'], cc: ['emailsEngenharia'] }, obra), assunto, corpo };
}

// ---------- E-mail com anexo (.eml) ----------
// O link mailto não aceita anexos. O .eml é um rascunho completo (com a planilha anexada)
// que o Outlook abre pronto para enviar (cabeçalho X-Unsent: 1).
const b64utf8 = (txt) => {
  const bytes = new TextEncoder().encode(txt);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};
const quebrar76 = (b64) => b64.replace(/.{1,76}/g, (l) => `${l}\r\n`).trimEnd();
// Cabeçalho com acentos: palavras codificadas curtas (máx. ~45 bytes cada), em linhas dobradas
const cabecalhoUtf8 = (txt) => {
  if (/^[\x20-\x7e]*$/.test(txt)) return txt;
  const partes = [];
  let atual = '';
  for (const ch of txt) {
    if (new TextEncoder().encode(atual + ch).length > 45) {
      partes.push(atual);
      atual = '';
    }
    atual += ch;
  }
  if (atual) partes.push(atual);
  return partes.map((p) => `=?UTF-8?B?${b64utf8(p)}?=`).join('\r\n ');
};

/**
 * @param {{para:string[], cc:string[], assunto:string, corpo:string}} email
 * @param {Array<{nome:string, base64:string, tipo?:string}>} anexos
 */
export function montarEml(email, anexos = []) {
  const fronteira = `----=_Climapress_${Date.now().toString(36)}`;
  const linhas = [
    'MIME-Version: 1.0',
    'X-Unsent: 1',
    `To: ${email.para.join(', ')}`,
    email.cc?.length ? `Cc: ${email.cc.join(', ')}` : null,
    `Subject: ${cabecalhoUtf8(email.assunto)}`,
    `Content-Type: multipart/mixed; boundary="${fronteira}"`,
    '',
    `--${fronteira}`,
    'Content-Type: text/plain; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    '',
    quebrar76(b64utf8(email.corpo.replace(/\r?\n/g, '\r\n'))),
    ...anexos.flatMap((a) => [
      '',
      `--${fronteira}`,
      `Content-Type: ${a.tipo || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}; name="${cabecalhoUtf8(a.nome)}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${cabecalhoUtf8(a.nome)}"`,
      '',
      quebrar76(a.base64)
    ]),
    '',
    `--${fronteira}--`,
    ''
  ].filter((l) => l !== null);
  return linhas.join('\r\n');
}
