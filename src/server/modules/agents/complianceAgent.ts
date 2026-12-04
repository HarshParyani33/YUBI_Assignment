import {
  AssetDefinition,
  ComplianceCheckDetail,
  ComplianceDecision,
  ComplianceRuleCode,
  LiquidityClassification,
  ProposedTrade,
  RiskClassification,
  RiskEvaluationResult,
  ValidatedClientPolicy,
} from '../../../shared/types';
import { d } from '../../../shared/decimal';
import { PortfolioDoc } from '../../db/models';

const RISK_ORDER: Record<RiskClassification, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

const LIQ_ORDER: Record<LiquidityClassification, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

export interface ComplianceContext {
  proposal: ProposedTrade;
  policy: ValidatedClientPolicy;
  portfolio: PortfolioDoc;
  asset: AssetDefinition | undefined;
  allAssets: AssetDefinition[];
  riskEvaluation: RiskEvaluationResult;
  existingIdempotencyKeys?: Set<string>;
}

export class ComplianceAgent {
  /**
   * Deterministic, non-bypassable Pre-Trade Compliance Validation Engine.
   * Evaluates every mandatory policy, suitability, exposure, cash, isolation,
   * and idempotency rule. Never allows overrides.
   */
  validateTrade(ctx: ComplianceContext): ComplianceDecision {
    const { proposal, policy, portfolio, asset, allAssets, riskEvaluation } = ctx;
    const checks: ComplianceCheckDetail[] = [];

    const addCheck = (ruleCode: ComplianceRuleCode, passed: boolean, detail: string) => {
      checks.push({ ruleCode, passed, detail });
    };

    // Rule 11: Valid & complete client policy must exist
    addCheck(
      'RULE_11_INVALID_POLICY',
      Boolean(policy.policyValid && policy.conflicts.length === 0),
      policy.policyValid
        ? 'Client policy is valid and complete'
        : `Invalid/incomplete client policy: ${policy.policyErrors.join('; ')}`
    );

    // Rule 12: Tenant isolation (trade belongs strictly to matching client portfolio)
    const tenantOk =
      Boolean(proposal.clientId) &&
      proposal.clientId === policy.clientId &&
      proposal.clientId === portfolio.clientId;
    addCheck(
      'RULE_12_TENANT_ISOLATION',
      tenantOk,
      tenantOk
        ? `Client isolation verified (${proposal.clientId})`
        : `Cross-client mismatch: proposal=${proposal.clientId}, policy=${policy.clientId}, portfolio=${portfolio.clientId}`
    );

    // Rule 16: Duplicate idempotency check
    const dupIdemp = ctx.existingIdempotencyKeys?.has(proposal.idempotencyKey) ?? false;
    addCheck(
      'RULE_16_DUPLICATE_IDEMPOTENCY',
      !dupIdemp,
      !dupIdemp
        ? `Idempotency key ${proposal.idempotencyKey} is fresh`
        : `Duplicate idempotency key detected: ${proposal.idempotencyKey}`
    );

    if (!asset) {
      addCheck(
        'RULE_02_RESTRICTED_ASSET',
        false,
        `Asset ${proposal.assetId} does not exist in approved simulated universe`
      );
      return this.buildDecision(proposal, policy, checks);
    }

    // Rule 1 & 2 & 3: Category and Asset Restrictions (enforced for BUY; SELL allowed to exit non-compliant legacy positions)
    if (proposal.side === 'BUY') {
      const catRestricted = policy.restrictedCategories.includes(asset.category);
      addCheck(
        'RULE_01_RESTRICTED_CATEGORY',
        !catRestricted,
        !catRestricted
          ? `Category ${asset.category} is not restricted`
          : `Category ${asset.category} is explicitly restricted for ${policy.clientId}`
      );

      const assetRestricted = policy.restrictedAssets.includes(asset.assetId);
      addCheck(
        'RULE_02_RESTRICTED_ASSET',
        !assetRestricted,
        !assetRestricted
          ? `Asset ${asset.assetId} is not restricted`
          : `Asset ${asset.assetId} is explicitly restricted for ${policy.clientId}`
      );

      const catAllowed = policy.effectiveAllowedCategories.includes(asset.category);
      addCheck(
        'RULE_03_DISALLOWED_CATEGORY',
        catAllowed,
        catAllowed
          ? `Category ${asset.category} is in client's permitted categories`
          : `Category ${asset.category} is not in client's allowedCategories`
      );

      // Suitability checks (Rules 7, 8, 9, 10)
      const riskSuitable =
        RISK_ORDER[asset.riskClassification] <= RISK_ORDER[policy.effectiveMaxAssetRisk];
      addCheck(
        'RULE_07_SUITABILITY_RISK_MISMATCH',
        riskSuitable,
        riskSuitable
          ? `Asset risk (${asset.riskClassification}) within client max (${policy.effectiveMaxAssetRisk})`
          : `Asset risk (${asset.riskClassification}) exceeds client risk limit (${policy.effectiveMaxAssetRisk})`
      );

      const categoryEligible = asset.eligibleClientCategories.includes(policy.clientCategory);
      addCheck(
        'RULE_08_SUITABILITY_CLIENT_CATEGORY',
        categoryEligible,
        categoryEligible
          ? `Client tier ${policy.clientCategory} eligible for ${asset.symbol}`
          : `Asset ${asset.symbol} is unsuitable for ${policy.clientCategory} clients`
      );

      const liqOk =
        LIQ_ORDER[asset.liquidityClassification] >= LIQ_ORDER[policy.minLiquidityRequirement];
      addCheck(
        'RULE_09_SUITABILITY_LIQUIDITY',
        liqOk,
        liqOk
          ? `Asset liquidity (${asset.liquidityClassification}) meets minimum (${policy.minLiquidityRequirement})`
          : `Asset liquidity (${asset.liquidityClassification}) below required (${policy.minLiquidityRequirement})`
      );

      const notionalDec = d(proposal.estimatedNotional);
      const minInvOk = notionalDec.gte(asset.minimumInvestment);
      addCheck(
        'RULE_10_MINIMUM_INVESTMENT',
        minInvOk,
        minInvOk
          ? `Order notional $${notionalDec.toFixed(2)} meets minimum $${asset.minimumInvestment}`
          : `Order notional $${notionalDec.toFixed(2)} below asset minimum $${asset.minimumInvestment}`
      );
    }

    // Compute exact post-trade balances, NAV, and exposures using decimal.js
    const assetMap = new Map(allAssets.map((a) => [a.assetId, a]));
    let currentHoldingsNav = d(0);
    const postValues = new Map<string, ReturnType<typeof d>>();

    for (const h of portfolio.holdings) {
      const a = assetMap.get(h.assetId);
      if (!a) continue;
      const val = d(h.units).times(a.currentPrice);
      currentHoldingsNav = currentHoldingsNav.plus(val);
      postValues.set(h.assetId, val);
    }

    const qtyDec = d(proposal.quantity);
    const priceDec = d(asset.currentPrice);
    const notionalDec = qtyDec.times(priceDec);
    const feeDec = d(proposal.estimatedFee);
    const cashBefore = d(portfolio.cashBalance);

    if (proposal.side === 'BUY') {
      const totalCost = notionalDec.plus(feeDec);
      const hasCash = cashBefore.gte(totalCost) && qtyDec.gt(0);
      addCheck(
        'RULE_13_INSUFFICIENT_CASH',
        hasCash,
        hasCash
          ? `Available cash $${cashBefore.toFixed(2)} covers cost $${totalCost.toFixed(2)}`
          : `Insufficient cash: available $${cashBefore.toFixed(2)}, required $${totalCost.toFixed(2)}`
      );

      const cashAfter = cashBefore.minus(totalCost);
      const prevAssetVal = postValues.get(asset.assetId) ?? d(0);
      postValues.set(asset.assetId, prevAssetVal.plus(notionalDec));

      let postHoldingsNav = d(0);
      for (const v of postValues.values()) postHoldingsNav = postHoldingsNav.plus(v);
      const postNav = postHoldingsNav.plus(cashAfter);

      // Rule 4: Max exposure per asset
      const postAssetWeight = postNav.gt(0)
        ? (postValues.get(asset.assetId) ?? d(0)).div(postNav).toNumber()
        : 0;
      const assetCapOk = postAssetWeight <= policy.maxExposurePerAsset + 1e-4;
      addCheck(
        'RULE_04_MAX_ASSET_EXPOSURE',
        assetCapOk,
        assetCapOk
          ? `Post-trade ${asset.symbol} weight ${(postAssetWeight * 100).toFixed(2)}% <= cap ${(policy.maxExposurePerAsset * 100).toFixed(1)}%`
          : `Post-trade ${asset.symbol} weight ${(postAssetWeight * 100).toFixed(2)}% exceeds maxExposurePerAsset ${(policy.maxExposurePerAsset * 100).toFixed(1)}%`
      );

      // Rule 5: Max exposure per category
      let postCategoryVal = d(0);
      for (const [aid, val] of postValues.entries()) {
        const a = assetMap.get(aid);
        if (a && a.category === asset.category) {
          postCategoryVal = postCategoryVal.plus(val);
        }
      }
      const postCategoryWeight = postNav.gt(0) ? postCategoryVal.div(postNav).toNumber() : 0;
      const catCap = policy.maxExposurePerCategory[asset.category];
      const catCapOk = catCap === undefined || postCategoryWeight <= catCap + 1e-4;
      addCheck(
        'RULE_05_MAX_CATEGORY_EXPOSURE',
        catCapOk,
        catCapOk
          ? `Post-trade ${asset.category} weight ${(postCategoryWeight * 100).toFixed(2)}% within limit`
          : `Post-trade ${asset.category} weight ${(postCategoryWeight * 100).toFixed(2)}% exceeds category cap ${((catCap ?? 1) * 100).toFixed(1)}%`
      );

      // Rule 6: Minimum cash requirement
      const minRequiredCash = d(
        Math.max(
          policy.minCashRequirementAmount,
          postNav.times(policy.minCashRequirementPct).toNumber()
        )
      );
      const minCashOk = cashAfter.gte(minRequiredCash.minus(0.01));
      addCheck(
        'RULE_06_MIN_CASH_REQUIREMENT',
        minCashOk,
        minCashOk
          ? `Post-trade cash $${cashAfter.toFixed(2)} >= required floor $${minRequiredCash.toFixed(2)}`
          : `Post-trade cash $${cashAfter.toFixed(2)} violates minimum cash requirement $${minRequiredCash.toFixed(2)}`
      );
    } else {
      // SELL checks
      const held = portfolio.holdings.find((h) => h.assetId === asset.assetId);
      const heldUnits = d(held?.units ?? '0');
      const hasUnits = heldUnits.gte(qtyDec) && qtyDec.gt(0);
      addCheck(
        'RULE_14_INSUFFICIENT_HOLDINGS',
        hasUnits,
        hasUnits
          ? `Held units ${heldUnits.toFixed(6)} cover sell ${qtyDec.toFixed(6)}`
          : `Insufficient holdings: held ${heldUnits.toFixed(6)}, requested sell ${qtyDec.toFixed(6)}`
      );
    }

    // Rule 15: Risk Agent approval required
    addCheck(
      'RULE_15_RISK_AGENT_REJECTED',
      riskEvaluation.approved,
      riskEvaluation.approved
        ? `Risk evaluation approved (${riskEvaluation.reason})`
        : `Risk evaluation rejected: ${riskEvaluation.reason}`
    );

    return this.buildDecision(proposal, policy, checks);
  }

  private buildDecision(
    proposal: ProposedTrade,
    policy: ValidatedClientPolicy,
    checks: ComplianceCheckDetail[]
  ): ComplianceDecision {
    const failed = checks.filter((c) => !c.passed);
    const approved = failed.length === 0;
    return {
      decisionId: `COMP-${proposal.proposalId}`,
      proposalId: proposal.proposalId,
      idempotencyKey: proposal.idempotencyKey,
      clientId: proposal.clientId,
      month: proposal.month,
      assetId: proposal.assetId,
      side: proposal.side,
      quantity: proposal.quantity,
      estimatedNotional: proposal.estimatedNotional,
      estimatedFee: proposal.estimatedFee,
      approved,
      policyVersion: policy.policyVersion,
      checks,
      failedRules: failed.map((f) => f.ruleCode),
      rejectionReasons: failed.map((f) => `[${f.ruleCode}] ${f.detail}`),
      decidedAt: new Date().toISOString(),
    };
  }
}
