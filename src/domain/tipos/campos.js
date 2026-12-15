// Construtores de campos usados nas definições dos tipos de equipamento.
// Cada campo vira: um campo no formulário, uma coluna na planilha padrão
// e um valor validado na importação.
//
//   tipo: 'numero' | 'texto' | 'lista' | 'simnao'
//   grupo: título do bloco no formulário
//   porQue: explicação didática ("Por que importa?")

import { VOLTAGE_OPTIONS, STARTER_OPTIONS } from '../../data/equipmentTypes';

export const num = (id, rotulo, unidade, extra = {}) => ({ id, rotulo, unidade, tipo: 'numero', ...extra });
export const txt = (id, rotulo, extra = {}) => ({ id, rotulo, tipo: 'texto', ...extra });
export const lista = (id, rotulo, opcoes, extra = {}) => ({ id, rotulo, tipo: 'lista', opcoes, ...extra });
export const simnao = (id, rotulo, extra = {}) => ({ id, rotulo, tipo: 'simnao', ...extra });

export const SIM_NAO_VERIFICADO = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' }
];

export function camposIdentificacao() {
  const g = 'Identificação';
  return [
    txt('tag', 'TAG', { obrigatorio: true, grupo: g, porQue: 'Identificação única do equipamento na obra, igual à do projeto. É ela que liga planilha, proposta e folha de dados.' }),
    num('quantidade', 'Quantidade', 'pç', { grupo: g, padrao: 1 }),
    txt('application', 'Sistema / local atendido', { grupo: g, porQue: 'Diz para que serve o equipamento. Várias regras dependem disso (ex.: hospital, cozinha, incêndio).' }),
    txt('manufacturer', 'Fabricante de referência', { grupo: g }),
    txt('model', 'Modelo de referência', { grupo: g })
  ];
}

export function camposEletricos({ potencia = true } = {}) {
  const g = 'Elétrica';
  const c = [
    lista('voltage', 'Tensão', VOLTAGE_OPTIONS, { grupo: g, porQue: 'Tem de ser igual à tensão disponível na obra; equipamento em tensão errada não é instalado.' })
  ];
  if (potencia) {
    c.push(num('motorPowerCv', 'Potência do motor', 'CV', { grupo: g }));
    c.push(num('potenciaAbsorvidaCv', 'Potência absorvida no ponto', 'CV', { grupo: g, porQue: 'Potência que a máquina consome no ponto de projeto (curva do fabricante). O motor deve ter 15–20% de folga sobre ela.' }));
    c.push(lista('starterType', 'Tipo de partida', STARTER_OPTIONS, { grupo: g, porQue: 'Motores a partir de 5 CV em partida direta derrubam a tensão da instalação na partida.' }));
    c.push(simnao('motorIR3', 'Motor IR3 ou superior', { grupo: g, porQue: 'Motores trifásicos vendidos no Brasil precisam atender ao rendimento mínimo IR3.' }));
    c.push(simnao('chaveSeccionadoraLocal', 'Chave seccionadora local', { grupo: g, porQue: 'Permite desligar e travar o equipamento junto dele durante a manutenção (NR-10/NR-12).' }));
  }
  return c;
}

/** Remove campos pelo id (ajustes por tipo, conforme revisão da engenharia). */
export const sem = (campos, ...ids) => campos.filter((c) => !ids.includes(c.id));

export const TIPOS_MOTOR = ['AC IR2', 'AC IR3', 'AC IR4', 'EC'];
export const campoTipoMotor = (grupo = 'Elétrica') =>
  lista('tipoMotor', 'Tipo de motor', TIPOS_MOTOR, { grupo, porQue: 'Motor AC trifásico precisa ser IR3 ou superior. Motor EC (eletrônico) tem rendimento maior e permite variar a vazão sem inversor.' });

/** Campos que ficam só no app (não vão para a planilha de levantamento). */
export const camposPlanilha = (tipo) => tipo.campos.filter((c) => !c.soApp);

export function campoObservacoes() {
  return [txt('comments', 'Observações para compras', { grupo: 'Observações', largo: true })];
}
