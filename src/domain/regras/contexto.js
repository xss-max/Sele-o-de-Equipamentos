// Funções auxiliares usadas pelas regras: classificam o sistema e fazem
// contas de engenharia a partir dos dados do equipamento e da obra.
import { estimateRequiredPower } from '../../utils/calculations';
import { tipoPorId } from '../tipos/registro';

const txt = (v) => String(v || '').toLowerCase();

// Equipamento sem tipo conhecido é tratado como ventilação (versões antigas).
export function ehVentilacao(eq) {
  const t = tipoPorId(eq.typeId);
  return !t || t.familia === 'ventilacao';
}

/** O tipo do equipamento tem este campo? (sem tipo = ventilação antiga, que tem todos) */
export function temCampo(eq, campoId) {
  const t = tipoPorId(eq.typeId);
  return !t || t.campos.some((c) => c.id === campoId);
}

export function temMotor(eq) {
  const t = tipoPorId(eq.typeId);
  return !t || t.temMotor === true;
}

export function sistemaDe(eq) {
  if (!ehVentilacao(eq)) return 'outro';
  const app = txt(eq.application);
  if (eq.typeId === 'pressurizacao_escada' || app.includes('pressuriza')) return 'pressurizacao';
  if (app.includes('fumaça') && app.includes('extra')) return 'extracao_fumaca';
  if (app.includes('fumaça') && app.includes('insufla')) return 'insuflacao_fumaca';
  if (app.includes('cozinha') || app.includes('gordura')) return 'cozinha';
  if (app.includes('gases') || app.includes('química')) return 'area_classificada';
  return 'conforto';
}

export const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

export function ehTrifasico(eq) {
  return txt(eq.voltage).includes('trif');
}

// Razão de densidade do ar pela altitude (atmosfera padrão).
export function razaoDensidadeAltitude(altitudeM) {
  const h = num(altitudeM) || 0;
  return Math.pow(1 - 2.25577e-5 * h, 5.25588);
}

// Potência absorvida: usa o valor da curva do fabricante quando informado;
// senão, estima com rendimento de 65% (só como referência).
export function potenciaAbsorvida(eq) {
  const daCurva = num(eq.potenciaAbsorvidaCv);
  if (daCurva && daCurva > 0) return { cv: daCurva, origem: 'curva' };
  const est = estimateRequiredPower(num(eq.flowRateM3h) || 0, num(eq.staticPressureMmca) || 0);
  return { cv: est.shaftPowerCv, origem: 'estimativa' };
}

// Exigência de resistência térmica para extração de fumaça:
// a MAIOR entre a do projeto e a da instrução técnica (base IT 15).
export function exigenciaFumaca(eq, obra = {}) {
  const comChuveiros = obra.possuiChuveiros === 'sim';
  const itTempC = comChuveiros ? 70 : 300;
  const itTempoMin = 90;
  const projTempC = num(eq.exigenciaProjetoTempC) || 0;
  const projTempoMin = num(eq.exigenciaProjetoTempoMin) || 0;
  return {
    tempC: Math.max(itTempC, projTempC),
    tempoMin: Math.max(itTempoMin, projTempoMin),
    origemIT: { tempC: itTempC, tempoMin: itTempoMin, comChuveiros, chuveirosInformado: !!obra.possuiChuveiros }
  };
}
