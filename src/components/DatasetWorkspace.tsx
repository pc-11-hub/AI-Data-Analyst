import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3, MessageSquareText, PieChart as PieIcon, Sparkles, Wand2, FileText, ArrowLeft, ArrowRight, Loader2,
} from 'lucide-react';
import { useApp } from '../lib/appContext';
import { analyzeDataset, buildDatasetProfile, fmt, type DatasetAnalysis } from '../lib/analyzer';
import { PageHeader, EmptyState, ErrorBanner } from './ui';
import AnalysisTab from './tabs/AnalysisTab';
import ChatTab from './tabs/ChatTab';
import ChartsTab from './tabs/ChartsTab';
import InsightsTab from './tabs/InsightsTab';
import CleanTab from './tabs/CleanTab';
import ReportTab from './tabs/ReportTab';
import type { Page } from './Sidebar';

export type DatasetTab = 'analysis' | 'chat' | 'charts' | 'insights' | 'clean' | 'report';

const tabs: { key: DatasetTab; label: string; icon: React.ElementType }[] = [
  { key: 'analysis', label: 'Analysis', icon: BarChart3 },
  { key: 'chat', label: 'AI Analyst', icon: MessageSquareText },
  { key: 'charts', label: 'Charts', icon: PieIcon },
  { key: 'insights', label: 'AI Insights', icon: Sparkles },
  { key: 'clean', label: 'Clean Data', icon: Wand2 },
  { key: 'report', label: 'Report', icon: FileText },
];

export interface AiError {
  kind: 'not-configured' | 'error';
  message: string;
}

export function AiErrorBanner({ error }: { error: AiError }) {
  if (error.kind === 'not-configured') {
    return (
      <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <p className="font-semibold">AI features need one quick setup step</p>
        <p className="mt-1 leading-relaxed">{error.message}</p>
        <p className="mt-2">
          Get a free key at{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold underline">
            aistudio.google.com/apikey
          </a>
          , then add it as an edge function secret named <code className="rounded bg-amber-100 px-1 font-mono dark:bg-amber-900/60">GEMINI_API_KEY</code>. All charts and statistics already work without it.
        </p>
      </div>
    );
  }
  return <ErrorBanner message={error.message} />;
}

export default function DatasetWorkspace({ datasetId, initialTab, navigate }: { datasetId: string; initialTab: DatasetTab; navigate: (p: Page) => void }) {
  const { getDataset, datasetsLoading } = useApp();
  const [tab, setTab] = useState<DatasetTab>(initialTab);
  const [cleanError, setCleanError] = useState<AiError | null>(null);

  const dataset = getDataset(datasetId);

  useEffect(() => setTab(initialTab), [initialTab, datasetId]);

  const analysis: DatasetAnalysis | null = useMemo(
    () => (dataset ? analyzeDataset(dataset.columns, dataset.data) : null),
    [dataset]
  );

  if (datasetsLoading && !dataset) {
    return <div className="flex items-center gap-3 py-16 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading dataset…</div>;
  }
  if (!dataset || !analysis) {
    return (
      <div className="space-y-4">
        <button onClick={() => navigate({ name: 'history' })} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back to history</button>
        <EmptyState title="Dataset not found" message="This dataset may have been deleted. Pick another one from History." />
      </div>
    );
  }

  const profile = () => buildDatasetProfile(dataset.columns, dataset.data, dataset.name);

  return (
    <div className="animate-fade-in">
      <button onClick={() => navigate({ name: 'history' })} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-navy-600 dark:text-slate-400 dark:hover:text-accent-300">
        <ArrowLeft className="h-4 w-4" /> All datasets
      </button>

      <PageHeader
        title={dataset.name}
        subtitle={`${analysis.totalRows.toLocaleString()} rows · ${analysis.totalColumns} columns · uploaded ${new Date(dataset.created_at).toLocaleDateString()}`}
      />

      <div className="mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1.5 dark:border-navy-800 dark:bg-navy-900">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => { setTab(key); setCleanError(null); }}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 ${
              tab === key
                ? 'bg-gradient-to-r from-navy-600 to-accent-600 text-white shadow-md shadow-navy-500/25'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'analysis' && <AnalysisTab analysis={analysis} columns={dataset.columns} rows={dataset.data} />}
      {tab === 'chat' && <ChatTab datasetId={dataset.id} profile={profile} />}
      {tab === 'charts' && <ChartsTab columns={dataset.columns} rows={dataset.data} />}
      {tab === 'insights' && <InsightsTab datasetId={dataset.id} profile={profile} analysis={analysis} />}
      {tab === 'clean' && <CleanTab datasetId={dataset.id} datasetName={dataset.name} columns={dataset.columns} rows={dataset.data} onError={setCleanError} />}
      {tab === 'clean' && cleanError && <AiErrorBanner error={cleanError} />}
      {tab === 'report' && <ReportTab dataset={dataset} analysis={analysis} />}

      <div className="mt-8 flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 text-sm dark:border-navy-800 dark:bg-navy-900">
        <span className="text-slate-500 dark:text-slate-400">Done with this dataset?</span>
        <div className="flex gap-2">
          <button onClick={() => navigate({ name: 'upload' })} className="btn-secondary !py-2 text-xs"><ArrowRight className="h-3.5 w-3.5" /> Analyze another file</button>
          <button onClick={() => navigate({ name: 'dashboard' })} className="btn-secondary !py-2 text-xs">Dashboard</button>
        </div>
      </div>
    </div>
  );
}

export { fmt };
