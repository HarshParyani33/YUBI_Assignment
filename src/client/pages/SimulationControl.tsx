import React, { useEffect, useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { api } from '../services/api';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  Select,
  StatusBanner,
} from '../components/ui';

export const SimulationControl: React.FC<{ onSimUpdate?: () => void }> = ({ onSimUpdate }) => {
  const [state, setState] = useState<any>(null);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [seedInput, setSeedInput] = useState(20260401);
  const [strategyInput, setStrategyInput] = useState<'BASELINE' | 'MVO'>('MVO');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const refresh = async () => {
    const [simRes, dashRes] = await Promise.all([api.getSimulationState(), api.getDashboard()]);
    setState(simRes.state);
    setSnapshots(dashRes.snapshots ?? []);
    if (simRes.state) {
      setSeedInput(simRes.state.seed);
      setStrategyInput(simRes.state.strategy);
    }
    onSimUpdate?.();
  };

  useEffect(() => {
    refresh();
  }, []);

  const act = async (fn: () => Promise<any>) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!state) return <LoadingSkeleton rows={2} />;

  const progressPct = Math.round((state.currentMonth / state.totalMonths) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Simulation Control Centre"
        subtitle="Reproducible 24-month discrete-time simulation across 50 client accounts and 5 market regimes."
        actions={<Badge tone="info">Seed {state.seed}</Badge>}
      />

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard label="Simulation Period" value={`Month ${state.currentMonth} / ${state.totalMonths}`} subtext={`${progressPct}% complete`} tone="accent" />
        <MetricCard label="Market Scenario" value={state.currentScenario} subtext={`Status: ${state.status}`} />
        <MetricCard label="Trades Approved" value={state.totalApprovedTrades} subtext={`Executed: ${state.totalExecutedTrades}`} tone="success" />
        <MetricCard label="Trades Rejected" value={state.totalRejectedTrades} subtext="Blocked by firewall" tone="warning" />
        <MetricCard label="Executed Breaches" value={state.executedComplianceBreaches} subtext="Hard invariant" tone="success" />
      </div>

      {/* Controls Card */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              disabled={busy || state.currentMonth >= state.totalMonths}
              onClick={() => act(() => api.runSimulation())}
            >
              <FastForward className="w-4 h-4" />
              {busy ? 'Running...' : 'Run All 24 Months'}
            </Button>
            <Button
              variant="secondary"
              disabled={busy || state.currentMonth >= state.totalMonths}
              onClick={() => act(() => api.stepSimulation())}
            >
              <StepForward className="w-4 h-4" />
              Advance 1 Month
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => act(() => api.pauseSimulation())}
            >
              <Pause className="w-4 h-4" />
              Pause
            </Button>
            <Button
              variant="outline"
              disabled={busy || state.currentMonth >= state.totalMonths}
              onClick={() => act(() => api.resumeSimulation())}
            >
              <Play className="w-4 h-4" />
              Resume
            </Button>
          </div>

          <Badge tone={state.status === 'COMPLETED' ? 'success' : state.status === 'PAUSED' ? 'warning' : 'info'}>
            {state.status}
          </Badge>
        </div>

        <div
          className="w-full rounded-full h-3 overflow-hidden border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent-primary)' }}
          />
        </div>

        {/* Seed & Strategy Configuration */}
        <div className="pt-4 border-t flex flex-wrap items-end gap-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="w-44">
            <Input
              label="Deterministic Seed"
              type="number"
              value={seedInput}
              onChange={(e) => setSeedInput(Number(e.target.value))}
              className="font-mono-num"
            />
          </div>

          <Select
            label="Allocation Strategy"
            value={strategyInput}
            onChange={(e) => setStrategyInput(e.target.value as 'BASELINE' | 'MVO')}
          >
            <option value="MVO">MVO (Exposure-Constrained Mean-Variance)</option>
            <option value="BASELINE">BASELINE (Strategic Risk-Tier Weights)</option>
          </Select>

          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw className="w-4 h-4" />
            Reset Simulation
          </Button>
        </div>
      </Card>

      {/* Monthly Timeline */}
      <Card className="p-5 space-y-3">
        <h2 className="text-[18px] font-bold">Monthly Portfolio & Compliance Timeline</h2>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b sticky top-0 text-[13px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2 pr-4">Month</th>
                <th className="py-2 pr-4">Market Scenario</th>
                <th className="py-2 pr-4 text-right">Total AUM</th>
                <th className="py-2 pr-4 text-right">Avg Return</th>
                <th className="py-2 pr-4 text-right">Approved</th>
                <th className="py-2 pr-4 text-right">Blocked</th>
                <th className="py-2 text-right">Breaches</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {snapshots.map((s) => (
                <tr key={s.month}>
                  <td className="py-2 pr-4 font-mono-num font-semibold">M{s.month}</td>
                  <td className="py-2 pr-4 font-mono-num text-[13px]">{s.scenario}</td>
                  <td className="py-2 pr-4 text-right font-mono-num">${Number(s.totalAum).toLocaleString()}</td>
                  <td className="py-2 pr-4 text-right font-mono-num">{s.avgReturnPct}%</td>
                  <td className="py-2 pr-4 text-right font-mono-num" style={{ color: 'var(--status-success)' }}>
                    {s.approvedTradesCount}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono-num" style={{ color: 'var(--status-warning)' }}>
                    {s.rejectedTradesCount}
                  </td>
                  <td className="py-2 text-right font-mono-num font-bold" style={{ color: 'var(--status-success)' }}>
                    {s.executedBreachesCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Simulation Execution Logs */}
      <Card className="p-5">
        <h2 className="text-[18px] font-bold mb-3">Simulation Execution Logs</h2>
        <div
          className="rounded-lg border p-3.5 max-h-72 overflow-y-auto space-y-1.5 font-mono-num text-[13px]"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          {[...(state.logs ?? [])].reverse().map((log: any, idx: number) => (
            <div key={idx} className="flex gap-3">
              <span style={{ color: 'var(--text-secondary)' }}>[M{log.month}]</span>
              <span
                style={{
                  color:
                    log.level === 'ERROR'
                      ? 'var(--status-error)'
                      : log.level === 'WARN'
                        ? 'var(--status-warning)'
                        : 'var(--text-primary)',
                }}
              >
                {log.message}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Reset Confirmation Warning Dialog */}
      <Dialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Confirm Simulation Reset"
      >
        <div className="space-y-4">
          <StatusBanner
            tone="warning"
            title="Irreversible State Reset"
            message={`Resetting will clear all simulated monthly snapshots, executed transactions, and violation logs back to Month 0 using seed ${seedInput} and strategy ${strategyInput}.`}
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setConfirmResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setConfirmResetOpen(false);
                await act(() =>
                  api.resetSimulation({ seed: seedInput, strategy: strategyInput })
                );
              }}
            >
              Confirm Reset to Month 0
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
