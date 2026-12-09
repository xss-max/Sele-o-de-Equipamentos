// Constantes compartilhadas entre o gerador da planilha padrão e a importação
export const VERSAO_PLANILHA = 2;
export const ABA_MAPA = '_mapa';
export const ABA_LISTAS = '_listas';
export const ABA_INSTRUCOES = 'Instruções';
export const LINHA_TITULO = 1;
export const LINHA_AJUDA = 2;
export const LINHA_GRUPOS = 3;
export const LINHA_ROTULOS = 4;
export const LINHA_CHAVES = 5; // oculta: id de cada campo
export const PRIMEIRA_LINHA_DADOS = 6;
export const ULTIMA_LINHA_VALIDACAO = 500;

// Nome da aba: "CH - Chiller" (Excel: até 31 caracteres, sem : \ / ? * [ ])
const NOMES_CURTOS = {
  caixa_ventilacao: 'Caixa de ventilação',
  ventilador_centrifugo: 'Ventilador centrífugo',
  exaustor_geral: 'Exaustor centrífugo',
  pressurizacao_escada: 'Pressurização escada',
  ventilador_axial: 'Ventilador axial',
  sensor_pressao: 'Sensor dif. pressão',
  bibo: 'BIBO',
  ahu: 'Climatizadora',
  vrf: 'VRF',
  difusor: 'Difusor ou grelha',
  desumidificador: 'Desumidificador'
};

export function nomeAba(tipo) {
  return `${tipo.prefixo} - ${NOMES_CURTOS[tipo.id] || tipo.nome}`.replace(/[:\\/?*[\]]/g, '-').slice(0, 31).trim();
}

export function rotuloColuna(campo) {
  return `${campo.rotulo}${campo.unidade ? ` (${campo.unidade})` : ''}${campo.obrigatorio ? ' *' : ''}`;
}

export const normalizar = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

// Bloco "Dados do levantamento" na aba Instruções (lido na importação)
export const CAMPOS_CABECALHO = [
  { id: 'revisao', rotulo: 'Revisão do levantamento' },
  { id: 'data', rotulo: 'Data da revisão' },
  { id: 'projetista', rotulo: 'Projetista responsável' },
  { id: 'descricao', rotulo: 'O que mudou nesta revisão' }
];

// "R01" -> 1 ; "Rev 2" -> 2 ; "" -> null
export function numeroRevisao(rev) {
  const m = String(rev ?? '').match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

export function formatarRevisao(n) {
  return `R${String(n).padStart(2, '0')}`;
}
