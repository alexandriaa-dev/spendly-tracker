import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryBreakdownItem } from '../types';
import { formatCompactIdr, formatIdr } from '../utils/expenseLogic';

interface CategoryChartProps {
  breakdown: CategoryBreakdownItem[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: CategoryBreakdownItem;
  }>;
}

function ChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm">
      <p className="font-semibold text-slate-900">{item.category}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-blue-700 tabular-nums">
        {formatIdr(item.amountIdr)}
      </p>
      <p className="mt-0.5 text-slate-500">
        {item.count} transaksi · {item.sharePercent}% dari total
      </p>
    </div>
  );
}

export function CategoryChart({ breakdown }: CategoryChartProps) {
  return (
    <section
      id="analisis"
      aria-labelledby="heading-analisis"
      className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 id="heading-analisis" className="text-base font-semibold text-slate-900">
            Distribusi per Kategori
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Proporsi pengeluaran harian berdasarkan kategori otomatis
          </p>
        </div>
      </div>

      {breakdown.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
          <p className="text-sm font-medium text-slate-700">Belum ada grafik kategori</p>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            Grafik pengeluaran otomatis muncul segera setelah transaksi pertama dicatat.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-1 flex-col justify-between gap-5">
          <div className="h-[220px] w-full" data-testid="category-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={breakdown}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <XAxis
                  type="number"
                  tickFormatter={(val: number) => formatCompactIdr(val)}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={144}
                  tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F1F5F9' }} />
                <Bar dataKey="amountIdr" radius={[0, 6, 6, 0]} barSize={20}>
                  {breakdown.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-3">
            {breakdown.map((entry) => (
              <div
                key={entry.category}
                className="flex items-center justify-between gap-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-slate-700">{entry.category}</span>
                  <span className="shrink-0 text-slate-400">· {entry.count}x</span>
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {formatIdr(entry.amountIdr)}
                  </span>
                  <span className="w-9 text-right text-slate-500">{entry.sharePercent}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
