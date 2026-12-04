import React, { useEffect, useMemo, useState } from 'react';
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
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, formatUsd } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import {
  Badge,
  Card,
  EmptyState,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  Select,
} from '../components/ui';

function getRuleSeverity(ruleCode: string): 'HIGH' | 'MEDIUM' {
  if (
    ruleCode.includes('RESTRICTED') ||
    ruleCode.includes('TENANT') ||
    ruleCode.includes('INVALID_POLICY') ||
    ruleCode.includes('SUITABILITY') ||
    ruleCode.includes('DUPLICATE')
  ) {
    return 'HIGH';
  }
  return 'MEDIUM';
}

export const ComplianceCentre: React.FC = () => {
  const { chartPalette } = useTheme();
  const [data, setData] = useState<any>(null);
  const [selectedViolation, setSelectedViolation] = useState<any>(null);

  const [clientFilter, setClientFilter] = useState('ALL');
  const [ruleFilter, setRuleFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');

  useEffect(() => {
    api.getCompliance().then((res) => {
      setData(res);
      if (res.violations?.length > 0) setSelectedViolation(res.violations[0]);
    });
  }, []);

  const filteredViolations = useMemo(() => {
    if (!data?.violations) return [];
    return data.violations.filter((v: any) => {
      if (clientFilter !== 'ALL' && v.clientId !== clientFilter) return false;
      if (ruleFilter !== 'ALL' && !v.failedRules.includes(ruleFilter)) return false;
      if (monthFilter !== 'ALL' && String(v.month) !== monthFilter) return false;
      if (statusFilter === 'BLOCKED' && !v.blockedAtExecution) return false;
      if (severityFilter !== 'ALL') {
        const hasSev = v.failedRules.some((r: string) => getRuleSeverity(r) === severityFilter);
        if (!hasSev) return false;
      }
      return true;
    });
  }, [data, clientFilter, ruleFilter, severityFilter, statusFilter, monthFilter]);

  if (!data) return <LoadingSkeleton rows={3} />;

  const { summary, rejectionBreakdown, clientRestrictionsSummary, auditLogs } = data;
  const uniqueRules: string[] = Array.from(
    new Set((data.violations ?? []).flatMap((v: any) => v.failedRules))
  );
  const uniqueMonths: number[] = Array.from(
    new Set<number>((data.violations ?? []).map((v: any) => Number(v.month)))
  ).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance & Policy Enforcement Centre"
        subtitle="Non-bypassable deterministic pre-trade firewall. Rejected violation attempts are tracked separately from executed breaches."
        actions={<Badge tone="success">Executed Breaches: {summary.executedComplianceBreaches}</Badge>}
      />

      {/* Compliance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard label="Total Checks" value={summary.totalComplianceChecks} subtext="Pre-trade validations" />
        <MetricCard label="Approved Trades" value={summary.approvedTrades} subtext="Passed all 16 rules" tone="success" />
        <MetricCard label="Rejected Attempts" value={summary.rejectedTrades} subtext="Prevented from execution" tone="warning" />
        <MetricCard label="Executed Breaches" value={summary.executedComplianceBreaches} subtext="Invariant = 0" tone="success" icon={<ShieldCheck className="w-5 h-5" />} />
        <MetricCard label="Unsuitable Executed" value={summary.unsuitableExecutedTrades} subtext="Invariant = 0" tone="success" />
      </div>

      {/* Breakdown Chart + Rejected Trade Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-4">Attempted Violations by Rule Code</h2>
          {rejectionBreakdown.length === 0 ? (
            <EmptyState
              title="No Violation Attempts Recorded"
              description="Advance the simulation or submit a restricted test order on a Client Profile to observe the firewall blocking invalid proposals."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rejectionBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis type="number" stroke={chartPalette.axis} fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="ruleCode"
                    stroke={chartPalette.axis}
                    fontSize={11}
                    width={195}
                    tickFormatter={(v: string) => v.replace(/^RULE_\d+_/, '')}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartPalette.tooltipBg,
                      border: `1px solid ${chartPalette.tooltipBorder}`,
                      color: chartPalette.tooltipText,
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="count" fill={chartPalette.warning} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-3">Rejected Trade Inspector</h2>
          {selectedViolation ? (
            <div className="space-y-3 text-[14px]">
              <div
                className="p-3.5 rounded-lg border flex items-center justify-between"
                style={{ backgroundColor: 'var(--status-error-bg)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--status-error)' }}>
                  <ShieldAlert className="w-5 h-5" />
                  {selectedViolation.proposalId} BLOCKED
                </div>
                <Badge tone="neutral">Month {selectedViolation.month}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Client:</span>{' '}
                  <Link to={`/app/clients/${selectedViolation.clientId}`} className="font-mono-num font-bold hover:underline" style={{ color: 'var(--accent-primary)' }}>
                    {selectedViolation.clientId}
                  </Link>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Proposed Order:</span>{' '}
                  <span className="font-mono-num font-semibold">
                    {selectedViolation.side} {selectedViolation.symbol} ({formatUsd(selectedViolation.estimatedNotional)})
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Category:</span>{' '}
                  <span className="font-mono-num">{selectedViolation.category}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Execution Status:</span>{' '}
                  <Badge tone="success">PREVENTED FROM EXECUTION</Badge>
                </div>
              </div>
              <div>
                <div className="text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Violated Rules & Rejection Reasons
                </div>
                <ul className="p-3 rounded-lg border space-y-1.5 font-mono-num text-[12px]" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                  {selectedViolation.rejectionReasons.map((r: string, i: number) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <EmptyState title="Select a Rejected Trade" description="Click any row in the violation table below to inspect rule failure details." />
          )}
        </Card>
      </div>

      {/* Filters + Rejected Attempts Table */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <h2 className="text-[18px] font-bold">
            Attempted Policy Violations ({filteredViolations.length})
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <Select label="Client" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
              <option value="ALL">All Clients</option>
              {clientRestrictionsSummary.map((c: any) => (
                <option key={c.clientId} value={c.clientId}>{c.clientId}</option>
              ))}
            </Select>
            <Select label="Violation Type" value={ruleFilter} onChange={(e) => setRuleFilter(e.target.value)}>
              <option value="ALL">All Rules</option>
              {uniqueRules.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
            <Select label="Severity" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
              <option value="ALL">All Severities</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
            </Select>
            <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="BLOCKED">Blocked</option>
            </Select>
            <Select label="Month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
              <option value="ALL">All Months</option>
              {uniqueMonths.map((m) => (
                <option key={m} value={String(m)}>Month {m}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b sticky top-0 text-[13px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2 pr-4">Month</th>
                <th className="py-2 pr-4">Client</th>
                <th className="py-2 pr-4">Proposed Order</th>
                <th className="py-2 pr-4">Violated Rule</th>
                <th className="py-2 pr-4">Severity</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredViolations.map((v: any) => {
                const sev = v.failedRules.some((r: string) => getRuleSeverity(r) === 'HIGH') ? 'HIGH' : 'MEDIUM';
                return (
                  <tr
                    key={v.attemptId}
                    onClick={() => setSelectedViolation(v)}
                    className="cursor-pointer"
                    style={{
                      backgroundColor:
                        selectedViolation?.attemptId === v.attemptId ? 'var(--accent-tint)' : 'transparent',
                    }}
                  >
                    <td className="py-2.5 pr-4 font-mono-num">M{v.month}</td>
                    <td className="py-2.5 pr-4 font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>{v.clientId}</td>
                    <td className="py-2.5 pr-4 font-mono-num">{v.side} {v.symbol} ({formatUsd(v.estimatedNotional)})</td>
                    <td className="py-2.5 pr-4 font-mono-num text-[12px]" style={{ color: 'var(--status-error)' }}>
                      {v.failedRules.join(', ')}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={sev === 'HIGH' ? 'error' : 'warning'}>{sev}</Badge>
                    </td>
                    <td className="py-2.5">
                      <Badge tone="success">BLOCKED (0 EXEC)</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Audit History & Client Restrictions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-3">Compliance & Execution Audit History</h2>
          <div className="space-y-2 max-h-80 overflow-y-auto text-[13px]">
            {(auditLogs ?? []).slice(0, 40).map((a: any) => (
              <div
                key={a.auditId}
                className="p-2.5 rounded-lg border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between font-mono-num text-[12px]">
                  <span style={{ color: 'var(--accent-primary)' }}>M{a.month} • {a.eventType}</span>
                  <span>{a.clientId ?? 'SYSTEM'}</span>
                </div>
                <div className="mt-1">{a.detail}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[18px] font-bold mb-3">50-Client Restrictions Matrix</h2>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="border-b sticky top-0" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <tr>
                  <th className="py-2 pr-3">Client</th>
                  <th className="py-2 pr-3">Restricted Categories</th>
                  <th className="py-2 pr-3 text-right">Max Asset</th>
                  <th className="py-2 text-right">Min Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {clientRestrictionsSummary.map((c: any) => (
                  <tr key={c.clientId}>
                    <td className="py-2 pr-3 font-mono-num font-semibold">
                      <Link to={`/app/clients/${c.clientId}`} style={{ color: 'var(--accent-primary)' }}>
                        {c.clientId}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-[12px]" style={{ color: c.restrictedCategories.length ? 'var(--status-error)' : 'var(--text-secondary)' }}>
                      {c.restrictedCategories.length > 0 ? c.restrictedCategories.join(', ') : 'None'}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono-num">{(c.maxExposurePerAsset * 100).toFixed(0)}%</td>
                    <td className="py-2 text-right font-mono-num">{(c.minCashRequirementPct * 100).toFixed(0)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
