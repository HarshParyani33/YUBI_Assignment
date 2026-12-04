import fs from 'fs';
import path from 'path';
import { getEnv } from '../config/env';
import { syntheticDataGenerator } from '../modules/dataGenerator/syntheticDatasetGenerator';

function main() {
  const env = getEnv();
  const seed = Number(process.argv[2] ?? env.SIMULATION_SEED);
  const bundle = syntheticDataGenerator.generate(seed);

  const outDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `synthetic-dataset.seed-${seed}.json`);
  fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2), 'utf-8');

  console.log('=== PORTFOPILOT SYNTHETIC DATASET GENERATED ===');
  console.log(`Output File: ${outPath}`);
  console.log(`Seed:        ${bundle.metadata.seed}`);
  console.log(`Provenance:  ${bundle.metadata.dataProvenance}`);
  console.log(`Clients:     ${bundle.metadata.clientCount}`);
  console.log(`Assets:      ${bundle.metadata.assetCount} (${bundle.metadata.preSimHistoryMonths}M pre-sim + ${bundle.metadata.forwardMarketMonths}M forward)`);
  console.log(`Adversarial: ${bundle.metadata.adversarialCaseCount} compliance test cases`);
  console.log(`SHA-256:     ${bundle.metadata.deterministicChecksumSha256}`);
}

main();
