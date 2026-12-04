import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatUsd } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import {
  Badge,
  Card,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  StatusBanner,
} from '../components/ui';

export const RiskAnalysisPage: React.FC = () => {
  const { chartPalette } = useTheme();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.getRiskAnalysis().then(setData);
  }, []);

  if (!data) return <LoadingSkeleton rows={2} />;

  const { marketRegime, summary, clientRisks } = data;
  const volChart = clientRisks.slice(0, 20).map((r: any) => ({
    clientId: r.clientId,
    vol: r.estimatedVolPct,
    drawdown: r.drawdownPct,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk Analysis"
        subtitle="Portfolio volatility, HHI concentration, equity exposure, and drawdown headroom across all 50 accounts."
        actions={<Badge tone="info">Regime: {marketRegime.scenario}</Badge>}
      />

      <StatusBanner
        tone="info"
        title={`Macro Regime Context (Month ${marketRegime.month})`}
        message={marketRegime.summary}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Avg Portfolio Volatility" value={`${summary.avgPortfolioVolPct}%`} subtext="Covariance-estimated ann. vol" tone="accent" />
        <MetricCard label="Avg Concentration (HHI)" value={summary.avgHHI} subtext="Lower indicates better diversification" />
        <MetricCard label="Accounts Within Limits" value={summary.withinLimitsCount} subtext="Out of 50 accounts" tone="success" />
        <MetricCard label="Elevated Drawdown Watch" value={summary.elevatedCount} subtext="Near or above drawdown limit" tone={summary.elevatedCount > 0 ? 'warning' : 'success'} />
      </div>

      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-4">Estimated Annualized Volatility & Current Drawdown (CLI-001..CLI-020)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={volChart}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
              <XAxis dataKey="clientId" stroke={chartPalette.axis} fontSize={11} />
              <YAxis stroke={chartPalette.axis} fontSize={12} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: chartPalette.tooltipBg,
                  border: `1px solid ${chartPalette.tooltipBorder}`,
                  color: chartPalette.tooltipText,
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="vol" name="Est. Ann. Vol %" fill={chartPalette.primary} radius={[4, 4, 0, 0]} />
              <Bar dataKey="drawdown" name="Drawdown %" fill={chartPalette.warning} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">50-Account Risk Matrix</h2>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b sticky top-0 text-[13px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Client</th>
                <th className="py-2.5 pr-4">Tier</th>
                <th className="py-2.5 pr-4 text-right">NAV</th>
                <th className="py-2.5 pr-4 text-right">Est. Vol</th>
                <th className="py-2.5 pr-4 text-right">Equity %</th>
                <th className="py-2.5 pr-4 text-right">HHI</th>
                <th className="py-2.5 pr-4 text-right">Drawdown / Limit</th>
                <th className="py-2.5">Risk Status</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {clientRisks.map((r: any) => (
                <tr key={r.clientId}>
                  <td className="py-2.5 pr-4 font-mono-num font-semibold">
                    <Link to={`/app/clients/${r.clientId}`} style={{ color: 'var(--accent-primary)' }}>
                      {r.clientId}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4">{r.clientCategory}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{formatUsd(r.nav)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{r.estimatedVolPct}%</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{r.equityExposurePct}%</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">{r.hhiConcentration}</td>
                  <td className="py-2.5 pr-4 text-right font-mono-num">
                    {r.drawdownPct}% / {r.maxDrawdownTolerancePct}%
                  </td>
                  <td className="py-2.5">
                    <Badge tone={r.riskStatus === 'ELEVATED' ? 'error' : r.riskStatus === 'WATCH' ? 'warning' : 'success'}>
                      {r.riskStatus}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
