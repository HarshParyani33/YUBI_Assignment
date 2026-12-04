# Authentication & User Isolation Architecture — PortfoPilot

## 1. Overview
PortfoPilot implements stateful-backed JWT authentication with short-lived access tokens, `HttpOnly` refresh cookies, refresh-token rotation with reuse detection, bcrypt password hashing, Zod input validation, login/registration rate limiting, and strict server-side user data isolation.

## 2. Token & Cookie Architecture
- **Access Token (JWT, 15m):** Signed with `JWT_ACCESS_SECRET` (`env.ts`). Delivered in JSON responses and `pp_access` `HttpOnly` cookie, and attached via `Authorization: Bearer <token>` on API calls. Never embeds secrets in client code.
- **Refresh Token (JWT, 7d, `HttpOnly` cookie `pp_refresh`):** Scoped to `path: '/api/auth'`, `SameSite=Lax`, `Secure` over HTTPS. Hashed with SHA-256 and persisted in `RefreshTokenModel`.
- **Rotation & Reuse Detection (`AuthService.refresh`):** Each refresh revokes the presented token and issues a new token pair. Presenting an already-revoked refresh token immediately revokes all active refresh tokens for that user.
- **Session Bootstrap (`GET /api/auth/session`):** Idempotently verifies `pp_access` first without unnecessary token rotation, falling back to `pp_refresh` rotation when the access token expires. Marked `Cache-Control: no-store`.

## 3. Endpoints (`src/server/routes/authRoutes.ts` & `userRoutes.ts`)
- `POST /api/auth/register` — Zod-validated registration (`fullName`, `email`, `password`, `confirmPassword`), `409` on duplicate email, bcrypt hash (cost 10).
- `POST /api/auth/login` — Rate-limited credential login (`401` on invalid email/password).
- `POST /api/auth/demo` — Authenticates the seeded demonstration user (`DEMO` role).
- `POST /api/auth/refresh` — Rotates `pp_refresh` and issues a fresh access token.
- `POST /api/auth/logout` — Revokes refresh token in DB and clears auth cookies.
- `GET /api/auth/session` — Restores session cleanly across browser reloads.
- `GET /api/auth/me` — Protected profile endpoint (`requireAuth`).
- `GET /api/user/workspace`, `PATCH /api/user/preferences`, `POST/GET/DELETE /api/user/notes` — Strictly isolated by `req.user.sub` (`403 FORBIDDEN` on cross-user access attempts).

## 4. Seeded Demonstration Account
- **Email:** `demo@portfopilot.app`
- **Password:** `PortfoPilot@Demo2026`
- **Role:** `DEMO` (restricted demonstration role accessing only synthetic 50-client simulation data; seeded automatically via `npm run seed` and `SimulationService.ensureInitialized()`).
- **Notice:** Demonstration-only account; never use demo credentials in production deployments.
