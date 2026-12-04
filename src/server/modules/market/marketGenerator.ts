import {
  ALL_ASSET_CATEGORIES,
  AssetCategory,
  AssetDefinition,
  MarketScenario,
} from '../../../shared/types';
import { SeededRNG } from '../../../shared/prng';
import { roundPrice } from '../../../shared/decimal';
import { CATEGORY_CHOLESKY } from './universe';

export interface ScenarioParameters {
  scenario: MarketScenario;
  description: string;
  categoryMonthlyDriftAdj: Record<AssetCategory, number>;
  volatilityMultiplier: Record<AssetCategory, number>;
}

export const SCENARIO_CONFIG: Record<MarketScenario, ScenarioParameters> = {
  NORMAL: {
    scenario: 'NORMAL',
    description: 'Balanced macroeconomic growth with moderate inflation and normal cross-asset dispersion.',
    categoryMonthlyDriftAdj: {
      GOVERNMENT_BONDS: 0.0,
      CORPORATE_BONDS: 0.0,
      EQUITY_FUNDS: 0.0,
      LARGE_CAP_EQUITIES: 0.0,
      GOLD: 0.0,
      CASH_LIQUID: 0.0,
    },
    volatilityMultiplier: {
      GOVERNMENT_BONDS: 1.0,
      CORPORATE_BONDS: 1.0,
      EQUITY_FUNDS: 1.0,
      LARGE_CAP_EQUITIES: 1.0,
      GOLD: 1.0,
      CASH_LIQUID: 1.0,
    },
  },
  RISING_RATES: {
    scenario: 'RISING_RATES',
    description: 'Central bank tightening cycle: bond yields rise (bond prices dip), liquid cash yield increases, growth equities face duration pressure.',
    categoryMonthlyDriftAdj: {
      GOVERNMENT_BONDS: -0.0085,
      CORPORATE_BONDS: -0.007,
      EQUITY_FUNDS: -0.0035,
      LARGE_CAP_EQUITIES: -0.0045,
      GOLD: 0.0025,
      CASH_LIQUID: 0.0012,
    },
    volatilityMultiplier: {
      GOVERNMENT_BONDS: 1.5,
      CORPORATE_BONDS: 1.4,
      EQUITY_FUNDS: 1.25,
      LARGE_CAP_EQUITIES: 1.3,
      GOLD: 1.15,
      CASH_LIQUID: 1.0,
    },
  },
  FALLING_EQUITIES: {
    scenario: 'FALLING_EQUITIES',
    description: 'Risk-off equity drawdown regime: sharp negative equity drift, widening credit spreads, flight-to-quality bid in sovereigns and gold.',
    categoryMonthlyDriftAdj: {
      GOVERNMENT_BONDS: 0.006,
      CORPORATE_BONDS: -0.005,
      EQUITY_FUNDS: -0.032,
      LARGE_CAP_EQUITIES: -0.036,
      GOLD: 0.014,
      CASH_LIQUID: 0.0005,
    },
    volatilityMultiplier: {
      GOVERNMENT_BONDS: 1.35,
      CORPORATE_BONDS: 1.5,
      EQUITY_FUNDS: 1.65,
      LARGE_CAP_EQUITIES: 1.75,
      GOLD: 1.3,
      CASH_LIQUID: 1.0,
    },
  },
  HIGH_VOLATILITY: {
    scenario: 'HIGH_VOLATILITY',
    description: 'Elevated macro uncertainty with wide bidirectional swings and heightened cross-asset volatility.',
    categoryMonthlyDriftAdj: {
      GOVERNMENT_BONDS: 0.001,
      CORPORATE_BONDS: -0.002,
      EQUITY_FUNDS: -0.005,
      LARGE_CAP_EQUITIES: -0.006,
      GOLD: 0.005,
      CASH_LIQUID: 0.0005,
    },
    volatilityMultiplier: {
      GOVERNMENT_BONDS: 1.7,
      CORPORATE_BONDS: 1.8,
      EQUITY_FUNDS: 2.1,
      LARGE_CAP_EQUITIES: 2.2,
      GOLD: 1.6,
      CASH_LIQUID: 1.05,
    },
  },
  MARKET_RECOVERY: {
    scenario: 'MARKET_RECOVERY',
    description: 'Post-stress expansion: strong equity rebound, corporate credit spread compression, stabilizing sovereign yields.',
    categoryMonthlyDriftAdj: {
      GOVERNMENT_BONDS: 0.0015,
      CORPORATE_BONDS: 0.006,
      EQUITY_FUNDS: 0.022,
      LARGE_CAP_EQUITIES: 0.024,
      GOLD: -0.001,
      CASH_LIQUID: 0.0,
    },
    volatilityMultiplier: {
      GOVERNMENT_BONDS: 1.0,
      CORPORATE_BONDS: 1.05,
      EQUITY_FUNDS: 1.15,
      LARGE_CAP_EQUITIES: 1.2,
      GOLD: 1.0,
      CASH_LIQUID: 1.0,
    },
  },
};

/** Deterministic 24-month macro scenario schedule exercising all 5 regimes */
export function getScenarioForMonth(month: number): MarketScenario {
  if (month <= 0) return 'NORMAL';
  if (month <= 5) return 'NORMAL';
  if (month <= 9) return 'RISING_RATES';
  if (month <= 13) return 'FALLING_EQUITIES';
  if (month <= 17) return 'HIGH_VOLATILITY';
  if (month <= 22) return 'MARKET_RECOVERY';
  return 'NORMAL';
}

export interface MonthlyMarketTickResult {
  month: number;
  scenario: MarketScenario;
  updatedAssets: AssetDefinition[];
  assetReturns: Record<string, number>;
}

/**
 * Generates coherent, deterministic price paths for a given month using
 * Cholesky-correlated category shocks + asset idiosyncratic shocks.
 * Reproducible for any (seed, month) pair regardless of order or pause/resume.
 */
export function stepMarketMonth(
  assets: AssetDefinition[],
  month: number,
  seed: number,
  scenarioOverride?: MarketScenario
): MonthlyMarketTickResult {
  const scenario = scenarioOverride ?? getScenarioForMonth(month);
  const params = SCENARIO_CONFIG[scenario];
  // Derive month-specific deterministic RNG so pause/resume produces identical ticks
  const monthSeed = (seed ^ Math.imul(month, 2654435761)) >>> 0;
  const rng = new SeededRNG(monthSeed);

  const zIndep = ALL_ASSET_CATEGORIES.map(() => rng.nextNormal());
  const factorShocks: Record<AssetCategory, number> = {} as Record<AssetCategory, number>;
  ALL_ASSET_CATEGORIES.forEach((cat, i) => {
    let val = 0;
    for (let k = 0; k <= i; k++) {
      val += CATEGORY_CHOLESKY[i][k] * zIndep[k];
    }
    factorShocks[cat] = val;
  });

  const assetReturns: Record<string, number> = {};
  const updatedAssets = assets.map((asset) => {
    const catFactor = factorShocks[asset.category];
    const idio = rng.nextNormal();
    const combinedShock = 0.84 * catFactor + Math.sqrt(1 - 0.84 * 0.84) * idio;

    const baseMonthlyMean = asset.expectedAnnualReturn / 12;
    const adjMean = baseMonthlyMean + params.categoryMonthlyDriftAdj[asset.category];
    const monthlyVol =
      (asset.annualizedVolatility / Math.sqrt(12)) * params.volatilityMultiplier[asset.category];

    // Clamp extreme tail to prevent negative prices in extreme Gaussian draws
    const rawReturn = adjMean + monthlyVol * combinedShock;
    const boundedReturn =
      asset.category === 'CASH_LIQUID'
        ? Math.max(0.0005, Math.min(0.01, rawReturn))
        : Math.max(-0.22, Math.min(0.24, rawReturn));

    const newPrice = Number(roundPrice(asset.currentPrice * (1 + boundedReturn)));
    const pct = Number((boundedReturn * 100).toFixed(3));
    assetReturns[asset.assetId] = boundedReturn;

    return {
      ...asset,
      currentPrice: newPrice,
      historicalReturns: [...asset.historicalReturns, Number(boundedReturn.toFixed(6))],
      priceHistory: [
        ...asset.priceHistory,
        {
          month,
          price: newPrice,
          returnPct: pct,
          scenario,
        },
      ],
    };
  });

  return {
    month,
    scenario,
    updatedAssets,
    assetReturns,
  };
}
