import React, { useMemo } from 'react';
import { Database, CheckCircle2, Clock, Upload, ArrowRight, Sparkles, TrendingUp, FileText } from 'lucide-react';
import { useApp, displayName, type DatasetRow } from '../lib/appContext';
import { PageHeader, StatCard, EmptyState, Spinner } from './ui';
import type { Page } from './Sidebar';

export default function Dashboard({ navigate }: { navigate: (p: Page) => void }) {
  const { user, datasets, datasetsLoading } = useApp();

  const stats = useMemo(() => {
    const totalRows = datasets.reduce((a, d) => a + d.row_count, 0);
    return {
      datasets: datasets.length,
      rows: totalRows,
      recent: datasets.slice(0, 5),
      latest: datasets[0],
    };
  }, [datasets]);

  if (datasetsLoading && datasets.length === 0) return <Spinner label="Loading your workspace…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`Welcome back, ${displayName(user)}`}
        subtitle="Here's an overview of your analytics workspace."
        actions={
          <button onClick={() => navigate({ name: 'upload' })} className="btn-primary">
            <Upload className="h-4 w-4" /> Upload dataset
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Database className="h-5 w-5" />} label="Datasets" value={stats.datasets} sub="Files uploaded" tone="navy" />
        <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Total records" value={stats.rows.toLocaleString()} sub="Across all datasets" tone="accent" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Analyses ready" value={stats.datasets} sub="Auto-run on upload" tone="emerald" />
        <StatCard icon={<Clock className="h-5 w-5" />} label="Latest upload" value={stats.latest ? timeAgo(stats.latest.created_at) : '—'} sub={stats.latest?.name ?? 'No data yet'} tone="amber" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Recent projects</h2>
            {datasets.length > 0 && (
              <button onClick={() => navigate({ name: 'history' })} className="flex items-center gap-1 text-sm font-medium text-navy-600 hover:text-navy-700 dark:text-accent-300">
                View all <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {datasets.length === 0 ? (
            <EmptyState
              icon={<Database className="h-7 w-7" />}
              title="No datasets yet"
              message="Upload a CSV or Excel file to unlock automatic analysis, AI insights, charts, and reports."
              action={<button onClick={() => navigate({ name: 'upload' })} className="btn-primary mt-2"><Upload className="h-4 w-4" /> Upload your first dataset</button>}
            />
          ) : (
            <div className="space-y-3">
              {stats.recent.map((d) => <DatasetCard key={d.id} dataset={d} navigate={navigate} />)}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-navy-700 via-navy-800 to-accent-800 p-6 text-white shadow-xl shadow-navy-500/20">
            <Sparkles className="h-8 w-8 text-accent-300" />
            <h3 className="mt-4 text-lg font-semibold">Meet your AI analyst</h3>
            <p className="mt-2 text-sm leading-relaxed text-navy-100/85">
              Ask questions in plain English about any uploaded dataset — "Which category has the highest sales?" or "Explain this data simply." Every answer is grounded in your actual numbers.
            </p>
            <button
              onClick={() => (stats.latest ? navigate({ name: 'dataset', id: stats.latest.id, tab: 'chat' }) : navigate({ name: 'upload' }))}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/25"
            >
              Try the AI Analyst <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="card">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-navy-500" /> Data insights overview
            </h3>
            <div className="mt-4 space-y-3 text-sm">
              {datasets.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">Upload a dataset to see insights here.</p>
              ) : (
                <>
                  <InsightLine label="Largest dataset" value={largestDataset(datasets)} />
                  <InsightLine label="Total columns tracked" value={String(datasets.reduce((a, d) => a + d.column_count, 0))} />
                  <InsightLine label="Records ready for AI analysis" value={stats.rows.toLocaleString()} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InsightLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-800/60">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className="font-semibold text-slate-800 dark:text-slate-100">{value}</span>
    </div>
  );
}

function largestDataset(datasets: DatasetRow[]): string {
  return datasets.reduce((best, d) => (d.row_count > best.row_count ? d : best), datasets[0]).name;
}

function DatasetCard({ dataset, navigate }: { dataset: DatasetRow; navigate: (p: Page) => void }) {
  return (
    <button
      onClick={() => navigate({ name: 'dataset', id: dataset.id })}
      className="card group flex w-full items-center justify-between text-left"
    >
      <div className="flex items-center gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-600 transition group-hover:bg-navy-100 dark:bg-navy-800 dark:text-accent-300">
          <Database className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{dataset.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dataset.row_count.toLocaleString()} rows · {dataset.column_count} columns · {timeAgo(dataset.created_at)}
          </p>
        </div>
      </div>
      <ArrowRight className="h-5 w-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-navy-500 dark:text-slate-600" />
    </button>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}
