# Existing Features Inventory — PortfoPilot (LOOP 1)

Inspected prior to redesign across `src/server/`, `src/shared/`, and `src/client/`.

## 1. Backend Domain & Multi-Agent Pipeline
- **Seeded Asset Universe (`src/server/modules/market/universe.ts`):** 14 instruments across 6 categories (`GOVERNMENT_BONDS`, `CORPORATE_BONDS`, `EQUITY_FUNDS`, `LARGE_CAP_EQUITIES`, `GOLD`, `CASH_LIQUID`) with 12-month pre-simulation history.
- **Correlated Market Generator (`src/server/modules/market/marketGenerator.ts`):** Cholesky-correlated category shocks + idiosyncratic shocks across 5 regimes (`NORMAL`, `RISING_RATES`, `FALLING_EQUITIES`, `HIGH_VOLATILITY`, `MARKET_RECOVERY`).
- **50-Client Generator (`src/server/modules/clients/clientGenerator.ts`):** `CLI-001`..`CLI-050` with distinct AUM (`$75k`–`$4.8M`), goals, risk tolerances, horizons, allowed/restricted categories, restricted assets, exposure caps, cash floors, drawdown tolerances, and rebalancing preferences.
- **6 Deterministic Agents (`src/server/modules/agents/`):**
  1. `ClientProfilingAgent` (`validatePolicy`)
  2. `MarketAnalysisAgent` (`analyze` — returns, vol, regularized covariance matrix, macro regime)
  3. `PortfolioManagerAgent` (`generateProposals` — `SELL`-first then `BUY` with `decimal.js`)
  4. `RiskManagementAgent` (`evaluate` — post-trade vol, HHI, drawdown checks)
  5. `ComplianceAgent` (`validateTrade` — 16 deterministic rules)
  6. `ExecutionAgent` (`executeApprovedTrade`, `executeApprovedBatch`, `recordApproval` — atomic approval consumption & optimistic `version` locking)
- **Allocation Engine (`src/server/modules/allocation/allocationEngine.ts`):** `BASELINE` strategic risk-tier weights and `MVO` exposure-constrained quadratic utility optimizer with iterative water-filling constraint projection.
- **Synthetic Data Generator (`src/server/modules/dataGenerator/syntheticDatasetGenerator.ts`):** Generates deterministic dataset JSON bundle (`SHA-256` verified) + 7 adversarial compliance scenarios.
- **Simulation & Analytics (`simulationService.ts`, `analyticsService.ts`):** 24-month discrete simulation, pause/resume/step/reset, independent post-trade compliance audit, 60/40 benchmark comparison, and Baseline vs MVO backtest.

## 2. Existing API Endpoints (`src/server/routes/api.ts`)
- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/assets`
- `GET /api/clients`
- `GET /api/clients/:clientId`
- `GET /api/allocation`
- `GET /api/agents/activity`
- `GET /api/compliance`
- `POST /api/compliance/probe`
- `GET /api/simulation/state`
- `POST /api/simulation/step`
- `POST /api/simulation/run`
- `POST /api/simulation/pause`
- `POST /api/simulation/resume`
- `POST /api/simulation/reset`
- `POST /api/simulation/strategy`
- `GET /api/analytics`
- `GET /api/dataset/provenance`

## 3. Database Models (`src/server/db/models.ts`)
- `AssetModel`, `ClientPolicyModel`, `PortfolioModel`, `ComplianceApprovalModel`, `ComplianceViolationAttemptModel`, `TransactionModel`, `AgentActivityModel`, `SimulationStateModel`, `AuditLogModel`, `MonthlySnapshotModel`.
