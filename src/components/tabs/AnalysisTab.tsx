import { useMemo, useState } from 'react';
import { ShieldCheck, AlertTriangle, Copy, Trash2, Hash, Calendar, Tags } from 'lucide-react';
import { fmt, type DatasetAnalysis, type ColumnInfo, type DatasetRecord } from '../../lib/analyzer';

export default function AnalysisTab({ analysis, columns, rows }: { analysis: DatasetAnalysis; columns: ColumnInfo[]; rows: DatasetRecord[] }) {
  const [showAllCols, setShowAllCols] = useState(false);
  const visible = showAllCols ? analysis.columnAnalyses : analysis.columnAnalyses.slice(0, 8);

  const numericCols = useMemo(() => analysis.columnAnalyses.filter((c) => c.numeric && c.numeric.count > 0), [analysis]);
  const catCols = useMemo(() => analysis.columnAnalyses.filter((c) => c.categorical?.unique ?? 0 > 0), [analysis]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat icon={<Hash className="h-4 w-4" />} label="Rows" value={analysis.totalRows.toLocaleString()} />
        <MiniStat icon={<Tags className="h-4 w-4" />} label="Columns" value={String(analysis.totalColumns)} />
        <MiniStat icon={<AlertTriangle className="h-4 w-4" />} label="Missing cells" value={fmt(analysis.totalMissing)} />
        <MiniStat icon={<Copy className="h-4 w-4" />} label="Duplicate rows" value={fmt(analysis.totalDuplicates)} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Data quality</h3>
          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0">
              <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3.5" className="stroke-slate-100 dark:stroke-navy-800" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none" strokeWidth="3.5" strokeLinecap="round"
                  className="transition-all duration-1000"
                  stroke={analysis.qualityScore >= 75 ? '#10b981' : analysis.qualityScore >= 50 ? '#f59e0b' : '#ef4444'}
                  strokeDasharray={`${(analysis.qualityScore / 100) * 100} 100`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-lg font-bold text-slate-800 dark:text-white">{analysis.qualityScore}</div>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{analysis.qualityLabel}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Based on {analysis.totalMissing === 0 ? 'zero missing values' : `${fmt(analysis.totalMissing)} missing values`} and {analysis.totalDuplicates === 0 ? 'no duplicates' : `${fmt(analysis.totalDuplicates)} duplicate rows`}.
              </p>
              <p className="mt-1 text-xs text-slate-400">Approx. size: {analysis.memoryEstimate}</p>
            </div>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <h3 className="font-semibold text-slate-900 dark:text-white">Column types</h3>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <TypePill icon={<Hash className="h-4 w-4" />} label="Numeric" count={analysis.columns.filter((c) => c.type === 'numeric').length} />
            <TypePill icon={<Calendar className="h-4 w-4" />} label="Date" count={analysis.columns.filter((c) => c.type === 'date').length} />
            <TypePill icon={<Tags className="h-4 w-4" />} label="Categorical" count={analysis.columns.filter((c) => c.type === 'categorical').length} />
          </div>
          {analysis.missingByColumn.some((m) => m.missing > 0) ? (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Missing values by column</p>
              <div className="space-y-1.5">
                {analysis.missingByColumn.filter((m) => m.missing > 0).slice(0, 5).map((m) => (
                  <div key={m.name} className="flex items-center gap-3 text-xs">
                    <span className="w-32 shrink-0 truncate text-slate-600 dark:text-slate-300">{m.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.max(2, m.pct)}%` }} />
                    </div>
                    <span className="w-14 text-right font-medium text-amber-600 dark:text-amber-300">{fmt(m.missing)} ({m.pct.toFixed(0)}%)</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">No missing values detected — every cell is populated.</p>
          )}
        </div>
      </div>

      <div className="card overflow-hidden !p-0">
        <div className="border-b border-slate-100 px-6 py-4 dark:border-navy-800">
          <h3 className="font-semibold text-slate-900 dark:text-white">Statistical summary</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Computed on the full dataset ({rows.length.toLocaleString()} rows).</p>
        </div>
        {numericCols.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No numeric columns were detected, so there are no numerical statistics to show.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:border-navy-800 dark:bg-navy-800/50 dark:text-slate-400">
                  <th className="px-4 py-2.5 text-left font-semibold">Column</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Mean</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Median</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Std dev</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Min</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Max</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Outliers</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Unique</th>
                </tr>
              </thead>
              <tbody>
                {numericCols.map((c) => {
                  const s = c.numeric!;
                  return (
                    <tr key={c.name} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 dark:border-navy-800/50 dark:hover:bg-navy-800/30">
                      <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-100">{c.name}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{fmt(s.mean)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{fmt(s.median)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{fmt(s.stdDev)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{fmt(s.min)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{fmt(s.max)}</td>
                      <td className="px-4 py-2.5 text-right">
                        {s.outliers > 0
                          ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">{s.outliers}</span>
                          : <span className="text-slate-300 dark:text-slate-600">0</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{s.unique}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="font-semibold text-slate-900 dark:text-white">Categorical columns</h3>
        {catCols.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No text/category columns detected.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {(showAllCols ? catCols : catCols.slice(0, 6)).map((c) => (
              <div key={c.name} className="rounded-xl border border-slate-100 p-4 dark:border-navy-800">
                <div className="flex items-center justify-between">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-100">{c.name}</p>
                  <span className="text-xs text-slate-400">{c.categorical!.unique} unique</span>
                </div>
                <div className="mt-2 space-y-1">
                  {c.categorical!.topValues.slice(0, 4).map((tv) => {
                    const total = rows.length || 1;
                    return (
                      <div key={tv.value} className="flex items-center gap-2 text-xs">
                        <span className="w-24 shrink-0 truncate text-slate-500 dark:text-slate-400">{tv.value}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                          <div className="h-full rounded-full bg-gradient-to-r from-navy-500 to-accent-500" style={{ width: `${(tv.count / total) * 100}%` }} />
                        </div>
                        <span className="w-10 text-right text-slate-500 dark:text-slate-400">{tv.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {catCols.length > 6 && (
              <button onClick={() => setShowAllCols((s) => !s)} className="col-span-full text-sm font-medium text-navy-600 hover:underline dark:text-accent-300">
                {showAllCols ? 'Show fewer' : `Show all ${catCols.length} categorical columns`}
              </button>
            )}
          </div>
        )}
      </div>

      {analysis.correlations.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-slate-900 dark:text-white">Correlation analysis</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pearson correlation (r) between numeric column pairs. |r| above 0.5 suggests a strong relationship.</p>
          <div className="mt-4 space-y-2">
            {analysis.correlations.slice(0, 8).map(({ a, b, r }) => (
              <div key={`${a}-${b}`} className="flex items-center gap-3 text-sm">
                <span className="w-40 shrink-0 truncate text-slate-700 dark:text-slate-200">{a} ↔ {b}</span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                  <div
                    className={`h-full rounded-full ${r > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.min(100, Math.abs(r) * 100)}%` }}
                  />
                </div>
                <span className={`w-14 text-right font-semibold ${r > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{r.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card flex items-center gap-3 !p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-600 dark:bg-navy-800 dark:text-accent-300">{icon}</div>
      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-lg font-bold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}

function TypePill({ icon, label, count }: { icon: React.ReactNode; label: string; count: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800/60">
      <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-white text-navy-600 shadow-sm dark:bg-navy-900 dark:text-accent-300">{icon}</div>
      <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{count}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}
