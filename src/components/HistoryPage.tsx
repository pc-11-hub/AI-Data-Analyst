import { useMemo, useState } from 'react';
import { Search, Database, Trash2, ArrowRight, FileText, MessageSquareText, Download } from 'lucide-react';
import { useApp } from '../lib/appContext';
import { supabase } from '../lib/supabase';
import * as XLSX from 'xlsx';
import { PageHeader, EmptyState, Spinner } from './ui';
import type { Page } from './Sidebar';

export default function HistoryPage({ navigate }: { navigate: (p: Page) => void }) {
  const { datasets, datasetsLoading, refreshDatasets } = useApp();
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return datasets;
    return datasets.filter((d) => d.name.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q));
  }, [datasets, query]);

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" and all of its analyses, chats, insights and reports? This cannot be undone.`)) return;
    setDeleting(id);
    const { error } = await supabase.from('datasets').delete().eq('id', id);
    if (error) {
      window.alert(`Could not delete the dataset: ${error.message}`);
    } else {
      await refreshDatasets();
    }
    setDeleting(null);
  };

  const download = (id: string) => {
    const d = datasets.find((x) => x.id === id);
    if (!d) return;
    const ws = XLSX.utils.json_to_sheet(d.data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, `${d.name}.xlsx`);
  };

  if (datasetsLoading && datasets.length === 0) return <Spinner label="Loading history…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Analysis history" subtitle={`${datasets.length} dataset${datasets.length === 1 ? '' : 's'} in your workspace.`} />

      {datasets.length > 0 && (
        <div className="relative mb-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or filename…"
            className="input !pl-10"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Database className="h-7 w-7" />}
          title={query ? 'No matches found' : 'No history yet'}
          message={query ? `Nothing matches "${query}". Try a different search.` : 'Datasets you upload will appear here, ready to reopen anytime.'}
          action={!query ? <button onClick={() => navigate({ name: 'upload' })} className="btn-primary mt-2">Upload a dataset</button> : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((d) => (
            <div key={d.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
              <button onClick={() => navigate({ name: 'dataset', id: d.id })} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-600 dark:bg-navy-800 dark:text-accent-300">
                  <Database className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-white">{d.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {d.row_count.toLocaleString()} rows · {d.column_count} columns · uploaded {new Date(d.created_at).toLocaleDateString()}
                  </p>
                </div>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                <button onClick={() => navigate({ name: 'dataset', id: d.id, tab: 'chat' })} title="Open AI chat" className="rounded-lg p-2 text-slate-400 transition hover:bg-navy-50 hover:text-navy-600 dark:hover:bg-navy-800 dark:hover:text-accent-300">
                  <MessageSquareText className="h-4 w-4" />
                </button>
                <button onClick={() => navigate({ name: 'dataset', id: d.id, tab: 'report' })} title="View report" className="rounded-lg p-2 text-slate-400 transition hover:bg-navy-50 hover:text-navy-600 dark:hover:bg-navy-800 dark:hover:text-accent-300">
                  <FileText className="h-4 w-4" />
                </button>
                <button onClick={() => download(d.id)} title="Download data" className="rounded-lg p-2 text-slate-400 transition hover:bg-navy-50 hover:text-navy-600 dark:hover:bg-navy-800 dark:hover:text-accent-300">
                  <Download className="h-4 w-4" />
                </button>
                <button onClick={() => void remove(d.id, d.name)} disabled={deleting === d.id} title="Delete dataset" className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50">
                  <Trash2 className={deleting === d.id ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
                </button>
                <button onClick={() => navigate({ name: 'dataset', id: d.id })} className="btn-secondary !px-3 !py-2 text-xs">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
