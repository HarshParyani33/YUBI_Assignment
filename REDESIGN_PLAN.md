# PortfoPilot Redesign & Authentication Plan (LOOP 1)

## 1. Visual Identity & Token Architecture
- **Fonts:** Load `Manrope` (weights 400–800) and `IBM Plex Mono` (weights 400–600) in `index.html`.
- **Theme System (`light` | `dark` | `system`):**
  - Default to **Light Mode** (`#F3F5F8` background, `#FFFFFF` surfaces, `#202A3A` primary text, `#68758A` secondary text, `#243B63` primary accent, `#7188B7` secondary accent, `#8DADEB` highlight).
  - **Dark Mode** (`#141B29` background, `#1C2637` surfaces, `#EAF0FC` primary text, `#AAB8D0` secondary text, `#8DADEB` primary accent, `#7188B7` secondary accent).
  - Pre-hydration inline script in `index.html` reads `localStorage('portfopilot_theme')` to eliminate flash of wrong theme (FOUC).
  - Reactive theme context updates Recharts axis, grid, and tooltip tokens dynamically.

## 2. Routing & Information Architecture
- **Public Routes:**
  - `/` — Complete 10-section Public Landing Page (Hero with custom multi-portfolio SVG/Recharts visualization, What Is Portfolio Management with ₹30k/₹30k/₹20k/₹20k example, Client Archetypes, Workflow, Six Agents, Compliance & Safety, 24M Timeline, Capabilities, CTA, Footer).
  - `/login` — Email/password, show/hide toggle, "Try Demo Account" one-click button, forgot-password guidance, link to `/register`.
  - `/register` — Full name, email, password, confirm password -> redirect to `/app`.
- **Authenticated Workspace (`/app/*` protected via `ProtectedRoute`):**
  - `/app` — Overview (Redesigned Executive Dashboard)
  - `/app/clients` — Clients (50-client directory with search, risk/status filters, sorting, mobile cards)
  - `/app/clients/:clientId` — Client Details (Mandate in plain English, holdings, cash, performance, risk, compliance probe, transactions)
  - `/app/portfolios` — Portfolios & Rebalancing (Allocation target vs actual, drift, proposed vs executed trades, cost estimates)
  - `/app/assets` — Asset Universe (14 instruments across 6 categories, historical sparklines/charts, eligibility, fees)
  - `/app/simulation` — Market Simulation Control (Start/Pause/Resume/Step/Run 24M, confirmation modal on Reset, monthly timeline)
  - `/app/agents` — Agent Activity Centre (Interactive monitoring of all 6 agents, deterministic vs non-LLM explanation, expandable input/output/reason inspector)
  - `/app/risk` — Risk Analysis (Portfolio volatility, HHI concentration, drawdown vs tolerance across 50 clients, regime stress metrics)
  - `/app/compliance` — Compliance Centre (Filters by client/violation type/severity/status/month, rejected trade inspector, separate violation attempts vs 0 executed breaches)
  - `/app/transactions` — Transaction History (Searchable, filterable ledger of all executed orders with approval linkage)
  - `/app/analytics` — Performance Analytics (Returns, annualized returns, Sharpe, max drawdown, 60/40 benchmark, Baseline vs MVO, documented assumptions)
  - `/app/settings` — Settings (User profile, theme preference, personal saved watchlists/notes isolated per authenticated user, security/session management)

## 3. JWT Authentication & User Data Isolation
- **Dependencies:** Install `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit` (and `@types/*`).
- **Models:** `UserModel` (`userId`, `fullName`, `email`, `passwordHash`, `role`: `'DEMO' | 'USER'`, `themePreference`, `savedWatchlistClientIds`, `notes`), `RefreshTokenModel` (hashed token, `userId`, `expiresAt`, `revokedAt`).
- **Security:** `bcrypt` hashing (cost 10), short-lived JWT access token (`15m`), `HttpOnly` refresh token cookie (`7d`) with rotation & revocation on logout/refresh, Zod validation, `express-rate-limit` on `/api/auth/login` and `/api/auth/register`, strict `requireAuth` middleware on all `/api/*` workspace routes, and server-side `userId` isolation on `/api/user/*` endpoints.
- **Demo Seeding:** `seedDatabase.ts` and `SimulationService.ensureInitialized()` seed `demo@portfopilot.app` (`PortfoPilot@Demo2026`, role `'DEMO'`).
