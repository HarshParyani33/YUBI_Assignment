import {
  AllocationStrategy,
  AssetDefinition,
  MarketAnalysisOutput,
  ProposedTrade,
  ValidatedClientPolicy,
} from '../../../shared/types';
import { calcFee, d, roundMoney, roundUnits } from '../../../shared/decimal';
import { PortfolioDoc } from '../../db/models';
import { computeTargetAllocation } from '../allocation/allocationEngine';

export interface PortfolioProposalBundle {
  clientId: string;
  targetWeights: Record<string, number>;
  rebalanceTriggered: boolean;
  triggerReason: string;
  proposals: ProposedTrade[];
}

export class PortfolioManagerAgent {
  /**
   * Reviews a client's current holdings, determines whether rebalancing or
   * drawdown de-risking is needed, computes target allocation, and generates
   * ordered SELL-first then BUY trade proposals using decimal.js precision.
   */
  generateProposals(
    policy: ValidatedClientPolicy,
    portfolio: PortfolioDoc,
    assets: AssetDefinition[],
    market: MarketAnalysisOutput,
    strategy: AllocationStrategy,
    month: number
  ): PortfolioProposalBundle {
    const assetMap = new Map(assets.map((a) => [a.assetId, a]));

    // Calculate live NAV from holdings + cash
    let holdingsNav = d(0);
    const currentValues = new Map<string, number>();
    for (const h of portfolio.holdings) {
      const asset = assetMap.get(h.assetId);
      if (!asset) continue;
      const val = d(h.units).times(asset.currentPrice);
      holdingsNav = holdingsNav.plus(val);
      currentValues.set(h.assetId, val.toNumber());
    }
    const navDec = holdingsNav.plus(portfolio.cashBalance);
    const nav = navDec.toNumber();

    if (!policy.policyValid || portfolio.status === 'POLICY_BLOCKED' || nav <= 0) {
      return {
        clientId: policy.clientId,
        targetWeights: {},
        rebalanceTriggered: false,
        triggerReason: 'Policy invalid or portfolio blocked',
        proposals: [],
      };
    }

    const allocation = computeTargetAllocation(policy, assets, market, strategy, nav);
    const targetWeights = allocation.targetWeights;

    // Determine rebalancing trigger
    const isInitial = month === 1 && portfolio.holdings.length === 0;
    const isDeRisk = portfolio.currentDrawdownPct >= policy.maxDrawdownTolerancePct * 0.85;

    let maxDrift = 0;
    const allAssetIds = new Set([
      ...Object.keys(targetWeights),
      ...portfolio.holdings.map((h) => h.assetId),
    ]);
    for (const aid of allAssetIds) {
      const curW = nav > 0 ? (currentValues.get(aid) ?? 0) / nav : 0;
      const tgtW = targetWeights[aid] ?? 0;
      maxDrift = Math.max(maxDrift, Math.abs(curW - tgtW));
    }

    let rebalanceTriggered = false;
    let triggerReason = 'Drift within tolerance';

    if (isInitial) {
      rebalanceTriggered = true;
      triggerReason = 'Initial Month 1 portfolio deployment';
    } else if (isDeRisk) {
      rebalanceTriggered = true;
      triggerReason = `Drawdown caution (${(portfolio.currentDrawdownPct * 100).toFixed(2)}% vs ${(policy.maxDrawdownTolerancePct * 100).toFixed(1)}% limit)`;
    } else if (policy.rebalancingPreference === 'MONTHLY') {
      rebalanceTriggered = maxDrift > 0.015;
      triggerReason = rebalanceTriggered ? `Monthly rebalance (drift ${(maxDrift * 100).toFixed(2)}%)` : 'Minimal drift';
    } else if (policy.rebalancingPreference === 'QUARTERLY') {
      rebalanceTriggered = month % 3 === 0 && maxDrift > 0.015;
      triggerReason = rebalanceTriggered ? `Quarterly rebalance (drift ${(maxDrift * 100).toFixed(2)}%)` : 'Not quarterly / low drift';
    } else if (policy.rebalancingPreference === 'THRESHOLD_3PCT') {
      rebalanceTriggered = maxDrift >= 0.03;
      triggerReason = rebalanceTriggered ? `3% drift threshold breached (${(maxDrift * 100).toFixed(2)}%)` : 'Within 3% band';
    } else {
      rebalanceTriggered = maxDrift >= 0.05;
      triggerReason = rebalanceTriggered ? `5% drift threshold breached (${(maxDrift * 100).toFixed(2)}%)` : 'Within 5% band';
    }

    if (!rebalanceTriggered) {
      return {
        clientId: policy.clientId,
        targetWeights,
        rebalanceTriggered: false,
        triggerReason,
        proposals: [],
      };
    }

    const sells: ProposedTrade[] = [];
    const buys: ProposedTrade[] = [];
    const source: ProposedTrade['source'] = isInitial
      ? 'INITIAL_ALLOCATION'
      : isDeRisk
        ? 'DE_RISK'
        : 'REBALANCE';

    let seq = 1;

    // Track projected available cash after sells so buys stay realistic
    let projectedCash = d(portfolio.cashBalance);
    const minCashFloor = d(
      Math.max(policy.minCashRequirementAmount, nav * policy.minCashRequirementPct)
    );

    // 1. Generate SELL orders first for overweight or ineligible holdings
    for (const h of portfolio.holdings) {
      const asset = assetMap.get(h.assetId);
      if (!asset) continue;
      const curUnits = d(h.units);
      if (curUnits.lte(0)) continue;

      const curVal = curUnits.times(asset.currentPrice);
      const curWeight = curVal.div(navDec).toNumber();
      const tgtWeight = targetWeights[h.assetId] ?? 0;

      if (curWeight - tgtWeight > 0.01 || tgtWeight === 0) {
        const targetVal = navDec.times(tgtWeight);
        const sellVal = curVal.minus(targetVal);
        if (sellVal.lt(250)) continue;

        const rawUnits = sellVal.div(asset.currentPrice);
        const qty = rawUnits.gt(curUnits) ? curUnits : rawUnits;
        const qtyStr = roundUnits(qty);
        if (d(qtyStr).lte(0)) continue;

        const notional = d(qtyStr).times(asset.currentPrice);
        const fee = calcFee(notional, asset.feeBps);
        projectedCash = projectedCash.plus(notional).minus(fee);

        const proposalId = `PROP-${policy.clientId}-M${month}-${seq}`;
        sells.push({
          proposalId,
          idempotencyKey: `IDEMP-${policy.clientId}-M${month}-${asset.assetId}-SELL-${seq}`,
          clientId: policy.clientId,
          month,
          assetId: asset.assetId,
          symbol: asset.symbol,
          category: asset.category,
          side: 'SELL',
          quantity: qtyStr,
          estimatedPrice: String(asset.currentPrice),
          estimatedNotional: roundMoney(notional),
          estimatedFee: roundMoney(fee),
          targetWeightPct: Number((tgtWeight * 100).toFixed(2)),
          currentWeightPct: Number((curWeight * 100).toFixed(2)),
          strategy,
          source,
          rationale: `${allocation.rationale}: trim ${asset.symbol} from ${(curWeight * 100).toFixed(1)}% to ${(tgtWeight * 100).toFixed(1)}%`,
        });
        seq++;
      }
    }

    // 2. Generate BUY orders for underweight target positions
    for (const [assetId, tgtWeight] of Object.entries(targetWeights)) {
      const asset = assetMap.get(assetId);
      if (!asset) continue;
      const curValNum = currentValues.get(assetId) ?? 0;
      const curWeight = nav > 0 ? curValNum / nav : 0;

      if (tgtWeight - curWeight > 0.01) {
        const desiredBuyVal = navDec.times(tgtWeight).minus(curValNum);
        const deployableCash = projectedCash.minus(minCashFloor);
        if (deployableCash.lte(asset.minimumInvestment)) continue;

        // Leave room for fee
        const feeMultiplier = d(1).plus(d(asset.feeBps).div(10000));
        const maxNotional = deployableCash.div(feeMultiplier);
        const cappedNotional = desiredBuyVal.gt(maxNotional) ? maxNotional : desiredBuyVal;

        if (cappedNotional.lt(Math.max(250, asset.minimumInvestment))) continue;

        const qtyStr = roundUnits(cappedNotional.div(asset.currentPrice));
        if (d(qtyStr).lte(0)) continue;

        const notional = d(qtyStr).times(asset.currentPrice);
        if (notional.lt(asset.minimumInvestment)) continue;

        const fee = calcFee(notional, asset.feeBps);
        projectedCash = projectedCash.minus(notional).minus(fee);

        const proposalId = `PROP-${policy.clientId}-M${month}-${seq}`;
        buys.push({
          proposalId,
          idempotencyKey: `IDEMP-${policy.clientId}-M${month}-${asset.assetId}-BUY-${seq}`,
          clientId: policy.clientId,
          month,
          assetId: asset.assetId,
          symbol: asset.symbol,
          category: asset.category,
          side: 'BUY',
          quantity: qtyStr,
          estimatedPrice: String(asset.currentPrice),
          estimatedNotional: roundMoney(notional),
          estimatedFee: roundMoney(fee),
          targetWeightPct: Number((tgtWeight * 100).toFixed(2)),
          currentWeightPct: Number((curWeight * 100).toFixed(2)),
          strategy,
          source,
          rationale: `${allocation.rationale}: allocate ${asset.symbol} toward ${(tgtWeight * 100).toFixed(1)}% target`,
        });
        seq++;
      }
    }

    return {
      clientId: policy.clientId,
      targetWeights,
      rebalanceTriggered: true,
      triggerReason,
      proposals: [...sells, ...buys],
    };
  }
}
