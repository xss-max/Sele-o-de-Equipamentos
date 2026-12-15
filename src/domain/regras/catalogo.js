// CATÁLOGO DE REGRAS — primeira versão para revisão da engenharia Climapress.
//
// Cada regra tem:
//   nivel:      'bloqueio' (impede aprovar sem justificativa do Aprovador),
//               'alerta'   (exige justificativa escrita),
//               'dica'     (orientação, não trava nada)
//   fonte:      'norma' (exigência de norma/instrução técnica) ou 'bp' (boa prática)
//   status:     'a_validar' até o Murilo confirmar a norma/valor; depois 'validada'
//   porQue:     explicação didática mostrada ao usuário
//   referencia: de onde vem a exigência
//   aplica(eq, ctx):   quando a regra vale
//   verifica(eq, ctx): retorna null se está OK, ou a mensagem do problema
import { sistemaDe, num, ehTrifasico, razaoDensidadeAltitude, potenciaAbsorvida, exigenciaFumaca, ehVentilacao, temMotor, temCampo } from './contexto';
import { REGRAS_EQUIPAMENTOS } from './catalogoEquipamentos';

const SEMPRE = () => true;
const VENT = (eq) => ehVentilacao(eq);
const MOTOR = (eq) => temMotor(eq);
const vazio = (v) => v === '' || v === null || v === undefined;
const naoMarcado = (v) => v !== true;

const REGRAS_VENTILACAO_E_MOTOR = [
  // ---------------- Comuns a equipamentos com motor ----------------
  {
    id: 'motor.potencia',
    grupo: 'Motor e elétrica',
    titulo: 'Potência do motor x potência absorvida',
    nivel: 'bloqueio',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Regra Climapress: margem de 15–20% sobre a potência absorvida no ponto de operação',
    porQue: 'Se o motor for menor que a potência que o rotor absorve no ponto de operação, ele aquece e desarma. A potência correta vem da curva do fabricante, no ponto de vazão e pressão do projeto, não de estimativa.',
    aplica: (eq) => VENT(eq) && num(eq.flowRateM3h) > 0 && num(eq.staticPressureMmca) > 0,
    verifica: (eq) => {
      const motor = num(eq.motorPowerCv) || 0;
      const { cv } = potenciaAbsorvida(eq);
      if (motor < cv) return `Motor de ${motor} CV é menor que a potência absorvida (${cv} CV).`;
      return null;
    }
  },
  {
    id: 'motor.margem',
    grupo: 'Motor e elétrica',
    titulo: 'Margem do motor abaixo de 10%',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Regra Climapress: margem de 15–20%',
    porQue: 'Com margem pequena, qualquer aumento de perda de carga na obra (filtro sujo, duto diferente do projeto) leva o motor à sobrecarga.',
    aplica: (eq) => VENT(eq) && num(eq.flowRateM3h) > 0 && num(eq.staticPressureMmca) > 0,
    verifica: (eq) => {
      const motor = num(eq.motorPowerCv) || 0;
      const { cv } = potenciaAbsorvida(eq);
      if (cv > 0 && motor >= cv && motor < cv * 1.10) {
        return `Margem de ${Math.round((motor / cv - 1) * 100)}% sobre ${cv} CV absorvidos (recomendado 15–20%).`;
      }
      return null;
    }
  },
  {
    id: 'motor.curva_informada',
    grupo: 'Motor e elétrica',
    titulo: 'Potência absorvida da curva do fabricante',
    nivel: 'dica',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática de seleção',
    porQue: 'A estimativa do app usa rendimento fixo de 65%. Para conferir de verdade, informe a potência absorvida lida na curva ou no software do fabricante.',
    aplica: VENT,
    verifica: (eq) => (potenciaAbsorvida(eq).origem === 'estimativa' ? 'Potência absorvida ainda é estimada (rendimento 65%). Informe o valor da curva.' : null)
  },
  {
    id: 'motor.partida',
    grupo: 'Motor e elétrica',
    titulo: 'Partida direta em motor ≥ 5 CV',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática / exigências usuais das concessionárias',
    porQue: 'A partida direta puxa de 6 a 8 vezes a corrente nominal. Em motores a partir de 5 CV isso provoca queda de tensão na instalação e esforço mecânico na transmissão.',
    aplica: (eq) => MOTOR(eq) && (num(eq.motorPowerCv) || 0) >= 5,
    verifica: (eq) => (eq.starterType === 'Partida Direta' ? 'Use inversor, soft-starter ou estrela-triângulo.' : null)
  },
  {
    id: 'motor.ir3',
    grupo: 'Motor e elétrica',
    titulo: 'Motor trifásico com rendimento IR3',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'Regulamentação federal de eficiência de motores elétricos trifásicos (nível IR3)',
    porQue: 'Motores trifásicos de indução comercializados no Brasil precisam atender ao rendimento mínimo IR3. A proposta deve informar o nível.',
    aplica: (eq) => MOTOR(eq) && ehTrifasico(eq) && (temCampo(eq, 'motorIR3') || temCampo(eq, 'tipoMotor')),
    verifica: (eq) => {
      if (temCampo(eq, 'tipoMotor')) {
        if (!eq.tipoMotor) return 'Informe o tipo de motor (AC IR3/IR4 ou EC).';
        return eq.tipoMotor === 'AC IR2' ? 'Motor AC IR2 abaixo do mínimo IR3.' : null;
      }
      return eq.motorIR3 === false ? 'Motor informado como fora do nível IR3.' : eq.motorIR3 !== true ? 'Confirme que o motor é IR3 ou superior.' : null;
    }
  },
  {
    id: 'motor.nr12_protetor',
    grupo: 'Segurança de máquinas',
    titulo: 'Protetor de polias e correias',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NR-12 (proteção de transmissões de força)',
    porQue: 'Polias e correias expostas podem prender mãos e roupas durante a manutenção. A NR-12 exige proteção fixa.',
    aplica: (eq) => eq.coupling === 'Polias e Correias',
    verifica: (eq) => (!eq.hasBeltGuard ? 'Acoplamento por polias sem protetor de transmissão.' : null)
  },
  {
    id: 'motor.seccionadora',
    grupo: 'Segurança de máquinas',
    titulo: 'Chave seccionadora local para bloqueio',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NR-10 e NR-12 (bloqueio de energia na manutenção)',
    porQue: 'Quem faz manutenção precisa desligar e travar o equipamento junto dele, sem depender do quadro distante.',
    aplica: (eq) => MOTOR(eq) && temCampo(eq, 'chaveSeccionadoraLocal'),
    verifica: (eq) => (naoMarcado(eq.chaveSeccionadoraLocal) ? 'Prever chave seccionadora com cadeado junto ao equipamento.' : null)
  },
  {
    id: 'ar.altitude',
    grupo: 'Seleção aerodinâmica',
    titulo: 'Correção de densidade pela altitude',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática (atmosfera padrão)',
    porQue: 'Em altitude o ar é menos denso: o ventilador gera menos pressão e o motor absorve menos potência que no catálogo (nível do mar). A seleção precisa ser corrigida.',
    aplica: (eq, ctx) => VENT(eq) && (num(ctx.obra?.altitudeM) || 0) > 500,
    verifica: (eq, ctx) => {
      if (eq.correcaoAltitude === true) return null;
      const r = razaoDensidadeAltitude(ctx.obra.altitudeM);
      return `Obra a ${ctx.obra.altitudeM} m: densidade ${Math.round(r * 100)}% da padrão. Confirme que a seleção foi corrigida.`;
    }
  },
  {
    id: 'mec.isoladores',
    grupo: 'Instalação',
    titulo: 'Isoladores de vibração',
    nivel: 'dica',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática',
    porQue: 'Sem isoladores, a vibração do ventilador passa para a laje e vira ruído em outros pavimentos.',
    aplica: MOTOR,
    verifica: (eq) => (naoMarcado(eq.isoladoresVibracao) ? 'Avaliar coxins ou molas de isolamento.' : null)
  },

  // ---------------- Ventilação ----------------
  {
    id: 'vent.ponto_estavel',
    grupo: 'Seleção aerodinâmica',
    titulo: 'Ponto de operação na região estável da curva',
    nivel: 'bloqueio',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Curva do fabricante',
    porQue: 'À esquerda do pico de pressão da curva o ventilador fica instável (pulsação, ruído, vibração). O ponto de projeto deve ficar à direita do pico.',
    aplica: VENT,
    verifica: (eq) => (eq.pontoEstavelCurva === 'nao' ? 'Ponto de operação na região instável da curva.' : null)
  },
  {
    id: 'vent.ponto_estavel_confirmar',
    grupo: 'Seleção aerodinâmica',
    titulo: 'Confirmar posição do ponto na curva',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Curva do fabricante',
    porQue: 'Sem olhar a curva não dá para saber se o ventilador vai operar estável. Abra a curva do modelo e confira onde cai o ponto.',
    aplica: VENT,
    verifica: (eq) => (vazio(eq.pontoEstavelCurva) ? 'Informe se o ponto está à direita do pico de pressão.' : null)
  },
  {
    id: 'vent.rendimento',
    grupo: 'Seleção aerodinâmica',
    titulo: 'Rendimento próximo do máximo da curva',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática: até 10 pontos percentuais abaixo do rendimento máximo',
    porQue: 'Longe do rendimento máximo o ventilador gasta mais energia e faz mais ruído. Às vezes um tamanho acima ou abaixo resolve.',
    aplica: (eq) => VENT(eq) && num(eq.rendimentoPct) !== null && num(eq.rendimentoMaxPct) !== null,
    verifica: (eq) => {
      const dif = num(eq.rendimentoMaxPct) - num(eq.rendimentoPct);
      return dif > 10 ? `Rendimento ${eq.rendimentoPct}% está ${dif} pontos abaixo do máximo (${eq.rendimentoMaxPct}%).` : null;
    }
  },
  {
    id: 'vent.velocidade_descarga',
    grupo: 'Seleção aerodinâmica',
    titulo: 'Velocidade de descarga em conforto',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática: até 12 m/s em sistemas de conforto (folhas atuais usam 9–12 m/s)',
    porQue: 'Velocidade alta na boca do ventilador gera ruído e perda de carga na conexão com o duto.',
    aplica: (eq) => sistemaDe(eq) === 'conforto' && num(eq.velocidadeDescargaMs) !== null,
    verifica: (eq) => (num(eq.velocidadeDescargaMs) > 12 ? `Descarga a ${eq.velocidadeDescargaMs} m/s.` : null)
  },
  {
    id: 'vent.dados_folha',
    grupo: 'Folha de dados',
    titulo: 'Dados mínimos da folha de dados',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Folha de dados padrão Climapress',
    porQue: 'Sem temperatura de operação e velocidade de descarga o fornecedor seleciona outro equipamento e a comparação entre propostas fica impossível.',
    aplica: VENT,
    verifica: (eq) => {
      const falta = [];
      if (num(eq.temperaturaOperacaoC) === null) falta.push('temperatura de operação');
      if (num(eq.velocidadeDescargaMs) === null) falta.push('velocidade de descarga');
      return falta.length ? `Falta: ${falta.join(', ')}.` : null;
    }
  },
  {
    id: 'caixa.saque_filtro',
    grupo: 'Manutenção',
    titulo: 'Lado de saque do filtro',
    nivel: 'alerta',
    fonte: 'bp',
    status: 'a_validar',
    referencia: 'Boa prática de manutenção / PMOC (Lei 13.589/2018)',
    porQue: 'Se o filtro sai pelo lado encostado na parede, ninguém troca. Definir o lado de saque evita caixa instalada sem acesso.',
    aplica: (eq) => eq.typeId === 'caixa_ventilacao' && eq.filterType && eq.filterType !== 'Sem Filtro',
    verifica: (eq) => (vazio(eq.filterSaqueSide) ? 'Defina o lado de saque do filtro.' : null)
  },
  {
    id: 'caixa.filtro_ar_externo',
    grupo: 'Qualidade do ar',
    titulo: 'Filtragem do ar externo',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NBR 16401-3 (qualidade do ar interior); NBR 7256 em estabelecimentos de saúde',
    porQue: 'Ar externo insuflado sem filtro leva poeira e poluentes para dentro e suja serpentinas e dutos.',
    aplica: (eq) => VENT(eq) && /renovação|insuflamento/i.test(eq.application || ''),
    verifica: (eq) => (eq.filterType === 'Sem Filtro' || vazio(eq.filterType) ? 'Insuflamento de ar externo sem filtro.' : null)
  },
  {
    id: 'cozinha.antifaisca',
    grupo: 'Aplicações especiais',
    titulo: 'Exaustão de cozinha',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NBR 14518 (exaustão de cozinhas profissionais)',
    porQue: 'A gordura acumulada é inflamável. Avalie rotor anti-faísca, motor fora do fluxo de ar, dreno e porta de limpeza.',
    aplica: (eq) => sistemaDe(eq) === 'cozinha',
    verifica: (eq) => (!eq.isAntiSpark ? 'Avaliar rotor anti-faísca e motor fora do fluxo.' : null)
  },
  {
    id: 'classificada.ex',
    grupo: 'Aplicações especiais',
    titulo: 'Área com gases inflamáveis',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NR-10 (instalações em áreas classificadas)',
    porQue: 'Em atmosfera explosiva, um motor comum ou uma faísca do rotor pode causar explosão.',
    aplica: (eq) => sistemaDe(eq) === 'area_classificada',
    verifica: (eq) => (!eq.isExplosionProof || !eq.isAntiSpark ? 'Exige motor à prova de explosão e rotor anti-faísca.' : null)
  },

  // ---------------- Pressurização de escada ----------------
  {
    id: 'press.diferencial',
    grupo: 'Pressurização de escada',
    titulo: 'Diferencial de pressão da escada',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'NBR 14880; IT 13 (50 Pa em emergência, máximo 60 Pa)',
    porQue: 'Abaixo de 50 Pa a fumaça entra na escada; acima de 60 Pa as pessoas não conseguem abrir as portas corta-fogo.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao',
    verifica: (eq) => {
      const p = num(eq.pressaoEmergenciaPa);
      if (p === null) return 'Informe o diferencial de pressão em emergência (Pa).';
      if (p < 50) return `${p} Pa está abaixo do mínimo de 50 Pa.`;
      if (p > 60) return `${p} Pa está acima do máximo de 60 Pa.`;
      return null;
    }
  },
  {
    id: 'press.estagio1',
    grupo: 'Pressurização de escada',
    titulo: 'Primeiro estágio (sistema de 2 estágios)',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 13 (15 Pa no 1º estágio)',
    porQue: 'No sistema de dois estágios, a escada fica levemente pressurizada (15 Pa) o tempo todo e sobe para 50 Pa no alarme.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao' && String(eq.estagios) === '2',
    verifica: (eq) => (num(eq.pressaoEstagio1Pa) === null ? 'Informe a pressão do 1º estágio.' : null)
  },
  {
    id: 'press.velocidade_porta',
    grupo: 'Pressurização de escada',
    titulo: 'Velocidade do ar nas portas abertas',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 13 (mínimo 1,0 m/s nas portas consideradas abertas)',
    porQue: 'Com portas abertas na evacuação, só a velocidade do ar saindo da escada impede a fumaça de entrar.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao',
    verifica: (eq) => {
      const v = num(eq.velocidadePortaMs);
      if (v === null) return 'Informe a velocidade nas portas abertas (m/s).';
      return v < 1.0 ? `${v} m/s está abaixo do mínimo de 1,0 m/s.` : null;
    }
  },
  {
    id: 'press.reserva',
    grupo: 'Pressurização de escada',
    titulo: 'Ventilador reserva',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 13 (motoventiladores em duplicata, cada um ≥ 50% da vazão e 100% da pressão, ou N+1 com reversão automática)',
    porQue: 'Se o único ventilador falhar no incêndio, a escada enche de fumaça. Por isso a reserva é obrigatória.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao',
    verifica: (eq) => (vazio(eq.reserva) || eq.reserva === 'nao' ? 'Defina a reserva (duplicata ou N+1).' : null)
  },
  {
    id: 'press.alivio',
    grupo: 'Pressurização de escada',
    titulo: 'Alívio de sobrepressão',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 13 (registro de sobrepressão, damper motorizado com sensor ou inversor com controlador de pressão)',
    porQue: 'Com todas as portas fechadas a pressão sobe além de 60 Pa. É preciso aliviar o excesso para as portas continuarem abrindo.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao',
    verifica: (eq) => (vazio(eq.alivio) || eq.alivio === 'nenhum' ? 'Defina o meio de alívio de sobrepressão.' : null)
  },
  {
    id: 'press.filtro_gerador',
    grupo: 'Pressurização de escada',
    titulo: 'Filtro metálico e alimentação por gerador',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 13 (filtro metálico lavável na tomada de ar; gerador com autonomia mínima de 4 h)',
    porQue: 'O filtro protege o ventilador sem virar combustível; o gerador mantém o sistema funcionando se a energia cair no incêndio.',
    aplica: (eq) => sistemaDe(eq) === 'pressurizacao',
    verifica: (eq) => {
      const falta = [];
      if (naoMarcado(eq.filtroMetalicoLavavel)) falta.push('filtro metálico lavável');
      if (naoMarcado(eq.alimentacaoGerador)) falta.push('alimentação por gerador');
      return falta.length ? `Confirmar: ${falta.join(' e ')}.` : null;
    }
  },

  // ---------------- Extração de fumaça ----------------
  {
    id: 'fumaca.temperatura',
    grupo: 'Controle de fumaça',
    titulo: 'Resistência à temperatura (extração de fumaça)',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 2 (base CBPMESP; texto CBMRS 2025, item 7.2.8.1): 300 °C sem chuveiros ou 70 °C com chuveiros, mínimo 90 min; prevalece a exigência do projeto se for maior',
    porQue: 'No incêndio o ventilador recebe fumaça quente. Se motor ou rotor falharem antes do tempo, a rota de fuga enche de fumaça. O certificado do fabricante (ex.: F200, F300, F400) precisa acompanhar a proposta.',
    aplica: (eq) => sistemaDe(eq) === 'extracao_fumaca',
    verifica: (eq, ctx) => {
      const ex = exigenciaFumaca(eq, ctx.obra);
      const t = num(eq.resistenciaTempC);
      const m = num(eq.resistenciaTempoMin);
      if (t === null || m === null) return `Informe a classe de temperatura do ventilador. Exigido: ${ex.tempC} °C por ${ex.tempoMin} min.`;
      if (t < ex.tempC || m < ex.tempoMin) return `Ventilador ${t} °C / ${m} min não atende ao exigido ${ex.tempC} °C / ${ex.tempoMin} min.`;
      return null;
    }
  },
  {
    id: 'fumaca.chuveiros_obra',
    grupo: 'Controle de fumaça',
    titulo: 'Obra com ou sem chuveiros automáticos',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 (a temperatura de cálculo depende dos chuveiros automáticos)',
    porQue: 'A exigência muda de 70 °C para 300 °C conforme a obra tenha ou não chuveiros. Sem essa informação o app assume o caso mais severo (300 °C).',
    aplica: (eq, ctx) => sistemaDe(eq) === 'extracao_fumaca' && !ctx.obra?.possuiChuveiros,
    verifica: () => 'Informe no cadastro da obra se há chuveiros automáticos.'
  },
  {
    id: 'fumaca.certificado',
    grupo: 'Controle de fumaça',
    titulo: 'Certificado de resistência térmica',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 2, item 7.2.8',
    porQue: 'Sem certificado de ensaio não há como provar ao Corpo de Bombeiros que o ventilador resiste.',
    aplica: (eq) => sistemaDe(eq) === 'extracao_fumaca',
    verifica: (eq) => (naoMarcado(eq.certificadoTemperatura) ? 'Exigir certificado de ensaio na proposta.' : null)
  },
  {
    id: 'fumaca.vazamento',
    grupo: 'Controle de fumaça',
    titulo: 'Coeficiente de vazamento de 25%',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 5, item 11.16.2',
    porQue: 'Dutos e dampers vazam. A vazão de seleção do ventilador precisa incluir 25% sobre a vazão de extração.',
    aplica: (eq) => sistemaDe(eq) === 'extracao_fumaca',
    verifica: (eq) => (naoMarcado(eq.vazaoIncluiVazamento) ? 'Confirme que a vazão inclui 25% de vazamento.' : null)
  },
  {
    id: 'fumaca.reserva',
    grupo: 'Controle de fumaça',
    titulo: 'Reserva N+1',
    nivel: 'bloqueio',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 2, item 7.2.8.4 (área > 1.600 m² ou mais de uma zona de fumaça)',
    porQue: 'Em áreas grandes ou com várias zonas, a falha de um ventilador deixa uma zona sem extração. A reserva com reversão automática cobre isso.',
    aplica: (eq) => sistemaDe(eq) === 'extracao_fumaca' && eq.exigeReservaFumaca === true,
    verifica: (eq) => (vazio(eq.reserva) || eq.reserva === 'nao' ? 'Área exige reserva N+1 com reversão automática.' : null)
  },
  {
    id: 'fumaca.protecao_termica',
    grupo: 'Controle de fumaça',
    titulo: 'Proteção térmica em emergência',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 2, item 7.2.3.2 (circuitos para as maiores sobrecargas)',
    porQue: 'No incêndio o ventilador deve trabalhar até o fim, mesmo sobrecarregado. A proteção térmica não pode desligá-lo nesse modo.',
    aplica: (eq) => sistemaDe(eq) === 'extracao_fumaca',
    verifica: (eq) => (naoMarcado(eq.protecaoTermicaInibida) ? 'Confirme que a proteção térmica não desliga o motor em emergência.' : null)
  },
  {
    id: 'fumaca.insuflacao_velocidade',
    grupo: 'Controle de fumaça',
    titulo: 'Velocidade na insuflação de compensação',
    nivel: 'alerta',
    fonte: 'norma',
    status: 'a_validar',
    referencia: 'IT 15 Parte 5, item 11.22.1 (máximo 5 m/s; vazão da ordem de 60% da extração)',
    porQue: 'Ar entrando rápido demais mistura a camada de fumaça e a traz para baixo, onde estão as pessoas.',
    aplica: (eq) => sistemaDe(eq) === 'insuflacao_fumaca',
    verifica: (eq) => {
      const v = num(eq.velocidadeInsuflacaoMs);
      if (v === null) return 'Informe a velocidade nas aberturas de insuflação.';
      return v > 5 ? `${v} m/s acima do máximo de 5 m/s.` : null;
    }
  }
];

export const REGRAS = [...REGRAS_VENTILACAO_E_MOTOR, ...REGRAS_EQUIPAMENTOS];
