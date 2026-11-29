import { Clock, AlertTriangle } from 'lucide-react';
import type { SubjectProgress } from '../types';

interface Props {
  subjects: SubjectProgress[];
  onSelectSubject?: (subjectId: number) => void;
}

export function SyllabusProgressChart({ subjects, onSelectSubject }: Props) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-white">Syllabus Progress by Subject</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Completed hours vs. total estimated syllabus workload
          </p>
        </div>
      </div>

      {subjects.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
          No subjects added yet. Add a subject to track syllabus progress.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {subjects.map((sp) => {
            const { subject } = sp;
            const deadlineLabel =
              sp.days_until_deadline < 0
                ? `${Math.abs(sp.days_until_deadline)}d overdue`
                : sp.days_until_deadline === 0
                  ? 'Due today'
                  : `${sp.days_until_deadline}d left`;

            return (
              <div
                key={subject.id}
                onClick={() => onSelectSubject?.(subject.id)}
                className="group cursor-pointer rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5 transition hover:border-slate-700 hover:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
                      {subject.code}
                    </span>
                    <span className="text-sm font-medium text-slate-100 group-hover:text-white">
                      {subject.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    {sp.delayed_topics_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-rose-300 border border-rose-500/20">
                        <AlertTriangle className="h-3 w-3" />
                        {sp.delayed_topics_count} delayed
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="h-3 w-3" />
                      {deadlineLabel}
                    </span>
                    <span className="font-semibold text-white">{sp.completion_rate}%</span>
                  </div>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${sp.completion_rate}%`,
                      backgroundColor: subject.color,
                    }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {sp.completed_topics}/{sp.total_topics} topics completed •{' '}
                    {sp.total_completed_hours}h / {sp.total_estimated_hours}h
                  </span>
                  <span>{sp.pending_tasks_count} pending tasks</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
