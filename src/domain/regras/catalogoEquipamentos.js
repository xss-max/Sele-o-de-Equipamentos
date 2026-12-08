// Regras dos demais equipamentos (água gelada, ar, salas limpas, controle).
// Primeira versão para revisão da engenharia: todas com status "a validar".
import { num } from './contexto';

const vazio = (v) => v === '' || v === null || v === undefined;
const marcado = (v) => v === true;
const de = (...ids) => (eq) => ids.includes(eq.typeId);

function r(def) {
  return { status: 'a_validar', ...def };
}

// Ponto de ajuste no meio da faixa (30–70%)
function verificaFaixa(eq) {
  const min = num(eq.faixaMin), max = num(eq.faixaMax), sp = num(eq.setpoint);
  if (min === null || max === null || sp === null || max <= min) return 'Informe faixa e ponto de ajuste.';
  const pos = (sp - min) / (max - min);
  return pos < 0.3 || pos > 0.7 ? `Ponto de ajuste em ${Math.round(pos * 100)}% da faixa (ideal 30–70%).` : null;
}

export const REGRAS_EQUIPAMENTOS = [
  // ---------- Motor (equipamentos não-ventilação) ----------
  r({
    id: 'motor.potencia_curva', grupo: 'Motor e elétrica', titulo: 'Potência do motor x potência absorvida', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Regra Climapress: margem de 15–20% sobre a potência absorvida',
    porQue: 'Motor menor que a potência absorvida no ponto de operação aquece e desarma.',
    aplica: (eq) => de('bomba', 'torre', 'fancoil', 'ahu')(eq) && num(eq.potenciaAbsorvidaCv) > 0,
    verifica: (eq) => {
      const m = num(eq.motorPowerCv) || 0, a = num(eq.potenciaAbsorvidaCv);
      if (m < a) return `Motor de ${m} CV menor que ${a} CV absorvidos.`;
      if (m < a * 1.1) return `Margem de ${Math.round((m / a - 1) * 100)}% (recomendado 15–20%).`;
      return null;
    }
  }),

  // ---------- Refrigerante ----------
  r({
    id: 'refrig.hcfc', grupo: 'Refrigeração', titulo: 'Fluido refrigerante HCFC', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'Programa Brasileiro de Eliminação dos HCFCs (Protocolo de Montreal)',
    porQue: 'O R-22 está em eliminação: equipamento novo com ele fica sem gás para manutenção e fora da legislação.',
    aplica: de('chiller', 'split', 'vrf', 'desumidificador'),
    verifica: (eq) => (eq.fluidoRefrigerante === 'R-22' ? 'R-22 não deve ser especificado em equipamento novo.' : null)
  }),

  // ---------- Chiller ----------
  r({
    id: 'ch.condicoes', grupo: 'Chiller', titulo: 'Capacidade nas condições do projeto', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 16401-1 (condições de projeto)',
    porQue: 'A capacidade de catálogo vale numa condição padrão. Sem as temperaturas do projeto, o chiller pode entregar menos na obra e as propostas não são comparáveis.',
    aplica: de('chiller'),
    verifica: (eq) => {
      const falta = [];
      if (num(eq.tempAguaEntradaC) === null) falta.push('entrada de água gelada');
      if (num(eq.tempAguaSaidaC) === null) falta.push('saída de água gelada');
      if (eq.condensacao === 'Ar' && num(eq.tempExternaProjetoC) === null) falta.push('ar externo de projeto');
      if (eq.condensacao === 'Água' && num(eq.tempAguaCondEntradaC) === null) falta.push('entrada da água de condensação');
      return falta.length ? `Falta: ${falta.join(', ')}.` : null;
    }
  }),
  r({
    id: 'ch.deltat', grupo: 'Chiller', titulo: 'Diferença de temperatura da água gelada', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: ΔT de 5 a 6 °C (faixa aceita 4–7 °C)',
    porQue: 'ΔT pequeno exige muita vazão (bombas e tubos maiores); ΔT grande pode sair da faixa do evaporador.',
    aplica: (eq) => de('chiller')(eq) && num(eq.tempAguaEntradaC) !== null && num(eq.tempAguaSaidaC) !== null,
    verifica: (eq) => {
      const dt = num(eq.tempAguaEntradaC) - num(eq.tempAguaSaidaC);
      return dt < 4 || dt > 7 ? `ΔT de ${dt.toFixed(1)} °C.` : null;
    }
  }),
  r({
    id: 'ch.iplv', grupo: 'Chiller', titulo: 'Eficiência em carga parcial', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática (IPLV/NPLV)',
    porQue: 'Sem a eficiência em carga parcial não dá para comparar o consumo de energia entre propostas.',
    aplica: de('chiller'),
    verifica: (eq) => (num(eq.iplv) === null ? 'Informe o IPLV/NPLV.' : null)
  }),
  r({
    id: 'ch.chave_fluxo', grupo: 'Chiller', titulo: 'Chave de fluxo intertravada', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Exigência dos fabricantes de chiller',
    porQue: 'Sem vazão de água o evaporador congela e rompe.',
    aplica: de('chiller'),
    verifica: (eq) => (!marcado(eq.chaveFluxo) ? 'Prever chave de fluxo intertravada.' : null)
  }),

  // ---------- Bomba ----------
  r({
    id: 'bomba.bep', grupo: 'Bomba', titulo: 'Ponto de operação perto do BEP', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: 70% a 120% da vazão de melhor rendimento',
    porQue: 'Longe do BEP a bomba vibra, aquece e desgasta selo e rolamentos.',
    aplica: (eq) => de('bomba')(eq) && num(eq.vazaoBepM3h) > 0 && num(eq.vazaoM3h) > 0,
    verifica: (eq) => {
      const f = num(eq.vazaoM3h) / num(eq.vazaoBepM3h);
      return f < 0.7 || f > 1.2 ? `Operando a ${Math.round(f * 100)}% da vazão do BEP.` : null;
    }
  }),
  r({
    id: 'bomba.npsh', grupo: 'Bomba', titulo: 'NPSH disponível x requerido', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Boa prática: NPSHd ≥ NPSHr + maior entre 1 m e 20%',
    porQue: 'Sem folga de NPSH a água ferve na sucção (cavitação) e destrói o rotor.',
    aplica: de('bomba'),
    verifica: (eq) => {
      const d = num(eq.npshDisponivelM), q = num(eq.npshRequeridoM);
      if (d === null || q === null) return 'Informe NPSH disponível e requerido.';
      const exigido = q + Math.max(1, 0.2 * q);
      return d < exigido ? `NPSH disponível ${d} m < ${exigido.toFixed(1)} m exigidos.` : null;
    }
  }),
  r({
    id: 'bomba.rotor', grupo: 'Bomba', titulo: 'Folga no diâmetro do rotor', nivel: 'dica', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Rotor no diâmetro máximo ou mínimo da carcaça não deixa margem para ajustar a vazão na obra.',
    aplica: (eq) => de('bomba')(eq) && num(eq.diametroRotorMm) !== null,
    verifica: (eq) => {
      const d = num(eq.diametroRotorMm);
      if (num(eq.diametroRotorMaxMm) !== null && d >= num(eq.diametroRotorMaxMm)) return 'Rotor no diâmetro máximo.';
      if (num(eq.diametroRotorMinMm) !== null && d <= num(eq.diametroRotorMinMm)) return 'Rotor no diâmetro mínimo.';
      return null;
    }
  }),
  r({
    id: 'bomba.fim_curva', grupo: 'Bomba', titulo: 'Motor no fim da curva', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática (motor não sobrecarregável)',
    porQue: 'Se o sistema tiver menos perda que o calculado, a bomba vai para a direita da curva e a potência sobe.',
    aplica: (eq) => de('bomba')(eq) && num(eq.potenciaFimCurvaCv) !== null,
    verifica: (eq) => (num(eq.potenciaFimCurvaCv) > (num(eq.motorPowerCv) || 0) ? `Fim de curva pede ${eq.potenciaFimCurvaCv} CV.` : null)
  }),
  r({
    id: 'bomba.classe_pressao', grupo: 'Bomba', titulo: 'Classe de pressão', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Carcaça e selo precisam suportar a pressão estática do prédio somada à da bomba.',
    aplica: (eq) => de('bomba')(eq) && num(eq.pressaoMaxSistemaBar) !== null,
    verifica: (eq) => {
      const c = num(eq.classePressaoBar);
      if (c === null) return 'Informe a classe de pressão da bomba.';
      return c < num(eq.pressaoMaxSistemaBar) ? `Classe ${c} bar < ${eq.pressaoMaxSistemaBar} bar do sistema.` : null;
    }
  }),
  r({
    id: 'bomba.reserva', grupo: 'Bomba', titulo: 'Bomba reserva', nivel: 'dica', fonte: 'bp',
    referencia: 'Boa prática; NBR 7256 em estabelecimentos de saúde',
    porQue: 'Em sistemas críticos (hospital, data center) a falha de uma bomba para a climatização inteira.',
    aplica: de('bomba'),
    verifica: (eq) => (eq.reserva === 'Sem reserva' || vazio(eq.reserva) ? 'Avaliar bomba reserva.' : null)
  }),

  // ---------- Torre ----------
  r({
    id: 'torre.approach', grupo: 'Torre', titulo: 'Approach sobre o bulbo úmido', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: approach ≥ 2,8 °C; bulbo úmido de projeto pela NBR 16401-1',
    porQue: 'Quanto mais perto do bulbo úmido, maior e mais cara a torre. Abaixo de 2,8 °C o custo dispara.',
    aplica: (eq) => de('torre')(eq) && num(eq.tempSaidaC) !== null && num(eq.bulboUmidoC) !== null,
    verifica: (eq) => {
      const a = num(eq.tempSaidaC) - num(eq.bulboUmidoC);
      return a < 2.8 ? `Approach de ${a.toFixed(1)} °C.` : null;
    }
  }),
  r({
    id: 'torre.legionella', grupo: 'Torre', titulo: 'Controle de Legionella', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Boa prática; PMOC (Lei 13.589/2018)',
    porQue: 'Torres mal cuidadas espalham Legionella pelas gotas arrastadas.',
    aplica: de('torre'),
    verifica: (eq) => (!marcado(eq.eliminadorGotas) || !marcado(eq.tratamentoAgua) ? 'Exigir eliminador de gotas e tratamento de água.' : null)
  }),

  // ---------- Trocador ----------
  r({
    id: 'tc.perda', grupo: 'Trocador', titulo: 'Perda de carga do trocador', nivel: 'alerta', fonte: 'bp',
    referencia: 'Projeto hidráulico',
    porQue: 'Perda maior que a prevista obriga a trocar as bombas.',
    aplica: (eq) => de('trocador')(eq) && num(eq.perdaMaxPermitidaKpa) !== null,
    verifica: (eq) => {
      const max = num(eq.perdaMaxPermitidaKpa);
      const p1 = num(eq.perdaPrimarioKpa) || 0, p2 = num(eq.perdaSecundarioKpa) || 0;
      return p1 > max || p2 > max ? `Perda acima de ${max} kPa.` : null;
    }
  }),
  r({
    id: 'tc.nr13', grupo: 'Trocador', titulo: 'Enquadramento na NR-13', nivel: 'alerta', fonte: 'norma',
    referencia: 'NR-13 (vasos de pressão)',
    porQue: 'Vaso enquadrado na NR-13 exige prontuário, placa e inspeções periódicas.',
    aplica: de('trocador'),
    verifica: (eq) => (!marcado(eq.nr13Verificado) ? 'Verificar enquadramento na NR-13.' : null)
  }),

  // ---------- Válvula ----------
  r({
    id: 'vm.autoridade', grupo: 'Válvula motorizada', titulo: 'Autoridade da válvula', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: autoridade ≥ 0,5',
    porQue: 'Com autoridade baixa a válvula controla mal (oscila entre quase aberta e quase fechada).',
    aplica: (eq) => de('valvula_motorizada')(eq) && num(eq.autoridade) !== null,
    verifica: (eq) => (num(eq.autoridade) < 0.5 ? `Autoridade ${eq.autoridade}.` : null)
  }),
  r({
    id: 'vm.fechamento', grupo: 'Válvula motorizada', titulo: 'Pressão de fechamento', nivel: 'alerta', fonte: 'bp',
    referencia: 'Catálogo do fabricante',
    porQue: 'Se o atuador não vencer a pressão diferencial, a válvula não fecha.',
    aplica: (eq) => de('valvula_motorizada')(eq) && num(eq.pressaoDiferencialBombaKpa) !== null,
    verifica: (eq) => (num(eq.pressaoFechamentoKpa) === null || num(eq.pressaoFechamentoKpa) < num(eq.pressaoDiferencialBombaKpa) ? 'Pressão de fechamento menor que a diferencial do sistema.' : null)
  }),
  r({
    id: 'vm.mola', grupo: 'Válvula motorizada', titulo: 'Retorno por mola', nivel: 'dica', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Onde a posição em falha importa (ex.: proteção contra congelamento), use retorno por mola.',
    aplica: de('valvula_motorizada'),
    verifica: (eq) => (!marcado(eq.retornoMola) ? 'Avaliar retorno por mola.' : null)
  }),

  // ---------- Purgador / chave de fluxo / transmissor ----------
  r({
    id: 'pa.instalacao', grupo: 'Purgador', titulo: 'Instalação do purgador', nivel: 'dica', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Purgador fora dos pontos altos não tira o ar; sem válvula de bloqueio a troca exige drenar a rede.',
    aplica: de('purgador'),
    verifica: (eq) => (!marcado(eq.localPontoAlto) || !marcado(eq.valvulaBloqueio) ? 'Instalar nos pontos altos com válvula de bloqueio.' : null)
  }),
  r({
    id: 'cf.ajuste', grupo: 'Chave de fluxo', titulo: 'Ajuste da chave de fluxo', nivel: 'alerta', fonte: 'bp',
    referencia: 'Manual do fabricante do chiller',
    porQue: 'A chave precisa desligar o chiller antes da vazão cair abaixo da mínima.',
    aplica: de('chave_fluxo'),
    verifica: (eq) => {
      if (!marcado(eq.palhetaCompativel)) return 'Confirme palheta compatível com o diâmetro.';
      if (num(eq.ajusteVazaoM3h) !== null && num(eq.vazaoMinimaChillerM3h) !== null && num(eq.ajusteVazaoM3h) < num(eq.vazaoMinimaChillerM3h)) return 'Ajuste abaixo da vazão mínima do chiller.';
      return null;
    }
  }),
  r({
    id: 'tv.trechos', grupo: 'Transmissor de vazão', titulo: 'Trechos retos', nivel: 'alerta', fonte: 'bp',
    referencia: 'Fabricante (referência 10D a montante / 5D a jusante)',
    porQue: 'Sem trecho reto suficiente a medição erra.',
    aplica: de('transmissor_vazao'),
    verifica: (eq) => {
      const m = num(eq.trechoRetoMontanteD), j = num(eq.trechoRetoJusanteD);
      if (m === null || j === null) return 'Informe os trechos retos disponíveis.';
      return m < 10 || j < 5 ? `Trechos de ${m}D / ${j}D.` : null;
    }
  }),
  r({
    id: 'tv.faixa', grupo: 'Transmissor de vazão', titulo: 'Vazão dentro da faixa', nivel: 'alerta', fonte: 'bp',
    referencia: 'Fabricante',
    porQue: 'Fora da faixa do medidor a leitura não vale.',
    aplica: (eq) => de('transmissor_vazao')(eq) && num(eq.vazaoProjetoM3h) !== null && num(eq.faixaMaxM3h) !== null,
    verifica: (eq) => {
      const v = num(eq.vazaoProjetoM3h);
      return v > num(eq.faixaMaxM3h) || v < (num(eq.faixaMinM3h) || 0) ? 'Vazão de projeto fora da faixa.' : null;
    }
  }),

  // ---------- Fancoil / AHU ----------
  r({
    id: 'ar.condicoes', grupo: 'Fancoil / AHU', titulo: 'Capacidade nas condições reais de entrada', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 16401-1',
    porQue: 'A capacidade depende do ar que entra (retorno + ar externo). Sem bulbo seco e úmido de entrada a seleção não é verificável.',
    aplica: de('fancoil', 'ahu'),
    verifica: (eq) => (num(eq.tempArEntradaBsC) === null || num(eq.tempArEntradaBuC) === null ? 'Informe bulbo seco e úmido do ar de entrada.' : null)
  }),
  r({
    id: 'ar.velocidade_face', grupo: 'Fancoil / AHU', titulo: 'Velocidade de face na serpentina', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: até 2,5 m/s',
    porQue: 'Acima disso o ar arrasta condensado para o duto (umidade e mofo).',
    aplica: (eq) => de('fancoil', 'ahu')(eq) && num(eq.velocidadeFaceMs) !== null,
    verifica: (eq) => (num(eq.velocidadeFaceMs) > 2.5 ? `${eq.velocidadeFaceMs} m/s na serpentina.` : null)
  }),
  r({
    id: 'ar.ar_externo', grupo: 'Fancoil / AHU', titulo: 'Vazão mínima de ar externo', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 16401-3; NBR 7256 em saúde',
    porQue: 'Ar externo abaixo do mínimo acumula CO₂ e contaminantes.',
    aplica: (eq) => de('fancoil', 'ahu')(eq) && num(eq.vazaoArExternoMinM3h) !== null,
    verifica: (eq) => ((num(eq.vazaoArExternoM3h) || 0) < num(eq.vazaoArExternoMinM3h) ? `Ar externo ${eq.vazaoArExternoM3h || 0} < ${eq.vazaoArExternoMinM3h} m³/h.` : null)
  }),
  r({
    id: 'ar.filtragem', grupo: 'Fancoil / AHU', titulo: 'Filtragem', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 16401-3; NBR 7256 em saúde',
    porQue: 'A classe de filtragem mínima depende do uso do ambiente.',
    aplica: de('fancoil', 'ahu'),
    verifica: (eq) => {
      if (eq.filtragem === 'Sem filtro' || vazio(eq.filtragem)) return 'Defina a filtragem.';
      if (vazio(eq.filtragemExigida)) return 'Informe a filtragem exigida para o uso, para conferência.';
      return null;
    }
  }),
  r({
    id: 'ar.pressao_externa', grupo: 'Fancoil / AHU', titulo: 'Pressão externa x perda dos dutos', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Projeto de dutos',
    porQue: 'Se o equipamento não vencer a perda dos dutos, a vazão não chega aos ambientes.',
    aplica: (eq) => de('fancoil', 'ahu')(eq) && num(eq.perdaDutosMmca) !== null,
    verifica: (eq) => ((num(eq.pressaoEstaticaExternaMmca) || 0) < num(eq.perdaDutosMmca) ? 'Pressão externa disponível menor que a perda dos dutos.' : null)
  }),
  r({
    id: 'ar.bandeja', grupo: 'Fancoil / AHU', titulo: 'Bandeja e sifão', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática; PMOC',
    porQue: 'Bandeja que enferruja ou sem sifão correto acumula água parada e transborda.',
    aplica: de('fancoil', 'ahu'),
    verifica: (eq) => (!marcado(eq.bandejaInox) || !marcado(eq.sifao) ? 'Exigir bandeja inox e sifão dimensionado.' : null)
  }),

  // ---------- Split / VRF ----------
  r({
    id: 'dhu.condicoes', grupo: 'Desumidificador', titulo: 'Capacidade nas condições do projeto', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: capacidade declarada na condição de entrada do projeto',
    porQue: 'A remoção de umidade varia muito com a temperatura e a umidade de entrada; sem elas as propostas não são comparáveis.',
    aplica: de('desumidificador'),
    verifica: (eq) => (num(eq.entradaTbsC) === null || num(eq.entradaUrPct) === null ? 'Informe bulbo seco e umidade relativa do ar de entrada.' : null)
  }),
  r({
    id: 'dhu.tecnologia', grupo: 'Desumidificador', titulo: 'Tecnologia x ponto de orvalho', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: refrigeração até ~10 °C de ponto de orvalho; abaixo, dessecante',
    porQue: 'Abaixo de cerca de 10 °C de ponto de orvalho a serpentina congela; a solução usual é rotor dessecante.',
    aplica: (eq) => de('desumidificador')(eq) && String(eq.tecnologiaDhu || '').startsWith('Refrigeração') && num(eq.saidaPontoOrvalhoC) !== null,
    verifica: (eq) => (num(eq.saidaPontoOrvalhoC) < 10 ? `Ponto de orvalho de saída ${eq.saidaPontoOrvalhoC} °C é baixo para desumidificação por refrigeração. Avaliar dessecante.` : null)
  }),
  r({
    id: 'dhu.reativacao', grupo: 'Desumidificador', titulo: 'Reativação do dessecante', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Boa prática: fonte de reativação definida e ar descarregado para o exterior',
    porQue: 'Sem fonte de calor definida não há como instalar; ar de reativação devolvido ao prédio traz de volta a umidade retirada.',
    aplica: (eq) => de('desumidificador')(eq) && /Dessecante|Híbrido/.test(String(eq.tecnologiaDhu || '')),
    verifica: (eq) => {
      const f = [];
      if (!eq.reativacao || eq.reativacao === 'Não se aplica') f.push('defina a fonte de reativação');
      if (eq.dutoReativacaoExterno !== true) f.push('confirme a descarga do ar de reativação para fora');
      return f.length ? `Dessecante: ${f.join(' e ')}.` : null;
    }
  }),
  r({
    id: 'rf.tubulacao', grupo: 'Split / VRF', titulo: 'Limites de tubulação', nivel: 'alerta', fonte: 'bp',
    referencia: 'Manual do fabricante',
    porQue: 'Fora dos limites de comprimento e desnível o óleo não retorna ao compressor e a capacidade cai.',
    aplica: de('split', 'vrf'),
    verifica: (eq) => {
      if (num(eq.comprimentoMaxFabricanteM) !== null && num(eq.comprimentoTubulacaoM) > num(eq.comprimentoMaxFabricanteM)) return 'Comprimento acima do limite do fabricante.';
      if (num(eq.desnivelMaxFabricanteM) !== null && num(eq.desnivelM) > num(eq.desnivelMaxFabricanteM)) return 'Desnível acima do limite do fabricante.';
      return null;
    }
  }),
  r({
    id: 'vrf.combinacao', grupo: 'Split / VRF', titulo: 'Taxa de combinação', nivel: 'alerta', fonte: 'bp',
    referencia: 'Manual do fabricante',
    porQue: 'Fora da faixa o sistema perde controle ou capacidade.',
    aplica: (eq) => de('vrf')(eq) && num(eq.taxaCombinacaoPct) !== null,
    verifica: (eq) => {
      const t = num(eq.taxaCombinacaoPct);
      const min = num(eq.taxaMinPct) ?? 50, max = num(eq.taxaMaxPct) ?? 130;
      return t < min || t > max ? `Taxa de ${t}% fora de ${min}–${max}%.` : null;
    }
  }),
  r({
    id: 'vrf.concentracao', grupo: 'Split / VRF', titulo: 'Concentração de refrigerante no menor ambiente', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'ISO 5149 (limite prático R-410A: 0,44 kg/m³)',
    porQue: 'Num vazamento, todo o refrigerante pode ir para o menor ambiente; acima do limite há risco de asfixia.',
    aplica: (eq) => de('vrf')(eq) && eq.fluidoRefrigerante === 'R-410A' && num(eq.cargaRefrigeranteKg) !== null && num(eq.volumeMenorAmbienteM3) > 0,
    verifica: (eq) => {
      const c = num(eq.cargaRefrigeranteKg) / num(eq.volumeMenorAmbienteM3);
      return c > 0.44 ? `${c.toFixed(2)} kg/m³ acima de 0,44 kg/m³.` : null;
    }
  }),
  r({
    id: 'split.inmetro', grupo: 'Split / VRF', titulo: 'Selo Inmetro', nivel: 'alerta', fonte: 'norma',
    referencia: 'Programa Brasileiro de Etiquetagem (Inmetro)',
    porQue: 'Splits vendidos no Brasil precisam do selo de eficiência vigente.',
    aplica: de('split'),
    verifica: (eq) => (vazio(eq.seloInmetro) || eq.seloInmetro === 'Sem selo' ? 'Exigir selo Inmetro vigente.' : null)
  }),

  // ---------- Difusor / cortina / coifa / UV ----------
  r({
    id: 'df.ruido', grupo: 'Difusor', titulo: 'Ruído do difusor', nivel: 'alerta', fonte: 'norma',
    referencia: 'NBR 10152 (níveis de ruído por ambiente)',
    porQue: 'Difusor acima do NC do ambiente incomoda e não se corrige depois.',
    aplica: (eq) => de('difusor')(eq) && num(eq.ncProjeto) !== null && num(eq.ncLimite) !== null,
    verifica: (eq) => (num(eq.ncProjeto) > num(eq.ncLimite) ? `NC ${eq.ncProjeto} > NC ${eq.ncLimite}.` : null)
  }),
  r({
    id: 'df.alcance', grupo: 'Difusor', titulo: 'Alcance x distância disponível', nivel: 'alerta', fonte: 'bp',
    referencia: 'Catálogo do fabricante',
    porQue: 'Alcance maior que a distância joga o jato frio nas pessoas ou bate na parede e desce.',
    aplica: (eq) => de('difusor')(eq) && num(eq.alcanceM) !== null && num(eq.distanciaAlvoM) !== null,
    verifica: (eq) => (num(eq.alcanceM) > num(eq.distanciaAlvoM) ? 'Alcance maior que a distância disponível.' : null)
  }),
  r({
    id: 'ca.largura', grupo: 'Cortina de ar', titulo: 'Largura e altura da cortina', nivel: 'alerta', fonte: 'bp',
    referencia: 'Catálogo do fabricante',
    porQue: 'Cortina mais estreita que o vão ou acima da altura máxima não forma a barreira de ar.',
    aplica: de('cortina_ar'),
    verifica: (eq) => {
      if (num(eq.larguraCortinaM) !== null && num(eq.larguraVaoM) !== null && num(eq.larguraCortinaM) < num(eq.larguraVaoM)) return 'Cortina mais estreita que o vão.';
      if (num(eq.alturaMaxFabricanteM) !== null && num(eq.alturaInstalacaoM) > num(eq.alturaMaxFabricanteM)) return 'Altura acima do máximo do fabricante.';
      return null;
    }
  }),
  r({
    id: 'co.filtro', grupo: 'Coifa', titulo: 'Filtro de gordura', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 14518',
    porQue: 'Filtro de tela ou ausência de filtro acumula gordura no duto e causa incêndio.',
    aplica: de('coifa'),
    verifica: (eq) => (!['Chicana (inercial)', 'Labirinto'].includes(eq.filtroGordura) ? 'Exigir filtro inercial (chicana ou labirinto).' : null)
  }),
  r({
    id: 'co.supressao', grupo: 'Coifa', titulo: 'Sistema de supressão', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'NBR 14518',
    porQue: 'Onde exigido, o sistema de supressão apaga o fogo na coifa antes de ele entrar no duto.',
    aplica: (eq) => de('coifa')(eq) && marcado(eq.supressaoExigida),
    verifica: (eq) => (!marcado(eq.supressaoIncendio) ? 'Supressão exigida e não prevista.' : null)
  }),
  r({
    id: 'co.balanco', grupo: 'Coifa', titulo: 'Balanço sobre a cocção', nivel: 'dica', fonte: 'norma',
    referencia: 'NBR 14518',
    porQue: 'A coifa precisa ultrapassar os equipamentos para capturar a fumaça.',
    aplica: de('coifa'),
    verifica: (eq) => (num(eq.balancoCm) === null ? 'Informe o balanço sobre os equipamentos.' : null)
  }),
  r({
    id: 'uv.seguranca', grupo: 'Lâmpada UV', titulo: 'Segurança da lâmpada UV-C', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'UV-C queima pele e olhos, e lâmpadas com ozônio irritam os ocupantes.',
    aplica: de('lampada_uv'),
    verifica: (eq) => {
      const falta = [];
      if (!marcado(eq.semOzonio)) falta.push('lâmpada sem ozônio');
      if (!marcado(eq.intertravamentoPorta)) falta.push('intertravamento com a porta');
      return falta.length ? `Confirmar: ${falta.join(' e ')}.` : null;
    }
  }),

  // ---------- Salas limpas ----------
  r({
    id: 'ff.classe', grupo: 'Forro filtrante', titulo: 'Classe do filtro HEPA', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'ISO 14644; NBR 7256 em saúde',
    porQue: 'Filtro abaixo da classe exigida não alcança a classe ISO da sala.',
    aplica: (eq) => de('forro_filtrante')(eq) && !vazio(eq.classeFiltroExigida),
    verifica: (eq) => {
      const ordem = ['H13', 'H14', 'U15'];
      if (vazio(eq.classeFiltro)) return 'Informe a classe do filtro ofertado.';
      return ordem.indexOf(eq.classeFiltro) < ordem.indexOf(eq.classeFiltroExigida) ? `${eq.classeFiltro} abaixo do exigido (${eq.classeFiltroExigida}).` : null;
    }
  }),
  r({
    id: 'ff.porta_teste', grupo: 'Forro filtrante', titulo: 'Porta de teste de integridade', nivel: 'alerta', fonte: 'norma',
    referencia: 'ISO 14644-3 (ensaio de vazamento de filtros)',
    porQue: 'Sem porta de teste não há como validar o filtro instalado.',
    aplica: de('forro_filtrante'),
    verifica: (eq) => (!marcado(eq.portaTeste) ? 'Exigir porta de teste PAO/DOP.' : null)
  }),
  r({
    id: 'pt.intertravamento', grupo: 'Pass-through', titulo: 'Portas intertravadas', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática de salas limpas',
    porQue: 'Com as duas portas abertas o ar sujo passa direto para a área limpa.',
    aplica: de('pass_through'),
    verifica: (eq) => (!marcado(eq.portasIntertravadas) ? 'Exigir portas intertravadas.' : null)
  }),
  r({
    id: 'bb.saco', grupo: 'BIBO', titulo: 'Troca em saco', nivel: 'bloqueio', fonte: 'bp',
    referencia: 'Boa prática de contenção',
    porQue: 'Sem troca em saco o técnico tem contato com o filtro contaminado.',
    aplica: de('bibo'),
    verifica: (eq) => (!marcado(eq.trocaEmSaco) ? 'BIBO sem troca em saco.' : null)
  }),
  r({
    id: 'bb.acessorios', grupo: 'BIBO', titulo: 'Manômetros e portas de teste', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática de contenção',
    porQue: 'Manômetro mostra quando trocar; portas de teste permitem validar o filtro sem abrir a caixa.',
    aplica: de('bibo'),
    verifica: (eq) => (!marcado(eq.manometroDiferencial) || !marcado(eq.portasTeste) ? 'Exigir manômetro diferencial e portas de teste.' : null)
  }),

  // ---------- Controle ----------
  r({
    id: 'dp.fogo', grupo: 'Damper', titulo: 'Resistência ao fogo do damper', nivel: 'bloqueio', fonte: 'norma',
    referencia: 'IT 15 Parte 2, item 7.2.7.3 (igual à do compartimento, mínimo 90 min)',
    porQue: 'O damper corta-fogo mantém a resistência da parede ou laje que o duto atravessa.',
    aplica: (eq) => de('damper')(eq) && String(eq.funcao || '').startsWith('Corta-fogo'),
    verifica: (eq) => {
      const exigido = Math.max(90, num(eq.resistenciaFogoExigidaMin) || 0);
      const r2 = num(eq.resistenciaFogoMin);
      if (r2 === null) return `Informe a resistência ao fogo (exigido ${exigido} min).`;
      return r2 < exigido ? `${r2} min < ${exigido} min exigidos.` : null;
    }
  }),
  r({
    id: 'dp.falha', grupo: 'Damper', titulo: 'Posição em falha', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Sem energia, o damper motorizado precisa ir para a posição segura.',
    aplica: (eq) => de('damper')(eq) && /Motorizado|Sobrepressão|Corta-fogo/.test(eq.funcao || ''),
    verifica: (eq) => (vazio(eq.posicaoFalha) || eq.posicaoFalha === 'Não se aplica' ? 'Defina a posição em falha.' : null)
  }),
  r({
    id: 'dp.vazamento', grupo: 'Damper', titulo: 'Classe de vazamento', nivel: 'dica', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Damper que vaza muito fechado desperdiça energia e compromete pressurizações.',
    aplica: de('damper'),
    verifica: (eq) => (vazio(eq.classeVazamento) || eq.classeVazamento === 'Não informado' ? 'Informe a classe de vazamento.' : null)
  }),
  r({
    id: 'at.torque', grupo: 'Atuador', titulo: 'Folga de torque do atuador', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: torque ≥ 1,2 × o exigido',
    porQue: 'Atuador no limite não fecha com o tempo (sujeira, desgaste).',
    aplica: (eq) => de('atuador')(eq) && num(eq.torqueExigidoNm) !== null,
    verifica: (eq) => ((num(eq.torqueAtuadorNm) || 0) < 1.2 * num(eq.torqueExigidoNm) ? `Torque ${eq.torqueAtuadorNm || 0} N·m < ${(1.2 * num(eq.torqueExigidoNm)).toFixed(1)} N·m.` : null)
  }),
  r({
    id: 'at.mola', grupo: 'Atuador', titulo: 'Retorno por mola', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática',
    porQue: 'Se existe posição de segurança, só o retorno por mola garante chegar a ela sem energia.',
    aplica: (eq) => de('atuador')(eq) && marcado(eq.posicaoSeguranca),
    verifica: (eq) => (!marcado(eq.retornoMola) ? 'Posição de segurança exige retorno por mola.' : null)
  }),
  r({
    id: 'instr.faixa', grupo: 'Instrumentos', titulo: 'Ponto de ajuste no meio da faixa', nivel: 'alerta', fonte: 'bp',
    referencia: 'Boa prática: 30–70% da faixa',
    porQue: 'Nas pontas da faixa o instrumento é impreciso e pode saturar.',
    aplica: de('pressostato', 'sensor_pressao'),
    verifica: verificaFaixa
  }),
  r({
    id: 'st.compat', grupo: 'Instrumentos', titulo: 'Sensor compatível com o controlador', nivel: 'alerta', fonte: 'bp',
    referencia: 'Projeto de automação',
    porQue: 'Sensor de tipo diferente da entrada do controlador lê valores errados.',
    aplica: de('sensor_temperatura'),
    verifica: (eq) => (!marcado(eq.compativelControlador) ? 'Confirme compatibilidade com o controlador.' : null)
  })
];
