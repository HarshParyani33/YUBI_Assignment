import { getEnv } from '../config/env';
import { connectDatabase, disconnectDatabase } from '../db/connection';
import { simulationService } from '../modules/simulation/simulationService';
import { syntheticDataGenerator } from '../modules/dataGenerator/syntheticDatasetGenerator';
import { authService } from '../modules/auth/authService';

async function main() {
  const env = getEnv();
  const db = await connectDatabase(env.MONGODB_URI, env.USE_MEMORY_DB_FALLBACK || true);
  const redactedUri = db.uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
  console.log(`[Seed] Connected (${db.isInMemory ? 'in-memory' : redactedUri})`);

  const dataset = syntheticDataGenerator.generate(env.SIMULATION_SEED);
  const state = await simulationService.initializeSimulation({
    seed: env.SIMULATION_SEED,
    totalMonths: 24,
    strategy: env.DEFAULT_STRATEGY,
    riskFreeRateAnnual: env.RISK_FREE_RATE_ANNUAL,
  });

  const demoUser = await authService.ensureDemoUserSeeded();
  console.log(`[Seed] Populated MongoDB with synthetic dataset:`);
  console.log(`       Seed: ${dataset.metadata.seed} | Checksum: ${dataset.metadata.deterministicChecksumSha256}`);
  console.log(`       Clients: ${dataset.metadata.clientCount} | Assets: ${dataset.metadata.assetCount} | Month: ${state?.currentMonth}/${state?.totalMonths}`);
  console.log(`       Demo Account: ${demoUser.email} (Role: ${demoUser.role})`);
  console.log(`       Provenance: ${dataset.metadata.dataProvenance}`);

  await disconnectDatabase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
