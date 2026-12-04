import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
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
  PageHeader,
  Select,
  StatusBanner,
} from '../components/ui';

export const AssetUniversePage: React.FC = () => {
  const { chartPalette } = useTheme();
  const [assets, setAssets] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAssets()
      .then((res) => {
        const list = res.assets ?? [];
        setAssets(list);
        if (list.length > 0) setSelectedAsset(list[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={2} />;

  const visible = assets.filter(
    (a) => categoryFilter === 'ALL' || a.category === categoryFilter
  );

  const chartData = (selectedAsset?.priceHistory ?? []).map((pt: any) => ({
    label: pt.month <= 0 ? `M${pt.month}` : `M+${pt.month}`,
    price: pt.price,
    scenario: pt.scenario,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulated Asset Universe"
        subtitle="14 synthetic instruments across 6 asset classes with Cholesky-correlated monthly return series."
        actions={<Badge tone="warning">Synthetic Market Data Only</Badge>}
      />

      <StatusBanner
        tone="info"
        message="All asset identifiers, prices, volatilities, and return histories are generated synthetically from a deterministic seed for portfolio simulation."
      />

      {/* Selected Instrument Price Path */}
      {selectedAsset && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[18px] font-bold" style={{ color: 'var(--accent-primary)' }}>
                  {selectedAsset.symbol}
                </span>
                <span className="text-[18px] font-bold">{selectedAsset.name}</span>
              </div>
              <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Category: {selectedAsset.category} • Current Price: {formatUsd(selectedAsset.currentPrice)} • Expected Ann. Return: {(selectedAsset.expectedAnnualReturn * 100).toFixed(1)}% • Ann. Vol: {(selectedAsset.annualizedVolatility * 100).toFixed(1)}%
              </p>
            </div>
            <Badge tone={selectedAsset.riskClassification === 'HIGH' ? 'warning' : selectedAsset.riskClassification === 'LOW' ? 'success' : 'info'}>
              {selectedAsset.riskClassification} RISK
            </Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis dataKey="label" stroke={chartPalette.axis} fontSize={11} />
                <YAxis stroke={chartPalette.axis} fontSize={12} domain={['auto', 'auto']} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: '8px',
                  }}
                  formatter={(v: any) => [formatUsd(Number(v)), 'Simulated Price']}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke={chartPalette.primary}
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Filter & Instrument Table */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-bold">Instrument Catalog ({visible.length})</h2>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">All 6 Categories</option>
            <option value="GOVERNMENT_BONDS">Government Bonds</option>
            <option value="CORPORATE_BONDS">Corporate Bonds</option>
            <option value="EQUITY_FUNDS">Equity Funds</option>
            <option value="LARGE_CAP_EQUITIES">Large-Cap Equities</option>
            <option value="GOLD">Gold</option>
            <option value="CASH_LIQUID">Cash & Liquid</option>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[14px] text-left">
            <thead className="border-b text-[13px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
              <tr>
                <th className="py-2.5 pr-4">Symbol</th>
                <th className="py-2.5 pr-4">Instrument Name</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4 text-right">Price</th>
                <th className="py-2.5 pr-4 text-right">Exp. Return</th>
                <th className="py-2.5 pr-4 text-right">Vol</th>
                <th className="py-2.5 pr-4">Risk / Liq</th>
                <th className="py-2.5 text-right">Min Ticket / Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {visible.map((a) => {
                const selected = selectedAsset?.assetId === a.assetId;
                return (
                  <tr
                    key={a.assetId}
                    onClick={() => setSelectedAsset(a)}
                    className="cursor-pointer transition-colors"
                    style={{ backgroundColor: selected ? 'var(--accent-tint)' : 'transparent' }}
                  >
                    <td className="py-2.5 pr-4 font-mono-num font-semibold" style={{ color: 'var(--accent-primary)' }}>
                      {a.symbol}
                    </td>
                    <td className="py-2.5 pr-4 font-medium">{a.name}</td>
                    <td className="py-2.5 pr-4 text-[13px]">{a.category}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num font-semibold">
                      {formatUsd(a.currentPrice)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(a.expectedAnnualReturn * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(a.annualizedVolatility * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={a.riskClassification === 'HIGH' ? 'warning' : a.riskClassification === 'LOW' ? 'success' : 'info'}>
                        {a.riskClassification} / {a.liquidityClassification}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-[13px]">
                      ${a.minimumInvestment} ({a.feeBps} bps)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
