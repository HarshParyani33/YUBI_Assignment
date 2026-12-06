# VYSE

**VYSE — Multi-Agent Portfolio Management System**  
**Yubi Engineering Campus Challenge — Problem Statement 5**

VYSE is a full-stack TypeScript portfolio management platform and discrete-time financial simulator built on the MERN stack. It manages **50 segregated client accounts** over a **24-month simulated investment horizon** through six deterministic agents, enforcing client mandates structurally at execution time with **zero executed compliance breaches** and **zero unsuitable executed trades**.

> **Simulation Disclaimer:** All client mandates, asset prices, return series, macroeconomic regimes, compliance probes, trades, and analytics in VYSE are **100% synthetic**, generated deterministically from a seeded PRNG (`20260401`). Nothing in this repository uses live market feeds, external financial APIs, real client data, or constitutes investment advice.

---

## Problem Statement

Institutional asset management requires balancing continuous portfolio optimization against strict, heterogeneous client mandates—across capital preservation retirees, income-focused trusts, category-restricted mandates, and high-growth accounts—while withstanding interest-rate shocks, equity drawdowns, and volatility spikes without executing a single policy breach, overdraft, or duplicate order.

---

## Key Features

- **Six-Agent Deterministic Pipeline:** Strictly separates strategy proposal (`PortfolioManagerAgent`) from pre-trade validation (`RiskManagementAgent`, `ComplianceAgent`) and atomic ledger execution (`ExecutionAgent`).
- **50-Account Segregated Simulator:** Models 50 distinct client accounts (`$75,000`–`$4,800,000` initial capital) across 5 macro scenarios (`NORMAL`, `RISING_RATES`, `FALLING_EQUITIES`, `HIGH_VOLATILITY`, `MARKET_RECOVERY`) over 24 monthly ticks.
- **Non-Bypassable 16-Rule Compliance Gate:** Evaluates category bans, asset bans, single-asset and category concentration caps, minimum cash floors, risk/liquidity suitability, tenant isolation, overdraft/short-sale checks, and idempotency keys before execution.
- **Quantitative Allocation (`BASELINE` vs. `MVO`):** Compares risk-tier baseline rebalancing against an Exposure-Constrained Mean-Variance Optimizer with Ledoit-Wolf shrinkage covariance and water-filling constraint projection.
- **Authenticated Institutional Workspace:** Public overview (`/`) plus JWT + `HttpOnly` cookie authentication (`/login`, `/register`, `VYSE Demo` login) protecting 11 light/dark/system-themed workspace views built with `Manrope`, `IBM Plex Mono`, and Recharts.

---

## Six-Agent Architecture Overview

1. **Client Profiling Agent** — Validates mandate completeness, checks policy feasibility, and resolves effective risk ceilings.
2. **Market Analysis Agent** — Computes trailing 1M/3M/6M returns, annualized volatility, regularized covariance matrices, and macro regime classifications.
3. **Portfolio Manager Agent** — Evaluates rebalancing triggers and runs `BASELINE` or `MVO` optimization using `decimal.js`, emitting `SELL`-first then `BUY` proposals.
4. **Risk Management Agent** — Evaluates post-trade asset/category weights, HHI concentration, portfolio volatility, and maximum drawdown tolerances.
5. **Compliance Agent** — Enforces 16 deterministic rules, persisting `APPROVED` `ComplianceApproval` tokens or `ComplianceViolationAttempt` records.
6. **Execution Agent** — Independently verifies and atomically consumes `APPROVED` approvals (`APPROVED` -> `CONSUMED`) with optimistic `version` locking and ledger reconciliation.

See [AGENT_DESIGN.md](./AGENT_DESIGN.md) and [ARCHITECTURE.md](./ARCHITECTURE.md) for full details.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, TypeScript, Tailwind CSS v4, Recharts, React Router v7, Lucide Icons
- **Backend:** Node.js, Express, TypeScript, Mongoose, MongoDB (with optional `mongodb-memory-server` fallback), `decimal.js`, Zod
- **Security:** `jsonwebtoken` (`15m` access + `7d` rotating `HttpOnly` refresh cookies), `bcryptjs`, Helmet, CORS, `express-rate-limit`
- **Verification:** Vitest, Supertest, `fast-check`, Playwright (Chrome E2E)

---

## Synthetic Dataset & Compliance Guarantees

- **Dataset Scale:** 50 client accounts, 14 instruments across 6 asset categories (`GOVERNMENT_BONDS`, `CORPORATE_BONDS`, `EQUITY_FUNDS`, `LARGE_CAP_EQUITIES`, `GOLD`, `CASH_LIQUID`), 12M pre-simulation history + 24M correlated forward returns, and 7 adversarial compliance stress cases (`ADV-01`..`ADV-07`).
- **Deterministic Reproducibility:** Controlled by master seed `20260401` (`SeededRNG` + Cholesky-correlated shocks) with SHA-256 payload verification.
- **Core Compliance Invariants:**
  - `EXECUTED_COMPLIANCE_BREACHES = 0`
  - `UNSUITABLE_EXECUTED_TRADES = 0`
  - Rejected violation attempts (`ComplianceViolationAttempt`) are surfaced cleanly in Compliance Centre without blocking valid portfolio execution elsewhere.

---

## Setup & Running Locally

### Prerequisites
- Node.js 20+ (tested on Node 22/24) and npm
- MongoDB 7 (optional if using `USE_MEMORY_DB_FALLBACK=true` for local/demo runs)

### Installation & Local Development
1. Copy environment template and configure values (set `USE_MEMORY_DB_FALLBACK=true` if no local `mongod` is running):
   ```bash
   cp .env.example .env
   ```
2. Install dependencies and build:
   ```bash
   npm install
   npm run build
   ```
3. Start development servers (Vite on `http://localhost:5173`, Express API on `http://localhost:4000`):
   ```bash
   npm run dev
   ```
   Or start the production server serving both API and built client on `http://localhost:4000`:
   ```bash
   npm start
   ```

### Docker Compose
```bash
docker compose up --build
```
Starts `vyse-mongo` (MongoDB 7) and `vyse-app` on `http://localhost:4000` with healthcheck `/api/health`.

### VYSE Demo Credentials (Demonstration-Only)
Configured defaults in `.env.example` and `src/server/config/env.ts` (seeded automatically on startup and via `npm run seed`):
- **Email:** `demo@vyse.app`
- **Password:** `VYSE@Demo2026`
- Or click **"Try VYSE Demo Account"** on `/login` (or **"Explore VYSE"** on `/`).

---

## CLI Scripts & Verification Commands

All commands below map directly to `package.json`:

```bash
npm run dataset:generate # Export deterministic JSON dataset + SHA-256 checksum
npm run seed             # Populate MongoDB with 50 clients, 14 assets, and VYSE Demo user
npm run sim:run          # Run full 50-client 24-month simulation and verify 0 breaches
npm run sim:benchmark    # Run repeatable latency and BASELINE vs. MVO benchmark
npm run typecheck        # Run strict TypeScript checks (client + server)
npm run build            # Build Vite frontend and TypeScript backend to dist/
npm test                 # Run Vitest unit, property, compliance, concurrency, auth & API tests
npm run test:e2e         # Run Playwright browser E2E checks against built production app
```

---

## Documentation Index

- [SUBMISSION.md](./SUBMISSION.md) — Complete assignment evaluation report & requirement mapping
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System layers, routing, database isolation & JWT authentication
- [AGENT_DESIGN.md](./AGENT_DESIGN.md) — Six-agent contracts, inputs, outputs & determinism
- [COMPLIANCE_RULES.md](./COMPLIANCE_RULES.md) — 16 pre-trade rules and execution invariants
- [SIMULATION_METHODOLOGY.md](./SIMULATION_METHODOLOGY.md) — Cholesky market regimes, MVO math & metrics
- [DATASET_DOCUMENTATION.md](./DATASET_DOCUMENTATION.md) — Synthetic provenance, seeding & reproducibility guide
- [DATA_DICTIONARY.md](./DATA_DICTIONARY.md) — Field-level schema reference for clients, assets & cases
- [TESTING.md](./TESTING.md) — Automated suites, regression baseline & benchmark methodology
