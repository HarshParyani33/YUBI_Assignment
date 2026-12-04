import mongoose, { Schema, Document } from 'mongoose';
import {
  AllocationStrategy,
  AssetCategory,
  ClientCategory,
  ComplianceRuleCode,
  InvestmentGoal,
  LiquidityClassification,
  MarketScenario,
  RebalancingPreference,
  RiskClassification,
  RiskTolerance,
  TradeSide,
} from '../../shared/types';

export interface AssetDoc extends Document {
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
  historicalReturns: number[];
  priceHistory: { month: number; price: number; returnPct: number; scenario: string }[];
  isSimulated: boolean;
  dataProvenance: string;
  seed: number;
}

const AssetSchema = new Schema<AssetDoc>(
  {
    assetId: { type: String, required: true, unique: true, index: true },
    symbol: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    initialPrice: { type: Number, required: true },
    currentPrice: { type: Number, required: true },
    expectedAnnualReturn: { type: Number, required: true },
    annualizedVolatility: { type: Number, required: true },
    riskClassification: { type: String, required: true },
    liquidityClassification: { type: String, required: true },
    eligibleClientCategories: [{ type: String, required: true }],
    minimumInvestment: { type: Number, required: true },
    feeBps: { type: Number, required: true },
    historicalReturns: [{ type: Number }],
    priceHistory: [
      {
        month: { type: Number, required: true },
        price: { type: Number, required: true },
        returnPct: { type: Number, required: true },
        scenario: { type: String, required: true },
      },
    ],
    isSimulated: { type: Boolean, default: true },
    dataProvenance: { type: String, default: 'SYNTHETIC_SEEDED_SIMULATION' },
    seed: { type: Number, default: 20260401 },
  },
  { timestamps: true }
);

export interface ClientPolicyDoc extends Document {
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
  maxExposurePerAsset: number;
  maxExposurePerCategory: Record<string, number>;
  minCashRequirementPct: number;
  minCashRequirementAmount: number;
  maxDrawdownTolerancePct: number;
  rebalancingPreference: RebalancingPreference;
  minLiquidityRequirement: LiquidityClassification;
  maxAllowedAssetRisk: RiskClassification;
  policyVersion: number;
  policyValid: boolean;
  policyErrors: string[];
  isSynthetic: boolean;
  dataProvenance: string;
  seed: number;
}

const ClientPolicySchema = new Schema<ClientPolicyDoc>(
  {
    clientId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    clientCategory: { type: String, required: true },
    initialInvestment: { type: Number, required: true },
    investmentGoal: { type: String, required: true },
    riskTolerance: { type: String, required: true },
    investmentHorizonYears: { type: Number, required: true },
    allowedCategories: [{ type: String, required: true }],
    restrictedCategories: [{ type: String }],
    restrictedAssets: [{ type: String }],
    maxExposurePerAsset: { type: Number, required: true },
    maxExposurePerCategory: { type: Schema.Types.Mixed, default: {} },
    minCashRequirementPct: { type: Number, required: true },
    minCashRequirementAmount: { type: Number, required: true },
    maxDrawdownTolerancePct: { type: Number, required: true },
    rebalancingPreference: { type: String, required: true },
    minLiquidityRequirement: { type: String, required: true },
    maxAllowedAssetRisk: { type: String, required: true },
    policyVersion: { type: Number, default: 1 },
    policyValid: { type: Boolean, default: true },
    policyErrors: [{ type: String }],
    isSynthetic: { type: Boolean, default: true },
    dataProvenance: { type: String, default: 'SYNTHETIC_SEEDED_SIMULATION' },
    seed: { type: Number, default: 20260401 },
  },
  { timestamps: true }
);

export interface PortfolioHoldingSubdoc {
  assetId: string;
  symbol: string;
  category: AssetCategory;
  units: string;
  avgCostBasis: string;
}

export interface PortfolioDoc extends Document {
  clientId: string;
  cashBalance: string;
  initialCash: string;
  totalFeesPaid: string;
  peakNav: string;
  currentNav: string;
  currentDrawdownPct: number;
  status: 'ACTIVE' | 'PAUSED' | 'POLICY_BLOCKED';
  lastRebalancedMonth: number;
  holdings: PortfolioHoldingSubdoc[];
  targetWeights: Record<string, number>;
  navHistory: { month: number; nav: string; cash: string; returnPct: number; drawdownPct: number }[];
  version: number;
}

const PortfolioSchema = new Schema<PortfolioDoc>(
  {
    clientId: { type: String, required: true, unique: true, index: true },
    cashBalance: { type: String, required: true },
    initialCash: { type: String, required: true },
    totalFeesPaid: { type: String, default: '0.00' },
    peakNav: { type: String, required: true },
    currentNav: { type: String, required: true },
    currentDrawdownPct: { type: Number, default: 0 },
    status: { type: String, default: 'ACTIVE' },
    lastRebalancedMonth: { type: Number, default: 0 },
    holdings: [
      {
        assetId: { type: String, required: true },
        symbol: { type: String, required: true },
        category: { type: String, required: true },
        units: { type: String, required: true },
        avgCostBasis: { type: String, required: true },
      },
    ],
    targetWeights: { type: Schema.Types.Mixed, default: {} },
    navHistory: [
      {
        month: { type: Number, required: true },
        nav: { type: String, required: true },
        cash: { type: String, required: true },
        returnPct: { type: Number, required: true },
        drawdownPct: { type: Number, required: true },
      },
    ],
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export interface ComplianceApprovalDoc extends Document {
  approvalId: string;
  proposalId: string;
  idempotencyKey: string;
  clientId: string;
  month: number;
  assetId: string;
  side: TradeSide;
  quantity: string;
  estimatedNotional: string;
  estimatedFee: string;
  policyVersion: number;
  status: 'APPROVED' | 'CONSUMED' | 'EXPIRED';
  checks: { ruleCode: ComplianceRuleCode; passed: boolean; detail: string }[];
  decidedAt: Date;
}

const ComplianceApprovalSchema = new Schema<ComplianceApprovalDoc>(
  {
    approvalId: { type: String, required: true, unique: true, index: true },
    proposalId: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    clientId: { type: String, required: true, index: true },
    month: { type: Number, required: true },
    assetId: { type: String, required: true },
    side: { type: String, required: true },
    quantity: { type: String, required: true },
    estimatedNotional: { type: String, required: true },
    estimatedFee: { type: String, required: true },
    policyVersion: { type: Number, required: true },
    status: { type: String, enum: ['APPROVED', 'CONSUMED', 'EXPIRED'], default: 'APPROVED' },
    checks: [{ ruleCode: String, passed: Boolean, detail: String }],
    decidedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface ComplianceViolationAttemptDoc extends Document {
  attemptId: string;
  proposalId: string;
  idempotencyKey: string;
  clientId: string;
  month: number;
  assetId: string;
  symbol: string;
  category: AssetCategory;
  side: TradeSide;
  quantity: string;
  estimatedNotional: string;
  failedRules: ComplianceRuleCode[];
  rejectionReasons: string[];
  source: string;
  blockedAtExecution: boolean;
  detectedAt: Date;
}

const ComplianceViolationAttemptSchema = new Schema<ComplianceViolationAttemptDoc>(
  {
    attemptId: { type: String, required: true, unique: true },
    proposalId: { type: String, required: true, index: true },
    idempotencyKey: { type: String, required: true },
    clientId: { type: String, required: true, index: true },
    month: { type: Number, required: true, index: true },
    assetId: { type: String, required: true },
    symbol: { type: String, required: true },
    category: { type: String, required: true },
    side: { type: String, required: true },
    quantity: { type: String, required: true },
    estimatedNotional: { type: String, required: true },
    failedRules: [{ type: String, required: true }],
    rejectionReasons: [{ type: String, required: true }],
    source: { type: String, required: true },
    blockedAtExecution: { type: Boolean, default: true },
    detectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface TransactionDoc extends Document {
  transactionId: string;
  executionId: string;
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
  strategy: AllocationStrategy;
  executedAt: Date;
}

const TransactionSchema = new Schema<TransactionDoc>(
  {
    transactionId: { type: String, required: true, unique: true },
    executionId: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    approvalId: { type: String, required: true, index: true },
    proposalId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    month: { type: Number, required: true, index: true },
    assetId: { type: String, required: true },
    symbol: { type: String, required: true },
    category: { type: String, required: true },
    side: { type: String, required: true },
    quantity: { type: String, required: true },
    executedPrice: { type: String, required: true },
    notional: { type: String, required: true },
    fee: { type: String, required: true },
    cashBefore: { type: String, required: true },
    cashAfter: { type: String, required: true },
    navAfter: { type: String, required: true },
    strategy: { type: String, required: true },
    executedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface AgentActivityDoc extends Document {
  activityId: string;
  month: number;
  agentName:
    | 'CLIENT_PROFILING'
    | 'MARKET_ANALYSIS'
    | 'PORTFOLIO_MANAGER'
    | 'RISK_MANAGEMENT'
    | 'COMPLIANCE'
    | 'EXECUTION';
  status: 'COMPLETED' | 'WARNING' | 'FAILED';
  summary: string;
  metrics: Record<string, number | string>;
  durationMs: number;
  timestamp: Date;
}

const AgentActivitySchema = new Schema<AgentActivityDoc>(
  {
    activityId: { type: String, required: true, unique: true },
    month: { type: Number, required: true, index: true },
    agentName: { type: String, required: true, index: true },
    status: { type: String, required: true },
    summary: { type: String, required: true },
    metrics: { type: Schema.Types.Mixed, default: {} },
    durationMs: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface SimulationStateDoc extends Document {
  simId: string;
  seed: number;
  currentMonth: number;
  totalMonths: number;
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETED';
  strategy: AllocationStrategy;
  riskFreeRateAnnual: number;
  currentScenario: MarketScenario;
  totalComplianceChecks: number;
  totalApprovedTrades: number;
  totalRejectedTrades: number;
  executedComplianceBreaches: number;
  unsuitableExecutedTrades: number;
  totalExecutedTrades: number;
  logs: { month: number; message: string; level: 'INFO' | 'WARN' | 'ERROR'; timestamp: string }[];
}

const SimulationStateSchema = new Schema<SimulationStateDoc>(
  {
    simId: { type: String, required: true, unique: true },
    seed: { type: Number, required: true },
    currentMonth: { type: Number, default: 0 },
    totalMonths: { type: Number, default: 24 },
    status: { type: String, enum: ['IDLE', 'RUNNING', 'PAUSED', 'COMPLETED'], default: 'IDLE' },
    strategy: { type: String, enum: ['BASELINE', 'MVO'], default: 'MVO' },
    riskFreeRateAnnual: { type: Number, default: 0.04 },
    currentScenario: { type: String, default: 'NORMAL' },
    totalComplianceChecks: { type: Number, default: 0 },
    totalApprovedTrades: { type: Number, default: 0 },
    totalRejectedTrades: { type: Number, default: 0 },
    executedComplianceBreaches: { type: Number, default: 0 },
    unsuitableExecutedTrades: { type: Number, default: 0 },
    totalExecutedTrades: { type: Number, default: 0 },
    logs: [
      {
        month: Number,
        message: String,
        level: String,
        timestamp: String,
      },
    ],
  },
  { timestamps: true }
);

export interface AuditLogDoc extends Document {
  auditId: string;
  month: number;
  eventType: string;
  clientId?: string;
  actor: string;
  detail: string;
  metadata: Record<string, unknown>;
  timestamp: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    auditId: { type: String, required: true, unique: true },
    month: { type: Number, required: true, index: true },
    eventType: { type: String, required: true, index: true },
    clientId: { type: String, index: true },
    actor: { type: String, required: true },
    detail: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface MonthlySnapshotDoc extends Document {
  month: number;
  scenario: MarketScenario;
  totalAum: string;
  totalCash: string;
  avgReturnPct: number;
  categoryAllocation: Record<AssetCategory, number>;
  approvedTradesCount: number;
  rejectedTradesCount: number;
  executedBreachesCount: number;
  timestamp: Date;
}

const MonthlySnapshotSchema = new Schema<MonthlySnapshotDoc>(
  {
    month: { type: Number, required: true, unique: true },
    scenario: { type: String, required: true },
    totalAum: { type: String, required: true },
    totalCash: { type: String, required: true },
    avgReturnPct: { type: Number, required: true },
    categoryAllocation: { type: Schema.Types.Mixed, required: true },
    approvedTradesCount: { type: Number, required: true },
    rejectedTradesCount: { type: Number, required: true },
    executedBreachesCount: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export interface UserDoc extends Document {
  userId: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: 'DEMO' | 'USER';
  themePreference: 'light' | 'dark' | 'system';
  savedWatchlistClientIds: string[];
  createdAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['DEMO', 'USER'], default: 'USER' },
    themePreference: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
    savedWatchlistClientIds: [{ type: String }],
  },
  { timestamps: true }
);

export interface RefreshTokenDoc extends Document {
  tokenId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  replacedByTokenId?: string | null;
}

const RefreshTokenSchema = new Schema<RefreshTokenDoc>(
  {
    tokenId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
    replacedByTokenId: { type: String, default: null },
  },
  { timestamps: true }
);

export interface UserNoteDoc extends Document {
  noteId: string;
  userId: string;
  clientId?: string;
  title: string;
  content: string;
  createdAt: Date;
}

const UserNoteSchema = new Schema<UserNoteDoc>(
  {
    noteId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    clientId: { type: String },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const AssetModel: mongoose.Model<AssetDoc> =
  (mongoose.models.Asset as mongoose.Model<AssetDoc>) ||
  mongoose.model<AssetDoc>('Asset', AssetSchema);
export const ClientPolicyModel: mongoose.Model<ClientPolicyDoc> =
  (mongoose.models.ClientPolicy as mongoose.Model<ClientPolicyDoc>) ||
  mongoose.model<ClientPolicyDoc>('ClientPolicy', ClientPolicySchema);
export const PortfolioModel: mongoose.Model<PortfolioDoc> =
  (mongoose.models.Portfolio as mongoose.Model<PortfolioDoc>) ||
  mongoose.model<PortfolioDoc>('Portfolio', PortfolioSchema);
export const ComplianceApprovalModel: mongoose.Model<ComplianceApprovalDoc> =
  (mongoose.models.ComplianceApproval as mongoose.Model<ComplianceApprovalDoc>) ||
  mongoose.model<ComplianceApprovalDoc>('ComplianceApproval', ComplianceApprovalSchema);
export const ComplianceViolationAttemptModel: mongoose.Model<ComplianceViolationAttemptDoc> =
  (mongoose.models.ComplianceViolationAttempt as mongoose.Model<ComplianceViolationAttemptDoc>) ||
  mongoose.model<ComplianceViolationAttemptDoc>(
    'ComplianceViolationAttempt',
    ComplianceViolationAttemptSchema
  );
export const TransactionModel: mongoose.Model<TransactionDoc> =
  (mongoose.models.Transaction as mongoose.Model<TransactionDoc>) ||
  mongoose.model<TransactionDoc>('Transaction', TransactionSchema);
export const AgentActivityModel: mongoose.Model<AgentActivityDoc> =
  (mongoose.models.AgentActivity as mongoose.Model<AgentActivityDoc>) ||
  mongoose.model<AgentActivityDoc>('AgentActivity', AgentActivitySchema);
export const SimulationStateModel: mongoose.Model<SimulationStateDoc> =
  (mongoose.models.SimulationState as mongoose.Model<SimulationStateDoc>) ||
  mongoose.model<SimulationStateDoc>('SimulationState', SimulationStateSchema);
export const AuditLogModel: mongoose.Model<AuditLogDoc> =
  (mongoose.models.AuditLog as mongoose.Model<AuditLogDoc>) ||
  mongoose.model<AuditLogDoc>('AuditLog', AuditLogSchema);
export const MonthlySnapshotModel: mongoose.Model<MonthlySnapshotDoc> =
  (mongoose.models.MonthlySnapshot as mongoose.Model<MonthlySnapshotDoc>) ||
  mongoose.model<MonthlySnapshotDoc>('MonthlySnapshot', MonthlySnapshotSchema);
export const UserModel: mongoose.Model<UserDoc> =
  (mongoose.models.User as mongoose.Model<UserDoc>) ||
  mongoose.model<UserDoc>('User', UserSchema);
export const RefreshTokenModel: mongoose.Model<RefreshTokenDoc> =
  (mongoose.models.RefreshToken as mongoose.Model<RefreshTokenDoc>) ||
  mongoose.model<RefreshTokenDoc>('RefreshToken', RefreshTokenSchema);
export const UserNoteModel: mongoose.Model<UserNoteDoc> =
  (mongoose.models.UserNote as mongoose.Model<UserNoteDoc>) ||
  mongoose.model<UserNoteDoc>('UserNote', UserNoteSchema);
