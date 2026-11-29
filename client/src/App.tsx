import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  ListTodo,
  BarChart3,
  LogOut,
  PlusCircle,
  GraduationCap,
  Flame,
  AlertTriangle,
  CheckSquare,
  Target,
  SlidersHorizontal,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import type { DashboardData, PublicUser, StudyLog, StudyTask, Subject, Topic } from './types';
import { AuthScreen } from './components/AuthScreen';
import { ConsistencyChart } from './components/ConsistencyChart';
import { SyllabusProgressChart } from './components/SyllabusProgressChart';
import { PrioritySchedulePanel } from './components/PrioritySchedulePanel';
import { DelayedTopicsPanel } from './components/DelayedTopicsPanel';
import { SubjectsView } from './components/SubjectsView';
import { TasksView } from './components/TasksView';

type NavTab = 'overview' | 'subjects' | 'tasks' | 'logs';

export function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [logs, setLogs] = useState<StudyLog[]>([]);

  const [showLogModal, setShowLogModal] = useState(false);
  const [logSubId, setLogSubId] = useState<number>(0);
  const [logTopicId, setLogTopicId] = useState<number | ''>('');
  const [logMinutes, setLogMinutes] = useState(60);
  const [logNotes, setLogNotes] = useState('');

  const [showCapacityModal, setShowCapacityModal] = useState(false);
  const [capacityInput, setCapacityInput] = useState(4.5);

  const loadAll = useCallback(async () => {
    const [dashRes, subRes, topRes, taskRes, logRes] = await Promise.all([
      api.getDashboard(),
      api.getSubjects(),
      api.getTopics(),
      api.getTasks(),
      api.getStudyLogs(),
    ]);
    setDashboard(dashRes);
    setSubjects(subRes.subjects);
    setTopics(topRes.topics);
    setTasks(taskRes.tasks);
    setLogs(logRes.logs);
    setCapacityInput(dashRes.summary.daily_capacity_hours);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .getMe()
      .then((res) => {
        setUser(res.user);
        return loadAll();
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadAll]);

  async function handleAuthenticated(u: PublicUser) {
    setUser(u);
    await loadAll();
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setDashboard(null);
  }

  async function handleCompleteTask(taskId: number, mins: number) {
    await api.completeTask(taskId, mins);
    await loadAll();
  }

  async function handleQuickLog(subjectId: number, topicId: number, minutes: number) {
    await api.createStudyLog({
      subject_id: subjectId,
      topic_id: topicId,
      minutes,
      notes: 'Catch-up study block',
    });
    await loadAll();
  }

  async function handleCreateLogSubmit(e: React.FormEvent) {
    e.preventDefault();
    const chosenSub = logSubId || subjects[0]?.id;
    if (!chosenSub) return;
    await api.createStudyLog({
      subject_id: chosenSub,
      topic_id: logTopicId === '' ? null : Number(logTopicId),
      minutes: logMinutes,
      notes: logNotes.trim(),
    });
    setLogNotes('');
    setShowLogModal(false);
    await loadAll();
  }

  async function handleSaveCapacity(e: React.FormEvent) {
    e.preventDefault();
    const res = await api.updatePreferences({ daily_study_hours: capacityInput });
    setUser(res.user);
    setShowCapacityModal(false);
    await loadAll();
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        Loading StudyFlow AI...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">StudyFlow AI</span>
              <span className="hidden sm:inline-block ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                Planner &amp; Analytics
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
            {(
              [
                { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'subjects', label: 'Syllabus', icon: BookOpen },
                { id: 'tasks', label: 'Tasks', icon: ListTodo },
                { id: 'logs', label: 'Study Logs', icon: BarChart3 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (!logSubId && subjects[0]) setLogSubId(subjects[0].id);
                setShowLogModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log Study</span>
            </button>

            <button
              onClick={() => setShowCapacityModal(true)}
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:text-white cursor-pointer"
              title={`Daily capacity: ${user.daily_study_hours}h/day`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              onClick={handleLogout}
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'overview' && dashboard && (
          <div className="space-y-6">
            {/* Welcome + Capacity */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-white">
                  Welcome back, {user.name.split(' ')[0]}
                </h1>
                <p className="text-sm text-slate-400">
                  Daily study budget:{' '}
                  <strong className="text-slate-200">{dashboard.summary.daily_capacity_hours} hrs/day</strong>{' '}
                  • {dashboard.summary.total_hours_30d} hrs logged in the last 30 days
                </p>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Overall Syllabus Progress</span>
                  <Target className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {dashboard.summary.overall_progress}%
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {dashboard.summary.completed_topics}/{dashboard.summary.total_topics} topics completed
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Pending Academic Tasks</span>
                  <CheckSquare className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {dashboard.summary.pending_tasks}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {dashboard.summary.completed_tasks} tasks completed
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Study Consistency Streak</span>
                  <Flame className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {dashboard.summary.current_streak} days
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Best streak: {dashboard.summary.longest_streak} days
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Delayed / At-Risk Topics</span>
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {dashboard.summary.delayed_topics_count}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Flagged by pace &amp; deadline radar
                </p>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <SyllabusProgressChart
                subjects={dashboard.subject_progress}
                onSelectSubject={(id) => {
                  setSelectedSubjectId(id);
                  setActiveTab('subjects');
                }}
              />
              <ConsistencyChart
                series={dashboard.consistency.series}
                currentStreak={dashboard.consistency.current_streak}
                longestStreak={dashboard.consistency.longest_streak}
                activeDays={dashboard.consistency.active_days_period}
                totalMinutes={dashboard.consistency.total_minutes_period}
              />
            </div>

            {/* Delayed Topics & Priority Study Areas */}
            <DelayedTopicsPanel
              delayedTopics={dashboard.delayed_topics}
              recommendations={dashboard.recommendations}
              onLogStudy={handleQuickLog}
            />

            {/* Priority-Based Study Queue */}
            <PrioritySchedulePanel
              tasks={dashboard.prioritized_tasks}
              onCompleteTask={handleCompleteTask}
              compact
            />
          </div>
        )}

        {activeTab === 'subjects' && (
          <SubjectsView
            subjects={subjects}
            topics={topics}
            selectedSubjectId={selectedSubjectId}
            onSelectSubject={setSelectedSubjectId}
            onRefresh={loadAll}
          />
        )}

        {activeTab === 'tasks' && dashboard && (
          <TasksView
            prioritizedTasks={dashboard.prioritized_tasks}
            allTasks={tasks}
            subjects={subjects}
            topics={topics}
            onRefresh={loadAll}
          />
        )}

        {activeTab === 'logs' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white">Study Session History</h2>
              <p className="text-sm text-slate-400">
                Recent study sessions contributing to your syllabus progress and consistency streak
              </p>
            </div>
            <div className="space-y-2.5">
              {logs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  No study sessions logged yet. Click &quot;Log Study&quot; to record a session.
                </div>
              ) : (
                logs.map((log) => {
                  const sub = subjectMap.get(log.subject_id);
                  const topic = log.topic_id ? topicMap.get(log.topic_id) : null;
                  return (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: sub?.color ?? '#6366f1' }}
                        />
                        <div>
                          <p className="text-sm font-medium text-white">
                            {sub?.code} — {topic ? topic.title : sub?.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {log.study_date} {log.notes ? `• ${log.notes}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-300">
                        {log.minutes} min
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>

      {/* Log Study Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <form
            onSubmit={handleCreateLogSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-white">Log Study Session</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Subject</label>
              <select
                value={logSubId || subjects[0]?.id || ''}
                onChange={(e) => {
                  setLogSubId(Number(e.target.value));
                  setLogTopicId('');
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Topic (optional)</label>
              <select
                value={logTopicId}
                onChange={(e) => setLogTopicId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="">General Subject Study</option>
                {topics
                  .filter((t) => t.subject_id === (logSubId || subjects[0]?.id))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Duration (minutes)</label>
              <input
                type="number"
                min={5}
                max={480}
                required
                value={logMinutes}
                onChange={(e) => setLogMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Notes</label>
              <input
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="What did you cover?"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                Save Session
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Daily Capacity Modal */}
      {showCapacityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <form
            onSubmit={handleSaveCapacity}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-white">Daily Study Capacity</h3>
            <p className="text-xs text-slate-400">
              Used by the priority scheduler to allocate today&apos;s recommended queue and flag workload bottlenecks.
            </p>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Hours per day</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="16"
                required
                value={capacityInput}
                onChange={(e) => setCapacityInput(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCapacityModal(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
              >
                Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
