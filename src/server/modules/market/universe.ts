import {
  ALL_ASSET_CATEGORIES,
  AssetCategory,
  AssetDefinition,
  ClientCategory,
  LiquidityClassification,
  RiskClassification,
} from '../../../shared/types';
import { SeededRNG } from '../../../shared/prng';
import { roundPrice } from '../../../shared/decimal';

interface AssetBlueprint {
  assetId: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  initialPrice: number;
  expectedAnnualReturn: number;
  annualizedVolatility: number;
  riskClassification: RiskClassification;
  liquidityClassification: LiquidityClassification;
  eligibleClientCategories: ClientCategory[];
  minimumInvestment: number;
  feeBps: number;
}

const ALL_CLIENTS: ClientCategory[] = [
  'CONSERVATIVE',
  'MODERATE',
  'BALANCED',
  'GROWTH',
  'AGGRESSIVE',
];

export const ASSET_BLUEPRINTS: AssetBlueprint[] = [
  // 1. Government Bonds
  {
    assetId: 'GOV-UST-5Y',
    symbol: 'UST5Y',
    name: 'Simulated Sovereign 5Y Treasury Bond Index',
    category: 'GOVERNMENT_BONDS',
    initialPrice: 100.0,
    expectedAnnualReturn: 0.044,
    annualizedVolatility: 0.045,
    riskClassification: 'LOW',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 500,
    feeBps: 5,
  },
  {
    assetId: 'GOV-UST-10Y',
    symbol: 'UST10Y',
    name: 'Simulated Sovereign 10Y Treasury Bond Index',
    category: 'GOVERNMENT_BONDS',
    initialPrice: 102.5,
    expectedAnnualReturn: 0.049,
    annualizedVolatility: 0.072,
    riskClassification: 'LOW',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 500,
    feeBps: 5,
  },
  // 2. Corporate Bonds
  {
    assetId: 'CORP-IG-AAA',
    symbol: 'IGCORP',
    name: 'Simulated Investment-Grade Corporate Bond ETF',
    category: 'CORPORATE_BONDS',
    initialPrice: 98.4,
    expectedAnnualReturn: 0.058,
    annualizedVolatility: 0.068,
    riskClassification: 'LOW',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 1000,
    feeBps: 8,
  },
  {
    assetId: 'CORP-BBB-YLD',
    symbol: 'CRDYLD',
    name: 'Simulated Mid-Duration Corporate Credit Fund',
    category: 'CORPORATE_BONDS',
    initialPrice: 95.0,
    expectedAnnualReturn: 0.069,
    annualizedVolatility: 0.095,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'MEDIUM',
    eligibleClientCategories: ['MODERATE', 'BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 2500,
    feeBps: 10,
  },
  // 3. Equity Funds
  {
    assetId: 'EQF-BROAD-MKT',
    symbol: 'BROADEQ',
    name: 'Simulated Broad Market Core Equity Index Fund',
    category: 'EQUITY_FUNDS',
    initialPrice: 150.0,
    expectedAnnualReturn: 0.096,
    annualizedVolatility: 0.148,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ['MODERATE', 'BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 500,
    feeBps: 10,
  },
  {
    assetId: 'EQF-GLOBAL-DIV',
    symbol: 'GLBDIV',
    name: 'Simulated Global Quality Dividend Equity Fund',
    category: 'EQUITY_FUNDS',
    initialPrice: 124.0,
    expectedAnnualReturn: 0.088,
    annualizedVolatility: 0.132,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 500,
    feeBps: 10,
  },
  {
    assetId: 'EQF-EM-GROWTH',
    symbol: 'EMGRW',
    name: 'Simulated Emerging Growth Equity Fund',
    category: 'EQUITY_FUNDS',
    initialPrice: 84.0,
    expectedAnnualReturn: 0.118,
    annualizedVolatility: 0.215,
    riskClassification: 'HIGH',
    liquidityClassification: 'MEDIUM',
    eligibleClientCategories: ['BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 1000,
    feeBps: 15,
  },
  // 4. Large-Cap Equities
  {
    assetId: 'LCE-TECH-LEAD',
    symbol: 'SIMTECH',
    name: 'Simulated Large-Cap Technology Basket',
    category: 'LARGE_CAP_EQUITIES',
    initialPrice: 210.0,
    expectedAnnualReturn: 0.125,
    annualizedVolatility: 0.225,
    riskClassification: 'HIGH',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ['BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 500,
    feeBps: 10,
  },
  {
    assetId: 'LCE-HLTH-BLUE',
    symbol: 'SIMHLTH',
    name: 'Simulated Large-Cap Healthcare Leaders',
    category: 'LARGE_CAP_EQUITIES',
    initialPrice: 165.0,
    expectedAnnualReturn: 0.098,
    annualizedVolatility: 0.158,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ['MODERATE', 'BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 500,
    feeBps: 10,
  },
  {
    assetId: 'LCE-FIN-CORE',
    symbol: 'SIMFIN',
    name: 'Simulated Large-Cap Financials & Industrials',
    category: 'LARGE_CAP_EQUITIES',
    initialPrice: 142.0,
    expectedAnnualReturn: 0.104,
    annualizedVolatility: 0.178,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ['MODERATE', 'BALANCED', 'GROWTH', 'AGGRESSIVE'],
    minimumInvestment: 500,
    feeBps: 10,
  },
  // 5. Gold
  {
    assetId: 'GLD-BULLION-ETF',
    symbol: 'SIMGLD',
    name: 'Simulated Physical Gold Bullion Trust',
    category: 'GOLD',
    initialPrice: 185.0,
    expectedAnnualReturn: 0.062,
    annualizedVolatility: 0.135,
    riskClassification: 'MEDIUM',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 250,
    feeBps: 6,
  },
  {
    assetId: 'GLD-SOV-TRANCHE',
    symbol: 'SOVGLD',
    name: 'Simulated Sovereign Gold Reserve Certificate',
    category: 'GOLD',
    initialPrice: 192.0,
    expectedAnnualReturn: 0.065,
    annualizedVolatility: 0.128,
    riskClassification: 'LOW',
    liquidityClassification: 'MEDIUM',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 1000,
    feeBps: 5,
  },
  // 6. Cash or Liquid Instruments
  {
    assetId: 'CSH-TBILL-90D',
    symbol: 'TBILL90',
    name: 'Simulated 90-Day T-Bill Money Market Instrument',
    category: 'CASH_LIQUID',
    initialPrice: 100.0,
    expectedAnnualReturn: 0.041,
    annualizedVolatility: 0.006,
    riskClassification: 'LOW',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 100,
    feeBps: 0,
  },
  {
    assetId: 'CSH-LIQ-ULTRA',
    symbol: 'LIQPLUS',
    name: 'Simulated Institutional Overnight Liquid Fund',
    category: 'CASH_LIQUID',
    initialPrice: 100.0,
    expectedAnnualReturn: 0.043,
    annualizedVolatility: 0.008,
    riskClassification: 'LOW',
    liquidityClassification: 'HIGH',
    eligibleClientCategories: ALL_CLIENTS,
    minimumInvestment: 100,
    feeBps: 0,
  },
];

// Symmetric positive-definite category correlation matrix in ALL_ASSET_CATEGORIES order:
// [GOVERNMENT_BONDS, CORPORATE_BONDS, EQUITY_FUNDS, LARGE_CAP_EQUITIES, GOLD, CASH_LIQUID]
const CATEGORY_CORR: number[][] = [
  [1.0, 0.72, -0.18, -0.22, 0.25, 0.15],
  [0.72, 1.0, 0.22, 0.18, 0.15, 0.1],
  [-0.18, 0.22, 1.0, 0.88, 0.05, -0.05],
  [-0.22, 0.18, 0.88, 1.0, 0.02, -0.05],
  [0.25, 0.15, 0.05, 0.02, 1.0, 0.08],
  [0.15, 0.1, -0.05, -0.05, 0.08, 1.0],
];

function cholesky(matrix: number[][]): number[][] {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        L[i][j] = Math.sqrt(Math.max(1e-10, matrix[i][i] - sum));
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

export const CATEGORY_CHOLESKY = cholesky(CATEGORY_CORR);

export function createSeededAssetUniverse(seed: number): AssetDefinition[] {
  // Generate 12 months of pre-simulation historical returns for each asset
  // using a dedicated sub-seed derived from master seed so pre-sim history is deterministic.
  const rng = new SeededRNG(seed ^ 0x9e3779b9);
  const preSimMonths = 12;

  const assetHistories: number[][] = ASSET_BLUEPRINTS.map(() => []);

  for (let m = 0; m < preSimMonths; m++) {
    const zIndep = ALL_ASSET_CATEGORIES.map(() => rng.nextNormal());
    const factorShocks: Record<AssetCategory, number> = {} as Record<AssetCategory, number>;
    ALL_ASSET_CATEGORIES.forEach((cat, i) => {
      let val = 0;
      for (let k = 0; k <= i; k++) {
        val += CATEGORY_CHOLESKY[i][k] * zIndep[k];
      }
      factorShocks[cat] = val;
    });

    ASSET_BLUEPRINTS.forEach((bp, idx) => {
      const catFactor = factorShocks[bp.category];
      const idio = rng.nextNormal();
      const combinedShock = 0.82 * catFactor + Math.sqrt(1 - 0.82 * 0.82) * idio;
      const monthlyMean = bp.expectedAnnualReturn / 12;
      const monthlyVol = bp.annualizedVolatility / Math.sqrt(12);
      const r = Math.max(-0.25, Math.min(0.25, monthlyMean + monthlyVol * combinedShock));
      assetHistories[idx].push(Number(r.toFixed(6)));
    });
  }

  return ASSET_BLUEPRINTS.map((bp, idx) => {
    const hist = assetHistories[idx];
    // Reconstruct pre-simulation prices ending at initialPrice at Month 0
    const pricesForward: { month: number; price: number; returnPct: number; scenario: string }[] = [];
    let p = bp.initialPrice;
    // Work backwards to get month -12 base, then walk forward so month 0 == initialPrice
    for (let i = hist.length - 1; i >= 0; i--) {
      p = p / (1 + hist[i]);
    }
    let running = p;
    for (let i = 0; i < hist.length; i++) {
      running = running * (1 + hist[i]);
      const monthIdx = i - hist.length + 1; // -11 .. 0
      pricesForward.push({
        month: monthIdx,
        price: Number(roundPrice(monthIdx === 0 ? bp.initialPrice : running)),
        returnPct: Number((hist[i] * 100).toFixed(3)),
        scenario: 'PRE_SIM_HISTORY',
      });
    }

    return {
      ...bp,
      currentPrice: bp.initialPrice,
      historicalReturns: hist,
      priceHistory: pricesForward,
      isSimulated: true,
    };
  });
}
