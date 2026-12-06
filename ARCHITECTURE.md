# System Architecture — VYSE

## 1. Layered Separation of Concerns

```text
Public Pages (/, /login, /register)     Protected Workspace (/app/*)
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

- **Public Routes & Endpoints:** `/`, `/login`, `/register`, `/api/health`, `/api/public/overview`, `/api/auth/*`.
- **Protected Frontend Workspace (`/app/*`):** Executive Overview (`/app`), 50-Client Directory & Detail View (`/app/clients`, `/app/clients/:clientId`), Portfolios & Rebalancing (`/app/portfolios`), Asset Universe (`/app/assets`), Market Simulation Control (`/app/simulation`), Multi-Agent Activity Centre (`/app/agents`), Risk Analysis (`/app/risk`), Compliance Centre (`/app/compliance`), Transaction History (`/app/transactions`), Performance Analytics (`/app/analytics`), and Settings (`/app/settings`).
- **Protected Backend API:** `/api/dashboard`, `/api/clients`, `/api/clients/:clientId`, `/api/assets`, `/api/allocation`, `/api/allocation/proposals`, `/api/agents/activity`, `/api/risk`, `/api/compliance`, `/api/compliance/probe`, `/api/transactions`, `/api/simulation/*`, `/api/analytics`, `/api/dataset/provenance`, `/api/user/*`.

## 3. Data Model & Non-Bypassable Execution Boundary (`src/server/db/models.ts`)

- **Client Portfolio Isolation:** `ClientPolicyModel` and `PortfolioModel` are uniquely indexed by `clientId`.
- **Pre-Trade Execution Gate:** `ExecutionAgent` refuses any order lacking an unconsumed `APPROVED` `ComplianceApprovalModel` record matching `proposalId`, `idempotencyKey`, `clientId`, and `policyVersion`.
- **Concurrency & Idempotency:** Unique indexes on `idempotencyKey`, `proposalId`, and `transactionId` combine with atomic `findOneAndUpdate(..., { status: 'APPROVED' } -> 'CONSUMED')` transitions and optimistic `version` locking on `PortfolioModel`.

## 4. Authentication, Security & User Isolation

VYSE enforces stateful-backed JWT authentication and strict per-user data isolation (`src/server/routes/authRoutes.ts`, `userRoutes.ts`, `src/server/middleware/authMiddleware.ts`, `src/server/modules/auth/authService.ts`):

- **Access Token (JWT, `15m`):** Signed with `JWT_ACCESS_SECRET`, returned in JSON payloads and an `HttpOnly` cookie, and verified via `requireAuth` (`Authorization: Bearer <token>` or cookie).
- **Refresh Token Rotation & Reuse Detection (`7d`):** Delivered in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/auth` (`Secure` in HTTPS production), SHA-256 hashed and tracked in `RefreshTokenModel`. Presenting an already-revoked refresh token immediately revokes all active refresh tokens for that user.
- **Session Bootstrap (`GET /api/auth/session`):** Idempotently validates the access token first without unnecessary refresh rotation, rotating via refresh cookie only when needed (`Cache-Control: no-store`).
- **Credentials & Rate Limiting:** Zod schema validation, bcrypt password hashing (cost factor `10`), duplicate email conflict checks (`409`), and rate limiting on authentication routes.
- **Backward-Compatible Identifiers:** HTTP cookie names (`pp_access`, `pp_refresh`) and legacy theme fallback (`portfopilot_theme` -> `vyse_theme`) are preserved so existing browser sessions and preferences transition without breaking.
- **User Data Isolation:** `GET /api/user/workspace`, `PATCH /api/user/preferences`, and `/api/user/notes` strictly scope records by `req.user.sub`, returning `403 FORBIDDEN` on cross-user access attempts.
- **Seeded VYSE Demo Account:** `POST /api/auth/demo` authenticates the restricted `DEMO` role (`USR-DEMO-001`, default `demo@vyse.app` / `VYSE@Demo2026`), granting access exclusively to synthetic 50-client simulation data.
