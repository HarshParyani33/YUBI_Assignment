import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../../src/server/db/connection';
import { simulationService } from '../../src/server/modules/simulation/simulationService';
import { analyticsService } from '../../src/server/modules/analytics/analyticsService';
import {
  ClientPolicyModel,
  ComplianceApprovalModel,
  ComplianceViolationAttemptModel,
  PortfolioModel,
  TransactionModel,
} from '../../src/server/db/models';
import { d, roundMoney, roundUnits } from '../../src/shared/decimal';

describe('Full 50-Client 24-Month Simulation & Accounting Invariants', () => {
  beforeAll(async () => {
    await connectDatabase('mongodb://127.0.0.1:29999/unused', true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('Runs complete 24-month simulation across 50 clients with ZERO compliance breaches and exact ledger reconciliation', async () => {
    await simulationService.initializeSimulation({
      seed: 20260401,
      totalMonths: 24,
      strategy: 'MVO',
    });

    const summaries = await simulationService.runAllRemainingMonths();
    expect(summaries).toHaveLength(24);

    const state = await simulationService.getState();
    expect(state?.currentMonth).toBe(24);
    expect(state?.status).toBe('COMPLETED');
    expect(state?.executedComplianceBreaches).toBe(0);
    expect(state?.unsuitableExecutedTrades).toBe(0);
    expect(state?.totalRejectedTrades).toBeGreaterThan(0);
    expect(state?.totalExecutedTrades).toBeGreaterThan(100);

    // Verify every transaction has a CONSUMED approval record
    const txs = await TransactionModel.find({}).lean();
    const approvals = await ComplianceApprovalModel.find({ status: 'CONSUMED' }).lean();
    const approvalIds = new Set(approvals.map((a) => a.approvalId));
    for (const tx of txs) {
      expect(approvalIds.has(tx.approvalId)).toBe(true);
    }

    // Verify every rejected violation attempt has non-empty rejection reasons
    const violations = await ComplianceViolationAttemptModel.find({}).lean();
    expect(violations.length).toBeGreaterThan(0);
    for (const v of violations) {
      expect(v.rejectionReasons.length).toBeGreaterThan(0);
      expect(v.failedRules.length).toBeGreaterThan(0);
      expect(v.blockedAtExecution).toBe(true);
    }

    // Verify exact cash & unit reconciliation for all 50 portfolios
    const portfolios = await PortfolioModel.find({}).lean();
    const policies = await ClientPolicyModel.find({}).lean();
    const policyMap = new Map(policies.map((p) => [p.clientId, p]));

    expect(portfolios).toHaveLength(50);

    for (const port of portfolios) {
      const pol = policyMap.get(port.clientId)!;
      const clientTxs = txs.filter((t) => t.clientId === port.clientId);

      let expectedCash = d(port.initialCash);
      const expectedUnits = new Map<string, ReturnType<typeof d>>();

      for (const tx of clientTxs) {
        if (tx.side === 'BUY') {
          expectedCash = expectedCash.minus(tx.notional).minus(tx.fee);
          expectedUnits.set(
            tx.assetId,
            (expectedUnits.get(tx.assetId) ?? d(0)).plus(tx.quantity)
          );
        } else {
          expectedCash = expectedCash.plus(tx.notional).minus(tx.fee);
          expectedUnits.set(
            tx.assetId,
            (expectedUnits.get(tx.assetId) ?? d(0)).minus(tx.quantity)
          );
        }
      }

      // Cash reconciles to the cent
      expect(port.cashBalance).toBe(roundMoney(expectedCash));

      // Holdings units reconcile to 6 decimals and contain zero restricted assets/categories
      for (const h of port.holdings) {
        expect(pol.restrictedCategories).not.toContain(h.category);
        expect(pol.restrictedAssets).not.toContain(h.assetId);
        expect(pol.allowedCategories).toContain(h.category);
        const expU = expectedUnits.get(h.assetId) ?? d(0);
        expect(h.units).toBe(roundUnits(expU));
      }
    }

    const analytics = await analyticsService.getPlatformAnalytics();
    expect(analytics.summary.currentMonth).toBe(24);
    expect(analytics.clientPerformance).toHaveLength(50);
  });

  it('Reproduces identical Month-24 AUM and supports Pause & Resume mid-simulation', async () => {
    // Run 1: straight 24 months with seed 7777
    await simulationService.initializeSimulation({ seed: 7777, totalMonths: 24, strategy: 'MVO' });
    await simulationService.runAllRemainingMonths();
    const a1 = await analyticsService.getPlatformAnalytics();

    // Run 2: step 10 months, pause, resume remaining 14 months with same seed 7777
    await simulationService.initializeSimulation({ seed: 7777, totalMonths: 24, strategy: 'MVO' });
    for (let m = 1; m <= 10; m++) {
      await simulationService.stepOneMonth();
    }
    const paused = await simulationService.pauseSimulation();
    expect(paused?.status).toBe('PAUSED');
    expect(paused?.currentMonth).toBe(10);

    await simulationService.resumeSimulation();
    const a2 = await analyticsService.getPlatformAnalytics();

    expect(a2.summary.currentAum).toBe(a1.summary.currentAum);
    expect(a2.summary.totalReturnPct).toBe(a1.summary.totalReturnPct);
    expect(a2.summary.sharpeRatio).toBe(a1.summary.sharpeRatio);
  });
});
