# Simulation & Quantitative Methodology — PortfoPilot

> **Disclaimer:** All prices, returns, volatilities, and scenarios are synthetic outputs of a seeded simulation engine and do not use live financial feeds or constitute investment advice.

## 1. Seeded Asset Universe & Correlated Return Generation

- **14 Simulated Instruments** across 6 asset classes: Government Bonds (`UST5Y`, `UST10Y`), Corporate Bonds (`IGCORP`, `CRDYLD`), Equity Funds (`BROADEQ`, `GLBDIV`, `EMGRW`), Large-Cap Equities (`SIMTECH`, `SIMHLTH`, `SIMFIN`), Gold (`SIMGLD`, `SOVGLD`), and Cash/Liquid (`TBILL90`, `LIQPLUS`).
- **Pre-Simulation History:** Generates 12 months (`M-11..M0`) of historical returns anchored at each asset's `initialPrice` at `M0`.
- **Correlated Price Paths:** Monthly shocks use a Cholesky decomposition (`CATEGORY_CHOLESKY`) of a 6×6 positive-definite category correlation matrix combined with an idiosyncratic asset factor (`0.84 * catFactor + 0.5426 * idio`) driven by `SeededRNG` keyed deterministically by `(seed, month)`.

## 2. 24-Month Macroeconomic Scenario Schedule

1. **Months 1–5 (`NORMAL`):** Baseline growth and normal dispersion.
2. **Months 6–9 (`RISING_RATES`):** Sovereign/credit duration pressure, higher liquid yields, elevated rate volatility.
3. **Months 10–13 (`FALLING_EQUITIES`):** Equity drawdown (`-3.2%` to `-3.6%`/mo drift adj.), higher equity vol, flight-to-safety in sovereigns & gold.
4. **Months 14–17 (`HIGH_VOLATILITY`):** Stressed bidirectional vol (`2.1x–2.2x` equity volatility).
5. **Months 18–22 (`MARKET_RECOVERY`):** Post-stress equity & credit rebound.
6. **Months 23–24 (`NORMAL`):** Return to baseline regime.

## 3. Allocation Strategies & Optimization

- **Baseline (`BASELINE`):** Deterministic strategic category weights calibrated by `riskTolerance` (`LOW`, `MODERATE`, `HIGH`) and `investmentHorizonYears`, filtered to eligible assets and projected onto constraints.
- **Improved (`MVO`):** Exposure-Constrained Mean-Variance utility maximization (`max w^T mu - (lambda/2) w^T Sigma w`) via 60-step projected gradient ascent with water-filling constraint projection (`0 <= w_i <= maxExposurePerAsset`, category caps, and cash reserve floor + regime defensive cushion). Expected returns blend 75% structural equilibrium with 25% damped 6M signal plus regime tilts; covariance uses 15% diagonal shrinkage (`MarketAnalysisAgent`). Historical returns are never assumed to guarantee future performance.

## 4. Performance Metrics & Risk-Free Rate

- **Risk-Free Rate:** `4.00%` annual (`RISK_FREE_RATE_ANNUAL=0.04`).
- **Annualized Return:** Geometric `(Final / Initial)^(12 / N) - 1`.
- **Annualized Volatility:** `sampleStd(monthlyReturns) * sqrt(12)`.
- **Sharpe Ratio:** `(AnnualizedReturn - RiskFreeRate) / AnnualizedVolatility`.
- **Transaction Costs:** `0–15 bps` per instrument computed in `decimal.js`.
