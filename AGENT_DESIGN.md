# Multi-Agent System Design — PortfoPilot

PortfoPilot implements six modular, deterministic TypeScript agents communicating via strongly-typed DTOs defined in `src/shared/types.ts`. No LLM is placed in the financial calculation or compliance decision path.

| Agent | Module | Inputs | Outputs | Deterministic Responsibility |
|---|---|---|---|---|
| **1. Client Profiling** | `clientProfilingAgent.ts` | `ClientProfile` | `ValidatedClientPolicy` | Validates policy completeness, detects overlapping allowed/restricted categories, checks budget feasibility (`sum(caps) + minCash >= 1.0`), maps `riskTolerance` to `effectiveMaxAssetRisk`. |
| **2. Market Analysis** | `marketAnalysisAgent.ts` | `AssetDefinition[]`, `month`, `scenario` | `MarketAnalysisOutput` | Computes 1M, 3M, 6M returns, realized annualized volatility, Ledoit-Wolf shrinkage covariance matrix, equity/rate/vol regime classification. |
| **3. Portfolio Manager** | `portfolioManagerAgent.ts` | `ValidatedClientPolicy`, `PortfolioDoc`, `MarketAnalysisOutput`, `strategy` | `PortfolioProposalBundle` | Evaluates rebalancing triggers (`THRESHOLD_3PCT`, `THRESHOLD_5PCT`, `MONTHLY`, `QUARTERLY`, `DE_RISK`), runs Baseline or MVO allocator, emits `SELL`-first then `BUY` `ProposedTrade[]`. |
| **4. Risk Management** | `riskManagementAgent.ts` | `ProposedTrade`, `ValidatedClientPolicy`, `PortfolioDoc`, `MarketAnalysisOutput` | `RiskEvaluationResult` | Computes post-trade asset/category weights, HHI concentration, portfolio volatility (`sqrt(w^T Sigma w)`), and drawdown breach gates. |
| **5. Compliance** | `complianceAgent.ts` | `ComplianceContext` | `ComplianceDecision` | Evaluates 16 deterministic rules covering mandates, suitability, exposure caps, cash floors, tenant isolation, policy validity, balances, Risk approval, and idempotency. |
| **6. Execution** | `executionAgent.ts` | `ProposedTrade`, `ComplianceDecision`, `PortfolioDoc` | `ExecutionReceipt` | Independently verifies persisted `APPROVED` approval, enforces idempotency & atomic balance updates, records transactions & audit logs. |
