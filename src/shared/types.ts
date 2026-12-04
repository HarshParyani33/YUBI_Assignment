export type AssetCategory =
  | 'GOVERNMENT_BONDS'
  | 'CORPORATE_BONDS'
  | 'EQUITY_FUNDS'
  | 'LARGE_CAP_EQUITIES'
  | 'GOLD'
  | 'CASH_LIQUID';

export const ALL_ASSET_CATEGORIES: AssetCategory[] = [
  'GOVERNMENT_BONDS',
  'CORPORATE_BONDS',
  'EQUITY_FUNDS',
  'LARGE_CAP_EQUITIES',
  'GOLD',
  'CASH_LIQUID',
];

export type RiskClassification = 'LOW' | 'MEDIUM' | 'HIGH';
export type LiquidityClassification = 'HIGH' | 'MEDIUM' | 'LOW';

export type ClientCategory =
  | 'CONSERVATIVE'
  | 'MODERATE'
  | 'BALANCED'
  | 'GROWTH'
  | 'AGGRESSIVE';

export type InvestmentGoal =
  | 'CAPITAL_PRESERVATION'
  | 'INCOME_GENERATION'
  | 'BALANCED_GROWTH'
  | 'WEALTH_ACCUMULATION'
  | 'RETIREMENT_CORPUS'
  | 'LIQUIDITY_RESERVE';

export type RiskTolerance = 'LOW' | 'MODERATE' | 'HIGH';

export type RebalancingPreference =
  | 'THRESHOLD_3PCT'
  | 'THRESHOLD_5PCT'
  | 'MONTHLY'
  | 'QUARTERLY';

export type MarketScenario =
  | 'NORMAL'
  | 'RISING_RATES'
  | 'FALLING_EQUITIES'
  | 'HIGH_VOLATILITY'
  | 'MARKET_RECOVERY';

export type AllocationStrategy = 'BASELINE' | 'MVO';

export type TradeSide = 'BUY' | 'SELL';

export type ComplianceRuleCode =
  | 'RULE_01_RESTRICTED_CATEGORY'
  | 'RULE_02_RESTRICTED_ASSET'
  | 'RULE_03_DISALLOWED_CATEGORY'
  | 'RULE_04_MAX_ASSET_EXPOSURE'
  | 'RULE_05_MAX_CATEGORY_EXPOSURE'
  | 'RULE_06_MIN_CASH_REQUIREMENT'
  | 'RULE_07_SUITABILITY_RISK_MISMATCH'
  | 'RULE_08_SUITABILITY_CLIENT_CATEGORY'
  | 'RULE_09_SUITABILITY_LIQUIDITY'
  | 'RULE_10_MINIMUM_INVESTMENT'
  | 'RULE_11_INVALID_POLICY'
  | 'RULE_12_TENANT_ISOLATION'
  | 'RULE_13_INSUFFICIENT_CASH'
  | 'RULE_14_INSUFFICIENT_HOLDINGS'
  | 'RULE_15_RISK_AGENT_REJECTED'
  | 'RULE_16_DUPLICATE_IDEMPOTENCY';

export interface AssetDefinition {
  assetId: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  initialPrice: number;
  currentPrice: number;
  expectedAnnualReturn: number;
  annualizedVolatility: number;
  riskClassification: RiskClassification;
  liquidityClassification: LiquidityClassification;
  eligibleClientCategories: ClientCategory[];
  minimumInvestment: number;
  feeBps: number;
  historicalReturns: number[]; // 12M pre-simulation monthly returns
  priceHistory: { month: number; price: number; returnPct: number; scenario: string }[];
  isSimulated: true;
}

export interface ClientProfile {
  clientId: string;
  name: string;
  clientCategory: ClientCategory;
  initialInvestment: number;
  investmentGoal: InvestmentGoal;
  riskTolerance: RiskTolerance;
  investmentHorizonYears: number;
  allowedCategories: AssetCategory[];
  restrictedCategories: AssetCategory[];
  restrictedAssets: string[];
  maxExposurePerAsset: number; // 0..1
  maxExposurePerCategory: Partial<Record<AssetCategory, number>>;
  minCashRequirementPct: number; // 0..1
  minCashRequirementAmount: number;
  maxDrawdownTolerancePct: number; // 0..1
  rebalancingPreference: RebalancingPreference;
  minLiquidityRequirement: LiquidityClassification;
  maxAllowedAssetRisk: RiskClassification;
  policyVersion: number;
  policyValid: boolean;
  policyErrors: string[];
}

export interface ValidatedClientPolicy extends ClientProfile {
  validatedAt: string;
  effectiveMaxAssetRisk: RiskClassification;
  effectiveAllowedCategories: AssetCategory[];
  conflicts: string[];
}

export interface MarketAssetMetric {
  assetId: string;
  symbol: string;
  category: AssetCategory;
  currentPrice: number;
  monthlyReturn: number;
  rolling3MReturn: number;
  rolling6MReturn: number;
  realizedAnnualVol: number;
}

export interface MarketAnalysisOutput {
  month: number;
  scenario: MarketScenario;
  regimeConfidence: number;
  equityTrend: 'BULLISH' | 'NEUTRAL' | 'BEARISH';
  rateEnvironment: 'RISING' | 'STABLE' | 'FALLING';
  volatilityRegime: 'LOW' | 'ELEVATED' | 'STRESSED';
  categoryReturns: Record<AssetCategory, number>;
  assetMetrics: MarketAssetMetric[];
  covarianceMatrix: Record<string, Record<string, number>>;
  summary: string;
  analyzedAt: string;
}

export interface HoldingPosition {
  assetId: string;
  symbol: string;
  category: AssetCategory;
  units: string; // Decimal string
  avgCostBasis: string; // Decimal string
  currentPrice: string; // Decimal string
  marketValue: string; // Decimal string
  weightPct: number;
  unrealizedPnl: string; // Decimal string
}

export interface ProposedTrade {
  proposalId: string;
  idempotencyKey: string;
  clientId: string;
  month: number;
  assetId: string;
  symbol: string;
  category: AssetCategory;
  side: TradeSide;
  quantity: string; // Decimal string
  estimatedPrice: string; // Decimal string
  estimatedNotional: string; // Decimal string
  estimatedFee: string; // Decimal string
  targetWeightPct: number;
  currentWeightPct: number;
  strategy: AllocationStrategy;
  source: 'INITIAL_ALLOCATION' | 'REBALANCE' | 'DE_RISK' | 'MANUAL_PROBE';
  rationale: string;
}

export interface RiskEvaluationResult {
  proposalId: string;
  clientId: string;
  approved: boolean;
  postTradePortfolioVol: number;
  postTradeHHI: number;
  postTradeAssetWeight: number;
  postTradeCategoryWeight: number;
  currentDrawdownPct: number;
  drawdownBreached: boolean;
  flags: string[];
  reason: string;
  evaluatedAt: string;
}

export interface ComplianceCheckDetail {
  ruleCode: ComplianceRuleCode;
  passed: boolean;
  detail: string;
}

export interface ComplianceDecision {
  decisionId: string;
  proposalId: string;
  idempotencyKey: string;
  clientId: string;
  month: number;
  assetId: string;
  side: TradeSide;
  quantity: string;
  estimatedNotional: string;
  estimatedFee: string;
  approved: boolean;
  policyVersion: number;
  checks: ComplianceCheckDetail[];
  failedRules: ComplianceRuleCode[];
  rejectionReasons: string[];
  decidedAt: string;
}

export interface ExecutionReceipt {
  executionId: string;
  transactionId: string;
  idempotencyKey: string;
  approvalId: string;
  proposalId: string;
  clientId: string;
  month: number;
  assetId: string;
  symbol: string;
  category: AssetCategory;
  side: TradeSide;
  quantity: string;
  executedPrice: string;
  notional: string;
  fee: string;
  cashBefore: string;
  cashAfter: string;
  navAfter: string;
  executedAt: string;
}

export interface SimulationConfig {
  seed: number;
  totalMonths: number;
  strategy: AllocationStrategy;
  riskFreeRateAnnual: number;
}
