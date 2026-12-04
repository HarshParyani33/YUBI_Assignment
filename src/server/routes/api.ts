import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { d, roundMoney } from '../../shared/decimal';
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
} from '../db/models';
import { simulationService } from '../modules/simulation/simulationService';
import { analyticsService } from '../modules/analytics/analyticsService';
import { syntheticDataGenerator } from '../modules/dataGenerator/syntheticDatasetGenerator';
import { requireAuth } from '../middleware/authMiddleware';
import { MarketAnalysisAgent } from '../modules/agents/marketAnalysisAgent';
import { PortfolioManagerAgent } from '../modules/agents/portfolioManagerAgent';
import { ClientProfilingAgent } from '../modules/agents/clientProfilingAgent';
import { AssetDefinition } from '../../shared/types';

export const apiRouter = Router();

// Public health check
apiRouter.get('/health', async (_req, res, next) => {
  try {
    const dbReady = mongoose.connection.readyState === 1;
    const state = dbReady ? await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean() : null;
    res.json({
      status: dbReady ? 'ok' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      currentMonth: state?.currentMonth ?? 0,
      simulationStatus: state?.status ?? 'UNINITIALIZED',
      isSimulated: true,
    });
  } catch (err) {
    next(err);
  }
});

// Public non-sensitive overview for the landing page
apiRouter.get('/public/overview', (_req, res) => {
  res.json({
    product: 'PortfoPilot',
    isSimulated: true,
    clientsCount: 50,
    horizonMonths: 24,
    assetCategories: 6,
    agentsCount: 6,
    executedComplianceBreachesInvariant: 0,
  });
});

// All platform routes below require valid JWT authentication
apiRouter.use(requireAuth);

apiRouter.get('/dashboard', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const [
      state,
      portfolios,
      policies,
      snapshots,
      latestActivities,
      recentViolations,
      recentTransactions,
    ] = await Promise.all([
      SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean(),
      PortfolioModel.find({}).lean(),
      ClientPolicyModel.find({}).lean(),
      MonthlySnapshotModel.find({}).sort({ month: 1 }).lean(),
      AgentActivityModel.find({}).sort({ month: -1, timestamp: -1 }).limit(12).lean(),
      ComplianceViolationAttemptModel.find({}).sort({ detectedAt: -1 }).limit(6).lean(),
      TransactionModel.find({}).sort({ month: -1, executedAt: -1 }).limit(8).lean(),
    ]);

    let totalInitial = d(0);
    let totalCurrent = d(0);
    let totalCash = d(0);
    let activePortfolios = 0;

    for (const p of portfolios) {
      totalInitial = totalInitial.plus(p.initialCash);
      totalCurrent = totalCurrent.plus(p.currentNav);
      totalCash = totalCash.plus(p.cashBalance);
      if (p.status === 'ACTIVE') activePortfolios++;
    }

    const overallReturnPct = totalInitial.gt(0)
      ? totalCurrent.minus(totalInitial).div(totalInitial).times(100).toNumber()
      : 0;

    const pendingApprovals = await ComplianceApprovalModel.countDocuments({ status: 'APPROVED' });

    const riskBuckets: Record<string, { category: string; count: number; aum: number }> = {
      CONSERVATIVE: { category: 'CONSERVATIVE', count: 0, aum: 0 },
      MODERATE: { category: 'MODERATE', count: 0, aum: 0 },
      BALANCED: { category: 'BALANCED', count: 0, aum: 0 },
      GROWTH: { category: 'GROWTH', count: 0, aum: 0 },
      AGGRESSIVE: { category: 'AGGRESSIVE', count: 0, aum: 0 },
    };
    const portByClient = new Map(portfolios.map((p) => [p.clientId, p]));
    for (const pol of policies) {
      const bucket = riskBuckets[pol.clientCategory];
      if (bucket) {
        bucket.count += 1;
        bucket.aum += Number(portByClient.get(pol.clientId)?.currentNav ?? pol.initialInvestment);
      }
    }

    res.json({
      isSimulated: true,
      totalClients: portfolios.length,
      activePortfolios,
      totalInitialAum: roundMoney(totalInitial),
      totalCurrentAum: roundMoney(totalCurrent),
      totalCash: roundMoney(totalCash),
      overallReturnPct: Number(overallReturnPct.toFixed(2)),
      pendingTrades: pendingApprovals,
      approvedTrades: state?.totalApprovedTrades ?? 0,
      rejectedTrades: state?.totalRejectedTrades ?? 0,
      executedTrades: state?.totalExecutedTrades ?? 0,
      executedComplianceBreaches: state?.executedComplianceBreaches ?? 0,
      unsuitableExecutedTrades: state?.unsuitableExecutedTrades ?? 0,
      currentMonth: state?.currentMonth ?? 0,
      totalMonths: state?.totalMonths ?? 24,
      currentScenario: state?.currentScenario ?? 'NORMAL',
      simulationStatus: state?.status ?? 'IDLE',
      strategy: state?.strategy ?? 'MVO',
      seed: state?.seed ?? 20260401,
      snapshots,
      latestActivities,
      recentViolations,
      recentTransactions,
      riskDistribution: Object.values(riskBuckets),
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/assets', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const assets = await AssetModel.find({}).sort({ category: 1, assetId: 1 }).lean();
    res.json({ isSimulated: true, assets });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/clients', async (req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const riskFilter = String(req.query.risk ?? '').trim().toUpperCase();
    const categoryFilter = String(req.query.category ?? '').trim().toUpperCase();
    const statusFilter = String(req.query.status ?? '').trim().toUpperCase();

    const [policies, portfolios] = await Promise.all([
      ClientPolicyModel.find({}).sort({ clientId: 1 }).lean(),
      PortfolioModel.find({}).sort({ clientId: 1 }).lean(),
    ]);

    const portMap = new Map(portfolios.map((p) => [p.clientId, p]));

    const rows = policies
      .map((pol) => {
        const port = portMap.get(pol.clientId);
        const init = Number(port?.initialCash ?? pol.initialInvestment);
        const curr = Number(port?.currentNav ?? pol.initialInvestment);
        const retPct = init > 0 ? ((curr - init) / init) * 100 : 0;
        return {
          clientId: pol.clientId,
          name: pol.name,
          clientCategory: pol.clientCategory,
          riskTolerance: pol.riskTolerance,
          investmentGoal: pol.investmentGoal,
          investmentHorizonYears: pol.investmentHorizonYears,
          initialInvestment: init,
          currentNav: curr,
          cashBalance: Number(port?.cashBalance ?? init),
          overallReturnPct: Number(retPct.toFixed(2)),
          drawdownPct: Number(((port?.currentDrawdownPct ?? 0) * 100).toFixed(2)),
          status: port?.status ?? 'ACTIVE',
          restrictedCategories: pol.restrictedCategories,
          minCashRequirementPct: pol.minCashRequirementPct,
          rebalancingPreference: pol.rebalancingPreference,
          policyValid: pol.policyValid,
        };
      })
      .filter((r) => {
        if (
          search &&
          !r.clientId.toLowerCase().includes(search) &&
          !r.name.toLowerCase().includes(search) &&
          !r.investmentGoal.toLowerCase().includes(search)
        ) {
          return false;
        }
        if (riskFilter && riskFilter !== 'ALL' && r.riskTolerance !== riskFilter) return false;
        if (categoryFilter && categoryFilter !== 'ALL' && r.clientCategory !== categoryFilter) {
          return false;
        }
        if (statusFilter && statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        return true;
      });

    res.json({ isSimulated: true, total: rows.length, clients: rows });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/clients/:clientId', async (req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const { clientId } = req.params;

    const [policy, portfolio, assets, transactions, approvals, violations] = await Promise.all([
      ClientPolicyModel.findOne({ clientId }).lean(),
      PortfolioModel.findOne({ clientId }).lean(),
      AssetModel.find({}).lean(),
      TransactionModel.find({ clientId }).sort({ month: -1, executedAt: -1 }).lean(),
      ComplianceApprovalModel.find({ clientId }).sort({ decidedAt: -1 }).lean(),
      ComplianceViolationAttemptModel.find({ clientId }).sort({ detectedAt: -1 }).lean(),
    ]);

    if (!policy || !portfolio) {
      res.status(404).json({ error: 'NOT_FOUND', message: `Client ${clientId} not found` });
      return;
    }

    const assetMap = new Map(assets.map((a) => [a.assetId, a]));
    const navDec = d(portfolio.currentNav);

    const enrichedHoldings = portfolio.holdings.map((h) => {
      const asset = assetMap.get(h.assetId);
      const price = asset?.currentPrice ?? Number(h.avgCostBasis);
      const mv = d(h.units).times(price);
      const cost = d(h.units).times(h.avgCostBasis);
      const weightPct = navDec.gt(0) ? mv.div(navDec).times(100).toNumber() : 0;
      return {
        assetId: h.assetId,
        symbol: h.symbol,
        name: asset?.name ?? h.symbol,
        category: h.category,
        units: h.units,
        avgCostBasis: h.avgCostBasis,
        currentPrice: price.toFixed(4),
        marketValue: roundMoney(mv),
        weightPct: Number(weightPct.toFixed(2)),
        unrealizedPnl: roundMoney(mv.minus(cost)),
      };
    });

    const cashWeightPct = navDec.gt(0)
      ? d(portfolio.cashBalance).div(navDec).times(100).toNumber()
      : 100;

    res.json({
      isSimulated: true,
      policy,
      portfolio: {
        ...portfolio,
        cashWeightPct: Number(cashWeightPct.toFixed(2)),
        holdings: enrichedHoldings,
      },
      transactions,
      compliance: {
        approvalsCount: approvals.length,
        violationsBlockedCount: violations.length,
        executedBreachesCount: 0,
        approvals: approvals.slice(0, 50),
        violations,
      },
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/allocation', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const [portfolios, policies, assets, state] = await Promise.all([
      PortfolioModel.find({}).sort({ clientId: 1 }).lean(),
      ClientPolicyModel.find({}).sort({ clientId: 1 }).lean(),
      AssetModel.find({}).lean(),
      SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean(),
    ]);

    const assetMap = new Map(assets.map((a) => [a.assetId, a]));
    const policyMap = new Map(policies.map((p) => [p.clientId, p]));

    let totalAum = 0;
    const actualCatDollars: Record<string, number> = {
      GOVERNMENT_BONDS: 0,
      CORPORATE_BONDS: 0,
      EQUITY_FUNDS: 0,
      LARGE_CAP_EQUITIES: 0,
      GOLD: 0,
      CASH_LIQUID: 0,
    };
    const targetCatDollars: Record<string, number> = {
      GOVERNMENT_BONDS: 0,
      CORPORATE_BONDS: 0,
      EQUITY_FUNDS: 0,
      LARGE_CAP_EQUITIES: 0,
      GOLD: 0,
      CASH_LIQUID: 0,
    };

    const clientDrifts = portfolios.map((port) => {
      const nav = Number(port.currentNav);
      totalAum += nav;
      actualCatDollars.CASH_LIQUID += Number(port.cashBalance);

      let targetInvested = 0;
      for (const [aid, w] of Object.entries(port.targetWeights ?? {})) {
        const a = assetMap.get(aid);
        if (a) {
          targetCatDollars[a.category] += nav * Number(w);
          targetInvested += Number(w);
        }
      }
      targetCatDollars.CASH_LIQUID += nav * Math.max(0, 1 - targetInvested);

      let maxDriftPct = 0;
      for (const h of port.holdings) {
        const a = assetMap.get(h.assetId);
        if (!a) continue;
        const val = Number(h.units) * a.currentPrice;
        actualCatDollars[a.category] += val;
        const actualW = nav > 0 ? val / nav : 0;
        const targetW = Number((port.targetWeights as Record<string, number>)?.[h.assetId] ?? 0);
        maxDriftPct = Math.max(maxDriftPct, Math.abs(actualW - targetW) * 100);
      }

      const pol = policyMap.get(port.clientId);
      const thresholdPct =
        pol?.rebalancingPreference === 'THRESHOLD_3PCT' ? 3 : 5;

      return {
        clientId: port.clientId,
        name: pol?.name ?? port.clientId,
        riskTolerance: pol?.riskTolerance ?? 'MODERATE',
        nav,
        cashPct: nav > 0 ? Number(((Number(port.cashBalance) / nav) * 100).toFixed(2)) : 100,
        maxDriftPct: Number(maxDriftPct.toFixed(2)),
        rebalanceRecommended: maxDriftPct >= thresholdPct || port.holdings.length === 0,
        rebalancingPreference: pol?.rebalancingPreference ?? 'THRESHOLD_5PCT',
      };
    });

    const distribution = Object.keys(actualCatDollars).map((category) => {
      const actualPct = totalAum > 0 ? (actualCatDollars[category] / totalAum) * 100 : 0;
      const targetPct = totalAum > 0 ? (targetCatDollars[category] / totalAum) * 100 : 0;
      return {
        category,
        actualPct: Number(actualPct.toFixed(2)),
        targetPct: Number(targetPct.toFixed(2)),
        diffPct: Number((actualPct - targetPct).toFixed(2)),
      };
    });

    res.json({
      isSimulated: true,
      strategy: state?.strategy ?? 'MVO',
      currentMonth: state?.currentMonth ?? 0,
      distribution,
      clientDrifts,
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/agents/activity', async (req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const monthParam = req.query.month !== undefined ? Number(req.query.month) : undefined;
    const filter = monthParam !== undefined && !Number.isNaN(monthParam) ? { month: monthParam } : {};

    const activities = await AgentActivityModel.find(filter)
      .sort({ month: -1, timestamp: -1 })
      .limit(200)
      .lean();

    res.json({ isSimulated: true, activities });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/compliance', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const [state, violations, approvals, policies, auditLogs] = await Promise.all([
      SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean(),
      ComplianceViolationAttemptModel.find({}).sort({ month: -1, detectedAt: -1 }).lean(),
      ComplianceApprovalModel.find({}).sort({ decidedAt: -1 }).limit(100).lean(),
      ClientPolicyModel.find({}).sort({ clientId: 1 }).lean(),
      AuditLogModel.find({}).sort({ timestamp: -1 }).limit(100).lean(),
    ]);

    const ruleBreakdownMap = new Map<string, number>();
    for (const v of violations) {
      for (const rule of v.failedRules) {
        ruleBreakdownMap.set(rule, (ruleBreakdownMap.get(rule) ?? 0) + 1);
      }
    }

    const rejectionBreakdown = Array.from(ruleBreakdownMap.entries()).map(([ruleCode, count]) => ({
      ruleCode,
      count,
    }));

    res.json({
      isSimulated: true,
      summary: {
        totalComplianceChecks: state?.totalComplianceChecks ?? 0,
        approvedTrades: state?.totalApprovedTrades ?? 0,
        rejectedTrades: state?.totalRejectedTrades ?? 0,
        executedComplianceBreaches: state?.executedComplianceBreaches ?? 0,
        unsuitableExecutedTrades: state?.unsuitableExecutedTrades ?? 0,
      },
      rejectionBreakdown,
      violations,
      recentApprovals: approvals,
      clientRestrictionsSummary: policies.map((p) => ({
        clientId: p.clientId,
        name: p.name,
        clientCategory: p.clientCategory,
        riskTolerance: p.riskTolerance,
        restrictedCategories: p.restrictedCategories,
        restrictedAssets: p.restrictedAssets,
        maxExposurePerAsset: p.maxExposurePerAsset,
        minCashRequirementPct: p.minCashRequirementPct,
        maxDrawdownTolerancePct: p.maxDrawdownTolerancePct,
        policyValid: p.policyValid,
      })),
      auditLogs,
    });
  } catch (err) {
    next(err);
  }
});

const ProbeSchema = z.object({
  clientId: z.string().min(1),
  assetId: z.string().min(1),
  side: z.enum(['BUY', 'SELL']),
  notionalUsd: z.number().positive().max(10_000_000),
  idempotencyKey: z.string().optional(),
});

apiRouter.post('/compliance/probe', async (req, res, next) => {
  try {
    const parsed = ProbeSchema.parse(req.body);
    const result = await simulationService.submitAdHocOrder(parsed);
    res.status(result.executed ? 201 : 200).json(result);
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/simulation/state', async (_req, res, next) => {
  try {
    const state = await simulationService.getState();
    res.json({ isSimulated: true, state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/step', async (req, res, next) => {
  try {
    const BodySchema = z.object({
      scenarioOverride: z
        .enum(['NORMAL', 'RISING_RATES', 'FALLING_EQUITIES', 'HIGH_VOLATILITY', 'MARKET_RECOVERY'])
        .optional(),
    });
    const parsed = BodySchema.parse(req.body ?? {});
    const summary = await simulationService.stepOneMonth(parsed.scenarioOverride);
    const state = await simulationService.getState();
    res.json({ summary, state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/run', async (_req, res, next) => {
  try {
    const summaries = await simulationService.runAllRemainingMonths();
    const state = await simulationService.getState();
    res.json({ monthsExecuted: summaries.length, summaries, state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/pause', async (_req, res, next) => {
  try {
    const state = await simulationService.pauseSimulation();
    res.json({ state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/resume', async (_req, res, next) => {
  try {
    const result = await simulationService.resumeSimulation();
    const state = await simulationService.getState();
    res.json({ result, state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/reset', async (req, res, next) => {
  try {
    const ResetSchema = z.object({
      seed: z.number().int().nonnegative().optional(),
      strategy: z.enum(['BASELINE', 'MVO']).optional(),
      totalMonths: z.number().int().min(1).max(60).optional(),
    });
    const parsed = ResetSchema.parse(req.body ?? {});
    const state = await simulationService.initializeSimulation(parsed);
    res.json({ state });
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/simulation/strategy', async (req, res, next) => {
  try {
    const StratSchema = z.object({ strategy: z.enum(['BASELINE', 'MVO']) });
    const parsed = StratSchema.parse(req.body);
    const state = await simulationService.setStrategy(parsed.strategy);
    res.json({ state });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/analytics', async (_req, res, next) => {
  try {
    const data = await analyticsService.getPlatformAnalytics();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/dataset/provenance', async (_req, res, next) => {
  try {
    const state = await simulationService.getState();
    const bundle = syntheticDataGenerator.generate(state?.seed ?? 20260401);
    res.json({
      metadata: bundle.metadata,
      adversarialComplianceCases: bundle.adversarialComplianceCases,
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/transactions', async (req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const clientId = String(req.query.clientId ?? '').trim();
    const side = String(req.query.side ?? '').trim().toUpperCase();
    const category = String(req.query.category ?? '').trim().toUpperCase();
    const monthParam = req.query.month !== undefined && req.query.month !== '' ? Number(req.query.month) : undefined;
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const filter: Record<string, unknown> = {};
    if (clientId && clientId !== 'ALL') filter.clientId = clientId;
    if (side === 'BUY' || side === 'SELL') filter.side = side;
    if (category && category !== 'ALL') filter.category = category;
    if (monthParam !== undefined && !Number.isNaN(monthParam)) filter.month = monthParam;

    const rows = await TransactionModel.find(filter)
      .sort({ month: -1, executedAt: -1 })
      .limit(500)
      .lean();

    const filtered = search
      ? rows.filter(
          (t) =>
            t.transactionId.toLowerCase().includes(search) ||
            t.clientId.toLowerCase().includes(search) ||
            t.symbol.toLowerCase().includes(search) ||
            t.approvalId.toLowerCase().includes(search)
        )
      : rows;

    const totalNotional = filtered.reduce((acc, t) => acc + Number(t.notional), 0);
    const totalFees = filtered.reduce((acc, t) => acc + Number(t.fee), 0);

    res.json({
      isSimulated: true,
      total: filtered.length,
      summary: {
        totalNotional: roundMoney(totalNotional),
        totalFees: roundMoney(totalFees),
        buyCount: filtered.filter((t) => t.side === 'BUY').length,
        sellCount: filtered.filter((t) => t.side === 'SELL').length,
      },
      transactions: filtered,
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/risk', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const [portfolios, policies, assets, state] = await Promise.all([
      PortfolioModel.find({}).sort({ clientId: 1 }).lean(),
      ClientPolicyModel.find({}).sort({ clientId: 1 }).lean(),
      AssetModel.find({}).lean(),
      SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean(),
    ]);

    const typedAssets: AssetDefinition[] = assets.map((a) => ({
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

    const marketAgent = new MarketAnalysisAgent();
    const market = marketAgent.analyze(
      typedAssets,
      state?.currentMonth ?? 0,
      state?.currentScenario ?? 'NORMAL'
    );

    const assetMap = new Map(typedAssets.map((a) => [a.assetId, a]));
    const policyMap = new Map(policies.map((p) => [p.clientId, p]));

    const clientRisks = portfolios.map((port) => {
      const pol = policyMap.get(port.clientId);
      const nav = Math.max(1e-6, Number(port.currentNav));
      const cashW = Number(port.cashBalance) / nav;
      let hhi = cashW * cashW;
      let equityExposurePct = 0;

      const weights = new Map<string, number>();
      for (const h of port.holdings) {
        const a = assetMap.get(h.assetId);
        if (!a) continue;
        const val = Number(h.units) * a.currentPrice;
        const w = val / nav;
        weights.set(a.assetId, w);
        hhi += w * w;
        if (a.category === 'EQUITY_FUNDS' || a.category === 'LARGE_CAP_EQUITIES') {
          equityExposurePct += w * 100;
        }
      }

      let portVar = 0;
      for (const [a1, w1] of weights.entries()) {
        for (const [a2, w2] of weights.entries()) {
          portVar += w1 * w2 * (market.covarianceMatrix[a1]?.[a2] ?? 0);
        }
      }
      const estimatedVolPct = Math.sqrt(Math.max(0, portVar)) * 100;
      const drawdownPct = (port.currentDrawdownPct ?? 0) * 100;
      const maxDdTolPct = (pol?.maxDrawdownTolerancePct ?? 0.15) * 100;

      return {
        clientId: port.clientId,
        name: pol?.name ?? port.clientId,
        clientCategory: pol?.clientCategory ?? 'BALANCED',
        riskTolerance: pol?.riskTolerance ?? 'MODERATE',
        nav: Number(port.currentNav),
        estimatedVolPct: Number(estimatedVolPct.toFixed(2)),
        hhiConcentration: Number(hhi.toFixed(3)),
        equityExposurePct: Number(equityExposurePct.toFixed(2)),
        drawdownPct: Number(drawdownPct.toFixed(2)),
        maxDrawdownTolerancePct: Number(maxDdTolPct.toFixed(1)),
        drawdownHeadroomPct: Number(Math.max(0, maxDdTolPct - drawdownPct).toFixed(2)),
        riskStatus:
          drawdownPct >= maxDdTolPct * 0.85
            ? 'ELEVATED'
            : drawdownPct >= maxDdTolPct * 0.5
              ? 'WATCH'
              : 'WITHIN_LIMITS',
      };
    });

    res.json({
      isSimulated: true,
      marketRegime: {
        month: market.month,
        scenario: market.scenario,
        equityTrend: market.equityTrend,
        rateEnvironment: market.rateEnvironment,
        volatilityRegime: market.volatilityRegime,
        summary: market.summary,
      },
      summary: {
        avgPortfolioVolPct: Number(
          (
            clientRisks.reduce((s, r) => s + r.estimatedVolPct, 0) /
            Math.max(1, clientRisks.length)
          ).toFixed(2)
        ),
        avgHHI: Number(
          (
            clientRisks.reduce((s, r) => s + r.hhiConcentration, 0) /
            Math.max(1, clientRisks.length)
          ).toFixed(3)
        ),
        elevatedCount: clientRisks.filter((r) => r.riskStatus === 'ELEVATED').length,
        withinLimitsCount: clientRisks.filter((r) => r.riskStatus === 'WITHIN_LIMITS').length,
      },
      clientRisks,
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/allocation/proposals', async (_req, res, next) => {
  try {
    await simulationService.ensureInitialized();
    const [portfolios, policies, assets, state] = await Promise.all([
      PortfolioModel.find({}).sort({ clientId: 1 }).lean(),
      ClientPolicyModel.find({}).sort({ clientId: 1 }).lean(),
      AssetModel.find({}).lean(),
      SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean(),
    ]);

    const typedAssets: AssetDefinition[] = assets.map((a) => ({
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

    const profiler = new ClientProfilingAgent();
    const mktAgent = new MarketAnalysisAgent();
    const pmAgent = new PortfolioManagerAgent();
    const market = mktAgent.analyze(
      typedAssets,
      state?.currentMonth ?? 0,
      state?.currentScenario ?? 'NORMAL'
    );
    const policyMap = new Map(policies.map((p) => [p.clientId, p]));

    const proposedTrades: any[] = [];
    for (const port of portfolios) {
      const pol = policyMap.get(port.clientId);
      if (!pol) continue;
      const validated = profiler.validatePolicy(pol as any);
      const bundle = pmAgent.generateProposals(
        validated,
        port as any,
        typedAssets,
        market,
        state?.strategy ?? 'MVO',
        (state?.currentMonth ?? 0) + 1
      );
      for (const p of bundle.proposals) {
        proposedTrades.push({
          ...p,
          status: 'PROPOSED_NOT_EXECUTED',
          triggerReason: bundle.triggerReason,
        });
      }
    }

    const totalEstimatedFees = proposedTrades.reduce(
      (acc, p) => acc + Number(p.estimatedFee),
      0
    );

    res.json({
      isSimulated: true,
      nextMonthPreview: (state?.currentMonth ?? 0) + 1,
      strategy: state?.strategy ?? 'MVO',
      proposedCount: proposedTrades.length,
      totalEstimatedFees: roundMoney(totalEstimatedFees),
      proposedTrades: proposedTrades.slice(0, 120),
    });
  } catch (err) {
    next(err);
  }
});
