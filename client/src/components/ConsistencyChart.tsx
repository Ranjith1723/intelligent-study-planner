import { useState } from 'react';
import { Flame, CalendarCheck } from 'lucide-react';
import type { DailyConsistencyPoint } from '../types';

interface Props {
  series: DailyConsistencyPoint[];
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  totalMinutes: number;
}

export function ConsistencyChart({
  series,
  currentStreak,
  longestStreak,
  activeDays,
  totalMinutes,
}: Props) {
  const [hovered, setHovered] = useState<DailyConsistencyPoint | null>(null);
  const maxMinutes = Math.max(60, ...series.map((d) => d.minutes));

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">30-Day Study Consistency</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Daily study minutes &amp; task completion velocity
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1 text-amber-300 border border-amber-500/20">
            <Flame className="h-3.5 w-3.5" />
            <span className="font-semibold">{currentStreak}d</span>
            <span className="text-amber-400/80">streak</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">
            <CalendarCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-semibold">{activeDays}/30</span>
            <span className="text-slate-400">active</span>
          </div>
        </div>
      </div>

      {/* Hover readout */}
      <div className="mt-3 flex h-6 items-center justify-between text-xs text-slate-400">
        {hovered ? (
          <div className="flex items-center gap-3 text-slate-200">
            <span className="font-medium text-indigo-300">{hovered.date}</span>
            <span>{(hovered.minutes / 60).toFixed(1)} hrs ({hovered.minutes} min)</span>
            <span>• {hovered.tasks_completed} task{hovered.tasks_completed === 1 ? '' : 's'} done</span>
          </div>
        ) : (
          <span>
            Total: <strong className="text-slate-200">{(totalMinutes / 60).toFixed(1)} hrs</strong> • Best streak:{' '}
            <strong className="text-slate-200">{longestStreak} days</strong>
          </span>
        )}
      </div>

      {/* Interactive Bar Chart */}
      <div className="mt-3 flex h-36 items-end gap-1.5 pt-2">
        {series.map((point) => {
          const pct = Math.max(4, Math.round((point.minutes / maxMinutes) * 100));
          const isZero = point.minutes === 0;
          const isHigh = point.minutes >= 120;
          return (
            <div
              key={point.date}
              onMouseEnter={() => setHovered(point)}
              onMouseLeave={() => setHovered(null)}
              className="group relative flex h-full flex-1 cursor-pointer flex-col justify-end"
              title={`${point.date}: ${point.minutes} min`}
            >
              <div
                style={{ height: `${isZero ? 6 : pct}%` }}
                className={`w-full rounded-t-md transition-all duration-150 ${
                  isZero
                    ? 'bg-slate-800/70 group-hover:bg-slate-700'
                    : isHigh
                      ? 'bg-emerald-500/85 group-hover:bg-emerald-400'
                      : 'bg-indigo-500/80 group-hover:bg-indigo-400'
                }`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex justify-between text-[11px] text-slate-500">
        <span>{series[0]?.date ?? ''}</span>
        <span>Today</span>
      </div>
    </div>
  );
}
