# UI Design System — PortfoPilot

## 1. Visual Identity & Aesthetic Principles
PortfoPilot uses a calm, analytical wealth-management visual language engineered for institutional readability across light and dark environments:
- **No glowing cards, neon accents, excessive gradients, or overcrowded tables.**
- **Default Theme:** Light Mode (`#F3F5F8` canvas, `#FFFFFF` surfaces, `#202A3A` primary text, `#243B63` primary accent).
- **Dark Mode:** Deep slate-navy (`#141B29` canvas, `#1C2637` surfaces, `#EAF0FC` primary text, `#8DADEB` primary accent).
- **System Preference:** Supported via `prefers-color-scheme` media listener and persisted in `localStorage('portfopilot_theme')` + `UserModel.themePreference`.
- **Anti-Flash Pre-Hydration:** Inline `<script>` in [index.html](file:///h:/YUBI/index.html) resolves `data-theme` on `<html>` before React mounts.

## 2. Semantic Design Tokens (`src/client/index.css`)

| Token | Light Mode | Dark Mode | Purpose |
|---|---|---|---|
| `--bg-canvas` | `#F3F5F8` | `#141B29` | Main viewport background |
| `--bg-surface` | `#FFFFFF` | `#1C2637` | Cards, panels, sidebar, header |
| `--bg-subtle` | `#EAEFF5` | `#232F44` | Secondary panels, table headers, badges |
| `--text-primary` | `#202A3A` | `#EAF0FC` | Headings, table figures, body |
| `--text-secondary` | `#68758A` | `#AAB8D0` | Subtitles, metadata labels |
| `--accent-primary` | `#243B63` | `#8DADEB` | Primary actions, active nav, links |
| `--accent-secondary` | `#7188B7` | `#7188B7` | Secondary chart series, section tags |
| `--accent-highlight` | `#8DADEB` | `#8DADEB` | Focus rings, area chart fills |
| `--border-subtle` | `#DCE2EC` | `#2B3951` | Hairline card & table dividers |
| `--status-success` | `#157F4E` | `#34D399` | Approved orders, zero breaches |
| `--status-warning` | `#A8640A` | `#FBBF24` | Blocked attempts, drift alerts |
| `--status-error` | `#B33A3A` | `#F87171` | Policy violations, drawdown alerts |

## 3. Typography Scale
- **UI & Headings:** `Manrope`
- **Financial Values, Client IDs & Metrics:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`)
- **Scale:**
  - Page Headings: `28–32px` bold
  - Section Headings: `20–24px` bold
  - Card Headings: `16–18px` bold
  - Body Copy: `15–16px`
  - Labels & Table Metadata: `13–14px`

## 4. Reusable Component Library (`src/client/components/ui/index.tsx`)
- `Card`, `PageHeader`, `Button` (`primary`, `secondary`, `outline`, `ghost`, `danger`), `Input`, `Select`, `Badge` (`success`, `warning`, `error`, `info`, `neutral`), `MetricCard` (with `featured` hierarchy), `Dialog` (modal with Escape key handling), `EmptyState`, `LoadingSkeleton`, `StatusBanner`.
- `ThemeSwitcher` (`src/client/components/ThemeSwitcher.tsx`): Light / Dark / System selector synced to user preferences and Recharts `chartPalette`.

## 5. Responsive Breakpoints & Accessibility
- **Desktop (`1440px`) & Laptop (`1280px`):** Persistent `256px` left sidebar + multi-column KPI/chart grids.
- **Tablet (`768px`) & Mobile (`390px`):** Collapsible navigation drawer (`hidden lg:flex` when closed), stacked single-column charts, and dedicated mobile card layout on the 50-client directory (`md:hidden`).
- Visible `:focus-visible` focus rings (`--focus-ring`), semantic ARIA landmarks, explicit `aria-label` on icon buttons, and accessible contrast ratios in both modes.
