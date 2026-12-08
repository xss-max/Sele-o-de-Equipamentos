// REGISTRO DE TIPOS DE EQUIPAMENTO
// Fonte única para: formulário, planilha padrão, importação, tabela e regras.
import { num, txt, lista, simnao, SIM_NAO_VERIFICADO, camposIdentificacao, camposEletricos, campoObservacoes } from './campos';
import { APPLICATION_OPTIONS, FILTER_TYPES, FILTER_SAQUE_OPTIONS, EQUIPMENT_TYPES } from '../../data/equipmentTypes';

const fmt = (v, casas = 0) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || isNaN(n)) return null;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
};
const juntar = (...partes) => partes.filter(Boolean).join(' · ');
const com = (v, un, casas) => (fmt(v, casas) ? `${fmt(v, casas)} ${un}` : null);

export const FAMILIAS = [
  { id: 'ventilacao', nome: 'Ventilação e exaustão' },
  { id: 'agua', nome: 'Água gelada e hidráulica' },
  { id: 'ar', nome: 'Tratamento e distribuição de ar' },
  { id: 'limpa', nome: 'Salas limpas e contenção' },
  { id: 'controle', nome: 'Controle e automação' }
];

const REFRIGERANTES = ['R-134a', 'R-513A', 'R-1234ze', 'R-410A', 'R-32', 'R-454B', 'R-22', 'Outro'];
const SINAIS = ['0-10 V', '4-20 mA', 'Flutuante (3 pontos)', 'On/Off', 'BACnet', 'Modbus'];
const CONTATOS = ['NA', 'NF', 'NA/NF (reversível)'];
const MATERIAIS_LIMPA = ['Inox 304', 'Inox 316', 'Aço carbono pintado', 'Alumínio'];
const FILTROS_HEPA = ['H13', 'H14', 'U15'];
const FILTRAGEM_AR = ['Sem filtro', 'G4', 'G4 + M5', 'G4 + F7', 'G4 + F8', 'G4 + F7 + H13', 'G4 + F8 + H14'];

// ---------- Ventilação (usa os campos já existentes no app) ----------
function camposVentilacao() {
  const a = 'Aerodinâmica e curva';
  const m = 'Motor e transmissão';
  const s = 'Acessórios e segurança';
  const f = 'Incêndio (pressurização / fumaça)';
  return [
    ...camposIdentificacao().map((c) => (c.id === 'application' ? lista('application', 'Aplicação / sistema', APPLICATION_OPTIONS, { grupo: c.grupo, obrigatorio: true, porQue: c.porQue }) : c)),
    num('flowRateM3h', 'Vazão de ar', 'm³/h', { obrigatorio: true, grupo: a }),
    num('staticPressureMmca', 'Pressão estática', 'mmca', { obrigatorio: true, grupo: a }),
    num('temperaturaOperacaoC', 'Temperatura de operação', '°C', { grupo: a }),
    num('velocidadeDescargaMs', 'Velocidade de descarga', 'm/s', { grupo: a }),
    txt('rotorType', 'Tipo de rotor', { grupo: a }),
    lista('aspiracao', 'Aspiração', ['Simples', 'Dupla'], { grupo: a }),
    txt('arranjo', 'Arranjo (AMCA)', { grupo: a }),
    lista('pontoEstavelCurva', 'Ponto à direita do pico de pressão?', SIM_NAO_VERIFICADO, { grupo: a }),
    num('rendimentoPct', 'Rendimento no ponto', '%', { grupo: a }),
    num('rendimentoMaxPct', 'Rendimento máximo da curva', '%', { grupo: a }),
    num('rpm', 'Rotação', 'rpm', { grupo: m }),
    lista('coupling', 'Acoplamento', ['Acoplamento Direto', 'Polias e Correias'], { grupo: m }),
    simnao('hasBeltGuard', 'Protetor de polias e correias (NR-12)', { grupo: m }),
    ...camposEletricos().map((c) => ({ ...c, grupo: m })),
    lista('filterType', 'Filtragem', FILTER_TYPES, { grupo: s }),
    lista('filterSaqueSide', 'Lado de saque do filtro', FILTER_SAQUE_OPTIONS, { grupo: s }),
    simnao('hasDamper', 'Damper na descarga', { grupo: s }),
    simnao('isAntiSpark', 'Rotor anti-faísca', { grupo: s }),
    simnao('isExplosionProof', 'Motor à prova de explosão', { grupo: s }),
    simnao('isoladoresVibracao', 'Isoladores de vibração', { grupo: s }),
    num('noiseDbA', 'Ruído', 'dB(A)', { grupo: s }),
    txt('dischargePosition', 'Posição de descarga', { grupo: s }),
    lista('estagios', 'Pressurização: nº de estágios', ['1', '2'], { grupo: f }),
    num('pressaoEstagio1Pa', 'Pressurização: pressão 1º estágio', 'Pa', { grupo: f }),
    num('pressaoEmergenciaPa', 'Pressurização: pressão em emergência', 'Pa', { grupo: f }),
    num('velocidadePortaMs', 'Pressurização: velocidade nas portas', 'm/s', { grupo: f }),
    lista('reserva', 'Reserva', [{ valor: 'nao', rotulo: 'Sem reserva' }, { valor: 'duplicata', rotulo: 'Duplicata' }, { valor: 'N+1', rotulo: 'N+1' }], { grupo: f }),
    lista('alivio', 'Pressurização: alívio de sobrepressão', ['nenhum', 'damper de sobrepressão', 'damper motorizado + sensor', 'inversor + controlador de pressão'], { grupo: f }),
    num('exigenciaProjetoTempC', 'Fumaça: exigência do projeto', '°C', { grupo: f }),
    num('exigenciaProjetoTempoMin', 'Fumaça: exigência do projeto', 'min', { grupo: f }),
    num('resistenciaTempC', 'Fumaça: ventilador resiste a', '°C', { grupo: f }),
    num('resistenciaTempoMin', 'Fumaça: por quanto tempo', 'min', { grupo: f }),
    ...campoObservacoes()
  ];
}

const resumoVent = (eq) => juntar(com(eq.flowRateM3h, 'm³/h'), com(eq.staticPressureMmca, 'mmca', 1), com(eq.motorPowerCv, 'CV', 1));

const TIPOS_VENTILACAO = EQUIPMENT_TYPES.map((t) => ({
  id: t.id,
  nome: t.name,
  familia: 'ventilacao',
  prefixo: t.tagPrefix,
  temMotor: true,
  formularioProprio: true, // usa o formulário detalhado de ventiladores
  campos: camposVentilacao(),
  resumo: resumoVent
}));

// ---------- Demais tipos ----------
const TIPOS_NOVOS = [
  // ===== Água gelada =====
  {
    id: 'chiller', nome: 'Chiller', familia: 'agua', prefixo: 'CH', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('condensacao', 'Condensação', ['Ar', 'Água'], { obrigatorio: true, grupo: 'Capacidade e condições', porQue: 'Define quais condições de projeto valem: temperatura do ar externo (a ar) ou da água de condensação (a água).' }),
      num('capacidadeTR', 'Capacidade', 'TR', { obrigatorio: true, grupo: 'Capacidade e condições' }),
      num('tempAguaEntradaC', 'Água gelada: entrada', '°C', { grupo: 'Capacidade e condições', porQue: 'A capacidade do chiller muda com as temperaturas. Ela precisa ser informada nas condições do projeto, não na nominal de catálogo.' }),
      num('tempAguaSaidaC', 'Água gelada: saída', '°C', { grupo: 'Capacidade e condições' }),
      num('vazaoAguaM3h', 'Vazão de água gelada', 'm³/h', { grupo: 'Capacidade e condições' }),
      num('perdaCargaEvapKpa', 'Perda de carga no evaporador', 'kPa', { grupo: 'Capacidade e condições' }),
      num('tempExternaProjetoC', 'Ar externo de projeto (condensação a ar)', '°C', { grupo: 'Capacidade e condições' }),
      num('tempAguaCondEntradaC', 'Água de condensação: entrada (a água)', '°C', { grupo: 'Capacidade e condições' }),
      lista('compressor', 'Compressor', ['Parafuso', 'Scroll', 'Centrífugo', 'Centrífugo mancal magnético'], { grupo: 'Construção' }),
      lista('fluidoRefrigerante', 'Fluido refrigerante', REFRIGERANTES, { grupo: 'Construção', porQue: 'HCFC como R-22 está em eliminação no Brasil e não deve ser especificado em equipamento novo.' }),
      num('kwPorTR', 'Eficiência a plena carga', 'kW/TR', { grupo: 'Eficiência' }),
      num('iplv', 'Eficiência em carga parcial (IPLV/NPLV)', 'kW/TR', { grupo: 'Eficiência', porQue: 'O chiller passa a maior parte do tempo em carga parcial; é esse número que define a conta de energia e permite comparar propostas.' }),
      simnao('chaveFluxo', 'Chave de fluxo intertravada', { grupo: 'Proteções', porQue: 'Sem vazão de água o evaporador congela e rompe. A chave de fluxo impede o compressor de partir sem água.' }),
      num('ruidoDbA', 'Ruído', 'dB(A)', { grupo: 'Proteções' }),
      ...camposEletricos({ potencia: false }),
      num('potenciaEletricaKw', 'Potência elétrica', 'kW', { grupo: 'Elétrica' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.capacidadeTR, 'TR'), eq.condensacao && `cond. a ${String(eq.condensacao).toLowerCase()}`, eq.tempAguaEntradaC && eq.tempAguaSaidaC && `${eq.tempAguaEntradaC}/${eq.tempAguaSaidaC} °C`)
  },
  {
    id: 'bomba', nome: 'Bomba hidráulica', familia: 'agua', prefixo: 'BAG', temMotor: true,
    campos: [
      ...camposIdentificacao(),
      lista('funcao', 'Função', ['Água gelada primária', 'Água gelada secundária', 'Água de condensação', 'Água quente', 'Outra'], { grupo: 'Ponto de operação' }),
      num('vazaoM3h', 'Vazão', 'm³/h', { obrigatorio: true, grupo: 'Ponto de operação' }),
      num('alturaManometricaMca', 'Altura manométrica', 'mca', { obrigatorio: true, grupo: 'Ponto de operação' }),
      num('rendimentoPct', 'Rendimento no ponto', '%', { grupo: 'Ponto de operação' }),
      num('vazaoBepM3h', 'Vazão no melhor rendimento (BEP)', 'm³/h', { grupo: 'Ponto de operação', porQue: 'Longe do BEP a bomba vibra, aquece e gasta mais selo e rolamento. A referência é operar entre 70% e 120% da vazão do BEP.' }),
      num('npshDisponivelM', 'NPSH disponível', 'm', { grupo: 'Cavitação', porQue: 'Se o NPSH disponível na instalação for menor que o requerido pela bomba (com folga), a água ferve na sucção (cavitação) e destrói o rotor.' }),
      num('npshRequeridoM', 'NPSH requerido', 'm', { grupo: 'Cavitação' }),
      num('diametroRotorMm', 'Diâmetro do rotor', 'mm', { grupo: 'Rotor' }),
      num('diametroRotorMaxMm', 'Diâmetro máximo da carcaça', 'mm', { grupo: 'Rotor', porQue: 'Rotor no diâmetro máximo não deixa folga para corrigir a vazão na obra.' }),
      num('diametroRotorMinMm', 'Diâmetro mínimo da carcaça', 'mm', { grupo: 'Rotor' }),
      num('potenciaFimCurvaCv', 'Potência no fim da curva', 'CV', { grupo: 'Rotor', porQue: 'Se a bomba trabalhar à direita do ponto (ex.: sistema com menos perda que o calculado), a potência sobe. O motor não pode sobrecarregar nessa condição.' }),
      num('pressaoMaxSistemaBar', 'Pressão máxima do sistema', 'bar', { grupo: 'Construção' }),
      num('classePressaoBar', 'Classe de pressão da bomba', 'bar', { grupo: 'Construção', porQue: 'A carcaça e o selo precisam suportar a pressão estática do prédio somada à pressão da bomba.' }),
      lista('tipoSelo', 'Vedação', ['Selo mecânico', 'Gaxeta'], { grupo: 'Construção' }),
      lista('reserva', 'Reserva', ['Sem reserva', 'Reserva instalada'], { grupo: 'Construção' }),
      ...camposEletricos(),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.vazaoM3h, 'm³/h'), com(eq.alturaManometricaMca, 'mca', 1), com(eq.motorPowerCv, 'CV', 1))
  },
  {
    id: 'torre', nome: 'Torre de resfriamento', familia: 'agua', prefixo: 'TR', temMotor: true,
    campos: [
      ...camposIdentificacao(),
      num('capacidadeTR', 'Capacidade', 'TR', { obrigatorio: true, grupo: 'Desempenho' }),
      num('vazaoAguaM3h', 'Vazão de água', 'm³/h', { grupo: 'Desempenho' }),
      num('tempEntradaC', 'Água: entrada', '°C', { grupo: 'Desempenho' }),
      num('tempSaidaC', 'Água: saída', '°C', { grupo: 'Desempenho' }),
      num('bulboUmidoC', 'Bulbo úmido de projeto', '°C', { grupo: 'Desempenho', porQue: 'A torre só resfria a água até perto do bulbo úmido local. A diferença (approach) abaixo de cerca de 2,8 °C deixa a torre enorme e cara.' }),
      simnao('eliminadorGotas', 'Eliminador de gotas', { grupo: 'Saúde e manutenção', porQue: 'As gotas arrastadas podem levar Legionella para fora da torre.' }),
      simnao('tratamentoAgua', 'Tratamento de água previsto', { grupo: 'Saúde e manutenção' }),
      lista('materialBacia', 'Material da bacia', ['Fibra de vidro', 'Aço galvanizado', 'Aço inox', 'Concreto'], { grupo: 'Saúde e manutenção' }),
      num('ruidoDbA', 'Ruído', 'dB(A)', { grupo: 'Saúde e manutenção' }),
      ...camposEletricos(),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.capacidadeTR, 'TR'), eq.tempEntradaC && eq.tempSaidaC && `${eq.tempEntradaC}/${eq.tempSaidaC} °C`, eq.bulboUmidoC && `TBU ${eq.bulboUmidoC} °C`)
  },
  {
    id: 'trocador', nome: 'Trocador de calor', familia: 'agua', prefixo: 'TC', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tipoTrocador', 'Tipo', ['Placas gaxetado', 'Placas brasado', 'Casco e tubo'], { grupo: 'Desempenho' }),
      num('capacidadeKw', 'Capacidade', 'kW', { obrigatorio: true, grupo: 'Desempenho' }),
      num('vazaoPrimarioM3h', 'Vazão primário', 'm³/h', { grupo: 'Desempenho' }),
      num('vazaoSecundarioM3h', 'Vazão secundário', 'm³/h', { grupo: 'Desempenho' }),
      num('perdaPrimarioKpa', 'Perda de carga primário', 'kPa', { grupo: 'Desempenho' }),
      num('perdaSecundarioKpa', 'Perda de carga secundário', 'kPa', { grupo: 'Desempenho' }),
      num('perdaMaxPermitidaKpa', 'Perda máxima permitida', 'kPa', { grupo: 'Desempenho', porQue: 'Perda de carga maior que a prevista obriga a trocar as bombas.' }),
      num('classePressaoBar', 'Classe de pressão', 'bar', { grupo: 'Construção' }),
      lista('materialJunta', 'Material da junta', ['EPDM', 'NBR', 'Viton', 'Não se aplica'], { grupo: 'Construção' }),
      num('tempMaxC', 'Temperatura máxima', '°C', { grupo: 'Construção' }),
      simnao('nr13Verificado', 'Enquadramento na NR-13 verificado', { grupo: 'Construção', porQue: 'Vasos de pressão enquadrados na NR-13 exigem prontuário, inspeção e placa de identificação.' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tipoTrocador, com(eq.capacidadeKw, 'kW'))
  },
  {
    id: 'valvula_motorizada', nome: 'Válvula motorizada', familia: 'agua', prefixo: 'VM', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('vias', 'Vias', ['2 vias', '3 vias'], { grupo: 'Seleção' }),
      txt('diametroNominal', 'Diâmetro nominal (DN)', { grupo: 'Seleção' }),
      num('kvs', 'Kvs', 'm³/h', { grupo: 'Seleção' }),
      num('autoridade', 'Autoridade', '0–1', { grupo: 'Seleção', porQue: 'Autoridade abaixo de 0,5 faz a válvula controlar mal: fica quase toda aberta ou quase toda fechada.' }),
      num('pressaoFechamentoKpa', 'Pressão de fechamento do atuador', 'kPa', { grupo: 'Seleção', porQue: 'Se o atuador não vencer a pressão diferencial da bomba, a válvula não fecha e a água passa direto.' }),
      num('pressaoDiferencialBombaKpa', 'Pressão diferencial máxima no ponto', 'kPa', { grupo: 'Seleção' }),
      lista('sinalControle', 'Sinal de controle', SINAIS, { grupo: 'Atuador' }),
      simnao('retornoMola', 'Retorno por mola', { grupo: 'Atuador' }),
      num('classePressaoPN', 'Classe de pressão', 'PN', { grupo: 'Atuador' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.vias, eq.diametroNominal && `DN ${eq.diametroNominal}`, eq.kvs && `Kvs ${eq.kvs}`)
  },
  {
    id: 'purgador', nome: 'Purgador de ar', familia: 'agua', prefixo: 'PA', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      txt('diametroNominal', 'Diâmetro nominal (DN)', { grupo: 'Seleção' }),
      num('classePressaoPN', 'Classe de pressão', 'PN', { grupo: 'Seleção' }),
      num('tempMaxC', 'Temperatura máxima', '°C', { grupo: 'Seleção' }),
      simnao('localPontoAlto', 'Instalado nos pontos altos', { grupo: 'Instalação', porQue: 'O ar se acumula nos pontos altos da rede e bloqueia a circulação; é lá que o purgador funciona.' }),
      simnao('valvulaBloqueio', 'Válvula de bloqueio para manutenção', { grupo: 'Instalação' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.diametroNominal && `DN ${eq.diametroNominal}`, eq.classePressaoPN && `PN ${eq.classePressaoPN}`)
  },
  {
    id: 'chave_fluxo', nome: 'Chave de fluxo', familia: 'agua', prefixo: 'CF', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      txt('diametroNominal', 'Diâmetro do tubo (DN)', { grupo: 'Seleção' }),
      num('vazaoMinimaChillerM3h', 'Vazão mínima do chiller', 'm³/h', { grupo: 'Seleção' }),
      num('ajusteVazaoM3h', 'Vazão de ajuste (atuação)', 'm³/h', { grupo: 'Seleção', porQue: 'A chave deve desligar antes da vazão cair abaixo da mínima do fabricante do chiller.' }),
      simnao('palhetaCompativel', 'Palheta compatível com o diâmetro', { grupo: 'Seleção' }),
      lista('contato', 'Contato', CONTATOS, { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.diametroNominal && `DN ${eq.diametroNominal}`, com(eq.ajusteVazaoM3h, 'm³/h'))
  },
  {
    id: 'transmissor_vazao', nome: 'Transmissor de vazão', familia: 'agua', prefixo: 'TV', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tecnologia', 'Tecnologia', ['Eletromagnético', 'Ultrassônico', 'Vórtex', 'Turbina'], { grupo: 'Seleção' }),
      txt('diametroNominal', 'Diâmetro (DN)', { grupo: 'Seleção' }),
      num('vazaoProjetoM3h', 'Vazão de projeto', 'm³/h', { grupo: 'Seleção' }),
      num('faixaMinM3h', 'Faixa: mínima', 'm³/h', { grupo: 'Seleção' }),
      num('faixaMaxM3h', 'Faixa: máxima', 'm³/h', { grupo: 'Seleção' }),
      num('trechoRetoMontanteD', 'Trecho reto a montante', 'D', { grupo: 'Instalação', porQue: 'Curvas e válvulas perto do medidor distorcem o perfil da água e a medição erra. Referência usual: 10 diâmetros antes e 5 depois.' }),
      num('trechoRetoJusanteD', 'Trecho reto a jusante', 'D', { grupo: 'Instalação' }),
      lista('sinalSaida', 'Sinal de saída', SINAIS, { grupo: 'Instalação' }),
      num('precisaoPct', 'Precisão', '%', { grupo: 'Instalação' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tecnologia, eq.diametroNominal && `DN ${eq.diametroNominal}`, com(eq.vazaoProjetoM3h, 'm³/h'))
  },

  // ===== Ar =====
  ...['fancoil', 'ahu'].map((id) => ({
    id, nome: id === 'ahu' ? 'Climatizadora (AHU)' : 'Fancoil', familia: 'ar', prefixo: id === 'ahu' ? 'AHU' : 'FC', temMotor: true,
    campos: [
      ...camposIdentificacao(),
      num('capacidadeTotalKw', 'Capacidade total', 'kW', { obrigatorio: true, grupo: 'Capacidade' }),
      num('capacidadeSensivelKw', 'Capacidade sensível', 'kW', { grupo: 'Capacidade' }),
      num('tempArEntradaBsC', 'Ar de entrada: bulbo seco', '°C', { grupo: 'Capacidade', porQue: 'A capacidade depende do ar que entra na serpentina (mistura de retorno com ar externo). Sem essas condições, propostas não são comparáveis.' }),
      num('tempArEntradaBuC', 'Ar de entrada: bulbo úmido', '°C', { grupo: 'Capacidade' }),
      num('tempAguaEntradaC', 'Água gelada: entrada', '°C', { grupo: 'Capacidade' }),
      num('tempAguaSaidaC', 'Água gelada: saída', '°C', { grupo: 'Capacidade' }),
      num('vazaoArM3h', 'Vazão de ar', 'm³/h', { obrigatorio: true, grupo: 'Ar' }),
      num('velocidadeFaceMs', 'Velocidade de face na serpentina', 'm/s', { grupo: 'Ar', porQue: 'Acima de cerca de 2,5 m/s o ar arrasta gotas de condensado da serpentina para o duto.' }),
      num('pressaoEstaticaExternaMmca', 'Pressão estática externa disponível', 'mmca', { grupo: 'Ar' }),
      num('perdaDutosMmca', 'Perda de carga do sistema de dutos', 'mmca', { grupo: 'Ar', porQue: 'Se o equipamento não vencer a perda dos dutos, a vazão não chega aos ambientes.' }),
      num('vazaoArExternoM3h', 'Vazão de ar externo', 'm³/h', { grupo: 'Ar externo' }),
      num('vazaoArExternoMinM3h', 'Ar externo mínimo exigido', 'm³/h', { grupo: 'Ar externo', porQue: 'A NBR 16401-3 (e a NBR 7256 em saúde) fixa a vazão mínima de ar externo por pessoa e por área.' }),
      lista('filtragem', 'Filtragem', FILTRAGEM_AR, { grupo: 'Ar externo' }),
      txt('filtragemExigida', 'Filtragem exigida para o uso', { grupo: 'Ar externo' }),
      simnao('bandejaInox', 'Bandeja de condensado em inox', { grupo: 'Construção' }),
      simnao('sifao', 'Sifão dimensionado', { grupo: 'Construção', porQue: 'Sem sifão correto a bandeja transborda ou puxa ar pelo dreno.' }),
      ...camposEletricos(),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.capacidadeTotalKw, 'kW'), com(eq.vazaoArM3h, 'm³/h'))
  })),
  {
    id: 'desumidificador', nome: 'Desumidificador (DHU)', familia: 'ar', prefixo: 'DHU', temMotor: true,
    campos: [
      ...camposIdentificacao(),
      lista('tecnologiaDhu', 'Tecnologia', ['Refrigeração (serpentina fria)', 'Dessecante (rotor)', 'Híbrido (serpentina + rotor)'], { obrigatorio: true, grupo: 'Seleção', porQue: 'Desumidificador por refrigeração não chega a ponto de orvalho muito baixo (a serpentina congela). Para ar muito seco usa-se rotor dessecante.' }),
      num('capacidadeKgH', 'Capacidade de remoção de umidade', 'kg/h', { obrigatorio: true, grupo: 'Seleção', porQue: 'É a água retirada do ar por hora, nas condições de entrada do projeto. Capacidade de catálogo em outra condição não serve para comparar.' }),
      num('vazaoProcessoM3h', 'Vazão de ar de processo', 'm³/h', { obrigatorio: true, grupo: 'Seleção' }),
      num('entradaTbsC', 'Ar de entrada: bulbo seco', '°C', { grupo: 'Condições', porQue: 'A capacidade muda muito com a temperatura e a umidade do ar que entra. Sem elas, propostas não são comparáveis.' }),
      num('entradaUrPct', 'Ar de entrada: umidade relativa', '%', { grupo: 'Condições' }),
      num('saidaPontoOrvalhoC', 'Ar de saída: ponto de orvalho', '°C', { grupo: 'Condições', porQue: 'Define quão seco o ar sai. Abaixo de cerca de 10 °C o modelo por refrigeração não atende.' }),
      num('ambienteUrAlvoPct', 'Umidade relativa desejada no ambiente', '%', { grupo: 'Condições' }),
      lista('reativacao', 'Reativação (dessecante)', ['Não se aplica', 'Elétrica', 'Gás', 'Vapor', 'Água quente', 'Calor recuperado'], { grupo: 'Reativação', porQue: 'O rotor dessecante precisa de ar quente para secar. A fonte de calor pesa na energia e na instalação.' }),
      num('vazaoReativacaoM3h', 'Vazão de ar de reativação', 'm³/h', { grupo: 'Reativação' }),
      num('potenciaReativacaoKw', 'Potência de reativação', 'kW', { grupo: 'Reativação' }),
      simnao('dutoReativacaoExterno', 'Ar de reativação descarregado para fora', { grupo: 'Reativação', porQue: 'O ar de reativação sai quente e úmido. Se voltar para dentro do prédio, desfaz o trabalho do equipamento.' }),
      lista('fluidoRefrigerante', 'Fluido refrigerante', REFRIGERANTES, { grupo: 'Construção' }),
      lista('filtragem', 'Filtragem', FILTRAGEM_AR, { grupo: 'Construção' }),
      simnao('drenoSifao', 'Dreno de condensado com sifão', { grupo: 'Construção' }),
      num('ruidoDbA', 'Ruído', 'dB(A)', { grupo: 'Construção' }),
      ...camposEletricos(),
      num('potenciaEletricaKw', 'Potência elétrica total', 'kW', { grupo: 'Elétrica' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.capacidadeKgH, 'kg/h', 1), com(eq.vazaoProcessoM3h, 'm³/h'), eq.tecnologiaDhu && String(eq.tecnologiaDhu).split(' ')[0])
  },
  ...['split', 'vrf'].map((id) => ({
    id, nome: id === 'vrf' ? 'VRF (sistema)' : 'Split', familia: 'ar', prefixo: id === 'vrf' ? 'VRF' : 'SP', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      num('capacidadeBtuh', 'Capacidade', 'BTU/h', { obrigatorio: true, grupo: 'Capacidade' }),
      lista('fluidoRefrigerante', 'Fluido refrigerante', REFRIGERANTES, { grupo: 'Capacidade' }),
      num('comprimentoTubulacaoM', 'Comprimento da tubulação', 'm', { grupo: 'Tubulação' }),
      num('comprimentoMaxFabricanteM', 'Comprimento máximo do fabricante', 'm', { grupo: 'Tubulação', porQue: 'Além do limite do fabricante o óleo não retorna ao compressor e a capacidade cai.' }),
      num('desnivelM', 'Desnível', 'm', { grupo: 'Tubulação' }),
      num('desnivelMaxFabricanteM', 'Desnível máximo do fabricante', 'm', { grupo: 'Tubulação' }),
      ...(id === 'vrf' ? [
        num('taxaCombinacaoPct', 'Taxa de combinação', '%', { grupo: 'Sistema', porQue: 'Soma das evaporadoras dividida pela condensadora. Fora da faixa do fabricante o sistema perde controle ou capacidade.' }),
        num('taxaMinPct', 'Taxa mínima do fabricante', '%', { grupo: 'Sistema' }),
        num('taxaMaxPct', 'Taxa máxima do fabricante', '%', { grupo: 'Sistema' }),
        num('cargaRefrigeranteKg', 'Carga total de refrigerante', 'kg', { grupo: 'Sistema' }),
        num('volumeMenorAmbienteM3', 'Volume do menor ambiente atendido', 'm³', { grupo: 'Sistema', porQue: 'Se todo o refrigerante vazar no menor ambiente, a concentração não pode passar do limite de segurança (ISO 5149).' })
      ] : [
        lista('seloInmetro', 'Selo Inmetro (PBE)', ['A', 'B', 'C', 'D', 'E', 'Sem selo'], { grupo: 'Eficiência' })
      ]),
      ...camposEletricos({ potencia: false }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.capacidadeBtuh, 'BTU/h'), eq.fluidoRefrigerante)
  })),
  {
    id: 'difusor', nome: 'Difusor / grelha', familia: 'ar', prefixo: 'DF', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tipoDifusor', 'Tipo', ['Quadrado 4 vias', 'Linear', 'Circular', 'Grelha de insuflamento', 'Grelha de retorno', 'Bocal de longo alcance'], { grupo: 'Seleção' }),
      txt('dimensao', 'Dimensão', { grupo: 'Seleção' }),
      num('vazaoM3h', 'Vazão', 'm³/h', { obrigatorio: true, grupo: 'Seleção' }),
      num('ncProjeto', 'Ruído do difusor', 'NC', { grupo: 'Conforto' }),
      num('ncLimite', 'NC máximo do ambiente', 'NC', { grupo: 'Conforto', porQue: 'Cada ambiente tem limite de ruído (NBR 10152). Difusor barulhento não se corrige depois de instalado.' }),
      num('alcanceM', 'Alcance', 'm', { grupo: 'Conforto' }),
      num('distanciaAlvoM', 'Distância até parede/ocupantes', 'm', { grupo: 'Conforto', porQue: 'Alcance maior que a distância disponível joga ar frio direto nas pessoas.' }),
      num('perdaCargaPa', 'Perda de carga', 'Pa', { grupo: 'Seleção' }),
      txt('acabamento', 'Acabamento', { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tipoDifusor, eq.dimensao, com(eq.vazaoM3h, 'm³/h'))
  },
  {
    id: 'cortina_ar', nome: 'Cortina de ar', familia: 'ar', prefixo: 'CA', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      num('larguraVaoM', 'Largura do vão', 'm', { grupo: 'Seleção' }),
      num('larguraCortinaM', 'Largura da cortina', 'm', { grupo: 'Seleção', porQue: 'Cortina mais estreita que o vão deixa frestas por onde entram ar, insetos e poeira.' }),
      num('alturaInstalacaoM', 'Altura de instalação', 'm', { grupo: 'Seleção' }),
      num('alturaMaxFabricanteM', 'Altura máxima do fabricante', 'm', { grupo: 'Seleção' }),
      num('velocidadePisoMs', 'Velocidade no nível do piso', 'm/s', { grupo: 'Seleção' }),
      lista('aquecimento', 'Aquecimento', ['Sem', 'Elétrico', 'Água quente'], { grupo: 'Seleção' }),
      num('ruidoDbA', 'Ruído', 'dB(A)', { grupo: 'Seleção' }),
      ...camposEletricos({ potencia: false }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.larguraCortinaM, 'm', 2), com(eq.alturaInstalacaoM, 'm de altura', 1))
  },
  {
    id: 'coifa', nome: 'Coifa', familia: 'ar', prefixo: 'CO', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tipoCoifa', 'Tipo', ['Parede', 'Central (ilha)', 'Lavadora'], { grupo: 'Seleção' }),
      num('comprimentoM', 'Comprimento', 'm', { grupo: 'Seleção' }),
      num('larguraM', 'Largura', 'm', { grupo: 'Seleção' }),
      num('vazaoExaustaoM3h', 'Vazão de exaustão', 'm³/h', { obrigatorio: true, grupo: 'Seleção' }),
      num('balancoCm', 'Balanço sobre os equipamentos de cocção', 'cm', { grupo: 'Seleção', porQue: 'A coifa precisa ultrapassar os equipamentos para capturar a fumaça que sobe inclinada (NBR 14518).' }),
      lista('filtroGordura', 'Filtro de gordura', ['Chicana (inercial)', 'Labirinto', 'Tela/malha', 'Sem filtro'], { grupo: 'Segurança', porQue: 'Filtros de tela acumulam gordura e pegam fogo; a NBR 14518 pede filtros inerciais (chicana).' }),
      simnao('supressaoExigida', 'Sistema de supressão exigido', { grupo: 'Segurança' }),
      simnao('supressaoIncendio', 'Sistema de supressão previsto', { grupo: 'Segurança' }),
      lista('material', 'Material', ['Inox 304', 'Inox 430', 'Aço galvanizado'], { grupo: 'Segurança' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tipoCoifa, eq.comprimentoM && eq.larguraM && `${eq.comprimentoM} × ${eq.larguraM} m`, com(eq.vazaoExaustaoM3h, 'm³/h'))
  },
  {
    id: 'lampada_uv', nome: 'Lâmpada UV-C', familia: 'ar', prefixo: 'UV', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      num('comprimentoOndaNm', 'Comprimento de onda', 'nm', { grupo: 'Seleção', porQue: 'A ação germicida máxima está em torno de 254 nm.' }),
      num('quantidadeLampadas', 'Quantidade de lâmpadas', 'pç', { grupo: 'Seleção' }),
      num('potenciaW', 'Potência por lâmpada', 'W', { grupo: 'Seleção' }),
      num('vidaUtilH', 'Vida útil', 'h', { grupo: 'Seleção' }),
      lista('localInstalacao', 'Local de instalação', ['Após a serpentina (face úmida)', 'Antes da serpentina', 'No duto', 'Na bandeja'], { grupo: 'Seleção' }),
      simnao('semOzonio', 'Lâmpada sem geração de ozônio', { grupo: 'Segurança', porQue: 'Ozônio é irritante e tóxico para os ocupantes.' }),
      simnao('intertravamentoPorta', 'Intertravamento com a porta de acesso', { grupo: 'Segurança', porQue: 'UV-C queima pele e olhos. A lâmpada deve desligar ao abrir a porta do equipamento.' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.quantidadeLampadas && `${eq.quantidadeLampadas} lâmpada(s)`, com(eq.potenciaW, 'W'), eq.localInstalacao)
  },

  // ===== Salas limpas =====
  {
    id: 'pass_through', nome: 'Pass-through', familia: 'limpa', prefixo: 'PT', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tipoPT', 'Tipo', ['Estático', 'Dinâmico (com ventilação HEPA)'], { grupo: 'Seleção' }),
      txt('dimensoesMm', 'Dimensões internas (mm)', { grupo: 'Seleção' }),
      lista('material', 'Material', MATERIAIS_LIMPA, { grupo: 'Seleção' }),
      txt('classeISOSala', 'Classe ISO das salas ligadas', { grupo: 'Seleção' }),
      simnao('portasIntertravadas', 'Portas intertravadas', { grupo: 'Segurança', porQue: 'Se as duas portas abrem juntas, o ar sujo passa direto para a área limpa.' }),
      simnao('lampadaUV', 'Lâmpada UV', { grupo: 'Segurança' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tipoPT, eq.dimensoesMm, eq.material)
  },
  {
    id: 'forro_filtrante', nome: 'Forro filtrante', familia: 'limpa', prefixo: 'FF', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('classeISOSala', 'Classe ISO da sala', ['ISO 5', 'ISO 6', 'ISO 7', 'ISO 8'], { grupo: 'Seleção' }),
      lista('classeFiltroExigida', 'Classe de filtro exigida', FILTROS_HEPA, { grupo: 'Seleção' }),
      lista('classeFiltro', 'Classe de filtro ofertada', FILTROS_HEPA, { grupo: 'Seleção', porQue: 'Filtro abaixo da classe exigida não alcança a classe ISO da sala na validação.' }),
      num('areaM2', 'Área do forro', 'm²', { grupo: 'Seleção' }),
      num('vazaoM3h', 'Vazão', 'm³/h', { grupo: 'Seleção' }),
      num('velocidadeFaceMs', 'Velocidade de face', 'm/s', { grupo: 'Seleção' }),
      simnao('portaTeste', 'Porta para teste de integridade (PAO/DOP)', { grupo: 'Validação', porQue: 'Sem porta de teste não há como provar que o filtro não vaza na validação da sala.' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.classeISOSala, eq.classeFiltro, com(eq.areaM2, 'm²', 1))
  },
  {
    id: 'bibo', nome: 'BIBO (bag-in/bag-out)', familia: 'limpa', prefixo: 'BB', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      num('vazaoM3h', 'Vazão', 'm³/h', { obrigatorio: true, grupo: 'Seleção' }),
      txt('estagiosFiltragem', 'Estágios de filtragem', { grupo: 'Seleção' }),
      lista('classeFiltro', 'Classe do filtro final', FILTROS_HEPA, { grupo: 'Seleção' }),
      lista('material', 'Material', MATERIAIS_LIMPA, { grupo: 'Seleção' }),
      simnao('trocaEmSaco', 'Troca de filtro em saco (bag-in/bag-out)', { grupo: 'Contenção', porQue: 'Em contenção, o filtro contaminado precisa sair lacrado no saco, sem contato com o técnico.' }),
      simnao('manometroDiferencial', 'Manômetro diferencial por estágio', { grupo: 'Contenção' }),
      simnao('portasTeste', 'Portas de teste e varredura', { grupo: 'Contenção' }),
      simnao('descontaminacao', 'Portas de descontaminação', { grupo: 'Contenção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(com(eq.vazaoM3h, 'm³/h'), eq.classeFiltro)
  },

  // ===== Controle =====
  {
    id: 'damper', nome: 'Damper', familia: 'controle', prefixo: 'DP', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('funcao', 'Função', ['Regulagem', 'Motorizado (on/off)', 'Motorizado (modulante)', 'Corta-fogo', 'Corta-fogo e fumaça', 'Sobrepressão (alívio)', 'Retenção'], { obrigatorio: true, grupo: 'Seleção' }),
      txt('dimensoesMm', 'Dimensões (mm)', { grupo: 'Seleção' }),
      num('resistenciaFogoMin', 'Resistência ao fogo', 'min', { grupo: 'Incêndio', porQue: 'Damper corta-fogo deve resistir no mínimo o mesmo tempo da parede ou laje que atravessa (mínimo 90 min pela IT 15).' }),
      num('resistenciaFogoExigidaMin', 'Resistência do compartimento', 'min', { grupo: 'Incêndio' }),
      lista('classeVazamento', 'Classe de vazamento', ['Classe 1', 'Classe 2', 'Classe 3', 'Classe 4', 'Não informado'], { grupo: 'Seleção' }),
      lista('posicaoFalha', 'Posição em falha', ['Aberto', 'Fechado', 'Última posição', 'Não se aplica'], { grupo: 'Seleção', porQue: 'Se faltar energia, o damper precisa ir para a posição segura (ex.: fechar em incêndio, abrir em alívio).' }),
      num('torqueNecessarioNm', 'Torque necessário', 'N·m', { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.funcao, eq.dimensoesMm)
  },
  {
    id: 'atuador', nome: 'Atuador', familia: 'controle', prefixo: 'AT', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('aplicacaoAtuador', 'Aplicação', ['Damper', 'Válvula'], { grupo: 'Seleção' }),
      num('torqueAtuadorNm', 'Torque do atuador', 'N·m', { grupo: 'Seleção' }),
      num('torqueExigidoNm', 'Torque exigido pelo damper/válvula', 'N·m', { grupo: 'Seleção', porQue: 'Atuador no limite de torque não fecha com o tempo (sujeira, desgaste). Referência: 20% de folga.' }),
      simnao('posicaoSeguranca', 'Existe posição de segurança?', { grupo: 'Seleção' }),
      simnao('retornoMola', 'Retorno por mola', { grupo: 'Seleção' }),
      lista('sinalControle', 'Sinal de controle', SINAIS, { grupo: 'Seleção' }),
      lista('tensaoAlimentacao', 'Alimentação', ['24 Vca', '24 Vcc', '220 Vca'], { grupo: 'Seleção' }),
      num('tempoCursoS', 'Tempo de curso', 's', { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.aplicacaoAtuador, com(eq.torqueAtuadorNm, 'N·m'), eq.sinalControle)
  },
  {
    id: 'pressostato', nome: 'Pressostato diferencial', familia: 'controle', prefixo: 'PS', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('aplicacaoPressostato', 'Aplicação', ['Filtro sujo', 'Ventilador em operação', 'Pressurização de escada', 'Sala limpa / cascata', 'Outro'], { grupo: 'Seleção' }),
      num('faixaMin', 'Faixa: mínimo', 'Pa', { grupo: 'Seleção' }),
      num('faixaMax', 'Faixa: máximo', 'Pa', { grupo: 'Seleção', porQue: 'O ponto de ajuste deve ficar no meio da faixa (30–70%). Nas pontas o instrumento é impreciso.' }),
      num('setpoint', 'Ponto de ajuste', 'Pa', { grupo: 'Seleção' }),
      lista('contato', 'Contato', CONTATOS, { grupo: 'Seleção' }),
      txt('grauProtecao', 'Grau de proteção (IP)', { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.aplicacaoPressostato, eq.faixaMin !== undefined && eq.faixaMax && `${eq.faixaMin}–${eq.faixaMax} Pa`)
  },
  {
    id: 'sensor_temperatura', nome: 'Sensor de temperatura', familia: 'controle', prefixo: 'ST', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('tipoSensor', 'Tipo', ['NTC 10k', 'PT100', 'PT1000', 'Ni1000', 'Transmissor 4-20 mA', 'Transmissor 0-10 V'], { grupo: 'Seleção' }),
      lista('local', 'Local', ['Ambiente', 'Duto', 'Imersão (água)', 'Externo'], { grupo: 'Seleção' }),
      num('faixaMinC', 'Faixa: mínimo', '°C', { grupo: 'Seleção' }),
      num('faixaMaxC', 'Faixa: máximo', '°C', { grupo: 'Seleção' }),
      num('precisaoC', 'Precisão', '°C', { grupo: 'Seleção' }),
      simnao('compativelControlador', 'Compatível com a entrada do controlador', { grupo: 'Seleção', porQue: 'Um PT1000 ligado numa entrada de NTC lê valores errados. O tipo precisa casar com o controlador da automação.' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.tipoSensor, eq.local)
  },
  {
    id: 'sensor_pressao', nome: 'Sensor diferencial de pressão', familia: 'controle', prefixo: 'SDP', temMotor: false,
    campos: [
      ...camposIdentificacao(),
      lista('meio', 'Meio', ['Ar', 'Água'], { grupo: 'Seleção' }),
      lista('unidadeFaixa', 'Unidade da faixa', ['Pa', 'kPa', 'bar'], { grupo: 'Seleção' }),
      num('faixaMin', 'Faixa: mínimo', '', { grupo: 'Seleção' }),
      num('faixaMax', 'Faixa: máximo', '', { grupo: 'Seleção', porQue: 'O valor de trabalho deve ficar no meio da faixa (30–70%) para boa precisão.' }),
      num('setpoint', 'Valor de trabalho / ajuste', '', { grupo: 'Seleção' }),
      lista('sinalSaida', 'Sinal de saída', SINAIS, { grupo: 'Seleção' }),
      num('precisaoPct', 'Precisão', '%', { grupo: 'Seleção' }),
      ...campoObservacoes()
    ],
    resumo: (eq) => juntar(eq.meio, eq.faixaMin !== undefined && eq.faixaMax && `${eq.faixaMin}–${eq.faixaMax} ${eq.unidadeFaixa || ''}`.trim())
  }
];

export const TIPOS = [...TIPOS_VENTILACAO, ...TIPOS_NOVOS];

export function tipoPorId(id) {
  return TIPOS.find((t) => t.id === id) || null;
}

export function tiposDaFamilia(familiaId) {
  return TIPOS.filter((t) => t.familia === familiaId);
}

export function resumoEquipamento(eq) {
  const t = tipoPorId(eq.typeId);
  try {
    return (t?.resumo && t.resumo(eq)) || '';
  } catch {
    return '';
  }
}

export function opcoesDoCampo(campo) {
  return (campo.opcoes || []).map((o) => (typeof o === 'string' ? { valor: o, rotulo: o } : o));
}
