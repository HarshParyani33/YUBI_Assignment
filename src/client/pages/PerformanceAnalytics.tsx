import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatPct, formatUsd } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import {
  Badge,
  Card,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  StatusBanner,
} from '../components/ui';

export const PerformanceAnalytics: React.FC = () => {
  const { chartPalette } = useTheme();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getAnalytics().then(setData);
  }, []);

  if (!data) return <LoadingSkeleton rows={3} />;

  const { summary, assumptions, aumSeries, benchmarkSeries, clientPerformance, strategyComparison } =
    data;

  const allocHistory = aumSeries.map((pt: any) => ({
    month: `M${pt.month}`,
    GovBonds: pt.allocation?.GOVERNMENT_BONDS ?? 0,
    CorpBonds: pt.allocation?.CORPORATE_BONDS ?? 0,
    EqFunds: pt.allocation?.EQUITY_FUNDS ?? 0,
    LargeCap: pt.allocation?.LARGE_CAP_EQUITIES ?? 0,
    Gold: pt.allocation?.GOLD ?? 0,
    Cash: pt.allocation?.CASH_LIQUID ?? 0,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Analytics"
        subtitle="Simulated portfolio return attribution, volatility, Sharpe ratio, benchmark comparisons, and Baseline vs. MVO backtest."
        actions={<Badge tone="warning">Synthetic Simulation Results</Badge>}
      />

      <StatusBanner
        tone="warning"
        title="Methodology & Risk-Free Rate Assumptions"
        message={`${assumptions.disclaimer} Risk-Free Rate: ${assumptions.riskFreeRateAnnualPct}% p.a. • Annualization: ${assumptions.annualizationMethod} • Benchmark: ${assumptions.benchmarkDefinition}`}
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <MetricCard label="Total Return" value={formatPct(summary.totalReturnPct)} subtext={`Over ${summary.currentMonth} months`} tone={summary.totalReturnPct >= 0 ? 'success' : 'error'} />
        <MetricCard label="Annualized Return" value={formatPct(summary.annualizedReturnPct)} subtext="Geometric CAGR" tone="accent" />
        <MetricCard label="Annualized Vol" value={`${summary.volatilityPct}%`} subtext="Sample std × sqrt(12)" />
        <MetricCard label="Max Drawdown" value={`-${summary.maxDrawdownPct}%`} subtext="Peak-to-trough decline" tone="warning" />
        <MetricCard label="Sharpe Ratio" value={summary.sharpeRatio} subtext={`Excess return / vol (Rf ${assumptions.riskFreeRateAnnualPct}%)`} tone="success" />
      </div>

      {/* Benchmark + Allocation History Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-1">PortfoPilot vs. Simulated 60/40 Benchmark (%)</h2>
          <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>
            Cumulative return across all 50 accounts compared with a passive 60% equity / 40% bond index
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmarkSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="month" stroke={chartPalette.axis} fontSize={12} />
                <YAxis stroke={chartPalette.axis} fontSize={12} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '13px' }} />
                <Line type="monotone" dataKey="portfoPilotReturnPct" name="PortfoPilot (50 Clients)" stroke={chartPalette.success} strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="benchmark6040ReturnPct" name="60/40 Benchmark" stroke={chartPalette.secondary} strokeDasharray="4 4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-1">Asset Allocation History (%)</h2>
          <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>
            Monthly evolution of aggregate portfolio exposure across the 6 asset classes
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={allocHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="month" stroke={chartPalette.axis} fontSize={12} />
                <YAxis stroke={chartPalette.axis} fontSize={12} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                  }}
                />
                <Area type="monotone" dataKey="GovBonds" stackId="1" stroke={chartPalette.series[0]} fill={chartPalette.series[0]} fillOpacity={0.65} />
                <Area type="monotone" dataKey="CorpBonds" stackId="1" stroke={chartPalette.series[2]} fill={chartPalette.series[2]} fillOpacity={0.65} />
                <Area type="monotone" dataKey="EqFunds" stackId="1" stroke={chartPalette.series[1]} fill={chartPalette.series[1]} fillOpacity={0.65} />
                <Area type="monotone" dataKey="LargeCap" stackId="1" stroke={chartPalette.series[4]} fill={chartPalette.series[4]} fillOpacity={0.65} />
                <Area type="monotone" dataKey="Gold" stackId="1" stroke={chartPalette.series[3]} fill={chartPalette.series[3]} fillOpacity={0.65} />
                <Area type="monotone" dataKey="Cash" stackId="1" stroke={chartPalette.series[5]} fill={chartPalette.series[5]} fillOpacity={0.65} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Strategy Comparison */}
      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">
          Strategy Comparison: Baseline Strategic Weights vs. Exposure-Constrained MVO (Seed {strategyComparison.seed})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b text-[13px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Strategy</th>
                <th className="py-2.5 pr-4 text-right">Final AUM</th>
                <th className="py-2.5 pr-4 text-right">Total Return</th>
                <th className="py-2.5 pr-4 text-right">Ann. Return</th>
                <th className="py-2.5 pr-4 text-right">Ann. Vol</th>
                <th className="py-2.5 pr-4 text-right">Max Drawdown</th>
                <th className="py-2.5 pr-4 text-right">Sharpe</th>
                <th className="py-2.5 text-right">Breaches</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {[strategyComparison.baseline, strategyComparison.mvo].map((row: any) => (
                <tr key={row.strategy}>
                  <td className="py-2.5 pr-4 font-mono-num font-bold" style={{ color: 'var(--accent-primary)' }}>{row.strategy}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{formatUsd(row.finalAum)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num font-semibold" style={{ color: 'var(--status-success)' }}>{formatPct(row.totalReturnPct)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{formatPct(row.annualizedReturnPct)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{row.annualizedVolPct}%</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num" style={{ color: 'var(--status-error)' }}>-{row.maxDrawdownPct}%</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num font-bold">{row.sharpeRatio}</td>
                  <td className="py-2.5 text-right font-mono-num font-bold" style={{ color: 'var(--status-success)' }}>{row.executedComplianceBreaches}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Client-wise Performance Table */}
      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">Client-Wise Performance Summary (50 Accounts)</h2>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b sticky top-0 text-[13px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Client ID</th>
                <th className="py-2.5 pr-4">Tier</th>
                <th className="py-2.5 pr-4 text-right">Initial</th>
                <th className="py-2.5 pr-4 text-right">Current NAV</th>
                <th className="py-2.5 pr-4 text-right">Total Return</th>
                <th className="py-2.5 pr-4 text-right">Vol</th>
                <th className="py-2.5 pr-4 text-right">Max DD</th>
                <th className="py-2.5 text-right">Sharpe</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {clientPerformance.map((c: any) => (
                <tr key={c.clientId}>
                  <td className="py-2 pr-4 font-mono-num font-semibold">
                    <Link to={`/app/clients/${c.clientId}`} style={{ color: 'var(--accent-primary)' }}>{c.clientId}</Link>
                  </td>
                  <td className="py-2 pr-4">{c.clientCategory}</td>
                  <td className="py-2 pr-4 text-right font-mono-num">{formatUsd(c.initialInvestment)}</td>
                  <td className="py-2 pr-4 text-right font-mono-num font-semibold">{formatUsd(c.currentNav)}</td>
                  <td className="py-2 pr-4 text-right font-mono-num font-semibold" style={{ color: c.totalReturnPct >= 0 ? 'var(--status-success)' : 'var(--status-error)' }}>
                    {formatPct(c.totalReturnPct)}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono-num">{c.volatilityPct}%</td>
                  <td className="py-2 pr-4 text-right font-mono-num" style={{ color: 'var(--status-error)' }}>-{c.maxDrawdownPct}%</td>
                  <td className="py-2 text-right font-mono-num">{c.sharpeRatio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
