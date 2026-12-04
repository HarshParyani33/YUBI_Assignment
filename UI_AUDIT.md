# UI & UX Audit — PortfoPilot (Pre-Redesign Baseline)

Conducted during **LOOP 1** on the existing codebase (`src/client/` and `index.html`).

## 1. Visual Identity & Theme Deficiencies
- **Forced Dark-Only Layout:** `index.html` hardcodes `<html class="dark">` and `bg-[#070B14]`; no light mode, system preference detection, or CSS design token system exists.
- **Hardcoded Hex Colors:** Components hardcode `#070B14`, `#0B1120`, `#0E1525`, and `slate-*` / `sky-*` Tailwind utilities directly in JSX instead of semantic CSS tokens.
- **Typography Scale & Font Choice:** Currently uses `Inter` and `JetBrains Mono` with widespread tiny labels (`text-[10px]`, `text-[11px]`, `text-xs`) for primary data and headings (`text-xl`). Target redesign specifies **Manrope** + **IBM Plex Mono** with a clear hierarchy (`28–36px` main headings, `20–24px` section headings, `16–18px` card headings, `15–16px` body, `13–14px` secondary labels).

## 2. Information Architecture & Product Entry Gaps
- **No Public Landing Page:** `/` immediately renders `ExecutiveDashboard`, exposing simulation internals to unauthenticated visitors without explaining portfolio management, the 6-agent pipeline, or compliance safety.
- **No Authentication or User Isolation:** No `/login`, `/register`, JWT access/refresh tokens, cookie session handling, demo login button, user profile menu, or protected route gating exist.
- **Missing Dedicated Views in Navigation:** Existing sidebar has 7 links (`/`, `/clients`, `/allocation`, `/agents`, `/compliance`, `/simulation`, `/analytics`), lacking dedicated routes/pages for:
  - Asset Universe (`/app/assets`)
  - Risk Analysis (`/app/risk`)
  - Transaction History (`/app/transactions`)
  - User Settings & Preferences (`/app/settings`)

## 3. Component & Usability Audit
- **No Shared Design System Library:** Buttons, inputs, selects, metric cards, status badges, tables, dialogs, empty states, loading states, and error states are duplicated inline across pages.
- **Visual Hierarchy on Dashboard:** KPI cards and status strips have uniform visual weight. Needs clear hero AUM/performance hierarchy, client distribution by risk category chart, recent transactions list, and prominent compliance alerts.
- **Mobile & Responsive Table Handling:** Tables rely solely on horizontal `overflow-x-auto` with small `text-xs` cells rather than adaptive responsive layouts/cards on `390px` mobile and `768px` tablet viewports.
- **Accessibility Gaps:** Missing explicit skip-to-content / landmark labels, focus-ring tokens, ARIA labels on icon buttons/theme switchers, and confirmation modal before destructive simulation reset (`SimulationControl.tsx` resets immediately on click).
