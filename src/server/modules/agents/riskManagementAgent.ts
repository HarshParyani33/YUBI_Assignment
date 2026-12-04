import {
  AssetDefinition,
  MarketAnalysisOutput,
  ProposedTrade,
  RiskEvaluationResult,
  RiskTolerance,
  ValidatedClientPolicy,
} from '../../../shared/types';
import { d } from '../../../shared/decimal';
import { PortfolioDoc } from '../../db/models';

const MAX_PORTFOLIO_VOL_BY_RISK: Record<RiskTolerance, number> = {
  LOW: 0.1, // 10% annualized vol cap for conservative/low risk
  MODERATE: 0.16, // 16% annualized vol cap
  HIGH: 0.25, // 25% annualized vol cap
};

export class RiskManagementAgent {
  /**
   * Evaluates post-trade exposure, HHI concentration, estimated annualized portfolio
   * volatility, and drawdown limits. Flags unsuitable risk proposals before Compliance.
   */
  evaluate(
    proposal: ProposedTrade,
    policy: ValidatedClientPolicy,
    portfolio: PortfolioDoc,
    assets: AssetDefinition[],
    market: MarketAnalysisOutput
  ): RiskEvaluationResult {
    const assetMap = new Map(assets.map((a) => [a.assetId, a]));
    const targetAsset = assetMap.get(proposal.assetId);
    const flags: string[] = [];

    if (!targetAsset) {
      return {
        proposalId: proposal.proposalId,
        clientId: proposal.clientId,
        approved: false,
        postTradePortfolioVol: 0,
        postTradeHHI: 1,
        postTradeAssetWeight: 0,
        postTradeCategoryWeight: 0,
        currentDrawdownPct: portfolio.currentDrawdownPct,
        drawdownBreached: false,
        flags: ['UNKNOWN_ASSET'],
        reason: `Unknown asset ${proposal.assetId}`,
        evaluatedAt: new Date().toISOString(),
      };
    }

    // Build post-trade holdings map
    const postValues = new Map<string, number>();
    let holdingsSum = d(0);
    for (const h of portfolio.holdings) {
      const a = assetMap.get(h.assetId);
      if (!a) continue;
      const val = d(h.units).times(a.currentPrice);
      postValues.set(h.assetId, val.toNumber());
      holdingsSum = holdingsSum.plus(val);
    }

    const notional = d(proposal.estimatedNotional);
    const fee = d(proposal.estimatedFee);
    const prevAssetVal = d(postValues.get(proposal.assetId) ?? 0);

    let postAssetVal: number;
    let postCash: number;
    if (proposal.side === 'BUY') {
      postAssetVal = prevAssetVal.plus(notional).toNumber();
      postCash = d(portfolio.cashBalance).minus(notional).minus(fee).toNumber();
    } else {
      postAssetVal = Math.max(0, prevAssetVal.minus(notional).toNumber());
      postCash = d(portfolio.cashBalance).plus(notional).minus(fee).toNumber();
    }

    postValues.set(proposal.assetId, postAssetVal);
    const postHoldingsSum = Array.from(postValues.values()).reduce((a, b) => a + b, 0);
    const postNav = Math.max(1e-6, postHoldingsSum + postCash);

    const postWeights = new Map<string, number>();
    let hhi = Math.pow(Math.max(0, postCash) / postNav, 2);
    let postTradeCategoryWeight = 0;

    for (const [aid, val] of postValues.entries()) {
      const w = Math.max(0, val) / postNav;
      postWeights.set(aid, w);
      hhi += w * w;
      const a = assetMap.get(aid);
      if (a && a.category === targetAsset.category) {
        postTradeCategoryWeight += w;
      }
    }

    const postTradeAssetWeight = postWeights.get(proposal.assetId) ?? 0;

    // Estimate post-trade annualized volatility from covariance matrix
    let portVar = 0;
    for (const [aid1, w1] of postWeights.entries()) {
      for (const [aid2, w2] of postWeights.entries()) {
        const cov = market.covarianceMatrix[aid1]?.[aid2] ?? 0;
        portVar += w1 * w2 * cov;
      }
    }
    const postTradePortfolioVol = Math.sqrt(Math.max(0, portVar));

    const maxVol = MAX_PORTFOLIO_VOL_BY_RISK[policy.riskTolerance];
    const drawdownBreached = portfolio.currentDrawdownPct >= policy.maxDrawdownTolerancePct;

    if (proposal.side === 'BUY') {
      if (postTradeAssetWeight > policy.maxExposurePerAsset + 0.002) {
        flags.push(
          `Asset exposure ${(postTradeAssetWeight * 100).toFixed(2)}% exceeds cap ${(policy.maxExposurePerAsset * 100).toFixed(1)}%`
        );
      }
      const catCap = policy.maxExposurePerCategory[targetAsset.category];
      if (catCap !== undefined && postTradeCategoryWeight > catCap + 0.002) {
        flags.push(
          `Category ${targetAsset.category} exposure ${(postTradeCategoryWeight * 100).toFixed(2)}% exceeds cap ${(catCap * 100).toFixed(1)}%`
        );
      }
      if (
        postTradePortfolioVol > maxVol &&
        (targetAsset.category === 'EQUITY_FUNDS' || targetAsset.category === 'LARGE_CAP_EQUITIES')
      ) {
        flags.push(
          `Post-trade portfolio vol ${(postTradePortfolioVol * 100).toFixed(2)}% exceeds ${policy.riskTolerance} limit ${(maxVol * 100).toFixed(1)}%`
        );
      }
      if (
        drawdownBreached &&
        (targetAsset.riskClassification === 'HIGH' ||
          targetAsset.category === 'LARGE_CAP_EQUITIES' ||
          targetAsset.category === 'EQUITY_FUNDS')
      ) {
        flags.push(
          `Drawdown ${(portfolio.currentDrawdownPct * 100).toFixed(2)}% breaches tolerance ${(policy.maxDrawdownTolerancePct * 100).toFixed(1)}%; blocking equity additions`
        );
      }
    }

    const approved = flags.length === 0;

    return {
      proposalId: proposal.proposalId,
      clientId: proposal.clientId,
      approved,
      postTradePortfolioVol: Number(postTradePortfolioVol.toFixed(4)),
      postTradeHHI: Number(hhi.toFixed(4)),
      postTradeAssetWeight: Number(postTradeAssetWeight.toFixed(4)),
      postTradeCategoryWeight: Number(postTradeCategoryWeight.toFixed(4)),
      currentDrawdownPct: portfolio.currentDrawdownPct,
      drawdownBreached,
      flags,
      reason: approved
        ? `Risk checks passed (Vol ${(postTradePortfolioVol * 100).toFixed(2)}%, HHI ${hhi.toFixed(3)})`
        : flags.join('; '),
      evaluatedAt: new Date().toISOString(),
    };
  }
}
