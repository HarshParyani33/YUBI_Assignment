# Testing, Invariants & Empirical Benchmarks — PortfoPilot

## 1. Automated Test Suites

| Suite | File | Scope |
|---|---|---|
| Unit & Property-Based | `tests/unit/domain.test.ts` | SeededRNG determinism, `decimal.js`, 24M market reproducibility, 50 client policy validation, `fast-check` allocation constraint invariants (40 runs) |
| Compliance Gate | `tests/compliance/complianceGate.test.ts` | Restricted category/asset, max exposure, min cash floor, insufficient cash, cross-client isolation, invalid policy, drawdown shock, valid approval |
| Adversarial Dataset | `tests/compliance/adversarialDataset.test.ts` | Deterministic SHA-256 dataset checksum + all 7 generated adversarial scenarios (`ADV-01`..`ADV-07`) |
| Concurrency & Idempotency | `tests/concurrency/concurrency.test.ts` | Unapproved execution block, 5x concurrent duplicate `idempotencyKey`, simultaneous distinct orders on same client, cross-client concurrent isolation |
| Auth & User Isolation | `tests/integration/auth.test.ts` | Registration, bcrypt password hashing, duplicate email `409`, invalid creds `401`, demo login, `/session` & `/refresh` cookie rotation, logout revocation, expired JWT rejection, cross-user `403` isolation |
| API Integration | `tests/integration/api.test.ts` | Unauthenticated `401` gating, `/api/public/overview`, 50-client directory, `404` isolation, `/api/compliance/probe`, `/api/simulation/step`, `/api/risk`, `/api/transactions` |
| Full 24M Simulation | `tests/simulation/fullSimulation.test.ts` | 50 clients × 24 months, `EXECUTED_COMPLIANCE_BREACHES === 0`, cent-level cash & 6-decimal unit ledger reconciliation, Pause/Resume & seed reproducibility |
| E2E Browser & Visual QA | `tests/e2e/portfopilot.spec.ts` | Playwright Chrome against production build: public landing, `/app` auth redirect, `/register`, demo login, all 11 authenticated views, blocked compliance probe, dark mode reload persistence, `1440px`/`1280px`/`768px`/`390px` screenshots, zero console/page errors |

## 2. Empirical Benchmark & Financial Regression Check
- **Seed `20260401`, 50 clients × 24 months (`npm run sim:benchmark`):**
  - Init: `437.29 ms` | Total 24M Simulation: `18,840.52 ms` (`784.92 ms/month`, `15.70 ms/client`, p50 `711 ms`, p95 `1,305 ms`, p99 `2,201 ms`, `63.7 client-months/s`)
  - Compliance: `4,157` checks, `4,082` approved/executed, `75` blocked violation attempts, **`0` executed compliance breaches**, **`0` unsuitable executed trades**.
  - Strategy Backtest: `BASELINE` (`+24.53%`, Vol `7.85%`, MaxDD `-4.17%`, Sharpe `0.967`) vs. `MVO` (`+21.27%`, Vol `6.07%`, MaxDD `-3.66%`, Sharpe **`1.009`**).
- **Pre- vs. Post-Redesign Financial Preservation:** Simulation engine, allocation engine, risk engine, compliance firewall, and execution ledger math were preserved unchanged; all regression invariants match [FINANCIAL_BASELINE.md](./FINANCIAL_BASELINE.md).
