import { useMemo, useRef, useState } from 'react';
import {
  BarChart, LineChart, AreaChart, ScatterChart, PieChart, ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, Bar, Line, Area, Scatter, Pie, Cell,
} from 'recharts';
import { Download, Palette } from 'lucide-react';
import { fmt, type ColumnInfo, type DatasetRecord } from '../../lib/analyzer';
import { EmptyState } from '../ui';

type ChartKind = 'bar' | 'line' | 'area' | 'pie' | 'scatter' | 'histogram';

const CHART_LABELS: Record<ChartKind, string> = {
  bar: 'Bar', line: 'Line', area: 'Area', pie: 'Pie / Donut', scatter: 'Scatter', histogram: 'Histogram',
};

const COLORS = ['#2d55ac', '#6b3fe0', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6'];

export default function ChartsTab({ columns, rows }: { columns: ColumnInfo[]; rows: DatasetRecord[] }) {
  const numericCols = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const catCols = useMemo(() => columns.filter((c) => c.type === 'categorical'), [columns]);
  const dateCols = useMemo(() => columns.filter((c) => c.type === 'date'), [columns]);
  const axisOptions = useMemo(() => [...dateCols, ...catCols, ...numericCols], [dateCols, catCols, numericCols]);

  const [kind, setKind] = useState<ChartKind>(numericCols.length > 0 && catCols.length > 0 ? 'bar' : 'histogram');
  const [xCol, setXCol] = useState(axisOptions[0]?.name ?? '');
  const [yCol, setYCol] = useState(numericCols[0]?.name ?? '');
  const [donut, setDonut] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  const title = useMemo(() => {
    if (kind === 'histogram') return `Distribution of ${xCol}`;
    if (kind === 'scatter') return `${yCol} vs ${xCol}`;
    if (kind === 'bar' || kind === 'line' || kind === 'area') return `${yCol} by ${xCol}`;
    return `Share of ${yCol} by ${xCol}`;
  }, [kind, xCol, yCol]);

  const data = useMemo(() => {
    if (!xCol) return [];
    if (kind === 'histogram') {
      const nums = rows.map((r) => Number(r[xCol])).filter((n) => isFinite(n));
      if (nums.length === 0) return [];
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      const bins = Math.min(20, Math.max(5, Math.ceil(Math.sqrt(nums.length))));
      const width = (max - min) / bins || 1;
      const buckets = Array.from({ length: bins }, (_, i) => ({
        bin: `${fmt(min + i * width)}–${fmt(min + (i + 1) * width)}`,
        count: 0,
      }));
      for (const n of nums) {
        const idx = Math.min(bins - 1, Math.floor((n - min) / width));
        buckets[idx].count += 1;
      }
      return buckets;
    }
    if (kind === 'scatter') {
      return rows
        .map((r) => ({ x: r[xCol], y: r[yCol] }))
        .filter((p) => p.x !== null && p.y !== null && isFinite(Number(p.x)) && isFinite(Number(p.y)))
        .slice(0, 800)
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
    }
    const groups = new Map<string, { total: number; count: number }>();
    for (const row of rows) {
      const key = String(row[xCol] ?? '(blank)');
      const val = Number(row[yCol]);
      const g = groups.get(key) ?? { total: 0, count: 0 };
      if (isFinite(val)) {
        g.total += val;
        g.count += 1;
      }
      groups.set(key, g);
    }
    const entries = [...groups.entries()];
    const limited = entries.length > 12
      ? entries.sort((a, b) => b[1].total - a[1].total).slice(0, 11).concat([['Other', entries.slice(11).reduce((s, [, g]) => ({ total: s.total + g.total, count: s.count + g.count }), { total: 0, count: 0 })]])
      : entries;
    return limited.map(([k, g]) => ({ name: k, value: g.total, count: g.count }));
  }, [rows, xCol, yCol, kind]);

  const downloadPng = () => {
    const node = chartRef.current?.querySelector('.recharts-wrapper') as HTMLElement | null;
    if (!node) return;
    import('html2canvas').then(async (mod) => {
      const canvas = await mod.default(node, { backgroundColor: document.documentElement.classList.contains('dark') ? '#131f3a' : '#ffffff', scale: 2 });
      const link = document.createElement('a');
      link.download = `${title.replace(/[^\w-]+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  };

  if (!xCol || (!yCol && kind !== 'histogram')) {
    return <EmptyState icon={<Palette className="h-7 w-7" />} title="Not enough columns" message="This dataset needs at least one numeric and one other column to build charts." />;
  }

  const hasData = data.length > 0;

  const renderChart = () => {
    switch (kind) {
      case 'bar':
        return (
          <BarChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={data.length > 6 ? -20 : 0} height={data.length > 6 ? 50 : 30} textAnchor={data.length > 6 ? 'end' : 'middle'} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip formatter={(v) => fmt(Number(v))} />
            {data.length > 1 && <Legend />}
            <Bar dataKey="value" name={yCol} radius={[6, 6, 0, 0]}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        );
      case 'line':
        return (
          <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip formatter={(v) => fmt(Number(v))} />
            <Line type="monotone" dataKey="value" name={yCol} stroke={COLORS[0]} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          </LineChart>
        );
      case 'area':
        return (
          <AreaChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
            <defs>
              <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.55} />
                <stop offset="100%" stopColor={COLORS[0]} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip formatter={(v) => fmt(Number(v))} />
            <Area type="monotone" dataKey="value" name={yCol} stroke={COLORS[0]} strokeWidth={2} fill="url(#areaFill)" />
          </AreaChart>
        );
      case 'pie':
        return (
          <PieChart>
            <Tooltip formatter={(v) => fmt(Number(v))} />
            <Legend />
            <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={donut ? 70 : 0} outerRadius={130} paddingAngle={2} label={(p: { name?: string }) => p.name ?? ''}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
          </PieChart>
        );
      case 'scatter':
        return (
          <ScatterChart margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis dataKey="x" name={xCol} type="number" tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} />
            <YAxis dataKey="y" name={yCol} type="number" tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} />
            <Scatter data={data} fill={COLORS[1]} />
          </ScatterChart>
        );
      case 'histogram':
        return (
          <BarChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
            <XAxis dataKey="bin" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={60} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" name="Frequency" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
          </BarChart>
        );
    }
  };

  return (
    <div className="space-y-5">
      <div className="card !p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label !mb-1 text-xs">Chart type</label>
            <select value={kind} onChange={(e) => setKind(e.target.value as ChartKind)} className="input !w-auto !py-2 text-sm">
              {Object.entries(CHART_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          {kind !== 'histogram' && kind !== 'scatter' && (
            <div>
              <label className="label !mb-1 text-xs">Measure (Y)</label>
              <select value={yCol} onChange={(e) => setYCol(e.target.value)} className="input !w-auto !py-2 text-sm">
                {numericCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label !mb-1 text-xs">{kind === 'histogram' ? 'Column' : kind === 'scatter' ? 'X axis' : 'Group by (X)'}</label>
            <select value={xCol} onChange={(e) => setXCol(e.target.value)} className="input !w-auto !py-2 text-sm">
              {(kind === 'histogram' ? numericCols : axisOptions).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          {kind === 'pie' && (
            <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={donut} onChange={(e) => setDonut(e.target.checked)} className="h-4 w-4 accent-navy-600" />
              Donut style
            </label>
          )}
          <button onClick={downloadPng} disabled={!hasData} className="btn-secondary ml-auto !py-2 text-xs">
            <Download className="h-3.5 w-3.5" /> Download PNG
          </button>
        </div>
      </div>

      <div className="card" ref={chartRef}>
        <h3 className="mb-1 text-center text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p className="mb-4 text-center text-xs text-slate-400">
          {hasData ? `Based on ${rows.length.toLocaleString()} rows` : 'No plottable values for this selection'}
        </p>
        {hasData ? (
          <ResponsiveContainer width="100%" height={380}>
            {renderChart()}
          </ResponsiveContainer>
        ) : (
          <p className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">Pick different columns — these ones have no plottable numeric values.</p>
        )}
      </div>
    </div>
  );
}
