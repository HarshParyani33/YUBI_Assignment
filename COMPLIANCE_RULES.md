# Compliance Rules & Enforcement — PortfoPilot

Core Architectural Invariant:

```text
EXECUTED_COMPLIANCE_BREACHES = 0
UNSUITABLE_EXECUTED_TRADES = 0
```

## Deterministic Rule Set (`src/server/modules/agents/complianceAgent.ts`)

| Code | Rule | Enforcement Condition |
|---|---|---|
| `RULE_01_RESTRICTED_CATEGORY` | Restricted Category Ban | Rejects `BUY` if `asset.category` is in `policy.restrictedCategories`. |
| `RULE_02_RESTRICTED_ASSET` | Restricted Asset Ban | Rejects `BUY` if `asset.assetId` is in `policy.restrictedAssets` or asset does not exist. |
| `RULE_03_DISALLOWED_CATEGORY` | Permitted Category Whitelist | Rejects `BUY` if `asset.category` is not in `policy.effectiveAllowedCategories`. |
| `RULE_04_MAX_ASSET_EXPOSURE` | Single-Asset Concentration Cap | Rejects `BUY` if post-trade asset weight `> policy.maxExposurePerAsset`. |
| `RULE_05_MAX_CATEGORY_EXPOSURE` | Category Concentration Cap | Rejects `BUY` if post-trade category weight `> policy.maxExposurePerCategory[cat]`. |
| `RULE_06_MIN_CASH_REQUIREMENT` | Minimum Cash Floor | Rejects `BUY` if post-trade cash `< max(minCashAmount, postNav * minCashPct)`. |
| `RULE_07_SUITABILITY_RISK_MISMATCH` | Risk Classification Suitability | Rejects `BUY` if `asset.riskClassification > policy.effectiveMaxAssetRisk`. |
| `RULE_08_SUITABILITY_CLIENT_CATEGORY` | Client Tier Eligibility | Rejects `BUY` if `policy.clientCategory` is not in `asset.eligibleClientCategories`. |
| `RULE_09_SUITABILITY_LIQUIDITY` | Minimum Liquidity Floor | Rejects `BUY` if `asset.liquidityClassification < policy.minLiquidityRequirement`. |
| `RULE_10_MINIMUM_INVESTMENT` | Asset Minimum Ticket | Rejects `BUY` if `estimatedNotional < asset.minimumInvestment`. |
| `RULE_11_INVALID_POLICY` | Policy Completeness & Validity | Blocks all `BUY`/`SELL` if `policy.policyValid === false` or `conflicts.length > 0`. |
| `RULE_12_TENANT_ISOLATION` | Strict Client Isolation | Blocks trade if `proposal.clientId`, `policy.clientId`, or `portfolio.clientId` differ. |
| `RULE_13_INSUFFICIENT_CASH` | No Margin / Overdraft | Rejects `BUY` if `cashBalance < notional + fee`. |
| `RULE_14_INSUFFICIENT_HOLDINGS` | No Short Selling | Rejects `SELL` if `heldUnits < sellQuantity`. |
| `RULE_15_RISK_AGENT_REJECTED` | Risk Gate Dependency | Rejects trade if `RiskManagementAgent` returned `approved: false`. |
| `RULE_16_DUPLICATE_IDEMPOTENCY` | Replay / Double-Execution Prevention | Rejects trade if `idempotencyKey` was already executed. |

## Attempted Violations vs. Executed Breaches

- **Attempted Violation (`ComplianceViolationAttemptModel`):** A proposed order (from rebalancing, tactical probes, or ad-hoc API probes) that failed one or more rules and was blocked before execution.
- **Executed Breach (`executedComplianceBreaches`):** Verified independently after every month by inspecting all 50 persisted portfolios against their `ClientPolicyModel` mandates. Always `0`.
