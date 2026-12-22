import { useState } from 'react';
import { Sparkles, RefreshCw, TrendingUp, TrendingDown, Info, Lightbulb } from 'lucide-react';
import { callAiInsights, AiNotConfiguredError } from '../../lib/ai';
import type { DatasetAnalysis } from '../../lib/analyzer';
import { supabase } from '../../lib/supabase';
import { AiErrorBanner, type AiError } from '../DatasetWorkspace';

interface InsightItem {
  title: string;
  finding: string;
  recommendation: string;
  severity: 'info' | 'positive' | 'warning';
}

const severityStyles: Record<InsightItem['severity'], { icon: React.ElementType; badge: string; ring: string; label: string }> = {
  positive: { icon: TrendingUp, badge: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300', ring: 'hover:border-emerald-200', label: 'Opportunity' },
  warning: { icon: TrendingDown, badge: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300', ring: 'hover:border-amber-200', label: 'Watch out' },
  info: { icon: Info, badge: 'bg-navy-50 text-navy-600 dark:bg-navy-800 dark:text-accent-300', ring: 'hover:border-navy-200', label: 'Finding' },
};

export default function InsightsTab({ datasetId, profile, analysis }: { datasetId: string; profile: () => string; analysis: DatasetAnalysis }) {
  const [items, setItems] = useState<InsightItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AiError | null>(null);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const raw = await callAiInsights(profile());
      const cleaned = raw.replace(/```json?|```/g, '').trim();
      const start = cleaned.indexOf('[');
      const end = cleaned.lastIndexOf(']');
      if (start === -1 || end === -1) throw new Error('The AI response was not in the expected format. Try generating again.');
      let parsed: InsightItem[];
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        throw new Error('The AI response could not be parsed. Try generating again.');
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('The AI returned no insights. Try again.');
      const valid = parsed
        .filter((p) => p && typeof p.title === 'string' && typeof p.finding === 'string')
        .map((p) => ({
          title: p.title,
          finding: p.finding,
          recommendation: typeof p.recommendation === 'string' ? p.recommendation : '',
          severity: (['info', 'positive', 'warning'] as const).includes(p.severity) ? p.severity : 'info',
        }));
      if (valid.length === 0) throw new Error('The AI returned no usable insights. Try again.');
      setItems(valid);
      await supabase.from('insights').insert({ dataset_id: datasetId, items: valid });
    } catch (err) {
      if (err instanceof AiNotConfiguredError) setError({ kind: 'not-configured', message: err.message });
      else setError({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to generate insights.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl bg-gradient-to-r from-navy-700 to-accent-700 p-6 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <Sparkles className="mt-0.5 h-7 w-7 shrink-0 text-accent-300" />
          <div>
            <h3 className="font-semibold">AI Insights Generator</h3>
            <p className="mt-1 text-sm text-navy-100/85">
              Finds key findings, trends and opportunities from this dataset's actual statistics — {analysis.totalRows.toLocaleString()} rows, {analysis.totalColumns} columns, quality score {analysis.qualityScore}/100.
            </p>
          </div>
        </div>
        <button onClick={() => void generate()} disabled={busy} className="btn-primary shrink-0 !bg-white !bg-none !text-navy-700 hover:!text-navy-900">
          {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? 'Analyzing…' : items ? 'Regenerate' : 'Generate insights'}
        </button>
      </div>

      {error && <AiErrorBanner error={error} />}

      {busy && !items && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse space-y-3">
              <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-navy-800" />
              <div className="h-3 w-full rounded bg-slate-100 dark:bg-navy-800/70" />
              <div className="h-3 w-5/6 rounded bg-slate-100 dark:bg-navy-800/70" />
              <div className="h-3 w-4/6 rounded bg-slate-100 dark:bg-navy-800/70" />
            </div>
          ))}
        </div>
      )}

      {items && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item, i) => {
            const style = severityStyles[item.severity];
            const Icon = style.icon;
            return (
              <div key={i} className={`card animate-fade-in ${style.ring}`} style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white">{item.title}</h4>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.badge}`}><Icon className="h-4 w-4" /></span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.finding}</p>
                {item.recommendation && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-navy-800/60 dark:text-slate-300">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span><strong className="font-semibold">Recommendation:</strong> {item.recommendation}</span>
                  </div>
                )}
                <span className="mt-3 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-navy-800 dark:text-slate-400">{style.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {!items && !busy && !error && (
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">Click "Generate insights" to let the AI analyst study this dataset.</p>
      )}
    </div>
  );
}
