import { getEnv } from '../config/env';
import { connectDatabase, disconnectDatabase } from '../db/connection';
import { simulationService } from '../modules/simulation/simulationService';
import { analyticsService } from '../modules/analytics/analyticsService';

async function main() {
  const env = getEnv();
  const db = await connectDatabase(env.MONGODB_URI, true);
  console.log(`[SimRunner] Connected (${db.isInMemory ? 'in-memory' : db.uri})`);

  const t0 = performance.now();
  await simulationService.initializeSimulation({
    seed: env.SIMULATION_SEED,
    totalMonths: 24,
    strategy: env.DEFAULT_STRATEGY,
    riskFreeRateAnnual: env.RISK_FREE_RATE_ANNUAL,
  });
  const summaries = await simulationService.runAllRemainingMonths();
  const elapsedMs = performance.now() - t0;

  const state = await simulationService.getState();
  const analytics = await analyticsService.getPlatformAnalytics();

  console.log('=== PORTFOPILOT 24-MONTH SIMULATION COMPLETE ===');
  console.log(`Clients Simulated: 50 | Months Completed: ${summaries.length}`);
  console.log(`Total Elapsed Time: ${elapsedMs.toFixed(1)} ms`);
  console.log(`Initial AUM: $${analytics.summary.initialAum}`);
  console.log(`Final AUM:   $${analytics.summary.currentAum}`);
  console.log(`Total Return: ${analytics.summary.totalReturnPct}% | Ann. Return: ${analytics.summary.annualizedReturnPct}% | Sharpe: ${analytics.summary.sharpeRatio} | Max DD: ${analytics.summary.maxDrawdownPct}%`);
  console.log(`Compliance Checks: ${state?.totalComplianceChecks} | Approved: ${state?.totalApprovedTrades} | Rejected Attempts: ${state?.totalRejectedTrades}`);
  console.log(`EXECUTED_COMPLIANCE_BREACHES=${state?.executedComplianceBreaches}`);
  console.log(`UNSUITABLE_EXECUTED_TRADES=${state?.unsuitableExecutedTrades}`);

  await disconnectDatabase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
