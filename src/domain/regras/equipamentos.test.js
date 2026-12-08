import { describe, it, expect } from 'vitest';
import { avaliar } from './motor';
import { TIPOS } from '../tipos/registro';
import { REGRAS_EQUIPAMENTOS } from './catalogoEquipamentos';

const ids = (av) => av.resultados.map((r) => r.regraId);

describe('regras dos demais equipamentos', () => {
  it('nenhum tipo quebra o motor de regras (vazio ou preenchido com zeros)', () => {
    for (const t of TIPOS) {
      const vazio = { typeId: t.id, tag: 'X' };
      const zeros = { typeId: t.id, tag: 'X' };
      t.campos.forEach((c) => {
        zeros[c.id] = c.tipo === 'numero' ? 0 : c.tipo === 'simnao' ? false : c.tipo === 'lista' ? (typeof c.opcoes[0] === 'string' ? c.opcoes[0] : c.opcoes[0].valor) : 'x';
      });
      expect(() => avaliar(vazio, {})).not.toThrow();
      expect(() => avaliar(zeros, {})).not.toThrow();
    }
  });

  it('regras de ventilador não aparecem no chiller', () => {
    const av = avaliar({ typeId: 'chiller', tag: 'CH-01', condensacao: 'Ar', capacidadeTR: 300 }, {});
    const proprias = new Set(REGRAS_EQUIPAMENTOS.map((r) => r.id));
    expect(ids(av).length).toBeGreaterThan(0);
    expect(ids(av).filter((id) => !proprias.has(id))).toEqual([]);
  });

  it('chiller com R-22 é bloqueado', () => {
    const av = avaliar({ typeId: 'chiller', tag: 'CH-01', fluidoRefrigerante: 'R-22' }, {});
    expect(av.bloqueios.map((b) => b.regraId)).toContain('refrig.hcfc');
  });

  it('bomba: NPSH com folga insuficiente bloqueia, com folga passa', () => {
    const base = { typeId: 'bomba', tag: 'BAG-01', npshRequeridoM: 5 };
    expect(avaliar({ ...base, npshDisponivelM: 5.5 }, {}).bloqueios.map((b) => b.regraId)).toContain('bomba.npsh');
    expect(avaliar({ ...base, npshDisponivelM: 7 }, {}).bloqueios.map((b) => b.regraId)).not.toContain('bomba.npsh');
  });

  it('damper corta-fogo: mínimo 90 min ou o do compartimento', () => {
    const base = { typeId: 'damper', tag: 'DP-01', funcao: 'Corta-fogo' };
    expect(ids(avaliar({ ...base, resistenciaFogoMin: 60 }, {}))).toContain('dp.fogo');
    expect(avaliar({ ...base, resistenciaFogoMin: 90 }, {}).bloqueios.map((b) => b.regraId)).not.toContain('dp.fogo');
    expect(avaliar({ ...base, resistenciaFogoMin: 90, resistenciaFogoExigidaMin: 120 }, {}).bloqueios.map((b) => b.regraId)).toContain('dp.fogo');
    expect(ids(avaliar({ ...base, funcao: 'Regulagem' }, {}))).not.toContain('dp.fogo');
  });

  it('desumidificador dessecante exige reativação definida e descarga externa', () => {
    const base = { typeId: 'desumidificador', tag: 'DHU-01', tecnologiaDhu: 'Dessecante (rotor)' };
    expect(avaliar(base, {}).bloqueios.map((b) => b.regraId)).toContain('dhu.reativacao');
    expect(avaliar({ ...base, reativacao: 'Elétrica', dutoReativacaoExterno: true }, {}).bloqueios.map((b) => b.regraId)).not.toContain('dhu.reativacao');
    const refrig = { typeId: 'desumidificador', tag: 'DHU-02', tecnologiaDhu: 'Refrigeração (serpentina fria)', saidaPontoOrvalhoC: 5 };
    expect(ids(avaliar(refrig, {}))).toContain('dhu.tecnologia');
  });
});
