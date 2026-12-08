// Conversões e estimativas rápidas de engenharia HVAC

export function m3hToCfm(m3h) {
  if (!m3h || isNaN(m3h)) return 0;
  return Math.round(m3h / 1.699);
}

export function cfmToM3h(cfm) {
  if (!cfm || isNaN(cfm)) return 0;
  return Math.round(cfm * 1.699);
}

export function mmcaToPa(mmca) {
  if (!mmca || isNaN(mmca)) return 0;
  return Math.round(mmca * 9.80665);
}

export function paToMmca(pa) {
  if (!pa || isNaN(pa)) return 0;
  return Number((pa / 9.80665).toFixed(1));
}

export function cvToKw(cv) {
  if (!cv || isNaN(cv)) return 0;
  return Number((cv * 0.735499).toFixed(2));
}

export function kwToCv(kw) {
  if (!kw || isNaN(kw)) return 0;
  return Number((kw / 0.735499).toFixed(2));
}

/**
 * Estima a potência no eixo e motor comercial sugerido
 * Potência Hidráulica = (Vazão m³/s * Pressão Pa) / Eficiência
 */
export function estimateRequiredPower(m3h, mmca, fanEfficiency = 0.65) {
  if (!m3h || !mmca) return { shaftPowerCv: 0, suggestedMotorCv: 0, safetyMarginPct: 0 };
  
  const q_m3s = m3h / 3600;
  const p_pa = mmca * 9.80665;
  const airPowerWatts = q_m3s * p_pa;
  
  const shaftWatts = airPowerWatts / fanEfficiency;
  const shaftCv = shaftWatts / 735.5;
  
  // Sugestão de motor comercial com margem padrão (15% a 20%)
  const standardMotorsCv = [
    0.25, 0.33, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 6.0, 7.5, 10.0, 12.5, 15.0, 20.0, 25.0, 30.0, 40.0, 50.0, 60.0, 75.0, 100.0
  ];
  
  const targetWithMargin = shaftCv * 1.20;
  const suggestedMotor = standardMotorsCv.find(m => m >= targetWithMargin) || Math.ceil(targetWithMargin);
  const marginPct = shaftCv > 0 ? Math.round(((suggestedMotor - shaftCv) / shaftCv) * 100) : 0;
  
  return {
    shaftPowerCv: Number(shaftCv.toFixed(2)),
    suggestedMotorCv: suggestedMotor,
    safetyMarginPct: marginPct
  };
}

// A conferência de normas e boas práticas foi para src/domain/regras/.
