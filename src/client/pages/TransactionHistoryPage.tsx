import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, formatUsd } from '../services/api';
import {
  Badge,
  Card,
  EmptyState,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  Select,
} from '../components/ui';

export const TransactionHistoryPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [side, setSide] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getTransactions({ search, side, category, month })
      .then(setData)
      .finally(() => setLoading(false));
  }, [search, side, category, month]);

  if (loading && !data) return <LoadingSkeleton rows={2} />;

  const txs = data?.transactions ?? [];
  const summary = data?.summary ?? { totalNotional: '0.00', totalFees: '0.00', buyCount: 0, sellCount: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaction History"
        subtitle="Immutable execution ledger. Every transaction links to a unique idempotency key and consumed Compliance Approval."
        actions={<Badge tone="info">{data?.total ?? 0} Executed Orders</Badge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Executed Volume" value={formatUsd(summary.totalNotional)} tone="accent" />
        <MetricCard label="Total Trading Fees" value={formatUsd(summary.totalFees)} />
        <MetricCard label="BUY Orders" value={summary.buyCount} tone="success" />
        <MetricCard label="SELL Orders" value={summary.sellCount} tone="warning" />
      </div>

      <Card className="p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <label htmlFor="tx-search" className="block text-[13px] font-semibold">
            Search Ledger
          </label>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3" style={{ color: 'var(--text-secondary)' }} />
            <input
              id="tx-search"
              type="text"
              placeholder="TX ID, Client ID, Symbol, or Approval ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-lg border text-[14px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        <Select label="Side" value={side} onChange={(e) => setSide(e.target.value)}>
          <option value="ALL">All Sides</option>
          <option value="BUY">BUY</option>
          <option value="SELL">SELL</option>
        </Select>

        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All Categories</option>
          <option value="GOVERNMENT_BONDS">Government Bonds</option>
          <option value="CORPORATE_BONDS">Corporate Bonds</option>
          <option value="EQUITY_FUNDS">Equity Funds</option>
          <option value="LARGE_CAP_EQUITIES">Large-Cap Equities</option>
          <option value="GOLD">Gold</option>
          <option value="CASH_LIQUID">Cash & Liquid</option>
        </Select>

        <Select label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">All Months</option>
          {Array.from({ length: 24 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={String(m)}>Month {m}</option>
          ))}
        </Select>
      </Card>

      {txs.length === 0 ? (
        <EmptyState
          title="No Executed Transactions"
          description="Advance the simulation in Market Simulation Control to generate and execute approved orders."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="border-b sticky top-0" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <tr>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">TX ID</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Side</th>
                  <th className="px-4 py-3">Asset</th>
                  <th className="px-4 py-3 text-right">Units</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Notional</th>
                  <th className="px-4 py-3 text-right">Fee</th>
                  <th className="px-4 py-3">Approval ID</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {txs.map((tx: any) => (
                  <tr key={tx.transactionId}>
                    <td className="px-4 py-2.5 font-mono-num">M{tx.month}</td>
                    <td className="px-4 py-2.5 font-mono-num text-[12px]">{tx.transactionId}</td>
                    <td className="px-4 py-2.5 font-mono-num font-semibold">
                      <Link to={`/app/clients/${tx.clientId}`} style={{ color: 'var(--accent-primary)' }}>
                        {tx.clientId}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={tx.side === 'BUY' ? 'success' : 'warning'}>{tx.side}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono-num">{tx.symbol}</td>
                    <td className="px-4 py-2.5 text-right font-mono-num">{tx.quantity}</td>
                    <td className="px-4 py-2.5 text-right font-mono-num">{formatUsd(tx.executedPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-mono-num font-semibold">{formatUsd(tx.notional)}</td>
                    <td className="px-4 py-2.5 text-right font-mono-num">{formatUsd(tx.fee)}</td>
                    <td className="px-4 py-2.5 font-mono-num text-[12px]" style={{ color: 'var(--accent-primary)' }}>
                      {tx.approvalId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
