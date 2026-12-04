import { describe, expect, it } from 'vitest';
import { createSeededAssetUniverse } from '../../src/server/modules/market/universe';
import { createSeededClients } from '../../src/server/modules/clients/clientGenerator';
import { ClientProfilingAgent } from '../../src/server/modules/agents/clientProfilingAgent';
import { MarketAnalysisAgent } from '../../src/server/modules/agents/marketAnalysisAgent';
import { RiskManagementAgent } from '../../src/server/modules/agents/riskManagementAgent';
import { ComplianceAgent } from '../../src/server/modules/agents/complianceAgent';
import { ProposedTrade } from '../../src/shared/types';
import { calcFee, roundMoney, roundUnits } from '../../src/shared/decimal';
import { PortfolioDoc } from '../../src/server/db/models';

const assets = createSeededAssetUniverse(20260401);
const assetMap = new Map(assets.map((a) => [a.assetId, a]));
const clients = createSeededClients(20260401);
const profiler = new ClientProfilingAgent();
const marketAgent = new MarketAnalysisAgent();
const riskAgent = new RiskManagementAgent();
const complianceAgent = new ComplianceAgent();
const market = marketAgent.analyze(assets, 1, 'NORMAL');

function mockPortfolio(clientId: string, cash: number, holdings: any[] = []): PortfolioDoc {
  return {
    clientId,
    cashBalance: roundMoney(cash),
    initialCash: roundMoney(cash),
    totalFeesPaid: '0.00',
    peakNav: roundMoney(cash),
    currentNav: roundMoney(cash),
    currentDrawdownPct: 0,
    status: 'ACTIVE',
    lastRebalancedMonth: 0,
    holdings,
    targetWeights: {},
    navHistory: [],
    version: 0,
  } as unknown as PortfolioDoc;
}

function makeProposal(
  clientId: string,
  assetId: string,
  notionalUsd: number,
  side: 'BUY' | 'SELL' = 'BUY',
  idSuffix = '1'
): ProposedTrade {
  const asset = assetMap.get(assetId)!;
  const qty = roundUnits(notionalUsd / asset.currentPrice);
  const notional = roundMoney(Number(qty) * asset.currentPrice);
  const fee = roundMoney(calcFee(notional, asset.feeBps));
  return {
    proposalId: `PROP-${clientId}-${idSuffix}`,
    idempotencyKey: `IDEMP-${clientId}-${idSuffix}`,
    clientId,
    month: 1,
    assetId: asset.assetId,
    symbol: asset.symbol,
    category: asset.category,
    side,
    quantity: qty,
    estimatedPrice: String(asset.currentPrice),
    estimatedNotional: notional,
    estimatedFee: fee,
    targetWeightPct: 10,
    currentWeightPct: 0,
    strategy: 'MVO',
    source: 'MANUAL_PROBE',
    rationale: 'Compliance rule test',
  };
}

describe('Compliance Gate & Risk Agent Non-Negotiable Rules', () => {
  it('Rejects restricted category purchase (CLI-001 Conservative buying LARGE_CAP_EQUITIES)', () => {
    const policy = profiler.validatePolicy(clients[0]); // CLI-001 restricts LARGE_CAP_EQUITIES
    const port = mockPortfolio(policy.clientId, policy.initialInvestment);
    const prop = makeProposal(policy.clientId, 'LCE-TECH-LEAD', 25000);
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_01_RESTRICTED_CATEGORY');
    expect(dec.failedRules).toContain('RULE_07_SUITABILITY_RISK_MISMATCH');
  });

  it('Rejects restricted individual asset purchase (CLI-001 buying CORP-BBB-YLD)', () => {
    const policy = profiler.validatePolicy(clients[0]);
    const port = mockPortfolio(policy.clientId, policy.initialInvestment);
    const prop = makeProposal(policy.clientId, 'CORP-BBB-YLD', 15000);
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_02_RESTRICTED_ASSET');
  });

  it('Enforces maximum asset exposure limit (CLI-003 max 22% per asset)', () => {
    const policy = profiler.validatePolicy(clients[2]); // CLI-003: $750k, maxExposurePerAsset 0.22
    const port = mockPortfolio(policy.clientId, policy.initialInvestment);
    const prop = makeProposal(policy.clientId, 'GOV-UST-5Y', 250000); // ~33% > 22%
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_04_MAX_ASSET_EXPOSURE');
  });

  it('Enforces minimum cash requirement (CLI-005 requires 28% / $500k min cash)', () => {
    const policy = profiler.validatePolicy(clients[4]); // CLI-005: $2M, minCash $500k / 28%
    const port = mockPortfolio(policy.clientId, 600000, [
      {
        assetId: 'GOV-UST-5Y',
        symbol: 'UST5Y',
        category: 'GOVERNMENT_BONDS',
        units: '14000.000000',
        avgCostBasis: '100.0000',
      },
    ]);
    // Buying $150k drops cash from $600k to ~$450k < $560k (28% of $2M)
    const prop = makeProposal(policy.clientId, 'GOV-UST-10Y', 150000);
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_06_MIN_CASH_REQUIREMENT');
  });

  it('Prevents execution when cash is insufficient', () => {
    const policy = profiler.validatePolicy(clients[1]);
    const port = mockPortfolio(policy.clientId, 5000);
    const prop = makeProposal(policy.clientId, 'GOV-UST-5Y', 25000);
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_13_INSUFFICIENT_CASH');
  });

  it('Blocks cross-client portfolio access / tenant mismatch', () => {
    const policy = profiler.validatePolicy(clients[1]); // CLI-002
    const otherPort = mockPortfolio('CLI-003', 750000);
    const prop = makeProposal('CLI-002', 'GOV-UST-5Y', 20000);
    const risk = riskAgent.evaluate(prop, policy, otherPort, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: otherPort,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_12_TENANT_ISOLATION');
  });

  it('Invalid or incomplete client policy blocks all trading', () => {
    const invalidPolicy = profiler.validatePolicy({
      ...clients[1],
      allowedCategories: ['GOVERNMENT_BONDS'],
      restrictedCategories: ['GOVERNMENT_BONDS'],
    });
    const port = mockPortfolio(invalidPolicy.clientId, invalidPolicy.initialInvestment);
    const prop = makeProposal(invalidPolicy.clientId, 'CSH-TBILL-90D', 10000);
    const risk = riskAgent.evaluate(prop, invalidPolicy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy: invalidPolicy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_11_INVALID_POLICY');
  });

  it('Market shock / drawdown breach triggers Risk Agent block on equity additions', () => {
    const policy = profiler.validatePolicy(clients[2]); // CLI-003 maxDrawdown 15%
    const port = mockPortfolio(policy.clientId, 600000);
    port.currentDrawdownPct = 0.16; // Exceeds 15% drawdown limit
    const stressedMarket = marketAgent.analyze(assets, 11, 'FALLING_EQUITIES');
    const prop = makeProposal(policy.clientId, 'LCE-HLTH-BLUE', 30000);
    const risk = riskAgent.evaluate(prop, policy, port, assets, stressedMarket);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(risk.approved).toBe(false);
    expect(risk.drawdownBreached).toBe(true);
    expect(dec.approved).toBe(false);
    expect(dec.failedRules).toContain('RULE_15_RISK_AGENT_REJECTED');
  });

  it('Approves a compliant, suitable trade within all limits', () => {
    const policy = profiler.validatePolicy(clients[1]); // CLI-002 Aggressive $1.2M
    const port = mockPortfolio(policy.clientId, policy.initialInvestment);
    const prop = makeProposal(policy.clientId, 'GOV-UST-5Y', 60000); // 5% weight, totally compliant
    const risk = riskAgent.evaluate(prop, policy, port, assets, market);
    const dec = complianceAgent.validateTrade({
      proposal: prop,
      policy,
      portfolio: port,
      asset: assetMap.get(prop.assetId),
      allAssets: assets,
      riskEvaluation: risk,
    });

    expect(risk.approved).toBe(true);
    expect(dec.approved).toBe(true);
    expect(dec.failedRules).toHaveLength(0);
  });
});
