import React, { useCallback, useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Loader2, ArrowRight, ShieldCheck } from 'lucide-react';
import { validateFile, parseFile, MAX_FILE_SIZE, MAX_ROWS, ACCEPTED_EXTENSIONS } from '../lib/fileParser';
import type { ColumnInfo, DatasetRecord } from '../lib/analyzer';
import { supabase } from '../lib/supabase';
import { PageHeader, ErrorBanner } from './ui';
import type { Page } from './Sidebar';

interface Parsed {
  columns: ColumnInfo[];
  rows: DatasetRecord[];
  filename: string;
}

export default function UploadPage({ navigate }: { navigate: (p: Page) => void }) {
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setParsed(null);
    const problem = validateFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setProgress(5);
    try {
      const result = await parseFile(file, setProgress);
      setParsed({ columns: result.columns, rows: result.rows, filename: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file. Please check the format and try again.');
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const saveDataset = async () => {
    if (!parsed) return;
    setBusy(true);
    setError(null);
    try {
      const name = parsed.filename.replace(/\.[^.]+$/, '');
      const { data, error: err } = await supabase
        .from('datasets')
        .insert({
          name,
          filename: parsed.filename,
          row_count: parsed.rows.length,
          column_count: parsed.columns.length,
          columns: parsed.columns,
          data: parsed.rows,
        })
        .select('id')
        .single();
      if (err) throw new Error(err.message.includes('JSON') ? 'This dataset is too large to save. Try splitting the file.' : err.message);
      if (!data?.id) throw new Error('The dataset was saved but its identifier could not be read. Check History in a moment.');
      void navigator.vibrate?.(30);
      navigate({ name: 'dataset', id: data.id, tab: 'analysis' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save the dataset. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader title="Upload data" subtitle="Drag in a CSV or Excel file to begin. Analysis runs automatically after upload." />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => !busy && inputRef.current?.click()}
        className={`relative flex min-h-[320px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition-all duration-300 ${
          dragging
            ? 'scale-[1.01] border-navy-500 bg-navy-50/70 shadow-lg dark:bg-navy-900/70'
            : 'border-slate-300 bg-white hover:border-navy-400 hover:bg-navy-50/40 dark:border-navy-700 dark:bg-navy-900 dark:hover:border-accent-500'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(',')}
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.target.value = ''; }}
        />
        {busy ? (
          <>
            <Loader2 className="h-12 w-12 animate-spin text-navy-500" />
            <p className="mt-4 font-medium text-slate-700 dark:text-slate-200">Processing your file…</p>
            <div className="mt-4 h-2 w-64 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
              <div className="h-full rounded-full bg-gradient-to-r from-navy-500 to-accent-500 transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-400">{progress}%</p>
          </>
        ) : (
          <>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-500 to-accent-600 text-white shadow-lg shadow-navy-500/30">
              <Upload className="h-7 w-7" />
            </div>
            <p className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">Drag & drop your file here</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">or click to browse your computer</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {['CSV', 'XLSX', 'XLS'].map((ext) => (
                <span key={ext} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">{ext}</span>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Max {MAX_FILE_SIZE / 1024 / 1024} MB · up to {MAX_ROWS.toLocaleString()} rows · private to your account
            </p>
          </>
        )}
      </div>

      {parsed && (
        <div className="mt-6 animate-slide-up card">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900 dark:text-white">{parsed.filename}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {parsed.rows.length.toLocaleString()} rows · {parsed.columns.length} columns detected
              </p>
            </div>
            <button onClick={() => void saveDataset()} disabled={busy} className="btn-primary shrink-0">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Analyze this dataset'} {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-5 overflow-x-auto rounded-xl border border-slate-100 dark:border-navy-800">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 dark:border-navy-800 dark:bg-navy-800/50">
                  {parsed.columns.slice(0, 6).map((c) => (
                    <th key={c.name} className="px-4 py-2.5 text-left font-semibold text-slate-700 dark:text-slate-200">
                      {c.name}
                      <span className="ml-2 rounded-full bg-navy-50 px-1.5 py-0.5 text-[10px] font-medium text-navy-600 dark:bg-navy-700 dark:text-accent-300">{c.type}</span>
                    </th>
                  ))}
                  {parsed.columns.length > 6 && <th className="px-4 py-2.5 text-slate-400">+{parsed.columns.length - 6} more</th>}
                </tr>
              </thead>
              <tbody>
                {parsed.rows.slice(0, 5).map((row, i) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0 dark:border-navy-800/50">
                    {parsed.columns.slice(0, 6).map((c) => (
                      <td key={c.name} className="max-w-[220px] truncate px-4 py-2 text-slate-600 dark:text-slate-300">
                        {row[c.name] === null || row[c.name] === undefined ? <span className="italic text-slate-400">empty</span> : String(row[c.name])}
                      </td>
                    ))}
                    {parsed.columns.length > 6 && <td />}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
