import { d, roundMoney } from '../../../shared/decimal';
import {
  AssetModel,
  ClientPolicyModel,
  MonthlySnapshotModel,
  PortfolioModel,
  SimulationStateModel,
} from '../../db/models';
import { simulationService } from '../simulation/simulationService';

export class AnalyticsService {
  async getPlatformAnalytics() {
    await simulationService.ensureInitialized();
    const state = await SimulationStateModel.findOne({ simId: 'PRIMARY' }).lean();
    const snapshots = await MonthlySnapshotModel.find({}).sort({ month: 1 }).lean();
    const portfolios = await PortfolioModel.find({}).sort({ clientId: 1 }).lean();
    const policies = await ClientPolicyModel.find({}).sort({ clientId: 1 }).lean();
    const assets = await AssetModel.find({}).lean();

    const policyMap = new Map(policies.map((p) => [p.clientId, p]));
    const rf = state?.riskFreeRateAnnual ?? 0.04;

    const aumSeries = snapshots.map((s) => ({
      month: s.month,
      scenario: s.scenario,
      totalAum: Number(s.totalAum),
      totalCash: Number(s.totalCash),
      avgReturnPct: s.avgReturnPct,
      allocation: s.categoryAllocation,
    }));

    const monthsCount = Math.max(1, snapshots.length - 1);
    const initialAum = aumSeries.length > 0 ? aumSeries[0].totalAum : 0;
    const currentAum = aumSeries.length > 0 ? aumSeries[aumSeries.length - 1].totalAum : 0;
    const totalReturnPct = initialAum > 0 ? ((currentAum - initialAum) / initialAum) * 100 : 0;
    const annualizedReturnPct =
      initialAum > 0 && monthsCount >= 1
        ? (Math.pow(currentAum / initialAum, 12 / monthsCount) - 1) * 100
        : 0;

    const monthlyRets: number[] = [];
    let peak = initialAum;
    let maxDrawdownPct = 0;
    for (let i = 1; i < aumSeries.length; i++) {
      const r =
        aumSeries[i - 1].totalAum > 0
          ? (aumSeries[i].totalAum - aumSeries[i - 1].totalAum) / aumSeries[i - 1].totalAum
          : 0;
      monthlyRets.push(r);
      if (aumSeries[i].totalAum > peak) peak = aumSeries[i].totalAum;
      const dd = peak > 0 ? ((peak - aumSeries[i].totalAum) / peak) * 100 : 0;
      if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    }

    let annVolPct = 0;
    if (monthlyRets.length >= 2) {
      const m = monthlyRets.reduce((a, b) => a + b, 0) / monthlyRets.length;
      const v =
        monthlyRets.reduce((a, r) => a + Math.pow(r - m, 2), 0) / (monthlyRets.length - 1);
      annVolPct = Math.sqrt(v) * Math.sqrt(12) * 100;
    }

    const sharpeRatio =
      annVolPct > 0 ? (annualizedReturnPct / 100 - rf) / (annVolPct / 100) : 0;

    // 60/40 Benchmark comparison computed from simulated Equity & Sovereign Bond indices
    const eqAsset = assets.find((a) => a.assetId === 'EQF-BROAD-MKT');
    const bondAsset = assets.find((a) => a.assetId === 'GOV-UST-5Y');
    const benchmarkSeries: { month: number; portfoPilotReturnPct: number; benchmark6040ReturnPct: number }[] = [];

    if (eqAsset && bondAsset) {
      let benchIdx = 100;
      for (let m = 0; m < aumSeries.length; m++) {
        if (m > 0) {
          const eqPt = eqAsset.priceHistory.find((p: { month: number }) => p.month === m);
          const bPt = bondAsset.priceHistory.find((p: { month: number }) => p.month === m);
          const eqR = eqPt ? eqPt.returnPct / 100 : 0;
          const bR = bPt ? bPt.returnPct / 100 : 0;
          benchIdx = benchIdx * (1 + 0.6 * eqR + 0.4 * bR);
        }
        const ppRet = initialAum > 0 ? ((aumSeries[m].totalAum - initialAum) / initialAum) * 100 : 0;
        benchmarkSeries.push({
          month: m,
          portfoPilotReturnPct: Number(ppRet.toFixed(2)),
          benchmark6040ReturnPct: Number((benchIdx - 100).toFixed(2)),
        });
      }
    }

    const clientPerformance = portfolios.map((port) => {
      const pol = policyMap.get(port.clientId);
      const init = d(port.initialCash).toNumber();
      const curr = d(port.currentNav).toNumber();
      const retPct = init > 0 ? ((curr - init) / init) * 100 : 0;

      const hist = port.navHistory ?? [];
      const cRets: number[] = [];
      let cMaxDd = 0;
      for (let i = 1; i < hist.length; i++) {
        const prev = Number(hist[i - 1].nav);
        const cur = Number(hist[i].nav);
        if (prev > 0) cRets.push((cur - prev) / prev);
        if (hist[i].drawdownPct > cMaxDd) cMaxDd = hist[i].drawdownPct;
      }

      let cVol = 0;
      if (cRets.length >= 2) {
        const m = cRets.reduce((a, b) => a + b, 0) / cRets.length;
        const v = cRets.reduce((a, r) => a + Math.pow(r - m, 2), 0) / (cRets.length - 1);
        cVol = Math.sqrt(v) * Math.sqrt(12) * 100;
      }

      const annRet =
        init > 0 && hist.length > 1
          ? (Math.pow(curr / init, 12 / (hist.length - 1)) - 1) * 100
          : retPct;
      const cSharpe = cVol > 0 ? (annRet / 100 - rf) / (cVol / 100) : 0;

      return {
        clientId: port.clientId,
        name: pol?.name ?? port.clientId,
        clientCategory: pol?.clientCategory ?? 'BALANCED',
        riskTolerance: pol?.riskTolerance ?? 'MODERATE',
        initialInvestment: init,
        currentNav: curr,
        totalReturnPct: Number(retPct.toFixed(2)),
        annualizedReturnPct: Number(annRet.toFixed(2)),
        volatilityPct: Number(cVol.toFixed(2)),
        maxDrawdownPct: Number(cMaxDd.toFixed(2)),
        sharpeRatio: Number(cSharpe.toFixed(2)),
        feesPaid: Number(port.totalFeesPaid),
      };
    });

    return {
      isSimulated: true,
      assumptions: {
        riskFreeRateAnnualPct: Number((rf * 100).toFixed(2)),
        annualizationMethod: 'Geometric compounding (12/N) for returns; sqrt(12) scaling of sample monthly std dev for volatility.',
        benchmarkDefinition: 'Simulated 60% Broad Equity Index (BROADEQ) / 40% 5Y Sovereign Treasury (UST5Y), rebalanced monthly without fees.',
        disclaimer: 'All market prices, returns, and portfolio metrics are synthetically simulated for evaluation and do not represent live market advice.',
      },
      summary: {
        currentMonth: state?.currentMonth ?? 0,
        initialAum: roundMoney(initialAum),
        currentAum: roundMoney(currentAum),
        totalReturnPct: Number(totalReturnPct.toFixed(2)),
        annualizedReturnPct: Number(annualizedReturnPct.toFixed(2)),
        volatilityPct: Number(annVolPct.toFixed(2)),
        maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
        sharpeRatio: Number(sharpeRatio.toFixed(3)),
      },
      aumSeries,
      benchmarkSeries,
      clientPerformance,
      strategyComparison: simulationService.runStrategyComparison(state?.seed ?? 20260401, rf),
    };
  }
}

export const analyticsService = new AnalyticsService();
