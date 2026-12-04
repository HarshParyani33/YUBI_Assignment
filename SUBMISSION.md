# PortfoPilot — Yubi Problem Statement 5 Submission

## 1. Problem Definition
Problem Statement 5 requires engineering a multi-agent system for continuous asset management across **50 distinct client accounts** over a **24-month simulated horizon** with **zero compliance breaches or unsuitable trades**. Every client holds distinct initial capital (\$75k–\$4.8M), goals, risk tolerances, horizon, category/asset restrictions, concentration caps, and minimum cash requirements. Compliance must be enforced structurally at the execution boundary rather than reported cosmetically.

## 2. Solution Approach with Use Case
PortfoPilot separates intelligence from enforcement across six deterministic TypeScript agents (`ClientProfiling`, `MarketAnalysis`, `PortfolioManager`, `RiskManagement`, `Compliance`, `Execution`). A canonical conservative retiree (`CLI-001`, equity-restricted, 15% cash floor) and an aggressive investor (`CLI-002`) share the same 14-asset simulated universe across five macro regimes (`NORMAL`, `RISING_RATES`, `FALLING_EQUITIES`, `HIGH_VOLATILITY`, `MARKET_RECOVERY`). When opportunistic or rebalancing proposals target restricted equities or violate cash floors, Risk and Compliance deterministically block them and log violation attempts while Execution processes only cryptographically/DB-verified `APPROVED` orders.

## 3. User Interface Design
Built with React, Vite, TypeScript, Tailwind CSS, Recharts, and React Router in a dark-navy institutional palette, PortfoPilot provides eight live pages: Executive Dashboard, 50-Client Directory, Client Portfolio Details (with an interactive Ad-Hoc Compliance Gate Probe), Portfolio Allocation, Multi-Agent Activity Centre, Compliance Centre (separating rejected attempts from executed breaches), Simulation Control Centre (start/pause/resume/step/reset), and Performance Analytics (Sharpe, max drawdown, 60/40 benchmark, Baseline vs. MVO backtest).

## 4. System Architecture and Technical Approach
- **Stack:** MERN + TypeScript (`Node.js`, `Express`, `Zod`, `Mongoose`, `MongoDB`, `decimal.js`).
- **Financial Precision:** All monetary, unit, fee, and NAV math uses `decimal.js` (`precision: 28`, `ROUND_HALF_UP` money, `ROUND_HALF_DOWN` units).
- **Allocation:** Implements a Baseline strategic risk-tier allocator and an improved **Exposure-Constrained Mean-Variance Optimizer (MVO)** using Ledoit-Wolf shrinkage covariance and iterative water-filling projection onto box, category, and cash constraints.
- **Reproducibility:** Deterministic `Mulberry32` + Box-Muller PRNG (`SeededRNG`) keyed per `(seed, month)` with Cholesky-correlated asset category shocks.

## 5. Invariants, Concurrency and Edge Conditions
Core invariant: `EXECUTED_COMPLIANCE_BREACHES = 0` and `UNSUITABLE_EXECUTED_TRADES = 0`.
- **Pre-Trade Gate:** `ExecutionAgent` refuses any trade lacking an unconsumed `APPROVED` `ComplianceApproval` document matching `proposalId`, `idempotencyKey`, `clientId`, and `policyVersion`.
- **Concurrency & Idempotency:** Unique MongoDB indexes on `idempotencyKey`, `proposalId`, and `transactionId` pair with atomic `findOneAndUpdate(..., { status: 'APPROVED' } -> 'CONSUMED')` and optimistic `version` locking on `PortfolioModel` so simultaneous identical or competing orders cannot double-execute or overdraw cash.
- **Isolation:** Every portfolio, approval, violation attempt, and transaction is strictly keyed by `clientId`; post-month audits reconcile cash to the cent and units to 6 decimals against transaction history.

## 6. Empirical Benchmarks and Performance Metrics
Measured on Windows 11 (`AMD Ryzen 5 5500U`, 12 logical CPUs, Node `v24.11.1`, `MongoMemoryServer`, seed `20260401`, 50 clients × 24 months = 1,200 evaluations):
- **Total 24M Simulation Time:** `18,840.52 ms` (`784.92 ms/month` avg, `15.70 ms/client`, p50 `711 ms`, p95 `1,305 ms`, p99 `2,201 ms`, throughput `63.7 client-months/s`).
- **Compliance Verification:** `4,157` checks, `4,082` executed, `75` blocked attempts, **`0` executed breaches**, **`0` unsuitable trades**.
- **Strategy Comparison (24M):** Baseline returned `+24.53%` (Vol `7.85%`, MaxDD `-4.17%`, Sharpe `0.967`) vs. MVO `+21.27%` (Vol `6.07%`, MaxDD `-3.66%`, Sharpe `1.009`).
- **Automated Tests:** 25/25 Vitest tests (unit, `fast-check` property-based, compliance, concurrency, Supertest API, 24M reconciliation) + Playwright E2E passed.

## 7. Trade-Off Analysis and Scalability Limits
Batching monthly `ExecutionAgent` persistence (`bulkWrite`/`insertMany`) cut 24-month simulation latency from >75s (N+1 roundtrips) to `18.8s`, at the cost of holding a single-flight lock per monthly tick while preserving per-order optimistic locking on ad-hoc concurrent API requests. Scaling beyond ~2,000 accounts would require sharding clients across worker queues by `clientId` and moving covariance estimation to incremental updates. Docker Compose config is provided; live daemon verification was blocked locally because Docker Desktop's engine pipe was inactive.

## 8. AI Assistance Audit Log
- **Tools Used:** Google Antigravity IDE agent and Gravitas engineering skill (`H:\YUBI\.agents\skills\gravitas`).
- **Real Bugs Diagnosed & Fixed:**
  1. *Pause State Machine Bug:* `SimulationService.pauseSimulation()` filtered `{ status: { $in: ['RUNNING', 'IDLE'] } }`, returning `null` when invoked after `stepOneMonth()` left the state `'PAUSED'`; caught by Vitest pause/resume test and fixed to `{ status: { $ne: 'COMPLETED' } }`.
  2. *HTML5 Input Validation Bug:* `ClientDetails.tsx` used `min={100} step={500}` with default `50000`, silently blocking form submission in Playwright; fixed to `step={100}`.
  3. *N+1 MongoDB Bottleneck:* Sequential per-trade DB roundtrips caused 24M tests to time out at 30s; resolved via shared `applyTradeToPortfolio` batch execution.
