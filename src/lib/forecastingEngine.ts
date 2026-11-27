import { Species, Municipality, ForecastResult } from './types';

export interface CommodityWeights {
  alpha: number;
  beta: number;
  gamma: number;
  iceMultiplier: number;
}

export const COMMODITY_CONFIG: Record<Species, CommodityWeights> = {
  BLUE_SWIMMING_CRAB: {
    alpha: 1.0,
    beta: 1.05,
    gamma: 1.0,
    iceMultiplier: 1.5, // 1.5x weight for crab slurry
  },
  OYSTER: {
    alpha: 1.0,
    beta: 0.92,
    gamma: 1.0,
    iceMultiplier: 1.0, // 1.0x weight for oyster cooling
  },
};

// 7-day WMA weights summing to 1.0, weighted toward most recent 3 days
export const WMA_WEIGHTS_7DAYS = [0.05, 0.05, 0.10, 0.10, 0.20, 0.25, 0.25];

export function calculateWMA(dailyCatches: number[]): number {
  if (!dailyCatches || dailyCatches.length === 0) return 0;

  const values = [...dailyCatches];
  while (values.length < 7) {
    values.unshift(values[0] || 0);
  }
  const last7 = values.slice(-7);

  let wma = 0;
  for (let i = 0; i < 7; i++) {
    wma += last7[i] * WMA_WEIGHTS_7DAYS[i];
  }
  return parseFloat(wma.toFixed(2));
}

export interface ComputeForecastParams {
  date: string;
  municipality: Municipality;
  species: Species;
  historical7DayDailyCatches: number[];
  tideIndex: number; // 0.85, 1.00, 1.22
  tideType: string;
  lunarCoeff: number; // 0.95, 1.18
  lunarPhase: string;
  weatherCoeff: number; // 1.05, 0.80, 0.00
  weatherStatus: string;
  isGaleWarningOverride?: boolean;
}

export function computeHarvestForecast(params: ComputeForecastParams): ForecastResult {
  const {
    date,
    municipality,
    species,
    historical7DayDailyCatches,
    tideIndex,
    tideType,
    lunarCoeff,
    lunarPhase,
    weatherStatus,
    isGaleWarningOverride = false,
  } = params;

  const config = COMMODITY_CONFIG[species];
  const wmaCatch = calculateWMA(historical7DayDailyCatches);

  // Weather severity: if gale warning override is active, W_s becomes 0.00
  const effectiveWeatherCoeff = isGaleWarningOverride ? 0.00 : params.weatherCoeff;
  const isGale = isGaleWarningOverride || effectiveWeatherCoeff === 0.00;

  // DOST Form No. 2B Scientific Formula:
  // Yield = alpha * WMA * beta * (T_i * L_p) * gamma * W_s
  let predictedYieldKg = 0;

  if (!isGale) {
    const rawYield =
      config.alpha *
      wmaCatch *
      config.beta *
      (tideIndex * lunarCoeff) *
      config.gamma *
      effectiveWeatherCoeff;
    predictedYieldKg = Math.max(0, parseFloat(rawYield.toFixed(1)));
  }

  // Ice-Slurry & Cold-Box calculations
  const requiredIceSlurryKg = parseFloat(
    (predictedYieldKg * config.iceMultiplier).toFixed(1)
  );

  // 50L Insulated Cold Boxes: ceil(Projected / 25 kg)
  const coldBoxes50LNeeded = predictedYieldKg > 0 ? Math.ceil(predictedYieldKg / 25) : 0;

  // Dispatch Lead-Time Alert: triggers when projected volume exceeds 150 kg
  const dispatchAlertTriggered = predictedYieldKg >= 150;

  let notes = '';
  if (isGale) {
    notes = 'HALTED: PAGASA Gale/Storm Warning Override active. Ws = 0.00. Small seacraft travel prohibited.';
  } else if (dispatchAlertTriggered) {
    notes = `HIGH VOLUME: Projected harvest exceeds 150kg (${predictedYieldKg}kg). Automated 4-8hr MSME dispatch alert generated.`;
  } else {
    notes = `Standard operational conditions (${tideType}, ${lunarPhase}). Normal cold-chain staging.`;
  }

  return {
    date,
    municipality,
    species,
    wmaCatch,
    tideIndex,
    tideType,
    lunarCoeff,
    lunarPhase,
    weatherCoeff: effectiveWeatherCoeff,
    weatherStatus,
    isGaleWarning: isGale,
    alpha: config.alpha,
    beta: config.beta,
    gamma: config.gamma,
    predictedYieldKg,
    requiredIceSlurryKg,
    coldBoxes50LNeeded,
    dispatchAlertTriggered,
    notes,
  };
}
