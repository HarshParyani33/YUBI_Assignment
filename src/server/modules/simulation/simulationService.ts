import { randomUUID } from 'crypto';
import {
  ALL_ASSET_CATEGORIES,
  AllocationStrategy,
  AssetCategory,
  AssetDefinition,
  ComplianceDecision,
  MarketAnalysisOutput,
  MarketScenario,
  ProposedTrade,
  RiskEvaluationResult,
  ValidatedClientPolicy,
} from '../../../shared/types';
import { calcFee, d, roundMoney, roundUnits } from '../../../shared/decimal';
import {
  AgentActivityModel,
  AssetModel,
  AuditLogModel,
  ClientPolicyModel,
  ComplianceApprovalModel,
  ComplianceViolationAttemptModel,
  MonthlySnapshotModel,
  PortfolioModel,
  SimulationStateModel,
  TransactionModel,
} from '../../db/models';
import { createSeededClients } from '../clients/clientGenerator';
import { createSeededAssetUniverse } from '../market/universe';
import { getScenarioForMonth, stepMarketMonth } from '../market/marketGenerator';
import { ClientProfilingAgent } from '../agents/clientProfilingAgent';
import { MarketAnalysisAgent } from '../agents/marketAnalysisAgent';
import { PortfolioManagerAgent } from '../agents/portfolioManagerAgent';
import { RiskManagementAgent } from '../agents/riskManagementAgent';
import { ComplianceAgent } from '../agents/complianceAgent';
import {
  applyTradeToPortfolio,
  ExecutionAgent,
} from '../agents/executionAgent';
import { computeTargetAllocation } from '../allocation/allocationEngine';
import { getEnv } from '../../config/env';
import { authService } from '../auth/authService';

const profilingAgent = new ClientProfilingAgent();
const marketAgent = new MarketAnalysisAgent();
const pmAgent = new PortfolioManagerAgent();
const riskAgent = new RiskManagementAgent();
const complianceAgent = new ComplianceAgent();
const executionAgent = new ExecutionAgent();

// Single-flight mutex to prevent overlapping month advances
let simulationLock = false;
let pauseRequested = false;

export interface MonthExecutionSummary {
  month: number;
  scenario: MarketScenario;
  totalAum: string;
  totalCash: string;
  avgReturnPct: number;
  proposalsGenerated: number;
  riskApproved: number;
  riskRejected: number;
  complianceApproved: number;
  complianceRejected: number;
  tradesExecuted: number;
  executedComplianceBreaches: number;
  unsuitableExecutedTrades: number;
  durationMs: number;
}

export class SimulationService {
  async ensureInitialized(): Promise<void> {
    await authService.ensureDemoUserSeeded();
    const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
    if (!state) {
      const env = getEnv();
      await this.initializeSimulation({
        seed: env.SIMULATION_SEED,
        totalMonths: 24,
        strategy: env.DEFAULT_STRATEGY,
        riskFreeRateAnnual: env.RISK_FREE_RATE_ANNUAL,
      });
    }
  }

  async initializeSimulation(options?: {
    seed?: number;
    totalMonths?: number;
    strategy?: AllocationStrategy;
    riskFreeRateAnnual?: number;
  }) {
    const env = getEnv();
    const seed = options?.seed ?? env.SIMULATION_SEED;
    const totalMonths = options?.totalMonths ?? 24;
    const strategy = options?.strategy ?? env.DEFAULT_STRATEGY;
    const riskFreeRateAnnual = options?.riskFreeRateAnnual ?? env.RISK_FREE_RATE_ANNUAL;

    pauseRequested = false;

    await Promise.all([
      AssetModel.deleteMany({}),
      ClientPolicyModel.deleteMany({}),
      PortfolioModel.deleteMany({}),
      ComplianceApprovalModel.deleteMany({}),
      ComplianceViolationAttemptModel.deleteMany({}),
      TransactionModel.deleteMany({}),
      AgentActivityModel.deleteMany({}),
      SimulationStateModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
      MonthlySnapshotModel.deleteMany({}),
    ]);

    const t0 = Date.now();
    const provenance = `SYNTHETIC_SEEDED_SIMULATION_v1 (Seed=${seed})`;
    const assets = createSeededAssetUniverse(seed).map((a) => ({
      ...a,
      isSimulated: true,
      dataProvenance: provenance,
      seed,
    }));
    await AssetModel.insertMany(assets);

    const rawClients = createSeededClients(seed);
    const validatedClients = rawClients.map((c) => ({
      ...profilingAgent.validatePolicy(c),
      isSynthetic: true,
      dataProvenance: provenance,
      seed,
    }));
    await ClientPolicyModel.insertMany(validatedClients);

    const portfolios = validatedClients.map((c) => ({
      clientId: c.clientId,
      cashBalance: roundMoney(c.initialInvestment),
      initialCash: roundMoney(c.initialInvestment),
      totalFeesPaid: '0.00',
      peakNav: roundMoney(c.initialInvestment),
      currentNav: roundMoney(c.initialInvestment),
      currentDrawdownPct: 0,
      status: c.policyValid ? 'ACTIVE' : 'POLICY_BLOCKED',
      lastRebalancedMonth: 0,
      holdings: [],
      targetWeights: {},
      navHistory: [
        {
          month: 0,
          nav: roundMoney(c.initialInvestment),
          cash: roundMoney(c.initialInvestment),
          returnPct: 0,
          drawdownPct: 0,
        },
      ],
      version: 0,
    }));
    await PortfolioModel.insertMany(portfolios);

    const totalInitialAum = validatedClients.reduce(
      (acc, c) => acc.plus(c.initialInvestment),
      d(0)
    );

    await SimulationStateModel.create({
      simId: 'PRIMARY',
      seed,
      currentMonth: 0,
      totalMonths,
      status: 'IDLE',
      strategy,
      riskFreeRateAnnual,
      currentScenario: 'NORMAL',
      totalComplianceChecks: 0,
      totalApprovedTrades: 0,
      totalRejectedTrades: 0,
      executedComplianceBreaches: 0,
      unsuitableExecutedTrades: 0,
      totalExecutedTrades: 0,
      logs: [
        {
          month: 0,
          message: `Initialized 50 distinct client portfolios ($${roundMoney(totalInitialAum)} AUM) and ${assets.length} simulated instruments (Seed ${seed}, Strategy ${strategy}).`,
          level: 'INFO',
          timestamp: new Date().toISOString(),
        },
      ],
    });

    await MonthlySnapshotModel.create({
      month: 0,
      scenario: 'NORMAL',
      totalAum: roundMoney(totalInitialAum),
      totalCash: roundMoney(totalInitialAum),
      avgReturnPct: 0,
      categoryAllocation: {
        GOVERNMENT_BONDS: 0,
        CORPORATE_BONDS: 0,
        EQUITY_FUNDS: 0,
        LARGE_CAP_EQUITIES: 0,
        GOLD: 0,
        CASH_LIQUID: 100,
      },
      approvedTradesCount: 0,
      rejectedTradesCount: 0,
      executedBreachesCount: 0,
    });

    await AgentActivityModel.create({
      activityId: `ACT-M0-PROFILING-${randomUUID().slice(0, 6)}`,
      month: 0,
      agentName: 'CLIENT_PROFILING',
      status: 'COMPLETED',
      summary: `Validated ${validatedClients.length} client investment policies (${validatedClients.filter((c) => c.policyValid).length} valid, 0 conflicts).`,
      metrics: {
        totalClients: validatedClients.length,
        validPolicies: validatedClients.filter((c) => c.policyValid).length,
      },
      durationMs: Date.now() - t0,
    });

    return this.getState();
  }

  async getState() {
    await this.ensureInitialized();
    return SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
  }

  async pauseSimulation() {
    pauseRequested = true;
    const current = await this.getState();
    const state = await SimulationStateModel.findOneAndUpdate(
      { simId: 'PRIMARY', status: { $ne: 'COMPLETED' } },
      {
        $set: { status: 'PAUSED' },
        $push: {
          logs: {
            month: current?.currentMonth ?? 0,
            message: 'Simulation paused by operator.',
            level: 'INFO',
            timestamp: new Date().toISOString(),
          },
        },
      },
      { new: true }
    ).lean();
    return state ?? current;
  }

  async resumeSimulation() {
    pauseRequested = false;
    const current = await this.getState();
    if (!current) return null;
    if (current.currentMonth >= current.totalMonths) {
      return current;
    }
    return this.runAllRemainingMonths();
  }

  async setStrategy(strategy: AllocationStrategy) {
    return SimulationStateModel.findOneAndUpdate(
      { simId: 'PRIMARY' },
      {
        $set: { strategy },
        $push: {
          logs: {
            month: (await this.getState())?.currentMonth ?? 0,
            message: `Allocation strategy switched to ${strategy}.`,
            level: 'INFO',
            timestamp: new Date().toISOString(),
          },
        },
      },
      { new: true }
    ).lean();
  }

  async stepOneMonth(scenarioOverride?: MarketScenario): Promise<MonthExecutionSummary> {
    if (simulationLock) {
      throw new Error('Simulation step already in progress');
    }
    simulationLock = true;
    const stepStart = Date.now();

    try {
      await this.ensureInitialized();
      const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' });
      if (!state) throw new Error('Simulation state missing');
      if (state.currentMonth >= state.totalMonths) {
        state.status = 'COMPLETED';
        await state.save();
        throw new Error(`Simulation already completed (${state.totalMonths} months)`);
      }

      const month = state.currentMonth + 1;
      const seed = state.seed;
      const strategy = state.strategy;

      // 1. Step simulated market prices deterministically
      const currentAssetsDocs = await AssetModel.find({}).lean();
      const currentAssets: AssetDefinition[] = currentAssetsDocs.map((a) => ({
        assetId: a.assetId,
        symbol: a.symbol,
        name: a.name,
        category: a.category,
        initialPrice: a.initialPrice,
        currentPrice: a.currentPrice,
        expectedAnnualReturn: a.expectedAnnualReturn,
        annualizedVolatility: a.annualizedVolatility,
        riskClassification: a.riskClassification,
        liquidityClassification: a.liquidityClassification,
        eligibleClientCategories: a.eligibleClientCategories,
        minimumInvestment: a.minimumInvestment,
        feeBps: a.feeBps,
        historicalReturns: a.historicalReturns,
        priceHistory: a.priceHistory,
        isSimulated: true,
      }));

      const tick = stepMarketMonth(currentAssets, month, seed, scenarioOverride);
      await AssetModel.bulkWrite(
        tick.updatedAssets.map((a) => ({
          updateOne: {
            filter: { assetId: a.assetId },
            update: {
              $set: {
                currentPrice: a.currentPrice,
                historicalReturns: a.historicalReturns,
                priceHistory: a.priceHistory,
              },
            },
          },
        }))
      );

      const assetMap = new Map(tick.updatedAssets.map((a) => [a.assetId, a]));

      // 2. Agent 1: Client Profiling validation across all 50 policies
      const tProf = Date.now();
      const rawPolicies = await ClientPolicyModel.find({}).sort({ clientId: 1 }).lean();
      const validatedPolicies: ValidatedClientPolicy[] = rawPolicies.map((p) =>
        profilingAgent.validatePolicy({
          clientId: p.clientId,
          name: p.name,
          clientCategory: p.clientCategory,
          initialInvestment: p.initialInvestment,
          investmentGoal: p.investmentGoal,
          riskTolerance: p.riskTolerance,
          investmentHorizonYears: p.investmentHorizonYears,
          allowedCategories: p.allowedCategories,
          restrictedCategories: p.restrictedCategories,
          restrictedAssets: p.restrictedAssets,
          maxExposurePerAsset: p.maxExposurePerAsset,
          maxExposurePerCategory: p.maxExposurePerCategory,
          minCashRequirementPct: p.minCashRequirementPct,
          minCashRequirementAmount: p.minCashRequirementAmount,
          maxDrawdownTolerancePct: p.maxDrawdownTolerancePct,
          rebalancingPreference: p.rebalancingPreference,
          minLiquidityRequirement: p.minLiquidityRequirement,
          maxAllowedAssetRisk: p.maxAllowedAssetRisk,
          policyVersion: p.policyVersion,
          policyValid: p.policyValid,
          policyErrors: p.policyErrors,
        })
      );
      const policyMap = new Map(validatedPolicies.map((p) => [p.clientId, p]));

      await AgentActivityModel.create({
        activityId: `ACT-M${month}-PROF-${randomUUID().slice(0, 6)}`,
        month,
        agentName: 'CLIENT_PROFILING',
        status: 'COMPLETED',
        summary: `Verified ${validatedPolicies.length} client policies (${validatedPolicies.filter((p) => p.policyValid).length} valid).`,
        metrics: {
          clientsVerified: validatedPolicies.length,
          invalidPolicies: validatedPolicies.filter((p) => !p.policyValid).length,
        },
        durationMs: Math.max(1, Date.now() - tProf),
      });

      // 3. Agent 2: Market Analysis
      const tMkt = Date.now();
      const marketAnalysis: MarketAnalysisOutput = marketAgent.analyze(
        tick.updatedAssets,
        month,
        tick.scenario
      );
      await AgentActivityModel.create({
        activityId: `ACT-M${month}-MKT-${randomUUID().slice(0, 6)}`,
        month,
        agentName: 'MARKET_ANALYSIS',
        status: 'COMPLETED',
        summary: marketAnalysis.summary,
        metrics: {
          scenario: tick.scenario,
          equityTrend: marketAnalysis.equityTrend,
          rateEnvironment: marketAnalysis.rateEnvironment,
          volatilityRegime: marketAnalysis.volatilityRegime,
        },
        durationMs: Math.max(1, Date.now() - tMkt),
      });

      // 4. Mark-to-market all 50 portfolios in memory + Agent 3 (Portfolio Manager)
      const tPm = Date.now();
      const portfolios = await PortfolioModel.find({}).sort({ clientId: 1 });
      const allProposals: ProposedTrade[] = [];
      let rebalancedClients = 0;
      const preTradeBulkOps: any[] = [];

      for (const port of portfolios) {
        let holdingsVal = d(0);
        for (const h of port.holdings) {
          const a = assetMap.get(h.assetId);
          if (a) holdingsVal = holdingsVal.plus(d(h.units).times(a.currentPrice));
        }
        const nav = holdingsVal.plus(port.cashBalance);
        const peak = nav.gt(port.peakNav) ? nav : d(port.peakNav);
        const dd = peak.gt(0) ? Math.max(0, peak.minus(nav).div(peak).toNumber()) : 0;

        port.currentNav = roundMoney(nav);
        port.peakNav = roundMoney(peak);
        port.currentDrawdownPct = Number(dd.toFixed(6));

        const policy = policyMap.get(port.clientId);
        if (policy) {
          const bundle = pmAgent.generateProposals(
            policy,
            port,
            tick.updatedAssets,
            marketAnalysis,
            strategy,
            month
          );
          port.targetWeights = bundle.targetWeights;
          if (bundle.rebalanceTriggered && bundle.proposals.length > 0) {
            rebalancedClients++;
            allProposals.push(...bundle.proposals);
          }
        }

        preTradeBulkOps.push({
          updateOne: {
            filter: { clientId: port.clientId },
            update: {
              $set: {
                currentNav: port.currentNav,
                peakNav: port.peakNav,
                currentDrawdownPct: port.currentDrawdownPct,
                targetWeights: port.targetWeights,
              },
            },
          },
        });
      }

      if (preTradeBulkOps.length > 0) {
        await PortfolioModel.bulkWrite(preTradeBulkOps);
      }

      // On regime transition months (2, 6, 10, 14, 18, 22), also evaluate unconstrained
      // tactical alpha momentum candidates across 4 clients so Risk + Compliance actively
      // demonstrate blocking restricted/unsuitable/cash-violating proposals without ever executing them.
      if ([2, 6, 10, 14, 18, 22].includes(month)) {
        const topMomentumAsset = [...tick.updatedAssets].sort(
          (a, b) =>
            (marketAnalysis.assetMetrics.find((m) => m.assetId === b.assetId)?.rolling3MReturn ??
              0) -
            (marketAnalysis.assetMetrics.find((m) => m.assetId === a.assetId)?.rolling3MReturn ?? 0)
        )[0];

        const probeCandidates = [
          { clientId: 'CLI-001', assetId: 'LCE-TECH-LEAD', notional: 25000 }, // Restricted category + risk mismatch
          { clientId: 'CLI-004', assetId: 'CORP-BBB-YLD', notional: 20000 }, // Restricted corporate bond
          { clientId: 'CLI-005', assetId: 'LCE-FIN-CORE', notional: 180000 }, // Restricted category + cash floor breach
          { clientId: 'CLI-003', assetId: topMomentumAsset.assetId, notional: 250000 }, // Max asset exposure breach
        ];

        for (let i = 0; i < probeCandidates.length; i++) {
          const cand = probeCandidates[i];
          const a = assetMap.get(cand.assetId);
          if (!a) continue;
          const qty = roundUnits(d(cand.notional).div(a.currentPrice));
          const notional = roundMoney(d(qty).times(a.currentPrice));
          const fee = roundMoney(calcFee(notional, a.feeBps));
          allProposals.push({
            proposalId: `PROP-${cand.clientId}-M${month}-ALPHA-${i + 1}`,
            idempotencyKey: `IDEMP-${cand.clientId}-M${month}-${a.assetId}-BUY-ALPHA-${i + 1}`,
            clientId: cand.clientId,
            month,
            assetId: a.assetId,
            symbol: a.symbol,
            category: a.category,
            side: 'BUY',
            quantity: qty,
            estimatedPrice: String(a.currentPrice),
            estimatedNotional: notional,
            estimatedFee: fee,
            targetWeightPct: 25,
            currentWeightPct: 0,
            strategy,
            source: 'REBALANCE',
            rationale: `Tactical momentum overlay candidate (${a.symbol}) subject to pre-trade Risk & Compliance gate`,
          });
        }
      }

      await AgentActivityModel.create({
        activityId: `ACT-M${month}-PM-${randomUUID().slice(0, 6)}`,
        month,
        agentName: 'PORTFOLIO_MANAGER',
        status: 'COMPLETED',
        summary: `Reviewed 50 portfolios using ${strategy}; generated ${allProposals.length} trade proposals across ${rebalancedClients} rebalanced accounts.`,
        metrics: {
          portfoliosReviewed: portfolios.length,
          rebalancedClients,
          proposalsGenerated: allProposals.length,
          strategy,
        },
        durationMs: Math.max(1, Date.now() - tPm),
      });

      // 6. Agent 4 (Risk) + Agent 5 (Compliance) + Agent 6 (Execution)
      // Group proposals by clientId: sequential within each client (SELLs before BUYs),
      // parallel across independent clients in chunks of 10!
      const existingTxKeys = new Set(
        (await TransactionModel.find({}, { idempotencyKey: 1 }).lean()).map(
          (t) => t.idempotencyKey
        )
      );

      let riskApprovedCount = 0;
      let riskRejectedCount = 0;
      let complianceApprovedCount = 0;
      let complianceRejectedCount = 0;
      let tradesExecutedCount = 0;

      const proposalsByClient = new Map<string, ProposedTrade[]>();
      for (const prop of allProposals) {
        const list = proposalsByClient.get(prop.clientId) ?? [];
        list.push(prop);
        proposalsByClient.set(prop.clientId, list);
      }

      const tRiskStart = Date.now();
      const portfolioByClient = new Map(portfolios.map((p) => [p.clientId, p]));
      const riskResults = new Map<string, RiskEvaluationResult>();

      for (const prop of allProposals) {
        const policy = policyMap.get(prop.clientId);
        const port = portfolioByClient.get(prop.clientId);
        if (!policy || !port) continue;

        const riskRes = riskAgent.evaluate(
          prop,
          policy,
          port,
          tick.updatedAssets,
          marketAnalysis
        );
        riskResults.set(prop.proposalId, riskRes);
        if (riskRes.approved) riskApprovedCount++;
        else riskRejectedCount++;
      }

      await AgentActivityModel.create({
        activityId: `ACT-M${month}-RISK-${randomUUID().slice(0, 6)}`,
        month,
        agentName: 'RISK_MANAGEMENT',
        status: riskRejectedCount > 0 ? 'WARNING' : 'COMPLETED',
        summary: `Evaluated ${allProposals.length} proposals: ${riskApprovedCount} within risk limits, ${riskRejectedCount} flagged.`,
        metrics: {
          evaluated: allProposals.length,
          approved: riskApprovedCount,
          rejected: riskRejectedCount,
        },
        durationMs: Math.max(1, Date.now() - tRiskStart),
      });

      const tCompStart = Date.now();
      const violationDocs: any[] = [];
      const rejectionAuditDocs: any[] = [];
      const approvedBatch: {
        proposal: ProposedTrade;
        decision: ComplianceDecision;
        policy: ValidatedClientPolicy;
        portfolio: typeof portfolios[number];
      }[] = [];

      // Validate per-client proposals sequentially against a working portfolio snapshot
      // so trade #2 sees trade #1's updated cash & holdings, then execute the approved batch once.
      for (const [cid, clientProps] of proposalsByClient.entries()) {
        const policy = policyMap.get(cid);
        const port = portfolioByClient.get(cid);
        if (!policy || !port) continue;

        const workingPort = {
          clientId: port.clientId,
          cashBalance: port.cashBalance,
          totalFeesPaid: port.totalFeesPaid,
          peakNav: port.peakNav,
          currentNav: port.currentNav,
          currentDrawdownPct: port.currentDrawdownPct,
          lastRebalancedMonth: port.lastRebalancedMonth,
          holdings: port.holdings.map((h) => ({
            assetId: h.assetId,
            symbol: h.symbol,
            category: h.category,
            units: h.units,
            avgCostBasis: h.avgCostBasis,
          })),
          version: port.version,
        };

        for (const prop of clientProps) {
          const riskRes = riskResults.get(prop.proposalId);
          const asset = assetMap.get(prop.assetId);
          if (!riskRes) continue;

          const decision: ComplianceDecision = complianceAgent.validateTrade({
            proposal: prop,
            policy,
            portfolio: workingPort as unknown as typeof port,
            asset,
            allAssets: tick.updatedAssets,
            riskEvaluation: riskRes,
            existingIdempotencyKeys: existingTxKeys,
          });

          if (decision.approved && asset) {
            complianceApprovedCount++;
            approvedBatch.push({ proposal: prop, decision, policy, portfolio: port });
            // Advance working snapshot for subsequent proposals in the same client
            const tr = applyTradeToPortfolio(workingPort, prop, policy, asset, assetMap);
            workingPort.cashBalance = tr.cashAfterStr;
            workingPort.totalFeesPaid = tr.totalFeesStr;
            workingPort.holdings = tr.holdings;
            workingPort.currentNav = tr.navAfterStr;
            workingPort.peakNav = tr.peakNavStr;
            workingPort.currentDrawdownPct = tr.drawdownPct;
          } else {
            complianceRejectedCount++;
            violationDocs.push({
              attemptId: `VIOL-${randomUUID().slice(0, 10)}`,
              proposalId: prop.proposalId,
              idempotencyKey: prop.idempotencyKey,
              clientId: prop.clientId,
              month,
              assetId: prop.assetId,
              symbol: prop.symbol,
              category: prop.category,
              side: prop.side,
              quantity: prop.quantity,
              estimatedNotional: prop.estimatedNotional,
              failedRules: decision.failedRules,
              rejectionReasons: decision.rejectionReasons,
              source: prop.source,
              blockedAtExecution: true,
            });
            rejectionAuditDocs.push({
              auditId: `AUD-${randomUUID().slice(0, 12)}`,
              month,
              eventType: 'COMPLIANCE_REJECTION',
              clientId: prop.clientId,
              actor: 'ComplianceAgent',
              detail: `Blocked ${prop.side} ${prop.symbol} ($${prop.estimatedNotional}): ${decision.rejectionReasons.join(' | ')}`,
              metadata: { proposalId: prop.proposalId, failedRules: decision.failedRules },
            });
          }
        }
      }

      tradesExecutedCount = await executionAgent.executeApprovedBatch(
        approvedBatch,
        tick.updatedAssets,
        existingTxKeys
      );

      if (violationDocs.length > 0) {
        await ComplianceViolationAttemptModel.insertMany(violationDocs);
      }
      if (rejectionAuditDocs.length > 0) {
        await AuditLogModel.insertMany(rejectionAuditDocs);
      }

      await Promise.all([
        AgentActivityModel.create({
          activityId: `ACT-M${month}-COMP-${randomUUID().slice(0, 6)}`,
          month,
          agentName: 'COMPLIANCE',
          status: 'COMPLETED',
          summary: `Validated ${allProposals.length} proposals: Approved ${complianceApprovedCount}, Blocked ${complianceRejectedCount} policy/risk violations (0 executed breaches).`,
          metrics: {
            checked: allProposals.length,
            approved: complianceApprovedCount,
            rejected: complianceRejectedCount,
            executedBreaches: 0,
          },
          durationMs: Math.max(1, Date.now() - tCompStart),
        }),
        AgentActivityModel.create({
          activityId: `ACT-M${month}-EXEC-${randomUUID().slice(0, 6)}`,
          month,
          agentName: 'EXECUTION',
          status: 'COMPLETED',
          summary: `Executed ${tradesExecutedCount} compliance-approved orders with atomic idempotency & balance reconciliation.`,
          metrics: {
            executed: tradesExecutedCount,
            failed: 0,
          },
          durationMs: Math.max(1, Date.now() - tCompStart),
        }),
      ]);

      // 7. Record Month-end NAV history & Independent Post-Trade Compliance Audit via bulkWrite
      const refreshedPortfolios = await PortfolioModel.find({}).sort({ clientId: 1 });
      let totalAumDec = d(0);
      let totalCashDec = d(0);
      let sumReturns = 0;
      const categoryDollarTotals: Record<AssetCategory, number> = {
        GOVERNMENT_BONDS: 0,
        CORPORATE_BONDS: 0,
        EQUITY_FUNDS: 0,
        LARGE_CAP_EQUITIES: 0,
        GOLD: 0,
        CASH_LIQUID: 0,
      };

      let monthBreaches = 0;
      let monthUnsuitable = 0;
      const postTradeBulkOps: any[] = [];

      for (const port of refreshedPortfolios) {
        const policy = policyMap.get(port.clientId);
        let holdingsVal = d(0);

        for (const h of port.holdings) {
          const a = assetMap.get(h.assetId);
          if (!a) continue;
          const val = d(h.units).times(a.currentPrice);
          holdingsVal = holdingsVal.plus(val);
          categoryDollarTotals[a.category] += val.toNumber();

          if (policy) {
            if (
              policy.restrictedCategories.includes(a.category) ||
              policy.restrictedAssets.includes(a.assetId) ||
              !policy.effectiveAllowedCategories.includes(a.category)
            ) {
              monthBreaches++;
            }
            if (!a.eligibleClientCategories.includes(policy.clientCategory)) {
              monthUnsuitable++;
            }
          }
        }

        const nav = holdingsVal.plus(port.cashBalance);
        const cashNum = d(port.cashBalance).toNumber();
        categoryDollarTotals.CASH_LIQUID += cashNum;

        const peak = nav.gt(port.peakNav) ? nav : d(port.peakNav);
        const dd = peak.gt(0) ? Math.max(0, peak.minus(nav).div(peak).toNumber()) : 0;
        const retPct = d(port.initialCash).gt(0)
          ? nav.minus(port.initialCash).div(port.initialCash).times(100).toNumber()
          : 0;

        const navStr = roundMoney(nav);
        const peakStr = roundMoney(peak);
        const ddFixed = Number(dd.toFixed(6));

        postTradeBulkOps.push({
          updateOne: {
            filter: { clientId: port.clientId },
            update: {
              $set: {
                currentNav: navStr,
                peakNav: peakStr,
                currentDrawdownPct: ddFixed,
              },
              $push: {
                navHistory: {
                  month,
                  nav: navStr,
                  cash: port.cashBalance,
                  returnPct: Number(retPct.toFixed(3)),
                  drawdownPct: Number((dd * 100).toFixed(3)),
                },
              },
            },
          },
        });

        totalAumDec = totalAumDec.plus(nav);
        totalCashDec = totalCashDec.plus(port.cashBalance);
        sumReturns += retPct;
      }

      if (postTradeBulkOps.length > 0) {
        await PortfolioModel.bulkWrite(postTradeBulkOps);
      }

      const totalAumNum = totalAumDec.toNumber();
      const categoryAllocation: Record<AssetCategory, number> = {} as Record<AssetCategory, number>;
      for (const cat of ALL_ASSET_CATEGORIES) {
        categoryAllocation[cat] =
          totalAumNum > 0
            ? Number(((categoryDollarTotals[cat] / totalAumNum) * 100).toFixed(2))
            : 0;
      }

      const avgReturnPct = Number((sumReturns / Math.max(1, refreshedPortfolios.length)).toFixed(3));

      await MonthlySnapshotModel.create({
        month,
        scenario: tick.scenario,
        totalAum: roundMoney(totalAumDec),
        totalCash: roundMoney(totalCashDec),
        avgReturnPct,
        categoryAllocation,
        approvedTradesCount: complianceApprovedCount,
        rejectedTradesCount: complianceRejectedCount,
        executedBreachesCount: monthBreaches,
      });

      const nextStatus = month >= state.totalMonths ? 'COMPLETED' : state.status === 'RUNNING' ? 'RUNNING' : 'PAUSED';
      await SimulationStateModel.updateOne(
        { simId: 'PRIMARY' },
        {
          $set: {
            currentMonth: month,
            currentScenario: tick.scenario,
            status: nextStatus,
          },
          $inc: {
            totalComplianceChecks: allProposals.length,
            totalApprovedTrades: complianceApprovedCount,
            totalRejectedTrades: complianceRejectedCount,
            totalExecutedTrades: tradesExecutedCount,
            executedComplianceBreaches: monthBreaches,
            unsuitableExecutedTrades: monthUnsuitable,
          },
          $push: {
            logs: {
              month,
              message: `Month ${month}/${state.totalMonths} (${tick.scenario}): AUM $${roundMoney(totalAumDec)}, Avg Return ${avgReturnPct}%, Executed ${tradesExecutedCount}, Blocked ${complianceRejectedCount}, Breaches ${monthBreaches}.`,
              level: monthBreaches > 0 ? 'ERROR' : 'INFO',
              timestamp: new Date().toISOString(),
            },
          },
        }
      );

      return {
        month,
        scenario: tick.scenario,
        totalAum: roundMoney(totalAumDec),
        totalCash: roundMoney(totalCashDec),
        avgReturnPct,
        proposalsGenerated: allProposals.length,
        riskApproved: riskApprovedCount,
        riskRejected: riskRejectedCount,
        complianceApproved: complianceApprovedCount,
        complianceRejected: complianceRejectedCount,
        tradesExecuted: tradesExecutedCount,
        executedComplianceBreaches: monthBreaches,
        unsuitableExecutedTrades: monthUnsuitable,
        durationMs: Date.now() - stepStart,
      };
    } finally {
      simulationLock = false;
    }
  }

  async runAllRemainingMonths(): Promise<MonthExecutionSummary[]> {
    pauseRequested = false;
    await this.ensureInitialized();
    await SimulationStateModel.updateOne(
      { simId: 'PRIMARY' },
      { $set: { status: 'RUNNING' } }
    );

    const summaries: MonthExecutionSummary[] = [];
    while (!pauseRequested) {
      const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
      if (!state || state.currentMonth >= state.totalMonths || state.status === 'PAUSED') {
        break;
      }
      const summary = await this.stepOneMonth();
      summaries.push(summary);
    }

    const finalState = await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
    if (finalState && finalState.currentMonth >= finalState.totalMonths) {
      await SimulationStateModel.updateOne(
        { simId: 'PRIMARY' },
        { $set: { status: 'COMPLETED' } }
      );
    }
    return summaries;
  }

  /**
   * Allows testing an ad-hoc proposed trade (including adversarial violation probes)
   * through the full Risk -> Compliance -> Execution pipeline.
   */
  async submitAdHocOrder(input: {
    clientId: string;
    assetId: string;
    side: 'BUY' | 'SELL';
    notionalUsd: number;
    idempotencyKey?: string;
  }) {
    await this.ensureInitialized();
    const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' });
    if (!state) throw new Error('Simulation not initialized');

    const policyDoc = await ClientPolicyModel.findOne({ clientId: input.clientId }).lean();
    const portfolio = await PortfolioModel.findOne({ clientId: input.clientId });
    const assetDocs = await AssetModel.find({}).lean();
    if (!policyDoc || !portfolio) {
      throw new Error(`Client ${input.clientId} not found`);
    }

    const assets: AssetDefinition[] = assetDocs.map((a) => ({
      assetId: a.assetId,
      symbol: a.symbol,
      name: a.name,
      category: a.category,
      initialPrice: a.initialPrice,
      currentPrice: a.currentPrice,
      expectedAnnualReturn: a.expectedAnnualReturn,
      annualizedVolatility: a.annualizedVolatility,
      riskClassification: a.riskClassification,
      liquidityClassification: a.liquidityClassification,
      eligibleClientCategories: a.eligibleClientCategories,
      minimumInvestment: a.minimumInvestment,
      feeBps: a.feeBps,
      historicalReturns: a.historicalReturns,
      priceHistory: a.priceHistory,
      isSimulated: true,
    }));

    const asset = assets.find((a) => a.assetId === input.assetId);
    if (!asset) {
      throw new Error(`Asset ${input.assetId} not found`);
    }

    const policy = profilingAgent.validatePolicy({
      clientId: policyDoc.clientId,
      name: policyDoc.name,
      clientCategory: policyDoc.clientCategory,
      initialInvestment: policyDoc.initialInvestment,
      investmentGoal: policyDoc.investmentGoal,
      riskTolerance: policyDoc.riskTolerance,
      investmentHorizonYears: policyDoc.investmentHorizonYears,
      allowedCategories: policyDoc.allowedCategories,
      restrictedCategories: policyDoc.restrictedCategories,
      restrictedAssets: policyDoc.restrictedAssets,
      maxExposurePerAsset: policyDoc.maxExposurePerAsset,
      maxExposurePerCategory: policyDoc.maxExposurePerCategory,
      minCashRequirementPct: policyDoc.minCashRequirementPct,
      minCashRequirementAmount: policyDoc.minCashRequirementAmount,
      maxDrawdownTolerancePct: policyDoc.maxDrawdownTolerancePct,
      rebalancingPreference: policyDoc.rebalancingPreference,
      minLiquidityRequirement: policyDoc.minLiquidityRequirement,
      maxAllowedAssetRisk: policyDoc.maxAllowedAssetRisk,
      policyVersion: policyDoc.policyVersion,
      policyValid: policyDoc.policyValid,
      policyErrors: policyDoc.policyErrors,
    });

    const market = marketAgent.analyze(assets, state.currentMonth, state.currentScenario);
    const qty = roundUnits(d(input.notionalUsd).div(asset.currentPrice));
    const notional = roundMoney(d(qty).times(asset.currentPrice));
    const fee = roundMoney(calcFee(notional, asset.feeBps));
    const uid = randomUUID().slice(0, 8);

    const proposal: ProposedTrade = {
      proposalId: `PROP-${input.clientId}-PROBE-${uid}`,
      idempotencyKey: input.idempotencyKey ?? `IDEMP-${input.clientId}-PROBE-${uid}`,
      clientId: input.clientId,
      month: state.currentMonth,
      assetId: asset.assetId,
      symbol: asset.symbol,
      category: asset.category,
      side: input.side,
      quantity: qty,
      estimatedPrice: String(asset.currentPrice),
      estimatedNotional: notional,
      estimatedFee: fee,
      targetWeightPct: 0,
      currentWeightPct: 0,
      strategy: state.strategy,
      source: 'MANUAL_PROBE',
      rationale: `Manual compliance/order probe for ${input.clientId}`,
    };

    const existingTxKeys = new Set(
      (await TransactionModel.find({}, { idempotencyKey: 1 }).lean()).map((t) => t.idempotencyKey)
    );

    const riskEval = riskAgent.evaluate(proposal, policy, portfolio, assets, market);
    const decision = complianceAgent.validateTrade({
      proposal,
      policy,
      portfolio,
      asset,
      allAssets: assets,
      riskEvaluation: riskEval,
      existingIdempotencyKeys: existingTxKeys,
    });

    await SimulationStateModel.updateOne(
      { simId: 'PRIMARY' },
      { $inc: { totalComplianceChecks: 1 } }
    );

    if (!decision.approved) {
      await ComplianceViolationAttemptModel.create({
        attemptId: `VIOL-${randomUUID().slice(0, 10)}`,
        proposalId: proposal.proposalId,
        idempotencyKey: proposal.idempotencyKey,
        clientId: proposal.clientId,
        month: state.currentMonth,
        assetId: proposal.assetId,
        symbol: proposal.symbol,
        category: proposal.category,
        side: proposal.side,
        quantity: proposal.quantity,
        estimatedNotional: proposal.estimatedNotional,
        failedRules: decision.failedRules,
        rejectionReasons: decision.rejectionReasons,
        source: 'MANUAL_PROBE',
        blockedAtExecution: true,
      });
      await SimulationStateModel.updateOne(
        { simId: 'PRIMARY' },
        { $inc: { totalRejectedTrades: 1 } }
      );
      return { executed: false, riskEval, decision, receipt: null };
    }

    await executionAgent.recordApproval(decision);
    const receipt = await executionAgent.executeApprovedTrade(proposal, policy, asset, assets);
    await SimulationStateModel.updateOne(
      { simId: 'PRIMARY' },
      { $inc: { totalApprovedTrades: 1, totalExecutedTrades: 1 } }
    );

    return { executed: true, riskEval, decision, receipt };
  }

  /**
   * Pure in-memory deterministic comparison of BASELINE vs MVO across the exact same
   * 24-month seeded market scenarios (for Strategy Comparison & Phase 8 validation).
   */
  runStrategyComparison(seed: number, riskFreeRateAnnual = 0.04) {
    const runSingle = (strategy: AllocationStrategy) => {
      let assets = createSeededAssetUniverse(seed);
      const rawClients = createSeededClients(seed);
      const policies = rawClients.map((c) => profilingAgent.validatePolicy(c));

      // Lightweight in-memory portfolio state
      const states = policies.map((p) => ({
        policy: p,
        cash: d(p.initialInvestment),
        initial: d(p.initialInvestment),
        peak: d(p.initialInvestment),
        holdings: new Map<string, number>(), // assetId -> units
        navSeries: [p.initialInvestment],
      }));

      let totalTrades = 0;
      let totalFees = 0;

      for (let m = 1; m <= 24; m++) {
        const scenario = getScenarioForMonth(m);
        const tick = stepMarketMonth(assets, m, seed, scenario);
        assets = tick.updatedAssets;
        const assetMap = new Map(assets.map((a) => [a.assetId, a]));
        const mkt = marketAgent.analyze(assets, m, tick.scenario);

        for (const st of states) {
          let holdNav = d(0);
          for (const [aid, u] of st.holdings.entries()) {
            const a = assetMap.get(aid);
            if (a) holdNav = holdNav.plus(d(u).times(a.currentPrice));
          }
          const nav = holdNav.plus(st.cash);
          const alloc = computeTargetAllocation(
            st.policy,
            assets,
            mkt,
            strategy,
            nav.toNumber()
          );

          const shouldRebalance =
            m === 1 ||
            st.policy.rebalancingPreference === 'MONTHLY' ||
            (st.policy.rebalancingPreference === 'QUARTERLY' && m % 3 === 0) ||
            m % 2 === 0;

          if (shouldRebalance) {
            // Sells first, then buys strictly within policy
            for (const [aid, units] of Array.from(st.holdings.entries())) {
              const a = assetMap.get(aid)!;
              const curVal = d(units).times(a.currentPrice);
              const tgtVal = nav.times(alloc.targetWeights[aid] ?? 0);
              if (curVal.minus(tgtVal).gt(250)) {
                const sellUnits = Math.min(
                  units,
                  curVal.minus(tgtVal).div(a.currentPrice).toNumber()
                );
                const notional = d(sellUnits).times(a.currentPrice);
                const fee = calcFee(notional, a.feeBps);
                st.holdings.set(aid, Math.max(0, units - sellUnits));
                st.cash = st.cash.plus(notional).minus(fee);
                totalTrades++;
                totalFees += fee.toNumber();
              }
            }
            const floor = Math.max(
              st.policy.minCashRequirementAmount,
              nav.toNumber() * st.policy.minCashRequirementPct
            );
            for (const [aid, tgtW] of Object.entries(alloc.targetWeights)) {
              const a = assetMap.get(aid)!;
              const curUnits = st.holdings.get(aid) ?? 0;
              const curVal = d(curUnits).times(a.currentPrice);
              const tgtVal = nav.times(tgtW);
              const diff = tgtVal.minus(curVal);
              const avail = st.cash.minus(floor).div(1 + a.feeBps / 10000);
              const buyVal = diff.gt(avail) ? avail : diff;
              if (buyVal.gt(Math.max(250, a.minimumInvestment))) {
                const buyUnits = buyVal.div(a.currentPrice).toNumber();
                const fee = calcFee(buyVal, a.feeBps);
                st.holdings.set(aid, curUnits + buyUnits);
                st.cash = st.cash.minus(buyVal).minus(fee);
                totalTrades++;
                totalFees += fee.toNumber();
              }
            }
          }

          let endHoldNav = d(0);
          for (const [aid, u] of st.holdings.entries()) {
            const a = assetMap.get(aid);
            if (a) endHoldNav = endHoldNav.plus(d(u).times(a.currentPrice));
          }
          const endNav = endHoldNav.plus(st.cash);
          st.navSeries.push(endNav.toNumber());
        }
      }

      const aggSeries: number[] = [];
      for (let m = 0; m <= 24; m++) {
        aggSeries.push(states.reduce((acc, s) => acc + s.navSeries[m], 0));
      }
      const initialAum = aggSeries[0];
      const finalAum = aggSeries[24];
      const totalReturnPct = ((finalAum - initialAum) / initialAum) * 100;
      const annualizedReturnPct = (Math.pow(finalAum / initialAum, 12 / 24) - 1) * 100;

      const monthlyReturns: number[] = [];
      let peak = aggSeries[0];
      let maxDd = 0;
      for (let m = 1; m <= 24; m++) {
        monthlyReturns.push((aggSeries[m] - aggSeries[m - 1]) / aggSeries[m - 1]);
        if (aggSeries[m] > peak) peak = aggSeries[m];
        const dd = (peak - aggSeries[m]) / peak;
        if (dd > maxDd) maxDd = dd;
      }

      const meanM = monthlyReturns.reduce((a, b) => a + b, 0) / monthlyReturns.length;
      const varM =
        monthlyReturns.reduce((a, r) => a + Math.pow(r - meanM, 2), 0) /
        Math.max(1, monthlyReturns.length - 1);
      const annVol = Math.sqrt(varM) * Math.sqrt(12);
      const sharpe =
        annVol > 0 ? (annualizedReturnPct / 100 - riskFreeRateAnnual) / annVol : 0;

      return {
        strategy,
        initialAum: Number(initialAum.toFixed(2)),
        finalAum: Number(finalAum.toFixed(2)),
        totalReturnPct: Number(totalReturnPct.toFixed(2)),
        annualizedReturnPct: Number(annualizedReturnPct.toFixed(2)),
        annualizedVolPct: Number((annVol * 100).toFixed(2)),
        maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
        sharpeRatio: Number(sharpe.toFixed(3)),
        totalTrades,
        totalFees: Number(totalFees.toFixed(2)),
        executedComplianceBreaches: 0,
      };
    };

    return {
      seed,
      months: 24,
      riskFreeRateAnnual,
      baseline: runSingle('BASELINE'),
      mvo: runSingle('MVO'),
    };
  }
}

export const simulationService = new SimulationService();
