import { describe, it, expect } from 'vitest';
import { avaliar } from './motor';
import { REGRAS } from './catalogo';

// Ventilador de conforto bem especificado: não deve gerar nenhuma pendência.
const BOM = {
  tag: 'VAE-01', typeId: 'caixa_ventilacao', application: 'Exaustão de Sanitários e Vestiários',
  flowRateM3h: 3600, staticPressureMmca: 35, motorPowerCv: 1.5, potenciaAbsorvidaCv: 1.2,
  voltage: '220/380V - Trifásico - 60Hz', starterType: 'Partida Direta', coupling: 'Polias e Correias',
  hasBeltGuard: true, motorIR3: true, chaveSeccionadoraLocal: true, isoladoresVibracao: true,
  pontoEstavelCurva: 'sim', rendimentoPct: 70, rendimentoMaxPct: 75,
  temperaturaOperacaoC: 35, velocidadeDescargaMs: 9, filterType: 'Sem Filtro', filterSaqueSide: ''
};
const OBRA = { altitudeM: 0 };

const ids = (r) => r.resultados.map((x) => x.regraId);
const com = (mudanca) => ({ ...BOM, ...mudanca });

describe('motor de regras', () => {
  it('equipamento bem especificado não tem pendências', () => {
    const r = avaliar(BOM, OBRA);
    expect(r.resultados).toEqual([]);
    expect(r.podeAprovar).toBe(true);
  });

  it('toda regra tem explicação, referência, nível e fonte', () => {
    for (const regra of REGRAS) {
      expect(regra.porQue.length).toBeGreaterThan(20);
      expect(regra.referencia.length).toBeGreaterThan(3);
      expect(['bloqueio', 'alerta', 'dica']).toContain(regra.nivel);
      expect(['norma', 'bp']).toContain(regra.fonte);
      expect(['a_validar', 'validada']).toContain(regra.status);
    }
    expect(new Set(REGRAS.map((r) => r.id)).size).toBe(REGRAS.length);
  });

  it('motor menor que a potência absorvida bloqueia', () => {
    expect(ids(avaliar(com({ motorPowerCv: 1 }), OBRA))).toContain('motor.potencia');
  });

  it('margem menor que 10% gera alerta', () => {
    expect(ids(avaliar(com({ motorPowerCv: 1.25 }), OBRA))).toContain('motor.margem');
  });

  it('sem potência da curva, sugere informar (dica)', () => {
    const r = avaliar(com({ potenciaAbsorvidaCv: '' }), OBRA);
    expect(r.dicas.map((d) => d.regraId)).toContain('motor.curva_informada');
  });

  it('partida direta em motor de 5 CV ou mais gera alerta', () => {
    expect(ids(avaliar(com({ motorPowerCv: 7.5, potenciaAbsorvidaCv: 6 }), OBRA))).toContain('motor.partida');
  });

  it('polias sem protetor bloqueia (NR-12)', () => {
    expect(ids(avaliar(com({ hasBeltGuard: false }), OBRA))).toContain('motor.nr12_protetor');
  });

  it('IR3 não confirmado gera alerta', () => {
    expect(ids(avaliar(com({ motorIR3: undefined }), OBRA))).toContain('motor.ir3');
  });

  it('altitude acima de 500 m sem correção gera alerta com a densidade', () => {
    const r = avaliar(BOM, { altitudeM: 750 });
    const res = r.resultados.find((x) => x.regraId === 'ar.altitude');
    expect(res.mensagem).toContain('91%');
    expect(ids(avaliar(com({ correcaoAltitude: true }), { altitudeM: 750 }))).not.toContain('ar.altitude');
  });

  it('ponto na região instável bloqueia; não informado gera alerta', () => {
    expect(ids(avaliar(com({ pontoEstavelCurva: 'nao' }), OBRA))).toContain('vent.ponto_estavel');
    expect(ids(avaliar(com({ pontoEstavelCurva: '' }), OBRA))).toContain('vent.ponto_estavel_confirmar');
  });

  it('rendimento mais de 10 pontos abaixo do máximo gera alerta', () => {
    expect(ids(avaliar(com({ rendimentoPct: 60, rendimentoMaxPct: 75 }), OBRA))).toContain('vent.rendimento');
  });

  it('descarga acima de 12 m/s em conforto gera alerta', () => {
    expect(ids(avaliar(com({ velocidadeDescargaMs: 14 }), OBRA))).toContain('vent.velocidade_descarga');
  });

  it('ar externo sem filtro bloqueia', () => {
    expect(ids(avaliar(com({ application: 'Renovação de Ar Externo (Conforto)' }), OBRA))).toContain('caixa.filtro_ar_externo');
  });

  describe('pressurização de escada', () => {
    const PRESS = com({
      typeId: 'pressurizacao_escada', application: 'Pressurização de Escadas de Emergência',
      pressaoEmergenciaPa: 50, velocidadePortaMs: 1.0, reserva: 'duplicata', alivio: 'damper de sobrepressão',
      filtroMetalicoLavavel: true, alimentacaoGerador: true, estagios: '1'
    });

    it('bem especificada passa', () => {
      expect(avaliar(PRESS, OBRA).pendentes).toEqual([]);
    });
    it('pressão fora de 50–60 Pa bloqueia', () => {
      expect(ids(avaliar({ ...PRESS, pressaoEmergenciaPa: 45 }, OBRA))).toContain('press.diferencial');
      expect(ids(avaliar({ ...PRESS, pressaoEmergenciaPa: 70 }, OBRA))).toContain('press.diferencial');
    });
    it('velocidade na porta abaixo de 1 m/s bloqueia', () => {
      expect(ids(avaliar({ ...PRESS, velocidadePortaMs: 0.8 }, OBRA))).toContain('press.velocidade_porta');
    });
    it('sem reserva ou sem alívio bloqueia', () => {
      expect(ids(avaliar({ ...PRESS, reserva: 'nao' }, OBRA))).toContain('press.reserva');
      expect(ids(avaliar({ ...PRESS, alivio: 'nenhum' }, OBRA))).toContain('press.alivio');
    });
    it('dois estágios exige pressão do 1º estágio', () => {
      expect(ids(avaliar({ ...PRESS, estagios: '2' }, OBRA))).toContain('press.estagio1');
    });
  });

  describe('extração de fumaça', () => {
    const FUMACA = com({
      application: 'Extração de Fumaça (Controle de Fumaça)', resistenciaTempC: 300, resistenciaTempoMin: 120,
      certificadoTemperatura: true, vazaoIncluiVazamento: true, protecaoTermicaInibida: true
    });

    it('sem classe de temperatura bloqueia', () => {
      expect(ids(avaliar({ ...FUMACA, resistenciaTempC: '' }, { possuiChuveiros: 'nao' }))).toContain('fumaca.temperatura');
    });
    it('exemplo do Murilo: projeto pede 200 °C/2 h e ventilador 200 °C/60 min bloqueia', () => {
      const eq = { ...FUMACA, exigenciaProjetoTempC: 200, exigenciaProjetoTempoMin: 120, resistenciaTempC: 200, resistenciaTempoMin: 60 };
      const r = avaliar(eq, { possuiChuveiros: 'sim' });
      const res = r.resultados.find((x) => x.regraId === 'fumaca.temperatura');
      expect(res.mensagem).toContain('200 °C / 120 min');
    });
    it('com chuveiros, 200 °C/120 min atende projeto de 200 °C/2 h', () => {
      const eq = { ...FUMACA, exigenciaProjetoTempC: 200, exigenciaProjetoTempoMin: 120, resistenciaTempC: 200, resistenciaTempoMin: 120 };
      expect(ids(avaliar(eq, { possuiChuveiros: 'sim' }))).not.toContain('fumaca.temperatura');
    });
    it('sem chuveiros exige 300 °C', () => {
      const eq = { ...FUMACA, resistenciaTempC: 200, resistenciaTempoMin: 120 };
      expect(ids(avaliar(eq, { possuiChuveiros: 'nao' }))).toContain('fumaca.temperatura');
    });
    it('obra sem informação de chuveiros gera alerta', () => {
      expect(ids(avaliar(FUMACA, {}))).toContain('fumaca.chuveiros_obra');
    });
    it('área que exige reserva sem reserva bloqueia', () => {
      expect(ids(avaliar({ ...FUMACA, exigeReservaFumaca: true, reserva: 'nao' }, { possuiChuveiros: 'nao' }))).toContain('fumaca.reserva');
    });
    it('insuflação de compensação acima de 5 m/s gera alerta', () => {
      const eq = com({ application: 'Insuflação de Compensação (Controle de Fumaça)', velocidadeInsuflacaoMs: 6 });
      expect(ids(avaliar(eq, OBRA))).toContain('fumaca.insuflacao_velocidade');
    });
  });

  describe('justificativas', () => {
    it('alerta é resolvido com qualquer justificativa escrita', () => {
      const eq = com({ velocidadeDescargaMs: 14, justificativas: { 'vent.velocidade_descarga': { texto: 'Casa de máquinas isolada', perfil: 'engenharia' } } });
      expect(avaliar(eq, OBRA).podeAprovar).toBe(true);
    });
    it('bloqueio só é resolvido por justificativa do Aprovador', () => {
      const porEng = com({ hasBeltGuard: false, justificativas: { 'motor.nr12_protetor': { texto: 'ok', perfil: 'engenharia' } } });
      expect(avaliar(porEng, OBRA).podeAprovar).toBe(false);
      const porApr = com({ hasBeltGuard: false, justificativas: { 'motor.nr12_protetor': { texto: 'Protetor fornecido pela montadora', perfil: 'aprovador' } } });
      expect(avaliar(porApr, OBRA).podeAprovar).toBe(true);
    });
    it('justificativa vazia não vale', () => {
      const eq = com({ velocidadeDescargaMs: 14, justificativas: { 'vent.velocidade_descarga': { texto: '  ', perfil: 'aprovador' } } });
      expect(avaliar(eq, OBRA).podeAprovar).toBe(false);
    });
  });
});
