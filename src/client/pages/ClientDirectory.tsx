import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Search, Star } from 'lucide-react';
import { api, formatPct, formatUsd } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Badge,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Select,
} from '../components/ui';

type SortField = 'clientId' | 'currentNav' | 'overallReturnPct' | 'investmentHorizonYears';

export const ClientDirectory: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [risk, setRisk] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortField>('clientId');
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getClients({ search, risk, category, status: statusFilter })
      .then((res) => setClients(res.clients ?? []))
      .finally(() => setLoading(false));
  }, [search, risk, category, statusFilter]);

  const sortedClients = useMemo(() => {
    const copy = [...clients];
    copy.sort((a, b) => {
      const va = a[sortBy];
      const vb = b[sortBy];
      const cmp =
        typeof va === 'number' && typeof vb === 'number'
          ? va - vb
          : String(va).localeCompare(String(vb));
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [clients, sortBy, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortBy === field) setSortAsc((v) => !v);
    else {
      setSortBy(field);
      setSortAsc(field === 'clientId');
    }
  };

  const watchlist = new Set(user?.savedWatchlistClientIds ?? []);

  const toggleWatchlist = async (clientId: string) => {
    const next = new Set(watchlist);
    if (next.has(clientId)) next.delete(clientId);
    else next.add(clientId);
    await api.updateUserPreferences({ savedWatchlistClientIds: Array.from(next) });
    await refreshUser();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Directory"
        subtitle="50 distinct client accounts with individual risk tolerances, investment horizons, and compliance mandates."
        actions={
          <Badge tone="info" className="text-[13px] px-3 py-1">
            Showing {sortedClients.length} accounts
          </Badge>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[240px] space-y-1.5">
          <label htmlFor="client-search" className="block text-[13px] font-semibold">
            Search Clients
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-3"
              style={{ color: 'var(--text-secondary)' }}
            />
            <input
              id="client-search"
              type="text"
              placeholder="Search Client ID, name, or goal..."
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

        <Select
          label="Risk Tolerance"
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
        >
          <option value="ALL">All Risk Levels</option>
          <option value="LOW">LOW</option>
          <option value="MODERATE">MODERATE</option>
          <option value="HIGH">HIGH</option>
        </Select>

        <Select
          label="Client Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          <option value="CONSERVATIVE">CONSERVATIVE</option>
          <option value="MODERATE">MODERATE</option>
          <option value="BALANCED">BALANCED</option>
          <option value="GROWTH">GROWTH</option>
          <option value="AGGRESSIVE">AGGRESSIVE</option>
        </Select>

        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PAUSED">PAUSED</option>
          <option value="POLICY_BLOCKED">POLICY_BLOCKED</option>
        </Select>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : sortedClients.length === 0 ? (
        <EmptyState
          title="No matching clients"
          description="Adjust your search query or risk/status filters to view client mandates."
        />
      ) : (
        <>
          {/* Desktop / Tablet Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[14px] text-left">
                <thead
                  className="border-b text-[13px]"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <tr>
                    <th className="px-4 py-3 w-10" aria-label="Watchlist" />
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => toggleSort('clientId')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                        Client ID <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Client Name & Goal</th>
                    <th className="px-4 py-3">Risk Category</th>
                    <th className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleSort('investmentHorizonYears')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                        Horizon <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Initial Amount</th>
                    <th className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleSort('currentNav')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                        Current Value <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleSort('overallReturnPct')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                        Return <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {sortedClients.map((c) => {
                    const starred = watchlist.has(c.clientId);
                    return (
                      <tr key={c.clientId} className="hover:opacity-95">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(c.clientId)}
                            aria-label={`Toggle watchlist for ${c.clientId}`}
                            className="cursor-pointer"
                            style={{ color: starred ? 'var(--status-warning)' : 'var(--text-muted)' }}
                          >
                            <Star className="w-4 h-4" fill={starred ? 'currentColor' : 'none'} />
                          </button>
                        </td>
                        <td className="px-4 py-3 font-mono-num font-semibold">
                          <Link
                            to={`/app/clients/${c.clientId}`}
                            className="hover:underline"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            {c.clientId}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <Link to={`/app/clients/${c.clientId}`} className="font-semibold hover:underline">
                            {c.name}
                          </Link>
                          <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                            {c.investmentGoal.replace(/_/g, ' ')}
                            {c.restrictedCategories.length > 0 &&
                              ` • Excl: ${c.restrictedCategories.join(', ')}`}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={c.riskTolerance === 'LOW' ? 'info' : c.riskTolerance === 'HIGH' ? 'warning' : 'neutral'}>
                            {c.clientCategory}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num">
                          {c.investmentHorizonYears}Y
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num">
                          {formatUsd(c.initialInvestment)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-semibold">
                          {formatUsd(c.currentNav)}
                        </td>
                        <td
                          className="px-4 py-3 text-right font-mono-num font-semibold"
                          style={{
                            color: c.overallReturnPct >= 0 ? 'var(--status-success)' : 'var(--status-error)',
                          }}
                        >
                          {formatPct(c.overallReturnPct)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={c.status === 'ACTIVE' ? 'success' : 'warning'}>{c.status}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Responsive Mobile Cards (390px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {sortedClients.map((c) => (
              <Card key={c.clientId} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/app/clients/${c.clientId}`}
                      className="font-mono-num font-bold text-[15px] hover:underline"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      {c.clientId}
                    </Link>
                    <div className="font-semibold text-[15px]">{c.name}</div>
                  </div>
                  <Badge tone="success">{c.status}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t text-[13px]" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Value:</span>{' '}
                    <span className="font-mono-num font-semibold">{formatUsd(c.currentNav)}</span>
                  </div>
                  <div className="text-right">
                    <span style={{ color: 'var(--text-secondary)' }}>Return:</span>{' '}
                    <span
                      className="font-mono-num font-semibold"
                      style={{ color: c.overallReturnPct >= 0 ? 'var(--status-success)' : 'var(--status-error)' }}
                    >
                      {formatPct(c.overallReturnPct)}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk:</span> {c.clientCategory}
                  </div>
                  <div className="text-right font-mono-num">{c.investmentHorizonYears}Y Horizon</div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
