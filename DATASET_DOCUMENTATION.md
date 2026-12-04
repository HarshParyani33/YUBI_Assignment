# Synthetic Dataset Documentation & Reproducibility Guide

> **Data Provenance Notice:** Every record in this dataset is synthetically generated from a deterministic mathematical model (`SeededRNG` + Cholesky-correlated Gaussian draws). No live market data, paid APIs, or real customer PII are used.

## 1. Overview

`SyntheticFinancialDataGenerator` ([syntheticDatasetGenerator.ts](file:///h:/YUBI/src/server/modules/dataGenerator/syntheticDatasetGenerator.ts)) produces a unified, self-consistent financial world for PortfoPilot:

- **50 Distinct Client Accounts:** Covers canonical archetypes `Client A` (Conservative), `Client B` (Aggressive), `Client C` (Balanced), `Client D` (Category-Restricted), and `Client E` (High Cash Reserve) plus 45 diverse combinations spanning AUM (`$75,000`–`$4,800,000`), risk tolerances, horizons, category/asset bans, exposure caps, cash floors, drawdown limits, and rebalancing cadences.
- **14 Simulated Instruments Across 6 Categories:** Government Bonds (`UST5Y`, `UST10Y`), Corporate Bonds (`IGCORP`, `CRDYLD`), Equity Funds (`BROADEQ`, `GLBDIV`, `EMGRW`), Large-Cap Equities (`SIMTECH`, `SIMHLTH`, `SIMFIN`), Gold (`SIMGLD`, `SOVGLD`), and Cash Equivalents (`TBILL90`, `LIQPLUS`).
- **36 Months of Market Data (12M Pre-Simulation + 24M Forward):** Correlated cross-asset returns driven by a 6×6 positive-definite Cholesky factor across 5 regimes (`NORMAL`, `RISING_RATES`, `FALLING_EQUITIES`, `HIGH_VOLATILITY`, `MARKET_RECOVERY`).
- **7 Adversarial Compliance Cases (`ADV-01`..`ADV-07`):** Dedicated stress scenarios testing restricted categories/assets, max single-asset allocation breaches, insufficient cash, minimum cash floor violations, duplicate idempotency replay attacks, and market crash drawdown blocks.

## 2. Deterministic Seed & Reproducibility

- **Master Fixed Seed:** `20260401` (configurable via `SIMULATION_SEED` in `.env` or CLI arg).
- **Sub-Seeds:**
  - Market pre-sim history: `seed ^ 0x9e3779b9`
  - 50-client policy generator: `seed ^ 0x517cc1b7`
  - Monthly market tick `m`: `(seed ^ imul(m, 2654435761)) >>> 0`
- **Verification Checksum:** Generating the dataset twice with seed `20260401` yields the exact same `deterministicChecksumSha256` digest.

## 3. Commands

### Generate & Export Reproducible JSON Dataset
```bash
npm run dataset:generate
# Writes: data/synthetic-dataset.seed-20260401.json
# Optional custom seed: npx tsx src/server/scripts/generateDataset.ts 12345
```

### Seed MongoDB (Single Command)
```bash
npm run seed
```
Populates MongoDB (`assets`, `clientpolicies`, `portfolios`, `simulationstates`, `monthlysnapshots`, `agentactivities`) with all 50 clients, 14 assets, 12M pre-sim history, and initial Month-0 cash portfolios, and prints the dataset SHA-256 checksum.

### Run Full 24-Month Simulation & Adversarial Verification
```bash
npm run sim:run
npm test
```
