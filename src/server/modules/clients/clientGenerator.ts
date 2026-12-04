import {
  ALL_ASSET_CATEGORIES,
  AssetCategory,
  ClientCategory,
  ClientProfile,
  InvestmentGoal,
  LiquidityClassification,
  RebalancingPreference,
  RiskClassification,
  RiskTolerance,
} from '../../../shared/types';
import { SeededRNG } from '../../../shared/prng';

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Vikram', 'Priya', 'Rohan', 'Meera', 'Kabir', 'Neha', 'Aditya', 'Kavya',
  'Siddharth', 'Ishita', 'Arjun', 'Diya', 'Nikhil', 'Riya', 'Karan', 'Shreya', 'Dev', 'Tara',
  'Marcus', 'Elena', 'Julian', 'Clara', 'Nathan', 'Sophia', 'Oliver', 'Maya', 'Lucas', 'Hannah',
  'Ethan', 'Zara', 'Liam', 'Nadia', 'Daniel', 'Chloe', 'Samuel', 'Aria', 'Benjamin', 'Leah',
  'Rishi', 'Sana', 'Varun', 'Pooja', 'Harsh', 'Sneha', 'Manav', 'Aditi', 'Gaurav', 'Tanvi',
];

const LAST_NAMES = [
  'Mehta', 'Sharma', 'Patel', 'Kapoor', 'Nair', 'Iyer', 'Verma', 'Rao', 'Joshi', 'Kulkarni',
  'Desai', 'Malhotra', 'Reddy', 'Bose', 'Sen', 'Chatterjee', 'Agarwal', 'Bansal', 'Gupta', 'Singh',
  'Vance', 'Sterling', 'Mercer', 'Thorne', 'Kensington', 'Whitmore', 'Prescott', 'Sinclair', 'Hart', 'Hayes',
  'Hollis', 'Beckett', 'Grant', 'Hayes', 'Rowe', 'Cross', 'Blake', 'Reed', 'Cole', 'Ford',
  'Subramanian', 'Krishnan', 'Menon', 'Pillai', 'Kaur', 'Chauhan', 'Tiwari', 'Mishra', 'Jain', 'Shah',
];

const REBALANCE_PREFS: RebalancingPreference[] = [
  'THRESHOLD_3PCT',
  'THRESHOLD_5PCT',
  'MONTHLY',
  'QUARTERLY',
];

interface ArchetypeTemplate {
  clientCategory: ClientCategory;
  riskTolerance: RiskTolerance;
  goal: InvestmentGoal;
  horizonRange: [number, number];
  maxAssetRisk: RiskClassification;
  minLiquidity: LiquidityClassification;
  minCashRange: [number, number];
  maxAssetExposureRange: [number, number];
  maxDrawdownRange: [number, number];
  defaultAllowed: AssetCategory[];
}

const ARCHETYPES: Record<ClientCategory, ArchetypeTemplate> = {
  CONSERVATIVE: {
    clientCategory: 'CONSERVATIVE',
    riskTolerance: 'LOW',
    goal: 'CAPITAL_PRESERVATION',
    horizonRange: [1, 4],
    maxAssetRisk: 'LOW',
    minLiquidity: 'HIGH',
    minCashRange: [0.15, 0.28],
    maxAssetExposureRange: [0.22, 0.35],
    maxDrawdownRange: [0.05, 0.09],
    defaultAllowed: ['GOVERNMENT_BONDS', 'CORPORATE_BONDS', 'GOLD', 'CASH_LIQUID'],
  },
  MODERATE: {
    clientCategory: 'MODERATE',
    riskTolerance: 'LOW',
    goal: 'INCOME_GENERATION',
    horizonRange: [3, 7],
    maxAssetRisk: 'MEDIUM',
    minLiquidity: 'MEDIUM',
    minCashRange: [0.08, 0.16],
    maxAssetExposureRange: [0.2, 0.3],
    maxDrawdownRange: [0.08, 0.14],
    defaultAllowed: [
      'GOVERNMENT_BONDS',
      'CORPORATE_BONDS',
      'EQUITY_FUNDS',
      'GOLD',
      'CASH_LIQUID',
    ],
  },
  BALANCED: {
    clientCategory: 'BALANCED',
    riskTolerance: 'MODERATE',
    goal: 'BALANCED_GROWTH',
    horizonRange: [5, 12],
    maxAssetRisk: 'MEDIUM',
    minLiquidity: 'MEDIUM',
    minCashRange: [0.05, 0.12],
    maxAssetExposureRange: [0.18, 0.28],
    maxDrawdownRange: [0.12, 0.19],
    defaultAllowed: [...ALL_ASSET_CATEGORIES],
  },
  GROWTH: {
    clientCategory: 'GROWTH',
    riskTolerance: 'HIGH',
    goal: 'RETIREMENT_CORPUS',
    horizonRange: [8, 18],
    maxAssetRisk: 'HIGH',
    minLiquidity: 'MEDIUM',
    minCashRange: [0.04, 0.09],
    maxAssetExposureRange: [0.2, 0.32],
    maxDrawdownRange: [0.18, 0.26],
    defaultAllowed: [...ALL_ASSET_CATEGORIES],
  },
  AGGRESSIVE: {
    clientCategory: 'AGGRESSIVE',
    riskTolerance: 'HIGH',
    goal: 'WEALTH_ACCUMULATION',
    horizonRange: [10, 22],
    maxAssetRisk: 'HIGH',
    minLiquidity: 'LOW',
    minCashRange: [0.02, 0.06],
    maxAssetExposureRange: [0.22, 0.38],
    maxDrawdownRange: [0.24, 0.35],
    defaultAllowed: [...ALL_ASSET_CATEGORIES],
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates 50 genuinely diverse, deterministic client policies.
 * First 5 explicitly represent canonical Client A..E archetypes from specification;
 * CLI-006..CLI-050 cover varied combinations of AUM, restrictions, caps, horizons & goals.
 */
export function createSeededClients(seed: number): ClientProfile[] {
  const rng = new SeededRNG(seed ^ 0x517cc1b7);
  const clients: ClientProfile[] = [];

  // Canonical 5 archetypes (Clients A-E)
  const canonical: ClientProfile[] = [
    {
      clientId: 'CLI-001',
      name: 'Client A — Eleanor Vance (Conservative Income)',
      clientCategory: 'CONSERVATIVE',
      initialInvestment: 450000,
      investmentGoal: 'CAPITAL_PRESERVATION',
      riskTolerance: 'LOW',
      investmentHorizonYears: 3,
      allowedCategories: ['GOVERNMENT_BONDS', 'CORPORATE_BONDS', 'GOLD', 'CASH_LIQUID'],
      restrictedCategories: ['LARGE_CAP_EQUITIES', 'EQUITY_FUNDS'],
      restrictedAssets: ['CORP-BBB-YLD'],
      maxExposurePerAsset: 0.25,
      maxExposurePerCategory: {
        GOVERNMENT_BONDS: 0.55,
        CORPORATE_BONDS: 0.35,
        GOLD: 0.15,
        CASH_LIQUID: 0.4,
      },
      minCashRequirementPct: 0.15,
      minCashRequirementAmount: 50000,
      maxDrawdownTolerancePct: 0.07,
      rebalancingPreference: 'THRESHOLD_3PCT',
      minLiquidityRequirement: 'HIGH',
      maxAllowedAssetRisk: 'LOW',
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    },
    {
      clientId: 'CLI-002',
      name: 'Client B — Vikram Mehta (Aggressive Growth)',
      clientCategory: 'AGGRESSIVE',
      initialInvestment: 1200000,
      investmentGoal: 'WEALTH_ACCUMULATION',
      riskTolerance: 'HIGH',
      investmentHorizonYears: 18,
      allowedCategories: [...ALL_ASSET_CATEGORIES],
      restrictedCategories: [],
      restrictedAssets: [],
      maxExposurePerAsset: 0.3,
      maxExposurePerCategory: {
        LARGE_CAP_EQUITIES: 0.55,
        EQUITY_FUNDS: 0.5,
        CORPORATE_BONDS: 0.3,
        GOVERNMENT_BONDS: 0.25,
        GOLD: 0.2,
        CASH_LIQUID: 0.2,
      },
      minCashRequirementPct: 0.03,
      minCashRequirementAmount: 25000,
      maxDrawdownTolerancePct: 0.3,
      rebalancingPreference: 'THRESHOLD_5PCT',
      minLiquidityRequirement: 'MEDIUM',
      maxAllowedAssetRisk: 'HIGH',
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    },
    {
      clientId: 'CLI-003',
      name: 'Client C — Clara Sterling (Balanced Core)',
      clientCategory: 'BALANCED',
      initialInvestment: 750000,
      investmentGoal: 'BALANCED_GROWTH',
      riskTolerance: 'MODERATE',
      investmentHorizonYears: 9,
      allowedCategories: [...ALL_ASSET_CATEGORIES],
      restrictedCategories: [],
      restrictedAssets: ['EQF-EM-GROWTH'],
      maxExposurePerAsset: 0.22,
      maxExposurePerCategory: {
        LARGE_CAP_EQUITIES: 0.35,
        EQUITY_FUNDS: 0.35,
        GOVERNMENT_BONDS: 0.4,
        CORPORATE_BONDS: 0.35,
        GOLD: 0.15,
        CASH_LIQUID: 0.25,
      },
      minCashRequirementPct: 0.08,
      minCashRequirementAmount: 40000,
      maxDrawdownTolerancePct: 0.15,
      rebalancingPreference: 'QUARTERLY',
      minLiquidityRequirement: 'MEDIUM',
      maxAllowedAssetRisk: 'MEDIUM',
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    },
    {
      clientId: 'CLI-004',
      name: 'Client D — Aarav Patel (Ethical / Category Restricted)',
      clientCategory: 'MODERATE',
      initialInvestment: 600000,
      investmentGoal: 'INCOME_GENERATION',
      riskTolerance: 'MODERATE',
      investmentHorizonYears: 7,
      allowedCategories: ['GOVERNMENT_BONDS', 'EQUITY_FUNDS', 'GOLD', 'CASH_LIQUID'],
      restrictedCategories: ['CORPORATE_BONDS', 'LARGE_CAP_EQUITIES'],
      restrictedAssets: ['EQF-EM-GROWTH'],
      maxExposurePerAsset: 0.25,
      maxExposurePerCategory: {
        GOVERNMENT_BONDS: 0.5,
        EQUITY_FUNDS: 0.4,
        GOLD: 0.2,
        CASH_LIQUID: 0.3,
      },
      minCashRequirementPct: 0.1,
      minCashRequirementAmount: 50000,
      maxDrawdownTolerancePct: 0.13,
      rebalancingPreference: 'THRESHOLD_5PCT',
      minLiquidityRequirement: 'HIGH',
      maxAllowedAssetRisk: 'MEDIUM',
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    },
    {
      clientId: 'CLI-005',
      name: 'Client E — Marcus Mercer (High Cash Liquidity Mandate)',
      clientCategory: 'BALANCED',
      initialInvestment: 2000000,
      investmentGoal: 'LIQUIDITY_RESERVE',
      riskTolerance: 'LOW',
      investmentHorizonYears: 5,
      allowedCategories: [
        'GOVERNMENT_BONDS',
        'CORPORATE_BONDS',
        'EQUITY_FUNDS',
        'GOLD',
        'CASH_LIQUID',
      ],
      restrictedCategories: ['LARGE_CAP_EQUITIES'],
      restrictedAssets: [],
      maxExposurePerAsset: 0.22,
      maxExposurePerCategory: {
        GOVERNMENT_BONDS: 0.45,
        CORPORATE_BONDS: 0.3,
        EQUITY_FUNDS: 0.25,
        GOLD: 0.15,
        CASH_LIQUID: 0.55,
      },
      minCashRequirementPct: 0.28,
      minCashRequirementAmount: 500000,
      maxDrawdownTolerancePct: 0.1,
      rebalancingPreference: 'MONTHLY',
      minLiquidityRequirement: 'HIGH',
      maxAllowedAssetRisk: 'MEDIUM',
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    },
  ];

  clients.push(...canonical);

  const categoriesDistribution: ClientCategory[] = [
    'CONSERVATIVE',
    'MODERATE',
    'BALANCED',
    'GROWTH',
    'AGGRESSIVE',
  ];

  const optionalRestrictable: AssetCategory[] = [
    'LARGE_CAP_EQUITIES',
    'CORPORATE_BONDS',
    'GOLD',
    'EQUITY_FUNDS',
  ];

  const optionalRestrictableAssets = [
    'LCE-TECH-LEAD',
    'EQF-EM-GROWTH',
    'CORP-BBB-YLD',
    'GLD-BULLION-ETF',
  ];

  const goalsByRisk: Record<RiskTolerance, InvestmentGoal[]> = {
    LOW: ['CAPITAL_PRESERVATION', 'INCOME_GENERATION', 'LIQUIDITY_RESERVE'],
    MODERATE: ['BALANCED_GROWTH', 'INCOME_GENERATION', 'RETIREMENT_CORPUS'],
    HIGH: ['WEALTH_ACCUMULATION', 'RETIREMENT_CORPUS', 'BALANCED_GROWTH'],
  };

  for (let idx = 6; idx <= 50; idx++) {
    const clientId = `CLI-${String(idx).padStart(3, '0')}`;
    const cat = categoriesDistribution[(idx - 1) % categoriesDistribution.length];
    const tpl = ARCHETYPES[cat];

    const name = `${FIRST_NAMES[idx - 1]} ${LAST_NAMES[idx - 1]}`;
    // Varied AUM buckets from $75k to $4.8M
    const aumBuckets = [75000, 150000, 280000, 450000, 680000, 950000, 1450000, 2400000, 3800000];
    const baseAum = rng.pick(aumBuckets);
    const jitter = 0.85 + rng.next() * 0.35;
    const initialInvestment = Math.round((baseAum * jitter) / 1000) * 1000;

    const horizon = rng.nextInt(tpl.horizonRange[0], tpl.horizonRange[1]);
    const riskTolerance = tpl.riskTolerance;
    const investmentGoal = rng.pick(goalsByRisk[riskTolerance]);

    // Build varied category restrictions (never restrict CASH_LIQUID or GOVERNMENT_BONDS simultaneously)
    const restrictedCategories: AssetCategory[] = [];
    if (cat === 'CONSERVATIVE') {
      restrictedCategories.push('LARGE_CAP_EQUITIES');
      if (idx % 2 === 0) restrictedCategories.push('EQUITY_FUNDS');
    } else if (idx % 4 === 0) {
      const extra = optionalRestrictable[idx % optionalRestrictable.length];
      if (!restrictedCategories.includes(extra)) restrictedCategories.push(extra);
    }

    const allowedCategories = tpl.defaultAllowed.filter(
      (c) => !restrictedCategories.includes(c)
    );
    if (!allowedCategories.includes('CASH_LIQUID')) allowedCategories.push('CASH_LIQUID');
    if (!allowedCategories.includes('GOVERNMENT_BONDS')) allowedCategories.push('GOVERNMENT_BONDS');

    const restrictedAssets: string[] = [];
    if (idx % 3 === 0) {
      restrictedAssets.push(optionalRestrictableAssets[idx % optionalRestrictableAssets.length]);
    }

    const maxExposurePerAsset = round2(
      tpl.maxAssetExposureRange[0] +
        rng.next() * (tpl.maxAssetExposureRange[1] - tpl.maxAssetExposureRange[0])
    );

    const minCashRequirementPct = round2(
      tpl.minCashRange[0] + rng.next() * (tpl.minCashRange[1] - tpl.minCashRange[0])
    );
    const minCashRequirementAmount = Math.round(
      (initialInvestment * minCashRequirementPct * 0.8) / 500
    ) * 500;

    const maxDrawdownTolerancePct = round2(
      tpl.maxDrawdownRange[0] +
        rng.next() * (tpl.maxDrawdownRange[1] - tpl.maxDrawdownRange[0])
    );

    const maxExposurePerCategory: Partial<Record<AssetCategory, number>> = {
      GOVERNMENT_BONDS: cat === 'CONSERVATIVE' ? 0.6 : 0.45,
      CORPORATE_BONDS: cat === 'CONSERVATIVE' ? 0.35 : 0.4,
      EQUITY_FUNDS: cat === 'AGGRESSIVE' || cat === 'GROWTH' ? 0.5 : cat === 'CONSERVATIVE' ? 0.15 : 0.35,
      LARGE_CAP_EQUITIES: cat === 'AGGRESSIVE' ? 0.55 : cat === 'GROWTH' ? 0.45 : cat === 'BALANCED' ? 0.35 : 0.2,
      GOLD: idx % 5 === 0 ? 0.25 : 0.18,
      CASH_LIQUID: 0.6,
    };

    const rebalancingPreference = REBALANCE_PREFS[idx % REBALANCE_PREFS.length];

    clients.push({
      clientId,
      name,
      clientCategory: cat,
      initialInvestment,
      investmentGoal,
      riskTolerance,
      investmentHorizonYears: horizon,
      allowedCategories,
      restrictedCategories,
      restrictedAssets,
      maxExposurePerAsset,
      maxExposurePerCategory,
      minCashRequirementPct,
      minCashRequirementAmount,
      maxDrawdownTolerancePct,
      rebalancingPreference,
      minLiquidityRequirement: tpl.minLiquidity,
      maxAllowedAssetRisk: tpl.maxAssetRisk,
      policyVersion: 1,
      policyValid: true,
      policyErrors: [],
    });
  }

  return clients;
}
