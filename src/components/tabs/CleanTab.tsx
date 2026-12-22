import { useMemo, useState } from 'react';
import { Download, Trash2, Eraser, TextCursorInput, ArrowDownUp, Filter, Check, Database } from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../lib/supabase';
import { fmt, type ColumnInfo, type DatasetRecord } from '../../lib/analyzer';
import { SuccessBanner, ErrorBanner } from '../ui';

type MissingStrategy = 'keep' | 'drop-row' | 'zero' | 'mean' | 'blank';

export default function CleanTab({ datasetId, datasetName, columns, rows, onError }: {
  datasetId: string;
  datasetName: string;
  columns: ColumnInfo[];
  rows: DatasetRecord[];
  onError: (e: import('../DatasetWorkspace').AiError | null) => void;
}) {
  const numericCols = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const [missingStrategy, setMissingStrategy] = useState<MissingStrategy>('keep');
  const [removeDups, setRemoveDups] = useState(false);
  const [trimWhitespace, setTrimWhitespace] = useState(true);
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [filterCol, setFilterCol] = useState('');
  const [filterVal, setFilterVal] = useState('');
  const [sortCol, setSortCol] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const result = useMemo(() => {
    let working = rows.map((r) => ({ ...r }));

    if (trimWhitespace) {
      for (const row of working) {
        for (const key of Object.keys(row)) {
          if (typeof row[key] === 'string') row[key] = (row[key] as string).trim();
        }
      }
    }

    if (removeDups) {
      const seen = new Set<string>();
      working = working.filter((row) => {
        const key = JSON.stringify(columns.map((c) => row[c.name]));
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    if (missingStrategy === 'drop-row') {
      working = working.filter((row) => columns.every((c) => row[c.name] !== null && row[c.name] !== undefined && row[c.name] !== ''));
    } else if (missingStrategy !== 'keep') {
      for (const row of working) {
        for (const c of columns) {
          const v = row[c.name];
          if (v === null || v === undefined || v === '') {
            if (missingStrategy === 'zero' && c.type === 'numeric') row[c.name] = 0;
            else if (missingStrategy === 'mean' && c.type === 'numeric') {
              const nums = rows.map((r) => Number(r[c.name])).filter(Number.isFinite);
              row[c.name] = nums.length ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4)) : 0;
            } else if (missingStrategy === 'blank') row[c.name] = '';
          }
        }
      }
    }

    if (filterCol && filterVal.trim() !== '') {
      const needle = filterVal.trim().toLowerCase();
      working = working.filter((row) => String(row[filterCol] ?? '').toLowerCase().includes(needle));
    }

    if (sortCol) {
      const dir = sortDir === 'asc' ? 1 : -1;
      working.sort((a, b) => {
        const av = a[sortCol], bv = b[sortCol];
        const an = Number(av), bn = Number(bv);
        if (isFinite(an) && isFinite(bn) && av !== '' && bv !== '') return (an - bn) * dir;
        return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
      });
    }

    const finalColumns: ColumnInfo[] = columns.map((c) => ({ ...c, name: renames[c.name] ?? c.name }));
    const renamedRows = working.map((row) => {
      const out: DatasetRecord = {};
      for (const c of columns) out[renames[c.name] ?? c.name] = row[c.name];
      return out;
    });

    return { rows: renamedRows, columns: finalColumns };
  }, [rows, columns, missingStrategy, removeDups, trimWhitespace, renames, filterCol, filterVal, sortCol, sortDir]);

  const changes = {
    removedRows: rows.length - result.rows.length,
    filledCells: missingStrategy !== 'keep' && missingStrategy !== 'drop-row'
      ? columns.reduce((acc, c) => acc + rows.filter((r) => r[c.name] === null || r[c.name] === undefined || r[c.name] === '').length, 0)
      : 0,
    renamed: Object.keys(renames).length,
  };

  const downloadCsv = () => {
    const ws = XLSX.utils.json_to_sheet(result.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cleaned');
    XLSX.writeFile(wb, `${datasetName}_cleaned.xlsx`);
  };

  const saveBack = async () => {
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    onError(null);
    const { error } = await supabase
      .from('datasets')
      .update({
        row_count: result.rows.length,
        column_count: result.columns.length,
        columns: result.columns,
        data: result.rows,
      })
      .eq('id', datasetId);
    if (error) {
      setSaveError(`Could not save the cleaned dataset: ${error.message}. You can still download it as a file.`);
    } else {
      setSaved(true);
    }
    setSaving(false);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <div className="card space-y-5">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Eraser className="h-4 w-4 text-navy-500" /> Cleaning actions</h3>

          <div>
            <label className="label">Missing values</label>
            <select value={missingStrategy} onChange={(e) => setMissingStrategy(e.target.value as MissingStrategy)} className="input">
              <option value="keep">Keep as-is (no changes)</option>
              <option value="drop-row">Remove rows with any missing value</option>
              <option value="zero">Fill numeric gaps with 0</option>
              <option value="mean">Fill numeric gaps with column average</option>
              <option value="blank">Fill gaps with empty text</option>
            </select>
          </div>

          <div className="space-y-2">
            <Toggle checked={removeDups} onChange={setRemoveDups} label="Remove duplicate rows" hint={`Detects ${fmt(rows.length - new Set(rows.map((r) => JSON.stringify(columns.map((c) => r[c.name])))).size)} duplicate rows`} />
            <Toggle checked={trimWhitespace} onChange={setTrimWhitespace} label="Trim extra spaces in text" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label"><Filter className="mr-1 inline h-3.5 w-3.5" /> Keep rows containing (optional)</label>
              <select value={filterCol} onChange={(e) => { setFilterCol(e.target.value); setFilterVal(''); }} className="input !mb-2">
                <option value="">No filter</option>
                {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
              {filterCol && (
                <input value={filterVal} onChange={(e) => setFilterVal(e.target.value)} placeholder="text to search for…" className="input" />
              )}
            </div>
            <div>
              <label className="label"><ArrowDownUp className="mr-1 inline h-3.5 w-3.5" /> Sort by (optional)</label>
              <select value={sortCol} onChange={(e) => setSortCol(e.target.value)} className="input !mb-2">
                <option value="">No sorting</option>
                {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
              {sortCol && (
                <select value={sortDir} onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')} className="input">
                  <option value="asc">Ascending (A→Z, small→large)</option>
                  <option value="desc">Descending (Z→A, large→small)</option>
                </select>
              )}
            </div>
          </div>

          {columns.length > 0 && (
            <details className="rounded-xl border border-slate-100 p-4 dark:border-navy-800">
              <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200"><TextCursorInput className="mr-1.5 inline h-4 w-4" /> Rename columns</summary>
              <div className="mt-3 grid max-h-48 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {columns.map((c) => (
                  <div key={c.name} className="flex items-center gap-2">
                    <span className="w-28 shrink-0 truncate text-xs text-slate-500 dark:text-slate-400" title={c.name}>{c.name}</span>
                    <input
                      value={renames[c.name] ?? ''}
                      onChange={(e) => setRenames((r) => ({ ...r, [c.name]: e.target.value }))}
                      placeholder={c.name}
                      className="input !py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>

        <div className="card overflow-hidden !p-0">
          <div className="border-b border-slate-100 px-5 py-3 dark:border-navy-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Cleaned preview ({result.rows.length.toLocaleString()} rows)</h3>
          </div>
          <div className="max-h-72 overflow-auto">
            <table className="min-w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 dark:bg-navy-800">
                <tr>
                  {result.columns.slice(0, 8).map((c) => (
                    <th key={c.name} className="px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">{c.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.slice(0, 50).map((row, i) => (
                  <tr key={i} className="border-t border-slate-50 dark:border-navy-800/50">
                    {result.columns.slice(0, 8).map((c) => (
                      <td key={c.name} className="max-w-[160px] truncate px-3 py-1.5 text-slate-600 dark:text-slate-300">{row[c.name] ?? <span className="italic text-slate-400">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-2">
        <div className="card sticky top-6">
          <h3 className="font-semibold text-slate-900 dark:text-white">Summary of changes</h3>
          <div className="mt-4 space-y-2 text-sm">
            <ChangeRow label="Rows before" value={rows.length.toLocaleString()} />
            <ChangeRow label="Rows after" value={result.rows.length.toLocaleString()} highlight={changes.removedRows > 0} />
            <ChangeRow label="Rows removed" value={`${changes.removedRows}`} highlight={changes.removedRows > 0} />
            {changes.filledCells > 0 && <ChangeRow label="Cells filled" value={`${changes.filledCells}`} highlight />}
            {changes.renamed > 0 && <ChangeRow label="Columns renamed" value={`${changes.renamed}`} highlight />}
          </div>

          {saved && <div className="mt-4"><SuccessBanner message="Cleaned data saved. Your original upload has been replaced by the cleaned version in this dataset." /></div>}
          {saveError && <div className="mt-4"><ErrorBanner message={saveError} /></div>}

          <div className="mt-5 space-y-2">
            <button onClick={downloadCsv} className="btn-primary w-full"><Download className="h-4 w-4" /> Download cleaned file</button>
            <button onClick={() => void saveBack()} disabled={saving || (changes.removedRows === 0 && changes.filledCells === 0 && changes.renamed === 0)} className="btn-secondary w-full">
              {saving ? <Database className="h-4 w-4 animate-pulse" /> : <Check className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save cleaned data to dataset'}
            </button>
            <p className="text-center text-[11px] text-slate-400">Saving replaces the dataset contents in the database. Download first if you want a backup.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-100 px-4 py-3 transition hover:border-navy-200 dark:border-navy-800">
      <span>
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-navy-600' : 'bg-slate-200 dark:bg-navy-700'}`}
        aria-pressed={checked}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </button>
    </label>
  );
}

function ChangeRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-800/60">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className={`font-semibold ${highlight ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'}`}>{value}</span>
    </div>
  );
}

export { Trash2 };
