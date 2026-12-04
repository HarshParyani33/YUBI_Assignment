# Financial & Compliance Baseline — PortfoPilot (Pre-Redesign)

Recorded during **LOOP 1** immediately before UI/auth redesign modifications. All investment, risk, compliance, and execution algorithms must preserve these exact deterministic outputs.

## 1. Baseline 24-Month Simulation Output (`npm run sim:run`, Seed `20260401`, Strategy `MVO`)
- **Clients Simulated:** `50`
- **Months Completed:** `24`
- **Initial Aggregate AUM:** `$40,206,000.00`
- **Final Aggregate AUM:** `$48,426,355.59`
- **Total Return:** `20.45%`
- **Annualized Return:** `9.75%`
- **Sharpe Ratio (Rf = 4.0%):** `0.954`
- **Max Drawdown:** `3.88%`
- **Total Compliance Checks:** `4,157`
- **Approved & Executed Trades:** `4,082`
- **Rejected Violation Attempts:** `75`
- **Executed Compliance Breaches:** `0` (`EXECUTED_COMPLIANCE_BREACHES=0`)
- **Unsuitable Executed Trades:** `0` (`UNSUITABLE_EXECUTED_TRADES=0`)

## 2. Deterministic Dataset Checksum (`npm run dataset:generate`, Seed `20260401`)
- **SHA-256:** `14a3d5cc5d20af4255f7a679f8f3a145698046b88b945a287b7da567bf6c2f96`

## 3. Baseline Automated Test Suite (`npm test`)
- **Test Files:** `6 passed (6)`
- **Tests:** `27 passed (27)`
  - `tests/compliance/complianceGate.test.ts`: 9/9 passed
  - `tests/compliance/adversarialDataset.test.ts`: 2/2 passed
  - `tests/concurrency/concurrency.test.ts`: 4/4 passed
  - `tests/unit/domain.test.ts`: 6/6 passed
  - `tests/simulation/fullSimulation.test.ts`: 2/2 passed
  - `tests/integration/api.test.ts`: 4/4 passed
