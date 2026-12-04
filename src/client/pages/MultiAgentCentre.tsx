import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { api } from '../services/api';
import {
  Badge,
  Card,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatusBanner,
} from '../components/ui';

const AGENT_PIPELINE_ORDER = [
  {
    key: 'CLIENT_PROFILING',
    label: '1. Client Profiling Agent',
    role: 'Deterministic Policy Validator',
    inputSpec: '50 ClientProfile mandates',
    outputSpec: 'ValidatedClientPolicy[] with conflict detection',
  },
  {
    key: 'MARKET_ANALYSIS',
    label: '2. Market Analysis Agent',
    role: 'Deterministic Quant Analyzer',
    inputSpec: '14 AssetDefinition price & return histories',
    outputSpec: 'Rolling momentum, shrinkage covariance matrix & regime',
  },
  {
    key: 'PORTFOLIO_MANAGER',
    label: '3. Portfolio Manager Agent',
    role: 'Deterministic Allocation & Rebalance Planner',
    inputSpec: 'Validated policies, live holdings & market covariance',
    outputSpec: 'Ordered SELL-first then BUY ProposedTrade[]',
  },
  {
    key: 'RISK_MANAGEMENT',
    label: '4. Risk Management Agent',
    role: 'Deterministic Risk & Drawdown Gate',
    inputSpec: 'ProposedTrade[], covariance matrix & drawdown limits',
    outputSpec: 'Post-trade vol, HHI concentration & risk approval flags',
  },
  {
    key: 'COMPLIANCE',
    label: '5. Compliance Agent',
    role: 'Deterministic 16-Rule Policy Firewall',
    inputSpec: 'ProposedTrade + ClientPolicy + RiskEvaluation',
    outputSpec: 'ComplianceDecision (APPROVED or ViolationAttempt)',
  },
  {
    key: 'EXECUTION',
    label: '6. Execution Agent',
    role: 'Atomic Idempotent Ledger Engine',
    inputSpec: 'Persisted APPROVED ComplianceApproval records',
    outputSpec: 'ExecutionReceipts, updated Portfolio cash/holdings & audit logs',
  },
];

export const MultiAgentCentre: React.FC = () => {
  const [activities, setActivities] = useState<any[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [selectedActivity, setSelectedActivity] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const m = monthFilter === 'ALL' ? undefined : Number(monthFilter);
    api
      .getAgentActivity(m)
      .then((res) => {
        const list = res.activities ?? [];
        setActivities(list);
        if (list.length > 0) setSelectedActivity(list[0]);
      })
      .finally(() => setLoading(false));
  }, [monthFilter]);

  if (loading) return <LoadingSkeleton rows={3} />;

  const months = Array.from(new Set(activities.map((a) => a.month))).sort((a, b) => b - a);
  const latestMonth = months[0] ?? 0;
  const latestByAgent = new Map(
    activities
      .filter((a) => a.month === latestMonth)
      .map((a) => [a.agentName, a])
  );

  const selectedMeta = selectedActivity
    ? AGENT_PIPELINE_ORDER.find((a) => a.key === selectedActivity.agentName)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-Agent Activity Centre"
        subtitle="Real backend execution telemetry across all six specialized portfolio management agents."
        actions={
          <Select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
            <option value="ALL">All Simulation Months</option>
            {Array.from({ length: 25 }, (_, i) => i).map((m) => (
              <option key={m} value={String(m)}>
                Month {m}
              </option>
            ))}
          </Select>
        }
      />

      <StatusBanner
        tone="info"
        title="Deterministic Computation Guarantee"
        message="All six agents operate via deterministic quantitative algorithms and auditable rule engines — no LLM is permitted to alter financial calculations or override compliance checks."
      />

      {/* 6 Agent Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {AGENT_PIPELINE_ORDER.map((ag) => {
          const rec = latestByAgent.get(ag.key);
          return (
            <Card key={ag.key} className="p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                    <span className="text-[16px] font-bold">{ag.label}</span>
                  </div>
                  {rec && (
                    <Badge tone={rec.status === 'WARNING' ? 'warning' : 'success'}>
                      M{rec.month} • {rec.status}
                    </Badge>
                  )}
                </div>
                <div className="text-[13px] font-semibold mt-1" style={{ color: 'var(--accent-secondary)' }}>
                  {ag.role}
                </div>
                <p className="text-[14px] mt-2.5 leading-relaxed">
                  {rec ? rec.summary : 'Awaiting simulation cycle execution.'}
                </p>
              </div>
              {rec && (
                <div className="pt-3 border-t flex flex-wrap gap-2 text-[12px] font-mono-num" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <span>Duration: {rec.durationMs}ms</span>
                  {Object.entries(rec.metrics ?? {}).map(([k, v]) => (
                    <span
                      key={k}
                      className="px-2 py-0.5 rounded"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
                    >
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Selected Activity Inspector */}
      {selectedActivity && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-bold">
              Agent Execution Inspector — Month {selectedActivity.month} ({selectedActivity.agentName})
            </h2>
            <Badge tone={selectedActivity.status === 'WARNING' ? 'warning' : 'success'}>
              {selectedActivity.status}
            </Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[14px]">
            <div className="p-3.5 rounded-lg border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[12px] font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                Structured Input
              </div>
              <div>{selectedMeta?.inputSpec}</div>
            </div>
            <div className="p-3.5 rounded-lg border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[12px] font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                Structured Output & Validation
              </div>
              <div>{selectedMeta?.outputSpec}</div>
            </div>
            <div className="p-3.5 rounded-lg border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[12px] font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                Recorded Decision Summary
              </div>
              <div>{selectedActivity.summary}</div>
            </div>
          </div>
        </Card>
      )}

      {/* Chronological Timeline */}
      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">
          Chronological Agent Activity Timeline ({activities.length} records)
        </h2>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b sticky top-0 text-[13px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Month</th>
                <th className="py-2.5 pr-4">Agent</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Backend Output Summary</th>
                <th className="py-2.5 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {activities.map((a) => (
                <tr
                  key={a.activityId}
                  onClick={() => setSelectedActivity(a)}
                  className="cursor-pointer"
                  style={{
                    backgroundColor:
                      selectedActivity?.activityId === a.activityId ? 'var(--accent-tint)' : 'transparent',
                  }}
                >
                  <td className="py-2.5 pr-4 font-mono-num font-semibold">M{a.month}</td>
                  <td className="py-2.5 pr-4 font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {a.agentName}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge tone={a.status === 'WARNING' ? 'warning' : 'success'}>{a.status}</Badge>
                  </td>
                  <td className="py-2.5 pr-4">{a.summary}</td>
                  <td className="py-2.5 text-right font-mono-num">{a.durationMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
