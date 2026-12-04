import { getEnv } from './config/env';
import { connectDatabase } from './db/connection';
import { createApp } from './app';
import { simulationService } from './modules/simulation/simulationService';

async function bootstrap() {
  const env = getEnv();
  const db = await connectDatabase(env.MONGODB_URI, env.USE_MEMORY_DB_FALLBACK);
  const redactedUri = db.uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
  console.log(
    `[PortfoPilot] Connected to MongoDB (${db.isInMemory ? 'in-memory fallback' : redactedUri})`
  );

  await simulationService.ensureInitialized();
  const state = await simulationService.getState();
  console.log(
    `[PortfoPilot] Simulation initialized: Month ${state?.currentMonth ?? 0}/${state?.totalMonths ?? 24}, Seed ${state?.seed}, Strategy ${state?.strategy}`
  );

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[PortfoPilot] API & Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[PortfoPilot] Fatal startup error:', err);
  process.exit(1);
});
