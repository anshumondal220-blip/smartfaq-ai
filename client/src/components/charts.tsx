import type { CSSProperties } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../context/ThemeContext';
import { formatNumber, formatPercent } from '../lib/format';
import type { CategoryStat, DailyPoint } from '../types';

function useChartColors() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const text = dark ? '#e2e8f0' : '#0f172a';
  return {
    grid: dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.25)',
    tick: dark ? '#94a3b8' : '#64748b',
    text,
    cursor: dark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(148, 163, 184, 0.18)',
    tooltip: {
      backgroundColor: dark ? '#0f1738' : '#ffffff',
      border: `1px solid ${dark ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.35)'}`,
      borderRadius: '12px',
      color: text,
      fontSize: '12px',
      boxShadow: '0 14px 34px rgba(2, 6, 23, 0.18)',
      padding: '8px 12px',
    } as CSSProperties,
    labelStyle: { color: text, fontWeight: 600, marginBottom: '4px' } as CSSProperties,
    itemStyle: { color: text, fontSize: '12px' } as CSSProperties,
  };
}

function NoChartData({ message }: { message: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
      {message}
    </div>
  );
}

export function ActivityChart({ data }: { data: DailyPoint[] }) {
  const colors = useChartColors();
  if (data.length === 0 || data.every((point) => point.questions === 0)) {
    return <NoChartData message="No questions in this period yet. Start a chat and the trend will appear here." />;
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="smartfaq-activity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={colors.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 11 }} minTickGap={28} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 11 }} width={44} />
          <Tooltip contentStyle={colors.tooltip} labelStyle={colors.labelStyle} itemStyle={colors.itemStyle} cursor={{ stroke: colors.grid }} />
          <Area type="monotone" dataKey="answered" name="Answered" stackId="1" stroke="#7c3aed" strokeWidth={2.2} fill="url(#smartfaq-activity-fill)" />
          <Area type="monotone" dataKey="unanswered" name="Unanswered" stackId="1" stroke="#f59e0b" strokeWidth={2} fill="#f59e0b" fillOpacity={0.16} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({ stats, limit = 8 }: { stats: CategoryStat[]; limit?: number }) {
  const colors = useChartColors();
  const data = [...stats]
    .filter((stat) => stat.questions > 0 || stat.faqs > 0)
    .sort((a, b) => b.questions - a.questions || b.faqs - a.faqs)
    .slice(0, limit);
  if (data.length === 0) {
    return <NoChartData message="Add FAQs or ask questions to see category statistics." />;
  }
  return (
    <div style={{ height: Math.max(232, data.length * 40 + 28) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 0, bottom: 0 }} barCategoryGap={10}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={colors.grid} />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 11 }} />
          <YAxis type="category" dataKey="category" width={118} tickLine={false} axisLine={false} tick={{ fill: colors.tick, fontSize: 11 }} />
          <Tooltip contentStyle={colors.tooltip} labelStyle={colors.labelStyle} itemStyle={colors.itemStyle} cursor={{ fill: colors.cursor }} />
          <Bar dataKey="questions" name="Questions" fill="#8b5cf6" radius={[0, 6, 6, 0]} barSize={14} />
          <Bar dataKey="faqs" name="FAQs" fill="#60a5fa" radius={[0, 6, 6, 0]} barSize={6} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SourceDonut({ sources }: { sources: { nlp: number; gemini: number; none: number } }) {
  const colors = useChartColors();
  const all = [
    { name: 'Local NLP', value: sources.nlp, color: '#7c3aed' },
    { name: 'Gemini-assisted', value: sources.gemini, color: '#2563eb' },
    { name: 'No answer', value: sources.none, color: '#f59e0b' },
  ];
  const data = all.filter((entry) => entry.value > 0);
  const total = data.reduce((sum, entry) => sum + entry.value, 0);
  if (total === 0) {
    return <NoChartData message="Answer sources will appear after the first chat." />;
  }
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6 lg:flex-col">
      <div className="relative h-48 w-full max-w-[230px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={54} outerRadius={78} paddingAngle={3} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={colors.tooltip} itemStyle={colors.itemStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">{formatNumber(total)}</span>
          <span className="text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">Answers</span>
        </div>
      </div>
      <ul className="w-full space-y-2.5">
        {all.map((entry) => (
          <li key={entry.name} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden="true" />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatNumber(entry.value)}
              <span className="ml-1.5 text-xs font-medium text-slate-400">{formatPercent(total === 0 ? 0 : (entry.value / total) * 100)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
