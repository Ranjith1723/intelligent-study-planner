import { AlertOctagon, ArrowUpRight, Compass } from 'lucide-react';
import type { DelayedTopicAlert, StudyRecommendation } from '../types';

interface Props {
  delayedTopics: DelayedTopicAlert[];
  recommendations: StudyRecommendation[];
  onLogStudy?: (subjectId: number, topicId: number, minutes: number) => void;
}

export function DelayedTopicsPanel({ delayedTopics, recommendations, onLogStudy }: Props) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Delayed Topics Radar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-white">
              <AlertOctagon className="h-4 w-4 text-rose-400" />
              Delayed &amp; At-Risk Topics
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Topics overdue, behind expected pace, or creating workload bottlenecks
            </p>
          </div>
          <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300 border border-rose-500/25">
            {delayedTopics.length} flagged
          </span>
        </div>

        {delayedTopics.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-emerald-300">
            All active topics are on pace with your target schedule.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {delayedTopics.map((alert) => (
              <div
                key={alert.topic_id}
                className={`rounded-xl border p-3.5 ${
                  alert.severity === 'critical'
                    ? 'border-rose-500/30 bg-rose-950/20'
                    : 'border-amber-500/25 bg-amber-950/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: `${alert.subject_color}25`,
                          color: alert.subject_color,
                        }}
                      >
                        {alert.subject_code}
                      </span>
                      <span className="text-sm font-medium text-white">{alert.topic_title}</span>
                    </div>
                    <ul className="mt-1.5 space-y-0.5 text-xs text-slate-300">
                      {alert.delay_reasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  </div>

                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      alert.severity === 'critical'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {alert.severity}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {alert.remaining_hours}h remaining • Recommended:{' '}
                    <strong className="text-slate-200">{alert.recommended_daily_minutes}m/day</strong>
                  </span>
                  {onLogStudy && (
                    <button
                      onClick={() =>
                        onLogStudy(alert.subject_id, alert.topic_id, alert.recommended_daily_minutes)
                      }
                      className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200 cursor-pointer"
                    >
                      Log catch-up <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Priority Study Area Recommendations */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Compass className="h-4 w-4 text-cyan-400" />
            Recommended Priority Study Areas
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Actionable focus blocks generated from syllabus lag &amp; deadline urgency
          </p>
        </div>

        {recommendations.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
            Add subjects and topics to receive personalized study recommendations.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: rec.subject_color }}
                    />
                    <span className="text-xs font-semibold text-slate-300">{rec.subject_code}</span>
                    <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 border border-cyan-500/20">
                      {rec.action_label}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-indigo-300">
                    {rec.suggested_minutes} min
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-white">{rec.topic_title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{rec.rationale}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
