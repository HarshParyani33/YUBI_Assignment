# PortfoPilot — Autonomous Multi-Agent Portfolio Management System

**Yubi Engineering Campus Challenge — Problem Statement 5**

PortfoPilot is a full-stack MERN + TypeScript portfolio management platform and discrete-time simulator managing **50 segregated client accounts** across a **simulated 24-month investment horizon** with **zero executed compliance breaches** and **zero unsuitable executed trades**.

> **Simulation Disclaimer:** All asset prices, historical return series, market scenarios, client mandates, transactions, and analytics figures in PortfoPilot are synthetically generated from a deterministic PRNG seed (`20260401`). They do not represent live financial feeds, real customer money, or investment advice.

## Key Features

- **Public Landing Page (`/`):** Accessible without authentication; explains portfolio management fundamentals (including a ₹1,00,000 diversified portfolio example), investor archetypes, the 8-stage workflow, all 6 agents, compliance vs. rejected-attempt safety, and the 24-month simulated journey.
- **JWT Authentication & User Isolation (`/login`, `/register`):** Bcrypt password hashing, short-lived JWT access tokens, `HttpOnly` rotating refresh cookies, login/register rate limiting, one-click **"Try Demo Account"**, and strict `userId` isolation on personal watchlists and private analyst notes.
- **Global Light / Dark / System Theme:** `Manrope` + `IBM Plex Mono` typography, semantic CSS design tokens (`#F3F5F8` / `#FFFFFF` / `#243B63` light; `#141B29` / `#1C2637` / `#8DADEB` dark), pre-hydration anti-flash theme script, and theme-aware Recharts palettes.
- **11 Authenticated Workspace Views (`/app/*`):** Overview, Clients (50-account directory + Client Details with plain-English restrictions & live Compliance Probe), Portfolios & Rebalancing, Asset Universe, Market Simulation Control (with confirmation warning on Reset), Multi-Agent Activity Centre, Risk Analysis, Compliance Centre (filters by client/rule/severity/status/month), Transaction History, Performance Analytics, and Settings.
- **6 Modular Deterministic Agents:** Client Profiling, Market Analysis, Portfolio Manager (`BASELINE` + exposure-constrained `MVO`), Risk Management, Compliance (16 deterministic rules), and Execution (atomic approval consumption & optimistic `version` locking).

## Quick Start

### Option A: Docker Compose
```bash
docker compose up --build
```
Open `http://localhost:4000`.

### Option B: Local Development
Copy `.env.example` to `.env` (set `USE_MEMORY_DB_FALLBACK=true` if no local `mongod` or Atlas URI is configured):
```bash
npm install
npm run build
npm run dev
```
- Frontend dev server: `http://localhost:5173`
- Backend API server: `http://localhost:4000`

### Demo Credentials (Demonstration-Only)
- **Email:** `demo@portfopilot.app`
- **Password:** `PortfoPilot@Demo2026`
- Or click **"Try Demo Account"** on `/login` (or **"Explore Demo"** on `/`).

### CLI Scripts & Verification
```bash
npm run dataset:generate # Export deterministic JSON dataset + SHA-256 checksum
npm run seed             # Seed MongoDB with 50 clients, 14 assets, and demo user
npm run sim:run          # Run 50-client 24-month simulation & verify 0 breaches
npm run sim:benchmark    # Run repeatable performance & strategy comparison benchmark
npm run typecheck        # TypeScript strict check (client + server)
npm test                 # Vitest unit, property, compliance, concurrency, auth & API tests
npm run test:e2e         # Playwright browser E2E & visual QA screenshots
```

## Documentation Index

- [UI_DESIGN_SYSTEM.md](./UI_DESIGN_SYSTEM.md) — Semantic tokens, typography, theme switcher & UI components
- [AUTHENTICATION.md](./AUTHENTICATION.md) — JWT, HttpOnly cookies, demo role & user isolation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Layered system, API routes & database architecture
- [AGENT_DESIGN.md](./AGENT_DESIGN.md) — 6-agent deterministic pipeline
- [COMPLIANCE_RULES.md](./COMPLIANCE_RULES.md) — 16 pre-trade compliance rules
- [SIMULATION_METHODOLOGY.md](./SIMULATION_METHODOLOGY.md) — Market generator, scenarios & MVO math
- [DATA_DICTIONARY.md](./DATA_DICTIONARY.md) & [DATASET_DOCUMENTATION.md](./DATASET_DOCUMENTATION.md)
- [TESTING.md](./TESTING.md) — Automated suites, regression comparison & benchmarks
- [UI_AUDIT.md](./UI_AUDIT.md), [REDESIGN_PLAN.md](./REDESIGN_PLAN.md), [EXISTING_FEATURES.md](./EXISTING_FEATURES.md), [FINANCIAL_BASELINE.md](./FINANCIAL_BASELINE.md)
