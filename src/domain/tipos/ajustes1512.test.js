import { describe, it, expect } from 'vitest';
import { tipoPorId } from './registro';
import { camposPlanilha } from './campos';
import { avaliar } from '../regras/motor';

const ids = (tipoId) => tipoPorId(tipoId).campos.map((c) => c.id);
const resultados = (eq) => avaliar(eq, {}).resultados.map((r) => r.regraId);

// Ajustes pedidos pela engenharia em 15/12 (planilha comentada)
describe('campos revisados em 15/12', () => {
  it('retira os campos marcados', () => {
    expect(ids('torre')).not.toEqual(expect.arrayContaining(['bulboUmidoC']));
    ['bulboUmidoC', 'eliminadorGotas', 'tratamentoAgua', 'materialBacia', 'potenciaAbsorvidaCv', 'motorIR3', 'chaveSeccionadoraLocal'].forEach((c) => expect(ids('torre')).not.toContain(c));
    expect(ids('torre')).toContain('ruidoDbA');
    ['perdaDutosMmca', 'vazaoArExternoMinM3h', 'filtragem', 'filtragemExigida', 'bandejaInox', 'sifao', 'potenciaAbsorvidaCv', 'motorIR3', 'chaveSeccionadoraLocal'].forEach((c) => expect(ids('fancoil')).not.toContain(c));
    ['comprimentoTubulacaoM', 'desnivelM', 'seloInmetro'].forEach((c) => expect(ids('split')).not.toContain(c));
    ['taxaCombinacaoPct', 'cargaRefrigeranteKg', 'volumeMenorAmbienteM3'].forEach((c) => expect(ids('vrf')).not.toContain(c));
    expect(ids('vrf')).toContain('tipoEquipamentoVrf');
    expect(ids('forro_filtrante')).not.toContain('classeFiltro');
    expect(ids('coifa')).toEqual(expect.arrayContaining(['lampadaUV', 'coifaLavadora']));
    expect(ids('coifa')).not.toContain('balancoCm');
  });

  it('fancoil e AHU em TR com latente e tipo de motor', () => {
    for (const t of ['fancoil', 'ahu']) {
      expect(ids(t)).toEqual(expect.arrayContaining(['capacidadeTotalTR', 'capacidadeSensivelTR', 'capacidadeLatenteTR', 'tipoMotor']));
      expect(ids(t)).not.toContain('capacidadeTotalKw');
    }
    expect(ids('ahu')).toContain('potenciaAbsorvidaCv');
    expect(ids('ahu')).toContain('vazaoArExternoMinM3h');
  });

  it('trocador em mca', () => {
    expect(ids('trocador')).toEqual(expect.arrayContaining(['perdaPrimarioMca', 'perdaSecundarioMca', 'perdaMaxPermitidaMca', 'classePressaoBar']));
    expect(resultados({ typeId: 'trocador', tag: 'T', perdaPrimarioMca: 6, perdaMaxPermitidaMca: 5 })).toContain('tc.perda');
  });

  it('função do damper fica só no app e continua conferindo o corta-fogo', () => {
    const t = tipoPorId('damper');
    expect(t.campos.find((c) => c.id === 'application').rotulo).toBe('Sistema');
    expect(camposPlanilha(t).map((c) => c.id)).not.toContain('funcao');
    expect(resultados({ typeId: 'damper', tag: 'D', funcao: 'Corta-fogo', resistenciaFogoMin: 60 })).toContain('dp.fogo');
  });

  it('tipo de motor substitui IR3 e seccionadora some onde foi retirada', () => {
    const base = { typeId: 'ahu', tag: 'A', voltage: '220/380V - Trifásico - 60Hz', capacidadeTotalTR: 10, vazaoArM3h: 5000 };
    expect(resultados({ ...base, tipoMotor: 'AC IR2' })).toContain('motor.ir3');
    expect(resultados({ ...base, tipoMotor: 'EC' })).not.toContain('motor.ir3');
    expect(resultados({ ...base, tipoMotor: 'AC IR3' })).not.toContain('motor.ir3');
    expect(resultados({ ...base, tipoMotor: 'EC' })).not.toContain('motor.seccionadora');
    expect(resultados({ typeId: 'torre', tag: 'T', voltage: '220/380V - Trifásico - 60Hz' })).not.toContain('motor.ir3');
    expect(resultados({ typeId: 'bomba', tag: 'B', voltage: '220/380V - Trifásico - 60Hz' })).toContain('motor.seccionadora');
  });
});
