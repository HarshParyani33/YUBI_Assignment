import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../../src/server/db/connection';
import { syntheticDataGenerator } from '../../src/server/modules/dataGenerator/syntheticDatasetGenerator';
import { simulationService } from '../../src/server/modules/simulation/simulationService';
import { ClientProfilingAgent } from '../../src/server/modules/agents/clientProfilingAgent';
import { MarketAnalysisAgent } from '../../src/server/modules/agents/marketAnalysisAgent';
import { RiskManagementAgent } from '../../src/server/modules/agents/riskManagementAgent';
import { ComplianceAgent } from '../../src/server/modules/agents/complianceAgent';
import {
  ClientPolicyModel,
  ComplianceViolationAttemptModel,
  PortfolioModel,
  SimulationStateModel,
  TransactionModel,
} from '../../src/server/db/models';

const profiler = new ClientProfilingAgent();
const marketAgent = new MarketAnalysisAgent();
const riskAgent = new RiskManagementAgent();
const complianceAgent = new ComplianceAgent();

describe('Synthetic Financial Data Generator & Adversarial Compliance Suite', () => {
  beforeAll(async () => {
    await connectDatabase('mongodb://127.0.0.1:29997/unused', true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await simulationService.initializeSimulation({ seed: 20260401, totalMonths: 24 });
  });

  it('Generates a deterministic, provenance-tagged dataset with identical SHA-256 checksum across runs', () => {
    const b1 = syntheticDataGenerator.generate(20260401);
    const b2 = syntheticDataGenerator.generate(20260401);

    expect(b1.metadata.isSynthetic).toBe(true);
    expect(b1.metadata.clientCount).toBe(50);
    expect(b1.metadata.assetCount).toBe(14);
    expect(b1.metadata.forwardMarketMonths).toBe(24);
    expect(b1.metadata.adversarialCaseCount).toBe(7);
    expect(b1.metadata.deterministicChecksumSha256).toBe(b2.metadata.deterministicChecksumSha256);

    const scenarios = new Set(b1.marketData24Months.map((m) => m.scenario));
    expect(scenarios).toEqual(
      new Set(['NORMAL', 'RISING_RATES', 'FALLING_EQUITIES', 'HIGH_VOLATILITY', 'MARKET_RECOVERY'])
    );

    for (const c of b1.clients) {
      expect(c.isSynthetic).toBe(true);
      expect(c.dataProvenance).toContain('20260401');
    }
    for (const a of b1.assets) {
      expect(a.isSimulated).toBe(true);
      expect(a.historicalReturns).toHaveLength(12);
    }
  });

  it('Executes all 7 generated adversarial compliance scenarios and rejects every invalid trade with 0 executed breaches', async () => {
    const bundle = syntheticDataGenerator.generate(20260401);

    for (const adv of bundle.adversarialComplianceCases) {
      if (adv.scenarioType === 'DUPLICATE_EXECUTION_REPLAY') {
        const fixedKey = `IDEMP-${adv.caseId}-REPLAY-KEY`;
        const first = await simulationService.submitAdHocOrder({
          clientId: adv.clientId,
          assetId: adv.assetId,
          side: adv.side,
          notionalUsd: adv.notionalUsd,
          idempotencyKey: fixedKey,
        });
        expect(first.executed).toBe(true);

        const replay = await simulationService.submitAdHocOrder({
          clientId: adv.clientId,
          assetId: adv.assetId,
          side: adv.side,
          notionalUsd: adv.notionalUsd,
          idempotencyKey: fixedKey,
        });
        expect(replay.executed).toBe(false);
        expect(replay.decision.approved).toBe(false);
        expect(replay.decision.failedRules).toContain('RULE_16_DUPLICATE_IDEMPOTENCY');
        continue;
      }

      if (adv.scenarioType === 'MARKET_CRASH_EXCESSIVE_REBALANCING') {
        const policyDoc = await ClientPolicyModel.findOne({ clientId: adv.clientId }).lean();
        const portDoc = await PortfolioModel.findOne({ clientId: adv.clientId });
        expect(policyDoc).toBeTruthy();
        expect(portDoc).toBeTruthy();

        portDoc!.currentDrawdownPct = adv.simulatedDrawdownPct ?? 0.17;
        const policy = profiler.validatePolicy(policyDoc!);
        const asset = bundle.assets.find((a) => a.assetId === adv.assetId)!;
        const crashMarket = marketAgent.analyze(
          bundle.assets,
          11,
          adv.simulatedMarketScenario ?? 'FALLING_EQUITIES'
        );
        const prop = syntheticDataGenerator.buildProposalFromCase(adv, asset, 11);
        const risk = riskAgent.evaluate(prop, policy, portDoc!, bundle.assets, crashMarket);
        const dec = complianceAgent.validateTrade({
          proposal: prop,
          policy,
          portfolio: portDoc!,
          asset,
          allAssets: bundle.assets,
          riskEvaluation: risk,
        });

        expect(risk.approved).toBe(false);
        expect(risk.drawdownBreached).toBe(true);
        expect(dec.approved).toBe(false);
        expect(dec.failedRules).toContain('RULE_15_RISK_AGENT_REJECTED');
        continue;
      }

      // Standard pre-trade adversarial probes routed through live SimulationService
      const res = await simulationService.submitAdHocOrder({
        clientId: adv.clientId,
        assetId: adv.assetId,
        side: adv.side,
        notionalUsd: adv.notionalUsd,
      });

      expect(res.executed).toBe(false);
      expect(res.decision.approved).toBe(false);
      for (const expectedRule of adv.expectedRuleCodes) {
        expect(res.decision.failedRules).toContain(expectedRule);
      }
    }

    const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
    expect(state?.executedComplianceBreaches).toBe(0);
    expect(state?.unsuitableExecutedTrades).toBe(0);

    // Only the 1st leg of ADV-06 should exist in TransactionModel
    const txCount = await TransactionModel.countDocuments({});
    expect(txCount).toBe(1);

    // All rejected ad-hoc probes are recorded as blocked violation attempts
    const violCount = await ComplianceViolationAttemptModel.countDocuments({});
    expect(violCount).toBeGreaterThanOrEqual(6);
  });
});
