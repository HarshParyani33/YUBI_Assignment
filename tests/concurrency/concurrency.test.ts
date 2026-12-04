import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../../src/server/db/connection';
import { simulationService } from '../../src/server/modules/simulation/simulationService';
import {
  ComplianceApprovalModel,
  PortfolioModel,
  TransactionModel,
} from '../../src/server/db/models';
import {
  ExecutionAgent,
  ExecutionRejectedError,
} from '../../src/server/modules/agents/executionAgent';
import { ClientProfilingAgent } from '../../src/server/modules/agents/clientProfilingAgent';
import { createSeededAssetUniverse } from '../../src/server/modules/market/universe';
import { createSeededClients } from '../../src/server/modules/clients/clientGenerator';
import { ProposedTrade } from '../../src/shared/types';
import { calcFee, d, roundMoney, roundUnits } from '../../src/shared/decimal';

const assets = createSeededAssetUniverse(20260401);
const clients = createSeededClients(20260401);
const profiler = new ClientProfilingAgent();
const execAgent = new ExecutionAgent();

describe('Execution Engine Concurrency, Idempotency & Isolation', () => {
  beforeAll(async () => {
    await connectDatabase('mongodb://127.0.0.1:29999/unused', true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await simulationService.initializeSimulation({ seed: 20260401, totalMonths: 24 });
  });

  it('Refuses to execute an unapproved trade (no ComplianceApproval record)', async () => {
    const policy = profiler.validatePolicy(clients[1]);
    const asset = assets.find((a) => a.assetId === 'GOV-UST-5Y')!;
    const prop: ProposedTrade = {
      proposalId: 'PROP-UNAPPROVED-999',
      idempotencyKey: 'IDEMP-UNAPPROVED-999',
      clientId: policy.clientId,
      month: 1,
      assetId: asset.assetId,
      symbol: asset.symbol,
      category: asset.category,
      side: 'BUY',
      quantity: '100.000000',
      estimatedPrice: String(asset.currentPrice),
      estimatedNotional: '10000.00',
      estimatedFee: '5.00',
      targetWeightPct: 10,
      currentWeightPct: 0,
      strategy: 'MVO',
      source: 'MANUAL_PROBE',
      rationale: 'Bypass attempt',
    };

    await expect(
      execAgent.executeApprovedTrade(prop, policy, asset, assets)
    ).rejects.toThrow(ExecutionRejectedError);

    const txCount = await TransactionModel.countDocuments({ proposalId: prop.proposalId });
    expect(txCount).toBe(0);
  });

  it('Prevents duplicate execution of identical idempotencyKey even under simultaneous calls', async () => {
    const policy = profiler.validatePolicy(clients[1]); // CLI-002 $1.2M
    const asset = assets.find((a) => a.assetId === 'GOV-UST-5Y')!;
    const qty = roundUnits(50000 / asset.currentPrice);
    const notional = roundMoney(Number(qty) * asset.currentPrice);
    const fee = roundMoney(calcFee(notional, asset.feeBps));

    const prop: ProposedTrade = {
      proposalId: 'PROP-DUP-1',
      idempotencyKey: 'IDEMP-DUP-1',
      clientId: policy.clientId,
      month: 1,
      assetId: asset.assetId,
      symbol: asset.symbol,
      category: asset.category,
      side: 'BUY',
      quantity: qty,
      estimatedPrice: String(asset.currentPrice),
      estimatedNotional: notional,
      estimatedFee: fee,
      targetWeightPct: 5,
      currentWeightPct: 0,
      strategy: 'MVO',
      source: 'MANUAL_PROBE',
      rationale: 'Duplicate concurrency test',
    };

    await ComplianceApprovalModel.create({
      approvalId: 'APPR-PROP-DUP-1',
      proposalId: prop.proposalId,
      idempotencyKey: prop.idempotencyKey,
      clientId: prop.clientId,
      month: 1,
      assetId: prop.assetId,
      side: 'BUY',
      quantity: qty,
      estimatedNotional: notional,
      estimatedFee: fee,
      policyVersion: policy.policyVersion,
      status: 'APPROVED',
      checks: [],
    });

    // Fire 5 simultaneous execution requests with the exact same proposal & idempotencyKey
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        execAgent.executeApprovedTrade(prop, policy, asset, assets)
      )
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);

    const txCount = await TransactionModel.countDocuments({ idempotencyKey: prop.idempotencyKey });
    expect(txCount).toBe(1);

    const port = await PortfolioModel.findOne({ clientId: policy.clientId }).lean();
    const expectedCash = roundMoney(d(policy.initialInvestment).minus(notional).minus(fee));
    expect(port?.cashBalance).toBe(expectedCash);
  });

  it('Handles simultaneous distinct approved orders on same client without balance corruption', async () => {
    const policy = profiler.validatePolicy(clients[1]); // CLI-002 $1,200,000, minCash 3% ($36k)
    const asset1 = assets.find((a) => a.assetId === 'GOV-UST-5Y')!;
    const asset2 = assets.find((a) => a.assetId === 'GLD-BULLION-ETF')!;

    // Two concurrent $100k buys for CLI-002
    const props: ProposedTrade[] = [asset1, asset2].map((a, idx) => {
      const qty = roundUnits(100000 / a.currentPrice);
      const notional = roundMoney(Number(qty) * a.currentPrice);
      const fee = roundMoney(calcFee(notional, a.feeBps));
      return {
        proposalId: `PROP-CONC-${idx}`,
        idempotencyKey: `IDEMP-CONC-${idx}`,
        clientId: policy.clientId,
        month: 1,
        assetId: a.assetId,
        symbol: a.symbol,
        category: a.category,
        side: 'BUY',
        quantity: qty,
        estimatedPrice: String(a.currentPrice),
        estimatedNotional: notional,
        estimatedFee: fee,
        targetWeightPct: 8,
        currentWeightPct: 0,
        strategy: 'MVO',
        source: 'MANUAL_PROBE',
        rationale: 'Concurrent balance test',
      };
    });

    for (const p of props) {
      await ComplianceApprovalModel.create({
        approvalId: `APPR-${p.proposalId}`,
        proposalId: p.proposalId,
        idempotencyKey: p.idempotencyKey,
        clientId: p.clientId,
        month: 1,
        assetId: p.assetId,
        side: p.side,
        quantity: p.quantity,
        estimatedNotional: p.estimatedNotional,
        estimatedFee: p.estimatedFee,
        policyVersion: policy.policyVersion,
        status: 'APPROVED',
        checks: [],
      });
    }

    const res = await Promise.allSettled([
      execAgent.executeApprovedTrade(props[0], policy, asset1, assets),
      execAgent.executeApprovedTrade(props[1], policy, asset2, assets),
    ]);

    expect(res.every((r) => r.status === 'fulfilled')).toBe(true);

    const port = await PortfolioModel.findOne({ clientId: policy.clientId }).lean();
    const totalOutflow = props.reduce(
      (acc, p) => acc.plus(p.estimatedNotional).plus(p.estimatedFee),
      d(0)
    );
    expect(port?.cashBalance).toBe(roundMoney(d(policy.initialInvestment).minus(totalOutflow)));
    expect(port?.holdings).toHaveLength(2);
  });

  it('Maintains strict client isolation when CLI-002 and CLI-003 trade concurrently', async () => {
    const res = await Promise.all([
      simulationService.submitAdHocOrder({
        clientId: 'CLI-002',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 50000,
      }),
      simulationService.submitAdHocOrder({
        clientId: 'CLI-003',
        assetId: 'GLD-BULLION-ETF',
        side: 'BUY',
        notionalUsd: 40000,
      }),
    ]);

    expect(res[0].executed).toBe(true);
    expect(res[1].executed).toBe(true);

    const p2 = await PortfolioModel.findOne({ clientId: 'CLI-002' }).lean();
    const p3 = await PortfolioModel.findOne({ clientId: 'CLI-003' }).lean();
    expect(p2?.holdings.map((h) => h.assetId)).toEqual(['GOV-UST-5Y']);
    expect(p3?.holdings.map((h) => h.assetId)).toEqual(['GLD-BULLION-ETF']);
  });
});
