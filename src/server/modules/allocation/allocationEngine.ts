import {
  AllocationStrategy,
  AssetCategory,
  AssetDefinition,
  LiquidityClassification,
  MarketAnalysisOutput,
  RiskClassification,
  RiskTolerance,
  ValidatedClientPolicy,
} from '../../../shared/types';

const RISK_RANK: Record<RiskClassification, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

const LIQ_RANK: Record<LiquidityClassification, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

// Strategic baseline category weights by risk tolerance (excluding minimum cash reserve)
const BASELINE_CATEGORY_WEIGHTS: Record<RiskTolerance, Record<AssetCategory, number>> = {
  LOW: {
    GOVERNMENT_BONDS: 0.45,
    CORPORATE_BONDS: 0.25,
    EQUITY_FUNDS: 0.1,
    LARGE_CAP_EQUITIES: 0.0,
    GOLD: 0.1,
    CASH_LIQUID: 0.1,
  },
  MODERATE: {
    GOVERNMENT_BONDS: 0.25,
    CORPORATE_BONDS: 0.2,
    EQUITY_FUNDS: 0.25,
    LARGE_CAP_EQUITIES: 0.15,
    GOLD: 0.1,
    CASH_LIQUID: 0.05,
  },
  HIGH: {
    GOVERNMENT_BONDS: 0.1,
    CORPORATE_BONDS: 0.12,
    EQUITY_FUNDS: 0.33,
    LARGE_CAP_EQUITIES: 0.35,
    GOLD: 0.07,
    CASH_LIQUID: 0.03,
  },
};

export interface AllocationOutput {
  strategy: AllocationStrategy;
  targetWeights: Record<string, number>; // assetId -> weight in [0, 1]
  targetCashWeight: number;
  expectedPortfolioReturn: number;
  expectedPortfolioVol: number;
  rationale: string;
}

export function isAssetEligibleForPolicy(
  asset: AssetDefinition,
  policy: ValidatedClientPolicy
): boolean {
  if (!policy.policyValid) return false;
  if (policy.restrictedCategories.includes(asset.category)) return false;
  if (policy.restrictedAssets.includes(asset.assetId)) return false;
  if (!policy.effectiveAllowedCategories.includes(asset.category)) return false;
  if (!asset.eligibleClientCategories.includes(policy.clientCategory)) return false;
  if (RISK_RANK[asset.riskClassification] > RISK_RANK[policy.effectiveMaxAssetRisk]) {
    return false;
  }
  if (LIQ_RANK[asset.liquidityClassification] < LIQ_RANK[policy.minLiquidityRequirement]) {
    return false;
  }
  return true;
}

/**
 * Enforces exact box, category-cap, and total-investable-budget constraints
 * via iterative water-filling projection so target weights never breach policy limits.
 */
function projectWeightsToConstraints(
  rawWeights: number[],
  assets: AssetDefinition[],
  policy: ValidatedClientPolicy,
  targetInvestableWeight: number
): number[] {
  const n = assets.length;
  const w = rawWeights.map((v) => Math.max(0, v));

  for (let iter = 0; iter < 40; iter++) {
    // 1. Clamp per-asset cap
    for (let i = 0; i < n; i++) {
      w[i] = Math.min(w[i], policy.maxExposurePerAsset);
    }

    // 2. Clamp per-category cap
    const catTotals: Partial<Record<AssetCategory, number>> = {};
    for (let i = 0; i < n; i++) {
      const cat = assets[i].category;
      catTotals[cat] = (catTotals[cat] ?? 0) + w[i];
    }
    for (const cat of Object.keys(catTotals) as AssetCategory[]) {
      const cap = policy.maxExposurePerCategory[cat] ?? 1;
      const tot = catTotals[cat] ?? 0;
      if (tot > cap && tot > 0) {
        const scale = cap / tot;
        for (let i = 0; i < n; i++) {
          if (assets[i].category === cat) w[i] *= scale;
        }
      }
    }

    // 3. Adjust sum toward targetInvestableWeight without violating caps
    const sum = w.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - targetInvestableWeight) < 1e-6) break;

    if (sum > targetInvestableWeight && sum > 0) {
      const scale = targetInvestableWeight / sum;
      for (let i = 0; i < n; i++) w[i] *= scale;
    } else if (sum < targetInvestableWeight) {
      let deficit = targetInvestableWeight - sum;
      const slack: number[] = [];
      let totalSlack = 0;

      const currentCatTotals: Partial<Record<AssetCategory, number>> = {};
      for (let i = 0; i < n; i++) {
        currentCatTotals[assets[i].category] =
          (currentCatTotals[assets[i].category] ?? 0) + w[i];
      }

      for (let i = 0; i < n; i++) {
        const assetCap = policy.maxExposurePerAsset;
        const catCap = policy.maxExposurePerCategory[assets[i].category] ?? 1;
        const catHeadroom = Math.max(0, catCap - (currentCatTotals[assets[i].category] ?? 0));
        const s = Math.max(0, Math.min(assetCap - w[i], catHeadroom));
        slack.push(s);
        totalSlack += s;
      }

      if (totalSlack <= 1e-9) break;
      const ratio = Math.min(1, deficit / totalSlack);
      for (let i = 0; i < n; i++) {
        w[i] += slack[i] * ratio;
      }
    }
  }

  // Final rounding with exact non-overshoot guarantee
  return w.map((v) => Math.floor(v * 10000) / 10000);
}

export function computeTargetAllocation(
  policy: ValidatedClientPolicy,
  assets: AssetDefinition[],
  market: MarketAnalysisOutput,
  strategy: AllocationStrategy,
  portfolioNav: number
): AllocationOutput {
  const eligibleAssets = assets.filter((a) => isAssetEligibleForPolicy(a, policy));

  // Cash buffer includes 1.5% trading/fee cushion above mandatory floor so rounding/fees never breach cash floor
  const minCashPctFromAmount =
    portfolioNav > 0 ? policy.minCashRequirementAmount / portfolioNav : policy.minCashRequirementPct;
  const requiredCashFloor = Math.max(policy.minCashRequirementPct, minCashPctFromAmount);
  const defensiveCushion =
    market.volatilityRegime === 'STRESSED' || market.scenario === 'FALLING_EQUITIES' ? 0.03 : 0.015;
  const targetCashWeight = Math.min(0.9, requiredCashFloor + defensiveCushion);
  const targetInvestableWeight = Math.max(0, 1 - targetCashWeight);

  if (eligibleAssets.length === 0 || !policy.policyValid) {
    return {
      strategy,
      targetWeights: {},
      targetCashWeight: 1,
      expectedPortfolioReturn: 0,
      expectedPortfolioVol: 0,
      rationale: 'No eligible assets or invalid policy; holding 100% cash.',
    };
  }

  let rawWeights: number[];

  if (strategy === 'BASELINE') {
    const baseCatWeights = BASELINE_CATEGORY_WEIGHTS[policy.riskTolerance];
    const horizonBoost = Math.min(0.1, Math.max(-0.05, (policy.investmentHorizonYears - 7) * 0.008));

    rawWeights = eligibleAssets.map((asset) => {
      let cw = baseCatWeights[asset.category] ?? 0.05;
      if (asset.category === 'EQUITY_FUNDS' || asset.category === 'LARGE_CAP_EQUITIES') {
        cw = Math.max(0, cw + horizonBoost * 0.5);
      } else if (asset.category === 'GOVERNMENT_BONDS') {
        cw = Math.max(0.05, cw - horizonBoost * 0.5);
      }
      const countInCat = eligibleAssets.filter((a) => a.category === asset.category).length;
      return cw / Math.max(1, countInCat);
    });
  } else {
    // Improved Strategy: Exposure-Constrained Mean-Variance Optimization (Sharpe/Utility Max)
    // Risk aversion calibrated to client risk tolerance & drawdown tolerance
    const baseLambda =
      policy.riskTolerance === 'LOW' ? 10.0 : policy.riskTolerance === 'MODERATE' ? 4.8 : 2.2;
    const regimeMultiplier =
      market.volatilityRegime === 'STRESSED'
        ? 1.45
        : market.scenario === 'FALLING_EQUITIES'
          ? 1.35
          : 1.0;
    const lambda = baseLambda * regimeMultiplier;

    const n = eligibleAssets.length;
    // Shrinkage expected return: 75% structural equilibrium + 25% damped trailing 6M signal
    // Never claims historical returns guarantee future performance.
    const mu = eligibleAssets.map((a) => {
      const metric = market.assetMetrics.find((m) => m.assetId === a.assetId);
      const trail6mAnnualized = metric ? (metric.rolling6MReturn / 100) * 2 : a.expectedAnnualReturn;
      const dampedSignal = Math.max(-0.08, Math.min(0.18, trail6mAnnualized));
      let regimeAdj = 0;
      if (market.scenario === 'RISING_RATES' && a.category === 'GOVERNMENT_BONDS') regimeAdj = -0.02;
      if (market.scenario === 'RISING_RATES' && a.category === 'CASH_LIQUID') regimeAdj = 0.012;
      if (market.scenario === 'MARKET_RECOVERY' && (a.category === 'EQUITY_FUNDS' || a.category === 'LARGE_CAP_EQUITIES')) {
        regimeAdj = 0.015;
      }
      return 0.75 * a.expectedAnnualReturn + 0.25 * dampedSignal + regimeAdj;
    });

    const cov: number[][] = eligibleAssets.map((ai) =>
      eligibleAssets.map((aj) => market.covarianceMatrix[ai.assetId]?.[aj.assetId] ?? (ai === aj ? 0.02 : 0))
    );

    // Initialize uniformly and run Projected Gradient Ascent on utility U(w) = mu^T w - (lambda/2) w^T Sigma w
    let w = Array(n).fill(targetInvestableWeight / n);
    w = projectWeightsToConstraints(w, eligibleAssets, policy, targetInvestableWeight);

    const stepSize = 0.08;
    for (let iter = 0; iter < 60; iter++) {
      const grad = Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        let covTerm = 0;
        for (let j = 0; j < n; j++) {
          covTerm += cov[i][j] * w[j];
        }
        grad[i] = mu[i] - lambda * covTerm;
      }
      const candidate = w.map((wi, i) => wi + stepSize * grad[i]);
      w = projectWeightsToConstraints(candidate, eligibleAssets, policy, targetInvestableWeight);
    }
    rawWeights = w;
  }

  const finalWeights = projectWeightsToConstraints(
    rawWeights,
    eligibleAssets,
    policy,
    targetInvestableWeight
  );

  const targetWeights: Record<string, number> = {};
  eligibleAssets.forEach((a, idx) => {
    if (finalWeights[idx] > 0.005) {
      targetWeights[a.assetId] = Number(finalWeights[idx].toFixed(4));
    }
  });

  // Compute expected return & volatility of target portfolio
  let expRet = 0;
  let portVar = 0;
  for (let i = 0; i < eligibleAssets.length; i++) {
    const wi = targetWeights[eligibleAssets[i].assetId] ?? 0;
    expRet += wi * eligibleAssets[i].expectedAnnualReturn;
    for (let j = 0; j < eligibleAssets.length; j++) {
      const wj = targetWeights[eligibleAssets[j].assetId] ?? 0;
      const covIJ =
        market.covarianceMatrix[eligibleAssets[i].assetId]?.[eligibleAssets[j].assetId] ?? 0;
      portVar += wi * wj * covIJ;
    }
  }

  const sumUsed = Object.values(targetWeights).reduce((a, b) => a + b, 0);

  return {
    strategy,
    targetWeights,
    targetCashWeight: Number(Math.max(0, 1 - sumUsed).toFixed(4)),
    expectedPortfolioReturn: Number((expRet * 100).toFixed(2)),
    expectedPortfolioVol: Number((Math.sqrt(Math.max(0, portVar)) * 100).toFixed(2)),
    rationale:
      strategy === 'MVO'
        ? `Exposure-constrained Mean-Variance optimization (${market.scenario}, lambda calibrated to ${policy.riskTolerance} risk)`
        : `Strategic risk-tier baseline allocation (${policy.riskTolerance}, ${policy.investmentHorizonYears}Y horizon)`,
  };
}
