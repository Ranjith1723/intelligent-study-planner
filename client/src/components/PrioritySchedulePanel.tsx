import { CheckCircle2, Sparkles, Clock } from 'lucide-react';
import type { PrioritizedTask } from '../types';

interface Props {
  tasks: PrioritizedTask[];
  onCompleteTask: (taskId: number, estimatedMinutes: number) => Promise<void>;
  compact?: boolean;
}

const tierStyles: Record<PrioritizedTask['priority_tier'], string> = {
  critical: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  medium: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  low: 'bg-slate-700/40 text-slate-300 border-slate-700',
};

export function PrioritySchedulePanel({ tasks, onCompleteTask, compact = false }: Props) {
  const visibleTasks = compact ? tasks.slice(0, 5) : tasks;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Priority-Based Study Queue
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Ranked by deadline proximity (45%), workload pressure (30%), syllabus lag (20%), and difficulty (5%)
          </p>
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
          All tasks completed! Great momentum.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visibleTasks.map((pt, idx) => (
            <div
              key={pt.task.id}
              className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 transition hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">#{idx + 1}</span>
                    <span
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-white"
                      style={{ backgroundColor: `${pt.subject_color}33`, color: pt.subject_color }}
                    >
                      {pt.subject_code}
                    </span>
                    {pt.recommended_today && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300 border border-emerald-500/25">
                        Today&apos;s Plan
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tierStyles[pt.priority_tier]}`}
                    >
                      Score {pt.priority_score}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-100">{pt.task.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {pt.topic_title} • <span className="text-slate-300">{pt.reason}</span>
                  </p>

                  {/* Mini breakdown bars */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-500" />
                      {pt.task.estimated_minutes}m
                    </span>
                    <span>Urgency: {Math.round(pt.breakdown.deadline_urgency * 100)}%</span>
                    <span>Workload: {Math.round(pt.breakdown.workload_pressure * 100)}%</span>
                    <span>Syllabus Lag: {Math.round(pt.breakdown.syllabus_lag * 100)}%</span>
                  </div>
                </div>

                <button
                  onClick={() => onCompleteTask(pt.task.id, pt.task.estimated_minutes)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
                  title="Mark task completed & log study session"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Complete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
