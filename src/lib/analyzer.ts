export interface ColumnInfo {
  name: string;
  type: 'numeric' | 'date' | 'categorical';
}

export interface DatasetRecord {
  [key: string]: string | number | null;
}

export interface NumericStats {
  count: number;
  mean: number;
  median: number;
  mode: number | null;
  stdDev: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
  outliers: number;
  missing: number;
  unique: number;
}

export interface CategoryStats {
  missing: number;
  unique: number;
  topValues: { value: string; count: number }[];
}

export interface ColumnAnalysis {
  name: string;
  type: 'numeric' | 'date' | 'categorical';
  numeric?: NumericStats;
  categorical?: CategoryStats;
}

export interface CorrelationPair {
  a: string;
  b: string;
  r: number;
}

export interface DatasetAnalysis {
  totalRows: number;
  totalColumns: number;
  columns: ColumnInfo[];
  columnAnalyses: ColumnAnalysis[];
  totalMissing: number;
  totalDuplicates: number;
  missingByColumn: { name: string; missing: number; pct: number }[];
  correlations: CorrelationPair[];
  qualityScore: number;
  qualityLabel: string;
  memoryEstimate: string;
}

const isBlank = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

export function detectColumnType(values: (string | number | null)[]): ColumnInfo['type'] {
  const nonBlank = values.filter((v) => !isBlank(v));
  if (nonBlank.length === 0) return 'categorical';
  const numericHits = nonBlank.filter((v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v)))).length;
  if (numericHits / nonBlank.length >= 0.9) return 'numeric';

  const dateHits = nonBlank.filter((v) => {
    if (typeof v !== 'string') return false;
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?$/.test(s)) return true;
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return true;
    return false;
  }).length;
  if (dateHits / nonBlank.length >= 0.8) return 'date';

  return 'categorical';
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function toNumber(v: string | number | null): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) return Number(v);
  return null;
}

export function analyzeDataset(columns: ColumnInfo[], rows: DatasetRecord[]): DatasetAnalysis {
  const totalRows = rows.length;
  const totalColumns = columns.length;

  const seen = new Set<string>();
  let totalDuplicates = 0;
  for (const row of rows) {
    const key = JSON.stringify(columns.map((c) => row[c.name]));
    if (seen.has(key)) totalDuplicates += 1;
    else seen.add(key);
  }

  const missingByColumn: { name: string; missing: number; pct: number }[] = [];
  const columnAnalyses: ColumnAnalysis[] = [];

  for (const col of columns) {
    const values = rows.map((r) => r[col.name]);
    const missing = values.filter(isBlank).length;
    missingByColumn.push({ name: col.name, missing, pct: totalRows ? (missing / totalRows) * 100 : 0 });

    if (col.type === 'numeric') {
      const nums = values.map(toNumber).filter((n): n is number => n !== null).sort((a, b) => a - b);
      const count = nums.length;
      if (count === 0) {
        columnAnalyses.push({
          name: col.name,
          type: col.type,
          numeric: { count: 0, mean: 0, median: 0, mode: null, stdDev: 0, min: 0, max: 0, q1: 0, q3: 0, outliers: 0, missing, unique: 0 },
        });
        continue;
      }
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / count;
      const variance = nums.reduce((acc, n) => acc + (n - mean) ** 2, 0) / (count > 1 ? count - 1 : 1);
      const stdDev = Math.sqrt(variance);
      const counts = new Map<number, number>();
      for (const n of nums) counts.set(n, (counts.get(n) ?? 0) + 1);
      let mode: number | null = null;
      let modeCount = 1;
      for (const [val, c] of counts) {
        if (c > modeCount) {
          mode = val;
          modeCount = c;
        }
      }
      const q1 = percentile(nums, 0.25);
      const q3 = percentile(nums, 0.75);
      const iqr = q3 - q1;
      const lo = q1 - 1.5 * iqr;
      const hi = q3 + 1.5 * iqr;
      const outliers = nums.filter((n) => n < lo || n > hi).length;

      columnAnalyses.push({
        name: col.name,
        type: col.type,
        numeric: {
          count,
          mean,
          median: percentile(nums, 0.5),
          mode,
          stdDev,
          min: nums[0],
          max: nums[nums.length - 1],
          q1,
          q3,
          outliers,
          missing,
          unique: counts.size,
        },
      });
    } else {
      const counts = new Map<string, number>();
      for (const v of values) {
        if (!isBlank(v)) counts.set(String(v), (counts.get(String(v)) ?? 0) + 1);
      }
      const topValues = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([value, count]) => ({ value, count }));
      columnAnalyses.push({
        name: col.name,
        type: col.type,
        categorical: { missing, unique: counts.size, topValues },
      });
    }
  }

  const totalCells = totalRows * totalColumns;
  const completeness = totalCells ? 1 - missingByColumn.reduce((a, c) => a + c.missing, 0) / totalCells : 1;
  const dupPenalty = totalRows ? (totalDuplicates / totalRows) * 0.5 : 0;
  const qualityScore = Math.max(0, Math.min(100, Math.round((completeness - dupPenalty) * 100)));
  const qualityLabel = qualityScore >= 90 ? 'Excellent' : qualityScore >= 75 ? 'Good' : qualityScore >= 50 ? 'Fair' : 'Poor';

  const correlations: CorrelationPair[] = [];
  const numericCols = columns.filter((c) => c.type === 'numeric');
  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const r = pearson(rows, numericCols[i].name, numericCols[j].name);
      if (r !== null && Math.abs(r) >= 0.15) correlations.push({ a: numericCols[i].name, b: numericCols[j].name, r });
    }
  }
  correlations.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));

  const sizeBytes = JSON.stringify(rows).length;
  const memoryEstimate = sizeBytes > 1024 * 1024 ? `${(sizeBytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

  return {
    totalRows,
    totalColumns,
    columns,
    columnAnalyses,
    totalMissing: missingByColumn.reduce((a, c) => a + c.missing, 0),
    totalDuplicates,
    missingByColumn,
    correlations: correlations.slice(0, 12),
    qualityScore,
    qualityLabel,
    memoryEstimate,
  };
}

function pearson(rows: DatasetRecord[], a: string, b: string): number | null {
  const pairs: [number, number][] = [];
  for (const row of rows) {
    const x = toNumber(row[a]);
    const y = toNumber(row[b]);
    if (x !== null && y !== null) pairs.push([x, y]);
  }
  const n = pairs.length;
  if (n < 3) return null;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n;
  const my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (const [x, y] of pairs) {
    num += (x - mx) * (y - my);
    dx += (x - mx) ** 2;
    dy += (y - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

export function buildDatasetProfile(columns: ColumnInfo[], rows: DatasetRecord[], name: string, maxRows = 120): string {
  const analysis = analyzeDataset(columns, rows);
  const lines: string[] = [];
  lines.push(`DATASET: ${name}`);
  lines.push(`Rows: ${analysis.totalRows}, Columns: ${analysis.totalColumns}`);
  lines.push(`Data quality: ${analysis.qualityScore}/100 (${analysis.qualityLabel}), missing cells: ${analysis.totalMissing}, duplicate rows: ${analysis.totalDuplicates}`);
  lines.push('');
  lines.push('COLUMNS:');
  for (const col of analysis.columnAnalyses) {
    if (col.type === 'numeric' && col.numeric) {
      const s = col.numeric;
      lines.push(`- ${col.name} (numeric): mean=${fmt(s.mean)}, median=${fmt(s.median)}, min=${fmt(s.min)}, max=${fmt(s.max)}, std=${fmt(s.stdDev)}, missing=${s.missing}, outliers=${s.outliers}`);
    } else if (col.type === 'categorical' && col.categorical) {
      const tops = col.categorical.topValues.slice(0, 5).map((t) => `${t.value}(${t.count})`).join(', ');
      lines.push(`- ${col.name} (categorical): unique=${col.categorical.unique}, missing=${col.categorical.missing}, top: ${tops}`);
    } else {
      lines.push(`- ${col.name} (date): missing=${col.categorical?.missing ?? 0}`);
    }
  }
  if (analysis.correlations.length) {
    lines.push('');
    lines.push('CORRELATIONS (Pearson r):');
    for (const c of analysis.correlations.slice(0, 8)) {
      lines.push(`- ${c.a} vs ${c.b}: ${c.r.toFixed(3)}`);
    }
  }
  const sample = rows.slice(0, Math.min(maxRows, 40));
  lines.push('');
  lines.push(`SAMPLE ROWS (${sample.length} of ${rows.length}):`);
  lines.push(JSON.stringify(sample));

  const numericCol = analysis.columnAnalyses.find((c) => c.numeric && c.numeric.count > 0);
  if (numericCol?.numeric && rows.length > 40) {
    lines.push('');
    lines.push('GROUPED AGGREGATES for numeric columns by each categorical column (computed on FULL dataset):');
    const categoricalCols = columns.filter((c) => c.type === 'categorical');
    for (const cat of categoricalCols.slice(0, 4)) {
      const groups = new Map<string, { sum: number; count: number; max: number; min: number }>();
      for (const row of rows) {
        const key = String(row[cat.name] ?? '(blank)');
        const val = toNumber(row[numericCol.name]);
        if (val === null) continue;
        const g = groups.get(key) ?? { sum: 0, count: 0, max: -Infinity, min: Infinity };
        g.sum += val;
        g.count += 1;
        g.max = Math.max(g.max, val);
        g.min = Math.min(g.min, val);
        groups.set(key, g);
      }
      const entries = [...groups.entries()].sort((a, b) => b[1].sum - a[1].sum);
      if (entries.length > 1 && entries.length <= 30) {
        lines.push(`By ${cat.name} (sum of ${numericCol.name}):`);
        for (const [key, g] of entries.slice(0, 15)) {
          lines.push(`  ${key}: sum=${fmt(g.sum)}, avg=${fmt(g.sum / g.count)}, count=${g.count}, max=${fmt(g.max)}, min=${fmt(g.min)}`);
        }
      }
    }
  }
  return lines.join('\n');
}

export function fmt(n: number): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '-';
  if (Number.isInteger(n)) return n.toLocaleString();
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
