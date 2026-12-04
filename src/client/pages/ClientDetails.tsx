import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, formatPct, formatUsd } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  Input,
  LoadingSkeleton,
  MetricCard,
  Select,
  StatusBanner,
} from '../components/ui';

function describeRestrictionsPlainEnglish(policy: any): string[] {
  const statements: string[] = [];
  if (policy.restrictedCategories?.length > 0) {
    statements.push(
      `Cannot invest in ${policy.restrictedCategories.map((c: string) => c.replace(/_/g, ' ').toLowerCase()).join(' or ')}.`
    );
  } else {
    statements.push('All core asset categories are permitted subject to suitability and exposure caps.');
  }
  if (policy.restrictedAssets?.length > 0) {
    statements.push(`Specific excluded instruments: ${policy.restrictedAssets.join(', ')}.`);
  }
  statements.push(
    `No single instrument may exceed ${(policy.maxExposurePerAsset * 100).toFixed(0)}% of portfolio value.`
  );
  statements.push(
    `Must retain at least ${(policy.minCashRequirementPct * 100).toFixed(0)}% (${formatUsd(policy.minCashRequirementAmount)} minimum) as available cash liquidity.`
  );
  statements.push(
    `Drawdown tolerance is capped at ${(policy.maxDrawdownTolerancePct * 100).toFixed(0)}%, and maximum eligible asset risk is ${policy.maxAllowedAssetRisk}.`
  );
  return statements;
}

export const ClientDetails: React.FC = () => {
  const { clientId } = useParams<{ clientId: string }>();
  const { chartPalette } = useTheme();
  const [data, setData] = useState<any>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [probeAsset, setProbeAsset] = useState('LCE-TECH-LEAD');
  const [probeNotional, setProbeNotional] = useState(50000);
  const [probeResult, setProbeResult] = useState<any>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (showSpinner = true) => {
    if (!clientId) return;
    if (showSpinner) setLoading(true);
    try {
      const [detailRes, assetRes] = await Promise.all([
        api.getClientDetails(clientId),
        api.getAssets(),
      ]);
      setData(detailRes);
      setAssets(assetRes.assets ?? []);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    load(true);
  }, [clientId]);

  const handleComplianceProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return;
    setProbeError(null);
    try {
      const res = await api.submitProbe({
        clientId,
        assetId: probeAsset,
        side: 'BUY',
        notionalUsd: Number(probeNotional),
      });
      setProbeResult(res);
      await load(false);
    } catch (err: any) {
      setProbeError(err?.message ?? 'Probe request failed');
    }
  };

  if (loading || !data) return <LoadingSkeleton rows={3} />;

  const { policy, portfolio, transactions, compliance } = data;
  const initCash = Number(portfolio.initialCash);
  const curNav = Number(portfolio.currentNav);
  const totalRet = initCash > 0 ? ((curNav - initCash) / initCash) * 100 : 0;

  const allocSlices = [
    ...portfolio.holdings.map((h: any) => ({
      name: h.symbol,
      value: Number(h.marketValue),
    })),
    { name: 'CASH', value: Number(portfolio.cashBalance) },
  ].filter((s) => s.value > 0);

  const navChart = (portfolio.navHistory ?? []).map((pt: any) => ({
    month: `M${pt.month}`,
    nav: Number(pt.nav),
  }));

  const plainEnglishRules = describeRestrictionsPlainEnglish(policy);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/app/clients"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold mb-2"
          style={{ color: 'var(--accent-primary)' }}
        >
          <ArrowLeft className="w-4 h-4" /> Back to Client Directory
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight">{policy.name}</h1>
            <p className="text-[14px] font-mono-num mt-1" style={{ color: 'var(--text-secondary)' }}>
              {policy.clientId} • {policy.clientCategory} • Goal:{' '}
              {policy.investmentGoal.replace(/_/g, ' ')} • {policy.investmentHorizonYears}Y Horizon
            </p>
          </div>
          <Badge tone={portfolio.status === 'ACTIVE' ? 'success' : 'warning'} className="text-[13px] px-3 py-1">
            {portfolio.status}
          </Badge>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Current Portfolio Value"
          value={formatUsd(curNav)}
          subtext={`Initial: ${formatUsd(initCash)}`}
          tone="accent"
        />
        <MetricCard
          label="Investment Performance"
          value={formatPct(totalRet)}
          subtext={`Fees paid: ${formatUsd(portfolio.totalFeesPaid)}`}
          tone={totalRet >= 0 ? 'success' : 'error'}
        />
        <MetricCard
          label="Available Cash"
          value={formatUsd(portfolio.cashBalance)}
          subtext={`${portfolio.cashWeightPct}% of NAV`}
        />
        <MetricCard
          label="Executed Breaches"
          value={compliance.executedBreachesCount}
          subtext={`Blocked attempts: ${compliance.violationsBlockedCount} • Approved: ${compliance.approvalsCount}`}
          tone="success"
        />
      </div>

      {/* Preferences & Plain-Language Restrictions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="text-[18px] font-bold">Mandate & Risk Assessment</h2>
          <div className="grid grid-cols-2 gap-3 text-[14px]">
            <div>
              <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Risk Tolerance</div>
              <div className="font-semibold">{policy.riskTolerance}</div>
            </div>
            <div>
              <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Rebalancing Rule</div>
              <div className="font-mono-num font-semibold">{policy.rebalancingPreference}</div>
            </div>
            <div>
              <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Current Drawdown</div>
              <div className="font-mono-num font-semibold">
                {(portfolio.currentDrawdownPct * 100).toFixed(2)}% (Max {(policy.maxDrawdownTolerancePct * 100).toFixed(0)}%)
              </div>
            </div>
            <div>
              <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>Min Liquidity</div>
              <div className="font-semibold">{policy.minLiquidityRequirement}</div>
            </div>
          </div>
          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-[13px] font-semibold mb-1.5">Permitted Categories</div>
            <div className="flex flex-wrap gap-1.5">
              {policy.allowedCategories.map((c: string) => (
                <Badge key={c} tone="info">{c.replace(/_/g, ' ')}</Badge>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-[18px] font-bold">Investment Restrictions in Plain Language</h2>
          <ul className="space-y-2 text-[14px]">
            {plainEnglishRules.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--accent-primary)' }} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5">
          <h2 className="text-[18px] font-bold mb-4">Portfolio Value History (NAV)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={navChart}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="month" stroke={chartPalette.axis} fontSize={12} />
                <YAxis
                  stroke={chartPalette.axis}
                  fontSize={12}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`}
                  domain={['auto', 'auto']}
                  width={68}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                  }}
                  formatter={(v: any) => [formatUsd(Number(v)), 'NAV']}
                />
                <Area
                  type="monotone"
                  dataKey="nav"
                  stroke={chartPalette.success}
                  strokeWidth={2}
                  fill={chartPalette.success}
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-4">Asset Allocation</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={allocSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {allocSlices.map((_: any, i: number) => (
                    <Cell key={i} fill={chartPalette.series[i % chartPalette.series.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                  }}
                  formatter={(v: any) => formatUsd(Number(v))}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Live Pre-Trade Compliance Gate Probe */}
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-[18px] font-bold">
            Test Pre-Trade Compliance Gate (Ad-Hoc Order Probe)
          </h2>
          <p className="text-[14px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Submit a simulated BUY order through Risk Management, Compliance, and Execution to inspect real-time policy enforcement.
          </p>
        </div>

        <form onSubmit={handleComplianceProbe} className="flex flex-wrap gap-3 items-end">
          <Select
            label="Simulated Asset"
            value={probeAsset}
            onChange={(e) => setProbeAsset(e.target.value)}
          >
            {assets.map((a) => (
              <option key={a.assetId} value={a.assetId}>
                {a.symbol} ({a.category} • {a.riskClassification} Risk)
              </option>
            ))}
          </Select>

          <div className="w-44">
            <Input
              label="Order Notional (USD)"
              type="number"
              min={100}
              step={100}
              value={probeNotional}
              onChange={(e) => setProbeNotional(Number(e.target.value))}
              className="font-mono-num"
            />
          </div>

          <Button type="submit">Submit Through Compliance Gate</Button>
        </form>

        {probeError && <StatusBanner tone="error" message={probeError} />}

        {probeResult && (
          <div
            className="p-4 rounded-xl border text-[14px]"
            style={{
              backgroundColor: probeResult.executed ? 'var(--status-success-bg)' : 'var(--status-error-bg)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="flex items-center gap-2 font-bold"
              style={{ color: probeResult.executed ? 'var(--status-success)' : 'var(--status-error)' }}
            >
              {probeResult.executed ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <ShieldAlert className="w-5 h-5" />
              )}
              {probeResult.executed
                ? `APPROVED & EXECUTED (TX: ${probeResult.receipt?.transactionId})`
                : `BLOCKED BY COMPLIANCE GATE (${probeResult.decision?.failedRules?.join(', ')})`}
            </div>
            {!probeResult.executed && (
              <ul className="mt-2 list-disc list-inside space-y-1 text-[13px] font-mono-num">
                {probeResult.decision?.rejectionReasons?.map((r: string, i: number) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* Holdings & Transactions */}
      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">Current Holdings</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b text-[13px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Symbol</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4 text-right">Units</th>
                <th className="py-2.5 pr-4 text-right">Avg Cost</th>
                <th className="py-2.5 pr-4 text-right">Price</th>
                <th className="py-2.5 pr-4 text-right">Market Value</th>
                <th className="py-2.5 pr-4 text-right">Weight</th>
                <th className="py-2.5 text-right">Unrealized P&L</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {portfolio.holdings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-5" style={{ color: 'var(--text-secondary)' }}>
                    100% Cash Reserve (simulation at Month 0 — advance simulation to deploy capital).
                  </td>
                </tr>
              ) : (
                portfolio.holdings.map((h: any) => (
                  <tr key={h.assetId}>
                    <td className="py-2.5 pr-4 font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>{h.symbol}</td>
                    <td className="py-2.5 pr-4">{h.category}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">{h.units}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">{formatUsd(h.avgCostBasis)}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">{formatUsd(h.currentPrice)}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num font-semibold">{formatUsd(h.marketValue)}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">{h.weightPct}%</td>
                    <td
                      className="py-2.5 text-right font-mono-num font-semibold"
                      style={{ color: Number(h.unrealizedPnl) >= 0 ? 'var(--status-success)' : 'var(--status-error)' }}
                    >
                      {formatUsd(h.unrealizedPnl)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-3">
            Transaction History ({transactions.length})
          </h2>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <tr>
                  <th className="py-2 pr-3">Month</th>
                  <th className="py-2 pr-3">Side</th>
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3 text-right">Notional</th>
                  <th className="py-2">Approval ID</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {transactions.map((tx: any) => (
                  <tr key={tx.transactionId}>
                    <td className="py-2 pr-3 font-mono-num">M{tx.month}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={tx.side === 'BUY' ? 'success' : 'warning'}>{tx.side}</Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono-num">{tx.symbol}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{formatUsd(tx.notional)}</td>
                    <td className="py-2 font-mono-num text-[12px]" style={{ color: 'var(--accent-primary)' }}>{tx.approvalId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-3">
            Compliance History ({compliance.violations.length} Blocked)
          </h2>
          {compliance.violations.length === 0 ? (
            <StatusBanner tone="success" message="No policy violations attempted on this account." />
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {compliance.violations.map((v: any) => (
                <div
                  key={v.attemptId}
                  className="p-3 rounded-lg border text-[13px]"
                  style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="font-mono-num font-semibold" style={{ color: 'var(--status-error)' }}>
                    M{v.month} • {v.side} {v.symbol} ({formatUsd(v.estimatedNotional)}) — BLOCKED
                  </div>
                  <div className="mt-1 text-[12px] font-mono-num">{v.rejectionReasons[0]}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
