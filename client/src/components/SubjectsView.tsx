import { useState } from 'react';
import { Plus, Trash2, BookOpen, Clock, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import type { Subject, Topic } from '../types';

interface Props {
  subjects: Subject[];
  topics: Topic[];
  selectedSubjectId: number | null;
  onSelectSubject: (id: number | null) => void;
  onRefresh: () => Promise<void>;
}

const COLORS = ['#6366f1', '#06b6d4', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6'];

export function SubjectsView({
  subjects,
  topics,
  selectedSubjectId,
  onSelectSubject,
  onRefresh,
}: Props) {
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subColor, setSubColor] = useState(COLORS[0]);
  const [subDeadline, setSubDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [subCredits, setSubCredits] = useState(3);
  const [subDesc, setSubDesc] = useState('');

  const [addingTopicFor, setAddingTopicFor] = useState<number | null>(null);
  const [topicTitle, setTopicTitle] = useState('');
  const [topicEstHours, setTopicEstHours] = useState(4);
  const [topicTargetDate, setTopicTargetDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [topicDifficulty, setTopicDifficulty] = useState(3);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createSubject({
        name: subName.trim(),
        code: subCode.trim(),
        color: subColor,
        deadline: subDeadline,
        credits: subCredits,
        description: subDesc.trim(),
      });
      setSubName('');
      setSubCode('');
      setSubDesc('');
      setShowAddSubject(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create subject');
    }
  }

  async function handleCreateTopic(e: React.FormEvent, subjectId: number) {
    e.preventDefault();
    setError(null);
    try {
      await api.createTopic({
        subject_id: subjectId,
        title: topicTitle.trim(),
        estimated_hours: topicEstHours,
        completed_hours: 0,
        target_date: topicTargetDate,
        difficulty: topicDifficulty,
      });
      setTopicTitle('');
      setAddingTopicFor(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create topic');
    }
  }

  async function handleIncrementHours(topic: Topic, deltaHours: number) {
    const next = Math.min(topic.estimated_hours, Number((topic.completed_hours + deltaHours).toFixed(2)));
    await api.updateTopic(topic.id, { completed_hours: next });
    await onRefresh();
  }

  async function handleDeleteSubject(id: number) {
    await api.deleteSubject(id);
    if (selectedSubjectId === id) onSelectSubject(null);
    await onRefresh();
  }

  async function handleDeleteTopic(id: number) {
    await api.deleteTopic(id);
    await onRefresh();
  }

  const displayedSubjects = selectedSubjectId
    ? subjects.filter((s) => s.id === selectedSubjectId)
    : subjects;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Subjects &amp; Syllabus Tracker</h2>
          <p className="text-sm text-slate-400">
            Organize courses, syllabus topics, target dates, and completion hours
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedSubjectId && (
            <button
              onClick={() => onSelectSubject(null)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Show All Subjects
            </button>
          )}
          <button
            onClick={() => setShowAddSubject((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Subject
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {showAddSubject && (
        <form
          onSubmit={handleCreateSubject}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-white">New Subject</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Subject Name</label>
              <input
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g. Computer Networks"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Course Code</label>
              <input
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="e.g. CS305"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Exam / Target Deadline</label>
              <input
                type="date"
                required
                value={subDeadline}
                onChange={(e) => setSubDeadline(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                value={subCredits}
                onChange={(e) => setSubCredits(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Color Tag:</span>
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setSubColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-6 w-6 rounded-full cursor-pointer transition ${
                    subColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-70'
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddSubject(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
              >
                Save Subject
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-5">
        {displayedSubjects.map((subject) => {
          const subTopics = topics.filter((t) => t.subject_id === subject.id);
          const totalEst = subTopics.reduce((a, t) => a + t.estimated_hours, 0);
          const totalComp = subTopics.reduce(
            (a, t) => a + Math.min(t.completed_hours, t.estimated_hours),
            0
          );
          const pct = totalEst > 0 ? Math.round((totalComp / totalEst) * 100) : 0;

          return (
            <div
              key={subject.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${subject.color}22`, color: subject.color }}
                  >
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300">
                        {subject.code}
                      </span>
                      <h3 className="text-base font-semibold text-white">{subject.name}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Deadline: <strong className="text-slate-300">{subject.deadline}</strong> •{' '}
                      {subject.credits} credits • {pct}% syllabus completed
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setAddingTopicFor(addingTopicFor === subject.id ? null : subject.id)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Topic
                  </button>
                  <button
                    onClick={() => handleDeleteSubject(subject.id)}
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                    title="Delete subject"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {addingTopicFor === subject.id && (
                <form
                  onSubmit={(e) => handleCreateTopic(e, subject.id)}
                  className="mt-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4 grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
                >
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Topic Title</label>
                    <input
                      required
                      value={topicTitle}
                      onChange={(e) => setTopicTitle(e.target.value)}
                      placeholder="e.g. TCP Congestion Control"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Est. Hours</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      required
                      value={topicEstHours}
                      onChange={(e) => setTopicEstHours(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Target Date</label>
                    <input
                      type="date"
                      required
                      value={topicTargetDate}
                      onChange={(e) => setTopicTargetDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <label className="block text-xs text-slate-400 mb-1">Diff (1-5)</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={topicDifficulty}
                        onChange={(e) => setTopicDifficulty(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              {/* Topics List */}
              <div className="mt-4 space-y-2.5">
                {subTopics.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No syllabus topics yet.</p>
                ) : (
                  subTopics.map((topic) => {
                    const tPct =
                      topic.estimated_hours > 0
                        ? Math.min(100, Math.round((topic.completed_hours / topic.estimated_hours) * 100))
                        : 0;
                    return (
                      <div
                        key={topic.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {topic.status === 'completed' ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            )}
                            <span className="text-sm font-medium text-slate-100 truncate">
                              {topic.title}
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                              Diff {topic.difficulty}/5
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${tPct}%`, backgroundColor: subject.color }}
                              />
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {topic.completed_hours}/{topic.estimated_hours}h ({tPct}%) • Target:{' '}
                              {topic.target_date}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {topic.status !== 'completed' && (
                            <button
                              onClick={() => handleIncrementHours(topic, 0.5)}
                              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              +0.5h
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteTopic(topic.id)}
                            className="rounded-lg p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                            title="Delete topic"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
