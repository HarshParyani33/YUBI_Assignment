import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bot,
  ChevronDown,
  ChevronRight,
  Coins,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  PlayCircle,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from './ThemeSwitcher';
import { Badge } from './ui';

const NAV_GROUPS = [
  {
    group: 'Workspace',
    items: [
      { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/app/clients', label: 'Clients', icon: Users },
      { to: '/app/portfolios', label: 'Portfolios', icon: PieChart },
      { to: '/app/assets', label: 'Asset Universe', icon: Coins },
    ],
  },
  {
    group: 'Intelligence & Control',
    items: [
      { to: '/app/simulation', label: 'Market Simulation', icon: PlayCircle },
      { to: '/app/agents', label: 'Agent Activity', icon: Bot },
      { to: '/app/risk', label: 'Risk Analysis', icon: ShieldAlert },
      { to: '/app/compliance', label: 'Compliance Centre', icon: ShieldCheck },
    ],
  },
  {
    group: 'Records & Analytics',
    items: [
      { to: '/app/transactions', label: 'Transaction History', icon: FileSpreadsheet },
      { to: '/app/analytics', label: 'Performance Analytics', icon: BarChart3 },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: { match: RegExp; title: string; crumbs: { label: string; to?: string }[] }[] = [
  { match: /^\/app\/?$/, title: 'Executive Overview', crumbs: [{ label: 'Workspace' }, { label: 'Overview' }] },
  { match: /^\/app\/clients\/[^/]+$/, title: 'Client Portfolio Details', crumbs: [{ label: 'Clients', to: '/app/clients' }, { label: 'Client Profile' }] },
  { match: /^\/app\/clients$/, title: 'Client Directory', crumbs: [{ label: 'Workspace' }, { label: 'Clients' }] },
  { match: /^\/app\/portfolios$/, title: 'Portfolios & Rebalancing', crumbs: [{ label: 'Workspace' }, { label: 'Portfolios' }] },
  { match: /^\/app\/assets$/, title: 'Simulated Asset Universe', crumbs: [{ label: 'Workspace' }, { label: 'Asset Universe' }] },
  { match: /^\/app\/simulation$/, title: 'Market Simulation Control', crumbs: [{ label: 'Intelligence' }, { label: 'Market Simulation' }] },
  { match: /^\/app\/agents$/, title: 'Multi-Agent Activity Centre', crumbs: [{ label: 'Intelligence' }, { label: 'Agent Activity' }] },
  { match: /^\/app\/risk$/, title: 'Risk Analysis', crumbs: [{ label: 'Intelligence' }, { label: 'Risk Analysis' }] },
  { match: /^\/app\/compliance$/, title: 'Compliance Centre', crumbs: [{ label: 'Intelligence' }, { label: 'Compliance Centre' }] },
  { match: /^\/app\/transactions$/, title: 'Transaction History', crumbs: [{ label: 'Records' }, { label: 'Transaction History' }] },
  { match: /^\/app\/analytics$/, title: 'Performance Analytics', crumbs: [{ label: 'Records' }, { label: 'Performance Analytics' }] },
  { match: /^\/app\/settings$/, title: 'Account & Workspace Settings', crumbs: [{ label: 'Records' }, { label: 'Settings' }] },
];

export const Layout: React.FC<{
  simMeta?: {
    currentMonth: number;
    totalMonths: number;
    currentScenario: string;
    executedComplianceBreaches: number;
    strategy: string;
    status: string;
  };
}> = ({ simMeta }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const routeMeta =
    ROUTE_TITLES.find((r) => r.match.test(location.pathname)) ?? ROUTE_TITLES[0];

  const month = simMeta?.currentMonth ?? 0;
  const total = simMeta?.totalMonths ?? 24;
  const breaches = simMeta?.executedComplianceBreaches ?? 0;

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'
        } lg:static lg:flex w-64 border-r flex-col shrink-0`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        aria-label="Primary sidebar navigation"
      >
        <div className="h-16 px-5 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center border"
              style={{
                backgroundColor: 'var(--accent-tint)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-primary)',
              }}
            >
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[15px] font-bold tracking-tight">PortfoPilot</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Institutional MAS
              </div>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group}>
              <div
                className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {grp.group}
              </div>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-3 py-2 rounded-lg text-[14px] font-semibold transition-colors"
                      style={({ isActive }) => ({
                        backgroundColor: isActive ? 'var(--accent-tint)' : 'transparent',
                        color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      })}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            className="px-3 py-2 rounded-lg text-[13px] flex items-center justify-between font-semibold"
            style={{
              backgroundColor: breaches === 0 ? 'var(--status-success-bg)' : 'var(--status-error-bg)',
              color: breaches === 0 ? 'var(--status-success)' : 'var(--status-error)',
            }}
          >
            <span>Executed Breaches</span>
            <span className="font-mono-num">{breaches}</span>
          </div>
          <div className="text-[12px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
            Simulated environment. Synthetic data only.
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className="min-h-16 px-4 lg:px-8 py-2 border-b flex flex-wrap items-center justify-between gap-3 z-20"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg border"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                {routeMeta.crumbs.map((c, idx) => (
                  <React.Fragment key={c.label}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5" />}
                    {c.to ? (
                      <Link to={c.to} className="hover:underline">
                        {c.label}
                      </Link>
                    ) : (
                      <span>{c.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <div className="text-[16px] font-bold leading-tight">{routeMeta.title}</div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <div
              className="hidden md:flex items-center gap-2 px-3 h-9 rounded-lg border text-[13px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>Regime:</span>
              <span className="font-mono-num font-semibold">{simMeta?.currentScenario ?? 'NORMAL'}</span>
              <span className="mx-1" style={{ color: 'var(--border-strong)' }}>|</span>
              <span className="font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>
                M{month}/{total}
              </span>
            </div>

            <ThemeSwitcher compact />

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label="User profile menu"
                className="inline-flex items-center gap-2 px-3 h-9 rounded-lg border text-[13px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <User className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span className="hidden sm:inline max-w-[140px] truncate">
                  {user?.fullName ?? 'Account'}
                </span>
                {user?.role === 'DEMO' && <Badge tone="info">Demo</Badge>}
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {profileMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 rounded-xl border p-2 z-50"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    boxShadow: 'var(--shadow-md)',
                  }}
                >
                  <div className="px-3 py-2 border-b mb-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[14px] font-bold truncate">{user?.fullName}</div>
                    <div className="text-[12px] truncate" style={{ color: 'var(--text-secondary)' }}>
                      {user?.email}
                    </div>
                  </div>
                  <Link
                    to="/app/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold hover:opacity-80"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <Settings className="w-4 h-4" />
                    Settings & Watchlist
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold cursor-pointer text-left"
                    style={{ color: 'var(--status-error)' }}
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
