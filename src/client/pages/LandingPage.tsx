import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card } from '../components/ui';

const HERO_PORTFOLIO_COMPARISON = [
  { profile: 'Conservative', Bonds: 60, Equities: 10, Gold: 10, Cash: 20 },
  { profile: 'Balanced', Bonds: 40, Equities: 40, Gold: 10, Cash: 10 },
  { profile: 'Aggressive', Bonds: 15, Equities: 72, Gold: 8, Cash: 5 },
  { profile: 'Restricted', Bonds: 45, Equities: 25, Gold: 15, Cash: 15 },
];

const EXAMPLE_PORTFOLIO = [
  { name: 'Shares (Equities)', amount: 30000, pct: '30%' },
  { name: 'Bonds (Fixed Income)', amount: 30000, pct: '30%' },
  { name: 'Gold (Inflation Hedge)', amount: 20000, pct: '20%' },
  { name: 'Cash (Liquidity Reserve)', amount: 20000, pct: '20%' },
];

const WORKFLOW_STEPS = [
  'Understand client preferences',
  'Analyze market conditions',
  'Review existing investments',
  'Generate investment proposals',
  'Evaluate investment risks',
  'Validate compliance rules',
  'Execute approved trades',
  'Monitor portfolio performance',
];

const SIX_AGENTS = [
  {
    name: 'Client Profiling Agent',
    role: 'Mandate & Policy Validator',
    desc: 'Understands each customer’s investment preferences, risk tolerance, cash floors, and restrictions — blocking invalid or conflicting policies.',
  },
  {
    name: 'Market Analysis Agent',
    role: 'Quantitative Market Monitor',
    desc: 'Monitors simulated investment prices, rolling returns, covariance matrices, and changing macro regimes.',
  },
  {
    name: 'Portfolio Manager Agent',
    role: 'Optimization & Allocation',
    desc: 'Decides how investments should be allocated using Baseline or Exposure-Constrained Mean-Variance models.',
  },
  {
    name: 'Risk Management Agent',
    role: 'Exposure & Drawdown Gate',
    desc: 'Checks whether proposed investments create excessive concentration, portfolio volatility, or drawdown breaches.',
  },
  {
    name: 'Compliance Agent',
    role: 'Deterministic Policy Firewall',
    desc: 'Checks every proposed investment against 16 customer-specific rules. Never overridable.',
  },
  {
    name: 'Execution Agent',
    role: 'Idempotent Ledger Engine',
    desc: 'Executes only transactions backed by a verified, unconsumed compliance approval record.',
  },
];

const TIMELINE_STAGES = [
  { phase: 'M0', title: 'Initial Investments', detail: '50 segregated accounts funded across distinct mandates and risk tiers.' },
  { phase: 'M1–M9', title: 'Changing Market Conditions', detail: 'Normal growth transitions into Rising Interest Rates, compressing bond duration.' },
  { phase: 'M10–M13', title: 'Investment Decisions & Drawdown Control', detail: 'Equity decline regime triggers defensive tilts and risk-gate blocks.' },
  { phase: 'M14–M17', title: 'Portfolio Rebalancing & High Volatility', detail: 'Threshold bands rebalance underweight assets within strict cash buffers.' },
  { phase: 'M18–M22', title: 'Risk Monitoring & Recovery', detail: 'Market recovery redeploys capital into eligible growth assets safely.' },
  { phase: 'M23–M24', title: 'Final Performance Evaluation', detail: 'Full 24-month attribution, Sharpe ratio, and zero-breach audit verification.' },
];

export const LandingPage: React.FC = () => {
  const { chartPalette } = useTheme();
  const { user, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [demoBusy, setDemoBusy] = useState(false);

  const handleExploreDemo = async () => {
    if (user) {
      navigate('/app');
      return;
    }
    setDemoBusy(true);
    try {
      await loginDemo();
      navigate('/app');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Public Top Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center border"
              style={{
                backgroundColor: 'var(--accent-tint)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-primary)',
              }}
            >
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[16px] font-bold tracking-tight">PortfoPilot</div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Autonomous Portfolio Platform
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[14px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
            <a href="#what-is-pm" className="hover:opacity-80">Basics</a>
            <a href="#how-it-works" className="hover:opacity-80">How It Works</a>
            <a href="#six-agents" className="hover:opacity-80">Six Agents</a>
            <a href="#compliance" className="hover:opacity-80">Compliance</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />
            {user ? (
              <Button size="sm" onClick={() => navigate('/app')}>
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">Sign In</Button>
                </Link>
                <Button size="sm" onClick={handleExploreDemo} disabled={demoBusy}>
                  {demoBusy ? 'Loading...' : 'Explore Demo'}
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1 — HERO */}
        <section className="py-14 lg:py-20 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <Badge tone="info">Yubi Engineering Challenge • Simulated Institutional Environment</Badge>
              <h1 className="text-[32px] sm:text-[42px] font-extrabold tracking-tight leading-[1.15]">
                Smarter Portfolio Management. Stronger Financial Discipline.
              </h1>
              <p className="text-[16px] sm:text-[17px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                An autonomous portfolio management platform that analyzes investments, manages client
                portfolios and enforces investment rules through intelligent, auditable decision-making.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={handleExploreDemo} disabled={demoBusy}>
                  {demoBusy ? 'Opening Demo...' : 'Explore PortfoPilot'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <a href="#how-it-works">
                  <Button variant="outline" size="lg">
                    Understand How It Works
                  </Button>
                </a>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <div className="font-mono-num text-[22px] font-semibold">50</div>
                  <div className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Distinct Client Mandates</div>
                </div>
                <div>
                  <div className="font-mono-num text-[22px] font-semibold">24 Mo</div>
                  <div className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Simulated Horizon</div>
                </div>
                <div>
                  <div className="font-mono-num text-[22px] font-semibold" style={{ color: 'var(--status-success)' }}>0</div>
                  <div className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Executed Breaches</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-[17px] font-bold">Target Asset Allocation by Client Mandate</h2>
                    <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                      Tailored asset mix across risk profiles and restriction boundaries (%)
                    </p>
                  </div>
                  <Badge tone="neutral">Synthetic Policy Model</Badge>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={HERO_PORTFOLIO_COMPARISON}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                      <XAxis dataKey="profile" stroke={chartPalette.axis} fontSize={13} />
                      <YAxis stroke={chartPalette.axis} fontSize={12} unit="%" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartPalette.tooltipBg,
                          border: `1px solid ${chartPalette.tooltipBorder}`,
                          color: chartPalette.tooltipText,
                          borderRadius: '8px',
                          fontSize: '13px',
                        }}
                      />
                      <Bar dataKey="Bonds" stackId="a" fill={chartPalette.primary} isAnimationActive={false} />
                      <Bar dataKey="Equities" stackId="a" fill={chartPalette.success} isAnimationActive={false} />
                      <Bar dataKey="Gold" stackId="a" fill={chartPalette.warning} isAnimationActive={false} />
                      <Bar dataKey="Cash" stackId="a" fill={chartPalette.secondary} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* SECTION 2 — WHAT IS PORTFOLIO MANAGEMENT? */}
        <section id="what-is-pm" className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-secondary)' }}>
                Fundamentals
              </div>
              <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                What is Portfolio Management?
              </h2>
              <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                A portfolio is a collection of investments held together to balance growth, income,
                and safety. Instead of placing all money in one asset, capital is thoughtfully spread
                across multiple asset classes.
              </p>
              <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Portfolio management means deciding where money should be invested, monitoring how
                those investments perform as markets shift, and adjusting holdings when necessary —
                without violating the investor’s personal rules.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {EXAMPLE_PORTFOLIO.map((item, idx) => (
                  <Card key={item.name} className="p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        {item.pct}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: chartPalette.series[idx] }}
                      />
                    </div>
                    <div className="font-mono-num text-[18px] font-semibold mt-1">
                      ₹{item.amount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[13px] mt-0.5">{item.name}</div>
                  </Card>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <Card className="p-6">
                <h3 className="text-[17px] font-bold mb-1">Example: ₹1,00,000 Diversified Portfolio</h3>
                <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>
                  Each bucket plays a distinct role: shares drive growth, bonds stabilize income, gold
                  hedges uncertainty, and cash preserves liquidity.
                </p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={EXAMPLE_PORTFOLIO}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {EXAMPLE_PORTFOLIO.map((_, i) => (
                          <Cell key={i} fill={chartPalette.series[i]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartPalette.tooltipBg,
                          border: `1px solid ${chartPalette.tooltipBorder}`,
                          color: chartPalette.tooltipText,
                          borderRadius: '8px',
                        }}
                        formatter={(v: any) => `₹${Number(v).toLocaleString('en-IN')}`}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* SECTION 3 — WHY DIFFERENT CLIENTS NEED DIFFERENT PORTFOLIOS */}
        <section className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                Why One Strategy Cannot Fit Every Investor
              </h2>
              <p className="text-[15px] mt-2" style={{ color: 'var(--text-secondary)' }}>
                Every customer enters with a different horizon, capital reserve, drawdown tolerance,
                and category restrictions. PortfoPilot stores and enforces each client’s mandate independently.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  title: 'Conservative Investor',
                  badge: 'Low Risk',
                  tone: 'info' as const,
                  desc: 'Prefers capital stability and lower-risk sovereign bonds or liquid instruments with strict limits on equity exposure.',
                },
                {
                  title: 'Balanced Investor',
                  badge: 'Moderate Risk',
                  tone: 'neutral' as const,
                  desc: 'Seeks steady compounding through a disciplined mix of fixed-income stability and diversified equity funds.',
                },
                {
                  title: 'Aggressive Investor',
                  badge: 'High Growth',
                  tone: 'success' as const,
                  desc: 'Accepts larger short-term fluctuations in pursuit of higher long-term growth across large-cap and emerging equities.',
                },
                {
                  title: 'Restricted Investor',
                  badge: 'Strict Exclusions',
                  tone: 'warning' as const,
                  desc: 'Bans specific asset categories or individual instruments, or mandates a mandatory minimum cash reserve at all times.',
                },
              ].map((card) => (
                <Card key={card.title} className="p-5 flex flex-col justify-between gap-3">
                  <div>
                    <Badge tone={card.tone}>{card.badge}</Badge>
                    <h3 className="text-[17px] font-bold mt-3">{card.title}</h3>
                    <p className="text-[14px] mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {card.desc}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4 — HOW PORTFOPILOT WORKS */}
        <section id="how-it-works" className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                How PortfoPilot Works End-to-End
              </h2>
              <p className="text-[15px] mt-2" style={{ color: 'var(--text-secondary)' }}>
                Every portfolio adjustment moves through an auditable eight-stage pipeline before a
                single unit is bought or sold.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((step, index) => (
                <Card key={step} className="p-4 flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-lg font-mono-num text-[14px] font-semibold flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-tint)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {index + 1}
                  </div>
                  <div className="text-[15px] font-semibold leading-snug pt-0.5">{step}</div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5 — INTRODUCE THE SIX AGENTS */}
        <section id="six-agents" className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                  Six Specialized Agents. Deterministic Execution.
                </h2>
                <p className="text-[15px] mt-2" style={{ color: 'var(--text-secondary)' }}>
                  Each agent owns a clear boundary. Financial arithmetic (decimal.js), risk limits,
                  and mandatory compliance enforcement are 100% deterministic and independently verified —
                  never delegated to an LLM.
                </p>
              </div>
              <Badge tone="success">Zero LLM Override on Compliance</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SIX_AGENTS.map((ag) => (
                <Card key={ag.name} className="p-5 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <Bot className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                    <h3 className="text-[17px] font-bold">{ag.name}</h3>
                  </div>
                  <div className="text-[13px] font-semibold" style={{ color: 'var(--accent-secondary)' }}>
                    {ag.role}
                  </div>
                  <p className="text-[14px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {ag.desc}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 6 — COMPLIANCE AND SAFETY */}
        <section id="compliance" className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <Badge tone="success">Architectural Safety Invariant</Badge>
              <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                Pre-Trade Compliance Firewall: Zero Executed Breaches
              </h2>
              <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                PortfoPilot distinguishes sharply between a <strong>rejected violation attempt</strong>{' '}
                (a proposed order caught and blocked before execution) and an{' '}
                <strong>executed compliance breach</strong> (an unauthorized order reaching a client ledger).
              </p>
              <ul className="space-y-2.5 text-[15px]">
                {[
                  'Every customer has an isolated investment policy enforced server-side.',
                  'Every proposed trade must pass 16 deterministic validation checks.',
                  'Restricted assets, excessive concentrations, and cash-floor breaches are rejected.',
                  'Insufficient funds prevent execution and duplicate keys block replay.',
                  'Every executed transaction links to a consumed Compliance Approval & audit record.',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-success)' }} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <Card className="p-5">
                <div className="flex items-center gap-3 mb-2">
                  <ShieldAlert className="w-5 h-5" style={{ color: 'var(--status-warning)' }} />
                  <h3 className="text-[17px] font-bold">Rejected Trade Attempt</h3>
                </div>
                <p className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                  Logged transparently in the Compliance Centre with exact rule codes (e.g.{' '}
                  <span className="font-mono-num">RULE_01_RESTRICTED_CATEGORY</span>) and blocked
                  before touching client cash or holdings.
                </p>
              </Card>
              <Card className="p-5 border-2" style={{ borderColor: 'var(--status-success)' }}>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5" style={{ color: 'var(--status-success)' }} />
                    <h3 className="text-[17px] font-bold">Executed Compliance Breaches</h3>
                  </div>
                  <span className="font-mono-num text-[22px] font-bold" style={{ color: 'var(--status-success)' }}>
                    0
                  </span>
                </div>
                <p className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                  The Execution Engine independently refuses any trade lacking a fresh, unconsumed
                  approval record matching the client ID and policy version.
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* SECTION 7 — SIMULATED TWO-YEAR INVESTMENT JOURNEY */}
        <section className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
                  Simulated Two-Year Investment Journey
                </h2>
                <p className="text-[15px] mt-2" style={{ color: 'var(--text-secondary)' }}>
                  Manage 50 simulated client accounts continuously across 24 monthly periods under
                  five reproducible market regimes. All figures use synthetic simulation data only —
                  no live funds or real trading occur.
                </p>
              </div>
              <Badge tone="warning">Synthetic Seeded Dataset</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {TIMELINE_STAGES.map((st) => (
                <Card key={st.phase} className="p-5">
                  <div className="flex items-center gap-2 text-[13px] font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    <CalendarClock className="w-4 h-4" />
                    {st.phase}
                  </div>
                  <h3 className="text-[17px] font-bold mt-2">{st.title}</h3>
                  <p className="text-[14px] mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                    {st.detail}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 8 — PRODUCT CAPABILITIES */}
        <section className="py-14 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight">
              Institutional Platform Capabilities
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { icon: Users, title: 'Multi-Client Portfolio Management', text: '50 segregated accounts with individualized investment policies.' },
                { icon: Layers, title: 'Investment Allocation', text: 'Baseline strategic weights and exposure-constrained MVO optimization.' },
                { icon: TrendingUp, title: 'Market Simulation', text: 'Correlated 24-month return paths across 5 macroeconomic scenarios.' },
                { icon: ShieldAlert, title: 'Risk Assessment', text: 'Covariance volatility estimation, HHI concentration, and drawdown gates.' },
                { icon: Bot, title: 'Multi-Agent Orchestration', text: 'Six modular agents with real backend execution telemetry.' },
                { icon: ShieldCheck, title: 'Compliance Validation', text: '16 deterministic pre-trade rules preventing unsuitable trades.' },
                { icon: Lock, title: 'Transaction Management', text: 'Idempotent order execution with optimistic version concurrency.' },
                { icon: BarChart3, title: 'Portfolio Performance Analytics', text: 'Sharpe ratio, max drawdown, annualized return, and 60/40 benchmark.' },
                { icon: FileCheck2, title: 'Audit Trails', text: 'Cent-level cash & 6-decimal holding reconciliation across every ledger entry.' },
              ].map((cap) => {
                const Icon = cap.icon;
                return (
                  <Card key={cap.title} className="p-5 flex items-start gap-3.5">
                    <Icon className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
                    <div>
                      <h3 className="text-[16px] font-bold">{cap.title}</h3>
                      <p className="text-[14px] mt-1" style={{ color: 'var(--text-secondary)' }}>{cap.text}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 9 — CALL TO ACTION */}
        <section className="py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <h2 className="text-[28px] sm:text-[34px] font-bold tracking-tight">
              See intelligent investment management in action.
            </h2>
            <p className="text-[16px]" style={{ color: 'var(--text-secondary)' }}>
              Launch the interactive demonstration workspace with all 50 simulated accounts, or create
              an isolated analyst account to explore the 24-month simulation.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button size="lg" onClick={handleExploreDemo} disabled={demoBusy}>
                {demoBusy ? 'Launching Demo...' : 'Explore Demo'}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Link to="/login">
                <Button variant="outline" size="lg">Sign In</Button>
              </Link>
              <Link to="/register">
                <Button variant="secondary" size="lg">Create Account</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 10 — FOOTER */}
      <footer className="border-t py-10" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-[14px]">
          <div className="space-y-2">
            <div className="font-bold text-[16px]">PortfoPilot</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              Autonomous Multi-Agent Portfolio Management System built for Yubi Problem Statement 5.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-semibold">Platform</div>
            <div className="flex flex-col gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <a href="#what-is-pm">Platform Features</a>
              <a href="#how-it-works">How It Works</a>
              <a href="#six-agents">Agent Architecture</a>
              <a href="#compliance">Compliance</a>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-semibold">Access & Docs</div>
            <div className="flex flex-col gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
              <a href="#compliance">Documentation & Rules</a>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-semibold">Simulation Disclaimer</div>
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Synthetic demonstration environment only. Market prices, returns, and transactions are
              simulated from a deterministic seed and do not constitute investment advice or execute
              real financial orders.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
