import { useState } from 'react';
import { FileText, Download, Loader2 } from 'lucide-react';
import type { DatasetAnalysis } from '../../lib/analyzer';
import { fmt } from '../../lib/analyzer';
import type { DatasetRow } from '../../lib/appContext';

export default function ReportTab({ dataset, analysis }: { dataset: DatasetRow; analysis: DatasetAnalysis }) {
  const [busy, setBusy] = useState(false);

  const generatePdf = async () => {
    setBusy(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 56;
      let y = margin;

      const brand: [number, number, number] = [45, 85, 172];
      const slate: [number, number, number] = [71, 85, 105];

      const ensureSpace = (needed: number) => {
        if (y + needed > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
      };

      const heading = (text: string) => {
        ensureSpace(40);
        doc.setFillColor(...brand);
        doc.rect(margin, y - 14, 4, 18, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42);
        doc.text(text, margin + 12, y);
        y += 26;
      };

      const body = (text: string, size = 10) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(size);
        doc.setTextColor(...slate);
        const lines = doc.splitTextToSize(text, pageWidth - margin * 2 - 12);
        for (const line of lines) {
          ensureSpace(16);
          doc.text(line, margin + 12, y);
          y += 14;
        }
        y += 4;
      };

      // Cover header
      doc.setFillColor(...brand);
      doc.rect(0, 0, pageWidth, 110, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(255, 255, 255);
      doc.text('DataGenius AI — Analysis Report', margin, 56);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(12);
      doc.text(`Dataset: ${dataset.name} (${dataset.filename})`, margin, 80);
      doc.text(`Generated: ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}`, margin, 97);
      y = 150;

      heading('1. Dataset Overview');
      body(`${dataset.name} contains ${analysis.totalRows.toLocaleString()} rows and ${analysis.totalColumns} columns (approximately ${analysis.memoryEstimate}). Column breakdown: ${analysis.columns.filter((c) => c.type === 'numeric').length} numeric, ${analysis.columns.filter((c) => c.type === 'date').length} date, ${analysis.columns.filter((c) => c.type === 'categorical').length} categorical. Columns: ${analysis.columns.map((c) => c.name).join(', ')}.`);

      heading('2. Data Quality Analysis');
      body(`Overall quality score: ${analysis.qualityScore}/100 (${analysis.qualityLabel}). Missing cells: ${fmt(analysis.totalMissing)} of ${(analysis.totalRows * analysis.totalColumns).toLocaleString()}. Duplicate rows: ${fmt(analysis.totalDuplicates)}.`);
      const missingCols = analysis.missingByColumn.filter((m) => m.missing > 0);
      if (missingCols.length) {
        body(`Columns with missing values: ${missingCols.map((m) => `${m.name} (${m.missing}, ${m.pct.toFixed(1)}%)`).join('; ')}.`);
      } else {
        body('No missing values were detected in any column.');
      }

      heading('3. Statistical Summary');
      const numericCols = analysis.columnAnalyses.filter((c) => c.numeric && c.numeric.count > 0);
      if (numericCols.length === 0) {
        body('No numeric columns were detected, so no numerical statistics are available.');
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        const headers = ['Column', 'Mean', 'Median', 'Std', 'Min', 'Max'];
        const colX = [margin + 12, margin + 160, margin + 240, margin + 320, margin + 390, margin + 455];
        ensureSpace(20);
        headers.forEach((h, i) => doc.text(h, colX[i], y));
        y += 4;
        doc.setDrawColor(226, 232, 240);
        doc.line(margin + 12, y, pageWidth - margin, y);
        y += 12;
        doc.setFont('helvetica', 'normal');
        for (const c of numericCols) {
          const s = c.numeric!;
          ensureSpace(16);
          const vals = [c.name.slice(0, 22), fmt(s.mean), fmt(s.median), fmt(s.stdDev), fmt(s.min), fmt(s.max)];
          vals.forEach((v, i) => doc.text(String(v), colX[i], y));
          y += 14;
        }
        y += 6;
      }

      heading('4. Key AI Insights');
      const { data: insightRows } = await dataset_query_insights(dataset.id);
      if (insightRows && insightRows.length > 0) {
        const items = insightRows[0].items as { title: string; finding: string; recommendation?: string }[];
        for (const item of items) {
          ensureSpace(30);
          body(`• ${item.title}: ${item.finding}`, 10);
          if (item.recommendation) body(`Recommendation: ${item.recommendation}`, 9);
        }
      } else {
        body('AI insights were not generated for this dataset yet. Open the AI Insights tab and click "Generate insights", then create the report again to include them.');
      }

      heading('5. Trends, Patterns & Correlations');
      if (analysis.correlations.length > 0) {
        body(analysis.correlations.slice(0, 6).map((c) => `${c.a} vs ${c.b}: r = ${c.r.toFixed(3)} (${c.r > 0 ? 'positive' : 'negative'} ${Math.abs(c.r) > 0.5 ? 'strong' : 'moderate'} relationship)`).join('. ') + '.');
      } else {
        body('No notable correlations (|r| ≥ 0.15) were found between numeric columns.');
      }
      const topCats = analysis.columnAnalyses.filter((c) => c.categorical).slice(0, 3);
      if (topCats.length) {
        body(topCats.map((c) => `Most frequent ${c.name}: ${c.categorical!.topValues.slice(0, 3).map((t) => `${t.value} (${t.count})`).join(', ')}`).join('. ') + '.');
      }

      heading('6. Recommendations');
      const recs: string[] = [];
      if (analysis.totalMissing > 0) recs.push(`Address missing values (${fmt(analysis.totalMissing)} cells) using the Data Cleaning tool, for example by filling numeric gaps with column averages.`);
      if (analysis.totalDuplicates > 0) recs.push(`Remove ${fmt(analysis.totalDuplicates)} duplicate rows to avoid double counting in downstream analysis.`);
      if (numericCols.some((c) => c.numeric!.outliers > 0)) recs.push(`Review outlier values detected in ${numericCols.filter((c) => c.numeric!.outliers > 0).map((c) => c.name).join(', ')} to confirm whether they are genuine or data entry errors.`);
      if (analysis.qualityScore < 75) recs.push('Overall data quality is below 75 — clean the dataset before making critical decisions based on it.');
      if (recs.length === 0) recs.push('The dataset is in excellent shape. Proceed with modeling or decision-making, and re-upload fresh data regularly to keep insights current.');
      recs.forEach((r) => body(`• ${r}`));

      heading('7. Conclusion');
      body(`${dataset.name} holds ${analysis.totalRows.toLocaleString()} records with a data quality score of ${analysis.qualityScore}/100 (${analysis.qualityLabel}). ${analysis.totalMissing === 0 && analysis.totalDuplicates === 0 ? 'The dataset is complete and ready for production analysis.' : 'Cleaning the issues listed above will further improve reliability.'} Use the AI Analyst chat to explore specific questions, and regenerate this report after each data update to keep findings current.`);

      // Footer on each page
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('Generated by DataGenius AI', margin, pageHeight - 24);
        doc.text(`Page ${p} of ${pages}`, pageWidth - margin - 50, pageHeight - 24);
      }

      doc.save(`${dataset.name.replace(/[^\w-]+/g, '_')}_report.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl bg-gradient-to-r from-navy-700 to-accent-700 p-6 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <FileText className="mt-0.5 h-7 w-7 shrink-0 text-accent-300" />
          <div>
            <h3 className="font-semibold">Professional PDF Report</h3>
            <p className="mt-1 max-w-xl text-sm text-navy-100/85">
              A complete report with dataset overview, quality analysis, statistical tables, saved AI insights, correlations, recommendations, and a conclusion — generated from this dataset's real numbers.
            </p>
          </div>
        </div>
        <button onClick={() => void generatePdf()} disabled={busy} className="btn-primary shrink-0 !bg-white !bg-none !text-navy-700 hover:!text-navy-900">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? 'Building PDF…' : 'Download PDF report'}
        </button>
      </div>

      <div className="card">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Report contents</h4>
        <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
          {[
            'Project title and dataset overview',
            'Data quality analysis (missing values, duplicates, score)',
            'Statistical summary table (mean, median, std dev, min, max)',
            'Key AI insights (from your last insights generation)',
            'Trends, patterns and correlation findings',
            'Actionable recommendations',
            'Final conclusion',
          ].map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-bold text-navy-600 dark:bg-navy-800 dark:text-accent-300">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// Small helper so the report can read saved insights without prop drilling.
async function dataset_query_insights(datasetId: string): Promise<{ data: { items: unknown }[] | null }> {
  const { supabase } = await import('../../lib/supabase');
  const { data } = await supabase.from('insights').select('items').eq('dataset_id', datasetId).order('created_at', { ascending: false }).limit(1);
  return { data: (data as { items: unknown }[]) ?? null };
}
