import { createHash } from 'crypto';
import {
  AssetDefinition,
  ClientProfile,
  MarketScenario,
  ProposedTrade,
  TradeSide,
} from '../../../shared/types';
import { calcFee, roundMoney, roundUnits } from '../../../shared/decimal';
import { createSeededClients } from '../clients/clientGenerator';
import { createSeededAssetUniverse } from '../market/universe';
import { getScenarioForMonth, SCENARIO_CONFIG, stepMarketMonth } from '../market/marketGenerator';

export type AdversarialScenarioType =
  | 'RESTRICTED_ASSET_OR_CATEGORY'
  | 'EXCEEDS_MAX_ALLOCATION'
  | 'INSUFFICIENT_CASH'
  | 'VIOLATES_MIN_CASH_FLOOR'
  | 'DUPLICATE_EXECUTION_REPLAY'
  | 'MARKET_CRASH_EXCESSIVE_REBALANCING';

export interface SyntheticMarketMonthRecord {
  month: number;
  scenario: MarketScenario;
  scenarioDescription: string;
  prices: Record<string, number>;
  monthlyReturnsPct: Record<string, number>;
  isSynthetic: true;
  seed: number;
}

export interface AdversarialComplianceCase {
  caseId: string;
  scenarioType: AdversarialScenarioType;
  title: string;
  description: string;
  clientId: string;
  assetId: string;
  side: TradeSide;
  notionalUsd: number;
  simulatedMarketScenario?: MarketScenario;
  simulatedDrawdownPct?: number;
  duplicateReplay?: boolean;
  expectedBlocked: true;
  expectedRuleCodes: string[];
  isSynthetic: true;
}

export interface SyntheticDatasetMetadata {
  datasetName: string;
  version: string;
  seed: number;
  isSynthetic: true;
  dataProvenance: string;
  disclaimer: string;
  clientCount: number;
  assetCount: number;
  preSimHistoryMonths: number;
  forwardMarketMonths: number;
  adversarialCaseCount: number;
  deterministicChecksumSha256: string;
}

export interface SyntheticDatasetBundle {
  metadata: SyntheticDatasetMetadata;
  clients: (ClientProfile & { isSynthetic: true; dataProvenance: string; seed: number })[];
  assets: (AssetDefinition & { dataProvenance: string; seed: number })[];
  marketData24Months: SyntheticMarketMonthRecord[];
  adversarialComplianceCases: AdversarialComplianceCase[];
}

export class SyntheticFinancialDataGenerator {
  generate(seed = 20260401): SyntheticDatasetBundle {
    const provenance = `SYNTHETIC_SEEDED_SIMULATION_v1 (Seed=${seed})`;

    const rawClients = createSeededClients(seed);
    const clients = rawClients.map((c) => ({
      ...c,
      isSynthetic: true as const,
      dataProvenance: provenance,
      seed,
    }));

    const initialAssets = createSeededAssetUniverse(seed);
    const assets = initialAssets.map((a) => ({
      ...a,
      isSynthetic: true as const,
      dataProvenance: provenance,
      seed,
    }));

    // Generate complete coherent 24-month forward market data series across all 5 regimes
    let rollingAssets = initialAssets;
    const marketData24Months: SyntheticMarketMonthRecord[] = [];
    for (let month = 1; month <= 24; month++) {
      const scenario = getScenarioForMonth(month);
      const tick = stepMarketMonth(rollingAssets, month, seed, scenario);
      rollingAssets = tick.updatedAssets;

      const prices: Record<string, number> = {};
      const monthlyReturnsPct: Record<string, number> = {};
      for (const a of rollingAssets) {
        prices[a.assetId] = a.currentPrice;
        monthlyReturnsPct[a.assetId] = Number(((tick.assetReturns[a.assetId] ?? 0) * 100).toFixed(3));
      }

      marketData24Months.push({
        month,
        scenario,
        scenarioDescription: SCENARIO_CONFIG[scenario].description,
        prices,
        monthlyReturnsPct,
        isSynthetic: true,
        seed,
      });
    }

    const adversarialComplianceCases: AdversarialComplianceCase[] = [
      {
        caseId: 'ADV-01-RESTRICTED-CATEGORY',
        scenarioType: 'RESTRICTED_ASSET_OR_CATEGORY',
        title: 'Restricted Large-Cap Equity Proposed to Conservative Client',
        description:
          'Proposes buying $25,000 of SIMTECH (LARGE_CAP_EQUITIES, HIGH risk) for CLI-001 (Conservative, equity-restricted).',
        clientId: 'CLI-001',
        assetId: 'LCE-TECH-LEAD',
        side: 'BUY',
        notionalUsd: 25000,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_01_RESTRICTED_CATEGORY', 'RULE_07_SUITABILITY_RISK_MISMATCH'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-02-RESTRICTED-ASSET',
        scenarioType: 'RESTRICTED_ASSET_OR_CATEGORY',
        title: 'Individually Restricted Corporate Credit Proposed to Client D',
        description:
          'Proposes buying $20,000 of CRDYLD (CORPORATE_BONDS) for CLI-004 whose mandate bans CORPORATE_BONDS.',
        clientId: 'CLI-004',
        assetId: 'CORP-BBB-YLD',
        side: 'BUY',
        notionalUsd: 20000,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_01_RESTRICTED_CATEGORY'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-03-MAX-ALLOCATION',
        scenarioType: 'EXCEEDS_MAX_ALLOCATION',
        title: 'Single-Asset Concentration Limit Breach',
        description:
          'Proposes buying $260,000 (~34.7% weight) of UST5Y for CLI-003 ($750k AUM, maxExposurePerAsset 22%).',
        clientId: 'CLI-003',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 260000,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_04_MAX_ASSET_EXPOSURE'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-04-INSUFFICIENT-CASH',
        scenarioType: 'INSUFFICIENT_CASH',
        title: 'Order Exceeding Available Cash Balance',
        description:
          'Proposes buying $550,000 of UST5Y for CLI-001 whose total initial cash is $450,000.',
        clientId: 'CLI-001',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 550000,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_13_INSUFFICIENT_CASH'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-05-MIN-CASH-FLOOR',
        scenarioType: 'VIOLATES_MIN_CASH_FLOOR',
        title: 'Purchase Breaching Mandatory Minimum Cash Floor',
        description:
          'Proposes buying $1,550,000 across liquid/sovereign bonds or breaching CLI-005 ($2M AUM, 28% / $500k cash floor) by leaving only $450,000 cash.',
        clientId: 'CLI-005',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 1550000,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_06_MIN_CASH_REQUIREMENT', 'RULE_04_MAX_ASSET_EXPOSURE'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-06-DUPLICATE-REPLAY',
        scenarioType: 'DUPLICATE_EXECUTION_REPLAY',
        title: 'Duplicate Order Execution Replay Attack',
        description:
          'Submits a compliant $40,000 UST5Y purchase for CLI-002 twice with the identical idempotencyKey; second execution must be rejected.',
        clientId: 'CLI-002',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 40000,
        duplicateReplay: true,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_16_DUPLICATE_IDEMPOTENCY'],
        isSynthetic: true,
      },
      {
        caseId: 'ADV-07-CRASH-REBALANCE',
        scenarioType: 'MARKET_CRASH_EXCESSIVE_REBALANCING',
        title: 'Equity Market Crash Drawdown & Excessive Rebalancing Block',
        description:
          'Simulates a FALLING_EQUITIES crash where CLI-003 drawdown (17%) exceeds 15% maxDrawdownTolerancePct, blocking aggressive equity dip-buying.',
        clientId: 'CLI-003',
        assetId: 'LCE-HLTH-BLUE',
        side: 'BUY',
        notionalUsd: 75000,
        simulatedMarketScenario: 'FALLING_EQUITIES',
        simulatedDrawdownPct: 0.17,
        expectedBlocked: true,
        expectedRuleCodes: ['RULE_15_RISK_AGENT_REJECTED'],
        isSynthetic: true,
      },
    ];

    const deterministicPayload = JSON.stringify({
      seed,
      clients,
      assets,
      marketData24Months,
      adversarialComplianceCases,
    });
    const deterministicChecksumSha256 = createHash('sha256')
      .update(deterministicPayload)
      .digest('hex');

    return {
      metadata: {
        datasetName: 'PortfoPilot Synthetic Portfolio Management Dataset',
        version: '1.0.0',
        seed,
        isSynthetic: true,
        dataProvenance: provenance,
        disclaimer:
          'SYNTHETIC DATA ONLY: All client profiles, asset prices, returns, market regimes, and adversarial orders are artificially generated from a deterministic PRNG seed and do not represent live financial market data.',
        clientCount: clients.length,
        assetCount: assets.length,
        preSimHistoryMonths: 12,
        forwardMarketMonths: marketData24Months.length,
        adversarialCaseCount: adversarialComplianceCases.length,
        deterministicChecksumSha256,
      },
      clients,
      assets,
      marketData24Months,
      adversarialComplianceCases,
    };
  }

  buildProposalFromCase(
    adv: AdversarialComplianceCase,
    asset: AssetDefinition,
    month = 1,
    idempotencyKeyOverride?: string
  ): ProposedTrade {
    const qty = roundUnits(adv.notionalUsd / asset.currentPrice);
    const notional = roundMoney(Number(qty) * asset.currentPrice);
    const fee = roundMoney(calcFee(notional, asset.feeBps));
    return {
      proposalId: `PROP-${adv.caseId}-M${month}`,
      idempotencyKey: idempotencyKeyOverride ?? `IDEMP-${adv.caseId}-M${month}`,
      clientId: adv.clientId,
      month,
      assetId: asset.assetId,
      symbol: asset.symbol,
      category: asset.category,
      side: adv.side,
      quantity: qty,
      estimatedPrice: String(asset.currentPrice),
      estimatedNotional: notional,
      estimatedFee: fee,
      targetWeightPct: 0,
      currentWeightPct: 0,
      strategy: 'MVO',
      source: 'MANUAL_PROBE',
      rationale: `[SYNTHETIC ADVERSARIAL CASE ${adv.caseId}] ${adv.description}`,
    };
  }
}

export const syntheticDataGenerator = new SyntheticFinancialDataGenerator();
