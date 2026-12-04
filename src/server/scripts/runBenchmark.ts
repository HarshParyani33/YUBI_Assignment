import os from 'os';
import { getEnv } from '../config/env';
import { connectDatabase, disconnectDatabase } from '../db/connection';
import { simulationService } from '../modules/simulation/simulationService';
import { AgentActivityModel, PortfolioModel } from '../db/models';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

async function main() {
  const env = getEnv();
  const db = await connectDatabase(env.MONGODB_URI, true);
  console.log(`[Benchmark] DB: ${db.isInMemory ? 'MongoMemoryServer' : db.uri}`);
  console.log(
    `[Benchmark] Host: ${os.platform()} ${os.release()} | CPUs: ${os.cpus().length} x ${os.cpus()[0]?.model ?? 'unknown'} | Node: ${process.version}`
  );

  const memBefore = process.memoryUsage().heapUsed / (1024 * 1024);

  const tInit0 = performance.now();
  await simulationService.initializeSimulation({
    seed: env.SIMULATION_SEED,
    totalMonths: 24,
    strategy: env.DEFAULT_STRATEGY,
    riskFreeRateAnnual: env.RISK_FREE_RATE_ANNUAL,
  });
  const initMs = performance.now() - tInit0;

  const monthDurations: number[] = [];
  const tSim0 = performance.now();
  for (let m = 1; m <= 24; m++) {
    const summary = await simulationService.stepOneMonth();
    monthDurations.push(summary.durationMs);
  }
  const totalSimMs = performance.now() - tSim0;

  const tRead0 = performance.now();
  await PortfolioModel.find({}).lean();
  const dbReadMs = performance.now() - tRead0;

  const sorted = [...monthDurations].sort((a, b) => a - b);
  const avgMonthMs = monthDurations.reduce((a, b) => a + b, 0) / monthDurations.length;
  const clientMonthEval = 50 * 24; // 1,200 evaluations
  const throughputEvalPerSec = (clientMonthEval / (totalSimMs / 1000)).toFixed(1);
  const memAfter = process.memoryUsage().heapUsed / (1024 * 1024);

  const activities = await AgentActivityModel.find({}).lean();
  const avgAgentDuration = (name: string) => {
    const rows = activities.filter((a) => a.agentName === name);
    if (rows.length === 0) return 0;
    return Number((rows.reduce((s, r) => s + r.durationMs, 0) / rows.length).toFixed(2));
  };

  const state = await simulationService.getState();
  const strategyComparison = simulationService.runStrategyComparison(env.SIMULATION_SEED);

  const report = {
    environment: {
      os: `${os.platform()} ${os.release()}`,
      node: process.version,
      cpus: os.cpus().length,
      dbMode: db.isInMemory ? 'MongoMemoryServer' : 'MongoDB',
    },
    metrics: {
      clients: 50,
      months: 24,
      clientMonthEvaluations: clientMonthEval,
      initMs: Number(initMs.toFixed(2)),
      total24MonthSimMs: Number(totalSimMs.toFixed(2)),
      avgMonthMs: Number(avgMonthMs.toFixed(2)),
      avgPerClientMs: Number((totalSimMs / clientMonthEval).toFixed(3)),
      monthLatencyP50Ms: percentile(sorted, 50),
      monthLatencyP95Ms: percentile(sorted, 95),
      monthLatencyP99Ms: percentile(sorted, 99),
      throughputClientMonthsPerSec: Number(throughputEvalPerSec),
      db50PortfoliosReadMs: Number(dbReadMs.toFixed(2)),
      heapUsedBeforeMb: Number(memBefore.toFixed(2)),
      heapUsedAfterMb: Number(memAfter.toFixed(2)),
      avgAgentStepMs: {
        CLIENT_PROFILING: avgAgentDuration('CLIENT_PROFILING'),
        MARKET_ANALYSIS: avgAgentDuration('MARKET_ANALYSIS'),
        PORTFOLIO_MANAGER: avgAgentDuration('PORTFOLIO_MANAGER'),
        RISK_MANAGEMENT: avgAgentDuration('RISK_MANAGEMENT'),
        COMPLIANCE: avgAgentDuration('COMPLIANCE'),
        EXECUTION: avgAgentDuration('EXECUTION'),
      },
    },
    complianceSummary: {
      totalComplianceChecks: state?.totalComplianceChecks ?? 0,
      approvedTrades: state?.totalApprovedTrades ?? 0,
      rejectedAttempts: state?.totalRejectedTrades ?? 0,
      executedTrades: state?.totalExecutedTrades ?? 0,
      executedComplianceBreaches: state?.executedComplianceBreaches ?? 0,
      unsuitableExecutedTrades: state?.unsuitableExecutedTrades ?? 0,
    },
    strategyComparison,
  };

  console.log(JSON.stringify(report, null, 2));
  await disconnectDatabase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
