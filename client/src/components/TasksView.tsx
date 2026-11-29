import { useState } from 'react';
import { Plus, CheckCircle2, Trash2, Clock } from 'lucide-react';
import { api } from '../api';
import type { PrioritizedTask, StudyTask, Subject, Topic } from '../types';

interface Props {
  prioritizedTasks: PrioritizedTask[];
  allTasks: StudyTask[];
  subjects: Subject[];
  topics: Topic[];
  onRefresh: () => Promise<void>;
}

export function TasksView({ prioritizedTasks, allTasks, subjects, topics, onRefresh }: Props) {
  const [filterStatus, setFilterStatus] = useState<'active' | 'completed' | 'all'>('active');
  const [showAdd, setShowAdd] = useState(false);
  const [topicId, setTopicId] = useState<number>(topics[0]?.id ?? 0);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [estMinutes, setEstMinutes] = useState(45);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const completedTasks = allTasks.filter((t) => t.status === 'completed');

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const chosenTopicId = topicId || topics[0]?.id;
    if (!chosenTopicId) {
      setError('Please create a subject and topic before adding tasks.');
      return;
    }
    try {
      await api.createTask({
        topic_id: chosenTopicId,
        title: title.trim(),
        due_date: dueDate,
        estimated_minutes: estMinutes,
        notes: notes.trim(),
      });
      setTitle('');
      setNotes('');
      setShowAdd(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    }
  }

  async function handleComplete(taskId: number, mins: number) {
    await api.completeTask(taskId, mins);
    await onRefresh();
  }

  async function handleDelete(taskId: number) {
    await api.deleteTask(taskId);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Daily Academic Tasks</h2>
          <p className="text-sm text-slate-400">
            Active tasks are automatically ordered by the priority scheduling algorithm
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
            {(['active', 'completed', 'all'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterStatus(tab)}
                className={`rounded-lg px-3 py-1.5 font-medium capitalize transition cursor-pointer ${
                  filterStatus === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              if (!topicId && topics[0]) setTopicId(topics[0].id);
              setShowAdd((v) => !v);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreateTask}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-white">Create Academic Task</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Task Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Solve 5 graph traversal problems"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Topic</label>
              <select
                value={topicId || topics[0]?.id || ''}
                onChange={(e) => setTopicId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {topics.map((t) => {
                  const sub = subjectMap.get(t.subject_id);
                  return (
                    <option key={t.id} value={t.id}>
                      [{sub?.code ?? 'SUB'}] {t.title}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Est. Minutes</label>
              <input
                type="number"
                min={5}
                max={480}
                value={estMinutes}
                onChange={(e) => setEstMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Notes (optional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key chapters or resources"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
              >
                Add Task
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Active Prioritized Tasks */}
      {(filterStatus === 'active' || filterStatus === 'all') && (
        <div className="space-y-3">
          {prioritizedTasks.map((pt, idx) => (
            <div
              key={pt.task.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">#{idx + 1}</span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: `${pt.subject_color}25`, color: pt.subject_color }}
                  >
                    {pt.subject_code}
                  </span>
                  <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 border border-indigo-500/25">
                    Priority {pt.priority_score}
                  </span>
                  {pt.recommended_today && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Today&apos;s Focus
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-medium text-white">{pt.task.title}</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {pt.topic_title} • {pt.reason}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-slate-400 mr-2">
                  <Clock className="h-3.5 w-3.5" />
                  {pt.task.estimated_minutes}m
                </span>
                <button
                  onClick={() => handleComplete(pt.task.id, pt.task.estimated_minutes)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Complete
                </button>
                <button
                  onClick={() => handleDelete(pt.task.id)}
                  className="rounded-lg p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Completed Tasks */}
      {(filterStatus === 'completed' || filterStatus === 'all') && completedTasks.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completed ({completedTasks.length})
          </h3>
          {completedTasks.map((tk) => {
            const sub = subjectMap.get(tk.subject_id);
            const topic = topicMap.get(tk.topic_id);
            return (
              <div
                key={tk.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-800/60 bg-slate-900/40 p-3.5 opacity-80"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-slate-300 line-through truncate">{tk.title}</p>
                    <p className="text-xs text-slate-500">
                      {sub?.code} • {topic?.title} • {tk.actual_minutes || tk.estimated_minutes}m logged
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(tk.id)}
                  className="rounded-lg p-1 text-slate-600 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
