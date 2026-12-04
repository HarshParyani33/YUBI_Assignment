import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SeededRNG } from '../../src/shared/prng';
import { calcFee, d, roundMoney, roundUnits } from '../../src/shared/decimal';
import { createSeededAssetUniverse } from '../../src/server/modules/market/universe';
import { stepMarketMonth } from '../../src/server/modules/market/marketGenerator';
import { createSeededClients } from '../../src/server/modules/clients/clientGenerator';
import { ClientProfilingAgent } from '../../src/server/modules/agents/clientProfilingAgent';
import { MarketAnalysisAgent } from '../../src/server/modules/agents/marketAnalysisAgent';
import { computeTargetAllocation } from '../../src/server/modules/allocation/allocationEngine';
import { ALL_ASSET_CATEGORIES, AssetCategory } from '../../src/shared/types';

describe('Domain Math, Seeded World, & Client Policies', () => {
  it('SeededRNG produces identical sequences for the same seed', () => {
    const r1 = new SeededRNG(20260401);
    const r2 = new SeededRNG(20260401);
    for (let i = 0; i < 50; i++) {
      expect(r1.next()).toBe(r2.next());
      expect(r1.nextNormal()).toBe(r2.nextNormal());
    }
  });

  it('decimal.js arithmetic avoids floating-point drift', () => {
    expect(d('0.1').plus('0.2').toString()).toBe('0.3');
    expect(roundMoney(calcFee('100000', 10))).toBe('100.00');
    expect(roundUnits(d('10000').div('150.1234'))).toBe('66.611867');
  });

  it('Market universe & 24-month path are reproducible for identical seed', () => {
    const u1 = createSeededAssetUniverse(42);
    const u2 = createSeededAssetUniverse(42);
    expect(u1.length).toBe(14);
    expect(u1).toEqual(u2);

    let a1 = u1;
    let a2 = u2;
    for (let m = 1; m <= 24; m++) {
      a1 = stepMarketMonth(a1, m, 42).updatedAssets;
      a2 = stepMarketMonth(a2, m, 42).updatedAssets;
    }
    expect(a1.map((a) => a.currentPrice)).toEqual(a2.map((a) => a.currentPrice));
  });

  it('Generates 50 distinct valid client accounts with diverse mandates', () => {
    const profiler = new ClientProfilingAgent();
    const clients = createSeededClients(20260401);
    expect(clients).toHaveLength(50);

    const uniqueIds = new Set(clients.map((c) => c.clientId));
    const uniqueNames = new Set(clients.map((c) => c.name));
    const uniqueCaps = new Set(clients.map((c) => c.initialInvestment));

    expect(uniqueIds.size).toBe(50);
    expect(uniqueNames.size).toBe(50);
    expect(uniqueCaps.size).toBeGreaterThan(20);

    for (const c of clients) {
      const validated = profiler.validatePolicy(c);
      expect(validated.policyValid).toBe(true);
      expect(validated.conflicts).toHaveLength(0);
    }
  });

  it('ClientProfilingAgent detects overlapping allowed/restricted categories and invalid budgets', () => {
    const profiler = new ClientProfilingAgent();
    const base = createSeededClients(20260401)[0];
    const broken = {
      ...base,
      allowedCategories: ['GOVERNMENT_BONDS', 'LARGE_CAP_EQUITIES'] as AssetCategory[],
      restrictedCategories: ['LARGE_CAP_EQUITIES'] as AssetCategory[],
      minCashRequirementAmount: base.initialInvestment * 2,
    };
    const validated = profiler.validatePolicy(broken);
    expect(validated.policyValid).toBe(false);
    expect(validated.conflicts.length).toBeGreaterThanOrEqual(2);
  });

  it('Property-based: MVO & Baseline target weights never breach asset caps, category restrictions, or cash floor', () => {
    const assets = createSeededAssetUniverse(20260401);
    const market = new MarketAnalysisAgent().analyze(assets, 1, 'NORMAL');
    const profiler = new ClientProfilingAgent();
    const baseClient = createSeededClients(20260401)[2];

    fc.assert(
      fc.property(
        fc.double({ min: 0.15, max: 0.45, noNaN: true }),
        fc.double({ min: 0.05, max: 0.35, noNaN: true }),
        fc.constantFrom<'BASELINE' | 'MVO'>('BASELINE', 'MVO'),
        fc.constantFrom<'LOW' | 'MODERATE' | 'HIGH'>('LOW', 'MODERATE', 'HIGH'),
        (maxAsset, minCash, strategy, risk) => {
          const policy = profiler.validatePolicy({
            ...baseClient,
            riskTolerance: risk,
            maxAllowedAssetRisk: risk === 'LOW' ? 'LOW' : risk === 'MODERATE' ? 'MEDIUM' : 'HIGH',
            maxExposurePerAsset: Number(maxAsset.toFixed(2)),
            minCashRequirementPct: Number(minCash.toFixed(2)),
            minCashRequirementAmount: 0,
            maxExposurePerCategory: {
              GOVERNMENT_BONDS: 0.6,
              CORPORATE_BONDS: 0.6,
              EQUITY_FUNDS: 0.6,
              LARGE_CAP_EQUITIES: 0.6,
              GOLD: 0.4,
              CASH_LIQUID: 0.6,
            },
            allowedCategories: [...ALL_ASSET_CATEGORIES],
            restrictedCategories: risk === 'LOW' ? ['LARGE_CAP_EQUITIES'] : [],
          });

          if (!policy.policyValid) return true;

          const alloc = computeTargetAllocation(policy, assets, market, strategy, 500000);
          const totalWeight = Object.values(alloc.targetWeights).reduce((a, b) => a + b, 0);

          expect(totalWeight).toBeLessThanOrEqual(1 - policy.minCashRequirementPct + 0.001);
          for (const [aid, w] of Object.entries(alloc.targetWeights)) {
            const a = assets.find((x) => x.assetId === aid)!;
            expect(policy.restrictedCategories).not.toContain(a.category);
            expect(w).toBeLessThanOrEqual(policy.maxExposurePerAsset + 0.001);
          }
          return true;
        }
      ),
      { numRuns: 40 }
    );
  });
});
