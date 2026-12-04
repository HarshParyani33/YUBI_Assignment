import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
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
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Play,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, formatPct, formatUsd } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  StatusBanner,
} from '../components/ui';

export const ExecutiveDashboard: React.FC<{ onSimUpdate?: () => void }> = ({ onSimUpdate }) => {
  const { chartPalette } = useTheme();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setError(null);
      const res = await api.getDashboard();
      setData(res);
      onSimUpdate?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to load executive dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleQuickStep = async () => {
    setRunning(true);
    try {
      await api.stepSimulation();
      await load();
    } finally {
      setRunning(false);
    }
  };

  const handleRun24 = async () => {
    setRunning(true);
    try {
      await api.runSimulation();
      await load();
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !data) {
    return <StatusBanner tone="error" title="Dashboard Unavailable" message={error ?? 'No data'} />;
  }

  const aumChart = (data.snapshots ?? []).map((s: any) => ({
    month: `M${s.month}`,
    aum: Number(s.totalAum),
    cash: Number(s.totalCash),
  }));

  const latestSnap = data.snapshots?.[data.snapshots.length - 1];
  const latestAlloc = latestSnap
    ? Object.entries(latestSnap.categoryAllocation ?? {})
        .map(([name, value]) => ({ name: name.replace(/_/g, ' '), value: Number(value) }))
        .filter((x) => x.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Dashboard"
        subtitle="Real-time institutional oversight across 50 segregated client portfolios and 6 deterministic agents."
        actions={
          <>
            <Button
              variant="outline"
              onClick={handleQuickStep}
              disabled={running || data.currentMonth >= data.totalMonths}
            >
              Advance +1 Month
            </Button>
            <Button
              onClick={handleRun24}
              disabled={running || data.currentMonth >= data.totalMonths}
            >
              <Play className="w-4 h-4" />
              {running
                ? 'Simulating...'
                : data.currentMonth >= data.totalMonths
                  ? '24M Complete'
                  : 'Run Full 24M'}
            </Button>
          </>
        }
      />

      {/* Primary KPI Hierarchy */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5">
          <MetricCard
            featured
            label="Total Assets Under Management (Simulated)"
            value={formatUsd(data.totalCurrentAum)}
            subtext={`Initial Capital: ${formatUsd(data.totalInitialAum)} • Cash Reserve: ${formatUsd(data.totalCash)}`}
            tone="accent"
            icon={<TrendingUp className="w-5 h-5" />}
          />
        </div>
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard
            label="Overall Simulated Return"
            value={formatPct(data.overallReturnPct)}
            subtext={`Month ${data.currentMonth} / ${data.totalMonths} (${data.currentScenario})`}
            tone={data.overallReturnPct >= 0 ? 'success' : 'error'}
            icon={<ArrowUpRight className="w-5 h-5" />}
          />
          <MetricCard
            label="Active Client Accounts"
            value={`${data.activePortfolios} / ${data.totalClients}`}
            subtext={`Strategy: ${data.strategy}`}
            icon={<Users className="w-5 h-5" />}
          />
          <MetricCard
            label="Executed Breaches"
            value={data.executedComplianceBreaches}
            subtext={`Unsuitable executed: ${data.unsuitableExecutedTrades}`}
            tone={data.executedComplianceBreaches === 0 ? 'success' : 'error'}
            icon={<ShieldCheck className="w-5 h-5" />}
          />
        </div>
      </div>

      {/* Order & Compliance Pipeline Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Pending Trade Proposals"
          value={data.pendingTrades}
          subtext="Awaiting execution"
        />
        <MetricCard
          label="Approved Trades"
          value={data.approvedTrades}
          subtext={`Executed: ${data.executedTrades}`}
          tone="success"
        />
        <MetricCard
          label="Rejected Attempts"
          value={data.rejectedTrades}
          subtext="Blocked before execution"
          tone="warning"
        />
        <MetricCard
          label="Current Simulation Month"
          value={`Month ${data.currentMonth}`}
          subtext={`Status: ${data.simulationStatus}`}
        />
      </div>

      {/* Charts Row: AUM Trajectory + Asset Allocation + Risk Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-6 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[18px] font-bold">Portfolio Performance Trajectory</h2>
              <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                Aggregate simulated portfolio value across all 50 accounts
              </p>
            </div>
            <Link to="/app/analytics" className="text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Analytics →
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={aumChart}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="month" stroke={chartPalette.axis} fontSize={12} />
                <YAxis
                  stroke={chartPalette.axis}
                  fontSize={12}
                  tickFormatter={(v) => `$${(v / 1_000_000).toFixed(2)}M`}
                  domain={['auto', 'auto']}
                  width={74}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                    fontSize: '13px',
                  }}
                  formatter={(v: any) => [formatUsd(Number(v)), 'Total AUM']}
                />
                <Area
                  type="monotone"
                  dataKey="aum"
                  stroke={chartPalette.primary}
                  strokeWidth={2.5}
                  fill={chartPalette.highlight}
                  fillOpacity={0.22}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-3 p-5">
          <h2 className="text-[18px] font-bold mb-1">Asset Allocation</h2>
          <p className="text-[13px] mb-3" style={{ color: 'var(--text-secondary)' }}>
            Current platform mix (%)
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={latestAlloc}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={42}
                  outerRadius={74}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {latestAlloc.map((_, i) => (
                    <Cell key={i} fill={chartPalette.series[i % chartPalette.series.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v: any) => `${v}%`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {latestAlloc.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: chartPalette.series[i % chartPalette.series.length] }}
                  />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="font-mono-num font-semibold">{s.value}%</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="xl:col-span-3 p-5">
          <h2 className="text-[18px] font-bold mb-1">Clients by Risk Tier</h2>
          <p className="text-[13px] mb-3" style={{ color: 'var(--text-secondary)' }}>
            Distribution across 50 mandates
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.riskDistribution ?? []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis type="number" stroke={chartPalette.axis} fontSize={12} />
                <YAxis type="category" dataKey="category" stroke={chartPalette.axis} fontSize={11} width={96} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Clients" fill={chartPalette.secondary} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Panels: Recent Agent Activities, Recent Transactions, Compliance Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[17px] font-bold flex items-center gap-2">
              <Bot className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              Recent Agent Activities
            </h2>
            <Link to="/app/agents" className="text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              View All →
            </Link>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {(data.latestActivities ?? []).slice(0, 6).map((act: any) => (
              <div
                key={act.activityId}
                className="p-3 rounded-lg border text-[13px]"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    M{act.month} • {act.agentName}
                  </span>
                  <Badge tone={act.status === 'WARNING' ? 'warning' : 'success'}>
                    {act.status}
                  </Badge>
                </div>
                <p className="mt-1 leading-snug">{act.summary}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[17px] font-bold">Recent Transactions</h2>
            <Link to="/app/transactions" className="text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Full Ledger →
            </Link>
          </div>
          {(data.recentTransactions ?? []).length === 0 ? (
            <p className="text-[14px] py-8 text-center" style={{ color: 'var(--text-secondary)' }}>
              No executed trades yet. Advance the simulation to deploy capital.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {data.recentTransactions.map((tx: any) => (
                <div
                  key={tx.transactionId}
                  className="p-3 rounded-lg border flex items-center justify-between gap-2 text-[13px]"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="font-mono-num font-semibold">
                      <Badge tone={tx.side === 'BUY' ? 'success' : 'warning'}>{tx.side}</Badge>{' '}
                      {tx.symbol} • {tx.clientId}
                    </div>
                    <div className="text-[12px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                      M{tx.month} • Approval {tx.approvalId}
                    </div>
                  </div>
                  <div className="text-right font-mono-num font-semibold">
                    {formatUsd(tx.notional)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[17px] font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--status-warning)' }} />
              Compliance Alerts
            </h2>
            <Link to="/app/compliance" className="text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Centre →
            </Link>
          </div>
          {(data.recentViolations ?? []).length === 0 ? (
            <StatusBanner
              tone="success"
              title="All Clear"
              message="Zero executed breaches and no blocked violation attempts recorded yet."
            />
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {data.recentViolations.map((v: any) => (
                <div
                  key={v.attemptId}
                  className="p-3 rounded-lg border text-[13px]"
                  style={{ backgroundColor: 'var(--status-warning-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <Link to={`/app/clients/${v.clientId}`} className="font-mono-num font-bold hover:underline">
                      {v.clientId} • {v.side} {v.symbol}
                    </Link>
                    <Badge tone="error">BLOCKED</Badge>
                  </div>
                  <div className="text-[12px] font-mono-num mt-1" style={{ color: 'var(--status-error)' }}>
                    {v.failedRules.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
