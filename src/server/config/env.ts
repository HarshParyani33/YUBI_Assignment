import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/portfopilot'),
  SIMULATION_SEED: z.coerce.number().int().nonnegative().default(20260401),
  RISK_FREE_RATE_ANNUAL: z.coerce.number().min(0).max(0.25).default(0.04),
  DEFAULT_STRATEGY: z.enum(['BASELINE', 'MVO']).default('MVO'),
  USE_MEMORY_DB_FALLBACK: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('portfopilot_dev_access_secret_change_in_prod_2026'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('portfopilot_dev_refresh_secret_change_in_prod_2026'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  DEMO_USER_EMAIL: z.string().email().default('demo@portfopilot.app'),
  DEMO_USER_PASSWORD: z.string().min(8).default('PortfoPilot@Demo2026'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    const parsed = EnvSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
    }
    cachedEnv = parsed.data;
  }
  return cachedEnv;
}
