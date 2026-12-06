# Testing, Invariants & Benchmarks — VYSE

## 1. Automated Test Suites

| Suite | File | Scope |
|---|---|---|
| Unit & Property-Based | [tests/unit/domain.test.ts](./tests/unit/domain.test.ts) | `SeededRNG` determinism, `decimal.js` precision, 24M market reproducibility, 50 client policy validation, `fast-check` allocation constraint invariants (40 runs) |
| Compliance Gate | [tests/compliance/complianceGate.test.ts](./tests/compliance/complianceGate.test.ts) | Restricted category/asset bans, max asset/category exposure, min cash floor, insufficient cash, cross-client isolation, invalid policy, drawdown shock, valid approval |
| Adversarial Dataset | [tests/compliance/adversarialDataset.test.ts](./tests/compliance/adversarialDataset.test.ts) | Deterministic SHA-256 dataset checksum + all 7 generated adversarial scenarios (`ADV-01`..`ADV-07`) |
| Concurrency & Idempotency | [tests/concurrency/concurrency.test.ts](./tests/concurrency/concurrency.test.ts) | Unapproved execution block, 5x concurrent duplicate `idempotencyKey`, simultaneous distinct orders on same client, cross-client concurrent isolation |
| Auth & User Isolation | [tests/integration/auth.test.ts](./tests/integration/auth.test.ts) | Registration, bcrypt password hashing, duplicate email `409`, invalid creds `401`, `VYSE Demo` login, `/session` & `/refresh` cookie rotation, logout revocation, expired JWT rejection, cross-user `403` isolation |
| API Integration | [tests/integration/api.test.ts](./tests/integration/api.test.ts) | Unauthenticated `401` gating, `/api/public/overview`, 50-client directory, `404` isolation, `/api/compliance/probe`, `/api/simulation/step`, `/api/risk`, `/api/transactions` |
| Full 24M Simulation | [tests/simulation/fullSimulation.test.ts](./tests/simulation/fullSimulation.test.ts) | 50 clients × 24 months, `EXECUTED_COMPLIANCE_BREACHES === 0`, cent-level cash & 6-decimal unit ledger reconciliation, Pause/Resume & seed reproducibility |
| E2E Browser & Visual QA | [tests/e2e/vyse.spec.ts](./tests/e2e/vyse.spec.ts) | Playwright Chrome against built production app: landing page (`VYSE — Multi-Agent Portfolio Management`), `/app` auth redirect, `/register`, `VYSE Demo` login, workspace views, blocked compliance probe, dark mode reload persistence, responsive viewports (`1440px`/`1280px`/`768px`/`390px`), zero console/page errors |

## 2. Verification Commands

```bash
npm run typecheck        # TypeScript strict verification (client + server)
npm test                 # Vitest unit, property, compliance, concurrency, auth & API tests
npm run test:e2e         # Playwright Chrome E2E suite against built production app
npm run dataset:generate # Deterministic synthetic dataset generation + SHA-256 checksum
npm run sim:run          # Full 50-client 24-month simulation verification
npm run sim:benchmark    # Repeatable performance and BASELINE vs. MVO comparison benchmark
```

## 3. Latest Verified Run Results (VYSE)

- `npm run dataset:generate` (Seed `20260401`): Generated 50 clients, 14 assets (`12M pre-sim + 24M forward`), 7 adversarial cases, SHA-256 `14a3d5cc5d20af4255f7a679f8f3a145698046b88b945a287b7da567bf6c2f96`.
- `npm run typecheck`: Exited `0`.
- `npm run build`: Vite client bundle + TypeScript server compilation exited `0`.
- `npm test`: **7 test files passed (`31 passed`)**.
- `npm run test:e2e`: **1/1 Playwright E2E suite passed** against the production server build.

## 4. Reference Historical Financial Baseline & Benchmarks

Consolidated from pre-rebrand baseline verification (`npm run sim:run` and `npm run sim:benchmark`, historical run on Windows 11, Seed `20260401`, `MongoMemoryServer`, 50 clients × 24 months = 1,200 evaluations; re-run `npm run sim:run` / `npm run sim:benchmark` locally to regenerate live figures):

- **Baseline 24M MVO Run (`sim:run` historical baseline):**
  - Initial Aggregate AUM: `$40,206,000.00` -> Final Aggregate AUM: `$48,426,355.59`
  - Total Return: `+20.45%` | Annualized Return: `9.75%` | Sharpe Ratio (`Rf = 4.0%`): `0.954` | Max Drawdown: `3.88%`
  - Compliance Checks: `4,157` | Approved & Executed Trades: `4,082` | Rejected Violation Attempts: `75`
  - **`EXECUTED_COMPLIANCE_BREACHES = 0`** | **`UNSUITABLE_EXECUTED_TRADES = 0`**
- **Strategy Comparison & Latency Benchmark (`sim:benchmark` historical run):**
  - Total 24M Simulation Time: `18,840.52 ms` (`784.92 ms/month` avg, `15.70 ms/client`, p50 `711 ms`, p95 `1,305 ms`, p99 `2,201 ms`, throughput `63.7 client-months/s`).
  - Strategy Comparison (24M): `BASELINE` (`+24.53%`, Vol `7.85%`, MaxDD `-4.17%`, Sharpe `0.967`) vs. `MVO` (`+21.27%`, Vol `6.07%`, MaxDD `-3.66%`, Sharpe `1.009`).
- **Financial Logic Preservation:** Deterministic simulation, covariance/MVO math, risk evaluation, compliance firewall, and execution ledger math were preserved unmodified across UI redesign and VYSE rebranding.
