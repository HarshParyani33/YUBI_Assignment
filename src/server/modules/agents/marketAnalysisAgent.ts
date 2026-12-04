import {
  ALL_ASSET_CATEGORIES,
  AssetCategory,
  AssetDefinition,
  MarketAnalysisOutput,
  MarketAssetMetric,
  MarketScenario,
} from '../../../shared/types';

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function sampleStd(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance =
    arr.reduce((acc, v) => acc + (v - m) * (v - m), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function compoundReturn(returns: number[]): number {
  return returns.reduce((acc, r) => acc * (1 + r), 1) - 1;
}

export class MarketAnalysisAgent {
  /**
   * Computes realized returns, rolling momentum, annualized volatility,
   * regularized covariance matrix, and macroeconomic regime summary.
   */
  analyze(
    assets: AssetDefinition[],
    month: number,
    scenario: MarketScenario
  ): MarketAnalysisOutput {
    const assetMetrics: MarketAssetMetric[] = assets.map((asset) => {
      const rets = asset.historicalReturns;
      const last = rets.length > 0 ? rets[rets.length - 1] : 0;
      const r3 = compoundReturn(rets.slice(-3));
      const r6 = compoundReturn(rets.slice(-6));
      const vol = sampleStd(rets.slice(-12)) * Math.sqrt(12);

      return {
        assetId: asset.assetId,
        symbol: asset.symbol,
        category: asset.category,
        currentPrice: asset.currentPrice,
        monthlyReturn: Number((last * 100).toFixed(3)),
        rolling3MReturn: Number((r3 * 100).toFixed(3)),
        rolling6MReturn: Number((r6 * 100).toFixed(3)),
        realizedAnnualVol: Number((vol * 100).toFixed(3)),
      };
    });

    const categoryReturns: Record<AssetCategory, number> = {} as Record<AssetCategory, number>;
    for (const cat of ALL_ASSET_CATEGORIES) {
      const catMetrics = assetMetrics.filter((m) => m.category === cat);
      categoryReturns[cat] =
        catMetrics.length > 0
          ? Number(mean(catMetrics.map((m) => m.monthlyReturn)).toFixed(3))
          : 0;
    }

    // Build regularized annualized sample covariance matrix across trailing 12M returns
    const covarianceMatrix: Record<string, Record<string, number>> = {};
    const lookback = 12;
    const means = assets.map((a) => mean(a.historicalReturns.slice(-lookback)));

    for (let i = 0; i < assets.length; i++) {
      covarianceMatrix[assets[i].assetId] = {};
      const ri = assets[i].historicalReturns.slice(-lookback);
      for (let j = 0; j < assets.length; j++) {
        const rj = assets[j].historicalReturns.slice(-lookback);
        const len = Math.min(ri.length, rj.length);
        let cov = 0;
        if (len >= 2) {
          let sum = 0;
          for (let k = 0; k < len; k++) {
            sum += (ri[ri.length - len + k] - means[i]) * (rj[rj.length - len + k] - means[j]);
          }
          cov = (sum / (len - 1)) * 12; // annualized
        }
        // Ledoit-Wolf style diagonal shrinkage (15%) for positive definiteness
        if (i === j) {
          const priorVar = assets[i].annualizedVolatility * assets[i].annualizedVolatility;
          cov = 0.85 * cov + 0.15 * priorVar + 1e-6;
        } else {
          cov = 0.85 * cov;
        }
        covarianceMatrix[assets[i].assetId][assets[j].assetId] = cov;
      }
    }

    const equityRet3M = mean(
      assetMetrics
        .filter((m) => m.category === 'EQUITY_FUNDS' || m.category === 'LARGE_CAP_EQUITIES')
        .map((m) => m.rolling3MReturn)
    );
    const bondRet3M = mean(
      assetMetrics
        .filter((m) => m.category === 'GOVERNMENT_BONDS')
        .map((m) => m.rolling3MReturn)
    );
    const avgEqVol = mean(
      assetMetrics
        .filter((m) => m.category === 'EQUITY_FUNDS' || m.category === 'LARGE_CAP_EQUITIES')
        .map((m) => m.realizedAnnualVol)
    );

    const equityTrend: MarketAnalysisOutput['equityTrend'] =
      equityRet3M > 2.5 ? 'BULLISH' : equityRet3M < -2.0 ? 'BEARISH' : 'NEUTRAL';

    const rateEnvironment: MarketAnalysisOutput['rateEnvironment'] =
      scenario === 'RISING_RATES' || bondRet3M < -1.0
        ? 'RISING'
        : bondRet3M > 1.5
          ? 'FALLING'
          : 'STABLE';

    const volatilityRegime: MarketAnalysisOutput['volatilityRegime'] =
      avgEqVol > 22 || scenario === 'HIGH_VOLATILITY'
        ? 'STRESSED'
        : avgEqVol > 16 || scenario === 'FALLING_EQUITIES'
          ? 'ELEVATED'
          : 'LOW';

    return {
      month,
      scenario,
      regimeConfidence: 0.92,
      equityTrend,
      rateEnvironment,
      volatilityRegime,
      categoryReturns,
      assetMetrics,
      covarianceMatrix,
      summary: `Month ${month} (${scenario}): Equities ${equityTrend} (3M ${equityRet3M.toFixed(2)}%), Rates ${rateEnvironment}, Vol ${volatilityRegime} (${avgEqVol.toFixed(1)}% ann.)`,
      analyzedAt: new Date().toISOString(),
    };
  }
}
