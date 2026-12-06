# VYSE — Multi-Agent Portfolio Management System

**Yubi Engineering Campus Challenge — Problem Statement 5**

> **Simulation Disclaimer:** All market returns, asset prices, client mandates, portfolios, and performance metrics in VYSE are synthetically generated from deterministic PRNG seed `20260401` and do not represent live financial market feeds or investment advice.

---

## 1. Problem Definition

Problem Statement 5 requires designing and implementing an autonomous multi-agent asset management system across **50 distinct client accounts** over a **simulated 24-month investment horizon** with **zero executed compliance breaches** and **zero unsuitable executed trades**. Each client has individualized capital (`$75,000`–`$4,800,000`), financial goals, risk tolerances, investment horizons, permitted/restricted categories and assets, single-asset and category concentration caps, and minimum cash requirements. Policy enforcement must be structural at execution time rather than cosmetic reporting.

---

## 2. Proposed Solution

VYSE separates quantitative portfolio proposal generation from pre-trade risk assessment, deterministic compliance verification, and atomic order execution. Across six specialized TypeScript agents communicating via strongly typed contracts (`src/shared/types.ts`), no proposed order can mutate holdings or cash without first passing `RiskManagementAgent` and receiving a persisted, unconsumed `APPROVED` `ComplianceApproval` token from `ComplianceAgent`.

---

## 3. Multi-Agent Architecture

1. **Client Profiling Agent (`clientProfilingAgent.ts`):** Validates mandate completeness, flags policy conflicts, verifies budget feasibility (`sum(caps) + minCash >= 1.0`), and maps `riskTolerance` to effective risk ceilings.
2. **Market Analysis Agent (`marketAnalysisAgent.ts`):** Computes 1M/3M/6M returns, annualized volatility, Ledoit-Wolf shrinkage covariance matrices, and macroeconomic regime states.
3. **Portfolio Manager Agent (`portfolioManagerAgent.ts`):** Evaluates drift/calendar/de-risk triggers and produces `SELL`-first then `BUY` proposals under `BASELINE` or `MVO` strategies using `decimal.js` (`precision: 28`).
4. **Risk Management Agent (`riskManagementAgent.ts`):** Evaluates post-trade weights, HHI concentration, portfolio volatility (`sqrt(w^T Sigma w)`), and drawdown tolerances before compliance review.
5. **Compliance Agent (`complianceAgent.ts`):** Executes 16 deterministic rules (`RULE_01`..`RULE_16`), issuing single-use `ComplianceApproval` records or logging `ComplianceViolationAttempt` records.
6. **Execution Agent (`executionAgent.ts`):** Independently verifies unconsumed `APPROVED` tokens matching `proposalId`, `idempotencyKey`, `clientId`, and `policyVersion`, transitioning approvals atomically (`APPROVED` -> `CONSUMED`) with optimistic `version` locking on `PortfolioModel`.

Detailed contracts and data flows are documented in [AGENT_DESIGN.md](./AGENT_DESIGN.md) and [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 4. Use Case / Client Scenarios

VYSE models five canonical investor archetypes alongside 45 additional diverse client profiles (`CLI-001`..`CLI-050`):
- **Conservative / Equity-Restricted (`CLI-001`, Eleanor Vance):** Capital preservation mandate, restricted equity categories, and a 15% minimum cash floor. Equity or cash-breach proposals are deterministically blocked (`ComplianceViolationAttempt`) and surfaced cleanly on Client Details and Compliance Centre without disrupting compliant accounts.
- **Aggressive Growth (`CLI-002`):** High equity tolerance and higher drawdown ceiling seeking long-horizon capital growth across equity funds and large-cap equities.
- **Balanced, Category-Restricted & High-Cash Reserve (`Client C..E` + `CLI-006`..`CLI-050`):** Diverse combinations spanning `$75k`–`$4.8M` initial capital, `THRESHOLD_3PCT`/`5PCT`, `MONTHLY`, and `QUARTERLY` rebalancing preferences.

Additionally, the interactive **Ad-Hoc Compliance Gate Probe** in Client Details lets evaluators test violating vs. compliant proposals live against any client's policy.

---

## 5. Portfolio Allocation and Risk Management

- **Baseline Strategy (`BASELINE`):** Strategic category allocation calibrated by `riskTolerance` and investment horizon, filtered to permitted eligible assets and projected onto client constraints.
- **Exposure-Constrained Mean-Variance Optimizer (`MVO`):** Solves `max w^T mu - (lambda/2) w^T Sigma w` via 60-step projected gradient ascent with iterative water-filling projection enforcing box bounds (`0 <= w_i <= maxExposurePerAsset`), per-category ceilings, and minimum cash requirements plus a defensive regime cushion during `FALLING_EQUITIES` / `HIGH_VOLATILITY`.
- **Financial Precision:** Monetary math (`ROUND_HALF_UP`) and share quantities (`ROUND_HALF_DOWN`) run through `decimal.js`; post-month audits verify cash balances to the cent and share holdings to 6 decimal places.

See [SIMULATION_METHODOLOGY.md](./SIMULATION_METHODOLOGY.md).

---

## 6. Compliance Enforcement

Core architectural invariants enforced in code and verified across automated tests:
- `EXECUTED_COMPLIANCE_BREACHES = 0`
- `UNSUITABLE_EXECUTED_TRADES = 0`

Compliance enforcement covers restricted categories/assets, whitelist eligibility, exposure caps, cash floors, risk/liquidity suitability, minimum investment ticket sizes, policy validity, strict `clientId` isolation, overdraft/no-shorting checks, Risk gate dependency, and replay/idempotency protection. Rejected proposals are recorded as `ComplianceViolationAttempt` entries rather than silently dropped or executed. See [COMPLIANCE_RULES.md](./COMPLIANCE_RULES.md).

---

## 7. Simulation and Dataset

- **Asset Universe:** 14 simulated instruments across 6 classes (`GOVERNMENT_BONDS`, `CORPORATE_BONDS`, `EQUITY_FUNDS`, `LARGE_CAP_EQUITIES`, `GOLD`, `CASH_LIQUID`), including 12 months (`M-11..M0`) of pre-simulation history.
- **24-Month Macro Regimes:** Correlated returns driven by a 6×6 Cholesky factor (`CATEGORY_CHOLESKY`) across `NORMAL` (`M1–M5`, `M23–M24`), `RISING_RATES` (`M6–M9`), `FALLING_EQUITIES` (`M10–M13`), `HIGH_VOLATILITY` (`M14–M17`), and `MARKET_RECOVERY` (`M18–M22`).
- **Adversarial Stress Cases:** `ADV-01`..`ADV-07` explicitly test restricted assets/categories, concentration breaches, insufficient cash, cash-floor violations, duplicate idempotency replay attacks, and drawdown shocks.
- **Frontend Workspace:** Public landing page (`/`), JWT/cookie auth (`/login`, `/register`, `VYSE Demo`), and 11 light/dark/system-themed workspace views (`Manrope`, `IBM Plex Mono`, Recharts) for inspecting portfolios, agents, risk, compliance, and analytics.

See [DATASET_DOCUMENTATION.md](./DATASET_DOCUMENTATION.md) and [DATA_DICTIONARY.md](./DATA_DICTIONARY.md).

---

## 8. Testing and Validation

- **Vitest Automated Suite (`npm test`):** Verified **7/7 test files, 31/31 tests passing** covering `SeededRNG`/`decimal.js`/`fast-check` properties, 9 compliance-gate rules, all 7 adversarial scenarios + deterministic SHA-256 dataset verification, execution concurrency/idempotency/isolation, JWT authentication + cross-user `403` isolation, Supertest API integration, and full 50-client × 24-month accounting reconciliation + pause/resume state transitions.
- **Playwright E2E (`npm run test:e2e`):** Verified **1/1 browser E2E test passing** against the built production app, covering landing page branding/title, auth redirects, `/register`, `VYSE Demo` login & `HttpOnly` cookie session handling, workspace navigation, blocked compliance probe, light/dark theme persistence, responsive viewports, and zero console/page errors.
- **Typecheck & Build:** `npm run typecheck` and `npm run build` exited `0`.

See [TESTING.md](./TESTING.md).

---

## 9. Results and Performance Metrics

- **Deterministic Dataset Checksum (Verified Run, Seed `20260401`):** `14a3d5cc5d20af4255f7a679f8f3a145698046b88b945a287b7da567bf6c2f96` (`50` clients, `14` assets, `7` adversarial compliance cases).
- **Historical Reference Simulation & Benchmark (Pre-Cleanup Baseline, Seed `20260401`, Windows 11, `MongoMemoryServer`):**
  - 24M `sim:run` (`MVO`): `$40,206,000.00` initial -> `$48,426,355.59` final (`+20.45%` total return, `9.75%` CAGR, Sharpe `0.954`, MaxDD `3.88%`, `4,157` compliance checks, `4,082` executed trades, `75` blocked violation attempts, `0` executed compliance breaches, `0` unsuitable trades).
  - 24M `sim:benchmark`: `18,840.52 ms` total (`784.92 ms/month` avg, `15.70 ms/client`, p50 `711 ms`, p95 `1,305 ms`, `63.7 client-months/s`); `BASELINE` (`+24.53%`, Sharpe `0.967`) vs. `MVO` (`+21.27%`, Vol `6.07%`, MaxDD `-3.66%`, Sharpe `1.009`).

*(Run `npm run sim:run` and `npm run sim:benchmark` locally to regenerate fresh environment-specific timings.)*

---

## 10. Technical Trade-offs, Limitations & Notable Fixes

- **Batching vs. Granular Locking:** Batching monthly `ExecutionAgent` persistence (`bulkWrite`/`insertMany`) reduced 24-month simulation runtime while holding a single-flight simulation tick lock, preserving per-order optimistic locking on ad-hoc concurrent API probes. Scaling beyond ~2,000 clients would benefit from partitioning client ticks across worker queues.
- **Backward-Compatible Rebrand Trade-offs:** Retained `pp_access` and `pp_refresh` cookie identifiers, added `portfopilot_theme` -> `vyse_theme` fallback migration, and broadened `USR-DEMO-001` lookup (`email` or `userId`) to avoid duplicate-key collisions on existing databases.
- **Docker Local Verification Constraint:** [docker-compose.yml](./docker-compose.yml) and [Dockerfile](./Dockerfile) are configured for VYSE, though local `docker compose up --build` could not be executed because the Docker Desktop daemon pipe was inactive on the host environment.
- **Engineering Bugs Resolved During Development:** Fixed `pauseSimulation()` state filter after `stepOneMonth()` (`status: { $ne: 'COMPLETED' }`), aligned HTML5 `step={100}` validation in Client Details compliance probe inputs, updated strict Playwright locators for `VYSE Demo`, and removed N+1 per-trade DB roundtrips in batch execution.
