# System Architecture — PortfoPilot

## 1. Layered Separation of Concerns

```text
Public Pages (/, /login, /register)     Protected App Shell (/app/*)
                 └──────────────┬──────────────┘
                          REST + JWT / HttpOnly Cookies
                                │
             Express + Helmet + Rate Limit + Zod Validation
                    ┌───────────┴───────────┐
           /api/auth, /api/user         /api/* (requireAuth)
                    │                       │
             AuthService            Simulation & Analytics
                    │                       │
                    │      ┌────────┬───────┴───┬──────────┐
                    │      ▼        ▼           ▼          ▼
                    │   Client   Market     Portfolio   RiskMgmt
                    │   Prof.    Anal.      Manager        │
                    │                           ▼          ▼
                    │                        ComplianceAgent (16 rules)
                    │                               │ (APPROVED only)
                    │                               ▼
                    │                        ExecutionAgent (atomic)
                    └───────────────┬───────────────┘
                                    ▼
                         MongoDB / Mongoose Models
```

## 2. Routing Architecture
- **Public:** `/` (Landing), `/login`, `/register`, `/api/health`, `/api/public/overview`, `/api/auth/*`.
- **Protected Frontend (`/app/*`):** `Overview`, `Clients`, `Clients/:clientId`, `Portfolios`, `Asset Universe`, `Market Simulation`, `Agent Activity`, `Risk Analysis`, `Compliance Centre`, `Transaction History`, `Performance Analytics`, `Settings`.
- **Protected Backend API:** `/api/dashboard`, `/api/clients`, `/api/clients/:clientId`, `/api/assets`, `/api/allocation`, `/api/allocation/proposals`, `/api/agents/activity`, `/api/risk`, `/api/compliance`, `/api/compliance/probe`, `/api/transactions`, `/api/simulation/*`, `/api/analytics`, `/api/dataset/provenance`, `/api/user/*`.

## 3. Data Model & Isolation (`src/server/db/models.ts`)
- **User Isolation:** `UserModel`, `RefreshTokenModel`, and `UserNoteModel` isolate personal preferences, watchlists, and analyst notes by `userId`.
- **Client Portfolio Isolation:** `ClientPolicyModel` and `PortfolioModel` are uniquely indexed by `clientId`.
- **Non-Bypassable Execution Boundary:** `ExecutionAgent` only executes orders backed by an unconsumed `APPROVED` `ComplianceApprovalModel` record, guarded by unique `idempotencyKey` indexes and optimistic `version` locking.
